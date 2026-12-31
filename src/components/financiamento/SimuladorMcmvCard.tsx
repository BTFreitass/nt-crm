"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Calculator,
  Check,
  Copy,
  Eye,
  ExternalLink,
  Loader2,
  MessageCircle,
  Printer,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { imprimirPropostaCaixaPdf } from "@/lib/pdf-proposta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  criarSimulacaoFinanciamentoAction,
  listarSimulacoesFinanciamentoAction,
} from "@/app/actions/financiamento";
import { AVISO_SIMULACAO_FINANCIAMENTO, calcularSimulacaoMcmv } from "@/modules/financiamento/motor-mcmv";
import type { SimulacaoFinanciamentoResumo } from "@/modules/financiamento/financiamento.service";
import type { Perfil } from "@/generated/prisma/enums";
import { formatarDataHora, formatarMoeda } from "@/lib/format";

type Props = {
  perfil: Perfil;
  leadId?: string | null;
  preCadastroId?: string | null;
  clienteNome: string;
  clienteTelefone?: string | null;
  empreendimentoNome?: string | null;
  valorImovelInicial?: number | null;
  rendaInicial?: number | null;
  entradaInicial?: number | null;
  fgtsInicial?: number | null;
  cotistaFgtsInicial?: boolean;
};

function limparTelefone(tel?: string | null): string | null {
  if (!tel) return null;
  const dig = tel.replace(/\D/g, "");
  if (dig.length < 10) return null;
  return dig.startsWith("55") ? dig : `55${dig}`;
}

