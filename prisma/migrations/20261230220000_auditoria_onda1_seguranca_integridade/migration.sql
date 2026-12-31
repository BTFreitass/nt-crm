-- Onda 1 da Auditoria:
-- 1. Versão de sessão no usuário para invalidação imediata ao trocar senha, perfil ou sair (SEG-03)
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS "versaoSessao" INTEGER NOT NULL DEFAULT 1;

-- 2. Data de venda confirmada na reserva (base para métrica única de vendas - FUN-10)
ALTER TABLE "Reserva" ADD COLUMN IF NOT EXISTS "vendidaEm" TIMESTAMP(3);

-- 3. Flag explícita de bloqueio de etapa para corretor (FUN-15)
ALTER TABLE "WorkflowSituacao" ADD COLUMN IF NOT EXISTS "bloqueiaCorretor" BOOLEAN NOT NULL DEFAULT false;

-- Backfill seguro nas colunas de Pré-cadastro protegidas
UPDATE "WorkflowSituacao"
SET "bloqueiaCorretor" = true
WHERE "processo" = 'PRECADASTRO'
  AND (
    "finaliza" = true
    OR "cancela" = true
    OR lower("nome") ~ '(aprovad|condicionad|reprovad|restri|(^|[^a-z0-9])q\.?\s*v([^a-z0-9]|$))'
  );

-- Backfill seguro de vendidaEm para reservas já finalizadas e não distratadas
UPDATE "Reserva" r
SET "vendidaEm" = COALESCE(r."aprovadaEm", r."atualizadoEm")
FROM "WorkflowSituacao" s
WHERE r."situacaoId" = s."id"
  AND s."finaliza" = true
  AND r."distratadaEm" IS NULL
  AND r."vendidaEm" IS NULL;
