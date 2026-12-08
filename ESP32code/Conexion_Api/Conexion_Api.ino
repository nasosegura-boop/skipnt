#include <WiFi.h>
#include <PubSubClient.h>
#include <Adafruit_Fingerprint.h>
#include <Wire.h>
#include <Adafruit_VL53L0X.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
#define OLED_ADDRESS 0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
Adafruit_VL53L0X lox = Adafruit_VL53L0X();

// --- CONFIGURACIÓN DE RED Y MQTT ---
const char* SSID = "L55";
const char* WIFI_PASS = "venado91##";
const char* BROKER = "192.168.0.76";
const int MQTT_PORT = 1883;
const char* MQTT_PASS = "holaQAse1234";

const int ESP_ID = 3;
const int PIN_TOUCH = 4;
const int PIN_RELE = 18;
const int PIN_SDA = 21;
const int PIN_SCL = 22;
const int DISTANCIA_ACTIVACION_MM = 50;
const int RELE_APAGADO = LOW;
const int RELE_ENCENDIDO = HIGH;
const unsigned long DURACION_APERTURA_MS = 3000;
const unsigned long TIEMPO_RESPUESTA_API_MS = 5000;
const unsigned long TIEMPO_RESPUESTA_REGISTRO_MS = 30000;

// --- CONFIGURACIÓN DEL SENSOR AS608 (UART2 -> GPIO 16 RX2, GPIO 17 TX2) ---
#define AS608_RX 16
#define AS608_TX 17
HardwareSerial mySerial(2);
Adafruit_Fingerprint finger = Adafruit_Fingerprint(&mySerial);

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long ultimoBeat = 0;
unsigned long ultimoTouch = 0;
unsigned long ultimoScanHuella = 0;
unsigned long ultimoReporteSinHuella = 0;
unsigned long releHasta = 0;
unsigned long solicitudHorarioDesde = 0;

bool tocadoAntes = false;
bool as608Listo = false;
bool modoRegistroActivo = false;
bool enrolamientoPendiente = false;
bool esperandoConfirmacionEnrolamiento = false;
bool oledListo = false;
bool vl53Listo = false;
bool esperandoHorario = false;
bool faltaHorario = false;
bool accesoAutorizado = false;
int ultimoIdHuella = -1;
int numControlEnrolamientoPendiente = 0;
int numControlConfirmacionEnrolamiento = 0;
int slotConfirmacionEnrolamiento = -1;
unsigned long inicioConfirmacionEnrolamiento = 0;
String ultimoComando = "NINGUNO";
String estadoAcceso = "ACERQUE HUELLA";
int umbralTouch = 20;
bool releActivoAntes = false;

void publicarEstadoRele(bool activo) {
  const String topic = "skipnt/cerradura/" + String(ESP_ID);
  const String json = "{\"pin\":18,\"estado\":\"" +
                      String(activo ? "HIGH" : "LOW") + "\"}";
  const bool publicado = mqtt.publish(topic.c_str(), json.c_str());
  Serial.printf("[RELE %s] GPIO18=%s\n",
                publicado ? "PUB" : "ERR", activo ? "HIGH" : "LOW");
}

void publicarSolicitudAcceso() {
  const String topic = "skipnt/acceso/" + String(ESP_ID);
  const bool publicado = mqtt.publish(topic.c_str(), "AS608");
  if (publicado) {
    esperandoHorario = true;
    faltaHorario = false;
    accesoAutorizado = false;
    solicitudHorarioDesde = millis();
    estadoAcceso = "VALIDANDO HORARIO";
    digitalWrite(PIN_RELE, RELE_APAGADO);
    Serial.printf("[ACCESO OK] Solicitud de horario enviada: %s\n", topic.c_str());
  } else {
    esperandoHorario = false;
    accesoAutorizado = false;
    estadoAcceso = "ERROR MQTT";
    digitalWrite(PIN_RELE, RELE_APAGADO);
    Serial.println("[ACCESO ERR] No se pudo enviar la solicitud al API.");
  }
}

void publicarSolicitudAsistencia(uint16_t huellaId) {
  const String huellaDact = String(ESP_ID) + ":" + String(huellaId);
  const String topic = "skipnt/asistencia/" + String(ESP_ID);
  const String json = "{\"espID\":" + String(ESP_ID) +
                      ",\"huellaDact\":\"" + huellaDact + "\"}";
  if (mqtt.publish(topic.c_str(), json.c_str())) {
    Serial.printf("[ASISTENCIA] Huella %s enviada para validar horario y registrar.\n",
                  huellaDact.c_str());
  } else {
    Serial.printf("[ASISTENCIA ERR] No se pudo enviar la huella %s a la API.\n",
                  huellaDact.c_str());
  }
}

