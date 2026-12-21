import { notFound } from "next/navigation";
import { obterCartaoBioPublico } from "@/modules/cartao-bio/cartao-bio.service";
import { PaginaPublicaBio } from "@/components/cartao-bio/PaginaPublicaBio";

export default async function PaginaCartaoBioPublica({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cartao = await obterCartaoBioPublico(slug);
  if (!cartao) notFound();
  return <PaginaPublicaBio cartao={cartao} />;
}
