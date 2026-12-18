"use client";

import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Megaphone, PlusCircle, Sparkles, Wrench } from "lucide-react";
import { ATUALIZACOES_SISTEMA, type TipoMudanca } from "@/lib/novidades-sistema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CHAVE_STORAGE = "nt_crm_ultima_atualizacao_vista";

const ESTILO_TIPO: Record<TipoMudanca, { rotulo: string; cor: string }> = {
  acrescentado: {
    rotulo: "Acrescentado",
    cor: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  modificado: {
    rotulo: "Modificado",
    cor: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  corrigido: {
    rotulo: "Corrigido",
    cor: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
};

function IconeTipo({ tipo }: { tipo: TipoMudanca }) {
  if (tipo === "acrescentado") return <PlusCircle className="size-3 shrink-0" />;
  if (tipo === "modificado") return <Sparkles className="size-3 shrink-0" />;
  return <Wrench className="size-3 shrink-0" />;
}

export function NovidadesSistema() {
  const [aberto, setAberto] = useState(false);
  const [naoVistas, setNaoVistas] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const ultimaVista = window.localStorage.getItem(CHAVE_STORAGE);
        if (!ultimaVista) {
          setNaoVistas(1);
          return;
        }
        const idx = ATUALIZACOES_SISTEMA.findIndex((a) => a.id === ultimaVista);
        if (idx === -1) {
          setNaoVistas(ATUALIZACOES_SISTEMA.length);
        } else {
          setNaoVistas(idx);
        }
      } catch {
        setNaoVistas(0);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function abrir() {
    setAberto(true);
    setNaoVistas(0);
    try {
      const maisRecente = ATUALIZACOES_SISTEMA[0]?.id;
      if (maisRecente) window.localStorage.setItem(CHAVE_STORAGE, maisRecente);
    } catch {
      // ignora erro de storage
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={abrir}
        title="Novidades e atualizações do sistema"
        aria-label="Novidades e atualizações do sistema"
        className="relative size-9 text-muted-foreground hover:text-foreground"
      >
        <Megaphone className="size-4" />
        {naoVistas > 0 && (
          <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground shadow-xs">
            {naoVistas > 9 ? "9+" : naoVistas}
          </span>
        )}
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Megaphone className="size-4 text-primary" />
              Atualizações do NT CRM
            </DialogTitle>
            <DialogDescription>
              Veja tudo o que foi acrescentado, modificado e corrigido recentemente no sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {ATUALIZACOES_SISTEMA.map((att, idx) => (
              <div
                key={att.id}
                className="rounded-xl border bg-card p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      <Calendar className="size-3" /> {att.data}
                    </span>
                    {idx === 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                        Mais recente
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="mt-2 text-sm font-bold text-foreground">{att.titulo}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">{att.resumo}</p>

                <ul className="mt-3 space-y-2">
                  {att.itens.map((item, i) => {
                    const st = ESTILO_TIPO[item.tipo];
                    return (
                      <li key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                        <span
                          className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${st.cor}`}
                        >
                          <IconeTipo tipo={item.tipo} />
                          {st.rotulo}
                        </span>
                        <span className="text-foreground/90">{item.texto}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t bg-muted/30 px-6 py-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              Sistema atualizado automaticamente
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => setAberto(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
