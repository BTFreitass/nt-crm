import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { preprocessDinheiroOpcional, preprocessDinheiroOuZero } from "@/lib/numero";
import { ErroNegocio } from "@/lib/result";
import { escopoRepasse, escopoReserva, type Contexto } from "@/lib/scope";
import { registrarDiferencas, registrarHistorico, listarHistorico } from "@/modules/historico/historico.service";
import { listarSituacoes, moverNaTransacao } from "@/modules/workflow/workflow.service";
import { checklistDocumentos, listarDocumentos, podeAvaliarDocumentos } from "@/modules/documentos/documentos.service";
import { opcoesCorrespondentes } from "@/modules/precadastros/precadastros.service";
import { abrirRepasseDaVenda } from "./repasses.geracao";

export const podeEditarRepasse = (ctx: Contexto) => ctx.perfil === "GESTOR" || ctx.perfil === "CORRESPONDENTE";

const dinheiro = z.preprocess(
  preprocessDinheiroOuZero,
  z.coerce.number({ message: "Valor inválido." }).min(0).max(999_999_999),
);
const dinheiroOpcional = z.preprocess(
  preprocessDinheiroOpcional,
  z.coerce.number({ message: "Valor inválido." }).min(0).max(999_999_999).nullable(),
);
const data = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.date().nullable());
const texto = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(2000).nullable().optional());

export const repasseSchema = z.object({
  correspondenteId: texto,
  banco: texto,
  numeroContrato: texto,
  valorFinanciado: dinheiro,
  valorSubsidio: dinheiro,
  valorFgts: dinheiro,
  valorAvaliacao: dinheiroOpcional,
  dataAssinatura: data,
  dataRegistro: data,
  previsaoLiberacao: data,
  dataLiberacao: data,
  observacoes: texto,
});

export const filtroRepassesSchema = z.object({
  q: z.string().trim().optional().catch(undefined),
  situacao: z.string().optional().catch(undefined),
  empreendimento: z.string().optional().catch(undefined),
  banco: z.string().optional().catch(undefined),
});

function whereRepasses(ctx: Contexto, f: z.infer<typeof filtroRepassesSchema>): Prisma.RepasseWhereInput {
  const and: Prisma.RepasseWhereInput[] = [escopoRepasse(ctx)];
  if (f.q) {
    const dig = f.q.replace(/\D/g, "");
    and.push({ OR: [{ reserva: { pessoa: { nome: { contains: f.q, mode: "insensitive" } } } }, ...(dig.length >= 4 ? [{ reserva: { pessoa: { cpf: { contains: dig } } } }] : []), { numeroContrato: { contains: f.q } }] });
  }
  if (f.situacao) and.push({ situacaoId: f.situacao });
  if (f.banco) and.push({ banco: f.banco });
  if (f.empreendimento) and.push({ reserva: { unidade: { bloco: { etapa: { empreendimentoId: f.empreendimento } } } } });
  return { AND: and };
}

const incluirLista = {
  situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
  correspondente: { select: { razaoSocial: true } },
  reserva: {
    select: {
      id: true,
      valorTotal: true,
      pessoa: { select: { nome: true, cpf: true } },
      corretor: { select: { nome: true } },
      unidade: { select: { numero: true, bloco: { select: { nome: true, etapa: { select: { empreendimento: { select: { nome: true } } } } } } } },
    },
  },
} as const;

export async function listarRepasses(ctx: Contexto, filtro: unknown) {
  const f = filtroRepassesSchema.parse(filtro);
  const where = whereRepasses(ctx, f);
  const [itens, soma] = await Promise.all([
    prisma.repasse.findMany({ where, include: incluirLista, orderBy: { criadoEm: "desc" }, take: 200 }),
    prisma.repasse.aggregate({ where, _sum: { valorFinanciado: true } }),
  ]);
  return { itens, total: itens.length, valorFinanciado: Number(soma._sum.valorFinanciado ?? 0) };
}

export async function quadroRepasses(
  ctx: Contexto,
  filtro: unknown,
  paginacao?: { situacaoId?: string; skip?: number; take?: number },
) {
  const f = filtroRepassesSchema.parse(filtro);
  const todasSituacoes = await listarSituacoes(ctx, "REPASSE");
  const situacoes = paginacao?.situacaoId
    ? todasSituacoes.filter((s) => s.id === paginacao.situacaoId)
    : todasSituacoes;
  const base = whereRepasses(ctx, { ...f, situacao: undefined });
  if (!situacoes.length) return [];

  const skip = Math.max(0, paginacao?.skip ?? 0);
  const take = Math.min(100, Math.max(1, paginacao?.take ?? 100));

  const [listasPorColuna, totaisPorSituacao] = await Promise.all([
    Promise.all(
      situacoes.map((s) =>
        prisma.repasse.findMany({
          where: { AND: [base, { situacaoId: s.id }] },
          include: incluirLista,
          orderBy: { atualizadoEm: "desc" },
          skip,
          take,
        }),
      ),
    ),
    prisma.repasse.groupBy({
      by: ["situacaoId"],
      where: base,
      _count: { _all: true },
      _sum: { valorFinanciado: true },
    }),
  ]);

  const aggMap = new Map(totaisPorSituacao.map((t) => [t.situacaoId, { total: t._count._all, valor: Number(t._sum.valorFinanciado ?? 0) }]));
  return situacoes.map((s, idx) => {
    const agg = aggMap.get(s.id);
    return { situacao: s, itens: listasPorColuna[idx] ?? [], total: agg?.total ?? 0, valor: agg?.valor ?? 0 };
  });
}

