import "server-only";
import { prisma, type Tx } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { escolherFila } from "./distribuicao.regras";
import { filaDistribuicaoSchema } from "./distribuicao.schema";

export async function listarFilas(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor gerencia filas de distribuição.");
  return prisma.filaDistribuicao.findMany({
    where: { empresaId: ctx.empresaId },
    include: {
      empreendimento: { select: { id: true, nome: true } },
      imobiliaria: { select: { id: true, nomeFantasia: true } },
      membros: {
        include: { corretor: { select: { id: true, nome: true, ativo: true, imobiliariaId: true } } },
        orderBy: [{ ordem: "asc" }, { corretor: { nome: "asc" } }],
      },
    },
    orderBy: [{ ativa: "desc" }, { prioridade: "desc" }, { nome: "asc" }],
  });
}

export async function salvarFila(ctx: Contexto, id: string | null, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor configura filas de distribuição.");
  const d = filaDistribuicaoSchema.parse(dados);

  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId } });
    if (!emp) throw new ErroNegocio("Empreendimento inválido.");
  }
  if (d.imobiliariaId) {
    const imob = await prisma.imobiliaria.findFirst({ where: { id: d.imobiliariaId, empresaId: ctx.empresaId } });
    if (!imob) throw new ErroNegocio("Imobiliária inválida.");
  }

  const corretorIdsUnicos = [...new Set(d.corretorIds)];
  if (corretorIdsUnicos.length > 0) {
    const validos = await prisma.usuario.findMany({
      where: {
        id: { in: corretorIdsUnicos },
        empresaId: ctx.empresaId,
        perfis: { some: { perfil: "CORRETOR" } },
      },
      select: { id: true },
    });
    if (validos.length !== corretorIdsUnicos.length) throw new ErroNegocio("Um ou mais corretores selecionados são inválidos.");
  }

  return prisma.$transaction(async (tx) => {
    if (!id) {
      const fila = await tx.filaDistribuicao.create({
        data: {
          empresaId: ctx.empresaId,
          nome: d.nome,
          empreendimentoId: d.empreendimentoId ?? null,
          imobiliariaId: d.imobiliariaId ?? null,
          origem: d.origem ?? null,
          ativa: d.ativa,
          prioridade: d.prioridade,
          membros: {
            create: corretorIdsUnicos.map((corretorId, ordem) => ({
              empresaId: ctx.empresaId,
              corretorId,
              ordem,
            })),
          },
        },
      });
      await registrarHistorico(tx, ctx, "FilaDistribuicao", fila.id, "criada", null, fila.nome);
      return fila.id;
    }

    const atual = await tx.filaDistribuicao.findFirst({
      where: { id, empresaId: ctx.empresaId },
      include: { membros: true },
    });
    if (!atual) throw new ErroNegocio("Fila de distribuição não encontrada.");

    await tx.filaDistribuicao.update({
      where: { id },
      data: {
        nome: d.nome,
        empreendimentoId: d.empreendimentoId ?? null,
        imobiliariaId: d.imobiliariaId ?? null,
        origem: d.origem ?? null,
        ativa: d.ativa,
        prioridade: d.prioridade,
      },
    });

    const atuaisIds = new Set(atual.membros.map((m) => m.corretorId));
    const novosIds = new Set(corretorIdsUnicos);

    // Remove quem saiu da fila
    const remover = atual.membros.filter((m) => !novosIds.has(m.corretorId)).map((m) => m.id);
    if (remover.length > 0) await tx.filaMembro.deleteMany({ where: { id: { in: remover } } });

    // Atualiza ordem dos existentes e cria os novos preservando histórico de recebimento
    for (const [ordem, corretorId] of corretorIdsUnicos.entries()) {
      if (atuaisIds.has(corretorId)) {
        await tx.filaMembro.update({ where: { filaId_corretorId: { filaId: id, corretorId } }, data: { ordem } });
      } else {
        await tx.filaMembro.create({ data: { empresaId: ctx.empresaId, filaId: id, corretorId, ordem } });
      }
    }

    await registrarHistorico(tx, ctx, "FilaDistribuicao", id, "atualizada", atual.nome, d.nome);
    return id;
  });
}

