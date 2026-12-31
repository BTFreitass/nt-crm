"use client";

import { useState } from "react";
import { Copy, Home, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { simularFinanciamento } from "@/modules/financeiro/simulador";
import { detectarFaixaMcmvPorRenda, TABELA_MCMV_VIGENTE } from "@/modules/financiamento/motor-mcmv";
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
  { id: "f1", nome: "MCMV Faixa 1", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa1.rendaMax.toLocaleString("pt-BR")}`, renda: "2.800", taxa: "4,25", subsidio: "55.000", fgts: "8.000" },
  { id: "f2", nome: "MCMV Faixa 2", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa2.rendaMax.toLocaleString("pt-BR")}`, renda: "4.500", taxa: "5,50", subsidio: "32.000", fgts: "12.000" },
  { id: "f3", nome: "MCMV Faixa 3", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa3.rendaMax.toLocaleString("pt-BR")}`, renda: "7.500", taxa: "7,66", subsidio: "0", fgts: "18.000" },
  { id: "f4", nome: "MCMV Faixa 4", detalhe: `até R$ ${TABELA_MCMV_VIGENTE.faixa4.rendaMax.toLocaleString("pt-BR")}`, renda: "11.000", taxa: "10,00", subsidio: "0", fgts: "25.000" },
  { id: "sbpe", nome: "Mercado (SBPE)", detalhe: `acima de R$ ${(TABELA_MCMV_VIGENTE.faixa4.rendaMax / 1000).toLocaleString("pt-BR")} mil`, renda: "15.000", taxa: "10,99", subsidio: "0", fgts: "30.000" },
] as const;

/** Simulador de financiamento com faixas MCMV + FGTS + envio em 1 clique no WhatsApp. */
export function Simulador() {
  const [v, setV] = useState({
    renda: "6.000",
    entrada: "20.000",
    fgts: "15.000",
    subsidio: "0",
    taxaAnual: "7,66",
    prazoMeses: "360",
    comprometimento: "30",
    valorImovel: "",
  });
  const [sistema, setSistema] = useState<"PRICE" | "SAC">("PRICE");
  const rendaNum = num(v.renda);
  const r = simularFinanciamento({
    renda: rendaNum,
    entrada: num(v.entrada),
    fgts: num(v.fgts),
    subsidio: num(v.subsidio),
    taxaAnual: num(v.taxaAnual),
    prazoMeses: Math.max(1, Math.round(num(v.prazoMeses))),
    comprometimento: num(v.comprometimento) || 30,
    sistema,
    valorImovel: num(v.valorImovel) || undefined,
  });

  const faixaDetectada = detectarFaixaMcmvPorRenda(rendaNum);

  const textoResumo = [
    `*Simulação de Financiamento (${sistema})*`,
    `• Enquadramento: ${faixaDetectada}`,
    `• Renda familiar: ${formatarMoeda(rendaNum)} | Prazo: ${v.prazoMeses} meses | Taxa: ${v.taxaAnual}% a.a.`,
    `• Recursos próprios: Entrada ${formatarMoeda(num(v.entrada))} + FGTS ${formatarMoeda(num(v.fgts))}${num(v.subsidio) > 0 ? ` + Subsídio ${formatarMoeda(num(v.subsidio))}` : ""}`,
    `• Prestação máxima: ${formatarMoeda(r.prestacaoMaxima)}/mês`,
    `• Valor financiável: ${formatarMoeda(r.financiavel)}`,
    `• *Imóvel compatível: até ${formatarMoeda(r.imovelPossivel)}*`,
    r.comparacao
      ? `• Para imóvel de ${formatarMoeda(num(v.valorImovel))}: parcela estimada ${formatarMoeda(r.comparacao.prestacao)}/mês (${r.comparacao.cabeNaRenda ? "cabe na renda!" : `faltam ${formatarMoeda(r.comparacao.faltaEntrada)} de entrada`}).`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const campo = (k: keyof typeof v, rotulo: string) => (
    <div className="grid gap-1">
      <Label htmlFor={`sim-${k}`} className="text-xs">
        {rotulo}
      </Label>
      <Input id={`sim-${k}`} inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </div>
  );

  return (
    <div className="grid gap-4">
      {/* Presets MCMV */}
      <div className="grid gap-2 rounded-lg border bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            <Home className="size-3.5 text-primary" /> Presets Minha Casa Minha Vida (MCMV) &amp; SBPE
          </span>
          <Badge variant="secondary" className="text-[11px]">
            {faixaDetectada}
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
                  taxaAnual: f.taxa,
                  subsidio: f.subsidio,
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
        <div className="flex gap-2">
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
        {campo("taxaAnual", "Taxa (% a.a.)")}
        {campo("prazoMeses", "Prazo (meses)")}
        {campo("entrada", "Entrada (R$)")}
        {campo("fgts", "FGTS (R$)")}
        {campo("subsidio", "Subsídio MCMV (R$)")}
        {campo("valorImovel", "Valor do imóvel (opcional)")}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Prestação máxima{sistema === "SAC" ? " (1ª)" : ""}</p>
          <p className="text-xl font-semibold">{formatarMoeda(r.prestacaoMaxima)}</p>
        </div>
        <div className="rounded-md bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Valor financiável</p>
          <p className="text-xl font-semibold" data-testid="sim-financiavel">
            {formatarMoeda(r.financiavel)}
          </p>
        </div>
        <div className="rounded-md bg-primary/10 p-3">
          <p className="text-xs text-muted-foreground">Imóvel compatível (financiado + recursos próprios)</p>
          <p className="text-xl font-semibold">{formatarMoeda(r.imovelPossivel)}</p>
        </div>
      </div>
      {r.comparacao && (
        <p className={cn("rounded-md p-3 text-sm", r.comparacao.cabeNaRenda ? "bg-green-600/10" : "bg-destructive/10")}>
          Para o imóvel informado: financiar {formatarMoeda(r.comparacao.necessarioFinanciar)}, prestação{" "}
          {formatarMoeda(r.comparacao.prestacao)}.{" "}
          {r.comparacao.cabeNaRenda
            ? "Cabe na renda."
            : `Não cabe na renda: faltam ${formatarMoeda(r.comparacao.faltaEntrada)} de entrada (ou mais renda/prazo).`}
        </p>
      )}
      <p className="text-xs text-muted-foreground">Simulação de referência. As condições finais dependem da análise do banco.</p>
    </div>
  );
}
