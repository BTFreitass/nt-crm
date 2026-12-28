import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizarPortalConfig } from "@/modules/portal/portal-config";
import { OnboardingExpressoCard } from "@/components/onboarding/OnboardingExpressoCard";

export const metadata: Metadata = { title: "Onboarding Expresso (2 min)" };

export default async function GestorOnboardingExpressoPage() {
  const ctx = await exigirContexto("GESTOR");
  const emp = await prisma.empresa.findUnique({
    where: { id: ctx.empresaId },
    select: { nome: true, slug: true, logoUrl: true, corPrimaria: true, portalConfig: true, modulosDesativados: true },
  });

  return (
    <OnboardingExpressoCard
      inicial={{
        nome: emp?.nome ?? "Minha Imobiliária",
        slug: emp?.slug ?? "",
        logoUrl: emp?.logoUrl ?? "",
        corPrimaria: emp?.corPrimaria ?? "#CFA456",
        portalConfig: normalizarPortalConfig(emp?.portalConfig),
        modulosDesativados: emp?.modulosDesativados ?? [],
      }}
    />
  );
}
