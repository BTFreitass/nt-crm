/**
 * Utilitários de cor white-label com contraste WCAG 2.1 automático (>= 4.5:1) (VIS-07 / VIS-08).
 */

function srgbLinear(c: number): number {
  const n = c / 255;
  return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

/** Calcula luminância relativa (0 = preto, 1 = branco) de uma cor hexadecimal #RRGGBB. */
export function luminanciaRelativa(hex: string): number {
  const limpo = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(limpo)) return 0.2;
  const r = parseInt(limpo.slice(0, 2), 16);
  const g = parseInt(limpo.slice(2, 4), 16);
  const b = parseInt(limpo.slice(4, 6), 16);
  return 0.2126 * srgbLinear(r) + 0.7152 * srgbLinear(g) + 0.0722 * srgbLinear(b);
}

/**
 * Devolve `#111111` (texto escuro) para cores primárias claras (ex.: dourado Virtus `#CFA456`, amarelo)
 * e `#FFFFFF` (texto branco) para cores escuras, garantindo contraste WCAG AA >= 4.5:1.
 */
export function calcularForegroundContraste(hex: string): "#111111" | "#FFFFFF" {
  const lum = luminanciaRelativa(hex);
  const contrasteBranco = (1.0 + 0.05) / (lum + 0.05);
  const contrastePreto = (lum + 0.05) / (0.005 + 0.05);
  return contrastePreto > contrasteBranco ? "#111111" : "#FFFFFF";
}

export function estiloMarcaWhiteLabel(corPrimaria?: string | null): React.CSSProperties | undefined {
  if (!corPrimaria || !/^#[0-9a-fA-F]{6}$/.test(corPrimaria)) return undefined;
  return {
    ["--primary" as string]: corPrimaria,
    ["--primary-foreground" as string]: calcularForegroundContraste(corPrimaria),
  } as React.CSSProperties;
}
