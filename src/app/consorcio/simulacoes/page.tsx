import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { listarSimulacoesConsorcio } from "@/modules/consorcios/consorcio-pro.service";
import { ListaSimulacoesPro } from "@/components/consorcios/ListaSimulacoesPro";

export const metadata: Metadata = { title: "Minhas Simulações · Consórcio" };

export default async function ConsorcioSimulacoesPage() {
  const ctx = await exigirContexto("CONSORCIO");
  const simulacoes = await listarSimulacoesConsorcio(ctx);
  return <ListaSimulacoesPro perfil="CONSORCIO" base="/consorcio" simulacoes={simulacoes} />;
}
