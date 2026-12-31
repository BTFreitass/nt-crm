import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { prisma, type Tx } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoEmpreendimento, escopoLead, escopoReserva, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarHistorico, listarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { listarSituacoes, moverNaTransacao } from "@/modules/workflow/workflow.service";
import { listarCorretores } from "@/modules/leads/leads.service";
import { resolverPessoaCompativel } from "@/modules/leads/pessoa-resolver";
import { tabelaVigente } from "@/modules/precos/precos.service";
import { checklistDocumentos, listarDocumentos, podeAvaliarDocumentos } from "@/modules/documentos/documentos.service";
import { gerarParcelas, percentualDesconto } from "./condicao";
import { sincronizarLead } from "./reservas.efeitos";
import { podeAprovarReserva, podeEscolherCorretor, podeReservar } from "./reservas.policy";
import { condicaoSchema, filtroReservasSchema, novaReservaSchema } from "./reservas.schema";

export const POR_PAGINA = 25;
const VALIDADE_PADRAO_HORAS = 48;

// ───────────── Leitura ─────────────

function whereReservas(ctx: Contexto, f: { q?: string; situacao?: string; empreendimento?: string; status?: string }): Prisma.ReservaWhereInput {
  const and: Prisma.ReservaWhereInput[] = [escopoReserva(ctx)];
  if (f.q) {
    const dig = f.q.replace(/\D/g, "");
    and.push({
      OR: [
        { pessoa: { nome: { contains: f.q, mode: "insensitive" } } },
        ...(dig.length >= 4 ? [{ pessoa: { cpf: { contains: dig } } }] : []),
        { unidade: { numero: { contains: f.q, mode: "insensitive" } } },
      ],
    });
  }
  if (f.situacao) and.push({ situacaoId: f.situacao });
  if (f.empreendimento) and.push({ unidade: { bloco: { etapa: { empreendimentoId: f.empreendimento } } } });
  if (f.status === "ativas") and.push({ ativa: true });
  if (f.status === "pendentes") and.push({ ativa: true, aprovada: false });
  if (f.status === "vendidas") and.push({ situacao: { finaliza: true } });
  if (f.status === "canceladas") and.push({ situacao: { cancela: true } });
  return { AND: and };
}

const incluirLista = {
  pessoa: { select: { nome: true, cpf: true } },
  unidade: { select: { numero: true, tipologia: true, bloco: { select: { nome: true, etapa: { select: { empreendimento: { select: { nome: true } } } } } } } },
  situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
  corretor: { select: { nome: true } },
} as const;