export function SimuladorMcmvCard({
  perfil,
  leadId,
  preCadastroId,
  clienteNome,
  clienteTelefone,
  empreendimentoNome,
  valorImovelInicial,
  rendaInicial,
  entradaInicial,
  fgtsInicial,
  cotistaFgtsInicial = false,
}: Props) {
  const [valorImovel, setValorImovel] = useState<string>(
    valorImovelInicial && valorImovelInicial > 0 ? String(valorImovelInicial) : "240000",
  );
  const [rendaFamiliar, setRendaFamiliar] = useState<string>(
    rendaInicial && rendaInicial > 0 ? String(rendaInicial) : "3800",
  );
  const [entrada, setEntrada] = useState<string>(entradaInicial ? String(entradaInicial) : "15000");
  const [fgts, setFgts] = useState<string>(fgtsInicial ? String(fgtsInicial) : "0");
  const [prazoMeses, setPrazoMeses] = useState<string>("420");
  const [cotistaFgts, setCotistaFgts] = useState<boolean>(cotistaFgtsInicial);
  const [subsidioManual, setSubsidioManual] = useState<string>("");
  const [taxaManual, setTaxaManual] = useState<string>("");

  // Parcelamento da entrada com a construtora (Sinal + Mensais + Intermediárias + Chaves)
  const [sinalAto, setSinalAto] = useState<string>("2000");
  const [qtdMensaisEntrada, setQtdMensaisEntrada] = useState<string>("24");
  const [qtdIntermediarias, setQtdIntermediarias] = useState<string>("0");
  const [valorIntermediaria, setValorIntermediaria] = useState<string>("0");
  const [valorChaves, setValorChaves] = useState<string>("0");

  const [historico, setHistorico] = useState<SimulacaoFinanciamentoResumo[]>([]);
  const [salvando, startSalvando] = useTransition();
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    void listarSimulacoesFinanciamentoAction(perfil, { leadId, preCadastroId }).then((res) => {
      if (!cancelado && res.ok) setHistorico(res.data);
    });
    return () => {
      cancelado = true;
    };
  }, [perfil, leadId, preCadastroId]);

  const resultado = useMemo(() => {
    return calcularSimulacaoMcmv({
      valorImovel: Number(valorImovel) || 0,
      rendaFamiliar: Number(rendaFamiliar) || 0,
      entrada: Number(entrada) || 0,
      fgts: Number(fgts) || 0,
      prazoMeses: Number(prazoMeses) || 420,
      cotistaFgts,
      subsidioManual: subsidioManual.trim() === "" ? null : Number(subsidioManual),
      taxaJurosManual: taxaManual.trim() === "" ? null : Number(taxaManual),
    });
  }, [valorImovel, rendaFamiliar, entrada, fgts, prazoMeses, cotistaFgts, subsidioManual, taxaManual]);

  const planoEntrada = useMemo(() => {
    const totalEntrada = Math.max(0, Number(entrada) || 0);
    const sinal = Math.max(0, Number(sinalAto) || 0);
    const nInter = Math.max(0, Math.round(Number(qtdIntermediarias) || 0));
    const vInter = Math.max(0, Number(valorIntermediaria) || 0);
    const totalInter = nInter * vInter;
    const chaves = Math.max(0, Number(valorChaves) || 0);
    const somaFixos = sinal + totalInter + chaves;
    const excedente = somaFixos - totalEntrada;
    const saldoMensais = Math.max(0, totalEntrada - somaFixos);
    const nMensais = saldoMensais > 0 ? Math.max(1, Math.round(Number(qtdMensaisEntrada) || 1)) : 0;
    const valorMensal = nMensais > 0 ? saldoMensais / nMensais : 0;
    const erroSoma =
      totalEntrada > 0 && excedente > 0.5
        ? `A soma de Sinal + Intermediárias + Chaves (${formatarMoeda(somaFixos)}) excede a Entrada (${formatarMoeda(totalEntrada)}) em ${formatarMoeda(excedente)}.`
        : null;
    return { totalEntrada, sinal, nMensais, valorMensal, saldoMensais, nInter, vInter, chaves, erroSoma };
  }, [entrada, sinalAto, qtdMensaisEntrada, qtdIntermediarias, valorIntermediaria, valorChaves]);

  function montarUrl(token: string) {
    if (typeof window === "undefined") return `/proposta-financiamento/${token}`;
    return `${window.location.origin}/proposta-financiamento/${token}`;
  }

  function copiarLink(sim: SimulacaoFinanciamentoResumo) {
    const url = montarUrl(sim.tokenPublico);
    void navigator.clipboard.writeText(url);
    setCopiadoId(sim.id);
    toast.success("Link da simulação copiado!");
    window.setTimeout(() => setCopiadoId(null), 2000);
  }

  function abrirWhatsApp(sim: SimulacaoFinanciamentoResumo) {
    const url = montarUrl(sim.tokenPublico);
    const primeiroNome = sim.clienteNome.split(" ")[0] || "Cliente";
    const texto = [
      `Olá, ${primeiroNome}! 😊`,
      `Preparei uma *simulação de financiamento (${sim.faixaMcmv})* para você${sim.empreendimentoNome ? ` no *${sim.empreendimentoNome}*` : ""}:`,
      "",
      `🏠 Imóvel: *${formatarMoeda(sim.valorImovel)}*`,
      sim.subsidio > 0 ? `🎁 Subsídio estimado: *${formatarMoeda(sim.subsidio)}*` : null,
      `💰 Financiado: *${formatarMoeda(sim.valorFinanciado)}* em ${sim.prazoMeses} meses`,
      `📉 1ª parcela SAC: *~${formatarMoeda(sim.primeiraParcelaSac)}/mês*`,
      `📊 Parcela PRICE: *~${formatarMoeda(sim.parcelaPrice)}/mês*`,
      planoEntrada.totalEntrada > 0
        ? `🏗️ Entrada (${formatarMoeda(planoEntrada.totalEntrada)}): Sinal ${formatarMoeda(planoEntrada.sinal)}${planoEntrada.nMensais > 0 ? ` + ${planoEntrada.nMensais}x de ${formatarMoeda(planoEntrada.valorMensal)}` : ""}${planoEntrada.nInter > 0 ? ` + ${planoEntrada.nInter}x intermed. de ${formatarMoeda(planoEntrada.vInter)}` : ""}${planoEntrada.chaves > 0 ? ` + Chaves ${formatarMoeda(planoEntrada.chaves)}` : ""}`
        : null,
      ...resultado.dicas.map((d) => `⚠️ ${d}`),
      "",
      `👉 Veja todos os detalhes aqui: ${url}`,
      "",
      `_${AVISO_SIMULACAO_FINANCIAMENTO}_`,
    ]
      .filter((l): l is string => l !== null)
      .join("\n");

    const tel = limparTelefone(sim.clienteTelefone ?? clienteTelefone);
    const waUrl = tel
      ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  function salvarEGerarLink(enviarWhatsApp: boolean) {
    if (planoEntrada.erroSoma) {
      toast.error(planoEntrada.erroSoma);
      return;
    }
    startSalvando(async () => {
      const res = await criarSimulacaoFinanciamentoAction(perfil, {
        leadId,
        preCadastroId,
        clienteNome,
        clienteTelefone,
        empreendimentoNome,
        entradaCalculo: {
          valorImovel: Number(valorImovel) || 0,
          rendaFamiliar: Number(rendaFamiliar) || 0,
          entrada: Number(entrada) || 0,
          fgts: Number(fgts) || 0,
          prazoMeses: Number(prazoMeses) || 420,
          cotistaFgts,
          subsidioManual: subsidioManual.trim() === "" ? null : Number(subsidioManual),
          taxaJurosManual: taxaManual.trim() === "" ? null : Number(taxaManual),
        },
        planoEntrada:
          planoEntrada.totalEntrada > 0
            ? {
                sinal: planoEntrada.sinal,
                qtdMensais: planoEntrada.nMensais,
                valorMensal: planoEntrada.valorMensal,
                qtdIntermediarias: planoEntrada.nInter,
                valorIntermediaria: planoEntrada.vInter,
                chaves: planoEntrada.chaves,
              }
            : null,
      });
      if (!res.ok) {
        toast.error(res.erro);
        return;
      }
      setHistorico((prev) => [res.data, ...prev]);
      if (enviarWhatsApp) {
        abrirWhatsApp(res.data);
        toast.success("Simulação salva e aberta no WhatsApp! Você será avisado no sino quando o cliente abrir.");
      } else {
        copiarLink(res.data);
        toast.success("Link público gerado e copiado! Você receberá notificação quando o cliente abrir.");
      }
    });
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Calculator className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Simulador MCMV / Caixa</h3>
            <p className="text-xs text-muted-foreground">
              Calcule SAC × PRICE, subsídio estimado e envie link rastreado para o cliente.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
          <Sparkles className="mr-1 size-3" /> {resultado.faixaMcmv} · {resultado.taxaJurosAa.toFixed(2)}% a.a.
        </Badge>
      </div>

      {/* Inputs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">Valor do imóvel (R$)</Label>
          <Input type="number" step="1000" value={valorImovel} onChange={(e) => setValorImovel(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Renda familiar bruta (R$)</Label>
          <Input type="number" step="100" value={rendaFamiliar} onChange={(e) => setRendaFamiliar(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Entrada / Recursos próprios (R$)</Label>
          <Input type="number" step="500" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">FGTS disponível (R$)</Label>
          <Input type="number" step="500" value={fgts} onChange={(e) => setFgts(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Prazo (meses)</Label>
          <Input type="number" min={12} max={420} value={prazoMeses} onChange={(e) => setPrazoMeses(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Subsídio manual (opcional)</Label>
          <Input
            type="number"
            placeholder={`Auto: ${formatarMoeda(resultado.subsidio)}`}
            value={subsidioManual}
            onChange={(e) => setSubsidioManual(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Taxa juros a.a. % (opcional)</Label>
          <Input
            type="number"
            step="0.05"
            placeholder={`Auto: ${resultado.taxaJurosAa}%`}
            value={taxaManual}
            onChange={(e) => setTaxaManual(e.target.value)}
          />
        </div>
        <div className="flex items-end pb-1">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={cotistaFgts}
              onChange={(e) => setCotistaFgts(e.target.checked)}
              className="size-4 accent-primary"
            />
            3+ anos CLT (Cotista FGTS -0,5%)
          </label>
        </div>
      </div>

      {/* Resultado resumido */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-[11px] text-muted-foreground">Valor financiado ({resultado.percentualFinanciado.toFixed(0)}%)</p>
          <p className="mt-0.5 text-base font-bold tabular-nums">{formatarMoeda(resultado.valorFinanciado)}</p>
          {resultado.subsidio > 0 && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              Subsídio est.: {formatarMoeda(resultado.subsidio)}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
          <p className="text-[11px] text-muted-foreground">1ª Parcela SAC (decrescente)</p>
          <p className="mt-0.5 text-base font-bold text-primary tabular-nums">
            {formatarMoeda(resultado.primeiraParcelaSac)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Última: {formatarMoeda(resultado.ultimaParcelaSac)} · {resultado.comprometimentoSacPct.toFixed(1)}% renda
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-[11px] text-muted-foreground">Parcela PRICE (fixa)</p>
          <p className="mt-0.5 text-base font-bold tabular-nums">{formatarMoeda(resultado.parcelaPrice)}</p>
          <p className="text-[11px] text-muted-foreground">
            {resultado.comprometimentoPricePct.toFixed(1)}% da renda familiar
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-[11px] text-muted-foreground">Enquadramento de renda (30%)</p>
          <p
            className={`mt-0.5 text-sm font-bold ${
              resultado.statusRenda === "OK"
                ? "text-emerald-600 dark:text-emerald-400"
                : resultado.statusRenda === "LIMITE"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-destructive"
            }`}
          >
            {resultado.statusRenda === "OK"
              ? "Dentro do limite (SAC e PRICE)"
              : resultado.statusRenda === "LIMITE"
                ? "Cabe na tabela PRICE"
                : "Acima de 30% da renda"}
          </p>
          <p className="text-[11px] text-muted-foreground">Prazo: {resultado.prazoMeses} meses</p>
        </div>
      </div>

      {resultado.dicas.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {resultado.dicas.map((d, i) => (
            <p key={i}>• {d}</p>
          ))}
        </div>
      )}

      {/* Parcelamento da Entrada (Construtora) */}
      <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold">Parcelamento da Entrada com a Construtora (Sinal + Mensais + Balão + Chaves)</p>
          <span className="text-xs font-semibold text-primary">
            {planoEntrada.nMensais}x de {formatarMoeda(planoEntrada.valorMensal)}/mês
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label className="text-[11px]">Sinal / Ato (R$)</Label>
            <Input type="number" step="500" value={sinalAto} onChange={(e) => setSinalAto(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Qtd. Mensais</Label>
            <Input type="number" min={1} max={120} value={qtdMensaisEntrada} onChange={(e) => setQtdMensaisEntrada(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Qtd. Intermediárias</Label>
            <Input type="number" min={0} max={20} value={qtdIntermediarias} onChange={(e) => setQtdIntermediarias(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Valor cada Intermed. (R$)</Label>
            <Input type="number" step="500" value={valorIntermediaria} onChange={(e) => setValorIntermediaria(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Parcela Chaves (R$)</Label>
            <Input type="number" step="500" value={valorChaves} onChange={(e) => setValorChaves(e.target.value)} className="h-8 text-xs" />
          </div>
        </div>
        {planoEntrada.erroSoma && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive">
            {planoEntrada.erroSoma}
          </p>
        )}
      </div>

      {/* Ações */}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={salvando} onClick={() => salvarEGerarLink(true)} className="bg-emerald-600 text-white hover:bg-emerald-700">
          {salvando ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <MessageCircle className="mr-1.5 size-3.5" />}
          Enviar proposta no WhatsApp
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={salvando} onClick={() => salvarEGerarLink(false)}>
          <Copy className="mr-1.5 size-3.5" />
          Gerar e copiar link público
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const ok = imprimirPropostaCaixaPdf({
              clienteNome,
              empreendimentoNome,
              faixaMcmv: resultado.faixaMcmv,
              taxaJurosAa: resultado.taxaJurosAa,
              valorImovel: Number(valorImovel) || 0,
              entrada: resultado.entrada,
              fgts: resultado.fgts,
              subsidio: resultado.subsidio,
              valorFinanciado: resultado.valorFinanciado,
              prazoMeses: resultado.prazoMeses,
              primeiraParcelaSac: resultado.primeiraParcelaSac,
              ultimaParcelaSac: resultado.ultimaParcelaSac,
              parcelaPrice: resultado.parcelaPrice,
              dicas: resultado.dicas,
              planoEntrada:
                planoEntrada.totalEntrada > 0 && !planoEntrada.erroSoma
                  ? {
                      sinal: planoEntrada.sinal,
                      qtdMensais: planoEntrada.nMensais,
                      valorMensal: planoEntrada.valorMensal,
                      qtdIntermediarias: planoEntrada.nInter,
                      valorIntermediaria: planoEntrada.vInter,
                      chaves: planoEntrada.chaves,
                    }
                  : null,
            });
            if (!ok) toast.error("Permita pop-ups no navegador para gerar o PDF.");
          }}
        >
          <Printer className="mr-1.5 size-3.5" />
          Baixar PDF timbrado
        </Button>
      </div>

      {/* Histórico de links com rastreio */}
      {historico.length > 0 && (
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs font-semibold text-muted-foreground">
            Simulações enviadas para este cliente ({historico.length})
          </p>
          <div className="space-y-1.5">
            {historico.map((sim) => (
              <div
                key={sim.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {sim.faixaMcmv} · Imóvel {formatarMoeda(sim.valorImovel)} · SAC {formatarMoeda(sim.primeiraParcelaSac)} / PRICE{" "}
                    {formatarMoeda(sim.parcelaPrice)}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>Criada em {formatarDataHora(sim.criadoEm)}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        sim.visualizacoes > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                      }`}
                    >
                      <Eye className="size-3" />
                      {sim.visualizacoes === 0
                        ? "Ainda não aberta"
                        : `${sim.visualizacoes} abertura${sim.visualizacoes === 1 ? "" : "s"}${
                            sim.ultimaVisualizacaoEm ? ` · último acesso ${formatarDataHora(sim.ultimaVisualizacaoEm)}` : ""
                          }`}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => copiarLink(sim)}>
                    {copiadoId === sim.id ? <Check className="mr-1 size-3 text-emerald-600" /> : <Copy className="mr-1 size-3" />}
                    Copiar
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-emerald-700" onClick={() => abrirWhatsApp(sim)}>
                    <MessageCircle className="mr-1 size-3" /> WhatsApp
                  </Button>
                  <a
                    href={`/proposta-financiamento/${sim.tokenPublico}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ExternalLink className="size-3" /> Abrir
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
