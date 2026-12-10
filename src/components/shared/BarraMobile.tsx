"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Columns3, Home, LayoutGrid, MessageSquare } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { PAINEIS } from "@/lib/paineis";
import { cn } from "@/lib/utils";

/** Barra inferior estilo aplicativo nativo (PWA) visível apenas no celular (md:hidden). */
export function BarraMobile({ perfil }: { perfil: Perfil }) {
  const pathname = usePathname();
  const base = PAINEIS[perfil].rota;

  if (perfil === "CLIENTE" || perfil === "PDV") return null;

  const itens =
    perfil === "CORRESPONDENTE"
      ? [
          { titulo: "Início", href: base, icone: Home },
          { titulo: "Pastas", href: `${base}/pre-cadastros/kanban`, icone: Columns3 },
          { titulo: "Espelho", href: `${base}/disponibilidade`, icone: LayoutGrid },
          { titulo: "Chat", href: `${base}/mensagens`, icone: MessageSquare },
        ]
      : perfil === "CONSORCIO"
        ? [
            { titulo: "Cotas", href: base, icone: Home },
            { titulo: "Simulador", href: `${base}/simulador`, icone: LayoutGrid },
            { titulo: "Kanban", href: `${base}/kanban`, icone: Columns3 },
            { titulo: "Agenda", href: `${base}/agenda`, icone: CalendarDays },
            { titulo: "Chat", href: `${base}/mensagens`, icone: MessageSquare },
          ]
        : [
          { titulo: "Início", href: base, icone: Home },
          { titulo: "Kanban", href: `${base}/leads/kanban`, icone: Columns3 },
          { titulo: "Espelho", href: `${base}/disponibilidade`, icone: LayoutGrid },
          { titulo: "Chat", href: `${base}/mensagens`, icone: MessageSquare },
          { titulo: "Agenda", href: `${base}/agenda`, icone: CalendarDays },
        ];

  return (
    <nav
      aria-label="Navegação rápida mobile"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col">
        {itens.map((it) => {
          const Icone = it.icone;
          const ativo = pathname === it.href || (it.href !== base && pathname.startsWith(it.href));
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
                  ativo ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icone className="size-4" />
                <span>{it.titulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
