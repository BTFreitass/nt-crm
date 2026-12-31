import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoLead, escopoPreCadastro, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarDiferencas, registrarHistorico, listarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { listarSituacoes, moverNaTransacao } from "@/modules/workflow/workflow.service";
import { ehEtapaBloqueadaParaCorretor } from "@/modules/workflow/bloqueio-corretor";
import { sincronizarLead } from "@/modules/reservas/reservas.efeitos";
import { checklistDocumentos, listarDocumentos, podeAvaliarDocumentos } from "@/modules/documentos/documentos.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { dadosPreCadastroSchema, filtroPreCadastrosSchema, novoPreCadastroSchema, parecerSchema } from "./precadastros.schema";
import { combinarEstadoCivilComRegime, dadosPessoaSchema } from "@/modules/leads/leads.schema";
import { listarCorretores } from "@/modules/leads/leads.service";

export const POR_PAGINA = 25;
export const podeDarParecer = (ctx: Contexto) => ctx.perfil === "GESTOR" || ctx.perfil === "CORRESPONDENTE";

function wherePre(ctx: Contexto, f: { q?: string; situacao?: string; empreendimento?: string }): Prisma.PreCadastroWhereInput {
  const and: Prisma.PreCadastroWhereInput[] = [escopoPreCadastro(ctx)];
  if (f.q) {
    const dig = f.q.replace(/\D/g, "");
    and.push({ pessoa: { OR: [{ nome: { contains: f.q, mode: "insensitive" } }, ...(dig.length >= 4 ? [{ cpf: { contains: dig } }, { telefone: { contains: dig } }] : [])] } });
  }
  if (f.situacao) and.push({ situacaoId: f.situacao });
  if (f.empreendimento) and.push({ empreendimentoId: f.empreendimento });
  return { AND: and };
}

const incluirLista = {
  pessoa: { select: { nome: true, cpf: true, telefone: true } },
  situacao: { select: { nome: true, cor: true, finaliza: true, cancela: true } },
  empreendimento: { select: { nome: true } },
  corretor: { select: { nome: true } },
  correspondente: { select: { razaoSocial: true } },
} as const;

