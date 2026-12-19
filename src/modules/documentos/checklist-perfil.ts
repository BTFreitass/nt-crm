export type PerfilClienteDoc = {
  tipoPessoa?: string | null;
  estadoCivil?: string | null;
  regimeTrabalho?: string | null;
  tem3AnosCarteira?: string | null;
};

export type TemplatePerfilDoc = {
  rotuloPerfil: string;
  documentos: string[];
};

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Gera automaticamente o checklist inteligente de documentos exigidos conforme o perfil do cliente
 * (PJ, Autônomo, CLT Casado, CLT Solteiro + cotista FGTS 3+ anos).
 */
export function checklistInteligentePorPerfil(pessoa: PerfilClienteDoc): TemplatePerfilDoc {
  const ehPJ = pessoa.tipoPessoa === "PJ";
  if (ehPJ) {
    return {
      rotuloPerfil: "Perfil PJ",
      documentos: [
        "Contrato Social / Alterações",
        "Cartão CNPJ",
        "RG / CNH (Documento de identidade)",
        "Comprovante de faturamento (6 meses)",
        "Comprovante de residência",
      ],
    };
  }

  const regimeNorm = norm(pessoa.regimeTrabalho ?? "");
  const estadoNorm = norm(pessoa.estadoCivil ?? "");
  const ehCasado = estadoNorm.includes("casad") || estadoNorm.includes("uniao estavel");
  const ehAutonomo =
    regimeNorm.includes("autonom") ||
    regimeNorm.includes("empresar") ||
    regimeNorm.includes("mei") ||
    regimeNorm.includes("liberal");
  const temFgts3Anos = pessoa.tem3AnosCarteira === "Sim";

  if (ehAutonomo) {
    const docs = [
      "RG / CNH (Documento de identidade)",
      "Comprovante de residência",
      "Declaração de IR + Recibo",
      "Comprovante de renda (3 últimos holerites / extratos)",
      ehCasado ? "Certidão de casamento" : "Certidão de nascimento / estado civil",
    ];
    if (ehCasado) docs.push("RG / CNH do cônjuge");
    return {
      rotuloPerfil: ehCasado ? "Perfil Autônomo · Casado(a)" : "Perfil Autônomo",
      documentos: docs,
    };
  }

  const docs = [
    "RG / CNH (Documento de identidade)",
    "Comprovante de residência",
    "Comprovante de renda (3 últimos holerites / extratos)",
    "Carteira de trabalho",
    ehCasado ? "Certidão de casamento" : "Certidão de nascimento / estado civil",
  ];
  if (temFgts3Anos) docs.push("Extrato do FGTS");
  if (ehCasado) docs.push("RG / CNH do cônjuge");

  return {
    rotuloPerfil: ehCasado ? "Perfil CLT · Casado(a)" : "Perfil CLT · Solteiro(a)",
    documentos: docs,
  };
}

/** Verifica se um documento enviado corresponde a um item do checklist (aceitando variações de nome). */
export function documentoCorrespondeItem(tipoEnviado: string, itemChecklist: string): boolean {
  const a = norm(tipoEnviado);
  const b = norm(itemChecklist);
  if (a === b || a.includes(b) || b.includes(a)) return true;

  const palavrasChave: Array<[string, string[]]> = [
    ["rg / cnh (documento", ["rg", "cnh", "identidade"]],
    ["rg / cnh do conjuge", ["conjuge"]],
    ["comprovante de residencia", ["residencia", "endereco"]],
    ["comprovante de renda", ["renda", "holerite", "contracheque", "extrato bancario"]],
    ["carteira de trabalho", ["ctps", "carteira de trabalho"]],
    ["extrato do fgts", ["fgts"]],
    ["certidao de casamento", ["casamento", "uniao estavel"]],
    ["certidao de nascimento", ["nascimento", "estado civil"]],
    ["declaracao de ir", ["imposto de renda", "irpf", "declaracao de ir"]],
    ["contrato social", ["contrato social"]],
    ["cartao cnpj", ["cnpj"]],
    ["faturamento", ["faturamento", "balanco", "dre"]],
  ];

  for (const [chave, sinonimos] of palavrasChave) {
    if (b.includes(chave)) {
      if (chave === "rg / cnh (documento" && a.includes("conjuge")) return false;
      return sinonimos.some((s) => a.includes(s));
    }
  }
  return false;
}
