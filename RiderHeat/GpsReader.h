#pragma once
#include <Arduino.h>
#include <ctype.h>
#include <math.h>

// Accept checksum-verified RMC and GGA sentences from any GNSS talker.
struct GpsReader {
  bool fixed = false, seen = false;
  int satellites = -1;
  uint32_t lastGga = 0;
  uint32_t lastSentence = 0, lastFix = 0, lastDatedFix = 0;
  double lat = 0, lon = 0;
  char utc[25] = "";
  char input[112] = {};
  size_t used = 0;

  static bool coordinate(const char *s, const char *hem, bool latitude, double &out) {
    if (!s[0] || !hem[0] || hem[1] || !strchr(latitude ? "NS" : "EW", hem[0])) return false;
    char *end;
    double raw = strtod(s, &end);
    if (*end || !isfinite(raw) || raw < 0) return false;
    int degrees = int(raw / 100);
    double minutes = raw - degrees * 100;
    out = degrees + minutes / 60;
    if (minutes >= 60 || out > (latitude ? 90 : 180)) return false;
    if (*hem == 'S' || *hem == 'W') out = -out;
    return true;
  }
  void push(char c, uint32_t now) {
    if (c == '$') { used = 1; input[0] = c; return; }
    if (!used) return;
    if (c == '\r' || c == '\n') {
      input[used] = 0; used = 0; parse(now); return;
    }
    if (used + 1 >= sizeof(input)) { used = 0; return; }
    input[used++] = c;
  }
  void parse(uint32_t now) {
    char *star = strchr(input, '*');
    if (!star || strlen(star + 1) != 2 || !isxdigit(star[1]) || !isxdigit(star[2])) return;
    uint8_t check = 0;
    for (char *p = input + 1; p < star; ++p) check ^= uint8_t(*p);
    if (check != strtoul(star + 1, nullptr, 16)) return;
    *star = 0;
    char *fields[24]; size_t count = 0;
    char *p = input + 1;
    do { fields[count++] = p; p = strchr(p, ','); if (p) *p++ = 0; } while (p && count < 24);
    if (strlen(fields[0]) != 5) return;
    bool rmc = strcmp(fields[0]+2, "RMC") == 0, gga = strcmp(fields[0]+2, "GGA") == 0;
    if ((!rmc && !gga) || count < (rmc ? 10U : 8U)) return;
    seen = true; lastSentence = now;
    if (gga) {
      lastGga=now; satellites=fields[7][0] ? atoi(fields[7]) : -1;
    }
    int k = rmc ? 3 : 2;
    double a, b;
    fixed = (rmc ? strcmp(fields[2],"A")==0 : atoi(fields[6])>0)
         && coordinate(fields[k],fields[k+1],true,a) && coordinate(fields[k+2],fields[k+3],false,b);
    if (!fixed) { utc[0]=0; return; }
    lat = a; lon = b; lastFix = now;
    if (rmc && strlen(fields[9])==6 && strspn(fields[9],"0123456789")==6 && strspn(fields[1],"0123456789")>=6) {
      lastDatedFix = now;
      const char *d = fields[9], *t = fields[1];
      snprintf(utc,sizeof(utc),"20%.2s-%.2s-%.2sT%.2s:%.2s:%.2sZ",d+4,d+2,d,t,t+2,t+4);
    }
    if (now-lastDatedFix>2000) utc[0]=0;
  }
  bool fresh(uint32_t now) const { return fixed && now-lastFix <= 5000; }
};
