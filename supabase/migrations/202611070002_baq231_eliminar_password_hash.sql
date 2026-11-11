-- BAQ-231: retirar la columna heredada que almacenaba contraseñas de Planner.
-- Las credenciales se gestionan exclusivamente mediante Supabase Auth.
BEGIN;

ALTER TABLE public."Usuarios"
  DROP COLUMN IF EXISTS password_hash;

NOTIFY pgrst, 'reload schema';

COMMIT;
