# BAQ-224 · Alta inicial de empresa y ADMIN

## Alcance implementado

El alta se realiza desde un endpoint Node propio (`api/server.mjs`), junto a React + Vite. El navegador solo envía nombre de empresa, correo del ADMIN y datos opcionales; nunca recibe ni maneja la clave `service_role`.

1. El backend valida la sesión con el servicio Auth configurado y comprueba que el usuario tiene perfil `SUPERADMIN` en Planner.
2. Valida los campos y exige una clave `idempotencyKey` UUID en el cuerpo JSON. Una clave solo se puede reutilizar con el mismo solicitante y los mismos datos; así no se requiere una cabecera CORS personalizada.
3. Invita al correo con Supabase Auth. Si ya existe una cuenta Auth confirmada, la vincula al nuevo perfil; si ya existe un perfil Planner para ese correo, rechaza la operación.
4. La RPC crea empresa y perfil `ADMIN` en una transacción SQL. Si falla la transacción y el backend había creado la cuenta Auth, intenta eliminar esa cuenta para compensar el alta. La misma clave sirve para reintentar.
5. La tabla interna de solicitudes y la RPC no son accesibles por `anon` ni `authenticated`; solo `service_role` puede usarlas. No se crea ningún rol `SUPERADMIN` desde este flujo.

El formulario web vive en BAQ-225 y consume el endpoint Node por `/api/provision-company-admin`. No necesita una Edge Function ni código pegado en el Dashboard. `SUPABASE_URL` puede apuntar al proyecto Cloud actual o a una instancia propia de Supabase.

## Configuración local y de servidor

La migración SQL ya fue ejecutada manualmente por Carlos. Para arrancar el frontend y el endpoint Node juntos:

No requiere dependencias nuevas: usa Node y `@supabase/supabase-js`, ya incluido en el proyecto.

1. Completar en el `.env` existente las variables necesarias. El backend Node lee ese archivo y reutiliza `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` para no duplicar la configuración pública:

   - `SUPABASE_SERVICE_ROLE_KEY`: clave privada del servidor; nunca usarla en `VITE_*` ni enviarla al navegador.
   - `PLANNER_INVITE_REDIRECT_URLS`: URLs completas `/update-password` permitidas.
   - `PLANNER_ALLOWED_ORIGINS`: orígenes web permitidos.

2. Añadir esas URLs de `/update-password` a **Authentication → URL Configuration → Redirect URLs** en la instancia Supabase configurada.

3. Ejecutar `npm run dev -- --port 3011`. El script arranca Node en `127.0.0.1:8000` y Vite en el puerto indicado; Vite dirige `/api` al backend.

En producción, servir la SPA y `/api/provision-company-admin` desde el mismo dominio y ejecutar el backend Node junto al sitio. Configurar las variables privadas en el `.env` del servidor; no publicar ese archivo ni poner claves privadas en el bundle del frontend.

## Comprobación funcional para BAQ-224 / BAQ-225

Después de conectar la pantalla de BAQ-225 a `provisionCompanyAdmin` y configurar el backend:

1. Acceder con el usuario SUPERADMIN y crear una empresa con un correo nuevo.
2. Confirmar que aparece la empresa y un perfil Planner `ADMIN` ligado a ella; comprobar que llega el correo de invitación.
3. Abrir el enlace recibido, establecer contraseña y entrar. Confirmar que el ADMIN solo puede acceder a su empresa.
4. Repetir la misma solicitud con la misma clave de idempotencia: debe devolver la misma empresa y perfil, sin crear duplicados ni reenviar la invitación.
5. Intentar crear otra empresa con ese mismo correo: debe rechazarse porque ya existe un perfil Planner.
6. Intentar la operación con un usuario `ADMIN` y con un usuario `USER`: ambos deben recibir rechazo y no deben crearse empresa, perfil ni invitación.
7. Provocar un fallo de configuración de correo o de la RPC en entorno de pruebas. Confirmar que no queda una empresa/perfil parcial y que, si Auth se creó durante la operación, se elimina o la respuesta indica que hay que reintentar con la misma clave para completar la compensación.

No ejecutar los casos que generan invitaciones repetidas hasta disponer de un correo de pruebas y límites de envío suficientes. Nunca usar contraseñas en la tabla `Usuarios`.
