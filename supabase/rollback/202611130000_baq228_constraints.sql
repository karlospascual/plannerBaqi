-- Reversión de BAQ-228. Solo elimina constraints e índices creados por esa
-- migración. No borra ni restaura filas. Revisar dependencias antes de ejecutar.
BEGIN;

ALTER TABLE public."Usuarios"
  DROP CONSTRAINT IF EXISTS usuarios_email_no_vacio_baq228_chk;
ALTER TABLE public."Estados"
  DROP CONSTRAINT IF EXISTS estados_valor_no_vacio_baq228_chk;
ALTER TABLE public."Obras"
  DROP CONSTRAINT IF EXISTS obras_estado_valores_baq228_chk;
ALTER TABLE public."Planificaciones"
  DROP CONSTRAINT IF EXISTS planificaciones_semana_anio_iso_baq228_chk;

DROP INDEX IF EXISTS public.usuarios_email_ci_baq228_uq;
DROP INDEX IF EXISTS public.estados_empresa_valor_ci_baq228_uq;
DROP INDEX IF EXISTS public.planificaciones_empresa_semana_iso_baq228_uq;

NOTIFY pgrst, 'reload schema';
COMMIT;
