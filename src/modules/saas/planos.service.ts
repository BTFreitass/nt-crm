import "server-only";
import { randomBytes } from "node:crypto";
import { diaSP } from "@/lib/datas";
import { prisma, type Tx } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { cancelarCobrancaAsaas, criarCobrancaAsaas } from "./asaas";
import { PLANOS_SAAS, type DefinicaoPlano, deveBloquearPorInadimplencia, ehIlimitado, obterDefinicaoPlano } from "./planos.regras";

/**
 * Enforça limites do plano SaaS (usuários, leads, empreendimentos) e bloqueio por inadimplência (FUN-02 / SEG-18).
 */
export async function exigirLimitePlano(
  empresaId: string,
  recurso: "usuarios" | "leads" | "empreendimentos",
  db: Tx | typeof prisma = prisma,
) {
  const emp = await db.empresa.findUnique({
    where: { id: empresaId },
    select: {
      statusAssinatura: true,
      bloqueadaMotivo: true,
      limiteUsuarios: true,
      limiteLeads: true,
      limiteEmpreendimentos: true,
    },
  });
  if (!emp) return;
  if (emp.statusAssinatura === "INADIMPLENTE" || emp.statusAssinatura === "CANCELADA" || Boolean(emp.bloqueadaMotivo)) {
    throw new ErroNegocio(
      emp.bloqueadaMotivo
        ? `Operação bloqueada: ${emp.bloqueadaMotivo} Regularize o plano em Configurações → Plano e cobrança.`
        : "Assinatura pendente ou suspensa. Regularize o plano em Configurações → Plano e cobrança.",
    );
  }
  if (recurso === "usuarios" && !ehIlimitado(emp.limiteUsuarios)) {
    const atual = await db.usuario.count({ where: { empresaId, ativo: true } });
    if (atual >= emp.limiteUsuarios) {
      throw new ErroNegocio(
        `Limite do plano atingido (${atual}/${emp.limiteUsuarios} usuários ativos). Faça upgrade em Configurações → Plano e cobrança.`,
      );
    }
  } else if (recurso === "leads" && !ehIlimitado(emp.limiteLeads)) {
    const atual = await db.lead.count({ where: { empresaId } });
    if (atual >= emp.limiteLeads) {
      throw new ErroNegocio(
        `Limite do plano atingido (${atual}/${emp.limiteLeads} leads). Faça upgrade em Configurações → Plano e cobrança.`,
      );
    }
  } else if (recurso === "empreendimentos" && !ehIlimitado(emp.limiteEmpreendimentos)) {
    const atual = await db.empreendimento.count({ where: { empresaId, ativo: true } });
    if (atual >= emp.limiteEmpreendimentos) {
      throw new ErroNegocio(
        `Limite do plano atingido (${atual}/${emp.limiteEmpreendimentos} empreendimentos ativos). Faça upgrade em Configurações → Plano e cobrança.`,
      );
    }
  }
}

/** Resolve um plano pelo código ou nome (usado ao confirmar pagamento de fatura). */
export async function resolverPlanoPorNomeOuCodigo(nomeOuCodigo: string): Promise<DefinicaoPlano | null> {
  const planos = await listarPlanosSaasEfetivos();
  const norm = nomeOuCodigo.trim().toLowerCase();
  return planos.find((p) => p.codigo.toLowerCase() === norm || p.nome.toLowerCase() === norm) ?? null;
}

/** Retorna o catálogo de planos SaaS aplicando os valores, limites e benefícios personalizados salvos pelo Super-Admin. */
export async function listarPlanosSaasEfetivos(): Promise<DefinicaoPlano[]> {
  const custom = await prisma.planoSaaSConfig.findMany().catch(() => []);
  const porCodigo = new Map(custom.map((c) => [c.codigo, c]));
  return PLANOS_SAAS.map((base) => {
    const ov = porCodigo.get(base.codigo);
    if (!ov) return base;
    const destaquesSalvos = Array.isArray(ov.destaques)
      ? ov.destaques.map((x) => String(x ?? "").trim()).filter(Boolean)
      : [];
    const valorNormal =
      ov.valorNormalMensal !== null && ov.valorNormalMensal !== undefined
        ? Number(ov.valorNormalMensal)
        : undefined;
    return {
      ...base,
      nome: ov.nome || base.nome,
      descricao: ov.descricao || base.descricao,
      valorMensal: Number(ov.valorMensal),
      valorNormalMensal: valorNormal && valorNormal > Number(ov.valorMensal) ? valorNormal : undefined,
      limiteUsuarios: ov.limiteUsuarios,
      limiteLeads: ov.limiteLeads,
      limiteEmpreendimentos: ov.limiteEmpreendimentos,
      limiteAnalisesIAMes: ov.limiteAnalisesIAMes > 0 ? ov.limiteAnalisesIAMes : base.limiteAnalisesIAMes,
      destaques: destaquesSalvos.length > 0 ? destaquesSalvos : base.destaques,
    };
  });
}