export async function listarReservas(ctx: Contexto, filtro: unknown) {
  const f = filtroReservasSchema.parse(filtro);
  const where = whereReservas(ctx, f);
  const [itens, total, soma] = await Promise.all([
    prisma.reserva.findMany({ where, include: incluirLista, orderBy: { criadoEm: "desc" }, skip: (f.pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
    prisma.reserva.count({ where }),
    prisma.reserva.aggregate({ where, _sum: { valorTotal: true } }),
  ]);
  return { itens, total, valorTotal: Number(soma._sum.valorTotal ?? 0), pagina: f.pagina, porPagina: POR_PAGINA };
}

export async function quadroReservas(
  ctx: Contexto,
  filtro: unknown,
  paginacao?: { situacaoId?: string; skip?: number; take?: number },
) {
  const f = filtroReservasSchema.parse(filtro);
  const todasSituacoes = await listarSituacoes(ctx, "RESERVA");
  const situacoes = paginacao?.situacaoId
    ? todasSituacoes.filter((s) => s.id === paginacao.situacaoId)
    : todasSituacoes;
  const base = whereReservas(ctx, { ...f, situacao: undefined, status: undefined });
  if (!situacoes.length) return [];

  const skip = Math.max(0, paginacao?.skip ?? 0);
  const take = Math.min(100, Math.max(1, paginacao?.take ?? 100));

  const [listasPorColuna, totaisPorSituacao] = await Promise.all([
    Promise.all(
      situacoes.map((s) =>
        prisma.reserva.findMany({
          where: { AND: [base, { situacaoId: s.id }] },
          include: incluirLista,
          orderBy: { atualizadoEm: "desc" },
          skip,
          take,
        }),
      ),
    ),
    prisma.reserva.groupBy({
      by: ["situacaoId"],
      where: base,
      _count: { _all: true },
      _sum: { valorTotal: true },
    }),
  ]);

  const aggMap = new Map(totaisPorSituacao.map((t) => [t.situacaoId, { total: t._count._all, valor: Number(t._sum.valorTotal ?? 0) }]));
  return situacoes.map((s, idx) => {
    const agg = aggMap.get(s.id);
    return { situacao: s, itens: listasPorColuna[idx] ?? [], total: agg?.total ?? 0, valor: agg?.valor ?? 0 };
  });
}

export async function fichaReserva(ctx: Contexto, id: string) {
  const r = await prisma.reserva.findFirst({
    where: { AND: [escopoReserva(ctx), { id }] },
    include: {
      pessoa: true,
      lead: { select: { id: true } },
      preCadastro: { select: { id: true, valorFinanciamento: true, banco: true, situacao: { select: { nome: true } } } },
      unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: true } } } } } },
      corretor: { select: { id: true, nome: true, creci: true, telefone: true } },
      imobiliaria: { select: { nomeFantasia: true } },
      tabelaPreco: { select: { id: true, nome: true, indexador: true, descontoMaximo: true } },
      situacao: true,
      associados: { include: { pessoa: true } },
      parcelas: { orderBy: [{ vencimento: "asc" }, { numero: "asc" }] },
      contratos: { orderBy: { criadoEm: "desc" } },
      repasse: { select: { id: true, valorFinanciado: true, situacao: { select: { nome: true, cor: true } } } },
      comissoes: { select: { id: true, beneficiario: true, valor: true, situacao: { select: { nome: true, cor: true } } }, orderBy: { beneficiario: "asc" } },
      cessoes: { include: { de: { select: { nome: true } }, para: { select: { nome: true } } }, orderBy: { criadoEm: "desc" } },
    },
  });
  if (!r) return null;
  const [situacoes, documentos, checklist, historico] = await Promise.all([
    listarSituacoes(ctx, "RESERVA"),
    listarDocumentos(ctx, "Reserva", id),
    checklistDocumentos(ctx, "Reserva", id),
    listarHistorico(ctx, "Reserva", id),
  ]);
  return { r, situacoes, documentos, checklist, historico, podeAvaliar: podeAvaliarDocumentos(ctx, "Reserva"), podeAprovar: podeAprovarReserva(ctx) };
}

/** Dados para o assistente de nova reserva a partir da unidade. */
export async function dadosNovaReserva(ctx: Contexto, unidadeId: string) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não faz reservas.");
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, empresaId: ctx.empresaId, bloco: { etapa: { empreendimento: escopoEmpreendimento(ctx) } } },
    include: { bloco: { include: { etapa: { include: { empreendimento: true } } } } },
  });
  if (!unidade) return null;
  const empId = unidade.bloco.etapa.empreendimentoId;
  const tabela = await tabelaVigente(ctx.empresaId, empId);
  const item = tabela ? await prisma.tabelaPrecoItem.findUnique({ where: { tabelaId_unidadeId: { tabelaId: tabela.id, unidadeId } } }) : null;
  const [leads, corretores] = await Promise.all([
    prisma.lead.findMany({
      where: { AND: [escopoLead(ctx), { situacao: { finaliza: false, cancela: false } }] },
      select: { id: true, corretorId: true, empreendimentoId: true, pessoa: { select: { id: true, nome: true, cpf: true, telefone: true } } },
      orderBy: { atualizadoEm: "desc" },
      take: 300,
    }),
    podeEscolherCorretor(ctx) ? listarCorretores(ctx) : Promise.resolve([]),
  ]);
  const aprovados = await prisma.preCadastro.findMany({
    where: { empresaId: ctx.empresaId, pessoaId: { in: leads.map((l) => l.pessoa.id) }, situacao: { finaliza: true } },
    select: { id: true, pessoaId: true, valorFinanciamento: true, banco: true },
  });
  return { unidade, tabela, valorTabela: item ? Number(item.valor) : null, leads, corretores, preCadastrosAprovados: aprovados };
}

