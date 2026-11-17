# BAQ-228 · Integridad de datos

Estado: según la evidencia registrada, migración aplicada en Supabase `planner` (proyecto `biteebfwfknphrtordnr`, rama `main` marcada `PRODUCTION`), catálogo posterior y suite transaccional verificados. Al revisar el 17/11, los artefactos BAQ-228 siguen sin registrar en Git (untracked). Pendientes: incorporarlos al control de versiones, reconciliar el historial CLI antes de automatizar migraciones y hacer la validación funcional final del responsable.

## Evidencia local disponible

- El repositorio no contiene una instantánea versionada del esquema inicial. `supabase/config.toml` identifica la carpeta de migraciones, pero no enlaza un proyecto remoto.
- La auditoría de BAQ-230 registra que las seis FKs compuestas por `(id, empresa_id)` ya se aplicaron y validaron: asignación→empleado/obra/planificación, empleado→estado/jefe y obra→estado. Su migración es `202611060002_baq230_integridad_empresa.sql`; la validación está en `202611060003_baq230_validar_fk_empresa.sql`. No duplicar estas restricciones.
- La aplicación usa `Usuarios.rol` para `ADMIN`, `USER` y `SUPERADMIN`; el último valor se añadió al enum durante BAQ-230. `Obras.estado` usa `Activo`, `Finalizada` y `Pausada` en el formulario.
- La clave de negocio propuesta para planificación es empresa, semana ISO y año; BAQ-229 ya propaga semana/año ISO en la aplicación.
- La auditoría inicial consultó Supabase PostgREST con GET y la clave de servicio local, sin exponer emails ni hacer escrituras en esa fase. Resultado visible para esa clave: 4 usuarios, 12 estados, 9 planificaciones y 17 obras; cero grupos duplicados en las tres claves candidatas, cero email/año/semana nulos y cero semanas fuera del rango 1–53. Roles presentes: `USER` (1), `ADMIN` (2), `SUPERADMIN` (1). Estados de obra presentes: `Activo` (16) y `Pausada` (1).
- El JSON de auditoría ejecutado en SQL Editor confirma que los índices únicos existentes se limitan a PKs y `(id, empresa_id)` para Empleados/Estados/Obras/Planificaciones. No existen índices únicos para email, estado por empresa ni planificación por empresa/año/semana.
- Las PKs y todas las FKs simples y compuestas inventariadas aparecen validadas. Todas usan `NO ACTION`. Las seis compuestas de aislamiento pertenecen a BAQ-230 y no se recrean.
- `Usuarios.rol` es el enum público `ROL`, con exactamente `SUPERADMIN`, `ADMIN`, `USER`. `Obras.estado` es `text`; valores observados `Activo` (16) y `Pausada` (1). No hay duplicados; emails vacíos y estados nulos/vacíos: cero. `Planificaciones.año` y `semana_iso` son `numeric NOT NULL`; el informe confirma cero nulos, valores fuera de rango y semanas ISO no existentes.
- `.env` no contiene URL/contraseña PostgreSQL ni token de administración para ejecutar SQL arbitrario desde CLI. Se usó SQL Editor en Firefox, en el proyecto `planner` de la app; se dejó intacta la consulta abierta del proyecto Tasskio.
- La migración se ejecutó en SQL Editor con sus preflight y bloque transaccional; resultado visible: `Success. No rows returned`. No hizo falta limpiar ni fusionar registros.
- La consulta de catálogo posterior devolvió los 7 objetos esperados: los índices `usuarios_email_ci_baq228_uq`, `estados_empresa_valor_ci_baq228_uq`, `planificaciones_empresa_semana_iso_baq228_uq` y los checks `usuarios_email_no_vacio_baq228_chk`, `estados_valor_no_vacio_baq228_chk`, `obras_estado_valores_baq228_chk`, `planificaciones_semana_anio_iso_baq228_chk`.
- 17/11/2026: Carlos ejecutó `supabase/tests/baq228_verificar_contexto.sql` en el SQL Editor y compartió las siete filas del resultado. `base_de_datos=postgres`, `esquema_sesion=public`; los tres índices BAQ-228 (`indisunique`, `indisvalid`, `indisready`) y los cuatro checks (`convalidated`) figuran `existe=true`, `valido=true`. Las definiciones coinciden con la migración local. Esta evidencia confirma el estado resultante de BAQ-228, no el historial de ejecución de todas las migraciones.
- Se ejecutó en SQL Editor una suite transaccional equivalente a [`supabase/tests/baq228_constraints.sql`](../supabase/tests/baq228_constraints.sql): confirmó rechazo de email/estado/planificación duplicados, semana cero y fraccionaria, año fraccionario, estado de obra inválido, email/estado vacíos y rol no presente en el enum. Terminó con `ROLLBACK`; el conteo posterior de fixtures `__BAQ228_%` devolvió cero.
- La consulta `to_regclass('supabase_migrations.schema_migrations')` devolvió `NULL`: en este proyecto no existe la tabla habitual del historial de Supabase CLI. Por ello la aplicación desde SQL Editor no dejó la versión registrada. Al 17/11, el archivo de migración está presente localmente pero Git lo muestra como untracked; todavía debe incorporarse al control de versiones. Antes de automatizar futuras migraciones hay que configurar/reconciliar el historial con Supabase CLI y evitar una segunda ejecución no controlada.

## Auditoría ejecutada y resultado posterior

