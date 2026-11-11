-- BAQ-230: validar referencias históricas tras confirmar cero violaciones.
BEGIN;

ALTER TABLE public."AsignacionObra"
  VALIDATE CONSTRAINT asignacion_empleado_misma_empresa_fkey;
ALTER TABLE public."AsignacionObra"
  VALIDATE CONSTRAINT asignacion_obra_misma_empresa_fkey;
ALTER TABLE public."AsignacionObra"
  VALIDATE CONSTRAINT asignacion_plan_misma_empresa_fkey;
ALTER TABLE public."Empleados"
  VALIDATE CONSTRAINT empleado_estado_misma_empresa_fkey;
ALTER TABLE public."Empleados"
  VALIDATE CONSTRAINT empleado_jefe_misma_empresa_fkey;
ALTER TABLE public."Obras"
  VALIDATE CONSTRAINT obra_estado_misma_empresa_fkey;

COMMIT;