// ───────────── Escrita ─────────────

function normalizarNomePessoa(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve ou cria Pessoa para reserva/associado sem jamais misturar pessoas com o mesmo telefone (Etapa 2.1):
 * - Match por CPF exato sempre reaproveita (desde que não pertença a cliente ativo de outro corretor).
 * - Match só por telefone/e-mail só reaproveita se o nome normalizado também for igual; caso contrário cria nova Pessoa.
 * - Corretor não pode vincular reserva a uma Pessoa cujo atendimento/reserva ativa pertence a outro corretor.
 */
async function acharOuCriarPessoaReserva(
  tx: Tx,
  ctx: Contexto,
  p: { nome: string; cpf?: string | null; telefone?: string | null; email?: string | null },
  validarCarteiraOutroCorretor: boolean,
) {
  const { pessoa, porDocumento } = await resolverPessoaCompativel(tx, ctx.empresaId, {
    cpf: p.cpf,
    telefone: p.telefone,
    email: p.email,
  });

  const podeReaproveitar =
    Boolean(pessoa) &&
    (porDocumento || normalizarNomePessoa(pessoa!.nome) === normalizarNomePessoa(p.nome));

  if (podeReaproveitar && pessoa) {
    if (validarCarteiraOutroCorretor && ctx.perfil === "CORRETOR" && !ctx.superAdmin) {
      const [leadOutro, reservaOutra] = await Promise.all([
        tx.lead.findFirst({
          where: {
            empresaId: ctx.empresaId,
            pessoaId: pessoa.id,
            situacao: { cancela: false },
            corretorId: { not: null, notIn: [ctx.usuarioId] },
          },
          select: { id: true },
        }),
        tx.reserva.findFirst({
          where: {
            empresaId: ctx.empresaId,
            pessoaId: pessoa.id,
            ativa: true,
            corretorId: { not: ctx.usuarioId },
          },
          select: { id: true },
        }),
      ]);
      if (leadOutro || reservaOutra) {
        throw new ErroNegocio("Este cliente já está em atendimento ativo com outro corretor. Solicite transferência ao gestor.");
      }
    }
    return pessoa;
  }

  return tx.pessoa.create({
    data: {
      empresaId: ctx.empresaId,
      nome: p.nome,
      cpf: p.cpf ?? null,
      telefone: p.telefone ?? null,
      email: p.email ?? null,
    },
  });
}

async function notificarGestores(tx: Tx, ctx: Contexto, titulo: string, texto: string, link: string) {
  const gestores = await tx.usuario.findMany({ where: { empresaId: ctx.empresaId, ativo: true, perfis: { some: { perfil: "GESTOR" } }, NOT: { id: ctx.usuarioId } }, select: { id: true } });
  for (const g of gestores) await notificar(tx, { empresaId: ctx.empresaId, usuarioId: g.id, titulo, texto, link });
}

/**
 * Cria a reserva. Trava a unidade com SELECT … FOR UPDATE para impedir duas reservas
 * simultâneas (o índice único parcial no banco é a segunda barreira).
 */
export async function criarReserva(ctx: Contexto, dados: unknown) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não faz reservas.");
  await exigirPermissaoGrupo(ctx, "reservas.criar");
  const d = novaReservaSchema.parse(dados);
  const [situacaoInicial] = await listarSituacoes(ctx, "RESERVA");
  if (!situacaoInicial) throw new ErroNegocio("Configure as situações de reserva no workflow.");

  try {
    return await prisma.$transaction(async (tx) => {
      const travada = await tx.$queryRaw<{ id: string; situacao: string }[]>`
        SELECT id, situacao::text AS situacao FROM "Unidade" WHERE id = ${d.unidadeId} AND "empresaId" = ${ctx.empresaId} FOR UPDATE`;
      if (!travada.length) throw new ErroNegocio("Unidade não encontrada.");
      const unidade = await tx.unidade.findFirstOrThrow({
        where: { id: d.unidadeId, bloco: { etapa: { empreendimento: escopoEmpreendimento(ctx) } } },
        include: { bloco: { include: { etapa: true } } },
      });
      if (travada[0].situacao !== "DISPONIVEL") throw new ErroNegocio("Esta unidade não está mais disponível.");
      if (await tx.reserva.findFirst({ where: { unidadeId: unidade.id, ativa: true } })) throw new ErroNegocio("Esta unidade já tem uma reserva ativa.");

      // Preço e desconto
      const tabela = await tabelaVigente(ctx.empresaId, unidade.bloco.etapa.empreendimentoId, new Date(), tx);
      if (!tabela) throw new ErroNegocio("Não há tabela de preço vigente para este empreendimento.");
      const item = await tx.tabelaPrecoItem.findUnique({ where: { tabelaId_unidadeId: { tabelaId: tabela.id, unidadeId: unidade.id } } });
      if (!item) throw new ErroNegocio("A unidade não tem preço na tabela vigente.");
      const valorTabela = Number(item.valor);
      const desconto = percentualDesconto(valorTabela, d.valorTotal);
      if (desconto > Number(tabela.descontoMaximo) && !podeAprovarReserva(ctx)) {
        throw new ErroNegocio(`Desconto de ${desconto.toLocaleString("pt-BR")}% acima do máximo da tabela (${Number(tabela.descontoMaximo).toLocaleString("pt-BR")}%). Peça ao gestor.`);
      }

      // Cliente e responsáveis
      let pessoaId: string;
      let leadId: string | null = null;
      let corretorId: string | null = ctx.perfil === "CORRETOR" ? ctx.usuarioId : null;
      if (d.leadId) {
        const lead = await tx.lead.findFirst({ where: { AND: [escopoLead(ctx), { id: d.leadId }] }, include: { pessoa: true } });
        if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
        if (!lead.pessoa.cpf) throw new ErroNegocio("Preencha o CPF do cliente (aba Dados do lead) antes de reservar.");
        pessoaId = lead.pessoaId;
        leadId = lead.id;
        corretorId = corretorId ?? lead.corretorId;
      } else {
        const p = d.pessoa!;
        const pessoa = await acharOuCriarPessoaReserva(tx, ctx, p, true);
        pessoaId = pessoa.id;
      }
      if (podeEscolherCorretor(ctx) && d.corretorId) {
        const c = (await listarCorretores(ctx, tx)).find((x) => x.id === d.corretorId);
        if (!c) throw new ErroNegocio("Corretor inválido.");
        corretorId = c.id;
      }
      if (!corretorId) throw new ErroNegocio("Escolha o corretor responsável.");
      const corretor = await tx.usuario.findUniqueOrThrow({ where: { id: corretorId }, select: { imobiliariaId: true } });

      let preCadastroId: string | null = null;
      if (d.preCadastroId) {
        const pc = await tx.preCadastro.findFirst({ where: { id: d.preCadastroId, empresaId: ctx.empresaId, pessoaId } });
        if (!pc) throw new ErroNegocio("Pré-cadastro inválido para este cliente.");
        preCadastroId = pc.id;
      }

      const agora = new Date();
      const reserva = await tx.reserva.create({
        data: {
          empresaId: ctx.empresaId,
          tokenPublico: randomBytes(12).toString("hex"),
          unidadeId: unidade.id,
          pessoaId,
          leadId,
          preCadastroId,
          corretorId,
          imobiliariaId: corretor.imobiliariaId,
          tabelaPrecoId: tabela.id,
          situacaoId: situacaoInicial.id,
          valorTabela,
          valorTotal: d.valorTotal,
          validadeAte: new Date(agora.getTime() + (situacaoInicial.prazoHoras ?? VALIDADE_PADRAO_HORAS) * 3_600_000),
          observacoes: d.observacoes ?? null,
          parcelas: { create: gerarParcelas(d.valorTotal, d.series, agora) },
        },
      });
      for (const a of d.associados) {
        const p = await acharOuCriarPessoaReserva(tx, ctx, a, true);
        if (p.id !== pessoaId) await tx.reservaAssociado.upsert({ where: { reservaId_pessoaId: { reservaId: reserva.id, pessoaId: p.id } }, create: { reservaId: reserva.id, pessoaId: p.id, tipo: a.tipo }, update: { tipo: a.tipo } });
      }
      await tx.unidade.update({ where: { id: unidade.id }, data: { situacao: "RESERVADA" } });
      await registrarHistorico(tx, ctx, "Unidade", unidade.id, "situacao", "DISPONIVEL", "RESERVADA");
      await registrarHistorico(tx, ctx, "Reserva", reserva.id, "criada", null, `${situacaoInicial.nome} · desconto ${desconto.toLocaleString("pt-BR")}%`);
      if (leadId) {
        await registrarHistorico(tx, ctx, "Lead", leadId, "reserva criada", null, `Unidade ${unidade.numero}`);
        await sincronizarLead(tx, ctx, leadId, { nome: "Com reserva" });
      }
      await notificarGestores(tx, ctx, "Nova reserva para aprovar", `Unidade ${unidade.numero} · ${unidade.bloco.nome}`, `${PAINEIS.GESTOR.rota}/reservas/${reserva.id}`);
      return reserva.id;
    });
  } catch (e) {
    // Violação do índice único parcial: outra reserva entrou no mesmo instante
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2002") throw new ErroNegocio("Esta unidade acabou de ser reservada por outra pessoa.");
    throw e;
  }
}

