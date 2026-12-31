"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Building2, Calculator, Calendar, Loader2, Plus, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  dispararAlertaAssembleiasAction,
  excluirGrupoConsorcioAction,
  registrarLanceGrupoAction,
  salvarGrupoConsorcioAction,
} from "@/app/actions/consorcio-pro";
import type { RegistroLanceGrupo } from "@/modules/consorcios/consorcio-pro.service";
import { formatarMoeda } from "@/lib/format";
import { ADMINISTRADORAS_CONSORCIO, TIPOS_BEM_CONSORCIO, type TipoBemConsorcio } from "@/modules/consorcios/motor-pro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export interface GrupoSalvo {
  id: string;
  administradora: string;
  codigoGrupo: string;
  tipoBem: string;
  valorCredito: number;
  prazoMeses: number;
  taxaAdmPct: number;
  taxaAdesaoPct: number;
  fundoReservaPct: number;
  seguroMensalPct: number;
  redutorParcelaPct: number;
  embutidoMaxPct: number;
  participantes: number | null;
  assembleiasRealizadas: number;
  diaAssembleia: number | null;
  historicoLances: RegistroLanceGrupo[];
}

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function GerenciadorGruposConsorcio({
  perfil,
  base,
  grupos,
}: {
  perfil: Perfil;
  base: string;
  grupos: GrupoSalvo[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [administradora, setAdministradora] = useState("Ademicon");
  const [codigoGrupo, setCodigoGrupo] = useState("");
  const [tipoBem, setTipoBem] = useState<TipoBemConsorcio>("IMOVEL");
  const [valorCredito, setValorCredito] = useState("300000");
  const [prazoMeses, setPrazoMeses] = useState("200");
  const [taxaAdmPct, setTaxaAdmPct] = useState("21");
  const [taxaAdesaoPct, setTaxaAdesaoPct] = useState("0");
  const [fundoReservaPct, setFundoReservaPct] = useState("2");
  const [seguroMensalPct, setSeguroMensalPct] = useState("0.055");
  const [redutorParcelaPct, setRedutorParcelaPct] = useState("50");
  const [embutidoMaxPct, setEmbutidoMaxPct] = useState("30");
  const [participantes, setParticipantes] = useState("999");
  const [diaAssembleia, setDiaAssembleia] = useState("15");
  const [lanceGrupoId, setLanceGrupoId] = useState<string | null>(null);
  const [lanceComp, setLanceComp] = useState(() => new Date().toISOString().slice(0, 7));
  const [lanceVencedor, setLanceVencedor] = useState("42");
  const [lanceMedio, setLanceMedio] = useState("36");
  const [excluindo, setExcluindo] = useState<GrupoSalvo | null>(null);

  function registrarLance(grupoId: string) {
    startTransition(async () => {
      const r = await registrarLanceGrupoAction(perfil, grupoId, {
        competencia: lanceComp,
        lanceVencedorPct: Number(lanceVencedor),
        lanceMedioPct: Number(lanceMedio),
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Resultado da assembleia registrado no histórico de lances!");
      setLanceGrupoId(null);
      router.refresh();
    });
  }

  function alertarAssembleias() {
    startTransition(async () => {
      const r = await dispararAlertaAssembleiasAction(perfil);
      if (!r.ok) return void toast.error(r.erro);
      if (r.data.grupos === 0) {
        toast.info("Nenhum grupo tem assembleia prevista nos próximos 5 dias.");
      } else {
        toast.success(`Alerta enviado para ${r.data.enviados} usuário(s) sobre ${r.data.grupos} grupo(s)!`);
      }
    });
  }

  function aplicarPresetAdmin(nome: string) {
    setAdministradora(nome);
    const preset = ADMINISTRADORAS_CONSORCIO.find((a) => a.nome === nome);
    if (preset) {
      setPrazoMeses(String(preset.prazoPadrao));
      setTaxaAdmPct(String(preset.taxaAdm));
      setTaxaAdesaoPct(String(preset.adesao));
      setFundoReservaPct(String(preset.fundoReserva));
      setRedutorParcelaPct(String(preset.redutor));
      setEmbutidoMaxPct(String(preset.embutidoMax));
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarGrupoConsorcioAction(perfil, {
        administradora,
        codigoGrupo,
        tipoBem,
        valorCredito: Number(valorCredito),
        prazoMeses: Number(prazoMeses),
        taxaAdmPct: Number(taxaAdmPct),
        taxaAdesaoPct: Number(taxaAdesaoPct),
        fundoReservaPct: Number(fundoReservaPct),
        seguroMensalPct: Number(seguroMensalPct),
        redutorParcelaPct: Number(redutorParcelaPct),
        embutidoMaxPct: Number(embutidoMaxPct),
        participantes: participantes ? Number(participantes) : null,
        diaAssembleia: diaAssembleia ? Number(diaAssembleia) : null,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Grupo / cota salvo na tabela de administradoras!");
      setCodigoGrupo("");
      router.refresh();
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const g = excluindo;
    startTransition(async () => {
      const r = await excluirGrupoConsorcioAction(perfil, g.id);
      if (!r.ok) return void toast.error(r.erro);
      setExcluindo(null);
      toast.success("Grupo removido.");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Administradoras, Grupos & Assembleias</h1>
          <p className="text-sm text-muted-foreground">
            Cadastre grupos (Embracon, Volkswagen e demais), acompanhe o calendário de assembleias e o histórico de médias de lance.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={alertarAssembleias}>
          <BellRing className="mr-1.5 size-3.5 text-amber-500" /> Alertar assembleias próximas (5d)
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" /> Cadastrar grupo / tabela de cota
          </CardTitle>
          <CardDescription>Selecione a administradora para carregar taxas padrão e ajuste conforme a tabela atual.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1">
              <Label className="text-xs">Administradora *</Label>
              <select className={sel} value={administradora} onChange={(e) => aplicarPresetAdmin(e.target.value)}>
                {ADMINISTRADORAS_CONSORCIO.map((a) => (
                  <option key={a.nome} value={a.nome}>
                    {a.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Código do Grupo *</Label>
              <Input value={codigoGrupo} onChange={(e) => setCodigoGrupo(e.target.value)} placeholder="Ex.: G-1040" required />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Tipo de bem</Label>
              <select className={sel} value={tipoBem} onChange={(e) => setTipoBem(e.target.value as TipoBemConsorcio)}>
                {Object.entries(TIPOS_BEM_CONSORCIO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Valor do Crédito (R$) *</Label>
              <Input type="number" step="1000" value={valorCredito} onChange={(e) => setValorCredito(e.target.value)} required />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Prazo (meses)</Label>
              <Input type="number" value={prazoMeses} onChange={(e) => setPrazoMeses(e.target.value)} required />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Taxa Adm (%)</Label>
              <Input type="number" step="0.01" value={taxaAdmPct} onChange={(e) => setTaxaAdmPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Fundo Reserva (%)</Label>
              <Input type="number" step="0.01" value={fundoReservaPct} onChange={(e) => setFundoReservaPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Taxa Adesão (%)</Label>
              <Input type="number" step="0.01" value={taxaAdesaoPct} onChange={(e) => setTaxaAdesaoPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Redutor Parcela (%)</Label>
              <Input type="number" step="1" value={redutorParcelaPct} onChange={(e) => setRedutorParcelaPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Lance Embutido Máx (%)</Label>
              <Input type="number" step="1" value={embutidoMaxPct} onChange={(e) => setEmbutidoMaxPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Seguro Mensal (%)</Label>
              <Input type="number" step="0.001" value={seguroMensalPct} onChange={(e) => setSeguroMensalPct(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Participantes</Label>
              <Input type="number" value={participantes} onChange={(e) => setParticipantes(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Dia da Assembleia (1–31)</Label>
              <Input type="number" min={1} max={31} value={diaAssembleia} onChange={(e) => setDiaAssembleia(e.target.value)} placeholder="Ex.: 15" />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={pendente}>
                {pendente ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Salvar grupo
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="size-4 text-primary" /> Grupos cadastrados ({grupos.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {grupos.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum grupo personalizado salvo ainda. Você já pode usar as 18 administradoras pré-carregadas direto no Simulador ou cadastrar grupos específicos acima.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {grupos.map((g) => (
                <div key={g.id} className="grid gap-2 rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{g.administradora}</span>
                    <Badge variant="outline">Grupo {g.codigoGrupo}</Badge>
                  </div>
                  <p className="text-lg font-bold text-primary tabular-nums">{formatarMoeda(g.valorCredito)}</p>
                  <p className="text-xs text-muted-foreground">
                    {g.prazoMeses}m · Adm {g.taxaAdmPct}% · FR {g.fundoReservaPct}% · Redutor {g.redutorParcelaPct}% · Emb. máx{" "}
                    {g.embutidoMaxPct}%
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {g.diaAssembleia && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-400">
                        <Calendar className="size-3" /> Assembleia todo dia {g.diaAssembleia}
                      </span>
                    )}
                    {g.historicoLances.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                        <TrendingUp className="size-3" /> Lance vencedor médio:{" "}
                        {(
                          g.historicoLances.reduce((acc, x) => acc + x.lanceVencedorPct, 0) / g.historicoLances.length
                        ).toFixed(1)}
                        %
                      </span>
                    )}
                  </div>
                  {g.historicoLances.length > 0 && (
                    <div className="rounded-md bg-muted/40 p-2 text-[11px]">
                      <p className="mb-1 font-semibold text-muted-foreground">Últimas assembleias:</p>
                      <div className="space-y-0.5">
                        {g.historicoLances.slice(0, 3).map((h) => (
                          <div key={h.competencia} className="flex justify-between tabular-nums">
                            <span>{h.competencia}</span>
                            <span>
                              Vencedor <strong>{h.lanceVencedorPct}%</strong> · Média {h.lanceMedioPct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {lanceGrupoId === g.id && (
                    <div className="grid gap-2 rounded-md border bg-background p-2.5 text-xs">
                      <p className="font-semibold">Registrar resultado da assembleia</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        <Input value={lanceComp} onChange={(e) => setLanceComp(e.target.value)} placeholder="2026-12" className="h-8 text-xs" />
                        <Input type="number" step="0.1" value={lanceVencedor} onChange={(e) => setLanceVencedor(e.target.value)} placeholder="Venc %" className="h-8 text-xs" />
                        <Input type="number" step="0.1" value={lanceMedio} onChange={(e) => setLanceMedio(e.target.value)} placeholder="Média %" className="h-8 text-xs" />
                      </div>
                      <div className="flex gap-1.5">
                        <Button type="button" size="sm" className="h-7 text-xs" disabled={pendente} onClick={() => registrarLance(g.id)}>
                          Salvar lance
                        </Button>
                        <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setLanceGrupoId(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 border-t pt-2">
                    <div className="flex items-center gap-1.5">
                      <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                        <Link href={`${base}/simulador?grupo=${g.id}`}>
                          <Calculator className="size-3" /> Simular
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={() => setLanceGrupoId(lanceGrupoId === g.id ? null : g.id)}
                      >
                        <TrendingUp className="size-3" /> + Lance
                      </Button>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 text-destructive"
                      disabled={pendente}
                      onClick={() => setExcluindo(g)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Remover grupo de consórcio?"
        descricao={excluindo ? `Deseja remover o grupo ${excluindo.codigoGrupo} (${excluindo.administradora})?` : undefined}
        rotuloConfirmar="Remover grupo"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </div>
  );
}
