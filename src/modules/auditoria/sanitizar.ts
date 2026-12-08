/** Funções puras de sanitização e formatação para Logs & Auditoria. */

const CHAVES_SENSIVEIS = /(senha|password|token|secret|authorization|apikey|api_key|cookie|totp)/gi;

/** Remove/mascara possíveis segredos ou senhas antes de gravar em log. */
export function sanitizarTextoLog(texto: string | null | undefined, maxLen = 2000): string | null {
  if (!texto) return null;
  const limpo = texto
    .replace(
      /("(?:senha|password|token|secret|authorization|apikey|api_key|totp[^"]*)"\s*:\s*)"[^"]*"/gi,
      '$1"[OCULTO]"',
    )
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[OCULTO]")
    .replace(new RegExp(`(${CHAVES_SENSIVEIS.source}\\s*=\\s*)[^&\\s,;]+`, "gi"), "$1[OCULTO]");
  return limpo.length > maxLen ? `${limpo.slice(0, maxLen)}…` : limpo;
}

/** Resume o User-Agent para leitura humana rápida (ex.: "Chrome · Windows" ou "Safari · iPhone"). */
export function resumirUserAgent(ua: string | null | undefined): string {
  if (!ua) return "—";
  const nav = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
      ? "Chrome"
      : /Firefox\//i.test(ua)
        ? "Firefox"
        : /Safari\//i.test(ua)
          ? "Safari"
          : "Navegador";
  const so = /iPhone|iPad/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Dispositivo";
  return `${nav} · ${so}`;
}

/** Escapa uma célula CSV (separador ;) prevenindo fórmula injection no Excel. */
export function escaparCsv(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = String(v).replace(/\r?\n/g, " ");
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  if (s.includes(";") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
