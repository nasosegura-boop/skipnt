# Funcionamiento de `Conexion_Api.ino`

## Propósito

El programa controla un punto de acceso con ESP32. Lee una huella con el sensor AS608, solicita al backend una validación de horario por MQTT y activa el relevador conectado al GPIO 18 solo cuando recibe autorización. También permite enrolar huellas, informa el estado táctil y muestra información en una pantalla OLED.

El ESP32 **no realiza peticiones HTTP directamente**: intercambia mensajes MQTT con el backend, que es quien valida y registra información en la API/base de datos.

## Componentes y conexiones

| Componente | GPIO / configuración | Uso |
|---|---|---|
| Sensor táctil capacitivo | GPIO 4 | Publica el cambio de estado táctil. No autoriza la puerta. |
| Relevador de la cerradura | GPIO 18 | `HIGH` activa el relevador; `LOW` lo apaga. |
| AS608, RX del ESP32 | GPIO 16 (UART2 RX) | Recibe datos del sensor de huellas. |
| AS608, TX del ESP32 | GPIO 17 (UART2 TX) | Envía comandos al sensor de huellas. |
| Bus I2C, SDA | GPIO 21 | OLED y VL53L0X. |
| Bus I2C, SCL | GPIO 22 | OLED y VL53L0X. |
| OLED | Dirección I2C `0x3C`, 128 × 64 | Estado de conexión, acceso, distancia y GPIO 18. |
| VL53L0X | Bus I2C compartido | Mide distancia para mostrarla en la OLED. |

El relevador se configura en estado apagado al iniciar y también al perder MQTT. Esto mantiene GPIO 18 en `LOW` ante falta de conexión o falta de respuesta.

## Configuración

Al principio del `.ino` se encuentran los parámetros que normalmente se ajustan:

- Credenciales de Wi-Fi.
- IP y puerto del broker MQTT.
- Credencial del cliente MQTT.
- `ESP_ID`, que forma los tópicos del dispositivo. El valor actual es `3`.
- GPIO, dirección de la OLED, distancia, tiempos de espera y duración de apertura.

Las credenciales de Wi-Fi y MQTT están definidas en el código fuente, pero no se reproducen en este documento. Evita copiarlas a documentación o repositorios públicos; si el repositorio ya fue compartido con esas credenciales, considera rotarlas.

El cliente MQTT usa el identificador `esp-<ESP_ID>` tanto como client ID como nombre de usuario. El broker debe estar accesible desde la red Wi-Fi configurada.

## Arranque (`setup`)

1. Inicia Serial a 115200 baudios y configura GPIO 18 como salida en `LOW`.
2. Inicializa I2C en GPIO 21/22.
3. Intenta iniciar la OLED en `0x3C` y el VL53L0X. Si alguno no responde, informa el error y continúa; la lectura de huella sigue siendo la base del acceso.
4. Inicia el AS608 en UART2 a 57600 baudios, verifica su contraseña y consulta capacidad y cantidad de plantillas.
5. Configura MQTT, conecta Wi-Fi y se conecta al broker. Al conectar, se suscribe a los tópicos de comandos y respuestas del dispositivo y publica el estado inicial del relevador.
6. Calibra GPIO 4 en reposo promediando 15 lecturas. El umbral táctil se fija en el 65 % de ese promedio.

## Flujo normal de acceso

1. El ciclo principal busca una huella cada 250 ms.
2. Si el AS608 encuentra una huella guardada y es distinta de la última detectada, el ESP32:
   - Publica una solicitud de asistencia.
   - Solicita al backend validar el horario.
   - Mantiene GPIO 18 en `LOW` mientras espera.
3. El backend responde por MQTT:
   - `ACCESO:ALTO`: autoriza la apertura durante 3000 ms. El programa activa GPIO 18 en `HIGH` y luego lo vuelve a `LOW`.
   - `ACCESO:FALTA`: registra el estado de falta en la pantalla y mantiene GPIO 18 en `LOW`.
4. Si no llega una respuesta de acceso en 5000 ms, el ESP32 muestra `API SIN RESPUESTA` y no activa la cerradura.
5. Al retirar el dedo, el identificador de huella se reinicia para permitir una nueva lectura.

El sensor táctil no abre la puerta: solo se lee y se publica su estado. De igual manera, reconocer una huella no basta por sí solo; el relevador solo se activa después de la respuesta de autorización.

## Tópicos MQTT

Todos los tópicos llevan el `ESP_ID` al final; los ejemplos siguientes corresponden al ID `3`.

### Publicados por el ESP32

| Tópico | Payload | Propósito |
|---|---|---|
| `skipnt/cerradura/3` | `{"pin":18,"estado":"HIGH"}` o `{"pin":18,"estado":"LOW"}` | Informa cambios en el relevador. |
| `skipnt/acceso/3` | `AS608` | Solicita validación de horario tras reconocer una huella. |
| `skipnt/asistencia/3` | `{"espID":3,"huellaDact":"3:<id>"}` | Envía al backend el ID de la huella reconocida. |
| `skipnt/touch/3` | `{"tocado":true}` o `{"tocado":false}` | Informa cambios del sensor táctil. |
| `skipnt/enrolamiento/3` | JSON con `numControl`, `paso`, `total`, `estado` y `mensaje` | Informa progreso o error de enrolamiento. |
| `skipnt/huella/3` | `{"numControl":<número>,"huellaDact":"3:<slot>"}` | Registra en el backend la relación entre persona y slot del AS608. |
| `skipnt/heartbeat/3` | `ok` | Señal de vida publicada cada 5 segundos. |

