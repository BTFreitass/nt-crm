import { ErroNegocio } from "@/lib/erro-negocio";

/**
 * Interpreta valores monetários em múltiplos formatos de entrada (Etapa 4.1):
 * - Com vírgula (formato BR): "1.500,50" -> 1500.5, "1500,5" -> 1500.5, "R$ 1.500,00" -> 1500
 * - Só pontos em grupos de 3 (milhar BR): "1.500" -> 1500, "1.500.000" -> 1500000
 * - Um ponto seguido de 1 ou 2 dígitos (decimal): "1500.50" -> 1500.5, "1500.5" -> 1500.5
 * - Inteiro simples: "1500" -> 1500
 * - Qualquer outro caso (ex.: "1.500.50", "12.3456", "abc"): retorna NaN (erro de validação, nunca zero silencioso).
 */
export function parseValorMonetario(valor: unknown): number {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : NaN;
  if (typeof valor !== "string") return NaN;

  const limpo = valor
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/\s+/g, "");
  if (!limpo) return NaN;

  // Formato brasileiro com vírgula decimal (1 ou 2 casas)
  if (limpo.includes(",")) {
    if (!/^[+-]?(?:\d{1,3}(?:\.\d{3})*|\d+),\d{1,2}$/.test(limpo)) {
      return NaN;
    }
    const normalizado = limpo.replace(/\./g, "").replace(",", ".");
    const n = Number(normalizado);
    return Number.isFinite(n) ? n : NaN;
  }

  // Sem vírgula e sem ponto: inteiro simples
  if (/^[+-]?\d+$/.test(limpo)) {
    const n = Number(limpo);
    return Number.isFinite(n) ? n : NaN;
  }

  // Pontos exclusivamente em grupos de 3 dígitos (milhar): "1.500", "1.500.000"
  if (/^[+-]?\d{1,3}(?:\.\d{3})+$/.test(limpo)) {
    const n = Number(limpo.replace(/\./g, ""));
    return Number.isFinite(n) ? n : NaN;
  }

  // Um único ponto seguido de 1 ou 2 dígitos (decimal): "1500.50", "1500.5"
  if (/^[+-]?\d+\.\d{1,2}$/.test(limpo)) {
    const n = Number(limpo);
    return Number.isFinite(n) ? n : NaN;
  }

  return NaN;
}

/**
 * Interpreta percentuais e taxas (Etapa 4.1):
 * Diferente de dinheiro, "7.125" é decimal (7,125%), NUNCA milhar (7125).
 * Aceita vírgula ou ponto decimal com qualquer quantidade de casas decimais.
 */
export function parsePercentual(valor: unknown): number {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : NaN;
  if (typeof valor !== "string") return NaN;

  const limpo = valor
    .trim()
    .replace(/%$/g, "")
    .replace(/\s+/g, "");
  if (!limpo) return NaN;

  if (/^[+-]?\d+$/.test(limpo)) {
    const n = Number(limpo);
    return Number.isFinite(n) ? n : NaN;
  }

  if (/^[+-]?\d+,\d+$/.test(limpo)) {
    const n = Number(limpo.replace(",", "."));
    return Number.isFinite(n) ? n : NaN;
  }

  if (/^[+-]?\d+\.\d+$/.test(limpo)) {
    const n = Number(limpo);
    return Number.isFinite(n) ? n : NaN;
  }

  return NaN;
}

/** Preprocessadores para Zod preservando o comportamento de campo vazio de cada tela. */
export function preprocessDinheiroObrigatorio(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return undefined;
  if (typeof v === "string") return parseValorMonetario(v);
  return v;
}

export function preprocessDinheiroOuZero(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return 0;
  if (typeof v === "string") {
    if (!v.trim()) return 0;
    return parseValorMonetario(v);
  }
  return v;
}

export function preprocessDinheiroOpcional(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return null;
  if (typeof v === "string") {
    if (!v.trim()) return null;
    return parseValorMonetario(v);
  }
  return v;
}

export function preprocessPercentualOpcional(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return null;
  if (typeof v === "string") {
    if (!v.trim()) return null;
    return parsePercentual(v);
  }
  return v;
}

export function preprocessPercentualObrigatorio(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return undefined;
  if (typeof v === "string") return parsePercentual(v);
  return v;
}

/** Helper para Server Actions: exige valor monetário válido (campo vazio pode devolver default opcional). */
export function exigirValorMonetario(valor: unknown, campo: string, opts?: { permitirVazioComo?: number }): number {
  if (valor === "" || valor === null || valor === undefined || (typeof valor === "string" && !valor.trim())) {
    if (opts?.permitirVazioComo !== undefined) return opts.permitirVazioComo;
    throw new ErroNegocio(`Informe ${campo} com um valor válido.`);
  }
  const n = parseValorMonetario(valor);
  if (!Number.isFinite(n)) {
    throw new ErroNegocio(`${campo} inválido. Use formato brasileiro (ex.: 1.500,50) ou decimal (ex.: 1500.50).`);
  }
  return n;
}

/** Helper para Server Actions: exige percentual/taxa válido (campo vazio pode devolver default opcional). */
export function exigirPercentual(valor: unknown, campo: string, opts?: { permitirVazioComo?: number }): number {
  if (valor === "" || valor === null || valor === undefined || (typeof valor === "string" && !valor.trim())) {
    if (opts?.permitirVazioComo !== undefined) return opts.permitirVazioComo;
    throw new ErroNegocio(`Informe ${campo} com um percentual válido.`);
  }
  const n = parsePercentual(valor);
  if (!Number.isFinite(n)) {
    throw new ErroNegocio(`${campo} inválido. Informe um número como 7,5 ou 7.125.`);
  }
  return n;
}
