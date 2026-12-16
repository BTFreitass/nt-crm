"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executar, type Resultado } from "@/lib/result";
import { CHAVES_MODULO_VALIDAS } from "@/lib/modulos";
import { registrarHistorico } from "@/modules/historico/historico.service";

export async function salvarModulosDesativadosAction(
  desativados: string[],
): Promise<Resultado<{ modulosDesativados: string[] }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const filtrados = [...new Set(desativados.filter((k) => CHAVES_MODULO_VALIDAS.has(k)))];

    const atual = await prisma.empresa.findUnique({
      where: { id: ctx.empresaId },
      select: { modulosDesativados: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.empresa.update({
        where: { id: ctx.empresaId },
        data: { modulosDesativados: filtrados },
      });
      await registrarHistorico(
        tx,
        ctx,
        "Empresa",
        ctx.empresaId,
        "módulos do sistema",
        (atual?.modulosDesativados ?? []).join(", ") || "Todos ativos",
        filtrados.join(", ") || "Todos ativos",
      );
    });

    revalidatePath("/", "layout");
    return { modulosDesativados: filtrados };
  });
}
