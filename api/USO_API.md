# API de Skipn't

Esta guía describe cómo ejecutar y consumir la API ASP.NET Core de la aplicación web. La API expone datos JSON, usa SQL Server y se comunica con los ESP32 mediante MQTT.

## 1. Ejecución local

Desde la raíz del repositorio:

```powershell
dotnet run --project api/"skipnt API.csproj"
```

Los perfiles definidos en `Properties/launchSettings.json` usan por defecto:

- HTTP: `http://localhost:5263`
- HTTPS: `https://localhost:7256`
- Prefijo común: `/api/v1`
- Swagger: `/swagger` al ejecutar con `ASPNETCORE_ENVIRONMENT=Development`

En el perfil HTTP también está disponible:

```text
http://localhost:5263/swagger
http://localhost:5263/api/v1
```

El frontend Vite se ejecuta normalmente en `http://localhost:5173`.

### Base de datos

La cadena de conexión local predeterminada usa:

- SQL Server LocalDB
- Base de datos `SkipntDBContext`
- Conexión integrada de Windows

Se configura en `appsettings.json` mediante `ConnectionStrings:SkipntDBContext`. Para una conexión distinta, agregue la cadena en `appsettings.Development.json` o mediante variables de entorno sin subir credenciales al repositorio.

### CORS

En desarrollo, la API acepta solicitudes desde `http://localhost:5173`.

En `appsettings.Development.json` se puede modificar:

```json
{
  "Cors": {
    "AllowedOrigins": [
      "http://localhost:5173"
    ]
  }
}
```

CORS controla qué sitios web pueden llamar al navegador; no reemplaza autenticación ni autorización.

### Autenticación

Las rutas de los controladores requieren una sesión iniciada. La única ruta pública es `POST /api/v1/auth/login`, que recibe `nombreusuario` y `contrasena`. Si las credenciales son válidas, la API establece una cookie `HttpOnly` con duración de ocho horas y devuelve `username`, `role`, `numControl` y `fullName`. Los roles `Admin` y `Maestro` se presentan en la aplicación como `admin` y `docente`. La API aplica permisos por rol a las operaciones de clases.

- `GET /api/v1/auth/me`: devuelve el usuario, rol, número de control y nombre completo de la sesión actual.
- `POST /api/v1/auth/logout`: cierra la sesión.

El cliente React comparte automáticamente la cookie con las solicitudes a la API; las conexiones SSE también la envían. Para otros clientes, conserva la cookie devuelta al iniciar sesión y envíala en las siguientes solicitudes. La interfaz y la API aplican permisos por rol a las operaciones de clases.

## 2. Uso desde React

El cliente compartido se encuentra en `src/shared/services/apiClient.js`. La URL base se obtiene de `VITE_API_BASE_URL`; si no existe, usa:

```text
http://localhost:5263/api/v1
```

Ejemplo de archivo `.env.local` del frontend:

```dotenv
VITE_API_BASE_URL=http://localhost:5263/api/v1
```

Las variables `VITE_*` son públicas y llegan al navegador. Nunca deben contener contraseñas, secretos de MQTT ni cadenas de SQL Server.

Ejemplo de uso:

```javascript
import { api } from './src/shared/services/apiClient.js'

const personas = await api.getPersons()
const persona = await api.getPerson(21430018)
```

El cliente agrega `Content-Type: application/json` a las solicitudes con cuerpo, envía las cookies de sesión, interpreta errores JSON y texto plano y devuelve `null` para respuestas `204 No Content`.

## 3. Convenciones

- Base: `/api/v1`.
- Formato: JSON UTF-8.
- Fechas: `DateOnly` se representa como `YYYY-MM-DD`.
- Fechas y horas: `DateTime` se representa mediante el formato ISO 8601 producido por ASP.NET Core.
- Enumeraciones: por la configuración `JsonStringEnumConverter`, se reciben y se envían como texto.
- Los identificadores personales usan `numControl` como entero.
- Las claves de clase siguen el formato `AAA-000`, por ejemplo `MAT-101`.
- Los resultados `2xx` indican éxito; `400`, `404`, `409` y otros códigos indican que la operación no se pudo realizar.

