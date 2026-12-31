"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Calendar,
  FileWarning,
  GripVertical,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { cancelarAction, criarColunaKanbanAction, excluirColunaKanbanAction, moverAction, renomearColunaKanbanAction, reordenarColunasKanbanAction } from "@/app/actions/workflow";
import { carregarMaisKanbanAction } from "@/app/actions/kanban";
import { excluirLeadAction } from "@/app/actions/leads";
import { excluirPreCadastroAction } from "@/app/actions/precadastros";
import { listarMensagensAction, type MensagemChat } from "@/app/actions/mensagens";
import type { EntidadeWorkflow } from "@/modules/workflow/workflow.service";
import { ehEtapaBloqueadaParaCorretor, mensagemBloqueioCorretor } from "@/modules/workflow/bloqueio-corretor";
import { Chat } from "@/components/shared/Chat";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import { formatarMoeda } from "@/lib/format";
import { classeEtiqueta } from "@/lib/etiquetas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { Textarea } from "@/components/ui/textarea";

const CORES_COLUNA = ["#0ea5e9", "#3b82f6", "#6366f1", "#8b5cf6", "#14b8a6", "#16a34a", "#eab308", "#f59e0b", "#f97316", "#dc2626", "#ec4899", "#64748b"];

export type CardKanban = {
  id: string;
  titulo: string;
  linhas: string[];
  /** Nome explícito do empreendimento (corrige filtro Empreendimento que antes lia linhas[0] — Etapa 7.10). */
  empreendimento?: string | null;
  indicador?: string;
  dias: number;
  responsavel?: string | null;
  vencido?: boolean;
  docsRecusados?: number;
  /** Permite abrir chat rápido de uma entidade vinculada (ex.: Lead com Pré-cadastro ou Reserva). */
  chatTarget?: { entidade: "PreCadastro" | "Reserva" | "Repasse"; id: string };
  valorImovel?: number | null;
  parcelaEstimada?: number | null;
  /** Etiquetas coloridas do card (Lead.tags / PreCadastro.etiquetas). */
  tags?: string[];
  /** Formato YYYY-MM para filtro e agrupamento mensal no Kanban. */
  mesChave?: string;
  /** Rótulo legível do mês, ex.: "Dez/2026". */
  mesRotulo?: string;
  /** Timestamp exato de criação/chegada (ms) para ordenação por ordem de chegada ou mais recentes. */
  criadoEmMs?: number;
  /** Timestamp exato da última atualização/movimentação (ms). */
  atualizadoEmMs?: number;
  /** Pontuação / temperatura (ex.: score do lead). */
  score?: number;
};

type OrdenacaoKanban =
  | "CHEGADA_RECENTE"
  | "CHEGADA_ANTIGA"
  | "ULTIMA_ATUALIZACAO"
  | "MAIOR_TEMPO_PARADO"
  | "MAIOR_VALOR"
  | "MENOR_VALOR"
  | "ALFABETICA_AZ"
  | "ALFABETICA_ZA";

type PeriodoChegada = "TODOS" | "HOJE" | "7D" | "30D" | "MAIS_30D";
type AlertaFiltro = "TODOS" | "VENCIDOS" | "PARADOS_24H" | "PARADOS_48H" | "DOCS_RECUSADOS";

const OPCOES_ORDENACAO: Array<{ valor: OrdenacaoKanban; rotulo: string }> = [
  { valor: "CHEGADA_ANTIGA", rotulo: "Ordem de chegada (mais antigos primeiro)" },
  { valor: "CHEGADA_RECENTE", rotulo: "Mais recentes primeiro" },
  { valor: "ULTIMA_ATUALIZACAO", rotulo: "Última movimentação" },
  { valor: "MAIOR_TEMPO_PARADO", rotulo: "Mais tempo parado" },
  { valor: "MAIOR_VALOR", rotulo: "Maior valor (R$)" },
  { valor: "MENOR_VALOR", rotulo: "Menor valor (R$)" },
  { valor: "ALFABETICA_AZ", rotulo: "Nome (A → Z)" },
  { valor: "ALFABETICA_ZA", rotulo: "Nome (Z → A)" },
];

function compararCardsKanban(a: CardKanban, b: CardKanban, ordem: OrdenacaoKanban): number {
  const cA = a.criadoEmMs ?? 0;
  const cB = b.criadoEmMs ?? 0;
  const uA = a.atualizadoEmMs ?? cA;
  const uB = b.atualizadoEmMs ?? cB;
  switch (ordem) {
    case "CHEGADA_RECENTE":
      return cB - cA || a.dias - b.dias;
    case "CHEGADA_ANTIGA":
      return cA - cB || b.dias - a.dias;
    case "ULTIMA_ATUALIZACAO":
      return uB - uA || cB - cA;
    case "MAIOR_TEMPO_PARADO":
      return b.dias - a.dias || uA - uB;
    case "MAIOR_VALOR":
      return (b.valorImovel ?? -1) - (a.valorImovel ?? -1) || cB - cA;
    case "MENOR_VALOR":
      return (a.valorImovel ?? Number.MAX_SAFE_INTEGER) - (b.valorImovel ?? Number.MAX_SAFE_INTEGER) || cB - cA;
    case "ALFABETICA_AZ":
      return a.titulo.localeCompare(b.titulo, "pt-BR");
    case "ALFABETICA_ZA":
      return b.titulo.localeCompare(a.titulo, "pt-BR");
  }
}
export type ColunaKanban = {
  id: string;
  nome: string;
  cor: string;
  finaliza?: boolean;
  cancela: boolean;
  permiteAnexoEtapa?: boolean;
  total: number;
  /** Soma financeira calculada diretamente no banco para toda a coluna (Etapa 7.10). */
  valorTotalBanco?: number;
  itens: CardKanban[];
};

const PERGUNTA_CANCELA: Record<EntidadeWorkflow, string> = {
  Lead: "Por que o lead foi perdido?",
  PreCadastro: "Parecer da reprovação",
  Reserva: "Motivo do cancelamento da reserva",
  Repasse: "Motivo do cancelamento do repasse",
  Comissao: "Motivo do cancelamento da comissão",
};

function formatarCompacto(valor: number): string {
  if (valor >= 1_000_000) return `R$ ${(valor / 1_000_000).toFixed(2).replace(".", ",")} M`;
  if (valor >= 1_000) return `R$ ${Math.round(valor / 1_000)} mil`;
  return formatarMoeda(valor);
}

function ehColunaFinal(c: ColunaKanban): boolean {
  return Boolean(c.cancela || /aprovad|reprovad|vendid|conclu|finaliz|cancel|perdid|distrat/i.test(c.nome));
}

function calcularSlaAlerta(dias: number, final: boolean): "atencao" | "critico" | undefined {
  if (final) return undefined;
  if (dias >= 2) return "critico";
  if (dias === 1) return "atencao";
  return undefined;
}

