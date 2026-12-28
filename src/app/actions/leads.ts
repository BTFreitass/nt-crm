"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import {
  anonimizarPessoaDoLead,
  atualizarDadosLead,
  criarLead,
  excluirLead,
  marcarPerdido,
  registrarInteracao,
  transferirLead,
  verificarDuplicidade,
} from "@/modules/leads/leads.service";
import { concluirTarefa, criarTarefa } from "@/modules/tarefas/tarefas.service";

async function comPerfil<T>(perfil: Perfil, fn: (ctx: Awaited<ReturnType<typeof exigirContexto>>) => Promise<T>): Promise<Resultado<T>> {
  return executar(async () => {
    const r = await fn(await exigirContexto(perfil));
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return r;
  });
}

export async function criarLeadAction(perfil: Perfil, dados: unknown) {
  return comPerfil(perfil, (ctx) => criarLead(ctx, dados));
}
export async function atualizarLeadAction(perfil: Perfil, id: string, dados: unknown) {
  return comPerfil(perfil, (ctx) => atualizarDadosLead(ctx, id, dados));
}
export async function registrarInteracaoAction(perfil: Perfil, leadId: string, dados: unknown) {
  return comPerfil(perfil, async (ctx) => void (await registrarInteracao(ctx, leadId, dados)));
}
export async function criarTarefaAction(perfil: Perfil, leadId: string | null, dados: unknown) {
  return comPerfil(perfil, async (ctx) => void (await criarTarefa(ctx, leadId, dados)));
}
export async function concluirTarefaAction(perfil: Perfil, id: string, concluida: boolean) {
  return comPerfil(perfil, (ctx) => concluirTarefa(ctx, id, concluida));
}
export async function transferirLeadAction(perfil: Perfil, id: string, corretorId: string) {
  return comPerfil(perfil, (ctx) => transferirLead(ctx, id, corretorId));
}
export async function marcarPerdidoAction(perfil: Perfil, id: string, motivo: string) {
  return comPerfil(perfil, (ctx) => marcarPerdido(ctx, id, motivo));
}
export async function excluirLeadAction(perfil: Perfil, id: string) {
  return comPerfil(perfil, (ctx) => excluirLead(ctx, id));
}
export async function anonimizarLeadLgpdAction(perfil: Perfil, id: string) {
  return comPerfil(perfil, (ctx) => anonimizarPessoaDoLead(ctx, id));
}
export async function verificarDuplicidadeAction(perfil: Perfil, dados: { cpf?: string; cnpj?: string; telefone?: string; email?: string }) {
  return executar(async () => verificarDuplicidade(await exigirContexto(perfil), dados));
}