async function reservaNoEscopo(tx: Tx, ctx: Contexto, id: string) {
  const r = await tx.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id }] }, include: { situacao: true, unidade: true } });
  if (!r) throw new ErroNegocio("Reserva não encontrada ou sem permissão.");
  return r;
}

/** Aprova a reserva (gestor): unidade passa a "em processo" e a reserva vai para "Aprovada", se existir. */
export async function aprovarReserva(ctx: Contexto, id: string) {
  if (!podeAprovarReserva(ctx)) throw new ErroNegocio("Somente o gestor aprova reservas.");
  await exigirPermissaoGrupo(ctx, "reservas.aprovar");
  await prisma.$transaction(async (tx) => {
    const r = await reservaNoEscopo(tx, ctx, id);
    if (!r.ativa) throw new ErroNegocio("Reserva encerrada não pode ser aprovada.");
    if (r.aprovada) throw new ErroNegocio("Reserva já aprovada.");
    await tx.reserva.update({ where: { id }, data: { aprovada: true, aprovadaEm: new Date(), aprovadaPorId: ctx.usuarioId, alteradaAposAprovacao: false } });
    await registrarHistorico(tx, ctx, "Reserva", id, "aprovada", "não", "sim");
    if (r.unidade.situacao === "RESERVADA") {
      await tx.unidade.update({ where: { id: r.unidadeId }, data: { situacao: "EM_PROCESSO" } });
      await registrarHistorico(tx, ctx, "Unidade", r.unidadeId, "situacao", "RESERVADA", "EM_PROCESSO");
    }
    const aprovada = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "RESERVA", ativa: true, camposObrigatorios: { has: "aprovada" } }, orderBy: { ordem: "asc" } });
    if (aprovada && aprovada.ordem > r.situacao.ordem) await moverNaTransacao(tx, ctx, "Reserva", id, aprovada.id);
    if (r.corretorId !== ctx.usuarioId) await notificar(tx, { empresaId: ctx.empresaId, usuarioId: r.corretorId, titulo: "Reserva aprovada", texto: `Unidade ${r.unidade.numero}`, link: `${PAINEIS.CORRETOR.rota}/reservas/${id}` });
  });
}

