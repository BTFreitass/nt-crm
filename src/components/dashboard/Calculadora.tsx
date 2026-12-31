"use client";

import { useMemo, useState } from "react";
import { price, sac, tabela, taxaMensalParaAnual } from "@/modules/financeiro/calculadora";
import { formatarMoeda } from "@/lib/format";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Alvo = "prestacao" | "principal" | "taxa" | "prazo";
const ROTULO: Record<Alvo, string> = { prestacao: "Prestação", principal: "Valor financiado", taxa: "Taxa (% a.m.)", prazo: "Prazo (meses)" };
const numDinheiro = (v: string) => parseValorMonetario(v);
const numTaxa = (v: string) => parsePercentual(v);

/** Calculadora financeira PRICE/SAC: calcula prestação, principal, taxa ou prazo. */
export function Calculadora() {
  const [sistema, setSistema] = useState<"PRICE" | "SAC">("PRICE");
  const [alvo, setAlvo] = useState<Alvo>("prestacao");
  const [v, setV] = useState({ principal: "200.000", prestacao: "", taxa: "0,8", prazo: "360" });
  const [verTabela, setVerTabela] = useState(false);

  const r = useMemo(() => {
    const P = numDinheiro(v.principal);
    const PMT = numDinheiro(v.prestacao);
    const i = numTaxa(v.taxa) / 100;
    const n = numDinheiro(v.prazo);
    const f = sistema === "PRICE" ? price : sac;
    let resultado = NaN;
    if (alvo === "prestacao") resultado = f.prestacao(P, i, n);
    if (alvo === "principal") resultado = f.principal(PMT, i, n);
    if (alvo === "taxa") resultado = f.taxa(P, PMT, n) * 100;
    if (alvo === "prazo") resultado = f.prazo(P, PMT, i);
    const final = {
      P: alvo === "principal" ? resultado : P,
      i: alvo === "taxa" ? resultado / 100 : i,
      n: alvo === "prazo" ? Math.ceil(resultado) : n,
    };
    return { resultado, ...final };
  }, [sistema, alvo, v]);

  const valido = Number.isFinite(r.resultado) && r.resultado >= 0;
  const linhas = valido && verTabela && r.n <= 600 ? tabela(sistema, r.P, r.i, r.n) : [];
  const formatado = !valido
    ? "Sem solução com esses valores"
    : alvo === "taxa"
      ? `${r.resultado.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}% a.m. (${(taxaMensalParaAnual(r.resultado / 100) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% a.a.)`
      : alvo === "prazo"
        ? `${r.resultado.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} meses`
        : formatarMoeda(r.resultado);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {(["PRICE", "SAC"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setSistema(s)} className={cn("rounded-md border px-3 py-1 text-sm", sistema === s && "border-primary bg-primary text-primary-foreground")}>
            {s}
          </button>
        ))}
        <select className="h-8 rounded-md border bg-background px-2 text-sm" value={alvo} onChange={(e) => setAlvo(e.target.value as Alvo)} aria-label="Calcular">
          {(Object.keys(ROTULO) as Alvo[]).map((k) => (
            <option key={k} value={k}>
              Calcular {ROTULO[k].toLowerCase()}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["principal", "prestacao", "taxa", "prazo"] as const)
          .filter((k) => k !== alvo)
          .map((k) => (
            <div key={k} className="grid gap-1">
              <Label className="text-xs" htmlFor={`calc-${k}`}>
                {k === "prestacao" && sistema === "SAC" ? "1ª prestação" : ROTULO[k]}
              </Label>
              <Input id={`calc-${k}`} inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            </div>
          ))}
      </div>
      <div className="rounded-md bg-primary/10 p-3">
        <p className="text-xs text-muted-foreground">
          {alvo === "prestacao" && sistema === "SAC" ? "1ª prestação" : ROTULO[alvo]} ({sistema})
        </p>
        <p className="text-xl font-semibold" data-testid="resultado-calculadora">
          {formatado}
        </p>
        {valido && sistema === "SAC" && alvo !== "taxa" && (
          <p className="text-xs text-muted-foreground">
            Última prestação {formatarMoeda(sac.ultimaPrestacao(r.P, r.i, r.n))} · juros totais {formatarMoeda(sac.totalJuros(r.P, r.i, r.n))}
          </p>
        )}
        {valido && sistema === "PRICE" && alvo !== "taxa" && (
          <p className="text-xs text-muted-foreground">Juros totais {formatarMoeda(price.prestacao(r.P, r.i, r.n) * r.n - r.P)}</p>
        )}
      </div>
      {valido && (
        <button type="button" className="w-fit text-xs text-primary hover:underline" onClick={() => setVerTabela(!verTabela)}>
          {verTabela ? "Ocultar" : "Ver"} tabela de amortização
        </button>
      )}
      {linhas.length > 0 && (
        <div className="max-h-64 overflow-auto rounded-md border text-xs">
          <table className="w-full">
            <thead className="sticky top-0 bg-muted">
              <tr>
                {["Mês", "Prestação", "Juros", "Amortização", "Saldo"].map((h) => (
                  <th key={h} className="px-2 py-1 text-right first:text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.mes} className="border-t">
                  <td className="px-2 py-0.5">{l.mes}</td>
                  {[l.prestacao, l.juros, l.amortizacao, l.saldo].map((x, k) => (
                    <td key={k} className="px-2 py-0.5 text-right tabular-nums">
                      {formatarMoeda(x)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
