import "server-only";
import type { Prisma, TipoInteracao } from "@/generated/prisma/client";
import { prisma, type Tx } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoLead, escopoUsuario, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarDiferencas, registrarHistorico, listarHistorico } from "@/modules/historico/historico.service";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { listarSituacoes, moverLeadNaTransacao } from "@/modules/workflow/workflow.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { exigirLimitePlano } from "@/modules/saas/planos.service";
import { ehEtapaBloqueadaParaCorretor } from "@/modules/workflow/bloqueio-corretor";
import { calcularScore } from "./score";
import { criaLeadParaSi, empreendimentoOpcionalNoLead, escolheCorretorAoCriar, podeCriarLead, podeTransferirLead } from "./leads.policy";
import {
  combinarEstadoCivilComRegime,
  dadosLeadSchema,
  filtroLeadsSchema,
  interacaoSchema,
  novoLeadSchema,
  novoLeadSemEmpreendimentoSchema,
  type FiltroLeads,
} from "./leads.schema";
import { resolverPessoaCompativel } from "./pessoa-resolver";

export const POR_PAGINA = 25;

// ───────────── Leitura ─────────────

/** Busca um lead respeitando o escopo. Retorna null se não existir OU se o perfil não puder vê-lo. */
export async function obterLead(ctx: Contexto, id: string) {
  return prisma.lead.findFirst({
    where: { AND: [escopoLead(ctx), { id }] },
    include: {
      pessoa: true,
      situacao: true,
      empreendimento: { select: { id: true, nome: true } },
      corretor: { select: { id: true, nome: true, telefone: true } },
      imobiliaria: { select: { id: true, nomeFantasia: true } },
    },
  });
}

/** IDs dos leads visíveis (uso em testes e contadores simples). */
export async function idsLeadsVisiveis(ctx: Contexto) {
  const leads = await prisma.lead.findMany({ where: escopoLead(ctx), select: { id: true } });
  return leads.map((l) => l.id);
}

/** `where` da lista de leads: escopo + filtros. Também usado pelos contadores do dashboard. */
export function whereLeads(ctx: Contexto, f: Partial<FiltroLeads>, agora = new Date()): Prisma.LeadWhereInput {
  const and: Prisma.LeadWhereInput[] = [escopoLead(ctx)];
  if (f.q) {
    const digitos = f.q.replace(/\D/g, "");
    and.push({
      pessoa: {
        OR: [
          { nome: { contains: f.q, mode: "insensitive" } },
          { email: { contains: f.q, mode: "insensitive" } },
          ...(digitos.length >= 4 ? [{ telefone: { contains: digitos } }, { cpf: { contains: digitos } }] : []),
        ],
      },
    });
  }
  if (f.situacao) and.push({ situacaoId: f.situacao });
  if (f.empreendimento) and.push({ empreendimentoId: f.empreendimento });
  if (f.origem) and.push({ origem: f.origem });
  if (f.corretor) and.push({ corretorId: f.corretor });
  if (f.grupo === "ativos") and.push({ situacao: { finaliza: false, cancela: false } });
  if (f.grupo === "finalizados") and.push({ situacao: { finaliza: true } });
  if (f.grupo === "perdidos") and.push({ situacao: { cancela: true } });
  if (f.grupo === "novos") and.push({ criadoEm: { gte: new Date(agora.getTime() - 7 * 86_400_000) }, situacao: { finaliza: false, cancela: false } });
  return { AND: and };
}

export async function listarLeads(ctx: Contexto, filtroBruto: unknown) {
  const f = filtroLeadsSchema.parse(filtroBruto);
  const where = whereLeads(ctx, f);
  const [itens, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        pessoa: { select: { nome: true, telefone: true, email: true, cpf: true } },
        situacao: { select: { nome: true, cor: true } },
        empreendimento: { select: { nome: true } },
        corretor: { select: { nome: true } },
        imobiliaria: { select: { nomeFantasia: true } },
      },
      orderBy: { criadoEm: "desc" },
      skip: (f.pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
    }),
    prisma.lead.count({ where }),
  ]);
  return { itens, total, pagina: f.pagina, porPagina: POR_PAGINA, filtro: f };
}

/** Opções para filtros e formulários. */
export async function opcoesLeads(ctx: Contexto) {
  const [situacoes, empreendimentos, origens, corretores] = await Promise.all([
    listarSituacoes(ctx, "LEAD"),
    opcoesEmpreendimentos(ctx),
    prisma.lead.findMany({ where: escopoLead(ctx), distinct: ["origem"], select: { origem: true }, orderBy: { origem: "asc" } }),
    listarCorretores(ctx),
  ]);
  return { situacoes, empreendimentos, origens: origens.map((o) => o.origem), corretores };
}

/** Corretores (e gestores/coordenadores) ativos que o perfil enxerga (transferência, filtro, responsável). */
export async function listarCorretores(ctx: Contexto, db: Tx | typeof prisma = prisma) {
  return db.usuario.findMany({
    where: {
      ...escopoUsuario(ctx),
      ativo: true,
      perfis: { some: { perfil: { in: ["CORRETOR", "GESTOR", "COORDENADOR"] } } },
    },
    select: { id: true, nome: true, imobiliariaId: true },
    orderBy: { nome: "asc" },
  });
}

