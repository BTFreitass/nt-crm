import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { obterDashboardsExecutivos } from "@/modules/dashboard/dashboards.executivos.service";
import { obterRankingSlaAtendimento } from "@/modules/relatorios/sla-equipe.service";
import { obterDadosGestaoAvancada } from "@/modules/relatorios/gestao-avancada.service";
import { DashboardsExecutivos } from "@/components/dashboard/DashboardsExecutivos";
import { RankingSlaCard } from "@/components/dashboard/RankingSlaCard";
import { PainelGestaoAvancada } from "@/components/dashboard/PainelGestaoAvancada";

export const metadata: Metadata = { title: "Dashboards Executivos" };

export default async function GestorDashboardsPage() {
  const ctx = await exigirContexto("GESTOR");
  const [dados, rankingSla, gestaoAvancada] = await Promise.all([
    obterDashboardsExecutivos(ctx),
    obterRankingSlaAtendimento(ctx.empresaId),
    obterDadosGestaoAvancada(ctx.empresaId),
  ]);
  return (
    <div className="grid gap-6">
      <DashboardsExecutivos base="/gestor" dados={dados} />
      <RankingSlaCard linhas={rankingSla} />
      <PainelGestaoAvancada dados={gestaoAvancada} />
    </div>
  );
}