## 4. Enumeraciones

### Roles

Usados por personas:

```text
Maestro
Estudiante
Admin
```

### Estados de dispositivo

```text
Apagado
Activo
```

Un dispositivo se muestra como `Apagado` si no ha tenido actividad durante 5 segundos, aunque su estado almacenado sea distinto.

### Estados de asistencia

```text
Presente
Retardo
Falta
Justificada
```

## 5. Personas

Recurso: `/api/v1/persons`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/persons` | Lista de personas |
| `GET` | `/persons/{numControl}` | Persona |
| `POST` | `/persons` | Crea una persona y devuelve `201` |
| `PUT` | `/persons/{numControl}` | Actualiza y devuelve `204` |
| `DELETE` | `/persons/{numControl}` | Elimina y devuelve `204` |

Crear o actualizar una persona:

```json
{
  "numControl": 21430018,
  "nombre": "Ana",
  "apellidoP": "López",
  "apellidoM": "Ruiz",
  "rolPersona": "Estudiante"
}
```

Respuesta:

```json
{
  "numControl": 21430018,
  "nombre": "Ana",
  "apellidoP": "López",
  "apellidoM": "Ruiz",
  "rolPersona": "Estudiante"
}
```

`rolPersona` es obligatorio. `POST` responde `409` si el número de control ya existe.

## 6. Usuarios

Recurso: `/api/v1/users`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/users` | Lista de usuarios |
| `GET` | `/users/{id}` | Usuario |
| `POST` | `/users` | Crea un usuario y devuelve `201` |
| `PUT` | `/users/{id}` | Actualiza nombre o persona asociada y devuelve `204` |
| `DELETE` | `/users/{id}` | Elimina y devuelve `204` |

Crear:

```json
{
  "nombreusuario": "ana.lopez",
  "contrasena": "contraseña-temporal",
  "numCont_Usuario": 21430018
}
```

La contraseña se guarda mediante hash y no se devuelve. Responde `409` si el nombre de usuario existe y `400` si la persona asociada no existe. Se requiere una sesión iniciada para usar este recurso.

## 7. Clases

