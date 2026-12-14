import { z } from "zod";
import { apenasDigitos, validarCnpj, validarCpf } from "@/lib/format";

const textoOpcional = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().nullable().optional());
const numeroOpcional = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? v.replace(/\./g, "").replace(",", ".") : v),
  z.coerce.number().min(0).nullable().optional(),
);
const dataOpcional = z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.date().nullable().optional());

export const ORIGENS = ["Site", "Facebook Ads", "Instagram", "Google", "Portal ZAP", "Indicação", "Plantão", "WhatsApp", "Telefone", "Cadastro manual", "Outro"];
export const ESTADOS_CIVIS = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)"];
export const REGIMES_BENS_CASAMENTO = [
  "Casado(a) com comunhão total de bens",
  "Casado(a) com separação de bens",
  "Casado(a) com comunhão parcial de bens",
] as const;
export const REGIMES_TRABALHO = [
  "CLT",
  "Autônomo",
  "Empresário / Sócio",
  "Servidor Público",
  "Profissional Liberal",
  "Aposentado / Pensionista",
  "Outro",
];
export const OPCOES_3_ANOS_CARTEIRA = ["Sim", "Não", "Sem informação"] as const;
export const OPCOES_DEPENDENTES = ["Sim", "Não"] as const;
export const PARENTESCOS_DEPENDENTE = ["Filho(a)", "Enteado(a)", "Cônjuge / Companheiro(a)", "Pai / Mãe", "Irmão / Irmã", "Outro"] as const;
export const TIPOS_IMOVEL_LEAD = ["Novo", "Usado", "Novo e Usado"] as const;

export const dependenteSchema = z.object({
  nome: z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string()),
  cpf: z.preprocess(
    (v) => (typeof v === "string" ? apenasDigitos(v) || null : v),
    z.string().refine(validarCpf, "CPF do dependente inválido.").nullable().optional(),
  ),
  nascimento: textoOpcional,
  parentesco: textoOpcional,
});

export type DependenteDados = {
  nome: string;
  cpf?: string | null;
  nascimento?: string | null;
  parentesco?: string | null;
};

export function normalizarDependentesBanco(raw: unknown): DependenteDados[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      nome: typeof item.nome === "string" ? item.nome : "",
      cpf: typeof item.cpf === "string" ? item.cpf : "",
      nascimento: typeof item.nascimento === "string" ? item.nascimento : "",
      parentesco: typeof item.parentesco === "string" ? item.parentesco : "",
    }));
}

