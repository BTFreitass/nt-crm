"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import { exigirGestaoConsorcio } from "@/modules/consorcios/consorcios.policy";

/** Item 29: Salva as configurações de apresentação como template padrão da empresa. */
export async function salvarTemplateApresentacaoAction(
  perfil: Perfil,
  template: Record<string, unknown>,
): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirGestaoConsorcio(ctx);
    await prisma.empresa.update({
      where: { id: ctx.empresaId },
      data: { templateApresentacaoConsorcio: template as Prisma.InputJsonValue },
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return { ok: true };
  });
}

/** Item 35: Cadastra ou atualiza uma Carta Contemplada na Vitrine Pública da empresa. */
export async function salvarCartaContempladaAction(
  perfil: Perfil,
  dados: {
    administradora: string;
    tipoBem: string;
    valorCredito: number;
    valorEntrada: number;
    parcelasRestantes: number;
    valorParcela: number;
    observacoes?: string;
    destaque?: boolean;
  },
): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirGestaoConsorcio(ctx);
    if (!dados.administradora.trim()) throw new ErroNegocio("Informe a administradora.");
    if (!(dados.valorCredito > 0)) throw new ErroNegocio("Informe o valor do crédito.");
    const criada = await prisma.cartaContempladaVitrine.create({
      data: {
        empresaId: ctx.empresaId,
        administradora: dados.administradora.trim(),
        tipoBem: dados.tipoBem || "IMOVEL",
        valorCredito: dados.valorCredito,
        valorEntrada: Math.max(0, dados.valorEntrada),
        parcelasRestantes: Math.max(1, Math.round(dados.parcelasRestantes)),
        valorParcela: Math.max(0, dados.valorParcela),
        observacoes: dados.observacoes?.trim() || null,
        destaque: Boolean(dados.destaque),
      },
      select: { id: true },
    });
    revalidatePath("/consorcio/grupos");
    return criada;
  });
}

export async function excluirCartaContempladaAction(
  perfil: Perfil,
  id: string,
): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirGestaoConsorcio(ctx);
    await prisma.cartaContempladaVitrine.deleteMany({
      where: { id, empresaId: ctx.empresaId },
    });
    revalidatePath("/consorcio/grupos");
    return { ok: true };
  });
}