/** Quadro kanban: situações ativas e os leads de cada uma (paginado por coluna), com valor estimado do imóvel. */
export async function quadroKanban(
  ctx: Contexto,
  filtroBruto: unknown,
  paginacao?: { situacaoId?: string; skip?: number; take?: number },
) {
  const f = filtroLeadsSchema.parse(filtroBruto);
  const [todasSituacoes, tabelasAtivas] = await Promise.all([
    listarSituacoes(ctx, "LEAD"),
    prisma.tabelaPreco.findMany({
      where: { empresaId: ctx.empresaId, ativa: true },
      select: {
        empreendimentoId: true,
        itens: { select: { valor: true }, orderBy: { valor: "asc" }, take: 1 },
      },
    }),
  ]);
  const situacoes = paginacao?.situacaoId
    ? todasSituacoes.filter((s) => s.id === paginacao.situacaoId)
    : todasSituacoes;

  const menorPrecoPorEmp = new Map<string, number>();
  for (const t of tabelasAtivas) {
    const val = Number(t.itens[0]?.valor ?? 0);
    if (val > 0) {
      const atual = menorPrecoPorEmp.get(t.empreendimentoId);
      if (!atual || val < atual) menorPrecoPorEmp.set(t.empreendimentoId, val);
    }
  }

  const base = whereLeads(ctx, { ...f, situacao: undefined, grupo: undefined });
  if (!situacoes.length) return { colunas: [], filtro: f, menorPrecoPorEmp };

  const skip = Math.max(0, paginacao?.skip ?? 0);
  const take = Math.min(100, Math.max(1, paginacao?.take ?? 100));

  // FUN-05 + Etapa 7.10: busca paginada POR COLUNA em paralelo com total exato no banco
  const [listasPorColuna, totaisPorSituacao] = await Promise.all([
    Promise.all(
      situacoes.map((s) =>
        prisma.lead.findMany({
          where: { AND: [base, { situacaoId: s.id }] },
          include: {
            pessoa: { select: { nome: true, telefone: true, rendaFamiliar: true } },
            corretor: { select: { nome: true } },
            empreendimento: { select: { id: true, nome: true } },
            reservas: {
              where: { distratadaEm: null },
              select: { id: true, valorTotal: true },
              orderBy: { criadoEm: "desc" },
              take: 1,
            },
            preCadastros: {
              select: { id: true, valorAvaliacao: true, valorFinanciamento: true },
              orderBy: { criadoEm: "desc" },
              take: 1,
            },
          },
          orderBy: { atualizadoEm: "desc" },
          skip,
          take,
        }),
      ),
    ),
    prisma.lead.groupBy({
      by: ["situacaoId"],
      where: base,
      _count: { _all: true },
    }),
  ]);

  const totalMap = new Map(totaisPorSituacao.map((t) => [t.situacaoId, t._count._all]));
  const colunas = situacoes.map((s, idx) => ({
    situacao: s,
    leads: listasPorColuna[idx] ?? [],
    total: totalMap.get(s.id) ?? 0,
  }));
  return { colunas, filtro: f, menorPrecoPorEmp };
}

export async function fichaLead(ctx: Contexto, id: string) {
  const lead = await obterLead(ctx, id);
  if (!lead) return null;
  const [interacoes, tarefas, historico, opcoes] = await Promise.all([
    prisma.interacao.findMany({ where: { leadId: id, empresaId: ctx.empresaId }, include: { usuario: { select: { nome: true } } }, orderBy: { criadoEm: "desc" } }),
    prisma.tarefa.findMany({ where: { leadId: id, empresaId: ctx.empresaId }, include: { responsavel: { select: { nome: true } } }, orderBy: [{ concluida: "asc" }, { dataHora: "asc" }] }),
    listarHistorico(ctx, "Lead", id),
    opcoesLeads(ctx),
  ]);
  return { lead, interacoes, tarefas, historico, opcoes };
}

/** Verifica se já existe um lead cadastrado na empresa com o mesmo CPF ou CNPJ. */
async function buscarLeadDuplicadoPorDocumento(
  tx: Tx | typeof prisma,
  empresaId: string,
  cpf?: string | null,
  cnpj?: string | null,
) {
  const ouDoc: Prisma.PessoaWhereInput[] = [];
  if (cpf) ouDoc.push({ cpf });
  if (cnpj) ouDoc.push({ cnpj });
  if (!ouDoc.length) return null;
  return tx.lead.findFirst({
    where: { empresaId, pessoa: { OR: ouDoc } },
    select: {
      id: true,
      corretorId: true,
      imobiliariaId: true,
      pessoa: { select: { nome: true, cpf: true, cnpj: true } },
      situacao: { select: { nome: true } },
      corretor: { select: { nome: true } },
    },
    orderBy: { criadoEm: "desc" },
  });
}

function podeVerDetalhesDuplicado(ctx: Contexto, dup: { corretorId: string | null; imobiliariaId: string | null }): boolean {
  if (ctx.superAdmin || ctx.perfil === "GESTOR") return true;
  if (ctx.perfil === "COORDENADOR") return !ctx.imobiliariaId || dup.imobiliariaId === ctx.imobiliariaId;
  if (ctx.perfil === "IMOBILIARIA") return Boolean(ctx.imobiliariaId) && dup.imobiliariaId === ctx.imobiliariaId;
  return dup.corretorId === ctx.usuarioId;
}

/** Aviso/bloqueio de duplicidade enquanto o usuário digita. CPF/CNPJ duplicado bloqueia sem vazar dados de outro corretor (SEG-05 / FUN-08). */
export async function verificarDuplicidade(ctx: Contexto, d: { cpf?: string; cnpj?: string; telefone?: string; email?: string }) {
  const cpf = d.cpf?.replace(/\D/g, "") || null;
  const cnpj = d.cnpj?.replace(/\D/g, "") || null;
  if (cpf || cnpj) {
    const dup = await buscarLeadDuplicadoPorDocumento(prisma, ctx.empresaId, cpf, cnpj);
    if (dup) {
      const mensagem = podeVerDetalhesDuplicado(ctx, dup)
        ? `Já existe um lead cadastrado com este ${cpf ? "CPF" : "CNPJ"}: "${dup.pessoa.nome}" (etapa: ${dup.situacao.nome}${dup.corretor ? ` · corretor: ${dup.corretor.nome}` : ""}). Não é possível cadastrar o mesmo cliente duas vezes.`
        : `Já existe um cliente cadastrado com este ${cpf ? "CPF" : "CNPJ"} em outro atendimento. Solicite verificação ou transferência ao Gestor.`;
      return { existe: true, bloqueado: true, mensagem };
    }
  }
  const { pessoa } = await resolverPessoaCompativel(prisma, ctx.empresaId, {
    cpf,
    cnpj,
    telefone: d.telefone?.replace(/\D/g, "") || null,
    email: d.email?.trim() || null,
  });
  if (!pessoa) return { existe: false, bloqueado: false, mensagem: "" };

  // SEG-05: não revelar nem vincular ficha de pessoa que já está em atendimento por outro corretor
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    const leadOutro = await prisma.lead.findFirst({
      where: { empresaId: ctx.empresaId, pessoaId: pessoa.id, NOT: escopoLead(ctx) },
      select: { id: true },
    });
    if (leadOutro) {
      return {
        existe: true,
        bloqueado: true,
        mensagem:
          "Este telefone/e-mail já pertence a um atendimento de outro corretor. Se for outro cliente (ex.: cônjuge), informe o CPF; caso contrário, solicite verificação ao Gestor.",
      };
    }
  }

  return {
    existe: true,
    bloqueado: false,
    mensagem: "Já existe uma pessoa com este telefone/e-mail na sua carteira. O cadastro será reaproveitado ao salvar.",
  };
}