void publicarEstadoTouch(bool tocado) {
  String topic = "skipnt/touch/" + String(ESP_ID);
  String json = "{\"tocado\":" + String(tocado ? "true" : "false") + "}";
  bool ok = mqtt.publish(topic.c_str(), json.c_str());
  Serial.printf("[PUB %s] %s -> %s\n", ok ? "OK" : "ERR", topic.c_str(), json.c_str());
}

void publicarLecturaHuella(int id, int confianza, bool encontrada) {
  Serial.printf("[HUELLA] encontrada=%s | id=%d | confianza=%d\n",
                encontrada ? "SI" : "NO", id, confianza);
}

void publicarAlertaRegistro(const char* evento, int id, const char* detalle) {
  Serial.printf("[REGISTRO] %s | ID=%d | %s\n", evento, id, detalle);
}

bool leerCampoEnteroJson(const String& json, const char* nombre, int& valor) {
  const String llave = "\"" + String(nombre) + "\"";
  int inicio = json.indexOf(llave);
  if (inicio < 0) return false;
  inicio = json.indexOf(':', inicio + llave.length());
  if (inicio < 0) return false;
  inicio++;
  while (inicio < json.length() && isspace(json.charAt(inicio))) inicio++;

  const int inicioNumero = inicio;
  while (inicio < json.length() && json.charAt(inicio) >= '0' && json.charAt(inicio) <= '9') inicio++;
  if (inicio == inicioNumero) return false;

  valor = json.substring(inicioNumero, inicio).toInt();
  return true;
}

bool leerCampoTextoJson(const String& json, const char* nombre, String& valor) {
  const String llave = "\"" + String(nombre) + "\"";
  int inicio = json.indexOf(llave);
  if (inicio < 0) return false;
  inicio = json.indexOf(':', inicio + llave.length());
  if (inicio < 0) return false;
  inicio = json.indexOf('"', inicio + 1);
  if (inicio < 0) return false;
  const int fin = json.indexOf('"', inicio + 1);
  if (fin < 0) return false;

  valor = json.substring(inicio + 1, fin);
  return true;
}

bool leerCampoBooleanoJson(const String& json, const char* nombre, bool& valor) {
  const String llave = "\"" + String(nombre) + "\"";
  int inicio = json.indexOf(llave);
  if (inicio < 0) return false;
  inicio = json.indexOf(':', inicio + llave.length());
  if (inicio < 0) return false;
  inicio++;
  while (inicio < json.length() && isspace(json.charAt(inicio))) inicio++;

  if (json.substring(inicio).startsWith("true")) {
    valor = true;
    return true;
  }
  if (json.substring(inicio).startsWith("false")) {
    valor = false;
    return true;
  }
  return false;
}

void procesarRespuestaEnrolamiento(const String& payload) {
  if (!esperandoConfirmacionEnrolamiento) return;

  int numControl = 0;
  String huellaDact;
  String mensaje;
  bool ok = false;
  const String identificadorEsperado =
      String(ESP_ID) + ":" + String(slotConfirmacionEnrolamiento);
  if (!leerCampoEnteroJson(payload, "numControl", numControl) ||
      !leerCampoTextoJson(payload, "huellaDact", huellaDact) ||
      !leerCampoBooleanoJson(payload, "ok", ok) ||
      numControl != numControlConfirmacionEnrolamiento ||
      huellaDact != identificadorEsperado) {
    return;
  }

  leerCampoTextoJson(payload, "mensaje", mensaje);
  esperandoConfirmacionEnrolamiento = false;
  if (ok) {
    estadoAcceso = "ACERQUE HUELLA";
    Serial.printf("[REGISTRO OK] Control %d, slot %s confirmado en la base de datos.\n",
                  numControl, huellaDact.c_str());
    return;
  }

  const uint8_t borrado = finger.deleteModel(slotConfirmacionEnrolamiento);
  finger.getTemplateCount();
  if (borrado == FINGERPRINT_OK) {
    Serial.printf("[REGISTRO ERR] La API rechazo el slot %s (%s); se elimino del AS608.\n",
                  huellaDact.c_str(), mensaje.c_str());
  } else {
    Serial.printf("[REGISTRO ERR] La API rechazo el slot %s (%s) y no se pudo revertir (codigo=%d).\n",
                  huellaDact.c_str(), mensaje.c_str(), borrado);
  }
  estadoAcceso = "ERROR REGISTRO";
}

