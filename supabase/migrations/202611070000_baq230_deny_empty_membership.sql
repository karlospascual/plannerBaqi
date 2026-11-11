-- BAQ-230: denegar acceso si el perfil no tiene una membership explícita.
-- Antes, permisos vacío/null daba acceso a empresa_id como fallback.
BEGIN;

CREATE OR REPLACE FUNCTION planner_security.planner_empresa_permitida(
  empresa_objetivo uuid,
  requiere_admin boolean DEFAULT false
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT coalesce(
    count(*) = 1 AND bool_or(
      u.rol::text = 'SUPERADMIN'
      OR (
        to_jsonb(u.permisos) ? empresa_objetivo::text
        AND (NOT requiere_admin OR u.rol::text = 'ADMIN')
      )
    ),
    false
  )
  FROM public."Usuarios" AS u
  WHERE auth.uid() IS NOT NULL
    AND lower(u.email) = lower(auth.jwt() ->> 'email');
$$;

COMMENT ON FUNCTION planner_security.planner_empresa_permitida(uuid, boolean) IS
  'BAQ-230: comprueba membresía explícita y rol desde el perfil protegido de Planner; permisos vacío deniega acceso.';

NOTIFY pgrst, 'reload schema';
COMMIT;