// ───────────── Escrita ─────────────

export async function recalcularScore(tx: Tx, leadId: string) {
  const lead = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, include: { pessoa: true, interacoes: { select: { criadoEm: true, tipo: true } } } });
  const score = calcularScore({ ...lead.pessoa, empreendimentoId: lead.empreendimentoId, interacoes: lead.interacoes });
  if (score !== lead.score) await tx.lead.update({ where: { id: leadId }, data: { score } });
  return score;
}

export async function criarLead(ctx: Contexto, dados: unknown) {
  if (!podeCriarLead(ctx)) throw new ErroNegocio("Seu perfil não cadastra leads.");
  const d = (empreendimentoOpcionalNoLead(ctx) ? novoLeadSemEmpreendimentoSchema : novoLeadSchema).parse(dados);
  const empreendimentoId = d.empreendimentoId ?? null;

  if (empreendimentoId) {
    const emps = await opcoesEmpreendimentos(ctx);
    if (!emps.some((e) => e.id === empreendimentoId)) throw new ErroNegocio("Empreendimento inválido.");
  }

  let corretorId: string | null = criaLeadParaSi(ctx) ? ctx.usuarioId : null;
  let imobiliariaId: string | null = criaLeadParaSi(ctx) || ctx.perfil === "IMOBILIARIA" ? ctx.imobiliariaId : null;
  if (escolheCorretorAoCriar(ctx) && d.corretorId) {
    const corretor = (await listarCorretores(ctx)).find((c) => c.id === d.corretorId);
    if (!corretor) throw new ErroNegocio("Corretor inválido.");
    corretorId = corretor.id;
    imobiliariaId = corretor.imobiliariaId;
  }
  if (ctx.perfil === "IMOBILIARIA" && !corretorId) throw new ErroNegocio("Escolha o corretor responsável.");

  const [primeira] = await listarSituacoes(ctx, "LEAD");
  if (!primeira) throw new ErroNegocio("Configure as situações de lead no workflow antes.");
  await exigirPermissaoGrupo(ctx, "leads.criar");

  return prisma.$transaction(async (tx) => {
    await exigirLimitePlano(ctx.empresaId, "leads", tx);
    if (d.cpf || d.cnpj) {
      const duplicado = await buscarLeadDuplicadoPorDocumento(tx, ctx.empresaId, d.cpf ?? null, d.cnpj ?? null);
      if (duplicado) {
        if (podeVerDetalhesDuplicado(ctx, duplicado)) {
          throw new ErroNegocio(
            `Lead duplicado: já existe um cadastro com este ${d.cpf ? "CPF" : "CNPJ"} para "${duplicado.pessoa.nome}" (etapa: ${duplicado.situacao.nome}${duplicado.corretor ? ` · corretor: ${duplicado.corretor.nome}` : ""}).`,
          );
        }
        throw new ErroNegocio(
          `Lead duplicado: já existe um cliente cadastrado com este ${d.cpf ? "CPF" : "CNPJ"} em outro atendimento. Solicite verificação ou transferência ao Gestor.`,
        );
      }
    }

    const dadosPessoa = {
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
    const resolvido = await resolverPessoaCompativel(tx, ctx.empresaId, d);
    let pessoa = resolvido.pessoa;

    // SEG-05: impede que corretor/equipe abra ou vincule ficha de pessoa que pertence a outro corretor só pelo telefone/e-mail
    if (pessoa && ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
      const leadDeOutro = await tx.lead.findFirst({
        where: { empresaId: ctx.empresaId, pessoaId: pessoa.id, NOT: escopoLead(ctx) },
        select: { id: true },
      });
      if (leadDeOutro) {
        throw new ErroNegocio(
          "Este telefone/e-mail já pertence a um cliente em atendimento por outro corretor. Se for outra pessoa (ex.: cônjuge), informe o CPF; caso contrário, solicite verificação ao Gestor.",
        );
      }
    }

    const reaproveitada = !!pessoa;
    if (pessoa) {
      // Completa só o que estava vazio; não sobrescreve dados existentes.
      const completar = Object.fromEntries(Object.entries(dadosPessoa).filter(([k, v]) => v !== null && (pessoa as Record<string, unknown>)[k] == null));
      if (completar.cpf) {
        const cpfEmUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cpf: completar.cpf as string, NOT: { id: pessoa.id } } });
        if (cpfEmUso) delete completar.cpf;
      }
      if (completar.cnpj) {
        const cnpjEmUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cnpj: completar.cnpj as string, NOT: { id: pessoa.id } } });
        if (cnpjEmUso) delete completar.cnpj;
      }
      if (Object.keys(completar).length) pessoa = await tx.pessoa.update({ where: { id: pessoa.id }, data: completar });
    } else {
      pessoa = await tx.pessoa.create({ data: { ...dadosPessoa, empresaId: ctx.empresaId } });
    }

    let corretorFinal = corretorId;
    let imobiliariaFinal = imobiliariaId;
    let filaSorteada: string | null = null;
    if (!corretorFinal && ctx.perfil === "GESTOR") {
      const sorteio = await sortearCorretorNaTransacao(tx, ctx.empresaId, {
        empreendimentoId,
        origem: d.origem,
      });
      if (sorteio) {
        corretorFinal = sorteio.corretorId;
        imobiliariaFinal = sorteio.imobiliariaId;
        filaSorteada = sorteio.filaNome;
      }
    }

    const lead = await tx.lead.create({
      data: {
        empresaId: ctx.empresaId,
        pessoaId: pessoa.id,
        empreendimentoId,
        corretorId: corretorFinal,
        imobiliariaId: imobiliariaFinal,
        situacaoId: primeira.id,
        origem: d.origem,
        midia: d.midia ?? null,
        pdv: d.pdv ?? null,
        tipoImovel: d.tipoImovel ?? null,
        tags: d.tags,
        vencimentoEm: primeira.prazoHoras ? new Date(Date.now() + primeira.prazoHoras * 3_600_000) : null,
      },
    });
    await recalcularScore(tx, lead.id);
    await registrarHistorico(tx, ctx, "Lead", lead.id, "criado", null, primeira.nome);
    if (filaSorteada) {
      await registrarHistorico(tx, ctx, "Lead", lead.id, "roleta", null, filaSorteada);
    }
    if (corretorFinal && corretorFinal !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: corretorFinal,
        titulo: "Novo lead atribuído",
        texto: `${pessoa.nome} (${d.origem})${filaSorteada ? ` · Roleta ${filaSorteada}` : ""}.`,
        link: `${PAINEIS.CORRETOR.rota}/leads/${lead.id}`,
      });
    }
    await notificarLideranca(tx, {
      empresaId: ctx.empresaId,
      excluirIds: [ctx.usuarioId, ...(corretorFinal ? [corretorFinal] : [])],
      titulo: `Novo lead: ${pessoa.nome}`,
      texto: `Origem: ${d.origem}${filaSorteada ? ` · Roleta ${filaSorteada}` : ""}.`,
      linkGestor: `${PAINEIS.GESTOR.rota}/leads/${lead.id}`,
      linkCoordenador: `${PAINEIS.COORDENADOR.rota}/leads/${lead.id}`,
    });
    return { id: lead.id, pessoaReaproveitada: reaproveitada };
  });
}

