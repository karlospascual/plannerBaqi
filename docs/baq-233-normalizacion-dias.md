# BAQ-233 · Normalización de días

Entrega del 01/11/2026, pendiente de validación de Carlos. Proyecto Supabase `biteebfwfknphrtordnr`, identificado por `.env.local` y confirmado en Firefox Developer Edition. Carlos confirmó que es un proyecto en desarrollo; el panel etiqueta su rama principal como PRODUCTION. No se ha desplegado el frontend ni hecho commit.

## Resultado

`public."AsignacionObra".dias` es ahora `text[] NOT NULL DEFAULT ARRAY[]::text[]`. Los 21 registros son canónicos. Días válidos: lunes, martes, miércoles, jueves, viernes, sábado y domingo, en ese orden, sin duplicados. Un array vacío conserva el comportamiento de EmpleadoForms al asignar obra sin días; el formulario de planificación exige al menos uno.

La constraint `asignacion_obra_dias_canonicos` usa la función inmutable `public.planner_dias_canonicos` y rechaza días desconocidos, duplicados, desordenados y elementos nulos. NOT NULL rechaza el array nulo.

La aplicación local comparte calendario y validadores en `src/domain/dias.ts`. AsignacionForms guarda arrays ordenados; day conserva arrays al quitar un día y elimina la fila al quitar el último; datosFormulario valida el contrato de lectura. Los parseos multiformato se han retirado del cliente. No hay nuevas variables de entorno.

## Respaldo y decisiones de datos

Antes de reparar se copiaron las 21 filas completas en `planner_baq233_backup_20261101.asignaciones`. Tiene RLS activa, sin políticas para clientes y sin permisos de esquema/tabla para PUBLIC, anon y authenticated. No se han publicado valores originales en el repositorio ni en Linear.

Carlos autorizó el 01/11/2026 conservar únicamente los días completos de estas filas dañadas:

| ID | Días conservados | Elementos inválidos originales |
| --- | --- | --- |
| 931fee64-440d-46bb-b536-d5bd011487ad | martes, miércoles, sábado | 180 |
| fc821c57-78c6-473f-a883-401765efd70b | lunes, jueves | 20 |

No se infieren otros días a partir de caracteres fragmentados. El resto de registros se convirtió desde JSON serializado o literal PostgreSQL, normalizando espacios/mayúsculas, orden y duplicados. NULL/listas vacías se convierten en `{}`. Valores desconocidos o estructuras no admitidas abortan toda la migración.

## Scripts y ejecución

Los scripts se ejecutaron manualmente mediante SQL Editor como postgres; no se ha registrado una ejecución por Supabase CLI ni modificado su historial de migraciones.

Orden requerido (los prefijos de archivo conservan este orden):

1. `supabase/migrations/202610310000_respaldar_reparar_dias.sql`: respaldo privado y reparación aprobada. Se incorporó RLS al respaldo mediante la opción del editor y está incluida en el archivo reproducible.
2. `supabase/migrations/202610310001_normalizar_asignacion_dias.sql`: conversión transaccional, default, NOT NULL, constraint y recarga del esquema PostgREST.
3. `supabase/tests/asignacion_dias.sql`: casos del conversor y contrato. Añadir a la misma ejecución SQL que la migración: usa una función temporal, que no se debe dar por disponible entre conexiones distintas del editor.
4. `supabase/tests/asignacion_dias_crud.sql`: alta/edición, constraints, vacío y borrados con fixtures y ROLLBACK. Requiere al menos una asignación existente para tomar referencias válidas.

Se ensayó primero la conversión completa y los casos SQL en transacción con ROLLBACK. Luego se aplicó y se repitió la migración, comprobando idempotencia. Se compararon todos los IDs y todos los campos con el respaldo; solo difiere `dias` según la conversión y las dos decisiones anteriores. La ausencia de dependencias de columna y triggers de usuario se comprobó previamente.

En otro entorno: inspeccionar primero esquema, constraints, vistas/triggers y datos; no aplicar reparaciones por ID sin comprobar que corresponden a los registros inspeccionados. Ensayar en copia representativa. Mantener clientes antiguos sin escribir durante el cambio de contrato y servir el cliente nuevo tras verificar. El lock protege cada transacción, no toda la ventana entre scripts.

## Evidencia

- SQL final: 21 filas, 0 inválidas, tipo `_text`, nullable NO y default `ARRAY[]::text[]`.
- Respaldo: 21 filas, RLS true, acceso al esquema para anon/authenticated false.
- Ensayo, aplicación y repetición de la migración, con fixtures SQL correctas.
- Prueba CRUD real en transacción: alta y edición de días acentuados, rechazo de valores inválidos/duplicados/desorden/NULL, vacío y borrado parcial/final. Fixtures revertidas.
- `node scripts/check-asignacion-dias.mjs`: REST de solo lectura, 21 filas visibles, 21 arrays canónicos, 0 inválidas. Este script pagina y no imprime credenciales ni filas; el recuento refleja permisos de la clave usada.
- `npm run build`: pasa; aviso preexistente del bundle >500 kB.
- `node --test tests/dias.test.mjs`: 3 pruebas pasan.
- `npm run lint`: 3 errores de any y 5 avisos de hooks preexistentes; no se han ocultado ni corregido fuera del alcance.
- Interfaz real DiaSemana/AsignacionForm/DatosFormulario probada con adaptador Supabase en memoria: alta seleccionando sábado antes que miércoles guarda lunes/miércoles/sábado; edición recupera checks y guarda miércoles/sábado/domingo; borrado diario conserva el array restante y el último ejecuta DELETE. Las confirmaciones se aceptan automáticamente solo en esta página de prueba. No se han escrito fixtures de interfaz en Supabase.

![Borrado final en la prueba local](../tests/ui/baq-233-borrado.jpg)

## Cómo validar

Para repetir la prueba de interfaz sin datos reales:

```sh
node node_modules/vite/bin/vite.js --config tests/ui/vite.config.mjs
```

Abrir `http://127.0.0.1:5174/tests/ui/index.html`. La página muestra las operaciones y arrays enviados. Seleccionar Persona Prueba, Obra de prueba y En obra. Guardar varios días, editar desde una tarjeta y borrar sucesivamente. Recargar reinicia los datos en memoria.

Para validación de Carlos contra el entorno real, arrancar `npm run dev` y usar la sesión de desarrollo habitual: alta con lunes/miércoles/sábado, recarga, edición, borrado parcial y último día. Comprobar también la asignación vacía desde empleado. No se ha realizado un flujo de interfaz contra Supabase real ni desplegado el frontend; SQL real, REST real e interfaz aislada están probados por separado.

## Recuperación

Un error antes del COMMIT revierte la transacción. Después del COMMIT, conservar el respaldo privado: orden, duplicados y representación textual no tienen una inversa genérica. Para restaurar, detener escrituras, revisar cambios posteriores al snapshot, retirar la constraint de días y restaurar el tipo/valores originales desde el respaldo con una operación revisada para ese estado. No sustituir ciegamente filas nuevas por el snapshot. El esquema original inspeccionado era varchar nullable sin default. No borrar el respaldo hasta acordar su retención con Carlos.
