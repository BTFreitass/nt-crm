import "server-only";
import { z } from "zod";
import type { Prioridade, StatusChamado, TipoPesquisa } from "@/generated/prisma/enums";
import { diaSP } from "@/lib/datas";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { calcularNps } from "./posvenda.regras";
import { obterPessoaIdDoCliente } from "./portal.service";

const abrirChamadoSchema = z.object({
  reservaId: z.string().min(1, "Selecione a unidade."),
  categoria: z.string().trim().min(2, "Informe a categoria (ex.: Hidráulica, Elétrica, Acabamento)."),
  titulo: z.string().trim().min(3, "Informe um título resumido."),
  descricao: z.string().trim().min(10, "Descreva o problema com mais detalhes."),
  prioridade: z.enum(["BAIXA", "MEDIA", "ALTA"]).default("MEDIA"),
});

const atualizarChamadoSchema = z.object({
  status: z.enum(["ABERTO", "EM_ANALISE", "VISTORIA_AGENDADA", "EM_EXECUCAO", "CONCLUIDO", "CANCELADO"]),
  prioridade: z.enum(["BAIXA", "MEDIA", "ALTA"]).optional(),
  dataVistoria: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.date().nullable().optional()),
  prazoConclusao: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.date().nullable().optional()),
  laudo: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(2000).nullable().optional()),
});

const responderPesquisaSchema = z.object({
  pesquisaId: z.string().min(1),
  nota: z.coerce.number().int().min(0).max(10),
  comentario: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(1000).nullable().optional()),
});

export async function abrirChamado(ctx: Contexto, dados: unknown) {
  if (ctx.perfil !== "CLIENTE" && ctx.perfil !== "GESTOR") {
    throw new ErroNegocio("Somente o cliente ou o gestor abrem chamados de assistência.");
  }
  const d = abrirChamadoSchema.parse(dados);

  const reserva = await prisma.reserva.findFirst({
    where: { id: d.reservaId, empresaId: ctx.empresaId },
    include: { unidade: { select: { numero: true } }, pessoa: { select: { id: true, nome: true } } },
  });
  if (!reserva) throw new ErroNegocio("Unidade/reserva não encontrada.");

  if (ctx.perfil === "CLIENTE") {
    const pessoaId = await obterPessoaIdDoCliente(ctx);
    if (!pessoaId || reserva.pessoaId !== pessoaId) {
      throw new ErroNegocio("Você só pode abrir chamados para a sua própria unidade.");
    }
  }

  const protocolo = `AT-${diaSP().slice(0, 4)}-${String(Math.floor(100000 + Math.random() * 900000))}`;

  return prisma.$transaction(async (tx) => {
    const chamado = await tx.chamadoAssistencia.create({
      data: {
        empresaId: ctx.empresaId,
        protocolo,
        reservaId: reserva.id,
        pessoaId: reserva.pessoaId,
        categoria: d.categoria,
        titulo: d.titulo,
        descricao: d.descricao,
        prioridade: d.prioridade as Prioridade,
      },
    });
    await registrarHistorico(tx, ctx, "ChamadoAssistencia", chamado.id, "aberto", null, `${protocolo} · ${d.titulo}`);

    // Notifica gestores da empresa
    const gestores = await tx.usuario.findMany({
      where: { empresaId: ctx.empresaId, ativo: true, perfis: { some: { perfil: "GESTOR" } } },
      select: { id: true },
      take: 10,
    });
    for (const g of gestores) {
      if (g.id !== ctx.usuarioId) {
        await notificar(tx, {
          empresaId: ctx.empresaId,
          usuarioId: g.id,
          titulo: `Novo chamado ${protocolo}`,
          texto: `${reserva.pessoa.nome} (unid. ${reserva.unidade.numero}): ${d.titulo}`,
          link: `${PAINEIS.GESTOR.rota}/pos-venda/assistencia`,
        });
      }
    }

    return chamado;
  });
}

export async function listarChamadosGestor(ctx: Contexto, filtroStatus?: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor gerencia chamados de assistência.");
  const status = filtroStatus && ["ABERTO", "EM_ANALISE", "VISTORIA_AGENDADA", "EM_EXECUCAO", "CONCLUIDO", "CANCELADO"].includes(filtroStatus)
    ? (filtroStatus as StatusChamado)
    : undefined;

  return prisma.chamadoAssistencia.findMany({
    where: { empresaId: ctx.empresaId, ...(status ? { status } : {}) },
    include: {
      pessoa: { select: { nome: true, telefone: true } },
      reserva: {
        select: {
          unidade: {
            select: {
              numero: true,
              bloco: { select: { nome: true, etapa: { select: { empreendimento: { select: { nome: true } } } } } },
            },
          },
        },
      },
      responsavel: { select: { nome: true } },
    },
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
    take: 100,
  });
}