/**
 * Altera valor/condição. Regera as parcelas. Se a reserva já estava aprovada, a aprovação
 * é revogada e a reserva fica marcada como "alterada após aprovação" para o gestor revisar.
 */
export async function atualizarCondicao(ctx: Contexto, id: string, dados: unknown) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não pode alterar condições de reserva.");
  const d = condicaoSchema.parse(dados);
  await prisma.$transaction(async (tx) => {
    const r = await reservaNoEscopo(tx, ctx, id);
    if (!r.ativa) throw new ErroNegocio("Reserva encerrada não pode ser alterada.");
    const tabela = r.tabelaPrecoId ? await tx.tabelaPreco.findUnique({ where: { id: r.tabelaPrecoId } }) : null;
    const desconto = percentualDesconto(Number(r.valorTabela), d.valorTotal);
    if (tabela && desconto > Number(tabela.descontoMaximo) && !podeAprovarReserva(ctx)) {
      throw new ErroNegocio(`Desconto de ${desconto.toLocaleString("pt-BR")}% acima do máximo da tabela. Peça ao gestor.`);
    }
    await tx.reservaParcela.deleteMany({ where: { reservaId: id } });
    await tx.reservaParcela.createMany({ data: gerarParcelas(d.valorTotal, d.series, r.criadoEm).map((p) => ({ ...p, reservaId: id })) });
    const revogar = r.aprovada && !podeAprovarReserva(ctx);
    const novaValidade = revogar
      ? new Date(Date.now() + (r.situacao.prazoHoras ?? VALIDADE_PADRAO_HORAS) * 3_600_000)
      : undefined;
    await tx.reserva.update({
      where: { id },
      data: {
        valorTotal: d.valorTotal,
        ...(revogar ? { aprovada: false, alteradaAposAprovacao: true, validadeAte: novaValidade } : {}),
      },
    });
    await registrarHistorico(tx, ctx, "Reserva", id, "valorTotal", String(r.valorTotal), String(d.valorTotal));
    await registrarHistorico(tx, ctx, "Reserva", id, "condição de pagamento", null, d.series.map((s) => `${s.tipo} ${s.percentual}% ${s.parcelas}x`).join(", "));
    if (revogar) {
      await registrarHistorico(tx, ctx, "Reserva", id, "aprovada", "sim", "não (alterada após aprovação)");
      await registrarHistorico(tx, ctx, "Reserva", id, "validadeAte", r.validadeAte, novaValidade!);
      if (r.unidade.situacao === "EM_PROCESSO") await tx.unidade.update({ where: { id: r.unidadeId }, data: { situacao: "RESERVADA" } });
      await notificarGestores(tx, ctx, "Reserva alterada após aprovação", `Unidade ${r.unidade.numero}: revise e aprove de novo.`, `${PAINEIS.GESTOR.rota}/reservas/${id}`);
    }
  });
}

