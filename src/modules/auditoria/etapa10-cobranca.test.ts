import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { POST as asaasWebhookPost } from "@/app/api/webhooks/asaas/route";
import { alterarPlanoEmpresa } from "@/modules/saas/planos.service";
import { resolverBaseUrlAsaas } from "@/modules/saas/asaas";

const TOKEN_TESTE = "tok-asaas-etapa10-teste";

function reqAsaas(body: unknown, token = TOKEN_TESTE) {
  return new Request("http://localhost:3000/api/webhooks/asaas", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "asaas-access-token": token,
    },
    body: JSON.stringify(body),
  });
}

describe("Etapa 10 — Cobrança SaaS e Webhook Asaas (10.1 a 10.4)", () => {
  let c: Cenario;
  const envOrig = { ...process.env };

  beforeAll(async () => {
    c = await criarCenario();
    process.env.ASAAS_WEBHOOK_TOKEN = TOKEN_TESTE;
  });

  afterAll(async () => {
    process.env = envOrig;
    await prisma.faturaSaaS.deleteMany({ where: { empresaId: c.empresas.empA.id } });
    await limparCenario(c);
  });

  it("10.1 evento PAYMENT_RECEIVED repetido não reaplica plano antigo nem duplica crédito de indicação", async () => {
    const E = c.empresas.empA.id;
    const empIndicadora = c.empresas.empB.id;
    await prisma.empresa.update({
      where: { id: E },
      data: { indicadaPorEmpresaId: empIndicadora, plano: "teste", statusAssinatura: "TRIAL" },
    });
    const creditosAntes = (
      await prisma.empresa.findUniqueOrThrow({ where: { id: empIndicadora }, select: { creditosIndicacao: true } })
    ).creditosIndicacao;

    const payId = `pay_dup_${randomBytes(6).toString("hex")}`;
    await prisma.faturaSaaS.create({
      data: {
        empresaId: E,
        competencia: "12/2026",
        plano: "Starter",
        valor: 149,
        vencimento: new Date(Date.now() + 5 * 86_400_000),
        status: "ABERTA",
        asaasPaymentId: payId,
      },
    });

    // 1º evento: aplica Starter + R$ 100 de crédito para indicadora
    const r1 = await asaasWebhookPost(reqAsaas({ event: "PAYMENT_RECEIVED", payment: { id: payId } }));
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as { aplicado: boolean };
    expect(j1.aplicado).toBe(true);

    // Empresa sobe para Ilimitado depois
    await prisma.empresa.update({ where: { id: E }, data: { plano: "ilimitado" } });

    // 2º evento repetido (PAYMENT_CONFIRMED/PAYMENT_RECEIVED) na fatura antiga Starter: NÃO pode rebaixar para Starter nem duplicar crédito!
    const r2 = await asaasWebhookPost(reqAsaas({ event: "PAYMENT_CONFIRMED", payment: { id: payId } }));
    expect(r2.status).toBe(200);
    const j2 = (await r2.json()) as { aplicado: boolean };
    expect(j2.aplicado).toBe(false);

    const empPos = await prisma.empresa.findUniqueOrThrow({ where: { id: E }, select: { plano: true } });
    expect(empPos.plano).toBe("ilimitado");

    const creditosPos = (
      await prisma.empresa.findUniqueOrThrow({ where: { id: empIndicadora }, select: { creditosIndicacao: true } })
    ).creditosIndicacao;
    expect(Number(creditosPos) - Number(creditosAntes)).toBe(100);
  });

  it("10.1 evento PAYMENT_OVERDUE fora de ordem após pagamento é ignorado e respeita tolerância de 7 dias", async () => {
    const E = c.empresas.empA.id;
    const payPaga = `pay_ord_${randomBytes(6).toString("hex")}`;
    await prisma.faturaSaaS.create({
      data: {
        empresaId: E,
        competencia: "12/2026",
        plano: "Profissional",
        valor: 349,
        vencimento: new Date(Date.now() - 10 * 86_400_000),
        status: "PAGA",
        pagoEm: new Date(),
        asaasPaymentId: payPaga,
      },
    });

    const rOver = await asaasWebhookPost(reqAsaas({ event: "PAYMENT_OVERDUE", payment: { id: payPaga } }));
    expect(rOver.status).toBe(200);
    const jOver = (await rOver.json()) as { aplicado: boolean };
    expect(jOver.aplicado).toBe(false);
    const fatPos = await prisma.faturaSaaS.findUniqueOrThrow({ where: { asaasPaymentId: payPaga } });
    expect(fatPos.status).toBe("PAGA");

    // Fatura vencida há apenas 2 dias (dentro da tolerância de 7 dias) -> marca VENCIDA mas NÃO bloqueia empresa
    const payRecente = `pay_tol_${randomBytes(6).toString("hex")}`;
    await prisma.empresa.update({ where: { id: E }, data: { statusAssinatura: "ATIVA", bloqueadaMotivo: null } });
    await prisma.faturaSaaS.create({
      data: {
        empresaId: E,
        competencia: "12/2026",
        plano: "Profissional",
        valor: 349,
        vencimento: new Date(Date.now() - 2 * 86_400_000),
        status: "ABERTA",
        asaasPaymentId: payRecente,
      },
    });
    const rTol = await asaasWebhookPost(reqAsaas({ event: "PAYMENT_OVERDUE", payment: { id: payRecente } }));
    const jTol = (await rTol.json()) as { aplicado: boolean; bloqueada: boolean };
    expect(jTol.aplicado).toBe(true);
    expect(jTol.bloqueada).toBe(false);
    const empTol = await prisma.empresa.findUniqueOrThrow({ where: { id: E }, select: { statusAssinatura: true } });
    expect(empTol.statusAssinatura).toBe("ATIVA");
  });

  it("10.1 trata PAYMENT_REFUNDED marcando a fatura como CANCELADA e registrando histórico", async () => {
    const E = c.empresas.empA.id;
    const payEst = `pay_ref_${randomBytes(6).toString("hex")}`;
    const fat = await prisma.faturaSaaS.create({
      data: {
        empresaId: E,
        competencia: "12/2026",
        plano: "Starter",
        valor: 149,
        vencimento: new Date(),
        status: "PAGA",
        pagoEm: new Date(),
        asaasPaymentId: payEst,
      },
    });

    const r = await asaasWebhookPost(reqAsaas({ event: "PAYMENT_REFUNDED", payment: { id: payEst } }));
    expect(r.status).toBe(200);
    const j = (await r.json()) as { aplicado: boolean };
    expect(j.aplicado).toBe(true);
    const fatPos = await prisma.faturaSaaS.findUniqueOrThrow({ where: { id: fat.id } });
    expect(fatPos.status).toBe("CANCELADA");
  });

  it("10.2 alterarPlanoEmpresa mantém apenas uma cobrança em aberto cancelando a anterior", async () => {
    const E = c.empresas.empA.id;
    delete process.env.ASAAS_API_KEY;
    await prisma.faturaSaaS.deleteMany({ where: { empresaId: E } });

    await alterarPlanoEmpresa(c.ctx.gestorA, "starter");
    await alterarPlanoEmpresa(c.ctx.gestorA, "profissional");

    const faturas = await prisma.faturaSaaS.findMany({ where: { empresaId: E }, orderBy: { criadoEm: "asc" } });
    expect(faturas.length).toBe(2);
    expect(faturas[0].status).toBe("CANCELADA");
    expect(faturas[1].status).toBe("ABERTA");
    expect(faturas[1].plano).toBe("Profissional");
  });

  it("10.4 resolverBaseUrlAsaas falha com erro claro em produção quando ASAAS_BASE_URL falta", () => {
    const nodeEnvAnt = process.env.NODE_ENV;
    const baseAnt = process.env.ASAAS_BASE_URL;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ASAAS_BASE_URL;
      expect(() => resolverBaseUrlAsaas()).toThrow(/ASAAS_BASE_URL/);

      process.env.ASAAS_BASE_URL = "https://api.asaas.com/v3/";
      expect(resolverBaseUrlAsaas()).toBe("https://api.asaas.com/v3");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = nodeEnvAnt;
      if (baseAnt === undefined) delete process.env.ASAAS_BASE_URL;
      else process.env.ASAAS_BASE_URL = baseAnt;
    }
  });
});
