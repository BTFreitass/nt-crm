import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoComissao, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarHistorico, listarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { listarSituacoes, moverNaTransacao } from "@/modules/workflow/workflow.service";
import { listarDocumentos } from "@/modules/documentos/documentos.service";
import { especificidade } from "./comissoes.regras";

const exigirGestor = (ctx: Contexto) => {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor faz esta operação.");
};

const perc = z.preprocess((v) => (typeof v === "string" ? v.replace(",", ".") : v), z.coerce.number().min(0, "Percentual inválido.").max(20, "Percentual acima de 20%."));
export const regraSchema = z
  .object({
    nome: z.string().trim().min(2, "Informe o nome da regra."),
    empreendimentoId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
    imobiliariaId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
    corretorId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
    percentualImobiliaria: perc,
    percentualCorretor: perc,
    ativa: z.boolean().default(true),
  })
  .refine((d) => d.percentualImobiliaria + d.percentualCorretor > 0, { message: "Informe pelo menos um percentual.", path: ["percentualCorretor"] });

export const filtroComissoesSchema = z.object({
  situacao: z.string().optional().catch(undefined),
  status: z.enum(["abertas", "pagas", "canceladas"]).optional().catch(undefined),
  beneficiario: z.enum(["IMOBILIARIA", "CORRETOR"]).optional().catch(undefined),
  q: z.string().trim().optional().catch(undefined),
});

// ───────────── Regras (gestor) ─────────────

export async function listarRegras(ctx: Contexto) {
  exigirGestor(ctx);
  const regras = await prisma.comissaoRegra.findMany({
    where: { empresaId: ctx.empresaId },
    include: { empreendimento: { select: { nome: true } }, imobiliaria: { select: { nomeFantasia: true } }, corretor: { select: { nome: true } }, _count: { select: { comissoes: true } } },
    orderBy: [{ ativa: "desc" }, { criadoEm: "desc" }],
  });
  return regras.sort((a, b) => Number(b.ativa) - Number(a.ativa) || especificidade(b) - especificidade(a));
}

export async function salvarRegra(ctx: Contexto, id: string | null, dados: unknown) {
  exigirGestor(ctx);
  const d = regraSchema.parse(dados);
  const data = { ...d, empreendimentoId: d.empreendimentoId ?? null, imobiliariaId: d.imobiliariaId ?? null, corretorId: d.corretorId ?? null };
  if (data.empreendimentoId && !(await prisma.empreendimento.findFirst({ where: { id: data.empreendimentoId, empresaId: ctx.empresaId } }))) throw new ErroNegocio("Empreendimento inválido.");
  if (data.imobiliariaId && !(await prisma.imobiliaria.findFirst({ where: { id: data.imobiliariaId, empresaId: ctx.empresaId } }))) throw new ErroNegocio("Imobiliária inválida.");
  if (data.corretorId && !(await prisma.usuario.findFirst({ where: { id: data.corretorId, empresaId: ctx.empresaId } }))) throw new ErroNegocio("Corretor inválido.");
  return prisma.$transaction(async (tx) => {
    if (!id) {
      const r = await tx.comissaoRegra.create({ data: { ...data, empresaId: ctx.empresaId } });
      await registrarHistorico(tx, ctx, "ComissaoRegra", r.id, "criada", null, `${r.nome}: imobiliária ${d.percentualImobiliaria}% / corretor ${d.percentualCorretor}%`);
      return r.id;
    }
    const atual = await tx.comissaoRegra.findFirst({ where: { id, empresaId: ctx.empresaId } });
    if (!atual) throw new ErroNegocio("Regra não encontrada.");
    await tx.comissaoRegra.update({ where: { id }, data });
    await registrarHistorico(tx, ctx, "ComissaoRegra", id, "editada", `${Number(atual.percentualImobiliaria)}% / ${Number(atual.percentualCorretor)}%`, `${d.percentualImobiliaria}% / ${d.percentualCorretor}%`);
    return id;
  });
}

// ───────────── Comissões ─────────────

function whereComissoes(ctx: Contexto, f: z.infer<typeof filtroComissoesSchema>): Prisma.ComissaoWhereInput {
  const and: Prisma.ComissaoWhereInput[] = [escopoComissao(ctx)];
  if (f.situacao) and.push({ situacaoId: f.situacao });
  if (f.beneficiario) and.push({ beneficiario: f.beneficiario });
  if (f.status === "abertas") and.push({ situacao: { finaliza: false, cancela: false } });
  if (f.status === "pagas") and.push({ situacao: { finaliza: true } });
  if (f.status === "canceladas") and.push({ situacao: { cancela: true } });
  if (f.q) and.push({ OR: [{ reserva: { pessoa: { nome: { contains: f.q, mode: "insensitive" } } } }, { corretor: { nome: { contains: f.q, mode: "insensitive" } } }, { imobiliaria: { nomeFantasia: { contains: f.q, mode: "insensitive" } } }] });
  return { AND: and };
}

