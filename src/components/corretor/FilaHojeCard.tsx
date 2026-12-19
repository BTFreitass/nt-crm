import Link from "next/link";
import { AlarmClock, Eye, FileWarning, Flame, MessageCircle } from "lucide-react";
import { formatarDataHora, linkWhatsApp } from "@/lib/format";
import type { DadosFilaHoje } from "@/modules/corretor/fila-hoje.service";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type LeadParado = {
  id: string;
  nome: string;
  telefone: string | null;
  situacao: string;
  horasSemContato: number;
};

export function FilaHojeCard({
  fila,
  leadsParados,
}: {
  fila: DadosFilaHoje;
  leadsParados: LeadParado[];
}) {
  const totalPendencias =
    fila.simulacoesAbertas.length + fila.pastasPendentes.length + leadsParados.length;

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/[0.04] via-background to-background">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flame className="size-4 text-primary" />
              Sua Fila de Hoje · Prioridades para Fechar
            </CardTitle>
            <CardDescription>
              Ações mais quentes do dia com atalho em 1 clique para o WhatsApp do cliente.
            </CardDescription>
          </div>
          <Badge variant={totalPendencias > 0 ? "default" : "secondary"}>
            {totalPendencias} {totalPendencias === 1 ? "prioridade" : "prioridades"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-3">
        {/* 1. Simulações abertas recentemente */}
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <p className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <Eye className="size-3.5" /> Simulações abertas (48h)
            </span>
            <Badge variant="outline" className="text-[10px]">{fila.simulacoesAbertas.length}</Badge>
          </p>
          {fila.simulacoesAbertas.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">
              Nenhuma simulação Caixa ou Consórcio aberta nas últimas 48h.
            </p>
          ) : (
            <ul className="space-y-2">
              {fila.simulacoesAbertas.map((s) => {
                const wa = linkWhatsApp(
                  s.telefone,
                  `Olá ${s.clienteNome.split(" ")[0]}! Vi que você conferiu a simulação (${s.resumo}). Ficou com alguma dúvida ou já podemos avançar?`,
                );
                return (
                  <li key={s.id} className="flex items-start justify-between gap-2 rounded-md border bg-muted/20 p-2 text-xs">
                    <div className="min-w-0">
                      <Link href={s.linkDestino} className="block truncate font-semibold hover:text-primary hover:underline">
                        {s.clienteNome}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground">{s.resumo}</p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                        {s.visualizacoes}x aberta · {formatarDataHora(s.ultimaVisualizacaoEm)}
                      </p>
                    </div>
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="size-3" /> Chamar
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 2. Pastas com pendência / doc recusado */}
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <p className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <FileWarning className="size-3.5" /> Pastas com pendência
            </span>
            <Badge variant="outline" className="text-[10px]">{fila.pastasPendentes.length}</Badge>
          </p>
          {fila.pastasPendentes.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">
              Nenhuma pasta com documento recusado ou faltando documentação.
            </p>
          ) : (
            <ul className="space-y-2">
              {fila.pastasPendentes.map((p) => {
                const wa = linkWhatsApp(
                  p.telefone,
                  `Olá ${p.clienteNome.split(" ")[0]}! Precisamos regularizar uma pendência na documentação da sua pasta para seguirmos com a aprovação.${p.observacao ? `\n\n${p.observacao}` : ""}`,
                );
                return (
                  <li key={p.id} className="flex items-start justify-between gap-2 rounded-md border bg-muted/20 p-2 text-xs">
                    <div className="min-w-0">
                      <Link href={`/corretor/pre-cadastros/${p.id}`} className="block truncate font-semibold hover:text-primary hover:underline">
                        {p.clienteNome}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {p.situacaoNome}
                        {p.docsRecusados > 0 ? ` · ${p.docsRecusados} doc(s) recusado(s)` : ""}
                      </p>
                      {p.observacao && (
                        <p className="truncate text-[10px] text-amber-600 dark:text-amber-400">{p.observacao}</p>
                      )}
                    </div>
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-amber-700"
                      >
                        <MessageCircle className="size-3" /> Cobrar
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 3. Leads sem retorno +48h */}
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <p className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-destructive">
              <AlarmClock className="size-3.5" /> Leads parados (+48h)
            </span>
            <Badge variant="outline" className="text-[10px]">{leadsParados.length}</Badge>
          </p>
          {leadsParados.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">
              Parabéns! Todos os seus leads ativos foram atendidos recentemente.
            </p>
          ) : (
            <ul className="space-y-2">
              {leadsParados.map((l) => {
                const wa = linkWhatsApp(
                  l.telefone,
                  `Olá ${l.nome.split(" ")[0]}! Passando para retomar nosso atendimento sobre o imóvel. Podemos conversar rapidinho?`,
                );
                return (
                  <li key={l.id} className="flex items-start justify-between gap-2 rounded-md border bg-muted/20 p-2 text-xs">
                    <div className="min-w-0">
                      <Link href={`/corretor/leads/${l.id}`} className="block truncate font-semibold hover:text-primary hover:underline">
                        {l.nome}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {l.situacao} · {Math.floor(l.horasSemContato / 24)}d sem contato
                      </p>
                    </div>
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="size-3" /> Retomar
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
