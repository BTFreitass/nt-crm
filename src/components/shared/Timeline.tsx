"use client";

import { useState } from "react";
import { CalendarCheck, FileText, Mail, MessageCircle, MessageSquare, Paperclip, Phone, StickyNote, Users } from "lucide-react";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";

export const TIPOS_INTERACAO = {
  ANOTACAO: { nome: "Anotação", icone: StickyNote, cor: "text-slate-500" },
  WHATSAPP: { nome: "WhatsApp", icone: MessageCircle, cor: "text-green-600" },
  LIGACAO: { nome: "Ligação", icone: Phone, cor: "text-blue-600" },
  EMAIL: { nome: "E-mail", icone: Mail, cor: "text-violet-600" },
  VISITA: { nome: "Visita", icone: CalendarCheck, cor: "text-teal-600" },
  SMS: { nome: "SMS", icone: MessageSquare, cor: "text-orange-600" },
  TAREFA: { nome: "Tarefa", icone: FileText, cor: "text-slate-500" },
  REUNIAO: { nome: "Reunião", icone: Users, cor: "text-blue-600" },
} as const;

export type ItemTimeline = { id: string; tipo: keyof typeof TIPOS_INTERACAO; texto: string; autor: string; criadoEm: string; anexoUrl: string | null };

/** Linha do tempo de atividades com filtro por tipo. */
export function Timeline({ itens }: { itens: ItemTimeline[] }) {
  const [filtro, setFiltro] = useState<string>("");
  const visiveis = filtro ? itens.filter((i) => i.tipo === filtro) : itens;
  const tipos = [...new Set(itens.map((i) => i.tipo))];

  return (
    <div className="grid gap-3">
      {tipos.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar atividades">
          <button type="button" onClick={() => setFiltro("")} className={cn("rounded-full border px-2.5 py-0.5 text-xs", !filtro && "bg-primary text-primary-foreground")}>
            Todas ({itens.length})
          </button>
          {tipos.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFiltro(t)}
              className={cn("rounded-full border px-2.5 py-0.5 text-xs", filtro === t && "bg-primary text-primary-foreground")}
            >
              {TIPOS_INTERACAO[t].nome} ({itens.filter((i) => i.tipo === t).length})
            </button>
          ))}
        </div>
      )}
      {visiveis.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma atividade registrada.</p>}
      <ol className="relative grid gap-4 border-l pl-6">
        {visiveis.map((i) => {
          const t = TIPOS_INTERACAO[i.tipo];
          const Icone = t.icone;
          return (
            <li key={i.id} className="relative">
              <span className={cn("absolute -left-[2.05rem] flex size-6 items-center justify-center rounded-full border bg-background", t.cor)}>
                <Icone className="size-3.5" />
              </span>
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{t.nome}</span> · {i.autor} · {formatarDataHora(i.criadoEm)}
              </p>
              <p className="whitespace-pre-wrap text-sm">{i.texto}</p>
              {i.anexoUrl && (
                <a href={i.anexoUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                  <Paperclip className="size-3" /> Anexo
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
