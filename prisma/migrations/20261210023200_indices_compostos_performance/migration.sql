-- Índices compostos para acelerar consultas de Kanbans (FIFO), documentos, mensagens, histórico e notificações.
CREATE INDEX IF NOT EXISTS "Lead_empresaId_situacaoId_criadoEm_idx" ON "Lead"("empresaId", "situacaoId", "criadoEm");
CREATE INDEX IF NOT EXISTS "PreCadastro_empresaId_situacaoId_criadoEm_idx" ON "PreCadastro"("empresaId", "situacaoId", "criadoEm");
CREATE INDEX IF NOT EXISTS "Documento_empresaId_entidade_entidadeId_criadoEm_idx" ON "Documento"("empresaId", "entidade", "entidadeId", "criadoEm");
CREATE INDEX IF NOT EXISTS "Mensagem_empresaId_entidade_entidadeId_criadoEm_idx" ON "Mensagem"("empresaId", "entidade", "entidadeId", "criadoEm");
CREATE INDEX IF NOT EXISTS "Historico_empresaId_entidade_entidadeId_criadoEm_idx" ON "Historico"("empresaId", "entidade", "entidadeId", "criadoEm");
CREATE INDEX IF NOT EXISTS "Notificacao_empresaId_usuarioId_lida_criadoEm_idx" ON "Notificacao"("empresaId", "usuarioId", "lida", "criadoEm");
