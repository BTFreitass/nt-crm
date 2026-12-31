import "server-only";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { formatarData } from "@/lib/format";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { calcularNps, statusEfetivoBoleto } from "@/modules/posvenda/posvenda.regras";
import { gerarCsv } from "./csv";

export type TipoRelatorioCsv = "leads" | "vendas" | "comissoes" | "boletos" | "chamados";

export async function resumoGerencial(
  ctx: Contexto,
  periodo?: { de?: Date; ate?: Date },
) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor acessa relatórios gerenciais.");
  const filtroData =
    periodo?.de || periodo?.ate
      ? {
          criadoEm: {
            ...(periodo.de ? { gte: periodo.de } : {}),
            ...(periodo.ate ? { lte: periodo.ate } : {}),
          },
        }
      : {};
  const e = { empresaId: ctx.empresaId, ...filtroData };
  const agora = new Date();

  // Etapa 9.3: todas as agregações calculadas diretamente no PostgreSQL via count/aggregate/groupBy
  const [
    totalLeads,
    leadsAtivos,
    vendasAgg,
    reservasAtivas,
    comPagasAgg,
    comPrevistasAgg,
    repassesAtivos,
    boletosPagos,
    boletosVencidosAgg,
    chamadosPorStatus,
    notasNpsPorValor,
  ] = await Promise.all([
    prisma.lead.count({ where: e }),
    prisma.lead.count({ where: { ...e, situacao: { finaliza: false, cancela: false } } }),
    prisma.reserva.aggregate({
      where: { ...e, situacao: { finaliza: true }, distratadaEm: null },
      _count: { _all: true },
      _sum: { valorTotal: true },
    }),
    prisma.reserva.count({ where: { ...e, ativa: true } }),
    prisma.comissao.aggregate({
      where: { ...e, pagoEm: { not: null } },
      _sum: { valor: true },
    }),
    prisma.comissao.aggregate({
      where: { ...e, pagoEm: null },
      _sum: { valor: true },
    }),
    prisma.repasse.count({ where: { ...e, situacao: { finaliza: false, cancela: false } } }),
    prisma.boleto.count({ where: { ...e, status: "PAGO" } }),
    prisma.boleto.aggregate({
      where: {
        ...e,
        OR: [
          { status: "VENCIDO" },
          { status: "ABERTO", vencimento: { lt: agora } },
        ],
      },
      _count: { _all: true },
      _sum: { valor: true },
    }),
    prisma.chamadoAssistencia.groupBy({
      by: ["status"],
      where: e,
      _count: { _all: true },
    }),
    prisma.pesquisaSatisfacao.groupBy({
      by: ["nota"],
      where: { ...e, nota: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const qtdVendas = vendasAgg._count._all;
  const vgvVendido = Number(vendasAgg._sum.valorTotal ?? 0);
  const comissoesPagas = Number(comPagasAgg._sum.valor ?? 0);
  const comissoesPrevistas = Number(comPrevistasAgg._sum.valor ?? 0);
  const boletosVencidos = boletosVencidosAgg._count._all;
  const valorVencido = Number(boletosVencidosAgg._sum.valor ?? 0);

  let chamadosAbertos = 0;
  let chamadosConcluidos = 0;
  for (const row of chamadosPorStatus) {
    if (row.status === "CONCLUIDO") chamadosConcluidos += row._count._all;
    else if (row.status !== "CANCELADO") chamadosAbertos += row._count._all;
  }

  const notasExpandidas: number[] = [];
  for (const row of notasNpsPorValor) {
    if (row.nota === null) continue;
    for (let i = 0; i < row._count._all; i++) notasExpandidas.push(row.nota);
  }
  const nps = calcularNps(notasExpandidas);

  return {
    totalLeads,
    leadsAtivos,
    qtdVendas,
    vgvVendido,
    reservasAtivas,
    comissoesPagas,
    comissoesPrevistas,
    repassesAtivos,
    boletosPagos,
    boletosVencidos,
    valorVencido,
    chamadosAbertos,
    chamadosConcluidos,
    nps,
  };
}

export async function exportarCsv(ctx: Contexto, tipo: TipoRelatorioCsv): Promise<{ arquivo: string; csv: string }> {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor exporta relatórios.");
  await exigirPermissaoGrupo(ctx, "relatorios.exportar");
  const e = { empresaId: ctx.empresaId };

  switch (tipo) {
    case "leads": {
      const rows = await prisma.lead.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true, telefone: true, email: true } },
          situacao: { select: { nome: true } },
          empreendimento: { select: { nome: true } },
          corretor: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-leads.csv",
        csv: gerarCsv(
          ["Nome", "Telefone", "E-mail", "Empreendimento", "Situação", "Origem", "Corretor", "Score", "Criado em"],
          rows.map((r) => [
            r.pessoa.nome,
            r.pessoa.telefone,
            r.pessoa.email,
            r.empreendimento?.nome,
            r.situacao.nome,
            r.origem,
            r.corretor?.nome,
            r.score,
            formatarData(r.criadoEm),
          ]),
        ),
      };
    }

    case "vendas": {
      const rows = await prisma.reserva.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true } },
          situacao: { select: { nome: true } },
          corretor: { select: { nome: true } },
          unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: { select: { nome: true } } } } } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-vendas-reservas.csv",
        csv: gerarCsv(
          ["Empreendimento", "Bloco", "Unidade", "Cliente", "Corretor", "Situação", "Valor Total", "Criado em"],
          rows.map((r) => [
            r.unidade.bloco.etapa.empreendimento.nome,
            r.unidade.bloco.nome,
            r.unidade.numero,
            r.pessoa.nome,
            r.corretor.nome,
            r.situacao.nome,
            Number(r.valorTotal).toFixed(2).replace(".", ","),
            formatarData(r.criadoEm),
          ]),
        ),
      };
    }

    case "comissoes": {
      const rows = await prisma.comissao.findMany({
        where: e,
        include: {
          situacao: { select: { nome: true } },
          corretor: { select: { nome: true } },
          imobiliaria: { select: { nomeFantasia: true } },
          reserva: { select: { unidade: { select: { numero: true } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-comissoes.csv",
        csv: gerarCsv(
          ["Unidade", "Beneficiário", "Nome", "Situação", "Percentual", "Valor", "NF", "Pago em"],
          rows.map((r) => [
            r.reserva.unidade.numero,
            r.beneficiario,
            r.beneficiario === "CORRETOR" ? r.corretor?.nome : r.imobiliaria?.nomeFantasia,
            r.situacao.nome,
            Number(r.percentual).toFixed(2).replace(".", ","),
            Number(r.valor).toFixed(2).replace(".", ","),
            r.notaFiscal,
            formatarData(r.pagoEm),
          ]),
        ),
      };
    }

    case "boletos": {
      const rows = await prisma.boleto.findMany({
        where: e,
        include: {
          reserva: { select: { pessoa: { select: { nome: true } }, unidade: { select: { numero: true } } } },
        },
        orderBy: { vencimento: "asc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-boletos.csv",
        csv: gerarCsv(
          ["Cliente", "Unidade", "Descrição", "Nosso Número", "Vencimento", "Valor", "Status", "Pago em"],
          rows.map((r) => [
            r.reserva.pessoa.nome,
            r.reserva.unidade.numero,
            r.descricao,
            r.nossoNumero,
            formatarData(r.vencimento),
            Number(r.valor).toFixed(2).replace(".", ","),
            statusEfetivoBoleto(r.status, r.vencimento),
            formatarData(r.pagoEm),
          ]),
        ),
      };
    }

    case "chamados": {
      const rows = await prisma.chamadoAssistencia.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true } },
          reserva: { select: { unidade: { select: { numero: true } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-assistencia-tecnica.csv",
        csv: gerarCsv(
          ["Protocolo", "Cliente", "Unidade", "Categoria", "Título", "Prioridade", "Status", "Aberto em", "Concluído em"],
          rows.map((r) => [
            r.protocolo,
            r.pessoa.nome,
            r.reserva.unidade.numero,
            r.categoria,
            r.titulo,
            r.prioridade,
            r.status,
            formatarData(r.criadoEm),
            formatarData(r.concluidoEm),
          ]),
        ),
      };
    }
  }
}
