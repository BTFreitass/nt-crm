import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import {
  listarComissoesConsorcio,
  listarLeadsEConsultoresConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { GestaoComissoesConsorcio } from "@/components/consorcios/GestaoComissoesConsorcio";

export const metadata: Metadata = { title: "Comissões & Estornos · Consórcio" };

export default async function ConsorcioComissoesPage() {
  const ctx = await exigirContexto("CONSORCIO");
  const [comissoes, { consultores }] = await Promise.all([
    listarComissoesConsorcio(ctx),
    listarLeadsEConsultoresConsorcio(ctx),
  ]);
  const podeAprovar = Boolean(ctx.superAdmin);
  return (
    <GestaoComissoesConsorcio
      perfil="CONSORCIO"
      podeAprovar={podeAprovar}
      comissoes={comissoes}
      consultores={consultores}
    />
  );
}
