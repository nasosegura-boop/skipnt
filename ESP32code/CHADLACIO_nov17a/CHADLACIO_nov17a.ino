#include <Adafruit_Fingerprint.h>
#include <Adafruit_NeoPixel.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "Adafruit_VL53L0X.h"
#include <WiFi.h>
#include <Wire.h>
#include <Ticker.h>
#include <AsyncMqttClient.h>

//Configuración serial para el sensor AS608
#define TX_PIN 17
#define RX_PIN 18

//Pin touch sensor AS608
#define TOUCH_PIN 1

//sesnor infrarojo
#define SDA_PIN 5
#define SCL_PIN 6
#define XSHUT_PIN 16

Adafruit_VL53L0X lox = Adafruit_VL53L0X();

//Led esp32
#define LED_RGB_PIN 48
#define NUM_LEDS 1

#define SPID 2;

//timer relay
Ticker relayTimer;

//Sensor VL5 promedio

int suma = 0;

volatile bool relayFlag = false;
bool relayState = LOW;

HardwareSerial myserial(1);
Adafruit_Fingerprint finger(&myserial);

uint8_t id;

//MQTT WiFi wDTDudfy
//const char* ssid = "Megacable_2.4G_4C20";
const char* ssid = "Megacable_2.4G_22BE";
const char* contrasena = "AQuGEArL";

//Servidor Mqtt 192.168.1.6
const char* mqttServer = "192.168.56.1";
const int mqttPort = 1883;
AsyncMqttClient mqttClient;

//topics
const char* SensorTopic = "sensor/led";
const char* SensorHuella = "sensor/huella";
const char* skipntAsistencia = "skipnt/asistencia/3";

//Intervalos de tiempo para conexion MQTT y loop del led
unsigned long previousMillis = 0;
const unsigned long intervaloMQTT = 5000;
const unsigned long BipBoop = 500;

//bools de accion mqtt
bool enrollRequested = false;
bool verifyRequested = false;

//Bools para indicar con el led si esta correcto o no el mensaje, hace que parpadee
bool incorrecto = false;
bool prendidoApagado = false;

//led esp32
Adafruit_NeoPixel ledRGB(NUM_LEDS, LED_RGB_PIN, NEO_GRB + NEO_KHZ800);

//Pantalla SSD1306
#define AnchoPantalla 128
#define AltoPantalla 64
Adafruit_SSD1306 display(AnchoPantalla, AltoPantalla, &Wire, -1);

void timerCallback(){
  relayFlag = true;
}

//Conexion a un tema
void onMqttConnect(bool sessionPresent){
  Serial.println("Conectado al servidor Mqtt");
  mqttClient.subscribe(SensorTopic, 1);
  mqttClient.subscribe(SensorHuella, 1);
  mqttClient.subscribe(skipntAsistencia, 1);
}

void onMqttDisconnect(AsyncMqttClientDisconnectReason reason){
  Serial.println("Desconectado del servidor MQTT ");
  Serial.println((int)reason);
}

// Evento para manejar los mensajes recibidos
void onMqttMessage(char* topic, char* payload, AsyncMqttClientMessageProperties properties, size_t len, size_t index, size_t total) {
  Serial.print("Mensaje recibido en el tema: ");
  Serial.println(topic);
  
  // Convertir el payload en un String para compararlo fácilmente
  String message;
  for (size_t i = 0; i < len; i++) {
    message += (char)payload[i];
  }
  Serial.print("Contenido del mensaje: ");
  Serial.println(message);

  // Encender o apagar el LED según el mensaje recibido
  if (String(topic) == SensorHuella){
    if(message == "AÑADIR"){
      //Registro de huella
     enrollRequested = true;

    } else if(message == "VERIFICAR"){
      //Verificar huella registrada
      verifyRequested = true;
    }
  } 
}

//regresa el id de la huella registrada
uint8_t readnumber(void) {
  uint8_t num = 0;

  while (num == 0) {
    if (Serial.available()) {
      num = Serial.parseInt();
    }
    delay(10);
  }
  return num;
}

