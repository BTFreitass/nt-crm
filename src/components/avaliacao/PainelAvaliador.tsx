"use client";

import { useMemo, useState } from "react";
import { Calculator, Printer, Sparkles } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import { calcularAvaliacaoMercado, type ReferenciaMercado } from "@/modules/avaliacao/avaliacao.regras";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PainelAvaliador({
  nomeEmpresa,
  carteira,
}: {
  nomeEmpresa: string;
  carteira: ReferenciaMercado[];
}) {
  const [tipo, setTipo] = useState("Apartamento");
  const [bairro, setBairro] = useState(carteira[0]?.bairro ?? "Jardins");
  const [cidade, setCidade] = useState(carteira[0]?.cidade ?? "Aracaju");
  const [areaM2, setAreaM2] = useState("85");
  const [quartos, setQuartos] = useState("3");
  const [vagas, setVagas] = useState("2");
  const [padrao, setPadrao] = useState<"ECONOMICO" | "MEDIO" | "ALTO">("MEDIO");
  const [conservacao, setConservacao] = useState<"REFORMAR" | "BOM" | "NOVO">("BOM");
  const [valorM2Manual, setValorM2Manual] = useState("");
  const [proprietario, setProprietario] = useState("");
  const [responsavelCreci, setResponsavelCreci] = useState("");
  const dataEmissao = new Date().toLocaleDateString("pt-BR");

  const res = useMemo(
    () =>
      calcularAvaliacaoMercado(
        {
          tipo,
          bairro,
          cidade,
          areaM2: Number(areaM2) || 1,
          quartos: Number(quartos) || 0,
          vagas: Number(vagas) || 0,
          padrao,
          conservacao,
          valorM2Manual: Number(valorM2Manual) || undefined,
        },
        carteira,
      ),
    [tipo, bairro, cidade, areaM2, quartos, vagas, padrao, conservacao, valorM2Manual, carteira],
  );

  return (
    <div className="grid gap-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Calculator className="size-6 text-primary" />
            Avaliador de Imóveis (Estudo de Mercado PDF)
          </h1>
          <p className="text-sm text-muted-foreground">
            Compare o R$/m² da sua carteira e gere um Estudo Comparativo em PDF para apresentar ao proprietário na captação.
          </p>
        </div>
        <Button onClick={() => window.print()} className="gap-1.5">
          <Printer className="size-4" /> Imprimir / Salvar Estudo de Mercado PDF
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulário (oculto na impressão) */}
        <Card className="no-print lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle className="text-base">Dados do Imóvel a Avaliar</CardTitle>
            <CardDescription>Ajuste as características para recalcular o estudo em tempo real.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-1">
              <Label className="text-xs">Nome do proprietário (para constar no PDF)</Label>
              <Input value={proprietario} onChange={(e) => setProprietario(e.target.value)} placeholder="Ex.: João da Silva" />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Corretor / CRECI responsável (opcional)</Label>
              <Input value={responsavelCreci} onChange={(e) => setResponsavelCreci(e.target.value)} placeholder="Ex.: Maria Souza · CRECI 12345-F" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label className="text-xs">Tipo</Label>
                <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
                  {["Apartamento", "Casa", "Casa em Condomínio", "Cobertura", "Terreno", "Sala Comercial"].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Área privativa (m²)</Label>
                <Input type="number" min={10} value={areaM2} onChange={(e) => setAreaM2(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label className="text-xs">Bairro</Label>
                <Input value={bairro} onChange={(e) => setBairro(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Cidade</Label>
                <Input value={cidade} onChange={(e) => setCidade(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label className="text-xs">Quartos</Label>
                <Input type="number" min={0} value={quartos} onChange={(e) => setQuartos(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Vagas de garagem</Label>
                <Input type="number" min={0} value={vagas} onChange={(e) => setVagas(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label className="text-xs">Padrão construtivo</Label>
                <select
                  value={padrao}
                  onChange={(e) => setPadrao(e.target.value as "ECONOMICO" | "MEDIO" | "ALTO")}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                >
                  <option value="ECONOMICO">Econômico (-10%)</option>
                  <option value="MEDIO">Médio padrão (base)</option>
                  <option value="ALTO">Alto padrão (+22%)</option>
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Estado de conservação</Label>
                <select
                  value={conservacao}
                  onChange={(e) => setConservacao(e.target.value as "REFORMAR" | "BOM" | "NOVO")}
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                >
                  <option value="REFORMAR">Precisa reforma (-12%)</option>
                  <option value="BOM">Bom estado (base)</option>
                  <option value="NOVO">Novo / Reformado (+10%)</option>
                </select>
              </div>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">R$/m² manual (opcional — sobrescreve média da carteira)</Label>
              <Input
                type="number"
                value={valorM2Manual}
                onChange={(e) => setValorM2Manual(e.target.value)}
                placeholder="Deixe vazio para usar os imóveis da carteira"
              />
            </div>
          </CardContent>
        </Card>

        {/* Estudo de Mercado imprimível */}
        <Card className="documento-abnt lg:col-span-7 border-primary/30">
          <CardHeader className="border-b">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">{nomeEmpresa}</p>
                <CardTitle className="mt-1 text-xl">Estudo Comparativo de Mercado</CardTitle>
                <CardDescription>
                  {tipo} · {areaM2} m² · {quartos} quarto(s) · {vagas} vaga(s) · {bairro}, {cidade}
                  {proprietario ? ` · Proprietário: ${proprietario}` : ""}
                </CardDescription>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Emitido em {dataEmissao}
                  {responsavelCreci ? ` · Responsável: ${responsavelCreci}` : ""}
                </p>
              </div>
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="size-3" />
                {res.origemBase === "CARTEIRA_BAIRRO"
                  ? "Base: Mesmo bairro"
                  : res.origemBase === "CARTEIRA_CIDADE"
                    ? "Base: Mesma cidade"
                    : "Base: Referência manual"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5 pt-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border bg-muted/30 p-3.5 text-center">
                <p className="text-xs text-muted-foreground">Liquidez rápida (-8%)</p>
                <p className="mt-1 text-lg font-bold">{formatarMoeda(res.valorMinimo)}</p>
              </div>
              <div className="rounded-lg border border-primary/50 bg-primary/10 p-3.5 text-center">
                <p className="text-xs font-semibold text-primary">Valor Sugerido de Venda</p>
                <p className="mt-1 text-2xl font-extrabold text-primary">{formatarMoeda(res.valorSugerido)}</p>
                <p className="text-[11px] text-muted-foreground">{formatarMoeda(res.valorM2Ajustado)}/m² ajustado</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3.5 text-center">
                <p className="text-xs text-muted-foreground">Teto de negociação (+8%)</p>
                <p className="mt-1 text-lg font-bold">{formatarMoeda(res.valorMaximo)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-emerald-500/[0.06] px-4 py-3 text-sm">
              <span className="font-medium">Estimativa para Locação Mensal (~0,5% a.m.)</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {formatarMoeda(res.aluguelSugerido)}/mês
              </span>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Amostras comparáveis utilizadas ({res.comparaveisUsados.length})
              </p>
              {res.comparaveisUsados.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhum imóvel semelhante na carteira para este bairro/cidade. Valor calculado pela referência base de{" "}
                  {formatarMoeda(res.valorM2Base)}/m².
                </p>
              ) : (
                <div className="grid gap-1.5 text-xs">
                  {res.comparaveisUsados.map((c, idx) => (
                    <div key={`${c.titulo}-${idx}`} className="flex items-center justify-between rounded border px-3 py-1.5">
                      <span>
                        <strong>{c.titulo}</strong> ({c.bairro} · {c.areaM2} m²)
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatarMoeda(c.valor)} · {formatarMoeda(c.valorM2)}/m²
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="border-t pt-3 text-[11px] text-muted-foreground">
              Metodologia: Método Comparativo Direto de Dados de Mercado (caráter estimativo comercial). Não substitui laudo de avaliação formal ou PTAM conforme ABNT NBR 14653.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
