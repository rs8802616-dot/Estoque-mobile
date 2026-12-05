# Display PIX de Balcão — ESP32 Cheap Yellow Display (CYD)

Este firmware transforma o **Cheap Yellow Display (ESP32 CYD)** em uma telinha de balcão automática integrada ao PDV:

- Quando o operador seleciona **PIX** com produtos no Caixa, Carrinho ou Comandas, o CYD exibe o **QR Code PIX** e o **valor em R$**.
- Quando a venda é finalizada (ou confirmada automaticamente via Mercado Pago), o CYD exibe a tela verde **"✓ PAGAMENTO CONFIRMADO!"** por 6 segundos e volta para a tela inicial.
- Funciona **por Wi-Fi** (compatível com **Tablet, Celular e PC** — basta ligar o CYD em um carregador USB comum no balcão) **e também via Cabo USB direto no PC** (Chrome/Edge via WebSerial a `115200 baud`).

---

## Qual ambiente escolher? (Atenção especial à placa da sua foto!)

Nos anúncios do AliExpress é muito comum o título escrever `"3,5 Polegadas 240*320"`, porém **a placa amarela com serigrafia `ESP32-035` atrás (`ESP32-3248S035` 3.5" com USB-C + Micro-USB)** utiliza:

- **Driver:** `ST7796`
- **Resolução real:** `320x480`
- **Backlight:** GPIO `27`
- **Ambiente no PlatformIO:** `cyd_35_st7796` **(padrão já selecionado)**

Se você estiver usando outro modelo de CYD:

| Placa | Tamanho | Driver / Resolução | Backlight | Ambiente PlatformIO |
| :--- | :--- | :--- | :--- | :--- |
| **ESP32-3248S035 (`ESP32-035`)** | 3.5" | `ST7796` / `320x480` | GPIO `27` | `cyd_35_st7796` |
| **ESP32-2432S028 (1 USB)** | 2.8" | `ILI9341` / `240x320` | GPIO `21` | `cyd_28_ili9341` |
| **ESP32-2432S028 (Dual USB)** | 2.8" | `ST7789` / `240x320` | GPIO `21` | `cyd_28_st7789` |

*(Observação: caso alguma placa 3.5" exiba cores invertidas ou tela em branco, tente `cyd_28_ili9341` ou ajuste `TFT_INVERSION_ON` no `platformio.ini`.)*

---

## Passo 1 — Gravar o firmware no ESP32 CYD (Jeito mais fácil: VS Code + PlatformIO)

1. Instale o **VS Code** e a extensão **PlatformIO IDE**.
2. Abra a pasta `firmware/cyd-pix-display/` no VS Code.
3. Conecte o CYD ao computador com um cabo USB de dados (atenção: alguns cabos só carregam energia!).
4. Na barra inferior do PlatformIO, verifique o ambiente (`env:cyd_35_st7796` para a 3.5" da foto) e clique em **Upload (→)**.

*(Alternativa via Arduino IDE: abra `cyd_pix_display_arduino/cyd_pix_display_arduino.ino`, instale `TFT_eSPI`, `ArduinoJson` 7+ e `QRCode`, e configure `User_Setup.h` com `USE_HSPI_PORT`, `MISO=12`, `MOSI=13`, `SCLK=14`, `CS=15`, `DC=2`, `RST=-1`, `BL=27` e `ST7796_DRIVER`.)*

---

## Passo 2 — Configurar o Display PIX no Sistema PDV

1. No sistema web, abra o menu lateral (☰) → **Display PIX (ESP32 CYD)**.
2. Ative a opção **"Exibir QR Code PIX automaticamente no Display CYD"**.
3. Escolha como deseja confirmar pagamentos:
   - **Chave PIX da Loja (Zero Taxa):** usa a sua chave já cadastrada em *Chave PIX da Loja*. Quando você finaliza a venda no PIX, o CYD mostra `"PAGAMENTO CONFIRMADO!"`.
   - **Mercado Pago Automático (opcional):** cole seu `Access Token` de produção do Mercado Pago (`APP_USR-...`), clique em **Testar Token** e **Salvar Configurações**. Nas vendas PIX, clique em **"⚡ Enviar QR PIX Automático p/ Display"**: assim que o cliente pagar, o próprio servidor confirma com o Mercado Pago, mostra **"PAGAMENTO CONFIRMADO!"** na telinha e finaliza a venda no PDV.

---

## Passo 3 — Parear Wi-Fi / USB sem mexer em código

1. Conecte o CYD via cabo USB ao computador.
2. No modal **Display PIX (ESP32 CYD)** do sistema (no Chrome ou Edge), clique em **Conectar CYD via USB**.
3. Clique em **"Gravar Wi-Fi e Token no CYD pelo cabo USB"**, preencha o nome do **Wi-Fi (2.4 GHz)** + **Senha** e clique em **Enviar Wi-Fi + Token para o ESP32 CYD**.
4. O CYD salva tudo na memória interna (NVS). Depois disso você pode desligar do PC e ligar apenas em qualquer **fonte/carregador USB de celular no balcão**, funcionando também quando você operar o PDV pelo **Tablet** ou **Celular**!

*(Se preferir manter ligado no cabo USB do PC sem depender da internet, basta clicar em **Conectar CYD via USB** sempre que abrir o caixa no computador — o sistema envia os QR Codes simultaneamente pelo cabo e pela nuvem.)*
