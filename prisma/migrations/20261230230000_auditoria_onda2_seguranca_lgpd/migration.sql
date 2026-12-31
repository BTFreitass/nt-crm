-- Onda 2 (Auditoria de Segurança & LGPD): Rate limit persistente, expiração/revogação de links públicos,
-- token público de proposta (Reserva) e isolamento de locações por corretor.

ALTER TABLE "PreCadastro" ADD COLUMN IF NOT EXISTS "tokenAcompanhamentoExpiraEm" TIMESTAMP(3);

ALTER TABLE "Reserva" ADD COLUMN IF NOT EXISTS "tokenPublico" TEXT;
UPDATE "Reserva"
   SET "tokenPublico" = md5(random()::text || "id" || clock_timestamp()::text)
 WHERE "tokenPublico" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "Reserva_tokenPublico_key" ON "Reserva"("tokenPublico");

ALTER TABLE "AssinaturaDocumento" ADD COLUMN IF NOT EXISTS "cpfInformado" TEXT;
ALTER TABLE "AssinaturaDocumento" ADD COLUMN IF NOT EXISTS "expiraEm" TIMESTAMP(3);
ALTER TABLE "AssinaturaDocumento" ADD COLUMN IF NOT EXISTS "revogadoEm" TIMESTAMP(3);

ALTER TABLE "TermoVisita" ADD COLUMN IF NOT EXISTS "expiraEm" TIMESTAMP(3);
ALTER TABLE "TermoVisita" ADD COLUMN IF NOT EXISTS "revogadoEm" TIMESTAMP(3);

ALTER TABLE "ContratoLocacao" ADD COLUMN IF NOT EXISTS "corretorId" TEXT;
CREATE INDEX IF NOT EXISTS "ContratoLocacao_empresaId_corretorId_idx" ON "ContratoLocacao"("empresaId", "corretorId");

CREATE TABLE IF NOT EXISTS "RateLimitRegistro" (
  "chave" TEXT NOT NULL,
  "contador" INTEGER NOT NULL DEFAULT 0,
  "janelaAte" TIMESTAMP(3) NOT NULL,
  "strikes" INTEGER NOT NULL DEFAULT 0,
  "bloqueadoAte" TIMESTAMP(3),
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RateLimitRegistro_pkey" PRIMARY KEY ("chave")
);

CREATE INDEX IF NOT EXISTS "RateLimitRegistro_janelaAte_idx" ON "RateLimitRegistro"("janelaAte");
CREATE INDEX IF NOT EXISTS "RateLimitRegistro_bloqueadoAte_idx" ON "RateLimitRegistro"("bloqueadoAte");
