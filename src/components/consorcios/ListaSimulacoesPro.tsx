"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  alterarStatusSimulacaoAction,
  duplicarSimulacaoAction,
  excluirSimulacaoAction,
} from "@/app/actions/consorcio-pro";
import { formatarDataHora, formatarMoeda, linkWhatsApp } from "@/lib/format";
import { calcularSimulacaoPro, TIPOS_BEM_CONSORCIO, type ParametrosSimulacaoPro, type TipoBemConsorcio } from "@/modules/consorcios/motor-pro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export interface SimulacaoItem {
  id: string;
  tokenPublico: string;
  nome: string;
  clienteNome: string;
  clienteTelefone: string | null;
  clienteEmail: string | null;
  leadId: string | null;
  modo: string;
  tipoBem: string;
  administradora: string;
  valorCredito: number;
  qtdCotas: number;
  prazoMeses: number;
  parcelaInicial: number;
  parcelaPosContemplacao: number;
  creditoLiquido: number;
  status: string;
  parametros: ParametrosSimulacaoPro;
  visualizacoes: number;
  ultimaVisualizacaoEm: string | null;
  historicoVisualizacoes: Array<{ em: string }>;
  tempoPorSlide?: Record<string, number>;
  corretorId: string;
  corretorNome: string;
  criadoEm: string;
  atualizadoEm: string;
}

