"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { normalizarDominioProprio, normalizarPortalConfig, type PortalConfig } from "@/modules/portal/portal-config";
import { invalidarCacheDominios, verificarDnsDominio } from "@/modules/portal/dominio.service";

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
    if (nome.length < 2) throw new ErroNegocio("Informe o nome comercial da empresa.");

    const logoLimpa = dados.logoUrl?.trim() || null;
    if (logoLimpa && !/^https?:\/\//i.test(logoLimpa) && !logoLimpa.startsWith("/")) {
      throw new ErroNegocio("A URL da logo deve começar com https:// ou /.");
    }

    const corLimpa = dados.corPrimaria?.trim() || null;
    if (corLimpa && !HEX_RE.test(corLimpa)) {
      throw new ErroNegocio("Informe uma cor válida em formato hexadecimal (ex.: #e3261c).");
    }

    const pixelLimpo = dados.pixelMetaId?.replace(/[^\d]/g, "").slice(0, 30) || null;
    const gtmLimpo = dados.googleTagId?.trim().replace(/[^a-zA-Z0-9-]/g, "").slice(0, 30) || null;

    const portalConfigLimpo = dados.portalConfig
      ? (normalizarPortalConfig(dados.portalConfig) as unknown as Prisma.InputJsonValue)
      : undefined;

    if (dados.portalConfig && dados.portalConfig.dominioProprio !== undefined) {
      const bruto = dados.portalConfig.dominioProprio.trim();
      const domNorm = normalizarDominioProprio(bruto);
      if (bruto && !domNorm) {
        throw new ErroNegocio("Domínio próprio inválido. Use apenas o endereço (ex.: crm.suaimobiliaria.com.br).");
      }
      if (domNorm) {
        const alvoSemWww = domNorm.startsWith("www.") ? domNorm.slice(4) : domNorm;
        const outras = await prisma.empresa.findMany({
          where: { id: { not: ctx.empresaId }, ativa: true },
          select: { nome: true, portalConfig: true },
        });
        const conflito = outras.find((o) => {
          const d = normalizarPortalConfig(o.portalConfig).dominioProprio;
          return d && (d.startsWith("www.") ? d.slice(4) : d) === alvoSemWww;
        });
        if (conflito) {
          throw new ErroNegocio(`O domínio ${domNorm} já está vinculado a outra imobiliária.`);
        }
      }
    }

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

    invalidarCacheDominios();
    revalidatePath("/", "layout");
    if (atualizada.slug) {
      revalidatePath(`/entrar/${atualizada.slug}`);
      revalidatePath(`/vitrine/${atualizada.slug}`);
    }
    return undefined;
  });
}

export async function verificarDnsDominioAction(dominio: string) {
  return executar(async () => {
    await exigirContexto("GESTOR");
    return verificarDnsDominio(dominio);
  });
}