void setupWifi(){
  WiFi.begin(ssid, contrasena);
  while (WiFi.status() != WL_CONNECTED){
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConectado a wifi del cepe");
}

void setup() {
  //Setup serial
  Serial.begin(115200);
  delay(1500);

  //Prueba cliente mqtt
  mqttClient.publish(skipntAsistencia, 1, false, "te amo noe jijijija");

  Serial.println("me cago en todo");

  //setup serial sensor AS608
  pinMode(TOUCH_PIN, INPUT);
  myserial.begin(57600, SERIAL_8N1, RX_PIN, TX_PIN);
  finger.begin(57600);

  Serial.println("ya puse todo we");

  //verificar si el sensor AS608 se conecto correctamente
  if (finger.verifyPassword()) {
    Serial.println("Lector de huella activo");
  } else {
    Serial.println("No se encontro el lector de huella y soy una perra :(");
  }

  //obtener parametros para el sensor AS608s
  finger.getParameters();
  finger.getTemplateCount();

  //Configurar conexion wifi
  setupWifi();

  // Configuración del cliente MQTT y eventos
  mqttClient.onConnect(onMqttConnect);
  mqttClient.onDisconnect(onMqttDisconnect);
  mqttClient.onMessage(onMqttMessage);
  mqttClient.setServer(mqttServer, mqttPort);

  // Conectar al servidor MQTT
  mqttClient.connect();

  //Control de led  
  ledRGB.begin();
  ledRGB.setBrightness(50);  // Brillo de 0 a 255

  ledRGB.setPixelColor(0, ledRGB.Color(80, 150, 0)); 
  ledRGB.show();

  //Control SSD1306 DISPLAY ---------------------------------------------

  Wire.begin(8, 9);

  // SSD1306_SWITCHCAPVCC = generate display voltage from 3.3V internally
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println(F("SSD1306 allocation failed"));
    for(;;); // Don't proceed, loop forever
  }else{Serial.println("pene");}

  // Clear the buffer
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 10);
  display.println("Bienvenido al sistema de asistencia");
  display.display();
  delay(5000);

  //control de rele
  pinMode(4, OUTPUT);
  digitalWrite(4, LOW);

  //control sensor VL53L0X -----------------
  // Control XSHUT
  pinMode(16, OUTPUT);
  digitalWrite(16, HIGH);

  Wire1.begin(5, 6);

  Serial.println("Iniciando VL53L0X...");

  if (!lox.begin(0x29, false, &Wire1)) {
    Serial.println("Error: VL53L0X no detectado");
  }

  //Prueba rele
  relayTimer.attach(2.0, timerCallback);

  // Estado inicial
  Serial.println("ya puse todo we");
  finger.LEDcontrol(FINGERPRINT_LED_OFF, 0, FINGERPRINT_LED_BLUE);
}

