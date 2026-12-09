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
export const REGIMES_TRABALHO = [
  "CLT",
  "Autônomo",
  "Empresário / Sócio",
  "Servidor Público",
  "Profissional Liberal",
  "Aposentado / Pensionista",
  "Outro",
];

export function ehAutonomoTexto(regime?: string | null, profissao?: string | null) {
  const norm = (s?: string | null) =>
    (s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return norm(regime).includes("autonomo") || norm(profissao).includes("autonomo");
}

const textoObrigatorio = (msg: string) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().min(1, msg));

function validarAutonomo(
  d: { regimeTrabalho?: string | null; profissao?: string | null; ocupacao?: string | null },
  ctx: z.RefinementCtx,
) {
  if (ehAutonomoTexto(d.regimeTrabalho, d.profissao) && !d.ocupacao?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["ocupacao"],
      message: "Para autônomo, informe a ocupação / atividade exercida.",
    });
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
    orgaoEmissor?: string | null;
    nascimento?: Date | null;
    estadoCivil?: string | null;
    nacionalidade?: string | null;
    naturalidade?: string | null;
    nomeMae?: string | null;
    nomeConjuge?: string | null;
    cpfConjuge?: string | null;
    regimeTrabalho?: string | null;
    profissao?: string | null;
    ocupacao?: string | null;
    empresaTrabalho?: string | null;
    dataAdmissao?: Date | null;
    rendaFamiliar?: number | null;
    cep?: string | null;
    endereco?: string | null;
    numero?: string | null;
    bairro?: string | null;
    cidade?: string | null;
    uf?: string | null;
    observacoes?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  validarAutonomo(d, ctx);
  if (d.tipoPessoa === "PJ") {
    if (!d.cnpj) ctx.addIssue({ code: "custom", path: ["cnpj"], message: "Informe o CNPJ." });
    if (!d.razaoSocial?.trim()) ctx.addIssue({ code: "custom", path: ["razaoSocial"], message: "Informe a Razão Social." });
  } else {
    if (!d.cpf) ctx.addIssue({ code: "custom", path: ["cpf"], message: "Informe o CPF." });
  }
  if (!d.email?.trim()) ctx.addIssue({ code: "custom", path: ["email"], message: "Informe o e-mail." });
  if (!d.rg?.trim()) ctx.addIssue({ code: "custom", path: ["rg"], message: "Informe o RG." });
  if (!d.orgaoEmissor?.trim()) ctx.addIssue({ code: "custom", path: ["orgaoEmissor"], message: "Informe o órgão emissor." });
  if (!d.nascimento) ctx.addIssue({ code: "custom", path: ["nascimento"], message: "Informe a data de nascimento." });
  if (!d.estadoCivil?.trim()) ctx.addIssue({ code: "custom", path: ["estadoCivil"], message: "Informe o estado civil." });
  if (!d.nacionalidade?.trim()) ctx.addIssue({ code: "custom", path: ["nacionalidade"], message: "Informe a nacionalidade." });
  if (!d.naturalidade?.trim()) ctx.addIssue({ code: "custom", path: ["naturalidade"], message: "Informe a naturalidade." });
  if (!d.nomeMae?.trim()) ctx.addIssue({ code: "custom", path: ["nomeMae"], message: "Informe o nome da mãe." });

  const temConjuge = d.estadoCivil === "Casado(a)" || d.estadoCivil === "União estável";
  if (temConjuge) {
    if (!d.nomeConjuge?.trim()) ctx.addIssue({ code: "custom", path: ["nomeConjuge"], message: "Informe o nome do cônjuge." });
    if (!d.cpfConjuge) ctx.addIssue({ code: "custom", path: ["cpfConjuge"], message: "Informe o CPF do cônjuge." });
  }

  if (!d.regimeTrabalho?.trim()) ctx.addIssue({ code: "custom", path: ["regimeTrabalho"], message: "Informe o regime de trabalho." });
  if (!d.profissao?.trim()) ctx.addIssue({ code: "custom", path: ["profissao"], message: "Informe a profissão." });
  const semEmpregador = ehAutonomoTexto(d.regimeTrabalho, d.profissao) || d.regimeTrabalho === "Aposentado / Pensionista";
  if (!semEmpregador && !d.empresaTrabalho?.trim()) {
    ctx.addIssue({ code: "custom", path: ["empresaTrabalho"], message: "Informe a empresa onde trabalha." });
  }
  if (!d.dataAdmissao) ctx.addIssue({ code: "custom", path: ["dataAdmissao"], message: "Informe a data de admissão / início." });
  if (d.rendaFamiliar === null || d.rendaFamiliar === undefined || d.rendaFamiliar <= 0) {
    ctx.addIssue({ code: "custom", path: ["rendaFamiliar"], message: "Informe a renda familiar." });
  }
  if (!d.cep) ctx.addIssue({ code: "custom", path: ["cep"], message: "Informe o CEP." });
  if (!d.endereco?.trim()) ctx.addIssue({ code: "custom", path: ["endereco"], message: "Informe o endereço." });
  if (!d.numero?.trim()) ctx.addIssue({ code: "custom", path: ["numero"], message: "Informe o número." });
  if (!d.bairro?.trim()) ctx.addIssue({ code: "custom", path: ["bairro"], message: "Informe o bairro." });
  if (!d.cidade?.trim()) ctx.addIssue({ code: "custom", path: ["cidade"], message: "Informe a cidade." });
  if (!d.uf?.trim()) ctx.addIssue({ code: "custom", path: ["uf"], message: "Informe a UF." });
  if (!d.observacoes?.trim()) ctx.addIssue({ code: "custom", path: ["observacoes"], message: "Informe as observações gerais do cliente." });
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
  regimeTrabalho: textoOpcional,
  profissao: textoOpcional,
  ocupacao: textoOpcional,
  empresaTrabalho: textoOpcional,
  dataAdmissao: dataOpcional,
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
    origem: z.string().trim().min(2),
    midia: textoOpcional,
    pdv: textoOpcional,
    tags,
  })
  .superRefine(validarLeadCompleto);

export const dadosPessoaSchema = z.object({ ...pessoaCampos }).superRefine(validarAutonomo);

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
