import "server-only";
import type { Processo } from "@/generated/prisma/enums";
import { prisma, type Tx } from "@/lib/prisma";
import { comCacheServidor, invalidarTagServidor } from "@/lib/cache-servidor";
import { ErroNegocio } from "@/lib/result";
import { escopoComissao, escopoLead, escopoPreCadastro, escopoRepasse, escopoReserva, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarDiferencas, registrarHistorico } from "@/modules/historico/historico.service";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { camposFaltando, documentosFaltando, mensagemCamposFaltando, mensagemDocumentosFaltando } from "./workflow.campos";
import { camposObrigatoriosFaltandoCliente } from "@/modules/leads/leads.schema";
import { aplicarEfeitosReserva } from "@/modules/reservas/reservas.efeitos";
import { podeConfigurarWorkflow } from "./workflow.policy";
import { situacaoSchema, type SituacaoInput } from "./workflow.schema";
import { ehEtapaBloqueadaParaCorretor, ehEtapaQv, mensagemBloqueioCorretor } from "./bloqueio-corretor";

const tagWorkflow = (empresaId: string) => `workflow-${empresaId}`;

export async function listarSituacoes(ctx: Contexto, processo: Processo, incluirInativas = false) {
  if (incluirInativas) {
    return prisma.workflowSituacao.findMany({
      where: { empresaId: ctx.empresaId, processo },
      orderBy: { ordem: "asc" },
    });
  }
  return comCacheServidor(
    ["workflow-situacoes", ctx.empresaId, processo],
    [tagWorkflow(ctx.empresaId)],
    120,
    () =>
      prisma.workflowSituacao.findMany({
        where: { empresaId: ctx.empresaId, processo, ativa: true },
        orderBy: { ordem: "asc" },
      }),
  );
}

/** Situações com a quantidade de registros (para a tela de configuração). */
export async function listarSituacoesComUso(ctx: Contexto, processo: Processo) {
  const situacoes = await prisma.workflowSituacao.findMany({
    where: { empresaId: ctx.empresaId, processo },
    orderBy: { ordem: "asc" },
    include: { _count: { select: { leads: true, preCadastros: true, reservas: true, repasses: true, comissoes: true } } },
  });
  return situacoes.map(({ _count, ...s }) => ({ ...s, emUso: _count.leads + _count.preCadastros + _count.reservas + _count.repasses + _count.comissoes }));
}

function exigirGestor(ctx: Contexto) {
  if (!podeConfigurarWorkflow(ctx)) throw new ErroNegocio("Somente o gestor pode configurar o workflow.");
}

function exigirPersonalizacaoKanban(ctx: Contexto, processo: Processo) {
  const permitido =
    Boolean(ctx.superAdmin) ||
    podeConfigurarWorkflow(ctx) ||
    (ctx.perfil === "CORRESPONDENTE" && (processo === "PRECADASTRO" || processo === "REPASSE"));
  if (!permitido) throw new ErroNegocio("Seu perfil não pode personalizar colunas neste quadro.");
}

export async function criarColunaRapida(
  ctx: Contexto,
  entidade: EntidadeWorkflow,
  nome: string,
  cor: string,
  permiteAnexoEtapa = false,
) {
  const processo = PROCESSO_DA_ENTIDADE[entidade];
  exigirPersonalizacaoKanban(ctx, processo);
  const nomeLimpo = nome.trim();
  if (nomeLimpo.length < 2) throw new ErroNegocio("Informe o nome da coluna (mín. 2 caracteres).");
  const corLimpa = /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : "#3b82f6";
  const ultima = await prisma.workflowSituacao.findFirst({
    where: { empresaId: ctx.empresaId, processo },
    orderBy: { ordem: "desc" },
  });
  return prisma.$transaction(async (tx) => {
    const s = await tx.workflowSituacao.create({
      data: {
        empresaId: ctx.empresaId,
        processo,
        nome: nomeLimpo.slice(0, 60),
        cor: corLimpa,
        ordem: (ultima?.ordem ?? -1) + 1,
        ativa: true,
        finaliza: false,
        cancela: false,
        permiteAnexoEtapa: Boolean(permiteAnexoEtapa),
        camposObrigatorios: [],
        documentosObrigatorios: [],
        perfisPermitidos: [],
      },
    });
    await registrarHistorico(tx, ctx, "WorkflowSituacao", s.id, "criada", null, s.nome);
    return s;
  }).then((s) => {
    invalidarTagServidor(tagWorkflow(ctx.empresaId));
    return s;
  });
}

