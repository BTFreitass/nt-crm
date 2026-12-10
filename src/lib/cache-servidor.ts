import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Executa uma consulta com cache de curta duração no servidor (Next.js Data Cache),
 * invalidável por tag. Em ambiente de testes (Vitest), executa direto sem cache.
 */
export async function comCacheServidor<T>(
  chaves: string[],
  tags: string[],
  revalidateSegundos: number,
  fn: () => Promise<T>,
): Promise<T> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return fn();
  }
  try {
    return await unstable_cache(fn, chaves, { revalidate: revalidateSegundos, tags })();
  } catch {
    return fn();
  }
}

/** Invalida uma tag do cache de servidor sem falhar em ambiente de testes. */
export function invalidarTagServidor(tag: string) {
  if (process.env.VITEST || process.env.NODE_ENV === "test") return;
  try {
    revalidateTag(tag, "max");
  } catch {
    // ignora fora de contexto de requisição Next
  }
}
