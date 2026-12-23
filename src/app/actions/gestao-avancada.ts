"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";

/** Item 43: Salva investimento mensal em um canal de marketing (Meta Ads, Google, OLX, etc.). */
export async function salvarInvestimentoMarketingAction(dados: {
  competencia: string;
  canal: string;
  valorInvestido: number;
}): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const canal = dados.canal.trim();
    if (!canal) throw new ErroNegocio("Informe o canal de marketing.");
    await prisma.investimentoMarketing.upsert({
      where: {
        empresaId_competencia_canal: {
          empresaId: ctx.empresaId,
          competencia: dados.competencia,
          canal,
        },
      },
      create: {
        empresaId: ctx.empresaId,
        competencia: dados.competencia,
        canal,
        valorInvestido: Math.max(0, dados.valorInvestido),
      },
      update: { valorInvestido: Math.max(0, dados.valorInvestido) },
    });
    revalidatePath("/gestor/dashboards");
    return { ok: true };
  });
}

/** Item 45: Cria um Squad / Equipe com metas coletivas. */
export async function criarSquadAction(dados: {
  nome: string;
  metaVgv: number;
  metaPastas: number;
  membroIds: string[];
}): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    if (dados.nome.trim().length < 2) throw new ErroNegocio("Informe o nome da equipe / squad.");
    const criado = await prisma.equipeSquad.create({
      data: {
        empresaId: ctx.empresaId,
        nome: dados.nome.trim(),
        metaVgv: Math.max(0, dados.metaVgv),
        metaPastas: Math.max(0, Math.round(dados.metaPastas)),
        membroIds: dados.membroIds,
      },
      select: { id: true },
    });
    revalidatePath("/gestor/dashboards");
    return criado;
  });
}

export async function excluirSquadAction(id: string): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    await prisma.equipeSquad.deleteMany({ where: { id, empresaId: ctx.empresaId } });
    revalidatePath("/gestor/dashboards");
    return { ok: true };
  });
}
