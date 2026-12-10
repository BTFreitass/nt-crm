-- Libera o corretor para mover pastas (de Nova avaliação, Faltando documento, Anexando documentos, etc.)
-- para "Aguardando correspondente" sem travas de perfil ou nome exato de documento.
UPDATE "WorkflowSituacao"
SET
  "documentosObrigatorios" = ARRAY[]::TEXT[],
  "perfisPermitidos" = ARRAY[]::"Perfil"[]
WHERE processo = 'PRECADASTRO'
  AND LOWER(TRIM(nome)) LIKE '%aguardando correspondente%';
