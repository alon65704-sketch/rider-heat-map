# Rider Heat Map

ESP32 firmware and a bilingual phone app for a delivery rider’s scooter-mounted cooling system. Two LED strips on the canopy uprights show the air temperature through colour and the time since power-on through their illuminated length. The map combines GPS, temperature, humidity and stop records so riders can see where they spent time in the heat.

## Try the map

Download the repository and open `RiderHeat_Preview.html` in a browser. The preview runs offline with sample data. The app opens in English on first use. You can switch to Chinese at any time, filter by temperature, or select a stop to see its duration. In live use, riders can mark a place themselves or let the app mark extended stops automatically.

## Use it with an ESP32

1. Open `RiderHeat/RiderHeat.ino` in Arduino IDE. Select **ESP32 Dev Module** and install the Espressif ESP32 board package (the prototype uses 3.3.12), FastLED, Adafruit DHT sensor library and Adafruit Unified Sensor.
2. Follow the pin table in the [wiring and setup guide](USER_GUIDE.md). In `RiderHeat/PhoneMap.cpp`, replace the example hotspot password `RiderHeatDemo` in `WiFi.softAP` with your own before uploading.
3. Upload the sketch, connect an Android phone to the **RiderHeat** Wi-Fi network and open `http://192.168.4.1/` in Chrome. The live page runs on the board. Temperature and humidity are available while the GPS is acquiring a fix.
4. To install the app on the phone’s home screen, generate a local HTTPS identity for your board before uploading the sketch. The [setup guide](USER_GUIDE.md) explains how to install the resulting CA certificate on your own phone.

```sh
python -m pip install cryptography
python tools/local_https.py
```

## Source

| Path | Contents |
| --- | --- |
| `RiderHeat/` | Arduino sketch, GPS reader, upright LED controller and local web server |
| `web/` | Editable phone app, assets and service worker |
| `tools/pack_web.py` | Rebuilds the embedded web assets and offline preview after editing the app |
| `tools/local_https.py` | Generates the per-device certificate and firmware header locally |

The demo lights one more LED on each strip every 10 seconds. To use one LED per hour, set `SEGMENT_MS` to `3600000` in the sketch.
