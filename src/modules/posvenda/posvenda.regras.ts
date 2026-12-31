import type { StatusBoleto } from "@/generated/prisma/enums";
import { diaSP } from "@/lib/datas";

/** Gera uma linha digitável formatada para boletos em modo simulação. */
export function gerarLinhaDigitavelSimulada(nossoNumero: string, valor: number, vencimento: Date): string {
  const num = nossoNumero.replace(/\D/g, "").padStart(10, "0").slice(-10);
  const base = new Date("1997-10-07T00:00:00Z");
  const fator = Math.max(1000, Math.floor((vencimento.getTime() - base.getTime()) / 86_400_000) % 9000 + 1000);
  const centavos = String(Math.round(Math.max(0, valor) * 100)).padStart(10, "0").slice(-10);
  return `00190.${num.slice(0, 5)} ${num.slice(5, 10)}.000010 00000.000001 1 ${fator}${centavos}`;
}

/** Compara dia civil em America/Sao_Paulo (FUN-13): boleto que vence hoje ainda não está vencido. */
export function statusEfetivoBoleto(status: StatusBoleto, vencimento: Date, agora = new Date()): StatusBoleto {
  if (status === "ABERTO" && diaSP(vencimento) < diaSP(agora)) return "VENCIDO";
  return status;
}

export type ResumoNps = {
  total: number;
  promotores: number;
  neutros: number;
  detratores: number;
  nps: number | null;
  media: number | null;
};

/** Calcula NPS padrão: promotores (9-10), neutros (7-8), detratores (0-6). */
export function calcularNps(notas: number[]): ResumoNps {
  const validas = notas.filter((n) => Number.isFinite(n) && n >= 0 && n <= 10);
  const total = validas.length;
  if (total === 0) return { total: 0, promotores: 0, neutros: 0, detratores: 0, nps: null, media: null };

  let promotores = 0;
  let neutros = 0;
  let detratores = 0;
  let soma = 0;
  for (const n of validas) {
    soma += n;
    if (n >= 9) promotores++;
    else if (n >= 7) neutros++;
    else detratores++;
  }
  const nps = Math.round(((promotores - detratores) / total) * 100);
  const media = Math.round((soma / total) * 10) / 10;
  return { total, promotores, neutros, detratores, nps, media };
}

export function calcularPercentualObra(etapas: { percentual: number }[]): number {
  if (etapas.length === 0) return 0;
  const soma = etapas.reduce((acc, e) => acc + Math.max(0, Math.min(100, e.percentual)), 0);
  return Math.round(soma / etapas.length);
}
