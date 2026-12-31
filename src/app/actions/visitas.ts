"use server";

import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { exigirLimiteIpAction, extrairIpHeaders } from "@/lib/protecao-ip";
import { executar, type Resultado } from "@/lib/result";
import {
  assinarTermoVisitaPublico,
  criarTermoVisita,
  listarTermosVisitaLead,
  type TermoVisitaResumo,
} from "@/modules/visitas/visitas.service";

export async function criarTermoVisitaAction(
  perfil: Perfil,
  dados: {
    leadId: string;
    clienteNome: string;
    clienteCpf?: string | null;
    clienteTelefone?: string | null;
    empreendimentoNome: string;
    imovelDescricao?: string | null;
    dataVisita?: string | null;
    observacoes?: string | null;
    assinaturaDataUrl?: string | null;
  },
): Promise<Resultado<TermoVisitaResumo>> {
  return executar(async () => criarTermoVisita(await exigirContexto(perfil), dados));
}

export async function listarTermosVisitaLeadAction(
  perfil: Perfil,
  leadId: string,
): Promise<Resultado<TermoVisitaResumo[]>> {
  return executar(async () => listarTermosVisitaLead(await exigirContexto(perfil), leadId));
}

export async function assinarTermoVisitaPublicoAction(
  token: string,
  assinaturaDataUrl: string,
): Promise<Resultado<{ assinadoEm: string }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "assinar_visita",
      rota: "/visita",
      limite: 15,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    const ip = await extrairIpHeaders();
    return assinarTermoVisitaPublico(token, assinaturaDataUrl, ip);
  });
}
