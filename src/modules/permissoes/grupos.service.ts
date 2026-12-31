import "server-only";
import { z } from "zod";
import { prisma, type Tx } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { ErroNegocio } from "@/lib/result";
import {
  filtrarPermissoesPermitidas,
  permissoesDisponiveisParaEscopo,
  usuarioTemPermissao,
  type EscopoGrupo,
} from "./permissoes.catalogo";

export const salvarGrupoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(2, "Informe o nome do grupo").max(80),
  descricao: z.string().max(300).optional(),
  permissoes: z.array(z.string()).min(1, "Selecione pelo menos uma permissão"),
  membrosIds: z.array(z.string()).default([]),
});

function resolverEscopoGrupo(ctx: Contexto): {
  escopoPerfil: EscopoGrupo;
  imobiliariaId: string | null;
  correspondenteId: string | null;
} | null {
  if (ctx.perfil === "GESTOR") {
    return { escopoPerfil: "GESTOR", imobiliariaId: null, correspondenteId: null };
  }
  if (ctx.perfil === "IMOBILIARIA" && ctx.imobiliariaId) {
    return { escopoPerfil: "IMOBILIARIA", imobiliariaId: ctx.imobiliariaId, correspondenteId: null };
  }
  if (ctx.perfil === "CORRESPONDENTE" && ctx.correspondenteId) {
    return { escopoPerfil: "CORRESPONDENTE", imobiliariaId: null, correspondenteId: ctx.correspondenteId };
  }
  return null;
}

function whereGruposDoEscopo(ctx: Contexto) {
  const escopo = resolverEscopoGrupo(ctx);
  if (!escopo) return null;
  if (escopo.escopoPerfil === "GESTOR") {
    return { empresaId: ctx.empresaId };
  }
  if (escopo.escopoPerfil === "IMOBILIARIA") {
    return { empresaId: ctx.empresaId, escopoPerfil: "IMOBILIARIA" as const, imobiliariaId: escopo.imobiliariaId };
  }
  return {
    empresaId: ctx.empresaId,
    escopoPerfil: "CORRESPONDENTE" as const,
    correspondenteId: escopo.correspondenteId,
  };
}

function whereUsuariosDoEscopo(ctx: Contexto) {
  const escopo = resolverEscopoGrupo(ctx);
  if (!escopo) return null;
  if (escopo.escopoPerfil === "GESTOR") {
    return { empresaId: ctx.empresaId, ativo: true };
  }
  if (escopo.escopoPerfil === "IMOBILIARIA") {
    return { empresaId: ctx.empresaId, ativo: true, imobiliariaId: escopo.imobiliariaId };
  }
  return { empresaId: ctx.empresaId, ativo: true, correspondenteId: escopo.correspondenteId };
}

export async function listarGruposEMembros(ctx: Contexto) {
  const escopo = resolverEscopoGrupo(ctx);
  const whereGrupos = whereGruposDoEscopo(ctx);
  const whereUsuarios = whereUsuariosDoEscopo(ctx);
  if (!escopo || !whereGrupos || !whereUsuarios) {
    return {
      escopo: "GESTOR" as EscopoGrupo,
      catalogo: permissoesDisponiveisParaEscopo("GESTOR"),
      grupos: [],
      usuarios: [],
    };
  }

  const [grupos, usuarios] = await Promise.all([
    prisma.grupoPermissao.findMany({
      where: whereGrupos,
      include: {
        imobiliaria: { select: { nomeFantasia: true } },
        correspondente: { select: { razaoSocial: true } },
        membros: {
          include: {
            usuario: { select: { id: true, nome: true, email: true } },
          },
        },
      },
      orderBy: [{ criadoEm: "desc" }],
    }),
    prisma.usuario.findMany({
      where: whereUsuarios,
      select: {
        id: true,
        nome: true,
        email: true,
        perfis: { select: { perfil: true } },
      },
      orderBy: { nome: "asc" },
    }),
  ]);

  return {
    escopo: escopo.escopoPerfil,
    catalogo: permissoesDisponiveisParaEscopo(escopo.escopoPerfil),
    grupos: grupos.map((g) => ({
      id: g.id,
      nome: g.nome,
      descricao: g.descricao,
      escopoPerfil: g.escopoPerfil,
      origemLabel: g.imobiliaria?.nomeFantasia ?? g.correspondente?.razaoSocial ?? "Empresa (Gestor)",
      permissoes: g.permissoes,
      ativo: g.ativo,
      membros: g.membros.map((m) => m.usuario),
    })),
    usuarios: usuarios.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfis: u.perfis.map((p) => p.perfil),
    })),
  };
}

