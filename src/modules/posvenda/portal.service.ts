import "server-only";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { calcularPercentualObra, gerarLinhaDigitavelSimulada, statusEfetivoBoleto } from "./posvenda.regras";

export async function obterPessoaIdDoCliente(ctx: Contexto): Promise<string | null> {
  const u = await prisma.usuario.findUnique({
    where: { id: ctx.usuarioId },
    select: { pessoaId: true, perfis: { select: { perfil: true } } },
  });
  if (u?.pessoaId) return u.pessoaId;

  // Se for um GESTOR visualizando o Portal do Cliente pelo seletor de painéis, mostra o primeiro comprador da empresa.
  if (u?.perfis.some((p) => p.perfil === "GESTOR")) {
    const r = await prisma.reserva.findFirst({
      where: { empresaId: ctx.empresaId, situacao: { cancela: false } },
      select: { pessoaId: true },
      orderBy: [{ situacao: { finaliza: "desc" } }, { criadoEm: "asc" }],
    });
    return r?.pessoaId ?? null;
  }
  return null;
}

/** Dados completos do Portal do Cliente (unidades, contratos, documentos, boletos, obra, chamados e pesquisas). */
export async function resumoPortalCliente(ctx: Contexto) {
  if (ctx.perfil !== "CLIENTE") throw new ErroNegocio("Acesso exclusivo do Portal do Cliente.");
  const pessoaId = await obterPessoaIdDoCliente(ctx);
  if (!pessoaId) {
    return {
      vinculado: false as const,
      reservas: [],
      boletos: [],
      documentos: [],
      chamados: [],
      pesquisasPendentes: [],
    };
  }

  const reservas = await prisma.reserva.findMany({
    where: {
      empresaId: ctx.empresaId,
      pessoaId,
      situacao: { cancela: false },
    },
    include: {
      situacao: { select: { nome: true, cor: true } },
      unidade: {
        include: {
          bloco: {
            include: {
              etapa: {
                include: {
                  empreendimento: {
                    include: {
                      etapasObra: { orderBy: { ordem: "asc" } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      contratos: {
        select: { id: true, titulo: true, status: true, assinadoEm: true, assinaturaUrl: true, criadoEm: true },
        orderBy: { criadoEm: "desc" },
      },
    },
    orderBy: { criadoEm: "desc" },
  });

  const reservaIds = reservas.map((r) => r.id);
  const agora = new Date();

  const [boletosRaw, documentos, chamados, pesquisasPendentes] = await Promise.all([
    reservaIds.length
      ? prisma.boleto.findMany({
          where: { empresaId: ctx.empresaId, reservaId: { in: reservaIds } },
          include: {
            reserva: { select: { unidade: { select: { numero: true, bloco: { select: { nome: true } } } } } },
          },
          orderBy: { vencimento: "asc" },
        })
      : [],
    reservaIds.length
      ? prisma.documento.findMany({
          where: { empresaId: ctx.empresaId, entidade: "Reserva", entidadeId: { in: reservaIds }, excluidoEm: null },
          orderBy: { criadoEm: "desc" },
        })
      : [],
    prisma.chamadoAssistencia.findMany({
      where: { empresaId: ctx.empresaId, pessoaId },
      include: {
        reserva: { select: { unidade: { select: { numero: true, bloco: { select: { nome: true } } } } } },
      },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.pesquisaSatisfacao.findMany({
      where: { empresaId: ctx.empresaId, pessoaId, respondidaEm: null },
      include: {
        reserva: { select: { unidade: { select: { numero: true } } } },
      },
      orderBy: { criadoEm: "desc" },
    }),
  ]);

  const boletos = boletosRaw.map((b) => ({
    ...b,
    statusEfetivo: statusEfetivoBoleto(b.status, b.vencimento, agora),
  }));

  return {
    vinculado: true as const,
    pessoaId,
    reservas,
    boletos,
    documentos,
    chamados,
    pesquisasPendentes,
  };
}

/** Gera boletos simulados para parcelas da reserva que ainda não possuem boleto emitido. */
export async function gerarBoletosDaReserva(ctx: Contexto, reservaId: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor gera boletos.");
  const reserva = await prisma.reserva.findFirst({
    where: { id: reservaId, empresaId: ctx.empresaId },
    include: {
      parcelas: { orderBy: [{ vencimento: "asc" }, { numero: "asc" }] },
      boletos: { select: { parcelaRef: true } },
    },
  });
  if (!reserva) throw new ErroNegocio("Reserva não encontrada.");
  const jaGeradas = new Set(reserva.boletos.map((b) => b.parcelaRef).filter(Boolean));
  const pendentes = reserva.parcelas.filter((p) => !jaGeradas.has(p.id));
  if (pendentes.length === 0) return { criados: 0 };

  await prisma.$transaction(async (tx) => {
    for (const [idx, p] of pendentes.entries()) {
      const nossoNumero = `${Date.now().toString().slice(-6)}${String(idx + 1).padStart(3, "0")}`;
      const valor = Number(p.valor);
      await tx.boleto.create({
        data: {
          empresaId: ctx.empresaId,
          reservaId: reserva.id,
          parcelaRef: p.id,
          descricao: `${p.serie} · Parcela ${p.numero}`,
          nossoNumero,
          linhaDigitavel: gerarLinhaDigitavelSimulada(nossoNumero, valor, p.vencimento),
          vencimento: p.vencimento,
          valor: p.valor,
          status: "ABERTO",
          provedor: "SIMULACAO",
        },
      });
    }
    await registrarHistorico(tx, ctx, "Reserva", reservaId, "boletos gerados", null, `${pendentes.length} boleto(s)`);
  });

  return { criados: pendentes.length };
}

export async function marcarBoletoPago(ctx: Contexto, boletoId: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor dá baixa em boletos.");
  const boleto = await prisma.boleto.findFirst({ where: { id: boletoId, empresaId: ctx.empresaId } });
  if (!boleto) throw new ErroNegocio("Boleto não encontrado.");
  await prisma.$transaction(async (tx) => {
    await tx.boleto.update({ where: { id: boletoId }, data: { status: "PAGO", pagoEm: new Date() } });
    await registrarHistorico(tx, ctx, "Reserva", boleto.reservaId, `boleto ${boleto.descricao}`, boleto.status, "PAGO");
  });
}

export async function atualizarEtapasObra(
  ctx: Contexto,
  empreendimentoId: string,
  etapas: { nome: string; percentual: number }[],
) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor atualiza o andamento da obra.");
  const emp = await prisma.empreendimento.findFirst({ where: { id: empreendimentoId, empresaId: ctx.empresaId } });
  if (!emp) throw new ErroNegocio("Empreendimento não encontrado.");

  const percentualGeral = calcularPercentualObra(etapas);
  await prisma.$transaction(async (tx) => {
    await tx.etapaObra.deleteMany({ where: { empresaId: ctx.empresaId, empreendimentoId } });
    for (const [ordem, e] of etapas.entries()) {
      await tx.etapaObra.create({
        data: {
          empresaId: ctx.empresaId,
          empreendimentoId,
          nome: e.nome.trim(),
          percentual: Math.max(0, Math.min(100, Math.round(e.percentual))),
          ordem,
        },
      });
    }
    await tx.empreendimento.update({ where: { id: empreendimentoId }, data: { percentualObra: percentualGeral } });
    await registrarHistorico(tx, ctx, "Empreendimento", empreendimentoId, "percentualObra", emp.percentualObra, percentualGeral);
  });
  return { percentualGeral };
}
