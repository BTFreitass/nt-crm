import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { obterERegistrarAberturaPublica } from "@/modules/financiamento/financiamento.service";
import { PropostaPublicaFinanciamento } from "@/components/financiamento/PropostaPublicaFinanciamento";

export const dynamic = "force-dynamic";

export default async function PaginaPropostaFinanciamento({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const h = await headers();
  const ua = h.get("user-agent") ?? undefined;

  const sim = await obterERegistrarAberturaPublica(token, ua);
  if (!sim) notFound();

  return <PropostaPublicaFinanciamento sim={sim} />;
}
