# Conectividad con la API y esquema de base de datos

## Propósito y alcance

Este documento define una propuesta para conectar Skipn't con un backend y una base de datos. Se deriva de las funciones visibles del prototipo: acceso por perfil, alumnos, docentes, grupos, horarios, asistencia, excepciones, aulas, dispositivos ESP32, calendario y registro biométrico.

Actualmente la aplicación usa datos de muestra en `src/shared/data/mockData.js`. El inicio de sesión y las modificaciones de la interfaz todavía no constituyen autenticación ni persistencia real. Los endpoints y el esquema descritos aquí son una propuesta de implementación, no servicios ya disponibles.

## Arquitectura recomendada

```text
Aplicación React
    │ HTTPS / JSON
    ▼
API backend ───────── Base de datos relacional (PostgreSQL recomendado)
    ▲
    │ eventos validados
Broker MQTT ── ESP32
```

- El frontend consume la API REST sobre HTTPS. La API autentica, autoriza, valida y persiste las operaciones.
- El broker MQTT y sus credenciales se mantienen del lado del servidor. No incluir secretos de MQTT en el bundle web.
- El backend recibe y valida los mensajes ESP32, registra eventos y los publica a la interfaz mediante WebSocket seguro (WSS) o Server-Sent Events.
- El frontend debe reemplazar gradualmente los fixtures por servicios; los componentes no deben conectarse directamente a la base de datos ni al broker.

## Convenciones de la API

- Prefijo: `/api/v1`.
- Formato: JSON UTF-8; fechas en ISO 8601 (`YYYY-MM-DD`) y timestamps en UTC (`...Z`). La zona horaria escolar se configura en el backend.
- Identificadores: UUID en recursos persistentes; `numero_control` es identificador de negocio único del alumno.
- Listados: `page` y `pageSize`; filtros explícitos por query string; límites máximos definidos por el servidor.
- Escrituras: validación en backend, transacciones para operaciones relacionadas y claves de idempotencia para eventos de asistencia/reintentos de dispositivos.
- Errores con forma estable:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Revisa los campos enviados.",
    "details": [{ "field": "numero_control", "message": "Ya está registrado." }]
  }
}
```

La interfaz debe distinguir errores de validación, permisos, sesión expirada, conflictos y fallos de red; no debe mostrar una operación como guardada cuando la API la rechazó.

## Autenticación y autorización

### Inicio y cierre de sesión

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "username": "usuario", "password": "contraseña" }
```

La respuesta debe identificar el usuario, sus roles y permisos y, de ser válido, establecer una sesión segura. Se recomienda una cookie `HttpOnly`, `Secure`, `SameSite` para la sesión/refresh y protección CSRF donde corresponda. Si se usan tokens, limitar su duración y no guardarlos en `localStorage`.

