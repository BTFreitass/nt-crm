-- Permite que o Gestor/Super-Admin habilite ou desabilite módulos/ferramentas da barra superior em todos os painéis.
ALTER TABLE "Empresa"
  ADD COLUMN IF NOT EXISTS "modulosDesativados" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
