#include "PhoneMap.h"
#include "GpsReader.h"
#include <WiFi.h>
#include <esp_http_server.h>
#include <esp_system.h>
#include "WebAssets.h"
#if __has_include("LocalTLS.h")
#include <esp_https_server.h>
#include "LocalTLS.h"
#endif

namespace {
constexpr uint32_t HISTORY_SIZE = 360, PAGE_SIZE = 60;
struct Point {
  uint32_t id, seconds;
  double lat, lon;
  float temperature, humidity;
  char utc[25];
};
struct Live {
  Point point;
  const char *gps;
  int satellites;
  uint64_t workSeconds;
  uint8_t lit;
};

Point history[HISTORY_SIZE];
Live latest{};
portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
uint32_t sessionId, segmentMs, lastLog;
int scaleLow;

const char *number(char (&buffer)[24], double value, int decimals) {
  if (!isfinite(value)) return "null";
  snprintf(buffer, sizeof(buffer), "%.*f", decimals, value);
  return buffer;
}

esp_err_t sendLive(httpd_req_t *req) {
  portENTER_CRITICAL(&mux);
  Live live = latest;
  portEXIT_CRITICAL(&mux);
  if (!live.gps) return httpd_resp_sendstr(req, "{}");
  const Point &p = live.point;
  char line[512], t[24], h[24], lat[24], lon[24];
  snprintf(line, sizeof(line),
    "{\"session\":%u,\"t\":%s,\"h\":%s,\"gps\":\"%s\",\"sat\":%d,"
    "\"lat\":%s,\"lon\":%s,\"utc\":\"%s\",\"workSeconds\":%llu,"
    "\"segmentMs\":%u,\"scaleLow\":%d,\"lit\":%u,\"lastId\":%u}",
    sessionId, number(t, p.temperature, 1), number(h, p.humidity, 1), live.gps,
    live.satellites, number(lat, p.lat, 6), number(lon, p.lon, 6), p.utc,
    (unsigned long long)live.workSeconds, segmentMs, scaleLow, live.lit, p.id);
  return httpd_resp_sendstr(req, line);
}

esp_err_t sendHistory(httpd_req_t *req) {
  char query[64], value[16];
  uint32_t after = 0;
  if (httpd_req_get_url_query_str(req, query, sizeof(query)) == ESP_OK &&
      httpd_query_key_value(query, "after", value, sizeof(value)) == ESP_OK) {
    after = strtoul(value, nullptr, 10);
  }
  portENTER_CRITICAL(&mux);
  uint32_t end = latest.point.id;
  portEXIT_CRITICAL(&mux);
  uint32_t cursor = max(min(after, end), end - min(end, HISTORY_SIZE));
  char part[192];
  snprintf(part, sizeof(part), "{\"session\":%u,\"points\":[", sessionId);
  if (httpd_resp_sendstr_chunk(req, part) != ESP_OK) return ESP_FAIL;
  bool comma = false;
  uint32_t count = min(end - cursor, PAGE_SIZE);
  for (uint32_t i = 0; i < count; ++i) {
    uint32_t id = ++cursor;
    portENTER_CRITICAL(&mux);
    Point p = history[(id - 1) % HISTORY_SIZE];
    portEXIT_CRITICAL(&mux);
    if (p.id != id) continue;
    snprintf(part, sizeof(part), "%s[%u,%.6f,%.6f,%.1f,%.1f,\"%s\",%u]",
             comma ? "," : "", id, p.lat, p.lon, p.temperature, p.humidity, p.utc, p.seconds);
    if (httpd_resp_sendstr_chunk(req, part) != ESP_OK) return ESP_FAIL;
    comma = true;
  }
  if (httpd_resp_sendstr_chunk(req, "]}") != ESP_OK) return ESP_FAIL;
  return httpd_resp_sendstr_chunk(req, nullptr);
}

esp_err_t serve(httpd_req_t *req) {
  char path[88];
  strlcpy(path, req->uri, sizeof(path));
  if (char *query = strchr(path, '?')) *query = 0;
  if (!strcmp(path, "/api/live") || !strcmp(path, "/api/history")) {
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    return !strcmp(path, "/api/live") ? sendLive(req) : sendHistory(req);
  }
  for (const auto &asset : WEB_ASSETS) {
    if (!strcmp(path, asset.path)) {
      httpd_resp_set_type(req, asset.mime);
      httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
      return httpd_resp_send(req, reinterpret_cast<const char*>(asset.data), asset.size);
    }
  }
  return httpd_resp_send_err(req, HTTPD_404_NOT_FOUND, "Not found");
}

void configure(httpd_config_t &config, int sockets) {
  config.uri_match_fn = httpd_uri_match_wildcard;
  config.lru_purge_enable = true;
  config.max_open_sockets = sockets;
}

void registerRoutes(httpd_handle_t server) {
  httpd_uri_t route{};
  route.uri = "/*";
  route.method = HTTP_GET;
  route.handler = serve;
  ESP_ERROR_CHECK(httpd_register_uri_handler(server, &route));
}
} // namespace

