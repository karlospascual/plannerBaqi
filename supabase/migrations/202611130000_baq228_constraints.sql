-- BAQ-228: constraints e índices que faltaban en las tablas de Planner.
-- Preflight de catálogo y datos; aborta sin cambios si el estado no coincide.
-- Las seis FKs de aislamiento entre empresas pertenecen a BAQ-230 y no se
-- recrean aquí. No se borran ni fusionan filas.
BEGIN;

DO $$
DECLARE
  role_type oid;
BEGIN
  SELECT a.atttypid INTO role_type
  FROM pg_attribute AS a
  WHERE a.attrelid = 'public."Usuarios"'::regclass
    AND a.attname = 'rol'
    AND NOT a.attisdropped;

  IF role_type IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_type AS t WHERE t.oid = role_type AND t.typtype = 'e'
  ) THEN
    RAISE EXCEPTION 'BAQ-228: Usuarios.rol no es el enum PostgreSQL esperado';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_enum AS e
    WHERE e.enumtypid = role_type
      AND e.enumlabel NOT IN ('ADMIN', 'USER', 'SUPERADMIN')
  ) THEN
    RAISE EXCEPTION 'BAQ-228: Usuarios.rol tiene etiquetas fuera de ADMIN/USER/SUPERADMIN; revisar antes de restringir';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Usuarios"
    WHERE email IS NULL OR btrim(email) = ''
  ) THEN
    RAISE EXCEPTION 'BAQ-228: Usuarios.email contiene valores nulos o vacíos';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Usuarios"
    GROUP BY lower(email) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'BAQ-228: hay emails duplicados ignorando mayúsculas; resolver manualmente';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Estados"
    WHERE valor IS NOT NULL AND btrim(valor) = ''
  ) THEN
    RAISE EXCEPTION 'BAQ-228: Estados.valor contiene valores vacíos';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Estados"
    WHERE valor IS NOT NULL
    GROUP BY empresa_id, lower(btrim(valor)) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'BAQ-228: hay estados duplicados por empresa/valor; resolver manualmente';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Planificaciones"
    WHERE CASE
      WHEN "año" BETWEEN 1 AND 9999
       AND "año" = trunc("año")
       AND semana_iso BETWEEN 1 AND 53
       AND semana_iso = trunc(semana_iso)
        THEN semana_iso > extract(week FROM make_date("año"::integer, 12, 28))::integer
      ELSE true
    END
  ) THEN
    RAISE EXCEPTION 'BAQ-228: planificación tiene año/semana nulos o semana fuera de 1..53';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Planificaciones"
    GROUP BY empresa_id, "año", semana_iso HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'BAQ-228: hay planificaciones duplicadas por empresa/año/semana; resolver manualmente';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public."Obras"
    WHERE estado IS NULL OR estado::text NOT IN ('Activo', 'Finalizada', 'Pausada')
  ) THEN
    RAISE EXCEPTION 'BAQ-228: Obras.estado contiene valores fuera de Activo/Finalizada/Pausada';
  END IF;
END;
$$;

-- Email se vincula globalmente al perfil de Auth; la búsqueda de RLS usa
-- lower(email) y deniega si encuentra más de un perfil.
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_ci_baq228_uq
  ON public."Usuarios" (lower(email));

-- La UI selecciona/muta Estados por valor dentro de la empresa.
CREATE UNIQUE INDEX IF NOT EXISTS estados_empresa_valor_ci_baq228_uq
  ON public."Estados" (empresa_id, lower(btrim(valor)))
  WHERE valor IS NOT NULL;

-- Una empresa tiene una sola planificación por semana ISO y año ISO.
CREATE UNIQUE INDEX IF NOT EXISTS planificaciones_empresa_semana_iso_baq228_uq
  ON public."Planificaciones" (empresa_id, "año", semana_iso);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Planificaciones"'::regclass
      AND conname = 'planificaciones_semana_anio_iso_baq228_chk'
  ) THEN
    ALTER TABLE public."Planificaciones"
      ADD CONSTRAINT planificaciones_semana_anio_iso_baq228_chk
      CHECK (
        "año" IS NOT NULL
        AND "año" BETWEEN 1 AND 9999
        AND "año" = trunc("año")
        AND semana_iso IS NOT NULL
        AND semana_iso = trunc(semana_iso)
        AND semana_iso BETWEEN 1 AND extract(week FROM make_date("año"::integer, 12, 28))::integer
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Obras"'::regclass
      AND conname = 'obras_estado_valores_baq228_chk'
  ) THEN
    ALTER TABLE public."Obras"
      ADD CONSTRAINT obras_estado_valores_baq228_chk
      CHECK (estado IS NOT NULL AND estado IN ('Activo', 'Finalizada', 'Pausada'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Estados"'::regclass
      AND conname = 'estados_valor_no_vacio_baq228_chk'
  ) THEN
    ALTER TABLE public."Estados"
      ADD CONSTRAINT estados_valor_no_vacio_baq228_chk
      CHECK (btrim(valor) <> '');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Usuarios"'::regclass
      AND conname = 'usuarios_email_no_vacio_baq228_chk'
  ) THEN
    ALTER TABLE public."Usuarios"
      ADD CONSTRAINT usuarios_email_no_vacio_baq228_chk
      CHECK (email IS NOT NULL AND btrim(email) <> '');
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
