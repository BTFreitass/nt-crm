-- Índices adicionais em Historico para consultas rápidas de auditoria
CREATE INDEX IF NOT EXISTS "Historico_empresaId_criadoEm_idx" ON "Historico"("empresaId", "criadoEm");
CREATE INDEX IF NOT EXISTS "Historico_empresaId_usuarioId_idx" ON "Historico"("empresaId", "usuarioId");

-- Tabela central de Logs do Sistema (ações, segurança, erros de servidor e erros de tela)
CREATE TABLE IF NOT EXISTS "LogSistema" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT,
  "usuarioId" TEXT,
  "usuarioNome" TEXT,
  "perfil" TEXT,
  "nivel" TEXT NOT NULL DEFAULT 'INFO',
  "categoria" TEXT NOT NULL DEFAULT 'ACAO',
  "modulo" TEXT NOT NULL,
  "acao" TEXT NOT NULL,
  "entidade" TEXT,
  "entidadeId" TEXT,
  "mensagem" TEXT NOT NULL,
  "detalhes" TEXT,
  "rota" TEXT,
  "ip" TEXT,
  "userAgent" TEXT,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LogSistema_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LogSistema_empresaId_criadoEm_idx" ON "LogSistema"("empresaId", "criadoEm");
CREATE INDEX IF NOT EXISTS "LogSistema_nivel_criadoEm_idx" ON "LogSistema"("nivel", "criadoEm");
CREATE INDEX IF NOT EXISTS "LogSistema_usuarioId_criadoEm_idx" ON "LogSistema"("usuarioId", "criadoEm");
CREATE INDEX IF NOT EXISTS "LogSistema_categoria_criadoEm_idx" ON "LogSistema"("categoria", "criadoEm");
CREATE INDEX IF NOT EXISTS "LogSistema_criadoEm_idx" ON "LogSistema"("criadoEm");
