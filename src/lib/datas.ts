/**
 * Datas no fuso America/Sao_Paulo. O Brasil não tem horário de verão desde 2019,
 * então o deslocamento é fixo em -03:00 — isso deixa os cálculos simples e corretos
 * mesmo com o servidor rodando em UTC (Vercel).
 */
export const OFFSET = "-03:00";

/** "AAAA-MM-DD" da data no fuso de São Paulo. */
export function diaSP(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function inicioDoDia(dia: string): Date {
  return new Date(`${dia}T00:00:00${OFFSET}`);
}

export function somarDias(dia: string, n: number): string {
  const d = inicioDoDia(dia);
  d.setUTCDate(d.getUTCDate() + n);
  return diaSP(d);
}

/** Intervalo [inicio, fim) de um dia, semana (dom→sáb) ou mês que contém `dia`. */
export function intervalo(visao: "dia" | "semana" | "mes", dia: string): { inicio: Date; fim: Date; dias: string[] } {
  if (visao === "dia") return { inicio: inicioDoDia(dia), fim: inicioDoDia(somarDias(dia, 1)), dias: [dia] };
  if (visao === "semana") {
    const dow = new Date(`${dia}T12:00:00${OFFSET}`).getUTCDay();
    const primeiro = somarDias(dia, -dow);
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(primeiro, i));
    return { inicio: inicioDoDia(primeiro), fim: inicioDoDia(somarDias(primeiro, 7)), dias };
  }
  const [a, m] = dia.split("-").map(Number);
  const primeiro = `${a}-${String(m).padStart(2, "0")}-01`;
  const proxMes = m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, "0")}-01`;
  const dias: string[] = [];
  for (let d = primeiro; d < proxMes; d = somarDias(d, 1)) dias.push(d);
  return { inicio: inicioDoDia(primeiro), fim: inicioDoDia(proxMes), dias };
}

/** Converte "AAAA-MM-DD" + "HH:MM" (horário de SP) em Date. */
export function dataHoraSP(dia: string, hora: string): Date {
  return new Date(`${dia}T${hora.length === 5 ? hora : "09:00"}:00${OFFSET}`);
}

/** "HH:MM" no fuso de SP. */
export function horaSP(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

const MESES_EXTENSO = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "DD de <mês> de AAAA" sempre no fuso de São Paulo (evita avançar um dia após 21h BRT). */
export function dataExtensoSP(d: Date = new Date()): string {
  const [ano, mes, dia] = diaSP(d).split("-").map(Number);
  return `${dia} de ${MESES_EXTENSO[mes - 1]} de ${ano}`;
}

/** Interpreta data pura "AAAA-MM-DD" no início do dia em São Paulo (00:00:00-03:00), nunca meia-noite UTC. */
export function parseDataDiaSP(v: unknown): unknown {
  if (typeof v === "string") {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return inicioDoDia(s);
  }
  return v;
}

/** Início exclusivo do dia seguinte em São Paulo (para tratar datas finais como vigentes até 23:59:59 BRT). */
export function fimExclusivoDiaSP(d: Date): Date {
  return inicioDoDia(somarDias(diaSP(d), 1));
}

/** Momento atual em ms (helper para componentes de servidor). */
export function agoraMs(): number {
  return Date.now();
}
