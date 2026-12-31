import type { Perfil, Prisma } from "@/generated/prisma/client";
import type { Contexto } from "@/lib/scope";
import { ErroNegocio } from "@/lib/erro-negocio";

/** Painéis que têm a tela de Locações. Cliente, PDV e correspondente não mexem em contratos de aluguel. */
export const PERFIS_LOCACAO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR"];
/** Reajuste muda o valor cobrado do inquilino: só a liderança aplica. */
export const PERFIS_REAJUSTE_LOCACAO: readonly Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA"];

/**
 * Escopo de visualização/edição de locações (Etapa 2.4 / SEG-30):
 * - GESTOR / superAdmin: todos os contratos da empresa (incluindo `corretorId = null`).
 * - COORDENADOR da matriz (`!ctx.imobiliariaId`): todos os contratos da empresa.
 * - COORDENADOR de imobiliária ou IMOBILIARIA: apenas contratos cujo `corretorId` pertence aos usuários da sua imobiliária
 *   (nunca vê contratos de outra imobiliária nem contratos sem `corretorId`).
 * - CORRETOR: apenas contratos sob sua responsabilidade (`corretorId = ctx.usuarioId`).
 */
export function escopoLocacao(
  ctx: Contexto,
  usuariosDaImobiliariaIds?: readonly string[],
): Prisma.ContratoLocacaoWhereInput {
  if (ctx.superAdmin || ctx.perfil === "GESTOR") {
    return { empresaId: ctx.empresaId };
  }
  if (ctx.perfil === "COORDENADOR") {
    if (!ctx.imobiliariaId) return { empresaId: ctx.empresaId };
    const ids = Array.from(new Set([...(usuariosDaImobiliariaIds ?? []), ctx.usuarioId]));
    return { empresaId: ctx.empresaId, corretorId: { in: ids } };
  }
  if (ctx.perfil === "IMOBILIARIA") {
    if (!ctx.imobiliariaId) return { empresaId: ctx.empresaId, id: "__sem_acesso__" };
    const ids = Array.from(new Set([...(usuariosDaImobiliariaIds ?? []), ctx.usuarioId]));
    return { empresaId: ctx.empresaId, corretorId: { in: ids } };
  }
  if (ctx.perfil === "CORRETOR") {
    return { empresaId: ctx.empresaId, corretorId: ctx.usuarioId };
  }
  return { empresaId: ctx.empresaId, id: "__sem_acesso__" };
}

/**
 * Resolve o escopo de locações buscando no banco os IDs dos usuários da imobiliária quando aplicável.
 */
export async function escopoLocacaoResolvido(
  ctx: Contexto,
  db: { usuario: { findMany: (args: { where: Prisma.UsuarioWhereInput; select: { id: true } }) => Promise<Array<{ id: string }>> } },
): Promise<Prisma.ContratoLocacaoWhereInput> {
  if (
    !ctx.superAdmin &&
    (ctx.perfil === "IMOBILIARIA" || (ctx.perfil === "COORDENADOR" && Boolean(ctx.imobiliariaId))) &&
    ctx.imobiliariaId
  ) {
    const usuarios = await db.usuario.findMany({
      where: { empresaId: ctx.empresaId, imobiliariaId: ctx.imobiliariaId },
      select: { id: true },
    });
    return escopoLocacao(ctx, usuarios.map((u) => u.id));
  }
  return escopoLocacao(ctx);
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
