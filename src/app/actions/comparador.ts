"use server";

import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { executar, type Resultado } from "@/lib/result";
import { criarComparadorProposta, type ItemComparacao } from "@/modules/comparador/comparador.service";

export async function criarComparadorPropostaAction(
  perfil: Perfil,
  dados: {
    leadId?: string | null;
    clienteNome: string;
    titulo: string;
    tipo: "IMOVEIS" | "FINANCIAMENTO_X_CONSORCIO";
    itens: ItemComparacao[];
  },
): Promise<Resultado<{ id: string; tokenPublico: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    return criarComparadorProposta(ctx, dados);
  });
}
