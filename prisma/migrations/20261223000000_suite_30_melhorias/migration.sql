-- Suite de 30 melhorias (Ondas A a E)
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "pixelMetaId" TEXT;
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "googleTagId" TEXT;
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "templateApresentacaoConsorcio" JSONB;
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "codigoIndicacao" TEXT;
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "indicadaPorEmpresaId" TEXT;
ALTER TABLE "Empresa" ADD COLUMN IF NOT EXISTS "creditosIndicacao" DECIMAL(14,2) NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS "Empresa_codigoIndicacao_key" ON "Empresa"("codigoIndicacao");

ALTER TABLE "PreCadastro" ADD COLUMN IF NOT EXISTS "etiquetas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "SimulacaoConsorcio" ADD COLUMN IF NOT EXISTS "tempoPorSlide" JSONB;
ALTER TABLE "SimulacaoFinanciamento" ADD COLUMN IF NOT EXISTS "tempoPorSlide" JSONB;

CREATE TABLE IF NOT EXISTS "CartaContempladaVitrine" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "administradora" TEXT NOT NULL,
    "tipoBem" TEXT NOT NULL DEFAULT 'IMOVEL',
    "valorCredito" DECIMAL(14,2) NOT NULL,
    "valorEntrada" DECIMAL(14,2) NOT NULL,
    "parcelasRestantes" INTEGER NOT NULL,
    "valorParcela" DECIMAL(14,2) NOT NULL,
    "observacoes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DISPONIVEL',
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartaContempladaVitrine_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CartaContempladaVitrine_empresaId_status_idx" ON "CartaContempladaVitrine"("empresaId", "status");

CREATE TABLE IF NOT EXISTS "InvestimentoMarketing" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "canal" TEXT NOT NULL,
    "valorInvestido" DECIMAL(14,2) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvestimentoMarketing_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InvestimentoMarketing_empresaId_competencia_canal_key" ON "InvestimentoMarketing"("empresaId", "competencia", "canal");
CREATE INDEX IF NOT EXISTS "InvestimentoMarketing_empresaId_competencia_idx" ON "InvestimentoMarketing"("empresaId", "competencia");

CREATE TABLE IF NOT EXISTS "EquipeSquad" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL DEFAULT '#CFA456',
    "metaVgv" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "metaPastas" INTEGER NOT NULL DEFAULT 0,
    "membroIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EquipeSquad_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "EquipeSquad_empresaId_idx" ON "EquipeSquad"("empresaId");

CREATE TABLE IF NOT EXISTS "PesquisaAtendimento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "corretorId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "clienteNome" TEXT NOT NULL,
    "nota" INTEGER,
    "comentario" TEXT,
    "respondidaEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PesquisaAtendimento_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PesquisaAtendimento_token_key" ON "PesquisaAtendimento"("token");
CREATE INDEX IF NOT EXISTS "PesquisaAtendimento_empresaId_corretorId_idx" ON "PesquisaAtendimento"("empresaId", "corretorId");
