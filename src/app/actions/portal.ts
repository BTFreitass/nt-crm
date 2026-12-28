"use server";

import { executar, type Resultado } from "@/lib/result";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { capturarLeadPortalEmpresa } from "@/modules/portal/portal.service";

export async function capturarLeadPortalAction(
  slug: string,
  dados: {
    nome: string;
    telefone: string;
    interesse?: string;
    renda?: string;
    mensagem?: string;
    empreendimentoId?: string;
  },
): Promise<Resultado<{ leadId: string; corretorNome: string | null }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "portal_lead",
      rota: "/entrar",
      limite: 10,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    return capturarLeadPortalEmpresa(slug, dados);
  });
}