export async function atualizarChamado(ctx: Contexto, chamadoId: string, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor atualiza chamados.");
  const d = atualizarChamadoSchema.parse(dados);

  const atual = await prisma.chamadoAssistencia.findFirst({
    where: { id: chamadoId, empresaId: ctx.empresaId },
    include: { pessoa: { select: { usuario: { select: { id: true } } } } },
  });
  if (!atual) throw new ErroNegocio("Chamado não encontrado.");

  await prisma.$transaction(async (tx) => {
    await tx.chamadoAssistencia.update({
      where: { id: chamadoId },
      data: {
        status: d.status,
        prioridade: d.prioridade ?? atual.prioridade,
        dataVistoria: d.dataVistoria !== undefined ? d.dataVistoria : atual.dataVistoria,
        prazoConclusao: d.prazoConclusao !== undefined ? d.prazoConclusao : atual.prazoConclusao,
        laudo: d.laudo !== undefined ? d.laudo : atual.laudo,
        responsavelId: ctx.usuarioId,
        concluidoEm: d.status === "CONCLUIDO" ? new Date() : atual.concluidoEm,
      },
    });
    await registrarHistorico(tx, ctx, "ChamadoAssistencia", chamadoId, "status", atual.status, d.status);

    // Se concluiu o chamado, cria automaticamente pesquisa de satisfação de assistência
    if (d.status === "CONCLUIDO" && atual.status !== "CONCLUIDO") {
      await tx.pesquisaSatisfacao.create({
        data: {
          empresaId: ctx.empresaId,
          reservaId: atual.reservaId,
          pessoaId: atual.pessoaId,
          etapa: "ASSISTENCIA",
        },
      });
    }

    if (atual.pessoa.usuario?.id) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: atual.pessoa.usuario.id,
        titulo: `Chamado ${atual.protocolo} atualizado`,
        texto: `Situação alterada para ${d.status.replace(/_/g, " ").toLowerCase()}.`,
        link: `${PAINEIS.CLIENTE.rota}/chamados`,
      });
    }
  });
}

export async function criarPesquisa(ctx: Contexto, reservaId: string, etapa: TipoPesquisa) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor envia pesquisas.");
  const reserva = await prisma.reserva.findFirst({
    where: { id: reservaId, empresaId: ctx.empresaId },
    include: { pessoa: { select: { id: true, usuario: { select: { id: true } } } } },
  });
  if (!reserva) throw new ErroNegocio("Reserva não encontrada.");

  return prisma.$transaction(async (tx) => {
    const p = await tx.pesquisaSatisfacao.create({
      data: { empresaId: ctx.empresaId, reservaId: reserva.id, pessoaId: reserva.pessoaId, etapa },
    });
    if (reserva.pessoa.usuario?.id) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: reserva.pessoa.usuario.id,
        titulo: "Nova pesquisa de satisfação",
        texto: "Conte como está sendo sua experiência conosco (leva menos de 1 minuto).",
        link: PAINEIS.CLIENTE.rota,
      });
    }
    return p.id;
  });
}

export async function responderPesquisa(ctx: Contexto, dados: unknown) {
  const d = responderPesquisaSchema.parse(dados);
  const pesquisa = await prisma.pesquisaSatisfacao.findFirst({
    where: { id: d.pesquisaId, empresaId: ctx.empresaId },
  });
  if (!pesquisa) throw new ErroNegocio("Pesquisa não encontrada.");
  if (pesquisa.respondidaEm) throw new ErroNegocio("Esta pesquisa já foi respondida.");

  if (ctx.perfil === "CLIENTE") {
    const pessoaId = await obterPessoaIdDoCliente(ctx);
    if (!pessoaId || pesquisa.pessoaId !== pessoaId) {
      throw new ErroNegocio("Sem permissão para responder esta pesquisa.");
    }
  }

  await prisma.pesquisaSatisfacao.update({
    where: { id: pesquisa.id },
    data: { nota: d.nota, comentario: d.comentario ?? null, respondidaEm: new Date() },
  });
}

export async function resumoPesquisasGestor(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor acessa os resultados de satisfação.");
  const [pesquisas, reservasVendidas] = await Promise.all([
    prisma.pesquisaSatisfacao.findMany({
      where: { empresaId: ctx.empresaId },
      include: {
        pessoa: { select: { nome: true } },
        reserva: { select: { unidade: { select: { numero: true } } } },
      },
      orderBy: [{ respondidaEm: "desc" }, { criadoEm: "desc" }],
      take: 100,
    }),
    prisma.reserva.findMany({
      where: { empresaId: ctx.empresaId, situacao: { finaliza: true } },
      select: { id: true, pessoa: { select: { nome: true } }, unidade: { select: { numero: true } } },
      orderBy: { criadoEm: "desc" },
      take: 50,
    }),
  ]);

  const notas = pesquisas.filter((p) => p.nota !== null).map((p) => p.nota as number);
  return {
    nps: calcularNps(notas),
    pesquisas,
    reservasVendidas,
  };
}
