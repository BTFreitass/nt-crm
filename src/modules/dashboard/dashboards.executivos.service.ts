import "server-only";
import { prisma } from "@/lib/prisma";
import {
  escopoEmpreendimento,
  escopoLead,
  escopoPreCadastro,
  escopoRepasse,
  escopoReserva,
  type Contexto,
} from "@/lib/scope";
import { chaveMesSP, dataReferenciaVenda, intervaloMesAtualSP, LIMITE_LEAD_PARADO_HORAS } from "@/modules/relatorios/metricas.regras";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function chaveMes(d: Date): string {
  return chaveMesSP(d);
}

function rotuloMes(chave: string): string {
  const [ano, m] = chave.split("-");
  return `${MESES_CURTOS[Number(m) - 1]}/${ano.slice(2)}`;
}

const normTxt = (s?: string | null) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const CANAIS_FUNIL = [
  { chave: "olx", nome: "OLX" },
  { chave: "face", nome: "FACE" },
  { chave: "trafego", nome: "TRÁFEGO" },
  { chave: "leads_listas", nome: "LEADS / LISTAS" },
  { chave: "indicacao", nome: "INDICAÇÃO" },
  { chave: "organico", nome: "ORGÂNICO" },
] as const;

function classificarCanal(origem?: string | null, midia?: string | null): (typeof CANAIS_FUNIL)[number]["chave"] {
  const txt = `${normTxt(origem)} ${normTxt(midia)}`;
  if (txt.includes("olx")) return "olx";
  if (txt.includes("face") || txt.includes("insta") || txt.includes("meta")) return "face";
  if (
    txt.includes("trafego") ||
    txt.includes("google") ||
    txt.includes("ads") ||
    txt.includes("site") ||
    txt.includes("portal") ||
    txt.includes("zap")
  ) {
    return "trafego";
  }
  if (
    txt.includes("lista") ||
    txt.includes("planilha") ||
    txt.includes("import") ||
    txt.includes("manual") ||
    txt.includes("lead")
  ) {
    return "leads_listas";
  }
  if (txt.includes("indicac") || txt.includes("parceiro")) return "indicacao";
  return "organico";
}

export type PeriodoDashboard = { de?: Date; ate?: Date };

/**
 * Etapa 9.3: Painéis executivos agregados no banco (count, groupBy, aggregate) com período opcional,
 * eliminando scans completos de tabelas auxiliares (Unidade, Interacao, Documento, PesquisaSatisfacao)
 * e joins laterais por lead.
 */
