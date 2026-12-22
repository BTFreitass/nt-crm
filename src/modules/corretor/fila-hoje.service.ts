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

export type ItemCadenciaFollowup = {
  leadId: string;
  clienteNome: string;
  telefone: string | null;
  marco: "D+1" | "D+3" | "D+7" | "D+15";
  diasDesdeCriacao: number;
  situacaoNome: string;
};

export type DadosFilaHoje = {
  simulacoesAbertas: ItemSimulacaoAberta[];
  pastasPendentes: ItemPastaPendente[];
  cadenciaFollowup: ItemCadenciaFollowup[];
};

/** Carrega prioridades imediatas do corretor para o card "Sua Fila de Hoje". */
export async function obterFilaHojeCorretor(ctx: Contexto): Promise<DadosFilaHoje> {
  const ha48h = new Date(Date.now() - 48 * 3_600_000);
  const ha18h = new Date(Date.now() - 18 * 3_600_000);

  const [simsCaixa, simsConsorcio, pastas, docsRecusados, leadsAtivos] = await Promise.all([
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
    prisma.lead.findMany({
      where: {
        empresaId: ctx.empresaId,
        corretorId: ctx.usuarioId,
        situacao: { finaliza: false, cancela: false },
      },
      select: {
        id: true,
        criadoEm: true,
        pessoa: { select: { nome: true, telefone: true } },
        situacao: { select: { nome: true } },
        interacoes: {
          orderBy: { criadoEm: "desc" },
          take: 1,
          select: { criadoEm: true },
        },
      },
      orderBy: { criadoEm: "desc" },
      take: 40,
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

  const agora = Date.now();
  const cadenciaFollowup: ItemCadenciaFollowup[] = [];
  for (const l of leadsAtivos) {
    const ultimaInteracao = l.interacoes[0]?.criadoEm;
    if (ultimaInteracao && ultimaInteracao >= ha18h) continue;
    const dias = Math.floor((agora - l.criadoEm.getTime()) / 86_400_000);
    let marco: ItemCadenciaFollowup["marco"] | null = null;
    if (dias >= 1 && dias <= 2) marco = "D+1";
    else if (dias >= 3 && dias <= 5) marco = "D+3";
    else if (dias >= 7 && dias <= 10) marco = "D+7";
    else if (dias >= 15 && dias <= 21) marco = "D+15";
    if (!marco) continue;
    cadenciaFollowup.push({
      leadId: l.id,
      clienteNome: l.pessoa.nome,
      telefone: l.pessoa.telefone,
      marco,
      diasDesdeCriacao: dias,
      situacaoNome: l.situacao.nome,
    });
    if (cadenciaFollowup.length >= 6) break;
  }

  return { simulacoesAbertas, pastasPendentes, cadenciaFollowup };
}
