import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoUsuario, type Contexto } from "@/lib/scope";
import { registrarDiferencas, registrarHistorico } from "@/modules/historico/historico.service";
import { exigirSenhaNaoProibida, gerarSenhaAleatoria } from "@/modules/auth/senhas.regras";
import { exigirLimitePlano } from "@/modules/saas/planos.service";
import { trocarSenhaSchema, usuarioSchema } from "./usuarios.schema";

export const podeGerenciarUsuarios = (ctx: Contexto) =>
  ctx.perfil === "GESTOR" ||
  ctx.perfil === "COORDENADOR" ||
  ctx.perfil === "IMOBILIARIA" ||
  ctx.perfil === "CORRESPONDENTE";

export async function listarUsuarios(ctx: Contexto) {
  if (!podeGerenciarUsuarios(ctx)) throw new ErroNegocio("Sem permissão.");
  return prisma.usuario.findMany({
    where: escopoUsuario(ctx),
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      creci: true,
      ativo: true,
      imobiliariaId: true,
      correspondenteId: true,
      imobiliaria: { select: { nomeFantasia: true } },
      perfis: { select: { perfil: true } },
      _count: { select: { leadsResponsavel: true } },
    },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });
}

export async function opcoesCadastroUsuario(ctx: Contexto) {
  const [imobiliarias, correspondentes] = await Promise.all([
    prisma.imobiliaria.findMany({
      where: ctx.perfil === "GESTOR" ? { empresaId: ctx.empresaId } : { empresaId: ctx.empresaId, id: ctx.imobiliariaId ?? "__sem__" },
      select: { id: true, nomeFantasia: true },
      orderBy: { nomeFantasia: "asc" },
    }),
    ctx.perfil === "GESTOR"
      ? prisma.correspondente.findMany({ where: { empresaId: ctx.empresaId }, select: { id: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } })
      : ctx.perfil === "CORRESPONDENTE"
        ? prisma.correspondente.findMany({
            where: { empresaId: ctx.empresaId, id: ctx.correspondenteId ?? "__sem__" },
            select: { id: true, razaoSocial: true },
            orderBy: { razaoSocial: "asc" },
          })
        : Promise.resolve([]),
  ]);
  return { imobiliarias, correspondentes };
}

