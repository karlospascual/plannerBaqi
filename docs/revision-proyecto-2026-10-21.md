# Revisión de Planner · 21/10/2026

Proyecto: [Planner](https://linear.app/baqistudio/project/planner-e01260e86e0e) · equipo Baqidev (BDV).
Revisión: BDV-5. Linear es la fuente de verdad; esta matriz es una instantánea de la migración.

## Método y límites

Inspección del árbol local, incluido trabajo previo sin commit en nueve archivos de aplicación. Último commit observado: cd3a1b0. No se modificó código de aplicación. Se revisaron rutas, login/sesión, consultas, formularios y configuración. No se accedió al esquema de Supabase ni se probaron cuentas o escrituras remotas. No se confirma integración ni despliegue del código local.

- Compilación: npm run build pasa; aviso de bundle de 569,38 kB (>500 kB).
- Lint: npm run lint falla: 3 errores de any y 5 avisos de dependencias de hooks.
- No se detectaron migraciones SQL, suite de tests ni CI en el repositorio.
- Ninguna tarea original puede darse por completada y validada: 10 pendientes, 2 parciales y 2 verificaciones remotas necesarias.
- T-011 aparecía duplicada en Backlog y En curso. Se registra una sola issue, parcial y en Backlog: la anotación histórica no demuestra una ejecución activa.

## Matriz de tareas originales

| Origen | Issue | Clasificación | Evidencia |
| --- | --- | --- | --- |
| T-001 | [BDV-6](https://linear.app/baqistudio/issue/BDV-6/t-001-migrar-autenticacion-a-supabase-auth) | Pendiente | src/components/loginForm.tsx compara password_hash con la contraseña introducida y consulta Usuarios desde el navegador. |
| T-002 | [BDV-7](https://linear.app/baqistudio/issue/BDV-7/t-002-eliminar-password-hash-del-cliente-y-del-almacenamiento-local) | Pendiente | loginForm.tsx usa select('*') y propaga usuarioDB; usuarioFijo.tsx guarda el objeto completo; datosFormulario.tsx y UsuarioForm.tsx incluyen password_hash. |
| T-003 | [BDV-8](https://linear.app/baqistudio/issue/BDV-8/t-003-revisar-y-aplicar-rls-por-empresa-y-rol) | No verificable en BBDD; pendiente de auditoría | No hay migraciones SQL ni políticas versionadas. Los filtros frontend no acreditan autorización. No se ha consultado la BBDD remota. |
| T-004 | [BDV-9](https://linear.app/baqistudio/issue/BDV-9/t-004-normalizar-asignacionobradias) | Pendiente | day.tsx y AsignacionForms.tsx aceptan arrays, JSON y literales {lunes,...}; el borrado conserva formatos diferentes. |
| T-005 | [BDV-10](https://linear.app/baqistudio/issue/BDV-10/t-005-corregir-semana-y-ano-iso-en-navegacion-y-guardado) | Parcial; no resuelta | visualizador.tsx ya calcula lunes ISO y day.tsx filtra por el año navegado. headerGeneral.tsx aproxima semanas desde 1 de enero; AsignacionForms.tsx usa dayjs().year() y no recibe el año navegado; EmpleadoForms.tsx combina isoWeek() con year(). |
| T-006 | [BDV-11](https://linear.app/baqistudio/issue/BDV-11/t-006-versionar-y-aplicar-constraints-e-indices-de-integridad) | No verificable en BBDD; pendiente de auditoría | No hay SQL versionado. El esquema y constraints remotos no se han inspeccionado. |
| T-007 | [BDV-12](https://linear.app/baqistudio/issue/BDV-12/t-007-centralizar-acceso-a-datos-y-evitar-consultas-repetidas) | Pendiente | Componentes y formularios llaman a supabase.from; DatosFormulario carga cinco conjuntos de datos y se instancia en cabecera, visualizador y formularios. |
| T-008 | [BDV-13](https://linear.app/baqistudio/issue/BDV-13/t-008-anadir-e2e-y-ci-para-flujos-criticos) | Pendiente | package.json solo define dev/build/lint/preview; no se encontraron tests ni configuración de CI. |
| T-009 | [BDV-14](https://linear.app/baqistudio/issue/BDV-14/t-009-alta-de-empresas-restringida-a-superadmin) | Pendiente | App.tsx reconoce SUPERADMIN para gestiones, pero no hay ruta ni formulario de alta de empresas. |
| T-010 | [BDV-15](https://linear.app/baqistudio/issue/BDV-15/t-010-crear-admin-inicial-al-registrar-empresa) | Pendiente | No se encontró flujo de creación de empresa/administrador ni backend transaccional. |
| T-011 | [BDV-16](https://linear.app/baqistudio/issue/BDV-16/t-011-completar-gestion-de-usuarios-por-alcance-de-rol) | Parcial; antes figuraba también En curso | App.tsx admite SUPERADMIN. gestionUsuarios.tsx filtra usuarios en memoria tras leer todos. UsuarioForm.tsx restringe empresas pero interpreta [] como acceso a todas, solo permite una empresa y al guardar reemplaza permisos por [empresaSeleccionada]. No hay validación backend acreditada. |
| T-012 | [BDV-17](https://linear.app/baqistudio/issue/BDV-17/t-012-vista-publica-de-pantalla-completa-mediante-token) | Pendiente | App.tsx redirige todas las rutas sin sesión a /login; no existe ruta pública con token. |
| T-013 | [BDV-18](https://linear.app/baqistudio/issue/BDV-18/t-013-gestionar-activacion-y-rotacion-del-token-publico) | Pendiente | No hay configuración de empresa ni gestión de tokens en src. |
| T-014 | [BDV-19](https://linear.app/baqistudio/issue/BDV-19/t-014-configuracion-de-empresa-y-bloqueo-operativo) | Pendiente | No hay ruta de configuración de empresa ni campos/reglas de bloqueo en el código revisado. |

## Ideas futuras y hallazgos

### [BDV-20 · Evitar mutaciones y selecciones por campos no únicos](https://linear.app/baqistudio/issue/BDV-20/evitar-mutaciones-y-selecciones-por-campos-no-unicos)

Origen: R-001.

Estados se actualiza/borra por valor (EstadoForms.tsx, gestionEstados.tsx); Obras se borra por nombre+dirección; AsignacionForms resuelve entidades por nombres.

Alcance y aceptación: Usar IDs estables en selectores y mutaciones, con alcance por empresa. Probar homónimos en una y varias empresas: solo cambia/elimina la entidad elegida. Coordinar con RLS; no sustituye T-006.

### [BDV-21 · Acotar planificación y asignaciones por empresa y semana](https://linear.app/baqistudio/issue/BDV-21/acotar-planificacion-y-asignaciones-por-empresa-y-semana)

Origen: R-002.

AsignacionForms.tsx y EmpleadoForms.tsx buscan Planificaciones solo por semana/año; EmpleadoForms busca una asignación solo por empleado con maybeSingle y puede fallar con varias o reutilizar una histórica.

Alcance y aceptación: Filtrar por empresa, semana/año y entidad correcta; no sobrescribir histórico al editar empleado. Pruebas con dos empresas, varias semanas y varias asignaciones; ninguna referencia cruza empresa o destruye semanas anteriores. Coordinar T-005/T-006.

### [BDV-22 · Corregir los errores actuales de lint y dependencias de hooks](https://linear.app/baqistudio/issue/BDV-22/corregir-los-errores-actuales-de-lint-y-dependencias-de-hooks)

Origen: R-003.

npm run lint: 3 errores no-explicit-any (UsuarioForm.tsx:92,128 y usuarioFijo.tsx:23) y 5 avisos de dependencias de hooks (loginForm, EstadoForms, UsuarioForm, gestionUsuarios, datosFormulario). Build pasa.

Alcance y aceptación: Sustituir any por tipos, corregir dependencias sin bucles ni consultas repetidas. npm run lint y npm run build terminan correctamente; formularios y carga de sesión conservan comportamiento. No desactivar reglas para ocultar incidencias.

### [BDV-23 · Guardar ubicación del empleado y controlar errores de operaciones encadenadas](https://linear.app/baqistudio/issue/BDV-23/guardar-ubicacion-del-empleado-y-controlar-errores-de-operaciones)

Origen: R-004.

EmpleadoForms.tsx muestra ubicación y la carga pero no la envía en insert/update; ignora error al cambiar jefe. ObraForms.tsx no presenta error de Supabase en guardado y no comprueba actualización del estado de empleados.

Alcance y aceptación: Persistir ubicación en alta/edición, tratar errores de cada operación y mostrar resultados parciales sin anunciar éxito. Probar recarga y fallos simulados; nunca cerrar como guardado correcto si falla una operación necesaria.

### [BDV-24 · Acordar los estados de trabajo de Baqidev según la guía](https://linear.app/baqistudio/issue/BDV-24/acordar-los-estados-de-trabajo-de-baqidev-segun-la-guia)

Origen: R-005.

El equipo BDV solo tiene Backlog, Todo, In Progress, Done, Canceled y Duplicate. Faltan Waiting, In Review y To Validate; es configuración compartida con otros proyectos.

Alcance y aceptación: Acordar con Carlos incorporación de los tres estados en Started y comportamiento del merge si existe integración. Verificar estados tras configuración; agentes no pasan implementaciones a Done. No cambiar estados del equipo sin acordar la configuración.

### [BDV-25 · Definir y añadir alertas por conflictos de asignación](https://linear.app/baqistudio/issue/BDV-25/definir-y-anadir-alertas-por-conflictos-de-asignacion)

Origen: I-001.

Idea futura de tareas.md; no se detectó validación explícita de conflictos.

Alcance y aceptación: Acordar qué solapes son inválidos (varias obras pueden ser legítimas), diseñar aviso y validación por empleado/día/empresa. Casos con conflicto y sin conflicto documentados y probados; no bloquear asignaciones válidas.

### [BDV-26 · Añadir histórico de cambios y auditoría por entidad](https://linear.app/baqistudio/issue/BDV-26/anadir-historico-de-cambios-y-auditoria-por-entidad)

Origen: I-002.

Idea futura de tareas.md; no hay implementación de auditoría en el código revisado.

Alcance y aceptación: Definir eventos y retención; registrar actor/fecha/empresa y cambios relevantes desde backend, sin credenciales. Operaciones de altas, cambios y bajas consultables por rol autorizado y sin acceso entre empresas.

### [BDV-27 · Exportar planificación semanal a PDF y Excel](https://linear.app/baqistudio/issue/BDV-27/exportar-planificacion-semanal-a-pdf-y-excel)

Origen: I-003.

Idea futura de tareas.md. La descripción antigua de Linear afirmaba exportación PDF, pero no se encontró exportador ni dependencia en package.json.

Alcance y aceptación: Acordar formato, datos y alcance; generar PDF legible y Excel útil por empresa/semana con permisos. Comprobar acentos, semana 53, datos vacíos y volúmenes grandes; exportación coincide con la semana seleccionada.

### [BDV-28 · Definir dashboard de ocupación y disponibilidad por empresa](https://linear.app/baqistudio/issue/BDV-28/definir-dashboard-de-ocupacion-y-disponibilidad-por-empresa)

Origen: I-004.

Idea futura de tareas.md; existen recuentos básicos de estados en cabecera, no un dashboard de métricas.

Alcance y aceptación: Definir denominadores, periodos y reglas de ocupación/ausencia; construir métricas sin doble cómputo. Probar con datos conocidos y asegurar aislamiento por empresa. Los recuentos actuales no acreditan esta funcionalidad.


## Orden recomendado para selección posterior

Primero identidad Auth y exposición de contraseñas (T-001/T-002), auditoría RLS y permisos (T-003/T-011), consultas por empresa (R-002) e identificadores estables (R-001). Auditar constraints y migraciones antes de aplicarlas. Corregir ISO y formato de días; después completar servicios, E2E y nuevas funciones. Este orden es una recomendación; no selecciona implementación.

## Flujo de trabajo

Seguir [kit-guia-trabajo-linear.md](kit-guia-trabajo-linear.md). Carlos valida antes de Done. Estados reales BDV: Backlog, Todo, In Progress, Done, Canceled y Duplicate. Faltan Waiting, In Review y To Validate: [BDV-24](https://linear.app/baqistudio/issue/BDV-24). Acordar su configuración antes de necesitarlos; no cambiar el workflow compartido silenciosamente.

No hay cycles, fechas o milestones nuevos comprometidos. No se han hecho commits ni despliegues. agents.md está ignorado por la configuración existente de Git: el enlace añadido será local hasta que se decida versionarlo.

