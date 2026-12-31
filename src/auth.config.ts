import type { NextAuthConfig } from "next-auth";
import type { Perfil } from "@/generated/prisma/enums";
import { segredoAuth } from "@/lib/auth-secret";

/**
 * Configuração do Auth.js sem dependências de banco (usada também pelo proxy).
 * A sessão é JWT e carrega empresa, perfis e o perfil ativo.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  trustHost: true,
  secret: segredoAuth(),
  providers: [],
  // 3.5: registra apenas o tipo/código do erro, nunca dados pessoais da sessão/JWT nos logs.
  logger: {
    error(error) {
      const nome = error instanceof Error ? error.name : "AuthError";
      console.error("[auth]", nome);
    },
    warn(code) {
      console.warn("[auth]", code);
    },
    debug() {},
  },
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.usuarioId = user.id!;
        token.empresaId = user.empresaId;
        token.perfis = user.perfis;
        token.imobiliariaId = user.imobiliariaId;
        token.correspondenteId = user.correspondenteId;
        token.superAdmin = Boolean(user.superAdmin);
        token.versaoSessao = user.versaoSessao ?? 1;
        token.perfilAtivo = user.perfis.length === 1 ? user.perfis[0] : null;
      }
      if (trigger === "update") {
        // 3.1: somente perfilAtivo pode ser atualizado pelo cliente (versaoSessao nunca é aceita do navegador).
        if (session?.perfilAtivo) {
          const pedido = session.perfilAtivo as Perfil;
          const perfis = token.perfis ?? [];
          if (perfis.includes(pedido) || Boolean(token.superAdmin)) token.perfilAtivo = pedido;
        }
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.usuarioId;
      session.user.empresaId = token.empresaId;
      session.user.perfis = token.perfis;
      session.user.perfilAtivo = token.perfilAtivo;
      session.user.imobiliariaId = token.imobiliariaId;
      session.user.correspondenteId = token.correspondenteId;
      session.user.superAdmin = Boolean(token.superAdmin);
      session.user.versaoSessao = token.versaoSessao;
      return session;
    },
  },
} satisfies NextAuthConfig;