export async function listarPreCadastros(ctx: Contexto, filtro: unknown) {
  const f = filtroPreCadastrosSchema.parse(filtro);
  const where = wherePre(ctx, f);
  const [itens, total] = await Promise.all([
    prisma.preCadastro.findMany({ where, include: incluirLista, orderBy: { criadoEm: "desc" }, skip: (f.pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
    prisma.preCadastro.count({ where }),
  ]);
  return { itens, total, pagina: f.pagina, porPagina: POR_PAGINA };
}

export async function quadroPreCadastros(
  ctx: Contexto,
  filtro: unknown,
  paginacao?: { situacaoId?: string; skip?: number; take?: number },
) {
  const f = filtroPreCadastrosSchema.parse(filtro);
  const todasSituacoes = await listarSituacoes(ctx, "PRECADASTRO");
  const situacoes = paginacao?.situacaoId
    ? todasSituacoes.filter((s) => s.id === paginacao.situacaoId)
    : todasSituacoes;
  const base = wherePre(ctx, { ...f, situacao: undefined });
  if (!situacoes.length) return [];

  const skip = Math.max(0, paginacao?.skip ?? 0);
  const take = Math.min(100, Math.max(1, paginacao?.take ?? 100));

  // FUN-05 + Etapa 7.10: busca paginada POR COLUNA + soma calculada no banco
  const [listasPorColuna, totaisPorSituacao] = await Promise.all([
    Promise.all(
      situacoes.map((s) =>
        prisma.preCadastro.findMany({
          where: { AND: [base, { situacaoId: s.id }] },
          include: incluirLista,
          orderBy: { atualizadoEm: "desc" },
          skip,
          take,
        }),
      ),
    ),
    prisma.preCadastro.groupBy({
      by: ["situacaoId"],
      where: base,
      _count: { _all: true },
      _sum: { valorFinanciamento: true, valorAvaliacao: true },
    }),
  ]);

  const aggMap = new Map(
    totaisPorSituacao.map((t) => [
      t.situacaoId,
      {
        total: t._count._all,
        valor: Number(t._sum.valorFinanciamento ?? 0) || Number(t._sum.valorAvaliacao ?? 0),
      },
    ]),
  );
  return situacoes.map((s, idx) => {
    const agg = aggMap.get(s.id);
    return {
      situacao: s,
      itens: listasPorColuna[idx] ?? [],
      total: agg?.total ?? 0,
      valor: agg?.valor ?? 0,
    };
  });
}

/** Correspondentes associados ao empreendimento (ou todos da empresa, se não houver associação). */
export async function opcoesCorrespondentes(ctx: Contexto, empreendimentoId?: string) {
  const associados = empreendimentoId
    ? await prisma.correspondente.findMany({ where: { empresaId: ctx.empresaId, ativo: true, empreendimentos: { some: { empreendimentoId } } }, select: { id: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } })
    : [];
  if (associados.length) return associados;
  return prisma.correspondente.findMany({ where: { empresaId: ctx.empresaId, ativo: true }, select: { id: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } });
}

export async function criarPreCadastro(ctx: Contexto, dados: unknown) {
  if (!["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR"].includes(ctx.perfil)) throw new ErroNegocio("Seu perfil não cria pré-cadastros.");
  const d = novoPreCadastroSchema.parse(dados);
  const lead = await prisma.lead.findFirst({ where: { AND: [escopoLead(ctx), { id: d.leadId }] }, include: { pessoa: true } });
  if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
  if (!lead.pessoa.cpf && !lead.pessoa.cnpj) {
    throw new ErroNegocio("Preencha o CPF (PF) ou CNPJ (PJ) do cliente na aba Dados do lead antes de criar o pré-cadastro.");
  }
  const corretorResponsavelId =
    lead.corretorId ?? (ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" ? ctx.usuarioId : null);
  if (!corretorResponsavelId) throw new ErroNegocio("O lead precisa ter um corretor responsável.");
  const empreendimentoId = d.empreendimentoId || lead.empreendimentoId;
  if (!empreendimentoId || !(await opcoesEmpreendimentos(ctx)).some((e) => e.id === empreendimentoId)) throw new ErroNegocio("Escolha um empreendimento válido.");
  let correspondenteId = d.correspondenteId ?? null;
  const correspondentes = await opcoesCorrespondentes(ctx, empreendimentoId);
  if (correspondenteId && !correspondentes.some((c) => c.id === correspondenteId)) throw new ErroNegocio("Correspondente inválido.");
  if (!correspondenteId && correspondentes.length === 1) correspondenteId = correspondentes[0].id;

  const [primeira] = await listarSituacoes(ctx, "PRECADASTRO");
  if (!primeira) throw new ErroNegocio("Configure as situações de pré-cadastro no workflow.");

  return prisma.$transaction(async (tx) => {
    const filtrosDup: Prisma.PreCadastroWhereInput[] = [
      { leadId: lead.id },
      { pessoaId: lead.pessoaId },
    ];
    if (lead.pessoa.cpf) filtrosDup.push({ pessoa: { cpf: lead.pessoa.cpf } });
    if (lead.pessoa.cnpj) filtrosDup.push({ pessoa: { cnpj: lead.pessoa.cnpj } });

    const existente = await tx.preCadastro.findFirst({
      where: { empresaId: ctx.empresaId, OR: filtrosDup },
      select: {
        id: true,
        pessoa: { select: { nome: true } },
        situacao: { select: { nome: true } },
        corretor: { select: { nome: true } },
      },
      orderBy: { criadoEm: "desc" },
    });
    if (existente) {
      throw new ErroNegocio(
        `Já existe uma pasta de pré-cadastro para "${existente.pessoa.nome}" (etapa: ${existente.situacao.nome} · corretor: ${existente.corretor.nome}). Não é possível cadastrar o mesmo cliente duas vezes.`,
      );
    }

    const pc = await tx.preCadastro.create({
      data: {
        empresaId: ctx.empresaId,
        pessoaId: lead.pessoaId,
        leadId: lead.id,
        empreendimentoId,
        corretorId: corretorResponsavelId,
        correspondenteId,
        situacaoId: primeira.id,
        rendaComprovada: d.rendaComprovada,
        fgts: d.fgts,
        entradaDisponivel: d.entradaDisponivel,
        banco: d.banco ?? null,
        observacoes: d.observacoes ?? null,
      },
    });
    if (!lead.corretorId) {
      await tx.lead.update({ where: { id: lead.id }, data: { corretorId: corretorResponsavelId } });
    }
    if (!lead.pessoa.rendaFamiliar) await tx.pessoa.update({ where: { id: lead.pessoaId }, data: { rendaFamiliar: d.rendaComprovada } });
    await registrarHistorico(tx, ctx, "PreCadastro", pc.id, "criado", null, primeira.nome);
    await registrarHistorico(tx, ctx, "Lead", lead.id, "pré-cadastro criado", null, primeira.nome);
    await sincronizarLead(tx, ctx, lead.id, { nome: "Pré-cadastro" });
    if (corretorResponsavelId !== ctx.usuarioId) {
      await notificar(tx, { empresaId: ctx.empresaId, usuarioId: corretorResponsavelId, titulo: "Pré-cadastro criado", texto: lead.pessoa.nome, link: `${PAINEIS.CORRETOR.rota}/pre-cadastros/${pc.id}` });
    }
    return pc.id;
  });
}

function exigirNaoBloqueadoParaCorretor(
  ctx: Contexto,
  situacao: { nome: string; finaliza: boolean; cancela: boolean },
) {
  if (ctx.perfil !== "CORRETOR" || ctx.superAdmin) return;
  if (ehEtapaBloqueadaParaCorretor(situacao, { incluirFinalizaCancela: true })) {
    throw new ErroNegocio(
      `Corretores não podem alterar clientes na etapa "${situacao.nome}". Somente Correspondente, Gestor ou Super-Admin.`,
    );
  }
}

async function preNoEscopo(ctx: Contexto, id: string) {
  const pc = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id }] },
    include: { situacao: { select: { nome: true, finaliza: true, cancela: true } } },
  });
  if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado ou sem permissão.");
  return pc;
}