/** Cria ou edita usuário, retornando o ID e, quando gerada automaticamente, a senha aleatória individual. */
export async function salvarUsuarioComSenha(
  ctx: Contexto,
  id: string | null,
  dados: unknown,
): Promise<{ id: string; senhaGerada?: string }> {
  if (!podeGerenciarUsuarios(ctx)) throw new ErroNegocio("Sem permissão para cadastrar usuários.");
  const d = usuarioSchema.parse(dados);

  if (ctx.perfil === "IMOBILIARIA" || ctx.perfil === "COORDENADOR") {
    if (d.perfis.some((p) => p !== "CORRETOR")) throw new ErroNegocio("Seu perfil cadastra apenas corretores.");
    // 5.8: Coordenador da matriz (imobiliariaId === null) preserva a imobiliária atual do corretor ao editar.
    if (ctx.perfil === "COORDENADOR" && !ctx.imobiliariaId && id) {
      const existente = await prisma.usuario.findFirst({
        where: { id, empresaId: ctx.empresaId },
        select: { imobiliariaId: true },
      });
      d.imobiliariaId = existente?.imobiliariaId ?? d.imobiliariaId ?? null;
    } else {
      d.imobiliariaId = ctx.imobiliariaId;
    }
    d.correspondenteId = null;
  }
  if (ctx.perfil === "CORRESPONDENTE") {
    if (!ctx.correspondenteId) throw new ErroNegocio("Seu usuário precisa estar vinculado a um correspondente.");
    if (d.perfis.some((p) => p !== "CORRESPONDENTE")) throw new ErroNegocio("O correspondente cadastra apenas membros da sua equipe (perfil Correspondente).");
    d.correspondenteId = ctx.correspondenteId;
    d.imobiliariaId = null;
  }
  if (d.imobiliariaId) {
    const ok = await prisma.imobiliaria.findFirst({ where: { id: d.imobiliariaId, empresaId: ctx.empresaId } });
    if (!ok) throw new ErroNegocio("Imobiliária inválida.");
  }
  if (d.correspondenteId) {
    const ok = await prisma.correspondente.findFirst({ where: { id: d.correspondenteId, empresaId: ctx.empresaId } });
    if (!ok) throw new ErroNegocio("Correspondente inválido.");
  }
  if (d.perfis.includes("IMOBILIARIA") && !d.imobiliariaId) throw new ErroNegocio("Usuário de imobiliária precisa estar ligado a uma imobiliária.");
  if (d.perfis.includes("CORRESPONDENTE") && !d.correspondenteId) throw new ErroNegocio("Usuário correspondente precisa estar ligado a uma empresa correspondente.");

  // 3.2: Na criação sem senha manual (ou quando solicitado reset aleatório), gera senha individual forte.
  let senhaGerada: string | undefined;
  let senhaFinal = d.senha;
  if (d.gerarSenhaAleatoria || (!id && !senhaFinal)) {
    senhaGerada = gerarSenhaAleatoria();
    senhaFinal = senhaGerada;
  }
  if (senhaFinal) {
    exigirSenhaNaoProibida(senhaFinal);
  }

  const emailEmUso = await prisma.usuario.findFirst({ where: { email: d.email, NOT: id ? { id } : undefined } });
  if (emailEmUso) throw new ErroNegocio("Este e-mail já está em uso por outro usuário.");

  const base = {
    nome: d.nome,
    email: d.email,
    telefone: d.telefone ?? null,
    creci: d.creci ?? null,
    imobiliariaId: d.imobiliariaId ?? null,
    correspondenteId: d.correspondenteId ?? null,
    ativo: d.ativo,
  };

  const usuarioId = await prisma.$transaction(async (tx) => {
    if (!id) {
      if (d.ativo) await exigirLimitePlano(ctx.empresaId, "usuarios", tx);
      const u = await tx.usuario.create({
        data: {
          ...base,
          empresaId: ctx.empresaId,
          senhaHash: await bcrypt.hash(senhaFinal!, 10),
          deveTrocarSenha: true,
          perfis: { create: d.perfis.map((perfil) => ({ perfil })) },
        },
      });
      await registrarHistorico(tx, ctx, "Usuario", u.id, "criado", null, `${u.nome} (${d.perfis.join(", ")})`);
      return u.id;
    }
    const atual = await tx.usuario.findFirst({ where: { ...escopoUsuario(ctx), id }, include: { perfis: true } });
    if (!atual) throw new ErroNegocio("Usuário não encontrado ou sem permissão.");
    // SEG-02: somente o próprio Super-Admin pode alterar sua conta; coordenador e imobiliária só editam corretores.
    if (atual.superAdmin && (!ctx.superAdmin || id !== ctx.usuarioId)) {
      throw new ErroNegocio("Somente o próprio Super-Admin pode alterar esta conta.");
    }
    if ((ctx.perfil === "IMOBILIARIA" || ctx.perfil === "COORDENADOR") && atual.perfis.some((p) => p.perfil !== "CORRETOR")) {
      throw new ErroNegocio("Você só edita corretores.");
    }
    if (ctx.perfil === "CORRESPONDENTE" && atual.perfis.some((p) => p.perfil !== "CORRESPONDENTE")) throw new ErroNegocio("Você só edita membros da equipe do correspondente.");
    if (id === ctx.usuarioId && !d.ativo) throw new ErroNegocio("Você não pode desativar a si mesmo.");
    if (id === ctx.usuarioId && ctx.perfil === "GESTOR" && !d.perfis.includes("GESTOR")) throw new ErroNegocio("Você não pode remover o seu próprio perfil de gestor.");

    const perfisAntes = atual.perfis.map((p) => p.perfil).sort().join(", ");
    const perfisDepois = [...d.perfis].sort().join(", ");
    const mudouPerfis = perfisAntes !== perfisDepois;
    const mudouVinculo = (atual.imobiliariaId ?? null) !== (base.imobiliariaId ?? null) || (atual.correspondenteId ?? null) !== (base.correspondenteId ?? null);
    const revogarSessoes = Boolean(senhaFinal) || mudouPerfis || mudouVinculo || (atual.ativo && !d.ativo);

    await registrarDiferencas(tx, ctx, "Usuario", id, { ...atual, perfis: perfisAntes }, { ...base, perfis: perfisDepois });
    const novaSenha = senhaFinal
      ? {
          senhaHash: await bcrypt.hash(senhaFinal, 10),
          // Senha definida por outra pessoa: o dono da conta troca no próximo acesso
          deveTrocarSenha: id !== ctx.usuarioId,
          falhasLogin: 0,
          bloqueadoAte: null,
        }
      : {};
    await tx.usuario.update({
      where: { id },
      data: {
        ...base,
        ...novaSenha,
        ...(revogarSessoes ? { versaoSessao: { increment: 1 } } : {}),
      },
    });
    if (senhaFinal) await registrarHistorico(tx, ctx, "Usuario", id, "senha", null, "redefinida");
    await tx.usuarioPerfil.deleteMany({ where: { usuarioId: id } });
    await tx.usuarioPerfil.createMany({ data: d.perfis.map((perfil) => ({ usuarioId: id, perfil })) });
    return id;
  });

  return { id: usuarioId, ...(senhaGerada ? { senhaGerada } : {}) };
}

