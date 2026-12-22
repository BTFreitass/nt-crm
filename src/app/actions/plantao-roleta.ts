"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executar, type Resultado } from "@/lib/result";

export async function alternarOnlineRoletaAction(online: boolean): Promise<Resultado<{ online: boolean }>> {
  return executar(async () => {
    const ctx = await exigirContexto("CORRETOR");
    await prisma.usuario.update({
      where: { id: ctx.usuarioId },
      data: { onlineRoleta: online },
    });
    revalidatePath("/corretor", "layout");
    return { online };
  });
}
