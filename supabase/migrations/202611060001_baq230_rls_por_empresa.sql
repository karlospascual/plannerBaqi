-- BAQ-230: activar RLS y aislamiento por empresa en las siete tablas actuales.
-- El cliente usa Supabase Auth y Usuarios.email como perfil. Los cambios de
-- usuarios quedan solo lectura hasta disponer del endpoint confiable BAQ-225.
BEGIN;

-- Esta cuenta es el SUPERADMIN inicial acordado para la plataforma.
DO $$
DECLARE
  tipo_schema text;
  tipo_nombre text;
  filas integer;
BEGIN
  SELECT n.nspname, t.typname
    INTO tipo_schema, tipo_nombre
  FROM pg_attribute AS a
  JOIN pg_type AS t ON t.oid = a.atttypid
  JOIN pg_namespace AS n ON n.oid = t.typnamespace
  WHERE a.attrelid = 'public."Usuarios"'::regclass
    AND a.attname = 'rol'
    AND NOT a.attisdropped;

  SELECT count(*) INTO filas
  FROM public."Usuarios"
  WHERE lower(email) = lower('hola@karlospascual.com');

  IF filas <> 1 THEN
    RAISE EXCEPTION 'Se esperaba exactamente un perfil para hola@karlospascual.com; encontrados: %', filas;
  END IF;

  EXECUTE format(
    'UPDATE public."Usuarios" SET rol = %L::%I.%I WHERE lower(email) = lower(%L)',
    'SUPERADMIN', tipo_schema, tipo_nombre, 'hola@karlospascual.com'
  );
END;
$$;

CREATE SCHEMA IF NOT EXISTS planner_security;
REVOKE ALL ON SCHEMA planner_security FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA planner_security TO authenticated;

-- SECURITY DEFINER permite consultar el perfil incluso cuando Usuarios tiene
-- RLS. La función cuenta perfiles coincidentes y deniega si el email no es
-- único, para evitar unir accidentalmente permisos de cuentas duplicadas.
CREATE OR REPLACE FUNCTION planner_security.planner_is_superadmin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT coalesce(
    count(*) = 1 AND bool_or(u.rol::text = 'SUPERADMIN'),
    false
  )
  FROM public."Usuarios" AS u
  WHERE auth.uid() IS NOT NULL
    AND lower(u.email) = lower(auth.jwt() ->> 'email');
$$;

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
        CASE
          WHEN coalesce(cardinality(u.permisos), 0) > 0
            THEN to_jsonb(u.permisos) ? empresa_objetivo::text
          ELSE u.empresa_id = empresa_objetivo
        END
        AND (NOT requiere_admin OR u.rol::text = 'ADMIN')
      )
    ),
    false
  )
  FROM public."Usuarios" AS u
  WHERE auth.uid() IS NOT NULL
    AND lower(u.email) = lower(auth.jwt() ->> 'email');
$$;

REVOKE ALL ON FUNCTION planner_security.planner_is_superadmin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION planner_security.planner_empresa_permitida(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION planner_security.planner_is_superadmin() TO authenticated;
GRANT EXECUTE ON FUNCTION planner_security.planner_empresa_permitida(uuid, boolean) TO authenticated;

-- Elimina los grants amplios observados en anon y authenticated. Usuarios no
-- expone password_hash y no admite escrituras directas desde el navegador.
REVOKE ALL ON TABLE
  public."AsignacionObra", public."Empleados", public."Empresas",
  public."Estados", public."Obras", public."Planificaciones", public."Usuarios"
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public."AsignacionObra", public."Empleados", public."Estados",
  public."Obras", public."Planificaciones"
TO authenticated;
GRANT SELECT ON TABLE public."Empresas" TO authenticated;
GRANT SELECT (id, created_at, rol, empresa_id, email, permisos)
  ON TABLE public."Usuarios" TO authenticated;

ALTER TABLE public."AsignacionObra" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AsignacionObra" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Empleados" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Empleados" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Empresas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Empresas" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Estados" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Estados" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Obras" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Obras" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Planificaciones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Planificaciones" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Usuarios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Usuarios" FORCE ROW LEVEL SECURITY;

CREATE POLICY asignacion_select_empresa ON public."AsignacionObra"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id));
CREATE POLICY asignacion_admin_empresa ON public."AsignacionObra"
  FOR ALL TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id, true))
  WITH CHECK (planner_security.planner_empresa_permitida(empresa_id, true));

CREATE POLICY empleados_select_empresa ON public."Empleados"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id));
CREATE POLICY empleados_admin_empresa ON public."Empleados"
  FOR ALL TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id, true))
  WITH CHECK (planner_security.planner_empresa_permitida(empresa_id, true));

CREATE POLICY empresas_select_membresia ON public."Empresas"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(id));
CREATE POLICY empresas_superadmin_insert ON public."Empresas"
  FOR INSERT TO authenticated
  WITH CHECK (planner_security.planner_is_superadmin());
CREATE POLICY empresas_superadmin_update ON public."Empresas"
  FOR UPDATE TO authenticated
  USING (planner_security.planner_is_superadmin())
  WITH CHECK (planner_security.planner_is_superadmin());
CREATE POLICY empresas_superadmin_delete ON public."Empresas"
  FOR DELETE TO authenticated
  USING (planner_security.planner_is_superadmin());

CREATE POLICY estados_select_empresa ON public."Estados"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id));
CREATE POLICY estados_admin_empresa ON public."Estados"
  FOR ALL TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id, true))
  WITH CHECK (planner_security.planner_empresa_permitida(empresa_id, true));

CREATE POLICY obras_select_empresa ON public."Obras"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id));
CREATE POLICY obras_admin_empresa ON public."Obras"
  FOR ALL TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id, true))
  WITH CHECK (planner_security.planner_empresa_permitida(empresa_id, true));

CREATE POLICY planificaciones_select_empresa ON public."Planificaciones"
  FOR SELECT TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id));
CREATE POLICY planificaciones_admin_empresa ON public."Planificaciones"
  FOR ALL TO authenticated
  USING (planner_security.planner_empresa_permitida(empresa_id, true))
  WITH CHECK (planner_security.planner_empresa_permitida(empresa_id, true));

-- Cada usuario ve su propio perfil; un administrador ve perfiles de su
-- empresa. La autorización se aplica en la base, no con filtros de React.
CREATE POLICY usuarios_select_propio_o_empresa ON public."Usuarios"
  FOR SELECT TO authenticated
  USING (
    lower(email) = lower(auth.jwt() ->> 'email')
    OR planner_security.planner_empresa_permitida(empresa_id, true)
  );

COMMENT ON FUNCTION planner_security.planner_empresa_permitida(uuid, boolean) IS
  'BAQ-230: comprueba membresía y rol desde el perfil protegido de Planner.';
COMMENT ON TABLE public."Usuarios" IS
  'BAQ-230: solo lectura desde el cliente; alta/cambio de usuarios debe usar servicio confiable.';

NOTIFY pgrst, 'reload schema';
COMMIT;
