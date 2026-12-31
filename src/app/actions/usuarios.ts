"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto, unstable_update } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { alternarAtivoUsuario, excluirUsuario, salvarUsuario, trocarSenha } from "@/modules/usuarios/usuarios.service";

export async function salvarUsuarioAction(perfil: Perfil, id: string | null, dados: unknown): Promise<Resultado<string>> {
  return executar(async () => {
    const r = await salvarUsuario(await exigirContexto(perfil), id, dados);
    revalidatePath("/", "layout");
    return r;
  });
}

export async function alternarAtivoUsuarioAction(perfil: Perfil, id: string, ativo: boolean): Promise<Resultado<undefined>> {
  return executar(async () => {
    await alternarAtivoUsuario(await exigirContexto(perfil), id, ativo);
    revalidatePath("/", "layout");
    return undefined;
  });
}

export async function excluirUsuarioAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await excluirUsuario(await exigirContexto(perfil), id);
    revalidatePath("/", "layout");
    return undefined;
  });
}

export async function trocarSenhaAction(perfil: Perfil, dados: unknown): Promise<Resultado<undefined>> {
  return executar(async () => {
    const { versaoSessao } = await trocarSenha(await exigirContexto(perfil), dados);
    await unstable_update({ versaoSessao } as never);
    return undefined;
  });
}
