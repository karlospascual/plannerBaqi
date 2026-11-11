-- BAQ-230: comparar perfiles de Planner con cuentas de Supabase Auth.
-- Solo muestra emails, roles e IDs; no lee contraseñas ni tokens.
SELECT
  coalesce(u.email, a.email) AS email,
  u.rol::text AS rol_planner,
  (u.id IS NOT NULL) AS tiene_perfil_planner,
  a.id AS auth_user_id,
  (a.id IS NOT NULL) AS tiene_cuenta_auth,
  a.email_confirmed_at IS NOT NULL AS email_confirmado
FROM auth.users AS a
FULL JOIN public."Usuarios" AS u
  ON lower(u.email) = lower(a.email)
ORDER BY email;
