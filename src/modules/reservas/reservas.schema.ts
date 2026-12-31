import { z } from "zod";
import { apenasDigitos, validarCpf } from "@/lib/format";
import { preprocessDinheiroObrigatorio } from "@/lib/numero";
import { serieSchema } from "@/modules/precos/precos.schema";

const dinheiro = z.preprocess(
  preprocessDinheiroObrigatorio,
  z.coerce.number({ message: "Valor inválido." }).positive("Informe o valor.").max(999_999_999),
);
const cpfOpcional = z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) || null : v), z.string().refine(validarCpf, "CPF inválido.").nullable().optional());

export const pessoaNovaSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome do cliente."),
  cpf: z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) : v), z.string().refine(validarCpf, "CPF inválido.")),
  telefone: z.string().transform(apenasDigitos).refine((v) => v.length >= 10, "Telefone com DDD."),
  email: z.preprocess((v) => (v === "" ? null : v), z.string().email("E-mail inválido.").nullable().optional()),
});

export const associadoSchema = z.object({
  tipo: z.enum(["CONJUGE", "COMPOSITOR_RENDA", "COCOMPRADOR"]),
  nome: z.string().trim().min(3, "Informe o nome do associado."),
  cpf: cpfOpcional,
  telefone: z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) || null : v), z.string().nullable().optional()),
});

const seriesValidas = z
  .array(serieSchema)
  .min(1, "Inclua pelo menos uma série.")
  .refine((s) => Math.abs(s.reduce((a, x) => a + x.percentual, 0) - 100) < 0.001, "A soma dos percentuais da condição precisa dar 100%.");

export const novaReservaSchema = z
  .object({
    unidadeId: z.string().min(1),
    leadId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
    pessoa: pessoaNovaSchema.optional(),
    corretorId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
    preCadastroId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
    associados: z.array(associadoSchema).max(5).default([]),
    valorTotal: dinheiro,
    series: seriesValidas,
    observacoes: z.preprocess((v) => (v === "" ? null : v), z.string().max(2000).nullable().optional()),
  })
  .refine((d) => d.leadId || d.pessoa, { message: "Escolha um lead ou cadastre o cliente.", path: ["leadId"] });

export const condicaoSchema = z.object({ valorTotal: dinheiro, series: seriesValidas });

export const filtroReservasSchema = z.object({
  q: z.string().trim().optional().catch(undefined),
  situacao: z.string().optional().catch(undefined),
  empreendimento: z.string().optional().catch(undefined),
  status: z.enum(["ativas", "vendidas", "canceladas", "pendentes"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).default(1).catch(1),
});