void procesarRespuestaAsistencia(const String& payload) {
  bool ok = false;
  String mensaje;
  if (!leerCampoBooleanoJson(payload, "ok", ok)) return;
  if (!leerCampoTextoJson(payload, "mensaje", mensaje)) {
    mensaje = "Respuesta de asistencia sin detalle.";
  }
  Serial.printf("[ASISTENCIA API %s] %s\n", ok ? "OK" : "ERR", mensaje.c_str());
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String cmd = "";
  for (unsigned int i = 0; i < length; i++) {
    cmd += (char)payload[i];
  }
  cmd.trim();
  ultimoComando = cmd;

  Serial.printf("\n[MQTT RECIBIDO] Topic: %s | Payload: %s\n", topic, cmd.c_str());
  const String topicNombre(topic);
  const String topicRespuesta = "skipnt/respuesta/" + String(ESP_ID);
  if (topicNombre == topicRespuesta) {
    String huellaDact;
    if (leerCampoTextoJson(cmd, "huellaDact", huellaDact)) {
      procesarRespuestaEnrolamiento(cmd);
    } else {
      procesarRespuestaAsistencia(cmd);
    }
    return;
  }

  String accion;
  if (leerCampoTextoJson(cmd, "accion", accion) && accion == "enrolar") {
    int numControl = 0;
    if (!leerCampoEnteroJson(cmd, "numControl", numControl) || numControl < 1) {
      Serial.println("[REGISTRO ERR] Solicitud MQTT sin numero de control valido.");
      return;
    }
    if (!as608Listo) {
      Serial.println("[REGISTRO ERR] Se solicito enrolamiento, pero el AS608 no esta listo.");
      publicarProgresoEnrolamiento(numControl, 0, "error", "El AS608 no esta listo para registrar.");
      return;
    }
    if (modoRegistroActivo || enrolamientoPendiente || esperandoConfirmacionEnrolamiento) {
      Serial.println("[REGISTRO ERR] Ya hay otro enrolamiento en curso; solicitud ignorada.");
      publicarProgresoEnrolamiento(numControl, 0, "error", "Ya hay otro enrolamiento en curso.");
      return;
    }

    numControlEnrolamientoPendiente = numControl;
    enrolamientoPendiente = true;
    Serial.printf("[REGISTRO MQTT] Iniciando enrolamiento para el alumno/docente %d.\n", numControl);
    return;
  }

  if (cmd == "ACCESO:ALTO" && esperandoHorario) {
    Serial.println("-> Backend/BD respondio: ALTO (autorizado)");
    esperandoHorario = false;
    faltaHorario = false;
    accesoAutorizado = true;
    releHasta = millis() + DURACION_APERTURA_MS;
    estadoAcceso = "ACCESO AUTORIZADO";
  } else if (cmd == "ACCESO:FALTA" && esperandoHorario) {
    Serial.println("-> Backend/BD respondio: FALTA (sin horario / registro)");
    esperandoHorario = false;
    faltaHorario = true;
    accesoAutorizado = false;
    estadoAcceso = "FALTA";
    digitalWrite(PIN_RELE, RELE_APAGADO);
  } else if (cmd == "ALTO") {
    Serial.println("-> Respuesta de horario heredada ignorada; requiere huella reconocida.");
  } else if (cmd == "FALTA") {
    Serial.println("-> Respuesta tactil heredada ignorada; requiere huella reconocida.");
  }
}

void actualizarOLED(int distanciaMm, bool mqttConectado, bool releActivo) {
  if (!oledListo) return;

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.printf("ESP-%d", ESP_ID);
  display.setCursor(76, 0);
  display.print(mqttConectado ? "MQTT: OK" : "MQTT: ERR");
  display.drawLine(0, 10, SCREEN_WIDTH, 10, SSD1306_WHITE);

  display.setCursor(0, 14);
  if (esperandoHorario) {
    display.print("VALIDANDO HORARIO");
  } else if (faltaHorario) {
    display.print("FALTA");
    display.setCursor(0, 29);
    display.print("PUERTA CERRADA");
  } else if (ultimoIdHuella > 0) {
    display.printf("HUELLA ID: %d", ultimoIdHuella);
  } else {
    display.print(estadoAcceso);
  }

  if (!faltaHorario) {
    display.setCursor(0, 29);
    if (distanciaMm >= 0) {
      display.printf("DISTANCIA: %d mm", distanciaMm);
    } else {
      display.print(vl53Listo ? "DISTANCIA: --" : "VL53L0X NO DISP.");
    }
  }

  display.drawLine(0, 43, SCREEN_WIDTH, 43, SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 53);
  display.print("GPIO18:");
  display.setTextSize(2);
  display.setCursor(55, 48);
  display.print(releActivo ? "HIGH" : "LOW");
  display.display();
}

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Conectando a WiFi ");
  Serial.print(SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(SSID, WIFI_PASS);

  unsigned long inicio = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 15000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi OK | IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.printf("WiFi FALLO (status=%d)\n", WiFi.status());
  }
}

