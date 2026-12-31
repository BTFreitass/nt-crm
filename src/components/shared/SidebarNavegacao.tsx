"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { ItemMenu } from "@/lib/paineis";
import { obterAjudaDaRota } from "@/lib/ajuda-telas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "ntcrm_sidebar_recolhida_v1";

function rotaAtiva(pathname: string, href?: string) {
  if (!href) return false;
  const segs = href.split("/").filter(Boolean).length;
  return segs === 1 ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

/**
 * Sidebar lateral recolhível para desktop (lg+) que elimina o excesso de menus no topo (VIS-01).
 */
export function SidebarNavegacao({ itens }: { itens: ItemMenu[] }) {
  const pathname = usePathname();
  const [recolhida, setRecolhida] = useState(false);
  const [abertos, setAbertos] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const item of itens) {
      if (item.itens?.some((s) => rotaAtiva(pathname, s.href))) {
        init[item.titulo] = true;
      }
    }
    return init;
  });

  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(STORAGE_KEY);
      if (salvo === "1") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRecolhida(true);
      }
    } catch {
      // ignore
    }
  }, []);

  function alternarRecolhida() {
    setRecolhida((prev) => {
      const prox = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, prox ? "1" : "0");
      } catch {
        // ignore
      }
      return prox;
    });
  }

  function alternarGrupo(titulo: string) {
    setAbertos((prev) => ({ ...prev, [titulo]: !prev[titulo] }));
  }

  if (recolhida) {
    return (
      <aside
        aria-label="Navegação lateral recolhida"
        className="no-print hidden shrink-0 flex-col items-center border-r bg-background/80 py-3 lg:flex lg:w-12"
      >
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-9"
          onClick={alternarRecolhida}
          title="Expandir menu lateral"
          aria-label="Expandir menu lateral"
        >
          <PanelLeftOpen className="size-4" />
        </Button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Navegação lateral"
      className="no-print hidden w-60 shrink-0 flex-col border-r bg-background/80 lg:flex"
    >
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Navegação
        </span>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7"
          onClick={alternarRecolhida}
          title="Recolher menu lateral"
          aria-label="Recolher menu lateral"
        >
          <PanelLeftClose className="size-4" />
        </Button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3 text-sm">
        {itens.map((item) => {
          if (item.itens) {
            const temFilhoAtivo = item.itens.some((s) => rotaAtiva(pathname, s.href));
            const aberto = abertos[item.titulo] ?? temFilhoAtivo;
            return (
              <div key={item.titulo} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => alternarGrupo(item.titulo)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-accent",
                    temFilhoAtivo ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="truncate">{item.titulo}</span>
                  {aberto ? (
                    <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                  ) : (
                    <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                  )}
                </button>
                {aberto && (
                  <div className="ml-2 space-y-0.5 border-l pl-2">
                    {item.itens.map((sub) =>
                      sub.href ? (
                        <Link
                          key={sub.titulo}
                          href={sub.href}
                          title={obterAjudaDaRota(sub.href).resumo}
                          className={cn(
                            "block truncate rounded-md px-2.5 py-1.5 text-xs transition-colors hover:bg-accent",
                            rotaAtiva(pathname, sub.href)
                              ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                              : "text-foreground/85 hover:text-foreground",
                          )}
                        >
                          {sub.titulo}
                        </Link>
                      ) : null,
                    )}
                  </div>
                )}
              </div>
            );
          }

          if (!item.href) return null;
          const isAtivo = rotaAtiva(pathname, item.href);
          return (
            <Link
              key={item.titulo}
              href={item.href}
              title={obterAjudaDaRota(item.href).resumo}
              className={cn(
                "block truncate rounded-md px-2.5 py-2 text-xs font-medium transition-colors hover:bg-accent",
                isAtivo
                  ? "bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                  : "text-foreground/90 hover:text-foreground",
              )}
            >
              {item.titulo}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