const incluirLista = {
  situacao: { select: { id: true, nome: true, cor: true, finaliza: true, cancela: true } },
  imobiliaria: { select: { nomeFantasia: true } },
  corretor: { select: { nome: true } },
  lote: { select: { descricao: true } },
  reserva: { select: { id: true, pessoa: { select: { nome: true } }, unidade: { select: { numero: true, bloco: { select: { nome: true } } } } } },
} as const;

export async function listarComissoes(ctx: Contexto, filtro: unknown) {
  const f = filtroComissoesSchema.parse(filtro);
  const where = whereComissoes(ctx, f);
  const [itens, abertas, pagas] = await Promise.all([
    prisma.comissao.findMany({ where, include: incluirLista, orderBy: [{ criadoEm: "desc" }], take: 300 }),
    prisma.comissao.aggregate({ where: { AND: [escopoComissao(ctx), { situacao: { finaliza: false, cancela: false } }] }, _sum: { valor: true }, _count: true }),
    prisma.comissao.aggregate({ where: { AND: [escopoComissao(ctx), { situacao: { finaliza: true } }] }, _sum: { valor: true }, _count: true }),
  ]);
  return {
    itens,
    aReceber: Number(abertas._sum.valor ?? 0),
    qtdAbertas: abertas._count,
    pagas: Number(pagas._sum.valor ?? 0),
    qtdPagas: pagas._count,
  };
}

export async function quadroComissoes(
  ctx: Contexto,
  filtro: unknown,
  paginacao?: { situacaoId?: string; skip?: number; take?: number },
) {
  const f = filtroComissoesSchema.parse(filtro);
  const todasSituacoes = await listarSituacoes(ctx, "COMISSAO");
  const situacoes = paginacao?.situacaoId
    ? todasSituacoes.filter((s) => s.id === paginacao.situacaoId)
    : todasSituacoes;
  const base = whereComissoes(ctx, { ...f, situacao: undefined, status: undefined });
  if (!situacoes.length) return [];

  const skip = Math.max(0, paginacao?.skip ?? 0);
  const take = Math.min(100, Math.max(1, paginacao?.take ?? 100));

  const [listasPorColuna, totaisPorSituacao] = await Promise.all([
    Promise.all(
      situacoes.map((s) =>
        prisma.comissao.findMany({
          where: { AND: [base, { situacaoId: s.id }] },
          include: incluirLista,
          orderBy: { atualizadoEm: "desc" },
          skip,
          take,
        }),
      ),
    ),
    prisma.comissao.groupBy({
      by: ["situacaoId"],
      where: base,
      _count: { _all: true },
      _sum: { valor: true },
    }),
  ]);

  const aggMap = new Map(totaisPorSituacao.map((t) => [t.situacaoId, { total: t._count._all, valor: Number(t._sum.valor ?? 0) }]));
  return situacoes.map((s, idx) => {
    const agg = aggMap.get(s.id);
    return { situacao: s, itens: listasPorColuna[idx] ?? [], total: agg?.total ?? 0, valor: agg?.valor ?? 0 };
  });
}

export async function fichaComissao(ctx: Contexto, id: string) {
  const c = await prisma.comissao.findFirst({
    where: { AND: [escopoComissao(ctx), { id }] },
    include: {
      ...incluirLista,
      situacao: true,
      regra: { select: { nome: true } },
      reserva: { select: { id: true, valorTotal: true, contratoAssinado: true, pessoa: { select: { nome: true } }, unidade: { select: { numero: true, bloco: { select: { nome: true } } } }, repasse: { select: { id: true, situacao: { select: { nome: true, finaliza: true } } } } } },
    },
  });
  if (!c) return null;
  const [situacoes, documentos, historico] = await Promise.all([listarSituacoes(ctx, "COMISSAO"), listarDocumentos(ctx, "Comissao", id), listarHistorico(ctx, "Comissao", id)]);
  return { c, situacoes, documentos, historico };
}

/** Imobiliária (da própria comissão) ou gestor informa a nota fiscal. */
export async function informarNotaFiscal(ctx: Contexto, id: string, numero: string) {
  const n = numero.trim();
  if (n.length < 2) throw new ErroNegocio("Informe o número da nota fiscal.");
  if (!["GESTOR", "IMOBILIARIA", "CORRETOR"].includes(ctx.perfil)) throw new ErroNegocio("Sem permissão.");
  await prisma.$transaction(async (tx) => {
    const c = await tx.comissao.findFirst({ where: { AND: [escopoComissao(ctx), { id }] }, include: { situacao: true } });
    if (!c) throw new ErroNegocio("Comissão não encontrada ou sem permissão.");
    if (c.situacao.finaliza || c.situacao.cancela) throw new ErroNegocio("Comissão encerrada.");
    await tx.comissao.update({ where: { id }, data: { notaFiscal: n } });
    await registrarHistorico(tx, ctx, "Comissao", id, "notaFiscal", c.notaFiscal, n);
    // Avança para "Nota fiscal recebida" se a próxima situação exigir a NF
    const proxima = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "COMISSAO", ativa: true, ordem: { gt: c.situacao.ordem }, camposObrigatorios: { has: "notaFiscal" }, finaliza: false } , orderBy: { ordem: "asc" } });
    if (proxima && (!proxima.perfisPermitidos.length || proxima.perfisPermitidos.includes(ctx.perfil))) await moverNaTransacao(tx, ctx, "Comissao", id, proxima.id);
  });
}

