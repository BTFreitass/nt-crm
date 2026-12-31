-- Etapa 9.4: índices de desempenho em chaves estrangeiras e vencimentos (estritamente aditivo).
-- Preserva integralmente o índice único parcial "Reserva_unidade_ativa_unica".

CREATE INDEX IF NOT EXISTS "Lead_pessoaId_idx" ON "Lead"("pessoaId");
CREATE INDEX IF NOT EXISTS "Lead_vencimentoEm_idx" ON "Lead"("vencimentoEm");

CREATE INDEX IF NOT EXISTS "PreCadastro_leadId_idx" ON "PreCadastro"("leadId");
CREATE INDEX IF NOT EXISTS "PreCadastro_pessoaId_idx" ON "PreCadastro"("pessoaId");
CREATE INDEX IF NOT EXISTS "PreCadastro_empresaId_correspondenteId_idx" ON "PreCadastro"("empresaId", "correspondenteId");

CREATE INDEX IF NOT EXISTS "Reserva_leadId_idx" ON "Reserva"("leadId");
CREATE INDEX IF NOT EXISTS "Reserva_pessoaId_idx" ON "Reserva"("pessoaId");
CREATE INDEX IF NOT EXISTS "Reserva_preCadastroId_idx" ON "Reserva"("preCadastroId");

CREATE INDEX IF NOT EXISTS "Interacao_empresaId_usuarioId_idx" ON "Interacao"("empresaId", "usuarioId");
