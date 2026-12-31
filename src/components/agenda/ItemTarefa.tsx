import Link from "next/link";
import { CalendarPlus, MessageCircle } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { horaSP } from "@/lib/datas";
import { formatarData } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { BotaoConcluir } from "./BotaoConcluir";

function fmtGoogleCal(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export type TarefaAgenda = {
  id: string;
  titulo: string;
  tipo: string;
  dataHora: Date;
  dataFim?: Date | null;
  duracaoMinutos?: number;
  prioridade: "BAIXA" | "MEDIA" | "ALTA";
  concluida: boolean;
  responsavel: { nome: string };
  participante?: { nome: string } | null;
  clienteNome?: string | null;
  lead: { id: string; pessoa: { nome: string } } | null;
};

const TIPO: Record<string, string> = {
  REUNIAO: "Reunião",
  TAREFA: "Tarefa",
  VISITA: "Visita",
  LIGACAO: "Ligação",
  WHATSAPP: "WhatsApp",
  EMAIL: "E-mail",
};

export function ItemTarefa({ t, perfil, base, mostrarData = false, mostrarResponsavel = false, agora }: { t: TarefaAgenda; perfil: Perfil; base: string; mostrarData?: boolean; mostrarResponsavel?: boolean; agora: number }) {
  const atrasada = !t.concluida && t.dataHora.getTime() < agora;
  const durMs = (t.duracaoMinutos && t.duracaoMinutos > 0 ? t.duracaoMinutos : 60) * 60_000;
  const fim = t.dataFim && t.dataFim.getTime() > t.dataHora.getTime() ? t.dataFim : new Date(t.dataHora.getTime() + durMs);
  const nomeCliente = t.lead?.pessoa.nome ?? t.clienteNome ?? null;
  const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `${t.titulo}${nomeCliente ? ` · ${nomeCliente}` : ""}`,
  )}&dates=${fmtGoogleCal(t.dataHora)}/${fmtGoogleCal(fim)}&details=${encodeURIComponent(
    `Agendado via NT CRM (${TIPO[t.tipo] ?? t.tipo})${t.participante ? ` · Participante: ${t.participante.nome}` : ""}`,
  )}`;
  const waMsg = `Olá${nomeCliente ? ` ${nomeCliente.split(" ")[0]}` : ""}! Passando para confirmar nosso compromisso (${t.titulo}) em ${formatarData(t.dataHora)} às ${horaSP(t.dataHora)}. Podemos confirmar?`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(waMsg)}`;

  return (
    <li
      className={cn(
        "flex items-start gap-2 rounded-md border bg-card p-2 text-sm",
        t.tipo === "VISITA" && "border-l-4 border-l-teal-500",
        t.tipo === "REUNIAO" && "border-l-4 border-l-blue-500",
      )}
    >
      <BotaoConcluir perfil={perfil} id={t.id} concluida={t.concluida} titulo={t.titulo} />
      <div className="min-w-0 flex-1">
        <p className={cn("font-medium leading-tight", t.concluida && "text-muted-foreground line-through")}>{t.titulo}</p>
        <p className={cn("text-xs text-muted-foreground", atrasada && "text-destructive")}>
          {mostrarData && `${formatarData(t.dataHora)} `}
          {horaSP(t.dataHora)}–{horaSP(fim)} · {TIPO[t.tipo] ?? t.tipo}
          {mostrarResponsavel && ` · ${t.responsavel.nome}`}
          {t.participante && ` · com ${t.participante.nome}`}
        </p>
        {t.lead ? (
          <Link href={`${base}/leads/${t.lead.id}`} className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
            {t.lead.pessoa.nome}
          </Link>
        ) : (
          t.clienteNome && <span className="text-xs text-muted-foreground">{t.clienteNome}</span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {!t.concluida && (
          <>
            <a
              href={gcalUrl}
              target="_blank"
              rel="noreferrer"
              title="Adicionar ao Google Calendar"
              aria-label="Adicionar ao Google Calendar"
              className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
            >
              <CalendarPlus className="size-3.5" />
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              title="Enviar lembrete no WhatsApp"
              aria-label="Enviar lembrete no WhatsApp"
              className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-emerald-600"
            >
              <MessageCircle className="size-3.5" />
            </a>
          </>
        )}
        {t.prioridade === "ALTA" && !t.concluida && <Badge variant="destructive">Alta</Badge>}
      </div>
    </li>
  );
}
