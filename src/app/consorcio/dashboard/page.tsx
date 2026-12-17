import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import {
  listarLeadsEConsultoresConsorcio,
  listarSimulacoesConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { DashboardConsorcioPro } from "@/components/consorcios/DashboardConsorcioPro";

export const metadata: Metadata = { title: "Dashboard · Consórcio" };

export default async function ConsorcioDashboardPage() {
  const ctx = await exigirContexto("CONSORCIO");
  const [simulacoes, { consultores }] = await Promise.all([
    listarSimulacoesConsorcio(ctx),
    listarLeadsEConsultoresConsorcio(ctx),
  ]);
  return <DashboardConsorcioPro base="/consorcio" simulacoes={simulacoes} consultores={consultores} />;
}
