-- BAQ-233: reparación aprobada por Carlos el 01/11/2026.
-- Ejecutar antes de 202610310001_normalizar_asignacion_dias.sql.
-- Backup privado del estado completo, sin acceso para los roles de la API.
BEGIN;
LOCK TABLE public."AsignacionObra" IN ACCESS EXCLUSIVE MODE;
CREATE SCHEMA IF NOT EXISTS planner_baq233_backup_20261101;
REVOKE ALL ON SCHEMA planner_baq233_backup_20261101 FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS planner_baq233_backup_20261101.asignaciones
  AS TABLE public."AsignacionObra";
ALTER TABLE planner_baq233_backup_20261101.asignaciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA planner_baq233_backup_20261101
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE fila record; invalidos integer; esperados integer;
BEGIN
  IF (SELECT udt_name FROM information_schema.columns
      WHERE table_schema='public' AND table_name='AsignacionObra' AND column_name='dias') = '_text' THEN
    RETURN; -- Ya migrado: no volver a aplicar la reparación de texto.
  END IF;
  FOR fila IN SELECT a.id, a.dias, b.dias AS original
    FROM public."AsignacionObra" a
    JOIN planner_baq233_backup_20261101.asignaciones b USING(id)
    WHERE a.id IN ('931fee64-440d-46bb-b536-d5bd011487ad','fc821c57-78c6-473f-a883-401765efd70b') LOOP
    SELECT count(*) INTO invalidos FROM jsonb_array_elements_text(fila.dias::jsonb) e(v)
      WHERE v NOT IN ('lunes','martes','miércoles','jueves','viernes','sábado','domingo');
    IF invalidos = 0 THEN CONTINUE; END IF;
    esperados := CASE WHEN fila.id::text='931fee64-440d-46bb-b536-d5bd011487ad' THEN 180 ELSE 20 END;
    IF fila.dias IS DISTINCT FROM fila.original OR invalidos <> esperados THEN
      RAISE EXCEPTION 'La fila % ha cambiado desde la inspección; revisar antes de reparar', fila.id;
    END IF;
    UPDATE public."AsignacionObra" SET dias = CASE
      WHEN id::text='931fee64-440d-46bb-b536-d5bd011487ad' THEN '["martes","miércoles","sábado"]'
      ELSE '["lunes","jueves"]' END
    WHERE id=fila.id;
  END LOOP;
END;
$$;
COMMIT;
