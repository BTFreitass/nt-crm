"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Award,
  BarChart3,
  Building2,
  Eye,
  EyeOff,
  Flame,
  GripVertical,
  Landmark,
  Layers,
  PieChart,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import { FunilPersonalizadoCard, type DadosFunilPersonalizado } from "@/components/dashboard/FunilPersonalizadoCard";
import { RelatorioReuniaoCard } from "@/components/dashboard/RelatorioReuniaoCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface DadosDashboardExecutivo {
  kpis: {
    vgvVendido: number;
    qtdVendas: number;
    vgvEmNegociacao: number;
    qtdNegociacao: number;
    ticketMedio: number;
    taxaConversao: number;
    totalLeads: number;
    leadsNovosMes: number;
    leadsSemRetorno48h: number;
  };
  evolucaoMensal: Array<{ chave: string; rotulo: string; leads: number; vendas: number; vgv: number }>;
  funil: Array<{ id: string; nome: string; cor: string; quantidade: number; valorEstimado: number }>;
  funilPersonalizado: DadosFunilPersonalizado;
  origens: Array<{ origem: string; quantidade: number; percentual: number }>;
  empreendimentos: Array<{ nome: string; leads: number; reservas: number; vgv: number }>;
  estoqueUnidades: Array<{ chave: string; nome: string; cor: string; quantidade: number }>;
  rankingCorretores: Array<{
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
    conversao: number;
    conversaoPasta: number;
    taxaAprovacaoPasta: number;
    metaVgv: number;
    percentualMeta: number;
  }>;
  qualidadeLeads: Array<{ classe: string; cor: string; quantidade: number; percentual: number }>;
  creditoRepasse: {
    preTotal: number;
    preAprovados: number;
    valorPreAprovado: number;
    repassesEmAndamento: number;
    repassesLiquidados: number;
    valorRepasseEmAndamento: number;
    valorRepasseLiquidado: number;
  };
  saudeSla: {
    leadsAtivos: number;
    leadsNoPrazo: number;
    leadsVencidosSla: number;
    leadsSemRetorno48h: number;
    npsScore: number | null;
    totalRespostasNps: number;
  };
}

type WidgetId =
  | "kpis"
  | "funil_personalizado"
  | "relatorio_reuniao"
  | "leads_mes"
  | "vgv_mes"
  | "linhas_comparativo"
  | "funil"
  | "qualidade_leads"
  | "estoque_donut"
  | "ranking_corretores"
  | "credito_repasse"
  | "saude_sla"
  | "origens"
  | "empreendimentos";

type AbaDashboard = "TODOS" | "CRM" | "GERENCIAL" | "CREDITO";

const WIDGETS_PADRAO: { id: WidgetId; titulo: string; aba: Exclude<AbaDashboard, "TODOS">; larguraPadrao: 1 | 2 }[] = [
  { id: "kpis", titulo: "Indicadores principais (KPIs)", aba: "GERENCIAL", larguraPadrao: 2 },
  { id: "funil_personalizado", titulo: "Funil Personalizado (Canais → Prospecção → Doc. → Aprov/Cond → Vendas)", aba: "CRM", larguraPadrao: 2 },
  { id: "relatorio_reuniao", titulo: "Relatório de Reunião Semanal & Fechamento do Mês (PDF / Excel)", aba: "GERENCIAL", larguraPadrao: 2 },
  { id: "funil", titulo: "Funil Comercial (Qtd + Valor R$)", aba: "CRM", larguraPadrao: 2 },
  { id: "qualidade_leads", titulo: "Classificação de Qualidade dos Leads", aba: "CRM", larguraPadrao: 1 },
  { id: "saude_sla", titulo: "Saúde do SLA & NPS", aba: "CRM", larguraPadrao: 1 },
  { id: "linhas_comparativo", titulo: "Evolução Comparativa (Linhas: Leads x Vendas)", aba: "GERENCIAL", larguraPadrao: 2 },
  { id: "estoque_donut", titulo: "Estoque de Unidades (Rosca)", aba: "CREDITO", larguraPadrao: 1 },
  { id: "credito_repasse", titulo: "Crédito & Repasses (CCA)", aba: "CREDITO", larguraPadrao: 1 },
  { id: "ranking_corretores", titulo: "Performance de Corretores (Leads · Pastas · VGV)", aba: "GERENCIAL", larguraPadrao: 2 },
  { id: "origens", titulo: "Leads por Origem", aba: "CRM", larguraPadrao: 1 },
  { id: "leads_mes", titulo: "Leads recebidos por mês", aba: "CRM", larguraPadrao: 1 },
  { id: "vgv_mes", titulo: "VGV gerado por mês", aba: "GERENCIAL", larguraPadrao: 1 },
  { id: "empreendimentos", titulo: "Desempenho por Empreendimento", aba: "CREDITO", larguraPadrao: 2 },
];