export async function renomearColunaRapida(
  ctx: Contexto,
  id: string,
  nome: string,
  cor: string,
  permiteAnexoEtapa?: boolean,
) {
  const atual = await prisma.workflowSituacao.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!atual) throw new ErroNegocio("Coluna não encontrada.");
  exigirPersonalizacaoKanban(ctx, atual.processo);
  const nomeLimpo = nome.trim();
  if (nomeLimpo.length < 2) throw new ErroNegocio("Informe o nome da coluna (mín. 2 caracteres).");
  const corLimpa = /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : atual.cor;
  const anexoFlag = permiteAnexoEtapa !== undefined ? Boolean(permiteAnexoEtapa) : atual.permiteAnexoEtapa;
  await prisma.$transaction(async (tx) => {
    await tx.workflowSituacao.update({
      where: { id },
      data: { nome: nomeLimpo.slice(0, 60), cor: corLimpa, permiteAnexoEtapa: anexoFlag },
    });
    await registrarDiferencas(
      tx,
      ctx,
      "WorkflowSituacao",
      id,
      { nome: atual.nome, cor: atual.cor, permiteAnexoEtapa: atual.permiteAnexoEtapa },
      { nome: nomeLimpo.slice(0, 60), cor: corLimpa, permiteAnexoEtapa: anexoFlag },
    );
  });
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

