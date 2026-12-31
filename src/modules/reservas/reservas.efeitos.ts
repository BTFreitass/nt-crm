import "server-only";
import type { Tx } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { gerarComissoesDaVenda } from "@/modules/comissoes/comissoes.geracao";
import { abrirRepasseDaVenda } from "@/modules/repasses/repasses.geracao";

/**
 * Efeitos de mudar a situação de uma reserva (chamado dentro da transação do workflow):
 * - situação que FINALIZA: reserva deixa de prender a unidade, unidade VENDIDA, lead vai para a venda,
 *   abre o repasse (se houver financiamento) e gera as comissões pela regra.
 * - situação que CANCELA: unidade volta a DISPONÍVEL.
 * - demais: unidade RESERVADA (ou EM_PROCESSO quando a reserva já foi aprovada pelo gestor).
 */
export async function aplicarEfeitosReserva(
  tx: Tx,
  ctx: Contexto,
  reserva: { id: string; unidadeId: string; leadId: string | null; aprovada: boolean },
  destino: { finaliza: boolean; cancela: boolean },
) {
  const unidade = await tx.unidade.findUniqueOrThrow({ where: { id: reserva.unidadeId } });
  const novaSituacao = destino.finaliza ? "VENDIDA" : destino.cancela ? "DISPONIVEL" : reserva.aprovada ? "EM_PROCESSO" : "RESERVADA";
  if (destino.finaliza || destino.cancela) {
    await tx.reserva.update({
      where: { id: reserva.id },
      data: {
        ativa: false,
        ...(destino.finaliza ? { vendidaEm: new Date() } : {}),
      },
    });
  }
  if (unidade.situacao !== novaSituacao) {
    await tx.unidade.update({ where: { id: unidade.id }, data: { situacao: novaSituacao } });
    await registrarHistorico(tx, ctx, "Unidade", unidade.id, "situacao", unidade.situacao, novaSituacao);
  }
  if (destino.finaliza) {
    if (reserva.leadId) await sincronizarLead(tx, ctx, reserva.leadId, { finaliza: true });
    await abrirRepasseDaVenda(tx, ctx, reserva.id);
    await gerarComissoesDaVenda(tx, ctx, reserva.id);
  } else if (destino.cancela && reserva.leadId) {
    // FUN-28: ao cancelar uma reserva, se o lead não tem outra reserva ativa, recua de "Com reserva" para etapa ativa anterior
    const outraReservaAtiva = await tx.reserva.findFirst({
      where: { empresaId: ctx.empresaId, leadId: reserva.leadId, ativa: true, id: { not: reserva.id } },
      select: { id: true },
    });
    if (!outraReservaAtiva) {
      await recuarLeadAposCancelamentoReserva(tx, ctx, reserva.leadId);
    }
  }
}

async function recuarLeadAposCancelamentoReserva(tx: Tx, ctx: Contexto, leadId: string) {
  const lead = await tx.lead.findUnique({ where: { id: leadId }, include: { situacao: true } });
  if (!lead || lead.situacao.finaliza || lead.situacao.cancela) return;
  const nomeAtual = lead.situacao.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!nomeAtual.includes("reserva")) return;

  const destino =
    (await tx.workflowSituacao.findFirst({
      where: {
        empresaId: ctx.empresaId,
        processo: "LEAD",
        ativa: true,
        nome: { equals: "Pré-cadastro", mode: "insensitive" },
      },
    })) ??
    (await tx.workflowSituacao.findFirst({
      where: {
        empresaId: ctx.empresaId,
        processo: "LEAD",
        ativa: true,
        nome: { equals: "Em atendimento", mode: "insensitive" },
      },
    })) ??
    (await tx.workflowSituacao.findFirst({
      where: {
        empresaId: ctx.empresaId,
        processo: "LEAD",
        ativa: true,
        finaliza: false,
        cancela: false,
        ordem: { lt: lead.situacao.ordem },
      },
      orderBy: { ordem: "desc" },
    }));

  if (!destino || destino.id === lead.situacaoId) return;
  await tx.lead.update({ where: { id: leadId }, data: { situacaoId: destino.id } });
  await registrarHistorico(tx, ctx, "Lead", leadId, "situacao", lead.situacao.nome, `${destino.nome} (reserva cancelada)`);
}

/** Move o lead para a situação de venda (finaliza) ou "Com reserva", sem validar campos (ação do sistema). */
export async function sincronizarLead(tx: Tx, ctx: Contexto, leadId: string, alvo: { finaliza: true } | { nome: string }) {
  const lead = await tx.lead.findUnique({ where: { id: leadId }, include: { situacao: true } });
  if (!lead || lead.situacao.finaliza || lead.situacao.cancela) return;
  const destino = await tx.workflowSituacao.findFirst({
    where: {
      empresaId: ctx.empresaId,
      processo: "LEAD",
      ativa: true,
      ...("finaliza" in alvo ? { finaliza: true } : { nome: { equals: alvo.nome, mode: "insensitive" as const } }),
    },
    orderBy: { ordem: "asc" },
  });
  if (!destino || destino.id === lead.situacaoId) return;
  if (!("finaliza" in alvo) && destino.ordem <= lead.situacao.ordem) return; // não volta o lead para trás
  await tx.lead.update({ where: { id: leadId }, data: { situacaoId: destino.id, vencimentoEm: null } });
  await registrarHistorico(tx, ctx, "Lead", leadId, "situacao", lead.situacao.nome, `${destino.nome} (automático)`);
}
