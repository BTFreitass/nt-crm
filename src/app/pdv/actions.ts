"use server";

import { revalidatePath } from "next/cache";
import type { StatusPlantao } from "@/generated/prisma/enums";
import { auth, exigirContexto } from "@/lib/auth";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { alterarStatusPlantao, fazerCheckIn, pularVezPlantao, registrarVisitantePdv } from "@/modules/pdv/pdv.service";

function revalidar() {
  revalidatePath("/pdv");
  revalidatePath("/pdv/recepcao");
  revalidatePath("/pdv/corretor-da-vez");
  revalidatePath("/gestor/plantao");
}

/** FUN-18: resolve explicitamente PDV ou GESTOR (não depende de perfilAtivo stale em outra aba). */
async function exigirCtx() {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) throw new ErroNegocio("Sessão expirada.");
  if (u.perfis.includes("PDV")) return exigirContexto("PDV");
  if (u.perfis.includes("GESTOR") || u.superAdmin) return exigirContexto("GESTOR");
  throw new ErroNegocio("Seu perfil não tem acesso ao Ponto de Venda / Plantão.");
}

export async function checkInAction(dados: unknown): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const ctx = await exigirCtx();
    const id = await fazerCheckIn(ctx, dados);
    revalidar();
    return { id };
  });
}

export async function alterarStatusPlantaoAction(plantaoId: string, status: StatusPlantao): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirCtx();
    await alterarStatusPlantao(ctx, plantaoId, status);
    revalidar();
    return undefined;
  });
}

export async function pularVezAction(plantaoId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirCtx();
    await pularVezPlantao(ctx, plantaoId);
    revalidar();
    return undefined;
  });
}

export async function registrarVisitanteAction(dados: unknown): Promise<Resultado<{ leadId: string; corretorNome: string | null }>> {
  return executar(async () => {
    const ctx = await exigirCtx();
    const res = await registrarVisitantePdv(ctx, dados);
    revalidar();
    return res;
  });
}
