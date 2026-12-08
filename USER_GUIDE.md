# Rider Heat Map user guide

Use the map to see the air temperature along a rider’s route and where the rider spent time in the heat. You can try it on a computer with sample data or connect an Android phone to an ESP32 for live readings.

## Try the map offline

Open `RiderHeat_Preview.html` in a browser. Pan or zoom to explore the sample streets, apply a temperature filter, or select a place to add a pin. The coloured line follows the sampled route. Unsampled streets keep their base colour. One example stop lasts about five minutes. Use the location control to return to the rider.

The app opens in English on first use. The language buttons at the top right switch between English and Chinese. The browser remembers your choice for that address. Switching languages preserves the map position, filters, pins and any notes you have entered.

## Wire and upload the sketch

Disconnect power before wiring. Connect the GPS transmitter to the ESP32 receiver. Connect each LED data output to the DIN end of its strip, following the arrow printed on the strip. Power both WS2812B strips in parallel from a regulated 5 V supply sized for both strips. Connect the supply ground, the strip grounds and the ESP32 ground together. Use two channels of a 74AHCT125 level shifter to bring the ESP32’s 3.3 V data signals up to 5 V for the strips.

| Module connection | ESP32 Dev Module connection |
| --- | --- |
| DHT11 DATA | GPIO 4 |
| GPS TX | GPIO 16 (RX2), 9600 baud |
| GPS RX | GPIO 17 (TX2). The sketch only reads from the GPS, so this connection is optional. |
| First upright LED strip, DIN | GPIO 18. WS2812B, 15 LEDs, GRB order. |
| Second upright LED strip, DIN | GPIO 23. WS2812B, 15 LEDs, GRB order. |

1. Download and extract the repository. Open `RiderHeat/RiderHeat.ino` in Arduino IDE. Keep the other files in the sketch folder alongside it. The pin assignments, LED count, timing interval and temperature range are at the top of the sketch.
2. Install the Espressif ESP32 board package (the prototype uses 3.3.12), FastLED, Adafruit DHT sensor library and Adafruit Unified Sensor. Select **ESP32 Dev Module** and the board’s serial port.
3. In `RiderHeat/PhoneMap.cpp`, replace the example hotspot password `RiderHeatDemo` in `WiFi.softAP` with your own password.
4. Upload the sketch. Open Serial Monitor at **115200 baud** to see the hotspot IP address at startup.

## Open the live map on an Android phone

Connect the phone to the **RiderHeat** Wi-Fi network using the password set in the sketch. If Android reports that the network has no internet access, choose to stay connected. Open `http://192.168.4.1/` in Chrome. The ESP32 serves the page, icons and live readings. You can check the temperature, humidity and LED count indoors while the GPS is still searching.

### Install the app on the home screen

1. On your computer, run these commands from the repository root to generate a local HTTPS identity for your board.

   ```sh
   python -m pip install cryptography
   python tools/local_https.py
   ```

2. Upload the sketch again. Transfer the generated public certificate, `RiderHeat-CA.cer`, to your phone. In Android settings, search for **Install a certificate**, select **CA certificate** and choose the file. Menu names vary by phone.
3. While connected to **RiderHeat**, open `https://192.168.4.1/` in Chrome. Once Chrome trusts the connection and the page has loaded, choose **Install app**, or **Add to Home screen** followed by **Install**. The phone communicates directly with the ESP32, so you can disconnect the computer.
4. Use the same address throughout a recording session. The HTTP and HTTPS addresses have separate browser storage. When the hotspot disconnects, the installed app can display previously loaded samples from the latest session. Live temperature and humidity show a dash until the phone reconnects.

The file `RiderHeat/LocalTLS.h` contains the board’s private server key. Keep it with your private project files. To replace the identity, move the old header and CA certificate out of the project, run the generator again, upload the sketch and install the new CA certificate on the phone. The server certificate is valid for 180 days from generation. After the demonstration, you can remove **RiderHeat Local Demo CA** from the phone’s user-installed trusted credentials.

## Read the upright LED strips