export async function excluirColunaRapida(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Super-Admin podem excluir colunas do Kanban.");
  }
  const s = await prisma.workflowSituacao.findFirst({
    where: { id, empresaId: ctx.empresaId },
    include: { _count: { select: { leads: true, preCadastros: true, reservas: true, repasses: true, comissoes: true } } },
  });
  if (!s) throw new ErroNegocio("Coluna não encontrada.");
  const emUso = s._count.leads + s._count.preCadastros + s._count.reservas + s._count.repasses + s._count.comissoes;
  if (emUso > 0) {
    throw new ErroNegocio(`Não dá para excluir "${s.nome}": ${emUso} card(s) estão nela. Mova-os antes.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.workflowSituacao.delete({ where: { id } });
    await registrarHistorico(tx, ctx, "WorkflowSituacao", id, "excluida", s.nome, null);
  });
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

export async function reordenarColunasRapido(ctx: Contexto, entidade: EntidadeWorkflow, ids: string[]) {
  const processo = PROCESSO_DA_ENTIDADE[entidade];
  exigirPersonalizacaoKanban(ctx, processo);
  const existentes = await prisma.workflowSituacao.findMany({ where: { empresaId: ctx.empresaId, processo }, select: { id: true } });
  const validos = new Set(existentes.map((s) => s.id));
  if (ids.some((id) => !validos.has(id))) throw new ErroNegocio("Lista de colunas inválida.");
  await prisma.$transaction(ids.map((id, ordem) => prisma.workflowSituacao.update({ where: { id }, data: { ordem } })));
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

export async function criarSituacao(ctx: Contexto, dados: SituacaoInput) {
  exigirGestor(ctx);
  const d = situacaoSchema.parse(dados);
  const ultima = await prisma.workflowSituacao.findFirst({
    where: { empresaId: ctx.empresaId, processo: d.processo },
    orderBy: { ordem: "desc" },
  });
  const criado = await prisma.$transaction(async (tx) => {
    const s = await tx.workflowSituacao.create({
      data: { ...d, prazoHoras: d.prazoHoras ?? null, empresaId: ctx.empresaId, ordem: (ultima?.ordem ?? -1) + 1 },
    });
    await registrarHistorico(tx, ctx, "WorkflowSituacao", s.id, "criada", null, s.nome);
    return s;
  });
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
  return criado;
}

export async function atualizarSituacao(ctx: Contexto, id: string, dados: SituacaoInput) {
  exigirGestor(ctx);
  const d = situacaoSchema.parse(dados);
  const atual = await prisma.workflowSituacao.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!atual) throw new ErroNegocio("Situação não encontrada.");
  await prisma.$transaction(async (tx) => {
    const novo = {
      nome: d.nome,
      cor: d.cor,
      prazoHoras: d.prazoHoras ?? null,
      finaliza: d.finaliza,
      cancela: d.cancela,
      permiteAnexoEtapa: d.permiteAnexoEtapa,
      bloqueiaCorretor: d.bloqueiaCorretor,
      camposObrigatorios: d.camposObrigatorios,
      documentosObrigatorios: d.documentosObrigatorios,
      perfisPermitidos: d.perfisPermitidos,
    };
    await tx.workflowSituacao.update({ where: { id }, data: novo });
    await registrarDiferencas(
      tx,
      ctx,
      "WorkflowSituacao",
      id,
      { ...atual, camposObrigatorios: atual.camposObrigatorios.join(","), documentosObrigatorios: atual.documentosObrigatorios.join(","), perfisPermitidos: atual.perfisPermitidos.join(",") },
      { ...novo, camposObrigatorios: novo.camposObrigatorios.join(","), documentosObrigatorios: novo.documentosObrigatorios.join(","), perfisPermitidos: novo.perfisPermitidos.join(",") },
    );
  });
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

/** Grava a nova ordem (lista de ids na ordem desejada). */
export async function reordenarSituacoes(ctx: Contexto, processo: Processo, ids: string[]) {
  exigirGestor(ctx);
  const existentes = await prisma.workflowSituacao.findMany({ where: { empresaId: ctx.empresaId, processo }, select: { id: true } });
  const validos = new Set(existentes.map((s) => s.id));
  if (ids.length !== validos.size || ids.some((id) => !validos.has(id))) throw new ErroNegocio("Lista de situações inválida.");
  await prisma.$transaction(ids.map((id, ordem) => prisma.workflowSituacao.update({ where: { id }, data: { ordem } })));
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

export async function excluirSituacao(ctx: Contexto, id: string) {
  exigirGestor(ctx);
  const s = await prisma.workflowSituacao.findFirst({
    where: { id, empresaId: ctx.empresaId },
    include: { _count: { select: { leads: true, preCadastros: true, reservas: true, repasses: true, comissoes: true } } },
  });
  if (!s) throw new ErroNegocio("Situação não encontrada.");
  const emUso = s._count.leads + s._count.preCadastros + s._count.reservas + s._count.repasses + s._count.comissoes;
  if (emUso > 0) {
    throw new ErroNegocio(`Não dá para excluir "${s.nome}": ${emUso} registro(s) estão nela. Mova-os antes.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.workflowSituacao.delete({ where: { id } });
    await registrarHistorico(tx, ctx, "WorkflowSituacao", id, "excluida", s.nome, null);
  });
  invalidarTagServidor(tagWorkflow(ctx.empresaId));
}

export type EntidadeWorkflow = "Lead" | "PreCadastro" | "Reserva" | "Repasse" | "Comissao";

/**
 * Muda a situação de um registro. Valida escopo, processo, perfil permitido, campos e
 * documentos obrigatórios, grava histórico, atualiza o vencimento pelo prazo da situação,
 * aplica os efeitos do processo e notifica o responsável.
 */
export async function mover(ctx: Contexto, entidade: EntidadeWorkflow, id: string, situacaoId: string) {
  return prisma.$transaction((tx) => moverNaTransacao(tx, ctx, entidade, id, situacaoId));
}

/** Compatibilidade: move um lead dentro de uma transação já aberta. */
export async function moverLeadNaTransacao(tx: Tx, ctx: Contexto, id: string, situacaoId: string) {
  return moverNaTransacao(tx, ctx, "Lead", id, situacaoId);
}

const PROCESSO_DA_ENTIDADE = { Lead: "LEAD", PreCadastro: "PRECADASTRO", Reserva: "RESERVA", Repasse: "REPASSE", Comissao: "COMISSAO" } as const;
const ROTA_DA_ENTIDADE = { Lead: "leads", PreCadastro: "pre-cadastros", Reserva: "reservas", Repasse: "repasses", Comissao: "comissoes" } as const;
export const NOME_ENTIDADE = { Lead: "Lead", PreCadastro: "Pré-cadastro", Reserva: "Reserva", Repasse: "Repasse", Comissao: "Comissão" } as const;

