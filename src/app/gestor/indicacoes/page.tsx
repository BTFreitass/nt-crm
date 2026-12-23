import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProgramaIndicacaoCard } from "@/components/saas/ProgramaIndicacaoCard";

export const metadata: Metadata = { title: "Indique uma Imobiliária" };

export default async function GestorIndicacoesPage() {
  const ctx = await exigirContexto("GESTOR");
  const emp = await prisma.empresa.findUniqueOrThrow({
    where: { id: ctx.empresaId },
    select: { id: true, slug: true, codigoIndicacao: true, creditosIndicacao: true },
  });

  let codigo = emp.codigoIndicacao;
  if (!codigo) {
    codigo = `${emp.slug.slice(0, 12)}-${emp.id.slice(-4)}`.toUpperCase();
    await prisma.empresa.update({
      where: { id: emp.id },
      data: { codigoIndicacao: codigo },
    });
  }

  const indicadas = await prisma.empresa.count({
    where: { indicadaPorEmpresaId: emp.id },
  });

  return (
    <ProgramaIndicacaoCard
      codigo={codigo}
      indicadas={indicadas}
      creditos={Number(emp.creditosIndicacao)}
    />
  );
}
