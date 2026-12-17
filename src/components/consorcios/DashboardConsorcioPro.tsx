"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  MessageCircle,
  Plus,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { formatarDataHora, formatarMoeda, linkWhatsApp } from "@/lib/format";
import type { SimulacaoItem } from "./ListaSimulacoesPro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type PeriodoMeses = 1 | 3 | 6 | 12 | 0;

export function DashboardConsorcioPro({
  base,
  simulacoes,
  consultores,
}: {
  base: string;
  simulacoes: SimulacaoItem[];
  consultores: { id: string; nome: string }[];
}) {
  const [meses, setMeses] = useState<PeriodoMeses>(3);
  const [consultorId, setConsultorId] = useState("");

  const filtradas = useMemo(() => {
    const agora = new Date();
    const corteMs = meses > 0 ? agora.getTime() - meses * 30 * 86_400_000 : 0;
    return simulacoes.filter((s) => {
      if (consultorId && s.corretorId !== consultorId) return false;
      if (corteMs > 0 && new Date(s.criadoEm).getTime() < corteMs) return false;
      return true;
    });
  }, [simulacoes, meses, consultorId]);

  const vendidas = filtradas.filter((s) => s.status === "VENDIDA");
  const aprovadas = filtradas.filter((s) => s.status === "APROVADA");
  const emAndamento = filtradas.filter((s) => s.status === "EM_ANALISE" || s.status === "RASCUNHO");

  const valorVendido = vendidas.reduce((acc, s) => acc + s.valorCredito, 0);
  const valorAndamento = [...aprovadas, ...emAndamento].reduce((acc, s) => acc + s.valorCredito, 0);
  const taxaConversao = filtradas.length > 0 ? Number(((vendidas.length / filtradas.length) * 100).toFixed(1)) : 0;

  // Administradoras que mais vendem (ou com mais volume)
  const porAdmin = useMemo(() => {
    const mapa = new Map<string, { nome: string; vendidas: number; volumeVendido: number; total: number }>();
    for (const s of filtradas) {
      const cur = mapa.get(s.administradora) ?? { nome: s.administradora, vendidas: 0, volumeVendido: 0, total: 0 };
      cur.total += 1;
      if (s.status === "VENDIDA") {
        cur.vendidas += 1;
        cur.volumeVendido += s.valorCredito;
      }
      mapa.set(s.administradora, cur);
    }
    return [...mapa.values()]
      .sort((a, b) => b.volumeVendido - a.volumeVendido || b.total - a.total)
      .slice(0, 6);
  }, [filtradas]);

  // Clientes para recontatar: em análise/aprovadas (prioriza quem já visualizou o link)
  const paraRecontatar = useMemo(() => {
    return filtradas
      .filter((s) => s.status === "EM_ANALISE" || s.status === "APROVADA")
      .sort((a, b) => b.visualizacoes - a.visualizacoes || new Date(b.atualizadoEm).getTime() - new Date(a.atualizadoEm).getTime())
      .slice(0, 6);
  }, [filtradas]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard do Consórcio</h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe simulações, taxa de conversão, volume vendido e clientes quentes para recontato.
          </p>
        </div>
        <Button asChild>
          <Link href={`${base}/simulador`}>
            <Plus className="size-4" /> Nova Simulação
          </Link>
        </Button>
      </div>

      {/* Filtros de Período e Consultor */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              [1, "1 Mês"],
              [3, "3 Meses"],
              [6, "6 Meses"],
              [12, "1 Ano"],
              [0, "Todo período"],
            ] as const
          ).map(([m, rotulo]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMeses(m)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                meses === m ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>
        {consultores.length > 1 && (
          <div className="flex items-center gap-1.5">
            <UserRound className="size-3.5 text-muted-foreground" />
            <select
              aria-label="Filtrar por consultor"
              value={consultorId}
              onChange={(e) => setConsultorId(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Todos os consultores ({consultores.length})</option>
              {consultores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium">
              <CheckCircle2 className="size-3.5 text-emerald-600" /> Valor Vendido
            </CardDescription>
            <CardTitle className="text-2xl text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatarMoeda(valorVendido)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{vendidas.length} venda(s) fechada(s)</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium">
              <TrendingUp className="size-3.5 text-primary" /> Taxa de Conversão
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{taxaConversao}%</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {vendidas.length} de {filtradas.length} simulação(ões)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium">
              <Clock className="size-3.5 text-amber-500" /> Valor em Andamento
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatarMoeda(valorAndamento)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {aprovadas.length} aprovada(s) · {emAndamento.length} em análise
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium">
              <BarChart3 className="size-3.5 text-sky-500" /> Total de Simulações
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{filtradas.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {filtradas.reduce((acc, s) => acc + s.visualizacoes, 0)} abertura(s) pelos clientes
          </CardContent>
        </Card>
      </div>

      {/* Widgets: Clientes para recontatar + Administradoras */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Clientes para recontatar</CardTitle>
            <CardDescription>Simulações abertas em análise ou aprovadas (clientes que já abriram o link aparecem no topo).</CardDescription>
          </CardHeader>
          <CardContent>
            {paraRecontatar.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma simulação pendente de recontato neste período.</p>
            ) : (
              <ul className="grid gap-2">
                {paraRecontatar.map((s) => {
                  const wa = linkWhatsApp(
                    s.clienteTelefone,
                    `Olá ${s.clienteNome.split(" ")[0]}! Tudo bem? Conseguiu analisar a simulação de consórcio (${formatarMoeda(s.valorCredito)}) que te enviei?`,
                  );
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{s.clienteNome}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {s.administradora} · {formatarMoeda(s.valorCredito)} · Parc. {formatarMoeda(s.parcelaInicial)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {s.visualizacoes > 0 && (
                          <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                            <Eye className="size-3" /> {s.visualizacoes}x
                          </Badge>
                        )}
                        {wa && (
                          <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                            <a href={wa} target="_blank" rel="noreferrer">
                              <MessageCircle className="size-3.5 text-emerald-600" /> WhatsApp
                            </a>
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary" /> Administradoras que mais vendem
            </CardTitle>
            <CardDescription>Ranking por volume vendido e total de simulações no período.</CardDescription>
          </CardHeader>
          <CardContent>
            {porAdmin.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Crie sua primeira simulação para ver o ranking.</p>
            ) : (
              <ul className="grid gap-2">
                {porAdmin.map((a) => (
                  <li key={a.nome} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium">{a.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.vendidas} venda(s) · {a.total} simulação(ões)
                      </p>
                    </div>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {formatarMoeda(a.volumeVendido)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Últimas vendas */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Últimas vendas de consórcio</CardTitle>
              <CardDescription>Simulações marcadas como vendidas no período selecionado.</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={`${base}/simulacoes`}>Ver todas as simulações</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {vendidas.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Nenhuma venda registrada no período.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {vendidas.slice(0, 6).map((s) => (
                <div key={s.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold">{s.clienteNome}</p>
                    <Badge className="bg-emerald-600 text-white">Vendida</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {s.administradora} · {s.corretorNome}
                  </p>
                  <p className="mt-1 text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatarMoeda(s.valorCredito)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{formatarDataHora(s.atualizadoEm)}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