export async function salvarGrupoPermissao(ctx: Contexto, raw: z.input<typeof salvarGrupoSchema>) {
  const escopo = resolverEscopoGrupo(ctx);
  const whereGrupos = whereGruposDoEscopo(ctx);
  const whereUsuarios = whereUsuariosDoEscopo(ctx);
  if (!escopo || !whereGrupos || !whereUsuarios) {
    return { ok: false as const, erro: "Seu perfil não tem permissão para gerenciar grupos." };
  }

  // Etapa 2.8: exige permissão "equipe.gerenciar" para usuários sujeitos a grupos personalizados
  try {
    await exigirPermissaoGrupo(ctx, "equipe.gerenciar");
  } catch (e) {
    return { ok: false as const, erro: e instanceof ErroNegocio ? e.message : "Sem permissão para gerenciar grupos." };
  }

  const parsed = salvarGrupoSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const permissoesValidas = filtrarPermissoesPermitidas(escopo.escopoPerfil, parsed.data.permissoes);
  if (permissoesValidas.length === 0) {
    return { ok: false as const, erro: "Selecione ao menos uma permissão válida para o seu escopo." };
  }

  // Etapa 2.8: quem não é GESTOR/superAdmin não pode alterar os próprios grupos nem conceder permissão que não possui
  const ehGestorPleno = Boolean(ctx.superAdmin) || ctx.perfil === "GESTOR";
  if (!ehGestorPleno) {
    if (parsed.data.membrosIds.includes(ctx.usuarioId)) {
      return { ok: false as const, erro: "Você não pode incluir a si mesmo ou alterar seus próprios grupos de permissão." };
    }
    const propriosVinculos = await prisma.usuarioGrupoPermissao.findMany({
      where: { usuarioId: ctx.usuarioId, grupo: { empresaId: ctx.empresaId, ativo: true } },
      select: { grupoId: true, grupo: { select: { permissoes: true } } },
    });
    if (parsed.data.id && propriosVinculos.some((v) => v.grupoId === parsed.data.id)) {
      return { ok: false as const, erro: "Você não pode alterar um grupo do qual faz parte." };
    }
    if (propriosVinculos.length > 0) {
      const minhasPermissoes = new Set<string>();
      for (const v of propriosVinculos) {
        for (const p of v.grupo.permissoes) minhasPermissoes.add(p);
      }
      const proibidas = permissoesValidas.filter((p) => !minhasPermissoes.has(p));
      if (proibidas.length > 0) {
        return { ok: false as const, erro: "Você não pode conceder permissões que não possui." };
      }
    }
  }

  // Garante que todos os membros informados pertencem à empresa e ao escopo do criador
  const usuariosValidos =
    parsed.data.membrosIds.length > 0
      ? await prisma.usuario.findMany({
          where: { ...whereUsuarios, id: { in: parsed.data.membrosIds } },
          select: { id: true },
        })
      : [];
  const idsFinais = usuariosValidos.map((u) => u.id);

  if (parsed.data.id) {
    const existente = await prisma.grupoPermissao.findFirst({
      where: { ...whereGrupos, id: parsed.data.id },
      select: { id: true },
    });
    if (!existente) {
      return { ok: false as const, erro: "Grupo não encontrado no seu escopo." };
    }

    await prisma.$transaction([
      prisma.grupoPermissao.update({
        where: { id: existente.id },
        data: {
          nome: parsed.data.nome.trim(),
          descricao: parsed.data.descricao?.trim() || null,
          permissoes: permissoesValidas,
        },
      }),
      prisma.usuarioGrupoPermissao.deleteMany({ where: { grupoId: existente.id } }),
      ...(idsFinais.length > 0
        ? [
            prisma.usuarioGrupoPermissao.createMany({
              data: idsFinais.map((usuarioId) => ({ usuarioId, grupoId: existente.id })),
            }),
          ]
        : []),
    ]);

    return { ok: true as const, id: existente.id };
  }

  const criado = await prisma.grupoPermissao.create({
    data: {
      empresaId: ctx.empresaId,
      escopoPerfil: escopo.escopoPerfil,
      imobiliariaId: escopo.imobiliariaId,
      correspondenteId: escopo.correspondenteId,
      nome: parsed.data.nome.trim(),
      descricao: parsed.data.descricao?.trim() || null,
      permissoes: permissoesValidas,
      membros:
        idsFinais.length > 0
          ? { create: idsFinais.map((usuarioId) => ({ usuarioId })) }
          : undefined,
    },
    select: { id: true },
  });

  return { ok: true as const, id: criado.id };
}

