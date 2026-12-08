-- Adiciona os logins iniciais de Samuel e Yasmin (Corretores) na empresa Virtus (idempotente)
DO $$
DECLARE
  v_empresa_id TEXT;
  v_hash TEXT := '$2b$10$gsQstpufbJ.lUFb7u5sCK.HI6LMWe/SEnu9WG8mimS/NYgANlBmSy';
  v_uid TEXT;
BEGIN
  SELECT id INTO v_empresa_id FROM "Empresa" WHERE slug = 'virtus' LIMIT 1;
  IF v_empresa_id IS NULL THEN
    SELECT id INTO v_empresa_id FROM "Empresa" ORDER BY "criadoEm" ASC LIMIT 1;
  END IF;

  IF v_empresa_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM "Usuario" WHERE LOWER(email) = 'samuel@virtus.com.br') THEN
      v_uid := 'usr_samuel_virtus_2026';
      INSERT INTO "Usuario" (id, "empresaId", nome, email, "senhaHash", ativo, "superAdmin")
      VALUES (v_uid, v_empresa_id, 'Samuel', 'samuel@virtus.com.br', v_hash, true, false);
      INSERT INTO "UsuarioPerfil" ("usuarioId", perfil)
      VALUES (v_uid, 'CORRETOR')
      ON CONFLICT DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM "Usuario" WHERE LOWER(email) = 'yasmin@virtus.com.br') THEN
      v_uid := 'usr_yasmin_virtus_2026';
      INSERT INTO "Usuario" (id, "empresaId", nome, email, "senhaHash", ativo, "superAdmin")
      VALUES (v_uid, v_empresa_id, 'Yasmin', 'yasmin@virtus.com.br', v_hash, true, false);
      INSERT INTO "UsuarioPerfil" ("usuarioId", perfil)
      VALUES (v_uid, 'CORRETOR')
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END $$;
