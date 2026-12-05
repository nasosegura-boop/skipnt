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

El cliente agrega `Content-Type: application/json` a las solicitudes con cuerpo, interpreta errores JSON y texto plano y devuelve `null` para respuestas `204 No Content`.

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

La contraseña se guarda mediante hash y no se devuelve. Responde `409` si el nombre de usuario existe y `400` si la persona asociada no existe.

Esta API contiene operaciones CRUD de usuarios, pero actualmente no expone endpoints de inicio de sesión ni autorización. No se debe considerar segura para producción sin implementar autenticación y permisos.

## 7. Clases

Recurso: `/api/v1/classes`

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/classes` | Lista de clases |
| `GET` | `/classes/{clave}` | Clase |
| `POST` | `/classes` | Crea una clase y devuelve `201` |
| `PUT` | `/classes/{clave}` | Actualiza una clase y devuelve `204` |
| `DELETE` | `/classes/{clave}` | Elimina una clase y devuelve `204` |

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
- `POST` responde `409` si la clave ya existe.

Actualizar no permite cambiar la clave ni asociar un dispositivo; sí permite cambiar carrera, aula, horario, bloqueo y docente.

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
| `GET` | `/fingerprints/persona/{numControl}` | Huellas registradas de la persona |
| `GET` | `/fingerprints/{id}` | Huella por identificador |
| `POST` | `/fingerprints` | Crea una referencia de huella y devuelve `201` |
| `PUT` | `/fingerprints/{id}` | Actualiza el código y devuelve `204` |
| `DELETE` | `/fingerprints/{id}` | Elimina y devuelve `204` |
| `POST` | `/fingerprints/enrolar/{espId}/{numControl}` | Solicita enrolamiento por MQTT y devuelve `202` |

Crear manualmente una referencia:

```json
{
  "huellaDact": "1",
  "numControl": 21430018
}
```

Cada persona puede tener como máximo cinco huellas. Se rechazan números de control inexistentes y códigos de huella duplicados.

### Enrolamiento

```http
POST /api/v1/fingerprints/enrolar/3/21430018
Accept: application/json
```

La API valida que existan la persona y el dispositivo, publica el siguiente JSON en MQTT y devuelve `202 Accepted`:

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

Cuando el ESP32 confirma en `skipnt/huella/3`, la API registra el slot. El payload esperado contiene:

```json
{
  "numControl": 21430018,
  "huellaDact": "1"
}
```

Después de enviar la solicitud, la web debe consultar nuevamente:

```javascript
const huellas = await api.getFingerprints(21430018)
```

La confirmación correcta debe basarse en que aparezca el nuevo registro, no únicamente en el `202`.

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

Registrar desde una integración HTTP:

```json
{
  "espID": 3,
  "huellaDact": "1"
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

El servicio de asistencia acepta lecturas hasta 15 minutos antes del inicio, considera presente hasta 10 minutos después y retardo hasta 30 minutos. Fuera de ese margen devuelve `Falta`.

Los ESP32 pueden publicar directamente:

```text
Tema: skipnt/asistencia/3
Payload: {"espID":3,"huellaDact":"1"}
```

La API necesita que el ESP32 se identifique con `esp-3` y envíe la contraseña MQTT configurada. El broker local escucha en el puerto `1883`.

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
