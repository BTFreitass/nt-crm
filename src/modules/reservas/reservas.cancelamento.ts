import "server-only";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoReserva, type Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { moverNaTransacao } from "@/modules/workflow/workflow.service";
import { podeReservar } from "./reservas.policy";

/** Cancela a reserva: grava o motivo e move para a situação que cancela (libera a unidade). */
export async function cancelarReserva(ctx: Contexto, id: string, motivo: string, situacaoId?: string) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não pode cancelar reservas.");
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o motivo do cancelamento.");
  const destino =
    (situacaoId && (await prisma.workflowSituacao.findFirst({ where: { id: situacaoId, empresaId: ctx.empresaId, processo: "RESERVA", cancela: true } }))) ||
    (await prisma.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "RESERVA", cancela: true, ativa: true }, orderBy: { ordem: "asc" } }));
  if (!destino) throw new ErroNegocio("Não existe situação de cancelamento configurada no workflow de reservas.");
  await prisma.$transaction(async (tx) => {
    const r = await tx.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id }] } });
    if (!r) throw new ErroNegocio("Reserva não encontrada ou sem permissão.");
    await tx.reserva.update({ where: { id }, data: { motivoCancelamento: m } });
    await registrarHistorico(tx, ctx, "Reserva", id, "motivoCancelamento", r.motivoCancelamento, m);
    await moverNaTransacao(tx, ctx, "Reserva", id, destino.id);
  });
}