export async function resumoAssinatura(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor acessa o plano e faturamento.");

  const [empresa, usoUsuarios, usoLeads, usoEmpreendimentos, faturas, planos] = await Promise.all([
    prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId } }),
    prisma.usuario.count({ where: { empresaId: ctx.empresaId, ativo: true } }),
    prisma.lead.count({ where: { empresaId: ctx.empresaId } }),
    prisma.empreendimento.count({ where: { empresaId: ctx.empresaId, ativo: true } }),
    prisma.faturaSaaS.findMany({
      where: { empresaId: ctx.empresaId },
      orderBy: { vencimento: "desc" },
      take: 24,
    }),
    listarPlanosSaasEfetivos(),
  ]);

  const inadimplente = deveBloquearPorInadimplencia(faturas);

  return {
    empresa,
    uso: {
      usuarios: usoUsuarios,
      leads: usoLeads,
      empreendimentos: usoEmpreendimentos,
    },
    faturas,
    planos,
    inadimplente,
  };
}

/** Altera o plano da empresa, atualiza limites e emite a fatura do ciclo atual (se pago). */
export async function alterarPlanoEmpresa(ctx: Contexto, codigoPlano: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor altera o plano.");
  const planos = await listarPlanosSaasEfetivos();
  const base = obterDefinicaoPlano(codigoPlano);
  const plano = planos.find((p) => p.codigo === base.codigo) ?? base;

  const agora = new Date();
  const [anoSP, mesSP] = diaSP(agora).split("-");
  const competencia = `${mesSP}/${anoSP}`;
  const vencimento = new Date(agora.getTime() + 5 * 86_400_000);

  const empresaAtual = await prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId } });
  const gestor = await prisma.usuario.findUnique({ where: { id: ctx.usuarioId }, select: { email: true } });

  const cobranca =
    plano.valorMensal > 0
      ? await criarCobrancaAsaas({
          empresaNome: empresaAtual.nome,
          emailGestor: gestor?.email ?? "financeiro@ntcrm.com.br",
          asaasCustomerIdAtual: empresaAtual.asaasCustomerId,
          descricao: `NT CRM · Plano ${plano.nome} (${competencia})`,
          valor: plano.valorMensal,
          vencimento,
          referenciaExterna: `fat-${randomBytes(4).toString("hex")}`,
        })
      : null;

  const aplicarImediatamente = Boolean(ctx.superAdmin) || plano.valorMensal <= 0;

  // Etapa 10.2: identifica cobranças anteriores em aberto da troca de plano para cancelar (mantém no máximo 1 aberta)
  const faturasEmAbertoAnteriores = await prisma.faturaSaaS.findMany({
    where: {
      empresaId: ctx.empresaId,
      status: { in: ["ABERTA", "VENCIDA"] },
    },
    select: { id: true, asaasPaymentId: true },
  });

  await prisma.$transaction(async (tx) => {
    if (faturasEmAbertoAnteriores.length > 0) {
      await tx.faturaSaaS.updateMany({
        where: {
          id: { in: faturasEmAbertoAnteriores.map((f) => f.id) },
          status: { in: ["ABERTA", "VENCIDA"] },
        },
        data: { status: "CANCELADA" },
      });
    }

    if (aplicarImediatamente) {
      await tx.empresa.update({
        where: { id: ctx.empresaId },
        data: {
          plano: plano.codigo,
          statusAssinatura: plano.codigo === "teste" ? "TRIAL" : "ATIVA",
          limiteUsuarios: plano.limiteUsuarios,
          limiteLeads: plano.limiteLeads,
          limiteEmpreendimentos: plano.limiteEmpreendimentos,
          valorMensal: plano.valorMensal,
          asaasCustomerId: cobranca?.asaasCustomerId ?? empresaAtual.asaasCustomerId,
          bloqueadaMotivo: null,
        },
      });
    } else if (cobranca?.asaasCustomerId && cobranca.asaasCustomerId !== empresaAtual.asaasCustomerId) {
      await tx.empresa.update({
        where: { id: ctx.empresaId },
        data: { asaasCustomerId: cobranca.asaasCustomerId },
      });
    }

    if (cobranca && plano.valorMensal > 0) {
      await tx.faturaSaaS.create({
        data: {
          empresaId: ctx.empresaId,
          competencia,
          plano: plano.nome,
          valor: plano.valorMensal,
          vencimento,
          status: "ABERTA",
          asaasPaymentId: cobranca.asaasPaymentId ?? null,
          linkPagamento: cobranca.linkPagamento,
        },
      });
    }

    await registrarHistorico(
      tx,
      ctx,
      "Empresa",
      ctx.empresaId,
      "plano",
      empresaAtual.plano,
      aplicarImediatamente ? plano.codigo : `${plano.codigo} (aguardando pagamento)`,
    );
  });

  // Cancela no Asaas (best-effort) eventuais cobranças anteriores em aberto
  const idsAsaasCancelar = faturasEmAbertoAnteriores
    .map((f) => f.asaasPaymentId)
    .filter((id): id is string => Boolean(id));
  if (idsAsaasCancelar.length > 0) {
    await Promise.allSettled(idsAsaasCancelar.map((id) => cancelarCobrancaAsaas(id)));
  }
}

