-- Transfere todos os leads, pré-cadastros, tarefas, documentos e demais registros
-- de ANDREA TAVARES (andrea@virtus2.com) para Andrea Gestora (andrea@virtus.com.br)
-- e exclui o cadastro duplicado andrea@virtus2.com.
DO $$
DECLARE
  v_origem TEXT;
  v_destino TEXT;
BEGIN
  SELECT id INTO v_origem FROM "Usuario" WHERE LOWER(email) = 'andrea@virtus2.com' LIMIT 1;
  SELECT id INTO v_destino FROM "Usuario" WHERE LOWER(email) = 'andrea@virtus.com.br' LIMIT 1;

  IF v_origem IS NOT NULL AND v_destino IS NOT NULL AND v_origem <> v_destino THEN
    UPDATE "Lead" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "PreCadastro" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "Reserva" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "Comissao" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "ComissaoRegra" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "Interacao" SET "usuarioId" = v_destino WHERE "usuarioId" = v_origem;
    UPDATE "Tarefa" SET "responsavelId" = v_destino WHERE "responsavelId" = v_origem;
    UPDATE "Documento" SET "enviadoPorId" = v_destino WHERE "enviadoPorId" = v_origem;
    UPDATE "Mensagem" SET "autorId" = v_destino WHERE "autorId" = v_origem;
    UPDATE "Historico" SET "usuarioId" = v_destino WHERE "usuarioId" = v_origem;
    UPDATE "ChamadoAssistencia" SET "responsavelId" = v_destino WHERE "responsavelId" = v_origem;
    UPDATE "AnaliseIA" SET "usuarioId" = v_destino WHERE "usuarioId" = v_origem;
    UPDATE "Comunicado" SET "autorId" = v_destino WHERE "autorId" = v_origem;
    UPDATE "ImovelAvulso" SET "captadorId" = v_destino WHERE "captadorId" = v_origem;
    UPDATE "ConsorcioCota" SET "corretorId" = v_destino WHERE "corretorId" = v_origem;
    UPDATE "Notificacao" SET "usuarioId" = v_destino WHERE "usuarioId" = v_origem;

    DELETE FROM "UsuarioGrupoPermissao" WHERE "usuarioId" = v_origem;
    DELETE FROM "UsuarioPerfil" WHERE "usuarioId" = v_origem;
    DELETE FROM "Usuario" WHERE id = v_origem;
  END IF;
END $$;
