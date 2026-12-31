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
import { calcularValorMaximoPorRenda } from "@/modules/match/match.regras";
import { chaveMesSP, dataReferenciaVenda, intervaloMesAtualSP, LIMITE_LEAD_PARADO_HORAS } from "@/modules/relatorios/metricas.regras";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function chaveMes(d: Date): string {
  return chaveMesSP(d);
}

function rotuloMes(chave: string): string {
  const [ano, m] = chave.split("-");
  return `${MESES_CURTOS[Number(m) - 1]}/${ano.slice(2)}`;
}

export async function obterDashboardsExecutivos(ctx: Contexto) {
  const agora = new Date();
  const corte48h = new Date(agora.getTime() - LIMITE_LEAD_PARADO_HORAS * 3_600_000);
  const { inicio: inicioMesAtual, competencia: competenciaAtual } = intervaloMesAtualSP(agora);

  const [
    leads,
    reservas,
    situacoesLead,
    tabelasAtivas,
    unidades,
    preCadastros,
    repasses,
    pesquisasNps,
    interacoesEquipe,
    documentosEquipe,
    metasMes,
  ] = await Promise.all([
      prisma.lead.findMany({
        where: escopoLead(ctx),
        select: {
          id: true,
          origem: true,
          midia: true,
          score: true,
          criadoEm: true,
          atualizadoEm: true,
          vencimentoEm: true,
          situacaoId: true,
          corretor: { select: { id: true, nome: true } },
          situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
          empreendimento: { select: { id: true, nome: true } },
          pessoa: { select: { rendaFamiliar: true } },
          reservas: { where: { distratadaEm: null }, select: { valorTotal: true }, take: 1, orderBy: { criadoEm: "desc" } },
        },
      }),
      prisma.reserva.findMany({
        where: { AND: [escopoReserva(ctx), { distratadaEm: null }, { situacao: { cancela: false } }] },
        select: {
          id: true,
          valorTotal: true,
          ativa: true,
          criadoEm: true,
          atualizadoEm: true,
          vendidaEm: true,
          corretor: { select: { id: true, nome: true } },
          situacao: { select: { finaliza: true } },
          unidade: {
            select: {
              bloco: { select: { etapa: { select: { empreendimento: { select: { id: true, nome: true } } } } } },
            },
          },
        },
      }),
      prisma.workflowSituacao.findMany({
        where: { empresaId: ctx.empresaId, processo: "LEAD", ativa: true },
        orderBy: { ordem: "asc" },
        select: { id: true, nome: true, cor: true, cancela: true, finaliza: true },
      }),
      prisma.tabelaPreco.findMany({
        where: { empresaId: ctx.empresaId, ativa: true },
        select: {
          empreendimentoId: true,
          itens: { select: { valor: true }, orderBy: { valor: "asc" }, take: 1 },
        },
      }),
      prisma.unidade.findMany({
        where: {
          empresaId: ctx.empresaId,
          bloco: { etapa: { empreendimento: escopoEmpreendimento(ctx) } },
        },
        select: { situacao: true },
      }),
      prisma.preCadastro.findMany({
        where: escopoPreCadastro(ctx),
        select: {
          criadoEm: true,
          corretorId: true,
          corretor: { select: { id: true, nome: true } },
          valorFinanciamento: true,
          valorAvaliacao: true,
          situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
        },
      }),
      prisma.repasse.findMany({
        where: escopoRepasse(ctx),
        select: {
          valorFinanciado: true,
          situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
          reserva: { select: { valorTotal: true } },
        },
      }),
      prisma.pesquisaSatisfacao.findMany({
        where: { empresaId: ctx.empresaId, nota: { not: null } },
        select: { nota: true },
      }),
      prisma.interacao.findMany({
        where: { empresaId: ctx.empresaId, lead: escopoLead(ctx) },
        select: { usuarioId: true, tipo: true },
      }),
      prisma.documento.findMany({
        where: { empresaId: ctx.empresaId, entidade: "PreCadastro", excluidoEm: null },
        select: { enviadoPorId: true },
      }),
      prisma.metaComercial.findMany({
        where: { empresaId: ctx.empresaId, competencia: competenciaAtual, corretorId: { not: null } },
        select: { corretorId: true, metaVgv: true },
      }),
    ]);

  const menorPrecoPorEmp = new Map<string, number>();
  for (const t of tabelasAtivas) {
    const val = Number(t.itens[0]?.valor ?? 0);
    if (val > 0) {
      const atual = menorPrecoPorEmp.get(t.empreendimentoId);
      if (!atual || val < atual) menorPrecoPorEmp.set(t.empreendimentoId, val);
    }
  }

  let vgvVendido = 0;
  let qtdVendas = 0;
  let vgvEmNegociacao = 0;
  let qtdNegociacao = 0;

  for (const r of reservas) {
    const val = Number(r.valorTotal);
    if (r.situacao.finaliza) {
      vgvVendido += val;
      qtdVendas += 1;
    } else if (r.ativa) {
      vgvEmNegociacao += val;
      qtdNegociacao += 1;
    }
  }

  const totalLeads = leads.length;
  const leadsNovosMes = leads.filter((l) => l.criadoEm >= inicioMesAtual).length;
  const leadsAtivos = leads.filter((l) => !l.situacao.finaliza && !l.situacao.cancela);
  const leadsSemRetorno48h = leadsAtivos.filter((l) => l.atualizadoEm <= corte48h).length;
  const leadsVencidosSla = leadsAtivos.filter((l) => l.vencimentoEm && l.vencimentoEm < agora).length;
  const leadsNoPrazo = Math.max(0, leadsAtivos.length - leadsVencidosSla);
  const ticketMedio = qtdVendas > 0 ? Math.round(vgvVendido / qtdVendas) : 0;
  const taxaConversao = totalLeads > 0 ? Number(((qtdVendas / totalLeads) * 100).toFixed(1)) : 0;

  // Evolução últimos 6 meses
  const chaves6Meses: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    chaves6Meses.push(chaveMes(d));
  }
  const mapaMes = new Map(chaves6Meses.map((k) => [k, { chave: k, rotulo: rotuloMes(k), leads: 0, vendas: 0, vgv: 0 }]));
  for (const l of leads) {
    const item = mapaMes.get(chaveMes(l.criadoEm));
    if (item) item.leads += 1;
  }
  for (const r of reservas) {
    if (!r.situacao.finaliza) continue;
    const item = mapaMes.get(chaveMes(dataReferenciaVenda(r)));
    if (item) {
      item.vendas += 1;
      item.vgv += Number(r.valorTotal);
    }
  }
  const evolucaoMensal = Array.from(mapaMes.values());

  // Funil por etapa com quantidade + valor estimado
  const funilMap = new Map(
    situacoesLead.map((s) => [s.id, { id: s.id, nome: s.nome, cor: s.cor, quantidade: 0, valorEstimado: 0 }]),
  );
  for (const l of leads) {
    const etapa = funilMap.get(l.situacaoId);
    if (!etapa) continue;
    etapa.quantidade += 1;
    const valRes = l.reservas[0]?.valorTotal ? Number(l.reservas[0].valorTotal) : 0;
    const valEmp = l.empreendimento?.id ? (menorPrecoPorEmp.get(l.empreendimento.id) ?? 0) : 0;
    const valRenda = l.pessoa.rendaFamiliar ? calcularValorMaximoPorRenda(Number(l.pessoa.rendaFamiliar)) : 0;
    etapa.valorEstimado += valRes || valEmp || valRenda;
  }
  const funil = Array.from(funilMap.values());

  // Origens de leads
  const origensMap = new Map<string, number>();
  for (const l of leads) {
    const key = l.origem || "Outros";
    origensMap.set(key, (origensMap.get(key) ?? 0) + 1);
  }
  const origens = Array.from(origensMap.entries())
    .map(([origem, quantidade]) => ({
      origem,
      quantidade,
      percentual: totalLeads > 0 ? Math.round((quantidade / totalLeads) * 100) : 0,
    }))
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 6);

  // Por empreendimento
  const empMap = new Map<string, { nome: string; leads: number; reservas: number; vgv: number }>();
  for (const l of leads) {
    if (!l.empreendimento) continue;
    const cur = empMap.get(l.empreendimento.id) ?? { nome: l.empreendimento.nome, leads: 0, reservas: 0, vgv: 0 };
    cur.leads += 1;
    empMap.set(l.empreendimento.id, cur);
  }
  for (const r of reservas) {
    const emp = r.unidade.bloco.etapa.empreendimento;
    const cur = empMap.get(emp.id) ?? { nome: emp.nome, leads: 0, reservas: 0, vgv: 0 };
    cur.reservas += 1;
    cur.vgv += Number(r.valorTotal);
    empMap.set(emp.id, cur);
  }
  const empreendimentos = Array.from(empMap.values()).sort((a, b) => b.vgv - a.vgv || b.leads - a.leads);

  // Estoque de unidades (para gráfico Donut)
  const contEstoque = {
    DISPONIVEL: 0,
    RESERVADA: 0,
    EM_PROCESSO: 0,
    VENDIDA: 0,
    BLOQUEADA: 0,
  };
  for (const u of unidades) {
    contEstoque[u.situacao] = (contEstoque[u.situacao] ?? 0) + 1;
  }
  const estoqueUnidades = [
    { chave: "DISPONIVEL", nome: "Disponíveis", cor: "#10b981", quantidade: contEstoque.DISPONIVEL },
    { chave: "RESERVADA", nome: "Reservadas", cor: "#f59e0b", quantidade: contEstoque.RESERVADA },
    { chave: "EM_PROCESSO", nome: "Em processo", cor: "#0ea5e9", quantidade: contEstoque.EM_PROCESSO },
    { chave: "VENDIDA", nome: "Vendidas", cor: "#e3261c", quantidade: contEstoque.VENDIDA },
    { chave: "BLOQUEADA", nome: "Bloqueadas", cor: "#71717a", quantidade: contEstoque.BLOQUEADA },
  ];

  // Ranking detalhado de Corretores (Leads, Interações/Visitas, Pastas Subidas, Aprovações, Vendas, VGV, SLA e Meta)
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

  const garantirCorr = (id: string, nome: string) => {
    const cur = corrMap.get(id);
    if (cur) return cur;
    const novo = {
      id,
      nome,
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

  for (const l of leads) {
    if (!l.corretor) continue;
    const cur = garantirCorr(l.corretor.id, l.corretor.nome);
    cur.leads += 1;
    if (!l.situacao.finaliza && !l.situacao.cancela && l.atualizadoEm <= corte48h) {
      cur.leadsParados48h += 1;
    }
  }
  for (const p of preCadastros) {
    if (!p.corretor) continue;
    const cur = garantirCorr(p.corretor.id, p.corretor.nome);
    cur.pastasSubidas += 1;
    if (p.situacao.finaliza) cur.pastasAprovadas += 1;
  }
  for (const r of reservas) {
    const cur = garantirCorr(r.corretor.id, r.corretor.nome);
    cur.vendas += 1;
    cur.vgv += Number(r.valorTotal);
  }
  for (const it of interacoesEquipe) {
    const cur = corrMap.get(it.usuarioId);
    if (!cur) continue;
    cur.interacoes += 1;
    if (it.tipo === "VISITA") cur.visitas += 1;
  }
  for (const doc of documentosEquipe) {
    const cur = corrMap.get(doc.enviadoPorId);
    if (cur) cur.documentosEnviados += 1;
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

  // Pipeline de Crédito & Repasse (CCA)
  const preAtivos = preCadastros.filter((p) => !p.situacao.cancela);
  const preAprovados = preCadastros.filter((p) => p.situacao.finaliza);
  const valorPreAprovado = preAprovados.reduce(
    (acc, p) => acc + Number(p.valorFinanciamento ?? p.valorAvaliacao ?? 0),
    0,
  );
  const repassesAtivos = repasses.filter((r) => !r.situacao.cancela);
  const repassesLiquidados = repasses.filter((r) => r.situacao.finaliza);
  const valorRepasseLiquidado = repassesLiquidados.reduce(
    (acc, r) => acc + Number(r.valorFinanciado ?? r.reserva.valorTotal ?? 0),
    0,
  );
  const valorRepasseEmAndamento = repassesAtivos
    .filter((r) => !r.situacao.finaliza)
    .reduce((acc, r) => acc + Number(r.valorFinanciado ?? r.reserva.valorTotal ?? 0), 0);

  // Saúde SLA & NPS
  const notas = pesquisasNps.map((p) => p.nota!).filter((n) => Number.isFinite(n));
  const promotores = notas.filter((n) => n >= 9).length;
  const detratores = notas.filter((n) => n <= 6).length;
  const npsScore = notas.length > 0 ? Math.round(((promotores - detratores) / notas.length) * 100) : null;

  // Classificação de Qualidade dos Leads (inspirado em funil de qualidade CRM)
  const qtdGanhos = leads.filter((l) => l.situacao.finaliza).length;
  const qtdPerdidos = leads.filter((l) => l.situacao.cancela).length;
  const qtdEmNegociacao = leadsAtivos.filter((l) => l.reservas.length > 0).length;
  const qtdQualificados = leadsAtivos.filter((l) => l.reservas.length === 0 && l.score >= 50).length;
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

  // Funil Personalizado (OLX · Face · Tráfego · Leads/Listas · Indicação · Orgânico -> Prospecção -> Documentação -> Aprov/Cond -> Vendas)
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

  const contagemCanais = new Map<string, number>(CANAIS_FUNIL.map((c) => [c.chave, 0]));
  for (const l of leads) {
    const txt = `${normTxt(l.origem)} ${normTxt(l.midia)}`;
    let chave: (typeof CANAIS_FUNIL)[number]["chave"] = "organico";
    if (txt.includes("olx")) chave = "olx";
    else if (txt.includes("face") || txt.includes("insta") || txt.includes("meta")) chave = "face";
    else if (txt.includes("trafego") || txt.includes("google") || txt.includes("ads") || txt.includes("site") || txt.includes("portal") || txt.includes("zap")) chave = "trafego";
    else if (txt.includes("lista") || txt.includes("planilha") || txt.includes("import") || txt.includes("manual") || txt.includes("lead")) chave = "leads_listas";
    else if (txt.includes("indicac") || txt.includes("parceiro")) chave = "indicacao";
    else chave = "organico";
    contagemCanais.set(chave, (contagemCanais.get(chave) ?? 0) + 1);
  }

  const canaisFunil = CANAIS_FUNIL.map((c) => {
    const quantidade = contagemCanais.get(c.chave) ?? 0;
    return {
      chave: c.chave,
      nome: c.nome,
      quantidade,
      percentual: totalLeads > 0 ? Number(((quantidade / totalLeads) * 100).toFixed(1)) : 0,
    };
  });

  const qtdDocumentacao = preCadastros.length;
  const qtdPreAprovados = preCadastros.filter((p) => {
    const n = normTxt(p.situacao.nome);
    return !p.situacao.cancela && (p.situacao.finaliza || (n.includes("aprov") && !n.includes("reprov")));
  }).length;
  const qtdPreCondicionados = preCadastros.filter((p) => {
    const n = normTxt(p.situacao.nome);
    return !p.situacao.cancela && !p.situacao.finaliza && n.includes("condic");
  }).length;
  const qtdAprovCond = qtdPreAprovados + qtdPreCondicionados;
  const valorAprovCond = preCadastros
    .filter((p) => {
      const n = normTxt(p.situacao.nome);
      return !p.situacao.cancela && (p.situacao.finaliza || (n.includes("aprov") && !n.includes("reprov")) || n.includes("condic"));
    })
    .reduce((acc, p) => acc + Number(p.valorFinanciamento ?? p.valorAvaliacao ?? 0), 0);

  const pct = (parte: number, base: number) => (base > 0 ? Number(((parte / base) * 100).toFixed(1)) : 0);

  const corretoresFunilMap = new Map<string, string>();
  for (const l of leads) {
    if (l.corretor) corretoresFunilMap.set(l.corretor.id, l.corretor.nome);
  }
  for (const p of preCadastros) {
    if (p.corretor) corretoresFunilMap.set(p.corretor.id, p.corretor.nome);
  }
  for (const r of reservas) {
    if (r.corretor) corretoresFunilMap.set(r.corretor.id, r.corretor.nome);
  }
  const corretoresFunil = [...corretoresFunilMap.entries()]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const classificarCanal = (origem?: string | null, midia?: string | null) => {
    const txt = `${normTxt(origem)} ${normTxt(midia)}`;
    if (txt.includes("olx")) return "olx";
    if (txt.includes("face") || txt.includes("insta") || txt.includes("meta")) return "face";
    if (txt.includes("trafego") || txt.includes("google") || txt.includes("ads") || txt.includes("site") || txt.includes("portal") || txt.includes("zap")) return "trafego";
    if (txt.includes("lista") || txt.includes("planilha") || txt.includes("import") || txt.includes("manual") || txt.includes("lead")) return "leads_listas";
    if (txt.includes("indicac") || txt.includes("parceiro")) return "indicacao";
    return "organico";
  };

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
      leads: leads.map((l) => ({
        criadoEm: l.criadoEm.toISOString(),
        corretorId: l.corretor?.id ?? null,
        canal: classificarCanal(l.origem, l.midia),
      })),
      preCadastros: preCadastros.map((p) => {
        const n = normTxt(p.situacao.nome);
        const aprovado = !p.situacao.cancela && (p.situacao.finaliza || (n.includes("aprov") && !n.includes("reprov")));
        const condicionado = !p.situacao.cancela && !aprovado && n.includes("condic");
        return {
          criadoEm: p.criadoEm.toISOString(),
          corretorId: p.corretorId ?? null,
          aprovado,
          condicionado,
          valor: Number(p.valorFinanciamento ?? p.valorAvaliacao ?? 0),
        };
      }),
      vendas: reservas
        .filter((r) => r.situacao.finaliza)
        .map((r) => ({
          criadoEm: r.criadoEm.toISOString(),
          corretorId: r.corretor?.id ?? null,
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
      preTotal: preAtivos.length,
      preAprovados: preAprovados.length,
      valorPreAprovado,
      repassesEmAndamento: repassesAtivos.length - repassesLiquidados.length,
      repassesLiquidados: repassesLiquidados.length,
      valorRepasseEmAndamento,
      valorRepasseLiquidado,
    },
    saudeSla: {
      leadsAtivos: leadsAtivos.length,
      leadsNoPrazo,
      leadsVencidosSla,
      leadsSemRetorno48h,
      npsScore,
      totalRespostasNps: notas.length,
    },
  };
}