export function ehAutonomoTexto(regime?: string | null, profissao?: string | null) {
  const norm = (s?: string | null) =>
    (s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return norm(regime).includes("autonomo") || norm(profissao).includes("autonomo");
}

export function ehCasadoTexto(estadoCivil?: string | null) {
  return (estadoCivil ?? "").trim().toLowerCase().startsWith("casado");
}

export function extrairRegimeBens(estadoCivil?: string | null): string {
  if (!estadoCivil) return "";
  return REGIMES_BENS_CASAMENTO.find((r) => r.toLowerCase() === estadoCivil.trim().toLowerCase()) ?? "";
}

export function normalizarEstadoCivilBase(estadoCivil?: string | null): string {
  if (!estadoCivil) return "";
  return ehCasadoTexto(estadoCivil) ? "Casado(a)" : estadoCivil;
}

export function combinarEstadoCivilComRegime(estadoCivil?: string | null, regimeBens?: string | null): string | null {
  const base = estadoCivil?.trim() || "";
  if (!base) return null;
  if (ehCasadoTexto(base)) {
    return regimeBens?.trim() || extrairRegimeBens(base) || base;
  }
  return base;
}

/**
 * Verifica os campos obrigatórios completos do cadastro do cliente (usado como trava
 * antes de avançar um Pré-cadastro para "Aguardando correspondente").
 */
export function camposObrigatoriosFaltandoCliente(
  p: {
    tipoPessoa?: string | null;
    nome?: string | null;
    razaoSocial?: string | null;
    cpf?: string | null;
    cnpj?: string | null;
    nascimento?: Date | string | null;
    rg?: string | null;
    regimeTrabalho?: string | null;
    profissao?: string | null;
    ocupacao?: string | null;
    rendaFamiliar?: unknown;
    tem3AnosCarteira?: string | null;
    telefone?: string | null;
    email?: string | null;
    estadoCivil?: string | null;
    possuiDependentes?: string | null;
    dependentes?: unknown;
  },
  rendaFallback?: unknown,
): string[] {
  const faltando: string[] = [];
  if (!p.nome?.trim() || p.nome.trim().length < 3) faltando.push("Nome completo");
  if (!p.nascimento) faltando.push("Data de nascimento");
  if (p.tipoPessoa === "PJ") {
    if (!p.cnpj?.trim()) faltando.push("CNPJ");
    if (!p.razaoSocial?.trim()) faltando.push("Razão Social");
  } else {
    if (!p.cpf?.trim()) faltando.push("CPF");
  }
  if (!p.rg?.trim()) faltando.push("RG");
  if (!p.regimeTrabalho?.trim()) faltando.push("Regime de trabalho / Autônomo");
  if (!p.profissao?.trim()) faltando.push("Profissão");
  if (ehAutonomoTexto(p.regimeTrabalho, p.profissao) && !p.ocupacao?.trim()) {
    faltando.push("Ocupação (Autônomo)");
  }
  const renda = Number(p.rendaFamiliar ?? rendaFallback ?? 0);
  if (!Number.isFinite(renda) || renda <= 0) faltando.push("Renda");
  if (!p.tem3AnosCarteira?.trim()) faltando.push("Tem 3 anos de carteira assinada?");
  if (!p.telefone || apenasDigitos(p.telefone).length < 10) faltando.push("Telefone");
  if (!p.email?.trim()) faltando.push("E-mail");
  if (!p.estadoCivil?.trim()) {
    faltando.push("Estado civil");
  } else if (ehCasadoTexto(p.estadoCivil) && !extrairRegimeBens(p.estadoCivil)) {
    faltando.push("Regime de bens do casamento");
  }
  if (!p.possuiDependentes?.trim()) {
    faltando.push("Possui dependente(s)?");
  } else if (p.possuiDependentes === "Sim") {
    const deps = normalizarDependentesBanco(p.dependentes);
    if (deps.length === 0) {
      faltando.push("Dados dos dependentes");
    } else {
      const incompleto = deps.some(
        (d) =>
          !d.nome?.trim() ||
          d.nome.trim().length < 2 ||
          !d.nascimento?.trim() ||
          !d.cpf?.trim() ||
          !validarCpf(apenasDigitos(d.cpf)) ||
          !d.parentesco?.trim(),
      );
      if (incompleto) {
        faltando.push("Dados completos dos dependentes (Nome, Nascimento, CPF e Parentesco)");
      }
    }
  }
  return faltando;
}

const textoObrigatorio = (msg: string) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().min(1, msg));

function validarRegrasCondicionais(
  d: {
    regimeTrabalho?: string | null;
    profissao?: string | null;
    ocupacao?: string | null;
    estadoCivil?: string | null;
    regimeBens?: string | null;
    possuiDependentes?: string | null;
    dependentes?: DependenteDados[];
  },
  ctx: z.RefinementCtx,
) {
  if (ehAutonomoTexto(d.regimeTrabalho, d.profissao) && !d.ocupacao?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["ocupacao"],
      message: "Para autônomo, informe a ocupação / atividade exercida.",
    });
  }
  if (ehCasadoTexto(d.estadoCivil) && !d.regimeBens?.trim() && !extrairRegimeBens(d.estadoCivil)) {
    ctx.addIssue({
      code: "custom",
      path: ["regimeBens"],
      message: "Selecione o regime de bens do casamento.",
    });
  }
  if (d.possuiDependentes === "Sim") {
    if (!d.dependentes || d.dependentes.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["dependentes"],
        message: "Adicione pelo menos um dependente.",
      });
    } else {
      d.dependentes.forEach((dep, idx) => {
        if (!dep.nome || dep.nome.trim().length < 2) {
          ctx.addIssue({
            code: "custom",
            path: ["dependentes", idx, "nome"],
            message: "Informe o nome do dependente.",
          });
        }
        if (!dep.nascimento?.trim()) {
          ctx.addIssue({
            code: "custom",
            path: ["dependentes", idx, "nascimento"],
            message: "Informe a data de nascimento.",
          });
        }
        if (!dep.cpf?.trim()) {
          ctx.addIssue({
            code: "custom",
            path: ["dependentes", idx, "cpf"],
            message: "Informe o CPF do dependente.",
          });
        }
        if (!dep.parentesco?.trim()) {
          ctx.addIssue({
            code: "custom",
            path: ["dependentes", idx, "parentesco"],
            message: "Informe o parentesco.",
          });
        }
      });
    }
  }
}

