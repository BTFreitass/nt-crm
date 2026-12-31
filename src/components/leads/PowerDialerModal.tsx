"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckSquare, ChevronLeft, ChevronRight, Layers, MessageCircle, Phone, PhoneCall, Tag } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { acaoEmMassaLeadsAction } from "@/app/actions/etiquetas";
import { ETIQUETAS_DISPONIVEIS } from "@/lib/etiquetas";
import { formatarTelefone, linkWhatsApp } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type LeadDialerItem = {
  id: string;
  nome: string;
  telefone: string | null;
  situacao: string;
  empreendimento: string | null;
};

export function PowerDialerEMassa({
  perfil,
  base,
  leads,
  situacoes,
}: {
  perfil: Perfil;
  base: string;
  leads: LeadDialerItem[];
  situacoes: Array<{ id: string; nome: string }>;
}) {
  const [dialerAberto, setDialerAberto] = useState(false);
  const [idx, setIdx] = useState(0);

  const [massaAberto, setMassaAberto] = useState(false);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [etiquetaAlvo, setEtiquetaAlvo] = useState<string>(ETIQUETAS_DISPONIVEIS[0].id);
  const [situacaoAlvo, setSituacaoAlvo] = useState<string>(situacoes[0]?.id ?? "");
  const [pendente, startTransition] = useTransition();

  const atual = leads[Math.min(idx, Math.max(0, leads.length - 1))];

  function aplicarMassa(acao: "ETIQUETA" | "SITUACAO") {
    const valor = acao === "ETIQUETA" ? etiquetaAlvo : situacaoAlvo;
    if (!valor) return;
    startTransition(async () => {
      const r = await acaoEmMassaLeadsAction(perfil, {
        leadIds: selecionados,
        acao,
        valor,
      });
      if (!r.ok) return void toast.error(r.erro);
      if (r.data.falhas.length > 0) {
        const resumoFalhas = r.data.falhas
          .slice(0, 3)
          .map((f) => `${f.nome ?? f.id}: ${f.motivo}`)
          .join(" | ");
        toast.warning(
          `${r.data.atualizados} lead(s) atualizados; ${r.data.falhas.length} falharam (${resumoFalhas}).`,
        );
      } else {
        toast.success(`${r.data.atualizados} lead(s) atualizados em massa!`);
      }
      setSelecionados([]);
      setMassaAberto(false);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Item 14: Modo Campanha / Power Dialer */}
      {leads.length > 0 && (
        <Dialog open={dialerAberto} onOpenChange={setDialerAberto}>
          <DialogTrigger asChild>
            <Button type="button" size="sm" variant="outline">
              <PhoneCall className="mr-1.5 size-3.5 text-emerald-600" /> Modo Campanha ({leads.length})
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <PhoneCall className="size-4 text-emerald-600" /> Campanha de Contatos ({idx + 1}/{leads.length})
              </DialogTitle>
              <DialogDescription>
                Percorra seus leads em sequência sem sair da tela.
              </DialogDescription>
            </DialogHeader>
            {atual && (
              <div className="space-y-4">
                <div className="rounded-xl border bg-muted/30 p-4">
                  <p className="text-lg font-bold">{atual.nome}</p>
                  <p className="text-sm text-muted-foreground">{formatarTelefone(atual.telefone) || "Sem telefone"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {atual.situacao}
                    {atual.empreendimento ? ` · ${atual.empreendimento}` : ""}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {atual.telefone && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`tel:${atual.telefone.replace(/\D/g, "")}`}>
                        <Phone className="mr-1.5 size-3.5" /> Ligar agora
                      </a>
                    </Button>
                  )}
                  {linkWhatsApp(
                    atual.telefone,
                    `Olá ${atual.nome.split(" ")[0]}! Tudo bem? Passando para dar sequência ao seu atendimento.`,
                  ) && (
                    <Button asChild size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                      <a
                        href={
                          linkWhatsApp(
                            atual.telefone,
                            `Olá ${atual.nome.split(" ")[0]}! Tudo bem? Passando para dar sequência ao seu atendimento.`,
                          )!
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="mr-1.5 size-3.5" /> WhatsApp
                      </a>
                    </Button>
                  )}
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <Button type="button" size="sm" variant="outline" disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
                    <ChevronLeft className="size-4" /> Anterior
                  </Button>
                  <Link href={`${base}/leads/${atual.id}`} className="text-xs font-medium text-primary hover:underline">
                    Abrir ficha
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    disabled={idx >= leads.length - 1}
                    onClick={() => setIdx((i) => Math.min(leads.length - 1, i + 1))}
                  >
                    Próximo <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* Item 16: Ações em Massa */}
      {leads.length > 0 && (
        <Dialog open={massaAberto} onOpenChange={setMassaAberto}>
          <DialogTrigger asChild>
            <Button type="button" size="sm" variant="outline">
              <CheckSquare className="mr-1.5 size-3.5" /> Ações em massa
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Layers className="size-4 text-primary" /> Ações em Massa nos Leads
              </DialogTitle>
              <DialogDescription>
                Selecione os leads abaixo para aplicar etiqueta ou mover de etapa de uma só vez.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span>{selecionados.length} selecionado(s)</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelecionados(selecionados.length === leads.length ? [] : leads.map((l) => l.id))
                  }
                  className="font-medium text-primary hover:underline"
                >
                  {selecionados.length === leads.length ? "Desmarcar todos" : "Selecionar todos"}
                </button>
              </div>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2 text-xs">
                {leads.map((l) => {
                  const marcado = selecionados.includes(l.id);
                  return (
                    <label key={l.id} className="flex cursor-pointer items-center justify-between rounded px-2 py-1 hover:bg-muted/50">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() =>
                            setSelecionados((s) =>
                              marcado ? s.filter((x) => x !== l.id) : [...s, l.id],
                            )
                          }
                        />
                        <span className="font-medium">{l.nome}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">{l.situacao}</span>
                    </label>
                  );
                })}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <select
                    value={etiquetaAlvo}
                    onChange={(e) => setEtiquetaAlvo(e.target.value)}
                    className="h-9 flex-1 rounded-md border bg-background px-2 text-xs"
                  >
                    {ETIQUETAS_DISPONIVEIS.map((et) => (
                      <option key={et.id} value={et.id}>{et.label}</option>
                    ))}
                  </select>
                  <Button type="button" size="sm" disabled={pendente || selecionados.length === 0} onClick={() => aplicarMassa("ETIQUETA")}>
                    <Tag className="mr-1 size-3" /> Aplicar
                  </Button>
                </div>
                {situacoes.length > 0 && (
                  <div className="flex gap-1.5">
                    <select
                      value={situacaoAlvo}
                      onChange={(e) => setSituacaoAlvo(e.target.value)}
                      className="h-9 flex-1 rounded-md border bg-background px-2 text-xs"
                    >
                      {situacoes.map((s) => (
                        <option key={s.id} value={s.id}>{s.nome}</option>
                      ))}
                    </select>
                    <Button type="button" size="sm" disabled={pendente || selecionados.length === 0} onClick={() => aplicarMassa("SITUACAO")}>
                      Mover
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
