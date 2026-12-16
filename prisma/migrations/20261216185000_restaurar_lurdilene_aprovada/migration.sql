-- Restaura o Lead e o Pré-cadastro da cliente Lurdilene Leite Reis diretamente na coluna APROVADO
-- aproveitando o cadastro completo que permaneceu intacto na tabela Pessoa.
DO $$
DECLARE
  v_pessoa RECORD;
  v_corretor_id TEXT;
  v_imob_id TEXT;
  v_emp_id TEXT;
  v_corr_id TEXT;
  v_sit_lead_id TEXT;
  v_sit_aprovado_id TEXT;
  v_lead_id TEXT;
  v_pc_id TEXT;
  v_renda NUMERIC(14,2);
BEGIN
  SELECT id, "empresaId", "rendaFamiliar"
    INTO v_pessoa
    FROM "Pessoa"
   WHERE LOWER(nome) LIKE '%lurdilene%'
   ORDER BY "criadoEm" DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Se já existir algum Pré-cadastro ativo para ela, apenas garante que esteja em APROVADO
  SELECT id INTO v_pc_id
    FROM "PreCadastro"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND "pessoaId" = v_pessoa.id
   ORDER BY "criadoEm" DESC
   LIMIT 1;

  SELECT id INTO v_sit_aprovado_id
    FROM "WorkflowSituacao"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND processo = 'PRECADASTRO'
     AND ativa = true
     AND (finaliza = true OR LOWER(nome) LIKE '%aprov%')
   ORDER BY finaliza DESC, ordem ASC
   LIMIT 1;

  IF v_sit_aprovado_id IS NULL THEN
    RETURN;
  END IF;

  IF v_pc_id IS NOT NULL THEN
    UPDATE "PreCadastro"
       SET "situacaoId" = v_sit_aprovado_id, "atualizadoEm" = NOW()
     WHERE id = v_pc_id;
    RETURN;
  END IF;

  SELECT id, "imobiliariaId" INTO v_corretor_id, v_imob_id
    FROM "Usuario"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND ativo = true
     AND LOWER(nome) LIKE '%altenir%'
   LIMIT 1;

  IF v_corretor_id IS NULL THEN
    SELECT id, "imobiliariaId" INTO v_corretor_id, v_imob_id
      FROM "Usuario"
     WHERE "empresaId" = v_pessoa."empresaId"
       AND ativo = true
     ORDER BY "criadoEm" ASC
     LIMIT 1;
  END IF;

  SELECT id INTO v_emp_id
    FROM "Empreendimento"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND LOWER(nome) LIKE '%temazec%'
   LIMIT 1;

  IF v_emp_id IS NULL THEN
    SELECT id INTO v_emp_id
      FROM "Empreendimento"
     WHERE "empresaId" = v_pessoa."empresaId"
     ORDER BY "criadoEm" ASC
     LIMIT 1;
  END IF;

  SELECT id INTO v_corr_id
    FROM "Correspondente"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND ativo = true
   ORDER BY "criadoEm" ASC
   LIMIT 1;

  SELECT id INTO v_sit_lead_id
    FROM "WorkflowSituacao"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND processo = 'LEAD'
     AND ativa = true
   ORDER BY (CASE WHEN LOWER(nome) LIKE '%pré-cadastro%' OR LOWER(nome) LIKE '%pre-cadastro%' THEN 0 ELSE 1 END), ordem ASC
   LIMIT 1;

  IF v_corretor_id IS NULL OR v_emp_id IS NULL OR v_sit_lead_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_lead_id
    FROM "Lead"
   WHERE "empresaId" = v_pessoa."empresaId"
     AND "pessoaId" = v_pessoa.id
   ORDER BY "criadoEm" DESC
   LIMIT 1;

  IF v_lead_id IS NULL THEN
    v_lead_id := 'clurd' || substr(md5(random()::text || clock_timestamp()::text), 1, 20);
    INSERT INTO "Lead" (
      id, "empresaId", "pessoaId", "empreendimentoId", "corretorId", "imobiliariaId",
      "situacaoId", origem, score, tags, "criadoEm", "atualizadoEm"
    ) VALUES (
      v_lead_id, v_pessoa."empresaId", v_pessoa.id, v_emp_id, v_corretor_id, v_imob_id,
      v_sit_lead_id, 'Cadastro manual', 80, ARRAY[]::TEXT[], NOW(), NOW()
    );
  END IF;

  v_renda := COALESCE(v_pessoa."rendaFamiliar", 2160.00);
  v_pc_id := 'cpclurd' || substr(md5(random()::text || clock_timestamp()::text), 1, 18);

  INSERT INTO "PreCadastro" (
    id, "empresaId", "pessoaId", "leadId", "empreendimentoId", "corretorId", "correspondenteId",
    "situacaoId", "rendaComprovada", fgts, "entradaDisponivel", "criadoEm", "atualizadoEm"
  ) VALUES (
    v_pc_id, v_pessoa."empresaId", v_pessoa.id, v_lead_id, v_emp_id, v_corretor_id, v_corr_id,
    v_sit_aprovado_id, v_renda, 0, 0, NOW(), NOW()
  );
END $$;
