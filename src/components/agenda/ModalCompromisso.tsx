"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { CORES_AGENDA, type CorAgenda } from "@/modules/leads/leads.schema";
import {
  atualizarCompromissoAgendaAction,
  concluirCompromissoAgendaAction,
  consultarDisponibilidadeDiaAction,
  criarCompromissoAgendaAction,
  excluirCompromissoAgendaAction,
} from "@/app/actions/agenda";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import {
  CORES_ESTILO,
  DURACOES_OPCOES,
  TIPOS_EVENTO_ROTULO,
  corPadraoEvento,
  fmtGoogleCalData,
  horaParaMinutos,
  somarMinutosHora,
  sugerirProximoHorarioLivre,
  type EventoAgenda,
  type LeadOpcaoUI,
  type ParticipanteOpcaoUI,
} from "./agenda-tipos";

type Props = {
  aberto: boolean;
  onFechar: () => void;
  perfil: Perfil;
  base: string;
  evento: EventoAgenda | null;
  diaInicial: string;
  horaInicial: string;
  participanteInicialId?: string | null;
  participantes: ParticipanteOpcaoUI[];
  leads: LeadOpcaoUI[];
};

type OcupadoSlot = { horaInicio: string; horaFim: string; inicioMs: number; fimMs: number };

const SELECT_CLS =
  "h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function ModalCompromisso({
  aberto,
  onFechar,
  perfil,
  base,
  evento,
  diaInicial,
  horaInicial,
  participanteInicialId,
  participantes,
  leads,
}: Props) {
  const router = useRouter();
  const [salvando, startTransition] = useTransition();
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<string>("REUNIAO");
  const [dia, setDia] = useState(diaInicial);
  const [hora, setHora] = useState(horaInicial);
  const [duracaoMinutos, setDuracaoMinutos] = useState(60);
  const [participanteId, setParticipanteId] = useState<string>("");
  const [leadId, setLeadId] = useState<string>("");
  const [buscaLead, setBuscaLead] = useState("");
  const [clienteNome, setClienteNome] = useState("");
  const [local, setLocal] = useState("");
  const [descricao, setDescricao] = useState("");
  const [prioridade, setPrioridade] = useState<"BAIXA" | "MEDIA" | "ALTA">("MEDIA");
  const [cor, setCor] = useState<CorAgenda>("azul");

  const [consultandoDisp, setConsultandoDisp] = useState(false);
  const [ocupadosParticipante, setOcupadosParticipante] = useState<OcupadoSlot[]>([]);
  const [ocupadosProprio, setOcupadosProprio] = useState<OcupadoSlot[]>([]);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Sincroniza estado do formulário quando o modal abre ou muda de evento/slot
  useEffect(() => {
    if (!aberto) return;
    const t = setTimeout(() => {
      setErroForm(null);
      setBuscaLead("");
      if (evento) {
        setTitulo(evento.titulo);
        setTipo(evento.tipo);
        setDia(evento.dia);
        setHora(evento.horaInicio);
        setDuracaoMinutos(evento.duracaoMinutos || 60);
        setParticipanteId(evento.participanteId ?? "");
        setLeadId(evento.leadId ?? "");
        setClienteNome(evento.clienteNome ?? "");
        setLocal(evento.local ?? "");
        setDescricao(evento.descricao ?? "");
        setPrioridade(evento.prioridade);
        setCor(corPadraoEvento(evento.tipo, evento.cor));
      } else {
        setTitulo("");
        setTipo("REUNIAO");
        setDia(diaInicial);
        setHora(horaInicial);
        setDuracaoMinutos(60);
        setParticipanteId(participanteInicialId ?? "");
        setLeadId("");
        setClienteNome("");
        setLocal("");
        setDescricao("");
        setPrioridade("MEDIA");
        setCor("azul");
      }
    }, 0);
    return () => clearTimeout(t);
  }, [aberto, evento, diaInicial, horaInicial, participanteInicialId]);

  // Consulta disponibilidade real do participante (Gestor/Coordenador) e do próprio usuário ao trocar dia ou participante
  useEffect(() => {
    if (!aberto || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return;
    let cancelado = false;
    const timer = setTimeout(async () => {
      setConsultandoDisp(true);
      const res = await executarAcaoSegura(() =>
        consultarDisponibilidadeDiaAction(perfil, dia, participanteId || null, evento?.id ?? null),
      );
      if (cancelado) return;
      setConsultandoDisp(false);
      if (res.ok) {
        setOcupadosParticipante(res.data.ocupadosParticipante);
        setOcupadosProprio(res.data.ocupadosProprio);
      }
    }, 120);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [aberto, perfil, dia, participanteId, evento?.id]);

  const participanteSelecionado = useMemo(
    () => participantes.find((p) => p.id === participanteId) ?? null,
    [participantes, participanteId],
  );

  const horaFimCalculada = useMemo(() => somarMinutosHora(hora, duracaoMinutos), [hora, duracaoMinutos]);

  const conflitoAtual = useMemo(() => {
    if (!/^\d{2}:\d{2}$/.test(hora)) return null;
    const ini = horaParaMinutos(hora);
    const fim = ini + duracaoMinutos;

    if (participanteSelecionado) {
      const ch = ocupadosParticipante.find((o) => {
        const oIni = horaParaMinutos(o.horaInicio);
        const oFim = Math.max(horaParaMinutos(o.horaFim), oIni + 15);
        return ini < oFim && oIni < fim;
      });
      if (ch) {
        const cargo = participanteSelecionado.cargo === "GESTOR" ? "Gestor" : "Coordenador";
        return {
          quem: `${participanteSelecionado.nome} (${cargo})`,
          faixa: `${ch.horaInicio} às ${ch.horaFim}`,
        };
      }
    }

    const exigeExclusiva = tipo === "REUNIAO" || tipo === "VISITA" || Boolean(participanteId);
    if (exigeExclusiva) {
      const chProprio = ocupadosProprio.find((o) => {
        const oIni = horaParaMinutos(o.horaInicio);
        const oFim = Math.max(horaParaMinutos(o.horaFim), oIni + 15);
        return ini < oFim && oIni < fim;
      });
      if (chProprio) {
        return {
          quem: "Sua agenda",
          faixa: `${chProprio.horaInicio} às ${chProprio.horaFim}`,
        };
      }
    }
    return null;
  }, [hora, duracaoMinutos, participanteSelecionado, ocupadosParticipante, ocupadosProprio, tipo, participanteId]);

  const proximoHorarioLivre = useMemo(() => {
    if (!conflitoAtual) return null;
    const combinados = [
      ...ocupadosParticipante,
      ...(tipo === "REUNIAO" || tipo === "VISITA" || participanteId ? ocupadosProprio : []),
    ];
    return sugerirProximoHorarioLivre(hora, duracaoMinutos, combinados);
  }, [conflitoAtual, ocupadosParticipante, ocupadosProprio, tipo, participanteId, hora, duracaoMinutos]);

  const leadsFiltrados = useMemo(() => {
    const q = buscaLead.trim().toLowerCase();
    if (!q) return leads.slice(0, 40);
    return leads
      .filter((l) => l.nome.toLowerCase().includes(q) || (l.empreendimento ?? "").toLowerCase().includes(q))
      .slice(0, 40);
  }, [leads, buscaLead]);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErroForm(null);
    if (!titulo.trim()) {
      setErroForm("Informe o título do compromisso.");
      return;
    }
    const payload = {
      titulo: titulo.trim(),
      tipo,
      dia,
      hora,
      duracaoMinutos,
      prioridade,
      participanteId: participanteId || null,
      clienteNome: leadId ? null : clienteNome.trim() || null,
      local: local.trim() || null,
      descricao: descricao.trim() || null,
      cor,
    };

    startTransition(async () => {
      const r = await executarAcaoSegura(() =>
        evento
          ? atualizarCompromissoAgendaAction(perfil, evento.id, payload, leadId || null)
          : criarCompromissoAgendaAction(perfil, leadId || null, payload),
      );
      if (!r.ok) {
        setErroForm(r.erro);
        toast.error(r.erro);
        return;
      }
      toast.success(evento ? "Compromisso atualizado." : "Compromisso agendado com sucesso.");
      onFechar();
      router.refresh();
    });
  }

  function alternarConclusao() {
    if (!evento) return;
    startTransition(async () => {
      const r = await executarAcaoSegura(() => concluirCompromissoAgendaAction(perfil, evento.id, !evento.concluida));
      if (!r.ok) {
        setErroForm(r.erro);
        toast.error(r.erro);
        return;
      }
      toast.success(!evento.concluida ? "Compromisso concluído." : "Compromisso reaberto.");
      onFechar();
      router.refresh();
    });
  }

  function confirmarExcluir() {
    if (!evento) return;
    startTransition(async () => {
      const r = await executarAcaoSegura(() => excluirCompromissoAgendaAction(perfil, evento.id));
      setConfirmarExclusao(false);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success("Compromisso removido da agenda.");
      onFechar();
      router.refresh();
    });
  }

  const gcalUrl = evento
    ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
        `${evento.titulo}${evento.leadNome || evento.clienteNome ? ` · ${evento.leadNome ?? evento.clienteNome}` : ""}`,
      )}&dates=${fmtGoogleCalData(evento.inicio)}/${fmtGoogleCalData(evento.fim)}&details=${encodeURIComponent(
        [
          evento.participanteNome ? `Participante: ${evento.participanteNome}` : null,
          evento.descricao,
          "Agendado via NT CRM",
        ]
          .filter(Boolean)
          .join("\n"),
      )}${evento.local ? `&location=${encodeURIComponent(evento.local)}` : ""}`
    : null;

  const waUrl = evento
    ? `https://wa.me/${(evento.leadTelefone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(
        `Olá${evento.leadNome || evento.clienteNome ? ` ${(evento.leadNome ?? evento.clienteNome)!.split(" ")[0]}` : ""}! Passando para confirmar nosso compromisso "${evento.titulo}" em ${evento.dia.split("-").reverse().join("/")} das ${evento.horaInicio} às ${evento.horaFim}${evento.local ? ` (${evento.local})` : ""}. Podemos confirmar?`,
      )}`
    : null;

  const gestores = participantes.filter((p) => p.cargo === "GESTOR");
  const coordenadores = participantes.filter((p) => p.cargo === "COORDENADOR");

  return (
    <>
      <Dialog open={aberto} onOpenChange={(o) => !o && !salvando && onFechar()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className={cn("size-3 rounded-full", CORES_ESTILO[cor].bolinha)} />
              <span>{evento ? "Detalhes e edição do compromisso" : "Novo compromisso / Reunião"}</span>
              {evento?.concluida && <Badge variant="secondary">Concluído</Badge>}
            </DialogTitle>
            <DialogDescription>
              {evento
                ? `Agendado por ${evento.responsavelNome}. Alterações validam automaticamente se o horário está livre.`
                : "Selecione se o Gestor ou Coordenador vai participar — o sistema bloqueia automaticamente choques de horário."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={salvar} className="grid gap-4">
            {/* Tipo e Título */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="ag-tipo">Tipo</Label>
                <select
                  id="ag-tipo"
                  className={SELECT_CLS}
                  value={tipo}
                  onChange={(e) => {
                    const novo = e.target.value;
                    setTipo(novo);
                    if (!evento) setCor(corPadraoEvento(novo));
                  }}
                >
                  {Object.entries(TIPOS_EVENTO_ROTULO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="ag-titulo">Título do compromisso</Label>
                <Input
                  id="ag-titulo"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex.: Reunião de fechamento com cliente"
                  required
                />
              </div>
            </div>

            {/* Participante (Gestor ou Coordenador) — destaque principal */}
            <div className="grid gap-2 rounded-lg border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="ag-part" className="flex items-center gap-1.5 text-sm font-medium">
                  <Users className="size-4 text-primary" />
                  <span>Quem da liderança vai participar? (bloqueio anti-conflito)</span>
                </Label>
                {consultandoDisp && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" /> Checando agenda...
                  </span>
                )}
              </div>

              <select
                id="ag-part"
                className={SELECT_CLS}
                value={participanteId}
                onChange={(e) => setParticipanteId(e.target.value)}
              >
                <option value="">Sem participante extra (apenas minha agenda)</option>
                {gestores.length > 0 && (
                  <optgroup label="Gestores">
                    {gestores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} — Gestor
                      </option>
                    ))}
                  </optgroup>
                )}
                {coordenadores.length > 0 && (
                  <optgroup label="Coordenadores">
                    {coordenadores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} — Coordenador
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {/* Painel de disponibilidade do dia */}
              {participanteSelecionado && (
                <div className="grid gap-1.5 text-xs">
                  {ocupadosParticipante.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span>
                        <strong>{participanteSelecionado.nome}</strong> está com a agenda livre em{" "}
                        {dia.split("-").reverse().join("/")}.
                      </span>
                    </p>
                  ) : (
                    <div className="grid gap-1">
                      <span className="text-muted-foreground">
                        Horários já ocupados de <strong>{participanteSelecionado.nome}</strong> neste dia:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ocupadosParticipante.map((o, i) => (
                          <Badge key={i} variant="outline" className="border-amber-500/50 bg-amber-500/10 text-[11px]">
                            <Clock className="mr-1 size-3" />
                            {o.horaInicio}–{o.horaFim}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Data, Hora e Duração */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="ag-dia">Data</Label>
                <Input id="ag-dia" type="date" value={dia} onChange={(e) => setDia(e.target.value)} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ag-hora">Início</Label>
                <Input id="ag-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ag-dur">Duração (até {horaFimCalculada})</Label>
                <select
                  id="ag-dur"
                  className={SELECT_CLS}
                  value={duracaoMinutos}
                  onChange={(e) => setDuracaoMinutos(Number(e.target.value))}
                >
                  {DURACOES_OPCOES.map((d) => (
                    <option key={d.minutos} value={d.minutos}>
                      {d.rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Alerta imediato de conflito + botão de próximo horário livre */}
            {conflitoAtual && (
              <div className="flex flex-col gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Conflito de horário detectado</p>
                    <p>
                      {conflitoAtual.quem} já possui compromisso das <strong>{conflitoAtual.faixa}</strong>. Não é
                      permitido sobrepor reuniões.
                    </p>
                  </div>
                </div>
                {proximoHorarioLivre && (
                  <div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 border-destructive/40 bg-background text-xs text-foreground hover:bg-accent"
                      onClick={() => setHora(proximoHorarioLivre)}
                    >
                      <Sparkles className="mr-1.5 size-3.5 text-primary" />
                      Usar próximo horário livre ({proximoHorarioLivre}–{somarMinutosHora(proximoHorarioLivre, duracaoMinutos)})
                    </Button>
                  </div>
                )}
              </div>
            )}

            {!conflitoAtual && participanteSelecionado && !consultandoDisp && (
              <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                <UserCheck className="size-4 shrink-0" />
                <span>
                  Horário confirmado disponível ({hora} às {horaFimCalculada}) para{" "}
                  <strong>{participanteSelecionado.nome}</strong>.
                </span>
              </div>
            )}

            {/* Cliente / Lead */}
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="ag-lead">Vincular a um Lead (opcional)</Label>
                {leads.length > 10 && (
                  <Input
                    value={buscaLead}
                    onChange={(e) => setBuscaLead(e.target.value)}
                    placeholder="Filtrar lead pelo nome..."
                    className="h-8 text-xs"
                  />
                )}
                <select id="ag-lead" className={SELECT_CLS} value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                  <option value="">Sem lead vinculado</option>
                  {leadsFiltrados.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nome}
                      {l.empreendimento ? ` · ${l.empreendimento}` : ""}
                    </option>
                  ))}
                </select>
                {evento?.leadId && (
                  <Link
                    href={`${base}/leads/${evento.leadId}`}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Abrir ficha do lead <ExternalLink className="size-3" />
                  </Link>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="ag-cli">Ou nome do cliente / convidado</Label>
                <Input
                  id="ag-cli"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  disabled={Boolean(leadId)}
                  placeholder={leadId ? "Usando nome do lead selecionado" : "Ex.: Carlos Eduardo (visita estande)"}
                />
              </div>
            </div>

            {/* Local, Prioridade e Cor */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="ag-local" className="flex items-center gap-1">
                  <MapPin className="size-3.5 text-muted-foreground" /> Local ou link (Meet / Zoom)
                </Label>
                <Input
                  id="ag-local"
                  value={local}
                  onChange={(e) => setLocal(e.target.value)}
                  placeholder="Ex.: Sala de reuniões, Estande ou link Google Meet"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="ag-prio">Prioridade</Label>
                <select
                  id="ag-prio"
                  className={SELECT_CLS}
                  value={prioridade}
                  onChange={(e) => setPrioridade(e.target.value as "BAIXA" | "MEDIA" | "ALTA")}
                >
                  <option value="BAIXA">Baixa</option>
                  <option value="MEDIA">Média</option>
                  <option value="ALTA">Alta</option>
                </select>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label>Cor no calendário</Label>
              <div className="flex flex-wrap items-center gap-2">
                {CORES_AGENDA.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCor(c)}
                    title={CORES_ESTILO[c].rotulo}
                    aria-label={`Cor ${CORES_ESTILO[c].rotulo}`}
                    className={cn(
                      "size-6 rounded-full transition-transform",
                      CORES_ESTILO[c].bolinha,
                      cor === c ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-background" : "opacity-75 hover:opacity-100",
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="ag-desc">Pauta / Observações</Label>
              <Textarea
                id="ag-desc"
                rows={2}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Resumo do que será tratado na reunião, unidade de interesse, documentos necessários..."
              />
            </div>

            {erroForm && (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {erroForm}
              </p>
            )}

            {/* Atalhos externos quando visualizando evento existente */}
            {evento && (
              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                {gcalUrl && (
                  <Button type="button" variant="outline" size="sm" asChild>
                    <a href={gcalUrl} target="_blank" rel="noreferrer">
                      <CalendarPlus className="mr-1.5 size-3.5" /> Google Calendar
                    </a>
                  </Button>
                )}
                {waUrl && (
                  <Button type="button" variant="outline" size="sm" asChild>
                    <a href={waUrl} target="_blank" rel="noreferrer">
                      <MessageCircle className="mr-1.5 size-3.5 text-emerald-600" /> Lembrar no WhatsApp
                    </a>
                  </Button>
                )}
                <Button type="button" variant="outline" size="sm" disabled={salvando} onClick={alternarConclusao}>
                  <CheckCircle2 className="mr-1.5 size-3.5" />
                  {evento.concluida ? "Reabrir" : "Marcar concluído"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={salvando}
                  onClick={() => setConfirmarExclusao(true)}
                >
                  <Trash2 className="mr-1.5 size-3.5" /> Excluir
                </Button>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvando || Boolean(conflitoAtual)}>
                {salvando ? "Salvando..." : evento ? "Salvar alterações" : "Agendar compromisso"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={confirmarExclusao}
        onFechar={() => setConfirmarExclusao(false)}
        titulo="Excluir compromisso da agenda?"
        descricao={
          evento
            ? `O compromisso "${evento.titulo}" (${evento.dia.split("-").reverse().join("/")} às ${evento.horaInicio}) será removido e o horário ficará liberado.`
            : undefined
        }
        rotuloConfirmar="Sim, excluir"
        destrutivo
        carregando={salvando}
        onConfirmar={confirmarExcluir}
      />
    </>
  );
}
