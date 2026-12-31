"use client";

import type { Resultado } from "@/lib/result";

export const MENSAGEM_SEM_CONEXAO = "Sem conexão. Tente de novo.";

/** Identifica erros de rede / queda de internet / perda de conexão com Server Action. */
export function ehErroRede(erro: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!(erro instanceof Error)) return false;
  const msg = `${erro.name} ${erro.message}`.toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed") ||
    msg.includes("network request failed") ||
    msg.includes("unexpected response") ||
    msg.includes("err_network") ||
    msg.includes("fetch failed")
  );
}

/**
 * 7.6: Wrapper único para chamadas de Server Actions no navegador.
 * Em queda de internet ou erro de transporte, devolve `{ ok: false, erro: "Sem conexão. Tente de novo." }`
 * preservando tudo o que o usuário digitou no formulário.
 */
export async function executarAcaoSegura<T>(
  fn: () => Promise<Resultado<T>>,
): Promise<Resultado<T>> {
  try {
    return await fn();
  } catch (e) {
    if (ehErroRede(e)) {
      return { ok: false, erro: MENSAGEM_SEM_CONEXAO };
    }
    return {
      ok: false,
      erro: e instanceof Error && e.message ? e.message : "Não foi possível concluir a operação. Tente novamente.",
    };
  }
}
