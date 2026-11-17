# Auditoría de aislamiento por organización · Planner

Fecha: 06/11/2026  
Issue: [BAQ-230 · Revisar y aplicar RLS por empresa y rol](https://linear.app/baqistudio/issue/BAQ-230/t-003-revisar-y-aplicar-rls-por-empresa-y-rol)  
Alcance: revisión estática del cliente, rutas, consultas, mutaciones y SQL versionado.

## Resumen

**Hallazgo inicial crítico, corregido según las verificaciones posteriores.** Antes de las migraciones, las siete tablas tenían RLS desactivada, sin policies y con grants amplios a `anon`/`authenticated`. Carlos aplicó las migraciones; RLS y policies están confirmadas, no hay grants para `anon`, la cuenta inicial figura SUPERADMIN y las seis FKs compuestas ya aparecen validadas. Falta la prueba funcional de aislamiento entre empresas/roles.

Se encontraron riesgos críticos de autorización en gestión de usuarios y credenciales legadas, además de consultas/mutaciones que dependen de que la base aplique RLS correctamente. No se deben tratar los filtros de React ni la ruta oculta como controles de seguridad.

## Método y límites

- Inspeccionados `src/App.tsx`, el login/Auth, el contexto de usuario, todos los usos de `.from()` y las mutaciones en formularios/gestiones.
- Inspeccionados `supabase/migrations/*`, `utils/supabase/client.ts`, `utils/supabase/server.ts` y configuración del repositorio.
- El cliente usa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. No se encontró una clave de servicio en la configuración local.
- La consulta remota a `pg_policies` devolvió cero filas para `public`. Las tres consultas de solo lectura confirmaron estado RLS, constraints/FKs y grants; no se hicieron escrituras de prueba.
- El helper en `utils/supabase/server.ts` usa `next/headers` y `@supabase/ssr`, mientras la aplicación activa es Vite/React; no se encontró una API/Edge Function de Planner que aplique autorización de servidor.
- Carlos compartió el resultado de `information_schema.columns` para las siete tablas remotas. IDs y `empresa_id` son UUID; `Usuarios.permisos` es array y `Usuarios.rol` es `USER-DEFINED`.
- El resultado inicial confirmó `rowsecurity=false`, `forcerowsecurity=false`, cero policies y los cinco privilegios para `anon`/`authenticated` en todas las tablas. La API exponía operaciones sin comprobar empresa; `Usuarios.password_hash` también era seleccionable. Carlos indica que los datos son de pruebas.
- Las FKs actuales apuntan solo a IDs (`empleado_id -> Empleados.id`, etc.); no garantizan que empleado, obra, planificación, estados y asignación compartan `empresa_id`. La restricción check canónica de `AsignacionObra.dias` sí existe.
- `Usuarios.rol` es `USER-DEFINED`, pero aún no se conocen sus etiquetas. La migración descubre el tipo, exige que sea un enum y añade `SUPERADMIN` si falta; aborta antes de cambiar permisos si el tipo no es enum.
- Carlos confirma que aplicó las migraciones. La consulta posterior verifica `enabled=true`, `forced=true` y los conteos esperados de policies en las siete tablas; `anon` no tiene SELECT/INSERT/UPDATE/DELETE/TRUNCATE. `authenticated` tiene grants acotados por tabla/columna y queda sujeto a RLS. `Usuarios` no concede `password_hash` a los roles de API.
- Otra migración agregó FKs compuestas por `empresa_id` como `NOT VALID`, impidiendo nuevas referencias cruzadas sin bloquear datos anteriores.
- La consulta posterior confirma SUPERADMIN para `hola@karlospascual.com`. Tras obtener cero violaciones en las seis relaciones, Carlos validó las restricciones; la consulta devuelve `convalidated=true` en las seis.
- Se añadió `supabase/tests/baq230_integridad_empresa.sql`, una comprobación de solo lectura que enumera incompatibilidades previas por constraint y hasta diez IDs de ejemplo. Ejecutarla antes de validar las FKs.
- Carlos ejecutó la comprobación y confirmó cero violaciones; después aplicó la validación de las seis FKs y comprobó `convalidated=true` en todas.
- El mapa de perfiles de prueba confirma un ADMIN con tres IDs de empresa y un USER con acceso solo a San Miguel. Comparten empresa principal, por lo que la prueba de aislamiento del USER debe consultar las otras empresas concedidas al ADMIN.
- Se preparó `supabase/tests/baq230_rls_role_read.sql`: simula ambas identidades mediante claims locales y `SET LOCAL ROLE authenticated`, comprueba la matriz de membresía y enumera filas visibles por empresa en las siete tablas. Toda la ejecución termina con `ROLLBACK` y no escribe datos.
- El cruce de perfiles/Auth confirma que solo el SUPERADMIN tiene cuenta Auth. Los perfiles de prueba ADMIN y USER no están enlazados a Auth con esos emails; por ello no pueden iniciar sesión mediante Supabase Auth hasta que se creen o se corrijan esas cuentas.
- La primera ejecución de la matriz se detuvo antes de cambiar el rol por esa ausencia. Se adaptó `supabase/tests/baq230_rls_role_read.sql` para usar UID Auth real cuando exista y usar UUID del perfil como `sub` sintético en caso contrario. El modo sintético sirve para probar policies bajo `authenticated`, no para certificar un login real.
- La salida recibida de la matriz corresponde al bloque final ADMIN y muestra filas solo en las tres empresas de su permiso. Para evitar que SQL Editor oculte el resultado intermedio USER, se añadió `supabase/tests/baq230_rls_user_read.sql`, que ejecuta únicamente esa comprobación y devuelve una sola matriz.
- La matriz USER recibida confirma `can_read=true` solo para San Miguel, `can_admin=false` en las tres empresas, una sola empresa visible y filas visibles en las tablas operativas solo para el `empresa_id` de San Miguel. Las lecturas RLS para los perfiles simulados ADMIN/USER quedan verificadas.
- Se preparó `supabase/tests/baq230_rls_write.sql` para probar con claims simuladas que USER no puede insertar ni alterar filas de otra empresa y que ADMIN puede insertar/actualizar/eliminar dentro de su empresa. Las escrituras temporales quedan protegidas por `ROLLBACK`; aún no se ha ejecutado.
- 07/11/2026: Carlos ejecutó `supabase/tests/baq230_rls_write.sql`. Pasaron las seis comprobaciones: USER insertó en su propia empresa y fue rechazado por la policy RLS; USER update/delete de obra ajena afectaron cero filas; ADMIN update/insert/delete en su empresa afectaron una fila o fueron permitidos. El script termina con `ROLLBACK`. Como ADMIN y USER no tienen perfiles enlazados a `auth.users`, estos casos usan claims simuladas y no prueban un JWT/login real.
- En revisión del criterio «membership vacío deniega por defecto» se detectó y corrigió el fallback a `Usuarios.empresa_id` cuando `permisos` está vacío/null. Carlos aplicó `supabase/migrations/202611070000_baq230_deny_empty_membership.sql` y ejecutó `supabase/tests/baq230_rls_empty_membership.sql`; el resultado confirma `puede_leer_empresa=false` y `empresas_visibles=0`. La prueba modifica el perfil USER solo dentro de la transacción y termina con `ROLLBACK`.
- Carlos ejecutó `supabase/tests/baq230_rls_no_self_escalation.sql`. Pasaron los tres casos: un perfil USER no puede actualizar `Usuarios.rol`, `Usuarios.permisos` ni `Usuarios.empresa_id`; en los tres casos Supabase devolvió `permission denied for table Usuarios`. La prueba termina con `ROLLBACK`.
- Carlos ejecutó `supabase/tests/baq230_rls_superadmin.sql` con la cuenta Auth real de SUPERADMIN. Resultado: `empresas_visibles=3`, `empresas_totales=3`; la prueba confirmó acceso de lectura/administración a las tres empresas y visibilidad de las siete tablas.
- El listado de usuarios se ajustó a columnas permitidas por RLS y se desactivaron altas, cambios y bajas directos desde navegador mientras se implementa el flujo de administración con Auth/servidor (BAQ-225). `npm run lint` y `npm run build` terminan correctamente; el build muestra un aviso de bundle >500 kB.
- 16/11/2026: en la aplicación local (`localhost:5173`), conectada al proyecto Supabase marcado `main PRODUCTION`, se inició sesión con una cuenta ADMIN mediante Supabase Auth. `/obras` y `/usuarios` abrieron; la lista de usuarios respondió y mostró el rol Administrador. Una lectura GET directa de `Obras` filtrada por una empresa fuera de los permisos de esa cuenta devolvió cero filas y ningún error. La cuenta probada muestra una sola empresa en la lista, así que queda pendiente repetir la lectura multiempresa con el perfil ADMIN de tres memberships especificado en los pasos de BAQ-230. No se hicieron escrituras.
- 16/11/2026: diez segundos después del `exp` observado, la lectura GET con el access token antiguo devolvió HTTP 401. La misma lectura mediante el cliente con la sesión renovada terminó sin error (cero filas en `Obras` para la empresa probada). La prueba se ejecutó en Firefox con la página de Planner abierta.
- 17/11/2026: Carlos confirmó en la aplicación local que SUPERADMIN pudo cambiar de empresa sin cerrar sesión y vio las obras correspondientes; un ADMIN con tres memberships también pudo cambiar entre sus empresas y vio los datos correspondientes; y `karlospascual@gmail.com` (USER) solo pudo ver su empresa. Son comprobaciones manuales comunicadas por Carlos; no se hicieron escrituras. La lectura directa fuera de membresía documentada el 16/11 corresponde a otra cuenta ADMIN con una sola membership.

## Hallazgos

### Crítico · Perfil y alcance de usuarios dependen del cliente

La versión previa de `GestionUsuarios` leía `Usuarios.select("*")` sin filtro de empresa y filtraba filas en memoria; edición y borrado dependían de React. La pantalla ahora selecciona solo columnas seguras y queda en modo lectura. BAQ-231 prepara la eliminación de la columna heredada `password_hash`; hasta aplicar esa migración en Supabase, cualquier valor legado que hubiera permanece en la base de datos. No se inspeccionaron sus valores.

El formulario anterior permitía elegir roles y escribir directamente en `Usuarios`, incluido `password_hash`; no creaba ni invitaba el usuario a Supabase Auth. La pantalla dejó de ofrecer esas acciones y el componente obsoleto ya no solicita ni persiste contraseñas. Las nuevas cuentas deberán crearse mediante Supabase Auth y el flujo administrativo seguro de BAQ-224/225.

### Crítico · Semántica ambigua de permisos vacíos y sobrescritura multiempresa

`allowedCompanyIds` ausente o vacío se interpreta como acceso a cualquier empresa (`src/forms/UsuarioForm.tsx:21-25`). En modo edición, `permisos` se reemplaza por `[empresaSeleccionada]` (`:92-97`), lo que elimina otros alcances y puede convertir una cuenta multiempresa en monempresa. El comportamiento no satisface una denegación por defecto.

### Alto · Validación RLS final pendiente

Las policies y grants están verificadas en el catálogo remoto. Las matrices simuladas bajo `authenticated` confirman lectura aislada, denegación de escrituras de USER, permisos vacíos denegados y ausencia de autoescalada. Falta ejecutar la matriz de SUPERADMIN y repetir los flujos directamente por API con JWT reales de cuentas ADMIN y USER.

### Alto · Consultas y escrituras de planificación incompletamente acotadas

- `AsignacionForms` busca `Planificaciones` solo por semana y año (`src/forms/AsignacionForms.tsx:74-78`), y puede reutilizar un plan de otra empresa. La inserción sí incluye `empresa_id` (`:87-96`).
- `EmpleadoForms` consulta planes por semana/año sin empresa y busca asignación existente por `empleado_id` sin `empresa_id` (`src/forms/EmpleadoForms.tsx:123-155`).
- Varias actualizaciones/borrados se dirigen por `id` y asumen que RLS valida el tenant y las relaciones: asignaciones, estados de empleados, obras y usuarios.
- Las operaciones encadenadas pueden usar referencias de otra empresa si el backend no comprueba que empleado, obra, planificación y asignación pertenecen a la misma organización.

### Alto · Rol SUPERADMIN no queda protegido por una fuente de autoridad del servidor

La aplicación lee `rol` y `permisos` de `Usuarios` después de Auth y decide rutas en React (`src/App.tsx:47-73`). La ruta `/usuarios` solo se oculta visualmente a `USER`; la base debe validar todas las operaciones. La migración preparada asigna el rol inicial a Carlos y el cliente no puede asignar SUPERADMIN ni ampliar memberships.

La consulta posterior confirma `Usuarios.rol = SUPERADMIN` para `hola@karlospascual.com`. La app no permite que el cliente asigne SUPERADMIN ni amplíe memberships.

### Medio · Empresa activa y asociación por email

El login une el usuario Auth con `Usuarios` por email y toma `permisos`/`empresa_id` del perfil (`src/components/loginForm.tsx:31-62`). La empresa activa solo cambia el contexto en memoria. Para una identidad robusta, conviene una FK a `auth.users.id` y una tabla de memberships por organización, evitando que email o campos mutables del cliente sean autoridad.

### Medio · Lecturas principales sí llevan filtros, pero no prueban aislamiento

`DatosFormulario` filtra empleados, obras, estados y asignaciones por `empresa_id` (`src/hooks/datosFormulario.tsx:56-86`) y empresa por `id` (`:63-65`). Estos filtros son buenos para la aplicación, pero deben duplicarse y hacerse obligatorios en RLS. Las relaciones anidadas y las escrituras también necesitan validación de tenant.

## Cobertura observada

| Tabla | Uso del cliente | Protección actual | Estado |
|---|---|---|---|
| `Empresas` | lectura; cambios solo SUPERADMIN | policy por membresía / SUPERADMIN | Verificada |
| `Usuarios` | login/listado; solo lectura en UI | perfil propio o empresa ADMIN | Verificada |
| `Empleados` | CRUD | ADMIN por empresa; lectura para miembros | Verificada |
| `Estados` | CRUD | ADMIN por empresa; lectura para miembros | Verificada |
| `Obras` | CRUD y asignaciones | ADMIN por empresa; lectura para miembros | Verificada |
| `Planificaciones` | lectura/alta | ADMIN por empresa; lectura para miembros | Verificada |
| `AsignacionObra` | CRUD y joins | ADMIN por empresa; lectura para miembros | Verificada |

## Plan recomendado

1. **Hecho:** obtener inventario de solo lectura del esquema, policies, RLS, grants y FKs remotos; guardar evidencia.
2. A medio plazo, reemplazar la asociación por email con `Usuarios.auth_user_id -> auth.users.id` y memberships explícitas por empresa.
3. **Hecho:** policies y grants comprobados en el catálogo después de aplicar las migraciones; las matrices simuladas de lectura/escritura, membership vacía y escalada de rol también pasan. Falta API directa con JWT Auth real.
4. **Hecho:** FKs compuestas validadas; las seis muestran `convalidated=true`.
5. **En curso (BAQ-231):** retirar `password_hash` del cliente, limpiar el objeto de sesión heredado y eliminar la columna de la base mediante migración. Después, implementar BAQ-224/225 con un endpoint confiable para Auth/empresas/memberships.
6. **Lectura, DML, membership vacía y no autoescalada completados con claims simuladas** para ADMIN/USER: el USER solo accede a San Miguel, sus escrituras se deniegan, permisos vacío no concede acceso, y no puede cambiar su rol, permisos ni empresa; ADMIN puede escribir en su empresa. **Comprobaciones con sesiones reales completadas:** SUPERADMIN accede a tres empresas; el 16/11 una cuenta ADMIN de una membership abrió gestión y la lectura directa de otra empresa devolvió cero filas, además el token expirado recibió HTTP 401; el 17/11 Carlos confirmó cambio de empresa y datos correspondientes con SUPERADMIN y ADMIN de tres memberships, y alcance limitado a su empresa con USER. Pasar BAQ-230 a To Validate para la validación final de Carlos.
7. Aplicar migraciones primero en copia/staging, verificar políticas remotas y dejar producción sin afirmar hasta confirmar despliegue.

## Resultado

La evidencia inicial confirmó ausencia de RLS y grants amplios en las siete tablas. Tras aplicar las migraciones, la consulta verifica flags, policies, grants revocados para anon y la cuenta SUPERADMIN. Planner carga tras recargar. Las seis FKs tienen cero violaciones y quedaron validadas. Las pruebas RLS de ADMIN/USER con claims simuladas pasan para lectura/escritura, membership vacía y no autoescalada: USER no ve ni puede modificar datos fuera de membresías, no puede escribir en `Usuarios`, y ADMIN puede escribir en su empresa. La matriz SUPERADMIN con cuenta Auth real confirma acceso a las 3 empresas y las siete tablas. Las comprobaciones manuales del 17/11 confirman cambio de empresa y datos correspondientes con SUPERADMIN y ADMIN de tres memberships, y que USER solo ve su empresa. No hay evidencia de accesos previos ni mezcla; los datos son de prueba según Carlos. BAQ-230 queda en To Validate para la validación final de Carlos.
