-- Adiciona campos de qualificação MCMV/Caixa na tabela Pessoa:
-- tem3AnosCarteira ("Sim" | "Não" | "Sem informação") e possuiDependentes ("Sim" | "Não").
ALTER TABLE "Pessoa"
  ADD COLUMN IF NOT EXISTS "tem3AnosCarteira" TEXT,
  ADD COLUMN IF NOT EXISTS "possuiDependentes" TEXT;