### Suscritos por el ESP32

| Tópico | Mensajes esperados |
|---|---|
| `skipnt/comando/3` | Enrolamiento: `{"accion":"enrolar","numControl":<número>}`. También recibe las decisiones `ACCESO:ALTO` y `ACCESO:FALTA`. |
| `skipnt/respuesta/3` | Confirmación del enrolamiento, con `ok`, `numControl`, `huellaDact` y opcionalmente `mensaje`; o respuesta de asistencia con `ok` y `mensaje`. |

La respuesta de enrolamiento debe coincidir con el número de control y el identificador de huella que el ESP32 está esperando. Las respuestas de asistencia se imprimen en Serial; no controlan el relevador.

## Enrolamiento remoto de huella

El flujo comienza con un mensaje `{"accion":"enrolar","numControl":...}` en el tópico de comandos:

1. Se comprueba que el AS608 esté disponible y que no haya otro enrolamiento activo o esperando confirmación.
2. Se busca el primer slot libre entre los slots que admite el sensor (máximo 127).
3. Se piden dos capturas de la misma huella para crear y guardar el modelo.
4. Se solicita una tercera captura y se verifica que el AS608 la encuentre en el slot recién creado.
5. Se publica la relación número de control/slot en `skipnt/huella/3`.
6. El ESP32 espera hasta 30 segundos la confirmación en `skipnt/respuesta/3`.
   - Si la API confirma `ok:true` y los datos coinciden, conserva la huella.
   - Si la API rechaza el registro, intenta borrar del sensor el slot recién creado.
   - Si no llega respuesta en 30 segundos, informa el error, pero el código no borra automáticamente el slot en ese timeout.

Cada captura tiene un timeout de 15 segundos. El progreso se informa en `skipnt/enrolamiento/3`. Si no puede publicarse a la API la relación de huella, el ESP32 también intenta borrar el slot local.

## Comandos Serial

El monitor Serial funciona a 115200 baudios y acepta una instrucción por línea:

| Comando | Comportamiento |
|---|---|
| `ENROLAR <ID>` | Registra localmente una huella en el slot indicado. Si se omite el ID, usa el slot 1. Esta ruta no vincula la huella con un número de control ni la registra en la API. |
| `BORRAR <ID>` | Elimina del AS608 el slot indicado. |
| `TOQUE` | Simula/publica `tocado:true`. La lectura física puede actualizar el estado inmediatamente después. |
| `LIBRE` | Simula/publica `tocado:false`. La lectura física puede actualizar el estado inmediatamente después. |
| `ESTADO` | Imprime estado de Wi-Fi, MQTT, AS608, plantillas, última huella/comando y memoria libre. |

## Pantalla OLED y telemetría

La OLED muestra el ID del ESP32, el estado MQTT y uno de los estados de acceso (`VALIDANDO HORARIO`, `FALTA`, el ID de huella o el estado general). También muestra la distancia leída por el VL53L0X y el nivel actual del GPIO 18.

La lectura táctil se promedia con tres lecturas en cada ciclo y se compara con el umbral calibrado. El estado se publica solo cuando cambia. Serial informa el estado táctil cada segundo, y MQTT publica un heartbeat cada cinco segundos.

**La distancia no participa actualmente en la autorización ni en la apertura.** Aunque existe la constante `DISTANCIA_ACTIVACION_MM`, no se usa en las condiciones del programa; el VL53L0X actualmente sirve para mostrar distancia.

## Reconexión y fallos

- Si MQTT no está conectado, el ciclo intenta restablecer Wi-Fi/MQTT. Mientras no haya conexión, cancela la autorización, deja GPIO 18 en `LOW`, actualiza la pantalla y vuelve a intentar.
- Si falla la inicialización de la OLED o del VL53L0X, el programa continúa sin esa función.
- Si falla el AS608, no puede reconocer ni enrolar huellas; el resto del programa puede continuar.
- Si falla el broker, la cerradura permanece apagada.
- Una respuesta heredada `ALTO` o `FALTA` se ignora. Para abrir se exige `ACCESO:ALTO` mientras haya una solicitud de horario pendiente.

## Bibliotecas

El sketch depende de las bibliotecas Arduino `WiFi`, `PubSubClient`, `Adafruit Fingerprint Sensor Library`, `Wire`, `Adafruit VL53L0X`, `Adafruit GFX Library` y `Adafruit SSD1306`.

## Notas para futuras modificaciones

- Mantener sincronizados `ESP_ID` y los sufijos de los tópicos usados por el backend.
- Si se cambia el GPIO 18 o su polaridad, revisar `PIN_RELE`, `RELE_APAGADO`, `RELE_ENCENDIDO` y todos los caminos de seguridad.
- Para cambiar cuánto tiempo permanece abierta la puerta, revisar `DURACION_APERTURA_MS`; para los límites de espera, `TIEMPO_RESPUESTA_API_MS` y `TIEMPO_RESPUESTA_REGISTRO_MS`.
- No usar el nombre de una función como garantía de que publica a MQTT: `publicarLecturaHuella` y `publicarAlertaRegistro` actualmente solo escriben en Serial.
- Al cambiar la estructura JSON, actualizar tanto este firmware como el consumidor MQTT del backend.