function validarLeadCompleto(
  d: {
    tipoPessoa?: "PF" | "PJ";
    cpf?: string | null;
    cnpj?: string | null;
    razaoSocial?: string | null;
    email?: string | null;
    rg?: string | null;
    nascimento?: Date | null;
    estadoCivil?: string | null;
    regimeBens?: string | null;
    regimeTrabalho?: string | null;
    profissao?: string | null;
    ocupacao?: string | null;
    tem3AnosCarteira?: string | null;
    possuiDependentes?: string | null;
    dependentes?: DependenteDados[];
    rendaFamiliar?: number | null;
  },
  ctx: z.RefinementCtx,
) {
  validarRegrasCondicionais(d, ctx);
  if (d.tipoPessoa === "PJ") {
    if (!d.cnpj) ctx.addIssue({ code: "custom", path: ["cnpj"], message: "Informe o CNPJ." });
    if (!d.razaoSocial?.trim()) ctx.addIssue({ code: "custom", path: ["razaoSocial"], message: "Informe a Razão Social." });
  } else {
    if (!d.cpf) ctx.addIssue({ code: "custom", path: ["cpf"], message: "Informe o CPF." });
  }
  if (!d.nascimento) ctx.addIssue({ code: "custom", path: ["nascimento"], message: "Informe a data de nascimento." });
  if (!d.rg?.trim()) ctx.addIssue({ code: "custom", path: ["rg"], message: "Informe o RG." });
  if (!d.regimeTrabalho?.trim()) ctx.addIssue({ code: "custom", path: ["regimeTrabalho"], message: "Informe o regime de trabalho (ex.: CLT, Autônomo…)." });
  if (!d.profissao?.trim()) ctx.addIssue({ code: "custom", path: ["profissao"], message: "Informe a profissão." });
  if (d.rendaFamiliar === null || d.rendaFamiliar === undefined || d.rendaFamiliar <= 0) {
    ctx.addIssue({ code: "custom", path: ["rendaFamiliar"], message: "Informe a renda." });
  }
  if (!d.tem3AnosCarteira?.trim()) {
    ctx.addIssue({ code: "custom", path: ["tem3AnosCarteira"], message: "Informe se tem 3 anos de carteira assinada." });
  }
  if (!d.email?.trim()) ctx.addIssue({ code: "custom", path: ["email"], message: "Informe o e-mail." });
  if (!d.estadoCivil?.trim()) ctx.addIssue({ code: "custom", path: ["estadoCivil"], message: "Informe o estado civil." });
  if (!d.possuiDependentes?.trim()) {
    ctx.addIssue({ code: "custom", path: ["possuiDependentes"], message: "Informe se possui dependente(s)." });
  }
}

