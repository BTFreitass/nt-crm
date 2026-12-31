"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  MessageCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { salvarSimulacaoConsorcioAction } from "@/app/actions/consorcio-pro";
import { salvarTemplateApresentacaoAction } from "@/app/actions/consorcio-extras";
import { formatarMoeda, linkWhatsApp } from "@/lib/format";
import { imprimirPropostaConsorcioPdf } from "@/lib/pdf-proposta";
import { Printer } from "lucide-react";
import type { ModoAdesao } from "@/modules/consorcios/calculadora-consorcio";
import {
  ADMINISTRADORAS_CONSORCIO,
  AVISO_SIMULACAO_CONSORCIO,
  calcularSimulacaoPro,
  KPIS_CREDIBILIDADE_PADRAO,
  PARAMETROS_PRO_PADRAO,
  TIPOS_BEM_CONSORCIO,
  type EstrategiaPosLance,
  type KpiCredibilidadeInput,
  type ModoSimulacao,
  type ParametrosSimulacaoPro,
  type SlideExtraApresentacao,
  type TipoBemConsorcio,
  type TipoContemplacao,
} from "@/modules/consorcios/motor-pro";
import type { GrupoSalvo } from "./GerenciadorGruposConsorcio";
import { VisualComparativosPro } from "./VisualComparativosPro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function SimuladorConsorcioPro({
  perfil,
  base,
  leads,
  grupos,
  inicial,
}: {
  perfil: Perfil;
  base: string;
  leads: Array<{ id: string; nome: string; telefone: string | null; email: string | null }>;
  grupos: GrupoSalvo[];
  inicial?: {
    id?: string;
    tokenPublico?: string;
    nome?: string;
    clienteNome?: string;
    clienteTelefone?: string | null;
    clienteEmail?: string | null;
    leadId?: string | null;
    status?: string;
    parametros?: ParametrosSimulacaoPro;
  };
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [simId, setSimId] = useState<string | null>(inicial?.id ?? null);
  const [tokenSalvo, setTokenSalvo] = useState<string | null>(inicial?.tokenPublico ?? null);
  const [nome, setNome] = useState(inicial?.nome ?? "Proposta de Consórcio Imobiliário");
  const [leadId, setLeadId] = useState(inicial?.leadId ?? "");
  const [clienteNome, setClienteNome] = useState(inicial?.clienteNome ?? "");
  const [clienteTelefone, setClienteTelefone] = useState(inicial?.clienteTelefone ?? "");
  const [clienteEmail, setClienteEmail] = useState(inicial?.clienteEmail ?? "");
  const [p, setP] = useState<ParametrosSimulacaoPro>(inicial?.parametros ?? PARAMETROS_PRO_PADRAO);

  const { resultado, erroCalculo } = useMemo(() => {
    try {
      return { resultado: calcularSimulacaoPro(p), erroCalculo: null as string | null };
    } catch (e) {
      return {
        resultado: calcularSimulacaoPro(PARAMETROS_PRO_PADRAO),
        erroCalculo: e instanceof Error ? e.message : "Parâmetros inválidos para simulação.",
      };
    }
  }, [p]);

  function setCampo<K extends keyof ParametrosSimulacaoPro>(chave: K, valor: ParametrosSimulacaoPro[K]) {
    setP((prev) => ({ ...prev, [chave]: valor }));
  }

  function selecionarLead(id: string) {
    setLeadId(id);
    const achado = leads.find((l) => l.id === id);
    if (achado) {
      setClienteNome(achado.nome);
      setClienteTelefone(achado.telefone ?? "");
      setClienteEmail(achado.email ?? "");
      if (!inicial?.id) setNome(`Consórcio · ${achado.nome}`);
    }
  }

  function aplicarAdministradora(nomeAdm: string) {
    const preset = ADMINISTRADORAS_CONSORCIO.find((a) => a.nome === nomeAdm);
    setP((prev) => ({
      ...prev,
      administradora: nomeAdm,
      ...(preset
        ? {
            tipoBem: preset.tipoBemPadrao,
            taxaAdmPct: preset.taxaAdm,
            fundoReservaPct: preset.fundoReserva,
            taxaAdesaoPct: preset.adesao,
            seguroMensalPct: preset.seguro,
            redutorParcelaPct: preset.redutor,
            lanceEmbutidoPct: preset.embutidoMax,
            prazoMeses: preset.prazoPadrao,
          }
        : {}),
    }));
  }

  function aplicarGrupoSalvo(idGrupo: string) {
    const g = grupos.find((x) => x.id === idGrupo);
    if (!g) return;
    setP((prev) => ({
      ...prev,
      modo: "NOVO",
      administradora: g.administradora,
      tipoBem: (g.tipoBem as TipoBemConsorcio) || "IMOVEL",
      valorCredito: g.valorCredito,
      prazoMeses: g.prazoMeses,
      taxaAdmPct: g.taxaAdmPct,
      taxaAdesaoPct: g.taxaAdesaoPct,
      fundoReservaPct: g.fundoReservaPct,
      seguroMensalPct: g.seguroMensalPct,
      redutorParcelaPct: g.redutorParcelaPct,
      lanceEmbutidoPct: g.embutidoMaxPct,
      assembleiasRealizadas: g.assembleiasRealizadas,
    }));
    toast.success(`Parâmetros do grupo ${g.codigoGrupo} (${g.administradora}) carregados!`);
  }

  function salvar(statusDestino = "EM_ANALISE") {
    if (erroCalculo) {
      toast.error(erroCalculo);
      return;
    }
    if (!clienteNome.trim()) {
      toast.error("Informe o nome do cliente (ou selecione um lead) antes de salvar.");
      return;
    }
    startTransition(async () => {
      const r = await salvarSimulacaoConsorcioAction(perfil, {
        id: simId,
        nome: nome.trim() || `Consórcio · ${clienteNome.trim()}`,
        clienteNome: clienteNome.trim(),
        clienteTelefone: clienteTelefone.trim() || null,
        clienteEmail: clienteEmail.trim() || null,
        leadId: leadId || null,
        status: statusDestino,
        parametros: p,
      });
      if (!r.ok) return void toast.error(r.erro);
      setSimId(r.data.id);
      setTokenSalvo(r.data.tokenPublico);
      toast.success("Simulação salva! O link interativo para o cliente já está pronto.");
      router.refresh();
    });
  }

  function urlPublica(token: string) {
    if (typeof window === "undefined") return `/simulacao/${token}`;
    return `${window.location.origin}/simulacao/${token}`;
  }

  async function copiarLink() {
    if (!tokenSalvo) return;
    try {
      await navigator.clipboard.writeText(urlPublica(tokenSalvo));
      toast.success("Link da apresentação copiado!");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  const waLink =
    tokenSalvo && clienteTelefone
      ? linkWhatsApp(
          clienteTelefone,
          `Olá ${clienteNome.split(" ")[0]}! Preparei sua apresentação interativa de consórcio (${p.administradora} · ${formatarMoeda(resultado.creditoTotal)}). Acesse aqui: ${urlPublica(tokenSalvo)}\n\n_${AVISO_SIMULACAO_CONSORCIO}_`,
        )
      : null;

  return (
    <div className="grid gap-5">
      {/* Cabeçalho + barra de KPIs ao vivo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Calculator className="size-6 text-primary" /> Simulador Pro de Consórcio
          </h1>
          <p className="text-sm text-muted-foreground">
            3 modos de operação, comparativos financeiros completos, tabela mês a mês e link interativo com rastreio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/simulacoes`}>Minhas Simulações</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={Boolean(erroCalculo)}
            onClick={() => {
              if (erroCalculo) return void toast.error(erroCalculo);
              const ok = imprimirPropostaConsorcioPdf({
                clienteNome: clienteNome || "Cliente",
                administradora: p.administradora,
                categoria: nome || "Consórcio",
                valorCarta: resultado.creditoTotal,
                creditoLiquido: resultado.creditoLiquido,
                prazoMeses: resultado.prazoEfetivo,
                parcelaInicial: resultado.parcelaInicial,
                parcelaPosContemplacao: resultado.parcelaPosContemplacao,
                modoAdesao: resultado.modoAdesao,
                adesaoValor: resultado.adesaoValor,
                parcelaDiluida12: resultado.parcelaDiluida12,
                parcelaBaseReduzida: resultado.parcelaBaseReduzida,
                lanceTotal: resultado.lanceTotalValor,
                desembolsoInicial: resultado.desembolsoInicial,
                taxaAdmPct: resultado.taxaTotalPct,
                avisos: resultado.avisos,
              });
              if (!ok) toast.error("Permita pop-ups no navegador para gerar o PDF.");
            }}
          >
            <Printer className="size-3.5" /> Baixar PDF timbrado
          </Button>
          <Button type="button" disabled={pendente} onClick={() => salvar("EM_ANALISE")} className="gap-1.5">
            {pendente ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {simId ? "Atualizar Simulação" : "Salvar & Gerar Link"}
          </Button>
        </div>
      </div>

      {/* Alertas de validação ou saldo residual */}
      {erroCalculo && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          {erroCalculo}
        </div>
      )}
      {!erroCalculo && resultado.avisos.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {resultado.avisos.map((av, idx) => (
            <p key={idx}>• {av}</p>
          ))}
        </div>
      )}

      {/* Preview em tempo real (sticky no desktop) */}
      <div className="sticky top-14 z-20 grid gap-2 rounded-xl border border-primary/30 bg-background/95 p-3 shadow-sm backdrop-blur sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <span className="block text-[10px] font-medium uppercase text-muted-foreground">Crédito Total</span>
          <span className="text-lg font-extrabold tabular-nums">{formatarMoeda(resultado.creditoTotal)}</span>
        </div>
        <div>
          <span className="block text-[10px] font-medium uppercase text-muted-foreground">
            {resultado.modoAdesao === "DILUIDA_12" && resultado.adesaoValor > 0
              ? `Parcela (1ª a ${resultado.mesesDiluida12}ª)`
              : resultado.modoAdesao === "DILUIDA_2" && resultado.adesaoValor > 0
                ? "Parcela (1ª e 2ª)"
                : "Parcela Inicial"}
          </span>
          <span className="text-lg font-extrabold text-primary tabular-nums">{formatarMoeda(resultado.parcelaInicial)}</span>
          {resultado.adesaoValor > 0 && p.modo !== "CONTEMPLADO" && (
            <span className="block text-[10px] text-muted-foreground tabular-nums">
              {resultado.modoAdesao === "DILUIDA_12"
                ? `13ª+ s/ adesão: ${formatarMoeda(resultado.parcelaBaseReduzida)}`
                : resultado.modoAdesao === "DILUIDA_2"
                  ? `3ª+ s/ adesão: ${formatarMoeda(resultado.parcelaBaseReduzida)}`
                  : `Diluída 1ª–${resultado.mesesDiluida12}ª: ${formatarMoeda(resultado.parcelaDiluida12)}`}
            </span>
          )}
        </div>
        <div>
          <span className="block text-[10px] font-medium uppercase text-muted-foreground">Pós-Contemplação</span>
          <span className="text-lg font-extrabold tabular-nums">{formatarMoeda(resultado.parcelaPosContemplacao)}</span>
        </div>
        <div>
          <span className="block text-[10px] font-medium uppercase text-muted-foreground">Crédito Líquido</span>
          <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {formatarMoeda(resultado.creditoLiquido)}
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-medium uppercase text-muted-foreground">
            Lance Total ({resultado.lanceTotalPct.toFixed(1)}%)
          </span>
          <span className="text-lg font-extrabold tabular-nums">{formatarMoeda(resultado.lanceTotalValor)}</span>
        </div>
      </div>

      {tokenSalvo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm">
          <span className="font-medium text-emerald-800 dark:text-emerald-200">
            Proposta salva! Envie o link abaixo para o cliente acompanhar com rastreio de visualização:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
              <Link href={`/simulacao/${tokenSalvo}`} target="_blank">
                <ExternalLink className="size-3.5" /> Abrir Apresentação
              </Link>
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={copiarLink}>
              <Copy className="size-3.5" /> Copiar Link
            </Button>
            {waLink && (
              <Button asChild size="sm" className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700">
                <a href={waLink} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-3.5" /> Enviar WhatsApp
                </a>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Atalho de Unidade de Negócio (Embracon Imóvel × Consórcio Nacional Volkswagen Veículos) */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Unidade de negócio:</span>
        <Button
          type="button"
          size="sm"
          variant={p.administradora === "Consórcio Embracon (Imóvel)" ? "default" : "outline"}
          className="h-8 text-xs"
          onClick={() => aplicarAdministradora("Consórcio Embracon (Imóvel)")}
        >
          Embracon (Imóvel)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={p.administradora === "Consórcio Nacional Volkswagen (Veículos)" ? "default" : "outline"}
          className="h-8 text-xs"
          onClick={() => {
            aplicarAdministradora("Consórcio Nacional Volkswagen (Veículos)");
            setCampo("valorCredito", 100_000);
          }}
        >
          Consórcio Nacional Volkswagen (Veículos · Planilha)
        </Button>
      </div>

      {/* Seletor dos 3 modos de operação */}
      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            { id: "NOVO", titulo: "1. Novo Consórcio", desc: "Grupo novo ou em andamento, taxas, redutor e lances." },
            { id: "CONTEMPLADO", titulo: "2. Consórcio Contemplado", desc: "Múltiplas cartas já contempladas com ágio e transferência." },
            { id: "ESTRUTURADA", titulo: "3. Operação Estruturada", desc: "Combine vários grupos/cotas na mesma estratégia." },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setCampo("modo", m.id as ModoSimulacao)}
            className={`rounded-xl border p-3.5 text-left transition-all ${
              p.modo === m.id
                ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                : "border-border bg-card hover:bg-muted/40"
            }`}
          >
            <p className="font-semibold">{m.titulo}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{m.desc}</p>
          </button>
        ))}
      </div>

      {/* Bloco 1: Cliente & Título */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Cliente e Identificação da Proposta</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <Label className="text-xs">Puxar de Lead do CRM (opcional)</Label>
            <select className={sel} value={leadId} onChange={(e) => selecionarLead(e.target.value)}>
              <option value="">Novo cliente / digitar abaixo…</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Nome do cliente *</Label>
            <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Nome completo" />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Telefone / WhatsApp</Label>
            <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(e.target.value)} placeholder="(79) 99999-0000" />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Título da simulação *</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Carta 300k Imóvel" />
          </div>
        </CardContent>
      </Card>

      {/* Bloco 2: Parâmetros conforme o modo */}
      {p.modo === "NOVO" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Administradora, Crédito e Prazo</CardTitle>
              {grupos.length > 0 && (
                <div className="pt-1">
                  <select className={sel} defaultValue="" onChange={(e) => e.target.value && aplicarGrupoSalvo(e.target.value)}>
                    <option value="">Carregar de um Grupo salvo ({grupos.length})…</option>
                    {grupos.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.administradora} · Grupo {g.codigoGrupo} · {formatarMoeda(g.valorCredito)} ({g.prazoMeses}m)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Administradora</Label>
                <select className={sel} value={p.administradora} onChange={(e) => aplicarAdministradora(e.target.value)}>
                  {ADMINISTRADORAS_CONSORCIO.map((a) => (
                    <option key={a.nome} value={a.nome}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Tipo de Consórcio</Label>
                <select className={sel} value={p.tipoBem} onChange={(e) => setCampo("tipoBem", e.target.value as TipoBemConsorcio)}>
                  {Object.entries(TIPOS_BEM_CONSORCIO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Valor do Crédito (R$)</Label>
                <Input
                  type="number"
                  step="5000"
                  value={p.valorCredito}
                  onChange={(e) => setCampo("valorCredito", Number(e.target.value))}
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Quantidade de Cotas</Label>
                <Input type="number" min={1} max={20} value={p.qtdCotas} onChange={(e) => setCampo("qtdCotas", Number(e.target.value))} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Prazo Total (meses)</Label>
                <Input type="number" min={12} max={360} value={p.prazoMeses} onChange={(e) => setCampo("prazoMeses", Number(e.target.value))} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Assembleias já realizadas (grupo em andamento)</Label>
                <Input
                  type="number"
                  min={0}
                  max={240}
                  value={p.assembleiasRealizadas}
                  onChange={(e) => setCampo("assembleiasRealizadas", Number(e.target.value))}
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Mês estimado de contemplação</Label>
                <Input
                  type="number"
                  min={1}
                  max={p.prazoMeses}
                  value={p.mesContemplacao}
                  onChange={(e) => setCampo("mesContemplacao", Number(e.target.value))}
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Correção anual INCC / IPCA (% a.a.)</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={20}
                  value={p.correcaoAnualPct}
                  onChange={(e) => setCampo("correcaoAnualPct", Number(e.target.value))}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Taxas, Redutor e Estratégia de Lance</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Taxa Administrativa (%)</Label>
                <Input type="number" step="0.1" value={p.taxaAdmPct} onChange={(e) => setCampo("taxaAdmPct", Number(e.target.value))} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Fundo de Reserva (%)</Label>
                <Input type="number" step="0.1" value={p.fundoReservaPct} onChange={(e) => setCampo("fundoReservaPct", Number(e.target.value))} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Taxa de Adesão (%)</Label>
                <Input type="number" step="0.1" value={p.taxaAdesaoPct} onChange={(e) => setCampo("taxaAdesaoPct", Number(e.target.value))} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Cobrança da Adesão</Label>
                <select
                  className={sel}
                  value={p.modoAdesao ?? "PRIMEIRA"}
                  onChange={(e) => setCampo("modoAdesao", e.target.value as ModoAdesao)}
                >
                  <option value="PRIMEIRA">Na 1ª parcela (cheia)</option>
                  <option value="DILUIDA_2">Na 1ª e 2ª parcelas (50% / 50%)</option>
                  <option value="DILUIDA_12">Diluída em 12 meses (1ª à 12ª)</option>
                  <option value="SEM_ADESAO">Sem adesão (0%)</option>
                </select>
              </div>
              <div className="grid gap-1 sm:col-span-2">
                <Label className="text-xs">Seguro de Vida Mensal (%)</Label>
                <Input type="number" step="0.005" value={p.seguroMensalPct} onChange={(e) => setCampo("seguroMensalPct", Number(e.target.value))} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs sm:col-span-2">
                <span>
                  Taxa total (juros): <strong className="tabular-nums">{resultado.taxaTotalPct.toFixed(1)}% ({formatarMoeda(resultado.jurosTaxasValor)})</strong>
                </span>
                <span>
                  Seguro/mês: <strong className="tabular-nums">{formatarMoeda(resultado.seguroMensal)}</strong>
                </span>
              </div>

              <div className="grid gap-1 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Redutor de Parcela (%): {p.redutorParcelaPct}%</Label>
                  <div className="flex gap-1">
                    {[0, 25, 30, 40, 50].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setCampo("redutorParcelaPct", v)}
                        className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          p.redutorParcelaPct === v ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {v}%
                      </button>
                    ))}
                  </div>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={70}
                  value={p.redutorParcelaPct}
                  onChange={(e) => setCampo("redutorParcelaPct", Number(e.target.value))}
                />
              </div>

              <div className="grid gap-1">
                <Label className="text-xs">Tipo de Contemplação</Label>
                <select
                  className={sel}
                  value={p.tipoContemplacao}
                  onChange={(e) => setCampo("tipoContemplacao", e.target.value as TipoContemplacao)}
                >
                  <option value="SORTEIO">Sorteio</option>
                  <option value="LANCE_FIXO">Lance Fixo</option>
                  <option value="LANCE_LIVRE">Lance Livre</option>
                  <option value="LANCE_LIMITADO">Lance Limitado</option>
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Estratégia após o Lance</Label>
                <select
                  className={sel}
                  value={p.estrategiaPosLance}
                  onChange={(e) => setCampo("estrategiaPosLance", e.target.value as EstrategiaPosLance)}
                >
                  <option value="REDUZIR_PARCELA">Reduzir parcela</option>
                  <option value="REDUZIR_PRAZO">Reduzir prazo</option>
                  <option value="REDUZIR_CREDITO">Reduzir crédito</option>
                </select>
              </div>

              {p.tipoContemplacao !== "SORTEIO" && (
                <>
                  <div className="grid gap-1">
                    <Label className="text-xs">
                      Lance Embutido (%) · {formatarMoeda(resultado.lanceEmbutidoValor)}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={50}
                      value={p.lanceEmbutidoPct}
                      onChange={(e) => setCampo("lanceEmbutidoPct", Number(e.target.value))}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">
                      Recurso Próprio (%) · {formatarMoeda(resultado.lanceProprioValor)}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={80}
                      value={p.lanceProprioPct}
                      onChange={(e) => setCampo("lanceProprioPct", Number(e.target.value))}
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {p.modo === "CONTEMPLADO" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">Cartas Contempladas ({p.cartasContempladas.length})</CardTitle>
              <CardDescription>Adicione uma ou mais cartas contempladas com crédito, ágio, transferência e parcelas restantes.</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setCampo("cartasContempladas", [
                  ...p.cartasContempladas,
                  {
                    id: `carta-${Date.now()}`,
                    administradora: "Ademicon",
                    valorCredito: 200_000,
                    valorAgio: 60_000,
                    taxaTransferencia: 1_500,
                    prazoRestante: 120,
                    parcelaAtual: 1_700,
                    seguroMensal: 90,
                  },
                ])
              }
            >
              <Plus className="size-3.5" /> Adicionar carta
            </Button>
          </CardHeader>
          <CardContent className="grid gap-3">
            {p.cartasContempladas.map((c, idx) => (
              <div key={c.id} className="grid gap-2.5 rounded-lg border p-3 sm:grid-cols-3 lg:grid-cols-7">
                <div className="grid gap-1">
                  <Label className="text-xs">Administradora</Label>
                  <Input
                    value={c.administradora}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, administradora: e.target.value };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Crédito (R$)</Label>
                  <Input
                    type="number"
                    value={c.valorCredito}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, valorCredito: Number(e.target.value) };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Entrada / Ágio (R$)</Label>
                  <Input
                    type="number"
                    value={c.valorAgio}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, valorAgio: Number(e.target.value) };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Transferência (R$)</Label>
                  <Input
                    type="number"
                    value={c.taxaTransferencia}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, taxaTransferencia: Number(e.target.value) };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Prazo Restante</Label>
                  <Input
                    type="number"
                    value={c.prazoRestante}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, prazoRestante: Number(e.target.value) };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Parcela Atual (R$)</Label>
                  <Input
                    type="number"
                    value={c.parcelaAtual}
                    onChange={(e) => {
                      const next = [...p.cartasContempladas];
                      next[idx] = { ...c, parcelaAtual: Number(e.target.value) };
                      setCampo("cartasContempladas", next);
                    }}
                  />
                </div>
                <div className="flex items-end justify-end">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive"
                    disabled={p.cartasContempladas.length <= 1}
                    onClick={() => setCampo("cartasContempladas", p.cartasContempladas.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {p.modo === "ESTRUTURADA" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="size-4 text-primary" /> Operação Estruturada ({p.gruposEstruturados.length} grupos)
              </CardTitle>
              <CardDescription>Combine múltiplas cotas e administradoras para montar um crédito consolidado.</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setCampo("gruposEstruturados", [
                  ...p.gruposEstruturados,
                  {
                    id: `grp-${Date.now()}`,
                    administradora: "Porto Bank",
                    codigoGrupo: "G-3000",
                    valorCredito: 150_000,
                    qtdCotas: 1,
                    prazoMeses: 200,
                    taxaAdmPct: 19,
                    fundoReservaPct: 2,
                    redutorParcelaPct: 50,
                    embutidoPct: 25,
                  },
                ])
              }
            >
              <Plus className="size-3.5" /> Adicionar grupo
            </Button>
          </CardHeader>
          <CardContent className="grid gap-3">
            {p.gruposEstruturados.map((g, idx) => (
              <div key={g.id} className="grid gap-2.5 rounded-lg border p-3 sm:grid-cols-3 lg:grid-cols-7">
                <div className="grid gap-1">
                  <Label className="text-xs">Administradora</Label>
                  <Input
                    value={g.administradora}
                    onChange={(e) => {
                      const next = [...p.gruposEstruturados];
                      next[idx] = { ...g, administradora: e.target.value };
                      setCampo("gruposEstruturados", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Grupo</Label>
                  <Input
                    value={g.codigoGrupo}
                    onChange={(e) => {
                      const next = [...p.gruposEstruturados];
                      next[idx] = { ...g, codigoGrupo: e.target.value };
                      setCampo("gruposEstruturados", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Crédito (R$)</Label>
                  <Input
                    type="number"
                    value={g.valorCredito}
                    onChange={(e) => {
                      const next = [...p.gruposEstruturados];
                      next[idx] = { ...g, valorCredito: Number(e.target.value) };
                      setCampo("gruposEstruturados", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Cotas</Label>
                  <Input
                    type="number"
                    min={1}
                    value={g.qtdCotas}
                    onChange={(e) => {
                      const next = [...p.gruposEstruturados];
                      next[idx] = { ...g, qtdCotas: Number(e.target.value) };
                      setCampo("gruposEstruturados", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Prazo (m)</Label>
                  <Input
                    type="number"
                    value={g.prazoMeses}
                    onChange={(e) => {
                      const next = [...p.gruposEstruturados];
                      next[idx] = { ...g, prazoMeses: Number(e.target.value) };
                      setCampo("gruposEstruturados", next);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="text-xs">Adm (%) / Redutor (%)</Label>
                  <div className="flex gap-1">
                    <Input
                      type="number"
                      value={g.taxaAdmPct}
                      onChange={(e) => {
                        const next = [...p.gruposEstruturados];
                        next[idx] = { ...g, taxaAdmPct: Number(e.target.value) };
                        setCampo("gruposEstruturados", next);
                      }}
                    />
                    <Input
                      type="number"
                      value={g.redutorParcelaPct}
                      onChange={(e) => {
                        const next = [...p.gruposEstruturados];
                        next[idx] = { ...g, redutorParcelaPct: Number(e.target.value) };
                        setCampo("gruposEstruturados", next);
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-end justify-end">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive"
                    disabled={p.gruposEstruturados.length <= 1}
                    onClick={() => setCampo("gruposEstruturados", p.gruposEstruturados.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Bloco 3: Configuração dos Comparativos e Módulos da Apresentação */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" /> Módulos da Apresentação &amp; Comparativos Ativáveis
          </CardTitle>
          <CardDescription>
            Ative ou desative livremente cada slide, modal e comparativo que aparecerá no link de apresentação do cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Slides &amp; Módulos Estruturais
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["mostrarModalBoasVindas", "Modal Boas-Vindas & LGPD"],
                  ["mostrarCredibilidade", "Slide Credibilidade (6 KPIs)"],
                  ["mostrarEducativo", "Funil de Contemplação (Pontos)"],
                  ["mostrarLinhaDoTempo", "Linha do Tempo (Operação)"],
                  ["mostrarTabelaGrafico", "Botão Flutuante Tabela & Gráfico"],
                ] as const
              ).map(([k, rotulo]) => {
                const ativo = p[k] !== false;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCampo(k, !ativo)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      ativo ? "border-primary bg-primary text-primary-foreground" : "bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    {ativo ? "✓ " : ""}
                    {rotulo}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Comparativos Financeiros
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["financiamento", "Financiamento (PRICE/SAC + Gráfico + Oportunidade)"],
                  ["compraAVista", "Compra à Vista × Renda Fixa"],
                  ["vendaCarta", "Venda da Carta (Ágio)"],
                  ["patrimonial", "Análise Patrimonial (Aluguel)"],
                  ["quitacaoFinanciamento", "Quitação de Financiamento"],
                  ["alugarMaisConsorcio", "Alugar + Consórcio vs Financiar"],
                ] as const
              ).map(([k, rotulo]) => {
                const ativo = Boolean(p.comparativos[k]);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCampo("comparativos", { ...p.comparativos, [k]: !ativo })}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      ativo ? "border-primary bg-primary text-primary-foreground" : "bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    {ativo ? "✓ " : ""}
                    {rotulo}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="grid gap-1">
              <Label className="text-xs">Juros Financ. (% a.a.)</Label>
              <Input
                type="number"
                step="0.1"
                value={p.financiamentoJurosAa}
                onChange={(e) => setCampo("financiamentoJurosAa", Number(e.target.value))}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Renda Fixa / CDI (% a.a.)</Label>
              <Input type="number" step="0.1" value={p.rendaFixaAa} onChange={(e) => setCampo("rendaFixaAa", Number(e.target.value))} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Ágio venda carta (%)</Label>
              <Input type="number" step="1" value={p.agioVendaPct} onChange={(e) => setCampo("agioVendaPct", Number(e.target.value))} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Aluguel (% a.m.)</Label>
              <Input
                type="number"
                step="0.05"
                value={p.aluguelMensalPct}
                onChange={(e) => setCampo("aluguelMensalPct", Number(e.target.value))}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Apresentação / Oferta</Label>
              <div className="flex gap-1">
                <Badge
                  variant={p.modoApresentacao === "PASSO_A_PASSO" ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() =>
                    setCampo("modoApresentacao", p.modoApresentacao === "PASSO_A_PASSO" ? "PAGINA_UNICA" : "PASSO_A_PASSO")
                  }
                >
                  {p.modoApresentacao === "PASSO_A_PASSO" ? "Slides" : "Página única"}
                </Badge>
                <Badge
                  variant={p.ofertaFinal === "TRIPLA" ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setCampo("ofertaFinal", p.ofertaFinal === "TRIPLA" ? "UNICA" : "TRIPLA")}
                >
                  {p.ofertaFinal === "TRIPLA" ? "Oferta Tripla" : "Oferta Única"}
                </Badge>
              </div>
            </div>
          </div>

          {/* Personalização visual, textos, KPIs e Slides Extras */}
          <div className="grid gap-4 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Personalizar Visual, Textos, KPIs e Slides Extras
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={pendente}
                onClick={() =>
                  startTransition(async () => {
                    const r = await salvarTemplateApresentacaoAction(perfil, {
                      corApresentacao: p.corApresentacao,
                      taglineConsultor: p.taglineConsultor,
                      fraseCapa: p.fraseCapa,
                      fraseCredibilidade: p.fraseCredibilidade,
                      kpisCredibilidade: p.kpisCredibilidade,
                      slidesExtras: p.slidesExtras,
                    });
                    if (!r.ok) return void toast.error(r.erro);
                    toast.success("Modelo salvo como padrão da empresa para próximas apresentações!");
                  })
                }
              >
                <Save className="mr-1 size-3" /> Salvar como modelo padrão
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1">
                <Label className="text-xs">Cor destaque da apresentação</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={p.corApresentacao || "#CFA456"}
                    onChange={(e) => setCampo("corApresentacao", e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded border p-0.5"
                  />
                  <div className="flex flex-wrap gap-1">
                    {["#CFA456", "#7C3AED", "#e3261c", "#059669", "#2563eb", "#18181b"].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCampo("corApresentacao", hex)}
                        className="size-5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Tagline do consultor (Capa)</Label>
                <Input
                  value={p.taglineConsultor ?? ""}
                  onChange={(e) => setCampo("taglineConsultor", e.target.value)}
                  placeholder="Focado em planejamento patrimonial"
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Chamada da Capa</Label>
                <Input
                  value={p.fraseCapa ?? ""}
                  onChange={(e) => setCampo("fraseCapa", e.target.value)}
                  placeholder="Vamos iniciar sua simulação personalizada..."
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Frase do Slide Credibilidade</Label>
                <Input
                  value={p.fraseCredibilidade ?? ""}
                  onChange={(e) => setCampo("fraseCredibilidade", e.target.value)}
                  placeholder="Seu próximo grande passo começa aqui."
                />
              </div>
            </div>

            {/* Editor dos 6 KPIs de Credibilidade */}
            <details className="rounded-lg border bg-muted/20 p-3">
              <summary className="cursor-pointer text-xs font-semibold">
                Editar os 6 números (KPIs) do Slide de Credibilidade
              </summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(p.kpisCredibilidade && p.kpisCredibilidade.length > 0
                  ? p.kpisCredibilidade
                  : KPIS_CREDIBILIDADE_PADRAO
                ).map((kpi, idx) => (
                  <div key={idx} className="grid gap-1.5 rounded-md border bg-background p-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-1.5">
                      <Input
                        value={kpi.valor}
                        onChange={(e) => {
                          const baseList: KpiCredibilidadeInput[] = [
                            ...(p.kpisCredibilidade && p.kpisCredibilidade.length > 0
                              ? p.kpisCredibilidade
                              : KPIS_CREDIBILIDADE_PADRAO),
                          ];
                          baseList[idx] = { ...kpi, valor: e.target.value };
                          setCampo("kpisCredibilidade", baseList);
                        }}
                        placeholder="Valor"
                        className="h-7 text-xs"
                      />
                      <Input
                        value={kpi.unidade}
                        onChange={(e) => {
                          const baseList: KpiCredibilidadeInput[] = [
                            ...(p.kpisCredibilidade && p.kpisCredibilidade.length > 0
                              ? p.kpisCredibilidade
                              : KPIS_CREDIBILIDADE_PADRAO),
                          ];
                          baseList[idx] = { ...kpi, unidade: e.target.value };
                          setCampo("kpisCredibilidade", baseList);
                        }}
                        placeholder="Unidade (+, %, M)"
                        className="h-7 text-xs"
                      />
                    </div>
                    <Input
                      value={kpi.label}
                      onChange={(e) => {
                        const baseList: KpiCredibilidadeInput[] = [
                          ...(p.kpisCredibilidade && p.kpisCredibilidade.length > 0
                            ? p.kpisCredibilidade
                            : KPIS_CREDIBILIDADE_PADRAO),
                        ];
                        baseList[idx] = { ...kpi, label: e.target.value };
                        setCampo("kpisCredibilidade", baseList);
                      }}
                      placeholder="Descrição"
                      className="h-7 text-xs"
                    />
                  </div>
                ))}
              </div>
            </details>

            {/* Gerenciador de Slides Personalizados Extras */}
            <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold">
                  Slides Personalizados Extras ({(p.slidesExtras ?? []).length})
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => {
                    const novo: SlideExtraApresentacao = {
                      id: `slide-${Date.now()}`,
                      titulo: "Diferenciais exclusivos para você",
                      subtitulo: "Atendimento consultivo completo",
                      conteudo: "• Assessoria estratégica na oferta de lances\n• Acompanhamento até a contemplação e liberação do crédito\n• Transparência total nas taxas e prazos",
                      destaque: "Condição especial válida para este mês.",
                      imagemUrl: "",
                      posicao: "ANTES_PROPOSTA",
                    };
                    setCampo("slidesExtras", [...(p.slidesExtras ?? []), novo]);
                  }}
                >
                  <Plus className="mr-1 size-3" /> Adicionar slide personalizado
                </Button>
              </div>
              {(p.slidesExtras ?? []).map((sl, idx) => (
                <div key={sl.id} className="grid gap-2 rounded-md border bg-background p-3 text-xs sm:grid-cols-2">
                  <Input
                    value={sl.titulo}
                    onChange={(e) => {
                      const next = [...(p.slidesExtras ?? [])];
                      next[idx] = { ...sl, titulo: e.target.value };
                      setCampo("slidesExtras", next);
                    }}
                    placeholder="Título do slide"
                    className="h-8 text-xs font-semibold"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={sl.posicao}
                      onChange={(e) => {
                        const next = [...(p.slidesExtras ?? [])];
                        next[idx] = { ...sl, posicao: e.target.value as SlideExtraApresentacao["posicao"] };
                        setCampo("slidesExtras", next);
                      }}
                      className="h-8 flex-1 rounded-md border bg-background px-2 text-xs"
                    >
                      <option value="APOS_CREDIBILIDADE">Posição: Após Credibilidade</option>
                      <option value="APOS_OPERACAO">Posição: Após Linha do Tempo</option>
                      <option value="ANTES_PROPOSTA">Posição: Antes da Proposta Final</option>
                    </select>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 text-destructive"
                      onClick={() =>
                        setCampo(
                          "slidesExtras",
                          (p.slidesExtras ?? []).filter((x) => x.id !== sl.id),
                        )
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <Input
                    value={sl.subtitulo ?? ""}
                    onChange={(e) => {
                      const next = [...(p.slidesExtras ?? [])];
                      next[idx] = { ...sl, subtitulo: e.target.value };
                      setCampo("slidesExtras", next);
                    }}
                    placeholder="Subtítulo (opcional)"
                    className="h-8 text-xs"
                  />
                  <Input
                    value={sl.imagemUrl ?? ""}
                    onChange={(e) => {
                      const next = [...(p.slidesExtras ?? [])];
                      next[idx] = { ...sl, imagemUrl: e.target.value };
                      setCampo("slidesExtras", next);
                    }}
                    placeholder="URL de imagem (opcional)"
                    className="h-8 text-xs"
                  />
                  <textarea
                    rows={3}
                    value={sl.conteudo}
                    onChange={(e) => {
                      const next = [...(p.slidesExtras ?? [])];
                      next[idx] = { ...sl, conteudo: e.target.value };
                      setCampo("slidesExtras", next);
                    }}
                    placeholder="Texto ou tópicos do slide..."
                    className="w-full rounded-md border bg-background p-2 text-xs sm:col-span-2"
                  />
                  <Input
                    value={sl.destaque ?? ""}
                    onChange={(e) => {
                      const next = [...(p.slidesExtras ?? [])];
                      next[idx] = { ...sl, destaque: e.target.value };
                      setCampo("slidesExtras", next);
                    }}
                    placeholder="Faixa de destaque verde no rodapé do slide (opcional)"
                    className="h-8 text-xs sm:col-span-2"
                  />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preview completo dos Comparativos, Oferta Tripla e Tabela Mês a Mês */}
      <VisualComparativosPro parametros={p} resultado={resultado} />
    </div>
  );
}
