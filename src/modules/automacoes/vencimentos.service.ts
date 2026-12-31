import "server-only";
import { prisma } from "@/lib/prisma";
import { PAINEIS } from "@/lib/paineis";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { moverNaTransacao } from "@/modules/workflow/workflow.service";

export type ResultadoVencimentos = {
  reservasCanceladas: number;
  leadsProcessados: number;
  leadsRedistribuidos: number;
};

/**
 * Processa vencimentos automáticos de reservas e leads.
 * Pode rodar para todas as empresas (cron agendado) ou para uma empresa específica (ação do gestor).
 */
export async function processarVencimentos(opts?: { empresaId?: string; usuarioExecutorId?: string; agora?: Date }): Promise<ResultadoVencimentos> {
  const agora = opts?.agora ?? new Date();
  const filtroEmpresa = opts?.empresaId ? { empresaId: opts.empresaId } : {};

  let reservasCanceladas = 0;
  let leadsProcessados = 0;
  let leadsRedistribuidos = 0;

  // 1. Reservas ativas vencidas (FUN-01: NUNCA vencer reservas já aprovadas ou com contrato assinado)
  const reservasVencidas = await prisma.reserva.findMany({
    where: {
      ...filtroEmpresa,
      ativa: true,
      aprovada: false,
      contratoAssinado: false,
      validadeAte: { lt: agora },
      situacao: { finaliza: false, cancela: false },
    },
    include: {
      unidade: { select: { id: true, numero: true } },
      pessoa: { select: { nome: true } },
    },
    take: 100,
  });

  for (const r of reservasVencidas) {
    const sitCancel = await prisma.workflowSituacao.findFirst({
      where: { empresaId: r.empresaId, processo: "RESERVA", cancela: true, ativa: true },
      orderBy: { ordem: "asc" },
    });
    if (!sitCancel) continue;

    const executorId = opts?.usuarioExecutorId ?? r.corretorId;
    const ctxSistema = {
      usuarioId: executorId,
      empresaId: r.empresaId,
      perfil: "GESTOR" as const,
      imobiliariaId: null,
      correspondenteId: null,
    };
    await prisma.$transaction(async (tx) => {
      await tx.reserva.update({
        where: { id: r.id },
        data: {
          motivoCancelamento: "Vencimento automático do prazo da reserva.",
        },
      });
      await moverNaTransacao(tx, ctxSistema, "Reserva", r.id, sitCancel.id);
      await registrarHistorico(
        tx,
        { empresaId: r.empresaId, usuarioId: executorId },
        "Reserva",
        r.id,
        "vencimento automático",
        "ativa",
        sitCancel.nome,
      );
      await notificar(tx, {
        empresaId: r.empresaId,
        usuarioId: r.corretorId,
        titulo: "Reserva vencida automaticamente",
        texto: `A reserva da unidade ${r.unidade.numero} (${r.pessoa.nome}) expirou e a unidade foi liberada.`,
        link: `${PAINEIS.CORRETOR.rota}/reservas/${r.id}`,
      });
    });
    reservasCanceladas++;
  }

  // 2. Leads vencidos (prazo da situação expirado)
  const leadsVencidos = await prisma.lead.findMany({
    where: {
      ...filtroEmpresa,
      vencimentoEm: { lt: agora },
      situacao: { finaliza: false, cancela: false },
    },
    include: {
      pessoa: { select: { nome: true } },
      situacao: { select: { nome: true, prazoHoras: true } },
    },
    take: 100,
  });

  for (const l of leadsVencidos) {
    const proximoPrazo = new Date(agora.getTime() + (l.situacao.prazoHoras ?? 24) * 3_600_000);
    await prisma.$transaction(async (tx) => {
      const sorteio = await sortearCorretorNaTransacao(tx, l.empresaId, {
        empreendimentoId: l.empreendimentoId,
        origem: l.origem,
      });
      const mudouCorretor = sorteio && sorteio.corretorId !== l.corretorId;
      const executorId = opts?.usuarioExecutorId ?? sorteio?.corretorId ?? l.corretorId;

      await tx.lead.update({
        where: { id: l.id },
        data: {
          corretorId: mudouCorretor ? sorteio.corretorId : l.corretorId,
          imobiliariaId: mudouCorretor ? sorteio.imobiliariaId : l.imobiliariaId,
          vencimentoEm: proximoPrazo,
        },
      });

      // FUN-14: ao redistribuir o lead vencido, transfere junto pastas em andamento e tarefas abertas
      if (mudouCorretor) {
        await tx.preCadastro.updateMany({
          where: {
            empresaId: l.empresaId,
            leadId: l.id,
            situacao: { finaliza: false, cancela: false },
          },
          data: { corretorId: sorteio.corretorId },
        });
        await tx.tarefa.updateMany({
          where: {
            empresaId: l.empresaId,
            leadId: l.id,
            concluida: false,
          },
          data: { responsavelId: sorteio.corretorId },
        });
      }

      if (executorId) {
        await registrarHistorico(
          tx,
          { empresaId: l.empresaId, usuarioId: executorId },
          "Lead",
          l.id,
          "vencimento automático",
          l.situacao.nome,
          mudouCorretor ? `redistribuído para ${sorteio.corretorNome}` : "prazo renovado",
        );
      }

      if (mudouCorretor) {
        leadsRedistribuidos++;
        await notificar(tx, {
          empresaId: l.empresaId,
          usuarioId: sorteio.corretorId,
          titulo: "Lead redistribuído por vencimento",
          texto: `${l.pessoa.nome} (${l.origem}) foi direcionado a você pela roleta.`,
          link: `${PAINEIS.CORRETOR.rota}/leads/${l.id}`,
        });
      } else if (l.corretorId) {
        await notificar(tx, {
          empresaId: l.empresaId,
          usuarioId: l.corretorId,
          titulo: "Prazo do lead vencido",
          texto: `O lead ${l.pessoa.nome} atingiu o prazo da etapa "${l.situacao.nome}".`,
          link: `${PAINEIS.CORRETOR.rota}/leads/${l.id}`,
        });
      }
    });
    leadsProcessados++;
  }

  return { reservasCanceladas, leadsProcessados, leadsRedistribuidos };
}
