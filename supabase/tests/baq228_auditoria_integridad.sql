-- BAQ-228: inventario de solo lectura previo a constraints e índices.
-- Ejecutar en Supabase SQL Editor. Devuelve un único JSON y no modifica filas.
-- No devuelve emails ni IDs de datos de negocio.
WITH
fk_check_inventory AS (
  SELECT
    rel.relname AS tabla,
    con.conname AS nombre,
    CASE con.contype
      WHEN 'p' THEN 'PRIMARY KEY'
      WHEN 'u' THEN 'UNIQUE'
      WHEN 'f' THEN 'FOREIGN KEY'
      WHEN 'c' THEN 'CHECK'
      WHEN 'x' THEN 'EXCLUDE'
      ELSE con.contype::text
    END AS tipo,
    pg_get_constraintdef(con.oid, true) AS definicion,
    con.convalidated AS validada,
    CASE con.confdeltype
      WHEN 'a' THEN 'NO ACTION'
      WHEN 'r' THEN 'RESTRICT'
      WHEN 'c' THEN 'CASCADE'
      WHEN 'n' THEN 'SET NULL'
      WHEN 'd' THEN 'SET DEFAULT'
      ELSE NULL
    END AS al_borrar
  FROM pg_constraint AS con
  JOIN pg_class AS rel ON rel.oid = con.conrelid
  JOIN pg_namespace AS n ON n.oid = rel.relnamespace
  WHERE n.nspname = 'public'
    AND rel.relname IN (
      'Empresas', 'Usuarios', 'Empleados', 'Estados', 'Obras',
      'Planificaciones', 'AsignacionObra'
    )
),
column_inventory AS (
  SELECT
    c.table_name AS tabla,
    c.column_name AS columna,
    c.data_type AS tipo,
    c.udt_name AS tipo_subyacente,
    c.is_nullable = 'NO' AS no_nulo,
    c.column_default AS valor_por_defecto
  FROM information_schema.columns AS c
  WHERE c.table_schema = 'public'
    AND c.table_name IN (
      'Empresas', 'Usuarios', 'Empleados', 'Estados', 'Obras',
      'Planificaciones', 'AsignacionObra'
    )
),
indices AS (
  SELECT
    i.tablename AS tabla,
    i.indexname AS nombre,
    i.indexdef AS definicion,
    pgidx.indisvalid AS valido,
    pgidx.indisready AS listo
  FROM pg_indexes AS i
  JOIN pg_class AS idx ON idx.relname = i.indexname
  JOIN pg_namespace AS ns ON ns.oid = idx.relnamespace AND ns.nspname = i.schemaname
  JOIN pg_index AS pgidx ON pgidx.indexrelid = idx.oid
  WHERE i.schemaname = 'public'
    AND i.tablename IN (
      'Empresas', 'Usuarios', 'Empleados', 'Estados', 'Obras',
      'Planificaciones', 'AsignacionObra'
    )
    AND i.indexdef ILIKE '%UNIQUE%'
),
roles AS (
  SELECT
    ns.nspname AS esquema_tipo,
    typ.typname AS tipo,
    enum.enumlabel AS valor,
    enum.enumsortorder AS orden
  FROM pg_attribute AS att
  JOIN pg_class AS rel ON rel.oid = att.attrelid
  JOIN pg_namespace AS relns ON relns.oid = rel.relnamespace
  JOIN pg_type AS typ ON typ.oid = att.atttypid
  JOIN pg_namespace AS ns ON ns.oid = typ.typnamespace
  LEFT JOIN pg_enum AS enum ON enum.enumtypid = typ.oid
  WHERE relns.nspname = 'public'
    AND rel.relname = 'Usuarios'
    AND att.attname = 'rol'
    AND NOT att.attisdropped
),
duplicados AS (
  SELECT 'Usuarios.lower(email)' AS clave,
         count(*) AS grupos_duplicados,
         coalesce(sum(n), 0) AS filas_en_grupos
  FROM (
    SELECT count(*) AS n FROM public."Usuarios"
    WHERE email IS NOT NULL
    GROUP BY lower(email) HAVING count(*) > 1
  ) AS d
  UNION ALL
  SELECT 'Estados.(empresa_id, lower(btrim(valor)))', count(*), coalesce(sum(n), 0)
  FROM (
    SELECT count(*) AS n FROM public."Estados"
    WHERE valor IS NOT NULL
    GROUP BY empresa_id, lower(btrim(valor)) HAVING count(*) > 1
  ) AS d
  UNION ALL
  SELECT 'Planificaciones.(empresa_id, año, semana_iso)', count(*), coalesce(sum(n), 0)
  FROM (
    SELECT count(*) AS n FROM public."Planificaciones"
    GROUP BY empresa_id, "año", semana_iso HAVING count(*) > 1
  ) AS d
),
estados_obra AS (
  SELECT estado::text AS valor, count(*) AS cantidad
  FROM public."Obras"
  GROUP BY estado::text
),
planificacion AS (
  SELECT
    count(*) FILTER (WHERE "año" IS NULL) AS anio_nulo,
    count(*) FILTER (WHERE "año" IS NOT NULL AND "año" NOT BETWEEN 1 AND 9999) AS anio_fuera_de_rango,
    count(*) FILTER (WHERE semana_iso IS NULL) AS semana_nula,
    count(*) FILTER (WHERE semana_iso IS NOT NULL AND semana_iso NOT BETWEEN 1 AND 53) AS semana_fuera_de_rango,
    count(*) FILTER (
      WHERE CASE
        WHEN "año" BETWEEN 1 AND 9999 AND semana_iso BETWEEN 1 AND 53
          THEN semana_iso > extract(week FROM make_date("año"::integer, 12, 28))::integer
        ELSE false
      END
    ) AS semana_no_existente_en_anio_iso
  FROM public."Planificaciones"
),
estado_valor AS (
  SELECT
    count(*) FILTER (WHERE valor IS NULL) AS valor_nulo,
    count(*) FILTER (WHERE valor IS NOT NULL AND btrim(valor) = '') AS valor_vacio
  FROM public."Estados"
),
usuario_email AS (
  SELECT count(*) FILTER (WHERE email IS NULL OR btrim(email) = '') AS email_vacio
  FROM public."Usuarios"
)
SELECT jsonb_build_object(
  'contexto', jsonb_build_object('base_de_datos', current_database(), 'esquema_sesion', current_schema()),
  'constraints', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.tabla, c.tipo, c.nombre) FROM fk_check_inventory AS c), '[]'::jsonb),
  'columnas', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.tabla, c.columna) FROM column_inventory AS c), '[]'::jsonb),
  'indices_unicos', coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.tabla, i.nombre) FROM indices AS i), '[]'::jsonb),
  'enum_rol', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.orden) FROM roles AS r), '[]'::jsonb),
  'duplicados', coalesce((SELECT jsonb_object_agg(d.clave, jsonb_build_object('grupos', d.grupos_duplicados, 'filas', d.filas_en_grupos)) FROM duplicados AS d), '{}'::jsonb),
  'valores_estado_obra', coalesce((SELECT jsonb_object_agg(coalesce(e.valor, '<NULL>'), e.cantidad) FROM estados_obra AS e), '{}'::jsonb),
  'estados_valor_nulo_vacio', (SELECT to_jsonb(e) FROM estado_valor AS e),
  'planificacion_nulos_rangos', (SELECT to_jsonb(p) FROM planificacion AS p),
  'usuarios_email_vacio', (SELECT email_vacio FROM usuario_email)
) AS auditoria_baq228;