const STATUS_BADGE: Record<string, { nome: string; cls: string }> = {
  RASCUNHO: { nome: "Rascunho", cls: "bg-muted text-muted-foreground" },
  EM_ANALISE: { nome: "Em Análise", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  APROVADA: { nome: "Aprovada", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  REJEITADA: { nome: "Rejeitada", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" },
  VENDIDA: { nome: "Vendida", cls: "bg-emerald-600 text-white border-emerald-600" },
};

const MODO_LABEL: Record<string, string> = {
  NOVO: "Novo Consórcio",
  CONTEMPLADO: "Contemplado",
  ESTRUTURADA: "Estruturada",
};

function formatarSegundosSlide(seg: number) {
  if (seg < 60) return `${seg}s`;
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

export function ListaSimulacoesPro({
  perfil,
  base,
  simulacoes,
}: {
  perfil: Perfil;
  base: string;
  simulacoes: SimulacaoItem[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [filtroModo, setFiltroModo] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [historicoModal, setHistoricoModal] = useState<SimulacaoItem | null>(null);
  const [excluindo, setExcluindo] = useState<SimulacaoItem | null>(null);

  const filtradas = useMemo(() => {
    const termo = q.trim().toLowerCase();
    return simulacoes.filter((s) => {
      if (filtroModo && s.modo !== filtroModo) return false;
      if (filtroStatus && s.status !== filtroStatus) return false;
      if (termo) {
        const alvo = `${s.nome} ${s.clienteNome} ${s.administradora} ${s.corretorNome}`.toLowerCase();
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
  }, [simulacoes, q, filtroModo, filtroStatus]);

  const totalAprovadas = simulacoes.filter((s) => s.status === "APROVADA" || s.status === "VENDIDA").length;
  const totalVendidas = simulacoes.filter((s) => s.status === "VENDIDA").length;
  const taxa = simulacoes.length > 0 ? Number(((totalVendidas / simulacoes.length) * 100).toFixed(1)) : 0;

  function urlPublica(token: string) {
    if (typeof window === "undefined") return `/simulacao/${token}`;
    return `${window.location.origin}/simulacao/${token}`;
  }

  async function copiarLink(token: string) {
    try {
      await navigator.clipboard.writeText(urlPublica(token));
      toast.success("Link da apresentação copiado!");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  function mudarStatus(id: string, novoStatus: string, msg: string) {
    startTransition(async () => {
      const r = await alterarStatusSimulacaoAction(perfil, id, novoStatus);
      if (!r.ok) return void toast.error(r.erro);
      toast.success(msg);
      router.refresh();
    });
  }

  function duplicar(id: string) {
    startTransition(async () => {
      const r = await duplicarSimulacaoAction(perfil, id);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Simulação duplicada!");
      router.refresh();
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const s = excluindo;
    startTransition(async () => {
      const r = await excluirSimulacaoAction(perfil, s.id);
      if (!r.ok) return void toast.error(r.erro);
      setExcluindo(null);
      toast.success("Simulação excluída.");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Minhas Simulações</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie propostas salvas, compartilhe links interativos com rastreio de abertura e marque vendas fechadas.
          </p>
        </div>
        <Button asChild>
          <Link href={`${base}/simulador`}>
            <Plus className="size-4" /> Nova Simulação
          </Link>
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="text-xs">Total de simulações</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{simulacoes.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="text-xs">Aprovadas / Vendidas</CardDescription>
            <CardTitle className="text-2xl text-emerald-600 tabular-nums">
              {totalAprovadas} <span className="text-sm font-normal text-muted-foreground">({totalVendidas} vendidas)</span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="text-xs">Taxa de conversão em venda</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{taxa}%</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por cliente, título ou administradora…"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <select
          aria-label="Filtrar por modo"
          value={filtroModo}
          onChange={(e) => setFiltroModo(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="">Todos os modos</option>
          <option value="NOVO">Novo Consórcio</option>
          <option value="CONTEMPLADO">Contemplado</option>
          <option value="ESTRUTURADA">Estruturada</option>
        </select>
        <select
          aria-label="Filtrar por status"
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="">Todos os status</option>
          {Object.entries(STATUS_BADGE).map(([k, v]) => (
            <option key={k} value={k}>
              {v.nome}
            </option>
          ))}
        </select>
      </div>

      {/* Lista */}
      {filtradas.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma simulação encontrada. Clique em <strong>+ Nova Simulação</strong> para criar a primeira proposta!
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtradas.map((s) => {
            const st = STATUS_BADGE[s.status] ?? STATUS_BADGE.RASCUNHO;
            const calc = calcularSimulacaoPro(s.parametros);
            const mostraAdesao = calc.adesaoValor > 0 && s.modo !== "CONTEMPLADO";
            const wa = linkWhatsApp(
              s.clienteTelefone,
              `Olá ${s.clienteNome.split(" ")[0]}! Preparei sua apresentação interativa de consórcio (${s.administradora} · ${formatarMoeda(s.valorCredito)}). Acesse aqui: ${urlPublica(s.tokenPublico)}`,
            );
            return (
              <Card key={s.id}>
                <CardContent className="grid gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{s.nome}</h3>
                        <Badge variant="outline" className={st.cls}>
                          {st.nome}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px]">
                          {MODO_LABEL[s.modo] ?? s.modo}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {TIPOS_BEM_CONSORCIO[s.tipoBem as TipoBemConsorcio] ?? s.tipoBem}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Cliente: <strong className="text-foreground">{s.clienteNome}</strong> · {s.administradora} · Consultor:{" "}
                        {s.corretorNome} · {formatarDataHora(s.criadoEm)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-right">
                      <div>
                        <span className="block text-[10px] uppercase text-muted-foreground">Crédito Total</span>
                        <span className="text-sm font-bold tabular-nums">{formatarMoeda(s.valorCredito)}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-muted-foreground">
                          {calc.modoAdesao === "DILUIDA_12" && mostraAdesao
                            ? "1ª–12ª (Diluída)"
                            : calc.modoAdesao === "DILUIDA_2" && mostraAdesao
                              ? "1ª e 2ª (50/50)"
                              : "Parcela Inicial"}
                        </span>
                        <span className="text-sm font-bold text-primary tabular-nums">{formatarMoeda(calc.parcelaInicial)}</span>
                        {mostraAdesao && (
                          <span className="block text-[10px] text-muted-foreground tabular-nums">
                            {calc.modoAdesao === "DILUIDA_12"
                              ? `13ª+: ${formatarMoeda(calc.parcelaBaseReduzida)}`
                              : calc.modoAdesao === "DILUIDA_2"
                                ? `3ª+: ${formatarMoeda(calc.parcelaBaseReduzida)}`
                                : `Diluída 12x: ${formatarMoeda(calc.parcelaDiluida12)}`}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-muted-foreground">Crédito Líquido</span>
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                          {formatarMoeda(s.creditoLiquido)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                    <button
                      type="button"
                      onClick={() => setHistoricoModal(s)}
                      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    >
                      <Eye className="size-3.5 text-primary" />
                      {s.visualizacoes > 0
                        ? `Visualizada ${s.visualizacoes}x · última em ${formatarDataHora(s.ultimaVisualizacaoEm)}`
                        : "Ainda não aberta pelo cliente"}
                    </button>

                    {s.tempoPorSlide && Object.keys(s.tempoPorSlide).length > 0 && (
                      <div className="flex w-full flex-wrap items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <Clock className="size-3 text-primary" /> Tempo por slide:
                        </span>
                        {Object.entries(s.tempoPorSlide)
                          .sort((a, b) => Number(b[1]) - Number(a[1]))
                          .map(([slideNome, segs]) => (
                            <span key={slideNome} className="rounded-full border bg-muted/40 px-2 py-0.5 tabular-nums">
                              {slideNome}: <strong className="text-foreground">{formatarSegundosSlide(Number(segs) || 0)}</strong>
                            </span>
                          ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                        <Link href={`${base}/simulador?editar=${s.id}`}>
                          <Pencil className="size-3" /> Editar
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                        <Link href={`/simulacao/${s.tokenPublico}`} target="_blank">
                          <ExternalLink className="size-3" /> Abrir apresentação
                        </Link>
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => copiarLink(s.tokenPublico)}>
                        <Copy className="size-3" /> Copiar link
                      </Button>
                      {wa && (
                        <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                          <a href={wa} target="_blank" rel="noreferrer">
                            <MessageCircle className="size-3 text-emerald-600" /> WhatsApp
                          </a>
                        </Button>
                      )}
                      <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" disabled={pendente} onClick={() => duplicar(s.id)}>
                        <CopyPlus className="size-3" /> Duplicar
                      </Button>
                      {s.status !== "VENDIDA" && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 gap-1 bg-emerald-600 px-2 text-xs text-white hover:bg-emerald-700"
                          disabled={pendente}
                          onClick={() =>
                            mudarStatus(s.id, "VENDIDA", "Simulação marcada como Vendida! Comissão gerada automaticamente.")
                          }
                        >
                          <CheckCircle2 className="size-3" /> Marcar Vendida
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7 text-destructive hover:text-destructive"
                        disabled={pendente}
                        onClick={() => setExcluindo(s)}
                        title="Excluir simulação"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal histórico de visualizações do cliente */}
      <Dialog open={!!historicoModal} onOpenChange={(o) => !o && setHistoricoModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Histórico de análises do cliente</DialogTitle>
          </DialogHeader>
          {historicoModal && (
            <div className="grid gap-3 text-sm">
              <p className="text-xs text-muted-foreground">
                <strong>{historicoModal.clienteNome}</strong> · {historicoModal.nome} ({historicoModal.visualizacoes} abertura(s))
              </p>
              {historicoModal.historicoVisualizacoes.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  O cliente ainda não abriu o link da apresentação.
                </p>
              ) : (
                <ul className="grid max-h-60 gap-1.5 overflow-y-auto">
                  {historicoModal.historicoVisualizacoes.map((h, i) => (
                    <li key={i} className="flex items-center justify-between rounded border px-2.5 py-1.5 text-xs">
                      <span>Abertura #{historicoModal.historicoVisualizacoes.length - i}</span>
                      <span className="font-medium tabular-nums">{formatarDataHora(h.em)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir simulação?"
        descricao={excluindo ? `Deseja excluir a simulação "${excluindo.nome}" de ${excluindo.clienteNome}?` : undefined}
        rotuloConfirmar="Excluir simulação"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </div>
  );
}
