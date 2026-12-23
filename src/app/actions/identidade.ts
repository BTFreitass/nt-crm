"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executar, type Resultado } from "@/lib/result";
import { normalizarPortalConfig, type PortalConfig } from "@/modules/portal/portal-config";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export async function salvarIdentidadeAction(dados: {
  nome: string;
  logoUrl?: string;
  corPrimaria?: string;
  pixelMetaId?: string;
  googleTagId?: string;
  portalConfig?: Partial<PortalConfig>;
}): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const nome = dados.nome.trim();
    if (nome.length < 2) throw new Error("Informe o nome comercial da empresa.");

    const logoLimpa = dados.logoUrl?.trim() || null;
    if (logoLimpa && !/^https?:\/\//i.test(logoLimpa) && !logoLimpa.startsWith("/")) {
      throw new Error("A URL da logo deve começar com https:// ou /.");
    }

    const corLimpa = dados.corPrimaria?.trim() || null;
    if (corLimpa && !HEX_RE.test(corLimpa)) {
      throw new Error("Informe uma cor válida em formato hexadecimal (ex.: #e3261c).");
    }

    const pixelLimpo = dados.pixelMetaId?.replace(/[^\d]/g, "").slice(0, 30) || null;
    const gtmLimpo = dados.googleTagId?.trim().replace(/[^a-zA-Z0-9-]/g, "").slice(0, 30) || null;

    const portalConfigLimpo = dados.portalConfig
      ? (normalizarPortalConfig(dados.portalConfig) as unknown as Prisma.InputJsonValue)
      : undefined;

    const atualizada = await prisma.empresa.update({
      where: { id: ctx.empresaId },
      data: {
        nome,
        logoUrl: logoLimpa,
        corPrimaria: corLimpa,
        ...(dados.pixelMetaId !== undefined ? { pixelMetaId: pixelLimpo } : {}),
        ...(dados.googleTagId !== undefined ? { googleTagId: gtmLimpo } : {}),
        ...(portalConfigLimpo !== undefined ? { portalConfig: portalConfigLimpo } : {}),
      },
      select: { slug: true },
    });

    revalidatePath("/", "layout");
    if (atualizada.slug) {
      revalidatePath(`/entrar/${atualizada.slug}`);
      revalidatePath(`/vitrine/${atualizada.slug}`);
    }
    return undefined;
  });
}