/** Cria ou edita usuário. Gestor: qualquer perfil da empresa. Imobiliária: só corretores da própria imobiliária. */
export async function salvarUsuario(ctx: Contexto, id: string | null, dados: unknown) {
  const r = await salvarUsuarioComSenha(ctx, id, dados);
  return r.id;
}

/** Redefine a senha de um usuário gerando uma senha aleatória individual (Etapa 3.2). */
export async function redefinirSenhaAleatoriaUsuario(ctx: Contexto, id: string): Promise<{ senhaGerada: string }> {
  if (!podeGerenciarUsuarios(ctx)) throw new ErroNegocio("Sem permissão para redefinir senhas.");
  if (id === ctx.usuarioId) throw new ErroNegocio("Use a tela de perfil para trocar sua própria senha.");
  const atual = await prisma.usuario.findFirst({
    where: { ...escopoUsuario(ctx), id },
    include: { perfis: true },
  });
  if (!atual) throw new ErroNegocio("Usuário não encontrado ou sem permissão.");
  if (atual.superAdmin) throw new ErroNegocio("Somente o próprio Super-Admin pode alterar esta conta.");
  if ((ctx.perfil === "IMOBILIARIA" || ctx.perfil === "COORDENADOR") && atual.perfis.some((p) => p.perfil !== "CORRETOR")) {
    throw new ErroNegocio("Você só pode redefinir a senha de corretores da sua equipe.");
  }
  if (ctx.perfil === "CORRESPONDENTE" && atual.perfis.some((p) => p.perfil !== "CORRESPONDENTE")) {
    throw new ErroNegocio("Você só pode redefinir a senha de membros da equipe do correspondente.");
  }
  const senhaGerada = gerarSenhaAleatoria();
  const senhaHash = await bcrypt.hash(senhaGerada, 10);
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({
      where: { id },
      data: {
        senhaHash,
        deveTrocarSenha: true,
        falhasLogin: 0,
        bloqueadoAte: null,
        versaoSessao: { increment: 1 },
      },
    });
    await registrarHistorico(tx, ctx, "Usuario", id, "senha", null, "redefinida com senha aleatória individual");
  });
  return { senhaGerada };
}

export async function trocarSenha(ctx: Contexto, dados: unknown): Promise<{ versaoSessao: number }> {
  const d = trocarSenhaSchema.parse(dados);
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id: ctx.usuarioId } });
  if (!(await bcrypt.compare(d.atual, u.senhaHash))) throw new ErroNegocio("Senha atual incorreta.");
  if (d.nova === d.atual) throw new ErroNegocio("A nova senha precisa ser diferente da atual.");
  exigirSenhaNaoProibida(d.nova);
  return prisma.$transaction(async (tx) => {
    const atualizado = await tx.usuario.update({
      where: { id: u.id },
      data: {
        senhaHash: await bcrypt.hash(d.nova, 10),
        deveTrocarSenha: false,
        versaoSessao: { increment: 1 },
      },
      select: { versaoSessao: true },
    });
    await registrarHistorico(tx, ctx, "Usuario", u.id, "senha", null, "alterada pelo próprio usuário");
    return { versaoSessao: atualizado.versaoSessao };
  });
}

