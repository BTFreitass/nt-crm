import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoEmpreendimento, type Contexto } from "@/lib/scope";
import { registrarDiferencas, registrarHistorico } from "@/modules/historico/historico.service";
import { exigirLimitePlano } from "@/modules/saas/planos.service";
import { podeGerenciarEmpreendimentos } from "./empreendimentos.policy";
import { gerarNumeros, totaisEspelho } from "./empreendimentos.regras";
import {
  empreendimentoSchema,
  loteSchema,
  nomeOrdemSchema,
  unidadeSchema,
  type FiltroEspelho,
} from "./empreendimentos.schema";

function exigirGestor(ctx: Contexto) {
  if (!podeGerenciarEmpreendimentos(ctx)) throw new ErroNegocio("Somente o gestor pode alterar empreendimentos.");
}

// ───────────── Leitura ─────────────

/** Empreendimentos do escopo com contagem de unidades por situação agregada no banco (Etapa 9.3, sem N+1). */
export async function listarEmpreendimentos(ctx: Contexto) {
  const emps = await prisma.empreendimento.findMany({
    where: escopoEmpreendimento(ctx),
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });
  if (emps.length === 0) return [];

  const empIds = emps.map((e) => e.id);
  const contagens = await prisma.$queryRaw<
    Array<{ empreendimentoId: string; situacao: string; qtd: bigint }>
  >`
    SELECT et."empreendimentoId", u."situacao"::text AS "situacao", COUNT(*)::bigint AS qtd
    FROM "Unidade" u
    JOIN "Bloco" b ON b."id" = u."blocoId"
    JOIN "Etapa" et ON et."id" = b."etapaId"
    WHERE u."empresaId" = ${ctx.empresaId}
      AND et."empreendimentoId" = ANY(${empIds})
    GROUP BY et."empreendimentoId", u."situacao"
  `;

  const mapa = new Map<string, ReturnType<typeof totaisEspelho>>();
  for (const row of contagens) {
    const cur = mapa.get(row.empreendimentoId) ?? totaisEspelho([]);
    const n = Number(row.qtd);
    cur.unidades += n;
    if (row.situacao in cur) {
      (cur as Record<string, number>)[row.situacao] += n;
    }
    mapa.set(row.empreendimentoId, cur);
  }
  for (const cur of mapa.values()) {
    cur.percentualVendido = cur.unidades ? Math.round((cur.VENDIDA / cur.unidades) * 1000) / 10 : 0;
  }

  return emps.map((e) => ({
    ...e,
    totais: mapa.get(e.id) ?? totaisEspelho([]),
  }));
}

