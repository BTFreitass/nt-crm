-- Adiciona preferência de tipo de imóvel no Lead ("Novo", "Usado" ou "Novo e Usado").
ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "tipoImovel" TEXT;
