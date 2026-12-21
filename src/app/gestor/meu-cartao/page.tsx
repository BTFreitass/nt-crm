import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { obterOuCriarMeuCartaoBio } from "@/modules/cartao-bio/cartao-bio.service";
import { EditorCartaoBio } from "@/components/cartao-bio/EditorCartaoBio";

export const metadata: Metadata = { title: "Meu Cartão Digital · Bio & NFC" };

export default async function MeuCartaoGestorPage() {
  const ctx = await exigirContexto("GESTOR");
  const inicial = await obterOuCriarMeuCartaoBio(ctx);
  return <EditorCartaoBio perfil="GESTOR" inicial={inicial} />;
}
