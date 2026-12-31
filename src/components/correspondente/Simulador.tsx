"use client";

import { useState } from "react";
import { Copy, Home, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AVISO_SIMULACAO_FINANCIAMENTO,
  calcularSimulacaoMcmv,
  detectarFaixaMcmvPorRenda,
  TABELA_MCMV_VIGENTE,
} from "@/modules/financiamento/motor-mcmv";
import { formatarMoeda } from "@/lib/format";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const num = (v: string) => {
  const d = parseValorMonetario(v);
  if (Number.isFinite(d)) return d;
  const p = parsePercentual(v);
  return Number.isFinite(p) ? p : 0;
};

const FAIXAS_MCMV = [
  { id: "f1", nome: "MCMV Faixa 1", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa1.rendaMax.toLocaleString("pt-BR")}`, renda: "2.800", imovel: "220.000", fgts: "8.000" },
  { id: "f2", nome: "MCMV Faixa 2", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa2.rendaMax.toLocaleString("pt-BR")}`, renda: "4.500", imovel: "260.000", fgts: "12.000" },
  { id: "f3", nome: "MCMV Faixa 3", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa3.rendaMax.toLocaleString("pt-BR")}`, renda: "7.500", imovel: "350.000", fgts: "18.000" },
  { id: "f4", nome: "MCMV Faixa 4", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa4.rendaMax.toLocaleString("pt-BR")}`, renda: "11.000", imovel: "500.000", fgts: "25.000" },
  { id: "sbpe", nome: "Mercado (SBPE)", detalhe: `acima de R$ ${(TABELA_MCMV_VIGENTE.faixa4.rendaMax / 1000).toLocaleString("pt-BR")} mil`, renda: "15.000", imovel: "700.000", fgts: "30.000" },
] as const;

