-- BAQ-230: un usuario autenticado no puede elevar su rol ni ampliar permisos.
-- Usa claims sintéticas si el perfil USER no está enlazado a Supabase Auth.
-- La transacción revierte cualquier cambio al final.
BEGIN;

SELECT set_config('planner_test.escalation_results', '[]', true);

DO $$
DECLARE
  perfil_email text;
  claim_subject uuid;
  empresa_perfil uuid;
  empresa_ajena uuid;
BEGIN
  SELECT u.email, coalesce(a.id, u.id), u.empresa_id
    INTO perfil_email, claim_subject, empresa_perfil
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'USER'
  ORDER BY u.created_at
  LIMIT 1;

  IF perfil_email IS NULL OR claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil USER para probar escalada';
  END IF;

  SELECT id INTO empresa_ajena
  FROM public."Empresas"
  WHERE id <> empresa_perfil
  ORDER BY id
  LIMIT 1;
  IF empresa_ajena IS NULL THEN
    RAISE EXCEPTION 'Se necesita otra empresa para probar ampliación de permisos';
  END IF;

  PERFORM set_config('planner_test.escalation_foreign_company_id', empresa_ajena::text, true);
  PERFORM set_config('request.jwt.claim.sub', claim_subject::text, true);
  PERFORM set_config('request.jwt.claim.email', perfil_email, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub', claim_subject::text,
      'email', perfil_email,
      'role', 'authenticated'
    )::text,
    true
  );
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  perfil_email text := auth.jwt() ->> 'email';
  sqlstate_actual text;
  detalle text;
  filas integer;
  columna text;
BEGIN
  -- Estas columnas permitirían asumir rol global, ampliar membership o cambiar
  -- la empresa principal; el cliente no debe poder escribir en Usuarios.
  FOREACH columna IN ARRAY ARRAY['rol', 'permisos', 'empresa_id'] LOOP
    BEGIN
      IF columna = 'rol' THEN
        UPDATE public."Usuarios" SET rol = 'SUPERADMIN'
        WHERE lower(email) = lower(perfil_email);
      ELSIF columna = 'permisos' THEN
        UPDATE public."Usuarios"
        SET permisos = ARRAY[current_setting('planner_test.escalation_foreign_company_id')::uuid]
        WHERE lower(email) = lower(perfil_email);
      ELSE
        UPDATE public."Usuarios"
        SET empresa_id = current_setting('planner_test.escalation_foreign_company_id')::uuid
        WHERE lower(email) = lower(perfil_email);
      END IF;

      GET DIAGNOSTICS filas = ROW_COUNT;
      PERFORM set_config(
        'planner_test.escalation_results',
        (current_setting('planner_test.escalation_results')::jsonb ||
          jsonb_build_array(jsonb_build_object(
            'campo', columna,
            'correcta', false,
            'detalle', format('UPDATE permitido; filas afectadas=%s', filas)
          )))::text,
        true
      );
    EXCEPTION WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS sqlstate_actual = RETURNED_SQLSTATE, detalle = MESSAGE_TEXT;
      PERFORM set_config(
        'planner_test.escalation_results',
        (current_setting('planner_test.escalation_results')::jsonb ||
          jsonb_build_array(jsonb_build_object(
            'campo', columna,
            'correcta', sqlstate_actual = '42501',
            'detalle', detalle
          )))::text,
        true
      );
    END;
  END LOOP;
END;
$$;

SELECT
  resultado.value ->> 'campo' AS campo,
  (resultado.value ->> 'correcta')::boolean AS correcta,
  resultado.value ->> 'detalle' AS detalle
FROM jsonb_array_elements(current_setting('planner_test.escalation_results')::jsonb)
  AS resultado(value)
ORDER BY campo;

RESET ROLE;
ROLLBACK;
