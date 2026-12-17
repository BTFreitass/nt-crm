"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Layers, MessageCircle, Printer, ShieldCheck, Sparkles } from "lucide-react";
import { formatarData, formatarMoeda, linkWhatsApp } from "@/lib/format";
import {
  calcularSimulacaoPro,
  TIPOS_BEM_CONSORCIO,
  type ParametrosSimulacaoPro,
  type TipoBemConsorcio,
} from "@/modules/consorcios/motor-pro";
import { VisualComparativosPro } from "./VisualComparativosPro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ApresentacaoPublicaSimulacao({
  simulacao,
}: {
  simulacao: {
    nome: string;
    clienteNome: string;
    administradora: string;
    tipoBem: string;
    parametros: ParametrosSimulacaoPro;
    empresa: { nome: string; logoUrl: string | null; corPrimaria: string | null };
    corretor: { nome: string; telefone: string | null; email: string | null };
    criadoEm: string;
  };
}) {
  const [modoVisao, setModoVisao] = useState<"PAGINA_UNICA" | "PASSO_A_PASSO">(simulacao.parametros.modoApresentacao);
  const [slide, setSlide] = useState(0);
  const resultado = calcularSimulacaoPro(simulacao.parametros);

  const estiloMarca =
    simulacao.empresa.corPrimaria && /^#[0-9a-fA-F]{6}$/.test(simulacao.empresa.corPrimaria)
      ? ({ ["--primary" as string]: simulacao.empresa.corPrimaria } as React.CSSProperties)
      : undefined;

  function abrirWhatsApp(msgExtra?: string) {
    const msg =
      msgExtra ??
      `Olá ${simulacao.corretor.nome}! Vi minha simulação de consórcio (${simulacao.administradora} · ${formatarMoeda(resultado.creditoTotal)}) e tenho interesse em avançar!`;
    const url = linkWhatsApp(simulacao.corretor.telefone, msg);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  const slides = [
    { id: "capa", titulo: "Resumo da Proposta" },
    ...(simulacao.parametros.mostrarEducativo ? [{ id: "educativo", titulo: "Como funciona o Consórcio" }] : []),
    { id: "comparativos", titulo: "Comparativos, Tabela & Ofertas" },
  ];

  const blocoResumo = (
    <Card className="border-primary/30">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge variant="outline" className="mb-2">
              {TIPOS_BEM_CONSORCIO[simulacao.tipoBem as TipoBemConsorcio] ?? simulacao.tipoBem} · {simulacao.administradora}
            </Badge>
            <CardTitle className="text-2xl">{simulacao.nome}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Preparada exclusivamente para <strong className="text-foreground">{simulacao.clienteNome}</strong> em{" "}
              {formatarData(simulacao.criadoEm)}
            </p>
          </div>
          <Button type="button" onClick={() => abrirWhatsApp()} className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700">
            <MessageCircle className="size-4" /> Falar com {simulacao.corretor.nome.split(" ")[0]}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="text-xs text-muted-foreground">Crédito Total</p>
          <p className="text-2xl font-extrabold tabular-nums">{formatarMoeda(resultado.creditoTotal)}</p>
        </div>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-xs text-muted-foreground">Parcela Inicial</p>
          <p className="text-2xl font-extrabold text-primary tabular-nums">{formatarMoeda(resultado.parcelaInicial)}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs text-muted-foreground">Crédito Líquido na Mão</p>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {formatarMoeda(resultado.creditoLiquido)}
          </p>
        </div>
        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="text-xs text-muted-foreground">Pós-Contemplação ({resultado.prazoEfetivo}m)</p>
          <p className="text-2xl font-extrabold tabular-nums">{formatarMoeda(resultado.parcelaPosContemplacao)}</p>
        </div>
      </CardContent>
    </Card>
  );

  const blocoEducativo = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="size-5 text-primary" /> Como você chega ao seu crédito
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-4">
        {[
          { n: "1", t: "Sem juros bancários", d: "Você paga apenas taxa administrativa diluída no prazo, economizando dezenas de milhares de reais frente ao financiamento." },
          { n: "2", t: "Sorteio mensal", d: "Todo mês você concorre à contemplação por sorteio pela Loteria Federal desde a primeira parcela paga." },
          { n: "3", t: "Aceleração por Lance", d: "Use lance embutido da própria carta e/ou recurso próprio (ou FGTS para imóveis) para antecipar sua contemplação." },
          { n: "4", t: "Poder de compra à vista", d: "Contemplado, você negocia o bem com poder de compra à vista e ainda pode usar o crédito com segurança fiscalizada pelo Banco Central." },
        ].map((item) => (
          <div key={item.n} className="rounded-xl border bg-muted/20 p-4">
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {item.n}
            </span>
            <h3 className="mt-2 text-sm font-semibold">{item.t}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{item.d}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-muted/30 pb-12" style={estiloMarca}>
      <header className="no-print sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            {simulacao.empresa.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={simulacao.empresa.logoUrl} alt={simulacao.empresa.nome} className="h-8 max-w-32 object-contain" />
            ) : (
              <span className="font-bold text-primary">{simulacao.empresa.nome}</span>
            )}
            <Badge variant="secondary" className="hidden sm:inline-flex">
              <ShieldCheck className="mr-1 size-3" /> Proposta Oficial
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setModoVisao((m) => (m === "PASSO_A_PASSO" ? "PAGINA_UNICA" : "PASSO_A_PASSO"))}
            >
              <Layers className="size-3.5" /> {modoVisao === "PASSO_A_PASSO" ? "Página única" : "Modo slides"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="size-3.5" /> PDF / Imprimir
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 pt-6">
        {modoVisao === "PASSO_A_PASSO" ? (
          <>
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
              <div className="flex flex-wrap gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlide(idx)}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      slide === idx ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {idx + 1}. {s.titulo}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <Button type="button" size="sm" variant="outline" disabled={slide <= 0} onClick={() => setSlide((s) => Math.max(0, s - 1))}>
                  <ChevronLeft className="size-4" /> Anterior
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={slide >= slides.length - 1}
                  onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
                >
                  Próximo <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
            {slides[slide]?.id === "capa" && blocoResumo}
            {slides[slide]?.id === "educativo" && blocoEducativo}
            {slides[slide]?.id === "comparativos" && (
              <VisualComparativosPro
                parametros={simulacao.parametros}
                resultado={resultado}
                onEscolherOferta={(nivel, cred, parc) =>
                  abrirWhatsApp(
                    `Olá ${simulacao.corretor.nome}! Gostei da opção *${nivel}* (${formatarMoeda(cred)} · parcela ${formatarMoeda(parc)}) na simulação "${simulacao.nome}". Vamos avançar?`,
                  )
                }
              />
            )}
          </>
        ) : (
          <>
            {blocoResumo}
            {simulacao.parametros.mostrarEducativo && blocoEducativo}
            <VisualComparativosPro
              parametros={simulacao.parametros}
              resultado={resultado}
              onEscolherOferta={(nivel, cred, parc) =>
                abrirWhatsApp(
                  `Olá ${simulacao.corretor.nome}! Gostei da opção *${nivel}* (${formatarMoeda(cred)} · parcela ${formatarMoeda(parc)}) na simulação "${simulacao.nome}". Vamos avançar?`,
                )
              }
            />
          </>
        )}

        <footer className="rounded-xl border bg-background p-4 text-center text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            Consultor responsável: {simulacao.corretor.nome}
            {simulacao.corretor.email ? ` · ${simulacao.corretor.email}` : ""}
          </p>
          <p className="mt-1">
            Valores estimados para fins de simulação financeira. Sujeitos à confirmação de grupo, assembleia e regras da administradora.
          </p>
        </footer>
      </main>
    </div>
  );
}
