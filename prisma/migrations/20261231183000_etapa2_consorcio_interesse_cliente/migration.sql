-- Etapa 2.2: registra a escolha de interesse do cliente em campos próprios sem alterar os parâmetros/status da simulação.
ALTER TABLE "SimulacaoConsorcio"
  ADD COLUMN IF NOT EXISTS "interesseClienteNivel" TEXT,
  ADD COLUMN IF NOT EXISTS "interesseClienteValor" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "interesseClienteParcela" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "interesseClienteEm" TIMESTAMP(3);
