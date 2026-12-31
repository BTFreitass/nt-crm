import "server-only";
import { diaSP, fimExclusivoDiaSP, inicioDoDia, somarDias } from "@/lib/datas";
import { prisma, type Tx } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoEmpreendimento, type Contexto } from "@/lib/scope";
import { registrarDiferencas, registrarHistorico } from "@/modules/historico/historico.service";
import { loteSchema, precosSchema, reajusteSchema, tabelaSchema } from "./precos.schema";

/** Verifica se uma tabela está vigente no instante `data`, tratando `vigenciaFim` como inclusivo até 23:59:59 de São Paulo (Etapa 4.2). */
export function tabelaEstaVigente(
  t: { ativa: boolean; vigenciaInicio: Date; vigenciaFim: Date | null },
  data = new Date(),
): boolean {
  if (!t.ativa) return false;
  if (t.vigenciaInicio > data) return false;
  if (!t.vigenciaFim) return true;
  return data < fimExclusivoDiaSP(t.vigenciaFim);
}

const exigirGestor = (ctx: Contexto) => {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor altera tabelas de preço.");
};

/** Tabelas visíveis: gestor vê todas; demais perfis só as ativas dos empreendimentos do escopo. */
export async function listarTabelas(ctx: Contexto) {
  return prisma.tabelaPreco.findMany({
    where: { empresaId: ctx.empresaId, empreendimento: escopoEmpreendimento(ctx), ...(ctx.perfil === "GESTOR" ? {} : { ativa: true }) },
    include: { empreendimento: { select: { nome: true } }, series: { orderBy: { ordem: "asc" } }, _count: { select: { itens: true } } },
    orderBy: [{ ativa: "desc" }, { vigenciaInicio: "desc" }],
  });
}

export async function obterTabela(ctx: Contexto, id: string) {
  const t = await prisma.tabelaPreco.findFirst({
    where: { id, empresaId: ctx.empresaId, empreendimento: escopoEmpreendimento(ctx), ...(ctx.perfil === "GESTOR" ? {} : { ativa: true }) },
    include: {
      empreendimento: { select: { id: true, nome: true } },
      series: { orderBy: { ordem: "asc" } },
      itens: true,
    },
  });
  if (!t) return null;
  const unidades = await prisma.unidade.findMany({
    where: { empresaId: ctx.empresaId, bloco: { etapa: { empreendimentoId: t.empreendimentoId } } },
    include: { bloco: { select: { id: true, nome: true, etapa: { select: { nome: true, ordem: true } } } } },
    orderBy: [{ bloco: { etapa: { ordem: "asc" } } }, { bloco: { ordem: "asc" } }, { numero: "asc" }],
  });
  const preco = new Map(t.itens.map((i) => [i.unidadeId, Number(i.valor)]));
  return { tabela: t, unidades: unidades.map((u) => ({ ...u, valor: preco.get(u.id) ?? null })) };
}

/** Tabela vigente (ativa e dentro da vigência em São Paulo, inclusive todo o último dia) do empreendimento na data. */
export async function tabelaVigente(empresaId: string, empreendimentoId: string, data = new Date(), db: Tx | typeof prisma = prisma) {
  const inicioHojeSP = inicioDoDia(diaSP(data));
  return db.tabelaPreco.findFirst({
    where: {
      empresaId,
      empreendimentoId,
      ativa: true,
      vigenciaInicio: { lte: data },
      OR: [{ vigenciaFim: null }, { vigenciaFim: { gte: inicioHojeSP } }],
    },
    include: { series: { orderBy: { ordem: "asc" } } },
    orderBy: { vigenciaInicio: "desc" },
  });
}

/** Preço de uma unidade na tabela vigente (ou null). */
export async function precoVigente(empresaId: string, unidadeId: string) {
  const u = await prisma.unidade.findFirst({ where: { id: unidadeId, empresaId }, include: { bloco: { include: { etapa: true } } } });
  if (!u) return null;
  const tabela = await tabelaVigente(empresaId, u.bloco.etapa.empreendimentoId);
  if (!tabela) return null;
  const item = await prisma.tabelaPrecoItem.findUnique({ where: { tabelaId_unidadeId: { tabelaId: tabela.id, unidadeId } } });
  return item ? { tabela, valor: Number(item.valor) } : null;
}

/** Mapa unidadeId → preço vigente, para o espelho. */
export async function precosVigentesDoEmpreendimento(empresaId: string, empreendimentoId: string) {
  const tabela = await tabelaVigente(empresaId, empreendimentoId);
  if (!tabela) return { tabela: null, precos: new Map<string, number>() };
  const itens = await prisma.tabelaPrecoItem.findMany({ where: { tabelaId: tabela.id } });
  return { tabela, precos: new Map(itens.map((i) => [i.unidadeId, Number(i.valor)])) };
}

