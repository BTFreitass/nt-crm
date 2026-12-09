-- Adiciona campos completos cadastrais, profissionais (ocupação para autônomo,
-- regime de trabalho, empresa, data de admissão) e observações na tabela Pessoa.
ALTER TABLE "Pessoa"
  ADD COLUMN IF NOT EXISTS "rg" TEXT,
  ADD COLUMN IF NOT EXISTS "orgaoEmissor" TEXT,
  ADD COLUMN IF NOT EXISTS "nacionalidade" TEXT,
  ADD COLUMN IF NOT EXISTS "naturalidade" TEXT,
  ADD COLUMN IF NOT EXISTS "nomeMae" TEXT,
  ADD COLUMN IF NOT EXISTS "nomeConjuge" TEXT,
  ADD COLUMN IF NOT EXISTS "cpfConjuge" TEXT,
  ADD COLUMN IF NOT EXISTS "regimeTrabalho" TEXT,
  ADD COLUMN IF NOT EXISTS "ocupacao" TEXT,
  ADD COLUMN IF NOT EXISTS "empresaTrabalho" TEXT,
  ADD COLUMN IF NOT EXISTS "dataAdmissao" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "complemento" TEXT,
  ADD COLUMN IF NOT EXISTS "observacoes" TEXT;
