-- Etapa 6.8: salvar o plano de parcelamento da entrada junto da simulação de financiamento (estritamente aditiva)
ALTER TABLE "SimulacaoFinanciamento"
  ADD COLUMN IF NOT EXISTS "planoEntrada" JSONB;
