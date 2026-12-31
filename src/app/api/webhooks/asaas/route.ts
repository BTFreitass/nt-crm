import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { protegerApiPorIp } from "@/lib/protecao-ip";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { resolverPlanoPorNomeOuCodigo } from "@/modules/saas/planos.service";

const CREDITO_INDICACAO_PADRAO = 100;

function tokenIgual(recebido: string, esperado: string) {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Webhook do Asaas para baixa automática de faturas SaaS e controle de inadimplência.
 * Configure a URL /api/webhooks/asaas no painel do Asaas e ASAAS_WEBHOOK_TOKEN na Vercel (obrigatório em produção).
 */
export async function POST(request: Request) {
  const bloqueio = await protegerApiPorIp(request, {
    escopo: "webhook_asaas",
    rota: "/api/webhooks/asaas",
    limite: 60,
    janelaMs: 60_000,
    strikesParaBloqueio: 3,
    bloqueioMs: 15 * 60_000,
  });
  if (bloqueio) return bloqueio;

  const tokenEsperado = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!tokenEsperado) {
    // Sem token configurado, qualquer um poderia dar baixa em faturas ou bloquear empresas.
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ ok: false, erro: "ASAAS_WEBHOOK_TOKEN não configurado." }, { status: 503 });
    }
  } else if (!tokenIgual(request.headers.get("asaas-access-token") ?? "", tokenEsperado)) {
    void registrarLogSistema({
      nivel: "WARN",
      categoria: "SEGURANCA",
      modulo: "WebhookAsaas",
      acao: "token_invalido",
      mensagem: "Tentativa de chamada ao webhook Asaas com token inválido",
      rota: "/api/webhooks/asaas",
    });
    return NextResponse.json({ ok: false, erro: "Token inválido." }, { status: 401 });
  }

  let body: { event?: string; payment?: { id?: string; externalReference?: string } };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, erro: "JSON inválido." }, { status: 400 });
  }

  const paymentId = body.payment?.id;
  if (!paymentId) {
    return NextResponse.json({ ok: true, ignorado: true });
  }

  const fatura = await prisma.faturaSaaS.findUnique({ where: { asaasPaymentId: paymentId } });
  if (!fatura) {
    return NextResponse.json({ ok: true, ignorado: true });
  }

  const evento = body.event ?? "";
  if (evento === "PAYMENT_RECEIVED" || evento === "PAYMENT_CONFIRMED") {
    const planoFatura = await resolverPlanoPorNomeOuCodigo(fatura.plano);
    await prisma.$transaction(async (tx) => {
      const faturaAtual = await tx.faturaSaaS.findUnique({ where: { id: fatura.id }, select: { status: true } });
      const jaEstavaPaga = faturaAtual?.status === "PAGA";
      const pagasAntes = jaEstavaPaga
        ? 1
        : await tx.faturaSaaS.count({ where: { empresaId: fatura.empresaId, status: "PAGA" } });

      await tx.faturaSaaS.update({ where: { id: fatura.id }, data: { status: "PAGA", pagoEm: new Date() } });
      await tx.empresa.update({
        where: { id: fatura.empresaId },
        data: {
          statusAssinatura: "ATIVA",
          bloqueadaMotivo: null,
          ...(planoFatura
            ? {
                plano: planoFatura.codigo,
                limiteUsuarios: planoFatura.limiteUsuarios,
                limiteLeads: planoFatura.limiteLeads,
                limiteEmpreendimentos: planoFatura.limiteEmpreendimentos,
                valorMensal: planoFatura.valorMensal,
              }
            : {}),
        },
      });

      if (!jaEstavaPaga && pagasAntes === 0) {
        const emp = await tx.empresa.findUnique({
          where: { id: fatura.empresaId },
          select: { nome: true, indicadaPorEmpresaId: true },
        });
        if (emp?.indicadaPorEmpresaId) {
          await tx.empresa.update({
            where: { id: emp.indicadaPorEmpresaId },
            data: { creditosIndicacao: { increment: CREDITO_INDICACAO_PADRAO } },
          });
          await tx.historico.create({
            data: {
              empresaId: emp.indicadaPorEmpresaId,
              entidade: "Empresa",
              entidadeId: emp.indicadaPorEmpresaId,
              campo: "creditosIndicacao",
              depois: `+R$ ${CREDITO_INDICACAO_PADRAO},00 (1ª fatura paga por ${emp.nome})`,
            },
          });
          await notificarLideranca(tx, {
            empresaId: emp.indicadaPorEmpresaId,
            titulo: "🎉 Indicação convertida! +R$ 100,00",
            texto: `${emp.nome} pagou a 1ª fatura e você recebeu R$ 100,00 em créditos no Programa de Indicação.`,
            linkGestor: "/gestor/indicacoes",
          });
        }
      }
    });
  } else if (evento === "PAYMENT_OVERDUE") {
    await prisma.$transaction([
      prisma.faturaSaaS.update({ where: { id: fatura.id }, data: { status: "VENCIDA" } }),
      prisma.empresa.update({
        where: { id: fatura.empresaId },
        data: { statusAssinatura: "INADIMPLENTE", bloqueadaMotivo: "Fatura vencida (notificação Asaas)." },
      }),
    ]);
  }

  return NextResponse.json({ ok: true, evento, faturaId: fatura.id });
}
