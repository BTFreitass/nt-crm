import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIXO = "enc:v1:";

type OrigemChave = "APP_ENCRYPTION_KEY" | "AUTH_SECRET" | "NEXTAUTH_SECRET";

function chavesDisponiveis(): { origem: OrigemChave; chave: Buffer }[] {
  const candidatas: [OrigemChave, string | undefined][] = [
    ["APP_ENCRYPTION_KEY", process.env.APP_ENCRYPTION_KEY],
    ["AUTH_SECRET", process.env.AUTH_SECRET],
    ["NEXTAUTH_SECRET", process.env.NEXTAUTH_SECRET],
  ];
  const vistas = new Set<string>();
  const lista: { origem: OrigemChave; chave: Buffer }[] = [];
  for (const [origem, bruto] of candidatas) {
    const valor = bruto?.trim();
    if (!valor || vistas.has(valor)) continue;
    vistas.add(valor);
    lista.push({ origem, chave: createHash("sha256").update(valor).digest() });
  }
  return lista;
}

function tentarDescriptografarComChave(valor: string, chave: Buffer): string | null {
  const partes = valor.slice(PREFIXO.length).split(":");
  if (partes.length !== 3) return null;
  try {
    const [ivHex, tagHex, encHex] = partes;
    const decipher = createDecipheriv("aes-256-gcm", chave, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Criptografa um segredo em repouso (AES-256-GCM) com prefixo versionado `enc:v1:`.
 * - Usa `APP_ENCRYPTION_KEY` como chave principal (com fallback para `AUTH_SECRET` / `NEXTAUTH_SECRET`).
 * - Em produção, falha com erro claro caso nenhuma chave esteja configurada (nunca grava texto puro silenciosamente).
 * - Por padrão é idempotente: valores já criptografados são devolvidos sem recriptografar, salvo se `forcarRecriptografia: true`.
 */
export function criptografarSegredo(valor: string, opts?: { forcarRecriptografia?: boolean }): string {
  if (!valor) return valor;
  const jaCifrado = valor.startsWith(PREFIXO);
  if (jaCifrado && !opts?.forcarRecriptografia) return valor;

  const chaves = chavesDisponiveis();
  const principal = chaves[0];
  if (!principal) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Nenhuma chave de criptografia configurada (defina APP_ENCRYPTION_KEY ou AUTH_SECRET em produção).");
    }
    return valor;
  }

  const textoClaro = jaCifrado ? descriptografarSegredo(valor) : valor;
  if (textoClaro === null) {
    throw new Error("Não foi possível descriptografar o segredo atual para recriptografia.");
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", principal.chave, iv);
  const enc = Buffer.concat([cipher.update(textoClaro, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIXO}${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

/**
 * Descriptografa um segredo salvo com `enc:v1:`.
 * - Tenta `APP_ENCRYPTION_KEY` primeiro e depois `AUTH_SECRET` / `NEXTAUTH_SECRET`, mantendo leitura
 *   de segredos antigos (2FA, tokens de integração) ao introduzir `APP_ENCRYPTION_KEY`.
 * - Retrocompatível: valores legados em texto claro (sem o prefixo) continuam legíveis até recriptografia.
 */
export function descriptografarSegredo(valor: string | null | undefined): string | null {
  if (!valor) return null;
  if (!valor.startsWith(PREFIXO)) return valor;
  const chaves = chavesDisponiveis();
  for (const item of chaves) {
    const dec = tentarDescriptografarComChave(valor, item.chave);
    if (dec !== null) return dec;
  }
  return null;
}

/** Informa se o segredo está em texto claro ou cifrado com chave secundária (precisa recriptografar com a chave principal). */
export function precisaRecriptografarSegredo(valor: string | null | undefined): boolean {
  if (!valor) return false;
  if (!valor.startsWith(PREFIXO)) return true;
  const principal = chavesDisponiveis()[0];
  if (!principal) return false;
  return tentarDescriptografarComChave(valor, principal.chave) === null;
}

export function ehSegredoCriptografado(valor: string | null | undefined): boolean {
  return Boolean(valor && valor.startsWith(PREFIXO));
}