export async function obterDashboardsExecutivos(ctx: Contexto, periodo?: PeriodoDashboard) {
  const agora = new Date();
  const corte48h = new Date(agora.getTime() - LIMITE_LEAD_PARADO_HORAS * 3_600_000);
  const { inicio: inicioMesAtual, competencia: competenciaAtual } = intervaloMesAtualSP(agora);
  const inicioRegistros = periodo?.de ?? new Date(agora.getFullYear() - 1, agora.getMonth(), 1);

  const filtroData =
    periodo?.de || periodo?.ate
      ? {
          criadoEm: {
            ...(periodo.de ? { gte: periodo.de } : {}),
            ...(periodo.ate ? { lte: periodo.ate } : {}),
          },
        }
      : {};

  const whereLeadBase = { AND: [escopoLead(ctx), filtroData] };
  const whereReservaBase = {
    AND: [escopoReserva(ctx), { distratadaEm: null }, { situacao: { cancela: false } }, filtroData],
  };
  const wherePcBase = { AND: [escopoPreCadastro(ctx), filtroData] };
  const whereRepasseBase = { AND: [escopoRepasse(ctx), filtroData] };

  // Busca situações primeiro (1ms) para evitar subqueries/JOINs repetidos em WorkflowSituacao
  const situacoesTodas = await prisma.workflowSituacao.findMany({
    where: { empresaId: ctx.empresaId, processo: { in: ["LEAD", "PRECADASTRO", "REPASSE"] } },
    orderBy: { ordem: "asc" },
    select: { id: true, processo: true, nome: true, cor: true, ativa: true, cancela: true, finaliza: true },
  });
  const idsLeadAtivos = situacoesTodas
    .filter((s) => s.processo === "LEAD" && !s.finaliza && !s.cancela)
    .map((s) => s.id);
  const whereLeadAtivo = { AND: [whereLeadBase, { situacaoId: { in: idsLeadAtivos } }] };

  const [
    tabelasAtivas,
    unidadesGroup,
    interacoesGroup,
    documentosGroup,
    npsGroup,
    metasMes,
    corretoresEmpresa,
    empreendimentosLista,
    // Leads: agregações no banco usando situacaoId indexado (sem JOIN com WorkflowSituacao)
    leadsPorSitEmp,
    leadsPorOrigemMidia,
    leadsPorCorretor,
    leadsParadosPorCorretor,
    leadsNovosMes,
    leadsVencidosSla,
    qtdScoreAltoAtivos,
    // Pré-cadastros & Repasses: agregações no banco
    pcsPorCorretorSit,
    repassesGroup,
    // Reservas no escopo (compacto, sem carregar Pessoa)
    reservas,
    // Registros leves para filtro interativo do funil (limitado ao período / 12 meses)
    registrosLeads,
    registrosPcs,
  ] = await Promise.all([
    prisma.tabelaPreco.findMany({
      where: { empresaId: ctx.empresaId, ativa: true },
      select: {
        empreendimentoId: true,
        itens: { select: { valor: true }, orderBy: { valor: "asc" }, take: 1 },
      },
    }),
    prisma.unidade.groupBy({
      by: ["situacao"],
      where: {
        empresaId: ctx.empresaId,
        ...(ctx.perfil === "GESTOR" ? {} : { bloco: { etapa: { empreendimento: escopoEmpreendimento(ctx) } } }),
      },
      _count: { _all: true },
    }),
    prisma.interacao.groupBy({
      by: ["usuarioId", "tipo"],
      where: {
        empresaId: ctx.empresaId,
        ...(ctx.perfil === "GESTOR" && !periodo?.de && !periodo?.ate ? {} : { lead: whereLeadBase }),
      },
      _count: { _all: true },
    }),
    prisma.documento.groupBy({
      by: ["enviadoPorId"],
      where: { empresaId: ctx.empresaId, entidade: "PreCadastro", excluidoEm: null },
      _count: { _all: true },
    }),
    prisma.pesquisaSatisfacao.groupBy({
      by: ["nota"],
      where: { empresaId: ctx.empresaId, nota: { not: null } },
      _count: { _all: true },
    }),
    prisma.metaComercial.findMany({
      where: { empresaId: ctx.empresaId, competencia: competenciaAtual, corretorId: { not: null } },
      select: { corretorId: true, metaVgv: true },
    }),
    prisma.usuario.findMany({
      where: { empresaId: ctx.empresaId },
      select: { id: true, nome: true },
    }),
    prisma.empreendimento.findMany({
      where: escopoEmpreendimento(ctx),
      select: { id: true, nome: true },
    }),
    prisma.lead.groupBy({
      by: ["situacaoId", "empreendimentoId"],
      where: whereLeadBase,
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["origem", "midia"],
      where: whereLeadBase,
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["corretorId"],
      where: { AND: [whereLeadBase, { corretorId: { not: null } }] },
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["corretorId"],
      where: { AND: [whereLeadAtivo, { atualizadoEm: { lte: corte48h } }] },
      _count: { _all: true },
    }),
    prisma.lead.count({ where: { AND: [whereLeadBase, { criadoEm: { gte: inicioMesAtual } }] } }),
    prisma.lead.count({ where: { AND: [whereLeadAtivo, { vencimentoEm: { lt: agora } }] } }),
    prisma.lead.count({
      where: { AND: [whereLeadAtivo, { score: { gte: 50 } }] },
    }),
    prisma.preCadastro.groupBy({
      by: ["corretorId", "situacaoId"],
      where: wherePcBase,
      _count: { _all: true },
      _sum: { valorFinanciamento: true, valorAvaliacao: true },
    }),
    prisma.repasse.groupBy({
      by: ["situacaoId"],
      where: whereRepasseBase,
      _count: { _all: true },
      _sum: { valorFinanciado: true },
    }),
    prisma.reserva.findMany({
      where: whereReservaBase,
      select: {
        leadId: true,
        corretorId: true,
        valorTotal: true,
        ativa: true,
        criadoEm: true,
        atualizadoEm: true,
        vendidaEm: true,
        situacao: { select: { finaliza: true } },
        unidade: {
          select: {
            bloco: { select: { etapa: { select: { empreendimentoId: true, empreendimento: { select: { nome: true } } } } } },
          },
        },
      },
    }),
    prisma.lead.findMany({
      where: { AND: [whereLeadBase, { criadoEm: { gte: inicioRegistros } }] },
      select: { criadoEm: true, corretorId: true, origem: true, midia: true },
      orderBy: { criadoEm: "desc" },
      take: 2000,
    }),
    prisma.preCadastro.findMany({
      where: { AND: [wherePcBase, { criadoEm: { gte: inicioRegistros } }] },
      select: { criadoEm: true, corretorId: true, situacaoId: true, valorFinanciamento: true, valorAvaliacao: true },
      orderBy: { criadoEm: "desc" },
      take: 2000,
    }),
  ]);

  const situacoesLead = situacoesTodas.filter((s) => s.processo === "LEAD" && s.ativa);
  const sitLeadMap = new Map(situacoesTodas.filter((s) => s.processo === "LEAD").map((s) => [s.id, s]));
  const sitPcMap = new Map(situacoesTodas.filter((s) => s.processo === "PRECADASTRO").map((s) => [s.id, s]));
  const sitRepMap = new Map(situacoesTodas.filter((s) => s.processo === "REPASSE").map((s) => [s.id, s]));
  const nomeUsuarioMap = new Map(corretoresEmpresa.map((u) => [u.id, u.nome]));
  const nomeEmpMap = new Map(empreendimentosLista.map((e) => [e.id, e.nome]));

  const menorPrecoPorEmp = new Map<string, number>();
  for (const t of tabelasAtivas) {
    const val = Number(t.itens[0]?.valor ?? 0);
    if (val > 0) {
      const atual = menorPrecoPorEmp.get(t.empreendimentoId);
      if (!atual || val < atual) menorPrecoPorEmp.set(t.empreendimentoId, val);
    }
  }

  // Totais de Leads derivados do groupBy (situacaoId, empreendimentoId)
  let totalLeads = 0;
  let qtdGanhos = 0;
  let qtdPerdidos = 0;
  let leadsAtivosQtd = 0;
  const qtdPorSitMap = new Map<string, number>();
  const valorPorSitMap = new Map<string, number>();
  const empMap = new Map<string, { nome: string; leads: number; reservas: number; vgv: number }>();

  for (const row of leadsPorSitEmp) {
    const qtd = row._count._all;
    totalLeads += qtd;
    const sit = sitLeadMap.get(row.situacaoId);
    if (sit?.finaliza) qtdGanhos += qtd;
    else if (sit?.cancela) qtdPerdidos += qtd;
    else leadsAtivosQtd += qtd;

    qtdPorSitMap.set(row.situacaoId, (qtdPorSitMap.get(row.situacaoId) ?? 0) + qtd);
    if (row.empreendimentoId) {
      const valEmp = menorPrecoPorEmp.get(row.empreendimentoId) ?? 0;
      if (valEmp > 0) {
        valorPorSitMap.set(row.situacaoId, (valorPorSitMap.get(row.situacaoId) ?? 0) + valEmp * qtd);
      }
      const nomeEmp = nomeEmpMap.get(row.empreendimentoId);
      if (nomeEmp) {
        const cur = empMap.get(row.empreendimentoId) ?? { nome: nomeEmp, leads: 0, reservas: 0, vgv: 0 };
        cur.leads += qtd;
        empMap.set(row.empreendimentoId, cur);
      }
    }
  }

  const leadsSemRetorno48h = leadsParadosPorCorretor.reduce((acc, r) => acc + r._count._all, 0);

  // Totais de Reservas / Vendas / Negociação + evolução mensal + por empreendimento + ranking
  let vgvVendido = 0;
  let qtdVendas = 0;
  let vgvEmNegociacao = 0;
  let qtdNegociacao = 0;
  const leadsComReservaAtiva = new Set<string>();
  const chaves6Meses: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    chaves6Meses.push(chaveMes(d));
  }
  const mapaMes = new Map(chaves6Meses.map((k) => [k, { chave: k, rotulo: rotuloMes(k), leads: 0, vendas: 0, vgv: 0 }]));

  for (const l of registrosLeads) {
    const item = mapaMes.get(chaveMes(l.criadoEm));
    if (item) item.leads += 1;
  }

  for (const r of reservas) {
    const val = Number(r.valorTotal);
    if (r.situacao.finaliza) {
      vgvVendido += val;
      qtdVendas += 1;
      const item = mapaMes.get(chaveMes(dataReferenciaVenda(r)));
      if (item) {
        item.vendas += 1;
        item.vgv += val;
      }
    } else if (r.ativa) {
      vgvEmNegociacao += val;
      qtdNegociacao += 1;
      if (r.leadId) leadsComReservaAtiva.add(r.leadId);
    }
    const empId = r.unidade.bloco.etapa.empreendimentoId;
    const empNome = r.unidade.bloco.etapa.empreendimento.nome;
    const cur = empMap.get(empId) ?? { nome: empNome, leads: 0, reservas: 0, vgv: 0 };
    cur.reservas += 1;
    cur.vgv += val;
    empMap.set(empId, cur);
  }

  const leadsNoPrazo = Math.max(0, leadsAtivosQtd - leadsVencidosSla);
  const ticketMedio = qtdVendas > 0 ? Math.round(vgvVendido / qtdVendas) : 0;
  const taxaConversao = totalLeads > 0 ? Number(((qtdVendas / totalLeads) * 100).toFixed(1)) : 0;
  const evolucaoMensal = Array.from(mapaMes.values());

  const funil = situacoesLead.map((s) => ({
    id: s.id,
    nome: s.nome,
    cor: s.cor,
    quantidade: qtdPorSitMap.get(s.id) ?? 0,
    valorEstimado: valorPorSitMap.get(s.id) ?? 0,
  }));

  // Origens e canais de leads agregados no banco
  const origensMap = new Map<string, number>();
  const contagemCanais = new Map<string, number>(CANAIS_FUNIL.map((c) => [c.chave, 0]));
  for (const row of leadsPorOrigemMidia) {
    const key = row.origem || "Outros";
    origensMap.set(key, (origensMap.get(key) ?? 0) + row._count._all);
    const ch = classificarCanal(row.origem, row.midia);
    contagemCanais.set(ch, (contagemCanais.get(ch) ?? 0) + row._count._all);
  }
  const origens = Array.from(origensMap.entries())
    .map(([origem, quantidade]) => ({
      origem,
      quantidade,
      percentual: totalLeads > 0 ? Math.round((quantidade / totalLeads) * 100) : 0,
    }))
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 6);

  const empreendimentos = Array.from(empMap.values()).sort((a, b) => b.vgv - a.vgv || b.leads - a.leads);

  const contEstoque: Record<string, number> = {
    DISPONIVEL: 0,
    RESERVADA: 0,
    EM_PROCESSO: 0,
    VENDIDA: 0,
    BLOQUEADA: 0,
  };
  for (const u of unidadesGroup) contEstoque[u.situacao] = u._count._all;
  const estoqueUnidades = [
    { chave: "DISPONIVEL", nome: "Disponíveis", cor: "#10b981", quantidade: contEstoque.DISPONIVEL },
    { chave: "RESERVADA", nome: "Reservadas", cor: "#f59e0b", quantidade: contEstoque.RESERVADA },
    { chave: "EM_PROCESSO", nome: "Em processo", cor: "#0ea5e9", quantidade: contEstoque.EM_PROCESSO },
    { chave: "VENDIDA", nome: "Vendidas", cor: "#e3261c", quantidade: contEstoque.VENDIDA },
    { chave: "BLOQUEADA", nome: "Bloqueadas", cor: "#71717a", quantidade: contEstoque.BLOQUEADA },
  ];

  // Ranking detalhado de Corretores
  const metaPorCorretor = new Map(metasMes.map((m) => [m.corretorId!, Number(m.metaVgv)]));
  const corrMap = new Map<
    string,
    {
      id: string;
      nome: string;
      leads: number;
      leadsParados48h: number;
      interacoes: number;
      visitas: number;
      pastasSubidas: number;
      pastasAprovadas: number;
      documentosEnviados: number;
      vendas: number;
      vgv: number;
    }
  >();

  const garantirCorr = (id: string) => {
    const cur = corrMap.get(id);
    if (cur) return cur;
    const novo = {
      id,
      nome: nomeUsuarioMap.get(id) ?? "Corretor",
      leads: 0,
      leadsParados48h: 0,
      interacoes: 0,
      visitas: 0,
      pastasSubidas: 0,
      pastasAprovadas: 0,
      documentosEnviados: 0,
      vendas: 0,
      vgv: 0,
    };
    corrMap.set(id, novo);
    return novo;
  };

  for (const row of leadsPorCorretor) {
    if (row.corretorId) garantirCorr(row.corretorId).leads += row._count._all;
  }
  for (const row of leadsParadosPorCorretor) {
    if (row.corretorId) garantirCorr(row.corretorId).leadsParados48h += row._count._all;
  }

  let preTotal = 0;
  let preAprovados = 0;
  let valorPreAprovado = 0;
  let qtdDocumentacao = 0;
  let qtdPreAprovados = 0;
  let qtdPreCondicionados = 0;
  let valorAprovCond = 0;

  for (const row of pcsPorCorretorSit) {
    const qtd = row._count._all;
    const s = sitPcMap.get(row.situacaoId);
    const valRow = Number(row._sum.valorFinanciamento ?? 0) || Number(row._sum.valorAvaliacao ?? 0);
    const cur = garantirCorr(row.corretorId);
    cur.pastasSubidas += qtd;
    if (s?.finaliza) cur.pastasAprovadas += qtd;

    qtdDocumentacao += qtd;
    if (s && !s.cancela) {
      preTotal += qtd;
      if (s.finaliza) {
        preAprovados += qtd;
        valorPreAprovado += valRow;
      }
      const n = normTxt(s.nome);
      const ehAprov = s.finaliza || (n.includes("aprov") && !n.includes("reprov"));
      const ehCond = !ehAprov && n.includes("condic");
      if (ehAprov) {
        qtdPreAprovados += qtd;
        valorAprovCond += valRow;
      } else if (ehCond) {
        qtdPreCondicionados += qtd;
        valorAprovCond += valRow;
      }
    }
  }

  for (const r of reservas) {
    const cur = garantirCorr(r.corretorId);
    cur.vendas += 1;
    cur.vgv += Number(r.valorTotal);
  }
  for (const row of interacoesGroup) {
    const cur = corrMap.get(row.usuarioId);
    if (!cur) continue;
    cur.interacoes += row._count._all;
    if (row.tipo === "VISITA") cur.visitas += row._count._all;
  }
  for (const row of documentosGroup) {
    const cur = corrMap.get(row.enviadoPorId);
    if (cur) cur.documentosEnviados += row._count._all;
  }

  const rankingCorretores = Array.from(corrMap.values())
    .map((c) => {
      const metaVgv = metaPorCorretor.get(c.id) ?? 0;
      return {
        ...c,
        conversao: c.leads > 0 ? Number(((c.vendas / c.leads) * 100).toFixed(1)) : 0,
        conversaoPasta: c.leads > 0 ? Number(((c.pastasSubidas / c.leads) * 100).toFixed(1)) : 0,
        taxaAprovacaoPasta: c.pastasSubidas > 0 ? Math.round((c.pastasAprovadas / c.pastasSubidas) * 100) : 0,
        metaVgv,
        percentualMeta: metaVgv > 0 ? Math.min(200, Math.round((c.vgv / metaVgv) * 100)) : 0,
      };
    })
    .sort((a, b) => b.vgv - a.vgv || b.pastasSubidas - a.pastasSubidas || b.leads - a.leads);

  let repassesEmAndamento = 0;
  let repassesLiquidados = 0;
  let valorRepasseEmAndamento = 0;
  let valorRepasseLiquidado = 0;
  for (const row of repassesGroup) {
    const s = sitRepMap.get(row.situacaoId);
    if (!s || s.cancela) continue;
    const val = Number(row._sum.valorFinanciado ?? 0);
    if (s.finaliza) {
      repassesLiquidados += row._count._all;
      valorRepasseLiquidado += val;
    } else {
      repassesEmAndamento += row._count._all;
      valorRepasseEmAndamento += val;
    }
  }

  let totalRespostasNps = 0;
  let promotores = 0;
  let detratores = 0;
  for (const row of npsGroup) {
    if (row.nota === null || !Number.isFinite(row.nota)) continue;
    totalRespostasNps += row._count._all;
    if (row.nota >= 9) promotores += row._count._all;
    else if (row.nota <= 6) detratores += row._count._all;
  }
  const npsScore = totalRespostasNps > 0 ? Math.round(((promotores - detratores) / totalRespostasNps) * 100) : null;

  const qtdEmNegociacao = leadsComReservaAtiva.size;
  const qtdQualificados = Math.max(0, qtdScoreAltoAtivos - qtdEmNegociacao);
  const qtdNaoClassificados = Math.max(
    0,
    totalLeads - qtdGanhos - qtdPerdidos - qtdEmNegociacao - qtdQualificados,
  );
  const qualidadeLeads = [
    { classe: "Não Classificados / Baixo Score", cor: "#71717a", quantidade: qtdNaoClassificados },
    { classe: "Qualificados (Score ≥ 50%)", cor: "#0ea5e9", quantidade: qtdQualificados },
    { classe: "Em Negociação (Com Reserva)", cor: "#f59e0b", quantidade: qtdEmNegociacao },
    { classe: "Ganhos (Vendidos)", cor: "#10b981", quantidade: qtdGanhos },
    { classe: "Perdidos / Descartados", cor: "#ef4444", quantidade: qtdPerdidos },
  ].map((q) => ({
    ...q,
    percentual: totalLeads > 0 ? Number(((q.quantidade / totalLeads) * 100).toFixed(1)) : 0,
  }));

  const canaisFunil = CANAIS_FUNIL.map((c) => {
    const quantidade = contagemCanais.get(c.chave) ?? 0;
    return {
      chave: c.chave,
      nome: c.nome,
      quantidade,
      percentual: totalLeads > 0 ? Number(((quantidade / totalLeads) * 100).toFixed(1)) : 0,
    };
  });

  const qtdAprovCond = qtdPreAprovados + qtdPreCondicionados;
  const pct = (parte: number, base: number) => (base > 0 ? Number(((parte / base) * 100).toFixed(1)) : 0);

  const corretoresFunil = Array.from(corrMap.values())
    .map((c) => ({ id: c.id, nome: c.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const funilPersonalizado = {
    canais: canaisFunil,
    prospeccao: totalLeads,
    documentacao: qtdDocumentacao,
    aprovados: qtdPreAprovados,
    condicionados: qtdPreCondicionados,
    aprovCond: qtdAprovCond,
    vendas: qtdVendas,
    vgvVendas: vgvVendido,
    valorAprovCond,
    taxaProspeccaoDoc: pct(qtdDocumentacao, totalLeads),
    taxaDocAprovCond: pct(qtdAprovCond, qtdDocumentacao),
    taxaAprovCondVendas: pct(qtdVendas, qtdAprovCond),
    taxaGeralVendas: pct(qtdVendas, totalLeads),
    corretores: corretoresFunil,
    registros: {
      leads: registrosLeads.map((l) => ({
        criadoEm: l.criadoEm.toISOString(),
        corretorId: l.corretorId ?? null,
        canal: classificarCanal(l.origem, l.midia),
      })),
      preCadastros: registrosPcs.map((p) => {
        const s = sitPcMap.get(p.situacaoId);
        const n = normTxt(s?.nome);
        const aprovado = Boolean(s && !s.cancela && (s.finaliza || (n.includes("aprov") && !n.includes("reprov"))));
        const condicionado = Boolean(s && !s.cancela && !aprovado && n.includes("condic"));
        return {
          criadoEm: p.criadoEm.toISOString(),
          corretorId: p.corretorId ?? null,
          aprovado,
          condicionado,
          valor: Number(p.valorFinanciamento ?? p.valorAvaliacao ?? 0),
        };
      }),
      vendas: reservas
        .filter((r) => r.situacao.finaliza && r.criadoEm >= inicioRegistros)
        .map((r) => ({
          criadoEm: r.criadoEm.toISOString(),
          corretorId: r.corretorId ?? null,
          valor: Number(r.valorTotal ?? 0),
        })),
    },
  };

  return {
    kpis: {
      vgvVendido,
      qtdVendas,
      vgvEmNegociacao,
      qtdNegociacao,
      ticketMedio,
      taxaConversao,
      totalLeads,
      leadsNovosMes,
      leadsSemRetorno48h,
    },
    evolucaoMensal,
    funil,
    funilPersonalizado,
    origens,
    empreendimentos,
    estoqueUnidades,
    rankingCorretores,
    qualidadeLeads,
    creditoRepasse: {
      preTotal,
      preAprovados,
      valorPreAprovado,
      repassesEmAndamento,
      repassesLiquidados,
      valorRepasseEmAndamento,
      valorRepasseLiquidado,
    },
    saudeSla: {
      leadsAtivos: leadsAtivosQtd,
      leadsNoPrazo,
      leadsVencidosSla,
      leadsSemRetorno48h,
      npsScore,
      totalRespostasNps,
    },
  };
}
