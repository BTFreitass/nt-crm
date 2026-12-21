"use server";

import { executar, type Resultado } from "@/lib/result";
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
  return executar(async () => capturarLeadPortalEmpresa(slug, dados));
}
