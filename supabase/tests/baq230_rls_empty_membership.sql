-- BAQ-230: un perfil USER con permisos vacío no debe ver ninguna empresa.
-- Se cambia el perfil solo dentro de esta transacción y al final se revierte.
-- Usa sub sintético si no existe una cuenta Auth enlazada; no prueba login real.
BEGIN;

DO $$
DECLARE
  perfil_id uuid;
  perfil_email text;
  empresa_perfil uuid;
  claim_subject uuid;
BEGIN
  SELECT u.id, u.email, u.empresa_id, coalesce(a.id, u.id)
    INTO perfil_id, perfil_email, empresa_perfil, claim_subject
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'USER'
  ORDER BY u.created_at
  LIMIT 1;

  IF perfil_id IS NULL OR empresa_perfil IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil USER con empresa principal';
  END IF;

  UPDATE public."Usuarios"
  SET permisos = ARRAY[]::uuid[]
  WHERE id = perfil_id;

  PERFORM set_config('planner_test.empty_membership_company_id', empresa_perfil::text, true);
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
  empresa_perfil uuid := current_setting('planner_test.empty_membership_company_id')::uuid;
BEGIN
  IF planner_security.planner_empresa_permitida(empresa_perfil, false) THEN
    RAISE EXCEPTION 'FALLO: permisos vacío permite acceso a la empresa principal';
  END IF;
  IF EXISTS (SELECT 1 FROM public."Empresas" WHERE id = empresa_perfil) THEN
    RAISE EXCEPTION 'FALLO: el perfil USER ve su empresa con permisos vacío';
  END IF;
END;
$$;

SELECT
  planner_security.planner_empresa_permitida(
    current_setting('planner_test.empty_membership_company_id')::uuid,
    false
  ) AS puede_leer_empresa,
  (SELECT count(*) FROM public."Empresas") AS empresas_visibles;

RESET ROLE;
ROLLBACK;
