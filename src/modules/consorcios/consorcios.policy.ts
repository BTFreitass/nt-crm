import type { Perfil, Prisma } from "@/generated/prisma/client";
import type { Contexto } from "@/lib/scope";
import { ErroNegocio } from "@/lib/erro-negocio";
import { STATUS_CONSORCIO } from "./calculadora-consorcio";

/** Painéis que têm a tela de Consórcios. Cliente e PDV ficam de fora. */
export const PERFIS_CONSORCIO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRESPONDENTE", "CORRETOR", "CONSORCIO"];

/** Painéis que têm acesso à gestão/operação completa do módulo Consórcio Pro (templates, grupos, vitrine, simulações). */
export const PERFIS_GESTAO_CONSORCIO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "CONSORCIO"];

export function exigirPerfilConsorcio(perfil: Perfil) {
  if (!PERFIS_CONSORCIO.includes(perfil)) throw new ErroNegocio("Seu perfil não tem acesso a consórcios.");
}

export function exigirGestaoConsorcio(ctx: Pick<Contexto, "perfil" | "superAdmin">) {
  if (ctx.superAdmin) return;
  if (!PERFIS_GESTAO_CONSORCIO.includes(ctx.perfil)) {
    throw new ErroNegocio("Somente o perfil Consórcio ou Liderança podem gerenciar esta área.");
  }
}

/**
 * Cotas visíveis: CORRETOR as próprias; IMOBILIARIA as dos corretores da sua imobiliária;
 * COORDENADOR da sua imobiliária (ou todas, se for da matriz); GESTOR e CORRESPONDENTE todas da empresa.
 */
export function escopoConsorcio(ctx: Contexto): Prisma.ConsorcioCotaWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
    case "CORRESPONDENTE":
    case "CONSORCIO":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, corretor: { imobiliariaId: ctx.imobiliariaId } } : base;
    case "IMOBILIARIA":
      return { ...base, corretor: { imobiliariaId: ctx.imobiliariaId ?? "__sem_acesso__" } };
    case "CORRETOR":
      return { ...base, corretorId: ctx.usuarioId };
    default:
      return { ...base, id: "__sem_acesso__" };
  }
}

export function validarStatusConsorcio(status: string) {
  if (!STATUS_CONSORCIO.some((s) => s.codigo === status)) throw new ErroNegocio("Status de consórcio inválido.");
}