bool asegurarMQTT() {
  if (mqtt.connected()) return true;

  digitalWrite(PIN_RELE, RELE_APAGADO);
  accesoAutorizado = false;
  esperandoHorario = false;
  releHasta = 0;
  releActivoAntes = false;

  if (WiFi.status() != WL_CONNECTED) {
    conectarWiFi();
  }
  if (WiFi.status() != WL_CONNECTED) return false;

  String clientId = "esp-" + String(ESP_ID);
  String topicComando = "skipnt/comando/" + String(ESP_ID);
  String topicRespuesta = "skipnt/respuesta/" + String(ESP_ID);

  Serial.printf("Conectando a MQTT %s:%d como %s... ", BROKER, MQTT_PORT, clientId.c_str());
  if (mqtt.connect(clientId.c_str(), clientId.c_str(), MQTT_PASS)) {
    Serial.println("CONECTADO");
    tocadoAntes = false;
    ultimoIdHuella = -1;
    esperandoHorario = false;
    accesoAutorizado = false;
    faltaHorario = false;
    digitalWrite(PIN_RELE, RELE_APAGADO);
    if (mqtt.subscribe(topicComando.c_str())) {
      Serial.println("Suscrito a: " + topicComando);
      if (!mqtt.subscribe(topicRespuesta.c_str())) {
        Serial.println("ERROR al suscribirse a " + topicRespuesta);
        mqtt.disconnect();
        return false;
      }
      Serial.println("Suscrito a: " + topicRespuesta);
      publicarEstadoRele(false);
      return true;
    } else {
      Serial.println("ERROR al suscribirse a " + topicComando);
      mqtt.disconnect();
      return false;
    }
  } else {
    Serial.printf("FALLO (state=%d)\n", mqtt.state());
    return false;
  }
}

bool inicializarAS608() {
  mySerial.begin(57600, SERIAL_8N1, AS608_RX, AS608_TX);
  delay(200);
  finger.begin(57600);

  if (finger.verifyPassword()) {
    const uint8_t parametros = finger.getParameters();
    if (parametros != FINGERPRINT_OK) {
      Serial.println("[ALERTA] No se pudieron consultar parametros; se usara la capacidad predeterminada.");
    }
    finger.getTemplateCount();
    Serial.printf("AS608 OK | Huellas guardadas: %d | Capacidad: %d\n",
                  finger.templateCount, finger.capacity);
    return true;
  } else {
    Serial.println("ERROR: No se detecto el AS608. Revisa 3V3, GND, RX2(16) y TX2(17).");
    return false;
  }
}

// Revisa si esa huella ya existe en el sensor; devuelve su ID o -1 si no existe
int buscarHuellaExistente(int &confianzaOut) {
  uint8_t p = finger.image2Tz();
  if (p != FINGERPRINT_OK) return -1;

  p = finger.fingerFastSearch();
  if (p == FINGERPRINT_OK) {
    confianzaOut = finger.confidence;
    return finger.fingerID;
  }
  return -1;
}

int buscarIDDisponible() {
  for (uint16_t id = 1; id <= finger.capacity && id <= 127; id++) {
    const uint8_t resultado = finger.loadModel(id);
    if (resultado == FINGERPRINT_OK) continue;
    if (resultado == FINGERPRINT_BADLOCATION ||
        resultado == FINGERPRINT_NOTFOUND ||
        resultado == FINGERPRINT_DBRANGEFAIL) return static_cast<int>(id);

    Serial.printf("[REGISTRO ERR] No se pudo consultar el slot #%u (codigo=%d).\n", id, resultado);
    return -1;
  }
  return -1;
}

void publicarProgresoEnrolamiento(int numControl, int paso, const char* estado, const char* mensaje) {
  if (paso > 0) {
    Serial.printf("[PASO %d/3] %s\n", paso, mensaje);
  } else {
    Serial.printf("[ENROLAMIENTO] %s\n", mensaje);
  }

  if (numControl < 1) return;
  const String topic = "skipnt/enrolamiento/" + String(ESP_ID);
  const String json = "{\"numControl\":" + String(numControl) +
                      ",\"paso\":" + String(paso) +
                      ",\"total\":3,\"estado\":\"" + estado +
                      "\",\"mensaje\":\"" + mensaje + "\"}";
  if (!mqtt.publish(topic.c_str(), json.c_str())) {
    Serial.println("[REGISTRO ERR] No se pudo enviar el progreso en vivo a la API.");
  }
}

bool eliminarModeloTemporal(uint8_t id) {
  const uint8_t borrado = finger.deleteModel(id);
  finger.getTemplateCount();
  if (borrado != FINGERPRINT_OK) {
    Serial.printf("[REGISTRO ERR] No se pudo eliminar el modelo temporal #%u (codigo=%d).\n", id, borrado);
    return false;
  }
  return true;
}