export async function atualizarPreCadastro(ctx: Contexto, id: string, dados: unknown) {
  const d = dadosPreCadastroSchema.parse(dados);
  const atual = await preNoEscopo(ctx, id);
  exigirNaoBloqueadoParaCorretor(ctx, atual.situacao);
  if (d.correspondenteId && !(await opcoesCorrespondentes(ctx, atual.empreendimentoId)).some((c) => c.id === d.correspondenteId)) throw new ErroNegocio("Correspondente inválido.");
  const novo = { ...d, correspondenteId: d.correspondenteId ?? null, banco: d.banco ?? null, observacoes: d.observacoes ?? null };
  await prisma.$transaction(async (tx) => {
    await registrarDiferencas(tx, ctx, "PreCadastro", id, atual, novo);
    await tx.preCadastro.update({ where: { id }, data: novo });
  });
}

export async function registrarParecer(ctx: Contexto, id: string, dados: unknown) {
  if (!podeDarParecer(ctx)) throw new ErroNegocio("Somente o gestor ou o correspondente registram o parecer.");
  const d = parecerSchema.parse(dados);
  const atual = await preNoEscopo(ctx, id);
  const novo = { ...d, parecer: d.parecer ?? null };
  await prisma.$transaction(async (tx) => {
    await registrarDiferencas(tx, ctx, "PreCadastro", id, atual, novo);
    await tx.preCadastro.update({ where: { id }, data: novo });
    if (atual.corretorId !== ctx.usuarioId) {
      await notificar(tx, { empresaId: ctx.empresaId, usuarioId: atual.corretorId, titulo: "Parecer de crédito atualizado", texto: d.parecer ?? "Valores do financiamento atualizados.", link: `${PAINEIS.CORRETOR.rota}/pre-cadastros/${id}` });
    }
  });
}

/** Reprova um pré-cadastro pelo Kanban gravando APENAS o parecer/motivo na mesma transação, preservando valores de crédito (FUN-07). */
export async function reprovarPreCadastroComMotivo(
  ctx: Contexto,
  id: string,
  motivo: string,
  situacaoId: string,
) {
  if (!podeDarParecer(ctx)) throw new ErroNegocio("Somente o gestor ou o correspondente registram o parecer.");
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o parecer / motivo da reprovação.");
  const atual = await preNoEscopo(ctx, id);
  await prisma.$transaction(async (tx) => {
    await registrarDiferencas(tx, ctx, "PreCadastro", id, { parecer: atual.parecer ?? null }, { parecer: m });
    await tx.preCadastro.update({ where: { id }, data: { parecer: m } });
    await moverNaTransacao(tx, ctx, "PreCadastro", id, situacaoId);
  });
}

