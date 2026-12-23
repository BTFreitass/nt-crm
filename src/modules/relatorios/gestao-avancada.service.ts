import "server-only";
import { prisma } from "@/lib/prisma";

export type DadosGestaoAvancada = {
  cca: Array<{
    nome: string;
    total: number;
    aprovadas: number;
    condicionadas: number;
    reprovadas: number;
    taxaAprovacao: number;
  }>;
  dre: {
    receitasMes: number;
    despesasMes: number;
    comissoesMes: number;
    lucroLiquido: number;
  };
  fluxoCaixa: Array<{
    janela: "30 dias" | "60 dias" | "90 dias";
    entradas: number;
    saidas: number;
    saldo: number;
  }>;
  roiCanais: Array<{
    canal: string;
    investido: number;
    leads: number;
    vendas: number;
    vgv: number;
    cpl: number | null;
    roiPct: number | null;
  }>;
  medalhas: Array<{
    corretorNome: string;
    badges: string[];
  }>;
  squads: Array<{
    id: string;
    nome: string;
    cor: string;
    metaVgv: number;
    metaPastas: number;
    membroIds: string[];
    vgvRealizado: number;
    pastasRealizadas: number;
  }>;
  corretores: Array<{ id: string; nome: string }>;
  competenciaAtual: string;
};

