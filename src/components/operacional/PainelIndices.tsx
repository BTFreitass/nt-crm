"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Percent, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatarMoeda } from "@/lib/format";
import { parseValorMonetario } from "@/lib/numero";
import { salvarIndiceAction } from "@/app/actions/operacional";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface IndiceUI {
  id: string;
  sigla: string;
  competencia: string;
  percentual: number;
}

export function PainelIndices({ indices }: { indices: IndiceUI[] }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [valorBase, setValorBase] = useState("2500");
  const [siglaCalc, setSiglaCalc] = useState("INCC");
  const [mesesCalc, setMesesCalc] = useState("12");

  const indicesDaSigla = indices.filter((i) => i.sigla === siglaCalc).slice(0, Number(mesesCalc) || 12);
  const fatorAcumulado = indicesDaSigla.reduce((acc, i) => acc * (1 + i.percentual / 100), 1);
  const pctAcumulado = Number(((fatorAcumulado - 1) * 100).toFixed(2));
  const valorParsed = parseValorMonetario(valorBase);
  const valorNum = Number.isFinite(valorParsed) ? valorParsed : 0;
  const valorCorrigido = valorNum * fatorAcumulado;

  function salvar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const r = await salvarIndiceAction(fd);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Índice salvo!");
      form.reset();
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Percent className="size-6 text-primary" />
          Índices de Reajuste (INCC · IPCA · IGP-M)
        </h1>
        <p className="text-sm text-muted-foreground">
          Cadastre os índices mensais e simule instantaneamente o reajuste acumulado de parcelas de obra ou aluguéis.
        </p>
      </div>

      {/* Calculadora de reajuste */}
      <Card className="border-primary/30 bg-primary/[0.03]">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calculator className="size-4 text-primary" /> Calculadora de Correção Acumulada
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4 items-end">
          <div className="grid gap-1">
            <Label className="text-xs">Valor base (R$)</Label>
            <Input value={valorBase} onChange={(e) => setValorBase(e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Índice</Label>
            <select value={siglaCalc} onChange={(e) => setSiglaCalc(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
              <option value="INCC">INCC</option>
              <option value="IPCA">IPCA</option>
              <option value="IGPM">IGP-M</option>
            </select>
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Últimos meses</Label>
            <Input type="number" min={1} max={36} value={mesesCalc} onChange={(e) => setMesesCalc(e.target.value)} />
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-[11px] text-muted-foreground">
              Acumulado ({indicesDaSigla.length}m): <strong>{pctAcumulado}%</strong>
            </p>
            <p className="text-lg font-bold text-primary">{formatarMoeda(valorCorrigido)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="text-base">Cadastrar / atualizar índice</CardTitle>
            <CardDescription>Informe a sigla, competência (AAAA-MM) e percentual mensal.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={salvar} className="grid gap-3">
              <div className="grid gap-1">
                <Label className="text-xs">Índice</Label>
                <select name="sigla" className="h-9 rounded-md border bg-background px-2 text-sm">
                  <option value="INCC">INCC</option>
                  <option value="IPCA">IPCA</option>
                  <option value="IGPM">IGP-M</option>
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Competência (AAAA-MM) *</Label>
                <Input name="competencia" type="month" required />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Percentual do mês (%) *</Label>
                <Input name="percentual" inputMode="decimal" required placeholder="Ex.: 0,48" />
              </div>
              <Button type="submit" disabled={pendente} className="gap-1.5">
                <Plus className="size-4" /> Salvar índice
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base">Histórico cadastrado ({indices.length})</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {indices.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum índice cadastrado ainda.</p>
            ) : (
              indices.map((i) => (
                <div key={i.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                  <div>
                    <Badge variant="outline" className="mr-1.5 text-[10px]">{i.sigla}</Badge>
                    <span className="font-mono text-muted-foreground">{i.competencia}</span>
                  </div>
                  <span className="font-bold tabular-nums">{i.percentual.toFixed(2)}%</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
