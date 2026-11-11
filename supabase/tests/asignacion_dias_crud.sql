-- BAQ-233: ejecutar tras migrar. Todas las escrituras se revierten.
BEGIN;
DO $$ DECLARE fixture public."AsignacionObra"%ROWTYPE; actual text[]; invalido text[]; BEGIN
SELECT * INTO STRICT fixture FROM public."AsignacionObra" LIMIT 1;
fixture.id:=gen_random_uuid(); fixture.dias:=ARRAY['lunes','miércoles'];
INSERT INTO public."AsignacionObra" SELECT fixture.*;
SELECT dias INTO actual FROM public."AsignacionObra" WHERE id=fixture.id;
IF actual IS DISTINCT FROM fixture.dias THEN RAISE EXCEPTION 'Alta incorrecta'; END IF;
UPDATE public."AsignacionObra" SET dias=ARRAY['miércoles','sábado'] WHERE id=fixture.id;
SELECT dias INTO actual FROM public."AsignacionObra" WHERE id=fixture.id;
IF actual IS DISTINCT FROM ARRAY['miércoles','sábado'] THEN RAISE EXCEPTION 'Edición incorrecta'; END IF;
FOREACH invalido SLICE 1 IN ARRAY ARRAY[ARRAY['festivo','lunes'],ARRAY['lunes','lunes'],ARRAY['martes','lunes'],ARRAY['lunes',NULL]] LOOP
BEGIN UPDATE public."AsignacionObra" SET dias=invalido WHERE id=fixture.id;
EXCEPTION WHEN check_violation THEN CONTINUE; END;
RAISE EXCEPTION 'Constraint aceptó días inválidos'; END LOOP;
BEGIN UPDATE public."AsignacionObra" SET dias=NULL WHERE id=fixture.id;
EXCEPTION WHEN not_null_violation THEN actual:=NULL; END;
IF actual IS NOT NULL THEN RAISE EXCEPTION 'Se aceptó NULL'; END IF;
UPDATE public."AsignacionObra" SET dias=array_remove(dias,'miércoles') WHERE id=fixture.id;
SELECT dias INTO actual FROM public."AsignacionObra" WHERE id=fixture.id;
IF actual IS DISTINCT FROM ARRAY['sábado'] THEN RAISE EXCEPTION 'Borrado parcial incorrecto'; END IF;
DELETE FROM public."AsignacionObra" WHERE id=fixture.id AND cardinality(array_remove(dias,'sábado'))=0;
IF EXISTS (SELECT FROM public."AsignacionObra" WHERE id=fixture.id) THEN RAISE EXCEPTION 'Borrado final incorrecto'; END IF;
fixture.id:=gen_random_uuid(); fixture.dias:=ARRAY[]::text[];
INSERT INTO public."AsignacionObra" SELECT fixture.*;
IF NOT EXISTS (SELECT FROM public."AsignacionObra" WHERE id=fixture.id AND dias=ARRAY[]::text[]) THEN RAISE EXCEPTION 'Array vacío rechazado'; END IF;
END; $$;
ROLLBACK;
SELECT 'Alta, edición, acentos, restricciones, vacío y borrados correctos; fixtures revertidas' AS resultado;