export async function fichaPreCadastro(ctx: Contexto, id: string) {
  const pc = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id }] },
    include: {
      pessoa: true,
      lead: { select: { id: true } },
      situacao: true,
      empreendimento: { select: { id: true, nome: true } },
      corretor: { select: { nome: true, telefone: true } },
      correspondente: { select: { id: true, razaoSocial: true } },
      reservas: { select: { id: true, unidade: { select: { numero: true } }, situacao: { select: { nome: true } } } },
    },
  });
  if (!pc) return null;
  const podeTransferirCorretor = ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || Boolean(ctx.superAdmin);
  const [situacoes, documentos, checklist, historico, correspondentes, corretoresTransferencia] = await Promise.all([
    listarSituacoes(ctx, "PRECADASTRO"),
    listarDocumentos(ctx, "PreCadastro", id),
    checklistDocumentos(ctx, "PreCadastro", id),
    listarHistorico(ctx, "PreCadastro", id),
    opcoesCorrespondentes(ctx, pc.empreendimentoId),
    podeTransferirCorretor
      ? prisma.usuario.findMany({
          where: {
            empresaId: ctx.empresaId,
            ativo: true,
            perfis: { some: { perfil: { in: ["CORRETOR", "GESTOR", "COORDENADOR"] } } },
          },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
        })
      : Promise.resolve([]),
  ]);
  return {
    pc,
    situacoes,
    documentos,
    checklist,
    historico,
    correspondentes,
    corretoresTransferencia,
    podeTransferirCorretor,
    podeAvaliar: podeAvaliarDocumentos(ctx, "PreCadastro"),
    podeParecer: podeDarParecer(ctx),
  };
}

export async function atualizarClientePreCadastro(ctx: Contexto, id: string, dados: unknown) {
  const d = dadosPessoaSchema.parse(dados);
  const pc = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id }] },
    include: {
      pessoa: true,
      situacao: { select: { nome: true, finaliza: true, cancela: true } },
    },
  });
  if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado ou sem permissão.");
  exigirNaoBloqueadoParaCorretor(ctx, pc.situacao);

  const novaPessoa = {
    tipoPessoa: d.tipoPessoa ?? "PF",
    nome: d.nome,
    razaoSocial: d.razaoSocial ?? null,
    email: d.email ?? null,
    telefone: d.telefone,
    cpf: d.cpf ?? null,
    cnpj: d.cnpj ?? null,
    rg: d.rg ?? null,
    orgaoEmissor: d.orgaoEmissor ?? null,
    nacionalidade: d.nacionalidade ?? null,
    naturalidade: d.naturalidade ?? null,
    nomeMae: d.nomeMae ?? null,
    nomeConjuge: d.nomeConjuge ?? null,
    cpfConjuge: d.cpfConjuge ?? null,
    rendaFamiliar: d.rendaFamiliar ?? null,
    estadoCivil: combinarEstadoCivilComRegime(d.estadoCivil, d.regimeBens),
    regimeTrabalho: d.regimeTrabalho ?? null,
    profissao: d.profissao ?? null,
    ocupacao: d.ocupacao ?? null,
    empresaTrabalho: d.empresaTrabalho ?? null,
    dataAdmissao: d.dataAdmissao ?? null,
    tem3AnosCarteira: d.tem3AnosCarteira ?? null,
    possuiDependentes: d.possuiDependentes ?? null,
    dependentes:
      d.possuiDependentes === "Sim"
        ? (d.dependentes ?? []).filter((dep) => dep.nome?.trim() || dep.cpf?.trim() || dep.nascimento?.trim())
        : [],
    nascimento: d.nascimento ?? null,
    cep: d.cep ?? null,
    endereco: d.endereco ?? null,
    numero: d.numero ?? null,
    complemento: d.complemento ?? null,
    bairro: d.bairro ?? null,
    cidade: d.cidade ?? null,
    uf: d.uf ?? null,
    observacoes: d.observacoes ?? null,
  };

  await prisma.$transaction(async (tx) => {
    if (novaPessoa.cpf && novaPessoa.cpf !== pc.pessoa.cpf) {
      const emUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cpf: novaPessoa.cpf, NOT: { id: pc.pessoaId } } });
      if (emUso) throw new ErroNegocio("Este CPF já pertence a outra pessoa cadastrada.");
    }
    if (novaPessoa.cnpj && novaPessoa.cnpj !== pc.pessoa.cnpj) {
      const emUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cnpj: novaPessoa.cnpj, NOT: { id: pc.pessoaId } } });
      if (emUso) throw new ErroNegocio("Este CNPJ já pertence a outra empresa cadastrada.");
    }
    await registrarDiferencas(tx, ctx, "PreCadastro", id, pc.pessoa, novaPessoa);
    await tx.pessoa.update({ where: { id: pc.pessoaId }, data: novaPessoa });
  });
}