export async function fichaRepasse(ctx: Contexto, id: string) {
  const rp = await prisma.repasse.findFirst({
    where: { AND: [escopoRepasse(ctx), { id }] },
    include: {
      situacao: true,
      correspondente: { select: { id: true, razaoSocial: true } },
      reserva: {
        include: {
          pessoa: true,
          corretor: { select: { nome: true, telefone: true } },
          preCadastro: { select: { id: true, banco: true, valorFinanciamento: true, prazoMeses: true, taxaJuros: true } },
          unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: { select: { id: true, nome: true } } } } } } } },
        },
      },
    },
  });
  if (!rp) return null;
  const [situacoes, documentos, checklist, historico, correspondentes] = await Promise.all([
    listarSituacoes(ctx, "REPASSE"),
    listarDocumentos(ctx, "Repasse", id),
    checklistDocumentos(ctx, "Repasse", id),
    listarHistorico(ctx, "Repasse", id),
    opcoesCorrespondentes(ctx, rp.reserva.unidade.bloco.etapa.empreendimento.id),
  ]);
  return { rp, situacoes, documentos, checklist, historico, correspondentes, podeEditar: podeEditarRepasse(ctx), podeAvaliar: podeAvaliarDocumentos(ctx, "Repasse") };
}

export async function atualizarRepasse(ctx: Contexto, id: string, dados: unknown) {
  if (!podeEditarRepasse(ctx)) throw new ErroNegocio("Somente o correspondente ou o gestor editam o repasse.");
  const d = repasseSchema.parse(dados);
  const atual = await prisma.repasse.findFirst({ where: { AND: [escopoRepasse(ctx), { id }] } });
  if (!atual) throw new ErroNegocio("Repasse não encontrado ou sem permissão.");
  if (ctx.perfil === "CORRESPONDENTE" && d.correspondenteId && d.correspondenteId !== ctx.correspondenteId) throw new ErroNegocio("O correspondente não pode transferir o repasse.");
  const novo = { ...d, correspondenteId: d.correspondenteId ?? atual.correspondenteId, banco: d.banco ?? null, numeroContrato: d.numeroContrato ?? null, observacoes: d.observacoes ?? null };
  await prisma.$transaction(async (tx) => {
    await registrarDiferencas(tx, ctx, "Repasse", id, atual, novo);
    await tx.repasse.update({ where: { id }, data: novo });
  });
}

/** Abre o repasse manualmente para uma venda concluída (mesmo sem financiamento cadastrado). */
export async function iniciarRepasse(ctx: Contexto, reservaId: string) {
  if (!["GESTOR", "CORRESPONDENTE"].includes(ctx.perfil)) throw new ErroNegocio("Somente o gestor ou o correspondente abrem repasses.");
  return prisma.$transaction(async (tx) => {
    const r = await tx.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id: reservaId }] }, include: { situacao: true } });
    if (!r) throw new ErroNegocio("Reserva não encontrada ou sem permissão.");
    if (!r.situacao.finaliza || r.distratadaEm) throw new ErroNegocio("O repasse só começa depois da venda concluída.");
    const rp = await abrirRepasseDaVenda(tx, ctx, reservaId, true);
    if (!rp) throw new ErroNegocio("Configure as situações de repasse no workflow.");
    return rp.id;
  });
}

export async function cancelarRepasse(ctx: Contexto, id: string, motivo: string, situacaoId?: string) {
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o motivo do cancelamento.");
  const destino =
    (situacaoId && (await prisma.workflowSituacao.findFirst({ where: { id: situacaoId, empresaId: ctx.empresaId, processo: "REPASSE", cancela: true } }))) ||
    (await prisma.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "REPASSE", cancela: true, ativa: true }, orderBy: { ordem: "asc" } }));
  if (!destino) throw new ErroNegocio("Não existe situação de cancelamento de repasse no workflow.");
  await prisma.$transaction(async (tx) => {
    const rp = await tx.repasse.findFirst({ where: { AND: [escopoRepasse(ctx), { id }] } });
    if (!rp) throw new ErroNegocio("Repasse não encontrado ou sem permissão.");
    await tx.repasse.update({ where: { id }, data: { observacoes: [rp.observacoes, `Cancelado: ${m}`].filter(Boolean).join("\n") } });
    await registrarHistorico(tx, ctx, "Repasse", id, "motivo do cancelamento", null, m);
    await moverNaTransacao(tx, ctx, "Repasse", id, destino.id);
  });
}

/** Indicadores do correspondente/gestor: repasses por etapa e recursos a receber por mês. */
export async function indicadoresRepasse(ctx: Contexto) {
  const base = escopoRepasse(ctx);
  const abertos = await prisma.repasse.findMany({
    where: { AND: [base, { situacao: { finaliza: false, cancela: false } }] },
    select: { valorFinanciado: true, previsaoLiberacao: true, vencimentoEm: true },
  });
  const porMes = new Map<string, number>();
  for (const r of abertos) {
    const chave = r.previsaoLiberacao ? r.previsaoLiberacao.toISOString().slice(0, 7) : "sem previsão";
    porMes.set(chave, (porMes.get(chave) ?? 0) + Number(r.valorFinanciado));
  }
  const liberados = await prisma.repasse.aggregate({ where: { AND: [base, { situacao: { finaliza: true } }] }, _count: true, _sum: { valorFinanciado: true } });
  return {
    abertos: abertos.length,
    aReceber: abertos.reduce((a, r) => a + Number(r.valorFinanciado), 0),
    atrasados: abertos.filter((r) => r.vencimentoEm && r.vencimentoEm < new Date()).length,
    liberados: liberados._count,
    valorLiberado: Number(liberados._sum.valorFinanciado ?? 0),
    previsaoPorMes: [...porMes.entries()].sort(([a], [b]) => (a === "sem previsão" ? 1 : b === "sem previsão" ? -1 : a.localeCompare(b))).map(([mes, valor]) => ({ mes, valor })),
  };
}
