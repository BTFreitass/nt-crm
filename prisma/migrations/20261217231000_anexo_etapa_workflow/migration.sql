-- Permite habilitar/desabilitar individualmente o card de anexo de documentos por coluna do Kanban (já habilitado para QV).
ALTER TABLE "WorkflowSituacao"
  ADD COLUMN IF NOT EXISTS "permiteAnexoEtapa" BOOLEAN NOT NULL DEFAULT false;

UPDATE "WorkflowSituacao"
   SET "permiteAnexoEtapa" = true
 WHERE processo = 'PRECADASTRO'
   AND LOWER(TRIM(nome)) ~ '(^|\s)qv(\s|$)';
