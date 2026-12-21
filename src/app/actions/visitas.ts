"use server";

import { headers } from "next/headers";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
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
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    return assinarTermoVisitaPublico(token, assinaturaDataUrl, ip);
  });
}
