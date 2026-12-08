#pragma once
#include <Arduino.h>
struct GpsReader;

namespace PhoneMap {
void begin(uint32_t segmentMs, int scaleLow);
void update(const GpsReader &gps, float temperature, float humidity,
            uint32_t now, uint64_t workSeconds, uint8_t lit);
}
