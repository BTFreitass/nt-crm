-- Remove a obrigatoriedade de preencher Parecer e Valor do financiamento
-- para mover um pré-cadastro para a etapa "Aprovado".
UPDATE "WorkflowSituacao"
SET "camposObrigatorios" = ARRAY[]::TEXT[]
WHERE processo = 'PRECADASTRO'
  AND LOWER(TRIM(nome)) = 'aprovado';
