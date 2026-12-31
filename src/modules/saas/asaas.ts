import "server-only";
import { ErroNegocio } from "@/lib/result";

export type ResultadoCobrancaAsaas = {
  modo: "ASAAS" | "SIMULACAO";
  asaasCustomerId?: string;
  asaasPaymentId?: string;
  linkPagamento: string;
};

function fallbackSimulacaoOuErro(referenciaExterna: string, customerId?: string): ResultadoCobrancaAsaas {
  if (process.env.NODE_ENV === "production") {
    throw new ErroNegocio(
      "Gateway de pagamento (Asaas) indisponível ou não configurado no servidor. Tente novamente em instantes ou contate o suporte.",
    );
  }
  return {
    modo: "SIMULACAO",
    asaasCustomerId: customerId,
    linkPagamento: `https://cobranca.simulada.ntcrm/${referenciaExterna}`,
  };
}

/**
 * Cria cliente (se ainda não existir) e cobrança PIX/Boleto/Cartão no Asaas.
 * Em produção, nunca gera link de cobrança simulado quando ASAAS_API_KEY falta ou a API falha (FUN-02).
 */
export async function criarCobrancaAsaas(params: {
  empresaNome: string;
  emailGestor: string;
  asaasCustomerIdAtual?: string | null;
  descricao: string;
  valor: number;
  vencimento: Date;
  referenciaExterna: string;
}): Promise<ResultadoCobrancaAsaas> {
  const apiKey = process.env.ASAAS_API_KEY;
  if (!apiKey) {
    return fallbackSimulacaoOuErro(params.referenciaExterna);
  }

  const baseUrl = (process.env.ASAAS_BASE_URL || "https://sandbox.asaas.com/api/v3").replace(/\/$/, "");
  const headers = { access_token: apiKey, "Content-Type": "application/json" };

  let customerId = params.asaasCustomerIdAtual ?? undefined;
  if (!customerId) {
    const rCust = await fetch(`${baseUrl}/customers`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: params.empresaNome,
        email: params.emailGestor,
      }),
    });
    if (rCust.ok) {
      const cust = (await rCust.json()) as { id?: string };
      customerId = cust.id;
    }
  }

  if (!customerId) {
    return fallbackSimulacaoOuErro(params.referenciaExterna);
  }

  const rPay = await fetch(`${baseUrl}/payments`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      customer: customerId,
      billingType: "UNDEFINED",
      value: params.valor,
      dueDate: params.vencimento.toISOString().slice(0, 10),
      description: params.descricao,
      externalReference: params.referenciaExterna,
    }),
  });

  if (!rPay.ok) {
    return fallbackSimulacaoOuErro(params.referenciaExterna, customerId);
  }

  const pay = (await rPay.json()) as { id?: string; invoiceUrl?: string; bankSlipUrl?: string };
  const link = pay.invoiceUrl ?? pay.bankSlipUrl;
  if (!link) {
    return fallbackSimulacaoOuErro(params.referenciaExterna, customerId);
  }
  return {
    modo: "ASAAS",
    asaasCustomerId: customerId,
    asaasPaymentId: pay.id,
    linkPagamento: link,
  };
}
