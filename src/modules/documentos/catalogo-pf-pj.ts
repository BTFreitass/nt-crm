export type CategoriaDocumento = "PF" | "PJ" | "PROCESSO";

export const DOCUMENTOS_PF = [
  "RG / CNH (Documento de identidade)",
  "CPF",
  "Comprovante de residência",
  "Certidão de estado civil",
  "Comprovante de renda (3 últimos holerites / extratos)",
  "Declaração de IRPF + Recibo",
  "Carteira de trabalho (CTPS)",
  "Extrato do FGTS",
  "Carta de cancelamento",
  "Declaração de Cancelamento CCA",
] as const;

export const DOCUMENTOS_PJ = [
  "Cartão CNPJ",
  "Contrato Social e última alteração",
  "RG / CPF dos sócios",
  "Comprovante de endereço da empresa",
  "Faturamento dos últimos 12 meses (assinado pelo contador)",
  "Balanço patrimonial / DRE",
  "Declaração de IRPJ / DEFIS",
  "Certidões negativas (CND Federal / FGTS / Trabalhista)",
] as const;

export const TIPO_COMPROVANTE_APROVACAO = "Comprovante de aprovação de crédito";
export const TIPO_COMPROVANTE_CONDICIONADO = "Comprovante de crédito condicionado";
export const TIPO_COMPROVANTE_RESTRICAO = "Comprovante de restrição / reprovação";

export const DOCUMENTOS_PROCESSO = [
  TIPO_COMPROVANTE_APROVACAO,
  TIPO_COMPROVANTE_CONDICIONADO,
  TIPO_COMPROVANTE_RESTRICAO,
  "Ficha de reserva assinada",
  "Comprovante do sinal",
  "Contrato de compra e venda",
  "Contrato assinado",
  "Laudo de avaliação",
  "Contrato de financiamento",
  "Carta de crédito (Consórcio)",
  "Comprovante de contemplação (Consórcio)",
  "Matrícula registrada",
  "Nota fiscal",
  "Outro",
] as const;

export const TODOS_TIPOS_DOCUMENTO: string[] = [
  ...DOCUMENTOS_PF,
  ...DOCUMENTOS_PJ,
  ...DOCUMENTOS_PROCESSO,
];

const SET_PJ = new Set<string>(DOCUMENTOS_PJ);
const SET_PROC = new Set<string>(DOCUMENTOS_PROCESSO);

export function inferirCategoriaDocumento(tipo: string): CategoriaDocumento {
  if (SET_PJ.has(tipo)) return "PJ";
  if (SET_PROC.has(tipo)) return "PROCESSO";
  const lower = tipo.toLowerCase();
  if (
    lower.includes("cnpj") ||
    lower.includes("contrato social") ||
    lower.includes("sócio") ||
    lower.includes("socio") ||
    lower.includes("faturamento") ||
    lower.includes("balanço") ||
    lower.includes("dre") ||
    lower.includes("irpj") ||
    lower.includes("defis") ||
    lower.includes("cnd") ||
    lower.includes("empresa")
  ) {
    return "PJ";
  }
  if (
    lower.includes("aprova") ||
    lower.includes("condicion") ||
    lower.includes("restri") ||
    lower.includes("reprov") ||
    lower.includes("reserva") ||
    lower.includes("sinal") ||
    lower.includes("contrato") ||
    lower.includes("laudo") ||
    lower.includes("financiamento") ||
    lower.includes("consórcio") ||
    lower.includes("consorcio") ||
    lower.includes("matrícula") ||
    lower.includes("nota fiscal")
  ) {
    return "PROCESSO";
  }
  return "PF";
}