/** Registra ou atualiza observações/pendências na aba de Documentação do pré-cadastro. */
export async function atualizarObservacoesDocumentacao(ctx: Contexto, id: string, texto: string) {
  const pc = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id }] },
    include: {
      pessoa: { select: { nome: true } },
      situacao: { select: { nome: true, finaliza: true, cancela: true } },
    },
  });
  if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado.");
  exigirNaoBloqueadoParaCorretor(ctx, pc.situacao);

  const limpo = texto.trim() || null;
  if (limpo && limpo.length > 4000) {
    throw new ErroNegocio("A observação da documentação deve ter no máximo 4.000 caracteres.");
  }

  await prisma.$transaction(async (tx) => {
    await registrarDiferencas(
      tx,
      ctx,
      "PreCadastro",
      id,
      { observacoesDocumentacao: pc.observacoesDocumentacao ?? null },
      { observacoesDocumentacao: limpo },
    );
    await tx.preCadastro.update({
      where: { id },
      data: { observacoesDocumentacao: limpo },
    });

    if (limpo && pc.corretorId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: pc.corretorId,
        titulo: `Documentação: ${pc.pessoa.nome} (${pc.situacao.nome})`,
        texto: `Nova observação registrada na documentação: ${limpo.slice(0, 180)}`,
        link: `/corretor/pre-cadastros/${id}`,
      });
    }
  });
}

/** Transfere o pré-cadastro (e o lead + tarefas vinculadas) para outro corretor (somente Gestor, Coordenador ou Super-Admin). */
export async function transferirCorretorPreCadastro(ctx: Contexto, id: string, novoCorretorId: string) {
  if (ctx.perfil !== "GESTOR" && ctx.perfil !== "COORDENADOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor, Coordenador ou Super-Admin podem transferir o cliente para outro corretor.");
  }
  const pc = await prisma.preCadastro.findFirst({
    where: { AND: [escopoPreCadastro(ctx), { id }] },
    include: {
      pessoa: { select: { nome: true } },
      corretor: { select: { id: true, nome: true } },
    },
  });
  if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado.");
  if (pc.corretorId === novoCorretorId) {
    throw new ErroNegocio("Este cliente já está vinculado a este corretor.");
  }

  // 5.7: Valida corretor de destino com listarCorretores(ctx) (respeita imobiliária do coordenador)
  const corretoresPermitidos = await listarCorretores(ctx);
  const corretorPermitido = corretoresPermitidos.find((c) => c.id === novoCorretorId);
  if (!corretorPermitido) throw new ErroNegocio("Corretor de destino inválido, inativo ou fora do seu escopo.");

  const novoCorretor = await prisma.usuario.findFirst({
    where: { id: novoCorretorId, empresaId: ctx.empresaId, ativo: true },
    select: { id: true, nome: true, imobiliariaId: true },
  });
  if (!novoCorretor) throw new ErroNegocio("Corretor de destino inválido ou inativo.");

  await prisma.$transaction(async (tx) => {
    await tx.preCadastro.update({
      where: { id },
      data: { corretorId: novoCorretor.id },
    });
    await registrarDiferencas(
      tx,
      ctx,
      "PreCadastro",
      id,
      { corretor: pc.corretor.nome },
      { corretor: novoCorretor.nome },
    );

    if (pc.leadId) {
      await tx.lead.updateMany({
        where: { id: pc.leadId, empresaId: ctx.empresaId },
        data: { corretorId: novoCorretor.id, imobiliariaId: novoCorretor.imobiliariaId },
      });
      await tx.preCadastro.updateMany({
        where: { leadId: pc.leadId, empresaId: ctx.empresaId },
        data: { corretorId: novoCorretor.id },
      });
      await tx.tarefa.updateMany({
        where: { leadId: pc.leadId, empresaId: ctx.empresaId, concluida: false },
        data: { responsavelId: novoCorretor.id },
      });
      await registrarDiferencas(
        tx,
        ctx,
        "Lead",
        pc.leadId,
        { corretor: pc.corretor.nome },
        { corretor: novoCorretor.nome },
      );
    }

    if (novoCorretor.id !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: novoCorretor.id,
        titulo: `Cliente transferido para você: ${pc.pessoa.nome}`,
        texto: `A pasta de pré-cadastro e o lead de ${pc.pessoa.nome} foram transferidos para você.`,
        link: `${PAINEIS.CORRETOR.rota}/pre-cadastros/${id}`,
      });
    }
  });
}

