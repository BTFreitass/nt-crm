"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { criarCobrancaAsaas } from "@/modules/saas/asaas";

/** Item 21: Gera (ou abre) link de cobrança automática Pix/Boleto/Cartão via Asaas para uma fatura em aberto. */
export async function gerarLinkPagamentoFaturaAction(
  faturaId: string,
): Promise<Resultado<{ linkPagamento: string; modo: "ASAAS" | "SIMULACAO" }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const fatura = await prisma.faturaSaaS.findFirst({
      where: { id: faturaId, empresaId: ctx.empresaId },
      include: { empresa: { select: { id: true, nome: true, asaasCustomerId: true } } },
    });
    if (!fatura) throw new ErroNegocio("Fatura não encontrada.");
    if (fatura.status === "PAGA") throw new ErroNegocio("Esta fatura já está paga.");
    if (fatura.linkPagamento && !fatura.linkPagamento.includes("cobranca.simulada.ntcrm")) {
      return { linkPagamento: fatura.linkPagamento, modo: "ASAAS" };
    }

    const cobranca = await criarCobrancaAsaas({
      empresaNome: fatura.empresa.nome,
      emailGestor: ctx.email,
      asaasCustomerIdAtual: fatura.empresa.asaasCustomerId,
      descricao: `NT CRM · Plano ${fatura.plano} (${fatura.competencia})`,
      valor: Number(fatura.valor),
      vencimento: fatura.vencimento,
      referenciaExterna: fatura.id,
    });

    await prisma.$transaction(async (tx) => {
      if (cobranca.asaasCustomerId && !fatura.empresa.asaasCustomerId) {
        await tx.empresa.update({
          where: { id: fatura.empresa.id },
          data: { asaasCustomerId: cobranca.asaasCustomerId },
        });
      }
      await tx.faturaSaaS.update({
        where: { id: fatura.id },
        data: {
          asaasPaymentId: cobranca.asaasPaymentId ?? fatura.asaasPaymentId,
          linkPagamento: cobranca.linkPagamento,
        },
      });
    });

    revalidatePath("/gestor/configuracoes/plano");
    return { linkPagamento: cobranca.linkPagamento, modo: cobranca.modo };
  });
}
