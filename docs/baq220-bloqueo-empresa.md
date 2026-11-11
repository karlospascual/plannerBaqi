# BAQ-220 · Bloqueo operativo de empresa

## Comportamiento

- El bloqueo y la edición de datos de empresa se administran desde `/empresas`, visible solo para SUPERADMIN.
- Una empresa bloqueada exige un motivo y registra la fecha y el usuario que cambió el estado.
- `planner_security.planner_empresa_permitida()` consulta el estado actual en cada evaluación RLS. Las operaciones de negocio de la empresa bloqueada quedan denegadas, incluso para sesiones que ya tenían un JWT.
- El login de Planner solo muestra empresas activas. Si una cuenta no tiene ninguna disponible, Planner cierra su sesión local y muestra un mensaje de acceso bloqueado.
- La SPA comprueba cada 10 segundos y al recuperar foco si la empresa activa sigue operativa. Si se bloquea, intenta cerrar todas las sesiones Auth del usuario y limpia el estado local.
- Supabase mantiene válido un access token JWT emitido hasta su `exp`; por eso el bloqueo inmediato de datos se hace en RLS. La revocación de refresh tokens evita renovar la sesión; el cliente elimina los datos descargados al detectar el bloqueo.
- La portada pública actual no expone datos de empresas y `anon` no tiene grants sobre las tablas. Al implementar token o vista pública en BAQ-221, su validación debe comprobar también `Empresas.bloqueada = false`.

## Despliegue y validación

1. Aplicar `supabase/migrations/202611070001_baq220_bloqueo_empresa.sql` en Supabase.
2. Ejecutar `supabase/tests/baq220_bloqueo_empresa.sql` como `postgres`. Deben pasar las comprobaciones RLS de usuario, escrituras, administración SUPERADMIN y desbloqueo; el script termina en `ROLLBACK`.
3. Iniciar sesión como SUPERADMIN en Planner y abrir `/empresas`; comprobar edición, bloqueo con motivo y desbloqueo.
4. En una sesión USER/ADMIN de la empresa de prueba, comprobar que la planificación deja de devolver datos y que la sesión vuelve a portada/login; tras desbloquear, debe poder entrar otra vez.
5. No marcar la funcionalidad como desplegada hasta confirmar la migración remota y la prueba funcional.