Both strips show the same colour and illuminated length at a brightness setting of 80/255. **Colour shows the current air temperature. Illuminated length shows time since power-on.** In demo mode, each strip lights one more LED every 10 seconds. Each has one LED lit at 10 seconds, six at one minute and all 15 at two minutes 30 seconds. Time continues to accumulate while the rider is moving or stopped. Restarting the board resets the timer.

All lit LEDs change colour together after a valid sensor reading. If a reading fails, the LEDs turn off and the timer continues. Colours blend between the five reference temperatures and stay at the nearest endpoint outside the range.

| Air temperature | 30°C or below | 32°C | 34°C | 36°C | 38°C or above |
| --- | --- | --- | --- | --- | --- |
| LED colour | `#779DCE` | `#BDD1EB` | `#EFDBC6` | `#EBAD7F` | `#D58057` |

For one additional LED per hour, set `SEGMENT_MS` to `3600000` and upload again. For a cooler indoor demonstration, set `SCALE_LOW_C` to `20` and upload again. This changes the live colour scale to 20–28°C and updates the phone’s legend and initial filter setting. The phone still shows the measured DHT11 temperature. The standalone preview uses the original 30–38°C scale.

## Check the system in use

| What to try | What to look for |
| --- | --- |
| Power up indoors | The DHT11 is read about every two seconds. Temperature and humidity can appear before the map receives a valid position. |
| Check GPS reception | **Searching for GPS** means the receiver is sending data and looking for a fix. A GGA message supplies the satellite count. **Waiting for GPS** means the board has not received a recent valid NMEA message. |
| Move outdoors with a GPS fix | The app shows the onboard GPS coordinates. The board saves a sample every five seconds when both position and sensor readings are valid. Nearby consecutive samples form a coloured track. Longer gaps break the line. Pan, zoom or use the location control to return to the scooter. |
| Filter the route by temperature | Open **Filter**, drag the 0–50°C slider, or use the plus and minus buttons for 0.5°C steps. Select **Apply filter**. The threshold appears on the left. Select **×** to clear it. Stop markers remain visible when the temperature filter hides cooler samples or route segments. |
| Mark a place manually | Choose **Mark a waiting area**, tap the map, enter a note and select **Save pin**. You can mark any place where the rider spends time. Select the pin to read the note or delete it. If a recorded stop matches that location, its duration and temperature range appear alongside the note. |
| Check automatic stop detection | **Stop detection** is on by default. It marks a stop after three minutes of continuous valid samples within 25 m of the starting point, at any air temperature. The minimum duration can be set from 1 to 30 minutes. A sampling gap longer than 10 seconds or a missing sequence number restarts the timer. |
| Inspect a recorded stop | Select its clock marker to see the longest continuous stop there and the minimum and maximum air temperatures during that stop. If durations tie, the newer stop is shown. The map expands one duration label at a time. Older records without matching temperatures show **No saved readings**. Deleting an automatic marker suppresses it for the rest of the current power-on session. Increasing the duration threshold removes markers that no longer qualify. |
| Disconnect and reconnect the phone | The ESP32 buffers the latest 360 valid samples, about 30 minutes with continuous readings. On reconnection, the phone retrieves missed samples still in the buffer. It stores up to 3,600 samples from the current session. Restarting the board starts a new session. |

The live map draws from GPS coordinates and needs no online map service. The track follows the recorded positions, so GPS drift can move it away from a road. Colour represents air temperature along the sampled route. Compare it with the stop markers to find places where the rider stayed in high temperatures. The preview and live map save data separately. When upgrading from an earlier version, the app reassesses existing tracks for long stops and keeps older high-temperature pins separate from waiting-area records.

## Edit the project

- `RiderHeat/` contains the Arduino sketch and its embedded web assets. Use the normal Arduino IDE upload command.
- `web/` contains the editable interface, graphics, web app manifest and service worker.
- After editing the interface, run `python tools/pack_web.py` from the repository root. This rebuilds the web assets and the standalone sample-data preview. Upload the sketch again to serve the updated interface from the ESP32.
