-- 1) Lixeira de documentos (soft delete com data e autor da exclusão)
ALTER TABLE "Documento"
  ADD COLUMN IF NOT EXISTS "excluidoEm" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "excluidoPorId" TEXT,
  ADD COLUMN IF NOT EXISTS "excluidoPorNome" TEXT;

CREATE INDEX IF NOT EXISTS "Documento_empresaId_entidade_entidadeId_excluidoEm_idx"
  ON "Documento"("empresaId", "entidade", "entidadeId", "excluidoEm");

-- 2) Controle de módulos desativados por perfil (além do global)
ALTER TABLE "Empresa"
  ADD COLUMN IF NOT EXISTS "modulosDesativadosPorPerfil" JSONB;