/**
 * Registra o pagamento de uma fatura e libera a empresa (exclusivo Super-Admin; clientes pagam via webhook Asaas — SEG-18).
 */
export async function pagarFaturaSaaS(ctx: Contexto, faturaId: string) {
  if (!ctx.superAdmin) {
    throw new ErroNegocio(
      "A baixa manual de faturas é exclusiva do Super-Admin. Utilize o link de pagamento Pix/Cartão/Boleto para confirmação automática.",
    );
  }
  const fatura = await prisma.faturaSaaS.findFirst({ where: { id: faturaId, empresaId: ctx.empresaId } });
  if (!fatura) throw new ErroNegocio("Fatura não encontrada.");
  if (fatura.status === "PAGA") return;

  const planoFatura = await resolverPlanoPorNomeOuCodigo(fatura.plano);

  await prisma.$transaction(async (tx) => {
    await tx.faturaSaaS.update({
      where: { id: faturaId },
      data: { status: "PAGA", pagoEm: new Date() },
    });

    const restantes = await tx.faturaSaaS.findMany({
      where: { empresaId: ctx.empresaId, status: { in: ["ABERTA", "VENCIDA"] } },
      select: { status: true, vencimento: true },
    });
    if (!deveBloquearPorInadimplencia(restantes)) {
      await tx.empresa.update({
        where: { id: ctx.empresaId },
        data: {
          statusAssinatura: "ATIVA",
          bloqueadaMotivo: null,
          ...(planoFatura
            ? {
                plano: planoFatura.codigo,
                limiteUsuarios: planoFatura.limiteUsuarios,
                limiteLeads: planoFatura.limiteLeads,
                limiteEmpreendimentos: planoFatura.limiteEmpreendimentos,
                valorMensal: planoFatura.valorMensal,
              }
            : {}),
        },
      });
    }

    await registrarHistorico(tx, ctx, "FaturaSaaS", faturaId, "status", fatura.status, "PAGA");
  });
}

/** Simula verificação de inadimplência (útil para testes ou rotina diária). */
export async function verificarInadimplenciaEmpresa(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor executa verificação.");
  const faturas = await prisma.faturaSaaS.findMany({ where: { empresaId: ctx.empresaId } });
  const agora = new Date();
  let vencidas = 0;

  await prisma.$transaction(async (tx) => {
    for (const f of faturas) {
      if (f.status === "ABERTA" && f.vencimento < agora) {
        await tx.faturaSaaS.update({ where: { id: f.id }, data: { status: "VENCIDA" } });
        vencidas++;
      }
    }
    const bloquear = deveBloquearPorInadimplencia(faturas, agora);
    await tx.empresa.update({
      where: { id: ctx.empresaId },
      data: bloquear
        ? { statusAssinatura: "INADIMPLENTE", bloqueadaMotivo: "Fatura vencida há mais de 7 dias." }
        : { bloqueadaMotivo: null },
    });
  });

  return { vencidas };
}

