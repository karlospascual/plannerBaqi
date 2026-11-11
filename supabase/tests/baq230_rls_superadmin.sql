-- BAQ-230: comprobar alcance global del SUPERADMIN inicial bajo RLS.
-- Usa la cuenta Auth real de hola@karlospascual.com; es una prueba de lectura.
BEGIN;

SELECT set_config(
  'planner_test.superadmin_company_ids',
  coalesce(
    (SELECT jsonb_agg(id::text)::text FROM public."Empresas"),
    '[]'
  ),
  true
);

SELECT set_config(
  'planner_test.superadmin_table_counts',
  jsonb_build_object(
    'AsignacionObra', (SELECT count(*) FROM public."AsignacionObra"),
    'Empleados', (SELECT count(*) FROM public."Empleados"),
    'Empresas', (SELECT count(*) FROM public."Empresas"),
    'Estados', (SELECT count(*) FROM public."Estados"),
    'Obras', (SELECT count(*) FROM public."Obras"),
    'Planificaciones', (SELECT count(*) FROM public."Planificaciones"),
    'Usuarios', (SELECT count(*) FROM public."Usuarios")
  )::text,
  true
);

DO $$
DECLARE
  claim_subject uuid;
  perfil_email text;
BEGIN
  SELECT a.id, u.email
    INTO claim_subject, perfil_email
  FROM public."Usuarios" AS u
  JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'SUPERADMIN'
    AND lower(u.email) = lower('hola@karlospascual.com');

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró el perfil SUPERADMIN enlazado a Auth';
  END IF;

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
  companias jsonb := current_setting('planner_test.superadmin_company_ids')::jsonb;
  tabla_counts jsonb := current_setting('planner_test.superadmin_table_counts')::jsonb;
  compania jsonb;
  nombre_tabla text;
  filas_esperadas bigint;
  filas_visibles bigint;
BEGIN
  FOR compania IN SELECT value FROM jsonb_array_elements(companias) AS t(value) LOOP
    IF NOT planner_security.planner_empresa_permitida((compania #>> '{}')::uuid, false)
       OR NOT planner_security.planner_empresa_permitida((compania #>> '{}')::uuid, true) THEN
      RAISE EXCEPTION 'SUPERADMIN sin acceso total a empresa %', compania #>> '{}';
    END IF;
  END LOOP;

  FOR nombre_tabla IN
    SELECT unnest(ARRAY[
      'AsignacionObra', 'Empleados', 'Empresas', 'Estados', 'Obras',
      'Planificaciones', 'Usuarios'
    ])
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', nombre_tabla)
      INTO filas_visibles;
    filas_esperadas := (tabla_counts ->> nombre_tabla)::bigint;
    IF filas_visibles <> filas_esperadas THEN
      RAISE EXCEPTION 'SUPERADMIN ve % filas de %, se esperaban %',
        filas_visibles, nombre_tabla, filas_esperadas;
    END IF;
  END LOOP;
END;
$$;

SELECT
  (SELECT count(*) FROM public."Empresas") AS empresas_visibles,
  (SELECT count(*) FROM jsonb_array_elements(
    current_setting('planner_test.superadmin_company_ids')::jsonb
  ) AS c(value)) AS empresas_totales,
  'SUPERADMIN puede leer y administrar todas las empresas; todas las tablas quedan visibles' AS resultado;

RESET ROLE;
ROLLBACK;
