-- BAQ-230: prueba de lectura RLS por rol/empresa sin modificar datos.
-- Ejecutar el archivo completo en Supabase SQL Editor con el rol postgres.
-- Si no existe una cuenta Auth, usa el UUID del perfil solo como sub sintético:
-- esto prueba las policies, no que el perfil pueda iniciar sesión en Auth.
-- Las claims son solo de prueba y quedan limitadas a esta transacción.
BEGIN;

-- Capturar las empresas antes de cambiar a authenticated, para incluir también
-- empresas que el perfil USER no debe poder consultar.
SELECT set_config(
  'planner_test.company_ids',
  coalesce(
    (SELECT jsonb_agg(jsonb_build_object('id', id::text, 'nombre', nombre))::text
     FROM public."Empresas"),
    '[]'
  ),
  true
);

-- Indica qué perfiles se probarán con UID Auth real o con sub sintético.
SELECT
  u.rol::text AS rol,
  u.email,
  CASE WHEN a.id IS NULL THEN 'sub sintético del perfil; falta cuenta Auth'
       ELSE 'UID real de Supabase Auth'
  END AS modo_prueba
FROM public."Usuarios" AS u
LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
WHERE u.rol::text IN ('USER', 'ADMIN')
ORDER BY u.rol::text, u.created_at;

-- Simular el JWT del perfil USER sin conocer ni cambiar su contraseña.
DO $$
DECLARE
  claim_subject uuid;
  auth_email text;
BEGIN
  SELECT coalesce(a.id, u.id), u.email
    INTO claim_subject, auth_email
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'USER'
  ORDER BY u.created_at
  LIMIT 1;

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil Planner con rol USER';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', claim_subject::text, true);
  PERFORM set_config('request.jwt.claim.email', auth_email, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub', claim_subject::text,
      'email', auth_email,
      'role', 'authenticated'
    )::text,
    true
  );
END;
$$;

SET LOCAL ROLE authenticated;

-- USER: solo San Miguel debe tener can_read=true; can_admin debe ser false.
SELECT
  'USER' AS perfil,
  (objetivo.value ->> 'id')::uuid AS empresa_id,
  objetivo.value ->> 'nombre' AS empresa,
  planner_security.planner_empresa_permitida(
    (objetivo.value ->> 'id')::uuid, false
  ) AS can_read,
  planner_security.planner_empresa_permitida(
    (objetivo.value ->> 'id')::uuid, true
  ) AS can_admin
FROM jsonb_array_elements(current_setting('planner_test.company_ids')::jsonb)
  AS objetivo(value)
ORDER BY empresa;

-- Lectura real bajo RLS: solo se enumeran empresas permitidas al USER.
SELECT id, nombre
FROM public."Empresas"
ORDER BY nombre;

-- Visibilidad por empresa en todas las tablas de Planner.
SELECT 'Empresas' AS tabla, id::text AS empresa_id, count(*) AS filas
FROM public."Empresas" GROUP BY id
UNION ALL
SELECT 'Usuarios', empresa_id::text, count(*) FROM public."Usuarios" GROUP BY empresa_id
UNION ALL
SELECT 'Empleados', empresa_id::text, count(*) FROM public."Empleados" GROUP BY empresa_id
UNION ALL
SELECT 'Estados', empresa_id::text, count(*) FROM public."Estados" GROUP BY empresa_id
UNION ALL
SELECT 'Obras', empresa_id::text, count(*) FROM public."Obras" GROUP BY empresa_id
UNION ALL
SELECT 'Planificaciones', empresa_id::text, count(*) FROM public."Planificaciones" GROUP BY empresa_id
UNION ALL
SELECT 'AsignacionObra', empresa_id::text, count(*) FROM public."AsignacionObra" GROUP BY empresa_id
ORDER BY tabla, empresa_id;

RESET ROLE;

-- Simular el perfil ADMIN y repetir las mismas comprobaciones.
DO $$
DECLARE
  claim_subject uuid;
  auth_email text;
BEGIN
  SELECT coalesce(a.id, u.id), u.email
    INTO claim_subject, auth_email
  FROM public."Usuarios" AS u
  LEFT JOIN auth.users AS a ON lower(a.email) = lower(u.email)
  WHERE u.rol::text = 'ADMIN'
  ORDER BY u.created_at
  LIMIT 1;

  IF claim_subject IS NULL THEN
    RAISE EXCEPTION 'No se encontró un perfil Planner con rol ADMIN';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', claim_subject::text, true);
  PERFORM set_config('request.jwt.claim.email', auth_email, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object(
      'sub', claim_subject::text,
      'email', auth_email,
      'role', 'authenticated'
    )::text,
    true
  );
END;
$$;

SET LOCAL ROLE authenticated;

-- ADMIN: las empresas enumeradas en Usuarios.permisos deben permitir acceso;
-- las que no estén asignadas deben devolver false.
SELECT
  'ADMIN' AS perfil,
  (objetivo.value ->> 'id')::uuid AS empresa_id,
  objetivo.value ->> 'nombre' AS empresa,
  planner_security.planner_empresa_permitida(
    (objetivo.value ->> 'id')::uuid, false
  ) AS can_read,
  planner_security.planner_empresa_permitida(
    (objetivo.value ->> 'id')::uuid, true
  ) AS can_admin
FROM jsonb_array_elements(current_setting('planner_test.company_ids')::jsonb)
  AS objetivo(value)
ORDER BY empresa;

SELECT id, nombre
FROM public."Empresas"
ORDER BY nombre;

SELECT 'Empresas' AS tabla, id::text AS empresa_id, count(*) AS filas
FROM public."Empresas" GROUP BY id
UNION ALL
SELECT 'Usuarios', empresa_id::text, count(*) FROM public."Usuarios" GROUP BY empresa_id
UNION ALL
SELECT 'Empleados', empresa_id::text, count(*) FROM public."Empleados" GROUP BY empresa_id
UNION ALL
SELECT 'Estados', empresa_id::text, count(*) FROM public."Estados" GROUP BY empresa_id
UNION ALL
SELECT 'Obras', empresa_id::text, count(*) FROM public."Obras" GROUP BY empresa_id
UNION ALL
SELECT 'Planificaciones', empresa_id::text, count(*) FROM public."Planificaciones" GROUP BY empresa_id
UNION ALL
SELECT 'AsignacionObra', empresa_id::text, count(*) FROM public."AsignacionObra" GROUP BY empresa_id
ORDER BY tabla, empresa_id;

-- No se escribieron filas; revertir claims y rol de prueba de la sesión.
ROLLBACK;