void PhoneMap::begin(uint32_t segment, int scale) {
  segmentMs = segment;
  scaleLow = scale;
  sessionId = esp_random();
  WiFi.mode(WIFI_AP);
  if (!WiFi.softAP("RiderHeat", "RiderHeatDemo")) {
    Serial.println("Wi-Fi AP failed");
    return;
  }
  Serial.print("RiderHeat Wi-Fi: ");
  Serial.println(WiFi.softAPIP());

  httpd_config_t plain = HTTPD_DEFAULT_CONFIG();
  configure(plain, 3);
  httpd_handle_t server = nullptr;
  if (httpd_start(&server, &plain) == ESP_OK) registerRoutes(server);
  else Serial.println("HTTP failed");

#if __has_include("LocalTLS.h")
  httpd_ssl_config_t secure = HTTPD_SSL_CONFIG_DEFAULT();
  configure(secure.httpd, 2);
  secure.httpd.ctrl_port = plain.ctrl_port + 1;
  secure.servercert = (const uint8_t*)SERVER_CERT;
  secure.servercert_len = sizeof(SERVER_CERT);
  secure.prvtkey_pem = (const uint8_t*)SERVER_KEY;
  secure.prvtkey_len = sizeof(SERVER_KEY);
  httpd_handle_t tls = nullptr;
  if (httpd_ssl_start(&tls, &secure) == ESP_OK) registerRoutes(tls);
  else Serial.println("HTTPS failed");
#endif
}

void PhoneMap::update(const GpsReader &gps, float temperature, float humidity,
                     uint32_t now, uint64_t workSeconds, uint8_t lit) {
  bool fix = gps.fresh(now);
  bool weather = isfinite(temperature) && isfinite(humidity);
  bool logPoint = fix && weather && now - lastLog >= 5000;
  Live next{};
  next.workSeconds = workSeconds;
  next.lit = lit;
  next.gps = fix ? "fixed" : (gps.seen && now - gps.lastSentence <= 5000 ? "searching" : "no_signal");
  next.satellites = now - gps.lastGga < 5000 ? gps.satellites : -1;
  Point &p = next.point;
  p.seconds = uint32_t(workSeconds);
  p.temperature = weather ? temperature : NAN;
  p.humidity = weather ? humidity : NAN;
  p.lat = fix ? gps.lat : NAN;
  p.lon = fix ? gps.lon : NAN;
  if (fix) strlcpy(p.utc, gps.utc, sizeof(p.utc));
  portENTER_CRITICAL(&mux);
  p.id = latest.point.id;
  if (logPoint) {
    lastLog = now;
    ++p.id;
    history[(p.id - 1) % HISTORY_SIZE] = p;
  }
  latest = next;
  portEXIT_CRITICAL(&mux);
}
