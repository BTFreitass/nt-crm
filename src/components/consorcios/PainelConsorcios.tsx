"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Calculator, Columns3, Copy, Gavel, Landmark, List, MessageCircle, Plus, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import {
  atualizarStatusConsorcioAction,
  criarCotaConsorcioAction,
  excluirCotaConsorcioAction,
  registrarLanceConsorcioAction,
} from "@/app/actions/consorcios";
import {
  ADMINISTRADORAS_CONSORCIO,
  PRESETS_CONSORCIO_VIRTUS,
  STATUS_CONSORCIO,
  simularConsorcioVirtus,
  type EntradaSimulacaoConsorcio,
  type ModoAdesao,
} from "@/modules/consorcios/calculadora-consorcio";
import { formatarData, formatarMoeda } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export interface CotaUI {
  id: string;
  clienteNome: string;
  clienteTelefone: string | null;
  corretorNome: string;
  administradora: string;
  grupo: string | null;
  cota: string | null;
  valorCarta: number;
  embutidoPct: number;
  taxaAdmPct: number;
  taxaAdesaoPct: number;
  modoAdesao: string;
  fundoReservaPct: number;
  seguroMensalPct: number;
  reducaoParcelaPct: number;
  assembleiasRealizadas: number;
  prazoRestante: number;
  mesContemplacaoSimulado: number;
  lanceLivreProprio: number;
  valorParcela: number;
  dataAssembleia: string | null;
  status: string;
  observacoes: string | null;
  criadoEm: string;
}

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";
const n = (v: string) => {
  const d = parseValorMonetario(v);
  if (Number.isFinite(d)) return d;
  const p = parsePercentual(v);
  return Number.isFinite(p) ? p : 0;
};

