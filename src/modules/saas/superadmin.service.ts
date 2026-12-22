import "server-only";
import type { StatusAssinatura } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { obterDefinicaoPlano } from "./planos.regras";
import { listarPlanosSaasEfetivos } from "./planos.service";

export async function verificarSuperAdmin(usuarioId: string): Promise<boolean> {
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { superAdmin: true, email: true, ativo: true, deveTrocarSenha: true },
  });
  // Conta com senha padrão/pendente de troca não usa poderes de Super-Admin até trocar a senha
  if (!u || !u.ativo || u.deveTrocarSenha) return false;
  if (u.superAdmin) return true;
  const listaEnv = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return listaEnv.includes(u.email.toLowerCase());
}

export async function dadosSuperAdmin(usuarioId: string) {
  if (!(await verificarSuperAdmin(usuarioId))) {
    throw new ErroNegocio("Acesso exclusivo do Super-Admin do SaaS.");
  }

  const inicioMes = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 0, 0));
  const [empresas, errosAbertos, usoIAMes] = await Promise.all([
    prisma.empresa.findMany({
      include: {
        _count: { select: { usuarios: true, leads: true, empreendimentos: true, reservas: true } },
        faturasSaaS: { orderBy: { vencimento: "desc" }, take: 5 },
      },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.mensagem
      .count({
        where: { entidade: "ErroSistema", statusErro: "ABERTO" },
      })
      .catch(() => 0),
    prisma.analiseIA
      .groupBy({
        by: ["empresaId"],
        where: { criadoEm: { gte: inicioMes } },
        _count: { _all: true },
      })
      .catch(() => []),
  ]);

  const agora = Date.now();
  const em7Dias = agora + 7 * 86_400_000;
  const pagantes = empresas.filter((e) => e.ativa && e.statusAssinatura === "ATIVA" && Number(e.valorMensal) > 0);
  const mrr = pagantes.reduce((acc, e) => acc + Number(e.valorMensal), 0);
  const arr = mrr * 12;
  const arpu = pagantes.length > 0 ? mrr / pagantes.length : 0;
  const canceladasOuInativas = empresas.filter((e) => !e.ativa || e.statusAssinatura === "CANCELADA").length;
  const taxaChurn = empresas.length > 0 ? Math.round((canceladasOuInativas / empresas.length) * 100) : 0;
  const taxaConversaoTrial = empresas.length > 0 ? Math.round((pagantes.length / empresas.length) * 100) : 0;
  const iaPorEmpresa = new Map(usoIAMes.map((x) => [x.empresaId, x._count._all]));
  const totalIAMes = usoIAMes.reduce((acc, x) => acc + x._count._all, 0);
  const topUsoIA = empresas
    .map((e) => ({ id: e.id, nome: e.nome, plano: e.plano, analisesMes: iaPorEmpresa.get(e.id) ?? 0 }))
    .filter((x) => x.analisesMes > 0)
    .sort((a, b) => b.analisesMes - a.analisesMes)
    .slice(0, 6);
  const trialsVencendo = empresas.filter(
    (e) => e.statusAssinatura === "TRIAL" && e.trialAte && e.trialAte.getTime() <= em7Dias,
  ).length;
  const inadimplentes = empresas.filter(
    (e) => !e.ativa || e.statusAssinatura === "INADIMPLENTE",
  ).length;

  return {
    mrr,
    arr,
    arpu,
    taxaChurn,
    taxaConversaoTrial,
    totalIAMes,
    topUsoIA,
    totalEmpresas: empresas.length,
    empresasAtivas: empresas.filter((e) => e.ativa).length,
    trialsVencendo,
    inadimplentes,
    errosAbertos,
    totalUsuarios: empresas.reduce((acc, e) => acc + e._count.usuarios, 0),
    totalLeads: empresas.reduce((acc, e) => acc + e._count.leads, 0),
    empresas,
  };
}

export async function atualizarEmpresaSuperAdmin(
  usuarioId: string,
  empresaId: string,
  dados: { plano?: string; ativa?: boolean; statusAssinatura?: StatusAssinatura; bloqueadaMotivo?: string | null },
) {
  if (!(await verificarSuperAdmin(usuarioId))) {
    throw new ErroNegocio("Acesso exclusivo do Super-Admin do SaaS.");
  }
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });
  if (!empresa) throw new ErroNegocio("Empresa não encontrada.");

  const planosEfetivos = dados.plano ? await listarPlanosSaasEfetivos() : [];
  const baseDef = dados.plano ? obterDefinicaoPlano(dados.plano) : null;
  const planoDef = baseDef ? (planosEfetivos.find((p) => p.codigo === baseDef.codigo) ?? baseDef) : null;
  await prisma.empresa.update({
    where: { id: empresaId },
    data: {
      ...(planoDef
        ? {
            plano: planoDef.codigo,
            limiteUsuarios: planoDef.limiteUsuarios,
            limiteLeads: planoDef.limiteLeads,
            limiteEmpreendimentos: planoDef.limiteEmpreendimentos,
            valorMensal: planoDef.valorMensal,
          }
        : {}),
      ...(dados.ativa !== undefined ? { ativa: dados.ativa } : {}),
      ...(dados.statusAssinatura ? { statusAssinatura: dados.statusAssinatura } : {}),
      ...(dados.bloqueadaMotivo !== undefined ? { bloqueadaMotivo: dados.bloqueadaMotivo } : {}),
    },
  });
}

/** Estende o período de trial de uma empresa por +N dias (padrão 14). */
export async function estenderTrialSuperAdmin(usuarioId: string, empresaId: string, dias = 14) {
  if (!(await verificarSuperAdmin(usuarioId))) {
    throw new ErroNegocio("Acesso exclusivo do Super-Admin do SaaS.");
  }
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });
  if (!empresa) throw new ErroNegocio("Empresa não encontrada.");
  const base = empresa.trialAte && empresa.trialAte.getTime() > Date.now() ? empresa.trialAte.getTime() : Date.now();
  const novoTrial = new Date(base + dias * 86_400_000);
  await prisma.empresa.update({
    where: { id: empresaId },
    data: { trialAte: novoTrial, ativa: true, statusAssinatura: "TRIAL", bloqueadaMotivo: null },
  });
}

/** Emite manualmente uma fatura do ciclo atual para a empresa selecionada. */
export async function gerarFaturaManualSuperAdmin(usuarioId: string, empresaId: string) {
  if (!(await verificarSuperAdmin(usuarioId))) {
    throw new ErroNegocio("Acesso exclusivo do Super-Admin do SaaS.");
  }
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId } });
  if (!empresa) throw new ErroNegocio("Empresa não encontrada.");
  const valor = Number(empresa.valorMensal);
  if (valor <= 0) throw new ErroNegocio("Esta empresa está em plano gratuito (R$ 0). Altere o plano antes de gerar fatura.");

  const agora = new Date();
  const competencia = `${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
  const vencimento = new Date(agora.getTime() + 5 * 86_400_000);
  const planoDef = obterDefinicaoPlano(empresa.plano);

  await prisma.faturaSaaS.create({
    data: {
      empresaId: empresa.id,
      competencia,
      plano: planoDef.nome,
      valor,
      vencimento,
      status: "ABERTA",
    },
  });
}