export async function obterDadosGestaoAvancada(empresaId: string): Promise<DadosGestaoAvancada> {
  const agora = new Date();
  const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 0, 0, 0));
  const competenciaAtual = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, "0")}`;
  const em30 = new Date(agora.getTime() + 30 * 86_400_000);
  const em60 = new Date(agora.getTime() + 60 * 86_400_000);
  const em90 = new Date(agora.getTime() + 90 * 86_400_000);

  const [pastas, lancamentos, comissoes, leadsMes, investimentos, squadsRaw, corretores] = await Promise.all([
    prisma.preCadastro.findMany({
      where: { empresaId },
      select: {
        corretorId: true,
        banco: true,
        criadoEm: true,
        correspondente: { select: { razaoSocial: true } },
        situacao: { select: { nome: true, finaliza: true, cancela: true } },
      },
      take: 800,
    }),
    prisma.lancamentoFinanceiro.findMany({
      where: { empresaId, status: { not: "CANCELADO" } },
      select: { tipo: true, valor: true, vencimento: true, status: true },
      take: 800,
    }),
    prisma.comissao.findMany({
      where: { empresaId },
      select: { valor: true, criadoEm: true },
      take: 500,
    }),
    prisma.lead.findMany({
      where: { empresaId, criadoEm: { gte: inicioMes } },
      select: {
        origem: true,
        corretorId: true,
        reservas: { where: { ativa: true }, select: { valorTotal: true } },
      },
      take: 1000,
    }),
    prisma.investimentoMarketing.findMany({
      where: { empresaId, competencia: competenciaAtual },
    }),
    prisma.equipeSquad.findMany({
      where: { empresaId },
      orderBy: { criadoEm: "asc" },
    }),
    prisma.usuario.findMany({
      where: { empresaId, ativo: true },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  // Item 28: Produtividade CCA
  const ccaMap = new Map<string, { total: number; aprovadas: number; condicionadas: number; reprovadas: number }>();
  for (const p of pastas) {
    const chave = p.correspondente?.razaoSocial || p.banco || "Sem correspondente";
    const cur = ccaMap.get(chave) ?? { total: 0, aprovadas: 0, condicionadas: 0, reprovadas: 0 };
    cur.total += 1;
    const s = p.situacao.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (p.situacao.finaliza || s.includes("aprovad")) cur.aprovadas += 1;
    else if (s.includes("condicion")) cur.condicionadas += 1;
    else if (p.situacao.cancela || s.includes("reprov") || s.includes("restri")) cur.reprovadas += 1;
    ccaMap.set(chave, cur);
  }
  const cca = Array.from(ccaMap.entries())
    .map(([nome, v]) => ({
      nome,
      ...v,
      taxaAprovacao: v.total > 0 ? Math.round((v.aprovadas / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Item 41: DRE mensal
  const receitasMes = lancamentos
    .filter((l) => l.tipo === "RECEITA" && l.vencimento >= inicioMes)
    .reduce((a, b) => a + Number(b.valor), 0);
  const despesasMes = lancamentos
    .filter((l) => l.tipo === "DESPESA" && l.vencimento >= inicioMes)
    .reduce((a, b) => a + Number(b.valor), 0);
  const comissoesMes = comissoes
    .filter((c) => c.criadoEm >= inicioMes)
    .reduce((a, b) => a + Number(b.valor), 0);

  // Item 42: Previsão Fluxo de Caixa 30/60/90d
  const calcJanela = (limite: Date, janela: "30 dias" | "60 dias" | "90 dias") => {
    const abertos = lancamentos.filter((l) => l.status === "ABERTO" && l.vencimento >= agora && l.vencimento <= limite);
    const entradas = abertos.filter((l) => l.tipo === "RECEITA").reduce((a, b) => a + Number(b.valor), 0);
    const saidas = abertos.filter((l) => l.tipo === "DESPESA").reduce((a, b) => a + Number(b.valor), 0);
    return { janela, entradas, saidas, saldo: entradas - saidas };
  };
  const fluxoCaixa = [calcJanela(em30, "30 dias"), calcJanela(em60, "60 dias"), calcJanela(em90, "90 dias")];

  // Item 43: ROI por Canal
  const canaisMap = new Map<string, { investido: number; leads: number; vendas: number; vgv: number }>();
  for (const inv of investimentos) {
    canaisMap.set(inv.canal, { investido: Number(inv.valorInvestido), leads: 0, vendas: 0, vgv: 0 });
  }
  for (const l of leadsMes) {
    const canal = l.origem || "Orgânico";
    const cur = canaisMap.get(canal) ?? { investido: 0, leads: 0, vendas: 0, vgv: 0 };
    cur.leads += 1;
    if (l.reservas.length > 0) {
      cur.vendas += l.reservas.length;
      cur.vgv += l.reservas.reduce((acc, r) => acc + Number(r.valorTotal), 0);
    }
    canaisMap.set(canal, cur);
  }
  const roiCanais = Array.from(canaisMap.entries())
    .map(([canal, v]) => ({
      canal,
      ...v,
      cpl: v.investido > 0 && v.leads > 0 ? v.investido / v.leads : null,
      roiPct: v.investido > 0 ? Math.round(((v.vgv * 0.04 - v.investido) / v.investido) * 100) : null,
    }))
    .sort((a, b) => b.leads - a.leads);

  // Item 44: Medalhas & Conquistas
  const nomePorId = new Map(corretores.map((c) => [c.id, c.nome]));
  const aprovPorCorretor = new Map<string, number>();
  const pastasMesPorCorretor = new Map<string, number>();
  for (const p of pastas) {
    const s = p.situacao.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (p.situacao.finaliza || s.includes("aprovad")) {
      aprovPorCorretor.set(p.corretorId, (aprovPorCorretor.get(p.corretorId) ?? 0) + 1);
    }
    if (p.criadoEm >= inicioMes) {
      pastasMesPorCorretor.set(p.corretorId, (pastasMesPorCorretor.get(p.corretorId) ?? 0) + 1);
    }
  }
  const vgvPorCorretor = new Map<string, number>();
  for (const l of leadsMes) {
    if (!l.corretorId) continue;
    const vgvLead = l.reservas.reduce((acc, r) => acc + Number(r.valorTotal), 0);
    if (vgvLead > 0) vgvPorCorretor.set(l.corretorId, (vgvPorCorretor.get(l.corretorId) ?? 0) + vgvLead);
  }
  const medalhas = corretores
    .map((c) => {
      const badges: string[] = [];
      if ((vgvPorCorretor.get(c.id) ?? 0) > 0) badges.push("🏆 Fechador do Mês");
      if ((aprovPorCorretor.get(c.id) ?? 0) >= 3) badges.push("✅ Mestre em Aprovações");
      if ((pastasMesPorCorretor.get(c.id) ?? 0) >= 5) badges.push("🚀 Máquina de Pastas");
      return { corretorNome: nomePorId.get(c.id) ?? c.nome, badges };
    })
    .filter((m) => m.badges.length > 0);

  // Item 45: Squads
  const squads = squadsRaw.map((sq) => {
    const membros = new Set(sq.membroIds);
    let vgvRealizado = 0;
    let pastasRealizadas = 0;
    for (const mid of membros) {
      vgvRealizado += vgvPorCorretor.get(mid) ?? 0;
      pastasRealizadas += pastasMesPorCorretor.get(mid) ?? 0;
    }
    return {
      id: sq.id,
      nome: sq.nome,
      cor: sq.cor,
      metaVgv: Number(sq.metaVgv),
      metaPastas: sq.metaPastas,
      membroIds: sq.membroIds,
      vgvRealizado,
      pastasRealizadas,
    };
  });

  return {
    cca,
    dre: {
      receitasMes,
      despesasMes,
      comissoesMes,
      lucroLiquido: receitasMes - despesasMes - comissoesMes,
    },
    fluxoCaixa,
    roiCanais,
    medalhas,
    squads,
    corretores,
    competenciaAtual,
  };
}
