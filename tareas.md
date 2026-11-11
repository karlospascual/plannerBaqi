# Tareas del Proyecto Planner

> **Migrado a Linear el 21/10/2026.** Este fichero conserva el inventario histórico, no el estado actual. Consultar [Planner en Linear](https://linear.app/baqistudio/project/planner-e01260e86e0e) y la [matriz de revisión](docs/revision-proyecto-2026-10-21.md): T-001–T-014 → BDV-6–BDV-19; ideas futuras → BDV-25–BDV-28. Ninguna tarea original se ha declarado completada. T-011 tiene una única issue, parcial y en Backlog; su anotación histórica en «En curso» no implica ejecución actual.

## Cómo usar este fichero

- Añade tareas nuevas en `Backlog`.
- Mueve tareas a `En curso` cuando se empiecen.
- Si algo depende de terceros o de una decisión, pásalo a `Bloqueadas`.
- Cuando esté terminado y validado, pásalo a `Completadas` con fecha.

Formato recomendado por tarea:
- `ID`: `T-000`
- `Título`: resumen corto
- `Prioridad`: `Alta` | `Media` | `Baja`
- `Área`: `Seguridad` | `Backend` | `Frontend` | `Datos` | `Infra`
- `Estado`: `Backlog` | `En curso` | `Bloqueada` | `Completada`
- `Descripción`: qué hay que hacer
- `Criterio de aceptación`: cómo sabemos que está bien
- `Notas`: dependencias o contexto

---

## Backlog

### T-001 Migrar autenticación a Supabase Auth
- Prioridad: Alta
- Área: Seguridad
- Estado: Backlog
- Descripción: reemplazar login actual por autenticación real con sesión segura.
- Criterio de aceptación: login/logout con sesión de Supabase y sin validación manual de contraseña.
- Notas: eliminar uso de `password_hash` en frontend.

### T-002 Eliminar `password_hash` de cliente/localStorage
- Prioridad: Alta
- Área: Seguridad
- Estado: Backlog
- Descripción: evitar exponer credenciales o hashes en estado cliente.
- Criterio de aceptación: `localStorage` no contiene credenciales sensibles.

### T-003 Revisar y aplicar políticas RLS por empresa/rol
- Prioridad: Alta
- Área: Seguridad
- Estado: Backlog
- Descripción: definir políticas de acceso por `empresa_id` y `rol` en todas las tablas.
- Criterio de aceptación: un usuario no puede leer/escribir datos fuera de su empresa.

### T-004 Normalizar `AsignacionObra.dias`
- Prioridad: Alta
- Área: Datos
- Estado: Backlog
- Descripción: unificar tipo de dato de `dias` (evitar múltiples formatos).
- Criterio de aceptación: todos los registros siguen un solo formato y el código no necesita parseos defensivos.

### T-005 Corregir cálculo semana/año ISO
- Prioridad: Media
- Área: Backend
- Estado: Backlog
- Descripción: usar año ISO coherente en planificación para evitar desfases.
- Criterio de aceptación: navegación por semanas no mezcla datos de años incorrectos.

### T-006 Constraints e índices en BBDD
- Prioridad: Alta
- Área: Datos
- Estado: Backlog
- Descripción: añadir únicos, FKs y checks para reforzar integridad.
- Criterio de aceptación: no se pueden insertar datos inconsistentes (emails duplicados, roles inválidos, etc.).

### T-007 Capa de servicios para acceso a datos
- Prioridad: Media
- Área: Backend
- Estado: Backlog
- Descripción: centralizar consultas Supabase fuera de componentes.
- Criterio de aceptación: componentes UI sin lógica de acceso directa a tablas.

### T-008 Tests E2E de flujos críticos
- Prioridad: Media
- Área: Infra
- Estado: Backlog
- Descripción: cubrir login, asignaciones y CRUD admin.
- Criterio de aceptación: suite mínima ejecutable en CI con casos críticos pasando.

### T-009 Alta de empresas por `SUPERADMIN`
- Prioridad: Alta
- Área: Backend
- Estado: Backlog
- Descripción: crear flujo/pantalla para que solo `SUPERADMIN` pueda dar de alta nuevas empresas en la plataforma.
- Criterio de aceptación: un `SUPERADMIN` puede crear empresa; un `ADMIN` o `USER` no puede acceder ni ejecutar la creación (UI + API + RLS).
- Notas: al crear empresa se debe crear también el usuario inicial administrador.

### T-010 Crear usuario inicial `ADMIN` al registrar empresa
- Prioridad: Alta
- Área: Seguridad
- Estado: Backlog
- Descripción: al alta de una nueva empresa, generar automáticamente un usuario inicial con rol `ADMIN` y permisos sobre esa empresa.
- Criterio de aceptación: cada empresa nueva queda operativa con 1 usuario `ADMIN` asociado en la misma transacción o flujo atómico.
- Notas: definir política de contraseña inicial (temporal + reset obligatorio recomendado).

### T-011 Gestión de usuarios por alcance de rol (`SUPERADMIN` y `ADMIN`)
- Prioridad: Alta
- Área: Frontend
- Estado: Backlog
- Descripción: crear/ajustar pantalla de usuarios para asignar empresa(s) y rol (`ADMIN` o `USER`) según permisos del actor.
- Criterio de aceptación: `SUPERADMIN` puede asignar usuarios a cualquier empresa; `ADMIN` solo a empresas incluidas en sus permisos.
- Notas: validar también en backend/RLS para evitar bypass desde cliente.

### T-012 Vista pública 100% pantalla por URL con token (sin login)
- Prioridad: Alta
- Área: Frontend
- Estado: Backlog
- Descripción: crear una ruta pública de solo lectura que ocupe toda la pantalla y permita visualizar información mediante URL con token, sin autenticación.
- Criterio de aceptación: al abrir una URL válida con token se muestra la vista completa; sin token válido no se muestra información.
- Notas: definir expiración/opcional de token y rate limit para evitar abuso.

### T-013 Gestión de token público desde Configuración de Empresa
- Prioridad: Alta
- Área: Seguridad
- Estado: Backlog
- Descripción: permitir activar, desactivar y regenerar token de acceso público desde la pantalla de configuración de empresa.
- Criterio de aceptación: cambios de estado del token efectivos en tiempo real (token desactivado deja de funcionar; token regenerado invalida el anterior).
- Notas: auditar quién realizó cada acción y cuándo.

### T-014 Pantalla de Configuración de Empresa (edición y bloqueo)
- Prioridad: Alta
- Área: Backend
- Estado: Backlog
- Descripción: crear pantalla para editar datos de empresa y bloquear/desbloquear la empresa.
- Criterio de aceptación: se pueden actualizar datos de empresa y al bloquear, la empresa queda inhabilitada para operaciones según reglas de negocio.
- Notas: definir qué implica “bloquear” (login, escritura, lectura pública, etc.) y aplicarlo en backend/RLS.

---

## En curso

- T-011 Gestión de usuarios por alcance de rol (`SUPERADMIN` y `ADMIN`)

---

## Bloqueadas

- (vacío)

---

## Completadas

- (vacío)

---

## Ideas futuras

- Alertas automáticas por conflictos de asignación.
- Histórico de cambios (auditoría por entidad).
- Exportación semanal (PDF/Excel).
- Dashboard de métricas por empresa (ocupación, disponibilidad, ausencias).
