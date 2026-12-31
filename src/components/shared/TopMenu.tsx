"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import type { ItemMenu } from "@/lib/paineis";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function ativo(pathname: string, href?: string) {
  if (!href) return false;
  const segs = href.split("/").filter(Boolean).length;
  return segs === 1 ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

/** Gaveta lateral de navegação para telas menores que lg (no desktop a SidebarNavegacao assume o menu — VIS-01). */
export function TopMenu({ itens }: { itens: ItemMenu[] }) {
  const pathname = usePathname();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-10 lg:hidden" aria-label="Abrir menu">
          <Menu className="size-5" />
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
                  <Link
                    href={item.href}
                    className={cn(
                      "block rounded-md px-2.5 py-2.5 text-sm font-medium transition-colors hover:bg-accent",
                      ativo(pathname, item.href) && "bg-primary text-primary-foreground hover:bg-primary/90",
                    )}
                  >
                    {item.titulo}
                  </Link>
                </SheetClose>
              ) : (
                <p className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {item.titulo}
                </p>
              )}
              {item.itens?.map((sub) =>
                sub.href ? (
                  <SheetClose key={sub.titulo} asChild>
                    <Link
                      href={sub.href}
                      className={cn(
                        "block rounded-md py-2.5 pl-5 pr-2.5 text-sm transition-colors hover:bg-accent",
                        ativo(pathname, sub.href) && "bg-primary font-semibold text-primary-foreground hover:bg-primary/90",
                      )}
                    >
                      {sub.titulo}
                    </Link>
                  </SheetClose>
                ) : null,
              )}
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