async function leadNoEscopo(tx: Tx, ctx: Contexto, id: string) {
  const lead = await tx.lead.findFirst({ where: { AND: [escopoLead(ctx), { id }] }, include: { pessoa: true } });
  if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
  return lead;
}

export async function atualizarDadosLead(ctx: Contexto, id: string, dados: unknown) {
  const d = dadosLeadSchema.parse(dados);
  if (d.empreendimentoId) {
    const emps = await opcoesEmpreendimentos(ctx);
    if (!emps.some((e) => e.id === d.empreendimentoId)) throw new ErroNegocio("Empreendimento inválido.");
  }
  return prisma.$transaction(async (tx) => {
    const lead = await leadNoEscopo(tx, ctx, id);
    // FUN-15: impede que corretor altere renda ou CPF/CNPJ pela ficha do Lead quando há Pré-cadastro em etapa bloqueada
    if (ctx.perfil === "CORRETOR" && !ctx.superAdmin) {
      const pcs = await tx.preCadastro.findMany({
        where: { empresaId: ctx.empresaId, leadId: id },
        select: { situacao: { select: { nome: true, finaliza: true, cancela: true, bloqueiaCorretor: true } } },
      });
      const bloqueada = pcs.find((p) => ehEtapaBloqueadaParaCorretor(p.situacao, { incluirFinalizaCancela: true }));
      if (bloqueada) {
        const rendaAntes = lead.pessoa.rendaFamiliar ? Number(lead.pessoa.rendaFamiliar) : null;
        const rendaDepois = d.rendaFamiliar ?? null;
        if (rendaAntes !== rendaDepois || (d.cpf ?? null) !== lead.pessoa.cpf || (d.cnpj ?? null) !== lead.pessoa.cnpj) {
          throw new ErroNegocio(
            `Não é possível alterar renda ou CPF/CNPJ deste cliente pois a pasta está em "${bloqueada.situacao.nome}". Solicite ao Correspondente ou Gestor.`,
          );
        }
      }
    }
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
    if (novaPessoa.cpf && novaPessoa.cpf !== lead.pessoa.cpf) {
      const emUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cpf: novaPessoa.cpf, NOT: { id: lead.pessoaId } } });
      if (emUso) throw new ErroNegocio("Este CPF já pertence a outra pessoa cadastrada.");
    }
    if (novaPessoa.cnpj && novaPessoa.cnpj !== lead.pessoa.cnpj) {
      const emUso = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cnpj: novaPessoa.cnpj, NOT: { id: lead.pessoaId } } });
      if (emUso) throw new ErroNegocio("Este CNPJ já pertence a outra empresa cadastrada.");
    }
    await registrarDiferencas(tx, ctx, "Lead", id, lead.pessoa, novaPessoa);
    await tx.pessoa.update({ where: { id: lead.pessoaId }, data: novaPessoa });

    const novoLead = { empreendimentoId: d.empreendimentoId ?? null, tipoImovel: d.tipoImovel ?? null, origem: d.origem, midia: d.midia ?? null, pdv: d.pdv ?? null, tags: d.tags };
    await registrarDiferencas(tx, ctx, "Lead", id, { ...lead, tags: lead.tags.join(", ") }, { ...novoLead, tags: novoLead.tags.join(", ") });
    await tx.lead.update({ where: { id }, data: novoLead });
    await recalcularScore(tx, id);
  });
}

export async function registrarInteracao(ctx: Contexto, leadId: string, dados: unknown) {
  const d = interacaoSchema.parse(dados);
  return prisma.$transaction(async (tx) => {
    await leadNoEscopo(tx, ctx, leadId);
    const i = await tx.interacao.create({
      data: { empresaId: ctx.empresaId, leadId, tipo: d.tipo as TipoInteracao, texto: d.texto, anexoUrl: d.anexoUrl ?? null, usuarioId: ctx.usuarioId },
    });
    await tx.lead.update({ where: { id: leadId }, data: { atualizadoEm: new Date() } });
    await recalcularScore(tx, leadId);
    return i;
  });
}

