#include <DHT.h>
#include <esp_timer.h>
#include "GpsReader.h"
#include "UprightLights.h"
#include "PhoneMap.h"

// Light one more LED every 10 seconds. Set to 3600000 for one LED per hour.
constexpr uint32_t SEGMENT_MS = 10000;
constexpr int SCALE_LOW_C = 30;  // Colour scale: 30–38°C. Set to 20 for an indoor range of 20–28°C.
constexpr uint8_t STRIP_1_PIN = 18, STRIP_2_PIN = 23, LED_COUNT = 15, BRIGHTNESS = 80;
constexpr uint8_t DHT_PIN = 4, GPS_RX = 16, GPS_TX = 17;

DHT dht(DHT_PIN, DHT11);
HardwareSerial gnss(2);
GpsReader gps;
UprightLights<STRIP_1_PIN, STRIP_2_PIN, LED_COUNT> lights;
float temperature = NAN, humidity = NAN;
uint32_t lastDht = 0, lastDisplay = 0;

void setup() {
  Serial.begin(115200);
  gnss.setRxBufferSize(2048);
  gnss.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);
  dht.begin();
  lights.begin(BRIGHTNESS);
  PhoneMap::begin(SEGMENT_MS, SCALE_LOW_C);
}

void loop() {
  uint32_t now = millis();
  while (gnss.available()) gps.push(gnss.read(), now);

  if (now - lastDht >= 2000) {
    lastDht = now;
    humidity = dht.readHumidity();
    temperature = dht.readTemperature();
  }

  if (now - lastDisplay >= 250) {
    lastDisplay = now;
    uint64_t elapsedMs = esp_timer_get_time() / 1000ULL;
    uint8_t lit = min(uint64_t(LED_COUNT), elapsedMs / SEGMENT_MS);
    lights.update(lit, isfinite(humidity) ? temperature : NAN, SCALE_LOW_C);
    PhoneMap::update(gps, temperature, humidity, now, elapsedMs / 1000, lit);
  }
  delay(1);
}
