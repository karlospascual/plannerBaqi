# Kit: forma de trabajo con Linear para proyectos de desarrollo

Archivo autocontenido para llevar a cualquier proyecto nuevo. Tiene tres partes:

1. **Puesta en marcha** — qué hacer en Linear y en el repositorio.
2. **Plantilla de configuración** — para pegar en el `AGENTS.md` / `CLAUDE.md` del proyecto y rellenar.
3. **La guía completa** — copiarla como `docs/guia-trabajo-proyectos.md` (o donde viva la documentación del proyecto).

Versión **1.2 — versión inicial estable** (20/10/2026). Origen: Tasskio. Si mejoras la guía en un proyecto, actualiza también este kit.

---

## 1. Puesta en marcha

### En Linear (Settings → Teams → <equipo> → Workflow)

Estados del equipo, en este orden. Los marcados como *nuevo* no vienen por defecto:

| Grupo de Linear | Estado | Para qué |
| --- | --- | --- |
| Backlog | **Backlog** | Registrado, sin seleccionar. |
| Unstarted | **Todo** | Seleccionado, listo para empezar. |
| Started | **In Progress** | En ejecución. |
| Started | **Waiting** *(nuevo)* | Detenido por algo externo (cliente, dependencia, respuesta). |
| Started | **In Review** *(nuevo)* | En revisión de código, diseño o alcance. |
| Started | **To Validate** *(nuevo)* | Terminado; pendiente de prueba funcional y validación. |
| Completed | **Done** | Validado con evidencia. |
| Canceled | **Canceled** | Descartado (explicar por qué). |
| Canceled | **Duplicate** | Duplicado (enlazar el original). |

Los tres nuevos van en **Started**: el trabajo sigue "abierto" a efectos de Linear (ciclos, progreso del proyecto) hasta que se valida.

### Si el repositorio se conecta con GitHub/GitLab

En la integración de Linear, configurar que el **merge** mueva la issue como mucho a **To Validate** (nunca a Done), y no usar `Closes/Fixes BAQ-123` en los commits: usar `Refs BAQ-123` o solo el identificador.

### En el repositorio

- Copiar la parte 3 como `docs/guia-trabajo-proyectos.md`.
- Pegar la parte 2 en `AGENTS.md` (Codex y otros agentes) y/o `CLAUDE.md` (Claude Code) y rellenarla. Si existen los dos, que uno enlace al otro para no duplicar.
- Comprobar que la carpeta de documentación se versiona (no está en `.gitignore`), salvo que el repositorio sea público y se decida mantenerla fuera.

---

## 2. Plantilla de configuración (pegar en AGENTS.md / CLAUDE.md)

```markdown
## Forma de trabajo (Linear)

Seguir `docs/guia-trabajo-proyectos.md`: Linear es la fuente de verdad; solo se ejecuta lo seleccionado (Todo → In Progress); cada tarea documenta lo necesario para que otro la continúe; nada pasa a Done sin validación con evidencia.

- **Linear**: workspace `<workspace>` · equipo **<Equipo>** (`<KEY>`) · proyecto **<Proyecto>**. Milestones activos: <…>.
- **Estados**: Backlog → Todo → In Progress → (Waiting) → (In Review) → To Validate → Done · Canceled · Duplicate.
- **Asignación**: toda tarea seleccionada se asigna por defecto a <persona responsable del proyecto>, que decide quién valida si intervienen otras personas o dependencias (clientes, proveedores).
- **Roles**: <persona> decide qué se selecciona, valida y pasa a Done. Los agentes de IA y quien implementa llegan como máximo a To Validate, con el comentario de entrega de la guía. Revisión (In Review): <quién, o "cuando se pida">.
- **Repositorio y entornos**: <repo> · despliegue: <cómo y desde qué rama> · entorno de pruebas: <staging / local / producción>.
- **Comprobaciones antes de To Validate**: <compilación, tests, lint, prueba manual…>.
- **Migraciones / variables de entorno**: <dónde viven y quién las ejecuta>.
- **Commits**: <quién los hace y cuándo> · mensaje con el identificador (`<KEY>-123`), sin palabras de cierre automático.
- **Cycles**: <cadencia y capacidad, o "todavía no se usan">.
```

---

## 3. La guía completa

## Guía de trabajo para proyectos de desarrollo

Estas pautas se aplican a las personas y agentes de IA del proyecto. Este archivo puede copiarse a otros repositorios y enlazarse desde su `AGENTS.md` o `CLAUDE.md`. La configuración de cada proyecto debe completar los datos indicados al final.

_Versión 1.2 — versión inicial estable (20/10/2026)._
_Cambios desde la 1.0: estados **Waiting** y **To Validate** (antes "Pending" y "Ready to Deploy"), roles y asignación por defecto, comprobación de los cambios de estado, commits sin cierre automático y plantilla de comentario de entrega._

