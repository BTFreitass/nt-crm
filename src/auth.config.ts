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
        if (session?.perfilAtivo) {
          const pedido = session.perfilAtivo as Perfil;
          const perfis = token.perfis ?? [];
          if (perfis.includes(pedido) || Boolean(token.superAdmin)) token.perfilAtivo = pedido;
        }
        if (typeof session?.versaoSessao === "number") {
          token.versaoSessao = session.versaoSessao;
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
