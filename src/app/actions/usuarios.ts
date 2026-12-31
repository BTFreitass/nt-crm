"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto, signOut } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import {
  alternarAtivoUsuario,
  excluirUsuario,
  redefinirSenhaAleatoriaUsuario,
  salvarUsuarioComSenha,
  trocarSenha,
} from "@/modules/usuarios/usuarios.service";

export async function salvarUsuarioAction(
  perfil: Perfil,
  id: string | null,
  dados: unknown,
): Promise<Resultado<{ id: string; senhaGerada?: string }>> {
  return executar(async () => {
    const r = await salvarUsuarioComSenha(await exigirContexto(perfil), id, dados);
    revalidatePath("/", "layout");
    return r;
  });
}

export async function redefinirSenhaAleatoriaAction(
  perfil: Perfil,
  id: string,
): Promise<Resultado<{ senhaGerada: string }>> {
  return executar(async () => {
    const r = await redefinirSenhaAleatoriaUsuario(await exigirContexto(perfil), id);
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

/** 3.1: Após trocar a senha, encerra a sessão atual (sem usar unstable_update) e redireciona para o login. */
export async function trocarSenhaAction(perfil: Perfil, dados: unknown): Promise<Resultado<{ destino: string }>> {
  return executar(async () => {
    await trocarSenha(await exigirContexto(perfil), dados);
    await signOut({ redirect: false });
    return { destino: "/login?senhaAlterada=1" };
  });
}
