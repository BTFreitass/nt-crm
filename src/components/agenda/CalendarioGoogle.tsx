"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  User,
  Users,
} from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { concluirCompromissoAgendaAction } from "@/app/actions/agenda";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  CORES_ESTILO,
  TIPOS_EVENTO_ROTULO,
  calcularLayoutSobreposicao,
  corPadraoEvento,
  fmtGoogleCalData,
  horaParaMinutos,
  minutosParaHora,
  type BlocoOcupadoUI,
  type EventoAgenda,
  type ItemGrade,
  type LeadOpcaoUI,
  type ParticipanteOpcaoUI,
  type VisaoAgenda,
} from "./agenda-tipos";
import { ModalCompromisso } from "./ModalCompromisso";

const HORA_INICIO = 7;
const HORA_FIM = 21;
const PX_POR_HORA = 64;
const HORAS = Array.from({ length: HORA_FIM - HORA_INICIO }, (_, i) => HORA_INICIO + i);
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_MIN = ["D", "S", "T", "Q", "Q", "S", "S"];
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

type Props = {
  perfil: Perfil;
  base: string;
  usuarioAtualId: string;
  visao: VisaoAgenda;
  dia: string;
  hoje: string;
  dias: string[];
  anterior: string;
  proximo: string;
  rotuloPeriodo: string;
  eventos: EventoAgenda[];
  blocosOcupados: BlocoOcupadoUI[];
  participantes: ParticipanteOpcaoUI[];
  leads: LeadOpcaoUI[];
};

