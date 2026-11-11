-- BAQ-230: prueba de escritura RLS con USER y ADMIN en una sola transacción.
-- Ejecutar el archivo completo en Supabase SQL Editor como postgres.
-- Cuando no hay cuenta Auth, usa el UUID de perfil como sub sintético; prueba
-- las policies, no login/JWT real. Al final, ROLLBACK descarta filas y cambios.
BEGIN;

SELECT set_config('planner_test.dml_results', '[]', true);

-- Preparar un ID de obra de otra empresa para el usuario USER.
SELECT set_config(
  'planner_test.user_company_id',
  (SELECT empresa_id::text FROM public."Usuarios"
   WHERE rol::text = 'USER' ORDER BY created_at LIMIT 1),
  true
);

SELECT set_config(
  'planner_test.foreign_obra_id',
  (SELECT o.id::text
   FROM public."Obras" AS o
   WHERE o.empresa_id <> current_setting('planner_test.user_company_id')::uuid
   ORDER BY o.id
   LIMIT 1),
  true
);

DO $$
DECLARE
  empresa_usuario uuid := nullif(current_setting('planner_test.user_company_id'), '')::uuid;
  obra_foranea uuid := nullif(current_setting('planner_test.foreign_obra_id'), '')::uuid;
  empresa_admin uuid;
BEGIN
  IF empresa_usuario IS NULL THEN
    RAISE EXCEPTION 'No se encontró la empresa principal del perfil USER';
  END IF;
  IF obra_foranea IS NULL OR NOT EXISTS (
    SELECT 1 FROM public."Obras"
    WHERE id = obra_foranea AND empresa_id <> empresa_usuario
  ) THEN
    RAISE EXCEPTION 'No se encontró una obra de otra empresa para probar denegación';
  END IF;

  SELECT empresa_id INTO empresa_admin
  FROM public."Usuarios"
  WHERE rol::text = 'ADMIN'
  ORDER BY created_at
  LIMIT 1;

  IF empresa_admin IS NULL OR NOT EXISTS (
    SELECT 1 FROM public."Obras" WHERE empresa_id = empresa_admin
  ) THEN
    RAISE EXCEPTION 'No se encontró una obra de la empresa del perfil ADMIN';
  END IF;
END;
$$;

-- Claims del perfil USER. Se usa Auth UID si existe; en caso contrario, el ID
-- del perfil solo sirve para simular las policies bajo authenticated.
DO $$
DECLARE
  claim_subject uuid;
  perfil_email text;
BEGIN
  SELECT coalesce(a.id, u.id), u.email
    INTO claim_subject, perfil_email
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'USER'
  ORDER BY u.created_at
  LIMIT 1;

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil Planner con rol USER';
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

-- USER no puede insertar ni en su propia empresa.
DO $$
DECLARE
  empresa_usuario uuid;
  obra_foranea uuid;
  id_insertado uuid;
  filas_afectadas integer;
  error_text text;
BEGIN
  SELECT empresa_id INTO empresa_usuario
  FROM public."Usuarios"
  WHERE lower(email) = lower(auth.jwt() ->> 'email');
  obra_foranea := current_setting('planner_test.foreign_obra_id')::uuid;

  BEGIN
    INSERT INTO public."Obras" (id, created_at, empresa_id, nombre, direccion, estado, inicio)
    VALUES (
      gen_random_uuid(), now(), empresa_usuario,
      'BAQ230_RLS_TEST_' || gen_random_uuid()::text,
      'Prueba temporal', 'Activo', current_date
    )
    RETURNING id INTO id_insertado;
    PERFORM set_config(
      'planner_test.dml_results',
      (current_setting('planner_test.dml_results')::jsonb ||
        jsonb_build_array(jsonb_build_object(
          'prueba', 'USER insert propio',
          'correcta', false,
          'detalle', 'La inserción fue permitida'
        )))::text,
      true
    );
  EXCEPTION WHEN insufficient_privilege THEN
    GET STACKED DIAGNOSTICS error_text = MESSAGE_TEXT;
    PERFORM set_config(
      'planner_test.dml_results',
      (current_setting('planner_test.dml_results')::jsonb ||
        jsonb_build_array(jsonb_build_object(
          'prueba', 'USER insert propio',
          'correcta', error_text ILIKE '%row-level security%',
          'detalle', error_text
        )))::text,
      true
    );
  END;

  UPDATE public."Obras" SET nombre = nombre WHERE id = obra_foranea;
  GET DIAGNOSTICS filas_afectadas = ROW_COUNT;
  PERFORM set_config(
    'planner_test.dml_results',
    (current_setting('planner_test.dml_results')::jsonb ||
      jsonb_build_array(jsonb_build_object(
        'prueba', 'USER update empresa ajena',
        'correcta', filas_afectadas = 0,
        'detalle', format('filas afectadas=%s', filas_afectadas)
      )))::text,
    true
  );

  DELETE FROM public."Obras" WHERE id = obra_foranea;
  GET DIAGNOSTICS filas_afectadas = ROW_COUNT;
  PERFORM set_config(
    'planner_test.dml_results',
    (current_setting('planner_test.dml_results')::jsonb ||
      jsonb_build_array(jsonb_build_object(
        'prueba', 'USER delete empresa ajena',
        'correcta', filas_afectadas = 0,
        'detalle', format('filas afectadas=%s', filas_afectadas)
      )))::text,
    true
  );
