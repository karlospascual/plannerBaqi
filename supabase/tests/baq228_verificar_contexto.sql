-- BAQ-228: confirmar proyecto/schema seleccionados en SQL Editor.
-- Solo lee metadatos; no devuelve filas de negocio ni modifica datos.
-- Esperado: 7 filas, todas existe=true y valido=true.
WITH esperados(tipo, tabla, nombre) AS (
  VALUES
    ('INDEX', 'Usuarios', 'usuarios_email_ci_baq228_uq'),
    ('INDEX', 'Estados', 'estados_empresa_valor_ci_baq228_uq'),
    ('INDEX', 'Planificaciones', 'planificaciones_empresa_semana_iso_baq228_uq'),
    ('CHECK', 'Usuarios', 'usuarios_email_no_vacio_baq228_chk'),
    ('CHECK', 'Estados', 'estados_valor_no_vacio_baq228_chk'),
    ('CHECK', 'Obras', 'obras_estado_valores_baq228_chk'),
    ('CHECK', 'Planificaciones', 'planificaciones_semana_anio_iso_baq228_chk')
), catalogo AS (
  SELECT
    e.tipo,
    e.tabla,
    e.nombre,
    idx.oid AS indice_oid,
    idx_ns.oid AS indice_schema_oid,
    pgidx.indisunique AS indice_unico,
    pgidx.indisvalid AS indice_valido,
    pgidx.indisready AS indice_listo,
    con.oid AS constraint_oid,
    con.convalidated AS constraint_validado,
    CASE
      WHEN e.tipo = 'INDEX' AND idx.oid IS NOT NULL THEN pg_get_indexdef(idx.oid)
      WHEN e.tipo = 'CHECK' AND con.oid IS NOT NULL THEN pg_get_constraintdef(con.oid, true)
      ELSE NULL
    END AS definicion
  FROM esperados AS e
  LEFT JOIN pg_class AS idx
    ON e.tipo = 'INDEX' AND idx.relname = e.nombre
  LEFT JOIN pg_namespace AS idx_ns
    ON idx_ns.oid = idx.relnamespace AND idx_ns.nspname = 'public'
  LEFT JOIN pg_index AS pgidx
    ON pgidx.indexrelid = idx.oid
  LEFT JOIN pg_constraint AS con
    ON e.tipo = 'CHECK'
    AND con.conrelid = to_regclass(format('public.%I', e.tabla))
    AND con.conname = e.nombre
)
SELECT
  current_database() AS base_de_datos,
  current_schema() AS esquema_sesion,
  tipo,
  tabla,
  nombre,
  CASE tipo
    WHEN 'INDEX' THEN indice_oid IS NOT NULL AND indice_schema_oid IS NOT NULL
    ELSE constraint_oid IS NOT NULL
  END AS existe,
  CASE tipo
    WHEN 'INDEX' THEN coalesce(indice_unico AND indice_valido AND indice_listo, false)
    ELSE coalesce(constraint_validado, false)
  END AS valido,
  definicion
FROM catalogo
ORDER BY tipo, tabla, nombre;
