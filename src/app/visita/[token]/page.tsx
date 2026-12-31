import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { obterTermoVisitaPublico } from "@/modules/visitas/visitas.service";
import { AssinarTermoPublico } from "@/components/visitas/AssinarTermoPublico";

export const metadata: Metadata = {
  title: "Termo de Visita · NT CRM",
  robots: { index: false, follow: false },
};

export default async function PaginaVisitaPublica({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const termo = await obterTermoVisitaPublico(token);
  if (!termo) notFound();
  return <AssinarTermoPublico token={token} termo={termo} />;
}