/** Simulador unificado MCMV / SBPE (usa o mesmo motor de financiamento da ficha do lead — Etapa 6.4). */
export function Simulador() {
  const [v, setV] = useState({
    renda: "6.000",
    entrada: "20.000",
    fgts: "15.000",
    subsidio: "",
    taxaAnual: "",
    prazoMeses: "360",
    comprometimento: "30",
    valorImovel: "280.000",
  });
  const [cotistaFgts, setCotistaFgts] = useState(false);
  const [sistema, setSistema] = useState<"PRICE" | "SAC">("PRICE");

  const rendaNum = num(v.renda);
  const entradaNum = num(v.entrada);
  const fgtsNum = num(v.fgts);
  const valorImovelInformado = num(v.valorImovel);
  const prazoNum = Math.min(420, Math.max(12, Math.round(num(v.prazoMeses) || 360)));
  const comprometimentoPct = Math.min(50, Math.max(10, num(v.comprometimento) || 30));

  const mcmv = calcularSimulacaoMcmv({
    valorImovel: valorImovelInformado > 0 ? valorImovelInformado : 240_000,
    rendaFamiliar: rendaNum,
    entrada: entradaNum,
    fgts: fgtsNum,
    prazoMeses: prazoNum,
    cotistaFgts,
    subsidioManual: v.subsidio.trim() === "" ? null : num(v.subsidio),
    taxaJurosManual: v.taxaAnual.trim() === "" ? null : num(v.taxaAnual),
  });

  // Capacidade de financiamento calculada com a mesma taxa mensal efetiva do motor MCMV
  const prestacaoMaxima = (rendaNum * comprometimentoPct) / 100;
  const iMes = mcmv.taxaMensal;
  const financiavel =
    prestacaoMaxima > 0 && prazoNum > 0
      ? sistema === "SAC"
        ? prestacaoMaxima / (1 / prazoNum + iMes)
        : iMes > 0
          ? (prestacaoMaxima * (1 - Math.pow(1 + iMes, -prazoNum))) / iMes
          : prestacaoMaxima * prazoNum
      : 0;
  const imovelPossivel = financiavel + entradaNum + fgtsNum + mcmv.subsidio;
  const prestacaoImovel = sistema === "SAC" ? mcmv.primeiraParcelaSac : mcmv.parcelaPrice;
  const cabeNaRenda = prestacaoImovel <= prestacaoMaxima + 0.01;
  const faltaEntrada = Math.max(0, mcmv.valorFinanciado - financiavel);

  const faixaDetectada = detectarFaixaMcmvPorRenda(rendaNum);

  const textoResumo = [
    `*Simulação de Financiamento (${sistema} · ${mcmv.faixaMcmv})*`,
    `• Enquadramento: ${faixaDetectada}`,
    `• Renda familiar: ${formatarMoeda(rendaNum)} | Prazo: ${prazoNum} meses | Taxa: ${mcmv.taxaJurosAa.toFixed(2)}% a.a.`,
    `• Recursos próprios: Entrada ${formatarMoeda(entradaNum)} + FGTS ${formatarMoeda(fgtsNum)}${mcmv.subsidio > 0 ? ` + Subsídio est. ${formatarMoeda(mcmv.subsidio)}` : ""}`,
    `• Prestação máxima (${comprometimentoPct}%): ${formatarMoeda(prestacaoMaxima)}/mês`,
    `• Valor financiável estimado: ${formatarMoeda(financiavel)}`,
    `• *Imóvel compatível: até ${formatarMoeda(imovelPossivel)}*`,
    valorImovelInformado > 0
      ? `• Para imóvel de ${formatarMoeda(valorImovelInformado)}: parcela estimada ${formatarMoeda(prestacaoImovel)}/mês (${cabeNaRenda ? "cabe na renda!" : `faltam ${formatarMoeda(faltaEntrada)} de entrada`}).`
      : null,
    ...mcmv.dicas.map((d) => `• Atenção: ${d}`),
    "",
    `_${AVISO_SIMULACAO_FINANCIAMENTO}_`,
  ]
    .filter(Boolean)
    .join("\n");

  const campo = (k: keyof typeof v, rotulo: string, placeholder?: string) => (
    <div className="grid gap-1">
      <Label htmlFor={`sim-${k}`} className="text-xs">
        {rotulo}
      </Label>
      <Input
        id={`sim-${k}`}
        inputMode="decimal"
        placeholder={placeholder}
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </div>
  );

  return (
    <div className="grid gap-4">
      {/* Presets MCMV usando o motor unificado */}
      <div className="grid gap-2 rounded-lg border bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            <Home className="size-3.5 text-primary" /> Presets Minha Casa Minha Vida (MCMV) &amp; SBPE
          </span>
          <Badge variant="secondary" className="text-[11px]">
            {mcmv.faixaMcmv} · {mcmv.taxaJurosAa.toFixed(2)}% a.a.
          </Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FAIXAS_MCMV.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() =>
                setV((atual) => ({
                  ...atual,
                  renda: f.renda,
                  valorImovel: f.imovel,
                  taxaAnual: "",
                  subsidio: "",
                  fgts: f.fgts,
                }))
              }
              className="rounded-md border bg-background px-2.5 py-1 text-left text-xs transition-colors hover:border-primary"
            >
              <span className="font-semibold">{f.nome}</span>{" "}
              <span className="text-muted-foreground">({f.detalhe})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {(["PRICE", "SAC"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSistema(s)}
              className={cn(
                "rounded-md border px-3 py-1 text-sm",
                sistema === s && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {s}
            </button>
          ))}
          <label className="flex cursor-pointer items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-xs">
            <input
              type="checkbox"
              checked={cotistaFgts}
              onChange={(e) => setCotistaFgts(e.target.checked)}
              className="size-3.5 accent-primary"
            />
            Cotista FGTS (-0,5% a.a.)
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs"
            onClick={() => {
              navigator.clipboard.writeText(textoResumo);
              toast.success("Resumo da simulação copiado!");
            }}
          >
            <Copy className="size-3.5" /> Copiar resumo
          </Button>
          <Button asChild size="sm" className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(textoResumo)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="size-3.5" /> Enviar no WhatsApp
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {campo("renda", "Renda familiar (R$)")}
        {campo("comprometimento", "Comprometimento (%)")}
        {campo("taxaAnual", "Taxa (% a.a.)", `Auto: ${mcmv.taxaJurosAa.toFixed(2)}%`)}
        {campo("prazoMeses", "Prazo (meses)")}
        {campo("entrada", "Entrada (R$)")}
        {campo("fgts", "FGTS (R$)")}
        {campo("subsidio", "Subsídio MCMV (R$)", `Auto: ${formatarMoeda(mcmv.subsidio)}`)}
        {campo("valorImovel", "Valor do imóvel (R$)")}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Prestação máxima{sistema === "SAC" ? " (1ª)" : ""}</p>
          <p className="text-xl font-semibold">{formatarMoeda(prestacaoMaxima)}</p>
        </div>
        <div className="rounded-md bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Valor financiável</p>
          <p className="text-xl font-semibold" data-testid="sim-financiavel">
            {formatarMoeda(financiavel)}
          </p>
        </div>
        <div className="rounded-md bg-primary/10 p-3">
          <p className="text-xs text-muted-foreground">Imóvel compatível (financiado + recursos + subsídio)</p>
          <p className="text-xl font-semibold">{formatarMoeda(imovelPossivel)}</p>
        </div>
      </div>
      {valorImovelInformado > 0 && (
        <p className={cn("rounded-md p-3 text-sm", cabeNaRenda ? "bg-green-600/10" : "bg-destructive/10")}>
          Para imóvel de {formatarMoeda(valorImovelInformado)}: financiar {formatarMoeda(mcmv.valorFinanciado)} (
          {mcmv.percentualFinanciado.toFixed(0)}%), prestação {formatarMoeda(prestacaoImovel)}.{" "}
          {cabeNaRenda
            ? "Cabe na renda."
            : `Não cabe na renda: faltam ${formatarMoeda(faltaEntrada)} de entrada (ou mais renda/prazo).`}
        </p>
      )}
      {mcmv.dicas.length > 0 && (
        <div className="space-y-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {mcmv.dicas.map((d, i) => (
            <p key={i}>• {d}</p>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {AVISO_SIMULACAO_FINANCIAMENTO} (Referência: {TABELA_MCMV_VIGENTE.vigencia})
      </p>
    </div>
  );
}
