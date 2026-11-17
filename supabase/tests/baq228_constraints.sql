-- BAQ-228: comprobar que los constraints rechazan cambios inválidos.
-- Ejecutar solo después de la migración, en SQL Editor como operador confiable.
-- Todos los cambios están dentro de la transacción y se revierten al final.
BEGIN;

DO $$
DECLARE
  rechazado boolean;
  id_a uuid;
  id_b uuid;
  email_b text;
  valor_b text;
  empresa uuid;
  anio_b integer;
  semana_b integer;
  anio_fixture integer;
  token text := txid_current()::text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_index AS i
    JOIN pg_class AS idx ON idx.oid = i.indexrelid
    WHERE idx.relname = 'usuarios_email_ci_baq228_uq' AND i.indisunique AND i.indisvalid
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_index AS i
    JOIN pg_class AS idx ON idx.oid = i.indexrelid
    WHERE idx.relname = 'estados_empresa_valor_ci_baq228_uq' AND i.indisunique AND i.indisvalid
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_index AS i
    JOIN pg_class AS idx ON idx.oid = i.indexrelid
    WHERE idx.relname = 'planificaciones_empresa_semana_iso_baq228_uq' AND i.indisunique AND i.indisvalid
  ) THEN
    RAISE EXCEPTION 'FALLO: faltan índices únicos BAQ-228 válidos';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Planificaciones"'::regclass
      AND conname = 'planificaciones_semana_anio_iso_baq228_chk'
      AND convalidated
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Obras"'::regclass
      AND conname = 'obras_estado_valores_baq228_chk'
      AND convalidated
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Usuarios"'::regclass
      AND conname = 'usuarios_email_no_vacio_baq228_chk'
      AND convalidated
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public."Estados"'::regclass
      AND conname = 'estados_valor_no_vacio_baq228_chk'
      AND convalidated
  ) THEN
    RAISE EXCEPTION 'FALLO: faltan constraints BAQ-228 validados';
  END IF;

  SELECT a.id, b.id, b.email INTO id_a, id_b, email_b
  FROM public."Usuarios" AS a
  JOIN public."Usuarios" AS b ON a.id <> b.id
  LIMIT 1;
  IF id_a IS NULL THEN RAISE EXCEPTION 'FALLO: faltan perfiles para probar email único'; END IF;
  rechazado := false;
  BEGIN
    UPDATE public."Usuarios" SET email = email_b WHERE id = id_a;
  EXCEPTION WHEN unique_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un email duplicado'; END IF;

  SELECT id INTO empresa FROM public."Empresas" LIMIT 1;
  IF empresa IS NULL THEN RAISE EXCEPTION 'FALLO: no hay empresa para crear fixtures transaccionales'; END IF;
  INSERT INTO public."Estados" (empresa_id, valor, color)
  VALUES (empresa, '__BAQ228_A_' || token, '#000000') RETURNING id INTO id_a;
  INSERT INTO public."Estados" (empresa_id, valor, color)
  VALUES (empresa, '__BAQ228_B_' || token, '#000000') RETURNING valor INTO valor_b;
  rechazado := false;
  BEGIN
    UPDATE public."Estados" SET valor = valor_b WHERE id = id_a;
  EXCEPTION WHEN unique_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un estado duplicado en la empresa'; END IF;

  SELECT iso_year INTO anio_fixture
  FROM generate_series(9000, 9998) AS series(iso_year)
  WHERE extract(week FROM make_date(iso_year, 12, 28)) = 52
    AND NOT EXISTS (
      SELECT 1 FROM public."Planificaciones" AS p
      WHERE p.empresa_id = empresa AND p."año" = iso_year
    )
  ORDER BY iso_year
  LIMIT 1;
  IF anio_fixture IS NULL THEN RAISE EXCEPTION 'FALLO: no se pudo elegir año libre para fixture'; END IF;
  INSERT INTO public."Planificaciones" (empresa_id, fecha, "año", semana_iso)
  VALUES (empresa, current_date, anio_fixture, 1) RETURNING id INTO id_a;
  INSERT INTO public."Planificaciones" (empresa_id, fecha, "año", semana_iso)
  VALUES (empresa, current_date, anio_fixture, 2) RETURNING semana_iso INTO semana_b;
  anio_b := anio_fixture;
  rechazado := false;
  BEGIN
    UPDATE public."Planificaciones"
    SET "año" = anio_b, semana_iso = semana_b
    WHERE id = id_a;
  EXCEPTION WHEN unique_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó una planificación duplicada'; END IF;

  SELECT id INTO id_a FROM public."Planificaciones" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Planificaciones" SET semana_iso = 0 WHERE id = id_a;
  EXCEPTION WHEN check_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó una semana ISO inválida'; END IF;

  SELECT id INTO id_a FROM public."Planificaciones" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Planificaciones" SET semana_iso = 1.5 WHERE id = id_a;
  EXCEPTION WHEN check_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó una semana ISO no entera'; END IF;

  rechazado := false;
  BEGIN
    UPDATE public."Planificaciones" SET "año" = anio_fixture + 0.5 WHERE id = id_a;
  EXCEPTION WHEN check_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un año ISO no entero'; END IF;

  SELECT id INTO id_a FROM public."Obras" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Obras" SET estado = '__BAQ228_INVALIDO__' WHERE id = id_a;
  EXCEPTION WHEN check_violation OR invalid_text_representation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un estado de obra inválido'; END IF;

  SELECT id INTO id_a FROM public."Usuarios" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Usuarios" SET email = '   ' WHERE id = id_a;
  EXCEPTION WHEN check_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un email vacío'; END IF;

  SELECT id INTO id_a FROM public."Estados" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Estados" SET valor = '   ' WHERE id = id_a;
  EXCEPTION WHEN check_violation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: se aceptó un valor de estado vacío'; END IF;

  SELECT id INTO id_a FROM public."Usuarios" LIMIT 1;
  rechazado := false;
  BEGIN
    UPDATE public."Usuarios" SET rol = '__BAQ228_INVALIDO__' WHERE id = id_a;
  EXCEPTION WHEN invalid_text_representation THEN rechazado := true;
  END;
  IF NOT rechazado THEN RAISE EXCEPTION 'FALLO: el enum aceptó un rol inválido'; END IF;
END;
$$;

ROLLBACK;
