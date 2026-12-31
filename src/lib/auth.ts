import "server-only";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import type { Perfil } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { extrairIpHeaders, verificarRateLimitPersistente } from "@/lib/protecao-ip";
import { verificarCredenciais } from "@/modules/auth/auth.service";
import { PAINEIS } from "@/lib/paineis";
import type { Contexto } from "@/lib/scope";

const credenciaisSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(1),
  codigoTotp: z.string().optional(),
});

const nextAuth = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, senha: {}, codigoTotp: {} },
      async authorize(raw) {
        const parsed = credenciaisSchema.safeParse(raw);
        if (!parsed.success) return null;
        if (process.env.NODE_ENV !== "test") {
          const ip = await extrairIpHeaders();
          const rl = await verificarRateLimitPersistente(`auth_authorize:${ip}:${parsed.data.email.trim().toLowerCase()}`, ip, {
            limite: 20,
            janelaMs: 5 * 60_000,
            strikesParaBloqueio: 3,
            bloqueioMs: 15 * 60_000,
          });
          if (!rl.permitido) return null;
        }
        const u = await verificarCredenciais(parsed.data.email, parsed.data.senha, parsed.data.codigoTotp, {
          consumirCodigoRecuperacao: true,
        });
        if (!u || u.exigeTotp || u.bloqueado) return null;
        return {
          id: u.id,
          name: u.nome,
          email: u.email,
          empresaId: u.empresaId,
          perfis: u.perfis,
          imobiliariaId: u.imobiliariaId,
          correspondenteId: u.correspondenteId,
          superAdmin: u.superAdmin,
          versaoSessao: u.versaoSessao,
        };
      },
    }),
  ],
});

export const { handlers, signIn, signOut, unstable_update } = nextAuth;

/**
 * Sessão atual (deduplicada por requisição via React cache).
 * Marca a renderização como dinâmica antes de tocar no Auth.js (exigência do Cache Components do Next 16).
 */
export const auth = cache(async () => {
  await connection();
  const session = await nextAuth.auth();
  if (!session?.user?.id) return session;
  // A sessão é um JWT de 12h: confere a cada requisição se o usuário e a empresa continuam
  // ativos, valida versaoSessao (revogação imediata ao trocar senha, perfil ou sair) e
  // sincroniza perfis/vínculos diretamente do banco (SEG-03).
  const estado = await estadoDoUsuario(session.user.id);
  if (!estado || !estado.ativo || !estado.empresa.ativa) return null;
  const versaoToken = session.user.versaoSessao;
  if (typeof versaoToken === "number" ? versaoToken !== estado.versaoSessao : estado.versaoSessao > 1) {
    return null;
  }
  const perfisAtuais = estado.perfis.map((p) => p.perfil);
  session.user.perfis = perfisAtuais;
  session.user.imobiliariaId = estado.imobiliariaId;
  session.user.correspondenteId = estado.correspondenteId;
  session.user.deveTrocarSenha = estado.deveTrocarSenha;
  session.user.superAdmin = estado.superAdmin;
  session.user.versaoSessao = estado.versaoSessao;
  if (session.user.perfilAtivo && !estado.superAdmin && !perfisAtuais.includes(session.user.perfilAtivo)) {
    session.user.perfilAtivo = perfisAtuais.length === 1 ? perfisAtuais[0] : null;
  }
  return session;
});

/** Estado atual do usuário + perfis + marca da empresa no banco, deduplicado por requisição. */
const estadoDoUsuario = cache((usuarioId: string) =>
  prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: {
      ativo: true,
      deveTrocarSenha: true,
      superAdmin: true,
      versaoSessao: true,
      imobiliariaId: true,
      correspondenteId: true,
      perfis: { select: { perfil: true } },
      empresa: { select: { ativa: true, nome: true, logoUrl: true, corPrimaria: true, modulosDesativados: true, modulosDesativadosPorPerfil: true } },
    },
  }),
);

/** Retorna a identidade visual da empresa já carregada na verificação de sessão (0 queries extras). */
export async function obterMarcaEmpresaSessao(usuarioId: string) {
  const estado = await estadoDoUsuario(usuarioId);
  return estado?.empresa ?? null;
}

/** Rota da tela de troca de senha obrigatória. */
export const ROTA_TROCAR_SENHA = "/trocar-senha";

/**
 * Garante sessão com o perfil exigido e devolve o Contexto para os services.
 * Sem sessão → /login. Sem o perfil → /escolher-painel.
 * Somente usuários Super-Admin podem acessar qualquer um dos 8 painéis sem ter o perfil atribuído.
 */
export async function exigirContexto(perfil: Perfil): Promise<Contexto & { nome: string; email: string }> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const u = session.user;
  if (u.deveTrocarSenha) redirect(ROTA_TROCAR_SENHA);
  const ehSuperAdmin = Boolean(u.superAdmin);
  if (!u.perfis.includes(perfil) && !ehSuperAdmin) redirect("/escolher-painel");

  let imobiliariaId = u.imobiliariaId;
  let correspondenteId = u.correspondenteId;

  // Quando o Super-Admin visualiza o painel de Imobiliária ou Correspondente sem vínculo próprio,
  // assume a primeira imobiliária/correspondente ativa da empresa para pré-visualização real.
  if (ehSuperAdmin && perfil === "IMOBILIARIA" && !imobiliariaId) {
    const imob = await prisma.imobiliaria.findFirst({
      where: { empresaId: u.empresaId, ativa: true },
      select: { id: true },
      orderBy: { criadoEm: "asc" },
    });
    imobiliariaId = imob?.id ?? null;
  }
  if (ehSuperAdmin && perfil === "CORRESPONDENTE" && !correspondenteId) {
    const corr = await prisma.correspondente.findFirst({
      where: { empresaId: u.empresaId, ativo: true },
      select: { id: true },
      orderBy: { criadoEm: "asc" },
    });
    correspondenteId = corr?.id ?? null;
  }

  return {
    usuarioId: u.id,
    empresaId: u.empresaId,
    perfil,
    imobiliariaId,
    correspondenteId,
    superAdmin: ehSuperAdmin,
    nome: u.name,
    email: u.email,
  };
}

/** Contexto do perfil ativo (para server actions compartilhadas entre painéis). */
export async function contextoAtual(): Promise<Contexto | null> {
  const session = await auth();
  const u = session?.user;
  if (!u?.id || !u.perfilAtivo || u.deveTrocarSenha) return null;
  return {
    usuarioId: u.id,
    empresaId: u.empresaId,
    perfil: u.perfilAtivo,
    imobiliariaId: u.imobiliariaId,
    correspondenteId: u.correspondenteId,
    superAdmin: Boolean(u.superAdmin),
  };
}

export function rotaDoPerfil(perfil: Perfil) {
  return PAINEIS[perfil].rota;
}
