import { z } from "zod";
import { CAMPOS_POR_PROCESSO } from "./workflow.campos";

export const PROCESSOS = ["LEAD", "PRECADASTRO", "RESERVA", "COMISSAO", "REPASSE", "ATENDIMENTO", "ASSISTENCIA"] as const;
/** Processos com workflow configurável nesta fase. */
export const PROCESSOS_ATIVOS = ["LEAD", "PRECADASTRO", "RESERVA", "REPASSE", "COMISSAO"] as const;

export const situacaoSchema = z
  .object({
    processo: z.enum(PROCESSOS),
    nome: z.string().trim().min(2, "Informe o nome da situação.").max(60),
    cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
    prazoHoras: z.coerce.number().int().min(1).max(8760).nullable().optional(),
    finaliza: z.boolean().default(false),
    cancela: z.boolean().default(false),
    permiteAnexoEtapa: z.boolean().default(false),
    bloqueiaCorretor: z.boolean().default(false),
    camposObrigatorios: z.array(z.string()).default([]),
    documentosObrigatorios: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    perfisPermitidos: z.array(z.enum(["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR", "CORRESPONDENTE", "CONSORCIO", "PDV", "CLIENTE"])).default([]),
  })
  .refine((d) => !(d.finaliza && d.cancela), { message: "Uma situação não pode finalizar e cancelar ao mesmo tempo.", path: ["cancela"] })
  .transform((d) => ({ ...d, camposObrigatorios: d.camposObrigatorios.filter((c) => c in (CAMPOS_POR_PROCESSO[d.processo] ?? {})) }));

export type SituacaoInput = z.input<typeof situacaoSchema>;