export async function marcarContratoAssinado(ctx: Contexto, id: string, assinado: boolean) {
  if (!podeAprovarReserva(ctx)) throw new ErroNegocio("Somente o gestor confirma a assinatura do contrato.");
  await prisma.$transaction(async (tx) => {
    const r = await reservaNoEscopo(tx, ctx, id);
    await tx.reserva.update({ where: { id }, data: { contratoAssinado: assinado } });
    await registrarHistorico(tx, ctx, "Reserva", id, "contratoAssinado", r.contratoAssinado ? "sim" : "não", assinado ? "sim" : "não");
  });
}

export async function prorrogarValidade(ctx: Contexto, id: string, horas: number) {
  if (!podeAprovarReserva(ctx)) throw new ErroNegocio("Somente o gestor prorroga reservas.");
  if (!Number.isInteger(horas) || horas < 1 || horas > 720) throw new ErroNegocio("Prorrogação entre 1 e 720 horas.");
  await prisma.$transaction(async (tx) => {
    const r = await reservaNoEscopo(tx, ctx, id);
    const base = r.validadeAte > new Date() ? r.validadeAte : new Date();
    const nova = new Date(base.getTime() + horas * 3_600_000);
    await tx.reserva.update({ where: { id }, data: { validadeAte: nova } });
    await registrarHistorico(tx, ctx, "Reserva", id, "validadeAte", r.validadeAte, nova);
  });
}

/** Contadores para o painel do gestor. */
export async function resumoReservas(ctx: Contexto) {
  const agora = new Date();
  const base = escopoReserva(ctx);
  const [pendentes, vencidas, ativas] = await Promise.all([
    prisma.reserva.count({ where: { AND: [base, { ativa: true, aprovada: false }] } }),
    prisma.reserva.count({ where: { AND: [base, { ativa: true, aprovada: false, validadeAte: { lt: agora } }] } }),
    prisma.reserva.count({ where: { AND: [base, { ativa: true }] } }),
  ]);
  return { pendentes, vencidas, ativas };
}