export type DadosEdicaoPlanoSaaS = {
  codigo: string;
  nome: string;
  descricao: string;
  valorMensal: number;
  valorNormalMensal?: number | null;
  limiteUsuarios: number;
  limiteLeads: number;
  limiteEmpreendimentos: number;
  limiteAnalisesIAMes: number;
  destaques: string[];
};

/** Atualiza nome, descrição, valores, limites e benefícios de um plano SaaS (exclusivo Super-Admin). */
export async function atualizarPlanoSaaSConfig(ctx: Contexto, dados: DadosEdicaoPlanoSaaS) {
  if (!ctx.superAdmin) {
    throw new ErroNegocio("Somente o Super-Admin pode editar a configuração dos planos.");
  }
  if (!Number.isFinite(dados.valorMensal) || dados.valorMensal < 0) {
    throw new ErroNegocio("Informe um valor mensal válido (>= 0).");
  }
  const valorNormal =
    dados.valorNormalMensal !== undefined && dados.valorNormalMensal !== null && Number.isFinite(dados.valorNormalMensal) && dados.valorNormalMensal > 0
      ? dados.valorNormalMensal
      : null;

  const base = obterDefinicaoPlano(dados.codigo);
  const nome = dados.nome.trim() || base.nome;
  const descricao = dados.descricao.trim() || base.descricao;
  const limiteUsuarios = Math.max(1, Math.round(dados.limiteUsuarios || base.limiteUsuarios));
  const limiteLeads = Math.max(1, Math.round(dados.limiteLeads || base.limiteLeads));
  const limiteEmpreendimentos = Math.max(1, Math.round(dados.limiteEmpreendimentos || base.limiteEmpreendimentos));
  const limiteAnalisesIAMes = Math.max(0, Math.round(dados.limiteAnalisesIAMes ?? base.limiteAnalisesIAMes));
  const destaques = dados.destaques.map((d) => d.trim()).filter(Boolean);

  const existente = await prisma.planoSaaSConfig.findUnique({ where: { codigo: base.codigo } });
  const valorAnterior = existente ? Number(existente.valorMensal) : base.valorMensal;

  await prisma.$transaction(async (tx) => {
    await tx.planoSaaSConfig.upsert({
      where: { codigo: base.codigo },
      create: {
        codigo: base.codigo,
        nome,
        descricao,
        valorMensal: dados.valorMensal,
        valorNormalMensal: valorNormal,
        limiteUsuarios,
        limiteLeads,
        limiteEmpreendimentos,
        limiteAnalisesIAMes,
        destaques: destaques.length > 0 ? destaques : base.destaques,
      },
      update: {
        nome,
        descricao,
        valorMensal: dados.valorMensal,
        valorNormalMensal: valorNormal,
        limiteUsuarios,
        limiteLeads,
        limiteEmpreendimentos,
        limiteAnalisesIAMes,
        destaques: destaques.length > 0 ? destaques : base.destaques,
      },
    });

    await tx.empresa.updateMany({
      where: { plano: base.codigo },
      data: {
        valorMensal: dados.valorMensal,
        limiteUsuarios,
        limiteLeads,
        limiteEmpreendimentos,
      },
    });

    await registrarHistorico(
      tx,
      ctx,
      "PlanoSaaSConfig",
      base.codigo,
      "configuracao",
      `R$ ${valorAnterior}`,
      `${nome} · R$ ${dados.valorMensal} · Usuários ${limiteUsuarios} · Leads ${limiteLeads} · Obras ${limiteEmpreendimentos}`,
    );
  });
}

/** Atualiza o valor de uma fatura SaaS existente (exclusivo Super-Admin). */
export async function atualizarValorFaturaSaaS(ctx: Contexto, faturaId: string, valor: number) {
  if (!ctx.superAdmin) {
    throw new ErroNegocio("Somente o Super-Admin pode editar o valor de faturas.");
  }
  if (!Number.isFinite(valor) || valor < 0) {
    throw new ErroNegocio("Informe um valor válido (>= 0).");
  }

  const fatura = await prisma.faturaSaaS.findFirst({ where: { id: faturaId, empresaId: ctx.empresaId } });
  if (!fatura) throw new ErroNegocio("Fatura não encontrada.");

  await prisma.$transaction(async (tx) => {
    await tx.faturaSaaS.update({
      where: { id: faturaId },
      data: { valor },
    });
    await registrarHistorico(
      tx,
      ctx,
      "FaturaSaaS",
      faturaId,
      "valor",
      String(Number(fatura.valor)),
      String(valor),
    );
  });
}
