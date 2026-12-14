-- Adiciona lista estruturada de dependentes (JSON) na tabela Pessoa.
ALTER TABLE "Pessoa"
  ADD COLUMN IF NOT EXISTS "dependentes" JSONB;
