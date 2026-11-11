-- Ejecutar en la MISMA sesión, justo después de la migración, en una copia.
-- La función temporal de conversión sigue disponible en esa sesión.
BEGIN;
DO $$
DECLARE valor jsonb;
BEGIN
  IF pg_temp.planner_normalizar_dias('[" Martes ","lunes","lunes"]')
       IS DISTINCT FROM ARRAY['lunes', 'martes'] THEN
    RAISE EXCEPTION 'Falló normalización, orden o deduplicación';
  END IF;
  IF pg_temp.planner_normalizar_dias(to_jsonb('["sábado","miércoles"]'::text))
       IS DISTINCT FROM ARRAY['miércoles', 'sábado'] THEN
    RAISE EXCEPTION 'Falló JSON serializado';
  END IF;
  IF pg_temp.planner_normalizar_dias(to_jsonb('{" Lunes ",martes}'::text))
       IS DISTINCT FROM ARRAY['lunes', 'martes'] THEN
    RAISE EXCEPTION 'Falló literal PostgreSQL';
  END IF;
  IF pg_temp.planner_normalizar_dias(to_jsonb('lunes, martes'::text))
       IS DISTINCT FROM ARRAY['lunes', 'martes'] THEN
    RAISE EXCEPTION 'Falló lista separada por comas';
  END IF;
  FOREACH valor IN ARRAY ARRAY['null'::jsonb, '[]'::jsonb, '"{}"'::jsonb, '""'::jsonb] LOOP
    IF pg_temp.planner_normalizar_dias(valor) IS DISTINCT FROM ARRAY[]::text[] THEN
      RAISE EXCEPTION 'Falló normalización de vacíos';
    END IF;
  END LOOP;
  FOREACH valor IN ARRAY ARRAY[
    '["festivo"]'::jsonb, '[null]'::jsonb, '[1]'::jsonb,
    '[["lunes"]]'::jsonb, '{}'::jsonb, '"[roto"'::jsonb,
    '"{lunes,NULL}"'::jsonb, '[""]'::jsonb
  ] LOOP
    BEGIN
      PERFORM pg_temp.planner_normalizar_dias(valor);
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;
    RAISE EXCEPTION 'Se aceptó un valor inválido: %', valor;
  END LOOP;
  IF NOT public.planner_dias_canonicos(ARRAY[]::text[])
     OR NOT public.planner_dias_canonicos(ARRAY['lunes','miércoles','sábado'])
     OR public.planner_dias_canonicos(NULL)
     OR public.planner_dias_canonicos(ARRAY['lunes','lunes'])
     OR public.planner_dias_canonicos(ARRAY['martes','lunes'])
     OR public.planner_dias_canonicos(ARRAY['festivo'])
     OR public.planner_dias_canonicos(ARRAY[NULL]::text[]) THEN
    RAISE EXCEPTION 'Falló validación del formato canónico';
  END IF;
  IF EXISTS (SELECT FROM public."AsignacionObra"
             WHERE NOT public.planner_dias_canonicos(dias)) THEN
    RAISE EXCEPTION 'Quedan registros no canónicos';
  END IF;
END;
$$;
ROLLBACK;