/** Exclui definitivamente um pré-cadastro / pasta (somente Gestor ou Super-Admin) e remove seus arquivos do storage. */
export async function excluirPreCadastro(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Super-Admin podem excluir pastas de pré-cadastro.");
  }
  const urlsParaApagar: string[] = [];

  await prisma.$transaction(async (tx) => {
    const pc = await tx.preCadastro.findFirst({
      where: { id, empresaId: ctx.empresaId },
      include: {
        pessoa: { select: { id: true, nome: true } },
        reservas: { select: { id: true }, take: 1 },
      },
    });
    if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado.");
    if (pc.reservas.length > 0) {
      throw new ErroNegocio("Este pré-cadastro possui reserva vinculada e não pode ser excluído.");
    }

    const [docs, msgs] = await Promise.all([
      tx.documento.findMany({
        where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: id },
        select: { url: true },
      }),
      tx.mensagem.findMany({
        where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: id, anexoUrl: { not: null } },
        select: { anexoUrl: true },
      }),
    ]);
    for (const d of docs) urlsParaApagar.push(d.url);
    for (const m of msgs) if (m.anexoUrl) urlsParaApagar.push(m.anexoUrl);

    await tx.envioDocumentoToken.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: id } });
    await tx.assinaturaDocumento.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: id } });
    await tx.simulacaoFinanciamento.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: id } });
    await tx.documento.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: id } });
    await tx.mensagem.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: id } });
    await tx.preCadastro.delete({ where: { id } });

    // Etapa 8.1: só remove Pessoa se não houver outros vínculos
    const [leads, pcs, reservas, assoc, chamados, pesquisas, usuarios] = await Promise.all([
      tx.lead.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
      tx.preCadastro.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
      tx.reserva.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
      tx.reservaAssociado.count({ where: { pessoaId: pc.pessoaId } }),
      tx.chamadoAssistencia.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
      tx.pesquisaSatisfacao.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
      tx.usuario.count({ where: { empresaId: ctx.empresaId, pessoaId: pc.pessoaId } }),
    ]);
    if (leads + pcs + reservas + assoc + chamados + pesquisas + usuarios === 0) {
      await tx.pessoa.delete({ where: { id: pc.pessoaId } });
    }

    await registrarHistorico(tx, ctx, "PreCadastro", id, "excluido", "pré-cadastro removido", null);
  });

  if (urlsParaApagar.length > 0) {
    const { apagarArquivo } = await import("@/lib/storage");
    const { registrarLogSistema } = await import("@/modules/auditoria/auditoria.service");
    const unicas = Array.from(new Set(urlsParaApagar));
    const resultados = await Promise.allSettled(unicas.map((u) => apagarArquivo(u)));
    resultados.forEach((r, idx) => {
      if (r.status === "rejected") {
        void registrarLogSistema({
          empresaId: ctx.empresaId,
          usuarioId: ctx.usuarioId,
          perfil: ctx.perfil,
          nivel: "ERROR",
          categoria: "SISTEMA",
          modulo: "Storage",
          acao: "falha_exclusao_arquivo",
          entidade: "PreCadastro",
          entidadeId: id,
          mensagem: "Falha ao remover arquivo do storage após exclusão de pré-cadastro (marcado para nova tentativa).",
          detalhes: `url=${unicas[idx]} | erro=${r.reason instanceof Error ? r.reason.message : String(r.reason)}`,
        });
      }
    });
  }
}
