-- Suite de 22 melhorias (Ondas 1 a 6)
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "portalConfig" JSONB;

ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "onlineRoleta" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "PreCadastro" ADD COLUMN IF NOT EXISTS "tokenAcompanhamento" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "PreCadastro_tokenAcompanhamento_key" ON "PreCadastro"("tokenAcompanhamento");

ALTER TABLE "AssinaturaDocumento" ADD COLUMN IF NOT EXISTS "preCadastroId" TEXT;
CREATE INDEX IF NOT EXISTS "AssinaturaDocumento_empresaId_preCadastroId_idx" ON "AssinaturaDocumento"("empresaId", "preCadastroId");

ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "parcelasPagas" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "etapaPosVenda" TEXT NOT NULL DEFAULT 'ATIVO';
ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "contempladaEm" TIMESTAMP(3);
ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "faturadaEm" TIMESTAMP(3);
ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "bemAdquirido" TEXT;
ALTER TABLE "ConsorcioCota" ADD COLUMN IF NOT EXISTS "lancesOfertados" JSONB;

ALTER TABLE "GrupoConsorcio" ADD COLUMN IF NOT EXISTS "diaAssembleia" INTEGER;
ALTER TABLE "GrupoConsorcio" ADD COLUMN IF NOT EXISTS "historicoLances" JSONB;

CREATE TABLE IF NOT EXISTS "ComparadorProposta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "corretorId" TEXT NOT NULL,
    "leadId" TEXT,
    "tokenPublico" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "clienteNome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'IMOVEIS',
    "itens" JSONB NOT NULL,
    "visualizacoes" INTEGER NOT NULL DEFAULT 0,
    "ultimaVisualizacaoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComparadorProposta_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ComparadorProposta_tokenPublico_key" ON "ComparadorProposta"("tokenPublico");
CREATE INDEX IF NOT EXISTS "ComparadorProposta_empresaId_corretorId_idx" ON "ComparadorProposta"("empresaId", "corretorId");
CREATE INDEX IF NOT EXISTS "ComparadorProposta_empresaId_leadId_idx" ON "ComparadorProposta"("empresaId", "leadId");

CREATE TABLE IF NOT EXISTS "PushSubscription" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX IF NOT EXISTS "PushSubscription_empresaId_usuarioId_idx" ON "PushSubscription"("empresaId", "usuarioId");
