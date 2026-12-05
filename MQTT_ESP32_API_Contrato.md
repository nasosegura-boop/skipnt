# Contrato MQTT entre ESP32 y API

Este documento describe los mensajes que usa la integración actual, dónde se procesan y qué falta revisar para probarla con el sensor. El navegador **no se conecta a MQTT**: solicita enrolamientos por HTTP y consulta los datos guardados en la API.

## Arquitectura

```text
Dashboard ── HTTP ──> API ASP.NET Core ── SQL Server
                           │
                           └── broker MQTTnet :1883 <──> ESP32 / AS608
```

La API hospeda el broker MQTT en el puerto `1883`. Su API HTTP usa el puerto configurado por ASP.NET Core (en desarrollo, `5263`). El ESP32 debe poder alcanzar ambos servicios en el equipo servidor.

## Tópicos y payloads

`{espId}` debe coincidir con `Device.EspID` en SQL Server y con `ESP_ID` compilado en el ESP32. El firmware actual usa `3` por defecto.

| Dirección | Tópico | Payload | Resultado |
|---|---|---|---|
| ESP32 → API | `skipnt/heartbeat/{espId}` | Texto `online` | Actualiza `UltimaVezActivo` y marca el dispositivo activo. El firmware lo publica cada 20 segundos; la API lo considera en línea durante 60 segundos. |
| ESP32 → API | `skipnt/huella/{espId}` | JSON de enrolamiento (abajo) | Valida y persiste la referencia de slot en `FingerPrints`; la API publica respuesta. |
| ESP32 → API | `skipnt/asistencia/{espId}` | JSON de asistencia (abajo) | Busca el slot registrado, resuelve clase/asistencia y persiste en `Attendance`; la API publica respuesta. |
| API → ESP32 | `skipnt/comando/{espId}` | Texto `ENROLAR:{numControl}:{slot}` | Solicita enrolar una persona en un slot elegido por la API. |
| API → ESP32 | `skipnt/respuesta/{espId}` | JSON de resultado (abajo) | Comunica al ESP32 el resultado del procesamiento de huella o asistencia. |

### Registrar una huella

Después de recibir `ENROLAR:{numControl}:{slot}`, el firmware pide dos capturas del mismo dedo, crea el modelo y lo guarda en el slot recibido. **Solo si el sensor confirma el guardado**, publica:

**Tópico**

```text
skipnt/huella/3
```

**Payload**

```json
{
  "numControl": 21430018,
  "huellaDact": "1"
}
```

- `numControl`: número de control existente en `Persons`.
- `huellaDact`: identificador/slot del sensor convertido a texto. No es una imagen ni una plantilla biométrica.
- No se envía `espId` en este payload; la API obtiene el identificador del tópico MQTT.

La API guarda la referencia en `FingerPrints` y rechaza personas inexistentes, slots ya registrados y más de cinco huellas por persona.

### Registrar asistencia

Cuando el sensor reconoce una plantilla, el firmware publica:

**Tópico**

```text
skipnt/asistencia/3
```

**Payload**

```json
{
  "espID": 3,
  "huellaDact": "1"
}
```

`espID` debe corresponder al ID del tópico. `huellaDact` debe coincidir con una referencia previamente guardada en `FingerPrints`.

La API registra asistencia únicamente si encuentra una clase activa, no bloqueada, asociada al dispositivo y dentro del horario aplicable. También impide duplicar la asistencia de una persona para la misma clase y fecha. Si no existe clase activa o el slot no está registrado, no se crea una fila de asistencia.

### Respuesta de la API

Después de procesar un mensaje `huella` o `asistencia`, la API publica en `skipnt/respuesta/{espId}`:

```json
{
  "ok": true,
  "mensaje": "Huella registrada."
}
```

`ok` puede ser `false`; `mensaje` explica el resultado. El firmware está suscrito a este tópico y muestra los mensajes recibidos por el Monitor Serie, pero actualmente no ejecuta una acción adicional con esa respuesta.

## Recorrido del enrolamiento desde la web

1. En [FingerPrintCaptureCard.jsx](./src/features/alumnosRegistro/components/FingerPrintCaptureCard.jsx), el botón solicita el enrolamiento por HTTP; el navegador no publica MQTT.
2. [apiClient.js](./src/shared/services/apiClient.js) llama a `POST /api/v1/fingerprints/enrolar/{espId}/{numControl}`.
3. En el proyecto API, `Controllers/FingerPrintsController.cs` verifica persona, dispositivo y límite de huellas. Elige el primer slot de `1` a `127` que no aparece en la tabla de huellas.
4. En el proyecto API, `Services/MqttBrokerService.cs` publica el comando de texto en `skipnt/comando/{espId}`.
5. El ESP32 captura y guarda la huella, y luego publica el JSON `huella` descrito arriba.
6. La API persiste el evento mediante `AttendanceService.EnrolarHuellaAsync` y publica `skipnt/respuesta/{espId}`.
7. La tarjeta consulta `GET /api/v1/fingerprints/persona/{numControl}` cada tres segundos (hasta 90 segundos) y muestra éxito solo cuando encuentra el nuevo registro.

