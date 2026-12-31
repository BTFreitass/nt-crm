import "server-only";
import { lookup } from "node:dns/promises";
import { ehIpPrivadoOuLoopback, validarUrlWebhookExterno } from "./seguranca";

/**
 * Valida URL externa com resolução DNS (previne DNS rebinding e SSRF para IPs internos/metadata).
 */
export async function validarUrlWebhookExternoComDns(
  urlRaw: string,
  env: Record<string, string | undefined> = process.env,
): Promise<{ ok: true; url: URL } | { ok: false; erro: string }> {
  const basico = validarUrlWebhookExterno(urlRaw, env);
  if (!basico.ok) return basico;

  const host = basico.url.hostname;
  try {
    const registros = await lookup(host, { all: true });
    if (registros.length === 0) {
      return { ok: false, erro: "Não foi possível resolver o endereço da integração." };
    }
    for (const reg of registros) {
      if (ehIpPrivadoOuLoopback(reg.address)) {
        return {
          ok: false,
          erro: "O domínio resolve para um endereço interno ou privado bloqueado por segurança.",
        };
      }
    }
    return basico;
  } catch {
    // Em ambiente de teste sem DNS externo, mantém a validação sintática já executada
    if (env.NODE_ENV === "test") return basico;
    return { ok: false, erro: "Não foi possível validar o DNS do endereço informado." };
  }
}

/** Executa fetch externo bloqueando redirecionamentos (evita bypass de SSRF via 302 -> 169.254.169.254). */
export async function fetchExternoSeguro(
  url: string | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      redirect: "error",
      signal: init.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
