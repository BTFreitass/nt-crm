"use client";

import { Plus, Trash2 } from "lucide-react";
import { gerarParcelas, NOME_SERIE, percentualDesconto, resumoPorSerie, type Serie } from "@/modules/reservas/condicao";
import { formatarData, formatarMoeda } from "@/lib/format";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SerieForm = { tipo: Serie["tipo"]; percentual: string; parcelas: string; inicioMeses: string; intervaloMeses: string };
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";
export const num = (v: string) => {
  const n = parseValorMonetario(v);
  return Number.isFinite(n) ? n : 0;
};
const numPct = (v: string) => {
  const n = parsePercentual(v);
  return Number.isFinite(n) ? n : 0;
};
export const paraSeries = (s: SerieForm[]): Serie[] =>
  s.map((x) => ({ tipo: x.tipo, percentual: numPct(x.percentual), parcelas: Math.max(1, Math.round(num(x.parcelas))), inicioMeses: Math.round(num(x.inicioMeses)), intervaloMeses: Math.max(1, Math.round(num(x.intervaloMeses))) }));

/** Edita valor negociado e séries, mostrando desconto, soma e o resumo das parcelas. */
export function EditorCondicao({
  valorTabela,
  descontoMaximo,
  valor,
  setValor,
  series,
  setSeries,
}: {
  valorTabela: number;
  descontoMaximo: number;
  valor: string;
  setValor: (v: string) => void;
  series: SerieForm[];
  setSeries: (s: SerieForm[]) => void;
}) {
  const v = num(valor);
  const desconto = percentualDesconto(valorTabela, v);
  const soma = series.reduce((a, s) => a + num(s.percentual), 0);
  const resumo = v > 0 && Math.abs(soma - 100) < 0.001 ? resumoPorSerie(gerarParcelas(v, paraSeries(series), new Date())) : [];
  const set = (i: number, k: keyof SerieForm, val: string) => setSeries(series.map((s, j) => (j === i ? { ...s, [k]: val } : s)));

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Valor de tabela</p>
          <p className="text-lg font-semibold">{formatarMoeda(valorTabela)}</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="r-valor">Valor negociado (R$)</Label>
          <Input id="r-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <div className={`rounded-md p-3 ${desconto > descontoMaximo ? "bg-destructive/10" : "bg-muted/60"}`}>
          <p className="text-xs text-muted-foreground">Desconto (máx. {descontoMaximo.toLocaleString("pt-BR")}%)</p>
          <p className={`text-lg font-semibold ${desconto > descontoMaximo ? "text-destructive" : ""}`}>{desconto.toLocaleString("pt-BR")}%</p>
          {desconto > descontoMaximo && <p className="text-xs text-destructive">Precisa do gestor</p>}
        </div>
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Condição de pagamento</Label>
          <span className={Math.abs(soma - 100) < 0.001 ? "text-xs text-green-600" : "text-xs text-destructive"}>Soma: {soma.toLocaleString("pt-BR")}%</span>
        </div>
        <div className="hidden grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr_0.8fr_auto] gap-2 text-xs text-muted-foreground sm:grid">
          <span>Série</span>
          <span>%</span>
          <span>Parcelas</span>
          <span>1º venc. (meses)</span>
          <span>Intervalo</span>
          <span />
        </div>
        {series.map((s, i) => (
          <div key={i} className="grid grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr_0.8fr_auto] gap-2">
            <select className={sel} value={s.tipo} onChange={(e) => set(i, "tipo", e.target.value)} aria-label="Série">
              {Object.entries(NOME_SERIE).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
            <Input inputMode="decimal" value={s.percentual} onChange={(e) => set(i, "percentual", e.target.value)} aria-label="Percentual" />
            <Input inputMode="numeric" value={s.parcelas} onChange={(e) => set(i, "parcelas", e.target.value)} aria-label="Parcelas" />
            <Input inputMode="numeric" value={s.inicioMeses} onChange={(e) => set(i, "inicioMeses", e.target.value)} aria-label="Primeiro vencimento" />
            <Input inputMode="numeric" value={s.intervaloMeses} onChange={(e) => set(i, "intervaloMeses", e.target.value)} aria-label="Intervalo" />
            <Button variant="ghost" size="icon" aria-label="Remover série" onClick={() => setSeries(series.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setSeries([...series, { tipo: "CHAVES", percentual: "0", parcelas: "1", inicioMeses: "24", intervaloMeses: "1" }])}>
          <Plus /> Série
        </Button>
      </div>
      {resumo.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="py-1 text-left">Série</th>
              <th className="py-1 text-right">Parcelas</th>
              <th className="py-1 text-right">Valor da parcela</th>
              <th className="py-1 text-right">Total</th>
              <th className="py-1 text-right">1º vencimento</th>
            </tr>
          </thead>
          <tbody>
            {resumo.map((r) => (
              <tr key={r.serie} className="border-b last:border-0">
                <td className="py-1">{NOME_SERIE[r.serie]}</td>
                <td className="py-1 text-right">{r.quantidade}x</td>
                <td className="py-1 text-right tabular-nums">{formatarMoeda(r.total / r.quantidade)}</td>
                <td className="py-1 text-right tabular-nums">{formatarMoeda(r.total)}</td>
                <td className="py-1 text-right">{formatarData(r.primeira)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
