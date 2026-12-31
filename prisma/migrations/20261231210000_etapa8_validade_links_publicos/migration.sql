-- Etapa 8.5: validade e revogação para links públicos de simulações, comparadores e propostas (estritamente aditiva).
ALTER TABLE "Reserva"
  ADD COLUMN IF NOT EXISTS "linkPublicoRevogadoEm" TIMESTAMP(3);

ALTER TABLE "SimulacaoConsorcio"
  ADD COLUMN IF NOT EXISTS "expiraEm" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "revogadoEm" TIMESTAMP(3);

ALTER TABLE "SimulacaoFinanciamento"
  ADD COLUMN IF NOT EXISTS "expiraEm" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "revogadoEm" TIMESTAMP(3);

ALTER TABLE "ComparadorProposta"
  ADD COLUMN IF NOT EXISTS "expiraEm" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "revogadoEm" TIMESTAMP(3);