bool registrarHuellaEnID(uint8_t id, int numControl) {
  if (!as608Listo) {
    Serial.println("[ALERTA] El AS608 no esta listo para registrar.");
    publicarProgresoEnrolamiento(numControl, 0, "error", "El AS608 no esta listo para registrar.");
    return false;
  }
  if (id < 1 || id > 127 || id > finger.capacity) {
    const int capacidadMaxima = finger.capacity < 127 ? finger.capacity : 127;
    Serial.printf("[ALERTA] El ID debe estar entre 1 y %d. Ejemplo: ENROLAR 1\n",
                  capacidadMaxima);
    publicarProgresoEnrolamiento(numControl, 0, "error", "El slot solicitado no es valido.");
    return false;
  }

  modoRegistroActivo = true;
  Serial.printf("\n=== INICIANDO REGISTRO DE HUELLA EN ID #%u ===\n", id);

  // Paso 1: Primera captura
  publicarProgresoEnrolamiento(numControl, 1, "capturando", "Coloca el dedo para la pasada 1/3.");
  int p = -1;
  unsigned long tInicio = millis();
  while (p != FINGERPRINT_OK) {
    if (millis() - tInicio > 15000) {
      Serial.println("[ALERTA] Tiempo agotado esperando la primera huella.");
      publicarProgresoEnrolamiento(numControl, 1, "error", "Tiempo agotado esperando la primera pasada.");
      modoRegistroActivo = false;
      return false;
    }
    p = finger.getImage();
    if (p == FINGERPRINT_NOFINGER) {
      if (mqtt.connected()) mqtt.loop();
      delay(100);
    } else if (p == FINGERPRINT_PACKETRECIEVEERR) {
      Serial.println("[ALERTA] Error de comunicacion al leer la huella.");
    } else if (p == FINGERPRINT_IMAGEFAIL) {
      Serial.println("[ALERTA] Error al capturar imagen de huella.");
    }
  }

  p = finger.image2Tz(1);
  if (p != FINGERPRINT_OK) {
    Serial.println("[ALERTA] No se pudo procesar la primera huella. Intenta de nuevo.");
    publicarProgresoEnrolamiento(numControl, 1, "error", "No se pudo procesar la primera pasada.");
    modoRegistroActivo = false;
    return false;
  }

  // Verificar si esa misma huella ya está registrada con otro ID
  uint8_t check = finger.fingerFastSearch();
  if (check == FINGERPRINT_OK) {
    Serial.printf("[ALERTA] HUELLA YA REGISTRADA previamente en el ID #%d (confianza: %d)!\n",
                  finger.fingerID, finger.confidence);
    publicarAlertaRegistro("HUELLA_YA_EXISTE", finger.fingerID, "Huella ya registrada previamente");
    publicarProgresoEnrolamiento(numControl, 1, "error", "La huella ya esta registrada.");
    modoRegistroActivo = false;
    return false;
  }

  publicarProgresoEnrolamiento(numControl, 1, "retirar", "Retira el dedo del sensor.");
  delay(1500);
  tInicio = millis();
  while (finger.getImage() != FINGERPRINT_NOFINGER) {
    if (millis() - tInicio > 15000) {
      publicarProgresoEnrolamiento(numControl, 1, "error", "Retira el dedo para continuar.");
      modoRegistroActivo = false;
      return false;
    }
    if (mqtt.connected()) mqtt.loop();
    delay(100);
  }

  // Paso 2: Segunda captura para confirmar
  publicarProgresoEnrolamiento(numControl, 2, "capturando", "Coloca el mismo dedo para la pasada 2/3.");
  p = -1;
  tInicio = millis();
  while (p != FINGERPRINT_OK) {
    if (millis() - tInicio > 15000) {
      Serial.println("[ALERTA] Tiempo agotado esperando la segunda confirmacion.");
      publicarProgresoEnrolamiento(numControl, 2, "error", "Tiempo agotado esperando la segunda pasada.");
      modoRegistroActivo = false;
      return false;
    }
    p = finger.getImage();
    if (p == FINGERPRINT_NOFINGER) {
      if (mqtt.connected()) mqtt.loop();
      delay(100);
    }
  }

  p = finger.image2Tz(2);
  if (p != FINGERPRINT_OK) {
    Serial.println("[ALERTA] No se pudo procesar la segunda huella.");
    publicarProgresoEnrolamiento(numControl, 2, "error", "No se pudo procesar la segunda pasada.");
    modoRegistroActivo = false;
    return false;
  }

  publicarProgresoEnrolamiento(numControl, 2, "retirar", "Retira el dedo del sensor.");
  delay(1500);
  tInicio = millis();
  while (finger.getImage() != FINGERPRINT_NOFINGER) {
    if (millis() - tInicio > 15000) {
      publicarProgresoEnrolamiento(numControl, 2, "error", "Retira el dedo para continuar.");
      modoRegistroActivo = false;
      return false;
    }
    if (mqtt.connected()) mqtt.loop();
    delay(100);
  }

  // Crear modelo y guardar en memoria del AS608
  p = finger.createModel();
  if (p != FINGERPRINT_OK) {
    Serial.println("[ALERTA] Las dos lecturas no coincidieron. Repite ENROLAR.");
    publicarProgresoEnrolamiento(numControl, 2, "error", "Las dos primeras pasadas no coincidieron.");
    modoRegistroActivo = false;
    return false;
  }

  p = finger.storeModel(id);
  if (p != FINGERPRINT_OK) {
    Serial.printf("[ALERTA] Error al guardar la huella en el ID #%u (codigo=%d).\n", id, p);
    publicarProgresoEnrolamiento(numControl, 2, "error", "No se pudo guardar el modelo en el sensor.");
    modoRegistroActivo = false;
    return false;
  }

  publicarProgresoEnrolamiento(numControl, 3, "capturando", "Coloca el mismo dedo para la pasada 3/3.");
  p = -1;
  tInicio = millis();
  while (p != FINGERPRINT_OK) {
    if (millis() - tInicio > 15000) {
      Serial.println("[ALERTA] Tiempo agotado esperando la tercera huella.");
      const bool eliminado = eliminarModeloTemporal(id);
      publicarProgresoEnrolamiento(
          numControl,
          3,
          "error",
          eliminado ? "Tiempo agotado esperando la tercera pasada." : "Tiempo agotado y no se pudo eliminar el modelo temporal.");
      modoRegistroActivo = false;
      return false;
    }
    p = finger.getImage();
    if (p == FINGERPRINT_NOFINGER) {
      if (mqtt.connected()) mqtt.loop();
      delay(100);
    } else if (p == FINGERPRINT_PACKETRECIEVEERR || p == FINGERPRINT_IMAGEFAIL) {
      delay(100);
    }
  }

  p = finger.image2Tz(1);
  const bool coincide = p == FINGERPRINT_OK &&
                        finger.fingerFastSearch() == FINGERPRINT_OK &&
                        finger.fingerID == id;
  if (!coincide) {
    const bool eliminado = eliminarModeloTemporal(id);
    publicarProgresoEnrolamiento(
        numControl,
        3,
        "error",
        eliminado ? "La tercera pasada no coincide con las anteriores." : "La pasada no coincide y no se pudo eliminar el modelo temporal.");
    modoRegistroActivo = false;
    return false;
  }

  finger.getTemplateCount();
  Serial.printf("\n>>> [ALERTA] HUELLA VALIDADA EN 3 PASADAS en el ID #%u! (Total guardadas: %d) <<<\n\n",
                id, finger.templateCount);
  publicarAlertaRegistro("HUELLA_REGISTRADA", id, "Huella validada en tres pasadas");
  publicarProgresoEnrolamiento(numControl, 3, "verificando", "Tercera pasada validada. Enviando a la API.");
  ultimoIdHuella = -1;
  modoRegistroActivo = false;
  return true;
}

