"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { executar, ErroNegocio, type Resultado } from "@/lib/result";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import {
  atualizarStatusErroSuperAdmin,
  responderErroSuperAdmin,
  type StatusErroSistema,
} from "@/modules/mensagens/mensagens.service";

async function exigirSuperAdminId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id || !(await verificarSuperAdmin(id))) {
    throw new ErroNegocio("Acesso restrito ao Super-Admin.");
  }
  return id;
}

export async function atualizarStatusErroAction(
  mensagemId: string,
  status: StatusErroSistema,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    await exigirSuperAdminId();
    await atualizarStatusErroSuperAdmin(mensagemId, status);
    revalidatePath("/super-admin/erros");
    revalidatePath("/super-admin");
    return undefined;
  });
}

export async function responderErroAction(
  empresaId: string,
  destinatarioId: string,
  texto: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const superAdminId = await exigirSuperAdminId();
    await responderErroSuperAdmin(superAdminId, empresaId, destinatarioId, texto);
    revalidatePath("/super-admin/erros");
    return undefined;
  });
}
