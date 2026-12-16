"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, CalendarRange, DollarSign, Filter, TrendingUp, UserRound } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface DadosFunilPersonalizado {
  canais: Array<{ chave: string; nome: string; quantidade: number; percentual: number }>;
  prospeccao: number;
  documentacao: number;
  aprovados: number;
  condicionados: number;
  aprovCond: number;
  vendas: number;
  vgvVendas: number;
  valorAprovCond: number;
  taxaProspeccaoDoc: number;
  taxaDocAprovCond: number;
  taxaAprovCondVendas: number;
  taxaGeralVendas: number;
  corretores?: Array<{ id: string; nome: string }>;
  registros?: {
    leads: Array<{ criadoEm: string; corretorId: string | null; canal: string }>;
    preCadastros: Array<{
      criadoEm: string;
      corretorId: string | null;
      aprovado: boolean;
      condicionado: boolean;
      valor: number;
    }>;
    vendas: Array<{ criadoEm: string; corretorId: string | null; valor: number }>;
  };
}

type PeriodoFiltro = "todos" | "mes" | "7d" | "30d" | "personalizado";

const CANAIS_ORDEM = [
  { chave: "olx", nome: "OLX" },
  { chave: "face", nome: "FACE" },
  { chave: "trafego", nome: "TRÁFEGO" },
  { chave: "leads_listas", nome: "LEADS / LISTAS" },
  { chave: "indicacao", nome: "INDICAÇÃO" },
  { chave: "organico", nome: "ORGÂNICO" },
] as const;

