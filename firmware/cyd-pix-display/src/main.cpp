/*
 * Firmware: Display PIX de Balcao para ESP32 CYD (Cheap Yellow Display 2.8" e 3.5")
 * - Suporta Wi-Fi (GET /api/display-pix?token=...&rev=...) para funcionar com Tablet, Celular ou PC
 * - Suporta Cabo USB (115200 baud WebSerial) para uso offline no PC e gravacao de Wi-Fi/Token
 * - Desenha QR Code PIX EMV real + valor formatado em R$ + tela verde "PAGAMENTO CONFIRMADO!"
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <TFT_eSPI.h>
#include <ArduinoJson.h>
#include <qrcode.h>

// Opcional: preencha aqui se quiser gravar fixo no codigo (ou grave pelo sistema via Cabo USB)
static const char* DEFAULT_WIFI_SSID = "";
static const char* DEFAULT_WIFI_PASS = "";
static const char* DEFAULT_API_URL   = "";
static const char* DEFAULT_TOKEN     = "";
static const char* DEFAULT_LOJA      = "PDV PIX";

#ifndef CYD_BL_PIN
  #define CYD_BL_PIN 27
#endif

// LED RGB nativo das placas CYD (ativo em nivel LOW)
#define CYD_LED_R 4
#define CYD_LED_G 16
#define CYD_LED_B 17

// Paleta de cores RGB565
#define COR_FUNDO_IDLE   0x0842  // Azul marinho bem escuro
#define COR_TOPO_AZUL    0x039B  // Azul destaque
#define COR_VERDE_PIX    0x0509  // Verde esmeralda
#define COR_VERDE_PAGO   0x0568  // Verde confirmacao
#define COR_BRANCO       0xFFFF
#define COR_PRETO        0x0000
#define COR_CINZA_CLARO  0xBDF7
#define COR_AMARELO      0xFFE0
#define COR_LARANJA      0xFD20

TFT_eSPI tft = TFT_eSPI();
Preferences prefs;

String cfgSsid;
String cfgPass;
String cfgApiUrl;
String cfgToken;
String cfgNomeLoja;

String estadoAtual = "livre";
double valorAtual = 0.0;
String payloadAtual = "";
String lojaExibicaoAtual = "";
String lastRev = "";

unsigned long ultimaConsultaHttpMs = 0;
unsigned long pagoExibidoEmMs = 0;
unsigned long ultimoComandoUsbMs = 0;
unsigned long ultimaTentativaWifiMs = 0;

const unsigned long INTERVALO_POLL_WIFI_MS = 1500;
const unsigned long DURACAO_TELA_PAGO_MS   = 6000;
const unsigned long GUARDA_USB_PRIORIDADE_MS = 2500;

String serialBuffer = "";

void definirLedRgb(bool r, bool g, bool b) {
  digitalWrite(CYD_LED_R, r ? LOW : HIGH);
  digitalWrite(CYD_LED_G, g ? LOW : HIGH);
  digitalWrite(CYD_LED_B, b ? LOW : HIGH);
}

String formatarReais(double v) {
  char buf[32];
  snprintf(buf, sizeof(buf), "R$ %.2f", v);
  String s = String(buf);
  s.replace('.', ',');
  return s;
}

int escolherVersaoQr(size_t tamanhoBytes) {
  if (tamanhoBytes <= 130) return 7;
  if (tamanhoBytes <= 190) return 9;
  if (tamanhoBytes <= 265) return 11;
  if (tamanhoBytes <= 360) return 13;
  return 15;
}

void desenharTelaIdle() {
  definirLedRgb(false, false, false);
  int W = tft.width();
  int H = tft.height();

  tft.fillScreen(COR_FUNDO_IDLE);
  tft.fillRect(0, 0, W, 54, COR_TOPO_AZUL);

  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(COR_BRANCO, COR_TOPO_AZUL);
  String titulo = lojaExibicaoAtual.length() ? lojaExibicaoAtual : cfgNomeLoja;
  if (titulo.length() > 22) titulo = titulo.substring(0, 22);
  tft.drawString(titulo, W / 2, 27, 4);

  // Moldura central convidativa
  int boxW = W - 36;
  int boxH = H >= 400 ? 180 : 130;
  int boxX = 18;
  int boxY = (H / 2) - (boxH / 2);
  tft.fillRoundRect(boxX, boxY, boxW, boxH, 16, 0x10A4);
  tft.drawRoundRect(boxX, boxY, boxW, boxH, 16, COR_VERDE_PIX);

  tft.setTextColor(COR_VERDE_PIX, 0x10A4);
  tft.drawString("PAGUE COM", W / 2, boxY + (boxH / 2) - 22, 4);
  tft.setTextColor(COR_BRANCO, 0x10A4);
#ifdef LOAD_GFXFF
  tft.setFreeFont(&FreeSansBold24pt7b);
  tft.drawString("PIX", W / 2, boxY + (boxH / 2) + 22);
  tft.setFreeFont(NULL);
#else
  tft.setTextSize(2);
  tft.drawString("PIX", W / 2, boxY + (boxH / 2) + 22, 4);
  tft.setTextSize(1);
#endif

  // Rodape de status Wi-Fi / USB
  tft.setTextColor(COR_CINZA_CLARO, COR_FUNDO_IDLE);
  if (WiFi.status() == WL_CONNECTED) {
    tft.drawString("Wi-Fi Conectado • Aguardando caixa", W / 2, H - 24, 2);
  } else if (cfgSsid.length() > 0) {
    tft.setTextColor(COR_AMARELO, COR_FUNDO_IDLE);
    tft.drawString("Conectando Wi-Fi / Modo USB ativo", W / 2, H - 24, 2);
  } else {
    tft.drawString("Modo USB pronto • Configure Wi-Fi no PDV", W / 2, H - 24, 2);
  }
}

void desenharTelaPix(const String& payload, double valor, const String& loja) {
  definirLedRgb(false, false, true);  // LED Azul: aguardando leitura do cliente
  int W = tft.width();
  int H = tft.height();

  tft.fillScreen(COR_BRANCO);

  int topoH = H >= 400 ? 44 : 34;
  int rodapeH = H >= 400 ? 92 : 68;
  tft.fillRect(0, 0, W, topoH, COR_VERDE_PIX);
  tft.setTextDatum(MC_DATUM);
  tft.setTextColor(COR_BRANCO, COR_VERDE_PIX);
  String nomeTopo = loja.length() ? loja : cfgNomeLoja;
  if (nomeTopo.length() > 24) nomeTopo = nomeTopo.substring(0, 24);
  tft.drawString(nomeTopo, W / 2, topoH / 2, H >= 400 ? 4 : 2);

  // Gera e desenha o QR Code centralizado com borda branca (quiet zone)
  int qrAreaDispW = W - 20;
  int qrAreaDispH = H - topoH - rodapeH - 14;
  int qrAreaMax = min(qrAreaDispW, qrAreaDispH);

  int qrVersion = escolherVersaoQr(payload.length());
  uint8_t qrBytes[800];
  QRCode qrcode;
  qrcode_initText(&qrcode, qrBytes, qrVersion, ECC_LOW, payload.c_str());

  int modSize = qrAreaMax / qrcode.size;
  if (modSize < 2) modSize = 2;
  if (modSize > 6) modSize = 6;

  int qrPixelSize = qrcode.size * modSize;
  int startX = (W - qrPixelSize) / 2;
  int startY = topoH + ((qrAreaDispH + 14 - qrPixelSize) / 2);

  // Fundo branco garantido sob o QR
  tft.fillRect(startX - 6, startY - 6, qrPixelSize + 12, qrPixelSize + 12, COR_BRANCO);
  for (uint8_t y = 0; y < qrcode.size; y++) {
    for (uint8_t x = 0; x < qrcode.size; x++) {
      if (qrcode_getModule(&qrcode, x, y)) {
        tft.fillRect(startX + x * modSize, startY + y * modSize, modSize, modSize, COR_PRETO);
      }
    }
  }

  // Valor destacado no rodape
  int yBaseRodape = H - rodapeH;
  tft.fillRect(0, yBaseRodape, W, rodapeH, 0xF7BE);  // Cinza bem claro
  tft.drawLine(0, yBaseRodape, W, yBaseRodape, 0xCE79);

  tft.setTextColor(COR_VERDE_PIX, 0xF7BE);
#ifdef LOAD_GFXFF
  tft.setFreeFont(&FreeSansBold18pt7b);
  tft.drawString(formatarReais(valor), W / 2, yBaseRodape + (H >= 400 ? 34 : 24));
  tft.setFreeFont(NULL);
#else
  tft.setTextSize(W >= 300 ? 2 : 1);
  tft.drawString(formatarReais(valor), W / 2, yBaseRodape + (H >= 400 ? 34 : 24), 4);
  tft.setTextSize(1);
#endif

  tft.setTextColor(0x3186, 0xF7BE);
  tft.drawString("Aponte a camera do seu banco para pagar", W / 2, H - (H >= 400 ? 18 : 13), 2);
}

void desenharTelaPago(double valor, const String& loja) {
  definirLedRgb(false, true, false);  // LED Verde: confirmado!
  int W = tft.width();
  int H = tft.height();

  tft.fillScreen(COR_VERDE_PAGO);
  tft.setTextDatum(MC_DATUM);

  // Circulo branco com check
  int cy = H / 2 - (H >= 400 ? 65 : 44);
  int r = H >= 400 ? 44 : 30;
  tft.fillCircle(W / 2, cy, r, COR_BRANCO);
  tft.drawLine(W / 2 - r / 2, cy, W / 2 - r / 8, cy + r / 2 - 4, COR_VERDE_PAGO);
  tft.drawLine(W / 2 - r / 8, cy + r / 2 - 4, W / 2 + r / 2, cy - r / 3, COR_VERDE_PAGO);
  // Engrossa o traco do check
  for (int dx = -2; dx <= 2; dx++) {
    tft.drawLine(W / 2 - r / 2 + dx, cy, W / 2 - r / 8 + dx, cy + r / 2 - 4, COR_VERDE_PAGO);
    tft.drawLine(W / 2 - r / 8 + dx, cy + r / 2 - 4, W / 2 + r / 2 + dx, cy - r / 3, COR_VERDE_PAGO);
  }

  tft.setTextColor(COR_BRANCO, COR_VERDE_PAGO);
  tft.drawString("PAGAMENTO", W / 2, cy + r + 28, 4);
  tft.drawString("CONFIRMADO!", W / 2, cy + r + 58, 4);

  if (valor > 0) {
    tft.setTextColor(COR_AMARELO, COR_VERDE_PAGO);
    tft.drawString(formatarReais(valor), W / 2, cy + r + 98, 4);
  }

  tft.setTextColor(COR_BRANCO, COR_VERDE_PAGO);
  String agradec = loja.length() ? loja + " agradece!" : "Obrigado pela preferencia!";
  if (agradec.length() > 28) agradec = "Obrigado pela preferencia!";
  tft.drawString(agradec, W / 2, H - 26, 2);
}

void carregarConfigNvs() {
  prefs.begin("cydpix", false);
  cfgSsid     = prefs.getString("ssid", DEFAULT_WIFI_SSID);
  cfgPass     = prefs.getString("pass", DEFAULT_WIFI_PASS);
  cfgApiUrl   = prefs.getString("api",  DEFAULT_API_URL);
  cfgToken    = prefs.getString("tok",  DEFAULT_TOKEN);
  cfgNomeLoja = prefs.getString("loja", DEFAULT_LOJA);
  prefs.end();
}

void salvarConfigNvs(const String& ssid, const String& pass, const String& api, const String& tok, const String& loja) {
  prefs.begin("cydpix", false);
  if (ssid.length() > 0) prefs.putString("ssid", ssid);
  prefs.putString("pass", pass);
  if (api.length() > 0) prefs.putString("api", api);
  if (tok.length() > 0) prefs.putString("tok", tok);
  if (loja.length() > 0) prefs.putString("loja", loja);
  prefs.end();
  carregarConfigNvs();
}

void conectarWifiSeConfigurado(bool forcar = false) {
  if (cfgSsid.length() == 0) return;
  if (!forcar && WiFi.status() == WL_CONNECTED) return;
  unsigned long agora = millis();
  if (!forcar && (agora - ultimaTentativaWifiMs < 15000)) return;
  ultimaTentativaWifiMs = agora;

  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false);
  WiFi.begin(cfgSsid.c_str(), cfgPass.c_str());
}

void aplicarNovoEstado(const String& novoStatus, double novoValor, const String& novoPayload, const String& novaLoja) {
  if (novoStatus == "aguardando_pix" && novoPayload.length() > 10) {
    bool mudou = (estadoAtual != "aguardando_pix") ||
                 (fabs(valorAtual - novoValor) > 0.005) ||
                 (payloadAtual != novoPayload) ||
                 (lojaExibicaoAtual != novaLoja);
    if (!mudou) return;
    estadoAtual = "aguardando_pix";
    valorAtual = novoValor;
    payloadAtual = novoPayload;
    lojaExibicaoAtual = novaLoja;
    desenharTelaPix(payloadAtual, valorAtual, lojaExibicaoAtual);
    return;
  }

  if (novoStatus == "pago") {
    bool mudou = (estadoAtual != "pago") || (fabs(valorAtual - novoValor) > 0.005);
    if (!mudou) return;
    estadoAtual = "pago";
    valorAtual = novoValor;
    payloadAtual = "";
    lojaExibicaoAtual = novaLoja;
    pagoExibidoEmMs = millis();
    desenharTelaPago(valorAtual, lojaExibicaoAtual);
    return;
  }

  if (estadoAtual != "livre") {
    estadoAtual = "livre";
    valorAtual = 0.0;
    payloadAtual = "";
    if (novaLoja.length() > 0) lojaExibicaoAtual = novaLoja;
    desenharTelaIdle();
  }
}

void processarLinhaSerial(const String& linha) {
  String limpa = linha;
  limpa.trim();
  if (limpa.length() == 0) return;

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, limpa);
  if (err) return;

  String cmd = String((const char*)(doc["cmd"] | ""));
  if (cmd == "ping") {
    Serial.println("{\"ack\":\"pong\"}");
    return;
  }

  if (cmd == "config") {
    String nSsid = String((const char*)(doc["ssid"] | ""));
    String nPass = String((const char*)(doc["senha"] | ""));
    String nApi  = String((const char*)(doc["api"] | ""));
    String nTok  = String((const char*)(doc["token"] | ""));
    String nLoja = String((const char*)(doc["loja"] | ""));
    salvarConfigNvs(nSsid, nPass, nApi, nTok, nLoja);
    lastRev = "";
    conectarWifiSeConfigurado(true);
    if (estadoAtual == "livre") desenharTelaIdle();
    Serial.println("{\"ack\":\"config_ok\"}");
    return;
  }

  ultimoComandoUsbMs = millis();

  if (cmd == "pix") {
    double v = doc["valor"] | 0.0;
    String p = String((const char*)(doc["payload"] | ""));
    String l = String((const char*)(doc["loja"] | cfgNomeLoja.c_str()));
    aplicarNovoEstado("aguardando_pix", v, p, l);
    Serial.println("{\"ack\":\"pix_ok\"}");
    return;
  }

  if (cmd == "pago") {
    double v = doc["valor"] | valorAtual;
    String l = String((const char*)(doc["loja"] | cfgNomeLoja.c_str()));
    aplicarNovoEstado("pago", v, "", l);
    Serial.println("{\"ack\":\"pago_ok\"}");
    return;
  }

  if (cmd == "livre") {
    String l = String((const char*)(doc["loja"] | cfgNomeLoja.c_str()));
    aplicarNovoEstado("livre", 0.0, "", l);
    Serial.println("{\"ack\":\"livre_ok\"}");
  }
}

void consultarServidorWifi() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (cfgApiUrl.length() == 0 || cfgToken.length() == 0) return;
  if (millis() - ultimoComandoUsbMs < GUARDA_USB_PRIORIDADE_MS) return;

  String url = cfgApiUrl + "?token=" + cfgToken;
  if (lastRev.length() > 0) {
    url += "&rev=" + lastRev;
  }

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(3500);
  if (!http.begin(client, url)) return;

  int code = http.GET();
  if (code == 200) {
    String body = http.getString();
    JsonDocument doc;
    if (!deserializeJson(doc, body) && doc["ok"]) {
      if (doc["rev"].is<long long>() || doc["rev"].is<long>() || doc["rev"].is<int>()) {
        lastRev = String((long long)doc["rev"].as<long long>());
      } else if (doc["rev"].is<const char*>()) {
        lastRev = String((const char*)doc["rev"]);
      }

      if (!doc["unchanged"]) {
        String st = String((const char*)(doc["status"] | "livre"));
        double val = doc["valor"] | 0.0;
        String pl = String((const char*)(doc["payload"] | ""));
        String lj = String((const char*)(doc["loja"] | cfgNomeLoja.c_str()));
        aplicarNovoEstado(st, val, pl, lj);
      }
    }
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(CYD_BL_PIN, OUTPUT);
  digitalWrite(CYD_BL_PIN, HIGH);

  pinMode(CYD_LED_R, OUTPUT);
  pinMode(CYD_LED_G, OUTPUT);
  pinMode(CYD_LED_B, OUTPUT);
  definirLedRgb(false, false, false);

  carregarConfigNvs();
  lojaExibicaoAtual = cfgNomeLoja;

  tft.init();
  tft.setRotation(0);  // Modo retrato (ideal para balcao)
  desenharTelaIdle();

  conectarWifiSeConfigurado(true);
}

void loop() {
  // 1. Leitura continua da Serial USB (WebSerial do PDV)
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n') {
      processarLinhaSerial(serialBuffer);
      serialBuffer = "";
    } else if (c != '\r') {
      if (serialBuffer.length() < 1024) {
        serialBuffer += c;
      } else {
        serialBuffer = "";
      }
    }
  }

  // 2. Retorno automatico da tela verde "Pago!" para Idle apos 6 segundos
  if (estadoAtual == "pago" && (millis() - pagoExibidoEmMs >= DURACAO_TELA_PAGO_MS)) {
    estadoAtual = "livre";
    valorAtual = 0.0;
    payloadAtual = "";
    desenharTelaIdle();
  }

  // 3. Conexao / Polling Wi-Fi em segundo plano
  conectarWifiSeConfigurado(false);
  if (millis() - ultimaConsultaHttpMs >= INTERVALO_POLL_WIFI_MS) {
    ultimaConsultaHttpMs = millis();
    consultarServidorWifi();
  }
}