### 1. Fuente de verdad y registro

- Usar Linear como fuente de verdad para tareas, alcance, prioridades, estados y planificación. Verificar el espacio, equipo y proyecto antes de modificar información.
- Registrar todo trabajo nuevo en **Backlog**, incluidos errores, mejoras, funcionalidades, investigación y trabajo técnico. Buscar primero tareas equivalentes y conservar su historial al reorganizarlas.
- Mantener la documentación técnica permanente en el repositorio y enlazarla desde Linear. Una conversación o checklist local no sustituye el seguimiento de las tareas.
- Si Linear no está disponible, comunicar la limitación. No afirmar actualizaciones inexistentes ni iniciar una implementación nueva sin poder registrar su selección e inicio.

### 2. Seleccionar antes de ejecutar

- Antes de implementar, identificar una o varias tareas concretas y revisar su objetivo, alcance, criterios de aceptación y dependencias.
- Solo iniciar tareas seleccionadas y situadas en **Todo**. Una petición explícita para ejecutar un trabajo concreto cuenta como selección: localizar o crear la tarea y pasarla a Todo, sin pedir confirmaciones redundantes.
- Revisar, investigar para clasificar o reorganizar el Backlog no equivale a seleccionar su implementación. Si la investigación es un entregable por sí misma, registrarla como tarea.
- Pasar la tarea a **In Progress** inmediatamente antes de empezar su ejecución. Mantener pocos trabajos activos y estados fieles a la situación real.
- Toda tarea seleccionada (desde Todo) tiene una persona responsable asignada. Por defecto es el responsable del proyecto, que decide quién valida cuando intervienen otras personas o dependencias externas (clientes, proveedores). Una tarea sin asignar no aparece en las vistas personales y puede quedarse sin validar.

### 3. Estados

| Estado | Significado | Condición de salida |
| --- | --- | --- |
| Backlog | Trabajo registrado, todavía no seleccionado. | El equipo decide ejecutarlo y concreta su alcance. |
| Todo | Trabajo seleccionado y preparado para comenzar. | Comienza su ejecución; pasar previamente a In Progress. |
| In Progress | Implementación o resolución en curso. | Está preparado para revisión o validación, o aparece una espera externa. |
| Waiting | Trabajo completado o casi completado, detenido por una dependencia o respuesta externa, incluido el cliente. | Se resuelve la espera y se retoma el estado que corresponda. |
| In Review | Trabajo sometido a revisión de código, solución, diseño o alcance por una persona o agente. | La revisión se acepta o se solicitan cambios. |
| To Validate | Implementación preparada (y desplegada si el proyecto prueba en producción), pendiente de pruebas funcionales y validación final. | Quien valida comprueba los criterios de aceptación y la pasa a Done. |
| Done | Trabajo completado y validado con evidencia documentada. | Reabrir si aparece un incumplimiento del alcance aceptado. |

Flujo habitual: **Backlog → Todo → In Progress → In Review → To Validate → Done**. Usar In Review cuando haya una revisión diferenciada; To Validate es obligatorio antes de Done para tareas de implementación. En tareas exclusivamente documentales, organizativas o de investigación, documentar la revisión correspondiente y cerrarlas sin simular un despliegue.

- **Waiting no es Done:** indicar qué falta, qué dependencia o respuesta se espera, quién o qué puede resolverla y cuál será el siguiente paso. Añadir relaciones de bloqueo cuando correspondan. No usarlo como destino genérico para todo el Backlog bloqueado.
- **In Review no sustituye a las pruebas funcionales:** registrar qué se revisa, quién lo revisa y sus conclusiones. Si hacen falta cambios, volver a In Progress.
- **To Validate** es el estado de pruebas funcionales y validación final. Por sí solo no acredita que el cambio esté desplegado: la issue debe decir si lo está y dónde. Realizar también las comprobaciones técnicas apropiadas durante el desarrollo.
- **Quién mueve cada estado (por defecto):** el responsable del proyecto decide qué se selecciona y es quien valida y pasa a **Done**. Los agentes de IA (y quien implementa) llevan la tarea como máximo hasta **To Validate**; nunca la cierran ellos mismos. Cada proyecto puede ajustar estos roles en su configuración.
- Si la validación detecta fallos que requieren cambios, volver a In Progress y repetir revisión y validación según corresponda.
- Si el alcance exige despliegue, migraciones o instalación, comprobar y documentar su ejecución antes de Done. No confundir código preparado, código integrado y funcionalidad operativa.
- Usar estados adicionales, como Canceled o Duplicate, cuando describan la situación real, explicando el motivo y enlazando la tarea que sustituye a otra cuando proceda.
- Comprobar los estados disponibles del equipo. Si falta uno necesario, comunicarlo y acordar su configuración; no sustituirlo silenciosamente ni inventar transiciones.
- Después de cambiar estados, sobre todo varios a la vez o mediante herramientas o API, comprobar en Linear que el cambio se ha aplicado antes de darlo por hecho.

