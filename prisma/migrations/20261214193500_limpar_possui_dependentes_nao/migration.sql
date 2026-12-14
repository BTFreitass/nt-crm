-- Redefine o campo possuiDependentes para NULL ("Selecione...") em todos os cadastros que estavam marcados como "Não".
UPDATE "Pessoa"
SET "possuiDependentes" = NULL
WHERE LOWER(TRIM("possuiDependentes")) IN ('não', 'nao');