/** Ativa ou desativa um usuário diretamente (corta o acesso na hora ao desativar). */
export async function alternarAtivoUsuario(ctx: Contexto, id: string, ativo: boolean) {
  if (!podeGerenciarUsuarios(ctx)) throw new ErroNegocio("Sem permissão para gerenciar usuários.");
  if (id === ctx.usuarioId && !ativo) throw new ErroNegocio("Você não pode desativar a si mesmo.");
  const atual = await prisma.usuario.findFirst({
    where: { ...escopoUsuario(ctx), id },
    include: { perfis: true },
  });
  if (!atual) throw new ErroNegocio("Usuário não encontrado ou sem permissão.");
  if (atual.superAdmin) {
    throw new ErroNegocio("Não é possível alterar o status de uma conta Super-Admin.");
  }
  if ((ctx.perfil === "IMOBILIARIA" || ctx.perfil === "COORDENADOR") && atual.perfis.some((p) => p.perfil !== "CORRETOR")) {
    throw new ErroNegocio("Você só pode gerenciar corretores da sua equipe.");
  }
  if (ctx.perfil === "CORRESPONDENTE" && atual.perfis.some((p) => p.perfil !== "CORRESPONDENTE")) {
    throw new ErroNegocio("Você só pode gerenciar membros da equipe do correspondente.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({
      where: { id },
      data: {
        ativo,
        ...(!ativo ? { versaoSessao: { increment: 1 } } : {}),
      },
    });
    // Etapa 8.10: ao desativar o usuário, tira seu cartão público do ar imediatamente
    if (!ativo) {
      await tx.cartaoBio.updateMany({
        where: { empresaId: ctx.empresaId, usuarioId: id },
        data: { ativo: false },
      });
    }
    await registrarHistorico(tx, ctx, "Usuario", id, "ativo", String(atual.ativo), String(ativo));
  });
}

/** Exclui definitivamente um usuário sem movimentações vinculadas (somente Gestor ou Super-Admin). */
export async function excluirUsuario(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Super-Admin podem excluir usuários.");
  }
  if (id === ctx.usuarioId) throw new ErroNegocio("Você não pode excluir o próprio usuário.");
  const u = await prisma.usuario.findFirst({
    where: { id, empresaId: ctx.empresaId },
    include: {
      _count: {
        select: {
          leadsResponsavel: true,
          preCadastros: true,
          reservas: true,
          comissoes: true,
          interacoes: true,
          tarefas: true,
        },
      },
    },
  });
  if (!u) throw new ErroNegocio("Usuário não encontrado.");
  if (u.superAdmin) {
    throw new ErroNegocio("Não é possível excluir uma conta Super-Admin.");
  }
  const vinculos =
    u._count.leadsResponsavel +
    u._count.preCadastros +
    u._count.reservas +
    u._count.comissoes +
    u._count.interacoes +
    u._count.tarefas;
  if (vinculos > 0) {
    throw new ErroNegocio(
      `Não é possível excluir "${u.nome}" porque há ${vinculos} registro(s) vinculados (leads, pastas, reservas ou atividades). Use "Desativar" para cortar o acesso mantendo o histórico.`,
    );
  }
  const [docsEnviados, msgsEnviadas] = await Promise.all([
    prisma.documento.count({ where: { empresaId: ctx.empresaId, enviadoPorId: id } }),
    prisma.mensagem.count({ where: { empresaId: ctx.empresaId, autorId: id } }),
  ]);
  if (docsEnviados > 0 || msgsEnviadas > 0) {
    throw new ErroNegocio(
      `Não é possível excluir "${u.nome}" porque há documentos ou mensagens enviadas por este usuário. Use "Desativar" para cortar o acesso mantendo o histórico.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.cartaoBio.deleteMany({ where: { empresaId: ctx.empresaId, usuarioId: id } });
    await tx.historico.updateMany({ where: { usuarioId: id }, data: { usuarioId: null } });
    await tx.notificacao.deleteMany({ where: { usuarioId: id } });
    await tx.usuarioGrupoPermissao.deleteMany({ where: { usuarioId: id } });
    await tx.usuarioPerfil.deleteMany({ where: { usuarioId: id } });
    await tx.usuario.delete({ where: { id } });
    await registrarHistorico(tx, ctx, "Usuario", id, "excluido", `${u.nome} (${u.email})`, null);
  });
}
