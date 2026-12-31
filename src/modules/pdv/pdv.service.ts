import "server-only";
import type { StatusPlantao } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { diaSP, inicioDoDia } from "@/lib/datas";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import { resolverPessoaCompativel } from "@/modules/leads/pessoa-resolver";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { escolherCorretorDaVez, proximaPosicao } from "./pdv.regras";
import { checkInSchema, visitantePdvSchema } from "./pdv.schema";

function exigirOperadorPdv(ctx: Contexto) {
  if (ctx.perfil !== "PDV" && ctx.perfil !== "GESTOR") {
    throw new ErroNegocio("Somente o Ponto de Venda ou o Gestor operam a recepção.");
  }
}

export async function resumoPdv(ctx: Contexto) {
  if (!["PDV", "GESTOR", "CORRETOR"].includes(ctx.perfil)) {
    throw new ErroNegocio("Seu perfil não tem acesso ao plantão.");
  }

  const inicioHoje = inicioDoDia(diaSP());

  const [plantoesAtivos, corretores, empreendimentos, visitasHoje] = await Promise.all([
    prisma.plantao.findMany({
      where: { empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
      include: {
        corretor: { select: { id: true, nome: true, telefone: true, imobiliariaId: true } },
        empreendimento: { select: { id: true, nome: true } },
      },
      orderBy: [{ posicao: "asc" }, { checkInEm: "asc" }],
    }),
    prisma.usuario.findMany({
      where: { empresaId: ctx.empresaId, ativo: true, perfis: { some: { perfil: "CORRETOR" } } },
      select: { id: true, nome: true, imobiliariaId: true },
      orderBy: { nome: "asc" },
    }),
    prisma.empreendimento.findMany({
      where: { empresaId: ctx.empresaId, ativo: true },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
    prisma.lead.findMany({
      where: {
        empresaId: ctx.empresaId,
        criadoEm: { gte: inicioHoje },
        OR: [{ pdv: { not: null } }, { origem: "Estande / PDV" }],
      },
      include: {
        pessoa: { select: { nome: true, telefone: true } },
        corretor: { select: { id: true, nome: true } },
        empreendimento: { select: { nome: true } },
      },
      orderBy: { criadoEm: "desc" },
      take: 50,
    }),
  ]);

  const emPlantaoIds = new Set(plantoesAtivos.map((p) => p.corretorId));
  const corretorDaVez = escolherCorretorDaVez(plantoesAtivos);

  return {
    plantoesAtivos,
    corretorDaVez,
    corretoresForaDoPlantao: corretores.filter((c) => !emPlantaoIds.has(c.id)),
    todosCorretores: corretores,
    empreendimentos,
    visitasHoje,
  };
}

export async function fazerCheckIn(ctx: Contexto, dados: unknown) {
  if (!["PDV", "GESTOR", "CORRETOR"].includes(ctx.perfil)) {
    throw new ErroNegocio("Sem permissão para check-in de plantão.");
  }
  const d = checkInSchema.parse(dados);
  const corretorId = ctx.perfil === "CORRETOR" ? ctx.usuarioId : d.corretorId;

  const corretor = await prisma.usuario.findFirst({
    where: { id: corretorId, empresaId: ctx.empresaId, ativo: true, perfis: { some: { perfil: "CORRETOR" } } },
  });
  if (!corretor) throw new ErroNegocio("Corretor inválido ou inativo.");

  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId, ativo: true } });
    if (!emp) throw new ErroNegocio("Empreendimento inválido.");
  }

  return prisma.$transaction(async (tx) => {
    const jaAtivo = await tx.plantao.findFirst({
      where: { empresaId: ctx.empresaId, corretorId, status: { not: "ENCERRADO" } },
    });
    if (jaAtivo) throw new ErroNegocio(`${corretor.nome} já está em plantão ativo.`);

    const ativos = await tx.plantao.findMany({
      where: { empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
      select: { posicao: true },
    });

    const p = await tx.plantao.create({
      data: {
        empresaId: ctx.empresaId,
        corretorId,
        empreendimentoId: d.empreendimentoId ?? null,
        posicao: proximaPosicao(ativos),
        observacoes: d.observacoes ?? null,
      },
    });
    await registrarHistorico(tx, ctx, "Plantao", p.id, "check-in", null, corretor.nome);
    if (corretorId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: corretorId,
        titulo: "Check-in de plantão realizado",
        texto: "Você entrou na fila do corretor da vez.",
        link: PAINEIS.CORRETOR.rota,
      });
    }
    return p.id;
  });
}

