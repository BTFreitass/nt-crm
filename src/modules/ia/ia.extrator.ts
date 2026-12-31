import { parseValorMonetario } from "@/lib/numero";

export type QualificacaoLeadIA = {
  intencao: "COMPRA_IMEDIATA" | "VISITA" | "SIMULACAO" | "DUVIDA";
  urgencia: "ALTA" | "MEDIA" | "BAIXA";
  tipologiaDesejada: string | null;
  rendaEstimada: number | null;
  possuiFgts: boolean;
  resumo: string;
  respostaSugerida: string;
};

export type DadosDocumentoIA = {
  tipoDocumento: "COMPROVANTE_RENDA" | "EXTRATO_FGTS" | "IDENTIFICACAO" | "COMPROVANTE_RESIDENCIA" | "OUTRO";
  nome: string | null;
  cpf: string | null;
  rendaMensal: number | null;
  telefone: string | null;
  email: string | null;
  dataDetectada: string | null;
};

function extrairValorMonetario(texto: string): number | null {
  const m = texto.match(/R\$\s*([\d.]+(?:,\d{1,2})?)/i) ?? texto.match(/(?:renda|sal[aá]rio|ganho|valor)[^\d]{0,15}([\d.]+(?:,\d{1,2})?)/i);
  if (!m) return null;
  const n = parseValorMonetario(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Qualificador heurístico local (funciona sem custo quando GEMINI_API_KEY não está configurada). */
export function qualificarMensagemHeuristica(mensagem: string): QualificacaoLeadIA {
  const lower = mensagem.toLowerCase();

  const tipologiaMatch =
    lower.match(/([1-4]\s*(?:quartos?|dormit[oó]rios?|qts?))/) ??
    lower.match(/(cobertura|studio|lote|casa|terreno|apartamento)/);
  const tipologiaDesejada = tipologiaMatch ? tipologiaMatch[1] : null;

  const possuiFgts = /\bfgts\b/.test(lower);
  const rendaEstimada = extrairValorMonetario(mensagem);

  let intencao: QualificacaoLeadIA["intencao"] = "DUVIDA";
  if (/(visita|decorado|conhecer|estande|agendar)/.test(lower)) intencao = "VISITA";
  else if (/(simula|financia|parcela|entrada|caixa|mcmv|fgts)/.test(lower)) intencao = "SIMULACAO";
  else if (/(comprar|reservar|fechar|dispon[ií]vel|tabela|pre[cç]o)/.test(lower)) intencao = "COMPRA_IMEDIATA";

  let urgencia: QualificacaoLeadIA["urgencia"] = "MEDIA";
  if (/(hoje|agora|urgente|essa semana|fim de semana|j[aá] tenho)/.test(lower) || intencao === "VISITA") {
    urgencia = "ALTA";
  } else if (/(s[oó] pesquisando|ano que vem|curiosidade)/.test(lower)) {
    urgencia = "BAIXA";
  }

  const partesResumo = [
    `Intenção: ${intencao.replace("_", " ").toLowerCase()}`,
    tipologiaDesejada ? `busca ${tipologiaDesejada}` : null,
    rendaEstimada ? `renda aprox. R$ ${rendaEstimada.toLocaleString("pt-BR")}` : null,
    possuiFgts ? "mencionou FGTS" : null,
  ].filter(Boolean);

  const respostaSugerida =
    intencao === "VISITA"
      ? `Olá! Será um prazer receber você no nosso estande${tipologiaDesejada ? ` para conhecer as opções de ${tipologiaDesejada}` : ""}. Qual dia e horário ficam melhores para agendarmos sua visita?`
      : intencao === "SIMULACAO"
        ? `Olá! Podemos montar uma simulação personalizada agora mesmo${possuiFgts ? " incluindo seu FGTS" : ""}. Você prefere receber pelo WhatsApp a condição com entrada facilitada?`
        : `Olá! Obrigado pelo contato. Temos unidades disponíveis${tipologiaDesejada ? ` de ${tipologiaDesejada}` : ""} com ótimas condições. Posso te enviar a tabela atualizada e agendar uma conversa rápida?`;

  return {
    intencao,
    urgencia,
    tipologiaDesejada,
    rendaEstimada,
    possuiFgts,
    resumo: partesResumo.join(" · "),
    respostaSugerida,
  };
}

/** Extrator heurístico local para textos de documentos (holerite, RG/CPF, extrato FGTS, comprovante). */
export function extrairDadosDocumentoHeuristica(texto: string): DadosDocumentoIA {
  const lower = texto.toLowerCase();

  let tipoDocumento: DadosDocumentoIA["tipoDocumento"] = "OUTRO";
  if (/(fgts|fundo de garantia)/.test(lower)) tipoDocumento = "EXTRATO_FGTS";
  else if (/(holerite|contracheque|sal[aá]rio|remunera|imposto de renda|irpf|renda)/.test(lower)) tipoDocumento = "COMPROVANTE_RENDA";
  else if (/(energia|agua|fatura|resid[eê]ncia|endere[cç]o|cep)/.test(lower)) tipoDocumento = "COMPROVANTE_RESIDENCIA";
  else if (/(registro geral|carteira de identidade|cnh|cpf)/.test(lower)) tipoDocumento = "IDENTIFICACAO";

  const cpfMatch = texto.match(/\b(\d{3}\.?\d{3}\.?\d{3}-?\d{2})\b/);
  const cpf = cpfMatch ? cpfMatch[1].replace(/\D/g, "") : null;

  const nomeMatch = texto.match(/(?:nome|titular|funcion[aá]rio|contribuinte)\s*[:\-]\s*([^\r\n,]{3,80})/i);
  const nome = nomeMatch ? nomeMatch[1].trim() : null;

  const emailMatch = texto.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : null;

  const telMatch = texto.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)9?\d{4}-?\d{4}/);
  const telefone = telMatch ? telMatch[0].replace(/\D/g, "") : null;

  const dataMatch = texto.match(/\b(\d{2}\/\d{2}\/\d{4})\b/);
  const dataDetectada = dataMatch ? dataMatch[1] : null;

  const rendaMensal = extrairValorMonetario(texto);

  return { tipoDocumento, nome, cpf, rendaMensal, telefone, email, dataDetectada };
}