export async function transferirLead(ctx: Contexto, id: string, corretorId: string) {
  if (!podeTransferirLead(ctx)) throw new ErroNegocio("Somente gestor ou imobiliária transferem leads.");
  await exigirPermissaoGrupo(ctx, "leads.transferir");
  const corretor = (await listarCorretores(ctx)).find((c) => c.id === corretorId);
  if (!corretor) throw new ErroNegocio("Corretor inválido.");
  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: { AND: [escopoLead(ctx), { id }] },
      include: {
        corretor: true,
        pessoa: true,
        preCadastros: { select: { id: true } },
      },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
    if (lead.corretorId === corretorId) return;
    await tx.lead.update({ where: { id }, data: { corretorId, imobiliariaId: corretor.imobiliariaId } });
    await registrarHistorico(tx, ctx, "Lead", id, "corretor", lead.corretor?.nome ?? null, corretor.nome);

    // Transfere também todos os pré-cadastros (pastas) e tarefas em aberto vinculados a este lead
    if (lead.preCadastros.length > 0) {
      await tx.preCadastro.updateMany({
        where: { empresaId: ctx.empresaId, leadId: id },
        data: { corretorId },
      });
      for (const pc of lead.preCadastros) {
        await registrarHistorico(tx, ctx, "PreCadastro", pc.id, "corretor", lead.corretor?.nome ?? null, corretor.nome);
      }
    }
    await tx.tarefa.updateMany({
      where: { empresaId: ctx.empresaId, leadId: id, concluida: false },
      data: { responsavelId: corretorId },
    });

    await notificar(tx, {
      empresaId: ctx.empresaId,
      usuarioId: corretorId,
      titulo: "Lead transferido para você",
      texto:
        lead.preCadastros.length > 0
          ? `${lead.pessoa.nome} (com ${lead.preCadastros.length} pasta(s) de pré-cadastro vinculada(s)).`
          : lead.pessoa.nome,
      link: `${PAINEIS.CORRETOR.rota}/leads/${id}`,
    });
  });
}

/** Marca como perdido: grava o motivo e move para a primeira situação que "cancela". */
export async function marcarPerdido(ctx: Contexto, id: string, motivo: string) {
  const m = motivo.trim();
  if (m.length < 3) throw new ErroNegocio("Informe o motivo da perda.");
  const perdido = await prisma.workflowSituacao.findFirst({
    where: { empresaId: ctx.empresaId, processo: "LEAD", cancela: true, ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!perdido) throw new ErroNegocio("Não existe situação de perda configurada no workflow.");
  return prisma.$transaction(async (tx) => {
    const lead = await leadNoEscopo(tx, ctx, id);
    await tx.lead.update({ where: { id }, data: { motivoPerda: m } });
    await registrarHistorico(tx, ctx, "Lead", id, "motivoPerda", lead.motivoPerda, m);
    await moverLeadNaTransacao(tx, ctx, id, perdido.id);
  });
}

async function removerArquivosRegistrandoFalhas(
  urls: string[],
  meta: { empresaId: string; usuarioId: string; perfil: string; entidade: string; entidadeId: string },
): Promise<string[]> {
  const unicas = Array.from(new Set(urls.filter((u): u is string => Boolean(u && u.trim()))));
  if (unicas.length === 0) return [];
  const { apagarArquivo } = await import("@/lib/storage");
  const falhas: string[] = [];
  const resultados = await Promise.allSettled(unicas.map((u) => apagarArquivo(u)));
  resultados.forEach((r, idx) => {
    const url = unicas[idx];
    if (r.status === "rejected") {
      falhas.push(url);
      void registrarLogSistema({
        empresaId: meta.empresaId,
        usuarioId: meta.usuarioId,
        perfil: meta.perfil,
        nivel: "ERROR",
        categoria: "SISTEMA",
        modulo: "Storage",
        acao: "falha_exclusao_arquivo",
        entidade: meta.entidade,
        entidadeId: meta.entidadeId,
        mensagem: `Falha ao remover arquivo do storage após exclusão/anonimização (marcado para nova tentativa).`,
        detalhes: `url=${url} | erro=${r.reason instanceof Error ? r.reason.message : String(r.reason)}`,
      });
    }
  });
  return falhas;
}

async function removerPessoaSeSemVinculos(tx: Tx, empresaId: string, pessoaId: string) {
  const [leads, pcs, reservas, assoc, chamados, pesquisas, usuarios] = await Promise.all([
    tx.lead.count({ where: { empresaId, pessoaId } }),
    tx.preCadastro.count({ where: { empresaId, pessoaId } }),
    tx.reserva.count({ where: { empresaId, pessoaId } }),
    tx.reservaAssociado.count({ where: { pessoaId } }),
    tx.chamadoAssistencia.count({ where: { empresaId, pessoaId } }),
    tx.pesquisaSatisfacao.count({ where: { empresaId, pessoaId } }),
    tx.usuario.count({ where: { empresaId, pessoaId } }),
  ]);
  if (leads + pcs + reservas + assoc + chamados + pesquisas + usuarios === 0) {
    await tx.pessoa.delete({ where: { id: pessoaId } });
  }
}

/** Exclui definitivamente um lead (somente Gestor ou Super-Admin). Bloqueia se houver reserva vinculada. */
export async function excluirLead(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Super-Admin podem excluir leads.");
  }
  const urlsParaApagar: string[] = [];

  await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: { id, empresaId: ctx.empresaId },
      include: {
        pessoa: { select: { id: true, nome: true } },
        reservas: { select: { id: true }, take: 1 },
        preCadastros: { select: { id: true, situacao: { select: { nome: true, finaliza: true } } } },
      },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado.");
    if (lead.reservas.length > 0) {
      throw new ErroNegocio("Este lead possui reserva vinculada e não pode ser excluído.");
    }
    const aprovado = lead.preCadastros.find((p) => p.situacao.finaliza);
    if (aprovado) {
      throw new ErroNegocio(`Este lead possui pré-cadastro em "${aprovado.situacao.nome}" e não pode ser excluído.`);
    }
    const pcIds = lead.preCadastros.map((p) => p.id);
    const filtroDocs: Prisma.DocumentoWhereInput = {
      empresaId: ctx.empresaId,
      OR: [
        { entidade: "Lead", entidadeId: id },
        ...(pcIds.length > 0 ? [{ entidade: "PreCadastro", entidadeId: { in: pcIds } }] : []),
      ],
    };
    const filtroMsgs: Prisma.MensagemWhereInput = {
      empresaId: ctx.empresaId,
      OR: [
        { entidade: "Lead", entidadeId: id },
        ...(pcIds.length > 0 ? [{ entidade: "PreCadastro", entidadeId: { in: pcIds } }] : []),
      ],
    };

    // Etapa 8.1: coleta todas as referências de arquivos no storage ANTES de deletar no banco
    const [docs, msgs] = await Promise.all([
      tx.documento.findMany({ where: filtroDocs, select: { url: true } }),
      tx.mensagem.findMany({ where: { ...filtroMsgs, anexoUrl: { not: null } }, select: { anexoUrl: true } }),
    ]);
    for (const d of docs) urlsParaApagar.push(d.url);
    for (const m of msgs) if (m.anexoUrl) urlsParaApagar.push(m.anexoUrl);

    if (pcIds.length > 0) {
      await tx.envioDocumentoToken.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: { in: pcIds } } });
      await tx.assinaturaDocumento.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: { in: pcIds } } });
      await tx.simulacaoFinanciamento.deleteMany({ where: { empresaId: ctx.empresaId, preCadastroId: { in: pcIds } } });
      await tx.documento.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: { in: pcIds } } });
      await tx.mensagem.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: { in: pcIds } } });
      await tx.preCadastro.deleteMany({ where: { id: { in: pcIds } } });
    }
    await tx.termoVisita.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.pesquisaAtendimento.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.comparadorProposta.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.simulacaoFinanciamento.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.documento.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "Lead", entidadeId: id } });
    await tx.mensagem.deleteMany({ where: { empresaId: ctx.empresaId, entidade: "Lead", entidadeId: id } });
    await tx.interacao.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.tarefa.deleteMany({ where: { empresaId: ctx.empresaId, leadId: id } });
    await tx.lead.delete({ where: { id } });

    // Etapa 8.1: só remove Pessoa se não restar nenhum outro vínculo na empresa
    await removerPessoaSeSemVinculos(tx, ctx.empresaId, lead.pessoaId);
    await registrarHistorico(tx, ctx, "Lead", id, "excluido", "lead removido", null);
  });

  await removerArquivosRegistrandoFalhas(urlsParaApagar, {
    empresaId: ctx.empresaId,
    usuarioId: ctx.usuarioId,
    perfil: ctx.perfil,
    entidade: "Lead",
    entidadeId: id,
  });
}