function Cartao({
  card,
  href,
  colunas,
  onMover,
  onAbrirChat,
  onExcluirCard,
  arrastando,
  bloqueadoMover,
  slaAlerta,
}: {
  card: CardKanban;
  href: string;
  colunas: ColunaKanban[];
  onMover: (para: string) => void;
  onAbrirChat?: () => void;
  onExcluirCard?: () => void;
  arrastando?: boolean;
  bloqueadoMover?: boolean;
  slaAlerta?: "atencao" | "critico";
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.id, disabled: Boolean(bloqueadoMover) });
  return (
    <div
      ref={setNodeRef}
      data-kanban-card="true"
      className={cn(
        "w-full min-w-0 overflow-hidden rounded-md border bg-card p-2.5 text-sm shadow-xs transition-shadow hover:border-primary/40",
        slaAlerta === "critico" && "border-l-4 border-l-red-500 bg-red-500/[0.02]",
        slaAlerta === "atencao" && "border-l-4 border-l-amber-500 bg-amber-500/[0.02]",
        isDragging && !arrastando && "opacity-35",
        arrastando && "rotate-1 scale-[1.02] border-primary shadow-xl ring-2 ring-primary/30",
      )}
      data-testid={`card-${card.titulo}`}
    >
      <div className="flex w-full min-w-0 items-start gap-1">
        {bloqueadoMover ? (
          <div
            className="mt-0.5 shrink-0 text-muted-foreground/60"
            title="Card bloqueado para movimentação pelo Corretor (somente visualização)"
          >
            <Lock className="size-3.5" />
          </div>
        ) : (
          <div
            className="mt-0.5 flex size-7 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/60 hover:bg-accent hover:text-primary active:cursor-grabbing touch-none"
            title="Segure e arraste para mover de coluna"
            {...listeners}
            {...attributes}
          >
            <GripVertical className="size-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Link href={href} className="block truncate font-medium hover:underline" title={card.titulo} onPointerDown={(e) => e.stopPropagation()}>
            {card.titulo}
          </Link>
          {card.linhas.filter(Boolean).map((l, i) => (
            <p key={i} className="truncate text-xs text-muted-foreground" title={l}>
              {l}
            </p>
          ))}
          {(card.valorImovel || card.parcelaEstimada) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded bg-muted/60 px-2 py-1 text-[11px]">
              {card.valorImovel ? (
                <span className="font-semibold text-foreground">{formatarMoeda(card.valorImovel)}</span>
              ) : null}
              {card.parcelaEstimada ? (
                <span className="text-primary">~{formatarMoeda(card.parcelaEstimada)}/mês</span>
              ) : null}
            </div>
          )}
          {card.tags && card.tags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {card.tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className={cn(
                    "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none",
                    classeEtiqueta(tag),
                  )}
                >
                  {tag}
                </span>
              ))}
              {card.tags.length > 4 && (
                <span className="rounded-full border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  +{card.tags.length - 4}
                </span>
              )}
            </div>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
            {card.indicador && <span className="font-semibold">{card.indicador}</span>}
            {slaAlerta === "critico" ? (
              <span
                className="inline-flex items-center gap-0.5 rounded bg-red-500/15 px-1.5 py-0.5 font-semibold text-red-700 dark:text-red-300"
                title={`Parado há ${card.dias} dias nesta etapa (>48h)`}
              >
                <AlarmClock className="size-3" /> {card.dias}d parado
              </span>
            ) : slaAlerta === "atencao" ? (
              <span
                className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300"
                title="Parado há mais de 24h nesta etapa"
              >
                <AlarmClock className="size-3" /> {card.dias}d parado
              </span>
            ) : (
              <span>{card.dias}d</span>
            )}
            {card.responsavel && <span className="truncate">· {card.responsavel.split(" ")[0]}</span>}
            {card.vencido && (
              <span className="flex items-center gap-0.5 text-destructive" title="Prazo vencido">
                <AlarmClock className="size-3" /> vencido
              </span>
            )}
            {Boolean(card.docsRecusados && card.docsRecusados > 0) && (
              <span
                className="inline-flex items-center gap-0.5 rounded bg-destructive/15 px-1.5 py-0.5 font-semibold text-destructive"
                title="Há documento(s) recusado(s) aguardando reenvio"
              >
                <FileWarning className="size-3" /> {card.docsRecusados} recusado{card.docsRecusados === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-0.5">
          {onAbrirChat && !arrastando && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-primary"
              title="Abrir chat rápido com Correspondente / Gestor"
              aria-label={`Chat de ${card.titulo}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onAbrirChat();
              }}
            >
              <MessageSquare className="size-3.5" />
            </Button>
          )}
          {!bloqueadoMover && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7" aria-label={`Mover ${card.titulo}`}>
                  <MoreVertical className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                <DropdownMenuLabel>Mover para</DropdownMenuLabel>
                {colunas.map((c) => (
                  <DropdownMenuItem key={c.id} onSelect={() => onMover(c.id)}>
                    <span className="size-2 rounded-full" style={{ background: c.cor }} /> {c.nome}
                  </DropdownMenuItem>
                ))}
                {onExcluirCard && (
                  <DropdownMenuItem className="mt-1 border-t pt-2 text-destructive focus:text-destructive" onSelect={onExcluirCard}>
                    <Trash2 className="size-3.5" /> Excluir
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );
}

type TamanhoColuna = { largura?: number; altura?: number };

function Coluna({
  coluna,
  qtdVisivel,
  somaValor,
  tamanho,
  alturaLivre,
  personalizando,
  bloqueadaCorretor,
  podeExcluirColuna,
  podeMoverEsq,
  podeMoverDir,
  onEditarColuna,
  onMoverColuna,
  onExcluirColuna,
  onRedimensionar,
  onResetarColuna,
  children,
}: {
  coluna: ColunaKanban;
  qtdVisivel: number;
  somaValor: number;
  tamanho?: TamanhoColuna;
  alturaLivre: boolean;
  personalizando: boolean;
  bloqueadaCorretor?: boolean;
  podeExcluirColuna: boolean;
  podeMoverEsq: boolean;
  podeMoverDir: boolean;
  onEditarColuna: () => void;
  onMoverColuna: (dir: -1 | 1) => void;
  onExcluirColuna: () => void;
  onRedimensionar: (novo: TamanhoColuna) => void;
  onResetarColuna: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: coluna.id });
  const largura = tamanho?.largura ?? 280;
  const alturaCustom = tamanho?.altura;

  function iniciarResize(e: React.MouseEvent, eixo: "x" | "y" | "xy") {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const sec = (e.currentTarget as HTMLElement).closest("section");
    const corpo = sec?.querySelector("[data-kanban-body]") as HTMLElement | null;
    const startW = sec?.getBoundingClientRect().width ?? largura;
    const startH = corpo?.getBoundingClientRect().height ?? (alturaCustom ?? 420);

    function aoMover(ev: MouseEvent) {
      const next: TamanhoColuna = { ...tamanho };
      if (eixo === "x" || eixo === "xy") {
        next.largura = Math.round(Math.min(580, Math.max(220, startW + (ev.clientX - startX))));
      }
      if (eixo === "y" || eixo === "xy") {
        next.altura = Math.round(Math.min(1600, Math.max(180, startH + (ev.clientY - startY))));
      }
      onRedimensionar(next);
    }

    function aoSoltar() {
      window.removeEventListener("mousemove", aoMover);
      window.removeEventListener("mouseup", aoSoltar);
    }

    window.addEventListener("mousemove", aoMover);
    window.addEventListener("mouseup", aoSoltar);
  }

  return (
    <section
      ref={setNodeRef}
      style={{ width: `${largura}px`, maxWidth: "calc(100vw - 2rem)" }}
      className={cn("relative flex min-w-0 shrink-0 flex-col overflow-hidden rounded-lg border bg-muted/40", isOver && "ring-2 ring-primary")}
      aria-label={`Coluna ${coluna.nome}`}
      data-testid={`coluna-${coluna.nome}`}
    >
      <header
        className="flex flex-col gap-1 border-b px-3 py-2"
        style={{ borderTop: `3px solid ${coluna.cor}`, borderRadius: "0.5rem 0.5rem 0 0" }}
      >
        <div className="flex items-center gap-1.5">
          {bloqueadaCorretor && (
            <span title="Etapa protegida — corretor somente visualiza">
              <Lock className="size-3.5 shrink-0 text-muted-foreground" />
            </span>
          )}
          <span className="flex-1 truncate text-sm font-medium">{coluna.nome}</span>
          <span className="rounded-full bg-background px-2 text-xs font-semibold tabular-nums" data-testid="contador">
            {qtdVisivel}
          </span>
        </div>
        {personalizando && (
          <div className="mt-1 flex items-center gap-1 border-t pt-1.5" onMouseDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <Button type="button" variant="ghost" size="icon" className="size-6" title="Editar nome e cor" onClick={onEditarColuna}>
              <Pencil className="size-3.5" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-6" title="Mover coluna para a esquerda" disabled={!podeMoverEsq} onClick={() => onMoverColuna(-1)}>
              <ArrowLeft className="size-3.5" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-6" title="Mover coluna para a direita" disabled={!podeMoverDir} onClick={() => onMoverColuna(1)}>
              <ArrowRight className="size-3.5" />
            </Button>
            {podeExcluirColuna && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ml-auto size-6 text-destructive hover:text-destructive"
                title="Excluir coluna (precisa estar vazia)"
                onClick={onExcluirColuna}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        )}
        {somaValor > 0 && (
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
            Total: {formatarCompacto(somaValor)}
          </p>
        )}
      </header>
      <div
        data-kanban-body="true"
        className={cn(
          "flex min-h-24 w-full min-w-0 flex-1 flex-col gap-2 overflow-x-hidden p-2",
          alturaCustom ? "overflow-y-auto" : alturaLivre ? "overflow-y-clip" : "overflow-y-auto",
        )}
        style={
          alturaCustom
            ? { height: `${alturaCustom}px` }
            : alturaLivre
              ? undefined
              : { maxHeight: "calc(100vh - 17rem)" }
        }
      >
        {children}
      </div>

      {/* Alça direita: ajustar largura da coluna */}
      <div
        role="separator"
        aria-orientation="vertical"
        title="Arraste para alterar a largura · Duplo clique para restaurar"
        onMouseDown={(e) => iniciarResize(e, "x")}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onResetarColuna();
        }}
        className="absolute right-0 top-2 bottom-3 w-1.5 cursor-ew-resize rounded-r transition-colors hover:bg-primary/40"
      />
      {/* Alça inferior: ajustar altura da coluna */}
      <div
        role="separator"
        aria-orientation="horizontal"
        title="Arraste para alterar a altura · Duplo clique para restaurar"
        onMouseDown={(e) => iniciarResize(e, "y")}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onResetarColuna();
        }}
        className="absolute bottom-0 left-2 right-3 h-1.5 cursor-ns-resize rounded-b transition-colors hover:bg-primary/40"
      />
      {/* Alça canto inferior direito: largura e altura juntos */}
      <div
        title="Arraste para redimensionar largura e altura · Duplo clique para restaurar"
        onMouseDown={(e) => iniciarResize(e, "xy")}
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onResetarColuna();
        }}
        className="absolute right-0 bottom-0 size-3.5 cursor-nwse-resize rounded-br transition-colors hover:bg-primary/60"
      />
    </section>
  );
}

/** Kanban genérico gerado pelas situações do workflow (leads, pré-cadastros, reservas). */
export function QuadroKanban({
  perfil,
  base,
  rota,
  entidade,
  usuarioId,
  superAdmin = false,
  filtroServidor = {},
  colunas: inicial,
}: {
  perfil: Perfil;
  base: string;
  rota: string;
  entidade: EntidadeWorkflow;
  usuarioId?: string;
  superAdmin?: boolean;
  filtroServidor?: Record<string, string | undefined>;
  colunas: ColunaKanban[];
}) {
  const router = useRouter();
  const [colunas, setColunas] = useState(inicial);
  const [anteriorProps, setAnteriorProps] = useState(inicial);
  if (inicial !== anteriorProps) {
    setAnteriorProps(inicial);
    setColunas(inicial);
  }
  const [carregandoMaisColuna, setCarregandoMaisColuna] = useState<string | null>(null);

  async function carregarMaisColuna(coluna: ColunaKanban) {
    if (carregandoMaisColuna) return;
    setCarregandoMaisColuna(coluna.id);
    const r = await executarAcaoSegura(() =>
      carregarMaisKanbanAction(perfil, entidade, coluna.id, coluna.itens.length, filtroServidor),
    );
    setCarregandoMaisColuna(null);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    setColunas((prev) =>
      prev.map((c) => {
        if (c.id !== coluna.id) return c;
        const existentes = new Set(c.itens.map((i) => i.id));
        const novos = r.data.itens.filter((i) => !existentes.has(i.id));
        return { ...c, total: r.data.total, itens: [...c.itens, ...novos] };
      }),
    );
  }

  function buscarNoServidor() {
    const params = new URLSearchParams(
      Object.entries(filtroServidor).filter(([, v]) => Boolean(v)) as [string, string][],
    );
    const q = buscaRapida.trim();
    if (q) params.set("q", q);
    else params.delete("q");
    const qs = params.toString();
    router.push(`${base}/${rota}/kanban${qs ? `?${qs}` : ""}`);
  }
  const [mesFiltro, setMesFiltro] = useState<string>("TODOS");
  const [agruparPorMes, setAgruparPorMes] = useState<boolean>(true);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoKanban>("CHEGADA_ANTIGA");
  const [buscaRapida, setBuscaRapida] = useState<string>("");
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoChegada>("TODOS");
  const [alertaFiltro, setAlertaFiltro] = useState<AlertaFiltro>("TODOS");
  const chaveTamanhos = `ntcrm_kanban_tamanhos_${entidade}`;
  const [tamanhos, setTamanhos] = useState<Record<string, TamanhoColuna>>({});
  const [alturaLivre, setAlturaLivre] = useState<boolean>(true);
  const podeExcluir = perfil === "GESTOR" || superAdmin;
  const podePersonalizar =
    podeExcluir || (perfil === "CORRESPONDENTE" && (entidade === "PreCadastro" || entidade === "Repasse"));
  const [personalizando, setPersonalizando] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [modalColuna, setModalColuna] = useState<{ modo: "criar" } | { modo: "editar"; id: string } | null>(null);
  const [excluindoColuna, setExcluindoColuna] = useState<ColunaKanban | null>(null);
  const [excluindoCard, setExcluindoCard] = useState<{ card: CardKanban; colunaId: string } | null>(null);
  const [nomeColuna, setNomeColuna] = useState("");
  const [corColuna, setCorColuna] = useState("#3b82f6");
  const [anexoColuna, setAnexoColuna] = useState(false);
  const [salvandoColuna, startSalvarColuna] = useTransition();

  function abrirCriarColuna() {
    setNomeColuna("");
    setCorColuna("#3b82f6");
    setAnexoColuna(false);
    setModalColuna({ modo: "criar" });
  }

  function abrirEditarColuna(c: ColunaKanban) {
    setNomeColuna(c.nome);
    setCorColuna(c.cor);
    setAnexoColuna(Boolean(c.permiteAnexoEtapa));
    setModalColuna({ modo: "editar", id: c.id });
  }

  function salvarModalColuna() {
    if (!modalColuna || nomeColuna.trim().length < 2) return;
    startSalvarColuna(async () => {
      if (modalColuna.modo === "criar") {
        const r = await criarColunaKanbanAction(perfil, entidade, nomeColuna.trim(), corColuna, anexoColuna);
        if (!r.ok) return void toast.error(r.erro);
        setColunas((prev) => [
          ...prev,
          {
            id: r.data.id,
            nome: r.data.nome,
            cor: r.data.cor,
            cancela: false,
            permiteAnexoEtapa: r.data.permiteAnexoEtapa,
            total: 0,
            itens: [],
          },
        ]);
        toast.success(`Coluna "${r.data.nome}" criada.`);
      } else {
        const idEdit = modalColuna.id;
        const r = await renomearColunaKanbanAction(perfil, idEdit, nomeColuna.trim(), corColuna, anexoColuna);
        if (!r.ok) return void toast.error(r.erro);
        setColunas((prev) =>
          prev.map((c) =>
            c.id === idEdit ? { ...c, nome: nomeColuna.trim(), cor: corColuna, permiteAnexoEtapa: anexoColuna } : c,
          ),
        );
        toast.success("Coluna atualizada.");
      }
      setModalColuna(null);
    });
  }

  function moverOrdemColuna(index: number, dir: -1 | 1) {
    const alvo = index + dir;
    if (alvo < 0 || alvo >= colunas.length) return;
    const nova = [...colunas];
    const [item] = nova.splice(index, 1);
    nova.splice(alvo, 0, item);
    const anterior = colunas;
    setColunas(nova);
    startSalvarColuna(async () => {
      const r = await reordenarColunasKanbanAction(perfil, entidade, nova.map((c) => c.id));
      if (!r.ok) {
        setColunas(anterior);
        return void toast.error(r.erro);
      }
      toast.success("Ordem das colunas salva.");
    });
  }

  function confirmarExclusaoCard() {
    if (!excluindoCard) return;
    const { card, colunaId } = excluindoCard;
    startSalvarColuna(async () => {
      const r =
        entidade === "PreCadastro"
          ? await excluirPreCadastroAction(perfil, card.id)
          : await excluirLeadAction(perfil, card.id);
      if (!r.ok) return void toast.error(r.erro);
      setColunas((prev) =>
        prev.map((col) =>
          col.id === colunaId
            ? { ...col, total: Math.max(0, col.total - 1), itens: col.itens.filter((i) => i.id !== card.id) }
            : col,
        ),
      );
      setExcluindoCard(null);
      toast.success(entidade === "PreCadastro" ? `Pasta "${card.titulo}" excluída.` : `Lead "${card.titulo}" excluído.`);
    });
  }

  function confirmarExclusaoColuna() {
    if (!excluindoColuna) return;
    const c = excluindoColuna;
    startSalvarColuna(async () => {
      const r = await excluirColunaKanbanAction(perfil, c.id);
      if (!r.ok) return void toast.error(r.erro);
      setColunas((prev) => prev.filter((x) => x.id !== c.id));
      setExcluindoColuna(null);
      toast.success(`Coluna "${c.nome}" excluída.`);
    });
  }

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const salvo = localStorage.getItem(chaveTamanhos);
        if (salvo) {
          const parsed = JSON.parse(salvo) as {
            tamanhos?: Record<string, TamanhoColuna>;
            alturaLivre?: boolean;
            ordenacaoV2?: OrdenacaoKanban;
          };
          if (parsed.tamanhos) setTamanhos(parsed.tamanhos);
          if (typeof parsed.alturaLivre === "boolean") setAlturaLivre(parsed.alturaLivre);
          if (parsed.ordenacaoV2 && OPCOES_ORDENACAO.some((o) => o.valor === parsed.ordenacaoV2)) {
            setOrdenacao(parsed.ordenacaoV2);
          }
        }
      } catch {
        // ignora erro de storage
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [chaveTamanhos]);

  function salvarPreferencias(
    proxTamanhos: Record<string, TamanhoColuna>,
    proxLivre: boolean,
    proxOrdem: OrdenacaoKanban = ordenacao,
  ) {
    setTamanhos(proxTamanhos);
    setAlturaLivre(proxLivre);
    setOrdenacao(proxOrdem);
    try {
      localStorage.setItem(
        chaveTamanhos,
        JSON.stringify({ tamanhos: proxTamanhos, alturaLivre: proxLivre, ordenacaoV2: proxOrdem }),
      );
    } catch {
      // ignora erro de storage
    }
  }
  const [ativo, setAtivo] = useState<CardKanban | null>(null);
  const [cancela, setCancela] = useState<{ id: string; de: string; para: string } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [chatAberto, setChatAberto] = useState<{
    entidade: "PreCadastro" | "Reserva" | "Repasse";
    id: string;
    titulo: string;
  } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<MensagemChat[] | null>(null);
  const entidadeChat =
    entidade === "PreCadastro" || entidade === "Repasse" || entidade === "Reserva" ? entidade : null;

  function resolverAlvoChat(card: CardKanban): { entidade: "PreCadastro" | "Reserva" | "Repasse"; id: string } | null {
    if (card.chatTarget) return card.chatTarget;
    if (entidadeChat) return { entidade: entidadeChat, id: card.id };
    return null;
  }

  async function abrirChatRapido(card: CardKanban) {
    const alvo = resolverAlvoChat(card);
    if (!alvo || !usuarioId) return;
    setChatAberto({ entidade: alvo.entidade, id: alvo.id, titulo: card.titulo });
    setChatMsgs(null);
    const res = await listarMensagensAction(perfil, alvo.entidade, alvo.id);
    if (res.ok) {
      setChatMsgs(res.data);
    } else {
      toast.error(res.erro);
      setChatMsgs([]);
    }
  }
  const [, startTransition] = useTransition();
  const [soParados, setSoParados] = useState(false);
  const [corretorFiltro, setCorretorFiltro] = useState("TODOS");
  const [empFiltro, setEmpFiltro] = useState("TODOS");
  const [tagFiltro, setTagFiltro] = useState("TODOS");
  const [aoVivo, setAoVivo] = useState(true);
  const [atualizouAgora, setAtualizouAgora] = useState(false);
  const versaoRef = useRef<string | null>(null);
  const ultimaAcaoLocalRef = useRef<number>(0);
  const pausadoTempoRealRef = useRef<boolean>(false);

  useEffect(() => {
    pausadoTempoRealRef.current = Boolean(ativo || chatAberto || modalColuna || excluindoCard || cancela || salvandoColuna);
  }, [ativo, chatAberto, modalColuna, excluindoCard, cancela, salvandoColuna]);

  // Etapa 9.1 + 9.2: atualização em tempo real sem consultas simultâneas, limpando temporizador antes de agendar
  useEffect(() => {
    if (!aoVivo) return;
    let cancelado = false;
    let emAndamento = false;
    let timerId: number | null = null;
    let ciclosSemMudanca = 0;

    function agendarProximo() {
      if (cancelado) return;
      if (timerId !== null) window.clearTimeout(timerId);
      const atraso = ciclosSemMudanca >= 4 ? 30_000 : ciclosSemMudanca >= 2 ? 20_000 : 10_000;
      timerId = window.setTimeout(() => void checarVersao(false), atraso);
    }

    async function checarVersao(inicializacao: boolean) {
      if (cancelado || emAndamento) return;
      if (document.visibilityState !== "visible") {
        agendarProximo();
        return;
      }
      if (!inicializacao && (pausadoTempoRealRef.current || Date.now() - ultimaAcaoLocalRef.current < 4000)) {
        agendarProximo();
        return;
      }
      emAndamento = true;
      try {
        const res = await fetch(`/api/kanban/versao?entidade=${entidade}`, { cache: "no-store" });
        if (res.status === 401) {
          cancelado = true;
          if (timerId !== null) window.clearTimeout(timerId);
          router.replace("/login");
          return;
        }
        if (!res.ok || cancelado) {
          return;
        }
        const { versao } = (await res.json()) as { versao?: string };
        if (!versao) {
          return;
        }
        if (versaoRef.current === null || inicializacao) {
          versaoRef.current = versao;
        } else if (versao !== versaoRef.current) {
          versaoRef.current = versao;
          ciclosSemMudanca = 0;
          router.refresh();
          setAtualizouAgora(true);
          window.setTimeout(() => {
            if (!cancelado) setAtualizouAgora(false);
          }, 2500);
        } else {
          ciclosSemMudanca = Math.min(10, ciclosSemMudanca + 1);
        }
      } catch {
        // silencia erros transitórios de rede
      } finally {
        emAndamento = false;
        if (!cancelado) agendarProximo();
      }
    }

    void checarVersao(true);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") {
        ciclosSemMudanca = 0;
        if (timerId !== null) window.clearTimeout(timerId);
        void checarVersao(false);
      }
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      cancelado = true;
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [aoVivo, entidade, router]);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const [deslizandoQuadro, setDeslizandoQuadro] = useState(false);
  const panStateRef = useRef<{ ativo: boolean; startX: number; startScrollLeft: number }>({
    ativo: false,
    startX: 0,
    startScrollLeft: 0,
  });

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!panStateRef.current.ativo || !boardRef.current) return;
      e.preventDefault();
      const dx = e.clientX - panStateRef.current.startX;
      boardRef.current.scrollLeft = panStateRef.current.startScrollLeft - dx;
    }
    function onMouseUp() {
      if (!panStateRef.current.ativo) return;
      panStateRef.current.ativo = false;
      setDeslizandoQuadro(false);
    }
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onMouseUp);
    };
  }, []);

  function iniciarDeslizeQuadro(e: React.MouseEvent<HTMLDivElement>) {
    if (e.button !== 0 || !boardRef.current) return;
    const alvo = e.target as HTMLElement | null;
    if (!alvo) return;
    // Se clicou em um card ou elemento interativo, deixa o dnd-kit / clique normal atuar
    if (alvo.closest('[data-kanban-card="true"], a, button, input, select, textarea, [role="menuitem"]')) {
      return;
    }
    e.preventDefault();
    panStateRef.current = {
      ativo: true,
      startX: e.clientX,
      startScrollLeft: boardRef.current.scrollLeft,
    };
    setDeslizandoQuadro(true);
  }
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  // Coleta todos os meses disponíveis nos cards para o filtro mensal
  const mesesDisponiveis = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const col of colunas) {
      for (const it of col.itens) {
        if (it.mesChave && it.mesRotulo) mapa.set(it.mesChave, it.mesRotulo);
      }
    }
    return Array.from(mapa.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [colunas]);

  const mesMaisRecente = mesesDisponiveis[0]?.[0] ?? null;

  const corretoresDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const col of colunas) {
      for (const it of col.itens) {
        if (it.responsavel?.trim()) set.add(it.responsavel.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [colunas]);

  const empreendimentosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const col of colunas) {
      for (const it of col.itens) {
        const emp = (it.empreendimento !== undefined ? it.empreendimento : it.linhas[0])?.trim();
        if (emp) set.add(emp);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [colunas]);

  const tagsDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const col of colunas) {
      for (const it of col.itens) {
        for (const t of it.tags ?? []) if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [colunas]);

  const temDocsRecusadosNoQuadro = useMemo(
    () => colunas.some((c) => c.itens.some((it) => (it.docsRecusados ?? 0) > 0)),
    [colunas],
  );

  const qtdFiltrosAtivos =
    (mesFiltro !== "TODOS" ? 1 : 0) +
    (corretorFiltro !== "TODOS" ? 1 : 0) +
    (empFiltro !== "TODOS" ? 1 : 0) +
    (tagFiltro !== "TODOS" ? 1 : 0) +
    (periodoFiltro !== "TODOS" ? 1 : 0) +
    (alertaFiltro !== "TODOS" ? 1 : 0) +
    (buscaRapida.trim() ? 1 : 0) +
    (soParados ? 1 : 0);

  const temFiltroAtivo = qtdFiltrosAtivos > 0;

  const passaFiltrosBase = (it: CardKanban, colunaFinal = false) => {
    if (tagFiltro !== "TODOS" && !(it.tags ?? []).includes(tagFiltro)) return false;
    if (mesFiltro !== "TODOS" && it.mesChave !== mesFiltro) return false;
    if (corretorFiltro !== "TODOS" && (it.responsavel?.trim() ?? "") !== corretorFiltro) return false;
    if (empFiltro !== "TODOS" && ((it.empreendimento !== undefined ? it.empreendimento : it.linhas[0])?.trim() ?? "") !== empFiltro) return false;
    if (periodoFiltro === "HOJE" && it.dias > 0) return false;
    if (periodoFiltro === "7D" && it.dias > 7) return false;
    if (periodoFiltro === "30D" && it.dias > 30) return false;
    if (periodoFiltro === "MAIS_30D" && it.dias <= 30) return false;
    if (alertaFiltro === "VENCIDOS" && !it.vencido) return false;
    if (alertaFiltro === "PARADOS_24H" && (colunaFinal || it.dias < 1)) return false;
    if (alertaFiltro === "PARADOS_48H" && (colunaFinal || it.dias < 2)) return false;
    if (alertaFiltro === "DOCS_RECUSADOS" && !(it.docsRecusados && it.docsRecusados > 0)) return false;
    if (buscaRapida.trim()) {
      const q = buscaRapida.trim().toLowerCase();
      const texto = [it.titulo, ...it.linhas, it.responsavel ?? "", ...(it.tags ?? [])].join(" ").toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  };

  const colunaDo = (id: string) => colunas.find((c) => c.itens.some((l) => l.id === id));

  function moverLocal(estado: ColunaKanban[], id: string, de: string, para: string): ColunaKanban[] {
    const card = estado.find((c) => c.id === de)?.itens.find((l) => l.id === id);
    if (!card) return estado;
    return estado.map((c) =>
      c.id === de
        ? { ...c, total: c.total - 1, itens: c.itens.filter((l) => l.id !== id) }
        : c.id === para
          ? { ...c, total: c.total + 1, itens: [...c.itens, card].sort((a, b) => b.dias - a.dias) }
          : c,
    );
  }

  function executar(
    id: string,
    de: string,
    para: string,
    chamada: () => Promise<{ ok: true } | { ok: false; erro: string }>,
    sucesso: string,
  ) {
    const anterior = colunas;
    setColunas((e) => moverLocal(e, id, de, para));
    startTransition(async () => {
      ultimaAcaoLocalRef.current = Date.now();
      const r = await executarAcaoSegura(async () => {
        const res = await chamada();
        return res.ok ? { ok: true as const, data: undefined } : res;
      });
      if (!r.ok) {
        setColunas(anterior);
        toast.error(r.erro);
      } else {
        toast.success(sucesso);
        // Etapa 9.2: sincroniza versão local após a própria movimentação para evitar recarga redundante
        void fetch(`/api/kanban/versao?entidade=${entidade}`, { cache: "no-store" })
          .then((resp) => (resp.ok ? resp.json() : null))
          .then((j: { versao?: string } | null) => {
            if (j?.versao) versaoRef.current = j.versao;
          })
          .catch(() => {});
      }
    });
  }

  const ehCorretorRestrito = perfil === "CORRETOR" && !superAdmin;
  const colunaBloqueadaParaCorretor = (c: ColunaKanban) =>
    ehCorretorRestrito &&
    ehEtapaBloqueadaParaCorretor(
      { nome: c.nome, finaliza: c.finaliza, cancela: c.cancela },
      { incluirFinalizaCancela: entidade === "PreCadastro" },
    );

  const colunasDestinoPermitidas = useMemo(
    () =>
      ehCorretorRestrito
        ? colunas.filter(
            (c) =>
              !ehEtapaBloqueadaParaCorretor(
                { nome: c.nome, finaliza: c.finaliza, cancela: c.cancela },
                { incluirFinalizaCancela: entidade === "PreCadastro" },
              ),
          )
        : colunas,
    [colunas, ehCorretorRestrito, entidade],
  );

  function mover(id: string, para: string) {
    const origem = colunaDo(id);
    const de = origem?.id;
    if (!de || de === para || !origem) return;
    const destino = colunas.find((c) => c.id === para);
    if (!destino) return;
    if (colunaBloqueadaParaCorretor(origem)) {
      toast.error(mensagemBloqueioCorretor(origem.nome, "mexer"));
      return;
    }
    if (colunaBloqueadaParaCorretor(destino)) {
      toast.error(mensagemBloqueioCorretor(destino.nome, "moverPara"));
      return;
    }
    if (destino.cancela) {
      setMotivo("");
      setCancela({ id, de, para });
      return;
    }
    executar(id, de, para, () => moverAction(perfil, entidade, id, para), `Movido para ${destino.nome}.`);
  }

  const resumoGeral = useMemo(() => {
    let qtd = 0;
    let valor = 0;
    let vencidos = 0;
    let parados24h = 0;
    let parados48h = 0;
    const semFiltroCard =
      mesFiltro === "TODOS" &&
      corretorFiltro === "TODOS" &&
      empFiltro === "TODOS" &&
      tagFiltro === "TODOS" &&
      periodoFiltro === "TODOS" &&
      alertaFiltro === "TODOS" &&
      !buscaRapida.trim();
    for (const c of colunas) {
      const final = ehColunaFinal(c);
      const lista = c.itens.filter((it) => passaFiltrosBase(it, final));
      qtd += semFiltroCard ? c.total : lista.length;
      if (semFiltroCard && c.valorTotalBanco !== undefined && c.valorTotalBanco > 0) {
        valor += c.valorTotalBanco;
      } else {
        for (const it of lista) {
          valor += it.valorImovel ?? 0;
        }
      }
      for (const it of lista) {
        if (it.vencido) vencidos += 1;
        if (!final && it.dias >= 2) {
          parados48h += 1;
          parados24h += 1;
        } else if (!final && it.dias === 1) {
          parados24h += 1;
        }
      }
    }
    return { qtd, valor, vencidos, parados24h, parados48h };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colunas, mesFiltro, corretorFiltro, empFiltro, tagFiltro, periodoFiltro, alertaFiltro, buscaRapida]);

  return (
    <>
      {/* Faixa de resumo do quadro (Total, Valor financeiro, Vencidos SLA) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span>
            Total no quadro: <strong className="text-foreground">{resumoGeral.qtd}</strong>
          </span>
          {resumoGeral.valor > 0 && (
            <span className="text-emerald-600 dark:text-emerald-400">
              Volume total: <strong>{formatarMoeda(resumoGeral.valor)}</strong>
            </span>
          )}
          {resumoGeral.vencidos > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-destructive">
              <AlarmClock className="size-3.5" /> {resumoGeral.vencidos} vencido(s)
            </span>
          )}
          {resumoGeral.parados24h > 0 && (
            <button
              type="button"
              onClick={() => setSoParados((v) => !v)}
              title="Clique para filtrar e mostrar apenas os cards parados há mais de 24h"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold transition-colors",
                soParados
                  ? "border-red-600 bg-red-600 text-white"
                  : resumoGeral.parados48h > 0
                    ? "border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300",
              )}
            >
              <AlarmClock className="size-3.5" />
              {soParados
                ? `Mostrando só parados (${resumoGeral.parados24h}) · Limpar`
                : `${resumoGeral.parados24h} parado(s) >24h${resumoGeral.parados48h > 0 ? ` (${resumoGeral.parados48h} >48h)` : ""}`}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {podePersonalizar && (
            <>
              <button
                type="button"
                onClick={() => setPersonalizando((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  personalizando ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20",
                )}
              >
                <SlidersHorizontal className="size-3" />
                {personalizando ? "Concluir personalização" : "Personalizar Kanban"}
              </button>
              {personalizando && (
                <button
                  type="button"
                  onClick={abrirCriarColuna}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
                >
                  <Plus className="size-3" /> Nova coluna
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setAoVivo((v) => !v)}
            title={
              aoVivo
                ? "Atualização adaptativa em tempo real ativada. Clique para pausar."
                : "Atualização em tempo real pausada. Clique para reativar."
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
              aoVivo
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                aoVivo ? "animate-pulse bg-emerald-500" : "bg-muted-foreground/50",
              )}
            />
            {atualizouAgora ? "Atualizado agora" : aoVivo ? "Ao vivo" : "Tempo real: OFF"}
          </button>
          <button
            type="button"
            onClick={() => salvarPreferencias(tamanhos, !alturaLivre)}
            title="Alternar entre expandir todos os cards sem barra de rolagem ou altura fixa"
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
              alturaLivre ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {alturaLivre ? <Maximize2 className="size-3" /> : <Minimize2 className="size-3" />}
            <span className="hidden sm:inline">{alturaLivre ? "Expandido" : "Compacto"}</span>
          </button>
          <label className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <ArrowUpDown className="size-3 shrink-0 text-primary" />
            <span className="hidden md:inline">Ordenar:</span>
            <select
              aria-label="Ordenar cards do Kanban"
              value={ordenacao}
              onChange={(e) => salvarPreferencias(tamanhos, alturaLivre, e.target.value as OrdenacaoKanban)}
              className="h-6 bg-transparent text-[11px] font-medium text-foreground focus:outline-none"
            >
              {OPCOES_ORDENACAO.map((op) => (
                <option key={op.valor} value={op.valor} className="bg-background text-foreground">
                  {op.rotulo}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setMostrarFiltros((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
              mostrarFiltros || temFiltroAtivo
                ? "border-primary/40 bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Calendar className="size-3" />
            Filtros{qtdFiltrosAtivos > 0 ? ` (${qtdFiltrosAtivos})` : ""}
          </button>
          {Object.keys(tamanhos).length > 0 && (
            <button
              type="button"
              onClick={() => salvarPreferencias({}, alturaLivre)}
              title="Restaurar largura e altura padrão das colunas"
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              <span className="hidden sm:inline">Resetar</span>
            </button>
          )}
        </div>
      </div>

      {(mostrarFiltros || temFiltroAtivo) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-w-44 flex-1 items-center gap-1 sm:max-w-72">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2 top-1.5 size-3.5 text-muted-foreground" />
                <input
                  type="search"
                  aria-label="Filtrar rápido no quadro"
                  value={buscaRapida}
                  onChange={(e) => setBuscaRapida(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      buscarNoServidor();
                    }
                  }}
                  placeholder="Buscar no quadro (Enter busca toda a base)…"
                  className="h-7 w-full rounded-md border bg-background pl-7 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 shrink-0 px-2 text-[11px]"
                title="Pesquisar em toda a base no servidor"
                onClick={buscarNoServidor}
              >
                Buscar base
              </Button>
            </div>

            <select
              aria-label="Filtrar por período de chegada"
              value={periodoFiltro}
              onChange={(e) => setPeriodoFiltro(e.target.value as PeriodoChegada)}
              className="h-7 rounded-md border bg-background px-2 text-xs"
            >
              <option value="TODOS">Chegada: Qualquer data</option>
              <option value="HOJE">Chegou hoje</option>
              <option value="7D">Últimos 7 dias</option>
              <option value="30D">Últimos 30 dias</option>
              <option value="MAIS_30D">Mais antigos (+30 dias)</option>
            </select>

            <select
              aria-label="Filtrar por alerta ou pendência"
              value={alertaFiltro}
              onChange={(e) => setAlertaFiltro(e.target.value as AlertaFiltro)}
              className="h-7 rounded-md border bg-background px-2 text-xs"
            >
              <option value="TODOS">Alertas: Todos</option>
              <option value="VENCIDOS">Prazo vencido (SLA)</option>
              <option value="PARADOS_24H">Parados há +24h</option>
              <option value="PARADOS_48H">Parados há +48h</option>
              {temDocsRecusadosNoQuadro && <option value="DOCS_RECUSADOS">Com doc. recusado</option>}
            </select>

            {mesesDisponiveis.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                  <Calendar className="size-3.5 text-primary" /> Mês:
                </span>
                <button
                  type="button"
                  onClick={() => setMesFiltro("TODOS")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-medium transition-colors",
                    mesFiltro === "TODOS" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  Todos
                </button>
                {mesesDisponiveis.map(([chave, rotulo]) => (
                  <button
                    key={chave}
                    type="button"
                    onClick={() => setMesFiltro(chave)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 font-medium transition-colors",
                      mesFiltro === chave ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>
            )}

            {corretoresDisponiveis.length > 1 && (
              <select
                aria-label="Filtrar por corretor"
                value={corretorFiltro}
                onChange={(e) => setCorretorFiltro(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              >
                <option value="TODOS">Corretor: Todos ({corretoresDisponiveis.length})</option>
                {corretoresDisponiveis.map((nome) => (
                  <option key={nome} value={nome}>
                    {nome}
                  </option>
                ))}
              </select>
            )}

            {empreendimentosDisponiveis.length > 1 && (
              <select
                aria-label="Filtrar por empreendimento"
                value={empFiltro}
                onChange={(e) => setEmpFiltro(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              >
                <option value="TODOS">Empreendimento: Todos</option>
                {empreendimentosDisponiveis.map((emp) => (
                  <option key={emp} value={emp}>
                    {emp}
                  </option>
                ))}
              </select>
            )}

            {tagsDisponiveis.length > 0 && (
              <select
                aria-label="Filtrar por etiqueta"
                value={tagFiltro}
                onChange={(e) => setTagFiltro(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              >
                <option value="TODOS">Etiqueta: Todas</option>
                {tagsDisponiveis.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            )}

            {temFiltroAtivo && (
              <button
                type="button"
                onClick={() => {
                  setMesFiltro("TODOS");
                  setCorretorFiltro("TODOS");
                  setEmpFiltro("TODOS");
                  setTagFiltro("TODOS");
                  setPeriodoFiltro("TODOS");
                  setAlertaFiltro("TODOS");
                  setBuscaRapida("");
                  setSoParados(false);
                }}
                className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive hover:bg-destructive/20"
              >
                Limpar filtros
              </button>
            )}
          </div>
          {mesFiltro === "TODOS" && mesesDisponiveis.length > 0 && (
            <button
              type="button"
              onClick={() => setAgruparPorMes((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
                agruparPorMes ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Layers className="size-3.5" />
              {agruparPorMes ? "Separado por mês: ON" : "Separado por mês: OFF"}
            </button>
          )}
        </div>
      )}

      <DndContext
        sensors={sensores}
        collisionDetection={closestCorners}
        onDragStart={(e: DragStartEvent) =>
          setAtivo(colunaDo(String(e.active.id))?.itens.find((l) => l.id === e.active.id) ?? null)
        }
        onDragCancel={() => setAtivo(null)}
        onDragEnd={(e: DragEndEvent) => {
          setAtivo(null);
          if (!e.over) return;
          const overId = String(e.over.id);
          const destinoColuna = colunas.some((c) => c.id === overId) ? overId : colunaDo(overId)?.id;
          if (destinoColuna) mover(String(e.active.id), destinoColuna);
        }}
      >
        <div
          ref={boardRef}
          onMouseDown={iniciarDeslizeQuadro}
          className={cn(
            "flex gap-3 overflow-x-auto pb-2 select-none",
            deslizandoQuadro ? "cursor-grabbing" : "cursor-grab",
          )}
        >
          {colunas.map((c, idx) => {
            const final = ehColunaFinal(c);
            const bloqueadaCorretor = colunaBloqueadaParaCorretor(c);
            const itensBase = c.itens.filter((it) => passaFiltrosBase(it, final));
            const itensFiltrados = (
              soParados ? (final ? [] : itensBase.filter((it) => it.dias >= 1)) : itensBase
            )
              .slice()
              .sort((a, b) => compararCardsKanban(a, b, ordenacao));
            const somaValor =
              !temFiltroAtivo && c.valorTotalBanco !== undefined && c.valorTotalBanco > 0
                ? c.valorTotalBanco
                : itensFiltrados.reduce((acc, it) => acc + (it.valorImovel ?? 0), 0);
            const qtdVisivel = !temFiltroAtivo ? c.total : itensFiltrados.length;
            const faltamCarregar = Math.max(0, c.total - c.itens.length);

            // Agrupa por mês quando ativado e há metadados de mês nos cards
            const deveAgrupar = agruparPorMes && mesFiltro === "TODOS" && itensFiltrados.some((i) => i.mesChave);
            const mesesDesc = ordenacao === "CHEGADA_RECENTE" || ordenacao === "ULTIMA_ATUALIZACAO";
            const grupos = deveAgrupar
              ? Array.from(
                  itensFiltrados.reduce((map, it) => {
                    const k = it.mesChave ?? "0000-00";
                    const arr = map.get(k) ?? { rotulo: it.mesRotulo ?? "Sem data", itens: [] as CardKanban[] };
                    arr.itens.push(it);
                    map.set(k, arr);
                    return map;
                  }, new Map<string, { rotulo: string; itens: CardKanban[] }>()),
                ).sort((a, b) => (mesesDesc ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])))
              : null;

            return (
              <Coluna
                key={c.id}
                coluna={c}
                qtdVisivel={qtdVisivel}
                somaValor={somaValor}
                tamanho={tamanhos[c.id]}
                alturaLivre={alturaLivre}
                personalizando={personalizando}
                bloqueadaCorretor={bloqueadaCorretor}
                podeExcluirColuna={podeExcluir}
                podeMoverEsq={idx > 0}
                podeMoverDir={idx < colunas.length - 1}
                onEditarColuna={() => abrirEditarColuna(c)}
                onMoverColuna={(dir) => moverOrdemColuna(idx, dir)}
                onExcluirColuna={() => setExcluindoColuna(c)}
                onRedimensionar={(novo) => salvarPreferencias({ ...tamanhos, [c.id]: novo }, alturaLivre)}
                onResetarColuna={() => {
                  const copia = { ...tamanhos };
                  delete copia[c.id];
                  salvarPreferencias(copia, alturaLivre);
                }}
              >
                {itensFiltrados.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">Vazio</p>
                ) : grupos ? (
                  grupos.map(([mesChave, grupo]) => {
                    const mesAntigo = mesMaisRecente && mesChave < mesMaisRecente && !c.cancela;
                    return (
                      <div key={mesChave} className="grid w-full min-w-0 gap-1.5">
                        <div className="flex items-center justify-between px-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <span className={mesAntigo ? "text-amber-500" : ""}>
                            {grupo.rotulo} ({grupo.itens.length})
                          </span>
                          {mesAntigo && <span className="rounded bg-amber-500/15 px-1 text-[9px] text-amber-500">mês anterior</span>}
                        </div>
                        {grupo.itens.map((card) => (
                          <Cartao
                            key={card.id}
                            card={card}
                            href={`${base}/${rota}/${card.id}`}
                            colunas={colunasDestinoPermitidas}
                            bloqueadoMover={bloqueadaCorretor}
                            slaAlerta={calcularSlaAlerta(card.dias, final)}
                            onMover={(para) => mover(card.id, para)}
                            onAbrirChat={usuarioId && resolverAlvoChat(card) ? () => abrirChatRapido(card) : undefined}
                            onExcluirCard={
                              (entidade === "Lead" || entidade === "PreCadastro") && podeExcluir
                                ? () => setExcluindoCard({ card, colunaId: c.id })
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    );
                  })
                ) : (
                  itensFiltrados.map((card) => (
                    <Cartao
                      key={card.id}
                      card={card}
                      href={`${base}/${rota}/${card.id}`}
                      colunas={colunasDestinoPermitidas}
                      bloqueadoMover={bloqueadaCorretor}
                      slaAlerta={calcularSlaAlerta(card.dias, final)}
                      onMover={(para) => mover(card.id, para)}
                      onAbrirChat={usuarioId && resolverAlvoChat(card) ? () => abrirChatRapido(card) : undefined}
                      onExcluirCard={
                        (entidade === "Lead" || entidade === "PreCadastro") && podeExcluir
                          ? () => setExcluindoCard({ card, colunaId: c.id })
                          : undefined
                      }
                    />
                  ))
                )}
                {faltamCarregar > 0 && (
                  <div className="mt-1 grid gap-1.5 rounded-md border border-dashed bg-background/70 p-2 text-center">
                    <p className="text-[11px] text-muted-foreground">
                      Mostrando {c.itens.length} de {c.total}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 w-full text-xs"
                      disabled={carregandoMaisColuna === c.id}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={() => void carregarMaisColuna(c)}
                    >
                      {carregandoMaisColuna === c.id ? (
                        <>
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" /> Carregando…
                        </>
                      ) : (
                        `Carregar mais (+${Math.min(100, faltamCarregar)})`
                      )}
                    </Button>
                  </div>
                )}
              </Coluna>
            );
          })}
          {personalizando && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={abrirCriarColuna}
              className="flex min-h-40 w-60 shrink-0 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
            >
              <Plus className="size-6" />
              <span>Criar nova coluna</span>
            </button>
          )}
        </div>
        <DragOverlay>
          {ativo && <Cartao card={ativo} href="#" colunas={colunas} onMover={() => {}} arrastando />}
        </DragOverlay>
      </DndContext>

      <Dialog open={!!chatAberto} onOpenChange={(o) => !o && setChatAberto(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" />
              Chat · {chatAberto?.titulo}
            </DialogTitle>
          </DialogHeader>
          {chatAberto && usuarioId && (
            chatMsgs === null ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Carregando mensagens…
              </div>
            ) : (
              <Chat
                key={`${chatAberto.entidade}-${chatAberto.id}`}
                perfil={perfil}
                entidade={chatAberto.entidade}
                id={chatAberto.id}
                usuarioId={usuarioId}
                iniciais={chatMsgs}
              />
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de confirmação para excluir Lead ou Pasta diretamente do Kanban */}
      <Dialog open={!!excluindoCard} onOpenChange={(o) => !o && setExcluindoCard(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{entidade === "PreCadastro" ? "Excluir pasta de pré-cadastro?" : "Excluir lead definitivamente?"}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {entidade === "PreCadastro" ? (
              <>
                Esta ação apagará a pasta de <strong className="text-foreground">{excluindoCard?.card.titulo}</strong>, seus documentos e mensagens vinculadas. Não pode ser desfeita.
              </>
            ) : (
              <>
                Esta ação apagará o lead <strong className="text-foreground">{excluindoCard?.card.titulo}</strong>, suas tarefas, interações e pré-cadastros sem reserva. Não pode ser desfeita.
              </>
            )}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setExcluindoCard(null)}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" disabled={salvandoColuna} onClick={confirmarExclusaoCard}>
              {salvandoColuna && <Loader2 className="size-4 animate-spin" />} Confirmar exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal para criar ou editar nome/cor de coluna do Kanban */}
      <Dialog open={!!modalColuna} onOpenChange={(o) => !o && setModalColuna(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{modalColuna?.modo === "criar" ? "Criar nova coluna no Kanban" : "Editar coluna do Kanban"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="kanban-col-nome">Nome da coluna *</Label>
              <Input
                id="kanban-col-nome"
                autoFocus
                value={nomeColuna}
                onChange={(e) => setNomeColuna(e.target.value)}
                placeholder="Ex.: Em análise bancária, Aguardando vistoria…"
                onKeyDown={(e) => e.key === "Enter" && salvarModalColuna()}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Cor da faixa</Label>
              <div className="flex flex-wrap items-center gap-2">
                {CORES_COLUNA.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Cor ${hex}`}
                    onClick={() => setCorColuna(hex)}
                    className={cn(
                      "size-6 rounded-full border-2 transition-transform hover:scale-110",
                      corColuna === hex ? "scale-110 border-foreground ring-2 ring-primary/40" : "border-transparent",
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Escolher outra cor"
                  value={corColuna}
                  onChange={(e) => setCorColuna(e.target.value)}
                  className="h-6 w-8 cursor-pointer rounded border bg-transparent"
                />
              </div>
            </div>
            {entidade === "PreCadastro" && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm">
                <input
                  type="checkbox"
                  checked={anexoColuna}
                  onChange={(e) => setAnexoColuna(e.target.checked)}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <strong className="block text-xs font-semibold">Habilitar anexo de documentos nesta coluna</strong>
                  <span className="block text-xs text-muted-foreground">
                    Exibe o card destacado para anexar e visualizar documentos direto no topo da pasta quando o cliente estiver nesta etapa (ex.: QV).
                  </span>
                </span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setModalColuna(null)}>
              Cancelar
            </Button>
            <Button type="button" disabled={salvandoColuna || nomeColuna.trim().length < 2} onClick={salvarModalColuna}>
              {salvandoColuna && <Loader2 className="size-4 animate-spin" />}
              {modalColuna?.modo === "criar" ? "Criar coluna" : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancela} onOpenChange={(o) => !o && setCancela(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{PERGUNTA_CANCELA[entidade]}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="kanban-motivo-cancela">Motivo *</Label>
            <Textarea
              id="kanban-motivo-cancela"
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Descreva o motivo (mín. 3 caracteres)…"
              autoFocus
            />
            {motivo.trim().length > 0 && motivo.trim().length < 3 && (
              <p className="text-xs text-destructive">Informe pelo menos 3 caracteres.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancela(null)}>
              Voltar
            </Button>
            <Button
              variant="destructive"
              disabled={motivo.trim().length < 3}
              onClick={() => {
                if (!cancela) return;
                const { id, de, para } = cancela;
                setCancela(null);
                executar(
                  id,
                  de,
                  para,
                  () => cancelarAction(perfil, entidade, id, para, motivo),
                  entidade === "Lead" ? "Lead marcado como perdido." : "Cancelamento registrado.",
                );
              }}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindoColuna}
        onFechar={() => setExcluindoColuna(null)}
        titulo="Excluir coluna do Kanban?"
        descricao={excluindoColuna ? `Deseja excluir a coluna "${excluindoColuna.nome}"? A coluna precisa estar vazia.` : undefined}
        rotuloConfirmar="Excluir coluna"
        destrutivo
        carregando={salvandoColuna}
        onConfirmar={confirmarExclusaoColuna}
      />
    </>
  );
}
