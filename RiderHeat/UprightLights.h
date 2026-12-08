#pragma once
#include <FastLED.h>

template<uint8_t LeftPin, uint8_t RightPin, uint8_t Count>
class UprightLights {
  CRGB pixels[Count];
  uint8_t lastLit = 0;
  CRGB lastColor = CRGB::Black;

  static CRGB colorFor(float temperature, int low) {
    if (!isfinite(temperature)) return CRGB::Black;
    static const CRGB palette[] = {
      0x779DCE, 0xBDD1EB, 0xEFDBC6, 0xEBAD7F, 0xD58057
    };
    float position = constrain((temperature - low) / 2.0f, 0.0f, 4.0f);
    int index = int(position);
    if (index == 4) return palette[4];
    const CRGB &a = palette[index], &b = palette[index + 1];
    float fraction = position - index;
    auto mix = [fraction](int x, int y) { return uint8_t(lroundf(x + (y - x) * fraction)); };
    return CRGB(mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b));
  }

public:
  void begin(uint8_t brightness) {
    FastLED.addLeds<WS2812B, LeftPin, GRB>(pixels, Count);
    FastLED.addLeds<WS2812B, RightPin, GRB>(pixels, Count);
    FastLED.setBrightness(brightness);
    FastLED.clear(true);
  }

  void update(uint8_t lit, float temperature, int low) {
    CRGB color = colorFor(temperature, low);
    if (color == CRGB::Black) lit = 0;
    if (lit == lastLit && (lit == 0 || color == lastColor)) return;
    fill_solid(pixels, lit, color);
    fill_solid(pixels + lit, Count - lit, CRGB::Black);
    FastLED.show();
    lastLit = lit;
    lastColor = color;
  }
};