export const pessoaCampos = {
  tipoPessoa: z.enum(["PF", "PJ"]).default("PF"),
  nome: textoObrigatorio("Informe o nome.").pipe(z.string().min(3, "Informe o nome completo (mín. 3 caracteres).")),
  razaoSocial: textoOpcional,
  email: z.preprocess((v) => (v === "" ? null : v), z.string().trim().email("E-mail inválido.").nullable().optional()),
  telefone: z
    .string()
    .transform(apenasDigitos)
    .refine((v) => v.length >= 10 && v.length <= 13, "Telefone com DDD (10 ou 11 dígitos)."),
  cpf: z.preprocess(
    (v) => (typeof v === "string" ? apenasDigitos(v) || null : v),
    z.string().refine(validarCpf, "CPF inválido.").nullable().optional(),
  ),
  cnpj: z.preprocess(
    (v) => (typeof v === "string" ? apenasDigitos(v) || null : v),
    z.string().refine(validarCnpj, "CNPJ inválido.").nullable().optional(),
  ),
  rg: textoOpcional,
  orgaoEmissor: textoOpcional,
  nacionalidade: textoOpcional,
  naturalidade: textoOpcional,
  nomeMae: textoOpcional,
  nomeConjuge: textoOpcional,
  cpfConjuge: z.preprocess(
    (v) => (typeof v === "string" ? apenasDigitos(v) || null : v),
    z.string().refine(validarCpf, "CPF do cônjuge inválido.").nullable().optional(),
  ),
  rendaFamiliar: numeroOpcional,
  estadoCivil: textoOpcional,
  regimeBens: textoOpcional,
  regimeTrabalho: textoOpcional,
  profissao: textoOpcional,
  ocupacao: textoOpcional,
  empresaTrabalho: textoOpcional,
  dataAdmissao: dataOpcional,
  tem3AnosCarteira: textoOpcional,
  possuiDependentes: textoOpcional,
  dependentes: z.array(dependenteSchema).max(20).optional().default([]),
  nascimento: dataOpcional,
  cep: z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) || null : v), z.string().length(8, "CEP com 8 dígitos.").nullable().optional()),
  endereco: textoOpcional,
  numero: textoOpcional,
  complemento: textoOpcional,
  bairro: textoOpcional,
  cidade: textoOpcional,
  uf: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() || null : v), z.string().length(2).nullable().optional()),
  observacoes: textoOpcional,
};

const tags = z.preprocess(
  (v) => (typeof v === "string" ? v.split(",").map((t) => t.trim()).filter(Boolean) : v),
  z.array(z.string().max(30)).max(15).default([]),
);

const novoLeadBase = z.object({
  ...pessoaCampos,
  empreendimentoId: z.string().min(1, "Escolha o empreendimento."),
  tipoImovel: textoOpcional,
  origem: z.string().trim().min(2).default("Cadastro manual"),
  midia: textoOpcional,
  pdv: textoOpcional,
  tags,
  corretorId: textoOpcional,
});

export const novoLeadSchema = novoLeadBase.superRefine(validarLeadCompleto);

/** Lead criado no painel Consórcio: empreendimento opcional. */
export const novoLeadSemEmpreendimentoSchema = novoLeadBase.extend({ empreendimentoId: textoOpcional }).superRefine(validarLeadCompleto);

export const dadosLeadSchema = z
  .object({
    ...pessoaCampos,
    empreendimentoId: textoOpcional,
    tipoImovel: textoOpcional,
    origem: z.string().trim().min(2),
    midia: textoOpcional,
    pdv: textoOpcional,
    tags,
  })
  .superRefine(validarLeadCompleto);

export const dadosPessoaSchema = z.object({ ...pessoaCampos }).superRefine(validarRegrasCondicionais);

export const interacaoSchema = z.object({
  tipo: z.enum(["ANOTACAO", "WHATSAPP", "LIGACAO", "EMAIL", "VISITA", "SMS"]),
  texto: z.string().trim().min(2, "Descreva a interação."),
  anexoUrl: z.preprocess((v) => (v === "" ? null : v), z.string().url("Link do anexo inválido.").nullable().optional()),
});

export const tarefaSchema = z.object({
  titulo: z.string().trim().min(2, "Informe o título."),
  tipo: z.enum(["TAREFA", "VISITA", "LIGACAO", "WHATSAPP", "EMAIL"]).default("TAREFA"),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  hora: z.string().regex(/^\d{2}:\d{2}$/, "Informe a hora."),
  prioridade: z.enum(["BAIXA", "MEDIA", "ALTA"]).default("MEDIA"),
  responsavelId: textoOpcional,
});

export const GRUPOS = { novos: "Novos (7 dias)", ativos: "Ativos", finalizados: "Vendas", perdidos: "Perdidos" } as const;

export const filtroLeadsSchema = z.object({
  q: z.string().trim().optional().catch(undefined),
  situacao: z.string().optional().catch(undefined),
  empreendimento: z.string().optional().catch(undefined),
  origem: z.string().optional().catch(undefined),
  corretor: z.string().optional().catch(undefined),
  grupo: z.enum(["novos", "ativos", "finalizados", "perdidos"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).default(1).catch(1),
});

export type FiltroLeads = z.infer<typeof filtroLeadsSchema>;