La respuesta HTTP inicial es `202 Accepted`: significa que la solicitud MQTT se envió, **no** que el sensor haya terminado el enrolamiento.

## Dónde está cada parte del código

### Firmware ESP32

Archivo: [ESP32code/CHADLACIO_nov17a/CHADLACIO_nov17a.ino](./ESP32code/CHADLACIO_nov17a/CHADLACIO_nov17a.ino)

- `ESP_ID`, `MQTT_PASSWORD` y `mqttServer`: identidad, clave y dirección del broker.
- `skipntTopic(eventType)`: forma tópicos con el ID del dispositivo.
- `onMqttConnect`: suscribe a `comando` y `respuesta`.
- `onMqttMessage`: interpreta `ENROLAR:{numControl}:{slot}`.
- `loop`: publica heartbeat, ejecuta la captura solicitada y envía el evento `huella` después de almacenar el modelo.
- `getFingerprintID`: publica el evento `asistencia` cuando el lector encuentra una coincidencia.

### API (proyecto separado)

El proyecto API está en `C:\Users\rinku\source\repos\skipn't API`.

- `Services/MqttBrokerService.cs`: inicia MQTTnet en `1883`, valida conexión e ID de cliente, filtra los tópicos publicados por el ESP32, actualiza actividad del dispositivo y deriva eventos a los servicios. También publica comandos y respuestas.
- `Controllers/FingerPrintsController.cs`, acción `Enrolar`: recibe la petición HTTP y dispara el comando MQTT.
- `Services/AttendanceService.cs`, método `EnrolarHuellaAsync`: persiste el slot asociado a la persona.
- `Services/AttendanceService.cs`, método `RegistrarAsync`: resuelve la huella, clase activa y asistencia.
- `Controllers/AttendanceController.cs`, acción `GetRecent`: expone los últimos accesos para el dashboard.
- `Controllers/DevicesController.cs`: devuelve el estado y la última actividad de dispositivos.
- `Program.cs` y `appsettings.Development.json`: registro del broker y orígenes CORS para el frontend.
- `skipn't API.http`: ejemplos HTTP para consultar asistencia, huellas y dispositivos, y solicitar enrolamiento.

`Services/MqttSubscriberService.cs` es un suscriptor interno que actualmente imprime mensajes; la lógica de validación y persistencia está en `MqttBrokerService.cs`.

### Frontend

- `src/shared/services/apiClient.js`: URL base y peticiones HTTP a la API.
- `src/features/alumnosRegistro/components/FingerPrintCaptureCard.jsx`: disponibilidad del dispositivo, petición de enrolamiento y polling de confirmación.
- `src/features/dashboardPrincipal/components/PrincipalView.jsx`: polling de accesos recientes.
- `src/features/navigation/components/ActiveESPNodes.jsx`: polling del estado de los dispositivos.

## Configuración antes de probar

1. Inicia la API con su conexión a SQL Server y confirma que existen la persona, el dispositivo y la clase necesarios.
2. Configura `Mqtt:Password` en el backend y reemplaza el marcador `MQTT_PASSWORD` del firmware por el mismo secreto. No pongas esa clave en el frontend ni en este documento.
3. Configura `mqttServer` con la IP LAN del equipo que hospeda el broker. `localhost` en el ESP32 apuntaría al propio microcontrolador, no al servidor.
4. Asegúrate de que `ESP_ID`, el client ID `esp-{ESP_ID}`, el `Device.EspID` y el número de dispositivo en la clase coincidan.
5. En desarrollo, el frontend usa `http://localhost:5263/api/v1` por defecto. Si cambia el origen, permite ese origen en `Cors:AllowedOrigins`.
6. Verifica en Monitor Serie la conexión MQTT y la recepción del comando; confirma en los logs de API `Conectado: esp-{id}` y el procesamiento del evento.

## Validaciones y pendientes conocidos

- La API valida el client ID `esp-{id}` y la contraseña configurada; el código actual no valida explícitamente el nombre de usuario MQTT. El broker usa MQTT sin TLS y la API todavía no tiene autenticación HTTP: úsalo solo en una red controlada mientras se implementan controles de producción.
- La asignación de slots se basa en lo que figura en SQL Server; el firmware no consulta qué slots ya están ocupados físicamente en el sensor. Antes de usar datos reales, sincroniza la tabla con el AS608 o implementa una verificación de slot libre para evitar reemplazar un modelo existente que no esté registrado en la base.
- El mensaje de respuesta MQTT no tiene un ID de correlación. La web confirma el enrolamiento consultando la tabla, no leyendo MQTT directamente.
- Para una prueba segura, usa una persona y un dispositivo de prueba. No publiques un evento `huella` simulado en producción: la API lo guarda como referencia si los datos pasan sus validaciones.
- El comando `ENROLAR` y los eventos `huella` y `asistencia` son el contrato integrado. Los tópicos heredados `sensor/huella` (`AÑADIR`, `VERIFICAR`) no hacen por sí mismos un enrolamiento SQL confirmado.
