"use server";

import { executar, type Resultado } from "@/lib/result";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { registrarInteresseVitrine } from "@/modules/vitrine/vitrine.service";

export async function enviarInteresseVitrineAction(
  dados: unknown,
): Promise<Resultado<{ leadId: string; corretorNome: string | null }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "vitrine_lead",
      rota: "/vitrine",
      limite: 10,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    return registrarInteresseVitrine(dados);
  });
}
