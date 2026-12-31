import type { Contexto } from "@/lib/scope";

export const podeReservar = (ctx: Contexto) => ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR"].includes(ctx.perfil);
export const podeAprovarReserva = (ctx: Contexto) => ctx.perfil === "GESTOR";
export const podeEscolherCorretor = (ctx: Contexto) =>
  ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.perfil === "IMOBILIARIA";
