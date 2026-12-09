"use client";

import { useTransition } from "react";
import { Check, ChevronDown, LayoutGrid, Loader2, Shield } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { PAINEIS } from "@/lib/paineis";
import { escolherPainelAction } from "@/app/actions/shell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Botão no topo para alternar rapidamente entre painéis sem precisar fazer login novamente.
 * Para Super-Admin, exibe todos os 8 painéis do sistema.
 */
export function SeletorPainel({
  perfilAtual,
  perfisDisponiveis,
  ehAdmin,
}: {
  perfilAtual: Perfil;
  perfisDisponiveis: Perfil[];
  ehAdmin: boolean;
}) {
  const [pendente, startTransition] = useTransition();
  const atual = PAINEIS[perfilAtual];

  if (perfisDisponiveis.length <= 1) {
    return (
      <span className="hidden rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary md:inline">
        {atual.nome}
      </span>
    );
  }

  function trocar(destino: Perfil) {
    if (destino === perfilAtual) return;
    startTransition(async () => {
      await escolherPainelAction(destino);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={pendente}
          className="h-8 gap-1.5 border-primary/30 bg-primary/5 px-2.5 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary"
          title="Alternar painel"
        >
          {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <LayoutGrid className="size-3.5" />}
          <span>{atual.nome}</span>
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {ehAdmin ? (
            <>
              <Shield className="size-3.5 text-primary" /> Super-Admin · Alternar painel
            </>
          ) : (
            "Alternar painel"
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {perfisDisponiveis.map((p) => {
          const info = PAINEIS[p];
          const selecionado = p === perfilAtual;
          return (
            <DropdownMenuItem
              key={p}
              onSelect={() => trocar(p)}
              className="flex cursor-pointer items-start justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <p className={`text-sm ${selecionado ? "font-semibold text-primary" : "font-medium"}`}>{info.nome}</p>
                <p className="truncate text-xs text-muted-foreground">{info.descricao}</p>
              </div>
              {selecionado && <Check className="mt-0.5 size-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