La salida de [`supabase/tests/baq228_auditoria_integridad.sql`](../supabase/tests/baq228_auditoria_integridad.sql) se revisó y coincide con el proyecto de la app. Tras la migración se consultó `pg_indexes` y `pg_constraint`, y aparecieron los siete objetos esperados.

La consulta cubre:

- Constraints actuales, estado de validación y acción `ON DELETE`.
- Índices únicos existentes y estado válido/listo.
- Tipo y etiquetas del enum `Usuarios.rol`.
- Duplicados candidatos en email global, estados por empresa/valor y planificaciones por empresa/año/semana.
- Valores actuales de `Obras.estado` y semanas ISO fuera de rango.

## Decisiones aplicadas, a partir del catálogo

- **Email:** unicidad global sin distinguir mayúsculas/minúsculas (`lower(email)`), porque Auth y las policies identifican el perfil por email y la policy deniega cuando hay más de una coincidencia. Los emails vacíos se reportan por separado y deben resolverse antes del índice. No convertir a minúsculas ni fusionar perfiles automáticamente.
- **Estados:** unicidad de `lower(btrim(valor))` dentro de `empresa_id`; el cliente localiza y modifica estados por `valor`. Mantener etiquetas/valores personalizables. No aplicar una lista cerrada a `Estados.valor`.
- **Planificación:** unicidad `(empresa_id, año, semana_iso)`; los campos reales son numeric. El CHECK exige años enteros 1–9999 y una semana ISO entera que exista en ese año. Mantener `ON DELETE NO ACTION` actual.
- **Rol:** preservar el enum existente; comprobar que solo contiene los tres roles usados por la app. No añadir un CHECK redundante a un enum.
- **Estado de obra:** CHECK con `Activo`, `Finalizada` y `Pausada`; la auditoría confirmó tipo `text` y valores compatibles.
- **Borrados:** todas las FKs inspeccionadas usan `NO ACTION`. Mantenerlo para relaciones operativas; la baja de empleado ya elimina primero asignaciones en el cliente. Para `jefe_equipo_id`, mantener la FK compuesta de BAQ-230 para preservar empresa y evitar que `SET NULL` anule también `empresa_id`.

La migración [`202611130000_baq228_constraints.sql`](../supabase/migrations/202611130000_baq228_constraints.sql) vuelve a comprobar precondiciones y aborta antes del DDL si detecta datos inválidos o duplicados. No borra ni fusiona filas. Añade unicidad global de email case-insensitive, unicidad de valor de estado case-insensitive por empresa y unicidad por empresa/año/semana ISO; valida que el enum de rol conserve solo las tres etiquetas actuales y añade checks para estado de obra, valor no vacío de estado, email no vacío y periodo ISO válido. La reversión está en [`supabase/rollback/202611130000_baq228_constraints.sql`](../supabase/rollback/202611130000_baq228_constraints.sql); la comprobación transaccional usa fixtures temporales y termina en `ROLLBACK`.

El catálogo confirmó que no había índices equivalentes para las tres claves nuevas. El preflight se ejecutó en la base `main` de producción sin detectar conflictos, y la migración quedó aplicada. La suite transaccional equivalente a [`supabase/tests/baq228_constraints.sql`](../supabase/tests/baq228_constraints.sql) pasó y dejó cero fixtures. El script presente en el árbol local sirve como versión reproducible de la misma comprobación, pero sigue untracked en Git. La reversión independiente está documentada en [`supabase/rollback/202611130000_baq228_constraints.sql`](../supabase/rollback/202611130000_baq228_constraints.sql), pero no se ejecutó porque desharía las constraints ya aplicadas. No eliminar datos para revertir índices o CHECKs.

## Límite de entrega

Según las consultas y resultados registrados, el DDL está aplicado en producción y sus siete objetos se verificaron por catálogo. La suite de constraints y el `ROLLBACK` pasaron; falta la prueba funcional desde la app y la validación de Carlos. Los archivos BAQ-228 deben añadirse a Git; al 17/11 aparecen untracked. La reversión independiente está documentada pero no se ejecutó. La tabla de historial de Supabase CLI no existe (`to_regclass` devolvió `NULL`); preparar el seguimiento con la CLI antes de automatizar futuras migraciones y evitar una segunda aplicación. No reejecutar el DDL remoto como remedio al historial ausente.

## Revisión de flujos de app · 17/11/2026

- El formulario de planificación consulta por semana/año, pero la RLS permite que ADMIN lea todas sus empresas. Se añadió el filtro explícito por `empresa_id` activa en `AsignacionForms` y `EmpleadoForms`, para que una planificación de otra empresa no se seleccione por accidente.
- La edición de un estado filtraba el UPDATE por el valor nuevo, por lo que cambiar `Estados.valor` podía reportarse como guardado sin modificar la fila original. Se cambió el filtro a la PK `id` y se muestra el mensaje de error recibido al violar la unicidad.
- `npm run lint`, `npm run build` y `git diff --check` pasan después de esos ajustes (persiste el aviso del bundle >500 kB). No se hicieron escrituras en la base.
- Pendiente validar manualmente: altas/cambios de estados, rechazo de duplicados por mayúsculas/espacios, obra con estados permitidos, y dos asignaciones de la misma semana/año en la empresa activa sin crear duplicados de planificación; repetir al cambiar entre dos empresas del mismo ADMIN. La gestión de usuarios sigue en solo lectura, así que email/rol se cubren con la suite SQL hasta que BAQ-224/225 habilite el flujo seguro.