async function carregar(tx: Tx, ctx: Contexto, entidade: EntidadeWorkflow, id: string) {
  if (entidade === "Lead") {
    const r = await tx.lead.findFirst({ where: { AND: [escopoLead(ctx), { id }] }, include: { pessoa: true, situacao: true } });
    return r && { registro: r, situacao: r.situacao, responsavelId: r.corretorId, nome: r.pessoa.nome };
  }
  if (entidade === "PreCadastro") {
    const r = await tx.preCadastro.findFirst({ where: { AND: [escopoPreCadastro(ctx), { id }] }, include: { pessoa: true, situacao: true } });
    return r && { registro: r, situacao: r.situacao, responsavelId: r.corretorId, nome: r.pessoa.nome };
  }
  if (entidade === "Reserva") {
    const r = await tx.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id }] }, include: { pessoa: true, situacao: true } });
    return r && { registro: r, situacao: r.situacao, responsavelId: r.corretorId, nome: r.pessoa.nome };
  }
  if (entidade === "Repasse") {
    const r = await tx.repasse.findFirst({ where: { AND: [escopoRepasse(ctx), { id }] }, include: { situacao: true, reserva: { include: { pessoa: true } } } });
    return r && { registro: r, situacao: r.situacao, responsavelId: r.reserva.corretorId, nome: r.reserva.pessoa.nome };
  }
  const c = await tx.comissao.findFirst({
    where: { AND: [escopoComissao(ctx), { id }] },
    include: { situacao: true, reserva: { include: { pessoa: true, repasse: { include: { situacao: true } } } } },
  });
  if (!c) return null;
  const repasseConcluido = !c.reserva.repasse || c.reserva.repasse.situacao.finaliza;
  return { registro: { ...c, repasseConcluido }, situacao: c.situacao, responsavelId: c.corretorId, nome: c.reserva.pessoa.nome };
}