export async function excluirGrupoPermissao(ctx: Contexto, grupoId: string) {
  const whereGrupos = whereGruposDoEscopo(ctx);
  if (!whereGrupos) {
    return { ok: false as const, erro: "Sem permissão para excluir grupos." };
  }
  try {
    await exigirPermissaoGrupo(ctx, "equipe.gerenciar");
  } catch (e) {
    return { ok: false as const, erro: e instanceof ErroNegocio ? e.message : "Sem permissão para excluir grupos." };
  }
  const existente = await prisma.grupoPermissao.findFirst({
    where: { ...whereGrupos, id: grupoId },
    select: { id: true, membros: { select: { usuarioId: true } } },
  });
  if (!existente) {
    return { ok: false as const, erro: "Grupo não encontrado." };
  }
  if (!ctx.superAdmin && ctx.perfil !== "GESTOR" && existente.membros.some((m) => m.usuarioId === ctx.usuarioId)) {
    return { ok: false as const, erro: "Você não pode excluir um grupo do qual faz parte." };
  }
  await prisma.grupoPermissao.delete({ where: { id: existente.id } });
  return { ok: true as const };
}

/** Retorna a união de todas as permissões de grupos ativos aos quais o usuário pertence. */
export async function obterPermissoesUsuario(usuarioId: string): Promise<Set<string>> {
  const vinculos = await prisma.usuarioGrupoPermissao.findMany({
    where: { usuarioId, grupo: { ativo: true } },
    select: { grupo: { select: { permissoes: true } } },
  });
  const set = new Set<string>();
  for (const v of vinculos) {
    for (const p of v.grupo.permissoes) set.add(p);
  }
  return set;
}

/**
 * Aplica permissões de Grupo de Permissão de verdade no servidor (FUN-03 / SEG-17).
 * - Super-Admin e Gestor mantêm acesso irrestrito.
 * - Usuários sem nenhum grupo personalizado atribuído preservam as permissões padrão do perfil.
 * - Usuários atribuídos a 1+ grupos ativos só podem executar ações autorizadas por seus grupos.
 */
export async function exigirPermissaoGrupo(
  ctx: Contexto,
  chave: string,
  db: Tx | typeof prisma = prisma,
): Promise<void> {
  if (ctx.superAdmin || ctx.perfil === "GESTOR") return;
  const vinculos = await db.usuarioGrupoPermissao.findMany({
    where: { usuarioId: ctx.usuarioId, grupo: { empresaId: ctx.empresaId, ativo: true } },
    select: { grupo: { select: { permissoes: true } } },
  });
  if (vinculos.length === 0) return;
  const permissoes = new Set<string>();
  for (const v of vinculos) {
    for (const p of v.grupo.permissoes) permissoes.add(p);
  }
  if (!usuarioTemPermissao(permissoes, chave)) {
    throw new ErroNegocio("Seu grupo de permissão não autoriza esta ação. Fale com o Gestor.");
  }
}