Recurso: `/api/v1/classes`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/classes` | Lista de clases |
| `GET` | `/classes/{clave}` | Clase |
| `POST` | `/classes` | Crea una clase y devuelve `201` |
| `PUT` | `/classes/{clave}` | Actualiza una clase y devuelve `204` |
| `DELETE` | `/classes/{clave}` | Elimina una clase y devuelve `204` |
| `GET` | `/classes/{clave}/students` | Lista estudiantes asignados |
| `GET` | `/classes/{clave}/students/available` | Lista estudiantes aún no asignados (Admin) |
| `POST` | `/classes/{clave}/students/{numControl}` | Asigna un estudiante existente (Admin) |
| `DELETE` | `/classes/{clave}/students/{numControl}` | Quita la asignación sin borrar al estudiante (Admin) |
| `POST` | `/classes/{clave}/demo-students` | Crea/asigna 10 estudiantes de demostración (Admin) |

Crear:

```json
{
  "clave": "MAT-101",
  "carrera": "Ingeniería",
  "nombre": "Matemáticas",
  "aula": "A-12",
  "diaSemana": "Monday",
  "horaInicio": "08:00:00",
  "horaFinal": "09:30:00",
  "toleranciaLlegadaMin": 10,
  "bloqueo": false,
  "esp_Dispositivo": 3,
  "num_Docente": 21430018
}
```

Restricciones actuales:

- `clave` debe cumplir `^[A-Z]{3}-[0-9]{3}$`.
- El dispositivo y el docente deben existir.
- `diaSemana` usa el nombre JSON de `System.DayOfWeek`.
- `horaInicio` y `horaFinal` usan formato de `TimeOnly`.
- `toleranciaLlegadaMin` admite de 0 a 30 minutos y define hasta cuándo una llegada se marca `Presente`; después se conserva la regla existente de `Retardo` hasta el minuto 30 y `Falta` después.
- `POST` responde `409` si la clave ya existe.

Actualizar no permite cambiar la clave ni asociar un dispositivo. Admin puede cambiar carrera, aula, horario, tolerancia, bloqueo y docente. El docente solo puede modificar la tolerancia de una clase que tenga asignada; el resto de los campos se conserva. Solo Admin puede crear o eliminar clases. En las consultas, el docente solo recibe sus propias clases.

En la aplicación, `/admin/clases` permite a Admin crear clases y editar su día, horario, tolerancia y estado de bloqueo. En `/docente/clases`, cada docente puede editar la hora límite para marcar Presente de sus clases asignadas. La hora se convierte en `toleranciaLlegadaMin` y se usa en la siguiente lectura del ESP32; para crear una clase deben existir previamente el dispositivo y una persona con rol `Maestro`.

Las inscripciones se guardan en la tabla `ClassEnrollments`; una persona puede pertenecer a varias clases. La página autenticada `/api/v1/eventos/prueba` conserva el monitor SSE del ESP32 e incluye la lista de alumnos por clase. Admin puede asignar o quitar alumnos y, para ASA-123, cargar de forma idempotente diez personas ficticias con números dentro del rango `2333xxxx`; solo se agregan si se solicitan explícitamente. El docente puede consultar la lista de sus clases asignadas. El enrolamiento biométrico de estos alumnos se solicita directamente mediante la API, no desde esta página.

## 8. Dispositivos

Recurso: `/api/v1/devices`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/devices` | Lista de dispositivos |
| `GET` | `/devices/{id}` | Dispositivo |
| `POST` | `/devices` | Crea un dispositivo y devuelve `201` |
| `PUT` | `/devices/{id}` | Cambia la ubicación y devuelve `204` |
| `POST` | `/devices/{id}/heartbeat` | Actualiza última actividad y devuelve `204` |
| `DELETE` | `/devices/{id}` | Elimina y devuelve `204` |

Crear:

```json
{
  "macAddress": "AA:BB:CC:DD:EE:FF",
  "ubicacion": "Aula A-12",
  "estadoDispositivo": "Activo"
}
```

Respuesta:

```json
{
  "espID": 0,
  "macAddress": "AA:BB:CC:DD:EE:FF",
  "ubicacion": "Aula A-12",
  "estadoDispositivo": "Activo",
  "ultimaVezActivo": "2026-12-05T22:56:55Z"
}
```

El DTO de creación no incluye `espID`; en el estado actual el identificador debe administrarse con cuidado porque el modelo lo considera una clave y el dispositivo MQTT necesita el mismo ID. Antes de registrar dispositivos para ESP32, conviene agregar `EspID` al DTO de creación y al contrato de la API.

## 9. Huellas

