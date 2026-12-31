import { parseValorMonetario } from "@/lib/numero";

export type LinhaLeadCsv = {
  linha: number;
  nome: string;
  telefone: string;
  email: string | null;
  cpf: string | null;
  origem: string | null;
  rendaFamiliar: number | null;
  cidade: string | null;
  uf: string | null;
};

export type ResultadoParseCsv = {
  validos: LinhaLeadCsv[];
  erros: { linha: number; motivo: string }[];
};

function dividirLinhaCsv(linha: string, sep: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let emAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') {
      if (emAspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else {
        emAspas = !emAspas;
      }
    } else if (ch === sep && !emAspas) {
      campos.push(atual.trim());
      atual = "";
    } else {
      atual += ch;
    }
  }
  campos.push(atual.trim());
  return campos;
}

function normalizarCabecalho(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Faz o parse de uma planilha CSV (separada por `;` ou `,`) de leads/clientes.
 */
export function parsearCsvLeads(texto: string): ResultadoParseCsv {
  const linhas = texto
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (linhas.length < 2) {
    return { validos: [], erros: [{ linha: 1, motivo: "Envie ao menos o cabeçalho e uma linha de dados." }] };
  }

  const sep = linhas[0].includes(";") ? ";" : ",";
  const headers = dividirLinhaCsv(linhas[0], sep).map(normalizarCabecalho);

  const idx = (nomes: string[]) => headers.findIndex((h) => nomes.includes(h));
  const iNome = idx(["nome", "name", "cliente", "lead", "nomecompleto"]);
  const iTel = idx(["telefone", "whatsapp", "celular", "fone", "phone"]);
  const iEmail = idx(["email", "e_mail"]);
  const iCpf = idx(["cpf", "documento"]);
  const iOrigem = idx(["origem", "source", "canal"]);
  const iRenda = idx(["renda", "rendafamiliar", "salario"]);
  const iCidade = idx(["cidade", "city"]);
  const iUf = idx(["uf", "estado"]);

  if (iNome === -1 || iTel === -1) {
    return {
      validos: [],
      erros: [{ linha: 1, motivo: "Cabeçalho precisa conter pelo menos as colunas 'nome' e 'telefone'." }],
    };
  }

  const validos: LinhaLeadCsv[] = [];
  const erros: { linha: number; motivo: string }[] = [];

  for (let n = 1; n < linhas.length; n++) {
    const cols = dividirLinhaCsv(linhas[n], sep);
    const numLinha = n + 1;
    const nome = (cols[iNome] ?? "").trim();
    const telDigitos = (cols[iTel] ?? "").replace(/\D/g, "");
    const telefone = telDigitos.startsWith("55") && telDigitos.length >= 12 ? telDigitos.slice(2) : telDigitos;

    if (nome.length < 2) {
      erros.push({ linha: numLinha, motivo: "Nome vazio ou muito curto." });
      continue;
    }
    if (telefone.length < 10 || telefone.length > 11) {
      erros.push({ linha: numLinha, motivo: `Telefone inválido ("${cols[iTel] ?? ""}").` });
      continue;
    }

    const emailRaw = iEmail >= 0 ? cols[iEmail]?.trim() : "";
    const email = emailRaw && emailRaw.includes("@") ? emailRaw.toLowerCase() : null;
    const cpfDig = iCpf >= 0 ? (cols[iCpf] ?? "").replace(/\D/g, "") : "";
    const cpf = cpfDig.length === 11 ? cpfDig : null;
    const origem = iOrigem >= 0 && cols[iOrigem]?.trim() ? cols[iOrigem].trim() : null;
    const rendaBruta = iRenda >= 0 ? (cols[iRenda] ?? "").trim() : "";
    const rendaNum = rendaBruta ? parseValorMonetario(rendaBruta) : NaN;
    const rendaFamiliar = Number.isFinite(rendaNum) && rendaNum > 0 ? rendaNum : null;
    const cidade = iCidade >= 0 && cols[iCidade]?.trim() ? cols[iCidade].trim() : null;
    const ufRaw = iUf >= 0 ? (cols[iUf] ?? "").trim().toUpperCase() : "";
    const uf = ufRaw.length === 2 ? ufRaw : null;

    validos.push({ linha: numLinha, nome, telefone, email, cpf, origem, rendaFamiliar, cidade, uf });
  }

  return { validos, erros };
}