/** Opções simples para selects (id + nome) no escopo. */
export async function opcoesEmpreendimentos(ctx: Contexto) {
  return prisma.empreendimento.findMany({
    where: { ...escopoEmpreendimento(ctx), ativo: true },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
}

/** Detalhe completo para a tela de gestão. */
export async function obterEmpreendimento(ctx: Contexto, id: string) {
  return prisma.empreendimento.findFirst({
    where: { AND: [escopoEmpreendimento(ctx), { id }] },
    include: {
      imobiliarias: { select: { imobiliariaId: true } },
      etapas: {
        orderBy: { ordem: "asc" },
        include: {
          blocos: {
            orderBy: { ordem: "asc" },
            include: { _count: { select: { unidades: true } } },
          },
        },
      },
    },
  });
}

/** Dados do espelho de vendas com filtros (etapa, bloco, número, situação). */
export async function espelhoDeVendas(ctx: Contexto, filtro: FiltroEspelho) {
  const empreendimentos = await opcoesEmpreendimentos(ctx);
  const empId = filtro.empreendimento && empreendimentos.some((e) => e.id === filtro.empreendimento) ? filtro.empreendimento : empreendimentos[0]?.id;
  if (!empId) return { empreendimentos, empreendimento: null, etapas: [], totais: totaisEspelho([]) };

  const empreendimento = await prisma.empreendimento.findFirst({ where: { AND: [escopoEmpreendimento(ctx), { id: empId }] } });
  if (!empreendimento) return { empreendimentos, empreendimento: null, etapas: [], totais: totaisEspelho([]) };

  const whereUnidade: Prisma.UnidadeWhereInput = {
    empresaId: ctx.empresaId,
    ...(filtro.situacao ? { situacao: filtro.situacao } : {}),
    ...(filtro.numero ? { numero: { contains: filtro.numero.trim(), mode: "insensitive" } } : {}),
  };

  const etapas = await prisma.etapa.findMany({
    where: { empreendimentoId: empId, ...(filtro.etapa ? { id: filtro.etapa } : {}) },
    orderBy: { ordem: "asc" },
    include: {
      blocos: {
        where: filtro.bloco ? { id: filtro.bloco } : undefined,
        orderBy: { ordem: "asc" },
        include: { unidades: { where: whereUnidade, orderBy: { numero: "asc" } } },
      },
    },
  });

  // Para os selects de filtro (todas as etapas/blocos, independentemente do filtro)
  const estrutura = await prisma.etapa.findMany({
    where: { empreendimentoId: empId },
    orderBy: { ordem: "asc" },
    select: { id: true, nome: true, blocos: { select: { id: true, nome: true }, orderBy: { ordem: "asc" } } },
  });

  const todas = etapas.flatMap((e) => e.blocos.flatMap((b) => b.unidades));
  return { empreendimentos, empreendimento, etapas, estrutura, totais: totaisEspelho(todas) };
}

// ───────────── Escrita (gestor) ─────────────

export async function salvarEmpreendimento(ctx: Contexto, id: string | null, dados: unknown) {
  exigirGestor(ctx);
  const { imobiliariaIds, ...d } = empreendimentoSchema.parse(dados);
  const imobsValidas = await prisma.imobiliaria.findMany({ where: { empresaId: ctx.empresaId, id: { in: imobiliariaIds } }, select: { id: true } });

  return prisma.$transaction(async (tx) => {
    let emp;
    if (!id) {
      await exigirLimitePlano(ctx.empresaId, "empreendimentos", tx);
      emp = await tx.empreendimento.create({ data: { ...d, empresaId: ctx.empresaId } });
      await registrarHistorico(tx, ctx, "Empreendimento", emp.id, "criado", null, emp.nome);
    } else {
      const atual = await tx.empreendimento.findFirst({ where: { id, empresaId: ctx.empresaId } });
      if (!atual) throw new ErroNegocio("Empreendimento não encontrado.");
      await registrarDiferencas(tx, ctx, "Empreendimento", id, atual, d);
      emp = await tx.empreendimento.update({ where: { id }, data: d });
      await tx.empreendimentoImobiliaria.deleteMany({ where: { empreendimentoId: id } });
    }
    if (imobsValidas.length) {
      await tx.empreendimentoImobiliaria.createMany({
        data: imobsValidas.map((i) => ({ empreendimentoId: emp.id, imobiliariaId: i.id })),
      });
    }
    return emp;
  });
}

async function empreendimentoDoGestor(ctx: Contexto, empreendimentoId: string) {
  const emp = await prisma.empreendimento.findFirst({ where: { id: empreendimentoId, empresaId: ctx.empresaId } });
  if (!emp) throw new ErroNegocio("Empreendimento não encontrado.");
  return emp;
}

export async function criarEtapa(ctx: Contexto, empreendimentoId: string, dados: unknown) {
  exigirGestor(ctx);
  const { nome } = nomeOrdemSchema.parse(dados);
  await empreendimentoDoGestor(ctx, empreendimentoId);
  const ordem = await prisma.etapa.count({ where: { empreendimentoId } });
  return prisma.$transaction(async (tx) => {
    const e = await tx.etapa.create({ data: { empresaId: ctx.empresaId, empreendimentoId, nome, ordem } });
    await registrarHistorico(tx, ctx, "Empreendimento", empreendimentoId, "etapa criada", null, nome);
    return e;
  });
}

export async function criarBloco(ctx: Contexto, etapaId: string, dados: unknown) {
  exigirGestor(ctx);
  const { nome } = nomeOrdemSchema.parse(dados);
  const etapa = await prisma.etapa.findFirst({ where: { id: etapaId, empresaId: ctx.empresaId } });
  if (!etapa) throw new ErroNegocio("Etapa não encontrada.");
  const ordem = await prisma.bloco.count({ where: { etapaId } });
  return prisma.$transaction(async (tx) => {
    const b = await tx.bloco.create({ data: { empresaId: ctx.empresaId, etapaId, nome, ordem } });
    await registrarHistorico(tx, ctx, "Empreendimento", etapa.empreendimentoId, "bloco criado", null, `${etapa.nome} / ${nome}`);
    return b;
  });
}

/** Cria unidades em lote (ex.: "Quadra A, 1 a 30, Casa, 54 m²"). Números repetidos são ignorados. */
export async function criarUnidadesEmLote(ctx: Contexto, dados: unknown) {
  exigirGestor(ctx);
  const d = loteSchema.parse(dados);
  const bloco = await prisma.bloco.findFirst({ where: { id: d.blocoId, empresaId: ctx.empresaId }, include: { etapa: true } });
  if (!bloco) throw new ErroNegocio("Bloco/quadra não encontrado.");
  const numeros = gerarNumeros(d.inicio, d.fim, d.prefixo, d.digitos);
  return prisma.$transaction(async (tx) => {
    const r = await tx.unidade.createMany({
      data: numeros.map((numero) => ({
        empresaId: ctx.empresaId,
        blocoId: bloco.id,
        numero,
        tipologia: d.tipologia,
        andar: d.andar ?? null,
        areaPrivativa: d.areaPrivativa,
        areaTotal: d.areaTotal,
        areaTerreno: d.areaTerreno ?? null,
      })),
      skipDuplicates: true,
    });
    await registrarHistorico(
      tx,
      ctx,
      "Empreendimento",
      bloco.etapa.empreendimentoId,
      "unidades criadas",
      null,
      `${bloco.nome}: ${numeros[0]} a ${numeros.at(-1)} (${r.count} novas)`,
    );
    return { criadas: r.count, ignoradas: numeros.length - r.count };
  });
}

async function unidadeDoGestor(ctx: Contexto, id: string) {
  const u = await prisma.unidade.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!u) throw new ErroNegocio("Unidade não encontrada.");
  return u;
}

export async function atualizarUnidade(ctx: Contexto, id: string, dados: unknown) {
  exigirGestor(ctx);
  const d = unidadeSchema.parse(dados);
  const atual = await unidadeDoGestor(ctx, id);
  return prisma.$transaction(async (tx) => {
    const novo = { ...d, andar: d.andar ?? null, areaTerreno: d.areaTerreno ?? null };
    await registrarDiferencas(tx, ctx, "Unidade", id, atual, novo);
    return tx.unidade.update({ where: { id }, data: novo });
  });
}

export async function bloquearUnidade(ctx: Contexto, id: string, motivo: string) {
  exigirGestor(ctx);
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o motivo do bloqueio.");
  const u = await unidadeDoGestor(ctx, id);
  if (u.situacao !== "DISPONIVEL") throw new ErroNegocio("Só é possível bloquear unidade disponível.");
  await prisma.$transaction(async (tx) => {
    await tx.unidade.update({ where: { id }, data: { situacao: "BLOQUEADA", motivoBloqueio: m } });
    await registrarHistorico(tx, ctx, "Unidade", id, "situacao", u.situacao, "BLOQUEADA");
    await registrarHistorico(tx, ctx, "Unidade", id, "motivoBloqueio", null, m);
  });
}

export async function desbloquearUnidade(ctx: Contexto, id: string) {
  exigirGestor(ctx);
  const u = await unidadeDoGestor(ctx, id);
  if (u.situacao !== "BLOQUEADA") throw new ErroNegocio("A unidade não está bloqueada.");
  await prisma.$transaction(async (tx) => {
    await tx.unidade.update({ where: { id }, data: { situacao: "DISPONIVEL", motivoBloqueio: null } });
    await registrarHistorico(tx, ctx, "Unidade", id, "situacao", "BLOQUEADA", "DISPONIVEL");
  });
}

export async function excluirUnidade(ctx: Contexto, id: string) {
  exigirGestor(ctx);
  const u = await unidadeDoGestor(ctx, id);
  if (!["DISPONIVEL", "BLOQUEADA"].includes(u.situacao)) throw new ErroNegocio("Só é possível excluir unidade disponível ou bloqueada.");
  await prisma.unidade.delete({ where: { id } });
}

export async function excluirBloco(ctx: Contexto, id: string) {
  exigirGestor(ctx);
  const b = await prisma.bloco.findFirst({ where: { id, empresaId: ctx.empresaId }, include: { _count: { select: { unidades: true } } } });
  if (!b) throw new ErroNegocio("Bloco/quadra não encontrado.");
  if (b._count.unidades) throw new ErroNegocio("Exclua as unidades do bloco/quadra antes.");
  await prisma.bloco.delete({ where: { id } });
}

export async function excluirEtapa(ctx: Contexto, id: string) {
  exigirGestor(ctx);
  const e = await prisma.etapa.findFirst({ where: { id, empresaId: ctx.empresaId }, include: { _count: { select: { blocos: true } } } });
  if (!e) throw new ErroNegocio("Etapa não encontrada.");
  if (e._count.blocos) throw new ErroNegocio("Exclua os blocos/quadras da etapa antes.");
  await prisma.etapa.delete({ where: { id } });
}
