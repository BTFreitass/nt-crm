import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { listarGruposConsorcio } from "@/modules/consorcios/consorcio-pro.service";
import { GerenciadorGruposConsorcio } from "@/components/consorcios/GerenciadorGruposConsorcio";

export const metadata: Metadata = { title: "Administradoras & Grupos · Consórcio" };

export default async function ConsorcioGruposPage() {
  const ctx = await exigirContexto("CONSORCIO");
  const grupos = await listarGruposConsorcio(ctx);
  return <GerenciadorGruposConsorcio perfil="CONSORCIO" base="/consorcio" grupos={grupos} />;
}