void procesarEnrolamientoPendiente() {
  if (!enrolamientoPendiente) return;

  const int numControl = numControlEnrolamientoPendiente;
  enrolamientoPendiente = false;
  numControlEnrolamientoPendiente = 0;

  if (!as608Listo || esperandoConfirmacionEnrolamiento) {
    Serial.println("[REGISTRO ERR] El sensor no esta disponible para iniciar otro enrolamiento.");
    publicarProgresoEnrolamiento(numControl, 0, "error", "El sensor no esta disponible para enrolar.");
    return;
  }

  accesoAutorizado = false;
  esperandoHorario = false;
  releHasta = 0;
  digitalWrite(PIN_RELE, RELE_APAGADO);
  if (releActivoAntes) {
    releActivoAntes = false;
    publicarEstadoRele(false);
  }
  estadoAcceso = "REGISTRANDO HUELLA";

  const int id = buscarIDDisponible();
  if (id < 1) {
    estadoAcceso = "ERROR REGISTRO";
    Serial.println("[REGISTRO ERR] No se encontro un slot libre en el AS608.");
    publicarProgresoEnrolamiento(numControl, 0, "error", "No hay slots libres en el sensor.");
    return;
  }

  if (!registrarHuellaEnID(static_cast<uint8_t>(id), numControl)) {
    estadoAcceso = "ERROR REGISTRO";
    return;
  }

  const String huellaDact = String(ESP_ID) + ":" + String(id);
  const String topic = "skipnt/huella/" + String(ESP_ID);
  const String json = "{\"numControl\":" + String(numControl) +
                      ",\"huellaDact\":\"" + huellaDact + "\"}";
  if (!mqtt.publish(topic.c_str(), json.c_str())) {
    const uint8_t borrado = finger.deleteModel(id);
    finger.getTemplateCount();
    estadoAcceso = "ERROR REGISTRO";
    publicarProgresoEnrolamiento(numControl, 3, "error", "No se pudo enviar la huella a la API.");
    Serial.printf("[REGISTRO ERR] No se pudo enviar %s a la API; rollback %s.\n",
                  huellaDact.c_str(),
                  borrado == FINGERPRINT_OK ? "correcto" : "fallido");
    return;
  }

  numControlConfirmacionEnrolamiento = numControl;
  slotConfirmacionEnrolamiento = id;
  inicioConfirmacionEnrolamiento = millis();
  esperandoConfirmacionEnrolamiento = true;
  Serial.printf("[REGISTRO MQTT] Slot %s enviado a la API; esperando confirmacion de SQL.\n",
                huellaDact.c_str());
}

