import "server-only";
import { prisma, type Tx } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";

type Valor = string | number | boolean | Date | null | undefined | { toString(): string };

const CAMPOS_CPF = new Set(["cpf", "cpfconjuge"]);
const CAMPOS_OCULTOS = new Set([
  "rg",
  "rendafamiliar",
  "rendacomprovada",
  "senha",
  "senhahash",
  "totpsecret",
  "apitoken",
]);

function sanitizarParaHistorico(campo: string, bruto: string | null): string | null {
  if (bruto === null) return null;
  const chave = campo.toLowerCase().replace(/[^a-z]/g, "");
  if (CAMPOS_CPF.has(chave)) {
    const d = bruto.replace(/\D/g, "");
    if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
    return "[CPF oculto]";
  }
  if (CAMPOS_OCULTOS.has(chave)) {
    return "[dado sensível oculto]";
  }
  return bruto;
}

function texto(v: Valor): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

/** Grava uma linha de histórico (use dentro da mesma transação da mudança). */
export async function registrarHistorico(
  tx: Tx,
  ctx: Pick<Contexto, "empresaId" | "usuarioId">,
  entidade: string,
  entidadeId: string,
  campo: string,
  antes: Valor,
  depois: Valor,
) {
  await tx.historico.create({
    data: {
      empresaId: ctx.empresaId,
      entidade,
      entidadeId,
      campo,
      antes: sanitizarParaHistorico(campo, texto(antes)),
      depois: sanitizarParaHistorico(campo, texto(depois)),
      usuarioId: ctx.usuarioId,
    },
  });
}

/** Compara dois objetos e grava uma linha por campo alterado. */
export async function registrarDiferencas(
  tx: Tx,
  ctx: Pick<Contexto, "empresaId" | "usuarioId">,
  entidade: string,
  entidadeId: string,
  antes: object,
  depois: object,
) {
  const a0 = antes as Record<string, Valor>;
  const d0 = depois as Record<string, Valor>;
  for (const campo of Object.keys(d0)) {
    const a = texto(a0[campo]);
    const d = texto(d0[campo]);
    if (a !== d) await registrarHistorico(tx, ctx, entidade, entidadeId, campo, a, d);
  }
}

export async function listarHistorico(ctx: Contexto, entidade: string, entidadeId: string) {
  return prisma.historico.findMany({
    where: { empresaId: ctx.empresaId, entidade, entidadeId },
    include: { usuario: { select: { nome: true } } },
    orderBy: { criadoEm: "desc" },
    take: 200,
  });
}

/**
 * 7.2: Retorna a data da última mudança de situação (`campo = "situacao"`) por registro
 * em uma única consulta agrupada (para calcular "dias parado na etapa" no Kanban).
 */
export async function ultimasMudancasSituacao(
  empresaId: string,
  entidade: string,
  entidadeIds: string[],
): Promise<Map<string, Date>> {
  const mapa = new Map<string, Date>();
  if (entidadeIds.length === 0) return mapa;
  const linhas = await prisma.historico.groupBy({
    by: ["entidadeId"],
    where: {
      empresaId,
      entidade,
      entidadeId: { in: entidadeIds },
      campo: "situacao",
    },
    _max: { criadoEm: true },
  });
  for (const l of linhas) {
    if (l._max.criadoEm) mapa.set(l.entidadeId, l._max.criadoEm);
  }
  return mapa;
}
