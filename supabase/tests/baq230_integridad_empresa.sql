-- BAQ-230: inspección de solo lectura previa a VALIDATE CONSTRAINT.
-- Resultado esperado: seis filas con violations=0.
WITH checks(nombre) AS (
  VALUES
    ('asignacion_empleado_misma_empresa_fkey'),
    ('asignacion_obra_misma_empresa_fkey'),
    ('asignacion_plan_misma_empresa_fkey'),
    ('empleado_estado_misma_empresa_fkey'),
    ('empleado_jefe_misma_empresa_fkey'),
    ('obra_estado_misma_empresa_fkey')
),
violaciones AS (
  SELECT 'asignacion_empleado_misma_empresa_fkey'::text AS nombre, a.id::text AS id
  FROM public."AsignacionObra" AS a
  LEFT JOIN public."Empleados" AS e
    ON e.id = a.empleado_id AND e.empresa_id = a.empresa_id
  WHERE e.id IS NULL

  UNION ALL

  SELECT 'asignacion_obra_misma_empresa_fkey', a.id::text
  FROM public."AsignacionObra" AS a
  LEFT JOIN public."Obras" AS o
    ON o.id = a.obra_id AND o.empresa_id = a.empresa_id
  WHERE o.id IS NULL

  UNION ALL

  SELECT 'asignacion_plan_misma_empresa_fkey', a.id::text
  FROM public."AsignacionObra" AS a
  LEFT JOIN public."Planificaciones" AS p
    ON p.id = a.planificacion_id AND p.empresa_id = a.empresa_id
  WHERE p.id IS NULL

  UNION ALL

  SELECT 'empleado_estado_misma_empresa_fkey', e.id::text
  FROM public."Empleados" AS e
  LEFT JOIN public."Estados" AS s
    ON s.id = e.estado_id AND s.empresa_id = e.empresa_id
  WHERE e.estado_id IS NOT NULL AND s.id IS NULL

  UNION ALL

  SELECT 'empleado_jefe_misma_empresa_fkey', e.id::text
  FROM public."Empleados" AS e
  LEFT JOIN public."Empleados" AS jefe
    ON jefe.id = e.jefe_equipo_id AND jefe.empresa_id = e.empresa_id
  WHERE e.jefe_equipo_id IS NOT NULL AND jefe.id IS NULL

  UNION ALL

  SELECT 'obra_estado_misma_empresa_fkey', o.id::text
  FROM public."Obras" AS o
  LEFT JOIN public."Estados" AS s
    ON s.id = o.etiqueta_defecto AND s.empresa_id = o.empresa_id
  WHERE o.etiqueta_defecto IS NOT NULL AND s.id IS NULL
)
SELECT
  c.nombre AS constraint_name,
  count(v.id) AS violations,
  coalesce(
    (array_agg(v.id ORDER BY v.id) FILTER (WHERE v.id IS NOT NULL))[1:10],
    ARRAY[]::text[]
  ) AS sample_record_ids
FROM checks AS c
LEFT JOIN violaciones AS v ON v.nombre = c.nombre
GROUP BY c.nombre
ORDER BY c.nombre;