/**
 * Etapa 8.2: Anonimização LGPD (Art. 18) por PESSOA (cobrindo TODOS os leads e pré-cadastros do titular
 * e todas as tabelas listadas: AnaliseIA, WebhookLog, IntegracaoLog, Notificacao, SimulacaoFinanciamento,
 * ComparadorProposta, PesquisaAtendimento, TermoVisita, AssinaturaDocumento, Documento, Mensagem, Historico).
 * Preserva contratos/vendas fiscais até definição de guarda legal. Só registra como concluída se tudo deu certo.
 */
export async function anonimizarPessoaDoLead(ctx: Contexto, leadId: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Super-Admin podem anonimizar dados pessoais (LGPD).");
  }
  const urlsParaApagar: string[] = [];
  let pessoaIdAlvo = "";
  let totalLeads = 0;

  await prisma.$transaction(async (tx) => {
    const leadInicial = await tx.lead.findFirst({
      where: { id: leadId, empresaId: ctx.empresaId },
      include: {
        pessoa: {
          select: {
            id: true,
            nome: true,
            cpf: true,
            cnpj: true,
            email: true,
            telefone: true,
          },
        },
      },
    });
    if (!leadInicial) throw new ErroNegocio("Lead não encontrado.");

    const pessoa = leadInicial.pessoa;
    pessoaIdAlvo = pessoa.id;
    const cpfDigitos = pessoa.cpf?.replace(/\D/g, "") || null;
    const cpfFormatado =
      cpfDigitos && cpfDigitos.length === 11
        ? `${cpfDigitos.slice(0, 3)}.${cpfDigitos.slice(3, 6)}.${cpfDigitos.slice(6, 9)}-${cpfDigitos.slice(9)}`
        : null;
    const telDigitos = pessoa.telefone?.replace(/\D/g, "") || null;

    // Coleta TODOS os leads e pré-cadastros da mesma Pessoa na empresa
    const [todosLeads, todosPcs] = await Promise.all([
      tx.lead.findMany({
        where: { empresaId: ctx.empresaId, pessoaId: pessoa.id },
        select: { id: true },
      }),
      tx.preCadastro.findMany({
        where: { empresaId: ctx.empresaId, pessoaId: pessoa.id },
        select: { id: true },
      }),
    ]);
    const leadIds = todosLeads.map((l) => l.id);
    const pcIds = todosPcs.map((p) => p.id);
    totalLeads = leadIds.length;

    const termosBusca = Array.from(
      new Set([pessoa.nome, cpfDigitos, cpfFormatado, pessoa.email, telDigitos].filter((v): v is string => Boolean(v && v.length >= 4))),
    );

    // 1. Pessoa
    await tx.pessoa.update({
      where: { id: pessoa.id },
      data: {
        nome: "Titular Anonimizado (LGPD)",
        razaoSocial: null,
        cpf: null,
        cnpj: null,
        rg: null,
        orgaoEmissor: null,
        email: null,
        telefone: "0000000000",
        nomeMae: null,
        nomeConjuge: null,
        cpfConjuge: null,
        endereco: null,
        numero: null,
        complemento: null,
        bairro: null,
        cep: null,
        nascimento: null,
        dependentes: [],
        observacoes: "Dados pessoais anonimizados conforme solicitação LGPD (Art. 18).",
      },
    });

    // 2. Todos os Leads do titular
    if (leadIds.length > 0) {
      await tx.lead.updateMany({
        where: { empresaId: ctx.empresaId, id: { in: leadIds } },
        data: {
          motivoPerda: null,
        },
      });
      await tx.interacao.updateMany({
        where: { empresaId: ctx.empresaId, leadId: { in: leadIds } },
        data: { texto: "[Conteúdo anonimizado conforme LGPD Art. 18]" },
      });
      await tx.tarefa.updateMany({
        where: { empresaId: ctx.empresaId, leadId: { in: leadIds } },
        data: { titulo: "Tarefa anonimizada (LGPD)" },
      });
    }

    // 3. Todos os Pré-cadastros do titular
    if (pcIds.length > 0) {
      await tx.preCadastro.updateMany({
        where: { id: { in: pcIds }, empresaId: ctx.empresaId },
        data: {
          observacoes: "Dados anonimizados (LGPD Art. 18).",
          observacoesDocumentacao: null,
          parecer: null,
          tokenAcompanhamento: null,
        },
      });
      await tx.envioDocumentoToken.updateMany({
        where: { empresaId: ctx.empresaId, preCadastroId: { in: pcIds } },
        data: { ativo: false },
      });
    }

    // 4. AssinaturaDocumento (por preCadastroId, CPF ou e-mail do titular)
    const filtroAssinatura: Prisma.AssinaturaDocumentoWhereInput[] = [];
    if (pcIds.length > 0) filtroAssinatura.push({ preCadastroId: { in: pcIds } });
    if (cpfDigitos) filtroAssinatura.push({ signatarioCpf: cpfDigitos }, { cpfInformado: cpfDigitos });
    if (pessoa.email) filtroAssinatura.push({ signatarioEmail: pessoa.email });
    if (filtroAssinatura.length > 0) {
      await tx.assinaturaDocumento.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroAssinatura },
        data: {
          signatarioNome: "Titular Anonimizado (LGPD)",
          signatarioEmail: null,
          signatarioCpf: null,
          cpfInformado: null,
          conteudoTexto: "[Documento anonimizado conforme LGPD Art. 18]",
          assinaturaImagem: null,
          assinaturaIp: null,
          assinaturaUserAgent: null,
          revogadoEm: new Date(),
        },
      });
    }

    // 5. TermoVisita
    const filtroTermo: Prisma.TermoVisitaWhereInput[] = [];
    if (leadIds.length > 0) filtroTermo.push({ leadId: { in: leadIds } });
    if (cpfDigitos) filtroTermo.push({ clienteCpf: { contains: cpfDigitos } });
    if (cpfFormatado) filtroTermo.push({ clienteCpf: { contains: cpfFormatado } });
    if (filtroTermo.length > 0) {
      await tx.termoVisita.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroTermo },
        data: {
          clienteNome: "Titular Anonimizado (LGPD)",
          clienteCpf: null,
          clienteTelefone: null,
          observacoes: null,
          assinaturaDataUrl: null,
          ipAssinatura: null,
          revogadoEm: new Date(),
        },
      });
    }

    // 6. SimulacaoFinanciamento
    const filtroSimFin: Prisma.SimulacaoFinanciamentoWhereInput[] = [];
    if (leadIds.length > 0) filtroSimFin.push({ leadId: { in: leadIds } });
    if (pcIds.length > 0) filtroSimFin.push({ preCadastroId: { in: pcIds } });
    if (telDigitos) filtroSimFin.push({ clienteTelefone: { contains: telDigitos } });
    if (filtroSimFin.length > 0) {
      await tx.simulacaoFinanciamento.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroSimFin },
        data: {
          clienteNome: "Titular Anonimizado (LGPD)",
          clienteTelefone: null,
          revogadoEm: new Date(),
        },
      });
    }

    // 7. ComparadorProposta
    const filtroComp: Prisma.ComparadorPropostaWhereInput[] = [];
    if (leadIds.length > 0) filtroComp.push({ leadId: { in: leadIds } });
    if (pessoa.nome.length >= 4) filtroComp.push({ clienteNome: pessoa.nome });
    if (filtroComp.length > 0) {
      await tx.comparadorProposta.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroComp },
        data: {
          clienteNome: "Titular Anonimizado (LGPD)",
          revogadoEm: new Date(),
        },
      });
    }

    // 8. PesquisaAtendimento
    if (leadIds.length > 0) {
      await tx.pesquisaAtendimento.updateMany({
        where: { empresaId: ctx.empresaId, leadId: { in: leadIds } },
        data: {
          clienteNome: "Titular Anonimizado (LGPD)",
          comentario: null,
        },
      });
    }

    // 9. SimulacaoConsorcio vinculada aos leads do titular
    if (leadIds.length > 0) {
      await tx.simulacaoConsorcio.updateMany({
        where: { empresaId: ctx.empresaId, leadId: { in: leadIds } },
        data: {
          clienteNome: "Titular Anonimizado (LGPD)",
          clienteTelefone: null,
          clienteEmail: null,
          revogadoEm: new Date(),
        },
      });
    }

    // 10. WebhookLog
    const filtroWebhook: Prisma.WebhookLogWhereInput[] = [];
    if (leadIds.length > 0) filtroWebhook.push({ leadId: { in: leadIds } });
    for (const termo of termosBusca) {
      filtroWebhook.push({ mensagem: { contains: termo, mode: "insensitive" } });
    }
    if (filtroWebhook.length > 0) {
      await tx.webhookLog.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroWebhook },
        data: {
          mensagem: "[Anonimizado LGPD]",
          payload: { anonimizado: true, motivo: "LGPD Art. 18" },
        },
      });
    }

    // 11. IntegracaoLog
    const filtroInt: Prisma.IntegracaoLogWhereInput[] = [];
    if (leadIds.length > 0) filtroInt.push({ entidade: "Lead", entidadeId: { in: leadIds } });
    if (pcIds.length > 0) filtroInt.push({ entidade: "PreCadastro", entidadeId: { in: pcIds } });
    if (telDigitos) filtroInt.push({ destino: { contains: telDigitos } });
    if (pessoa.email) filtroInt.push({ destino: { contains: pessoa.email, mode: "insensitive" } });
    if (filtroInt.length > 0) {
      await tx.integracaoLog.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroInt },
        data: { destino: "[anonimizado]", detalhes: "[Anonimizado LGPD]" },
      });
    }

    // 12. AnaliseIA (entrada ou resultado contendo termos identificadores / IDs)
    const filtroIa: Prisma.AnaliseIAWhereInput[] = [];
    for (const idRef of [...leadIds, ...pcIds]) {
      filtroIa.push({ entrada: { contains: idRef } });
    }
    for (const termo of termosBusca) {
      filtroIa.push({ entrada: { contains: termo, mode: "insensitive" } });
    }
    if (filtroIa.length > 0) {
      await tx.analiseIA.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroIa },
        data: {
          entrada: "[Entrada anonimizada conforme LGPD Art. 18]",
          resultado: { anonimizado: true, motivo: "LGPD Art. 18" },
        },
      });
    }

    // 13. Notificacao (links ou textos que referenciem o titular/leads/pastas)
    const filtroNotif: Prisma.NotificacaoWhereInput[] = [];
    for (const idRef of [...leadIds, ...pcIds]) {
      filtroNotif.push({ link: { contains: idRef } });
    }
    for (const termo of termosBusca) {
      filtroNotif.push(
        { titulo: { contains: termo, mode: "insensitive" } },
        { texto: { contains: termo, mode: "insensitive" } },
      );
    }
    if (filtroNotif.length > 0) {
      await tx.notificacao.updateMany({
        where: { empresaId: ctx.empresaId, OR: filtroNotif },
        data: {
          titulo: "Notificação anonimizada (LGPD)",
          texto: "[Conteúdo anonimizado conforme LGPD Art. 18]",
        },
      });
    }

    // 14. Documentos e anexos de Mensagens de TODOS os leads e pré-cadastros
    const escopoEntidadesDoc: Prisma.DocumentoWhereInput[] = [];
    const escopoEntidadesMsg: Prisma.MensagemWhereInput[] = [];
    const escopoEntidadesHist: Prisma.HistoricoWhereInput[] = [];
    if (leadIds.length > 0) {
      escopoEntidadesDoc.push({ entidade: "Lead", entidadeId: { in: leadIds } });
      escopoEntidadesMsg.push({ entidade: "Lead", entidadeId: { in: leadIds } });
      escopoEntidadesHist.push({ entidade: "Lead", entidadeId: { in: leadIds } });
    }
    if (pcIds.length > 0) {
      escopoEntidadesDoc.push({ entidade: "PreCadastro", entidadeId: { in: pcIds } });
      escopoEntidadesMsg.push({ entidade: "PreCadastro", entidadeId: { in: pcIds } });
      escopoEntidadesHist.push({ entidade: "PreCadastro", entidadeId: { in: pcIds } });
    }

    if (escopoEntidadesDoc.length > 0) {
      const [docs, msgs] = await Promise.all([
        tx.documento.findMany({
          where: { empresaId: ctx.empresaId, OR: escopoEntidadesDoc },
          select: { id: true, url: true },
        }),
        tx.mensagem.findMany({
          where: { empresaId: ctx.empresaId, OR: escopoEntidadesMsg, anexoUrl: { not: null } },
          select: { anexoUrl: true },
        }),
      ]);
      for (const d of docs) urlsParaApagar.push(d.url);
      for (const m of msgs) if (m.anexoUrl) urlsParaApagar.push(m.anexoUrl);

      if (docs.length > 0) {
        await tx.documento.deleteMany({ where: { id: { in: docs.map((d) => d.id) } } });
      }
      await tx.mensagem.updateMany({
        where: { empresaId: ctx.empresaId, OR: escopoEntidadesMsg },
        data: { texto: "[Mensagem anonimizada conforme LGPD Art. 18]", anexoUrl: null, anexoNome: null, anexoTipo: null },
      });
      await tx.historico.updateMany({
        where: { empresaId: ctx.empresaId, OR: escopoEntidadesHist },
        data: { antes: "[anonimizado LGPD]", depois: "[anonimizado LGPD]" },
      });
    }
  });

  // 15. Remove arquivos do storage após commit da transação
  const falhasStorage = await removerArquivosRegistrandoFalhas(urlsParaApagar, {
    empresaId: ctx.empresaId,
    usuarioId: ctx.usuarioId,
    perfil: ctx.perfil,
    entidade: "Pessoa",
    entidadeId: pessoaIdAlvo,
  });

  // Só registra como concluída se tudo deu certo (inclusive remoção dos arquivos)
  if (falhasStorage.length > 0) {
    throw new ErroNegocio(
      `Os dados no banco foram anonimizados, mas ${falhasStorage.length} arquivo(s) no armazenamento falharam ao apagar e foram registrados no log para nova tentativa.`,
    );
  }

  await prisma.historico.create({
    data: {
      empresaId: ctx.empresaId,
      entidade: "Lead",
      entidadeId: leadId,
      campo: "lgpd_anonimizacao",
      antes: "titular",
      depois: `Titular Anonimizado (LGPD · ${totalLeads} lead(s))`,
      usuarioId: ctx.usuarioId,
    },
  });

  void registrarLogSistema({
    empresaId: ctx.empresaId,
    usuarioId: ctx.usuarioId,
    perfil: ctx.perfil,
    nivel: "INFO",
    categoria: "SEGURANCA",
    modulo: "LGPD",
    acao: "anonimizar_titular",
    entidade: "Pessoa",
    entidadeId: pessoaIdAlvo,
    mensagem: `Dados pessoais de titular anonimizados irreversivelmente (LGPD Art. 18; ${totalLeads} lead(s); ${urlsParaApagar.length} arquivo(s) removido(s)).`,
  });
}
