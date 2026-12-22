import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { obterDashboardsExecutivos } from "@/modules/dashboard/dashboards.executivos.service";
import { obterRankingSlaAtendimento } from "@/modules/relatorios/sla-equipe.service";
import { DashboardsExecutivos } from "@/components/dashboard/DashboardsExecutivos";
import { RankingSlaCard } from "@/components/dashboard/RankingSlaCard";

export const metadata: Metadata = { title: "Dashboards Executivos" };

export default async function GestorDashboardsPage() {
  const ctx = await exigirContexto("GESTOR");
  const [dados, rankingSla] = await Promise.all([
    obterDashboardsExecutivos(ctx),
    obterRankingSlaAtendimento(ctx.empresaId),
  ]);
  return (
    <div className="grid gap-6">
      <DashboardsExecutivos base="/gestor" dados={dados} />
      <RankingSlaCard linhas={rankingSla} />
    </div>
  );
}