export function PainelConsorcios({
  perfil,
  cotas,
  abaInicial = "simulador",
}: {
  perfil: Perfil;
  cotas: CotaUI[];
  abaInicial?: "simulador" | "lista" | "kanban";
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [aba, setAba] = useState<"simulador" | "lista" | "kanban">(abaInicial);
  const [filtroAdmin, setFiltroAdmin] = useState("TODAS");
  const [filtroStatus, setFiltroStatus] = useState("TODOS");
  const [buscaKanban, setBuscaKanban] = useState("");
  const [ordemKanban, setOrdemKanban] = useState<"ANTIGOS" | "RECENTES" | "MAIOR_CARTA" | "MENOR_CARTA" | "AZ">("ANTIGOS");
  const [excluindoCota, setExcluindoCota] = useState<CotaUI | null>(null);
  const [lanceCota, setLanceCota] = useState<CotaUI | null>(null);

  // Estado do Simulador (fiel à planilha Virtus)
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [administradora, setAdministradora] = useState<string>("Embracon");
  const [grupo, setGrupo] = useState("");
  const [cotaNum, setCotaNum] = useState("");
  const [dataAssembleia, setDataAssembleia] = useState("");
  const [sim, setSim] = useState({
    valorCarta: "130.000",
    taxaAdmPct: "24,8",
    taxaAdesaoPct: "1,2",
    modoAdesao: "DILUIDA_12" as ModoAdesao,
    fundoReservaPct: "2",
    seguroMensalPct: "0,061",
    assembleiasRealizadas: "0",
    prazoRestante: "200",
    reducaoParcelaPct: "50",
    embutidoPct: "25",
    lanceLivreProprio: "32.500",
    mesContemplacao: "6",
  });

  const entradaNum: EntradaSimulacaoConsorcio = useMemo(
    () => ({
      valorCarta: n(sim.valorCarta),
      taxaAdmPct: n(sim.taxaAdmPct),
      taxaAdesaoPct: n(sim.taxaAdesaoPct),
      modoAdesao: sim.modoAdesao,
      fundoReservaPct: n(sim.fundoReservaPct),
      seguroMensalPct: n(sim.seguroMensalPct),
      assembleiasRealizadas: Math.max(0, Math.round(n(sim.assembleiasRealizadas))),
      prazoRestante: Math.max(1, Math.round(n(sim.prazoRestante)) || 120),
      reducaoParcelaPct: n(sim.reducaoParcelaPct),
      embutidoPct: n(sim.embutidoPct),
      lanceLivreProprio: n(sim.lanceLivreProprio),
      mesContemplacao: Math.max(1, Math.round(n(sim.mesContemplacao)) || 1),
    }),
    [sim],
  );

  const res = useMemo(() => simularConsorcioVirtus(entradaNum), [entradaNum]);

  function aplicarPreset(p: (typeof PRESETS_CONSORCIO_VIRTUS)[number]) {
    setAdministradora(p.administradora);
    setSim({
      valorCarta: String(p.entrada.valorCarta),
      taxaAdmPct: String(p.entrada.taxaAdmPct).replace(".", ","),
      taxaAdesaoPct: String(p.entrada.taxaAdesaoPct).replace(".", ","),
      modoAdesao: p.entrada.modoAdesao,
      fundoReservaPct: String(p.entrada.fundoReservaPct).replace(".", ","),
      seguroMensalPct: String(p.entrada.seguroMensalPct).replace(".", ","),
      assembleiasRealizadas: String(p.entrada.assembleiasRealizadas),
      prazoRestante: String(p.entrada.prazoRestante),
      reducaoParcelaPct: String(p.entrada.reducaoParcelaPct),
      embutidoPct: String(p.entrada.embutidoPct),
      lanceLivreProprio: String(p.entrada.lanceLivreProprio),
      mesContemplacao: String(p.entrada.mesContemplacao),
    });
    toast.info(`Preset "${p.nome}" aplicado.`);
  }

  const textoWhatsApp = useMemo(() => {
    const fixo25 = res.cenarios.find((c) => c.chave === "FIXO_25");
    const fixo50 = res.cenarios.find((c) => c.chave === "FIXO_50");
    const ll = res.cenarios.find((c) => c.chave === "LANCE_LIVRE");
    return [
      `*Simulação de Consórcio Imobiliário (${administradora})*`,
      `• Carta de Crédito: *${formatarMoeda(res.valorCarta)}*`,
      `• Embutido (${entradaNum.embutidoPct}%): ${formatarMoeda(res.embutidoValor)} | *Crédito Líquido Liberado: ${formatarMoeda(res.creditoLiberado)}*`,
      `• Prazo restante: ${entradaNum.prazoRestante} meses | Taxa total: ${res.taxaTotalPct}% (Adm ${entradaNum.taxaAdmPct}% + Adesão ${entradaNum.taxaAdesaoPct}% + FR ${entradaNum.fundoReservaPct}%)`,
      `• Parcela antes da contemplação (Red. ${entradaNum.reducaoParcelaPct}%): *${formatarMoeda(res.parcelaBaseSemSeguro)}/mês* (c/ seguro: ${formatarMoeda(res.parcelaBaseComSeguro)})`,
      `• 1ª parcela${sim.modoAdesao === "DILUIDA_12" ? " (1ª a 12ª c/ adesão diluída)" : sim.modoAdesao === "DILUIDA_2" ? " (1ª e 2ª c/ adesão 50/50)" : ""}: ${formatarMoeda(res.primeiraParcelaSemSeguro)} (c/ seguro: ${formatarMoeda(res.primeiraParcelaComSeguro)})`,
      `*Após contemplação simulada no mês ${entradaNum.mesContemplacao} (${res.parcelasAposContemplacao}x restantes):*`,
      fixo25 ? `• Fixo ${entradaNum.embutidoPct}% (só embutido): ${formatarMoeda(fixo25.parcelaSemSeguro)}/mês (c/ seg. ${formatarMoeda(fixo25.parcelaComSeguro)})` : null,
      fixo50 ? `• Fixo 50% (próprio ${formatarMoeda(fixo50.lanceProprio)}): ${formatarMoeda(fixo50.parcelaSemSeguro)}/mês (c/ seg. ${formatarMoeda(fixo50.parcelaComSeguro)})` : null,
      ll ? `• Lance Livre (próprio ${formatarMoeda(ll.lanceProprio)}): ${formatarMoeda(ll.parcelaSemSeguro)}/mês (c/ seg. ${formatarMoeda(ll.parcelaComSeguro)})` : null,
    ]
      .filter(Boolean)
      .join("\n");
  }, [res, administradora, entradaNum, sim.modoAdesao]);

  function salvarComoCota() {
    if (clienteNome.trim().length < 2) {
      return void toast.error("Informe o nome do cliente para salvar a simulação como cota.");
    }
    startTransition(async () => {
      const r = await criarCotaConsorcioAction(perfil, {
        clienteNome,
        clienteTelefone,
        administradora,
        grupo,
        cota: cotaNum,
        valorCarta: entradaNum.valorCarta,
        embutidoPct: entradaNum.embutidoPct,
        taxaAdmPct: entradaNum.taxaAdmPct,
        taxaAdesaoPct: entradaNum.taxaAdesaoPct,
        modoAdesao: entradaNum.modoAdesao,
        fundoReservaPct: entradaNum.fundoReservaPct,
        seguroMensalPct: entradaNum.seguroMensalPct,
        reducaoParcelaPct: entradaNum.reducaoParcelaPct,
        assembleiasRealizadas: entradaNum.assembleiasRealizadas,
        prazoRestante: entradaNum.prazoRestante,
        mesContemplacaoSimulado: entradaNum.mesContemplacao,
        lanceLivreProprio: entradaNum.lanceLivreProprio,
        valorParcela: res.parcelaBaseComSeguro,
        dataAssembleia,
        status: "SIMULACAO",
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Cota de consórcio salva! Veja na aba Cotas & Lances ou Andamento.");
      setClienteNome("");
      setClienteTelefone("");
      setGrupo("");
      setCotaNum("");
      setAba("lista");
      router.refresh();
    });
  }

  // KPIs
  const cotasAtivas = cotas.filter((c) => c.status !== "CANCELADO");
  const volumeTotal = cotasAtivas.reduce((acc, c) => acc + c.valorCarta, 0);
  const contempladas = cotas.filter((c) => c.status === "CONTEMPLADO_SORTEIO" || c.status === "CONTEMPLADO_LANCE" || c.status === "UTILIZADO").length;

  const cotasFiltradas = cotas.filter((c) => {
    if (filtroAdmin !== "TODAS" && c.administradora !== filtroAdmin) return false;
    if (filtroStatus !== "TODOS" && c.status !== filtroStatus) return false;
    return true;
  });

  const statusInfo = (cod: string) => STATUS_CONSORCIO.find((s) => s.codigo === cod) ?? STATUS_CONSORCIO[0];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Landmark className="size-6 text-primary" /> Consórcios Imobiliários
          </h1>
          <p className="text-sm text-muted-foreground">
            Simulador fiel à planilha Virtus (embutido, adesão, seguro 0,061%, reduzida e cenários pós-contemplação) + gestão de cotas e lances.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-lg border bg-muted/40 p-1">
          <Button size="sm" variant={aba === "simulador" ? "default" : "ghost"} onClick={() => setAba("simulador")}>
            <Calculator className="size-4" /> Simulador
          </Button>
          <Button size="sm" variant={aba === "lista" ? "default" : "ghost"} onClick={() => setAba("lista")}>
            <List className="size-4" /> Cotas ({cotas.length})
          </Button>
          <Button size="sm" variant={aba === "kanban" ? "default" : "ghost"} onClick={() => setAba("kanban")}>
            <Columns3 className="size-4" /> Andamento
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Cotas em carteira</p>
            <p className="text-2xl font-bold tabular-nums">{cotasAtivas.length}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Volume total em cartas</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{formatarMoeda(volumeTotal)}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Contempladas / Utilizadas</p>
            <p className="text-2xl font-bold tabular-nums">{contempladas}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Em negociação / Ativas</p>
            <p className="text-2xl font-bold tabular-nums">{cotasAtivas.length - contempladas}</p>
          </CardContent>
        </Card>
      </div>

      {/* ABA 1: SIMULADOR PLANILHA VIRTUS */}
      {aba === "simulador" && (
        <div className="grid gap-6">
          {/* Presets da planilha */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Presets da Planilha Virtus (1 clique)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {PRESETS_CONSORCIO_VIRTUS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => aplicarPreset(p)}
                  className="rounded-lg border bg-background px-3 py-1.5 text-left text-xs transition-colors hover:border-primary"
                >
                  <p className="font-semibold">{p.nome}</p>
                  <p className="text-[11px] text-muted-foreground">{p.detalhe}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Parâmetros */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Parâmetros da Carta</CardTitle>
                <CardDescription>Ajuste os valores exatamente como na planilha</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label className="text-xs">Carta de Crédito (R$)</Label>
                    <Input value={sim.valorCarta} onChange={(e) => setSim({ ...sim, valorCarta: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Administradora</Label>
                    <select className={sel} value={administradora} onChange={(e) => setAdministradora(e.target.value)}>
                      {ADMINISTRADORAS_CONSORCIO.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label className="text-xs">Taxa Adm (%)</Label>
                    <Input value={sim.taxaAdmPct} onChange={(e) => setSim({ ...sim, taxaAdmPct: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Adesão (%)</Label>
                    <Input value={sim.taxaAdesaoPct} onChange={(e) => setSim({ ...sim, taxaAdesaoPct: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Fundo Res. (%)</Label>
                    <Input value={sim.fundoReservaPct} onChange={(e) => setSim({ ...sim, fundoReservaPct: e.target.value })} />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label className="text-xs">Cobrança da Adesão</Label>
                    <select className={sel} value={sim.modoAdesao} onChange={(e) => setSim({ ...sim, modoAdesao: e.target.value as ModoAdesao })}>
                      <option value="PRIMEIRA">Somente na 1ª parcela</option>
                      <option value="DILUIDA_2">Na 1ª e 2ª parcelas (50% / 50%)</option>
                      <option value="DILUIDA_12">Diluída da 1ª à 12ª parcela</option>
                      <option value="SEM_ADESAO">Sem adesão</option>
                    </select>
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Redução antes da contemplação</Label>
                    <select className={sel} value={sim.reducaoParcelaPct} onChange={(e) => setSim({ ...sim, reducaoParcelaPct: e.target.value })}>
                      <option value="0">0% (Integral)</option>
                      <option value="25">Reduzida 25%</option>
                      <option value="35">Reduzida 35%</option>
                      <option value="50">Reduzida 50%</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label className="text-xs">Ass. Realizadas</Label>
                    <Input value={sim.assembleiasRealizadas} onChange={(e) => setSim({ ...sim, assembleiasRealizadas: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Prazo Restante</Label>
                    <Input value={sim.prazoRestante} onChange={(e) => setSim({ ...sim, prazoRestante: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Seguro (%/mês)</Label>
                    <Input value={sim.seguroMensalPct} onChange={(e) => setSim({ ...sim, seguroMensalPct: e.target.value })} />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label className="text-xs">Embutido (%)</Label>
                    <Input value={sim.embutidoPct} onChange={(e) => setSim({ ...sim, embutidoPct: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Lance Livre Próprio (R$)</Label>
                    <Input value={sim.lanceLivreProprio} onChange={(e) => setSim({ ...sim, lanceLivreProprio: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Contemplação (Mês)</Label>
                    <Input value={sim.mesContemplacao} onChange={(e) => setSim({ ...sim, mesContemplacao: e.target.value })} />
                  </div>
                </div>

                {/* Salvar como cota de um cliente */}
                <div className="mt-2 grid gap-2 rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs font-semibold">Salvar esta simulação na carteira do cliente</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input placeholder="Nome do cliente *" value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} />
                    <Input placeholder="Telefone / WhatsApp" value={clienteTelefone} onChange={(e) => setClienteTelefone(e.target.value)} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input placeholder="Grupo" value={grupo} onChange={(e) => setGrupo(e.target.value)} />
                    <Input placeholder="Cota" value={cotaNum} onChange={(e) => setCotaNum(e.target.value)} />
                    <Input type="date" title="Próxima assembleia" value={dataAssembleia} onChange={(e) => setDataAssembleia(e.target.value)} />
                  </div>
                  <Button size="sm" disabled={pendente} onClick={salvarComoCota}>
                    <Save className="size-4" /> Salvar cota de consórcio
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Resultados e Tabela Pós-Contemplação */}
            <div className="grid content-start gap-4 lg:col-span-7">
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                  <div>
                    <CardTitle className="text-base">Resumo Financeiro do Plano</CardTitle>
                    <CardDescription>
                      Taxa total: {res.taxaTotalPct}% ({formatarMoeda(res.totalTaxasReais)}) · Seguro mensal: {formatarMoeda(res.seguroMensalReais)}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(textoWhatsApp);
                        toast.success("Simulação copiada!");
                      }}
                    >
                      <Copy className="size-3.5" /> Copiar
                    </Button>
                    <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" asChild>
                      <a href={`https://wa.me/?text=${encodeURIComponent(textoWhatsApp)}`} target="_blank" rel="noreferrer">
                        <MessageCircle className="size-3.5" /> WhatsApp
                      </a>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg border bg-primary/5 p-3">
                      <p className="text-[11px] text-muted-foreground">Crédito Líquido Liberado</p>
                      <p className="text-lg font-bold text-primary tabular-nums">{formatarMoeda(res.creditoLiberado)}</p>
                      <p className="text-[11px] text-muted-foreground">Embutido: {formatarMoeda(res.embutidoValor)}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-[11px] text-muted-foreground">
                        {sim.modoAdesao === "DILUIDA_12"
                          ? "1ª a 12ª Parcela"
                          : sim.modoAdesao === "DILUIDA_2"
                            ? "1ª e 2ª Parcelas"
                            : "1ª Parcela"}
                      </p>
                      <p className="text-lg font-bold tabular-nums">{formatarMoeda(res.primeiraParcelaSemSeguro)}</p>
                      <p className="text-[11px] text-muted-foreground">Com seguro: {formatarMoeda(res.primeiraParcelaComSeguro)}</p>
                      {sim.modoAdesao === "PRIMEIRA" && res.adesaoReais > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          Diluída 1ª–12ª: {formatarMoeda(res.parcelaBaseSemSeguro + res.adesaoReais / 12)} (c/ seg:{" "}
                          {formatarMoeda(res.parcelaBaseComSeguro + res.adesaoReais / 12)})
                        </p>
                      )}
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-[11px] text-muted-foreground">
                        Demais {res.demaisParcelasQtd}x (Red. {entradaNum.reducaoParcelaPct}%)
                      </p>
                      <p className="text-lg font-bold tabular-nums">{formatarMoeda(res.parcelaBaseSemSeguro)}</p>
                      <p className="text-[11px] text-muted-foreground">Com seguro: {formatarMoeda(res.parcelaBaseComSeguro)}</p>
                    </div>
                  </div>

                  {/* Tabela Pós-Contemplação */}
                  <div className="grid gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Após contemplação simulada no mês {entradaNum.mesContemplacao} ({res.parcelasAposContemplacao} parcelas restantes)
                    </p>
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/50 text-left text-[11px] text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2">Modalidade</th>
                            <th className="px-3 py-2 text-right">Lance Total</th>
                            <th className="px-3 py-2 text-right">Do Bolso</th>
                            <th className="px-3 py-2 text-right">Sem Seguro</th>
                            <th className="px-3 py-2 text-right">Com Seguro</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {res.cenarios.map((c) => (
                            <tr key={c.chave} className="hover:bg-muted/30">
                              <td className="px-3 py-2">
                                <p className="font-semibold text-foreground">{c.nome}</p>
                                <p className="text-[10px] text-muted-foreground">{c.descricao}</p>
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatarMoeda(c.lanceTotal)}</td>
                              <td className="px-3 py-2 text-right font-medium tabular-nums">
                                {c.lanceProprio === 0 ? <span className="text-emerald-600">R$ 0,00</span> : formatarMoeda(c.lanceProprio)}
                              </td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatarMoeda(c.parcelaSemSeguro)}</td>
                              <td className="px-3 py-2 text-right font-bold text-primary tabular-nums">{formatarMoeda(c.parcelaComSeguro)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: LISTA DE COTAS & LANCES */}
      {aba === "lista" && (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <select className="h-9 rounded-md border bg-background px-2 text-xs" value={filtroAdmin} onChange={(e) => setFiltroAdmin(e.target.value)}>
                <option value="TODAS">Todas administradoras</option>
                {ADMINISTRADORAS_CONSORCIO.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <select className="h-9 rounded-md border bg-background px-2 text-xs" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
                <option value="TODOS">Todos os status</option>
                {STATUS_CONSORCIO.map((s) => (
                  <option key={s.codigo} value={s.codigo}>{s.nome}</option>
                ))}
              </select>
            </div>
            <Button size="sm" onClick={() => setAba("simulador")}>
              <Plus className="size-4" /> Nova simulação / cota
            </Button>
          </div>

          {cotasFiltradas.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhuma cota de consórcio encontrada. Use a aba Simulador para gerar e salvar uma cota para o cliente.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {cotasFiltradas.map((c) => {
                const st = statusInfo(c.status);
                const liberado = c.valorCarta * (1 - c.embutidoPct / 100);
                return (
                  <Card key={c.id}>
                    <CardContent className="grid gap-3 pt-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">
                            {c.clienteNome}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              · {c.administradora}
                              {c.grupo ? ` · Grupo ${c.grupo}` : ""}
                              {c.cota ? ` / Cota ${c.cota}` : ""}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Corretor: {c.corretorNome}
                            {c.dataAssembleia ? ` · Assembleia: ${formatarData(c.dataAssembleia)}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            className="h-8 rounded-md border bg-background px-2 text-xs font-medium"
                            value={c.status}
                            disabled={pendente}
                            style={{ borderLeft: `4px solid ${st.cor}` }}
                            onChange={(e) =>
                              startTransition(async () => {
                                const r = await atualizarStatusConsorcioAction(perfil, c.id, e.target.value);
                                if (!r.ok) return void toast.error(r.erro);
                                toast.success("Status da cota atualizado!");
                                router.refresh();
                              })
                            }
                          >
                            {STATUS_CONSORCIO.map((s) => (
                              <option key={s.codigo} value={s.codigo}>{s.nome}</option>
                            ))}
                          </select>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            disabled={pendente}
                            onClick={() => setExcluindoCota(c)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-5">
                        <div>
                          <span className="text-muted-foreground">Carta</span>
                          <p className="font-semibold">{formatarMoeda(c.valorCarta)}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Líquido ({100 - c.embutidoPct}%)</span>
                          <p className="font-semibold text-primary">{formatarMoeda(liberado)}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Parcela c/ seg.</span>
                          <p className="font-semibold">{formatarMoeda(c.valorParcela)}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Prazo / Taxa</span>
                          <p className="font-medium">{c.prazoRestante}m · Adm {c.taxaAdmPct}%</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Lance Livre</span>
                          <p className="font-semibold">{formatarMoeda(c.lanceLivreProprio)}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pendente}
                          onClick={() => setLanceCota(c)}
                        >
                          <Gavel className="size-3.5" /> Registrar / Alterar Lance
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: ANDAMENTO EM COLUNAS (KANBAN) */}
      {aba === "kanban" && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-44 flex-1 sm:max-w-56">
                <Search className="pointer-events-none absolute left-2 top-1.5 size-3.5 text-muted-foreground" />
                <input
                  type="search"
                  aria-label="Buscar cota no Kanban"
                  value={buscaKanban}
                  onChange={(e) => setBuscaKanban(e.target.value)}
                  placeholder="Buscar cliente, grupo ou cota…"
                  className="h-7 w-full rounded-md border bg-background pl-7 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <select
                aria-label="Filtrar Kanban de consórcio por administradora"
                value={filtroAdmin}
                onChange={(e) => setFiltroAdmin(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              >
                <option value="TODAS">Todas as administradoras</option>
                {ADMINISTRADORAS_CONSORCIO.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <ArrowUpDown className="size-3 shrink-0 text-primary" />
              <span>Ordenar:</span>
              <select
                aria-label="Ordenar cards do Kanban de consórcio"
                value={ordemKanban}
                onChange={(e) => setOrdemKanban(e.target.value as typeof ordemKanban)}
                className="h-6 bg-transparent text-[11px] font-medium text-foreground focus:outline-none"
              >
                <option value="ANTIGOS" className="bg-background text-foreground">Ordem de chegada (mais antigos primeiro)</option>
                <option value="RECENTES" className="bg-background text-foreground">Mais recentes primeiro</option>
                <option value="MAIOR_CARTA" className="bg-background text-foreground">Maior carta (R$)</option>
                <option value="MENOR_CARTA" className="bg-background text-foreground">Menor carta (R$)</option>
                <option value="AZ" className="bg-background text-foreground">Nome (A → Z)</option>
              </select>
            </label>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
          {STATUS_CONSORCIO.filter((s) => s.codigo !== "CANCELADO").map((col) => {
            const termo = buscaKanban.trim().toLowerCase();
            const itens = cotas
              .filter((c) => {
                if (c.status !== col.codigo) return false;
                if (filtroAdmin !== "TODAS" && c.administradora !== filtroAdmin) return false;
                if (termo) {
                  const txt = `${c.clienteNome} ${c.administradora} ${c.grupo ?? ""} ${c.cota ?? ""} ${c.corretorNome}`.toLowerCase();
                  if (!txt.includes(termo)) return false;
                }
                return true;
              })
              .sort((a, b) => {
                const tA = new Date(a.criadoEm).getTime();
                const tB = new Date(b.criadoEm).getTime();
                if (ordemKanban === "ANTIGOS") return tA - tB;
                if (ordemKanban === "MAIOR_CARTA") return b.valorCarta - a.valorCarta;
                if (ordemKanban === "MENOR_CARTA") return a.valorCarta - b.valorCarta;
                if (ordemKanban === "AZ") return a.clienteNome.localeCompare(b.clienteNome, "pt-BR");
                return tB - tA;
              });
            const somaCol = itens.reduce((acc, i) => acc + i.valorCarta, 0);
            return (
              <section key={col.codigo} className="flex w-68 shrink-0 flex-col rounded-lg border bg-muted/40">
                <header
                  className="flex flex-col gap-1 border-b px-3 py-2"
                  style={{ borderTop: `3px solid ${col.cor}`, borderRadius: "0.5rem 0.5rem 0 0" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{col.nome}</span>
                    <Badge variant="secondary" className="text-xs tabular-nums">{itens.length}</Badge>
                  </div>
                  {somaCol > 0 && (
                    <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      Total: {formatarMoeda(somaCol)}
                    </p>
                  )}
                </header>
                <div className="flex min-h-32 flex-col gap-2 p-2">
                  {itens.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">Vazio</p>
                  ) : (
                    itens.map((c) => (
                      <div key={c.id} className="rounded-md border bg-card p-2.5 text-xs shadow-xs">
                        <p className="font-semibold text-sm">{c.clienteNome}</p>
                        <p className="text-muted-foreground">
                          {c.administradora} {c.grupo ? `· G${c.grupo}` : ""} {c.cota ? `C${c.cota}` : ""}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between rounded bg-muted/60 px-2 py-1">
                          <span className="font-semibold">{formatarMoeda(c.valorCarta)}</span>
                          <span className="text-primary">{formatarMoeda(c.valorParcela)}/mês</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1">
                          <span className="text-[11px] text-muted-foreground">{c.corretorNome.split(" ")[0]}</span>
                          <select
                            className={cn("h-7 rounded border bg-background px-1.5 text-[11px]")}
                            value={c.status}
                            disabled={pendente}
                            onChange={(e) =>
                              startTransition(async () => {
                                const r = await atualizarStatusConsorcioAction(perfil, c.id, e.target.value);
                                if (!r.ok) return void toast.error(r.erro);
                                toast.success("Movido!");
                                router.refresh();
                              })
                            }
                          >
                            {STATUS_CONSORCIO.map((s) => (
                              <option key={s.codigo} value={s.codigo}>{s.nome}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
          </div>
        </div>
      )}

      <DialogoConfirmacao
        aberto={!!excluindoCota}
        onFechar={() => setExcluindoCota(null)}
        titulo="Excluir cota de consórcio?"
        descricao={excluindoCota ? `Deseja excluir a cota de ${excluindoCota.clienteNome}?` : undefined}
        rotuloConfirmar="Excluir cota"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindoCota) return;
          const alvo = excluindoCota;
          startTransition(async () => {
            const r = await excluirCotaConsorcioAction(perfil, alvo.id);
            if (!r.ok) return void toast.error(r.erro);
            setExcluindoCota(null);
            toast.success("Cota excluída.");
            router.refresh();
          });
        }}
      />

      <DialogoConfirmacao
        key={lanceCota?.id ?? "lance"}
        aberto={!!lanceCota}
        onFechar={() => setLanceCota(null)}
        titulo="Registrar / Alterar Lance Livre"
        descricao={lanceCota ? `Informe o novo valor de Lance Livre Próprio para ${lanceCota.clienteNome}.` : undefined}
        rotuloConfirmar="Salvar lance"
        carregando={pendente}
        campoTexto={{
          rotulo: "Valor do Lance Livre Próprio (R$)",
          placeholder: "Ex.: 35000",
          valorInicial: lanceCota ? String(lanceCota.lanceLivreProprio) : "",
          obrigatorio: true,
        }}
        onConfirmar={(val) => {
          if (!lanceCota || val === undefined) return;
          const numVal = n(val);
          const alvo = lanceCota;
          startTransition(async () => {
            const r = await registrarLanceConsorcioAction(perfil, alvo.id, numVal);
            if (!r.ok) return void toast.error(r.erro);
            setLanceCota(null);
            toast.success("Lance atualizado!");
            router.refresh();
          });
        }}
      />
    </div>
  );
}
