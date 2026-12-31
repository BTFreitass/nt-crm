import type { Perfil } from "@/generated/prisma/enums";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    empresaId: string;
    perfis: Perfil[];
    imobiliariaId: string | null;
    correspondenteId: string | null;
    superAdmin?: boolean;
    versaoSessao?: number;
  }
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      empresaId: string;
      perfis: Perfil[];
      perfilAtivo: Perfil | null;
      imobiliariaId: string | null;
      correspondenteId: string | null;
      superAdmin?: boolean;
      versaoSessao?: number;
      /** Preenchido por auth() a partir do banco (não vai no JWT). */
      deveTrocarSenha?: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    usuarioId: string;
    empresaId: string;
    perfis: Perfil[];
    perfilAtivo: Perfil | null;
    imobiliariaId: string | null;
    correspondenteId: string | null;
    superAdmin?: boolean;
    versaoSessao?: number;
  }
}