### 4. Documentar para poder continuar el trabajo

Cada tarea debe permitir que otra persona o agente continúe sin reconstruir la conversación. Mantener:

- Objetivo, alcance, exclusiones relevantes y criterios de aceptación verificables.
- Decisiones y motivos, cambios de alcance, avances y bloqueos.
- Relaciones con tareas, documentación, commits, PR y entornos de prueba, cuando existan.
- Antes de To Validate: cambios implementados, comprobaciones realizadas, instrucciones para probar y validaciones pendientes (ver plantilla abajo).
- Antes de Done: resultados, evidencia suficiente, limitaciones conocidas y despliegue o migraciones si forman parte del alcance.

La existencia de código, una compilación correcta o una inspección estática no acreditan por sí solas el funcionamiento completo. Distinguir siempre lo observado de lo supuesto. Resumir lo útil; no copiar conversaciones enteras ni registrar secretos o datos sensibles.

#### Comentario de entrega (al pasar a To Validate)

Añadir a la tarea un comentario con este bloque, para que quien valida no tenga que preguntar:

```markdown
**Entrega**
- **Cambios:** qué se ha hecho (archivos o áreas principales).
- **Comprobado:** qué se ha verificado y cómo (compilación, pruebas, prueba manual en local…). Separar lo observado de lo supuesto.
- **Cómo probar:** pasos concretos, URL y datos de prueba.
- **Pendiente de validar:** lo que no se ha podido comprobar y por qué.
- **Despliegue / migraciones:** si está desplegado y dónde; migraciones a ejecutar o ya ejecutadas; variables de entorno nuevas.
```

#### Commits y enlaces con Linear

- Incluir el identificador de la tarea en el mensaje del commit o del PR (p. ej. `BAQ-123`) para que quede enlazado.
- No usar palabras de cierre automático (`Closes`, `Fixes`, `Resolves`…) seguidas del identificador: cerrarían la tarea al integrar, saltándose la validación. Usar `Refs BAQ-123` o solo el identificador.
- Si se conecta GitHub/GitLab con Linear, configurar la integración para que el merge mueva la tarea como mucho a **To Validate**, nunca a Done.

### 5. Jerarquía y dependencias

- Crear tareas principales para entregables amplios y subtareas para unidades de trabajo ejecutables. Evitar agrupaciones sin un resultado o criterio de cierre claro.
- La jerarquía expresa pertenencia; las dependencias expresan prerrequisitos reales. No imponer ejecución en serie cuando se pueda avanzar en paralelo.
- Evitar alcances duplicados y ciclos de dependencias. Conservar identificadores e historial al agrupar, mover o unificar tareas.
- Cerrar una tarea principal cuando se hayan completado sus subtareas necesarias y sus propios criterios de aceptación. Su estado debe reflejar el conjunto sin ocultar pendientes.

### 6. Cycles, milestones y prioridades

- Introducir **cycles** progresivamente para compromisos de un periodo concreto y con capacidad realista. No incluir todo el Backlog ni confundir prioridad con compromiso.
- Usar **milestones** para hitos verificables del proyecto con resultados claros. Un milestone no sustituye una tarea principal ni es un estado.
- Revisar prioridades, dependencias y alcance al planificar. No asignar fechas, compromisos o cycles arbitrarios sin una decisión del equipo.
- Al cerrar un cycle, revisar resultados y replanificar pendientes de forma explícita, conservando la trazabilidad.
- Aplicar prácticas útiles para el tamaño del equipo y preparadas para incorporar más personas, sin añadir estructura que no ayude a ejecutar, revisar o entregar.

### 7. Configuración de cada proyecto

Completar estos datos en el `AGENTS.md` o documentación del proyecto que adopte esta guía:

- Espacio, equipo y proyecto de Linear; enlaces e identificadores cuando se conozcan.
- Estados disponibles y correspondencia con esta convención.
- Roles de decisión, revisión y validación; no inventar responsables.
- Ubicación de documentación, repositorios y entornos de prueba/despliegue.
- Comprobaciones necesarias, criterios de entrega y permisos para desplegar.
- Cadencia y capacidad de cycles y definición de milestones, cuando se hayan acordado.

No copiar identificadores, responsables, comandos o credenciales de otro proyecto. Adaptar la configuración sin perder las reglas de selección, trazabilidad y validación.
