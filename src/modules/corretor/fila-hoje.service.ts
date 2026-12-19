import "server-only";
import { prisma } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";

export type ItemSimulacaoAberta = {
  id: string;
  origem: "CAIXA" | "CONSORCIO";
  clienteNome: string;
  telefone: string | null;
  resumo: string;
  visualizacoes: number;
  ultimaVisualizacaoEm: string;
  linkDestino: string;
};

export type ItemPastaPendente = {
  id: string;
  clienteNome: string;
  telefone: string | null;
  situacaoNome: string;
  docsRecusados: number;
  observacao: string | null;
};

export type DadosFilaHoje = {
  simulacoesAbertas: ItemSimulacaoAberta[];
  pastasPendentes: ItemPastaPendente[];
};

/** Carrega prioridades imediatas do corretor para o card "Sua Fila de Hoje". */
export async function obterFilaHojeCorretor(ctx: Contexto): Promise<DadosFilaHoje> {
  const ha48h = new Date(Date.now() - 48 * 3_600_000);

  const [simsCaixa, simsConsorcio, pastas, docsRecusados] = await Promise.all([
    prisma.simulacaoFinanciamento
      .findMany({
        where: {
          empresaId: ctx.empresaId,
          corretorId: ctx.usuarioId,
          ultimaVisualizacaoEm: { gte: ha48h },
        },
        orderBy: { ultimaVisualizacaoEm: "desc" },
        take: 6,
      })
      .catch(() => []),
    prisma.simulacaoConsorcio
      .findMany({
        where: {
          empresaId: ctx.empresaId,
          corretorId: ctx.usuarioId,
          ultimaVisualizacaoEm: { gte: ha48h },
        },
        orderBy: { ultimaVisualizacaoEm: "desc" },
        take: 6,
      })
      .catch(() => []),
    prisma.preCadastro.findMany({
      where: {
        empresaId: ctx.empresaId,
        corretorId: ctx.usuarioId,
        situacao: { finaliza: false, cancela: false },
      },
      select: {
        id: true,
        observacoesDocumentacao: true,
        pessoa: { select: { nome: true, telefone: true } },
        situacao: { select: { nome: true } },
      },
      orderBy: { atualizadoEm: "desc" },
      take: 30,
    }),
    prisma.documento.groupBy({
      by: ["entidadeId"],
      where: {
        empresaId: ctx.empresaId,
        entidade: "PreCadastro",
        status: "RECUSADO",
        excluidoEm: null,
      },
      _count: { _all: true },
    }),
  ]);

  const recusadosPorPasta = new Map(docsRecusados.map((d) => [d.entidadeId, d._count._all]));

  const simulacoesAbertas: ItemSimulacaoAberta[] = [
    ...simsCaixa.map((s) => ({
      id: `cx-${s.id}`,
      origem: "CAIXA" as const,
      clienteNome: s.clienteNome,
      telefone: s.clienteTelefone,
      resumo: `${s.faixaMcmv}${s.empreendimentoNome ? ` · ${s.empreendimentoNome}` : ""}`,
      visualizacoes: s.visualizacoes,
      ultimaVisualizacaoEm: (s.ultimaVisualizacaoEm ?? s.criadoEm).toISOString(),
      linkDestino: s.preCadastroId
        ? `/corretor/pre-cadastros/${s.preCadastroId}`
        : s.leadId
          ? `/corretor/leads/${s.leadId}`
          : "/corretor",
    })),
    ...simsConsorcio.map((s) => ({
      id: `cs-${s.id}`,
      origem: "CONSORCIO" as const,
      clienteNome: s.clienteNome,
      telefone: s.clienteTelefone,
      resumo: `Consórcio ${s.administradora} · ${s.nome}`,
      visualizacoes: s.visualizacoes,
      ultimaVisualizacaoEm: (s.ultimaVisualizacaoEm ?? s.criadoEm).toISOString(),
      linkDestino: "/corretor/consorcios",
    })),
  ]
    .sort((a, b) => b.ultimaVisualizacaoEm.localeCompare(a.ultimaVisualizacaoEm))
    .slice(0, 6);

  const pastasPendentes: ItemPastaPendente[] = pastas
    .map((p) => {
      const qtdRec = recusadosPorPasta.get(p.id) ?? 0;
      const ehFaltando = /faltando|pendent|pendênc|incomplet/i.test(p.situacao.nome);
      if (!ehFaltando && qtdRec === 0 && !p.observacoesDocumentacao) return null;
      return {
        id: p.id,
        clienteNome: p.pessoa.nome,
        telefone: p.pessoa.telefone,
        situacaoNome: p.situacao.nome,
        docsRecusados: qtdRec,
        observacao: p.observacoesDocumentacao,
      };
    })
    .filter((x): x is ItemPastaPendente => x !== null)
    .slice(0, 6);

  return { simulacoesAbertas, pastasPendentes };
}
