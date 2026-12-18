CREATE TABLE IF NOT EXISTS "PlanoSaaSConfig" (
  "codigo" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "descricao" TEXT NOT NULL,
  "valorMensal" DECIMAL(14,2) NOT NULL,
  "limiteUsuarios" INTEGER NOT NULL,
  "limiteLeads" INTEGER NOT NULL,
  "limiteEmpreendimentos" INTEGER NOT NULL,
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlanoSaaSConfig_pkey" PRIMARY KEY ("codigo")
);