export async function alternarMembroFila(ctx: Contexto, filaId: string, corretorId: string, ativo: boolean) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor altera membros da fila.");
  const membro = await prisma.filaMembro.findFirst({
    where: { filaId, corretorId, empresaId: ctx.empresaId },
    include: { corretor: { select: { nome: true } } },
  });
  if (!membro) throw new ErroNegocio("Membro da fila não encontrado.");
  await prisma.$transaction(async (tx) => {
    await tx.filaMembro.update({ where: { id: membro.id }, data: { ativo } });
    await registrarHistorico(tx, ctx, "FilaDistribuicao", filaId, `membro ${membro.corretor.nome}`, membro.ativo ? "ativo" : "pausado", ativo ? "ativo" : "pausado");
  });
}

export async function excluirFila(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor exclui filas.");
  const atual = await prisma.filaDistribuicao.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!atual) throw new ErroNegocio("Fila não encontrada.");
  await prisma.$transaction(async (tx) => {
    await tx.filaDistribuicao.delete({ where: { id } });
    await registrarHistorico(tx, ctx, "FilaDistribuicao", id, "excluída", atual.nome, null);
  });
}

/**
 * Sorteia o próximo corretor elegível via roleta dentro da transação atual,
 * atualizando contador e data de último recebimento.
 */
export async function sortearCorretorNaTransacao(
  tx: Tx,
  empresaId: string,
  alvo: { empreendimentoId?: string | null; origem?: string | null },
): Promise<{ filaId: string; filaNome: string; corretorId: string; corretorNome: string; imobiliariaId: string | null } | null> {
  // 5.9: Trava as filas ativas da empresa (ordem determinística) para evitar sorteios simultâneos repetidos.
  await tx.$queryRaw`
    SELECT id FROM "FilaDistribuicao"
    WHERE "empresaId" = ${empresaId} AND ativa = true
    ORDER BY id
    FOR UPDATE
  `;

  const filas = await tx.filaDistribuicao.findMany({
    where: { empresaId, ativa: true },
    include: {
      membros: {
        where: { ativo: true },
        include: { corretor: { select: { id: true, nome: true, ativo: true, onlineRoleta: true, imobiliariaId: true } } },
        orderBy: { ordem: "asc" },
      },
    },
    orderBy: [{ prioridade: "desc" }, { criadoEm: "asc" }],
  });

  const mapearFilas = (somenteOnline: boolean) =>
    filas.map((f) => ({
      ...f,
      membros: f.membros
        .filter((m) => (!somenteOnline ? true : m.corretor.onlineRoleta))
        .map((m) => ({
          id: m.id,
          corretorId: m.corretorId,
          corretorNome: m.corretor.nome,
          imobiliariaId: m.corretor.imobiliariaId,
          corretorAtivo: m.corretor.ativo,
          ordem: m.ordem,
          ativo: m.ativo,
          recebidos: m.recebidos,
          ultimoRecebidoEm: m.ultimoRecebidoEm,
        })),
    }));

  // Prioriza corretores marcados como Online no plantão; se todos estiverem offline, faz fallback para a fila ativa.
  const escolha = escolherFila(mapearFilas(true), alvo) ?? escolherFila(mapearFilas(false), alvo);

  if (!escolha) return null;

  await tx.filaMembro.update({
    where: { id: escolha.membro.id },
    data: { recebidos: { increment: 1 }, ultimoRecebidoEm: new Date() },
  });

  return {
    filaId: escolha.fila.id,
    filaNome: escolha.fila.nome,
    corretorId: escolha.membro.corretorId,
    corretorNome: escolha.membro.corretorNome ?? "Corretor",
    imobiliariaId: escolha.membro.imobiliariaId ?? escolha.fila.imobiliariaId ?? null,
  };
}
