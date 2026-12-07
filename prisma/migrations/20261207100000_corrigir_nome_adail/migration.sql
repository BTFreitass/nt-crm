-- Corrige o cadastro do corretor Adeil -> Adail (idempotente)
UPDATE "Usuario"
SET "nome" = 'Adail', "email" = 'adail@virtus.com.br'
WHERE LOWER("email") = 'adeil@virtus.com.br'
  AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE LOWER("email") = 'adail@virtus.com.br');