Recurso: `/api/v1/fingerprints`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/fingerprints/persona/{numControl}` | Admin o el propio docente consulta sus huellas |
| `GET` | `/fingerprints/{id}` | Admin o el dueño docente consulta la huella |
| `POST` | `/fingerprints` | Admin crea una referencia manual y devuelve `201` |
| `PUT` | `/fingerprints/{id}` | Admin actualiza el código y devuelve `204` |
| `DELETE` | `/fingerprints/{id}` | Admin elimina y devuelve `204` |
| `POST` | `/fingerprints/enrolar/{espId}/{numControl}` | Admin o el propio docente solicita enrolamiento MQTT; devuelve `202` |

Crear manualmente una referencia:

```json
{
  "huellaDact": "3:1",
  "numControl": 21430018
}
```

Cada persona puede tener como máximo cinco huellas. `huellaDact` identifica el lector y el slot (`espId:slot`); no contiene la imagen ni la plantilla biométrica. Admin puede enrolar alumnos y docentes; un docente solo puede consultar y enrolar sus propias huellas.

### Enrolamiento

```http
POST /api/v1/fingerprints/enrolar/3/21430018
Accept: application/json
```

La API valida que existan la persona y el dispositivo, verifica el límite de cinco huellas y publica el siguiente JSON en MQTT. Admin puede solicitar el enrolamiento de cualquier persona; un docente solo el suyo propio. Devuelve `202 Accepted` al enviar la solicitud:

```json
{
  "mensaje": "Solicitud de enrolamiento enviada al ESP32."
}
```

El tema usado por el backend es:

```text
skipnt/comando/3
```

El payload es texto JSON:

```json
{
  "accion": "enrolar",
  "numControl": 21430018
}
```

El ESP32 muestra en el Monitor Serie el inicio y las instrucciones de captura, busca un slot libre en el AS608 y solicita tres pasadas del mismo dedo. Las dos primeras crean el modelo; la tercera lo valida contra el slot asignado y el firmware elimina el modelo temporal si no coincide. Durante el proceso publica el avance en `skipnt/enrolamiento/{espId}`; la API lo envía por SSE (`GET /api/v1/eventos`) al Admin y al docente propietario para mostrar las pasadas en vivo. Cuando el sensor confirma las tres pasadas, el ESP32 publica en `skipnt/huella/{espId}`. La API registra el slot con el control de la persona:

```json
{
  "numControl": 21430018,
  "huellaDact": "3:1"
}
```

La API responde en `skipnt/respuesta/{espId}` con `ok`, `mensaje`, `numControl` y `huellaDact`; después de persistir, también publica por SSE el estado final `confirmada` o `error`. Si rechaza el registro, el ESP32 intenta borrar del sensor el slot recién guardado. La interfaz de Admin para docentes está en `/admin/docentes`; cada docente también puede registrar su propia huella en `/docente/clases`. La página refleja cada pasada por SSE y mantiene la consulta de respaldo:

```javascript
const huellas = await api.getFingerprints(21430018)
```

La confirmación correcta debe basarse en que aparezca el nuevo registro, no únicamente en el `202`.

#### Prueba de enrolamiento desde PowerShell

Este flujo crea/asigna los diez alumnos demo de ASA-123, elige el primer ESP32 que reporte `Activo` y solicita una huella para el primer alumno. Sustituye la contraseña y confirma que el ESP32 correcto está conectado:

```powershell
$base = 'http://localhost:5263/api/v1'
$session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
$credentials = @{
  nombreusuario = 'Admin'
  contrasena = '<contraseña de Admin>'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$base/auth/login" -Method Post `
  -WebSession $session -ContentType 'application/json' -Body $credentials | Out-Null

$students = Invoke-RestMethod -Uri "$base/classes/ASA-123/demo-students" `
  -Method Post -WebSession $session
$device = Invoke-RestMethod -Uri "$base/devices" -WebSession $session |
  Where-Object { $_.estadoDispositivo -eq 'Activo' } |
  Select-Object -First 1
if (-not $device) { throw 'No hay un ESP32 activo para el enrolamiento.' }

$student = $students | Select-Object -First 1
Invoke-RestMethod -Uri "$base/fingerprints/enrolar/$($device.espID)/$($student.numControl)" `
  -Method Post -WebSession $session
```

Después de recibir `202 Accepted`, sigue la indicación del sensor y coloca el dedo tres veces, retirándolo entre pasadas. Verifica el resultado consultando:

```powershell
Invoke-RestMethod -Uri "$base/fingerprints/persona/$($student.numControl)" -WebSession $session
```

La solicitud no crea una huella ficticia: el registro aparece solo después de que el ESP32 confirme el slot por MQTT.

## 10. Asistencia

Recurso: `/api/v1/attendance`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/attendance` | Hasta 100 asistencias recientes |
| `GET` | `/attendance?fecha=2026-12-05` | Asistencias de una fecha |
| `GET` | `/attendance/persona/{numControl}` | Asistencias de una persona |
| `GET` | `/attendance/clase/{clave}` | Asistencias de una clase |
| `GET` | `/attendance/clase/{clave}?fecha=2026-12-05` | Asistencias de una clase y fecha |
| `POST` | `/attendance/registrar` | Registra una lectura y devuelve `200` o `400` |
| `POST` | `/attendance/justificar` | El docente justifica a un alumno inscrito en su clase |

La justificación requiere sesión de docente, alumno inscrito en la clase, una fecha pasada o actual que coincida con el día de la clase y un motivo de hasta 500 caracteres. Una asistencia `Falta` pasa a `Justificada`; si no existe asistencia para esa fecha, se crea una entrada justificada sin hora de llegada. No se pueden cambiar asistencias `Presente`, `Retardo` ni una justificación previa. La respuesta es `200` al actualizar y `201` al crear.

```json
{
  "codigoClase": "ASA-123",
  "numControl": 23330602,
  "fecha": "2026-12-08",
  "motivo": "Justificante médico entregado al docente"
}
```

Registrar desde una integración HTTP:

```json
{
  "espID": 3,
  "huellaDact": "3:1"
}
```

Posibles respuestas:

```json
{
  "estado": "Presente"
}
```

```text
Huella no reconocida.
No hay clase activa.
El alumno no está asignado a esta clase.
Asistencia ya registrada hoy.
```

Registro devuelto por `GET`:

```json
{
  "id": 42,
  "numControl": 21430018,
  "codigoClase": "MAT-101",
  "fecha": "2026-12-05",
  "horaLlegada": "2026-12-05T15:22:10Z",
  "estadoAsistencia": "Presente"
}
```

El servicio registra la lectura solo si la persona está asignada a la clase activa vinculada al dispositivo y la lectura ocurre entre 15 minutos antes del inicio y la hora final. `ToleranciaLlegadaMin` define hasta cuándo se marca `Presente`; después se clasifica como `Retardo` hasta 30 minutos tras el inicio y luego `Falta`. Solo se guarda una lectura diaria por persona y clase.

Los ESP32 pueden publicar directamente:

```text
Tema: skipnt/asistencia/3
Payload: {"espID":3,"huellaDact":"3:1"}
```

Al reconocer una huella, `ESP32code/Conexion_Api/Conexion_Api.ino` envía el ID compuesto del lector y el slot a este tema; también solicita validar el acceso. Los registros aparecen en `GET /api/v1/attendance` y `GET /api/v1/attendance/clase/{clave}`. La API necesita que el ESP32 se identifique con `esp-3` y envíe la contraseña MQTT configurada. El broker local escucha en el puerto `1883`.

Temas MQTT reconocidos:

```text
skipnt/asistencia/{espId}
skipnt/heartbeat/{espId}
skipnt/huella/{espId}
skipnt/touch/{espId}
skipnt/comando/{espId}
skipnt/respuesta/{espId}
```

Los dispositivos deben usar el último segmento como ID coincidente con su `ClientId` `esp-{espId}`.

## 11. Respuestas de error

Ejemplos reales devueltos por los controladores:

```text
400 Bad Request
El dispositivo ESP no existe.
```

```text
404 Not Found
La persona no existe.
```

```text
409 Conflict
Ya existe una persona con ese número de control.
```

`apiClient.js` interpreta primero propiedades como `title`, `detail`, `message` o `estado`, y conserva texto plano cuando el servidor lo devuelve así.

En el frontend:

```javascript
try {
  await api.createPerson(person)
} catch (error) {
  console.error(error.status, error.message)
}
```

## 12. Ejemplos rápidos

Consultar personas:

```powershell
curl.exe http://localhost:5263/api/v1/persons
```

Crear una persona:

```powershell
curl.exe -X POST http://localhost:5263/api/v1/persons ^
  -H "Content-Type: application/json" ^
  -d "{\"numControl\":21430018,\"nombre\":\"Ana\",\"apellidoP\":\"López\",\"apellidoM\":\"Ruiz\",\"rolPersona\":\"Estudiante\"}"
```

Consultar dispositivos:

```powershell
curl.exe http://localhost:5263/api/v1/devices
```

Solicitar una huella:

```powershell
curl.exe -X POST http://localhost:5263/api/v1/fingerprints/enrolar/3/21430018
```

Consultar asistencias de una fecha:

```powershell
curl.exe "http://localhost:5263/api/v1/attendance?fecha=2026-12-05"
```
