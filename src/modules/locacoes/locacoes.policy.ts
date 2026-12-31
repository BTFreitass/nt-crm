import type { Perfil, Prisma } from "@/generated/prisma/client";
import type { Contexto } from "@/lib/scope";
import { ErroNegocio } from "@/lib/erro-negocio";

/** Painéis que têm a tela de Locações. Cliente, PDV e correspondente não mexem em contratos de aluguel. */
export const PERFIS_LOCACAO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR"];
/** Reajuste muda o valor cobrado do inquilino: só a liderança aplica. */
export const PERFIS_REAJUSTE_LOCACAO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA"];

/** Escopo de visualização/edição de locações: CORRETOR vê apenas contratos sob sua responsabilidade (SEG-30). */
export function escopoLocacao(ctx: Contexto): Prisma.ContratoLocacaoWhereInput {
  if (ctx.superAdmin || ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.perfil === "IMOBILIARIA") {
    return { empresaId: ctx.empresaId };
  }
  if (ctx.perfil === "CORRETOR") {
    return { empresaId: ctx.empresaId, corretorId: ctx.usuarioId };
  }
  return { empresaId: ctx.empresaId, id: "__sem_acesso__" };
}

export const VALORES_LOCACAO = {
  status: ["ATIVO", "ENCERRADO"],
  vistoriaEntrada: ["PENDENTE", "REALIZADA"],
  vistoriaSaida: ["NAO_APLICAVEL", "PENDENTE", "REALIZADA"],
} as const;

export type CampoStatusLocacao = keyof typeof VALORES_LOCACAO;

export function exigirPerfilLocacao(perfil: Perfil, acao: "usar" | "reajustar" = "usar") {
  const permitidos = acao === "reajustar" ? PERFIS_REAJUSTE_LOCACAO : PERFIS_LOCACAO;
  if (!permitidos.includes(perfil)) throw new ErroNegocio("Seu perfil não tem permissão para esta ação em locações.");
}

export function validarStatusLocacao(campo: string, valor: string): asserts campo is CampoStatusLocacao {
  const permitidos = (VALORES_LOCACAO as Record<string, readonly string[]>)[campo];
  if (!permitidos) throw new ErroNegocio("Campo inválido.");
  if (!permitidos.includes(valor)) throw new ErroNegocio("Valor inválido para este campo.");
}

/** Reajuste aceito entre -50% e +100% (evita valor zerado/negativo por engano de digitação). */
export function validarPercentualReajuste(percentual: number) {
  if (!Number.isFinite(percentual) || percentual < -50 || percentual > 100) {
    throw new ErroNegocio("Informe um percentual de reajuste entre -50% e 100%.");
  }
}
