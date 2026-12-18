"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import {
  atualizarClientePreCadastro,
  atualizarObservacoesDocumentacao,
  atualizarPreCadastro,
  criarPreCadastro,
  excluirPreCadastro,
  registrarParecer,
  transferirCorretorPreCadastro,
} from "@/modules/precadastros/precadastros.service";

async function comPerfil<T>(perfil: Perfil, fn: (ctx: Awaited<ReturnType<typeof exigirContexto>>) => Promise<T>): Promise<Resultado<T>> {
  return executar(async () => {
    const r = await fn(await exigirContexto(perfil));
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return r;
  });
}

export async function criarPreCadastroAction(perfil: Perfil, dados: unknown) {
  return comPerfil(perfil, (ctx) => criarPreCadastro(ctx, dados));
}
export async function atualizarPreCadastroAction(perfil: Perfil, id: string, dados: unknown) {
  return comPerfil(perfil, (ctx) => atualizarPreCadastro(ctx, id, dados));
}
export async function parecerAction(perfil: Perfil, id: string, dados: unknown) {
  return comPerfil(perfil, (ctx) => registrarParecer(ctx, id, dados));
}
export async function atualizarClientePreCadastroAction(perfil: Perfil, id: string, dados: unknown) {
  return comPerfil(perfil, (ctx) => atualizarClientePreCadastro(ctx, id, dados));
}
export async function atualizarObservacoesDocumentacaoAction(perfil: Perfil, id: string, texto: string) {
  return comPerfil(perfil, (ctx) => atualizarObservacoesDocumentacao(ctx, id, texto));
}
export async function transferirCorretorPreCadastroAction(perfil: Perfil, id: string, novoCorretorId: string) {
  return comPerfil(perfil, (ctx) => transferirCorretorPreCadastro(ctx, id, novoCorretorId));
}
export async function excluirPreCadastroAction(perfil: Perfil, id: string) {
  return comPerfil(perfil, (ctx) => excluirPreCadastro(ctx, id));
}