END;
$$;

RESET ROLE;

-- Claims del perfil ADMIN.
DO $$
DECLARE
  claim_subject uuid;
  perfil_email text;
BEGIN
  SELECT coalesce(a.id, u.id), u.email
    INTO claim_subject, perfil_email
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'ADMIN'
  ORDER BY u.created_at
  LIMIT 1;

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil Planner con rol ADMIN';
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

-- ADMIN puede insertar, modificar y borrar dentro de su empresa asignada.
DO $$
DECLARE
  empresa_admin uuid;
  obra_existente uuid;
  obra_temporal uuid;
  filas_afectadas integer;
BEGIN
  SELECT empresa_id INTO empresa_admin
  FROM public."Usuarios"
  WHERE lower(email) = lower(auth.jwt() ->> 'email');

  SELECT id INTO obra_existente
  FROM public."Obras"
  WHERE empresa_id = empresa_admin
  ORDER BY id
  LIMIT 1;

  UPDATE public."Obras" SET nombre = nombre WHERE id = obra_existente;
  GET DIAGNOSTICS filas_afectadas = ROW_COUNT;
  PERFORM set_config(
    'planner_test.dml_results',
    (current_setting('planner_test.dml_results')::jsonb ||
      jsonb_build_array(jsonb_build_object(
        'prueba', 'ADMIN update propio',
        'correcta', filas_afectadas = 1,
        'detalle', format('filas afectadas=%s', filas_afectadas)
      )))::text,
    true
  );

  INSERT INTO public."Obras" (id, created_at, empresa_id, nombre, direccion, estado, inicio)
  VALUES (
    gen_random_uuid(), now(), empresa_admin,
    'BAQ230_RLS_TEST_' || gen_random_uuid()::text,
    'Prueba temporal', 'Activo', current_date
  )
  RETURNING id INTO obra_temporal;
  PERFORM set_config(
    'planner_test.dml_results',
    (current_setting('planner_test.dml_results')::jsonb ||
      jsonb_build_array(jsonb_build_object(
        'prueba', 'ADMIN insert propio',
        'correcta', true,
        'detalle', 'Permitida por RLS'
      )))::text,
    true
  );

  DELETE FROM public."Obras" WHERE id = obra_temporal;
  GET DIAGNOSTICS filas_afectadas = ROW_COUNT;
  PERFORM set_config(
    'planner_test.dml_results',
    (current_setting('planner_test.dml_results')::jsonb ||
      jsonb_build_array(jsonb_build_object(
        'prueba', 'ADMIN delete propio',
        'correcta', filas_afectadas = 1,
        'detalle', format('filas afectadas=%s', filas_afectadas)
      )))::text,
    true
  );
END;
$$;

-- Una salida compacta. Todas las modificaciones temporales se revierten abajo.
SELECT
  resultado.value ->> 'prueba' AS prueba,
  (resultado.value ->> 'correcta')::boolean AS correcta,
  resultado.value ->> 'detalle' AS detalle
FROM jsonb_array_elements(current_setting('planner_test.dml_results')::jsonb)
  AS resultado(value)
ORDER BY prueba;

ROLLBACK;
