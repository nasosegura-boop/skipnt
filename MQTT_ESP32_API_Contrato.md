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
| ESP32 → API | `skipnt/enrolamiento/{espId}` | JSON de progreso con `numControl`, `paso`, `total`, `estado` y `mensaje` | Reenvía el estado en vivo por SSE solo al Admin y al docente propietario. |
| ESP32 → API | `skipnt/asistencia/{espId}` | JSON de asistencia (abajo) | Busca el slot registrado, resuelve clase/asistencia y persiste en `Attendance`; la API publica respuesta. |
| ESP32 → API | `skipnt/acceso/{espId}` | Texto `AS608` | Solicita validar el horario después de una coincidencia local; no envía ni registra el ID de la huella. |
| ESP32 → API | `skipnt/touch/{espId}` | `{"tocado":true}` o `{"tocado":false}` | Informa el estado del sensor táctil. |
| ESP32 → API | `skipnt/cerradura/{espId}` | `{"pin":18,"estado":"HIGH"}` o `{"pin":18,"estado":"LOW"}` | Informa el nivel actual de GPIO 18; la API lo retransmite por eventos SSE para mostrarlo en la aplicación. |
| API → ESP32 | `skipnt/comando/{espId}` | JSON `{"accion":"enrolar","numControl":21430018}` | Inicia el enrolamiento de la persona en el primer slot libre del AS608. |
| API → ESP32 | `skipnt/comando/{espId}` | `ACCESO:ALTO` o `ACCESO:FALTA` | Responde la validación del horario a una solicitud `acceso`; no depende de la respuesta heredada del touch. |
| API → ESP32 | `skipnt/respuesta/{espId}` | JSON de resultado (abajo) | Comunica al ESP32 el resultado del procesamiento de huella o asistencia. |

### Registrar una huella

Después de recibir el comando JSON, el firmware muestra el número de control en el Monitor Serie, busca un slot libre en el AS608 y solicita tres pasadas del mismo dedo. Las dos primeras crean el modelo; la tercera vuelve a buscarlo en el AS608 y confirma que coincide con el slot asignado. Si la tercera pasada falla, elimina el modelo temporal. **Solo después de validar las tres pasadas** publica:

**Tópico**

```text
skipnt/huella/3
```

**Payload**

```json
{
  "numControl": 21430018,
  "huellaDact": "3:1"
}
```

- `numControl`: número de control existente en `Persons`.
- `huellaDact`: identificador compuesto `{espId}:{slot}`. Evita colisiones entre lectores y no contiene una imagen ni una plantilla biométrica.
- No se envía `espId` en este payload; la API obtiene el identificador del tópico MQTT.

La API guarda la referencia en `FingerPrints` y rechaza personas inexistentes, identificadores ya registrados y más de cinco huellas por persona.

Durante las capturas, el ESP32 publica en `skipnt/enrolamiento/{espId}`. Ejemplo:

```json
{
  "numControl": 21430018,
  "paso": 2,
  "total": 3,
  "estado": "capturando",
  "mensaje": "Coloca el mismo dedo para la pasada 2/3."
}
```

