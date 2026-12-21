CREATE TABLE IF NOT EXISTS "TermoVisita" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "corretorId" TEXT NOT NULL,
  "tokenPublico" TEXT NOT NULL,
  "clienteNome" TEXT NOT NULL,
  "clienteCpf" TEXT,
  "clienteTelefone" TEXT,
  "empreendimentoNome" TEXT NOT NULL,
  "imovelDescricao" TEXT,
  "dataVisita" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "observacoes" TEXT,
  "assinaturaDataUrl" TEXT,
  "assinadoEm" TIMESTAMP(3),
  "ipAssinatura" TEXT,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TermoVisita_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TermoVisita_tokenPublico_key" ON "TermoVisita"("tokenPublico");
CREATE INDEX IF NOT EXISTS "TermoVisita_empresaId_leadId_idx" ON "TermoVisita"("empresaId", "leadId");
CREATE INDEX IF NOT EXISTS "TermoVisita_empresaId_corretorId_idx" ON "TermoVisita"("empresaId", "corretorId");