export async function salvarTabela(ctx: Contexto, id: string | null, dados: unknown) {
  exigirGestor(ctx);
  const { series, ...d } = tabelaSchema.parse(dados);
  const emp = await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId } });
  if (!emp) throw new ErroNegocio("Empreendimento inválido.");
  const linhas = series.map((s, ordem) => ({ ...s, ordem }));
  return prisma.$transaction(async (tx) => {
    if (!id) {
      const t = await tx.tabelaPreco.create({ data: { ...d, empresaId: ctx.empresaId, series: { create: linhas } } });
      await registrarHistorico(tx, ctx, "TabelaPreco", t.id, "criada", null, t.nome);
      return t.id;
    }
    const atual = await tx.tabelaPreco.findFirst({ where: { id, empresaId: ctx.empresaId } });
    if (!atual) throw new ErroNegocio("Tabela não encontrada.");
    if (atual.empreendimentoId !== d.empreendimentoId) throw new ErroNegocio("Não é possível trocar o empreendimento de uma tabela.");
    await registrarDiferencas(tx, ctx, "TabelaPreco", id, atual, d);
    await tx.tabelaPreco.update({ where: { id }, data: d });
    await tx.tabelaPrecoSerie.deleteMany({ where: { tabelaId: id } });
    await tx.tabelaPrecoSerie.createMany({ data: linhas.map((s) => ({ ...s, tabelaId: id })) });
    return id;
  });
}

async function tabelaDoGestor(ctx: Contexto, tabelaId: string) {
  exigirGestor(ctx);
  const t = await prisma.tabelaPreco.findFirst({ where: { id: tabelaId, empresaId: ctx.empresaId } });
  if (!t) throw new ErroNegocio("Tabela não encontrada.");
  return t;
}

/** Grava preços unitários em blocos de 40 itens (Etapa 9.5). */
export async function definirPrecos(ctx: Contexto, tabelaId: string, itens: unknown) {
  const t = await tabelaDoGestor(ctx, tabelaId);
  const lista = precosSchema.parse(itens);
  const validas = new Set(
    (await prisma.unidade.findMany({ where: { empresaId: ctx.empresaId, bloco: { etapa: { empreendimentoId: t.empreendimentoId } } }, select: { id: true } })).map((u) => u.id),
  );
  if (lista.some((i) => !validas.has(i.unidadeId))) throw new ErroNegocio("Há unidades que não pertencem ao empreendimento da tabela.");
  const TAMANHO_BLOCO = 40;
  for (let inicio = 0; inicio < lista.length; inicio += TAMANHO_BLOCO) {
    const bloco = lista.slice(inicio, inicio + TAMANHO_BLOCO);
    await prisma.$transaction(
      bloco.map((i) =>
        prisma.tabelaPrecoItem.upsert({
          where: { tabelaId_unidadeId: { tabelaId, unidadeId: i.unidadeId } },
          create: { tabelaId, unidadeId: i.unidadeId, valor: i.valor },
          update: { valor: i.valor },
        }),
      ),
    );
  }
  await prisma.$transaction(async (tx) => {
    await registrarHistorico(tx, ctx, "TabelaPreco", tabelaId, "preços", null, `${lista.length} unidade(s) atualizada(s)`);
  });
  return lista.length;
}

/** Aplica um mesmo valor a várias unidades (filtro por tipologia e/ou bloco). */
export async function aplicarPrecoEmLote(ctx: Contexto, tabelaId: string, dados: unknown) {
  const t = await tabelaDoGestor(ctx, tabelaId);
  const d = loteSchema.parse(dados);
  const unidades = await prisma.unidade.findMany({
    where: {
      empresaId: ctx.empresaId,
      bloco: { etapa: { empreendimentoId: t.empreendimentoId } },
      ...(d.tipologia ? { tipologia: d.tipologia } : {}),
      ...(d.blocoId ? { blocoId: d.blocoId } : {}),
      ...(d.somenteSemPreco ? { precos: { none: { tabelaId } } } : {}),
    },
    select: { id: true },
  });
  if (!unidades.length) throw new ErroNegocio("Nenhuma unidade corresponde ao filtro.");
  return definirPrecos(ctx, tabelaId, unidades.map((u) => ({ unidadeId: u.id, valor: d.valor })));
}

/** Cria uma nova versão da tabela com reajuste percentual (a antiga é encerrada na véspera). */
export async function novaVersaoComReajuste(ctx: Contexto, tabelaId: string, dados: unknown) {
  const t = await tabelaDoGestor(ctx, tabelaId);
  const d = reajusteSchema.parse(dados);
  const completa = await prisma.tabelaPreco.findUniqueOrThrow({ where: { id: t.id }, include: { itens: true, series: true } });
  const fator = 1 + d.percentual / 100;
  return prisma.$transaction(async (tx) => {
    const nova = await tx.tabelaPreco.create({
      data: {
        empresaId: ctx.empresaId,
        empreendimentoId: t.empreendimentoId,
        nome: d.nome,
        vigenciaInicio: d.vigenciaInicio,
        indexador: t.indexador,
        descontoMaximo: t.descontoMaximo,
        series: { create: completa.series.map(({ tipo, percentual, parcelas, inicioMeses, intervaloMeses, ordem }) => ({ tipo, percentual, parcelas, inicioMeses, intervaloMeses, ordem })) },
        itens: { create: completa.itens.map((i) => ({ unidadeId: i.unidadeId, valor: Math.round(Number(i.valor) * fator * 100) / 100 })) },
      },
    });
    const vespera = inicioDoDia(somarDias(diaSP(d.vigenciaInicio), -1));
    if (!t.vigenciaFim || t.vigenciaFim > vespera) await tx.tabelaPreco.update({ where: { id: t.id }, data: { vigenciaFim: vespera } });
    await registrarHistorico(tx, ctx, "TabelaPreco", nova.id, "criada", null, `${d.nome} (reajuste de ${d.percentual}% sobre ${t.nome})`);
    return nova.id;
  });
}