`estado` puede ser `capturando`, `retirar`, `verificando`, `confirmada` o `error`. La API retransmite el progreso por `GET /api/v1/eventos` como SSE; solo lo reciben Admin y el docente de esa persona. `confirmada` se publica después de guardar la referencia en SQL. La tarjeta conserva el polling de huellas como confirmación de respaldo.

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
  "huellaDact": "3:1"
}
```

`espID` debe corresponder al ID del tópico. `huellaDact` debe coincidir con una referencia previamente guardada en `FingerPrints`.

La API registra asistencia únicamente si encuentra una clase activa, no bloqueada, asociada al dispositivo y dentro del horario aplicable, y si la persona está asignada al roster de esa clase. La ventana va desde 15 minutos antes del inicio hasta la hora final. `ToleranciaLlegadaMin` determina si queda `Presente`; después se clasifica como `Retardo` hasta 30 minutos después del inicio y luego como `Falta`. También impide duplicar la asistencia de una persona para la misma clase y fecha.

El sketch `ESP32code/Conexion_Api/Conexion_Api.ino` busca la huella en el AS608 localmente. Al encontrar una coincidencia publica la referencia compuesta tanto en `skipnt/asistencia/{espId}` como una solicitud de acceso en `skipnt/acceso/{espId}`. La API registra la asistencia dentro de la ventana válida y el acceso sigue usando la validación horaria en `America/Hermosillo`; GPIO 18 solo se activa cuando esta última responde que hay clase activa. El tablero consulta los registros cada cinco segundos y permite filtrarlos por clave de clase.

### Respuesta de la API

Después de procesar un mensaje `asistencia`, la API publica en `skipnt/respuesta/{espId}`:

```json
{
  "ok": true,
  "mensaje": "Presente"
}
```

`ok` puede ser `false`; `mensaje` explica el resultado. La respuesta del enrolamiento `huella` también incluye `numControl` y `huellaDact` para que el firmware relacione la respuesta con el slot pendiente.

## Recorrido del enrolamiento desde la web

1. En [FingerPrintCaptureCard.jsx](./src/features/alumnosRegistro/components/FingerPrintCaptureCard.jsx), el botón solicita el enrolamiento por HTTP; el navegador no publica MQTT.
2. [apiClient.js](./src/shared/services/apiClient.js) llama a `POST /api/v1/fingerprints/enrolar/{espId}/{numControl}`.
3. En el proyecto API, `Controllers/FingerPrintsController.cs` autoriza al Admin o al propio docente y verifica persona, dispositivo y límite de huellas.
4. En el proyecto API, `Services/MqttBrokerService.cs` publica el comando JSON en `skipnt/comando/{espId}`.
5. El ESP32 busca un slot libre, captura tres veces, valida la tercera pasada contra el slot guardado e informa cada paso por Serial y `skipnt/enrolamiento/{espId}`.
6. La API persiste el evento mediante `AttendanceService.EnrolarHuellaAsync`, publica el resultado por `skipnt/respuesta/{espId}` y envía el estado final por SSE.
7. La tarjeta escucha `GET /api/v1/eventos` para reflejar las pasadas en vivo y conserva la consulta de `GET /api/v1/fingerprints/persona/{numControl}` cada tres segundos (hasta 120 segundos) como respaldo.

La respuesta HTTP inicial es `202 Accepted`: significa que la solicitud MQTT se envió, **no** que el sensor haya terminado el enrolamiento.

## Dónde está cada parte del código

### Firmware ESP32

Archivo: [ESP32code/Conexion_Api/Conexion_Api.ino](./ESP32code/Conexion_Api/Conexion_Api.ino)

- `ESP_ID`, `MQTT_PASSWORD` y `mqttServer`: identidad, clave y dirección del broker.
- `ESP_ID`: identidad del dispositivo, también incluida en el identificador de huella guardado en SQL.
- `onMqttMessage`: recibe el comando JSON, activa el enrolamiento y procesa la respuesta SQL.
- `registrarHuellaEnID`: guía las tres pasadas por Serial/MQTT, valida la tercera contra el slot guardado y elimina el modelo temporal si la validación falla.
- `loop`: procesa la solicitud MQTT y publica el evento `huella` después de almacenar el modelo.
- `getFingerprintID`: publica el evento `asistencia` cuando el lector encuentra una coincidencia.
- El sketch `ESP32code/Conexion_Api/Conexion_Api.ino` usa AS608 por UART2 (GPIO 16/17), OLED y VL53L0X por I2C (GPIO 21/22), publica touch de GPIO 4 y controla el relevador de GPIO 18 (activo en HIGH) solo tras coincidencia de huella y autorización horaria.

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
- `src/features/alumnosRegistro/components/FingerPrintCaptureCard.jsx`: disponibilidad del dispositivo, petición de enrolamiento, progreso SSE de tres pasadas y polling de confirmación.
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

- La API HTTP usa sesión autenticada por cookie y limita el enrolamiento a Admin o al propio docente. El broker valida el client ID `esp-{id}` y la contraseña configurada, pero no valida explícitamente el nombre de usuario MQTT. MQTT no usa TLS; mantenlo en una red controlada.
- El firmware busca slots libres directamente en el AS608. La base identifica cada slot con `espId:slot`, para evitar colisiones entre lectores.
- La respuesta de enrolamiento se correlaciona con `numControl` y `huellaDact`, no con un ID de solicitud independiente. La web recibe el progreso por SSE y mantiene la consulta a la tabla como respaldo; no lee MQTT directamente.
- Para una prueba segura, usa una persona y un dispositivo de prueba. No publiques un evento `huella` simulado en producción: la API lo guarda como referencia si los datos pasan sus validaciones.
- El comando JSON de enrolamiento y los eventos `huella` y `asistencia` son el contrato integrado. Los tópicos heredados `sensor/huella` (`AÑADIR`, `VERIFICAR`) no hacen por sí mismos un enrolamiento SQL confirmado.
