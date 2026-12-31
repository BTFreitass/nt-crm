-- AlterEnum (aditivo: mantém todos os valores existentes intactos)
ALTER TYPE "TipoInteracao" ADD VALUE IF NOT EXISTS 'REUNIAO';

-- AlterTable (aditivo: adiciona suporte a duração, término, participante Gestor/Coordenador, cliente, local, descrição e cor)
ALTER TABLE "Tarefa"
  ADD COLUMN IF NOT EXISTS "dataFim" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "duracaoMinutos" INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS "participanteId" TEXT,
  ADD COLUMN IF NOT EXISTS "clienteNome" TEXT,
  ADD COLUMN IF NOT EXISTS "local" TEXT,
  ADD COLUMN IF NOT EXISTS "descricao" TEXT,
  ADD COLUMN IF NOT EXISTS "cor" TEXT;

-- Backfill seguro de dataFim apenas para registros antigos sem dataFim
UPDATE "Tarefa"
SET "dataFim" = "dataHora" + ("duracaoMinutos" || ' minutes')::interval
WHERE "dataFim" IS NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Tarefa_empresaId_participanteId_dataHora_idx" ON "Tarefa"("empresaId", "participanteId", "dataHora");
CREATE INDEX IF NOT EXISTS "Tarefa_empresaId_dataHora_idx" ON "Tarefa"("empresaId", "dataHora");

-- AddForeignKey (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Tarefa_participanteId_fkey'
  ) THEN
    ALTER TABLE "Tarefa"
      ADD CONSTRAINT "Tarefa_participanteId_fkey"
      FOREIGN KEY ("participanteId") REFERENCES "Usuario"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
