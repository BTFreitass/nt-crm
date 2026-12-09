-- Reseta a senha da gestora Andrea (andrea@virtus.com.br) para a senha inicial ntcrm123
-- e limpa eventual bloqueio por tentativas, exigindo definição de nova senha no próximo login.
UPDATE "Usuario"
SET
  "senhaHash" = '$2b$10$gsQstpufbJ.lUFb7u5sCK.HI6LMWe/SEnu9WG8mimS/NYgANlBmSy',
  "deveTrocarSenha" = true,
  "falhasLogin" = 0,
  "bloqueadoAte" = NULL,
  "ativo" = true
WHERE LOWER(email) = 'andrea@virtus.com.br';