type ConfigDashboard = {
  ordem: WidgetId[];
  ocultos: WidgetId[];
  larguras?: Partial<Record<WidgetId, 1 | 2>>;
};

const PADRAO: ConfigDashboard = {
  ordem: WIDGETS_PADRAO.map((w) => w.id),
  ocultos: [],
  larguras: Object.fromEntries(WIDGETS_PADRAO.map((w) => [w.id, w.larguraPadrao])) as Partial<Record<WidgetId, 1 | 2>>,
};

function parseConfig(raw: string | null): ConfigDashboard {
  if (!raw) return PADRAO;
  try {
    const parsed = JSON.parse(raw) as Partial<ConfigDashboard>;
    const validos = new Set<WidgetId>(PADRAO.ordem);
    const ordem = Array.isArray(parsed.ordem)
      ? (parsed.ordem.filter((id): id is WidgetId => validos.has(id as WidgetId)) as WidgetId[])
      : [];
    for (const id of PADRAO.ordem) {
      if (!ordem.includes(id)) {
        if (id === "funil_personalizado") ordem.splice(Math.min(1, ordem.length), 0, id);
        else ordem.push(id);
      }
    }
    const ocultos = Array.isArray(parsed.ocultos)
      ? (parsed.ocultos.filter((id): id is WidgetId => validos.has(id as WidgetId)) as WidgetId[])
      : [];
    const larguras = { ...PADRAO.larguras, ...(parsed.larguras ?? {}) };
    return { ordem, ocultos, larguras };
  } catch {
    return PADRAO;
  }
}

