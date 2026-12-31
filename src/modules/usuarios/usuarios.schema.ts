import { z } from "zod";
import { apenasDigitos } from "@/lib/format";

export const PERFIS_CADASTRAVEIS = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR", "CORRESPONDENTE", "CONSORCIO", "PDV"] as const;

const opcional = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().nullable());

export const usuarioSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  telefone: z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) || null : v), z.string().nullable().optional()),
  creci: opcional.optional(),
  imobiliariaId: opcional.optional(),
  correspondenteId: opcional.optional(),
  perfis: z.array(z.enum(PERFIS_CADASTRAVEIS)).min(1, "Escolha pelo menos um perfil."),
  ativo: z.boolean().default(true),
  senha: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").optional()),
  gerarSenhaAleatoria: z.boolean().optional(),
});

export const trocarSenhaSchema = z
  .object({
    atual: z.string().min(1, "Informe a senha atual."),
    nova: z.string().min(8, "A nova senha precisa ter pelo menos 8 caracteres."),
    confirmacao: z.string(),
  })
  .refine((d) => d.nova === d.confirmacao, { message: "As senhas não conferem.", path: ["confirmacao"] });
