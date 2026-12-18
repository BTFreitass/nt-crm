import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { criarCobrancaAsaas } from "./asaas";
import { PLANOS_SAAS, type DefinicaoPlano, deveBloquearPorInadimplencia, obterDefinicaoPlano } from "./planos.regras";

/** Retorna o catálogo de planos SaaS aplicando os valores personalizados salvos pelo Super-Admin. */
export async function listarPlanosSaasEfetivos(): Promise<DefinicaoPlano[]> {
  const custom = await prisma.planoSaaSConfig.findMany().catch(() => []);
  const porCodigo = new Map(custom.map((c) => [c.codigo, c]));
  return PLANOS_SAAS.map((base) => {
    const ov = porCodigo.get(base.codigo);
    if (!ov) return base;
    return {
      ...base,
      nome: ov.nome || base.nome,
      descricao: ov.descricao || base.descricao,
      valorMensal: Number(ov.valorMensal),
      limiteUsuarios: ov.limiteUsuarios,
      limiteLeads: ov.limiteLeads,
      limiteEmpreendimentos: ov.limiteEmpreendimentos,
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
  const competencia = `${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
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

  await prisma.$transaction(async (tx) => {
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

    await registrarHistorico(tx, ctx, "Empresa", ctx.empresaId, "plano", empresaAtual.plano, plano.codigo);
  });
}

/** Registra o pagamento de uma fatura e libera a empresa caso estivesse inadimplente. */
export async function pagarFaturaSaaS(ctx: Contexto, faturaId: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor confirma pagamento de fatura.");
  const fatura = await prisma.faturaSaaS.findFirst({ where: { id: faturaId, empresaId: ctx.empresaId } });
  if (!fatura) throw new ErroNegocio("Fatura não encontrada.");
  if (fatura.status === "PAGA") return;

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
        data: { statusAssinatura: "ATIVA", bloqueadaMotivo: null },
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

/** Atualiza o valor mensal (e nome/descrição opcionais) de um plano SaaS (exclusivo Super-Admin). */
export async function atualizarValorPlanoSaaS(
  ctx: Contexto,
  codigoPlano: string,
  valorMensal: number,
) {
  if (!ctx.superAdmin) {
    throw new ErroNegocio("Somente o Super-Admin pode editar os valores dos planos.");
  }
  if (!Number.isFinite(valorMensal) || valorMensal < 0) {
    throw new ErroNegocio("Informe um valor mensal válido (>= 0).");
  }

  const base = obterDefinicaoPlano(codigoPlano);
  const existente = await prisma.planoSaaSConfig.findUnique({ where: { codigo: base.codigo } });
  const valorAnterior = existente ? Number(existente.valorMensal) : base.valorMensal;

  await prisma.$transaction(async (tx) => {
    await tx.planoSaaSConfig.upsert({
      where: { codigo: base.codigo },
      create: {
        codigo: base.codigo,
        nome: base.nome,
        descricao: base.descricao,
        valorMensal,
        limiteUsuarios: base.limiteUsuarios,
        limiteLeads: base.limiteLeads,
        limiteEmpreendimentos: base.limiteEmpreendimentos,
      },
      update: {
        valorMensal,
      },
    });

    await tx.empresa.updateMany({
      where: { plano: base.codigo },
      data: { valorMensal },
    });

    await registrarHistorico(
      tx,
      ctx,
      "PlanoSaaSConfig",
      base.codigo,
      "valorMensal",
      String(valorAnterior),
      String(valorMensal),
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