function WidgetArrastavel({
  id,
  editando,
  largura,
  onAlternarLargura,
  onOcultar,
  children,
}: {
  id: WidgetId;
  editando: boolean;
  largura: 1 | 2;
  onAlternarLargura: () => void;
  onOcultar: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative min-w-0 transition-shadow ${largura === 2 ? "lg:col-span-2" : "lg:col-span-1"} ${
        isDragging ? "z-30 opacity-85 shadow-xl" : ""
      } ${editando ? "rounded-xl ring-1 ring-primary/40 ring-offset-2 ring-offset-background" : ""}`}
    >
      {editando && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 rounded-t-lg bg-primary/10 px-3 py-1.5 text-xs">
          <button
            type="button"
            className="inline-flex cursor-grab items-center gap-1.5 font-semibold text-primary active:cursor-grabbing touch-none"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" />
            Arrastar
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAlternarLargura}
              className="rounded border bg-background px-2 py-0.5 text-[11px] font-medium hover:border-primary"
            >
              {largura === 2 ? "Largura: 2 cols" : "Largura: 1 col"}
            </button>
            <button
              type="button"
              onClick={onOcultar}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <EyeOff className="size-3.5" /> Ocultar
            </button>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

export function DashboardsExecutivos({
  base,
  dados,
}: {
  base: string;
  dados: DadosDashboardExecutivo;
}) {
  const storageKey = `ntcrm_dashboard_cfg_${base}`;
  const [editando, setEditando] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<AbaDashboard>("TODOS");
  const [ordemCorretor, setOrdemCorretor] = useState<"vgv" | "pastasSubidas" | "leads" | "conversao">("vgv");

  const rawSalvo = useSyncExternalStore(
    (onChange) => {
      const handler = () => onChange();
      window.addEventListener("storage", handler);
      window.addEventListener(`ntcrm-dash-${storageKey}`, handler);
      return () => {
        window.removeEventListener("storage", handler);
        window.removeEventListener(`ntcrm-dash-${storageKey}`, handler);
      };
    },
    () => window.localStorage.getItem(storageKey),
    () => null,
  );
  const config = parseConfig(rawSalvo);

  function atualizarConfig(nova: ConfigDashboard) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nova));
      window.dispatchEvent(new Event(`ntcrm-dash-${storageKey}`));
    } catch {
      // ignora erro de localStorage
    }
  }

  function toggleVisivel(id: WidgetId) {
    const jaOculto = config.ocultos.includes(id);
    atualizarConfig({
      ...config,
      ocultos: jaOculto ? config.ocultos.filter((x) => x !== id) : [...config.ocultos, id],
    });
  }

  function alternarLargura(id: WidgetId) {
    const atual = config.larguras?.[id] ?? 1;
    atualizarConfig({
      ...config,
      larguras: { ...(config.larguras ?? {}), [id]: atual === 2 ? 1 : 2 },
    });
  }

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = config.ordem.indexOf(active.id as WidgetId);
    const newIdx = config.ordem.indexOf(over.id as WidgetId);
    if (oldIdx < 0 || newIdx < 0) return;
    atualizarConfig({ ...config, ordem: arrayMove(config.ordem, oldIdx, newIdx) });
  }

  const {
    kpis,
    evolucaoMensal,
    funil,
    funilPersonalizado,
    origens,
    empreendimentos,
    estoqueUnidades,
    rankingCorretores,
    qualidadeLeads,
    creditoRepasse,
    saudeSla,
  } = dados;
  const maxLeadsMes = Math.max(1, ...evolucaoMensal.map((m) => m.leads));
  const maxVgvMes = Math.max(1, ...evolucaoMensal.map((m) => m.vgv));
  const maxEtapa = Math.max(1, ...funil.map((f) => f.quantidade));
  const maxVgvCorr = Math.max(1, ...rankingCorretores.map((c) => c.vgv));
  const totalUnidades = estoqueUnidades.reduce((acc, e) => acc + e.quantidade, 0);

  const abaPorId = new Map(WIDGETS_PADRAO.map((w) => [w.id, w.aba]));
  const visiveis = config.ordem.filter((id) => {
    if (config.ocultos.includes(id)) return false;
    if (abaAtiva !== "TODOS" && abaPorId.get(id) !== abaAtiva) return false;
    return true;
  });

  function renderWidget(id: WidgetId) {
    switch (id) {
      case "funil_personalizado":
        return <FunilPersonalizadoCard base={base} dados={funilPersonalizado} />;

      case "qualidade_leads":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Classificação de Qualidade dos Leads</CardTitle>
              <CardDescription>Separação entre leads não classificados, qualificados, em negociação, ganhos e perdidos.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs">
              {qualidadeLeads.map((q) => (
                <div key={q.classe} className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="size-2.5 rounded-full" style={{ background: q.cor }} />
                    {q.classe}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {q.quantidade} <span className="font-normal text-muted-foreground">({q.percentual}%)</span>
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        );

      case "linhas_comparativo": {
        const w = 520;
        const h = 150;
        const padX = 28;
        const padY = 18;
        const maxVal = Math.max(1, ...evolucaoMensal.map((m) => Math.max(m.leads, m.vendas)));
        const stepX = evolucaoMensal.length > 1 ? (w - padX * 2) / (evolucaoMensal.length - 1) : 0;
        const pt = (val: number, idx: number) =>
          `${padX + idx * stepX},${h - padY - (val / maxVal) * (h - padY * 2)}`;
        const ptsLeads = evolucaoMensal.map((m, i) => pt(m.leads, i)).join(" ");
        const ptsVendas = evolucaoMensal.map((m, i) => pt(m.vendas, i)).join(" ");

        return (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Evolução Comparativa (Linhas: Leads × Vendas)</CardTitle>
                  <CardDescription>Tendência dos últimos 6 meses lado a lado.</CardDescription>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-sky-500" /> Leads
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-primary" /> Vendas/Reservas
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <svg viewBox={`0 0 ${w} ${h + 22}`} className="w-full min-w-[300px] overflow-visible">
                <polyline fill="none" stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={ptsLeads} />
                <polyline fill="none" stroke="#e3261c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={ptsVendas} />
                {evolucaoMensal.map((m, i) => {
                  const cx = padX + i * stepX;
                  const cyL = h - padY - (m.leads / maxVal) * (h - padY * 2);
                  const cyV = h - padY - (m.vendas / maxVal) * (h - padY * 2);
                  return (
                    <g key={m.chave}>
                      <circle cx={cx} cy={cyL} r="4" fill="#0ea5e9" />
                      <circle cx={cx} cy={cyV} r="4" fill="#e3261c" />
                      <text x={cx} y={h + 14} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                        {m.rotulo}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </CardContent>
          </Card>
        );
      }

      case "kpis":
        return (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="min-w-0 border-emerald-500/30 bg-emerald-500/[0.04]">
              <CardHeader className="pb-1">
                <CardDescription>VGV Vendido</CardDescription>
                <CardTitle className="break-words text-xl tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-2xl">
                  {formatarMoeda(kpis.vgvVendido)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {kpis.qtdVendas} venda(s) · Ticket médio {formatarMoeda(kpis.ticketMedio)}
              </CardContent>
            </Card>

            <Card className="min-w-0 border-primary/30 bg-primary/[0.04]">
              <CardHeader className="pb-1">
                <CardDescription>Em Negociação (Reservas Ativas)</CardDescription>
                <CardTitle className="break-words text-xl tabular-nums text-primary sm:text-2xl">{formatarMoeda(kpis.vgvEmNegociacao)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {kpis.qtdNegociacao} reserva(s) em andamento
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <CardDescription>Base de Leads &amp; Conversão</CardDescription>
                <CardTitle className="text-2xl">
                  {kpis.totalLeads}{" "}
                  <span className="text-sm font-normal text-muted-foreground">({kpis.taxaConversao}% conv.)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">+{kpis.leadsNovosMes} novo(s) neste mês</CardContent>
            </Card>

            <Card className={kpis.leadsSemRetorno48h > 0 ? "border-amber-500/40 bg-amber-500/[0.04]" : ""}>
              <CardHeader className="pb-1">
                <CardDescription className="flex items-center gap-1">
                  <Flame className="size-3.5 text-amber-500" /> Leads sem retorno (+48h)
                </CardDescription>
                <CardTitle className="text-2xl text-amber-600 dark:text-amber-400">{kpis.leadsSemRetorno48h}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">Atenção para não perder oportunidades</CardContent>
            </Card>
          </div>
        );

      case "relatorio_reuniao":
        return <RelatorioReuniaoCard funil={dados.funilPersonalizado} />;

      case "estoque_donut": {
        const raio = 46;
        const circunferencia = 2 * Math.PI * raio;
        const segmentos = estoqueUnidades.reduce<
          Array<{ chave: string; cor: string; dash: number; offset: number }>
        >((acc, item) => {
          if (item.quantidade <= 0 || totalUnidades <= 0) return acc;
          const pct = item.quantidade / totalUnidades;
          const dash = pct * circunferencia;
          const offset = acc.reduce((s, x) => s + x.dash, 0);
          acc.push({ chave: item.chave, cor: item.cor, dash, offset });
          return acc;
        }, []);

        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PieChart className="size-4 text-primary" /> Distribuição do Estoque de Unidades (Rosca)
              </CardTitle>
              <CardDescription>Visão proporcional de todas as unidades nos empreendimentos ativos.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-8">
              <div className="relative flex size-36 items-center justify-center">
                <svg viewBox="0 0 120 120" className="size-36 -rotate-90">
                  <circle cx="60" cy="60" r={raio} fill="none" stroke="currentColor" strokeWidth="16" className="text-muted" />
                  {segmentos.map((seg) => (
                    <circle
                      key={seg.chave}
                      cx="60"
                      cy="60"
                      r={raio}
                      fill="none"
                      stroke={seg.cor}
                      strokeWidth="16"
                      strokeDasharray={`${seg.dash} ${circunferencia}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ))}
                </svg>
                <div className="absolute text-center">
                  <p className="text-xl font-bold tabular-nums">{totalUnidades}</p>
                  <p className="text-[10px] text-muted-foreground">unidades</p>
                </div>
              </div>
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                {estoqueUnidades.map((e) => {
                  const pct = totalUnidades > 0 ? Math.round((e.quantidade / totalUnidades) * 100) : 0;
                  return (
                    <div key={e.chave} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="size-2.5 rounded-full" style={{ background: e.cor }} />
                        {e.nome}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {e.quantidade} <span className="font-normal text-muted-foreground">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      }

      case "ranking_corretores": {
        const ordenados = [...rankingCorretores].sort((a, b) => b[ordemCorretor] - a[ordemCorretor] || b.vgv - a.vgv);
        const totalPastas = rankingCorretores.reduce((acc, c) => acc + c.pastasSubidas, 0);
        const totalAprovadas = rankingCorretores.reduce((acc, c) => acc + c.pastasAprovadas, 0);
        const totalVisitas = rankingCorretores.reduce((acc, c) => acc + c.visitas, 0);
        return (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Award className="size-4 text-primary" /> Raio-X de Performance dos Corretores
                  </CardTitle>
                  <CardDescription>
                    Acompanhe leads, atendimentos, visitas, <strong>pastas subidas (pré-cadastros)</strong>, aprovações, vendas, VGV e meta.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(
                    [
                      ["vgv", "Por VGV"],
                      ["pastasSubidas", "Por Pastas"],
                      ["leads", "Por Leads"],
                      ["conversao", "Por Conversão"],
                    ] as const
                  ).map(([k, rotulo]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setOrdemCorretor(k)}
                      className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                        ordemCorretor === k
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <Badge variant="outline">Pastas subidas: {totalPastas}</Badge>
                <Badge variant="outline" className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
                  Pastas aprovadas: {totalAprovadas}
                </Badge>
                <Badge variant="outline">Visitas registradas: {totalVisitas}</Badge>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3">
              {ordenados.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem movimentação de corretores ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="border-b text-[11px] text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-2 text-left">Corretor</th>
                        <th className="px-2 py-2 text-right">Leads</th>
                        <th className="px-2 py-2 text-right">Parados +48h</th>
                        <th className="px-2 py-2 text-right">Visitas / Inter.</th>
                        <th className="px-2 py-2 text-right">Pastas Subidas</th>
                        <th className="px-2 py-2 text-right">Aprovadas</th>
                        <th className="px-2 py-2 text-right">Vendas</th>
                        <th className="px-2 py-2 text-right">VGV / Meta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {ordenados.map((c, idx) => {
                        const pctBar = Math.max(4, Math.round((c.vgv / maxVgvCorr) * 100));
                        return (
                          <tr key={c.id} className="hover:bg-muted/30">
                            <td className="py-2.5 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold">
                                  {idx + 1}
                                </span>
                                <div>
                                  <Link href={`${base}/leads?corretor=${c.id}`} className="font-semibold hover:underline">
                                    {c.nome}
                                  </Link>
                                  <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                                    <div className="h-full rounded-full bg-primary" style={{ width: `${pctBar}%` }} />
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-2 py-2.5 text-right font-semibold tabular-nums">{c.leads}</td>
                            <td className="px-2 py-2.5 text-right tabular-nums">
                              {c.leadsParados48h > 0 ? (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                  {c.leadsParados48h}
                                </span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400">0</span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums text-muted-foreground">
                              <strong className="text-foreground">{c.visitas}</strong> / {c.interacoes}
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums">
                              <span className="font-bold text-sky-600 dark:text-sky-400">{c.pastasSubidas}</span>
                              <span className="block text-[10px] text-muted-foreground">
                                {c.conversaoPasta}% dos leads
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">{c.pastasAprovadas}</span>
                              <span className="block text-[10px] text-muted-foreground">
                                {c.taxaAprovacaoPasta}% aprov.
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums">
                              <span className="font-bold">{c.vendas}</span>
                              <span className="block text-[10px] text-muted-foreground">{c.conversao}% conv.</span>
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {formatarMoeda(c.vgv)}
                              </span>
                              {c.metaVgv > 0 && (
                                <span className="block text-[10px] text-muted-foreground">
                                  {c.percentualMeta}% da meta
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        );
      }

      case "credito_repasse":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="size-4 text-primary" /> Pipeline de Crédito &amp; Repasses (Correspondente CCA)
              </CardTitle>
              <CardDescription>Acompanhe pré-cadastros aprovados e valores em repasse bancário.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">Pré-cadastros Aprovados</p>
                <p className="mt-1 text-xl font-bold">
                  {creditoRepasse.preAprovados}{" "}
                  <span className="text-xs font-normal text-muted-foreground">de {creditoRepasse.preTotal} ativos</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-primary">
                  {formatarMoeda(creditoRepasse.valorPreAprovado)}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">Repasses em Andamento</p>
                <p className="mt-1 text-xl font-bold">{creditoRepasse.repassesEmAndamento}</p>
                <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {formatarMoeda(creditoRepasse.valorRepasseEmAndamento)}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-3.5">
                <p className="text-xs text-muted-foreground">Repasses Liquidados</p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {creditoRepasse.repassesLiquidados}
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatarMoeda(creditoRepasse.valorRepasseLiquidado)}
                </p>
              </div>
            </CardContent>
          </Card>
        );

      case "saude_sla": {
        const pctNoPrazo =
          saudeSla.leadsAtivos > 0 ? Math.round((saudeSla.leadsNoPrazo / saudeSla.leadsAtivos) * 100) : 100;
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-primary" /> Saúde do SLA &amp; Satisfação (NPS)
              </CardTitle>
              <CardDescription>Qualidade do tempo de resposta da equipe e índice de satisfação dos compradores.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Atendimento no prazo</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{pctNoPrazo}%</p>
                <p className="text-[11px] text-muted-foreground">{saudeSla.leadsNoPrazo} de {saudeSla.leadsAtivos} ativos</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">SLA vencido</p>
                <p className="mt-1 text-2xl font-bold text-destructive">{saudeSla.leadsVencidosSla}</p>
                <p className="text-[11px] text-muted-foreground">precisam de ação imediata</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Parados (+48h)</p>
                <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{saudeSla.leadsSemRetorno48h}</p>
                <p className="text-[11px] text-muted-foreground">risco de esfriar</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">NPS Pós-venda</p>
                <p className="mt-1 text-2xl font-bold text-primary">
                  {saudeSla.npsScore !== null ? saudeSla.npsScore : "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {saudeSla.totalRespostasNps > 0 ? `${saudeSla.totalRespostasNps} resposta(s)` : "sem pesquisas ainda"}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      }

      case "leads_mes":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" /> Leads recebidos por mês (últimos 6 meses)
              </CardTitle>
              <CardDescription>Volume mensal de novos leads captados.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex h-44 items-end gap-3 pt-4">
                {evolucaoMensal.map((m) => {
                  const altura = Math.max(6, Math.round((m.leads / maxLeadsMes) * 100));
                  return (
                    <div key={m.chave} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-xs font-bold tabular-nums">{m.leads}</span>
                      <div className="flex h-32 w-full items-end">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-sky-600 to-sky-400 transition-all"
                          style={{ height: `${altura}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground">{m.rotulo}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );

      case "vgv_mes":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-emerald-500" /> VGV gerado por mês (últimos 6 meses)
              </CardTitle>
              <CardDescription>Reservas ativas e vendas fechadas por competência.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex h-44 items-end gap-3 pt-4">
                {evolucaoMensal.map((m) => {
                  const altura = Math.max(6, Math.round((m.vgv / maxVgvMes) * 100));
                  return (
                    <div key={m.chave} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[10px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {m.vgv > 0 ? `${Math.round(m.vgv / 1000)}k` : "0"}
                      </span>
                      <div className="flex h-32 w-full items-end">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-primary to-rose-400 transition-all"
                          style={{ height: `${altura}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground">{m.rotulo}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );

      case "funil":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="size-4 text-primary" /> Funil Comercial: Quantidade e Valor Estimado por Etapa
              </CardTitle>
              <CardDescription>Acompanhe quantos leads e quanto dinheiro (R$) está em cada fase do atendimento.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {funil.map((f) => {
                const pct = Math.max(3, Math.round((f.quantidade / maxEtapa) * 100));
                return (
                  <div key={f.id} className="grid gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="size-2.5 rounded-full" style={{ background: f.cor }} />
                        {f.nome}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <Badge variant="secondary" className="text-[11px]">
                          {f.quantidade} lead(s)
                        </Badge>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatarMoeda(f.valorEstimado)}
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: f.cor }} />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );

      case "origens":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Leads por Origem</CardTitle>
              <CardDescription>Canais que mais geram oportunidades.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5">
              {origens.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem dados de origem ainda.</p>
              ) : (
                origens.map((o) => (
                  <div key={o.origem} className="grid gap-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium">{o.origem}</span>
                      <span className="text-muted-foreground">
                        {o.quantidade} ({o.percentual}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, o.percentual)}%` }} />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        );

      case "empreendimentos":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-primary" /> Desempenho por Empreendimento
              </CardTitle>
              <CardDescription>Leads interessados, reservas/vendas e VGV acumulado.</CardDescription>
            </CardHeader>
            <CardContent>
              {empreendimentos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum empreendimento com movimentação.</p>
              ) : (
                <div className="grid gap-2 text-xs">
                  {empreendimentos.map((e) => (
                    <div key={e.nome} className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <div>
                        <p className="font-semibold">{e.nome}</p>
                        <p className="text-muted-foreground">
                          {e.leads} lead(s) · {e.reservas} reserva(s)/venda(s)
                        </p>
                      </div>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatarMoeda(e.vgv)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <BarChart3 className="size-6 text-primary" />
            Dashboards Executivos
          </h1>
          <p className="text-sm text-muted-foreground">
            12 blocos em abas personalizáveis — escolha a largura (1 ou 2 colunas) e segure e arraste para reordenar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={editando ? "default" : "outline"}
            onClick={() => setEditando((v) => !v)}
            className="gap-1.5"
          >
            <SlidersHorizontal className="size-4" />
            {editando ? "Concluir edição" : "Personalizar dashboard"}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`${base}/leads/kanban`}>Abrir Kanban por mês</Link>
          </Button>
        </div>
      </div>

      {/* Abas por visão (Todos, CRM, Gerencial, Crédito & Estoque) */}
      <div className="flex flex-wrap gap-1.5 border-b pb-3">
        {(
          [
            ["TODOS", "Visão Completa"],
            ["CRM", "CRM & Leads"],
            ["GERENCIAL", "Gerencial & VGV"],
            ["CREDITO", "Crédito & Estoque"],
          ] as const
        ).map(([chave, label]) => (
          <button
            key={chave}
            type="button"
            onClick={() => setAbaAtiva(chave)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              abaAtiva === chave
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Painel de personalização */}
      {editando && (
        <Card className="border-primary/40 bg-primary/[0.03]">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm">Escolher blocos visíveis ({visiveis.length}/{WIDGETS_PADRAO.length})</CardTitle>
                <CardDescription className="text-xs">
                  Ative ou desative qualquer gráfico abaixo e arraste os blocos para reorganizar o layout.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 text-xs"
                onClick={() => atualizarConfig(PADRAO)}
              >
                <RotateCcw className="size-3.5" /> Restaurar padrão
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {WIDGETS_PADRAO.map((w) => {
              const ativo = !config.ocultos.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => toggleVisivel(w.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    ativo
                      ? "border-primary/50 bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ativo ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  {w.titulo}
                </button>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Blocos ordenáveis via segurar e arrastar */}
      {visiveis.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Todos os blocos estão ocultos. Clique em <strong>Personalizar dashboard</strong> para reativar os gráficos que desejar.
          </CardContent>
        </Card>
      ) : (
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={visiveis} strategy={verticalListSortingStrategy}>
            <div className="grid gap-6 lg:grid-cols-2">
              {visiveis.map((id) => (
                <WidgetArrastavel
                  key={id}
                  id={id}
                  editando={editando}
                  largura={config.larguras?.[id] ?? 1}
                  onAlternarLargura={() => alternarLargura(id)}
                  onOcultar={() => toggleVisivel(id)}
                >
                  {renderWidget(id)}
                </WidgetArrastavel>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