/** 5.3: Trava a linha da entidade com SELECT ... FOR UPDATE antes de validar transições simultâneas. */
async function travarRegistroWorkflow(tx: Tx, empresaId: string, entidade: EntidadeWorkflow, id: string) {
  switch (entidade) {
    case "Lead":
      await tx.$queryRaw`SELECT id FROM "Lead" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
      break;
    case "PreCadastro":
      await tx.$queryRaw`SELECT id FROM "PreCadastro" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
      break;
    case "Reserva":
      await tx.$queryRaw`SELECT id FROM "Reserva" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
      break;
    case "Repasse":
      await tx.$queryRaw`SELECT id FROM "Repasse" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
      break;
    case "Comissao":
      await tx.$queryRaw`SELECT id FROM "Comissao" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
      break;
  }
}

export async function moverNaTransacao(tx: Tx, ctx: Contexto, entidade: EntidadeWorkflow, id: string, situacaoId: string) {
  const processo = PROCESSO_DA_ENTIDADE[entidade];
  await travarRegistroWorkflow(tx, ctx.empresaId, entidade, id);
  const atual = await carregar(tx, ctx, entidade, id);
  if (!atual) throw new ErroNegocio(`${NOME_ENTIDADE[entidade]} não encontrado ou sem permissão.`.replace("Reserva não encontrado", "Reserva não encontrada").replace("Comissão não encontrado", "Comissão não encontrada"));

  const destino = await tx.workflowSituacao.findFirst({ where: { id: situacaoId, empresaId: ctx.empresaId, processo, ativa: true } });
  if (!destino) throw new ErroNegocio("Situação de destino inválida.");
  if (destino.id === atual.situacao.id) return { mudou: false };

  // Etapa 2.3: Correspondente apenas visualiza Reservas (não altera situação pelo workflow)
  if (entidade === "Reserva" && ctx.perfil === "CORRESPONDENTE" && !ctx.superAdmin) {
    throw new ErroNegocio("O correspondente pode apenas visualizar reservas.");
  }

  // FUN-03: aplica permissões de grupo em aprovações de crédito e movimentação de repasse (usando tx da transação)
  if (entidade === "PreCadastro" && (destino.finaliza || destino.cancela)) {
    await exigirPermissaoGrupo(ctx, "precadastro.aprovar", tx);
  }
  if (entidade === "Repasse") {
    await exigirPermissaoGrupo(ctx, "repasse.gerenciar", tx);
  }

  const livreCorrespondente = ctx.perfil === "CORRESPONDENTE" && (entidade === "PreCadastro" || entidade === "Repasse");

  // Corretores não podem mexer em cards nas etapas Q.V, Restrição, Reprovado, Condicionado ou Aprovado (nem mover para elas)
  if (ctx.perfil === "CORRETOR" && !ctx.superAdmin) {
    const opts = { incluirFinalizaCancela: entidade === "PreCadastro" };
    if (ehEtapaBloqueadaParaCorretor(atual.situacao, opts)) {
      throw new ErroNegocio(mensagemBloqueioCorretor(atual.situacao.nome, "mexer"));
    }
    if (ehEtapaBloqueadaParaCorretor(destino, opts)) {
      throw new ErroNegocio(mensagemBloqueioCorretor(destino.nome, "moverPara"));
    }
  }

  const destinoNormBase = destino.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    entidade === "PreCadastro" &&
    ehEtapaQv(atual.situacao.nome) &&
    ctx.perfil !== "CORRESPONDENTE" &&
    ctx.perfil !== "GESTOR" &&
    !ctx.superAdmin
  ) {
    throw new ErroNegocio(`Somente o Correspondente, Gestor ou Super-Admin pode mover um pré-cadastro que está em "${atual.situacao.nome}".`);
  }

  // Somente o Correspondente (ou Super-Admin) pode mover clientes para Carta de Cancelamento
  if (
    entidade === "PreCadastro" &&
    /(carta.*cancel|cancel.*carta|declaracao.*cancel)/.test(destinoNormBase) &&
    ctx.perfil !== "CORRESPONDENTE" &&
    !ctx.superAdmin
  ) {
    throw new ErroNegocio(`Somente o Correspondente pode mover clientes para "${destino.nome}".`);
  }

  // Se for Pré-cadastro indo para "Aguardando correspondente" sem correspondente vinculado,
  // vincula automaticamente o correspondente ativo da empresa para não travar o corretor.
  if (
    entidade === "PreCadastro" &&
    destino.nome.toLowerCase().includes("aguardando correspondente") &&
    !(atual.registro as { correspondenteId?: string | null }).correspondenteId
  ) {
    const corrPadrao = await tx.correspondente.findFirst({
      where: { empresaId: ctx.empresaId, ativo: true },
      select: { id: true },
      orderBy: { criadoEm: "asc" },
    });
    if (corrPadrao) {
      await tx.preCadastro.update({ where: { id }, data: { correspondenteId: corrPadrao.id } });
      (atual.registro as { correspondenteId?: string | null }).correspondenteId = corrPadrao.id;
    }
  }

  const podeReabrirPreCadastro =
    entidade === "PreCadastro" && (ctx.perfil === "GESTOR" || Boolean(ctx.superAdmin));
  if (
    !livreCorrespondente &&
    !podeReabrirPreCadastro &&
    (atual.situacao.finaliza || (atual.situacao.cancela && entidade !== "Lead" && entidade !== "PreCadastro"))
  ) {
    throw new ErroNegocio(`Este registro já está em "${atual.situacao.nome}" e não pode mais mudar de situação.`);
  }
  if (!livreCorrespondente && destino.perfisPermitidos.length && !destino.perfisPermitidos.includes(ctx.perfil)) {
    throw new ErroNegocio(`Seu perfil não pode mover para "${destino.nome}".`);
  }

  if (!livreCorrespondente) {
    const destinoNorm = destino.nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (entidade === "PreCadastro" && destinoNorm.includes("aguardando correspondente")) {
      const pc = atual.registro as {
        rendaComprovada?: unknown;
        pessoa: Parameters<typeof camposObrigatoriosFaltandoCliente>[0];
      };
      const faltamCliente = camposObrigatoriosFaltandoCliente(pc.pessoa, pc.rendaComprovada);
      if (faltamCliente.length > 0) {
        throw new ErroNegocio(
          `Para mover para "${destino.nome}", preencha os campos obrigatórios do cliente: ${faltamCliente.join(", ")}.`,
        );
      }
    }
    const faltando = camposFaltando(atual.registro as never, destino.camposObrigatorios, processo);
    if (faltando.length) throw new ErroNegocio(mensagemCamposFaltando(destino.nome, faltando));
    if (destino.documentosObrigatorios.length) {
      const docs = await tx.documento.findMany({ where: { empresaId: ctx.empresaId, entidade, entidadeId: id, excluidoEm: null }, select: { tipo: true, status: true } });
      const faltamDocs = documentosFaltando(docs, destino.documentosObrigatorios);
      if (faltamDocs.length) throw new ErroNegocio(mensagemDocumentosFaltando(destino.nome, faltamDocs));
    }
  }
  if (entidade === "PreCadastro" && destino.finaliza) {
    const docs = await tx.documento.findMany({
      where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: id, excluidoEm: null },
      select: { tipo: true, status: true },
    });
    if (docs.length === 0) {
      throw new ErroNegocio(`Para mover para "${destino.nome}", envie e aprove os documentos da pasta primeiro.`);
    }
    const naoAprovados = docs.filter((d) => d.status !== "OK");
    if (naoAprovados.length > 0) {
      throw new ErroNegocio(
        `Para mover para "${destino.nome}", todos os documentos da pasta precisam estar marcados como Aprovado (${naoAprovados.length} ainda pendente(s)/recusado(s)).`,
      );
    }
  }

  const vencimento = destino.prazoHoras ? new Date(Date.now() + destino.prazoHoras * 3_600_000) : null;
  if (entidade === "Lead") await tx.lead.update({ where: { id }, data: { situacaoId: destino.id, vencimentoEm: vencimento } });
  if (entidade === "PreCadastro") await tx.preCadastro.update({ where: { id }, data: { situacaoId: destino.id } });
  if (entidade === "Repasse") await tx.repasse.update({ where: { id }, data: { situacaoId: destino.id, vencimentoEm: vencimento } });
  if (entidade === "Comissao") await tx.comissao.update({ where: { id }, data: { situacaoId: destino.id, vencimentoEm: vencimento } });
  if (entidade === "Reserva") {
    await tx.reserva.update({ where: { id }, data: { situacaoId: destino.id } });
    await aplicarEfeitosReserva(tx, ctx, atual.registro as { id: string; unidadeId: string; leadId: string | null; aprovada: boolean }, destino);
  }
  await registrarHistorico(tx, ctx, entidade, id, "situacao", atual.situacao.nome, destino.nome);

  if (atual.responsavelId && atual.responsavelId !== ctx.usuarioId) {
    await notificar(tx, {
      empresaId: ctx.empresaId,
      usuarioId: atual.responsavelId,
      titulo:
        ctx.perfil === "CORRESPONDENTE"
          ? `Correspondente atualizou ${NOME_ENTIDADE[entidade]}: ${destino.nome}`
          : `${NOME_ENTIDADE[entidade]}: ${destino.nome}`,
      texto: `${atual.nome} saiu de "${atual.situacao.nome}".`,
      link: `${PAINEIS.CORRETOR.rota}/${ROTA_DA_ENTIDADE[entidade]}/${id}`,
    });
  }

  // Sempre notifica liderança quando há atualização do correspondente ou mudança em Pré-cadastro/Repasse
  if (ctx.perfil === "CORRESPONDENTE" || entidade === "PreCadastro" || entidade === "Repasse") {
    await notificarLideranca(tx, {
      empresaId: ctx.empresaId,
      excluirIds: [ctx.usuarioId, ...(atual.responsavelId ? [atual.responsavelId] : [])],
      titulo:
        ctx.perfil === "CORRESPONDENTE"
          ? `Atualização do Correspondente · ${destino.nome}`
          : `${NOME_ENTIDADE[entidade]}: ${destino.nome}`,
      texto: `${atual.nome} avançou de "${atual.situacao.nome}" para "${destino.nome}".`,
      linkGestor: `${PAINEIS.GESTOR.rota}/${ROTA_DA_ENTIDADE[entidade]}/${id}`,
      linkCoordenador: `${PAINEIS.COORDENADOR.rota}/${ROTA_DA_ENTIDADE[entidade]}/${id}`,
    });
  }
  return { mudou: true };
}
