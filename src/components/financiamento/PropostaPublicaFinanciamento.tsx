"use client";

import { useState } from "react";
import { Building2, Calculator, CheckCircle2, MessageCircle, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/format";
import { AVISO_SIMULACAO_FINANCIAMENTO, type PlanoEntradaMcmv } from "@/modules/financiamento/motor-mcmv";

type Props = {
  sim: {
    clienteNome: string;
    empreendimentoNome: string | null;
    valorImovel: number;
    rendaFamiliar: number;
    entrada: number;
    fgts: number;
    subsidio: number;
    valorFinanciado: number;
    prazoMeses: number;
    taxaJurosAa: number;
    faixaMcmv: string;
    primeiraParcelaSac: number;
    parcelaPrice: number;
    planoEntrada?: PlanoEntradaMcmv | null;
    empresaNome: string;
    empresaCor: string | null;
    corretorNome: string;
    corretorTelefone: string | null;
    criadoEm: string;
  };
};

export function PropostaPublicaFinanciamento({ sim }: Props) {
  const [tabela, setTabela] = useState<"SAC" | "PRICE">("SAC");
  const pctFinanciado = sim.valorImovel > 0 ? (sim.valorFinanciado / sim.valorImovel) * 100 : 0;
  const pctRendaSac = sim.rendaFamiliar > 0 ? (sim.primeiraParcelaSac / sim.rendaFamiliar) * 100 : 0;
  const pctRendaPrice = sim.rendaFamiliar > 0 ? (sim.parcelaPrice / sim.rendaFamiliar) * 100 : 0;
  const alertasEnquadramento: string[] = [];
  if (pctFinanciado > 80.1) {
    alertasEnquadramento.push(
      `O valor financiado representa ${pctFinanciado.toFixed(1)}% do imóvel (cota usual Caixa até 80%). Pode ser necessário reforçar entrada/FGTS.`,
    );
  }
  if (sim.rendaFamiliar > 0 && Math.min(pctRendaSac, pctRendaPrice) > 30.5) {
    alertasEnquadramento.push(
      `A menor parcela estimada compromete ${Math.min(pctRendaSac, pctRendaPrice).toFixed(1)}% da renda familiar informada (limite usual de 30%).`,
    );
  }

  const telCorretor = sim.corretorTelefone?.replace(/\D/g, "") ?? "";
  const waHref =
    telCorretor.length >= 10
      ? `https://wa.me/${telCorretor.startsWith("55") ? telCorretor : `55${telCorretor}`}?text=${encodeURIComponent(
          `Olá ${sim.corretorNome}! Vi minha simulação de financiamento (${sim.faixaMcmv}) e quero seguir com a aprovação.`,
        )}`
      : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 px-4 py-8 text-slate-900 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Cabeçalho */}
        <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div className="px-6 py-5 text-white" style={{ backgroundColor: sim.empresaCor || "#dc2626" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="size-5" />
                <span className="text-sm font-semibold tracking-wide uppercase">{sim.empresaNome}</span>
              </div>
              <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
                {sim.faixaMcmv}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold">Proposta de Financiamento</h1>
            <p className="mt-1 text-sm text-white/90">
              Preparada especialmente para <strong>{sim.clienteNome}</strong>
              {sim.empreendimentoNome ? ` · ${sim.empreendimentoNome}` : ""}
            </p>
          </div>

          <div className="space-y-5 p-6">
            {/* Alternador SAC x PRICE */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 p-1 print:hidden">
              <button
                type="button"
                onClick={() => setTabela("SAC")}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  tabela === "SAC" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tabela SAC (Parcelas decrescentes)
              </button>
              <button
                type="button"
                onClick={() => setTabela("PRICE")}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                  tabela === "PRICE" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tabela PRICE (Parcelas fixas)
              </button>
            </div>

            {/* Destaque parcela */}
            <div className="rounded-xl border-2 border-slate-900/10 bg-slate-50 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {tabela === "SAC" ? "1ª Parcela Estimada (SAC)" : "Parcela Mensal Estimada (PRICE)"}
              </p>
              <p className="mt-1 text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {formatarMoeda(tabela === "SAC" ? sim.primeiraParcelaSac : sim.parcelaPrice)}
                <span className="text-base font-medium text-slate-500">/mês</span>
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                Prazo de <strong>{sim.prazoMeses} meses</strong> ({Math.round(sim.prazoMeses / 12)} anos) · Taxa estimada{" "}
                <strong>{sim.taxaJurosAa.toFixed(2)}% a.a.</strong>
              </p>
            </div>

            {/* Composição financeira */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3.5">
                <p className="text-xs text-slate-500">Valor do imóvel</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums">{formatarMoeda(sim.valorImovel)}</p>
              </div>
              <div className="rounded-xl border p-3.5">
                <p className="text-xs text-slate-500">Valor financiado</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums">{formatarMoeda(sim.valorFinanciado)}</p>
              </div>
              {sim.subsidio > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                  <p className="text-xs font-medium text-emerald-700">Subsídio estimado MCMV</p>
                  <p className="mt-0.5 text-lg font-bold text-emerald-800 tabular-nums">
                    {formatarMoeda(sim.subsidio)}
                  </p>
                </div>
              )}
              <div className="rounded-xl border p-3.5">
                <p className="text-xs text-slate-500">Entrada + FGTS</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums">
                  {formatarMoeda(sim.entrada + sim.fgts)}
                </p>
                {sim.fgts > 0 && (
                  <p className="text-[11px] text-slate-500">
                    Entrada {formatarMoeda(sim.entrada)} · FGTS {formatarMoeda(sim.fgts)}
                  </p>
                )}
              </div>
            </div>

            {sim.planoEntrada && (
              <div className="rounded-xl border bg-slate-50 p-4 text-xs">
                <p className="font-semibold text-slate-800">Plano de Parcelamento da Entrada (Construtora)</p>
                <p className="mt-1 text-slate-700">
                  Sinal / Ato: <strong>{formatarMoeda(sim.planoEntrada.sinal)}</strong>
                  {sim.planoEntrada.qtdMensais > 0 && (
                    <>
                      {" · "}
                      <strong>{sim.planoEntrada.qtdMensais}x</strong> mensais de{" "}
                      <strong>{formatarMoeda(sim.planoEntrada.valorMensal)}</strong>
                    </>
                  )}
                  {sim.planoEntrada.qtdIntermediarias > 0 && (
                    <>
                      {" · "}
                      <strong>{sim.planoEntrada.qtdIntermediarias}x</strong> intermediárias de{" "}
                      <strong>{formatarMoeda(sim.planoEntrada.valorIntermediaria)}</strong>
                    </>
                  )}
                  {sim.planoEntrada.chaves > 0 && (
                    <>
                      {" · "}Chaves: <strong>{formatarMoeda(sim.planoEntrada.chaves)}</strong>
                    </>
                  )}
                </p>
              </div>
            )}

            {alertasEnquadramento.length > 0 && (
              <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">Observações de enquadramento</p>
                {alertasEnquadramento.map((al, idx) => (
                  <p key={idx}>• {al}</p>
                ))}
              </div>
            )}

            {/* Comparativo resumido SAC x PRICE */}
            <div className="rounded-xl border bg-slate-50/70 p-4 text-xs">
              <p className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800">
                <Calculator className="size-3.5" /> Comparativo rápido
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-white p-2.5 shadow-2xs">
                  <p className="font-semibold">Tabela SAC</p>
                  <p className="text-slate-600">1ª parcela: {formatarMoeda(sim.primeiraParcelaSac)}</p>
                  <p className="text-[11px] text-slate-500">Parcelas diminuem todo mês e pagam menos juros no total.</p>
                </div>
                <div className="rounded-lg bg-white p-2.5 shadow-2xs">
                  <p className="font-semibold">Tabela PRICE</p>
                  <p className="text-slate-600">Parcela fixa: {formatarMoeda(sim.parcelaPrice)}</p>
                  <p className="text-[11px] text-slate-500">Começa menor e facilita a aprovação na renda mensal.</p>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="size-4" />
                  Falar com {sim.corretorNome.split(" ")[0]} no WhatsApp
                </a>
              )}
              <Button type="button" variant="outline" onClick={() => window.print()} className="h-11 rounded-xl">
                <Printer className="mr-1.5 size-4" /> Salvar PDF / Imprimir
              </Button>
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <p>{AVISO_SIMULACAO_FINANCIAMENTO}</p>
            </div>
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 print:hidden">
          <CheckCircle2 className="size-3.5 text-emerald-600" />
          Atendimento por <strong>{sim.corretorNome}</strong> · {sim.empresaNome}
        </p>
      </div>
    </div>
  );
}
