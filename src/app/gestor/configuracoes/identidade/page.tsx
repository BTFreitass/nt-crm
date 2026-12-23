import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizarPortalConfig } from "@/modules/portal/portal-config";
import { FormIdentidade } from "@/components/configuracoes/FormIdentidade";

export const metadata: Metadata = { title: "Identidade Visual (White-Label)" };

export default async function GestorIdentidadePage() {
  const ctx = await exigirContexto("GESTOR");
  const emp = await prisma.empresa.findUnique({
    where: { id: ctx.empresaId },
    select: { nome: true, slug: true, logoUrl: true, corPrimaria: true, pixelMetaId: true, googleTagId: true, portalConfig: true },
  });

  return (
    <FormIdentidade
      inicial={{
        nome: emp?.nome ?? "NT CRM",
        slug: emp?.slug ?? "",
        logoUrl: emp?.logoUrl ?? "",
        corPrimaria: emp?.corPrimaria ?? "#e3261c",
        pixelMetaId: emp?.pixelMetaId ?? "",
        googleTagId: emp?.googleTagId ?? "",
        portalConfig: normalizarPortalConfig(emp?.portalConfig),
      }}
    />
  );
}