void borrarHuellaID(uint8_t id) {
  if (!as608Listo || id < 1 || id > 127 || id > finger.capacity) {
    const int capacidadMaxima = finger.capacity < 127 ? finger.capacity : 127;
    Serial.printf("[ALERTA] ID invalido para borrar (usa 1..%d).\n", capacidadMaxima);
    return;
  }
  uint8_t p = finger.deleteModel(id);
  if (p == FINGERPRINT_OK) {
    Serial.printf("[ALERTA] Huella del ID #%u borrada correctamente.\n", id);
    publicarAlertaRegistro("HUELLA_BORRADA", id, "Huella eliminada del AS608");
  } else {
    Serial.printf("[ALERTA] No se pudo borrar el ID #%u (codigo=%d).\n", id, p);
  }
}

void revisarHuellaAS608() {
  if (!as608Listo || modoRegistroActivo) return;

  uint8_t p = finger.getImage();
  if (p == FINGERPRINT_NOFINGER) {
    ultimoIdHuella = -1;
    return;
  }
  if (p != FINGERPRINT_OK) {
    return;
  }

  p = finger.image2Tz();
  if (p != FINGERPRINT_OK) {
    Serial.println("[ALERTA] No se pudo convertir la imagen de huella.");
    return;
  }

  p = finger.fingerSearch();
  if (p == FINGERPRINT_OK) {
    if (finger.fingerID != ultimoIdHuella) {
      ultimoIdHuella = finger.fingerID;
      Serial.printf("\n>>> [ALERTA] HUELLA ENCONTRADA -> ID: #%d | Confianza: %d <<<\n",
                    finger.fingerID,
                    finger.confidence);
      publicarLecturaHuella(finger.fingerID, finger.confidence, true);
      publicarSolicitudAsistencia(finger.fingerID);
      publicarSolicitudAcceso();
    }
  } else if (p == FINGERPRINT_NOTFOUND) {
    if (millis() - ultimoReporteSinHuella >= 2000) {
      ultimoReporteSinHuella = millis();
      Serial.println("[ALERTA] Huella NO registrada (desconocida).");
      publicarLecturaHuella(-1, 0, false);
      ultimoIdHuella = -1;
    }
  }
}

void leerComandosSerial() {
  if (!Serial.available()) return;
  String entrada = Serial.readStringUntil('\n');
  entrada.trim();
  String upper = entrada;
  upper.toUpperCase();

  if (upper.startsWith("ENROLAR")) {
    int espacio = entrada.indexOf(' ');
    int id = (espacio > 0) ? entrada.substring(espacio + 1).toInt() : 1;
    registrarHuellaEnID((uint8_t)id, 0);
  } else if (upper.startsWith("BORRAR")) {
    int espacio = entrada.indexOf(' ');
    int id = (espacio > 0) ? entrada.substring(espacio + 1).toInt() : 0;
    borrarHuellaID((uint8_t)id);
  } else if (upper == "TOQUE") {
    tocadoAntes = true;
    publicarEstadoTouch(true);
  } else if (upper == "LIBRE") {
    tocadoAntes = false;
    publicarEstadoTouch(false);
  } else if (upper == "ESTADO") {
    finger.getTemplateCount();
    Serial.printf("[ESTADO] WiFi=%d | MQTT=%d | AS608=%s | Guardadas=%d | UltId=%d | UltCmd=%s | FreeHeap=%u\n",
                  WiFi.status(),
                  mqtt.connected(),
                  as608Listo ? "OK" : "ERR",
                  finger.templateCount,
                  ultimoIdHuella,
                  ultimoComando.c_str(),
                  ESP.getFreeHeap());
  }
}

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n=== ACCESO AS608 + OLED + RELE GPIO18 + MQTT ===");
  Serial.println("Comandos Serial: ENROLAR <ID> | BORRAR <ID> | TOQUE | LIBRE | ESTADO");

  pinMode(PIN_RELE, OUTPUT);
  digitalWrite(PIN_RELE, RELE_APAGADO);
  Wire.begin(PIN_SDA, PIN_SCL);

  oledListo = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS);
  if (oledListo) {
    display.clearDisplay();
    display.setTextColor(SSD1306_WHITE);
    display.setTextSize(1);
    display.setCursor(0, 20);
    display.println("Iniciando sensores...");
    display.display();
  } else {
    Serial.println("ERROR: OLED no detectada en 0x3C (SDA 21, SCL 22).");
  }

  vl53Listo = lox.begin();
  if (!vl53Listo) {
    Serial.println("AVISO: VL53L0X no detectado; continua el acceso por huella.");
  }

  as608Listo = inicializarAS608();

  mqtt.setServer(BROKER, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);

  conectarWiFi();
  asegurarMQTT();

  // Calibración en reposo del GPIO 4 (no tocar durante el arranque)
  long sumaTouch = 0;
  for (int i = 0; i < 15; i++) {
    sumaTouch += touchRead(PIN_TOUCH);
    delay(20);
  }
  int reposoTouch = sumaTouch / 15;
  umbralTouch = reposoTouch * 0.65;
  Serial.printf("Touch calibrado -> Reposo: %d | Umbral: %d\n", reposoTouch, umbralTouch);
  actualizarOLED(-1, mqtt.connected(), false);
}

