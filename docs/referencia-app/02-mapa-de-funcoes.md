# Mapa Completo de Funções e Módulos do App

## 1. Autenticação, Perfis e Rotas (`src/App.tsx`, `api/auth.js`, `src/components/TelaLogin.tsx`)
- **Dona do App (`dona_app`):** acessa o portal master (`?portal=master&token=...`), gerencia lojas (`Supermercado`), permissões, limites (`limiteCaixas`, `limiteSupervisores`), bloqueios e logs globais (`CentralAuditoriaModal.tsx`).
- **Admin / Gerente da Loja (`admin_loja`):** acessa configurações da loja, estoque, equipe (`operadores`), delivery, fiscal (`ConfiguracaoFiscalModal.tsx`) e Chave PIX (`modalConfigPixVisivel`).
- **Operadores (`caixa`, `garcom`, `cozinha`):** acessam apenas as áreas liberadas pelas permissões da loja e do cargo.
- **Autenticação no Servidor (`api/auth.js`):** emite cookie `HttpOnly` `em_usuario_auth` (HMAC-SHA256) e Custom Token do Firebase Auth, com lockout persistente em `lockouts_auth` e renovação via `renovar_custom_token`.

## 2. PDV, Caixa, Comandas e Fiado
- **PDV Lateral (`src/components/CaixaPdvLateralPanel.tsx`) & Carrinho (`src/components/CarrinhoVendaModal.tsx`):** busca de produtos, leitor de código de barras USB/Bluetooth e câmera (`@zxing/library`), pesagem de balança EAN-13, formas de pagamento (`pix`, `dinheiro`, `cartao_credito`, `cartao_debito`, `fiado`), emissão opcional de NFC-e.
- **Cupom Não Fiscal (`src/components/CupomVendaModal.tsx`):** pré-visualização térmica 58mm/80mm, impressão térmica (`src/utils/impressaoTermica.ts`), ações de NFC-e e **QR Code PIX** (`PixQrCodeBox`) na coluna direita abaixo de "Largura da Bobina Térmica" quando a venda é em PIX.
- **Caixa (`src/components/GestaoCaixaModal.tsx`):** abertura/fechamento de turno, sangria, suprimento e conferência (`sessoes_caixa`, `movimentacoes_caixa`).
- **Comandas (`src/components/ComandasModal.tsx`):** mesas/comandas locais (`comandas_locais`) com fechamento para venda.
- **Fiado (`src/components/GestaoDevedoresModal.tsx`):** cadastro de clientes devedores (`clientes_devedores`), saldo e quitação.

## 3. Estoque, Catálogo, XML e OCR
- **Estoque (`src/App.tsx`, `src/lib/firestoreSync.ts`):** controle por loja (`lojaId`), lotes, validades (`CentroNotificacoesModal.tsx`), FIFO na venda e pesquisa no catálogo (`ModalPesquisaCatalogo.tsx`, `ConsultaProdutosModal.tsx`).
- **Entrada de Nota (`src/components/EntradaNotaFiscalModal.tsx`, `src/lib/pdfInvoiceParser.ts`):** leitura de chave 44/50 dígitos, XML NF-e e PDF DANFE/NFS-e.
- **APIs Externas de Produtos & OCR (`api/ocr-lote.js`, `api/buscar-produtos-externos.js`, `api/consultar-produto-codigo.js`, `api/si5.js`, `api/_eanImages.js`):** protegidas por sessão autenticada (`api/_authGuard.js`) e rate limit; alimentam busca por EAN e leitura de lote/validade via Gemini.

## 4. Delivery, Cardápio Digital e Motoboy
- **Gestão Delivery (`src/components/GestaoDeliveryModal.tsx`):** painel de pedidos (`pedidos_delivery`), aceite, preparo, despacho, link do motoboy, horários/taxas (`config_delivery`).
- **Cardápio Digital Público (`src/components/CardapioClienteDeliveryModal.tsx`, `src/components/CustomerDeliveryView.tsx`, `api/cliente-delivery.js`):** aberto por `?loja=<slug>`, gera pedidos em ordem sequencial cíclica (`0001` até `1000` por loja via `contadores_pedidos/{lojaId}`), aplica regra de cancelamento padrão Zé Delivery (`pendente` cancela direto no app; após aceite solicita à loja), inclui modal de **Política de Privacidade, Termos de Uso & Exclusão/Anonimização de Dados (LGPD)** e garante isolamento estrito entre clientes (`pedidoId + PIN + lojaId`) e entre lojas.
- **Tela do Motoboy (`src/components/MotoboyDeliveryView.tsx`, `api/motoboy.js`):** aberta via `/p/<loja>/<numeroPedido>` (ou `/p/<numeroPedido>` / `?motoboy=1`); exibe endereço, GPS, status claro de **PIX Já Pago (Não cobrar)** vs **Cobrar na Entrega**, botão "Cheguei ao endereço" (`chegou_endereco`) e confirmação de entrega por PIN (`confirmar_pin`, máx. 5 tentativas, expiração LGPD de 5 minutos após entrega).

## 5. Fiscal (NFC-e) e PIX
- **Configuração Fiscal (`src/components/ConfiguracaoFiscalModal.tsx`, `api/nfce.js`, `src/lib/focusNfeService.ts`):** integração com Focus NFe e Nuvem Fiscal (`testar_conexao`, `emitir`, `consultar`, `cancelar`).
- **Chave PIX da Loja (`src/App.tsx`, `src/components/PixQrCodeBox.tsx`, `src/utils/pixUtils.ts`):** configurável em **Configurações & Equipe → Chave PIX da Loja (QR Code)**, sem depender do Delivery estar ativo, e sincronizada com `configDelivery.chavePix`.

## 6. PWA, Cache e Banco de Dados
- **Service Worker (`public/sw.js` & `src/main.tsx`):** cache offline PWA (`estoque-mobile-pwa-v213`), com limpeza automática de caches antigos na atualização.
- **Firestore (`firestore.rules`, `src/lib/firestoreSync.ts`):** banco multi-tenant isolado por `lojaId`, com regras de segurança para `supermercados`, `lojas_publico`, `operadores`, `estoque`, `vendas`, `pedidos_delivery`, `sessoes_caixa`, `movimentacoes_caixa`, `clientes_devedores`, `comandas_locais`, `logs_auditoria`, `auditoria_login`, `produtos_catalogo` e `catalogo_global`.
