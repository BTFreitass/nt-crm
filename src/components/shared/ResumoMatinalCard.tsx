"use client";

import Link from "next/link";
import { CalendarDays, Sun } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ResumoMatinalCard({
  nomeUsuario,
  visitasHoje,
  leadsParados,
  pastasPendentes,
  base,
}: {
  nomeUsuario: string;
  visitasHoje: number;
  leadsParados: number;
  pastasPendentes: number;
  base?: string;
}) {
  const primeiro = nomeUsuario.split(" ")[0];
  const item = (href: string | undefined, children: React.ReactNode) =>
    href ? (
      <Link href={href} className="hover:underline">
        {children}
      </Link>
    ) : (
      <span>{children}</span>
    );
  return (
    <Card className="border-amber-500/25 bg-gradient-to-r from-amber-500/[0.06] via-background to-background">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Sun className="size-4 text-amber-500" /> Resumo do Dia · Olá, {primeiro}!
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {item(
          base ? `${base}/agenda` : undefined,
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-primary" />
            <strong className="text-foreground">{visitasHoje}</strong> compromisso(s) hoje
          </span>,
        )}
        <span>·</span>
        {item(
          base ? `${base}/pre-cadastros/kanban` : undefined,
          <>
            <strong className="text-foreground">{pastasPendentes}</strong> pasta(s) com pendência
          </>,
        )}
        <span>·</span>
        {item(
          base ? `${base}/leads?grupo=ativos` : undefined,
          <>
            <strong className="text-foreground">{leadsParados}</strong> lead(s) aguardando retorno (+48h)
          </>,
        )}
      </CardContent>
    </Card>
  );
}
