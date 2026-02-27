# 📅 PlannerBaqi

PlannerBaqi es un planificador de personal semanal multiempresa para la gestión de asignaciones de empleados a obras y tareas con control de roles y un historial consultable. Diseñado para escalar y poder integrarse con aplicaciones móviles y futuras APIs.

---

## ✨ Funcionalidades clave

- **Multiempresa:** cada empresa tiene sus propios empleados, obras y estados.
- **Roles y permisos:** superadministradores (ven todas las empresas y las gestionan), administradores (gestionan su empresa) y usuarios estándar.
- **Alta de empresas:** los superadministradores pueden dar de alta nuevas empresas desde un panel dedicado.
- **Alta de usuarios administradores:** los superadministradores pueden registrar usuarios administradores o usuarios estándar para cada empresa.
- **Planificación flexible:** asignar empleados a varias obras en un mismo día.
- **Visualización semanal:** pantalla tipo calendario para edición rápida y asignación masiva.
- **Histórico:** consulta de planificaciones por semana.
- **Filtros avanzados:** por obra, empleado, estado.
- **Exportación a PDF:** para imprimir o compartir planificaciones.
- **Gestión de recursos:** alta y edición de empleados, obras y estados.

---

## ⚙️ Stack tecnológico

| Componente     | Tecnología               |
|----------------|--------------------------|
| **Frontend**   | React.js (Next.js opcional para SSR/exportación) |
| **Estilos**    | Tailwind CSS + shadcn/ui (sistema de componentes)   |
| **Backend**    | Supabase (API REST & Auth) |
| **Base de datos** | PostgreSQL (Supabase DB) |
| **Autenticación** | Supabase Auth |
| **Despliegue** | Vercel o Railway |

---

## 🗃️ Modelo de base de datos

### Tablas principales

#### `Empresas`
- `id`: UUID
- `nombre`
- `created_at`

#### `Usuarios`
- `id`: UUID
- `email`
- `password_hash`: (gestionado por Supabase Auth)
- `empresa_id`: FK `Empresas.id` (nullable para superadmins)
- `rol`: enum [`superadmin`, `admin`, `user`]
- `created_at`

#### `Empleados`
- `id`: UUID
- `empresa_id`: FK `Empresas.id`
- `nombre`, `apellido`, `email`, `telefono`
- `jefe_equipo_id`: FK `Empleados.id` (nullable)
- `created_at`

#### `Obras`
- `id`: UUID
- `empresa_id`: FK `Empresas.id`
- `nombre`, `direccion`, `descripcion`
- `created_at`

#### `Estados`
- `id`: UUID
- `empresa_id`: FK `Empresas.id`
- `nombre`, `color`
- `created_at`

#### `Planificaciones`
- `id`: UUID
- `empresa_id`: FK `Empresas.id`
- `fecha`
- `semana_iso`
- `created_at`

#### `AsignacionesObras`
- `id`: UUID
- `planificacion_id`: FK `Planificaciones.id`
- `empleado_id`: FK `Empleados.id`
- `obra_id`: FK `Obras.id`
- `estado_id`: FK `Estados.id`
- `hora_inicio`, `hora_fin`
- `created_at`

---

## 👥 Roles y permisos

| Rol           | Descripción                                              |
|---------------|----------------------------------------------------------|
| `superadmin`  | Accede a todas las empresas y usuarios. Puede dar de alta nuevas empresas y usuarios de cualquier tipo. |
| `admin`       | Administra usuarios y planificaciones de su empresa.     |
| `user`        | Visualiza y edita planificaciones según permisos dados.  |

---

## 🗓️ Pantallas principales

- **Login & Auth:** flujo gestionado por Supabase Auth.
- **Dashboard:** visión general por semana y filtros dinámicos.
- **Planificación semanal:** calendario editable, drag & drop, asignación múltiple.
- **Alta y edición:**
  - **Empresas:** solo superadmins pueden crear nuevas empresas.
  - **Usuarios:** pantalla única de alta de usuarios; si accede un superadmin, puede crear usuarios `superadmin`, `admin` o `user` para la empresa seleccionada.
  - **Empleados**
  - **Obras**
  - **Estados**
- **Exportación:** descarga de planificaciones en PDF.
- **Admin multiempresa:** solo superadmins pueden cambiar de empresa y gestionar todas las entidades relacionadas.

---

## 🚀 Próximos pasos

- [ ] Configurar proyecto en Supabase.
- [ ] Crear tablas y relaciones con políticas RLS.
- [ ] Integrar Supabase Auth y roles.
- [ ] Crear estructura base React.
- [ ] Diseñar wireframes de pantallas clave, incluyendo:
  - Pantalla de creación de empresas (solo superadmins).
  - Pantalla de alta/edición de usuarios con selección de rol.
- [ ] Implementar vista de planificación semanal.
- [ ] Pruebas de exportación PDF.

---

## 📚 Referencias

- [Supabase Documentation](https://supabase.com/docs)
- [React Documentation](https://react.dev)
- [Next.js Documentation](https://nextjs.org)
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com/)
  
---

## 🏗️ Licencia

Este proyecto es un prototipo inicial para uso interno en una empresa y pruebas. 

---

**Desarrollado por:** *Carlos Pascual - baqiStudio*  
**Versión:** 0.1  


SUPABASE - yYaTGYxejHSqcySd - github
