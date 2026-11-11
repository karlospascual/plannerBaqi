-- BAQ-220: bloqueo operativo por empresa con enforcement en RLS.
BEGIN;

ALTER TABLE public."Empresas"
  ADD COLUMN IF NOT EXISTS bloqueada boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS motivo_bloqueo text,
  ADD COLUMN IF NOT EXISTS bloqueada_en timestamptz,
  ADD COLUMN IF NOT EXISTS bloqueada_por uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Empresas"'::regclass
      AND conname = 'empresas_bloqueo_motivo_requerido'
  ) THEN
    ALTER TABLE public."Empresas"
      ADD CONSTRAINT empresas_bloqueo_motivo_requerido
      CHECK (NOT bloqueada OR nullif(btrim(motivo_bloqueo), '') IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Empresas"'::regclass
      AND conname = 'empresas_bloqueo_motivo_longitud'
  ) THEN
    ALTER TABLE public."Empresas"
      ADD CONSTRAINT empresas_bloqueo_motivo_longitud
      CHECK (motivo_bloqueo IS NULL OR length(motivo_bloqueo) <= 500);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION planner_security.registrar_cambio_bloqueo_empresa()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.bloqueada IS DISTINCT FROM OLD.bloqueada THEN
    NEW.bloqueada_en := now();
    NEW.bloqueada_por := auth.uid();
    IF NOT NEW.bloqueada THEN
      NEW.motivo_bloqueo := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS empresas_registrar_cambio_bloqueo ON public."Empresas";
CREATE TRIGGER empresas_registrar_cambio_bloqueo
  BEFORE UPDATE OF bloqueada ON public."Empresas"
  FOR EACH ROW
  EXECUTE FUNCTION planner_security.registrar_cambio_bloqueo_empresa();

-- El helper se evalúa en cada operación RLS: un bloqueo corta el acceso a
-- datos operativos incluso para JWT emitidos antes del cambio.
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
      NOT e.bloqueada
      AND (
        u.rol::text = 'SUPERADMIN'
        OR (
          to_jsonb(u.permisos) ? empresa_objetivo::text
          AND (NOT requiere_admin OR u.rol::text = 'ADMIN')
        )
      )
    ),
    false
  )
  FROM public."Usuarios" AS u
  JOIN public."Empresas" AS e ON e.id = empresa_objetivo
  WHERE auth.uid() IS NOT NULL
    AND lower(u.email) = lower(auth.jwt() ->> 'email');
$$;

COMMENT ON FUNCTION planner_security.planner_empresa_permitida(uuid, boolean) IS
  'BAQ-230/220: valida membership explícita, rol y estado activo de empresa en cada operación RLS.';

-- Empresas queda visible a SUPERADMIN aunque esté bloqueada, para que pueda
-- consultar el motivo y desbloquearla; el helper anterior niega los datos de negocio.
DROP POLICY IF EXISTS empresas_select_superadmin ON public."Empresas";
CREATE POLICY empresas_select_superadmin ON public."Empresas"
  FOR SELECT TO authenticated
  USING (planner_security.planner_is_superadmin());

-- Los clientes pueden solicitar solo cambios a campos editables. RLS limita
-- la fila al SUPERADMIN y el trigger protege los metadatos de bloqueo.
GRANT UPDATE (nombre, logo, ubicacion, bloqueada, motivo_bloqueo)
  ON TABLE public."Empresas" TO authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Empresas' AND column_name = 'telefono'
  ) THEN
    EXECUTE 'GRANT UPDATE (telefono) ON TABLE public."Empresas" TO authenticated';
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
