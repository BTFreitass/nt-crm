import "server-only";
import { prisma } from "@/lib/prisma";
import { PAINEIS } from "@/lib/paineis";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { moverNaTransacao } from "@/modules/workflow/workflow.service";

export type ErroItemVencimento = {
  tipo: "Reserva" | "Lead";
  id: string;
  empresaId: string;
  erro: string;
};

export type ResultadoVencimentos = {
  reservasCanceladas: number;
  leadsProcessados: number;
  leadsRedistribuidos: number;
  empresasProcessadas: number;
  limiteTempoAtingido: boolean;
  erros: ErroItemVencimento[];
};

const LOTE_POR_EMPRESA = 50;
const TEMPO_MAXIMO_PADRAO_MS = 45_000;

/**
 * Processa vencimentos automáticos de reservas e leads (Etapa 5.2).
 * - Processa empresa por empresa em lotes até o limite de tempo.
 * - Ordena sempre pelo item mais vencido primeiro.
 * - Isola e registra falhas por item sem interromper os demais.
 * - Revalida a reserva sob SELECT ... FOR UPDATE dentro da transação.
 */
export async function processarVencimentos(opts?: {
  empresaId?: string;
  usuarioExecutorId?: string;
  agora?: Date;
  tempoMaximoMs?: number;
  lotePorEmpresa?: number;
}): Promise<ResultadoVencimentos> {
  const agora = opts?.agora ?? new Date();
  const inicioMs = Date.now();
  const tempoMaximoMs = opts?.tempoMaximoMs ?? TEMPO_MAXIMO_PADRAO_MS;
  const tamanhoLote = Math.max(1, opts?.lotePorEmpresa ?? LOTE_POR_EMPRESA);

  const dentroDoTempo = () => Date.now() - inicioMs < tempoMaximoMs;

  const empresasIds = opts?.empresaId
    ? [opts.empresaId]
    : (
        await prisma.empresa.findMany({
          where: { ativa: true },
          select: { id: true },
          orderBy: { criadoEm: "asc" },
        })
      ).map((e) => e.id);

  let reservasCanceladas = 0;
  let leadsProcessados = 0;
  let leadsRedistribuidos = 0;
  let empresasProcessadas = 0;
  let limiteTempoAtingido = false;
  const erros: ErroItemVencimento[] = [];

  for (const empresaId of empresasIds) {
    if (!dentroDoTempo()) {
      limiteTempoAtingido = true;
      break;
    }
    empresasProcessadas++;

    // 1. Reservas ativas vencidas da empresa (mais vencidas primeiro), em lotes
    const reservasJaTentadas = new Set<string>();
    const sitCancel = await prisma.workflowSituacao.findFirst({
      where: { empresaId, processo: "RESERVA", cancela: true, ativa: true },
      orderBy: { ordem: "asc" },
    });

    if (sitCancel) {
      while (dentroDoTempo()) {
        const loteReservas = await prisma.reserva.findMany({
          where: {
            empresaId,
            ativa: true,
            aprovada: false,
            contratoAssinado: false,
            validadeAte: { lt: agora },
            situacao: { finaliza: false, cancela: false },
            ...(reservasJaTentadas.size > 0 ? { id: { notIn: [...reservasJaTentadas] } } : {}),
          },
          include: {
            unidade: { select: { id: true, numero: true } },
            pessoa: { select: { nome: true } },
          },
          orderBy: { validadeAte: "asc" },
          take: tamanhoLote,
        });
        if (loteReservas.length === 0) break;

        for (const r of loteReservas) {
          if (!dentroDoTempo()) {
            limiteTempoAtingido = true;
            break;
          }
          reservasJaTentadas.add(r.id);

          try {
            const executorId = opts?.usuarioExecutorId ?? r.corretorId;
            const ctxSistema = {
              usuarioId: executorId,
              empresaId: r.empresaId,
              perfil: "GESTOR" as const,
              imobiliariaId: null,
              correspondenteId: null,
            };

            const cancelou = await prisma.$transaction(async (tx) => {
              // 5.2: Trava e reconfere dentro da transação se continua não aprovada, sem contrato assinado e vencida
              await tx.$queryRaw`SELECT id FROM "Reserva" WHERE id = ${r.id} AND "empresaId" = ${r.empresaId} FOR UPDATE`;
              const atual = await tx.reserva.findFirst({
                where: { id: r.id, empresaId: r.empresaId },
                include: { situacao: { select: { finaliza: true, cancela: true } } },
              });
              if (
                !atual ||
                !atual.ativa ||
                atual.aprovada ||
                atual.contratoAssinado ||
                atual.validadeAte >= agora ||
                atual.situacao.finaliza ||
                atual.situacao.cancela
              ) {
                return false;
              }

              await tx.reserva.update({
                where: { id: r.id },
                data: { motivoCancelamento: "Vencimento automático do prazo da reserva." },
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
              return true;
            });

            if (cancelou) reservasCanceladas++;
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            erros.push({ tipo: "Reserva", id: r.id, empresaId: r.empresaId, erro: msg });
            void registrarLogSistema({
              empresaId: r.empresaId,
              nivel: "ERROR",
              categoria: "SISTEMA",
              modulo: "Vencimentos",
              acao: "erro_vencer_reserva",
              entidade: "Reserva",
              entidadeId: r.id,
              mensagem: `Erro ao vencer reserva ${r.id}: ${msg}`,
              rota: "/api/cron/vencimentos",
            });
          }
        }
      }
    }

    // 2. Leads vencidos da empresa (mais vencidos primeiro), em lotes
    const leadsJaTentados = new Set<string>();
    while (dentroDoTempo()) {
      const loteLeads = await prisma.lead.findMany({
        where: {
          empresaId,
          vencimentoEm: { lt: agora },
          situacao: { finaliza: false, cancela: false },
          ...(leadsJaTentados.size > 0 ? { id: { notIn: [...leadsJaTentados] } } : {}),
        },
        include: {
          pessoa: { select: { nome: true } },
          situacao: { select: { nome: true, prazoHoras: true } },
        },
        orderBy: { vencimentoEm: "asc" },
        take: tamanhoLote,
      });
      if (loteLeads.length === 0) break;

      for (const l of loteLeads) {
        if (!dentroDoTempo()) {
          limiteTempoAtingido = true;
          break;
        }
        leadsJaTentados.add(l.id);

        try {
          const proximoPrazo = new Date(agora.getTime() + (l.situacao.prazoHoras ?? 24) * 3_600_000);
          let redistribuiu = false;
          const processou = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "Lead" WHERE id = ${l.id} AND "empresaId" = ${l.empresaId} FOR UPDATE`;
            const atual = await tx.lead.findFirst({
              where: { id: l.id, empresaId: l.empresaId },
              include: { situacao: { select: { nome: true, finaliza: true, cancela: true } } },
            });
            if (!atual || !atual.vencimentoEm || atual.vencimentoEm >= agora || atual.situacao.finaliza || atual.situacao.cancela) {
              return false;
            }

            const sorteio = await sortearCorretorNaTransacao(tx, l.empresaId, {
              empreendimentoId: l.empreendimentoId,
              origem: l.origem,
            });
            const mudouCorretor = Boolean(sorteio && sorteio.corretorId !== atual.corretorId);
            const executorId = opts?.usuarioExecutorId ?? sorteio?.corretorId ?? atual.corretorId;

            await tx.lead.update({
              where: { id: l.id },
              data: {
                corretorId: mudouCorretor && sorteio ? sorteio.corretorId : atual.corretorId,
                imobiliariaId: mudouCorretor && sorteio ? sorteio.imobiliariaId : atual.imobiliariaId,
                vencimentoEm: proximoPrazo,
              },
            });

            // FUN-14: ao redistribuir o lead vencido, transfere junto pastas em andamento e tarefas abertas
            if (mudouCorretor && sorteio) {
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
                atual.situacao.nome,
                mudouCorretor && sorteio ? `redistribuído para ${sorteio.corretorNome}` : "prazo renovado",
              );
            }

            if (mudouCorretor && sorteio) {
              redistribuiu = true;
              await notificar(tx, {
                empresaId: l.empresaId,
                usuarioId: sorteio.corretorId,
                titulo: "Lead redistribuído por vencimento",
                texto: `${l.pessoa.nome} (${l.origem}) foi direcionado a você pela roleta.`,
                link: `${PAINEIS.CORRETOR.rota}/leads/${l.id}`,
              });
            } else if (atual.corretorId) {
              await notificar(tx, {
                empresaId: l.empresaId,
                usuarioId: atual.corretorId,
                titulo: "Prazo do lead vencido",
                texto: `O lead ${l.pessoa.nome} atingiu o prazo da etapa "${atual.situacao.nome}".`,
                link: `${PAINEIS.CORRETOR.rota}/leads/${l.id}`,
              });
            }
            return true;
          });

          if (processou) {
            leadsProcessados++;
            if (redistribuiu) leadsRedistribuidos++;
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          erros.push({ tipo: "Lead", id: l.id, empresaId: l.empresaId, erro: msg });
          void registrarLogSistema({
            empresaId: l.empresaId,
            nivel: "ERROR",
            categoria: "SISTEMA",
            modulo: "Vencimentos",
            acao: "erro_vencer_lead",
            entidade: "Lead",
            entidadeId: l.id,
            mensagem: `Erro ao processar lead vencido ${l.id}: ${msg}`,
            rota: "/api/cron/vencimentos",
          });
        }
      }
    }
  }

  return {
    reservasCanceladas,
    leadsProcessados,
    leadsRedistribuidos,
    empresasProcessadas,
    limiteTempoAtingido,
    erros,
  };
}