function obterMinutosAgoraSP(): number {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

function gerarGradeMiniMes(anoMes: string): { dias: (string | null)[]; rotulo: string; anterior: string; proximo: string } {
  const [a, m] = anoMes.split("-").map(Number);
  const primeiro = new Date(Date.UTC(a, m - 1, 1, 12, 0, 0));
  const offset = primeiro.getUTCDay();
  const totalDias = new Date(Date.UTC(a, m, 0, 12, 0, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= totalDias; d++) {
    cells.push(`${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  const antMes = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
  const proxMes = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  return {
    dias: cells,
    rotulo: `${MESES[m - 1]} ${a}`,
    anterior: antMes,
    proximo: proxMes,
  };
}

export function CalendarioGoogle({
  perfil,
  base,
  usuarioAtualId,
  visao,
  dia,
  hoje,
  dias,
  anterior,
  proximo,
  rotuloPeriodo,
  eventos,
  blocosOcupados,
  participantes,
  leads,
}: Props) {
  const router = useRouter();
  const [alternandoId, setAlternandoId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Filtros estilo Google Calendar
  const [filtroParticipante, setFiltroParticipante] = useState<string>("TODOS"); // "TODOS" | "MEUS" | <usuarioId>
  const [filtroTipo, setFiltroTipo] = useState<string>("TODOS");
  const [busca, setBusca] = useState("");
  const [mostrarOcupadosLideranca, setMostrarOcupadosLideranca] = useState(true);
  const [miniMes, setMiniMes] = useState(() => dia.slice(0, 7));

  // Modal de criação / edição
  const [modalAberto, setModalAberto] = useState(false);
  const [eventoSelecionado, setEventoSelecionado] = useState<EventoAgenda | null>(null);
  const [slotDia, setSlotDia] = useState(dia);
  const [slotHora, setSlotHora] = useState("09:00");

  // Linha vermelha do horário atual (SP)
  const [minutosAgora, setMinutosAgora] = useState<number | null>(null);
  useEffect(() => {
    const atualizar = () => setMinutosAgora(obterMinutosAgoraSP());
    const t0 = setTimeout(atualizar, 0);
    const id = setInterval(atualizar, 60_000);
    return () => {
      clearTimeout(t0);
      clearInterval(id);
    };
  }, []);

  const href = (v: VisaoAgenda, d: string) => `${base}/agenda?visao=${v}&data=${d}`;

  const abrirNovoCompromisso = (diaAlvo = dia, horaAlvo = "09:00") => {
    setEventoSelecionado(null);
    setSlotDia(diaAlvo);
    setSlotHora(horaAlvo);
    setModalAberto(true);
  };

  const abrirEvento = (ev: EventoAgenda) => {
    setEventoSelecionado(ev);
    setSlotDia(ev.dia);
    setSlotHora(ev.horaInicio);
    setModalAberto(true);
  };

  const participantePreSelecionado =
    filtroParticipante !== "TODOS" && filtroParticipante !== "MEUS" ? filtroParticipante : null;

  // Filtragem dos eventos
  const eventosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return eventos.filter((ev) => {
      if (filtroTipo !== "TODOS" && ev.tipo !== filtroTipo) return false;
      if (filtroParticipante === "MEUS") {
        if (ev.responsavelId !== usuarioAtualId && ev.participanteId !== usuarioAtualId) return false;
      } else if (filtroParticipante !== "TODOS") {
        if (ev.participanteId !== filtroParticipante && ev.responsavelId !== filtroParticipante) return false;
      }
      if (q) {
        const alvo = `${ev.titulo} ${ev.leadNome ?? ""} ${ev.clienteNome ?? ""} ${ev.responsavelNome} ${ev.participanteNome ?? ""} ${ev.local ?? ""}`.toLowerCase();
        if (!alvo.includes(q)) return false;
      }
      return true;
    });
  }, [eventos, filtroTipo, filtroParticipante, usuarioAtualId, busca]);

  // Filtragem dos blocos ocupados da liderança
  const blocosFiltrados = useMemo(() => {
    if (!mostrarOcupadosLideranca) return [];
    if (filtroParticipante === "MEUS") return [];
    if (filtroParticipante !== "TODOS") {
      return blocosOcupados.filter((b) => b.usuarioId === filtroParticipante);
    }
    return blocosOcupados;
  }, [blocosOcupados, mostrarOcupadosLideranca, filtroParticipante]);

  // Agrupamentos por dia
  const eventosPorDia = useMemo(() => {
    const map = new Map<string, EventoAgenda[]>();
    for (const ev of eventosFiltrados) {
      map.set(ev.dia, [...(map.get(ev.dia) ?? []), ev]);
    }
    return map;
  }, [eventosFiltrados]);

  const blocosPorDia = useMemo(() => {
    const map = new Map<string, BlocoOcupadoUI[]>();
    for (const b of blocosFiltrados) {
      map.set(b.dia, [...(map.get(b.dia) ?? []), b]);
    }
    return map;
  }, [blocosFiltrados]);

  // Dias que possuem compromissos no período atual (para bolinha no mini calendário)
  const diasComEvento = useMemo(() => new Set(eventos.map((e) => e.dia)), [eventos]);

  const gradeMiniMes = useMemo(() => gerarGradeMiniMes(miniMes), [miniMes]);

  // Offset do domingo para visão mensal
  const offsetMes = visao === "mes" && dias.length > 0 ? new Date(`${dias[0]}T12:00:00-03:00`).getUTCDay() : 0;

  // Dias exibidos na grade horária (Semana = 7 dias; Dia = 1 dia)
  const diasGrade = visao === "dia" ? [dia] : dias;

  const concluirRapido = (ev: EventoAgenda, checked: boolean) => {
    setAlternandoId(ev.id);
    startTransition(async () => {
      const r = await executarAcaoSegura(() => concluirCompromissoAgendaAction(perfil, ev.id, checked));
      setAlternandoId(null);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(checked ? "Compromisso concluído." : "Compromisso reaberto.");
      router.refresh();
    });
  };

  const gestores = participantes.filter((p) => p.cargo === "GESTOR");
  const coordenadores = participantes.filter((p) => p.cargo === "COORDENADOR");

  const alturaTotalGrade = HORAS.length * PX_POR_HORA;
  const linhaAgoraTop =
    minutosAgora !== null && minutosAgora >= HORA_INICIO * 60 && minutosAgora <= HORA_FIM * 60
      ? ((minutosAgora - HORA_INICIO * 60) / 60) * PX_POR_HORA
      : null;

  return (
    <div className="grid gap-4">
      {/* Barra superior estilo Google Calendar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => abrirNovoCompromisso(dia, "09:00")} className="gap-1.5 shadow-xs">
            <Plus className="size-4" />
            <span>Novo compromisso</span>
          </Button>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" asChild>
              <Link href={href(visao, hoje)}>Hoje</Link>
            </Button>
            <Button variant="outline" size="icon" className="size-8" asChild>
              <Link href={href(visao, anterior)} aria-label="Período anterior">
                <ChevronLeft className="size-4" />
              </Link>
            </Button>
            <Button variant="outline" size="icon" className="size-8" asChild>
              <Link href={href(visao, proximo)} aria-label="Próximo período">
                <ChevronRight className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="ml-1">
            <h1 className="text-lg font-semibold capitalize leading-tight sm:text-xl">{rotuloPeriodo}</h1>
            <p className="text-[11px] text-muted-foreground">
              Clique em qualquer horário livre para agendar · Conflitos de Gestor/Coordenador bloqueados automaticamente
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar reunião, cliente..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex rounded-lg border bg-muted/40 p-0.5 text-xs">
            {(
              [
                ["dia", "Dia"],
                ["semana", "Semana"],
                ["mes", "Mês"],
                ["lista", "Lista"],
              ] as [VisaoAgenda, string][]
            ).map(([v, label]) => (
              <Link
                key={v}
                href={href(v, dia)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  visao === v ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Layout principal: barra lateral esquerda (mini calendário + agendas da liderança) + calendário */}
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Lateral esquerda */}
        <aside className="flex flex-col gap-3">
          {/* Mini Calendário */}
          <Card className="py-3">
            <CardContent className="px-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold capitalize">{gradeMiniMes.rotulo}</span>
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Mês anterior"
                    onClick={() => setMiniMes(gradeMiniMes.anterior)}
                  >
                    <ChevronLeft className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Próximo mês"
                    onClick={() => setMiniMes(gradeMiniMes.proximo)}
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-medium text-muted-foreground">
                {DIAS_MIN.map((d, idx) => (
                  <span key={idx} className="py-1">
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {gradeMiniMes.dias.map((d, idx) =>
                  !d ? (
                    <span key={`v-${idx}`} className="h-7" />
                  ) : (
                    <Link
                      key={d}
                      href={href(visao, d)}
                      className={cn(
                        "relative flex h-7 w-full items-center justify-center rounded-full text-xs transition-colors",
                        d === hoje && "bg-primary font-semibold text-primary-foreground",
                        d !== hoje && d === dia && "bg-accent font-semibold text-foreground ring-1 ring-primary",
                        d !== hoje && d !== dia && "hover:bg-accent",
                      )}
                    >
                      {Number(d.slice(8))}
                      {diasComEvento.has(d) && d !== hoje && (
                        <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" />
                      )}
                    </Link>
                  ),
                )}
              </div>
            </CardContent>
          </Card>

          {/* Agendas de Gestores e Coordenadores */}
          <Card className="py-3">
            <CardContent className="grid gap-2.5 px-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Users className="size-3.5 text-primary" />
                <span>Agendas da Liderança</span>
              </div>

              <div className="grid gap-1">
                <button
                  type="button"
                  onClick={() => setFiltroParticipante("TODOS")}
                  className={cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    filtroParticipante === "TODOS"
                      ? "bg-primary/15 font-medium text-primary"
                      : "hover:bg-accent text-foreground",
                  )}
                >
                  <span>Todas as agendas visíveis</span>
                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                    {eventos.length}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroParticipante("MEUS")}
                  className={cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    filtroParticipante === "MEUS"
                      ? "bg-primary/15 font-medium text-primary"
                      : "hover:bg-accent text-foreground",
                  )}
                >
                  <span>Apenas meus compromissos</span>
                </button>
              </div>

              {gestores.length > 0 && (
                <div className="grid gap-1 border-t pt-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Gestores</p>
                  {gestores.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setFiltroParticipante(filtroParticipante === p.id ? "TODOS" : p.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                        filtroParticipante === p.id
                          ? "bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/40"
                          : "hover:bg-accent",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <span className="size-2 shrink-0 rounded-full bg-blue-500" />
                        <span className="truncate">{p.nome}</span>
                      </span>
                      <Badge variant="outline" className="h-4 shrink-0 px-1 text-[9px]">
                        Gestor
                      </Badge>
                    </button>
                  ))}
                </div>
              )}

              {coordenadores.length > 0 && (
                <div className="grid gap-1 border-t pt-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Coordenadores</p>
                  {coordenadores.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setFiltroParticipante(filtroParticipante === p.id ? "TODOS" : p.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                        filtroParticipante === p.id
                          ? "bg-violet-500/15 font-medium text-violet-700 dark:text-violet-300 ring-1 ring-violet-500/40"
                          : "hover:bg-accent",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <span className="size-2 shrink-0 rounded-full bg-violet-500" />
                        <span className="truncate">{p.nome}</span>
                      </span>
                      <Badge variant="outline" className="h-4 shrink-0 px-1 text-[9px]">
                        Coord.
                      </Badge>
                    </button>
                  ))}
                </div>
              )}

              {blocosOcupados.length > 0 && (
                <label className="flex cursor-pointer items-start gap-2 border-t pt-2 text-[11px] text-muted-foreground">
                  <Checkbox
                    checked={mostrarOcupadosLideranca}
                    onCheckedChange={(v) => setMostrarOcupadosLideranca(Boolean(v))}
                    className="mt-0.5"
                  />
                  <span>Mostrar horários ocupados de Gestores/Coordenadores</span>
                </label>
              )}
            </CardContent>
          </Card>

          {/* Filtro por Tipo */}
          <Card className="py-3">
            <CardContent className="grid gap-2 px-3">
              <p className="text-xs font-semibold">Filtrar por tipo</p>
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={filtroTipo === "TODOS" ? "default" : "outline"}
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setFiltroTipo("TODOS")}
                >
                  Todos
                </Button>
                {Object.entries(TIPOS_EVENTO_ROTULO).map(([k, v]) => (
                  <Button
                    key={k}
                    type="button"
                    size="sm"
                    variant={filtroTipo === k ? "default" : "outline"}
                    className="h-6 px-2 text-[11px]"
                    onClick={() => setFiltroTipo(filtroTipo === k ? "TODOS" : k)}
                  >
                    {v}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Área Principal do Calendário */}
        <section className="min-w-0">
          {/* Banner quando filtrando agenda de um Gestor/Coordenador específico */}
          {participantePreSelecionado && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <span>
                Visualizando agenda de{" "}
                <strong>
                  {participantes.find((p) => p.id === participantePreSelecionado)?.nome ?? "Participante"}
                </strong>
                . Ao clicar em um horário livre, esta pessoa já será pré-selecionada na reunião.
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setFiltroParticipante("TODOS")}
              >
                Limpar filtro
              </Button>
            </div>
          )}

          {/* VISÃO SEMANA ou DIA (Grade horária estilo Google Calendar) */}
          {(visao === "semana" || visao === "dia") && (
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
              <div className={cn("min-w-[680px]", visao === "dia" && "min-w-0")}>
                {/* Cabeçalho dos dias */}
                <div
                  className={cn(
                    "grid border-b bg-muted/30",
                    visao === "semana" ? "grid-cols-[60px_repeat(7,1fr)]" : "grid-cols-[60px_1fr]",
                  )}
                >
                  <div className="flex items-center justify-center p-2 text-[10px] font-medium text-muted-foreground">
                    GMT-3
                  </div>
                  {diasGrade.map((d) => {
                    const dow = new Date(`${d}T12:00:00-03:00`).getUTCDay();
                    const ehHoje = d === hoje;
                    const qtd = (eventosPorDia.get(d)?.length ?? 0) + (blocosPorDia.get(d)?.length ?? 0);
                    return (
                      <div key={d} className={cn("flex flex-col items-center border-l py-2", ehHoje && "bg-primary/5")}>
                        <span className={cn("text-[11px] font-medium uppercase", ehHoje ? "text-primary" : "text-muted-foreground")}>
                          {DIAS_SEMANA[dow]}
                        </span>
                        <Link
                          href={href("dia", d)}
                          className={cn(
                            "mt-0.5 flex size-8 items-center justify-center rounded-full text-sm font-semibold transition-colors",
                            ehHoje ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                          )}
                        >
                          {Number(d.slice(8))}
                        </Link>
                        {qtd > 0 && <span className="mt-0.5 text-[10px] text-muted-foreground">{qtd} item(ns)</span>}
                      </div>
                    );
                  })}
                </div>

                {/* Corpo da grade horária */}
                <div className="max-h-[72vh] overflow-y-auto">
                  <div
                    className={cn(
                      "grid",
                      visao === "semana" ? "grid-cols-[60px_repeat(7,1fr)]" : "grid-cols-[60px_1fr]",
                    )}
                    style={{ height: `${alturaTotalGrade}px` }}
                  >
                    {/* Coluna de horários */}
                    <div className="relative border-r bg-muted/15">
                      {HORAS.map((h, idx) => (
                        <div
                          key={h}
                          className="relative pr-2 text-right font-mono text-[11px] text-muted-foreground"
                          style={{ height: `${PX_POR_HORA}px` }}
                        >
                          <span className={cn("block leading-none", idx === 0 ? "pt-1" : "-translate-y-2")}>
                            {String(h).padStart(2, "0")}:00
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Colunas de cada dia */}
                    {diasGrade.map((d) => {
                      const evsDia = eventosPorDia.get(d) ?? [];
                      const blsDia = blocosPorDia.get(d) ?? [];

                      const itensBrutos: ItemGrade[] = [
                        ...evsDia.map((ev) => {
                          const ini = Math.max(HORA_INICIO * 60, horaParaMinutos(ev.horaInicio));
                          const fim = Math.min(
                            HORA_FIM * 60,
                            Math.max(ini + 25, horaParaMinutos(ev.horaInicio) + (ev.duracaoMinutos || 60)),
                          );
                          return { key: `ev-${ev.id}`, inicioMin: ini, fimMin: fim, tipoItem: "evento" as const, evento: ev };
                        }),
                        ...blsDia.map((bl) => {
                          const ini = Math.max(HORA_INICIO * 60, horaParaMinutos(bl.horaInicio));
                          const fim = Math.min(HORA_FIM * 60, Math.max(ini + 25, horaParaMinutos(bl.horaFim)));
                          return { key: `bl-${bl.id}`, inicioMin: ini, fimMin: fim, tipoItem: "ocupado" as const, ocupado: bl };
                        }),
                      ];

                      const posicionados = calcularLayoutSobreposicao(itensBrutos);

                      return (
                        <div
                          key={d}
                          className={cn("relative border-l", d === hoje && "bg-primary/[0.02]")}
                          style={{ height: `${alturaTotalGrade}px` }}
                        >
                          {/* Células clicáveis de 1h (com linha pontilhada nos 30min) */}
                          {HORAS.map((h) => (
                            <div key={h} className="relative border-b border-border/60" style={{ height: `${PX_POR_HORA}px` }}>
                              <button
                                type="button"
                                aria-label={`Agendar em ${d} às ${String(h).padStart(2, "0")}:00`}
                                onClick={() => abrirNovoCompromisso(d, `${String(h).padStart(2, "0")}:00`)}
                                className="block h-1/2 w-full border-b border-dashed border-border/35 transition-colors hover:bg-primary/10"
                              />
                              <button
                                type="button"
                                aria-label={`Agendar em ${d} às ${String(h).padStart(2, "0")}:30`}
                                onClick={() => abrirNovoCompromisso(d, `${String(h).padStart(2, "0")}:30`)}
                                className="block h-1/2 w-full transition-colors hover:bg-primary/10"
                              />
                            </div>
                          ))}

                          {/* Linha vermelha do horário atual */}
                          {d === hoje && linhaAgoraTop !== null && (
                            <div
                              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                              style={{ top: `${linhaAgoraTop}px` }}
                            >
                              <span className="-ml-1.5 size-2.5 rounded-full bg-rose-500 shadow-xs" />
                              <span className="h-[2px] flex-1 bg-rose-500" />
                            </div>
                          )}

                          {/* Cards dos eventos e blocos ocupados */}
                          {posicionados.map((item) => {
                            const top = ((item.inicioMin - HORA_INICIO * 60) / 60) * PX_POR_HORA;
                            const height = Math.max(24, ((item.fimMin - item.inicioMin) / 60) * PX_POR_HORA - 2);
                            const widthPct = 100 / item.totalColunas;
                            const leftPct = item.coluna * widthPct;

                            if (item.tipoItem === "ocupado" && item.ocupado) {
                              const b = item.ocupado;
                              return (
                                <div
                                  key={item.key}
                                  style={{
                                    top: `${top + 1}px`,
                                    height: `${height}px`,
                                    left: `calc(${leftPct}% + 2px)`,
                                    width: `calc(${widthPct}% - 4px)`,
                                  }}
                                  title={`Horário ocupado: ${b.usuarioNome} (${b.cargo === "GESTOR" ? "Gestor" : "Coordenador"}) das ${b.horaInicio} às ${b.horaFim}`}
                                  className="absolute z-10 overflow-hidden rounded-md border border-dashed border-amber-500/60 bg-amber-500/10 px-1.5 py-1 text-[11px] text-amber-900 dark:text-amber-200"
                                >
                                  <div className="flex items-center gap-1 font-medium leading-tight">
                                    <Lock className="size-3 shrink-0" />
                                    <span className="truncate">Ocupado · {b.usuarioNome}</span>
                                  </div>
                                  {height >= 38 && (
                                    <p className="truncate text-[10px] opacity-80">
                                      {b.horaInicio}–{b.horaFim} ({b.cargo === "GESTOR" ? "Gestor" : "Coord."})
                                    </p>
                                  )}
                                </div>
                              );
                            }

                            const ev = item.evento!;
                            const corKey = corPadraoEvento(ev.tipo, ev.cor);
                            const estilo = CORES_ESTILO[corKey];
                            const cliente = ev.leadNome ?? ev.clienteNome;

                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => abrirEvento(ev)}
                                style={{
                                  top: `${top + 1}px`,
                                  height: `${height}px`,
                                  left: `calc(${leftPct}% + 2px)`,
                                  width: `calc(${widthPct}% - 4px)`,
                                }}
                                className={cn(
                                  "absolute z-10 flex flex-col overflow-hidden rounded-md border border-l-[3px] px-1.5 py-1 text-left shadow-xs transition-colors",
                                  estilo.bg,
                                  estilo.borda,
                                  estilo.texto,
                                  ev.concluida && "opacity-60",
                                )}
                              >
                                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold leading-tight">
                                  <span className={cn("truncate", ev.concluida && "line-through")}>{ev.titulo}</span>
                                  <span className="shrink-0 font-mono text-[10px] opacity-80">{ev.horaInicio}</span>
                                </div>
                                {height >= 40 && (
                                  <p className="truncate text-[10px] opacity-85">
                                    {ev.horaInicio}–{ev.horaFim}
                                    {cliente ? ` · ${cliente}` : ` · ${TIPOS_EVENTO_ROTULO[ev.tipo] ?? ev.tipo}`}
                                  </p>
                                )}
                                {height >= 58 && ev.participanteNome && (
                                  <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium opacity-90">
                                    <User className="size-2.5 shrink-0" />
                                    <span className="truncate">
                                      {ev.participanteCargo === "GESTOR" ? "Gestor" : "Coord."}: {ev.participanteNome}
                                    </span>
                                  </p>
                                )}
                                {height >= 76 && ev.local && (
                                  <p className="flex items-center gap-1 truncate text-[10px] opacity-75">
                                    <MapPin className="size-2.5 shrink-0" />
                                    <span className="truncate">{ev.local}</span>
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VISÃO MÊS */}
          {visao === "mes" && (
            <div className="rounded-xl border bg-card p-3 shadow-xs">
              <div className="mb-1.5 grid grid-cols-7 gap-1">
                {DIAS_SEMANA.map((d) => (
                  <p key={d} className="text-center text-xs font-semibold text-muted-foreground">
                    {d}
                  </p>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: offsetMes }).map((_, i) => (
                  <div key={`v-${i}`} className="min-h-24 rounded-md bg-muted/20" />
                ))}
                {dias.map((d) => {
                  const evs = eventosPorDia.get(d) ?? [];
                  const bls = blocosPorDia.get(d) ?? [];
                  const ehHoje = d === hoje;
                  return (
                    <div
                      key={d}
                      className={cn(
                        "group flex min-h-28 flex-col rounded-lg border bg-background p-1.5 text-xs transition-colors",
                        ehHoje && "ring-2 ring-primary",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <Link
                          href={href("dia", d)}
                          className={cn(
                            "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                            ehHoje ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                          )}
                        >
                          {Number(d.slice(8))}
                        </Link>
                        <button
                          type="button"
                          title={`Agendar em ${d.split("-").reverse().join("/")}`}
                          onClick={() => abrirNovoCompromisso(d, "09:00")}
                          className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <div className="grid gap-1">
                        {evs.slice(0, 3).map((ev) => {
                          const est = CORES_ESTILO[corPadraoEvento(ev.tipo, ev.cor)];
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => abrirEvento(ev)}
                              className={cn(
                                "truncate rounded border-l-2 px-1 py-0.5 text-left text-[11px]",
                                est.bg,
                                est.borda,
                                est.texto,
                                ev.concluida && "line-through opacity-60",
                              )}
                            >
                              <span className="font-mono text-[10px]">{ev.horaInicio}</span> {ev.titulo}
                            </button>
                          );
                        })}
                        {bls.length > 0 && evs.length < 3 && (
                          <span className="flex items-center gap-1 truncate rounded bg-amber-500/10 px-1 py-0.5 text-[10px] text-amber-800 dark:text-amber-200">
                            <Lock className="size-2.5 shrink-0" />
                            {bls.length} ocupado(s) liderança
                          </span>
                        )}
                        {evs.length > 3 && (
                          <Link href={href("dia", d)} className="px-1 text-[10px] font-medium text-primary hover:underline">
                            +{evs.length - 3} compromisso(s)
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISÃO LISTA */}
          {visao === "lista" && (
            <Card>
              <CardContent className="grid gap-4 pt-5">
                {eventosFiltrados.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                    <CalendarIcon className="size-8 text-muted-foreground/60" />
                    <p className="text-sm text-muted-foreground">Nenhum compromisso encontrado neste período.</p>
                    <Button size="sm" onClick={() => abrirNovoCompromisso(dia, "09:00")}>
                      <Plus className="mr-1.5 size-4" /> Agendar compromisso
                    </Button>
                  </div>
                ) : (
                  dias
                    .filter((d) => (eventosPorDia.get(d)?.length ?? 0) > 0)
                    .map((d) => {
                      const lista = eventosPorDia.get(d) ?? [];
                      const dow = new Date(`${d}T12:00:00-03:00`).getUTCDay();
                      return (
                        <div key={d} className="grid gap-2">
                          <div className="flex items-center gap-2 border-b pb-1 text-xs font-semibold">
                            <span className={cn(d === hoje && "text-primary")}>
                              {DIAS_SEMANA[dow]}, {d.split("-").reverse().join("/")}
                              {d === hoje ? " · Hoje" : ""}
                            </span>
                            <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                              {lista.length}
                            </Badge>
                          </div>
                          <ul className="grid gap-2">
                            {lista.map((ev) => {
                              const est = CORES_ESTILO[corPadraoEvento(ev.tipo, ev.cor)];
                              const cliente = ev.leadNome ?? ev.clienteNome;
                              const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.titulo)}&dates=${fmtGoogleCalData(ev.inicio)}/${fmtGoogleCalData(ev.fim)}`;
                              const wa = `https://wa.me/${(ev.leadTelefone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(`Olá! Confirmando nosso compromisso "${ev.titulo}" em ${ev.dia.split("-").reverse().join("/")} às ${ev.horaInicio}.`)}`;
                              return (
                                <li
                                  key={ev.id}
                                  className={cn(
                                    "flex flex-wrap items-center gap-3 rounded-lg border border-l-4 bg-card p-3 text-sm",
                                    est.borda,
                                    ev.concluida && "opacity-65",
                                  )}
                                >
                                  <Checkbox
                                    checked={ev.concluida}
                                    disabled={alternandoId === ev.id}
                                    aria-label={`Concluir ${ev.titulo}`}
                                    onCheckedChange={(v) => concluirRapido(ev, Boolean(v))}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => abrirEvento(ev)}
                                    className="min-w-0 flex-1 text-left"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className={cn("font-semibold", ev.concluida && "line-through")}>
                                        {ev.titulo}
                                      </span>
                                      <Badge variant="outline" className="text-[10px]">
                                        {TIPOS_EVENTO_ROTULO[ev.tipo] ?? ev.tipo}
                                      </Badge>
                                      {ev.participanteNome && (
                                        <Badge variant="secondary" className="gap-1 text-[10px]">
                                          <User className="size-3" />
                                          {ev.participanteCargo === "GESTOR" ? "Gestor" : "Coord."}: {ev.participanteNome}
                                        </Badge>
                                      )}
                                      {ev.prioridade === "ALTA" && !ev.concluida && (
                                        <Badge variant="destructive" className="text-[10px]">
                                          Alta
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                      <span className="inline-flex items-center gap-1 font-mono">
                                        <Clock className="size-3" />
                                        {ev.horaInicio}–{ev.horaFim}
                                      </span>
                                      {cliente && <span>Cliente: {cliente}</span>}
                                      <span>Agendado por: {ev.responsavelNome}</span>
                                      {ev.local && (
                                        <span className="inline-flex items-center gap-1">
                                          <MapPin className="size-3" />
                                          {ev.local}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1">
                                    <a
                                      href={gcal}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="Adicionar ao Google Calendar"
                                      className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-primary"
                                    >
                                      <CalendarPlus className="size-4" />
                                    </a>
                                    <a
                                      href={wa}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="Lembrar no WhatsApp"
                                      className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-emerald-600"
                                    >
                                      <MessageCircle className="size-4" />
                                    </a>
                                    <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => abrirEvento(ev)}>
                                      <CheckCircle2 className="mr-1 size-3.5" /> Abrir
                                    </Button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })
                )}
              </CardContent>
            </Card>
          )}
        </section>
      </div>

      {/* Modal de criação / edição com verificação em tempo real de conflitos */}
      <ModalCompromisso
        aberto={modalAberto}
        onFechar={() => setModalAberto(false)}
        perfil={perfil}
        base={base}
        evento={eventoSelecionado}
        diaInicial={slotDia}
        horaInicial={slotHora || minutosParaHora(9 * 60)}
        participanteInicialId={participantePreSelecionado}
        participantes={participantes}
        leads={leads}
      />
    </div>
  );
}