void loop() {

  //prueba rele
  if (relayFlag) {
    relayFlag = false;

    relayState = !relayState;
    digitalWrite(4, relayState);
  }
  
  //Reconexion a wifi si se interrumpe
  if (WiFi.isConnected() && !mqttClient.connected()) {

    if (millis() - previousMillis >= intervaloMQTT) {
      previousMillis = millis();

      Serial.println("Intentando conectar al broker MQTT...");
      mqttClient.connect();
    }
  }

  //Deteccion de objetos cerca del sensor
  VL53L0X_RangingMeasurementData_t measure;

  long suma = 0;
  int muestrasValidas = 0;

  for (int i = 0; i < 10; i++) {

    lox.rangingTest(&measure, false);

    if (measure.RangeStatus != 4) {
      suma += measure.RangeMilliMeter;
      muestrasValidas++;
    }
  }
  if (muestrasValidas > 0) {

    int resultado = suma / muestrasValidas;    
    Serial.print("Distancia promedio: ");-
    Serial.print(resultado);
    Serial.println(" mm");

  } else {
    Serial.println("No se obtuvieron mediciones validas");
  }
  delay(10);

  //Led parpadeo rojo si ocurre un error
  if(incorrecto){
    if (millis() - previousMillis >= BipBoop) {

      previousMillis = millis();

      prendidoApagado = !prendidoApagado;

      if (prendidoApagado) {
        ledRGB.setPixelColor(0, ledRGB.Color(255, 0, 0));
      } else {
        ledRGB.setPixelColor(0, ledRGB.Color(0, 0, 0));
      }

      ledRGB.show();
    }
  }

  if(enrollRequested){
    enrollRequested = false;
      Serial.println("Ready to enroll a fingerprint!");
      Serial.println("Please type in the ID # (from 1 to 127) you want to save "
                    "this finger as...");
      id = readnumber();
      if (id != 0) { // ID #0 no permitido, intente denuevo
        
      Serial.print("Enrolling ID #");
      Serial.println(id);

      getFingerprintEnroll();
    } else {
      Serial.println("ID invalido.");
    }
  }

  if(verifyRequested){
    verifyRequested = false;
    if (finger.templateCount == 0) {
      Serial.print("Sensor doesn't contain any fingerprint data. Please run the ""'enroll' example.");
    } else {
      Serial.print("Sensor contains ");
      Serial.print(finger.templateCount);
      Serial.println(" templates");
      Serial.println("Waiting for valid finger...");
      display.clearDisplay();
      display.println("coloque su dedo");
      display.display();
      while(digitalRead(TOUCH_PIN) == LOW){
        Serial.print(".");  
        delay(500);
      }  
      getFingerprintID();
    }
  }

}

//Metodo para registrar completamente la huella de un usuario
uint8_t getFingerprintEnroll() {
  int p = -1;
  Serial.print("Waiting for valid finger to enroll as #");
  Serial.println(id);

  while (digitalRead(TOUCH_PIN) == LOW) {
  finger.LEDcontrol(FINGERPRINT_LED_ON, 0, FINGERPRINT_LED_PURPLE);
  delay(50);
  }

  while (p != FINGERPRINT_OK){
    p = finger.getImage();
    switch (p) {
      case FINGERPRINT_OK:
        incorrecto = false;
        Serial.println("Image taken");
        ledRGB.setPixelColor(0, ledRGB.Color(0, 255, 0)); 
        ledRGB.show();
        delay(1000);
        ledRGB.setPixelColor(0, ledRGB.Color(0, 255, 0)); 
        ledRGB.show();      
        break;
      case FINGERPRINT_NOFINGER:
        Serial.print(".");
        break;
      case FINGERPRINT_PACKETRECIEVEERR:
        Serial.println("Communication error");
        incorrecto = true;
        break;
      case FINGERPRINT_IMAGEFAIL:
        Serial.println("Imaging error");
        incorrecto = true;
        break;
      default:
        Serial.println("Unknown error");
        incorrecto = true;
        break;
    }
  }

  // OK success!

  p = finger.image2Tz(1);
  switch (p) {
  case FINGERPRINT_OK:
    Serial.println("Image converted");
    break;
  case FINGERPRINT_IMAGEMESS:
    Serial.println("Image too messy");
    return p;
  case FINGERPRINT_PACKETRECIEVEERR:
    Serial.println("Communication error");
    return p;
  case FINGERPRINT_FEATUREFAIL:
    Serial.println("Could not find fingerprint features");
    return p;
  case FINGERPRINT_INVALIDIMAGE:
    Serial.println("Could not find fingerprint features");
    return p;
  default:
    Serial.println("Unknown error");
    return p;
  }

  Serial.println("Remove finger");
  delay(2000);
  p = 0;
  while (p != FINGERPRINT_NOFINGER) {
    p = finger.getImage();
    delay(50);
  }

  Serial.print("ID ");
  Serial.println(id);
  p = -1;
  
  Serial.println("Place same finger again");
  while (p != FINGERPRINT_OK) {
    p = finger.getImage();
    switch (p) {
    case FINGERPRINT_OK:
      Serial.println("Image taken");
      break;
    case FINGERPRINT_NOFINGER:
      Serial.print(".");
      break;
    case FINGERPRINT_PACKETRECIEVEERR:
      Serial.println("Communication error");
      break;
    case FINGERPRINT_IMAGEFAIL:
      Serial.println("Imaging error");
      break;
    default:
      Serial.println("Unknown error");
      break;
    }
    delay(50);
  }

  // OK success!

  p = finger.image2Tz(2);
  switch (p) {
  case FINGERPRINT_OK:
    Serial.println("Image converted");
    break;
  case FINGERPRINT_IMAGEMESS:
    Serial.println("Image too messy");
    return p;
  case FINGERPRINT_PACKETRECIEVEERR:
    Serial.println("Communication error");
    return p;
  case FINGERPRINT_FEATUREFAIL:
    Serial.println("Could not find fingerprint features");
    return p;
  case FINGERPRINT_INVALIDIMAGE:
    Serial.println("Could not find fingerprint features");
    return p;
  default:
    Serial.println("Unknown error");
    return p;
  }

  // OK converted!
  Serial.print("Creating model for #");
  Serial.println(id);

  p = finger.createModel();
  if (p == FINGERPRINT_OK) {
    Serial.println("Prints matched!");
  } else if (p == FINGERPRINT_PACKETRECIEVEERR) {
    Serial.println("Communication error");
    return p;
  } else if (p == FINGERPRINT_ENROLLMISMATCH) {
    Serial.println("Fingerprints did not match");
    return p;
  } else {
    Serial.println("Unknown error");
    return p;
  }

  Serial.print("ID ");
  Serial.println(id);
  p = finger.storeModel(id);
  if (p == FINGERPRINT_OK) {
    Serial.println("Stored!");
  } else if (p == FINGERPRINT_PACKETRECIEVEERR) {
    Serial.println("Communication error");
    return p;
  } else if (p == FINGERPRINT_BADLOCATION) {
    Serial.println("Could not store in that location");
    return p;
  } else if (p == FINGERPRINT_FLASHERR) {
    Serial.println("Error writing to flash");
    return p;
  } else {
    Serial.println("Unknown error");
    return p;
  }

  return true;
}

