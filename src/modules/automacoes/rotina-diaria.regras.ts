import { diaSP } from "@/lib/datas";

export type NivelAlertaTrial = "D3" | "D1" | "HOJE" | "EXPIRADO";

/** Compara dia/mês de nascimento (salvo em UTC pelo Prisma) com a data atual no fuso de SP. */
export function ehAniversarioNaData(nascimento: Date, diaSpHoje: string): { fazAniversario: boolean; idade: number | null } {
  const [anoHoje, mesHoje, diaHoje] = diaSpHoje.split("-").map(Number);
  const anoNasc = nascimento.getUTCFullYear();
  const mesNasc = nascimento.getUTCMonth() + 1;
  const diaNasc = nascimento.getUTCDate();
  const fazAniversario = mesNasc === mesHoje && diaNasc === diaHoje;
  const idadeBruta = anoHoje - anoNasc;
  const idade = idadeBruta > 0 && idadeBruta < 120 ? idadeBruta : null;
  return { fazAniversario, idade };
}

function paraDiaUtcMs(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Classifica se uma empresa em TRIAL precisa de alerta hoje (D-3, D-1, HOJE ou EXPIRADO). */
export function classificarAlertaTrial(
  trialAte: Date,
  agora: Date = new Date(),
): { nivel: NivelAlertaTrial; diasRestantes: number } | null {
  const msHoje = paraDiaUtcMs(diaSP(agora));
  const msTrial = paraDiaUtcMs(diaSP(trialAte));
  const diasRestantes = Math.round((msTrial - msHoje) / 86_400_000);
  if (diasRestantes === 3) return { nivel: "D3", diasRestantes };
  if (diasRestantes === 1) return { nivel: "D1", diasRestantes };
  if (diasRestantes === 0) return { nivel: "HOJE", diasRestantes };
  if (diasRestantes < 0) return { nivel: "EXPIRADO", diasRestantes };
  return null;
}
