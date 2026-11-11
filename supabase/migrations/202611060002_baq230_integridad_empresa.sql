-- BAQ-230: impedir referencias entre empresas aunque se manipulen los UUID.
-- NOT VALID conserva los datos existentes y aplica el control a nuevas
-- escrituras; tras revisar legacy, validar con ALTER TABLE ... VALIDATE.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS empleados_id_empresa_uq
  ON public."Empleados" (id, empresa_id);
CREATE UNIQUE INDEX IF NOT EXISTS estados_id_empresa_uq
  ON public."Estados" (id, empresa_id);
CREATE UNIQUE INDEX IF NOT EXISTS obras_id_empresa_uq
  ON public."Obras" (id, empresa_id);
CREATE UNIQUE INDEX IF NOT EXISTS planificaciones_id_empresa_uq
  ON public."Planificaciones" (id, empresa_id);

ALTER TABLE public."AsignacionObra"
  ADD CONSTRAINT asignacion_empleado_misma_empresa_fkey
  FOREIGN KEY (empleado_id, empresa_id)
  REFERENCES public."Empleados" (id, empresa_id) NOT VALID;
ALTER TABLE public."AsignacionObra"
  ADD CONSTRAINT asignacion_obra_misma_empresa_fkey
  FOREIGN KEY (obra_id, empresa_id)
  REFERENCES public."Obras" (id, empresa_id) NOT VALID;
ALTER TABLE public."AsignacionObra"
  ADD CONSTRAINT asignacion_plan_misma_empresa_fkey
  FOREIGN KEY (planificacion_id, empresa_id)
  REFERENCES public."Planificaciones" (id, empresa_id) NOT VALID;
ALTER TABLE public."Empleados"
  ADD CONSTRAINT empleado_estado_misma_empresa_fkey
  FOREIGN KEY (estado_id, empresa_id)
  REFERENCES public."Estados" (id, empresa_id) NOT VALID;
ALTER TABLE public."Empleados"
  ADD CONSTRAINT empleado_jefe_misma_empresa_fkey
  FOREIGN KEY (jefe_equipo_id, empresa_id)
  REFERENCES public."Empleados" (id, empresa_id) NOT VALID;
ALTER TABLE public."Obras"
  ADD CONSTRAINT obra_estado_misma_empresa_fkey
  FOREIGN KEY (etiqueta_defecto, empresa_id)
  REFERENCES public."Estados" (id, empresa_id) NOT VALID;

COMMIT;
