/**
 * Helpers puros de sanitização e defesa (XSS, SSRF, URL injection e CSV injection).
 */

export function escaparHtml(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Permite apenas URLs http(s) ou caminhos relativos iniciados por "/" (bloqueia javascript:, data:, vbscript:). */
export function urlExternaSegura(urlRaw: string | null | undefined): string | null {
  if (!urlRaw) return null;
  const limpo = urlRaw.trim();
  if (!limpo) return null;
  if (limpo.startsWith("/") && !limpo.startsWith("//")) return limpo;
  try {
    const u = new URL(limpo);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
    return null;
  } catch {
    return null;
  }
}

/** Permite apenas data URLs de imagem raster em base64 (bloqueia SVG e outros esquemas). */
export function dataUrlImagemSegura(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const limpo = raw.trim();
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(limpo)) {
    return limpo;
  }
  return null;
}

export function corHexSegura(raw: string | null | undefined, padrao = "#e3261c"): string {
  if (!raw) return padrao;
  const limpo = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(limpo) ? limpo : padrao;
}

export function ehIpPrivadoOuLoopback(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "").replace(/^::ffff:/, "");
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "::" ||
    h.startsWith("fe80:") ||
    h.startsWith("fc") ||
    h.startsWith("fd")
  ) {
    return true;
  }
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/** Valida URL externa para webhooks/APIs (ex.: Evolution API), prevenindo SSRF. */
export function validarUrlWebhookExterno(
  urlRaw: string,
  env: Record<string, string | undefined> = process.env,
): { ok: true; url: URL } | { ok: false; erro: string } {
  let u: URL;
  try {
    u = new URL(urlRaw.trim());
  } catch {
    return { ok: false, erro: "URL da instância inválida." };
  }
  const emProducao = env.NODE_ENV === "production";
  if (emProducao && u.protocol !== "https:") {
    return { ok: false, erro: "Em produção, a URL da integração precisa usar HTTPS." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { ok: false, erro: "Protocolo inválido. Use https://." };
  }
  if (ehIpPrivadoOuLoopback(u.hostname)) {
    return { ok: false, erro: "Endereço interno ou localhost não é permitido por segurança." };
  }
  return { ok: true, url: u };
}

/** Escapa uma célula CSV e neutraliza fórmulas (=, +, -, @) contra CSV Injection. */
export function csvCelulaSegura(v: unknown): string {
  if (v === null || v === undefined) return '""';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(?:[.,]\d+)?$/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}
