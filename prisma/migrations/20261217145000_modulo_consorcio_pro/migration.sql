-- Módulo Consórcio Pro: Simulações salvas com link público e rastreio, Grupos/Administradoras e Gestão de Comissões/Estornos.

CREATE TABLE IF NOT EXISTS "SimulacaoConsorcio" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "corretorId" TEXT NOT NULL,
  "leadId" TEXT,
  "tokenPublico" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "clienteNome" TEXT NOT NULL,
  "clienteTelefone" TEXT,
  "clienteEmail" TEXT,
  "modo" TEXT NOT NULL DEFAULT 'NOVO',
  "tipoBem" TEXT NOT NULL DEFAULT 'IMOVEL',
  "administradora" TEXT NOT NULL,
  "valorCredito" DECIMAL(14,2) NOT NULL,
  "qtdCotas" INTEGER NOT NULL DEFAULT 1,
  "prazoMeses" INTEGER NOT NULL DEFAULT 180,
  "parcelaInicial" DECIMAL(14,2) NOT NULL,
  "parcelaPosContemplacao" DECIMAL(14,2) NOT NULL,
  "creditoLiquido" DECIMAL(14,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RASCUNHO',
  "parametros" JSONB NOT NULL,
  "visualizacoes" INTEGER NOT NULL DEFAULT 0,
  "ultimaVisualizacaoEm" TIMESTAMP(3),
  "historicoVisualizacoes" JSONB,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoEm" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SimulacaoConsorcio_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SimulacaoConsorcio_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SimulacaoConsorcio_corretorId_fkey" FOREIGN KEY ("corretorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "SimulacaoConsorcio_tokenPublico_key" ON "SimulacaoConsorcio"("tokenPublico");
CREATE INDEX IF NOT EXISTS "SimulacaoConsorcio_empresaId_status_idx" ON "SimulacaoConsorcio"("empresaId", "status");
CREATE INDEX IF NOT EXISTS "SimulacaoConsorcio_empresaId_corretorId_criadoEm_idx" ON "SimulacaoConsorcio"("empresaId", "corretorId", "criadoEm");

CREATE TABLE IF NOT EXISTS "GrupoConsorcio" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "administradora" TEXT NOT NULL,
  "codigoGrupo" TEXT NOT NULL,
  "tipoBem" TEXT NOT NULL DEFAULT 'IMOVEL',
  "valorCredito" DECIMAL(14,2) NOT NULL,
  "prazoMeses" INTEGER NOT NULL DEFAULT 180,
  "taxaAdmPct" DECIMAL(6,2) NOT NULL DEFAULT 18.5,
  "taxaAdesaoPct" DECIMAL(6,2) NOT NULL DEFAULT 0.5,
  "fundoReservaPct" DECIMAL(6,2) NOT NULL DEFAULT 3,
  "seguroMensalPct" DECIMAL(6,4) NOT NULL DEFAULT 0.061,
  "redutorParcelaPct" DECIMAL(6,2) NOT NULL DEFAULT 50,
  "embutidoMaxPct" DECIMAL(6,2) NOT NULL DEFAULT 25,
  "participantes" INTEGER,
  "assembleiasRealizadas" INTEGER NOT NULL DEFAULT 0,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrupoConsorcio_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GrupoConsorcio_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "GrupoConsorcio_empresaId_administradora_idx" ON "GrupoConsorcio"("empresaId", "administradora");

CREATE TABLE IF NOT EXISTS "ComissaoConsorcio" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "corretorId" TEXT NOT NULL,
  "simulacaoId" TEXT,
  "clienteNome" TEXT NOT NULL,
  "administradora" TEXT NOT NULL,
  "grupoCota" TEXT,
  "valorCredito" DECIMAL(14,2) NOT NULL,
  "comissaoReceberPct" DECIMAL(6,2) NOT NULL DEFAULT 3.5,
  "valorReceber" DECIMAL(14,2) NOT NULL,
  "comissaoPagarPct" DECIMAL(6,2) NOT NULL DEFAULT 1.5,
  "valorPagar" DECIMAL(14,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDENTE',
  "valorEstorno" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "motivoCancelamento" TEXT,
  "dataVenda" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dataRecebimento" TIMESTAMP(3),
  "dataPagamento" TIMESTAMP(3),
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoEm" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ComissaoConsorcio_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ComissaoConsorcio_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ComissaoConsorcio_corretorId_fkey" FOREIGN KEY ("corretorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ComissaoConsorcio_empresaId_status_dataVenda_idx" ON "ComissaoConsorcio"("empresaId", "status", "dataVenda");
CREATE INDEX IF NOT EXISTS "ComissaoConsorcio_empresaId_corretorId_idx" ON "ComissaoConsorcio"("empresaId", "corretorId");
