import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { protegerApiPorIp } from "@/lib/protecao-ip";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { deveBloquearPorInadimplencia } from "@/modules/saas/planos.regras";
import { resolverPlanoPorNomeOuCodigo } from "@/modules/saas/planos.service";

const CREDITO_INDICACAO_PADRAO = 100;

function tokenIgual(recebido: string, esperado: string) {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Webhook do Asaas para baixa automática de faturas SaaS e controle de inadimplência (Etapa 10.1 / 10.4).
 *
 * Regras de idempotência e ordenação (conforme documentação Asaas, eventos podem ser reenviados ou fora de ordem):
 * - PAYMENT_RECEIVED / PAYMENT_CONFIRMED: só aplica efeitos na transição atômica status != "PAGA" -> "PAGA" (`updateMany` com `count === 1`).
 * - PAYMENT_OVERDUE: só marca como VENCIDA se ainda estiver ABERTA (jamais regride fatura PAGA ou CANCELADA) e respeita tolerância de 7 dias.
 * - PAYMENT_REFUNDED / PAYMENT_PARTIALLY_REFUNDED / PAYMENT_CHARGEBACK_REQUESTED: marca estorno/cancelamento e notifica liderança + Super-Admin.
 */
export async function POST(request: Request) {
  const bloqueio = await protegerApiPorIp(request, {
    escopo: "webhook_asaas",
    rota: "/api/webhooks/asaas",
    limite: 60,
    janelaMs: 60_000,
    banirIp: false,
  });
  if (bloqueio) return bloqueio;

  const tokenEsperado = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!tokenEsperado) {
    // Etapa 10.4: sempre registra no log quando faltar ASAAS_WEBHOOK_TOKEN
    void registrarLogSistema({
      nivel: "ERROR",
      categoria: "SEGURANCA",
      modulo: "WebhookAsaas",
      acao: "token_ausente",
      mensagem: "ASAAS_WEBHOOK_TOKEN não configurado no ambiente.",
      rota: "/api/webhooks/asaas",
    });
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
    const resultado = await prisma.$transaction(async (tx) => {
      // Conta faturas já pagas ANTES da transição atômica
      const pagasAntes = await tx.faturaSaaS.count({
        where: { empresaId: fatura.empresaId, status: "PAGA" },
      });

      // Etapa 10.1: transição atômica condicionada — apenas 1 chamada vence (count === 1)
      const atualizou = await tx.faturaSaaS.updateMany({
        where: { id: fatura.id, status: { notIn: ["PAGA", "CANCELADA"] } },
        data: { status: "PAGA", pagoEm: new Date() },
      });
      if (atualizou.count !== 1) {
        return { aplicado: false as const };
      }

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

      if (pagasAntes === 0) {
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

      return { aplicado: true as const };
    });

    return NextResponse.json({ ok: true, evento, faturaId: fatura.id, aplicado: resultado.aplicado });
  }

  if (evento === "PAYMENT_OVERDUE") {
    const resultado = await prisma.$transaction(async (tx) => {
      // Etapa 10.1: jamais altera fatura já PAGA ou CANCELADA (evento fora de ordem)
      const atualizou = await tx.faturaSaaS.updateMany({
        where: { id: fatura.id, status: "ABERTA" },
        data: { status: "VENCIDA" },
      });
      if (atualizou.count !== 1) {
        return { aplicado: false as const, bloqueada: false as const };
      }

      // Etapa 10.2: respeita a tolerância de 7 dias antes de marcar INADIMPLENTE
      const faturasAbertas = await tx.faturaSaaS.findMany({
        where: { empresaId: fatura.empresaId, status: { in: ["ABERTA", "VENCIDA"] } },
        select: { status: true, vencimento: true },
      });
      const deveBloquear = deveBloquearPorInadimplencia(faturasAbertas);
      if (deveBloquear) {
        await tx.empresa.update({
          where: { id: fatura.empresaId },
          data: { statusAssinatura: "INADIMPLENTE", bloqueadaMotivo: "Fatura vencida há mais de 7 dias (notificação Asaas)." },
        });
      }
      return { aplicado: true as const, bloqueada: deveBloquear };
    });

    return NextResponse.json({ ok: true, evento, faturaId: fatura.id, ...resultado });
  }

  if (
    evento === "PAYMENT_REFUNDED" ||
    evento === "PAYMENT_PARTIALLY_REFUNDED" ||
    evento === "PAYMENT_CHARGEBACK_REQUESTED"
  ) {
    const resultado = await prisma.$transaction(async (tx) => {
      const atualizou = await tx.faturaSaaS.updateMany({
        where: { id: fatura.id, status: { not: "CANCELADA" } },
        data: { status: "CANCELADA" },
      });
      if (atualizou.count !== 1) {
        return { aplicado: false as const };
      }

      await tx.historico.create({
        data: {
          empresaId: fatura.empresaId,
          entidade: "FaturaSaaS",
          entidadeId: fatura.id,
          campo: "status",
          antes: fatura.status,
          depois: `CANCELADA (${evento})`,
        },
      });
      await notificarLideranca(tx, {
        empresaId: fatura.empresaId,
        titulo: "⚠️ Fatura estornada / contestada",
        texto: `A cobrança do plano ${fatura.plano} (${fatura.competencia}) recebeu o evento ${evento}. Regularize em Plano e cobrança.`,
        linkGestor: "/gestor/configuracoes/plano",
      });

      return { aplicado: true as const };
    });

    void registrarLogSistema({
      empresaId: fatura.empresaId,
      nivel: "WARN",
      categoria: "ACAO",
      modulo: "WebhookAsaas",
      acao: evento.toLowerCase(),
      entidade: "FaturaSaaS",
      entidadeId: fatura.id,
      mensagem: `Evento de estorno/chargeback recebido para a fatura ${fatura.id} (${fatura.plano}).`,
      rota: "/api/webhooks/asaas",
    });

    return NextResponse.json({ ok: true, evento, faturaId: fatura.id, aplicado: resultado.aplicado });
  }

  if (evento === "PAYMENT_DELETED") {
    const atualizou = await prisma.faturaSaaS.updateMany({
      where: { id: fatura.id, status: { in: ["ABERTA", "VENCIDA"] } },
      data: { status: "CANCELADA" },
    });
    return NextResponse.json({ ok: true, evento, faturaId: fatura.id, aplicado: atualizou.count === 1 });
  }

  return NextResponse.json({ ok: true, evento, faturaId: fatura.id, ignorado: true });
}
