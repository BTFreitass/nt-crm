import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIXO = "enc:v1:";

function derivarChave(): Buffer | null {
  const bruto =
    process.env.APP_ENCRYPTION_KEY?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    "";
  if (!bruto) return null;
  return createHash("sha256").update(bruto).digest();
}

/**
 * Criptografa um segredo em repouso (AES-256-GCM) com prefixo versionado `enc:v1:`.
 * Idempotente: valores já criptografados são devolvidos sem recriptografar.
 */
export function criptografarSegredo(valor: string): string {
  if (!valor) return valor;
  if (valor.startsWith(PREFIXO)) return valor;
  const chave = derivarChave();
  if (!chave) return valor;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chave, iv);
  const enc = Buffer.concat([cipher.update(valor, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIXO}${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

/**
 * Descriptografa um segredo salvo com `enc:v1:`.
 * Retrocompatível: valores legados em texto claro (sem o prefixo) continuam legíveis até a próxima gravação.
 */
export function descriptografarSegredo(valor: string | null | undefined): string | null {
  if (!valor) return null;
  if (!valor.startsWith(PREFIXO)) return valor;
  const chave = derivarChave();
  if (!chave) return null;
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

export function ehSegredoCriptografado(valor: string | null | undefined): boolean {
  return Boolean(valor && valor.startsWith(PREFIXO));
}
