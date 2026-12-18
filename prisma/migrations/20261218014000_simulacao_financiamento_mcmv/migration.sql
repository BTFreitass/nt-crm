-- Simulador MCMV / Caixa com link público de proposta e rastreio de visualizações pelo cliente.
CREATE TABLE IF NOT EXISTS "SimulacaoFinanciamento" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "corretorId" TEXT NOT NULL,
  "leadId" TEXT,
  "preCadastroId" TEXT,
  "tokenPublico" TEXT NOT NULL,
  "clienteNome" TEXT NOT NULL,
  "clienteTelefone" TEXT,
  "empreendimentoNome" TEXT,
  "valorImovel" DECIMAL(14,2) NOT NULL,
  "rendaFamiliar" DECIMAL(14,2) NOT NULL,
  "entrada" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "fgts" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "subsidio" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "valorFinanciado" DECIMAL(14,2) NOT NULL,
  "prazoMeses" INTEGER NOT NULL DEFAULT 420,
  "taxaJurosAa" DECIMAL(6,3) NOT NULL,
  "faixaMcmv" TEXT NOT NULL,
  "primeiraParcelaSac" DECIMAL(14,2) NOT NULL,
  "parcelaPrice" DECIMAL(14,2) NOT NULL,
  "visualizacoes" INTEGER NOT NULL DEFAULT 0,
  "ultimaVisualizacaoEm" TIMESTAMP(3),
  "historicoVisualizacoes" JSONB,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SimulacaoFinanciamento_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SimulacaoFinanciamento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SimulacaoFinanciamento_corretorId_fkey" FOREIGN KEY ("corretorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "SimulacaoFinanciamento_tokenPublico_key" ON "SimulacaoFinanciamento"("tokenPublico");
CREATE INDEX IF NOT EXISTS "SimulacaoFinanciamento_empresaId_leadId_idx" ON "SimulacaoFinanciamento"("empresaId", "leadId");
CREATE INDEX IF NOT EXISTS "SimulacaoFinanciamento_empresaId_preCadastroId_idx" ON "SimulacaoFinanciamento"("empresaId", "preCadastroId");