const COR_CANAL: Record<string, string> = {
  olx: "border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300",
  face: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  trafego: "border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  leads_listas: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  indicacao: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  organico: "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

function badgeMeta(real: number, meta: number) {
  const atingiu = real >= meta;
  return (
    <Badge
      variant="outline"
      className={
        atingiu
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      }
    >
      Meta {meta}%
    </Badge>
  );
}

const pct = (parte: number, base: number) => (base > 0 ? Number(((parte / base) * 100).toFixed(1)) : 0);
const sel = "h-8 rounded-md border border-input bg-background px-2 text-xs shadow-2xs";

export function FunilPersonalizadoCard({ base, dados }: { base: string; dados: DadosFunilPersonalizado }) {
  const [periodo, setPeriodo] = useState<PeriodoFiltro>("todos");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [corretorId, setCorretorId] = useState("");

  const calculado = useMemo(() => {
    const reg = dados.registros;
    if (!reg || (periodo === "todos" && !corretorId)) {
      return dados;
    }

    const agora = new Date();
    let inicioMs: number | null = null;
    let fimMs: number | null = null;

    if (periodo === "mes") {
      inicioMs = new Date(agora.getFullYear(), agora.getMonth(), 1).getTime();
    } else if (periodo === "7d") {
      inicioMs = agora.getTime() - 7 * 86_400_000;
    } else if (periodo === "30d") {
      inicioMs = agora.getTime() - 30 * 86_400_000;
    } else if (periodo === "personalizado") {
      if (dataInicio) inicioMs = new Date(`${dataInicio}T00:00:00`).getTime();
      if (dataFim) fimMs = new Date(`${dataFim}T23:59:59.999`).getTime();
    }

    const passa = (item: { criadoEm: string; corretorId: string | null }) => {
      if (corretorId && item.corretorId !== corretorId) return false;
      const ms = new Date(item.criadoEm).getTime();
      if (inicioMs !== null && ms < inicioMs) return false;
      if (fimMs !== null && ms > fimMs) return false;
      return true;
    };

    const leadsF = reg.leads.filter(passa);
    const pcsF = reg.preCadastros.filter(passa);
    const vendasF = reg.vendas.filter(passa);

    const prospeccao = leadsF.length;
    const documentacao = pcsF.length;
    const aprovados = pcsF.filter((p) => p.aprovado).length;
    const condicionados = pcsF.filter((p) => p.condicionado).length;
    const aprovCond = aprovados + condicionados;
    const valorAprovCond = pcsF.filter((p) => p.aprovado || p.condicionado).reduce((acc, p) => acc + p.valor, 0);
    const vendas = vendasF.length;
    const vgvVendas = vendasF.reduce((acc, v) => acc + v.valor, 0);

    const mapa = new Map<string, number>();
    for (const l of leadsF) mapa.set(l.canal, (mapa.get(l.canal) ?? 0) + 1);
    const canais = CANAIS_ORDEM.map((c) => {
      const quantidade = mapa.get(c.chave) ?? 0;
      return { chave: c.chave, nome: c.nome, quantidade, percentual: pct(quantidade, prospeccao) };
    });

    return {
      ...dados,
      canais,
      prospeccao,
      documentacao,
      aprovados,
      condicionados,
      aprovCond,
      vendas,
      vgvVendas,
      valorAprovCond,
      taxaProspeccaoDoc: pct(documentacao, prospeccao),
      taxaDocAprovCond: pct(aprovCond, documentacao),
      taxaAprovCondVendas: pct(vendas, aprovCond),
      taxaGeralVendas: pct(vendas, prospeccao),
    };
  }, [dados, periodo, dataInicio, dataFim, corretorId]);

  const etapas = [
    {
      titulo: "PROSPECÇÃO",
      subtitulo: "Leads captados",
      quantidade: calculado.prospeccao,
      extra: "100% do topo",
      href: `${base}/leads`,
      cor: "from-sky-600 to-blue-700 text-white",
      clip: "polygon(0% 0%, 100% 0%, 91% 100%, 9% 100%)",
      conversao: null as null | { de: string; taxa: number; meta: number },
    },
    {
      titulo: "DOCUMENTAÇÃO",
      subtitulo: "Pastas em análise",
      quantidade: calculado.documentacao,
      extra: `${calculado.taxaProspeccaoDoc}% da prospecção`,
      href: `${base}/pre-cadastros/kanban`,
      cor: "from-indigo-600 to-violet-700 text-white",
      clip: "polygon(9% 0%, 91% 0%, 82% 100%, 18% 100%)",
      conversao: { de: "Prospecção → Doc.", taxa: calculado.taxaProspeccaoDoc, meta: 10 },
    },
    {
      titulo: "APROV / COND",
      subtitulo: `${calculado.aprovados} aprov. · ${calculado.condicionados} cond.`,
      quantidade: calculado.aprovCond,
      extra: calculado.valorAprovCond > 0 ? formatarMoeda(calculado.valorAprovCond) : `${calculado.taxaDocAprovCond}% da doc.`,
      href: `${base}/pre-cadastros/kanban`,
      cor: "from-amber-500 to-orange-600 text-white",
      clip: "polygon(18% 0%, 82% 0%, 73% 100%, 27% 100%)",
      conversao: { de: "Doc. → Aprov/Cond", taxa: calculado.taxaDocAprovCond, meta: 20 },
    },
    {
      titulo: "VENDAS",
      subtitulo: "Contratos fechados",
      quantidade: calculado.vendas,
      extra: `${calculado.taxaGeralVendas}% conversão geral`,
      href: `${base}/reservas`,
      cor: "from-red-600 to-rose-700 text-white",
      clip: "polygon(27% 0%, 73% 0%, 60% 100%, 40% 100%)",
      conversao: { de: "Aprov/Cond → Vendas", taxa: calculado.taxaAprovCondVendas, meta: 50 },
    },
  ];

  const corretores = dados.corretores ?? [];

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Filter className="size-4 text-primary" /> Funil Personalizado — Captação até Vendas
            </CardTitle>
            <CardDescription>
              Canais de entrada (OLX, Face, Tráfego, Leads/Listas, Indicação, Orgânico) → Prospecção → Documentação → Aprov/Cond → Vendas (R$)
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
            <DollarSign className="size-4 text-emerald-600 dark:text-emerald-400" />
            <div className="leading-tight">
              <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">VGV em Vendas</span>
              <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatarMoeda(calculado.vgvVendas)}
              </span>
            </div>
          </div>
        </div>

        {/* Barra de filtros de Período e Corretor */}
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2">
          <div className="flex flex-wrap items-center gap-1">
            <CalendarRange className="mr-1 size-3.5 text-muted-foreground" />
            {(
              [
                ["todos", "Todo o período"],
                ["mes", "Este mês"],
                ["7d", "7 dias"],
                ["30d", "30 dias"],
                ["personalizado", "Personalizado"],
              ] as const
            ).map(([k, rotulo]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriodo(k)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  periodo === k
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>

          {periodo === "personalizado" && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <input
                type="date"
                aria-label="Data inicial"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className={sel}
              />
              <span className="text-muted-foreground">até</span>
              <input
                type="date"
                aria-label="Data final"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className={sel}
              />
            </div>
          )}

          {corretores.length > 1 && (
            <div className="ml-auto flex items-center gap-1.5">
              <UserRound className="size-3.5 text-muted-foreground" />
              <select
                aria-label="Filtrar por corretor"
                value={corretorId}
                onChange={(e) => setCorretorId(e.target.value)}
                className={sel}
              >
                <option value="">Todos os corretores ({corretores.length})</option>
                {corretores.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="grid gap-5">
        {/* Fontes de entrada no topo do funil */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {calculado.canais.map((c) => (
            <div key={c.chave} className="flex flex-col items-center gap-1">
              <div
                className={`flex w-full flex-col items-center rounded-lg border px-2 py-2 text-center shadow-2xs ${
                  COR_CANAL[c.chave] ?? "border-border bg-muted/40"
                }`}
              >
                <span className="text-[11px] font-bold tracking-wide">{c.nome}</span>
                <span className="text-lg font-extrabold leading-tight tabular-nums">{c.quantidade}</span>
                <span className="text-[10px] opacity-80 tabular-nums">{c.percentual}%</span>
              </div>
              <ArrowDown className="size-3.5 text-muted-foreground/70" />
            </div>
          ))}
        </div>

        {/* Funil visual em pirâmide invertida + taxas de conversão ao lado */}
        <div className="grid gap-4 lg:grid-cols-[1fr_290px] lg:items-center">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-1.5">
            {etapas.map((etapa) => (
              <Link
                key={etapa.titulo}
                href={etapa.href}
                style={{ clipPath: etapa.clip }}
                className={`group flex min-h-[76px] flex-col items-center justify-center bg-gradient-to-r px-6 py-2.5 text-center shadow-sm transition hover:brightness-110 ${etapa.cor}`}
              >
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-extrabold tracking-wider sm:text-base">{etapa.titulo}</span>
                  <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-sm font-bold tabular-nums sm:text-base">
                    {etapa.quantidade}
                  </span>
                </div>
                <span className="text-[11px] text-white/90">
                  {etapa.subtitulo} · {etapa.extra}
                </span>
              </Link>
            ))}
          </div>

          {/* Painel lateral de conversões (10% · 20% · 50/50 · R$) */}
          <div className="grid gap-2.5">
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <TrendingUp className="size-3.5 text-primary" /> Taxas de Conversão
              </p>
              <div className="grid gap-2.5">
                {etapas
                  .filter((e) => e.conversao !== null)
                  .map((e) => (
                    <div key={e.titulo} className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                          <ArrowRight className="size-3 shrink-0 text-primary" />
                          <span className="truncate">{e.conversao!.de}</span>
                        </p>
                        <p className="text-lg font-bold tabular-nums">{e.conversao!.taxa}%</p>
                      </div>
                      {badgeMeta(e.conversao!.taxa, e.conversao!.meta)}
                    </div>
                  ))}
              </div>
            </div>

            <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-700 dark:text-red-300">
                Resultado Financeiro (R$)
              </p>
              <p className="mt-1 text-xl font-extrabold text-red-700 dark:text-red-300 tabular-nums">
                {formatarMoeda(calculado.vgvVendas)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {calculado.vendas} venda(s) · Conversão geral de <strong>{calculado.taxaGeralVendas}%</strong>
              </p>
              {calculado.valorAprovCond > 0 && (
                <p className="mt-1 border-t border-red-500/20 pt-1 text-xs text-muted-foreground">
                  Em crédito Aprov/Cond: <strong className="text-foreground">{formatarMoeda(calculado.valorAprovCond)}</strong>
                </p>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
