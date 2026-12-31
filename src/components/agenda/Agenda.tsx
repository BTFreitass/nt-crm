import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs, diaSP, intervalo, somarDias } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { cn } from "@/lib/utils";
import { listarTarefasPeriodo } from "@/modules/tarefas/tarefas.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ItemTarefa } from "./ItemTarefa";

type Visao = "dia" | "semana" | "horarios" | "mes";
const HORAS_GRADE = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function rotulo(visao: Visao, dia: string, dias: string[]) {
  const [a, m, d] = dia.split("-").map(Number);
  if (visao === "dia") return `${DIAS[new Date(`${dia}T12:00:00-03:00`).getUTCDay()]}, ${d} de ${MESES[m - 1]} de ${a}`;
  if (visao === "mes") return `${MESES[m - 1]} de ${a}`;
  const fmt = (x: string) => x.split("-").reverse().slice(0, 2).join("/");
  return `${fmt(dias[0])} a ${fmt(dias[6])}`;
}

export async function Agenda({ perfil, searchParams }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined> }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const visao: Visao = ["dia", "semana", "horarios", "mes"].includes(String(searchParams.visao))
    ? (searchParams.visao as Visao)
    : "semana";
  const hoje = diaSP();
  const dia = typeof searchParams.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.data) ? searchParams.data : hoje;
  const { inicio, fim, dias } = intervalo(visao === "horarios" ? "semana" : visao, dia);
  const tarefas = await listarTarefasPeriodo(ctx, inicio, fim);
  const agora = agoraMs();
  const porDia = new Map<string, typeof tarefas>();
  for (const t of tarefas) {
    const k = diaSP(t.dataHora);
    porDia.set(k, [...(porDia.get(k) ?? []), t]);
  }
  const passo = visao === "dia" ? 1 : visao === "semana" || visao === "horarios" ? 7 : 0;
  const anterior = visao === "mes" ? intervalo("mes", somarDias(dias[0], -1)).dias[0] : somarDias(dia, -passo);
  const proximo = visao === "mes" ? somarDias(dias.at(-1)!, 1) : somarDias(dia, passo);
  const href = (v: Visao, d: string) => `${base}/agenda?visao=${v}&data=${d}`;
  const verResponsavel = perfil !== "CORRETOR";

  // Grade do mês começa no domingo
  const offsetMes = visao === "mes" ? new Date(`${dias[0]}T12:00:00-03:00`).getUTCDay() : 0;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Agenda</h1>
          <p className="text-sm capitalize text-muted-foreground">{rotulo(visao, dia, dias)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border p-0.5">
            {(["dia", "semana", "horarios", "mes"] as Visao[]).map((v) => (
              <Link key={v} href={href(v, dia)} className={cn("rounded px-3 py-1 text-sm", visao === v ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
                {v === "mes" ? "Mês" : v === "horarios" ? "Grade" : v[0].toUpperCase() + v.slice(1)}
              </Link>
            ))}
          </div>
          <Button variant="outline" size="icon" asChild>
            <Link href={href(visao, anterior)} aria-label="Anterior">
              <ChevronLeft />
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={href(visao, hoje)}>Hoje</Link>
          </Button>
          <Button variant="outline" size="icon" asChild>
            <Link href={href(visao, proximo)} aria-label="Próximo">
              <ChevronRight />
            </Link>
          </Button>
        </div>
      </div>

      {visao === "dia" && (
        <Card>
          <CardContent>
            {tarefas.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nada agendado para este dia.</p>
            ) : (
              <ul className="grid gap-2">
                {tarefas.map((t) => (
                  <ItemTarefa key={t.id} t={t} perfil={perfil} base={base} mostrarResponsavel={verResponsavel} agora={agora} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {visao === "semana" && (
        <div className="grid min-w-0 gap-2 md:grid-cols-7">
          {dias.map((d, i) => (
            <div key={d} className={cn("flex min-h-40 min-w-0 flex-col overflow-hidden rounded-lg border bg-muted/30 p-2", d === hoje && "ring-2 ring-primary")}>
              <Link href={href("dia", d)} className="mb-2 truncate text-xs font-medium hover:underline">
                {DIAS[i]} {d.slice(8)}/{d.slice(5, 7)}
              </Link>
              <ul className="grid min-w-0 gap-1.5">
                {(porDia.get(d) ?? []).map((t) => (
                  <ItemTarefa key={t.id} t={t} perfil={perfil} base={base} mostrarResponsavel={verResponsavel} agora={agora} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {visao === "horarios" && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <div className="grid min-w-[780px] grid-cols-[64px_repeat(7,1fr)] border-b bg-muted/40 text-xs font-semibold">
            <div className="p-2 text-muted-foreground">Hora</div>
            {dias.map((d, i) => (
              <Link
                key={d}
                href={href("dia", d)}
                className={cn("border-l p-2 text-center hover:bg-accent", d === hoje && "bg-primary/10 text-primary")}
              >
                {DIAS[i]} {d.slice(8)}/{d.slice(5, 7)}
              </Link>
            ))}
          </div>
          {HORAS_GRADE.map((h) => (
            <div key={h} className="grid min-w-[780px] grid-cols-[64px_repeat(7,1fr)] border-b text-xs last:border-b-0">
              <div className="p-2 font-mono text-[11px] text-muted-foreground">{String(h).padStart(2, "0")}:00</div>
              {dias.map((d) => {
                const daHora = (porDia.get(d) ?? []).filter((t) => {
                  const horaBr = (t.dataHora.getUTCHours() + 21) % 24;
                  return horaBr === h;
                });
                return (
                  <div key={d} className="min-h-12 border-l p-1">
                    {daHora.map((t) => (
                      <div
                        key={t.id}
                        className="mb-1 truncate rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary"
                        title={t.titulo}
                      >
                        {t.titulo}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {visao === "mes" && (
        <div className="grid grid-cols-7 gap-1">
          {DIAS.map((d) => (
            <p key={d} className="text-center text-xs font-medium text-muted-foreground">
              {d}
            </p>
          ))}
          {Array.from({ length: offsetMes }).map((_, i) => (
            <div key={`v${i}`} />
          ))}
          {dias.map((d) => {
            const ts = porDia.get(d) ?? [];
            return (
              <Link key={d} href={href("dia", d)} className={cn("min-h-24 rounded-md border bg-card p-1.5 text-xs hover:bg-accent", d === hoje && "ring-2 ring-primary")}>
                <p className="font-medium">{Number(d.slice(8))}</p>
                {ts.slice(0, 3).map((t) => (
                  <p key={t.id} className={cn("truncate", t.concluida && "text-muted-foreground line-through", t.tipo === "VISITA" && "text-teal-600")}>
                    {t.titulo}
                  </p>
                ))}
                {ts.length > 3 && <p className="text-muted-foreground">+{ts.length - 3}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
