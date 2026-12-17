"use server";

import { revalidatePath } from "next/cache";
import type { Perfil, Processo } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import {
  atualizarSituacao,
  criarColunaRapida,
  criarSituacao,
  excluirColunaRapida,
  excluirSituacao,
  mover,
  renomearColunaRapida,
  reordenarColunasRapido,
  reordenarSituacoes,
  type EntidadeWorkflow,
} from "@/modules/workflow/workflow.service";
import { marcarPerdido } from "@/modules/leads/leads.service";
import { registrarParecer } from "@/modules/precadastros/precadastros.service";
import { cancelarReserva } from "@/modules/reservas/reservas.cancelamento";
import { cancelarRepasse } from "@/modules/repasses/repasses.service";
import { cancelarComissao } from "@/modules/comissoes/comissoes.service";
import type { SituacaoInput } from "@/modules/workflow/workflow.schema";

const revalidar = () => revalidatePath("/gestor/configuracoes/workflow");

export async function salvarSituacaoAction(id: string | null, dados: SituacaoInput): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    if (id) await atualizarSituacao(ctx, id, dados);
    else await criarSituacao(ctx, dados);
    revalidar();
    return undefined;
  });
}

export async function reordenarSituacoesAction(processo: Processo, ids: string[]): Promise<Resultado<undefined>> {
  return executar(async () => {
    await reordenarSituacoes(await exigirContexto("GESTOR"), processo, ids);
    revalidar();
    return undefined;
  });
}

export async function excluirSituacaoAction(id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await excluirSituacao(await exigirContexto("GESTOR"), id);
    revalidar();
    return undefined;
  });
}

export async function criarColunaKanbanAction(
  perfil: Perfil,
  entidade: EntidadeWorkflow,
  nome: string,
  cor: string,
  permiteAnexoEtapa = false,
): Promise<Resultado<{ id: string; nome: string; cor: string; permiteAnexoEtapa: boolean }>> {
  return executar(async () => {
    const s = await criarColunaRapida(await exigirContexto(perfil), entidade, nome, cor, permiteAnexoEtapa);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    revalidar();
    return { id: s.id, nome: s.nome, cor: s.cor, permiteAnexoEtapa: s.permiteAnexoEtapa };
  });
}

export async function renomearColunaKanbanAction(
  perfil: Perfil,
  id: string,
  nome: string,
  cor: string,
  permiteAnexoEtapa?: boolean,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    await renomearColunaRapida(await exigirContexto(perfil), id, nome, cor, permiteAnexoEtapa);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    revalidar();
    return undefined;
  });
}

export async function excluirColunaKanbanAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await excluirColunaRapida(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    revalidar();
    return undefined;
  });
}

export async function reordenarColunasKanbanAction(perfil: Perfil, entidade: EntidadeWorkflow, ids: string[]): Promise<Resultado<undefined>> {
  return executar(async () => {
    await reordenarColunasRapido(await exigirContexto(perfil), entidade, ids);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    revalidar();
    return undefined;
  });
}

/** Move um lead de situação (kanban, ficha). */
export async function moverLeadAction(perfil: Perfil, leadId: string, situacaoId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await mover(await exigirContexto(perfil), "Lead", leadId, situacaoId);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

/** Move qualquer registro com workflow (lead, pré-cadastro, reserva). */
export async function moverAction(perfil: Perfil, entidade: EntidadeWorkflow, id: string, situacaoId: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await mover(await exigirContexto(perfil), entidade, id, situacaoId);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

/** Move para uma situação que cancela, registrando o motivo (perda, reprovação, cancelamento). */
export async function cancelarAction(perfil: Perfil, entidade: EntidadeWorkflow, id: string, situacaoId: string, motivo: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    if (entidade === "Lead") await marcarPerdido(ctx, id, motivo);
    else if (entidade === "Reserva") await cancelarReserva(ctx, id, motivo, situacaoId);
    else if (entidade === "Repasse") await cancelarRepasse(ctx, id, motivo, situacaoId);
    else if (entidade === "Comissao") await cancelarComissao(ctx, id, motivo, situacaoId);
    else {
      await registrarParecer(ctx, id, { parecer: motivo, valorAvaliacao: null, valorFinanciamento: null, subsidio: null, prazoMeses: null, taxaJuros: null });
      await mover(ctx, entidade, id, situacaoId);
    }
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}
