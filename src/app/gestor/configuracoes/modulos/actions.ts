"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executar, type Resultado } from "@/lib/result";
import { CHAVES_MODULO_VALIDAS, normalizarModulosPorPerfil, type ModulosPorPerfil } from "@/lib/modulos";
import { TODOS_OS_PERFIS } from "@/lib/paineis";
import { registrarHistorico } from "@/modules/historico/historico.service";

const PERFIS_VALIDOS = new Set<string>(TODOS_OS_PERFIS);

export async function salvarModulosDesativadosAction(
  desativados: string[],
  porPerfil?: ModulosPorPerfil,
): Promise<Resultado<{ modulosDesativados: string[]; modulosDesativadosPorPerfil: ModulosPorPerfil }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const filtrados = [...new Set(desativados.filter((k) => CHAVES_MODULO_VALIDAS.has(k)))];

    const atual = await prisma.empresa.findUnique({
      where: { id: ctx.empresaId },
      select: { modulosDesativados: true, modulosDesativadosPorPerfil: true },
    });

    let mapaPorPerfil: ModulosPorPerfil = normalizarModulosPorPerfil(atual?.modulosDesativadosPorPerfil);
    if (porPerfil !== undefined) {
      const limpo: ModulosPorPerfil = {};
      for (const [perfil, lista] of Object.entries(porPerfil)) {
        if (!PERFIS_VALIDOS.has(perfil) || !Array.isArray(lista)) continue;
        const validos = [...new Set(lista.filter((k) => CHAVES_MODULO_VALIDAS.has(k)))];
        if (validos.length > 0) limpo[perfil] = validos;
      }
      mapaPorPerfil = limpo;
    }

    await prisma.$transaction(async (tx) => {
      await tx.empresa.update({
        where: { id: ctx.empresaId },
        data: {
          modulosDesativados: filtrados,
          modulosDesativadosPorPerfil: mapaPorPerfil,
        },
      });
      await registrarHistorico(
        tx,
        ctx,
        "Empresa",
        ctx.empresaId,
        "módulos do sistema",
        (atual?.modulosDesativados ?? []).join(", ") || "Todos ativos",
        `Global: ${filtrados.join(", ") || "Todos ativos"} | Por perfil: ${Object.keys(mapaPorPerfil).length} perfil(is)`,
      );
    });

    revalidatePath("/", "layout");
    return { modulosDesativados: filtrados, modulosDesativadosPorPerfil: mapaPorPerfil };
  });
}
