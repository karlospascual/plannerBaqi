-- BAQ-230: prueba de lectura RLS únicamente para el perfil USER.
-- Ejecutar el archivo completo en Supabase SQL Editor con el rol postgres.
-- Si falta una cuenta Auth, usa Usuarios.id como sub sintético. Esto prueba
-- las policies, pero no certifica el inicio de sesión con Supabase Auth.
-- Solo hay lecturas y claims locales; ROLLBACK descarta el contexto de prueba.
BEGIN;

-- Capturar las empresas antes del cambio de rol para comprobar también las
-- que el perfil USER no debería poder consultar.
SELECT set_config(
  'planner_test.company_ids',
  coalesce(
    (SELECT jsonb_agg(jsonb_build_object('id', id::text, 'nombre', nombre))::text
     FROM public."Empresas"),
    '[]'
  ),
  true
);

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

-- Resultado único: matriz de acceso, empresas visibles y filas visibles en
-- las tablas de negocio. USER debe tener can_read=true solo en San Miguel,
-- can_admin=false en todas y no deben aparecer filas de otras empresas.
WITH objetivos AS (
  SELECT
    (v.value ->> 'id')::uuid AS empresa_id,
    v.value ->> 'nombre' AS empresa,
    planner_security.planner_empresa_permitida(
      (v.value ->> 'id')::uuid, false
    ) AS puede_leer,
    planner_security.planner_empresa_permitida(
      (v.value ->> 'id')::uuid, true
    ) AS puede_administrar
  FROM jsonb_array_elements(current_setting('planner_test.company_ids')::jsonb) AS v(value)
),
filas AS (
  SELECT 'Usuarios'::text AS tabla, empresa_id::text, count(*) AS cantidad
  FROM public."Usuarios" GROUP BY empresa_id
  UNION ALL
  SELECT 'Empleados', empresa_id::text, count(*)
  FROM public."Empleados" GROUP BY empresa_id
  UNION ALL
  SELECT 'Estados', empresa_id::text, count(*)
  FROM public."Estados" GROUP BY empresa_id
  UNION ALL
  SELECT 'Obras', empresa_id::text, count(*)
  FROM public."Obras" GROUP BY empresa_id
  UNION ALL
  SELECT 'Planificaciones', empresa_id::text, count(*)
  FROM public."Planificaciones" GROUP BY empresa_id
  UNION ALL
  SELECT 'AsignacionObra', empresa_id::text, count(*)
  FROM public."AsignacionObra" GROUP BY empresa_id
),
resultado AS (
  SELECT
    'acceso'::text AS categoria,
    empresa_id::text AS empresa_id,
    empresa AS detalle,
    format('can_read=%s; can_admin=%s', puede_leer, puede_administrar) AS resultado
  FROM objetivos
  UNION ALL
  SELECT 'empresa_visible', id::text, nombre, 'visible'
  FROM public."Empresas"
  UNION ALL
  SELECT 'filas_visibles', empresa_id, tabla, format('filas=%s', cantidad)
  FROM filas
)
SELECT categoria, empresa_id, detalle, resultado
FROM resultado
ORDER BY categoria, empresa_id, detalle;

ROLLBACK;
