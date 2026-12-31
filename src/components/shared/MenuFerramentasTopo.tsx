"use client";

import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * Menu compacto "Mais" exibido no cabeçalho em telas menores que `xl` (VIS-01),
 * garantindo que ferramentas secundárias (Calculadora, Privacidade, Ajuda, PWA e Push)
 * permaneçam acessíveis sem poluir a barra superior.
 */
export function MenuFerramentasTopo({ children }: { children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 xl:hidden"
          title="Mais ferramentas"
          aria-label="Mais ferramentas"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Ferramentas</p>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </PopoverContent>
    </Popover>
  );
}
