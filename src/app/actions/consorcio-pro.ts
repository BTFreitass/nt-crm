"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { executar } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import type { ParametrosSimulacaoPro } from "@/modules/consorcios/motor-pro";
import {
  alterarStatusSimulacaoConsorcio,
  atualizarPosVendaCotaConsorcio,
  atualizarStatusComissaoConsorcio,
  criarComissaoConsorcio,
  dispararAlertaAssembleiasProximas,
  duplicarSimulacaoConsorcio,
  excluirGrupoConsorcio,
  excluirSimulacaoConsorcio,
  registrarInteresseSimulacaoPublica,
  registrarLanceGrupoConsorcio,
  salvarGrupoConsorcio,
  salvarSimulacaoConsorcio,
  type RegistroLanceGrupo,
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

export async function registrarLanceGrupoAction(
  perfil: Perfil,
  grupoId: string,
  registro: RegistroLanceGrupo,
) {
  return executar(async () => {
    const lista = await registrarLanceGrupoConsorcio(await exigirContexto(perfil), grupoId, registro);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return lista;
  });
}

export async function dispararAlertaAssembleiasAction(perfil: Perfil) {
  return executar(async () => dispararAlertaAssembleiasProximas(await exigirContexto(perfil)));
}

export async function atualizarPosVendaCotaAction(
  perfil: Perfil,
  cotaId: string,
  dados: {
    parcelasPagas: number;
    etapaPosVenda: string;
    bemAdquirido?: string | null;
    novoLancePct?: number | null;
  },
) {
  return executar(async () => {
    await atualizarPosVendaCotaConsorcio(await exigirContexto(perfil), cotaId, dados);
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function registrarInteresseSimulacaoAction(
  token: string,
  dados: { nivel: string },
) {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "consorcio_interesse",
      rota: "/simulacao",
      chaveExtra: token.slice(0, 16),
      limite: 15,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 5,
      bloqueioMs: 15 * 60_000,
    });
    const res = await registrarInteresseSimulacaoPublica(token, { nivel: dados.nivel });
    revalidatePath("/consorcio/simulacoes");
    revalidatePath(`/simulacao/${token}`);
    return res;
  });
}
