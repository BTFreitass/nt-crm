"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  ShieldAlert,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  atualizarStatusComissaoConsorcioAction,
  criarComissaoConsorcioAction,
} from "@/app/actions/consorcio-pro";
import { formatarData, formatarMoeda } from "@/lib/format";
import { ADMINISTRADORAS_CONSORCIO } from "@/modules/consorcios/motor-pro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export interface ComissaoConsorcioItem {
  id: string;
  simulacaoId: string | null;
  corretorId: string;
  corretorNome: string;
  clienteNome: string;
  administradora: string;
  grupoCota: string | null;
  valorCredito: number;
  comissaoReceberPct: number;
  valorReceber: number;
  comissaoPagarPct: number;
  valorPagar: number;
  status: string;
  valorEstorno: number;
  motivoCancelamento: string | null;
  dataVenda: string;
  dataRecebimento: string | null;
  dataPagamento: string | null;
}

const STATUS_COM: Record<string, { nome: string; cls: string }> = {
  PENDENTE: { nome: "Pendente", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  APROVADA: { nome: "Aprovada", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  RECEBIDA: { nome: "Recebida Adm.", cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30" },
  PAGA: { nome: "Paga Consultor", cls: "bg-emerald-600 text-white border-emerald-600" },
  CANCELADA: { nome: "Cancelada / Estorno", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" },
};

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function GestaoComissoesConsorcio({
  perfil,
  podeAprovar,
  comissoes,
  consultores,
}: {
  perfil: Perfil;
  podeAprovar: boolean;
  comissoes: ComissaoConsorcioItem[];
  consultores: Array<{ id: string; nome: string }>;
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [filtroStatus, setFiltroStatus] = useState("");
  const [clienteNome, setClienteNome] = useState("");
  const [administradora, setAdministradora] = useState("Ademicon");
  const [grupoCota, setGrupoCota] = useState("");
  const [valorCredito, setValorCredito] = useState("300000");
  const [recPct, setRecPct] = useState("3.5");
  const [pagPct, setPagPct] = useState("1.5");
  const [corretorId, setCorretorId] = useState("");
  const [estornoAlvo, setEstornoAlvo] = useState<ComissaoConsorcioItem | null>(null);

  const ativas = comissoes.filter((c) => c.status !== "CANCELADA");
  const canceladas = comissoes.filter((c) => c.status === "CANCELADA");

  const totalAReceber = ativas
    .filter((c) => c.status === "PENDENTE" || c.status === "APROVADA")
    .reduce((acc, c) => acc + c.valorReceber, 0);
  const totalRecebido = ativas
    .filter((c) => c.status === "RECEBIDA" || c.status === "PAGA")
    .reduce((acc, c) => acc + c.valorReceber, 0);
  const totalAPagar = ativas
    .filter((c) => c.status !== "PAGA")
    .reduce((acc, c) => acc + c.valorPagar, 0);
  const totalEstorno = canceladas.reduce((acc, c) => acc + c.valorEstorno, 0);
  const saldoLiquido = totalRecebido - ativas.filter((c) => c.status === "PAGA").reduce((acc, c) => acc + c.valorPagar, 0);
  const taxaCancelamento = comissoes.length > 0 ? Number(((canceladas.length / comissoes.length) * 100).toFixed(1)) : 0;

  // Qualidade de venda por consultor
  const qualidadePorConsultor = useMemo(() => {
    const mapa = new Map<string, { nome: string; total: number; canceladas: number; volume: number }>();
    for (const c of comissoes) {
      const cur = mapa.get(c.corretorId) ?? { nome: c.corretorNome, total: 0, canceladas: 0, volume: 0 };
      cur.total += 1;
      if (c.status === "CANCELADA") cur.canceladas += 1;
      else cur.volume += c.valorCredito;
      mapa.set(c.corretorId, cur);
    }
    return [...mapa.values()].sort((a, b) => b.volume - a.volume);
  }, [comissoes]);

  const filtradas = filtroStatus ? comissoes.filter((c) => c.status === filtroStatus) : comissoes;

  function registrarVenda(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarComissaoConsorcioAction(perfil, {
        corretorId: corretorId || null,
        clienteNome,
        administradora,
        grupoCota: grupoCota || null,
        valorCredito: Number(valorCredito),
        comissaoReceberPct: Number(recPct),
        comissaoPagarPct: Number(pagPct),
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Venda/comissão de consórcio lançada!");
      setClienteNome("");
      setGrupoCota("");
      router.refresh();
    });
  }

  function mudarStatus(id: string, status: "PENDENTE" | "APROVADA" | "RECEBIDA" | "PAGA" | "CANCELADA", motivo?: string) {
    startTransition(async () => {
      const r = await atualizarStatusComissaoConsorcioAction(perfil, id, status, motivo);
      if (!r.ok) return void toast.error(r.erro);
      setEstornoAlvo(null);
      toast.success(status === "CANCELADA" ? "Venda cancelada e estorno registrado." : "Status financeiro atualizado!");
      router.refresh();
    });
  }

  function baixarCsv() {
    const cab = [
      "Data Venda",
      "Cliente",
      "Consultor",
      "Administradora",
      "Grupo/Cota",
      "Valor Credito",
      "% Receber",
      "Valor Receber",
      "% Pagar",
      "Valor Pagar",
      "Estorno",
      "Status",
    ];
    const linhas = filtradas.map((c) => [
      formatarData(c.dataVenda),
      c.clienteNome,
      c.corretorNome,
      c.administradora,
      c.grupoCota ?? "",
      c.valorCredito.toFixed(2),
      c.comissaoReceberPct.toFixed(2),
      c.valorReceber.toFixed(2),
      c.comissaoPagarPct.toFixed(2),
      c.valorPagar.toFixed(2),
      c.valorEstorno.toFixed(2),
      STATUS_COM[c.status]?.nome ?? c.status,
    ]);
    const csv = [cab, ...linhas].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `comissoes-consorcio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Gestão de Comissões do Consórcio</h1>
          <p className="text-sm text-muted-foreground">
            Balanço a receber das administradoras × a pagar aos consultores, estornos de cancelamento, qualidade de venda e exportação CSV.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={baixarCsv} disabled={filtradas.length === 0}>
          <Download className="size-4" /> Baixar CSV
        </Button>
      </div>

      {/* Balanço KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1 text-xs">
              <Wallet className="size-3.5 text-emerald-600" /> Líquido Realizado
            </CardDescription>
            <CardTitle className="text-xl text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatarMoeda(saldoLiquido)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1 text-xs">
              <TrendingUp className="size-3.5 text-sky-600" /> A Receber (Adm.)
            </CardDescription>
            <CardTitle className="text-xl tabular-nums">{formatarMoeda(totalAReceber)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="text-xs">A Pagar (Consultores)</CardDescription>
            <CardTitle className="text-xl text-amber-600 tabular-nums">{formatarMoeda(totalAPagar)}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1 text-xs">
              <AlertTriangle className="size-3.5 text-red-600" /> Estornos
            </CardDescription>
            <CardTitle className="text-xl text-red-700 dark:text-red-300 tabular-nums">
              {formatarMoeda(totalEstorno)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1 text-xs">
              <ShieldAlert className="size-3.5 text-primary" /> Taxa Cancelamento
            </CardDescription>
            <CardTitle className="text-xl tabular-nums">{taxaCancelamento}%</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Lançar venda/comissão manual */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" /> Lançar venda / comissão de consórcio
          </CardTitle>
          <CardDescription>
            Vendas marcadas em &ldquo;Minhas Simulações&rdquo; também entram automaticamente aqui.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={registrarVenda} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1">
              <Label className="text-xs">Cliente *</Label>
              <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Nome do cliente" required />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Administradora *</Label>
              <select className={sel} value={administradora} onChange={(e) => setAdministradora(e.target.value)}>
                {ADMINISTRADORAS_CONSORCIO.map((a) => (
                  <option key={a.nome} value={a.nome}>
                    {a.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Grupo / Cota</Label>
              <Input value={grupoCota} onChange={(e) => setGrupoCota(e.target.value)} placeholder="Ex.: G-1040 / C-215" />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Valor do Crédito (R$) *</Label>
              <Input type="number" step="1000" value={valorCredito} onChange={(e) => setValorCredito(e.target.value)} required />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Comissão Adm. a Receber (%)</Label>
              <Input type="number" step="0.1" value={recPct} onChange={(e) => setRecPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Comissão Consultor a Pagar (%)</Label>
              <Input type="number" step="0.1" value={pagPct} onChange={(e) => setPagPct(e.target.value)} />
            </div>
            {podeAprovar && consultores.length > 0 && (
              <div className="grid gap-1">
                <Label className="text-xs">Consultor</Label>
                <select className={sel} value={corretorId} onChange={(e) => setCorretorId(e.target.value)}>
                  <option value="">Eu mesmo</option>
                  {consultores.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-end">
              <Button type="submit" disabled={pendente} className="w-full">
                {pendente ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Lançar comissão
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Qualidade de Venda por Consultor */}
      {qualidadePorConsultor.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Qualidade de Venda por Consultor</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {qualidadePorConsultor.map((q) => {
              const taxaCanc = q.total > 0 ? Number(((q.canceladas / q.total) * 100).toFixed(1)) : 0;
              return (
                <div key={q.nome} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-semibold">{q.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {q.total} venda(s) · {formatarMoeda(q.volume)}
                    </p>
                  </div>
                  <Badge variant="outline" className={taxaCanc > 15 ? "border-red-500/40 text-red-600" : "border-emerald-500/40 text-emerald-700"}>
                    {taxaCanc}% canc.
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Lista de Comissões & Pagamentos */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Lançamentos & Pagamentos ({filtradas.length})</CardTitle>
          </div>
          <select
            aria-label="Filtrar por status"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="">Todos os status</option>
            {Object.entries(STATUS_COM).map(([k, v]) => (
              <option key={k} value={k}>
                {v.nome}
              </option>
            ))}
          </select>
        </CardHeader>
        <CardContent>
          {filtradas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum lançamento encontrado.</p>
          ) : (
            <div className="grid gap-2.5">
              {filtradas.map((c) => {
                const st = STATUS_COM[c.status] ?? STATUS_COM.PENDENTE;
                return (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{c.clienteNome}</span>
                        <Badge variant="outline" className={st.cls}>
                          {st.nome}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {c.administradora} {c.grupoCota ? `· ${c.grupoCota}` : ""} · Consultor: {c.corretorNome} · Venda em{" "}
                        {formatarData(c.dataVenda)}
                      </p>
                      {c.motivoCancelamento && <p className="text-xs text-destructive">Estorno: {c.motivoCancelamento}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-right text-xs">
                      <div>
                        <span className="block text-muted-foreground">Crédito</span>
                        <strong className="tabular-nums">{formatarMoeda(c.valorCredito)}</strong>
                      </div>
                      <div>
                        <span className="block text-muted-foreground">Receber ({c.comissaoReceberPct}%)</span>
                        <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                          {formatarMoeda(c.valorReceber)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-muted-foreground">Pagar ({c.comissaoPagarPct}%)</span>
                        <strong className="text-amber-600 tabular-nums">{formatarMoeda(c.valorPagar)}</strong>
                      </div>
                    </div>

                    {podeAprovar && (
                      <div className="flex flex-wrap gap-1">
                        {c.status === "PENDENTE" && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={pendente} onClick={() => mudarStatus(c.id, "APROVADA")}>
                            Aprovar
                          </Button>
                        )}
                        {(c.status === "PENDENTE" || c.status === "APROVADA") && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={pendente} onClick={() => mudarStatus(c.id, "RECEBIDA")}>
                            Recebida Adm.
                          </Button>
                        )}
                        {c.status !== "PAGA" && c.status !== "CANCELADA" && (
                          <Button
                            size="sm"
                            className="h-7 gap-1 bg-emerald-600 px-2 text-xs text-white hover:bg-emerald-700"
                            disabled={pendente}
                            onClick={() => mudarStatus(c.id, "PAGA")}
                          >
                            <CheckCircle2 className="size-3" /> Pagar
                          </Button>
                        )}
                        {c.status !== "CANCELADA" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 gap-1 px-2 text-xs"
                            disabled={pendente}
                            onClick={() => setEstornoAlvo(c)}
                          >
                            <XCircle className="size-3" /> Estorno
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <DialogoConfirmacao
        aberto={!!estornoAlvo}
        onFechar={() => setEstornoAlvo(null)}
        titulo="Cancelar venda e registrar estorno?"
        descricao={estornoAlvo ? `Cliente: ${estornoAlvo.clienteNome} (${estornoAlvo.administradora}).` : undefined}
        rotuloConfirmar="Confirmar estorno"
        destrutivo
        carregando={pendente}
        campoTexto={{
          rotulo: "Motivo do cancelamento / estorno",
          placeholder: "Ex.: Desistência antes da 1ª assembleia",
          obrigatorio: true,
        }}
        onConfirmar={(motivo) => {
          if (!estornoAlvo) return;
          mudarStatus(estornoAlvo.id, "CANCELADA", motivo);
        }}
      />
    </div>
  );
}
