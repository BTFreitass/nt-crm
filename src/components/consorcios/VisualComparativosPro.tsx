"use client";

import { useState } from "react";
import { BarChart3, Building2, CheckCircle2, Landmark, PiggyBank, Table2, TrendingUp } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import type { ParametrosSimulacaoPro, ResultadoSimulacaoPro } from "@/modules/consorcios/motor-pro";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Bloco visual compartilhado entre o Simulador Pro e a Apresentação Pública do cliente:
 * - 4 Comparativos financeiros (Financiamento PRICE/SAC, Compra à Vista, Venda da Carta, Patrimonial)
 * - Tabela Detalhada mês a mês + Gráfico SVG de evolução
 * - Oferta Tripla (Essencial / Recomendado / Investidor)
 */
export function VisualComparativosPro({
  parametros,
  resultado,
  onEscolherOferta,
}: {
  parametros: ParametrosSimulacaoPro;
  resultado: ResultadoSimulacaoPro;
  onEscolherOferta?: (nivel: string, credito: number, parcela: number) => void;
}) {
  const [tabelaFin, setTabelaFin] = useState<"PRICE" | "SAC">("PRICE");
  const [comIncc, setComIncc] = useState(false);
  const [abaTabela, setAbaTabela] = useState<"tabela" | "grafico">("tabela");
  const [mostrarTodosMeses, setMostrarTodosMeses] = useState(false);

  const fin = resultado.comparativos.financiamento;
  const totalConsorcioExibido = comIncc ? resultado.totalPagoComIncc : resultado.totalPago;
  const totalFinExibido = tabelaFin === "PRICE" ? fin.priceTotalPago : fin.sacTotalPago;
  const economiaExibida = Math.max(0, totalFinExibido - totalConsorcioExibido);
  const avista = resultado.comparativos.compraAVista;
  const venda = resultado.comparativos.vendaCarta;
  const pat = resultado.comparativos.patrimonial;

  const linhasVisiveis = mostrarTodosMeses ? resultado.tabelaMensal : resultado.tabelaMensal.slice(0, 24);

  // Pontos amostrados para o gráfico SVG (até 40 pontos)
  const passoGrafico = Math.max(1, Math.floor(resultado.tabelaMensal.length / 40));
  const pontos = resultado.tabelaMensal.filter(
    (_, idx) => idx === 0 || idx === resultado.tabelaMensal.length - 1 || idx % passoGrafico === 0,
  );
  const maxValorGrafico = Math.max(
    1,
    ...pontos.map((p) => Math.max(p.creditoAtualizado, comIncc ? p.totalPagoAcumulado : p.totalPagoSemIncc, p.saldoDevedor)),
  );
  const svgW = 640;
  const svgH = 210;
  const padX = 32;
  const padY = 18;
  const stepX = pontos.length > 1 ? (svgW - padX * 2) / (pontos.length - 1) : 0;
  const pt = (val: number, i: number) =>
    `${padX + i * stepX},${svgH - padY - (val / maxValorGrafico) * (svgH - padY * 2)}`;

  return (
    <div className="grid gap-5">
      {/* Comparativos Financeiros */}
      <div className="grid gap-4 lg:grid-cols-2">
        {parametros.comparativos.quitacaoFinanciamento && (
          <Card className="border-emerald-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="size-4 text-emerald-600" /> Quitação de Financiamento com Consórcio
              </CardTitle>
              <CardDescription>
                Troque juros bancários ({parametros.financiamentoJurosAa}% a.a.) pela taxa administrativa diluída do consórcio.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Saldo devedor estimado</p>
                  <p className="text-base font-bold">{formatarMoeda(resultado.creditoLiquido)}</p>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <p className="text-muted-foreground">Economia potencial de juros</p>
                  <p className="text-base font-bold text-emerald-600">{formatarMoeda(fin.economiaPrice)}</p>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Ao contemplar a carta de {formatarMoeda(resultado.creditoLiquido)}, você quita o saldo bancário à vista e elimina o restante dos juros compostos.
              </p>
            </CardContent>
          </Card>
        )}

        {parametros.comparativos.alugarMaisConsorcio && (
          <Card className="border-sky-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-sky-600" /> Alugar + Consórcio × Financiar Agora
              </CardTitle>
              <CardDescription>
                Aluguel estimado ({parametros.aluguelMensalPct}% a.m.) + Consórcio até contemplação vs. Financiamento imediato.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Aluguel + Consórcio (mês)</p>
                  <p className="text-base font-bold">
                    {formatarMoeda(resultado.creditoLiquido * (parametros.aluguelMensalPct / 100) + (resultado.modoAdesao === "DILUIDA_12" ? resultado.parcelaDiluida12 : resultado.parcelaBaseReduzida))}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-muted-foreground">Parcela Financiamento (PRICE)</p>
                  <p className="text-base font-bold text-destructive">{formatarMoeda(fin.priceParcela)}</p>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Mesmo pagando aluguel durante os {parametros.mesContemplacao} meses até contemplar, o custo total acumulado costuma ser muito menor que financiar por {parametros.financiamentoPrazoMeses} meses.
              </p>
            </CardContent>
          </Card>
        )}

        {parametros.comparativos.financiamento && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Landmark className="size-4 text-primary" /> Consórcio × Financiamento
                </CardTitle>
                <div className="flex flex-wrap items-center gap-1.5">
                  {resultado.totalReajusteIncc > 0 && (
                    <div className="flex gap-1 rounded-md border bg-muted/40 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setComIncc(false)}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${
                          !comIncc ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Sem INCC
                      </button>
                      <button
                        type="button"
                        onClick={() => setComIncc(true)}
                        className={`rounded px-2 py-0.5 font-medium transition-colors ${
                          comIncc ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Com INCC
                      </button>
                    </div>
                  )}
                  <div className="flex gap-1 rounded-md border bg-muted/40 p-0.5 text-xs">
                    {(["PRICE", "SAC"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTabelaFin(t)}
                        className={`rounded px-2.5 py-0.5 font-medium transition-colors ${
                          tabelaFin === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <CardDescription>
                Juros {parametros.financiamentoJurosAa}% a.a. · Entrada {parametros.financiamentoEntradaPct}% ({formatarMoeda(fin.entrada)}) · {parametros.financiamentoPrazoMeses}m
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Consórcio ({comIncc ? `Total c/ INCC ${parametros.correcaoAnualPct}% a.a.` : "Total pago · valores de hoje"})
                  </p>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatarMoeda(totalConsorcioExibido)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
                      ? `1ª–${resultado.mesesDiluida12}ª (diluída): ${formatarMoeda(resultado.parcelaDiluida12)}`
                      : resultado.modoAdesao === "DILUIDA_2" && resultado.adesaoValor > 0
                        ? `1ª e 2ª (adesão 50/50): ${formatarMoeda(resultado.parcelaDiluida2)}`
                        : `Parcela inicial: ${formatarMoeda(resultado.parcelaInicial)}`}
                  </p>
                  {resultado.adesaoValor > 0 && resultado.modoAdesao === "PRIMEIRA" && (
                    <p className="text-[11px] text-muted-foreground">
                      Diluída 1ª–{resultado.mesesDiluida12}ª: {formatarMoeda(resultado.parcelaDiluida12)}
                    </p>
                  )}
                  {resultado.adesaoValor > 0 && resultado.modoAdesao === "DILUIDA_2" && (
                    <p className="text-[11px] text-muted-foreground">
                      3ª+ s/ adesão: {formatarMoeda(resultado.parcelaBaseReduzida)}
                    </p>
                  )}
                  {resultado.totalReajusteIncc > 0 && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {comIncc
                        ? `Sem INCC (valores de hoje): ${formatarMoeda(resultado.totalPago)}`
                        : `Projeção c/ INCC ${parametros.correcaoAnualPct}% a.a.: ${formatarMoeda(resultado.totalPagoComIncc)}`}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Financiamento ({tabelaFin})</p>
                  <p className="text-lg font-bold text-red-700 dark:text-red-300 tabular-nums">
                    {formatarMoeda(tabelaFin === "PRICE" ? fin.priceTotalPago : fin.sacTotalPago)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {tabelaFin === "PRICE"
                      ? `Parcela fixa: ${formatarMoeda(fin.priceParcela)}`
                      : `1ª: ${formatarMoeda(fin.sacPrimeiraParcela)} → Últ.: ${formatarMoeda(fin.sacUltimaParcela)}`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-600 px-3.5 py-2.5 text-white">
                <span className="text-xs font-medium">Economia estimada no Consórcio:</span>
                <span className="text-base font-extrabold tabular-nums">
                  {formatarMoeda(economiaExibida)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Custo de oportunidade: se a entrada de <strong>{formatarMoeda(fin.entrada)}</strong> ficasse aplicada em Renda Fixa ({parametros.rendaFixaAa}% a.a.), renderia cerca de{" "}
                <strong>{formatarMoeda(fin.rendimentoEntradaRendaFixa)}</strong>.
              </p>
            </CardContent>
          </Card>
        )}

        {parametros.comparativos.compraAVista && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <PiggyBank className="size-4 text-primary" /> Consórcio × Compra à Vista
              </CardTitle>
              <CardDescription>
                Mantendo {formatarMoeda(avista.capitalInicial)} investido em Renda Fixa ({parametros.rendaFixaAa}% a.a.) enquanto paga o consórcio.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Rendimento líquido estimado</p>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatarMoeda(avista.rendimentoLiquido)}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">Custo total das taxas</p>
                  <p className="text-lg font-bold tabular-nums">{formatarMoeda(resultado.totalTaxas)}</p>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-xs text-muted-foreground">Saldo líquido a favor do investidor (rendimento − taxas)</p>
                <p className="text-xl font-extrabold text-primary tabular-nums">{formatarMoeda(avista.vantagemConsorcio)}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {parametros.comparativos.vendaCarta && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-primary" /> Venda da Carta (Ágio {parametros.agioVendaPct}%) × Renda Fixa
              </CardTitle>
              <CardDescription>
                Simulação de alavancagem vendendo a carta contemplada no mês {parametros.mesContemplacao}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Investido até contemplação</p>
                  <p className="font-bold tabular-nums">{formatarMoeda(venda.totalInvestidoAteContemplacao)}</p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Venda da carta ({parametros.agioVendaPct}%)</p>
                  <p className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{formatarMoeda(venda.valorVendaCarta)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div>
                  <p className="text-[11px] text-muted-foreground">Lucro líquido estimado</p>
                  <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatarMoeda(venda.lucroLiquido)}
                  </p>
                </div>
                <div className="text-right">
                  <Badge className="bg-emerald-600 text-white">ROI {venda.roiPct}%</Badge>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">TIR ~{venda.tirMensalPct}% a.m.</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Mesmo aporte em Renda Fixa: <strong>{formatarMoeda(venda.valorEmRendaFixaMesmoAporte)}</strong> (diferença:{" "}
                <strong className="text-foreground">{formatarMoeda(venda.diferencaSobreRendaFixa)}</strong>).
              </p>
            </CardContent>
          </Card>
        )}

        {parametros.comparativos.patrimonial && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-primary" /> Análise Patrimonial (Aluguel / Temporada)
              </CardTitle>
              <CardDescription>
                Aluguel {parametros.aluguelMensalPct}% a.m. · Valorização {parametros.valorizacaoAnualImovelPct}% a.a. · Custos {parametros.custosImovelPctAluguel}%
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Aluguel líquido mensal</p>
                  <p className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatarMoeda(pat.aluguelMensalLiquido)}
                  </p>
                </div>
                <div className="rounded-lg border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Parcela pós-contemplação</p>
                  <p className="font-bold tabular-nums">{formatarMoeda(pat.parcelaPos)}</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
                <span className="text-xs text-muted-foreground">Fluxo mensal (Aluguel − Parcela):</span>
                <span
                  className={`font-bold tabular-nums ${
                    pat.fluxoMensalLiquido >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-amber-600"
                  }`}
                >
                  {pat.fluxoMensalLiquido >= 0 ? "+" : ""}
                  {formatarMoeda(pat.fluxoMensalLiquido)}/mês
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Imóvel em 10 anos: <strong className="text-foreground">{formatarMoeda(pat.valorImovel10Anos)}</strong>
                </span>
                <span>
                  Patrimônio líquido: <strong className="text-primary">{formatarMoeda(pat.patrimonioLiquido10Anos)}</strong>
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Oferta Tripla */}
      {parametros.ofertaFinal === "TRIPLA" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Oferta Tripla — Escolha o melhor plano</CardTitle>
            <CardDescription>Três cenários calculados automaticamente para facilitar a decisão do cliente.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {resultado.ofertaTripla.map((of) => {
              const destaque = of.nivel === "Recomendado";
              return (
                <div
                  key={of.nivel}
                  className={`grid gap-2 rounded-xl border p-4 ${
                    destaque ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "bg-background"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{of.nivel}</span>
                    {destaque && <Badge>Mais escolhido</Badge>}
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-muted-foreground">Crédito Total</p>
                    <p className="text-xl font-extrabold tabular-nums">{formatarMoeda(of.creditoTotal)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-t pt-2 text-xs">
                    <div>
                      <span className="block text-muted-foreground">
                        {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
                          ? `1ª–${resultado.mesesDiluida12}ª (diluída)`
                          : "Parcela inicial"}
                      </span>
                      <strong className="text-primary tabular-nums">{formatarMoeda(of.parcelaInicial)}</strong>
                      {resultado.adesaoValor > 0 && resultado.modoAdesao === "PRIMEIRA" && (
                        <span className="block text-[10px] text-muted-foreground">
                          12x: {formatarMoeda(of.parcelaDiluida12)}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="block text-muted-foreground">Crédito líquido</span>
                      <strong className="tabular-nums">{formatarMoeda(of.creditoLiquido)}</strong>
                    </div>
                  </div>
                  {onEscolherOferta && (
                    <button
                      type="button"
                      onClick={() => onEscolherOferta(of.nivel, of.creditoTotal, of.parcelaInicial)}
                      className={`mt-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                        destaque
                          ? "bg-primary text-primary-foreground hover:brightness-110"
                          : "border border-input bg-background hover:bg-muted"
                      }`}
                    >
                      <CheckCircle2 className="size-3.5" /> Tenho interesse
                    </button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Tabela Mês a Mês + Gráfico */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Evolução do Consórcio — Tabela Mês a Mês & Gráfico</CardTitle>
              <CardDescription>
                {resultado.prazoEfetivo} parcelas com reajuste anual de {parametros.correcaoAnualPct}% e contemplação prevista no mês{" "}
                {parametros.mesContemplacao}.
                {resultado.totalReajusteIncc > 0
                  ? ` Total em valores de hoje: ${formatarMoeda(resultado.totalPago)} · Projetado c/ INCC: ${formatarMoeda(resultado.totalPagoComIncc)}.`
                  : ""}
              </CardDescription>
            </div>
            <div className="flex gap-1 rounded-md border bg-muted/40 p-0.5 text-xs">
              {resultado.totalReajusteIncc > 0 && (
                <button
                  type="button"
                  onClick={() => setComIncc((v) => !v)}
                  className="rounded bg-amber-500/15 px-2.5 py-1 font-medium text-amber-700 dark:text-amber-300"
                >
                  {comIncc ? "Com INCC" : "Sem INCC"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setAbaTabela("tabela")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  abaTabela === "tabela" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                <Table2 className="size-3.5" /> Tabela Detalhada
              </button>
              <button
                type="button"
                onClick={() => setAbaTabela("grafico")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  abaTabela === "grafico" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                <BarChart3 className="size-3.5" /> Gráfico
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {abaTabela === "grafico" ? (
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-emerald-500" /> Crédito Atualizado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-blue-500" /> Total Pago Acumulado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-amber-500" /> Saldo Devedor
                </span>
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-56 w-full rounded-lg border bg-muted/20">
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  points={pontos.map((p, i) => pt(p.creditoAtualizado, i)).join(" ")}
                />
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2.5"
                  points={pontos.map((p, i) => pt(comIncc ? p.totalPagoAcumulado : p.totalPagoSemIncc, i)).join(" ")}
                />
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  points={pontos.map((p, i) => pt(p.saldoDevedor, i)).join(" ")}
                />
              </svg>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>Mês 1</span>
                <span>Mês {Math.round(resultado.prazoEfetivo / 2)}</span>
                <span>Mês {resultado.prazoEfetivo}</span>
              </div>
            </div>
          ) : (
            <div className="grid gap-2">
              <div className="max-h-96 overflow-auto rounded-lg border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-muted text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Mês</th>
                      <th className="px-3 py-2 text-right">Parcela</th>
                      <th className="px-3 py-2 text-right">Embutido</th>
                      <th className="px-3 py-2 text-right">Crédito Atualizado</th>
                      <th className="px-3 py-2 text-right">Total Pago</th>
                      <th className="px-3 py-2 text-right">Saldo Devedor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {linhasVisiveis.map((l) => (
                      <tr
                        key={l.mes}
                        className={
                          l.contempladoNesteMes
                            ? "bg-emerald-500/10 font-semibold"
                            : l.reajusteAplicado
                              ? "bg-amber-500/5"
                              : ""
                        }
                      >
                        <td className="px-3 py-1.5 tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <span>Mês {l.mes}</span>
                            {l.contempladoNesteMes && (
                              <Badge className="bg-emerald-600 px-1.5 py-0 text-[10px] text-white">Contemplação</Badge>
                            )}
                            {l.reajusteAplicado && (
                              <Badge variant="outline" className="border-amber-500/40 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-300">
                                Reajuste
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatarMoeda(comIncc ? l.parcela : l.parcelaSemIncc)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {l.embutido > 0 ? formatarMoeda(l.embutido) : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatarMoeda(l.creditoAtualizado)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatarMoeda(comIncc ? l.totalPagoAcumulado : l.totalPagoSemIncc)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatarMoeda(l.saldoDevedor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {resultado.tabelaMensal.length > 24 && (
                <button
                  type="button"
                  onClick={() => setMostrarTodosMeses((v) => !v)}
                  className="mx-auto text-xs font-medium text-primary hover:underline"
                >
                  {mostrarTodosMeses
                    ? "Mostrar apenas os primeiros 24 meses"
                    : `Ver todos os ${resultado.tabelaMensal.length} meses`}
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
