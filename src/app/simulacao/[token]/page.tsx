import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { obterSimulacaoPublicaERegistrarAbertura } from "@/modules/consorcios/consorcio-pro.service";
import { ApresentacaoPublicaSimulacao } from "@/components/consorcios/ApresentacaoPublicaSimulacao";

export const metadata: Metadata = { title: "Proposta de Consórcio" };

export default async function SimulacaoPublicaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const simulacao = await obterSimulacaoPublicaERegistrarAbertura(token, true);
  if (!simulacao) notFound();
  return <ApresentacaoPublicaSimulacao simulacao={simulacao} />;
}
