-- BAQ-220: probar bloqueo RLS, acceso administrativo y desbloqueo.
-- Ejecutar completo en SQL Editor como postgres; ROLLBACK restaura la empresa.
BEGIN;

SELECT set_config('planner_test.baq220_results', '[]', true);

DO $$
DECLARE
  perfil_email text;
  claim_subject uuid;
  empresa_prueba uuid;
  obra_prueba uuid;
BEGIN
  SELECT u.email, coalesce(a.id, u.id), e.id, o.id
    INTO perfil_email, claim_subject, empresa_prueba, obra_prueba
  FROM public."Usuarios" AS u
  JOIN LATERAL unnest(u.permisos) AS membership(empresa_id) ON true
  JOIN public."Empresas" AS e ON e.id = membership.empresa_id AND NOT e.bloqueada
  LEFT JOIN public."Obras" AS o ON o.empresa_id = e.id
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'USER'
  ORDER BY u.created_at, e.id, o.id
  LIMIT 1;

  IF perfil_email IS NULL OR empresa_prueba IS NULL OR obra_prueba IS NULL THEN
    RAISE EXCEPTION 'Se necesita un perfil USER con membership activa y al menos una obra';
  END IF;

  UPDATE public."Empresas"
  SET bloqueada = true, motivo_bloqueo = 'Prueba BAQ-220 transaccional'
  WHERE id = empresa_prueba;

  PERFORM set_config('planner_test.baq220_empresa_id', empresa_prueba::text, true);
  PERFORM set_config('planner_test.baq220_obra_id', obra_prueba::text, true);
  PERFORM set_config('planner_test.baq220_user_email', perfil_email, true);
  PERFORM set_config('request.jwt.claim.sub', claim_subject::text, true);
  PERFORM set_config('request.jwt.claim.email', perfil_email, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', claim_subject::text, 'email', perfil_email, 'role', 'authenticated')::text,
    true
  );
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_empresa_id uuid := current_setting('planner_test.baq220_empresa_id')::uuid;
  v_obra_id uuid := current_setting('planner_test.baq220_obra_id')::uuid;
  v_filas integer;
  v_resultados jsonb := current_setting('planner_test.baq220_results')::jsonb;
  detalle text;
  sqlstate_actual text;
BEGIN
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object(
        'prueba', 'USER sin lectura de empresa y negocio',
        'correcta', NOT planner_security.planner_empresa_permitida(v_empresa_id, false)
          AND NOT EXISTS (SELECT 1 FROM public."Empresas" AS e WHERE e.id = v_empresa_id)
          AND NOT EXISTS (SELECT 1 FROM public."Empleados" AS x WHERE x.empresa_id = v_empresa_id)
          AND NOT EXISTS (SELECT 1 FROM public."Estados" AS x WHERE x.empresa_id = v_empresa_id)
          AND NOT EXISTS (SELECT 1 FROM public."Obras" AS x WHERE x.empresa_id = v_empresa_id)
          AND NOT EXISTS (SELECT 1 FROM public."Planificaciones" AS x WHERE x.empresa_id = v_empresa_id)
          AND NOT EXISTS (SELECT 1 FROM public."AsignacionObra" AS x WHERE x.empresa_id = v_empresa_id),
        'detalle', 'RLS oculta empresa y todas las filas operativas'
    )
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);

  UPDATE public."Obras" AS o SET nombre = o.nombre WHERE o.id = v_obra_id;
  GET DIAGNOSTICS v_filas = ROW_COUNT;
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object('prueba', 'USER update sesión activa bloqueada', 'correcta', v_filas = 0,
      'detalle', format('filas afectadas=%s', v_filas))
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);

  DELETE FROM public."Obras" AS o WHERE o.id = v_obra_id;
  GET DIAGNOSTICS v_filas = ROW_COUNT;
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object('prueba', 'USER delete sesión activa bloqueada', 'correcta', v_filas = 0,
      'detalle', format('filas afectadas=%s', v_filas))
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);

  UPDATE public."Empresas" AS e SET bloqueada = false WHERE e.id = v_empresa_id;
  GET DIAGNOSTICS v_filas = ROW_COUNT;
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object('prueba', 'USER no puede desbloquear empresa', 'correcta', v_filas = 0,
      'detalle', format('filas afectadas=%s', v_filas))
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);

  BEGIN
    INSERT INTO public."Obras" (id, created_at, empresa_id, nombre, direccion, estado, inicio)
    VALUES (gen_random_uuid(), now(), v_empresa_id, 'BAQ220_TEST', 'Prueba', 'Activo', current_date);
    v_resultados := v_resultados || jsonb_build_array(
      jsonb_build_object('prueba', 'USER insert empresa bloqueada', 'correcta', false,
        'detalle', 'La inserción fue permitida')
    );
    PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);
  EXCEPTION WHEN insufficient_privilege THEN
    GET STACKED DIAGNOSTICS sqlstate_actual = RETURNED_SQLSTATE, detalle = MESSAGE_TEXT;
    v_resultados := v_resultados || jsonb_build_array(
      jsonb_build_object('prueba', 'USER insert empresa bloqueada',
        'correcta', sqlstate_actual = '42501' AND detalle ILIKE '%row-level security%',
        'detalle', detalle)
    );
    PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);
  END;
END;
$$;

RESET ROLE;

DO $$
DECLARE
  claim_subject uuid;
  perfil_email text;
BEGIN
  SELECT a.id, u.email INTO claim_subject, perfil_email
  FROM public."Usuarios" AS u
  JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'SUPERADMIN'
    AND lower(u.email) = lower('hola@karlospascual.com');

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró SUPERADMIN con cuenta Auth para probar desbloqueo';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', claim_subject::text, true);
  PERFORM set_config('request.jwt.claim.email', perfil_email, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', claim_subject::text, 'email', perfil_email, 'role', 'authenticated')::text,
    true
  );
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_empresa_id uuid := current_setting('planner_test.baq220_empresa_id')::uuid;
  v_filas integer;
  v_resultados jsonb := current_setting('planner_test.baq220_results')::jsonb;
BEGIN
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object('prueba', 'SUPERADMIN ve empresa bloqueada',
        'correcta', planner_security.planner_is_superadmin()
          AND EXISTS (SELECT 1 FROM public."Empresas" AS e WHERE e.id = v_empresa_id AND e.bloqueada),
        'detalle', 'Visible solo para poder administrar el bloqueo')
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);

  UPDATE public."Empresas" AS e SET bloqueada = false WHERE e.id = v_empresa_id;
  GET DIAGNOSTICS v_filas = ROW_COUNT;
  v_resultados := v_resultados || jsonb_build_array(
    jsonb_build_object('prueba', 'SUPERADMIN desbloquea empresa',
        'correcta', v_filas = 1 AND planner_security.planner_empresa_permitida(v_empresa_id, false),
        'detalle', format('filas afectadas=%s', v_filas))
  );
  PERFORM set_config('planner_test.baq220_results', v_resultados::text, true);
END;
$$;

SELECT
  resultado.value ->> 'prueba' AS prueba,
  (resultado.value ->> 'correcta')::boolean AS correcta,
  resultado.value ->> 'detalle' AS detalle
FROM jsonb_array_elements(current_setting('planner_test.baq220_results')::jsonb)
  AS resultado(value)
ORDER BY prueba;

RESET ROLE;
ROLLBACK;