//Metodo para verificar la huella de un usuario
uint8_t getFingerprintID() {
  Serial.println("niggers");
  uint8_t p = finger.getImage();
  switch (p) {
    case FINGERPRINT_OK:
      Serial.println("Image taken");
      break;
    case FINGERPRINT_NOFINGER:
      Serial.println("No finger detected");
      return p;
    case FINGERPRINT_PACKETRECIEVEERR:
      Serial.println("Communication error");
      return p;
    case FINGERPRINT_IMAGEFAIL:
      Serial.println("Imaging error");
      return p;
    default:
      Serial.println("Unknown error");
      return p;
  }


  // OK success!

  p = finger.image2Tz();
  switch (p) {
  case FINGERPRINT_OK:
    Serial.println("Image converted");
    break;
  case FINGERPRINT_IMAGEMESS:
    Serial.println("Image too messy");
    return p;
  case FINGERPRINT_PACKETRECIEVEERR:
    Serial.println("Communication error");
    return p;
  case FINGERPRINT_FEATUREFAIL:
    Serial.println("Could not find fingerprint features");
    return p;
  case FINGERPRINT_INVALIDIMAGE:
    Serial.println("Could not find fingerprint features");
    return p;
  default:
    Serial.println("Unknown error");
    return p;
  }

  // OK converted!
  p = finger.fingerSearch();
  if (p == FINGERPRINT_OK) {
    Serial.println("Found a print match!");
    digitalWrite(4, HIGH);
  } else if (p == FINGERPRINT_PACKETRECIEVEERR) {
    Serial.println("Communication error");
    return p;
  } else if (p == FINGERPRINT_NOTFOUND) {
    Serial.println("Did not find a match");
    return p;
  } else {
    Serial.println("Unknown error");
    return p;
  }

  // found a match!
  Serial.print("Found ID #");
  Serial.print(finger.fingerID);
  Serial.print(" with confidence of ");
  Serial.println(finger.confidence);

  return finger.fingerID;
}