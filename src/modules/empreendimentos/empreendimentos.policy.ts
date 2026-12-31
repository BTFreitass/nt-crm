import type { Contexto } from "@/lib/scope";

export const podeGerenciarEmpreendimentos = (ctx: Contexto) => ctx.perfil === "GESTOR";