/** Pagamento em lote (gestor): grava a data, cria o lote e move todas para a situação que finaliza. */
export async function pagarEmLote(ctx: Contexto, ids: string[], descricao: string, dataPagamento: string) {
  exigirGestor(ctx);
  const idsUnicos = Array.from(new Set(ids.filter(Boolean))).sort();
  if (!idsUnicos.length) throw new ErroNegocio("Selecione as comissões.");
  if (descricao.trim().length < 3) throw new ErroNegocio("Descreva o lote (ex.: Comissões dezembro).");
  const dataPg = new Date(`${dataPagamento}T12:00:00-03:00`);
  if (Number.isNaN(dataPg.getTime())) throw new ErroNegocio("Data de pagamento inválida.");
  const paga = await prisma.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "COMISSAO", finaliza: true, ativa: true }, orderBy: { ordem: "asc" } });
  if (!paga) throw new ErroNegocio("Configure a situação de comissão paga no workflow.");
  return prisma.$transaction(async (tx) => {
    // 5.5: Trava todas as comissões em ordem determinística (evita deadlock e pagamento em lote duplicado)
    await tx.$queryRaw`
      SELECT id FROM "Comissao"
      WHERE "empresaId" = ${ctx.empresaId} AND id = ANY(${idsUnicos}::text[])
      ORDER BY id
      FOR UPDATE
    `;
    const comissoes = await tx.comissao.findMany({
      where: { AND: [escopoComissao(ctx), { id: { in: idsUnicos } }] },
      include: { situacao: true },
    });
    if (comissoes.length !== idsUnicos.length) throw new ErroNegocio("Há comissões inválidas na seleção.");
    const encerrada = comissoes.find((c) => c.situacao.finaliza || c.situacao.cancela || c.pagoEm !== null || c.loteId !== null);
    if (encerrada) throw new ErroNegocio("Há comissões já pagas ou canceladas na seleção.");
    const total = comissoes.reduce((a, c) => a + Number(c.valor), 0);
    const lote = await tx.pagamentoLote.create({ data: { empresaId: ctx.empresaId, descricao: descricao.trim(), dataPagamento: dataPg, total, criadoPorId: ctx.usuarioId } });
    for (const c of comissoes) {
      await tx.comissao.update({ where: { id: c.id }, data: { pagoEm: dataPg, loteId: lote.id } });
      await moverNaTransacao(tx, ctx, "Comissao", c.id, paga.id);
      const destinatarios = await tx.usuario.findMany({
        where: { empresaId: ctx.empresaId, ativo: true, OR: [...(c.corretorId ? [{ id: c.corretorId }] : []), ...(c.beneficiario === "IMOBILIARIA" && c.imobiliariaId ? [{ imobiliariaId: c.imobiliariaId, perfis: { some: { perfil: "IMOBILIARIA" as const } } }] : [])] },
        select: { id: true, perfis: { select: { perfil: true } } },
      });
      for (const u of destinatarios) {
        const painel = u.perfis.some((p) => p.perfil === "IMOBILIARIA") && c.beneficiario === "IMOBILIARIA" ? "IMOBILIARIA" : "CORRETOR";
        await notificar(tx, { empresaId: ctx.empresaId, usuarioId: u.id, titulo: "Comissão paga", texto: `${Number(c.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · ${lote.descricao}`, link: `${PAINEIS[painel].rota}/comissoes/${c.id}` });
      }
    }
    return { loteId: lote.id, total, quantidade: comissoes.length };
  });
}

export async function cancelarComissao(ctx: Contexto, id: string, motivo: string, situacaoId?: string) {
  exigirGestor(ctx);
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o motivo do cancelamento.");
  const destino =
    (situacaoId && (await prisma.workflowSituacao.findFirst({ where: { id: situacaoId, empresaId: ctx.empresaId, processo: "COMISSAO", cancela: true } }))) ||
    (await prisma.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "COMISSAO", cancela: true, ativa: true }, orderBy: { ordem: "asc" } }));
  if (!destino) throw new ErroNegocio("Não existe situação de cancelamento de comissão no workflow.");
  await prisma.$transaction(async (tx) => {
    const c = await tx.comissao.findFirst({ where: { AND: [escopoComissao(ctx), { id }] } });
    if (!c) throw new ErroNegocio("Comissão não encontrada.");
    await tx.comissao.update({ where: { id }, data: { observacoes: [c.observacoes, `Cancelada: ${m}`].filter(Boolean).join("\n") } });
    await registrarHistorico(tx, ctx, "Comissao", id, "motivo do cancelamento", null, m);
    await moverNaTransacao(tx, ctx, "Comissao", id, destino.id);
  });
}

export async function listarLotes(ctx: Contexto) {
  exigirGestor(ctx);
  return prisma.pagamentoLote.findMany({ where: { empresaId: ctx.empresaId }, include: { _count: { select: { comissoes: true } } }, orderBy: { dataPagamento: "desc" }, take: 50 });
}
