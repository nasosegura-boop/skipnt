#include <WiFi.h>
#include <PubSubClient.h>

const char* SSID = "INFINITUMD629";
const char* WIFI_PASS = "DNKNC6fEjR";
const char* BROKER = "192.168.1.77";        // IPv4 de tu PC (ipconfig)
const char* MQTT_PASS = "holaQAse1234";  // Mqtt:Password de tu API
const int ESP_ID = 3;

WiFiClient wifi;
PubSubClient mqtt(wifi);
bool tocadoAntes = false;
unsigned long ultimoBeat = 0;

void setup() {
  Serial.begin(115200);
  pinMode(2, OUTPUT);
  WiFi.begin(SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  Serial.println("WiFi conectado");
  mqtt.setServer(BROKER, 1883);
}

void loop() {
  if (!mqtt.connected()) {
    String id = "esp-" + String(ESP_ID);
    if (mqtt.connect(id.c_str(), id.c_str(), MQTT_PASS)) {
      Serial.println("MQTT conectado");
    } else {
      Serial.println("Fallo MQTT: " + String(mqtt.state()));
      delay(2000);
      return;
    }
  }
  mqtt.loop();

  int valor = touchRead(4);
  bool tocado = valor < 50;
  if (tocado != tocadoAntes) {
    tocadoAntes = tocado;
    digitalWrite(2, tocado);
    String topic = "skipnt/touch/" + String(ESP_ID);
    String json = "{\"tocado\":" + String(tocado ? "true" : "false") + "}";
    mqtt.publish(topic.c_str(), json.c_str());
    Serial.println(json);
  }

  if (millis() - ultimoBeat >= 5000) {
    ultimoBeat = millis();
    String topic = "skipnt/heartbeat/" + String(ESP_ID);
    mqtt.publish(topic.c_str(), "ok");
  }
  delay(50);
}