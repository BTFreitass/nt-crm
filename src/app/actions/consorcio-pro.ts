"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import type { ParametrosSimulacaoPro } from "@/modules/consorcios/motor-pro";
import {
  alterarStatusSimulacaoConsorcio,
  atualizarStatusComissaoConsorcio,
  criarComissaoConsorcio,
  duplicarSimulacaoConsorcio,
  excluirGrupoConsorcio,
  excluirSimulacaoConsorcio,
  salvarGrupoConsorcio,
  salvarSimulacaoConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";

export async function salvarSimulacaoConsorcioAction(
  perfil: Perfil,
  dados: {
    id?: string | null;
    nome: string;
    clienteNome: string;
    clienteTelefone?: string | null;
    clienteEmail?: string | null;
    leadId?: string | null;
    status?: string;
    parametros: ParametrosSimulacaoPro;
  },
) {
  return executar(async () => {
    const res = await salvarSimulacaoConsorcio(await exigirContexto(perfil), dados);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return res;
  });
}

export async function alterarStatusSimulacaoAction(perfil: Perfil, id: string, status: string) {
  return executar(async () => {
    await alterarStatusSimulacaoConsorcio(await exigirContexto(perfil), id, status);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function duplicarSimulacaoAction(perfil: Perfil, id: string) {
  return executar(async () => {
    const res = await duplicarSimulacaoConsorcio(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return res;
  });
}

export async function excluirSimulacaoAction(perfil: Perfil, id: string) {
  return executar(async () => {
    await excluirSimulacaoConsorcio(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function salvarGrupoConsorcioAction(
  perfil: Perfil,
  dados: Parameters<typeof salvarGrupoConsorcio>[1],
) {
  return executar(async () => {
    const id = await salvarGrupoConsorcio(await exigirContexto(perfil), dados);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return id;
  });
}

export async function excluirGrupoConsorcioAction(perfil: Perfil, id: string) {
  return executar(async () => {
    await excluirGrupoConsorcio(await exigirContexto(perfil), id);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function criarComissaoConsorcioAction(
  perfil: Perfil,
  dados: Parameters<typeof criarComissaoConsorcio>[1],
) {
  return executar(async () => {
    const id = await criarComissaoConsorcio(await exigirContexto(perfil), dados);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return id;
  });
}

export async function atualizarStatusComissaoConsorcioAction(
  perfil: Perfil,
  id: string,
  status: "PENDENTE" | "APROVADA" | "RECEBIDA" | "PAGA" | "CANCELADA",
  motivoCancelamento?: string,
) {
  return executar(async () => {
    await atualizarStatusComissaoConsorcio(await exigirContexto(perfil), id, status, motivoCancelamento);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}