```http
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

La cuenta debe tener una credencial individual; guardar únicamente hashes de contraseñas calculados con Argon2id o bcrypt. Los usuarios y contraseñas de demostración hardcodeados en el frontend deben retirarse antes de publicar o conectar datos reales. La selección de rol en la interfaz nunca reemplaza la autorización del servidor.

### Roles iniciales

| Rol | Acceso previsto |
|---|---|
| `admin` | Administración de alumnos, docentes, aulas, dispositivos, grupos y reglas de acceso. |
| `docente` | Consulta de sus grupos, asistencia diaria, excepciones y validación de sesiones asignadas. |

El backend debe verificar permisos en cada endpoint; ocultar botones o rutas en React solo mejora la experiencia y no es una barrera de seguridad.

## Endpoints propuestos

| Método y ruta | Uso principal |
|---|---|
| `POST /api/v1/auth/login` | Iniciar sesión. |
| `POST /api/v1/auth/logout` | Cerrar la sesión activa. |
| `GET /api/v1/auth/me` | Consultar usuario, roles y permisos de la sesión. |
| `GET /api/v1/dashboard/summary?date=YYYY-MM-DD` | Métricas y actividad reciente para el panel. |
| `GET /api/v1/students` | Buscar y filtrar alumnos por nombre, control o grupo. |
| `POST /api/v1/students` | Registrar alumno. |
| `GET /api/v1/students/{studentId}` | Consultar ficha del alumno. |
| `PATCH /api/v1/students/{studentId}` | Modificar datos o estado administrativo. |
| `POST /api/v1/students/{studentId}/restrict` | Restringir acceso con motivo y auditoría. |
| `GET /api/v1/teachers` | Consultar docentes y sus asignaciones. |
| `GET /api/v1/groups` | Consultar grupos visibles para el usuario autenticado. |
| `GET /api/v1/groups/{groupId}` | Consultar horario, aula y configuración del grupo. |
| `PATCH /api/v1/groups/{groupId}/settings` | Actualizar hora de llegada, mínimo de asistencias y política de puerta. |
| `GET /api/v1/groups/{groupId}/sessions?from=&to=` | Consultar sesiones del grupo en un intervalo. |
| `GET /api/v1/sessions/{sessionId}/attendance` | Consultar lista de asistencia y faltas de una sesión. |
| `POST /api/v1/sessions/{sessionId}/attendance` | Registrar/corregir asistencia con permisos y bitácora. |
| `POST /api/v1/sessions/{sessionId}/validate` | Validar la sesión del calendario. |
| `GET /api/v1/attendance/exceptions?groupId=&date=` | Consultar excepciones de llegada. |
| `POST /api/v1/attendance/exceptions` | Registrar alumno, día, motivo y responsable. |
| `GET /api/v1/rooms` | Consultar aulas y dispositivo asignado. |
| `POST /api/v1/rooms` | Crear aula. |
| `GET /api/v1/devices` | Consultar estado y última comunicación de ESP32. |
| `GET /api/v1/devices/{deviceId}/events` | Consultar bitácora reciente de un dispositivo. |
| `POST /api/v1/students/{studentId}/biometric-enrollments` | Iniciar o confirmar enrolamiento biométrico; requiere autorización específica. |

Las rutas para altas o cambios deben recibir los campos necesarios, validar referencias y responder con el recurso persistido. La exportación de listas puede implementarse en el frontend a partir de una consulta paginada o mediante un endpoint de descarga autorizado.

## Integración de ESP32 y asistencia

- Usar tópicos versionados y aislados por dispositivo, por ejemplo `escuela/v1/devices/{deviceId}/status` y `escuela/v1/devices/{deviceId}/events`.
- Cada evento debe incluir como mínimo `eventId`, `deviceId`, `occurredAt`, tipo de evento y una referencia de alumno no sensible (por ejemplo, número de control o identificador interno); no enviar nombres innecesarios.
- Validar identidad del dispositivo, esquema, hora, aula asignada y duplicados antes de aceptar un evento.
- El backend convierte los eventos aceptados en registros de asistencia y publica cambios a los clientes autorizados.
- Persistir última comunicación, estado, batería y versión de firmware. Definir un umbral de expiración para mostrar un dispositivo como desconectado o con información vencida.
- Evitar que mensajes del dispositivo puedan modificar roles, horarios o políticas administrativas.

## Correspondencia con las vistas

| Área del frontend | Datos/operaciones de API |
|---|---|
| Login y navegación | Sesión, identidad, roles y permisos. |
| Panel principal | Resumen diario, sesiones activas, métricas y eventos recientes. |
| Grupos | Grupos asignados, configuración, alumnos inscritos, sesiones y asistencia diaria. |
| Excepciones | Excepciones por alumno, grupo y fecha; motivo y responsable. |
| Calendario | Sesiones programadas, estados pendiente/validada y horarios. |
| Directorio de docentes | Docentes, usuarios y asignaciones a grupos. |
| Alumnos | Ficha, número de control, inscripción, estado y enrolamiento biométrico. |
| Aulas y accesos | Aulas, dispositivos asignados, estado y bitácora de eventos. |
| Resumen ESP32 | Telemetría reciente recibida desde el backend. |

## Configuración e implementación en el frontend

1. Definir y desplegar el contrato de API y su esquema OpenAPI antes de conectar todas las vistas.
2. Crear un cliente HTTP compartido (por ejemplo, `src/shared/services/apiClient.js`) que use `VITE_API_BASE_URL`, maneje sesión, cancelación de solicitudes y errores explícitos.
3. Crear servicios por dominio (`auth`, `students`, `groups`, `attendance`, `devices`) y sustituir fixtures vista por vista.
4. Añadir estados de carga, error, vacío y reintento; mantener la interfaz sincronizada solo después de una respuesta satisfactoria.
5. Incorporar migraciones de base de datos, índices, restricciones, bitácora y pruebas de autorización.
6. Probar desconexión, duplicados MQTT, permisos por rol, expiración de sesión, concurrencia y uso móvil.

Las variables `VITE_*` se entregan al navegador y son públicas; solo deben contener configuración no secreta, como la URL HTTPS de la API. Credenciales de base de datos, secretos de sesión y credenciales MQTT deben residir en el backend/gestor de secretos.

## Tablas propuestas para la base de datos

Esquema relacional orientativo para PostgreSQL. Los tipos y restricciones finales deben ajustarse a las decisiones de infraestructura; los conteos de asistencia se calculan a partir de sesiones y registros, no se mantienen como contadores duplicados.

### `users`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `username` | `varchar(80)` | Único, normalizado para inicio de sesión. |
| `password_hash` | `text` | Hash Argon2id/bcrypt, nunca contraseña en claro. |
| `display_name` | `varchar(160)` | Nombre para mostrar. |
| `email` | `varchar(254)` | Nullable; único si se proporciona. |
| `is_active` | `boolean` | Cuenta habilitada/deshabilitada. |
| `created_at`, `updated_at` | `timestamptz` | Auditoría básica. |

### `roles`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `smallint` | PK. |
| `code` | `varchar(40)` | Único: `admin`, `docente`. |
| `name` | `varchar(80)` | Nombre visible del rol. |

### `user_roles`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `user_id` | `uuid` | PK compuesta; FK a `users.id`. |
| `role_id` | `smallint` | PK compuesta; FK a `roles.id`. |
| `assigned_at` | `timestamptz` | Fecha de asignación. |
| `assigned_by` | `uuid` | FK nullable a `users.id`. |

### `teachers`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `user_id` | `uuid` | FK único a `users.id`. |
| `employee_number` | `varchar(40)` | Número de empleado, único si existe. |
| `department` | `varchar(120)` | Área o departamento. |

### `students`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `control_number` | `varchar(40)` | Único; número de control. |
| `first_name` | `varchar(100)` | Nombre(s). |
| `last_name` | `varchar(120)` | Apellidos. |
| `status` | `varchar(20)` | `active`, `restricted` o `inactive`. |
| `restriction_reason` | `text` | Nullable; motivo vigente si está restringido. |
| `created_at`, `updated_at` | `timestamptz` | Auditoría básica. |

### `rooms`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `name` | `varchar(100)` | Nombre del aula; único. |
| `building` | `varchar(100)` | Nullable. |
| `capacity` | `integer` | Nullable, mayor que cero si se captura. |
| `is_active` | `boolean` | Estado administrativo. |

### `groups`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `grade_section` | `varchar(30)` | Grado/sección, por ejemplo `3°B`. |
| `subject` | `varchar(120)` | Materia. |
| `room_id` | `uuid` | FK a `rooms.id`. |
| `arrival_time` | `time` | Hora límite/programada de llegada. |
| `minimum_attendances` | `smallint` | Mínimo requerido; no negativo. |
| `access_policy` | `varchar(20)` | `blocked` o `free`. |
| `is_active` | `boolean` | Estado del grupo. |

### `teacher_groups`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `teacher_id` | `uuid` | PK compuesta; FK a `teachers.id`. |
| `group_id` | `uuid` | PK compuesta; FK a `groups.id`. |
| `assigned_from`, `assigned_to` | `date` | Periodo de asignación; fin nullable. |

### `group_enrollments`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `group_id` | `uuid` | PK compuesta; FK a `groups.id`. |
| `student_id` | `uuid` | PK compuesta; FK a `students.id`. |
| `enrolled_at` | `date` | Fecha de inscripción. |
| `status` | `varchar(20)` | Inscripción activa o retirada. |

### `group_schedules`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `group_id` | `uuid` | FK a `groups.id`. |
| `weekday` | `smallint` | Día de semana, 1–7. |
| `starts_at`, `ends_at` | `time` | Inicio y fin; fin posterior al inicio. |
| `valid_from`, `valid_to` | `date` | Vigencia del horario. |

### `devices`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK interna. |
| `device_key` | `varchar(100)` | Identificador de dispositivo único. |
| `room_id` | `uuid` | FK nullable a `rooms.id`. |
| `status` | `varchar(20)` | Último estado conocido. |
| `battery_percent` | `smallint` | Nullable, 0–100. |
| `firmware_version` | `varchar(50)` | Nullable. |
| `last_seen_at` | `timestamptz` | Último mensaje válido. |

### `class_sessions`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `group_id` | `uuid` | FK a `groups.id`. |
| `session_date` | `date` | Fecha escolar local. |
| `starts_at`, `ends_at` | `timestamptz` | Horario concreto de la sesión. |
| `status` | `varchar(20)` | `scheduled`, `pending`, `validated` o `cancelled`. |
| `validated_by` | `uuid` | FK nullable a `users.id`. |
| `validated_at` | `timestamptz` | Nullable. |
|  |  | Restricción única sugerida: (`group_id`, `session_date`, `starts_at`). |

### `attendance_records`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `session_id` | `uuid` | FK a `class_sessions.id`. |
| `student_id` | `uuid` | FK a `students.id`. |
| `status` | `varchar(20)` | `present`, `late`, `absent` o `excused`. |
| `recorded_at` | `timestamptz` | Momento de captura. |
| `device_id` | `uuid` | FK nullable a `devices.id`. |
| `source_event_id` | `uuid` | FK nullable a `device_events.id`; idempotencia. |
| `recorded_by` | `uuid` | FK nullable a `users.id` si es captura manual. |
|  |  | Restricción única sugerida: (`session_id`, `student_id`). |

### `attendance_exceptions`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `student_id` | `uuid` | FK a `students.id`. |
| `group_id` | `uuid` | FK a `groups.id`. |
| `exception_date` | `date` | Día de la excepción. |
| `reason` | `text` | Motivo requerido. |
| `status` | `varchar(20)` | `pending`, `approved` o `rejected`. |
| `created_by` | `uuid` | FK a `users.id`. |
| `created_at` | `timestamptz` | Fecha de registro. |

### `device_events`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK/event ID generado por dispositivo o servidor. |
| `device_id` | `uuid` | FK a `devices.id`. |
| `event_type` | `varchar(40)` | Tipo de evento validado. |
| `student_id` | `uuid` | FK nullable a `students.id`; evitar datos personales redundantes. |
| `occurred_at` | `timestamptz` | Hora declarada por el dispositivo. |
| `received_at` | `timestamptz` | Hora de recepción por el backend. |
| `payload` | `jsonb` | Solo atributos no sensibles necesarios para diagnóstico. |
| `processing_status` | `varchar(20)` | `accepted`, `rejected` o `duplicate`. |

### `biometric_enrollments`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `student_id` | `uuid` | FK a `students.id`. |
| `device_id` | `uuid` | FK a `devices.id`. |
| `template_reference` | `text` | Referencia segura al almacén biométrico, o plantilla cifrada bajo controles estrictos; nunca imagen cruda. |
| `finger_code` | `varchar(20)` | Código de dedo, si el lector lo proporciona. |
| `status` | `varchar(20)` | `active`, `revoked` o `failed`. |
| `enrolled_at` | `timestamptz` | Fecha de enrolamiento. |
| `revoked_at` | `timestamptz` | Nullable; eliminación lógica/auditable. |

Los datos biométricos requieren consentimiento, acceso restringido, cifrado, retención y eliminación definidos por la institución y la legislación aplicable. No guardar fotografías de huellas ni plantillas sin cifrar en logs, telemetría o tablas generales.

### `audit_logs`

| Columna | Tipo sugerido | Reglas/propósito |
|---|---|---|
| `id` | `uuid` | PK. |
| `actor_user_id` | `uuid` | FK nullable a `users.id`. |
| `action` | `varchar(100)` | Operación administrativa o de seguridad. |
| `resource_type` | `varchar(80)` | Tipo de entidad afectada. |
| `resource_id` | `uuid` | Identificador afectado, nullable. |
| `occurred_at` | `timestamptz` | Momento de la acción. |
| `details` | `jsonb` | Cambios no secretos; nunca contraseñas ni plantillas biométricas. |
