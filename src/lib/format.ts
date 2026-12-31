/** Formatação e validação pt-BR (BRL, datas, CPF/CNPJ, telefone). Funções puras. */

export const FUSO = "America/Sao_Paulo";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numBr = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatarMoeda(valor: number | string | { toString(): string } | null | undefined) {
  if (valor === null || valor === undefined || valor === "") return "—";
  const n = typeof valor === "number" ? valor : Number(valor.toString());
  return Number.isFinite(n) ? brl.format(n) : "—";
}

/** Formata valor numérico do banco para exibição editável no input (ex.: 13649.23 → "13.649,23"). */
export function formatarNumeroInput(valor: number | string | { toString(): string } | null | undefined): string {
  if (valor === null || valor === undefined || valor === "") return "";
  const n = typeof valor === "number" ? valor : Number(valor.toString());
  return Number.isFinite(n) ? numBr.format(n) : "";
}

/** Máscara monetária ao digitar: mantém centavos separados por vírgula e milhares por ponto (ex.: "1364923" → "13.649,23"). */
export function mascaraMoeda(valor: string): string {
  const digitos = valor.replace(/\D/g, "");
  if (!digitos) return "";
  const numero = Number(digitos) / 100;
  return Number.isFinite(numero) ? numBr.format(numero) : "";
}

export function formatarData(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short" }).format(dt);
  } catch {
    return "—";
  }
}

/**
 * Formata datas civis sem hora (ex.: nascimento, admissão, campos YYYY-MM-DD / UTC midnight)
 * sem aplicar deslocamento de fuso que recua 1 dia (FUN-04).
 */
export function formatarDataSemHora(d: Date | string | null | undefined) {
  if (!d) return "—";
  if (typeof d === "string") {
    const m = d.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "short" }).format(dt);
  } catch {
    return "—";
  }
}

export function formatarDataHora(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: FUSO,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dt);
  } catch {
    return "—";
  }
}

export function formatarHora(d: Date | string) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(dt);
  } catch {
    return "—";
  }
}

/** Converte Date/string para YYYY-MM-DD (input type="date") de forma segura sem lançar erro com datas inválidas. */
export function formatarDataIsoInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  const ano = dt.getUTCFullYear();
  if (ano < 1900 || ano > 2100) return "";
  try {
    return dt.toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

/** Dias inteiros entre a data e agora. */
export function diasDesde(d: Date | string, agora: Date = new Date()) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return 0;
  const ms = agora.getTime() - dt.getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

export function apenasDigitos(v: string | null | undefined) {
  return (v ?? "").replace(/\D/g, "");
}

export function validarCpf(cpf: string) {
  const d = apenasDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function validarCnpj(cnpj: string) {
  const d = apenasDigitos(cnpj);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (len: number) => {
    const pesos = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((s, p, i) => s + Number(d[i]) * p, 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

export function formatarCpf(cpf: string | null | undefined) {
  const d = apenasDigitos(cpf);
  if (d.length !== 11) return cpf ?? "—";
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatarCnpj(cnpj: string | null | undefined) {
  const d = apenasDigitos(cnpj);
  if (d.length !== 14) return cnpj ?? "—";
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** LGPD: mostra só os 3 primeiros e os 2 últimos dígitos. */
export function mascararCpf(cpf: string | null | undefined) {
  const d = apenasDigitos(cpf);
  if (d.length !== 11) return "—";
  return `${d.slice(0, 3)}.***.***-${d.slice(9)}`;
}

export function formatarTelefone(tel: string | null | undefined) {
  const d = apenasDigitos(tel);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return tel ?? "—";
}

/** Link wa.me com DDI 55 quando o número for nacional. */
export function linkWhatsApp(tel: string | null | undefined, texto?: string) {
  let d = apenasDigitos(tel);
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}