export async function alterarStatusPlantao(ctx: Contexto, plantaoId: string, status: StatusPlantao) {
  if (!["PDV", "GESTOR", "CORRETOR"].includes(ctx.perfil)) {
    throw new ErroNegocio("Sem permissão para alterar plantão.");
  }
  const atual = await prisma.plantao.findFirst({
    where: { id: plantaoId, empresaId: ctx.empresaId },
    include: { corretor: { select: { nome: true } } },
  });
  if (!atual) throw new ErroNegocio("Plantão não encontrado.");
  if (ctx.perfil === "CORRETOR" && atual.corretorId !== ctx.usuarioId) {
    throw new ErroNegocio("Você só pode alterar o próprio plantão.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.plantao.update({
      where: { id: plantaoId },
      data: {
        status,
        checkOutEm: status === "ENCERRADO" ? new Date() : null,
      },
    });
    await registrarHistorico(tx, ctx, "Plantao", plantaoId, "status", atual.status, status);
  });
}

export async function pularVezPlantao(ctx: Contexto, plantaoId: string) {
  exigirOperadorPdv(ctx);
  const atual = await prisma.plantao.findFirst({
    where: { id: plantaoId, empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
    include: { corretor: { select: { nome: true } } },
  });
  if (!atual) throw new ErroNegocio("Plantão ativo não encontrado.");

  await prisma.$transaction(async (tx) => {
    const ativos = await tx.plantao.findMany({
      where: { empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
      select: { posicao: true },
    });
    const novaPosicao = proximaPosicao(ativos);
    await tx.plantao.update({ where: { id: plantaoId }, data: { posicao: novaPosicao } });
    await registrarHistorico(tx, ctx, "Plantao", plantaoId, "vez pulada", String(atual.posicao), String(novaPosicao));
  });
}

/**
 * Cadastro rápido de visitante no estande (PDV):
 * cria/reaproveita Pessoa, cria Lead, registra interação de VISITA, atribui ao corretor da vez
 * e gira a fila do plantão automaticamente.
 */
export async function registrarVisitantePdv(ctx: Contexto, dados: unknown) {
  exigirOperadorPdv(ctx);
  const d = visitantePdvSchema.parse(dados);

  const emp = await prisma.empreendimento.findFirst({
    where: { id: d.empreendimentoId, empresaId: ctx.empresaId, ativo: true },
  });
  if (!emp) throw new ErroNegocio("Empreendimento inválido.");

  const primeiraSituacao = await prisma.workflowSituacao.findFirst({
    where: { empresaId: ctx.empresaId, processo: "LEAD", ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!primeiraSituacao) throw new ErroNegocio("Configure as situações de lead no workflow antes.");

  return prisma.$transaction(async (tx) => {
    // 1. Escolhe corretor: explícito -> corretor da vez -> roleta
    let corretorId: string | null = null;
    let corretorNome: string | null = null;
    let imobiliariaId: string | null = null;
    let plantaoUsadoId: string | null = null;

    if (d.corretorId) {
      const c = await tx.usuario.findFirst({
        where: { id: d.corretorId, empresaId: ctx.empresaId, ativo: true, perfis: { some: { perfil: "CORRETOR" } } },
      });
      if (!c) throw new ErroNegocio("Corretor informado é inválido.");
      corretorId = c.id;
      corretorNome = c.nome;
      imobiliariaId = c.imobiliariaId;
      const plantao = await tx.plantao.findFirst({
        where: { empresaId: ctx.empresaId, corretorId: c.id, status: { not: "ENCERRADO" } },
      });
      plantaoUsadoId = plantao?.id ?? null;
    } else {
      const ativos = await tx.plantao.findMany({
        where: { empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
        include: { corretor: { select: { id: true, nome: true, imobiliariaId: true } } },
        orderBy: [{ posicao: "asc" }, { checkInEm: "asc" }],
      });
      const vez = escolherCorretorDaVez(ativos, emp.id);
      if (vez) {
        corretorId = vez.corretor.id;
        corretorNome = vez.corretor.nome;
        imobiliariaId = vez.corretor.imobiliariaId;
        plantaoUsadoId = vez.id;
      } else {
        const sorteio = await sortearCorretorNaTransacao(tx, ctx.empresaId, {
          empreendimentoId: emp.id,
          origem: "Estande / PDV",
        });
        if (sorteio) {
          corretorId = sorteio.corretorId;
          corretorNome = sorteio.corretorNome;
          imobiliariaId = sorteio.imobiliariaId;
        }
      }
    }

    // FUN-19: confere CPF duplicado antes de criar novo atendimento no PDV
    if (d.cpf) {
      const leadMesmoCpf = await tx.lead.findFirst({
        where: { empresaId: ctx.empresaId, pessoa: { cpf: d.cpf }, situacao: { cancela: false } },
        select: { id: true, pessoa: { select: { nome: true } }, corretor: { select: { nome: true } } },
      });
      if (leadMesmoCpf) {
        throw new ErroNegocio(
          `Este CPF já possui atendimento ativo (${leadMesmoCpf.pessoa.nome}${leadMesmoCpf.corretor ? ` · corretor ${leadMesmoCpf.corretor.nome}` : ""}).`,
        );
      }
    }

    // 2. Reaproveita ou cria Pessoa (FUN-08: nunca mistura CPFs diferentes)
    let { pessoa } = await resolverPessoaCompativel(tx, ctx.empresaId, {
      cpf: d.cpf,
      telefone: d.telefone,
      email: d.email,
    });

    if (!pessoa) {
      pessoa = await tx.pessoa.create({
        data: {
          empresaId: ctx.empresaId,
          nome: d.nome,
          telefone: d.telefone,
          email: d.email ?? null,
          cpf: d.cpf ?? null,
        },
      });
    }

    // 3. Cria Lead + Interação de Visita
    const lead = await tx.lead.create({
      data: {
        empresaId: ctx.empresaId,
        pessoaId: pessoa.id,
        empreendimentoId: emp.id,
        corretorId,
        imobiliariaId,
        situacaoId: primeiraSituacao.id,
        origem: "Estande / PDV",
        pdv: emp.nome,
        vencimentoEm: primeiraSituacao.prazoHoras ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000) : null,
      },
    });

    await tx.interacao.create({
      data: {
        empresaId: ctx.empresaId,
        leadId: lead.id,
        tipo: "VISITA",
        texto: d.observacoes || `Recepção no estande (${emp.nome}).`,
        usuarioId: ctx.usuarioId,
      },
    });

    await recalcularScore(tx, lead.id);
    await registrarHistorico(tx, ctx, "Lead", lead.id, "criado via PDV", null, emp.nome);

    // 4. Gira a fila do plantão se usou corretor do plantão
    if (plantaoUsadoId) {
      const ativos = await tx.plantao.findMany({
        where: { empresaId: ctx.empresaId, status: { not: "ENCERRADO" } },
        select: { posicao: true },
      });
      await tx.plantao.update({
        where: { id: plantaoUsadoId },
        data: {
          atendimentos: { increment: 1 },
          ultimoAtendimentoEm: new Date(),
          posicao: proximaPosicao(ativos),
        },
      });
    }

    if (corretorId && corretorId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: corretorId,
        titulo: "Visitante na recepção!",
        texto: `${pessoa.nome} chegou no estande (${emp.nome}).`,
        link: `${PAINEIS.CORRETOR.rota}/leads/${lead.id}`,
      });
    }

    return { leadId: lead.id, corretorNome };
  });
}
