-- BAQ-233. Ejecutar primero en una copia del entorno y con copia de seguridad.
-- No ejecutar con clientes escribiendo: desplegar el cliente nuevo tras verificar.
BEGIN;

LOCK TABLE public."AsignacionObra" IN ACCESS EXCLUSIVE MODE;

-- Temporal: los formatos heredados solo se interpretan durante la migración.
CREATE OR REPLACE FUNCTION pg_temp.planner_normalizar_dias(valor jsonb)
RETURNS text[] LANGUAGE plpgsql AS $$
DECLARE
  elementos text[];
  resultado text[];
  texto text;
  calendario constant text[] := ARRAY[
    'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'
  ];
BEGIN
  IF valor IS NULL OR valor = 'null'::jsonb THEN
    RETURN ARRAY[]::text[];
  ELSIF jsonb_typeof(valor) = 'array' THEN
    IF EXISTS (SELECT FROM jsonb_array_elements(valor) AS e(v)
               WHERE jsonb_typeof(v) <> 'string') THEN
      RAISE EXCEPTION 'dias contiene elementos que no son texto';
    END IF;
    SELECT coalesce(array_agg(v), ARRAY[]::text[]) INTO elementos
      FROM jsonb_array_elements_text(valor) AS e(v);
  ELSIF jsonb_typeof(valor) = 'string' THEN
    texto := btrim(valor #>> '{}');
    IF left(texto, 1) = '[' THEN
      -- Solo un nivel de serialización JSON; no aceptar strings recursivos.
      IF jsonb_typeof(texto::jsonb) <> 'array' THEN
        RAISE EXCEPTION 'dias JSON debe ser un array';
      END IF;
      RETURN pg_temp.planner_normalizar_dias(texto::jsonb);
    ELSIF left(texto, 1) = '{' THEN
      elementos := texto::text[];
    ELSE
      elementos := string_to_array(texto, ',');
    END IF;
  ELSE
    RAISE EXCEPTION 'tipo de dias no soportado';
  END IF;

  IF coalesce(array_ndims(elementos), 1) > 1 THEN
    RAISE EXCEPTION 'dias debe ser un array unidimensional';
  END IF;
  SELECT coalesce(array_agg(lower(btrim(v))), ARRAY[]::text[]) INTO elementos
    FROM unnest(elementos) AS e(v);
  IF EXISTS (SELECT FROM unnest(elementos) AS e(v)
             WHERE v IS NULL OR NOT (v = ANY(calendario))) THEN
    RAISE EXCEPTION 'dias contiene un día desconocido, vacío o nulo';
  END IF;
  SELECT coalesce(array_agg(v ORDER BY orden), ARRAY[]::text[]) INTO resultado
    FROM unnest(calendario) WITH ORDINALITY AS e(v, orden)
    WHERE v = ANY(elementos);
  RETURN resultado;
END;
$$;

-- Prevalidar todo antes de cambiar el esquema. Un error identifica la fila y
-- aborta la transacción completa, sin descartar valores desconocidos.
DO $$
DECLARE fila record;
BEGIN
  FOR fila IN SELECT id, to_jsonb(dias) AS valor FROM public."AsignacionObra" LOOP
    BEGIN
      PERFORM pg_temp.planner_normalizar_dias(fila.valor);
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'No se puede migrar AsignacionObra id=%: %', fila.id, SQLERRM;
    END;
  END LOOP;
END;
$$;

ALTER TABLE public."AsignacionObra"
  DROP CONSTRAINT IF EXISTS asignacion_obra_dias_canonicos;
ALTER TABLE public."AsignacionObra" ALTER COLUMN dias DROP DEFAULT;
ALTER TABLE public."AsignacionObra" ALTER COLUMN dias TYPE text[]
  USING pg_temp.planner_normalizar_dias(to_jsonb(dias));
ALTER TABLE public."AsignacionObra" ALTER COLUMN dias SET DEFAULT ARRAY[]::text[];
ALTER TABLE public."AsignacionObra" ALTER COLUMN dias SET NOT NULL;

-- Mantener una función pura para poder validar orden, duplicados y valores
-- también en escrituras directas a la base de datos.
CREATE OR REPLACE FUNCTION public.planner_dias_canonicos(dias text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT dias IS NOT NULL AND dias = ARRAY(
    SELECT d FROM unnest(ARRAY[
      'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'
    ]) WITH ORDINALITY AS calendario(d, orden)
    WHERE d = ANY(dias) ORDER BY orden
  );
$$;
ALTER TABLE public."AsignacionObra" ADD CONSTRAINT asignacion_obra_dias_canonicos
  CHECK (public.planner_dias_canonicos(dias));

NOTIFY pgrst, 'reload schema';
COMMIT;
