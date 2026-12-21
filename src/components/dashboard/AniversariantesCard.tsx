import Link from "next/link";
import { Cake, MessageCircle } from "lucide-react";
import type { AniversarianteItem } from "@/modules/dashboard/aniversariantes.service";
import { linkWhatsApp } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AniversariantesCard({
  base,
  itens,
}: {
  base: string;
  itens: AniversarianteItem[];
}) {
  if (itens.length === 0) return null;

  return (
    <Card className="border-pink-500/30 bg-pink-500/[0.03]">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cake className="size-4 text-pink-500" />
              Aniversariantes (Hoje e próximos 7 dias)
            </CardTitle>
            <CardDescription>
              Dê parabéns em 1 clique no WhatsApp — ótima oportunidade de relacionamento e indicação!
            </CardDescription>
          </div>
          <Badge variant="secondary">{itens.length}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {itens.map((a) => {
            const primeiroNome = a.nome.split(" ")[0] || "amigo(a)";
            const wa = linkWhatsApp(
              a.telefone,
              `Parabéns, ${primeiroNome}! 🎉🎂 Desejo muita saúde, paz e realizações neste novo ciclo! Um grande abraço!`,
            );
            return (
              <div
                key={a.leadId}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <Link href={`${base}/leads/${a.leadId}`} className="block truncate font-semibold hover:text-primary hover:underline">
                    {a.nome}
                  </Link>
                  <p className="text-[11px] text-muted-foreground">
                    {a.diasFaltando === 0 ? (
                      <span className="font-semibold text-pink-600 dark:text-pink-400">Hoje ({a.diaMes})! 🎉</span>
                    ) : a.diasFaltando === 1 ? (
                      `Amanhã (${a.diaMes})`
                    ) : (
                      `Em ${a.diasFaltando} dias (${a.diaMes})`
                    )}
                    {a.idadeFazendo ? ` · ${a.idadeFazendo} anos` : ""}
                  </p>
                </div>
                {wa && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                    title="Enviar parabéns no WhatsApp"
                  >
                    <MessageCircle className="size-3" /> Parabéns
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
