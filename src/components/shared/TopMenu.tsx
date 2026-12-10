"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import type { ItemMenu } from "@/lib/paineis";
import { obterAjudaDaRota } from "@/lib/ajuda-telas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function EmBreve({ fase }: { fase: number }) {
  return <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Fase {fase}</span>;
}

function ativo(pathname: string, href?: string) {
  if (!href) return false;
  const segs = href.split("/").filter(Boolean).length;
  return segs === 1 ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

/** Menu superior com dropdowns (desktop) e gaveta lateral (celular). */
export function TopMenu({ itens }: { itens: ItemMenu[] }) {
  const pathname = usePathname();

  return (
    <>
      <nav className="hidden items-center gap-0.5 xl:flex">
        {itens.map((item) =>
          item.itens ? (
            <DropdownMenu key={item.titulo}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(item.itens.some((s) => ativo(pathname, s.href)) && "bg-accent text-accent-foreground")}
                >
                  {item.titulo} <ChevronDown className="size-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-52">
                {item.itens.map((sub) =>
                  sub.href ? (
                    <DropdownMenuItem key={sub.titulo} asChild>
                      <Link href={sub.href} title={obterAjudaDaRota(sub.href).resumo} className="flex flex-col items-start gap-0.5 py-1.5">
                        <span className="font-medium">{sub.titulo}</span>
                        <span className="line-clamp-1 max-w-60 text-[11px] text-muted-foreground">
                          {obterAjudaDaRota(sub.href).resumo}
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem key={sub.titulo} disabled>
                      {sub.titulo} {sub.fase && <EmBreve fase={sub.fase} />}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : item.href ? (
            <Button
              key={item.titulo}
              variant="ghost"
              size="sm"
              asChild
              title={obterAjudaDaRota(item.href).resumo}
              className={cn(ativo(pathname, item.href) && "bg-accent text-accent-foreground")}
            >
              <Link href={item.href}>{item.titulo}</Link>
            </Button>
          ) : (
            <Button key={item.titulo} variant="ghost" size="sm" disabled title={`Disponível na Fase ${item.fase}`}>
              {item.titulo}
            </Button>
          ),
        )}
      </nav>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="xl:hidden" aria-label="Abrir menu">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[min(19rem,85vw)] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <nav className="flex flex-col gap-1 px-4 pb-6">
            {itens.map((item) => (
              <div key={item.titulo} className="py-1">
                {item.href ? (
                  <SheetClose asChild>
                    <Link href={item.href} className="block rounded-md px-2 py-2 text-sm font-medium hover:bg-accent">
                      {item.titulo}
                    </Link>
                  </SheetClose>
                ) : (
                  <p className="flex items-center px-2 py-1.5 text-sm font-medium text-muted-foreground">
                    {item.titulo} {item.fase && <EmBreve fase={item.fase} />}
                  </p>
                )}
                {item.itens?.map((sub) =>
                  sub.href ? (
                    <SheetClose key={sub.titulo} asChild>
                      <Link href={sub.href} className="block rounded-md py-2 pl-5 pr-2 text-sm hover:bg-accent">
                        {sub.titulo}
                      </Link>
                    </SheetClose>
                  ) : (
                    <p key={sub.titulo} className="flex items-center py-1.5 pl-5 pr-2 text-sm text-muted-foreground">
                      {sub.titulo} {sub.fase && <EmBreve fase={sub.fase} />}
                    </p>
                  ),
                )}
              </div>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}

