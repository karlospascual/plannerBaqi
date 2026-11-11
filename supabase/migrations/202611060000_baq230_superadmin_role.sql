-- BAQ-230: reservar una etiqueta de rol de plataforma antes de activar RLS.
-- Separa la adición del valor enum de su uso en la migración siguiente.
BEGIN;

DO $$
DECLARE
  tipo_schema text;
  tipo_nombre text;
  tipo_clase "char";
BEGIN
  SELECT n.nspname, t.typname, t.typtype
    INTO tipo_schema, tipo_nombre, tipo_clase
  FROM pg_attribute AS a
  JOIN pg_type AS t ON t.oid = a.atttypid
  JOIN pg_namespace AS n ON n.oid = t.typnamespace
  WHERE a.attrelid = 'public."Usuarios"'::regclass
    AND a.attname = 'rol'
    AND NOT a.attisdropped;

  IF tipo_clase IS DISTINCT FROM 'e' THEN
    RAISE EXCEPTION 'Usuarios.rol debe ser un enum PostgreSQL; tipo actual: %.%', tipo_schema, tipo_nombre;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum AS e
    JOIN pg_type AS t ON t.oid = e.enumtypid
    JOIN pg_namespace AS n ON n.oid = t.typnamespace
    WHERE n.nspname = tipo_schema
      AND t.typname = tipo_nombre
      AND e.enumlabel = 'SUPERADMIN'
  ) THEN
    EXECUTE format('ALTER TYPE %I.%I ADD VALUE %L', tipo_schema, tipo_nombre, 'SUPERADMIN');
  END IF;
END;
$$;

COMMIT;
