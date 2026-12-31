import { csvCelulaSegura } from "@/lib/seguranca";

/**
 * Gera CSV compatível com Excel em pt-BR (UTF-8 com BOM, separador ponto e vírgula e proteção contra fórmulas).
 */
export function gerarCsv(cabecalhos: string[], linhas: unknown[][]): string {
  const header = cabecalhos.map(csvCelulaSegura).join(";");
  const body = linhas.map((linha) => linha.map(csvCelulaSegura).join(";")).join("\r\n");
  return `\uFEFF${header}${body ? `\r\n${body}` : ""}\r\n`;
}
