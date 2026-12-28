"use client";

import { useState } from "react";
import { Calculator, Printer, Split } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import { escaparHtml } from "@/lib/seguranca";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SplitComissaoCard() {
  const [cliente, setCliente] = useState("");
  const [imovel, setImovel] = useState("");
  const [vgv, setVgv] = useState(300000);
  const [taxaTotal, setTaxaTotal] = useState(5);

  const [imobNome, setImobNome] = useState("Imobiliária");
  const [imobPct, setImobPct] = useState(50);

  const [corrNome, setCorrNome] = useState("Corretor Vendedor");
  const [corrPct, setCorrPct] = useState(35);

  const [coordNome, setCoordNome] = useState("Coordenador");
  const [coordPct, setCoordPct] = useState(10);

  const [captNome, setCaptNome] = useState("Captador");
  const [captPct, setCaptPct] = useState(5);

  const comissaoTotal = (vgv * taxaTotal) / 100;
  const somaPct = imobPct + corrPct + coordPct + captPct;

  const itens = [
    { papel: "Imobiliária", nome: imobNome, pct: imobPct, valor: (comissaoTotal * imobPct) / 100 },
    { papel: "Corretor", nome: corrNome, pct: corrPct, valor: (comissaoTotal * corrPct) / 100 },
    { papel: "Coordenador", nome: coordNome, pct: coordPct, valor: (comissaoTotal * coordPct) / 100 },
    { papel: "Captador", nome: captNome, pct: captPct, valor: (comissaoTotal * captPct) / 100 },
  ].filter((x) => x.pct > 0);

  function imprimirRecibo() {
    const win = window.open("", "_blank", "width=820,height=700");
    if (!win) return;
    const linhas = itens
      .map(
        (i) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #ddd">${escaparHtml(i.papel)}</td><td style="padding:8px;border-bottom:1px solid #ddd"><strong>${escaparHtml(i.nome)}</strong></td><td style="padding:8px;border-bottom:1px solid #ddd;text-align:right">${i.pct}%</td><td style="padding:8px;border-bottom:1px solid #ddd;text-align:right"><strong>${formatarMoeda(i.valor)}</strong></td></tr>`,
      )
      .join("");
    win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><title>Recibo de Rateio de Comissão</title><style>@page{size:A4;margin:2.5cm 2cm 2cm 2.5cm;}body{font-family:Arial,sans-serif;padding:16px;color:#111;line-height:1.45;}@media print{body{padding:0;}}</style></head><body>
      <h2 style="margin:0 0 4px">Extrato / Recibo de Rateio (Split) de Comissão</h2>
      <p style="margin:0 0 20px;color:#555;font-size:13px">Emitido em ${new Date().toLocaleString("pt-BR")} · NT CRM</p>
      <p style="font-size:14px"><strong>Cliente:</strong> ${escaparHtml(cliente || "Não informado")} &nbsp;|&nbsp; <strong>Imóvel/Empreendimento:</strong> ${escaparHtml(imovel || "Não informado")}</p>
      <p style="font-size:14px"><strong>VGV da Venda:</strong> ${formatarMoeda(vgv)} &nbsp;|&nbsp; <strong>Comissão Total (${taxaTotal}%):</strong> ${formatarMoeda(comissaoTotal)}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px">
        <thead><tr style="background:#f4f4f5"><th style="padding:8px;text-align:left">Papel</th><th style="padding:8px;text-align:left">Beneficiário</th><th style="padding:8px;text-align:right">Participação</th><th style="padding:8px;text-align:right">Valor Líquido</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>
      <div style="margin-top:48px;display:flex;justify-content:space-between;gap:32px;font-size:12px">
        <div style="flex:1;border-top:1px solid #333;padding-top:6px;text-align:center">Assinatura da Imobiliária / Gestor</div>
        <div style="flex:1;border-top:1px solid #333;padding-top:6px;text-align:center">Assinatura do Corretor / Beneficiário</div>
      </div>
    </body></html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 250);
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Split className="size-4 text-primary" /> Split / Rateio de Comissões &amp; Recibo PDF
            </CardTitle>
            <CardDescription>
              Calcule o rateio entre Imobiliária, Corretor, Coordenador e Captador e imprima o extrato em PDF em 1 clique.
            </CardDescription>
          </div>
          <Button type="button" size="sm" onClick={imprimirRecibo} disabled={somaPct !== 100}>
            <Printer className="mr-1.5 size-3.5" /> Gerar Recibo PDF
          </Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <Label className="text-xs">Cliente (opcional)</Label>
            <Input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nome do comprador" />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Imóvel / Unidade</Label>
            <Input value={imovel} onChange={(e) => setImovel(e.target.value)} placeholder="Ex.: Residencial Apto 302" />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">VGV da Venda (R$)</Label>
            <Input type="number" step="1000" value={vgv} onChange={(e) => setVgv(Number(e.target.value) || 0)} />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Comissão Total (%)</Label>
            <Input type="number" step="0.1" value={taxaTotal} onChange={(e) => setTaxaTotal(Number(e.target.value) || 0)} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Imobiliária", nome: imobNome, setNome: setImobNome, pct: imobPct, setPct: setImobPct },
            { label: "Corretor", nome: corrNome, setNome: setCorrNome, pct: corrPct, setPct: setCorrPct },
            { label: "Coordenador", nome: coordNome, setNome: setCoordNome, pct: coordPct, setPct: setCoordPct },
            { label: "Captador", nome: captNome, setNome: setCaptNome, pct: captPct, setPct: setCaptPct },
          ].map((b) => (
            <div key={b.label} className="space-y-1.5 rounded-lg border bg-muted/20 p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{b.label}</span>
                <span className="text-primary">{formatarMoeda((comissaoTotal * b.pct) / 100)}</span>
              </div>
              <Input value={b.nome} onChange={(e) => b.setNome(e.target.value)} className="h-8 text-xs" />
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={b.pct}
                  onChange={(e) => b.setPct(Number(e.target.value) || 0)}
                  className="h-8 text-xs"
                />
                <span className="text-xs text-muted-foreground">%</span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Calculator className="size-3.5 text-primary" />
            Comissão bruta: <strong>{formatarMoeda(comissaoTotal)}</strong>
          </span>
          <span className={somaPct === 100 ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-destructive"}>
            Soma do rateio: {somaPct}% {somaPct === 100 ? "✓" : "(ajuste para fechar 100%)"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
