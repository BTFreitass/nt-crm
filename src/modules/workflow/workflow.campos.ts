/** Campos que uma situação pode exigir, por processo. Puro: usado no servidor e no formulário. */
export const CAMPOS_LEAD = {
  telefone: "Telefone",
  email: "E-mail",
  cpf: "CPF",
  rendaFamiliar: "Renda familiar",
  nascimento: "Data de nascimento",
  estadoCivil: "Estado civil",
  profissao: "Profissão",
  cep: "CEP",
  endereco: "Endereço",
  empreendimentoId: "Empreendimento",
  corretorId: "Corretor responsável",
  midia: "Mídia",
  motivoPerda: "Motivo da perda",
} as const;

export const CAMPOS_PRECADASTRO = {
  correspondenteId: "Correspondente",
  banco: "Banco",
  valorAvaliacao: "Valor de avaliação",
  valorFinanciamento: "Valor do financiamento",
  prazoMeses: "Prazo do financiamento",
  parecer: "Parecer",
  "pessoa.cpf": "CPF do cliente",
  "pessoa.nascimento": "Nascimento do cliente",
  "pessoa.estadoCivil": "Estado civil do cliente",
} as const;

export const CAMPOS_RESERVA = {
  aprovada: "Aprovação do gestor",
  contratoAssinado: "Contrato assinado",
  preCadastroId: "Pré-cadastro vinculado",
  tabelaPrecoId: "Tabela de preço",
  motivoCancelamento: "Motivo do cancelamento",
  "pessoa.cpf": "CPF do cliente",
  "pessoa.endereco": "Endereço do cliente",
} as const;

export const CAMPOS_REPASSE = {
  correspondenteId: "Correspondente",
  banco: "Banco",
  valorAvaliacao: "Valor de avaliação",
  numeroContrato: "Número do contrato no banco",
  dataAssinatura: "Data da assinatura",
  dataRegistro: "Data do registro",
  previsaoLiberacao: "Previsão de liberação",
  dataLiberacao: "Data da liberação do recurso",
} as const;

export const CAMPOS_COMISSAO = {
  "reserva.contratoAssinado": "Contrato da venda assinado",
  repasseConcluido: "Repasse concluído (recurso liberado)",
  notaFiscal: "Nota fiscal",
  pagoEm: "Data do pagamento",
} as const;

export const CAMPOS_POR_PROCESSO: Record<string, Record<string, string>> = {
  LEAD: CAMPOS_LEAD,
  PRECADASTRO: CAMPOS_PRECADASTRO,
  RESERVA: CAMPOS_RESERVA,
  REPASSE: CAMPOS_REPASSE,
  COMISSAO: CAMPOS_COMISSAO,
};

export type CampoLead = keyof typeof CAMPOS_LEAD;

const DA_PESSOA_LEAD = new Set<string>(["telefone", "email", "cpf", "rendaFamiliar", "nascimento", "estadoCivil", "profissao", "cep", "endereco"]);

const vazio = (v: unknown) => v === null || v === undefined || v === false || (typeof v === "string" && v.trim() === "");

function valor(registro: Record<string, unknown>, campo: string): unknown {
  if (campo.includes(".")) {
    const [rel, c] = campo.split(".");
    return (registro[rel] as Record<string, unknown> | undefined)?.[c];
  }
  return registro[campo];
}

/** Lista (em texto) os campos obrigatórios vazios. Para LEAD, campos da pessoa vêm de lead.pessoa. */
export function camposFaltando(registro: Record<string, unknown>, obrigatorios: string[], processo: string = "LEAD"): string[] {
  const rotulos = CAMPOS_POR_PROCESSO[processo] ?? {};
  return obrigatorios
    .filter((c) => c in rotulos)
    .filter((c) => vazio(processo === "LEAD" && DA_PESSOA_LEAD.has(c) ? valor(registro, `pessoa.${c}`) : valor(registro, c)))
    .map((c) => rotulos[c]);
}

const normDoc = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Tipos de documento exigidos que ainda não foram enviados (ou foram recusados). */
export function documentosFaltando(docs: { tipo: string; status: string }[], obrigatorios: string[]): string[] {
  return obrigatorios.filter((tipo) => {
    const alvo = normDoc(tipo);
    return !docs.some((d) => {
      if (d.status === "RECUSADO") return false;
      const atual = normDoc(d.tipo);
      return atual === alvo || atual.includes(alvo) || alvo.includes(atual);
    });
  });
}

export function mensagemCamposFaltando(situacao: string, faltando: string[]) {
  return `Para mover para "${situacao}", preencha: ${faltando.join(", ")}.`;
}

export function mensagemDocumentosFaltando(situacao: string, faltando: string[]) {
  return `Para mover para "${situacao}", envie os documentos: ${faltando.join(", ")}.`;
}