void loop() {
  leerComandosSerial();

  bool mqttOk = asegurarMQTT();
  if (!mqttOk) {
    accesoAutorizado = false;
    esperandoHorario = false;
    digitalWrite(PIN_RELE, RELE_APAGADO);
    releActivoAntes = false;
    estadoAcceso = "SIN CONEXION";
    actualizarOLED(-1, false, false);
    delay(50);
    return;
  }

  mqtt.loop();
  procesarEnrolamientoPendiente();

  if (esperandoConfirmacionEnrolamiento &&
      millis() - inicioConfirmacionEnrolamiento >= TIEMPO_RESPUESTA_REGISTRO_MS) {
    esperandoConfirmacionEnrolamiento = false;
    estadoAcceso = "SIN CONFIRMACION API";
    publicarProgresoEnrolamiento(
        numControlConfirmacionEnrolamiento,
        3,
        "error",
        "No se recibio confirmacion de la API. Verifica la conexion.");
    Serial.printf("[REGISTRO WARN] Sin respuesta de SQL para control %d, slot %d; verifica la API.\n",
                  numControlConfirmacionEnrolamiento, slotConfirmacionEnrolamiento);
  }

  int distanciaActual = -1;
  if (vl53Listo) {
    VL53L0X_RangingMeasurementData_t medida;
    lox.rangingTest(&medida, false);
    if (medida.RangeStatus != 4 &&
        medida.RangeMilliMeter > 0 &&
        medida.RangeMilliMeter < 2000) {
      distanciaActual = medida.RangeMilliMeter;
    }
  }

  int lectura = (touchRead(PIN_TOUCH) + touchRead(PIN_TOUCH) + touchRead(PIN_TOUCH)) / 3;
  bool estaTocado = (lectura < umbralTouch);
  if (estaTocado != tocadoAntes) {
    tocadoAntes = estaTocado;
    publicarEstadoTouch(estaTocado);
  }

  if (millis() - ultimoScanHuella >= 250) {
    ultimoScanHuella = millis();
    revisarHuellaAS608();
  }

  if (esperandoHorario && millis() - solicitudHorarioDesde >= TIEMPO_RESPUESTA_API_MS) {
    esperandoHorario = false;
    estadoAcceso = "API SIN RESPUESTA";
    Serial.println("[ACCESO] Tiempo agotado esperando respuesta. GPIO18 permanece LOW.");
  }

  bool releActivo = accesoAutorizado &&
                    (static_cast<long>(releHasta - millis()) > 0);
  if (accesoAutorizado && !releActivo) {
    accesoAutorizado = false;
    estadoAcceso = "PUERTA CERRADA";
  }
  digitalWrite(PIN_RELE, releActivo ? RELE_ENCENDIDO : RELE_APAGADO);

  if (releActivo != releActivoAntes) {
    releActivoAntes = releActivo;
    publicarEstadoRele(releActivo);
  }

  actualizarOLED(distanciaActual, mqtt.connected(), releActivo);

  if (millis() - ultimoTouch >= 1000) {
    ultimoTouch = millis();
    Serial.printf("[TOUCH] val=%d (umbral=%d) | tocado=%s | GPIO18=%s\n",
                  lectura,
                  umbralTouch,
                  estaTocado ? "SI" : "NO",
                  releActivo ? "HIGH" : "LOW");
  }

  if (millis() - ultimoBeat >= 5000) {
    ultimoBeat = millis();
    String topicBeat = "skipnt/heartbeat/" + String(ESP_ID);
    bool ok = mqtt.publish(topicBeat.c_str(), "ok");
    Serial.printf("[HEARTBEAT %s] FreeHeap=%u bytes\n",
                  ok ? "OK" : "ERR",
                  ESP.getFreeHeap());
  }

  delay(50);
}