# Conectividad con la API y esquema de base de datos

## Propósito y estado

Este documento separa lo que ya está conectado de las propuestas pendientes de Skipn't. El backend actual es ASP.NET Core con Entity Framework Core y SQL Server. La aplicación React usa la API para el directorio de personas, huellas, asistencia reciente y dispositivos; otras vistas todavía contienen datos de muestra. El panel de eventos ESP32 se sirve directamente desde la API. El inicio de sesión de la web no constituye autenticación real.

El esquema PostgreSQL descrito al final es una propuesta futura; no corresponde a las migraciones actuales de SQL Server. Para conocer las entidades que realmente persiste la API, consulta la sección [Esquema actual de SQL Server](#esquema-actual-de-sql-server).

## Arquitectura implementada

```text
Aplicación React ── REST / JSON ──► API ASP.NET Core ──► SQL Server
                                         ▲
                                         │ MQTT / 1883
                                         │
                                      ESP32
                                         │
Panel HTML servido por la API ◄── SSE /api/v1/eventos
```

- En desarrollo, la API HTTP usa `http://localhost:5263`; el perfil HTTPS también está configurado. El frontend React usa `VITE_API_BASE_URL`, cuyo valor predeterminado es `http://localhost:5263/api/v1`.
- El broker MQTT corre en el proceso de la API y escucha en el puerto `1883`. El ESP32 se conecta a la dirección LAN del equipo que ejecuta la API; `localhost` no es válido desde el dispositivo.
- El panel de telemetría es una página HTML servida en `GET /api/v1/eventos/prueba`. Recibe eventos en vivo mediante `GET /api/v1/eventos` (Server-Sent Events, SSE).
- El navegador no se conecta directamente al broker MQTT ni a SQL Server. Las credenciales y cadenas de conexión permanecen en el backend/firmware local y no se copian al bundle de React.
- En desarrollo, CORS permite `http://localhost:5173`. Ajusta `Cors:AllowedOrigins` al desplegar.

## Telemetría implementada con `Conexion_Api.ino`

El firmware considerado para la integración web es [`ESP32code/Conexion_Api/Conexion_Api.ino`](./ESP32code/Conexion_Api/Conexion_Api.ino). Actualmente publica estos temas:

| Tema MQTT | Frecuencia/condición | Payload | Uso en la web |
|---|---|---|---|
| `skipnt/heartbeat/{espId}` | Cada 5 segundos | Texto `ok` | Estado de conectividad del ESP32. |
| `skipnt/touch/{espId}` | Cuando cambia el estado táctil | `{"tocado":true}` o `{"tocado":false}` | Estado actual del pin táctil y hora de la última presión. |
| `skipnt/acceso/{espId}` | Cuando el AS608 reconoce una huella local | Texto `AS608` | Solicita a la API validar el horario de clase; no envía el ID biométrico. |
| `skipnt/cerradura/{espId}` | Al iniciar y al cambiar GPIO 18 | `{"pin":18,"estado":"HIGH"}` o `{"pin":18,"estado":"LOW"}` | Estado eléctrico reportado del relevador por SSE. |

El firmware detecta el touch de GPIO 4 con calibración al iniciar, lee el AS608 por UART2 (GPIO 16/17) y usa OLED/VL53L0X por I2C (GPIO 21/22). GPIO 18 solo pasa a HIGH después de una huella reconocida y respuesta horaria `ACCESO:ALTO`; el pulso dura 3 segundos. El identificador predeterminado es `3`. No se documentan aquí SSID, contraseñas ni otros valores de red: deben mantenerse como configuración local.

El broker valida que el cliente tenga ID `esp-{espId}`, la contraseña configurada en la API y un dispositivo con ese `EspID` registrado en SQL Server. Solo acepta los temas con formato `skipnt/{tipo}/{espId}` y tipos `acceso`, `asistencia`, `heartbeat`, `huella`, `touch`, `distancia` o `cerradura`.

### Flujo del evento táctil y su hora

1. El firmware publica un mensaje JSON cuando cambia el estado del pin táctil.
2. `MqttBrokerService` valida el cliente y el tema, actualiza la última actividad del dispositivo y publica los eventos de `touch`, `heartbeat` y `cerradura` al `EventosHub`.
3. `EventosHub` transmite cada evento a los clientes conectados a `/api/v1/eventos` en formato SSE. El mensaje contiene `topic`, `datos` y `hora` UTC de recepción en el servidor.
4. La página `/api/v1/eventos/prueba` interpreta `datos.tocado`, muestra `Pin tocado`/`Pin sin tocar` y conserva la hora de la última transición a `true`. El evento de liberación no reemplaza la hora de presión.
5. La hora mostrada es la de recepción del mensaje por la API, presentada en la zona horaria del navegador; el firmware no envía una marca de tiempo propia.

Ejemplo de evento SSE enviado por la API:

```text
data: {"topic":"skipnt/touch/3","datos":"{\"tocado\":true}","hora":"2026-12-05T23:25:00Z"}
```

`datos` es una cadena que contiene el JSON original del dispositivo; el cliente web la interpreta antes de leer `tocado`.

SSE es un flujo en vivo sin historial ni reproducción de eventos previos. La actividad táctil no se persiste en la base de datos; si el panel se abre después de una presión, la hora anterior no se recupera.

### Panel de estado ESP32

La página en `http://localhost:5263/api/v1/eventos/prueba` presenta:

- Estado y hora local de la última presión táctil.
- Conectividad consultando `GET /api/v1/devices` cada 5 segundos y, cuando llega, el heartbeat por SSE.
- Identificación del salón a partir del dispositivo y de `GET /api/v1/classes`.
- Estado de bloqueo configurado en la clase. Esto representa la configuración de acceso, no el estado eléctrico de una cerradura.
- Una tarjeta de distancia como marcador visual (`-- mm`); actualmente no lee ni procesa mediciones.

El firmware publica el nivel reportado de GPIO 18 por `cerradura`; la API retransmite ese evento por SSE. La lectura del VL53L0X se presenta en la OLED, pero el firmware no publica el valor de distancia para el panel web.

El backend considera `Activo` un dispositivo si recibió actividad válida en los últimos 5 segundos; si no, `GET /api/v1/devices` lo devuelve como `Apagado`. El panel consulta el endpoint cada 5 segundos, por lo que puede tardar hasta aproximadamente 10 segundos en reflejar la desconexión. Como el firmware envía heartbeat cada 5 segundos, este umbral estricto puede mostrar desconexiones breves si hay jitter en la red o en el envío.

## Convenciones recomendadas y diferencias actuales

- La API actual usa el prefijo `/api/v1` y JSON UTF-8.
- La API actual usa `int` para `NumControl`, `EspID` e identificadores de varias entidades; `Clave` es una clave textual de clase. El uso generalizado de UUID que aparece en el esquema propuesto no describe el modelo actual.
- Fechas y horas se serializan desde `DateOnly`, `TimeOnly` y `DateTime` de .NET. Los eventos SSE llevan la hora UTC generada por el backend.
- La paginación con `page`/`pageSize`, la idempotencia general y la forma uniforme de error siguiente son objetivos de diseño; no forman parte de todos los endpoints actuales.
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

## Integración disponible: personas, accesos y huellas

La API actual escucha en `http://localhost:5263` en el perfil `http`. El frontend usa `VITE_API_BASE_URL` si está definida; de lo contrario, consulta `http://localhost:5263/api/v1`. Para el servidor Vite local, `Program.cs` permite `http://localhost:5173` en desarrollo. Configura `Cors:AllowedOrigins` en la API para otros orígenes; CORS no reemplaza autenticación.

Rutas disponibles para el flujo conectado:

| Método y ruta | Uso |
|---|---|
| `GET /api/v1/persons` | Consultar el directorio desde SQL Server. |
| `GET /api/v1/persons/{numControl}` | Buscar un alumno por número de control. |
| `POST /api/v1/persons` | Crear una persona con `rolPersona: "Estudiante"`. |
| `PUT /api/v1/persons/{numControl}` | Actualizar sus datos. |
| `DELETE /api/v1/persons/{numControl}` | Eliminarla; SQL Server puede rechazarlo si existen relaciones. |
| `GET /api/v1/users` y `GET /api/v1/users/{id}` | Consultar usuarios (DTO sin contraseña). |
| `POST /api/v1/users` | Crear usuario y guardar la contraseña con `PasswordHasher`. |
| `PUT /api/v1/users/{id}` y `DELETE /api/v1/users/{id}` | Actualizar o eliminar usuarios. |
| `GET /api/v1/classes` y `GET /api/v1/classes/{clave}` | Consultar clases y su salón, horario, dispositivo y bloqueo configurado. |
| `POST /api/v1/classes`, `PUT /api/v1/classes/{clave}`, `DELETE /api/v1/classes/{clave}` | Crear, actualizar o eliminar clases. |
| `GET /api/v1/devices` y `GET /api/v1/devices/{id}` | Consultar dispositivos y su última actividad. |
| `POST /api/v1/devices`, `PUT /api/v1/devices/{id}`, `DELETE /api/v1/devices/{id}` | Crear, actualizar ubicación o eliminar dispositivos. |
| `POST /api/v1/devices/{id}/heartbeat` | Actualizar manualmente la última actividad de un dispositivo. |
| `GET /api/v1/fingerprints/persona/{numControl}` | Consultar referencias/slots de huella (sin descargar imágenes biométricas). |
| `GET /api/v1/fingerprints/{id}`, `POST /api/v1/fingerprints`, `PUT /api/v1/fingerprints/{id}`, `DELETE /api/v1/fingerprints/{id}` | Consultar y administrar registros/referencias de huellas. |
| `POST /api/v1/fingerprints/enrolar/{espId}/{numControl}` | Enviar una solicitud de enrolamiento al dispositivo por MQTT; responde `202 Accepted`. |
| `GET /api/v1/attendance`, `GET /api/v1/attendance?fecha=YYYY-MM-DD` | Consultar hasta 100 asistencias recientes, opcionalmente filtradas por fecha. |
| `GET /api/v1/attendance/persona/{numControl}` | Consultar asistencias de una persona. |
| `GET /api/v1/attendance/clase/{clave}?fecha=YYYY-MM-DD` | Consultar asistencias de una clase, opcionalmente por fecha. |
| `POST /api/v1/attendance/registrar` | Procesar un acceso recibido por HTTP usando `espID` y `huellaDact`. |
| `GET /api/v1/eventos` | Abrir el flujo SSE de eventos `touch`, `heartbeat` y `cerradura`. |
| `GET /api/v1/eventos/prueba` | Abrir el panel HTML de estado del ESP32. |

El endpoint de enrolamiento no confirma por sí solo que la huella se haya guardado. La API publica un comando JSON en `skipnt/comando/{espId}` y responde `202 Accepted`; la interfaz puede consultar después las huellas asociadas a la persona. El backend espera que el firmware publique la confirmación en `skipnt/huella/{espId}` con `numControl` y `huellaDact`. La asistencia se registra por MQTT en `skipnt/asistencia/{espId}` o mediante `POST /api/v1/attendance/registrar`.

El registro de huellas/alumnos y la asistencia biométrica aún no están integrados con este firmware. El AS608 mantiene sus plantillas localmente; `skipnt/acceso/{espId}` solo solicita la validación del horario y no envía un identificador de huella. El ESP32 debe conectarse con client ID y usuario `esp-{espId}` y la clave MQTT configurada en la API. Mantén las credenciales solo en la configuración local, nunca en documentación pública ni en el frontend.

La tabla actual conserva el slot del sensor, no una imagen de huella. Protege el acceso a la API y a SQL Server, limita el uso a personal autorizado y define consentimiento/retención institucional antes de registrar biométricos reales. La API aún no implementa autenticación.

## Autenticación y autorización (pendiente)

La API actual no implementa inicio de sesión ni autorización por rol. El CRUD de `/api/v1/users` no equivale a autenticar un usuario web.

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

## Recomendaciones futuras de integración ESP32 y asistencia

- La implementación MQTT actual usa `skipnt/{tipo}/{espId}`. Para una evolución del contrato, considerar versionar los tópicos y mantenerlos aislados por dispositivo.
- Cada evento debe incluir como mínimo `eventId`, `deviceId`, `occurredAt`, tipo de evento y una referencia de alumno no sensible (por ejemplo, número de control o identificador interno); no enviar nombres innecesarios.
- El broker ya valida credenciales, formato del `ClientId`, ID registrado y tipos de tópico permitidos. Aún se recomienda validar esquemas y duplicados por evento.
- El backend ya actualiza la última actividad y el estado del dispositivo, y registra asistencia válida. Se recomienda agregar historial duradero/idempotencia de eventos y telemetría de batería/versión de firmware.
- La interfaz actual usa un umbral de inactividad de 5 segundos y actualiza el estado cada 5 segundos; este valor debe mantenerse coherente con la frecuencia de heartbeat configurada en firmware.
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
| Panel de estado ESP32 (`/api/v1/eventos/prueba`) | Página actual con estado táctil, hora de última presión, conectividad, salón y bloqueo configurado; distancia permanece como marcador vacío. |
| SSE (`/api/v1/eventos`) | Eventos `touch`, `heartbeat` y `cerradura` en vivo; no conserva historial. |

## Configuración e implementación en el frontend

Ya existe el cliente HTTP compartido `src/shared/services/apiClient.js`, configurado mediante `VITE_API_BASE_URL`, y se usa en las vistas conectadas de personas, huellas, dispositivos y asistencia. El panel de eventos de ESP32 es una página servida por la API, por lo que no utiliza el cliente React.

Pendiente para completar la integración:

1. Sustituir gradualmente los datos de muestra de grupos, calendario, docentes y otras vistas por endpoints reales.
2. Implementar autenticación y autorización antes de exponer datos fuera de desarrollo.
3. Añadir estados de carga, error, vacío y reintento a las vistas aún no conectadas.
4. Probar desconexión, mensajes MQTT inválidos/duplicados, expiración de sesión, concurrencia y uso móvil.

Las variables `VITE_*` se entregan al navegador y son públicas; solo deben contener configuración no secreta, como la URL HTTPS de la API. Credenciales de base de datos, secretos de sesión y credenciales MQTT deben residir en el backend/gestor de secretos.

## Esquema actual de SQL Server

La API registra el contexto `SkipntDBContext` en `api/data/SkipntDBContext.cs`. Las migraciones en `api/Migrations/` crean el esquema SQL Server; en desarrollo, la cadena predeterminada usa SQL Server LocalDB y la base `SkipntDBContext`. El modelo actual tiene estas entidades (nombres de las propiedades C#):

| Entidad / tabla | Clave y datos principales | Relaciones y reglas configuradas |
|---|---|---|
| `Persons` | `NumControl` (`int`, PK), `Nombre`, `ApellidoP`, `ApellidoM`, `RolPersona`. | Referencia para usuario, docente, huellas y asistencia. |
| `Users` | `Id` (`int`), `NombreUsuario`, `Contrasena`, `NumCont_Usuario`. | `NumCont_Usuario` relaciona el usuario con una persona. La creación del usuario guarda la contraseña con `PasswordHasher`. |
| `Classes` | `Clave` (`string`), `Carrera`, `Nombre`, `Aula`, `DiaSemana`, `HoraInicio`, `HoraFinal`, `Bloqueo`, `ESP_Dispositivo`, `Num_Docente`. | Dispositivo y persona docente; las dos relaciones usan `DeleteBehavior.Restrict`. |
| `Devices` | `EspID` (`int`), `MacAddress`, `Ubicacion`, `EstadoDispositivo`, `UltimaVezActivo`. | `EspID` es el identificador empleado por `esp-{EspID}` en MQTT. |
| `FingerPrints` | `Id` (`int`), `HuellaDact` (`string`, máximo 50), `NumControl`. | Índice único en `HuellaDact`; guarda la referencia/slot del sensor, no una imagen de huella. |
| `Attendance` | `Id` (`int`), `NumControl`, `CodigoClase`, `Fecha`, `HoraLlegada`, `EstadoAsistencia`. | Índice único compuesto por `NumControl`, `CodigoClase` y `Fecha`. |

El esquema actual **no** incluye tablas persistentes para sesiones web, historial genérico de eventos MQTT, batería, telemetría de distancia ni marcas de presión táctil. El `EventosHub` mantiene eventos solo en memoria para conexiones SSE activas; no es una bitácora ni una cola persistente. El esquema PostgreSQL que sigue es una propuesta para una evolución posterior, no una descripción de las migraciones existentes.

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
