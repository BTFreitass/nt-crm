"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import {
  atualizarTarefa,
  concluirTarefa,
  consultarDisponibilidadeDia,
  criarTarefa,
  excluirTarefa,
} from "@/modules/tarefas/tarefas.service";

async function comPerfil<T>(perfil: Perfil, fn: (ctx: Awaited<ReturnType<typeof exigirContexto>>) => Promise<T>): Promise<Resultado<T>> {
  return executar(async () => {
    const r = await fn(await exigirContexto(perfil));
    revalidatePath(PAINEIS[perfil].rota, "layout");
    // Revalida também agendas de outros painéis que compartilham a grade do Gestor/Coordenador
    revalidatePath("/gestor/agenda");
    revalidatePath("/coordenador/agenda");
    revalidatePath("/corretor/agenda");
    revalidatePath("/imobiliaria/agenda");
    revalidatePath("/consorcio/agenda");
    revalidatePath("/pdv/agenda");
    revalidatePath("/correspondente/agenda");
    return r;
  });
}

export async function criarCompromissoAgendaAction(perfil: Perfil, leadId: string | null, dados: unknown) {
  return comPerfil(perfil, async (ctx) => {
    const t = await criarTarefa(ctx, leadId, dados);
    return { id: t.id };
  });
}

export async function atualizarCompromissoAgendaAction(
  perfil: Perfil,
  id: string,
  dados: unknown,
  leadId?: string | null,
) {
  return comPerfil(perfil, async (ctx) => {
    const t = await atualizarTarefa(ctx, id, dados, leadId);
    return { id: t.id };
  });
}

export async function excluirCompromissoAgendaAction(perfil: Perfil, id: string) {
  return comPerfil(perfil, (ctx) => excluirTarefa(ctx, id));
}

export async function concluirCompromissoAgendaAction(perfil: Perfil, id: string, concluida: boolean) {
  return comPerfil(perfil, (ctx) => concluirTarefa(ctx, id, concluida));
}

export async function consultarDisponibilidadeDiaAction(
  perfil: Perfil,
  dia: string,
  participanteId?: string | null,
  ignorarTarefaId?: string | null,
) {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    return consultarDisponibilidadeDia(ctx, dia, participanteId, ignorarTarefaId);
  });
}
