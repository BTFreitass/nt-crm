"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Landmark, Plus, Trash2, TrendingUp, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  criarSquadAction,
  excluirSquadAction,
  salvarInvestimentoMarketingAction,
} from "@/app/actions/gestao-avancada";
import type { DadosGestaoAvancada } from "@/modules/relatorios/gestao-avancada.service";
import { formatarMoeda } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export function PainelGestaoAvancada({ dados }: { dados: DadosGestaoAvancada }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();

  const [canal, setCanal] = useState("Meta Ads");
  const [valorInv, setValorInv] = useState("1500");

  const [squadNome, setSquadNome] = useState("");
  const [squadVgv, setSquadVgv] = useState("1000000");
  const [squadPastas, setSquadPastas] = useState("20");
  const [squadMembros, setSquadMembros] = useState<string[]>([]);
  const [excluindoSquad, setExcluindoSquad] = useState<{ id: string; nome: string } | null>(null);

  function salvarInv(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarInvestimentoMarketingAction({
        competencia: dados.competenciaAtual,
        canal,
        valorInvestido: Number(valorInv) || 0,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Investimento registrado no ROI por canal!");
      router.refresh();
    });
  }

  function salvarSquad(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarSquadAction({
        nome: squadNome,
        metaVgv: Number(squadVgv) || 0,
        metaPastas: Number(squadPastas) || 0,
        membroIds: squadMembros,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Equipe / Squad criada!");
      setSquadNome("");
      setSquadMembros([]);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      {/* Itens 41 & 42: DRE Gerencial + Previsão de Fluxo de Caixa 30/60/90d */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4 text-primary" /> DRE Gerencial do Mês ({dados.competenciaAtual})
            </CardTitle>
            <CardDescription>Receitas × Despesas × Comissões lançadas no mês atual.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border p-3">
              <span className="text-muted-foreground">Receitas</span>
              <p className="text-lg font-bold text-emerald-600">{formatarMoeda(dados.dre.receitasMes)}</p>
            </div>
            <div className="rounded-lg border p-3">
              <span className="text-muted-foreground">Despesas</span>
              <p className="text-lg font-bold text-destructive">{formatarMoeda(dados.dre.despesasMes)}</p>
            </div>
            <div className="rounded-lg border p-3">
              <span className="text-muted-foreground">Comissões</span>
              <p className="text-lg font-bold text-amber-600">{formatarMoeda(dados.dre.comissoesMes)}</p>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <span className="text-muted-foreground">Lucro Líquido</span>
              <p className="text-lg font-bold">{formatarMoeda(dados.dre.lucroLiquido)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="size-4 text-primary" /> Previsão de Fluxo de Caixa (30 / 60 / 90 dias)
            </CardTitle>
            <CardDescription>Lançamentos em aberto previstos por horizonte.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-3">
            {dados.fluxoCaixa.map((f) => (
              <div key={f.janela} className="rounded-lg border bg-muted/20 p-3 text-xs">
                <p className="font-semibold">{f.janela}</p>
                <p className="mt-1 text-emerald-600">+ {formatarMoeda(f.entradas)}</p>
                <p className="text-destructive">- {formatarMoeda(f.saidas)}</p>
                <p className="mt-1.5 border-t pt-1 font-bold">Saldo: {formatarMoeda(f.saldo)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Item 28: Produtividade do Correspondente (CCA) */}
      {dados.cca.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-primary" /> Produtividade do Correspondente (CCA) &amp; Bancos
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-3">Correspondente / Banco</th>
                  <th className="py-2 pr-3 text-right">Pastas</th>
                  <th className="py-2 pr-3 text-right">Aprovadas</th>
                  <th className="py-2 pr-3 text-right">Condicionadas</th>
                  <th className="py-2 pr-3 text-right">Reprovadas</th>
                  <th className="py-2 text-right">Taxa Aprovação</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dados.cca.map((c) => (
                  <tr key={c.nome}>
                    <td className="py-2 pr-3 font-semibold">{c.nome}</td>
                    <td className="py-2 pr-3 text-right">{c.total}</td>
                    <td className="py-2 pr-3 text-right text-emerald-600">{c.aprovadas}</td>
                    <td className="py-2 pr-3 text-right text-amber-600">{c.condicionadas}</td>
                    <td className="py-2 pr-3 text-right text-destructive">{c.reprovadas}</td>
                    <td className="py-2 text-right font-bold">{c.taxaAprovacao}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Item 43: ROI por Canal de Marketing */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="size-4 text-primary" /> ROI por Canal de Marketing ({dados.competenciaAtual})
          </CardTitle>
          <CardDescription>Informe quanto investiu por canal para calcular Custo por Lead (CPL) e retorno sobre vendas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={salvarInv} className="flex flex-wrap gap-2">
            <Input value={canal} onChange={(e) => setCanal(e.target.value)} placeholder="Canal (Meta Ads, Google, OLX...)" className="w-52" />
            <Input type="number" value={valorInv} onChange={(e) => setValorInv(e.target.value)} placeholder="Investimento R$" className="w-40" />
            <Button type="submit" size="sm" disabled={pendente}>
              <Plus className="mr-1 size-3.5" /> Lançar investimento
            </Button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-3">Canal</th>
                  <th className="py-2 pr-3 text-right">Investido</th>
                  <th className="py-2 pr-3 text-right">Leads</th>
                  <th className="py-2 pr-3 text-right">CPL</th>
                  <th className="py-2 pr-3 text-right">VGV</th>
                  <th className="py-2 text-right">ROI Est.</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dados.roiCanais.map((r) => (
                  <tr key={r.canal}>
                    <td className="py-2 pr-3 font-semibold">{r.canal}</td>
                    <td className="py-2 pr-3 text-right">{formatarMoeda(r.investido)}</td>
                    <td className="py-2 pr-3 text-right">{r.leads}</td>
                    <td className="py-2 pr-3 text-right">{r.cpl ? formatarMoeda(r.cpl) : "—"}</td>
                    <td className="py-2 pr-3 text-right">{formatarMoeda(r.vgv)}</td>
                    <td className="py-2 text-right font-bold">{r.roiPct !== null ? `${r.roiPct}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Itens 44 & 45: Medalhas Gamificadas + Equipes / Squads */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-amber-500" /> Medalhas &amp; Conquistas da Equipe
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {dados.medalhas.length === 0 ? (
              <p className="text-xs text-muted-foreground">As medalhas aparecem automaticamente conforme os corretores fecham vendas e aprovam pastas.</p>
            ) : (
              dados.medalhas.map((m) => (
                <div key={m.corretorNome} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 p-2.5 text-xs">
                  <span className="font-semibold">{m.corretorNome}</span>
                  <div className="flex flex-wrap gap-1">
                    {m.badges.map((b) => (
                      <Badge key={b} variant="secondary" className="text-[10px]">{b}</Badge>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary" /> Equipes / Squads (Metas Coletivas)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={salvarSquad} className="grid gap-2 sm:grid-cols-3">
              <Input value={squadNome} onChange={(e) => setSquadNome(e.target.value)} placeholder="Nome do Squad" required />
              <Input type="number" value={squadVgv} onChange={(e) => setSquadVgv(e.target.value)} placeholder="Meta VGV R$" />
              <Input type="number" value={squadPastas} onChange={(e) => setSquadPastas(e.target.value)} placeholder="Meta Pastas" />
              <div className="flex flex-wrap gap-1.5 sm:col-span-3">
                {dados.corretores.slice(0, 12).map((c) => {
                  const sel = squadMembros.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSquadMembros((m) => (sel ? m.filter((x) => x !== c.id) : [...m, c.id]))}
                      className={`rounded-full border px-2 py-0.5 text-[11px] ${sel ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      {c.nome}
                    </button>
                  );
                })}
              </div>
              <Button type="submit" size="sm" disabled={pendente} className="w-fit">
                <Plus className="mr-1 size-3.5" /> Criar Squad
              </Button>
            </form>
            {dados.squads.map((sq) => (
              <div key={sq.id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                <div>
                  <p className="font-semibold">{sq.nome} ({sq.membroIds.length} membros)</p>
                  <p className="text-muted-foreground">
                    VGV: {formatarMoeda(sq.vgvRealizado)} / {formatarMoeda(sq.metaVgv)} · Pastas: {sq.pastasRealizadas} / {sq.metaPastas}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-7 text-destructive"
                  disabled={pendente}
                  onClick={() => setExcluindoSquad({ id: sq.id, nome: sq.nome })}
                  title="Excluir Squad"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <DialogoConfirmacao
        aberto={Boolean(excluindoSquad)}
        onFechar={() => setExcluindoSquad(null)}
        titulo="Excluir equipe / Squad?"
        descricao={`Tem certeza que deseja excluir o Squad "${excluindoSquad?.nome ?? ""}"?`}
        rotuloConfirmar="Excluir Squad"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindoSquad) return;
          const alvo = excluindoSquad;
          startTransition(async () => {
            const r = await excluirSquadAction(alvo.id);
            setExcluindoSquad(null);
            if (!r.ok) return void toast.error(r.erro);
            toast.success("Squad excluído.");
            router.refresh();
          });
        }}
      />
    </div>
  );
}
