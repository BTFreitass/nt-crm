"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Compass, HelpCircle, Lightbulb, X } from "lucide-react";
import { obterAjudaDaRota } from "@/lib/ajuda-telas";
import { EVENTO_ABRIR_TOUR } from "@/lib/tour-sistema";
import { Button } from "@/components/ui/button";

/**
 * Botão "?" global na barra superior:
 * ao passar o cursor (hover) ou clicar, explica brevemente o que a ferramenta/tela atual faz.
 */
export function AjudaContextual() {
  const pathname = usePathname();
  const [hover, setHover] = useState(false);
  const [fixado, setFixado] = useState(false);
  const ajuda = obterAjudaDaRota(pathname);
  const visivel = hover || fixado;

  return (
    <div
      className="relative"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Ajuda sobre esta tela"
        onClick={() => setFixado((v) => !v)}
        className={fixado ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"}
      >
        <HelpCircle className="size-4" />
      </Button>

      {visivel && (
        <div
          role="tooltip"
          className="absolute right-0 top-full z-50 mt-1.5 w-80 rounded-xl border bg-popover p-4 text-popover-foreground shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <HelpCircle className="size-4 shrink-0 text-primary" />
              <p className="text-sm font-semibold leading-tight">{ajuda.titulo}</p>
            </div>
            {fixado && (
              <button
                type="button"
                onClick={() => setFixado(false)}
                aria-label="Fechar ajuda"
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{ajuda.resumo}</p>

          {ajuda.dica && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/[0.06] p-2.5 text-[11px] leading-snug text-foreground">
              <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{ajuda.dica}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setFixado(false);
              setHover(false);
              window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_TOUR));
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
          >
            <Compass className="size-3.5" /> Iniciar Tour guiado pelo sistema
          </button>
        </div>
      )}
    </div>
  );
}
