# Histórico de Mudanças — Como Era Antes vs. Como Está Agora

## 1. QR Code PIX no Cupom de Venda e nas Configurações
- **Como era antes:**
  - O QR Code PIX aparecia na lateral do PDV (`CaixaPdvLateralPanel.tsx`) logo abaixo dos botões de **Forma de Pagamento** e não aparecia no espaço vazio do `CupomVendaModal`.
  - A Chave PIX só existia dentro das **Configurações do Delivery** (`GestaoDeliveryModal.tsx`), impedindo configurar o PIX caso a loja não usasse Delivery.
- **Como está agora:**
  - Removido o `<PixQrCodeBox />` da seleção de pagamento em `CaixaPdvLateralPanel.tsx`.
  - Mantido o `<PixQrCodeBox />` na coluna direita do `CupomVendaModal.tsx` (abaixo de **Largura da Bobina Térmica**) para vendas em PIX.
  - Adicionada a opção **Chave PIX da Loja (QR Code)** dentro de **Configurações & Equipe** (`src/App.tsx`, campo `Supermercado.chavePix` em `src/types.ts`), independente do Delivery e sincronizada automaticamente com `configDelivery.chavePix`.

## 2. Link Exclusivo do Motoboy (`?motoboy=1&pedido=...&token=mto_...`)
- **Como era antes:**
  - Ao despachar um pedido (`App.tsx`), o token `mto_...` só era enviado via Firestore no cliente (que podia falhar silenciosamente), e `GestaoDeliveryModal.tsx` pulava o registro no servidor se o pedido já tivesse `motoboyToken`.
  - `api/motoboy.js` usava `limit: 1` na busca por `numeroPedido` e `App.tsx` iniciava `buscandoPedidoMotoboy` como `false` (causando um flash rápido da tela antes do erro `"Entrega não localizada"`).
- **Como está agora:**
  - Link limpo exibindo apenas o número do pedido: `https://<dominio>/p/<numeroPedido>` (com rewrite em `vercel.json` e suporte retrocompatível a `?p=`, `?e=` e `?motoboy=1`).
  - Por trás, `registrarTokenMotoboyServidor` (`src/lib/authClient.ts`) salva o pedido e `motoboyToken` em `pedidos_delivery` tanto por `GestaoDeliveryModal.tsx` quanto por `CaixaDeliveryPanel.tsx` e `App.tsx`.
  - `api/motoboy.js` busca o pedido ativo no servidor pelo `numeroPedido` (exigindo `motoboyToken` ativo, validade de 12h e expiração LGPD de 5 min após entrega) sem expor o PIN nem textos longos na URL.
  - Em `src/App.tsx`, ao abrir `/p/<numeroPedido>` ou `?p=<numeroPedido>`, o app não reutiliza tokens antigos salvos no `localStorage` de links anteriores do mesmo pedido, limpa caches locais expirados (`motoboy_pedido_<numero>`) e em `src/main.tsx` recarrega automaticamente uma única vez ao ativar o novo Service Worker (`estoque-mobile-pwa-v216`).
  - `MotoboyDeliveryView.tsx` foi reestruturado em `h-[100dvh]` compacto para caber na tela do celular sem precisar rolar.

## 3. Segurança (Auditoria `security-audit`)
- **Como era antes:**
  - `registrar_token_motoboy` em `api/motoboy.js` aceitava chamadas sem autenticação; `confirmar_pin` em pedido entregue não checava expiração LGPD de 5 minutos.
  - `/api/ocr-lote`, `/api/consultar-produto-codigo`, `/api/buscar-produtos-externos` e `/api/si5` rodavam sem sessão obrigatória por padrão; `server.ts` expunha `dist/server.cjs` e `.map` via `express.static`.
  - `firestore.rules` permitia `isDonaApp()` sem `email_verified`, `update` no catálogo global por qualquer usuário logado, alteração de limites por `isAdminLoja`, alteração de vendas/caixas por caixas e criação anônima em `auditoria_login`.
  - `impressaoTermica.ts` não escapava `it.quantidade`; `App.tsx` deixava tokens de rota no `localStorage` após logout e tinha fallback `dona_app`.
- **Como está agora:**
  - Criado `api/_authGuard.js` exigindo sessão autenticada e rate limit nas rotas `/api/*` e `server.ts`, além de cache/validação de EAN em `api/_eanImages.js`.
  - `registrar_token_motoboy` exige sessão da loja dona do pedido; `confirmar_pin` e `chegou_endereco` aplicam expiração LGPD de 5 min.
  - Bundle do Express movido para `dist-server/server.cjs` com bloqueio de `*.map` e `/server.cjs`.
  - `firestore.rules` endurecidas (via `firestore-rules-author`); `renovar_custom_token` valida bloqueio/desativação; `api/nfce.js` restringe `cancelar`/`testar_conexao` e valida `ref`.
  - Escapamento em `impressaoTermica.ts`, limpeza de tokens no logout e remoção de `?token=` na URL em `App.tsx`.

## 4. Limpeza de Lojas de Teste e Cache PWA
- **Como era antes:** havia 5 lojas de teste no Firestore (`adega-delivery-pdv`) e caches antigos no PWA/navegador.
- **Como está agora:** todas as coleções das lojas de teste foram zeradas no Firestore (mantendo o catálogo global de produtos intacto), o Service Worker foi atualizado para `estoque-mobile-pwa-v220` (`public/sw.js`) e `src/main.tsx` executa limpeza automática única do `localStorage` residual (`app_clean_reset_v20261129`).

## 5. Padronização e Harmonização Visual da Coluna Lateral de Delivery com o PDV (`CaixaDeliveryPanel.tsx`)
- **Como era antes:**
  - O container do `CaixaDeliveryPanel.tsx` usava fundo verde-menta (`#f0fdf4`) e borda `#a7f3d0` arredondada em `rounded-3xl`, destoando das abas irmãs `CaixaPdvLateralPanel` e `ComandasPanel`, com cabeçalho duplicando ícones e truncando subtítulo, pílulas coloridas quebrando em 2 linhas e cards verticais grandes.
- **Como está agora:**
  - Container externo em slate-azulado confortável (`#dce3ed`, mesmo tom de fundo do `GestaoDeliveryModal.tsx`), cabeçalho em `#e8eef5` com ícone azul `#0284c7`, barra de busca/filtros em `#eff3f8` com controles brancos destacados e estado vazio suave em `#e8eef5` — evitando excesso de branco na tela e destacando os cards brancos de pedidos, mantendo 100% do funcionamento (`Testar Toque`, `Cardápio`, busca e filtros).
  - Os cards do `CaixaDeliveryPanel.tsx` foram padronizados exatamente na mesma proporção e visual compacto dos cards do `GestaoDeliveryModal.tsx` (faixa superior de status, `[🚲 DELIVERY] #pedido` + badge arredondado de status, cliente + telefone lado a lado, endereço em 1 linha sem repetir complemento duplicado, linha de metadados `data/hora + ANTERIOR/HOJE + pagamento + +taxa ent.`, motivo de cancelamento acima da caixa cinza de itens e rodapé enxuto com valor total, `🖨️`, `NFC-e`, `🗑️` e botões `Aceitar Pedido`, `Link Motoboy`, `Despachar` e `Confirmar Entrega` intactos).
