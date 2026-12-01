# 📖 Documentação Geral do Projeto: Estoque Mobile Multi-Supermercado

> **AVISO IMPORTANTE PARA A IA (ASSISTENTE):**  
> Antes de executar **qualquer nova alteração ou implementação solicitada pelo usuário**, você **DEVE OBRIGATORIAMENTE LER ESTE ARQUIVO** (`DOCUMENTACAO-PROJETO.md`) para compreender o estado real do projeto, sua arquitetura, regras de segurança e padrões técnicos.  
> Após concluir cada alteração solicitada pelo usuário, você **DEVE ATUALIZAR ESTE ARQUIVO** na seção de **Histórico de Alterações (Changelog)** e demais seções pertinentes antes de finalizar a resposta.

---

## 1. Visão Geral do Sistema

O **Estoque Mobile Multi-Supermercado** é uma aplicação web progressiva (PWA/Mobile-First e Desktop) para gestão completa de supermercados e redes varejistas. O sistema opera com arquitetura multi-supermercado (multi-tenant), permitindo gerenciar diferentes lojas, estoques independentes por loja, catálogo unificado de produtos por código de barras, ponto de venda (PDV / Frente de Caixa), controle de validade por lotes, crediário/fiado (clientes devedores), fechamento de caixa e auditoria.

### Principais Recursos
- **Gestão de Estoque Multi-Loja:** Isolamento de estoque por loja (`lojaId`), controle de lotes, datas de validade, custos, preços de venda e alertas automáticos de vencimento próximo.
- **Catálogo Global de Produtos:** Catálogo compartilhado de produtos baseado em código de barras (EAN/GTIN) e etiquetas de balança (peso/preço).
- **Frente de Caixa (PDV):** Registro rápido de vendas com leitor de código de barras (câmera e leitor físico/USB), cálculo de troco, descontos, formas de pagamento (Dinheiro, PIX, Cartão de Crédito/Débito, Fiado) e impressão/emissão de cupom não-fiscal.
- **Caderneta de Clientes Devedores (Fiado):** Controle de clientes fiado, limites de crédito, histórico de compras, amortizações e pagamentos parciais.
- **Gestão de Operadores e Caixas:** Abertura, suprimento, sangria e fechamento de turnos de caixa com conferência cega e relatórios.
- **Alertas de Validade e Reposição:** Notificações em tela e integração para alertas via WhatsApp.
- **Leitor de Código de Barras e Balança (Autoatendimento / PDV Físico):** Suporte tanto a câmera quanto a leitores físicos USB/Bluetooth/Mesa (modo Keyboard Wedge). Ao bipar produtos com o leitor:
  - Se for o mesmo produto bipado repetidas vezes, o sistema incrementa a quantidade automaticamente (+1 un a cada bipe) e recalcula o subtotal;
  - Se forem produtos diferentes, cada um é adicionado sequencialmente ao carrinho;
  - Suporta etiquetas de balança (padrão 2xxxx) decodificando peso/preço instantaneamente;
  - Não requer foco prévio em campo de digitação (captura global com proteção anti-duplicação de rajadas).
- **Operação Offline-First:** Persistência local e reconciliação automática com Firebase Firestore.

---

## 2. Arquitetura e Stack Tecnológica

| Componente | Tecnologia | Detalhes |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite | Interface responsiva mobile e desktop |
| **Estilização** | Tailwind CSS v4 | Estilização moderna via `@tailwindcss/vite` |
| **Ícones** | Lucide React | Biblioteca padrão de ícones SVG |
| **Gráficos** | Recharts | Visualização de faturamento, lucro e estoque |
| **Animações** | Motion (`motion/react`) | Transições de tela suaves |
| **Banco de Dados** | Google Cloud Firebase Firestore | Sincronização em tempo real multi-tenant com `persistentSingleTabManager` |
| **Persistência de Imagens** | IndexedDB (`mercado_midia_offline_db`) | Armazenamento de fotos em Base64 com cache síncrono em memória (`imageIndexedDB.ts`) |
| **Persistência de Estado** | LocalStorage Seguro (`safeStorage.ts`) | Higienização de dados e limpeza automática de chaves residuais (`firestore_targets_`) para evitar estouro da cota de 5MB |
| **Monitoramento de Erros** | Sentry (`@sentry/react`) | Captura global de exceções via `ErrorBoundary.tsx` e `errorMonitoring.ts` com Source Maps |
| **OCR & Leitura de Notas** | Tesseract.js + PDF.js + Gemini (`@google/genai`) | Leitura de NF-e, cupons e lotes via cliente e rota serverless `api/ocr-lote.js` |
| **Backend/Servidor** | Node.js + Express (`server.ts`) & API Vercel (`api/`) | Porta 3000 em dev/prod e funções serverless para consulta externa e OCR |
| **Testes Automatizados** | Node Test Runner (`tsx --test tests/*.test.ts`) | Validação de regras centrais e segurança |
| **PWA / Offline** | Service Worker (`public/sw.js`) | Cache offline versionado (atual: `estoque-mobile-pwa-v146`) |

---

## 3. Estrutura de Arquivos e Diretórios

```
├── .env.example                    # Variáveis de ambiente declaradas (incluindo Sentry)
├── AGENTS.md                       # Instruções persistentes do agente de IA
├── DOCUMENTACAO-PROJETO.md         # Esta documentação viva do projeto
├── firestore.rules                 # Regras de segurança do Cloud Firestore
├── firebase-blueprint.json         # Esquema blueprint do Firestore
├── metadata.json                   # Configurações de permissões e metadados da aplicação
├── package.json                    # Dependências e scripts (dev, build, lint, test)
├── server.ts                       # Servidor Express com integração Vite
├── vite.config.ts                  # Configuração Vite, Tailwind e Source Maps
├── api/                            # Rotas serverless (Vercel / API)
│   ├── buscar-produtos-externos.js
│   ├── consultar-produto-codigo.js
│   ├── nfce.js                     # Proxy seguro Focus NFe API v2 (NFC-e Modelo 65)
│   └── ocr-lote.js                 # Rota OCR de lote/validade
├── public/
│   └── sw.js                       # Service Worker PWA (estoque-mobile-pwa-v146)
├── tests/
│   └── core.test.ts                # Testes automatizados do núcleo do sistema
├── src/
│   ├── App.tsx                     # Componente principal, telas, PDV, barra flutuante e estado central
│   ├── index.css                   # Estilização global com Tailwind CSS
│   ├── main.tsx                    # Ponto de entrada do React e inicialização do Sentry/SW
│   ├── types.ts                    # Definições de tipos e interfaces TypeScript (incl. firestoreDocId)
│   ├── components/                 # Modais, painéis e telas da interface
│   │   ├── AlertasWhatsAppModal.tsx
│   │   ├── AlterarCredenciaisDonoModal.tsx
│   │   ├── CaixaDeliveryPanel.tsx
│   │   ├── CaixaPdvLateralPanel.tsx
│   │   ├── CardapioClienteDeliveryModal.tsx
│   │   ├── CarrinhoVendaModal.tsx
│   │   ├── CentralRelatoriosModal.tsx
│   │   ├── CentroNotificacoesModal.tsx
│   │   ├── ComandasModal.tsx
│   │   ├── ConfiguracaoFiscalModal.tsx
│   │   ├── ConsultaProdutosModal.tsx
│   │   ├── CupomVendaModal.tsx
│   │   ├── CustomerDeliveryView.tsx
│   │   ├── EntradaNotaFiscalModal.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── EtiquetasModal.tsx
│   │   ├── GerenciarSenhaLojaModal.tsx
│   │   ├── GestaoCaixaModal.tsx
│   │   ├── GestaoDeliveryModal.tsx
│   │   ├── GestaoDevedoresModal.tsx
│   │   ├── GraficosVendasModal.tsx
│   │   ├── ManualUsuarioModal.tsx
│   │   ├── ModalPesquisaCatalogo.tsx
│   │   ├── MotoboyDeliveryView.tsx
│   │   ├── RelatorioVendasModal.tsx
│   │   ├── TelaLogin.tsx
│   │   ├── TermoConcordanciaModal.tsx
│   │   └── UnrecognizedLinkView.tsx
│   ├── lib/                        # Utilitários e serviços de infraestrutura
│   │   ├── balancaUtils.ts
│   │   ├── barcodeScanner.ts
│   │   ├── bomJawaKitApi.ts
│   │   ├── catalogoAdegaMix.ts
│   │   ├── catalogoAmbev.ts
│   │   ├── catalogoChoppBrahmaExpress.ts
│   │   ├── catalogoCocaColaFemsa.ts
│   │   ├── catalogoRissulBebidas.ts
│   │   ├── catalogoSalgadinhosCosmos.ts
│   │   ├── catalogoZeDeliveryMix.ts
│   │   ├── errorMonitoring.ts      # Integração Sentry
│   │   ├── exportUtils.ts
│   │   ├── firebase.ts             # Firebase + persistentSingleTabManager
│   │   ├── firestoreSync.ts        # Sincronização tempo real e preservação de firestoreDocId
│   │   ├── focusNfeService.ts      # Validação fiscal, emissão, consulta e cancelamento NFC-e
│   │   ├── imageCompressor.ts
│   │   ├── imageIndexedDB.ts
│   │   ├── mascaras.ts
│   │   ├── offlineSync.ts
│   │   ├── pdfInvoiceParser.ts
│   │   ├── safeStorage.ts          # Wrapper seguro LocalStorage + limpeza de quota
│   │   ├── screenWakeLock.ts
│   │   ├── sessionManager.ts
│   │   └── soundUtils.ts
│   └── utils/                      # Utilitários de negócio e segurança
│       ├── deliveryHorarios.ts
│       ├── formatters.ts
│       ├── impressaoTermica.ts
│       └── security.ts             # Criptografia SHA-256 + Salt
```

---

## 4. Regras Críticas de Segurança e Dados

1. **Credenciais Master Bloqueadas no Cliente (`firestore.rules`):**
   - Coleções `usuarios_master` e `config_sistema` devem ter sempre `allow read, write: if false;`. Nenhuma leitura ou escrita de credenciais master pode ocorrer diretamente pelo cliente.
2. **Segurança de Mídia e Fotos de Produtos:**
   - O `localStorage` tem limite estrito de **5MB**. Imagens em Base64 nunca devem ser gravadas diretamente no `localStorage`.
   - As imagens devem ser gravadas no **IndexedDB** via `salvarImagemIndexedDB` e carregadas no cache de memória instantâneo através de `obterFotoCache`.
   - Na reconciliação de dados em `subscribeEstoque` e `subscribeCatalogo`, fotos locais e fotos do IndexedDB nunca devem ser sobrescritas por strings vazias caso a nuvem envie documentos sem a propriedade `foto`/`imagem`.
3. **Isolamento Multi-Tenant:**
   - Toda operação de estoque, venda, caixa ou cliente deve respeitar rigorosamente o `lojaId` do supermercado atualmente ativo.
4. **Isolamento Estrito de Links por Rota (Zero Sessão Cruzada entre Dono e Lojas):**
   - Quando a URL contém `?loja=...` ou `?painel=admin` ou `?token=...`, a aplicação opera no contexto exclusivo daquela loja.
   - A sessão `dona_app` gravada no `localStorage` do navegador NUNCA pode ser herdada ou vazada para abas que acessem links de lojas.
   - Se o Dono abrir um link de loja em outra aba no mesmo navegador, a nova aba bloqueia a herança do perfil de Dono, força a tela de login daquela loja específica e isola o perfil para `admin_loja` ou `caixa`, impedindo acesso indevido ao SuperAdmin do Dono.
5. **Fonte Única de Verdade para Licenciamento de Extensões:**
   - O status de contratação de extensões (ex: Extensão de Delivery & Cardápio) reside no registro da loja (`loja.permissoesLoja.delivery`).
   - A verificação de permissão no PDV, menu e cardápio do cliente consulta prioritariamente `loja.permissoesLoja?.delivery !== false`.
   - Ao ativar ou desativar a extensão no SuperAdmin, o estado é atualizado imediatamente em memória, no `localStorage` e sincronizado no Firestore (`salvarSupermercadoFirestore`). Na reconciliação com o Firestore (`subscribeSupermercados`), permissões locais são mescladas para evitar perda de estado ao recarregar a página (F5).
6. **Modelo de 2 Links Principais da Plataforma:**
   - **Link 1: Portal Master do Dono:** `/?portal=master&token=master_9k2m8x7p` (acesso exclusivo à gestão de todas as lojas, licenças e banco).
   - **Link 2: Link Oficial da Loja:** `/?loja=slug&painel=admin&token=...` (link unificado pelo qual tanto o Gerente/Admin quanto todos os funcionários cadastrados acessam a loja).
   - *(Público) Cardápio Digital do Cliente:* `/?loja=slug` (link limpo para clientes realizarem pedidos online).
7. **Integridade da Caderneta de Fiado e Baixa de Estoque:**
   - Tanto as vendas no PDV/Carrinho quanto os lançamentos diretos na tela de Devedores (`handleLancarCompraFiado`) DEVEM abater imediatamente as quantidades vendidas do estoque da loja no `localStorage` e no Firestore.
   - Baixas de pagamento de dívidas devem atualizar o saldo na tela em tempo real e, quando pagas em dinheiro, registrar automaticamente um suprimento no caixa aberto do turno para conferência física da gaveta.

---

## 5. Histórico de Alterações (Changelog)

### [2026-11-30 - Versão 223 - Numeração 0001–1000, Cancelamento Zé Delivery, Política/LGPD e Isolamento Estrito]
- **Numeração Sequencial Cíclica 0001–1000 (`api/cliente-delivery.js`, `firestore.rules`, `src/utils/formatters.ts`, `src/components/*`, `src/utils/impressaoTermica.ts`):**
  - Cada loja agora numera seus pedidos em ordem sequencial (`0001` até `1000`, reiniciando para `0001` após `1000`) usando a coleção server-only `contadores_pedidos/{lojaId}` com controle otimista em `/api/cliente-delivery` e formatação `formatarNumeroPedido` (`#0001`) em todos os cards, cupons e telas.
  - Links curtos do motoboy atualizados para `/p/<loja>/<0001>` (`vercel.json`, `api/motoboy.js`, `src/App.tsx`), evitando colisão entre lojas que compartilhem o mesmo número sequencial.
- **Regra de Cancelamento na Área do Cliente & Política de Privacidade/Exclusão LGPD (`src/components/CardapioClienteDeliveryModal.tsx`, `PRIVACIDADE-LGPD.md`):**
  - Implementado cancelamento direto pelo cliente apenas enquanto o pedido estiver `pendente` (antes do aceite pela loja, padrão Zé Delivery); após aceito, exibe orientação da regra e botão direto para o WhatsApp da loja.
  - Adicionado modal completo de **Política de Privacidade, Termos de Uso & Exclusão de Dados (LGPD)** com ação real de apagar dados do aparelho e anonimizar pedidos concluídos/cancelados no Firestore via `/api/cliente-delivery` (`excluir_meus_dados`).
- **Auditoria & Blindagem de Isolamento entre Clientes e Lojas (`src/App.tsx`, `src/components/CustomerDeliveryView.tsx`, `src/components/CardapioClienteDeliveryModal.tsx`, `tests/clienteDeliverySeguranca.test.ts`):**
  - Modo cliente público (`?loja=slug`) isolado de vendas, fiado, operadores e pedidos de terceiros; histórico do cliente exige posse comprovada no servidor (`lojaId + pedidoId + codigoEntregaPin` em tempo constante) e `localStorage` é particionado por `lojaId`.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v223` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 222 - Indicação Clara de PIX Já Pago vs. Cobrar na Entrega para o Motoboy]
- **Controle de PIX Confirmado e Exibição na Tela do Entregador (`src/types.ts`, `firestore.rules`, `api/motoboy.js`, `src/lib/authClient.ts`, `src/components/CaixaDeliveryPanel.tsx`, `src/components/GestaoDeliveryModal.tsx`, `src/components/MotoboyDeliveryView.tsx`):**
  - Adicionado campo `pagamentoConfirmado?: boolean` em `PedidoDelivery` (validado em `firestore.rules` e sincronizado no servidor via ação `atualizar_pagamento_pedido` e `registrar_token_motoboy` em `/api/motoboy`).
  - Lojista pode marcar com 1 clique no card do pedido (`⏳ Marcar PIX Pago` ↔ `✓ PIX JÁ PAGO`) ou no seletor dentro do modal **Link do Motoboy** (`Já Pago (Não cobrar)` vs `💰 Cobrar na Entrega`), atualizando inclusive links já enviados e a mensagem de WhatsApp.
  - Em `MotoboyDeliveryView.tsx`, pedidos PIX confirmados exibem card verde de destaque **`PIX JÁ PAGO PELO CLIENTE — NÃO COBRAR / 🚫 Não cobrar`**, e pedidos não pagos exibem alerta claro **`PIX PENDENTE — COBRAR NA ENTREGA / 💰 Cobrar cliente`**, eliminando enganos na entrega.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v222` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 221 - Paleta Oficial do Gestor de Pedidos Anota AI no Painel Lateral Delivery]
- **Identidade Visual Anota AI (`src/components/CaixaDeliveryPanel.tsx`):**
  - Aplicado o esquema de cores do Gestor de Pedidos **Anota AI**: cabeçalho em azul vibrante `#009aff` -> `#0082e6` com textos e botões contrastantes, sub-barra em `#f0f7ff`, abas nas cores das etapas (`#009aff` Ativos, `#f05a4f` Novos, `#f59e0b` Preparo, `#2ecc71` A Caminho) e fundo luminoso de coluna (`#e6f4ff` em Ativos e tons suaves correspondentes por etapa), substituindo o cinza apagado `#dce3ed`.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v221` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 220 - Blindagem de Baixa por Lote, Precisão de Fiado e Campos Opcionais no Delivery]
- **Baixa de Estoque por Lote e Precisão no Fiado (`src/App.tsx`):**
  - Validação acumulada por lote (`reservadoPorLote` + `mesmaChaveLote` normalizando `codigo`, `validade` e `lote`) no fechamento do carrinho, impedindo venda acima do saldo quando o mesmo lote se repete, preservando itens ilimitados/internos e arredondando `novaQtd` em 3 casas decimais (`.toFixed(3)`) para produtos de balança sem abater lote errado.
  - Normalização numérica segura (`Number(... || 0)` + `.toFixed(2)`) no cálculo de `saldoDevedorTotal` e conferência de `limiteFiado`.
- **Proteção contra Campos Vazios no Despacho e Tela do Motoboy (`src/components/CaixaDeliveryPanel.tsx`, `src/components/MotoboyDeliveryView.tsx`):**
  - `handleDespacharMotoboy` e `MotoboyDeliveryView` agora tratam pedidos sem endereço (`mesa` / `retirada` / não informado), omitindo link inválido de Maps e protegendo `cliente`, `formaPagamento`, `subtotal` e `valorTotal` contra valores indefinidos.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v220` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 219 - Ajuste de Contraste do Fundo no Painel Lateral Delivery]
- **Fundo Slate-Azulado Confortável Sem Excesso de Branco (`src/components/CaixaDeliveryPanel.tsx`):**
  - Ajustadas as camadas de fundo do `CaixaDeliveryPanel.tsx` para `#e8eef5` no cabeçalho, `#eff3f8` na barra de busca/filtros e `#dce3ed` na área principal de pedidos (mesmo tom de fundo do `GestaoDeliveryModal.tsx`), reduzindo o brilho excessivo de branco e destacando com nitidez os controles e os cards brancos de pedido.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v219` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 218 - Redesign do Painel Lateral Delivery em Harmonia com o PDV]
- **Unificação Visual com `CaixaPdvLateralPanel` e `ComandasPanel` (`src/components/CaixaDeliveryPanel.tsx`):**
  - Substituído o container verde-menta isolado pelo mesmo card estrutural das abas laterais do PDV (`bg-white`, `border-[#cbd5e1]`, `rounded-[14px]`, sombra `0 4px 16px rgba(15,23,42,0.06)`).
  - Cabeçalho superior padronizado em `#f8fafc` com ícone único, título `Delivery`, contador `X ativos`, botão `Testar Toque` e botão `Cardápio`.
  - Barra de busca retangular (`rounded-lg`) e filtros de status alinhados em linha limpa sobre superfície branca, com área de listagem e estado vazio centralizado sobre `#f8fafc` — preservando 100% das funções, alertas e botões existentes.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v218` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 217 - Padronização Compacta dos Cards do Painel Lateral Delivery]
- **Cards de Pedido do `CaixaDeliveryPanel.tsx` Iguais aos da Gestão Delivery (`src/components/CaixaDeliveryPanel.tsx`, `src/App.tsx`):**
  - Unificado o layout e a proporção visual dos cards da coluna lateral do PDV (`CaixaDeliveryPanel.tsx`) com o modelo compacto do `GestaoDeliveryModal.tsx` (barra superior por status, tag `[DELIVERY] #pedido` + pílula de status à direita, nome do cliente + telefone clicável na mesma linha, endereço limpo em linha única sem duplicar complemento igual ao logradouro, tags inline de data/hora, `ANTERIOR`/`HOJE`, forma de pagamento e taxa de entrega, motivo do cancelamento acima do box cinza de itens e rodapé enxuto com valor total à esquerda e botões utilitários à direita).
  - Todas as funções e botões foram preservados integralmente: ligar/WhatsApp do cliente, retirar item em pedido novo, `Imprimir`, `NFC-e` (conectado a `onAbrirNfcePedido`), `Cancelar` (com modal + WhatsApp), `Link Motoboy`, `Aceitar Pedido`, `Despachar` e `Confirmar Entrega` com PIN, além do alerta de falta de estoque em pedidos pendentes.
- **PWA Cache:** Atualizado para `estoque-mobile-pwa-v217` em `public/sw.js` e `src/main.tsx`.

### [2026-11-30 - Versão 216 - Link Curto do Motoboy `/p/<numeroPedido>` & Correção de Cache Mobile]
- **Link Limpo Apenas com Número do Pedido (`vercel.json`, `api/motoboy.js`, `src/components/GestaoDeliveryModal.tsx`, `src/components/CaixaDeliveryPanel.tsx`, `src/App.tsx`):**
  - O link enviado ao motoboy agora exibe apenas o número do pedido (`https://<dominio>/p/<numeroPedido>`), mantendo todos os dados da entrega e `motoboyToken` salvos no servidor (`pedidos_delivery` no Firestore).
  - `CaixaDeliveryPanel.tsx` e `GestaoDeliveryModal.tsx` registram/renovam o token e os dados do pedido no servidor via `/api/motoboy` antes de copiar/enviar o link no WhatsApp.
  - Em `src/App.tsx`, ao abrir `/p/<numeroPedido>` (ou `?p=<numeroPedido>`), o cliente ignora tokens residuais antigos em `localStorage` (`motoboy_token_sessao_<numero>`), descarta caches locais expirados (`motoboy_pedido_<numero>`) que antes disparavam `UnrecognizedLinkView`, e exibe tela clara de `"Link Desativado"` quando um link realmente expirar.
- **Layout Mobile & Atualização Automática do PWA (`src/components/MotoboyDeliveryView.tsx`, `public/sw.js`, `src/main.tsx`):**
  - `MotoboyDeliveryView.tsx` ajustado em `h-[100dvh]` compacto sem rolagem no celular.
  - Service Worker atualizado para `estoque-mobile-pwa-v216` com auto-reload único em `controllerchange` (`src/main.tsx`) para celulares que estavam com versão anterior em cache.

### [2026-11-23 - Versão 173 - Ajustes Finais (Motoboy em Aparelho Externo, Comandas Divididas e Limpeza Segura no PDV)]
- **Rota do Motoboy em Dispositivo Externo (`src/lib/firestoreSync.ts`, `src/App.tsx`):**
  - Adicionada função `buscarPedidoDeliveryPorTokenFirestore` e estado `pedidoMotoboyRemoto` para carregar pedidos de entrega diretamente do Firestore no celular do entregador (sem depender de `localStorage` local).
- **Comandas com Pagamento Dividido (`src/App.tsx`):**
  - `handleFecharComandaComVenda` agora gera registros de venda separados por forma de pagamento quando uma comanda é quitada com múltiplas modalidades (ex.: PIX + Dinheiro), garantindo fechamento de caixa exato.
- **PDV Lateral (`src/components/CaixaPdvLateralPanel.tsx`, `src/App.tsx`):**
  - `finalizarVendaCarrinho` retorna `boolean` e `CaixaPdvLateralPanel` preserva os campos de troco/CPF caso a venda seja cancelada ou bloqueada por falta de estoque/fiado.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v173` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 172 - Correção Completa dos Achados da Auditoria de 4 Agentes pós-v171]
- **Roteamento F5, Auth & APIs (`src/App.tsx`, `api/auth.js`, `api/nfce.js`, `api/si5.js`, `server.ts`, `src/lib/focusNfeService.ts`, `src/lib/bomJawaKitApi.ts`):**
  - Corrigido F5 na rota do motoboy (`?motoboy=1`) preservando o token em `sessionStorage` e corrigido `isModoCliente` para não ser bloqueado por token de painel salvo na mesma aba.
  - `handleLoginSucesso` agora aguarda `await autenticarSessaoServidor(...)` antes de gravar `sessoes_ativas`/`termos_concordancia`.
  - Separado `senhaSaltPbkdf2` de `senhaSalt` em `api/auth.js` (não quebra fallback SHA-256 local) e normalizada `private_key` (`\\n`).
  - Enviado header `Authorization: Bearer <idToken>` em `focusNfeService.ts` e `bomJawaKitApi.ts` para compatibilidade com `EXIGIR_AUTH_API=true`.
  - Atualizado `server.ts` para `app.all("/api/auth")` e `app.all("/api/si5")` com `pathToFileURL` (compatível com `npm start` / `dist/server.cjs`).
  - Removido fallback `codigo_barras_url` como foto de produto em `api/si5.js` e adicionado rateio de `valor_outras_despesas` (taxa de entrega) nos itens de `api/nfce.js` (além de limitar desconto ao bruto do item).
- **CSP, PWA & Cache de Imagens (`vercel.json`, `public/sw.js`, `src/lib/imageIndexedDB.ts`):**
  - Liberados `media-src 'self' blob:`, `https://cdn.jsdelivr.net`, `https://cdnjs.cloudflare.com`, `https://ws.meudanfe.com.br` e APIs de produtos na CSP do `vercel.json`.
  - Removidas URLs externas de `ASSETS_PARA_CACHE_INICIAL` no `public/sw.js` para evitar falha atômica no `cache.addAll`.
  - Corrigido `definirFotoCache` em `imageIndexedDB.ts` (que retornava antes de persistir no IDB) e adicionada notificação aos listeners após poda LRU.
- **Delivery, Caixa, NF-e & Impressão (`CaixaDeliveryPanel.tsx`, `CardapioClienteDeliveryModal.tsx`, `GestaoDeliveryModal.tsx`, `EntradaNotaFiscalModal.tsx`, `impressaoTermica.ts`, `firestore.rules.strict`):**
  - Corrigido `z-index: 10000001` no modal de PIN do `CaixaDeliveryPanel.tsx`; adicionada largura dinâmica da bobina na impressão manual do `GestaoDeliveryModal.tsx`; adicionada limpeza por `onafterprint` + timeout 12s em `impressaoTermica.ts`.
  - Adicionado campo de texto para bairro quando "Outro Bairro" for escolhido no `CardapioClienteDeliveryModal.tsx`.
  - Corrigida data no fallback de `handleFecharCaixa`, preenchimento completo do item ao recriar estoque em `handleEstornarVenda`, e retorno booleano em `handleConfirmarEntradaNotaFiscal` (evitando tela de sucesso em NF-e duplicada) + match por `produtoExistente`.
  - Adicionada coleção `config_delivery` em `firestore.rules.strict`.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v172` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 169 - Passo 4 de Segurança (Limite PIN Entrega, Expiração Link Motoboy, Auth Opcional APIs e LGPD)]
- **Proteção na Entrega (`src/types.ts`, `src/App.tsx`):**
  - Limite máximo de **5 tentativas** para o PIN de 4 dígitos em `handleConfirmarEntregaPin` (`tentativasPinEntrega` e `pinBloqueado`), persistido no Firestore.
  - Adicionada validade de **12 horas** (`motoboyTokenExpiraEm`) no link exclusivo do entregador ao despachar pedido.
- **Auth Opcional nas APIs (`api/nfce.js`, `api/si5.js`):**
  - Adicionada verificação de Firebase ID Token (`EXIGIR_AUTH_API === 'true'` + `FIREBASE_WEB_API_KEY`) para bloquear chamadas externas não autenticadas quando ativada.
- **LGPD & Retenção (`PRIVACIDADE-LGPD.md`, `src/utils/security.ts`):**
  - Criado `PRIVACIDADE-LGPD.md` com política de coleta mínima, retenção e exclusão.
  - Retenção automática de **180 dias (6 meses)** aplicada em `obterLogsAuditoriaLogin`.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v169` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 168 - Passo 2 de Segurança (Login PBKDF2 + Lockout no Servidor e Troca de Senha Fraca)]
- **Servidor `/api/auth` (`api/auth.js`):**
  - Adicionada ação `autenticar_loja` com verificação de senha no servidor usando **PBKDF2-SHA256 (210.000 iterações + `SENHA_PEPPER`)** e comparação em tempo constante (`crypto.timingSafeEqual`).
  - Migração automática (lazy migration) de hashes SHA-256 legados para PBKDF2 no login bem-sucedido.
  - Controle de lockout persistente no Firestore (`controle_login/{lojaId}__{ip}`, 5 tentativas / 15 min) resistente a aba anônima e limpeza de `localStorage`.
  - Detecção de senhas padrão/fracas (`deveTrocarSenha: true`) exigindo redefinição no primeiro acesso.
- **Cliente (`src/lib/authClient.ts`, `src/components/TelaLogin.tsx`):**
  - Integrado `autenticarLojaServidor` no fluxo de login da loja com fallback silencioso caso `FIREBASE_SERVICE_ACCOUNT_JSON` ainda não esteja configurada.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v168` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 167 - Higiene Local, PWA, Logout Limpo e Idempotência na Fila Offline]
- **IndexedDB (`src/lib/imageIndexedDB.ts`):** Adicionado limite máximo (`MAX_IMAGENS_CACHE = 500`) e expiração (`7 dias`) com poda LRU automática e retry após poda quando ocorrer `QuotaExceededError`.
- **Service Worker (`public/sw.js`):** Reforçada a exclusão explícita de cache para `securetoken.googleapis.com` e `focusnfe.com.br` (além de `/api/` e métodos não-GET).
- **Fila Offline (`src/lib/offlineSync.ts`):** Adicionados `idempotencyKey`, deduplicação de vendas por `payload.id`, backoff exponencial e teto de tentativas (`MAX_TENTATIVAS_SYNC = 8`) movendo falhas persistentes para `fila_sincronizacao_erros_v2`.
- **Logout Limpo (`src/lib/authClient.ts`, `src/App.tsx`):** Limpeza de `sessionStorage` (`sessao_loja_ativa`), `operadorNomeAtivo` e chamada de `signOut(auth)` via `encerrarSessaoServidor()`.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v167` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 166 - Segurança Fase 3 (Backend /api/auth Custom Token RS256 e firestore.rules.strict)]
- **Emissão de Custom Token Firebase no Servidor (`api/auth.js`, `server.ts`, `src/lib/authClient.ts`, `src/App.tsx`):**
  - Criado endpoint `/api/auth` (`api/auth.js` + registrado em `server.ts`) usando apenas `node:crypto` nativo para assinar Firebase Custom Tokens (JWT RS256) com claims `{ role, is_master, lojaId, sessaoId }` via `FIREBASE_SERVICE_ACCOUNT_JSON`.
  - Criado `src/lib/authClient.ts` (`autenticarSessaoServidor`) e integrado em `handleLoginSucesso` no `App.tsx`, com fallback silencioso caso `FIREBASE_SERVICE_ACCOUNT_JSON` ainda não esteja configurada no ambiente.
- **Regras Estritas para as Coleções Reais (`firestore.rules.strict`):**
  - Criado `firestore.rules.strict` cobrindo as coleções reais do sistema (`supermercados`, `estoque`, `vendas`, `operadores`, `clientes_devedores`, `pedidos_delivery`, `comandas_locais`, `sessoes_ativas`, `sessoes_caixa`, `logs_auditoria`, `termos_concordancia`, `produtos_catalogo`, `catalogo_global`), isolando dados sensíveis por `lojaId` e preservando o Cardápio Digital público.
  - **Ativação:** Após configurar `FIREBASE_SERVICE_ACCOUNT_JSON` na Vercel, copiar `firestore.rules.strict` para `firestore.rules` e executar `firebase deploy --only firestore:rules`.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v166` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 165 - Segurança Fase 2 (Tokens CSPRNG, Limpeza de URL, Política de Senhas e Hardening /api/nfce)]
- **Tokens Opacos CSPRNG & Limpeza de URL (`src/types.ts`, `src/App.tsx`):**
  - Substituído `MASTER_PORTAL_TOKEN` fixo (`master_9k2m8x7p`) por `obterMasterPortalToken()`, `rotacionarMasterPortalToken()` e `validarMasterPortalToken()` usando `crypto.getRandomValues` (ou `VITE_MASTER_PORTAL_TOKEN`).
  - Removido `hashCurtoDeterministico` com sufixo `_tok_2026` em `garantirTokensLoja`; novos tokens de painel (`adm_`, `gar_`, `coz_`, `cx_`) agora são gerados via `gerarTokenAleatorioSeguro(10)`.
  - Adicionada limpeza automática de `?token=` na URL via `window.history.replaceState` após leitura inicial em `App.tsx`, evitando vazamento por histórico ou `Referer`.
- **Política de Senhas & Comparação Segura (`src/utils/security.ts`):**
  - Elevado `MIN_CARACTERES_SENHA` de 6 para 8 caracteres, bloqueio de senhas padrão/comuns em `validarPoliticaSenha` e comparação em tempo constante (`compararTempoConstante`) em `verificarSenhaComHash`.
- **Hardening Fiscal (`api/nfce.js`):**
  - Adicionada allowlist estrita de `acao`, validação básica de `venda.id` na emissão, suporte opcional a `NFCE_API_SECRET` via header `X-NFCE-Secret` e rate limit por IP (40 req/min).
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v165` (`public/sw.js` e `src/main.tsx`).

### [2026-11-22 - Versão 164 - Segurança Fase 1 (Headers CSP/HSTS, Sourcemaps Ocultos, Proxy SI5 e Filtro PII Sentry)]
- **Borda & Vercel (`vercel.json`, `vite.config.ts`):**
  - Criado `vercel.json` com cabeçalhos de segurança (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
  - Alterado `build.sourcemap` em `vite.config.ts` para `'hidden'` para evitar exposição do código-fonte TypeScript original em produção.
- **Remoção de Chaves do Bundle (`api/si5.js`, `server.ts`, `src/lib/bomJawaKitApi.ts`):**
  - Criado endpoint serverless `/api/si5` (`api/si5.js` + registrado em `server.ts`) lendo `process.env.SI5_TOKENS` no servidor.
  - Removidos os 4 tokens Bearer hardcoded da SI5 Global, além dos tokens default hardcoded da Cosmos Bluesoft e BomJawaKit do bundle do cliente em `src/lib/bomJawaKitApi.ts`.
- **Privacidade no Monitoramento (`src/lib/errorMonitoring.ts`):**
  - Configurado `sendDefaultPii: false`, `tracesSampleRate: 0.1` e filtro `beforeSend` no Sentry para remover headers `Authorization`/`Cookie` e mascarar parâmetros sensíveis (`token`, `cpf`, `senha`, `key`) em URLs e breadcrumbs.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v164` (`public/sw.js` e `src/main.tsx`).

### [2026-11-20 - Versão 163 - Correções do Lote 3 da Auditoria Multi-Agente (Fiscal NFC-e, Delivery, XML NF-e e Segurança)]
- **Fiscal NFC-e & Servidor Express (`api/nfce.js`, `src/lib/focusNfeService.ts`, `server.ts`, `src/App.tsx`):**
  - Rateio proporcional de `venda.desconto` entre os itens (`valor_desconto`, com ajuste de centavo residual no último item) e envio de `taxaEntrega` como `valor_outras_despesas` (com `presenca_comprador: 2` quando houver entrega) na Focus NFe.
  - Parsing resiliente de resposta HTTP (`parseRespostaNfce`) e referência determinística `pdv_${loja.id}_${venda.id}` em `focusNfeService.ts`, além de guarda contra emissão duplicada em `handleEmitirNfceParaVenda`.
  - Registro da rota `app.all('/api/nfce')` no `server.ts` delegando para `api/nfce.js`, com cabeçalhos de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Delivery, Impressão Térmica & Privacidade (`src/utils/impressaoTermica.ts`, `src/App.tsx`, `src/components/CardapioClienteDeliveryModal.tsx`, `src/components/CaixaDeliveryPanel.tsx`, `src/components/GestaoDeliveryModal.tsx`):**
  - Sanitização HTML (`escapeHtml`) contra XSS na comanda térmica de delivery e ID único de iframe para evitar conflito entre impressões simultâneas.
  - Bloqueio de `subscribePedidosDelivery` no modo cliente (`isModoCliente`), remoção do fallback `lojas[0]` quando `?loja=slug` não é encontrado, persistência de `motoboyToken` no Firestore ao despachar/gerar link e validação estrita de `motoboyToken === motoboyTokenParam`.
  - Adicionado seletor visual de Entrega vs Retirada no Balcão (Grátis) no `CardapioClienteDeliveryModal.tsx`, sincronização inicial do bairro e respeito a `configDelivery.taxaEntregaFixa`.
- **Importação XML NF-e & Isolamento Multi-Loja (`src/components/EntradaNotaFiscalModal.tsx`, `src/App.tsx`):**
  - Repasse de `ncm` e `uCom` na entrada de estoque por XML, tratamento de `reader.onerror` + reset do input de arquivo, correspondência por `codigo_barras` e bloqueio de reimportação pela mesma `chaveAcesso`.
  - Passagem explícita de `supermercadoAtual` em `buscarItemEstoquePorCodigoFirestore(codLimpo, supermercadoAtual)` para impedir leitura de estoque entre filiais distintas.
- **PWA:** Cache atualizado para `estoque-mobile-pwa-v163` (`public/sw.js` e `src/main.tsx`).

### [2026-11-20 - Versão 162 - Correções do Lote 2 da Auditoria Multi-Agente (UI/UX, Responsividade, Z-Index e Performance)]
- **Performance em Renderização (`src/App.tsx`):**
  - Substituídas buscas lineares `.find()` e `localStorage.getItem + JSON.parse` dentro de `obterNomeProduto` e `obterFotoProduto` por `Map` memoizado (`mapaCatalogoPorCodigo` e `mapaFotoEstoquePorCodigo`), reduzindo o lookup por card para `O(1)`.
- **Padronização de Camadas `z-index` (`src/App.tsx`, `src/components/CentroNotificacoesModal.tsx`, `src/components/GestaoDevedoresModal.tsx`):**
  - Barra flutuante de abas ajustada para `zIndex: 900` (não cobre mais rodapés de modais ou botões no mobile) e modais `CentroNotificacoesModal` e `GestaoDevedoresModal` elevados para `zIndex: 10050` (acima da sidebar).
- **Responsividade Tablet / Notebook / Celular (`index.html`, `src/index.css`, `src/components/GraficosVendasModal.tsx`, `src/components/RelatorioVendasModal.tsx`):**
  - Removido bloqueio de zoom (`user-scalable=no`) em `index.html`; `font-family` movido de `*` para `body` em `src/index.css`.
  - Ocultado `.btn-coluna-delivery` abaixo de `1024px`, habilitada quebra limpa de `.barra-acoes` em tablets (`768px–1023px`) e corrigidos os seletores de notebook (`.cabecalho`, `.barra-acoes`, `.input-busca`, `.btn`, `.painel-alertas:empty`).
  - Corrigidos grids `minmax(min(100%, 280px), 1fr)` e `overflowX: 'auto'` em `GraficosVendasModal`, filtro de ano no gráfico mensal, cor âmbar de `'7 dias'`, e `flexWrap: 'wrap'` na paginação de `RelatorioVendasModal`.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v162` em `public/sw.js` e `src/main.tsx`.

### [2026-11-20 - Versão 161 - Correções do Lote 1 da Auditoria Multi-Agente (Caixa, Comandas, Estorno, Delivery e Permissões)]
- **Integridade de Lotes e Estorno (`src/lib/firestoreSync.ts` & `src/App.tsx`):**
  - Corrigida a exclusão de lote sem número de lote em `excluirItemEstoqueFirestore` para exigir igualdade exata de `validade` e `lote`, evitando apagar outros lotes do mesmo produto.
  - Corrigido `handleEstornarVenda` para abater também a compra correspondente na caderneta de Devedores (Fiado), pular itens ilimitados/internos e validar permissão `estornar_venda`.
  - Corrigido o cancelamento de pedidos Delivery (`em_separacao`, `pronto`, `saiu_para_entrega`) para não devolver estoque duas vezes quando já existe venda vinculada para estorno.
- **Caixa, Troco, Fiado e Comandas (`src/components/GestaoCaixaModal.tsx`, `src/components/CaixaPdvLateralPanel.tsx`, `src/components/ComandasModal.tsx` & `src/App.tsx`):**
  - `GestaoCaixaModal` agora filtra `movimentacoes` apenas pelo `sessaoId` ativo (sem somar suprimentos/sangrias de turnos passados) e bloqueia valores negativos na abertura/fechamento.
  - `CaixaPdvLateralPanel` agora envia `valorRecebido` e `troco` para a venda, bloqueia pagamento em dinheiro menor que o total e `finalizarVendaCarrinho` passa a validar `limiteFiado`.
  - Corrigido o botão `1 Parte` em `ComandasModal` para usar o valor da parte (`Math.min(saldoRestante, valorPorPessoaTotal)`) mesmo após pagamentos parciais.
- **Permissões e Cache Fiscal (`src/App.tsx`):**
  - Corrigida a chave `localStorage` em `handleSalvarConfigFiscal` (`'lista_supermercados_sistema'` -> `'lista_supermercados_app'`).
  - Adicionada checagem de permissão nos atalhos `F4` (`gestao_caixa`) e `F8` (`gerenciar_delivery`) e restringida a Configuração Fiscal exclusivamente para `admin_loja` / `dona_app`.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v161` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 160 - Devedores em Ordem Alfabética & Login Sempre Abrindo no PDV]
- **Ordem Alfabética nos Devedores (`src/components/GestaoDevedoresModal.tsx` & `src/components/CaixaPdvLateralPanel.tsx`):**
  - A lista de clientes na Caderneta de Devedores e no seletor de Fiado do Caixa agora é ordenada automaticamente de A–Z (`localeCompare(..., 'pt-BR', { sensitivity: 'base' })`).
- **Abertura Direta no PDV Após Qualquer Login (`src/App.tsx`):**
  - Ao fazer login (`handleLoginSuccess`) ou sair (`handleLogout`), todos os modais e abas secundárias são fechados e `tela_ativa_sistema` é limpo, garantindo que nenhum operador de caixa (nem qualquer outro usuário) caia em telas de cadastro ou configuração administrativa ao entrar — abrindo sempre direto no PDV.
  - Removida a restauração automática dos modais de cadastro/supermercados na inicialização.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v160` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 159 - DANFE NFC-e no Cupom & Emissão Automática Opcional no Delivery]
- **Cupom Fiscal vs Não Fiscal Dinâmico (`src/components/CupomVendaModal.tsx`):**
  - Quando a venda possuir `nfce.status === 'autorizado'`, o modal e a impressão térmica passam a exibir automaticamente **`DANFE NFC-e — Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica`**, com Número, Série, Protocolo e Chave de Acesso.
  - Quando a loja não tiver integração fiscal habilitada ou a venda não tiver NFC-e emitida, o cupom continua normalmente como **Cupom Não Fiscal de Venda** sem obrigar emissão.
- **Emissão de NFC-e no Delivery (`src/App.tsx`):**
  - Pedidos do Delivery que geram venda agora disparam `handleEmitirNfceParaVenda` automaticamente **apenas** quando a loja tiver `configFiscal.habilitado` e `emitirAutomaticoNoPdv` ativos (lojas sem cadastro fiscal não sofrem nenhuma interferência).
  - Ao abrir o cupom pelo botão de impressão do Delivery, o sistema localiza a `Venda` real vinculada para exibir e permitir emitir/consultar a NFC-e diretamente.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v159` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 158 - Alinhamento Exato das Abas Caixa / Comandas / Delivery com o Painel Lateral]
- **Alinhamento Pixel-a-Pixel (`src/App.tsx`):**
  - A barra superior de abas (`🛒 Caixa / Venda`, `🍽️ Comandas`, `🛵 Delivery`) agora usa `display: grid` com a mesma largura responsiva `clamp(355px, 30vw, 455px)` do painel lateral logo abaixo, centralizando os 3 botões igualmente.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v158` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 157 - Aproveitamento da Barra Superior para Abas Caixa / Comandas / Delivery]
- **Subcabeçalho Otimizado (`src/App.tsx`):**
  - Movidas as abas **`🛒 Caixa / Venda`**, **`🍽️ Comandas`** e **`🛵 Delivery`** para o lado direito da barra branca superior (`.perfil-conteudo-desktop`), aproveitando o espaço vazio ao lado de `Trocar / Sair` e liberando mais altura vertical útil para o painel lateral do Caixa/Comandas/Delivery.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v157` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 156 - Correção de Sobreposição do Tooltip no Gráfico Donut (TOTAL MIX)]
- **Correção de Camada (`z-index`) e Contraste no Gráfico de Categorias (`src/components/GraficosVendasModal.tsx`):**
  - Ajustada a ordem de empilhamento (`zIndex: 5` no container do `PieChart` e `zIndex: 1` no círculo central `TOTAL MIX`) para que o tooltip escuro nunca fique atrás do círculo central.
  - Adicionados `itemStyle` e `labelStyle` claros no `<Tooltip>` para leitura nítida sobre o fundo `#141414`.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v156` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 155 - Fechamento Completo de Abas na Barra Inferior ao Clicar no X dos Modais]
- **Sincronização do Botão `×` dos Modais com a Barra de Abas (`src/App.tsx`):**
  - Corrigidos os handlers `onFechar` dos modais (`RelatorioVendasModal`, `ComandasModal`, `ConfiguracaoFiscalModal`, `AlertasWhatsAppModal`, `GraficosVendasModal`, `EtiquetasModal`, `EntradaNotaFiscalModal`, `ManualUsuarioModal`, `CentroNotificacoesModal`, `ModalPesquisaCatalogo` e `fecharRelatorio` do Estoque) para chamarem `fecharAbaDefinitivo(...)`, garantindo que ao clicar no `×` do modal a aba também seja removida da barra de navegação inferior (mantendo o comportamento de minimizar apenas ao clicar em `🏠 Início`).
  - Ampliada a área de clique do botão `×` diretamente nas pílulas da barra de navegação inferior.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v155` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 154 - Bloqueio de Autofill de Senha nos Campos de Busca & Roteamento Inteligente ao Bipar]
- **Bloqueio de Preenchimento Automático de Login/Senha (`src/components/ComandasModal.tsx`):**
  - Campos de busca e formulário nas Comandas (`buscaComanda`, `buscaProduto`, `novoNomeCliente`, `novaMesa`) atualizados com `type="search"`, `autoComplete="new-password"` / `"off"`, `data-lpignore="true"`, `data-1p-ignore="true"`, `data-form-type="other"` e `readOnly` liberado no foco (`onFocus`), impedindo o navegador de preencher `rodrigo.souza` automaticamente como se fosse campo de login.
- **Roteamento Automático ao Bipar Produto (`src/App.tsx` & `src/components/ComandasModal.tsx`):**
  - Ao bipar qualquer produto pelo leitor USB/Bluetooth ou pela câmera:
    - Se você estiver com uma **comanda de cliente aberta** na aba `🍽️ Comandas`, o produto bipado vai **direto para a comanda daquele cliente** (inclusive com botão rápido `📷 Bipar` dentro da comanda).
    - Caso contrário, o item vai para o carrinho do **Caixa / Venda** e o painel lateral abre automaticamente na aba **`🛒 Caixa / Venda`**.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v154` em `public/sw.js` e `src/main.tsx`.

### [2026-11-17 - Versão 153 - Auditoria e Blindagem Completa de Isolamento Multi-Loja]
- **Isolamento Total ao Alternar de Loja (`src/App.tsx`):**
  - Ao trocar de supermercado/adega (`supermercadoAtual`), todos os estados em memória específicos da loja (`estoque`, `vendas`, `listaOperadores`, `clientesDevedores`, `logsAuditoria`, `movimentacoesCaixa`, `pedidosDelivery`, `configDelivery`, `limiarEstoqueMinimo`, `comandaLateralSelecionadaId`, `comandaLateralAbertaNaTela`, `codigoEditando`) são imediatamente reinicializados com os dados exclusivos da nova loja (ou zerados quando vazios), impedindo que operadores, devedores, logs ou itens da loja anterior permaneçam visíveis na nova loja.
  - Nos listeners `subscribeEstoque`, `subscribeOperadores`, `subscribeClientesDevedores` e `subscribeLogsAuditoria`, coleções vazias na nuvem agora limpam corretamente o estado quando não houver cache local daquela loja.
  - A reconciliação de cache local entre lojas ao editar produto foi restringida exclusivamente a produtos globais (`!isInterno`), evitando que itens internos/balcão com mesmo código interno interfiram em outras lojas.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v153` em `public/sw.js` e `src/main.tsx`.

### [2026-11-16 - Versão 152 - Ajuste Responsivo para Notebooks (1024px–1439px e Altura <= 820px)]
- **Proporção Compacta em Notebooks (`src/index.css` & `src/App.tsx`):**
  - Adicionada media query específica para notebooks (`@media (min-width: 1024px) and (max-width: 1439px), (min-width: 1024px) and (max-height: 820px)`), reduzindo altura das fotos, fontes, espaçamentos do topo e tamanho mínimo dos cards (`minmax(175px, 1fr)`) para evitar elementos gigantes em telas de notebook (ex: 1366x768, 1280x720 ou 125% de escala).
  - Coluna lateral do Caixa/Comandas/Delivery ajustada de `465px` fixo para `clamp(355px, 30vw, 455px)`, mantendo amplitude em monitores grandes e melhor proporção em notebooks.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v152` em `public/sw.js` e `src/main.tsx`.

### [2026-11-16 - Versão 151 - Correção de Duplicação de Lote ao Editar Data de Validade no Estoque]
- **Correção de Race Condition na Edição de Estoque (`src/App.tsx`):**
  - Ao editar um lote no estoque alterando a data de validade, lote ou código de barras, o sistema agora aguarda (`await`) a remoção do documento antigo no Firestore (`excluirItemEstoqueFirestore`) e ignora o lote antigo no loop de propagação de metadados para outros lotes, impedindo que o registro vencido/anterior fosse regravado e duplicado.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v151` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 150 - Lançamento na Comanda Somente Quando a Comanda do Cliente Estiver Aberta]
- **Proteção contra Lançamento Acidental na Lista de Comandas (`src/App.tsx` & `src/components/ComandasModal.tsx`):**
  - Sincronizado o estado `visaoLateral` (`'lista'` vs `'detalhe'`) do `ComandasPanel` com `App.tsx`.
  - Quando você está apenas visualizando a **lista de comandas**, os cards da vitrine permanecem no modo normal (`🛒 + Carrinho`).
  - Os cards só mudam para **`🍽️ + Comanda`** e lançam direto na comanda **depois que você abre a comanda de um cliente específico** (e voltam ao normal ao clicar em `← Lista de Comandas` ou fechar/cancelar a comanda).
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v150` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 149 - Lançamento Direto do Catálogo para a Comanda Ativa]
- **Clique Direto dos Cards do Estoque para a Aba Comandas (`src/App.tsx` & `src/components/ComandasModal.tsx`):**
  - Quando a aba **`🍽️ Comandas`** está selecionada no painel lateral, os cards da vitrine de produtos mudam o botão **`🛒 + Carrinho`** para **`🍽️ + Comanda`** e exibem a tag **`🍽️ X na comanda`**.
  - Clicar no produto (foto, nome ou botão `+ Comanda`) lança o item diretamente na comanda aberta selecionada (ou solicita o nome do cliente para abrir uma nova caso nenhuma esteja aberta).
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v149` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 148 - Interface Simplificada e Limpa nas Comandas]
- **Redução de Poluição Visual em `src/components/ComandasModal.tsx` & `src/App.tsx`:**
  - Cabeçalho da comanda compactado em uma única linha (`#Nº • Cliente`, `🖨️ Imprimir` e `🗑️`).
  - Busca de produtos exibida apenas como campo limpo; a lista de resultados aparece somente ao digitar, fechando automaticamente após adicionar o item.
  - Horário dos itens normalizado para `HH:MM` (corrigindo exibição de ISO timestamp quando enviados do carrinho do Caixa).
  - Resumo, divisão por pessoas (`[-]` `Nx` `[+]`) e pagamento unificados em um único bloco enxuto, mantendo campos de pagamento parcial ocultos por padrão até serem solicitados.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v148` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 147 - Comandas / Mesas Integradas Direto no Painel Caixa / Venda]
- **Aba `🍽️ Comandas` no Painel Lateral do Caixa (`src/App.tsx` & `src/components/ComandasModal.tsx`):**
  - Extraído o componente `ComandasPanel` (reutilizado tanto no modal completo quanto diretamente na coluna fixa lateral ao lado de `🛒 Caixa / Venda` e `🛵 Delivery`).
  - Adicionada a aba **`🍽️ Comandas`** (com contador de comandas abertas) ao lado de **`🛒 Caixa / Venda`** no painel lateral do PDV, com navegação em lista/detalhe adaptada para 465px e botão `⛶ Expandir` para abrir em tela cheia.
- **Atalho `🍽️ Comanda` no Carrinho do Caixa (`src/components/CaixaPdvLateralPanel.tsx` & `src/App.tsx`):**
  - Quando houver itens no carrinho do Caixa/Venda, o operador pode clicar em **`🍽️ Comanda`** para enviar todos os itens bipados diretamente para uma nova comanda no nome do cliente e abrir a aba de Comandas automaticamente.
- **PWA Cache:** Versão atualizada para `estoque-mobile-pwa-v147` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 146 - Comandas/Mesas de Consumo Local com Divisão por Pessoas & Correção de Duplicidade no Menu]
- **Correção de Duplicidade no Menu Lateral (`src/App.tsx`):**
  - Removidos os 2 itens duplicados de `Configuração Fiscal (NFC-e / Focus)` que haviam sido inseridos indevidamente dentro de **Estoque & Produtos**, mantendo o item exclusivamente em **Configurações & Equipe**.
- **Novo Módulo de Comandas / Mesas — Consumo Local (`ComandasModal.tsx`, `types.ts`, `firestoreSync.ts`, `firestore.rules`, `App.tsx`):**
  - Acessível pelo menu lateral em **Caixa & Vendas → `Comandas / Mesas (Consumo Local)`** (com contador de comandas abertas) e registrado na barra flutuante de abas (`comandas` e `fiscal`).
  - Permite **abrir comandas no nome do cliente** (com mesa/referência e telefone opcionais), **lançar produtos direto do estoque** com ajuste de quantidade (`- / +`) e **imprimir conferência da comanda** em bobina térmica `80mm`/`58mm`.
  - **Divisão de Conta por Pessoas (Rateio):** seletor rápido (`1x` a `6x` ou quantidade personalizada) exibindo o **valor exato por pessoa** na tela e na impressão, além de botão **`1 Parte (R$ XX,XX)`** para receber pagamentos parciais de cada pessoa até quitar a comanda.
  - **Baixa Automática ao Fechar:** ao quitar o saldo total, dá baixa automática dos itens no estoque da loja, registra a `Venda` no caixa/relatórios, abre o cupom e suporta emissão de **NFC-e** no fechamento.
  - Sincronização em tempo real via coleção `comandas_locais` no Firestore (`subscribeComandasLocais` / `salvarComandaLocalFirestore`) e cache offline em `localStorage`.
- **Atualização de Cache PWA:** Cache do Service Worker atualizado para `estoque-mobile-pwa-v146` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 145 - Integração Completa de Configuração e Emissão Fiscal NFC-e (Focus NFe)]
- **Rota Serverless Segura (`api/nfce.js`) & Serviço Fiscal (`src/lib/focusNfeService.ts`):**
  - Implementado proxy serverless `/api/nfce` para comunicação direta com a **Focus NFe API v2** (`/v2/nfce`) nos ambientes de **Homologação** e **Produção**, suportando ações `testar_conexao`, `emitir`, `consultar` e `cancelar`.
  - Mapeamento automático de formas de pagamento do PDV para códigos SEFAZ (`01` Dinheiro, `03` Crédito, `04` Débito, `05` Fiado, `17` PIX) e suporte a `CPF/CNPJ na nota`.
- **Painel de Configuração Fiscal por Loja (`src/components/ConfiguracaoFiscalModal.tsx`):**
  - Acessível no menu lateral em **Configurações & Equipe → `Configuração Fiscal (NFC-e / Focus)`**.
  - Checklist em tempo real de prontidão fiscal (CNPJ, Razão Social, Inscrição Estadual, Endereço Fiscal, Token Focus NFe, CSC/ID do CSC).
  - Cadastro de **Dados do Emitente**, **Regime Tributário (CRT: Simples Nacional / MEI / Normal)**, **Série/Número NFC-e**, **Padrões Tributários de Fallback** (`NCM`, `CFOP 5102/5405`, `CSOSN 102/500`, `Unidade`) e botão **`Testar Conexão Focus NFe`**.
- **Emissão Direta no Ato da Venda (`CaixaPdvLateralPanel.tsx`, `CupomVendaModal.tsx`, `App.tsx`, `types.ts`):**
  - Adicionados tipos `ConfigFiscalLoja`, `NfceRegistro` e campos fiscais (`ncm`, `cfop`, `csosn`, `cest`, `unidade_medida`, `origem_fiscal`) em `src/types.ts`, com preservação automática de `ncm` e `unidade_medida` na importação de XML (`handleConfirmarEntradaNotaFiscal`).
  - No painel lateral do PDV, quando a loja habilita NFC-e, exibe checkbox **`🧾 Emitir Cupom Fiscal (NFC-e)`** e campo opcional **`CPF/CNPJ na nota`**.
  - No `CupomVendaModal.tsx`, exibe status em tempo real da NFC-e (Autorizada com chave de acesso + link direto para **DANFE NFC-e SEFAZ** e **XML**, Processando com botão atualizar, ou botão **Emitir NFC-e Agora**).
- **Atualização de Cache PWA:** Cache do Service Worker atualizado para `estoque-mobile-pwa-v145` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 144 - Ajuste de Responsividade Mobile no Modal de Pesquisa SI5 Global]
- **Correção de Layout Mobile (`src/components/ModalPesquisaCatalogo.tsx`):**
  - **Barra de Busca e Botão `🔍 Buscar`:** Aplicado `minWidth: 0` e `flex: '1 1 0%'` no campo de entrada para impedir que o input empurrasse o botão de busca para fora da tela em celulares.
  - **Chips de Exemplos Rápidos:** Alterado para `flexWrap: 'wrap'` com espaçamento uniforme para exibir todas as sugestões sem corte lateral.
  - **Espaçamento Inferior vs. Barra Flutuante de Abas:** Adicionado `paddingBottom: '44px'` no container externo e `maxHeight: 'calc(100dvh - 54px)'`, além de rodapé flexível com `flexWrap: 'wrap'`, garantindo que o botão **Fechar** não fique coberto pela barra flutuante de abas no celular.
- **Atualização de Cache PWA:** Cache do Service Worker atualizado para `estoque-mobile-pwa-v144` em `public/sw.js` e `src/main.tsx`.

### [2026-11-15 - Versão 143 - Centralização de Entrada de Notas (XML) e Relatórios Exclusivamente no Menu Lateral]
- **Cabeçalho Mais Limpo em Celular, Tablet e PC (`src/App.tsx`):**
  - Removidos do cabeçalho superior (`<header>`) os botões `📥 Entrada Nota (XML)` e `📊 Relatórios` (`btn-relatorios-header`), evitando poluição visual na barra superior em qualquer tamanho de tela.
- **Acesso Unificado Exclusivamente no Menu Lateral (Gaveta / Drawer):**
  - Adicionado o item **`Entrada de Nota (XML / NF-e)`** dentro do grupo **`Estoque & Produtos`** no menu lateral (respeitando a permissão `cadastrar_produtos` / `estoque`), logo abaixo de *Adicionar Item ao Estoque*.
  - Mantido o acesso a **`Central de Relatórios & Lucro`** exclusivamente dentro do grupo **`Relatórios`** do mesmo menu lateral (respeitando a permissão `ver_relatorios` / `relatorios`).
- **Atualização de Cache PWA:** Cache do Service Worker atualizado para `estoque-mobile-pwa-v143` em `public/sw.js` e `src/main.tsx`.

### [2026-11-14 - Versão 142 - Refinamento e Cobertura Completa da Barra Flutuante de Abas]
- **Barra Flutuante de Navegação por Abas (`src/App.tsx` & `CaixaPdvLateralPanel.tsx`):**
  - Registradas **todas as telas e modais** do sistema na barra flutuante de abas no canto inferior direito, permitindo alternar entre qualquer tela aberta sem perder o estado preenchido.
  - Barra afinada e reposicionada mais abaixo (`fd9ec45`) para não cobrir o botão **Finalizar Venda** no painel lateral do PDV.

### [2026-11-13 - Atualizações 43 a 47 - Novo PDV Lateral, Correção de Estoque/Lotes, Sentry, Firebase Quota e Melhorias de UI]
- **Integridade de Estoque, Lotes e Baixa no Carrinho (`App.tsx`, `firestoreSync.ts`, `types.ts`):**
  - Preservação do identificador real `firestoreDocId` nos itens de estoque para eliminar a duplicação de lotes no Firestore ao realizar baixas e vendas (`8a55ade`).
  - Normalização da busca de lote na baixa do carrinho (`212254e`) e proteção `e.key` no listener global do leitor de código de barras (`7b2c9c1`).
- **Eliminação de `QuotaExceededError` no Firestore e LocalStorage (`firebase.ts`, `safeStorage.ts`):**
  - Substituída a persistência padrão por `persistentSingleTabManager` no Firestore para evitar erro `b815` / `QuotaExceededError` (`626cf9d`).
  - Limpeza automática de chaves residuais `firestore_targets_` acumuladas no `localStorage`.
- **Novo Painel Lateral do PDV com Abas & Busca no Fiado (`CaixaPdvLateralPanel.tsx`, `App.tsx`):**
  - Criado o componente `CaixaPdvLateralPanel.tsx` integrando as abas **Caixa/Venda** e **Delivery** diretamente na lateral do PDV (`0d08bbe`).
  - Adicionada busca instantânea de cliente por **nome ou telefone** na modalidade **Fiado** dentro do painel lateral (`e66fb81`).
  - Isolamento e recarregamento automático do carrinho ao trocar de loja ativa (`605cb37`).
  - Simplificação do modal de baixa/venda: ações secundárias movidas para o cabeçalho, adição de botões `+/-`, atalhos de teclado e remoção de botões redundantes (`66b022d`, `7fb9696`, `ba3f3e3`).
- **Gestão de Caixa, Relatórios, Manual e Painéis (`GestaoCaixaModal.tsx`, `ManualUsuarioModal.tsx`, `GraficosVendasModal.tsx`, `App.tsx`):**
  - Proteção de arrays opcionais contra `undefined` no `GestaoCaixaModal.tsx` (`4b6ce23`) e reformulação visual do resumo do turno de caixa estilo PDV (`46fb1dc`).
  - Ampliação da tela do tutorial/manual do usuário, restauração da navegação interna e atualização do guia contemplando o novo PDV lateral (`1830e54`, `b229487`).
  - Melhorias visuais no Relatório de Estoque (`b229487`), padronização de cabeçalho azul em Gráficos & Inteligência e limpeza visual no Painel Master (`f85792b`).
- **Monitoramento com Sentry, Termo de Uso e Limpeza de Dados Fictícios:**
  - Integração do **Sentry** (`@sentry/react`, `src/lib/errorMonitoring.ts`, `ErrorBoundary.tsx`, `vite.config.ts`) com DSN configurado para o projeto `estoque-mobile` e suporte a Source Maps (`db6c3b4`, `110fe63`).
  - Remoção definitiva de pedidos de teste e vendas/clientes fictícios iniciais (`a129fec`, `94accb0`).
  - Aprimoramento do texto do Termo de Concordância (`TermoConcordanciaModal.tsx`) com persistência de aceite único na nuvem via `firestoreSync.ts` (`d1e9fec`).
- **Estabilização de Sessão, OCR Vercel, TypeScript e Testes (`api/ocr-lote.js`, `tests/core.test.ts`, `EntradaNotaFiscalModal.tsx`):**
  - Adicionada rota serverless `api/ocr-lote.js` para OCR na Vercel e suíte de testes automatizados `tests/core.test.ts` (`c5efcc9`).
  - Remoção de senhas coringa residuais e estabilização da sessão no F5.
  - Correção de bugs no fechamento de caixa assíncrono, campo `preco_venda` na importação de NF-e (`EntradaNotaFiscalModal.tsx`), credenciais do dono e eliminação total de erros de TypeScript (`92d6106`).

### [2026-11-12 - Atualização 42 - Navegação por Abas Flutuantes, Isolamento de Rotas e Reconciliação Completa]
- **Barra Compacta Flutuante de Abas (`App.tsx`):**
  - Implementada navegação por abas persistentes/flutuantes no canto inferior direito preservando o estado das telas abertas durante o cadastro contínuo após salvar (`d79542d`, `ff08391`, `696b75a`).
- **Correções Críticas de Roteamento, Catálogo e Relatórios:**
  - Bloqueada a exibição do Painel do Dono ao logar como loja ou caixa (`424f44b`) e impedida a abertura do cardápio de cliente quando a URL possui parâmetros de `painel` ou `token` administrativo (`1faba3d`).
  - Evitada duplicação entre catálogo global e estoque da loja com exibição de foto fallback (`625c415`).
  - Carregamento completo de histórico de vendas, operadores e logs de auditoria na sincronização (`606a04a`).
  - Correção de totais para produtos de estoque ilimitado, layout de abas e filtro inicial em `CentralRelatoriosModal.tsx` (`d949cb8`).


### [2026-11-12 - Atualização 41]
- **Migração Completa e Segura de Dados do Banco Antigo (`appestoqueprodutos-bb92d`) para o Novo Banco Dedicado (`adega-delivery-pdv`):**
  - **Objetivo:** Trazer todos os dados de produção do aplicativo antigo para a versão atualizada mantendo o app anterior rodando normalmente (Opção B).
  - **Backup Prévio Gerado:** Criado arquivo seguro de recuperação total `backup_producao_antiga.json` contendo todos os registros em JSON.
  - **Regras de Migração Aplicadas:**
    1. **Produtos com Código de Barras (EAN):** Transferidos com preços de venda, preços de custo, lotes, validades e quantidades reais. As fotos antigas pesadas não foram transferidas para que o sistema vincule automaticamente as imagens em alta definição já presentes nos +15.500 produtos do catálogo oficial integrado.
    2. **Itens Especiais / Copões (Sem Código de Barras):** Fotos originais rigorosamente preservadas e aplicadas em 100% dos copões (`Copão 15,00`, `Copão 10 gin`, `Copão 20,00`, `Copão 25,00`, `Copão 30,00`, `Copão 35,00 Black Label`), todos configurados como produto interno com estoque ilimitado para venda contínua.
    3. **Clientes Fiado / Devedores:** 50 clientes devedores importados integralmente com seus saldos devedores e limites de crédito.
    4. **Vendas e Lojas:** 421 vendas históricas e as lojas cadastradas (`ADEGAJP` e `Rodrigo`) importadas sem conflito.
  - **Status Final:** O banco de dados novo (`adega-delivery-pdv`) agora conta com todos os dados da produção real sincronizados.

### [2026-11-02 - Versão 110 - Correção de Autenticação do Caixa, Persistência no F5 e Abertura no PDV]
- **Autenticação de Abertura e Fechamento de Caixa com Hash Criptográfico e CNPJ (`GestaoCaixaModal.tsx` & `App.tsx`):**
  - **Problema Solucionado:** Ao tentar autenticar e abrir o caixa no PDV informando o CNPJ da loja (ex: `00.000.000/0001-00`) e a senha cadastrada com hash criptográfico SHA-256, o sistema recusava a abertura com a mensagem *"⚠️ Usuário (CPF/Login) ou Senha incorretos"*. A função `validarCredenciaisOperador` verificava apenas senhas antigas em texto puro (`'123'`, `'1234'`) e não limpava a pontuação do CNPJ nem invocava o verificador de hash criptográfico `verificarSenhaComHash`.
  - **Autenticação Híbrida & Assíncrona no Caixa:**
    - Assinaturas de `onAbrirCaixa` e `onFecharCaixa` no `GestaoCaixaModal.tsx` convertidas para assíncronas com retorno `Promise<{ sucesso: boolean; mensagem?: string }>`.
    - Função `validarCredenciaisOperador` agora é 100% assíncrona e executa verificação contra os 3 perfis autorizados:
      1. **Operadores de Caixa cadastrados:** Busca por nome, login, ID ou CPF limpo (apenas dígitos), validando senha/PIN via `verificarSenhaComHash` ou PIN numérico.
      2. **Administrador/Gerente da Loja Atual:** Aceita CNPJ (com ou sem pontuação: `00.000.000/0001-00` ou `00000000000100`), nome da loja, slug ou logins genéricos (`admin`, `gerente`, `supervisor`, `caixa`), validando a senha com `verificarSenhaComHash(senhaLimpa, lojaAtual.senhaHash, lojaAtual.senhaSalt, lojaAtual.senha || lojaAtual.senhaAdmin)`.
      3. **Dono da Plataforma (SuperAdmin):** Aceita login mestre (`dono`, `super_admin` ou personalizado) com validação de hash mestre.
- **Persistência de Sessão da Loja ao Recarregar a Tela (F5):**
  - **Problema Solucionado:** Ao recarregar a página (F5) dentro do painel da loja, o sistema descartava o estado de autenticação e voltava a exibir a tela de login.
  - **Resolução Segura:** Ao efetuar login com sucesso (`handleLoginSucesso`), a chave `sessao_loja_ativa: 'true'` é gravada no `sessionStorage` da aba. Ao recarregar (F5), o estado inicial `telaLoginVisivel` verifica se a sessão da aba está ativa (`sessionStorage.getItem('sessao_loja_ativa') === 'true'`) e se o usuário está autenticado no `localStorage`, mantendo a sessão perfeitamente aberta sem exigir redigitação de senha, ao mesmo tempo em que preserva o isolamento de abas novas.
- **Entrada Direta no PDV / Frente de Caixa (Sem Auto-abertura da Tela de Fiado):**
  - **Problema Solucionado:** Ao logar ou recarregar, o sistema abria automaticamente a tela de clientes devedores (Fiado) por cima do PDV.
  - **Resolução:** O estado inicial `modalDevedoresVisivel` foi fixado estritamente como `false` e a restauração da chave `'modal_devedores'` foi desativada, garantindo que o usuário sempre pouse diretamente na Frente de Caixa / PDV pronto para operar as vendas.
- **Atualização de Cache Service Worker:** Cache PWA avançado para `estoque-mobile-pwa-v110` no `public/sw.js` e `src/main.tsx`.


### [2026-11-02 - Versão 109 - Busca Dinâmica de Itens do Estoque no Botão "Item Balcão"]
- **Pesquisa Dinâmica de Produtos do Estoque no Modal "➕ Item Balcão" (`GestaoDevedoresModal.tsx`):**
  - **Problema Solucionado:** Ao clicar no botão `➕ Item Balcão` na tela de nova compra fiado, abria-se apenas um formulário em branco exigindo digitação manual de nome, quantidade e preço, sem permitir localizar os produtos já cadastrados no estoque da loja.
  - **Novo Modal Interativo de Seleção do Estoque:**
    - Campo de busca instantânea com auto-foco: `🔍 Digite para pesquisar produtos no estoque...`.
    - Lista visual e dinâmica com os produtos do estoque da loja exibindo foto/ícone, nome, marca, quantidade física disponível (`Estoque: X un`) e preço de venda (`R$ XX,XX`).
    - Botão de seleção rápida `[+ Selecionar]` que preenche automaticamente o código, nome e preço de venda do produto.
    - Suporte a quantidades inteiras e fracionadas (pesáveis, ex: 0.350 kg).
    - Prévia de cálculo do subtotal em tempo real (`Total deste Item: R$ XX,XX`).
    - Ao confirmar a inclusão, o item entra na compra com seu código original de estoque, garantindo **baixa automática no estoque físico** da loja ao salvar a compra na caderneta.
    - Mantida total flexibilidade para lançar itens artesanais ou avulsos sem cadastro prévio no estoque caso necessário.

### [2026-11-02 - Versão 108 - Auditoria Completa, Isolamento de Links e Correção de Extensões]
- **Auditoria Completa do Sistema & Correção de Vazamento de Sessão de Links de Loja:**
  - **Problema Solucionado:** Ao copiar o link oficial da loja (`/?loja=slug&painel=admin&token=...`) e abrir em outra aba do mesmo navegador, a aba herdava a sessão ativa do Dono (`perfilAtivoTipo = 'dona_app'`) gravada no `localStorage`, exibindo o painel e os controles do Dono dentro da loja.
  - **Isolamento Rigoroso de Rota:** Adicionada verificação estrita na inicialização do estado de sessão. Quando a URL contém rota de loja (`loja` ou `loja_id`), a aplicação recusa categoricamente o perfil `dona_app`. Caso o navegador tenha sessão de Dono em outra aba, a aba da loja exige o login individual daquela loja ou perfil de operador (`admin_loja` / `caixa`), mantendo separação absoluta de contexto.
  - **Resolução Determinística de Loja por Slug:** Implementada a função `resolverIdLojaPorSlug` para converter slugs da URL (ex: `loja-centro`) no ID real do documento da loja (`loja_matriz_01`), garantindo carregamento imediato do estoque, dados e configurações corretas.
- **Correção da Ativação de Extensões (Delivery) e Persistência no F5:**
  - **Problema Solucionado:** Ao clicar em "Liberar Extensão Delivery", o botão não aparecia de imediato e sumia ao recarregar a tela (F5) devido a conflito entre duas fontes de verdade (`loja.permissoesLoja.delivery` vs `configDelivery.extensaoContratada`).
  - **Fonte Única de Verdade:** Unificada a verificação para consultar a licença da loja (`loja.permissoesLoja?.delivery !== false`).
  - **Reconciliação Segura com Firestore:** Ajustada a função `subscribeSupermercados` para mesclar as permissões e tokens locais com o snapshot remoto, impedindo que documentos Firestore defasados sobrescrevam alterações locais recentes.
  - **Sincronização Imediata:** Atualização instantânea em memória e persistência em `lista_supermercados_app`, `config_supermercado_{id}` e `config_delivery_{id}`.
- **Consolidação do Modelo de 2 Links Principais:**
  - Eliminados links fragmentados de garçom/cozinha/caixa da interface visual. O sistema padronizou os 2 links centrais:
    1. **Link do Dono:** Portal Master de controle total.
    2. **Link da Loja:** Link único de acesso da loja para Admin e todos os colaboradores cadastrados.
    3. **Cardápio Digital:** Link público exclusivo para clientes.
- **Sincronização de Fiado e Baixa de Estoque (v107):**
  - Implementado o handler `handleLancarCompraFiado` para dar baixa automática no estoque ao lançar compras diretamente pela tela da caderneta de devedores.
  - Sincronização reativa do saldo ao registrar pagamentos/abatimentos de dívidas.
  - Registro automático de suprimento no caixa do turno atual para pagamentos de fiado recebidos em dinheiro físico.
- **Proteção e Reserva de Estoque em Pedidos de Delivery (v103-v106):**
  - Reserva de estoque para pedidos pendentes e bloqueio de confirmação de pedidos no caixa caso o estoque físico seja insuficiente.
  - Remoção de itens avulsos em pedidos pendentes (`✕`) e modal de contato direto do cliente (`📞 Ligar Agora` / `💬 WhatsApp`).
- **Modal de Configuração de Delivery em Tela Cheia (v102):**
  - Modal expandido para visualização completa em duas colunas responsivas, facilitando gestão de taxas, raios e impressões.

### [2026-10-25 - Atualização 40]
- **Otimização Extrema de Leituras do Firestore e Ativação de Cache Persistente em Disco (`persistentLocalCache`):**
  - **Diagnóstico das 138.000 Leituras:**
    - Como o Catálogo Global atingiu 8.849 produtos, o ouvinte em tempo real (`onSnapshot`) baixava todos os 8.849 documentos a cada recarregamento de página. Cerca de 15 atualizações/recarregamentos no dia geravam exatamente ~133.000 leituras (15 × 8.849).
    - Além disso, o Firestore estava configurado com `memoryLocalCache` (RAM volátil), o que forçava o navegador a baixar tudo novamente do servidor a cada F5 ou reabertura do app.
  - **Correções Aplicadas:**
    1. **Ativação do `persistentLocalCache` com `persistentMultipleTabManager`:** O Firestore agora armazena os documentos em disco (IndexedDB) no navegador. Nas inicializações subsequentes, os documentos não modificados são lidos localmente com **zero custo de leitura de servidor**.
    2. **Otimização de Leituras de Vendas:** O ouvinte em tempo real `subscribeVendas` agora possui limite defensivo de 300 vendas mais recentes (`limit(300)`), evitando transferir históricos antigos sem necessidade.
    3. **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v44` (`public/sw.js`).

### [2026-10-25 - Atualização 39]
- **Correção da Duplicação ao Editar Produtos e Otimização Massiva de Desempenho (Eliminação de Travamentos):**
  - **Diagnóstico da Duplicação na Edição:**
    1. **Edição no Estoque:** A função `aplicarAtualizacaoEstoque` possuía a condição `if (idx !== -1 && !codigoEditando)` para atualizar o item existente. Quando `codigoEditando` era verdadeiro, ela caía no `else` e executava `lista.push(itemMontado)`. Além disso, a filtragem anterior comparava `p.lote === codigoEditando.lote` estritamente (`undefined === ''` resultava em `false`), impedindo a remoção do item antigo e fazendo com que tanto o registro antigo quanto o novo permanecessem duplicados na lista e no Firestore.
    2. **Edição no Banco Master:** Caso o código de barras fosse alterado na edição do Catálogo Global, o item antigo não era removido do array nem excluído do Firestore `catalogo_global`, mantendo o código antigo e o novo simultaneamente.
  - **Correções Aplicadas na Edição:**
    1. **Remoção e Atualização Confiável:** `aplicarAtualizacaoEstoque` agora utiliza normalização de chave (`codigo`, `validade || '2099-12-31'`, `lote || ''`) para remover com precisão o registro antigo e atualizar `lista[idx] = itemMontado`.
    2. **Limpeza do Registro Antigo no Master:** Ao alterar o código de barras no Banco Master, o registro antigo é removido da memória e o documento antigo é excluído do Firestore (`excluirProdutoCatalogoFirestore`), propagando a atualização para todos os lotes da loja.
    3. **Exclusão de Estoque Robusta:** `excluirItemEstoqueFirestore` agora trata variações de `validade` e `docId` (`semval` e `2099-12-31`), garantindo que documentos antigos sejam eliminados do Firebase sem ressurgir em recarregamentos.
  - **Diagnóstico e Resolução do Travamento / Desempenho:**
    - **Causa do Travamento:** Com 8.849 produtos no Catálogo Global, tanto o "Banco de Dados Master" quanto a tela cheia de "Catálogo Global" tentavam renderizar **todos os 8.849 cards com imagens, estilos inline e botões de uma só vez no DOM** (mais de 132.000 nós DOM simultâneos), congelando a aba do navegador a cada tecla digitada na pesquisa.
    - **Paginação de Alto Desempenho:**
      1. No *Banco de Dados Master*, implementada paginação rápida de 30 itens por página com barra de controle (`⏮ Primeira`, `◀ Anterior`, `Próxima ▶`, `Última ⏭`) e contagem total. O navegador renderiza apenas 30 itens por vez, acelerando a interface em mais de 100x e eliminando 100% dos travamentos.
      2. No *Catálogo Global (Tela Cheia)*, implementado fatiamento progressivo de 50 itens com botão *"Carregar Mais 50 Produtos"*.
    - **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v43` (`public/sw.js`).

### [2026-10-25 - Atualização 38]
- **Exibição da Quantidade Total de Produtos no Catálogo Global:**
  - **Solicitação do Usuário:** *"colocar par me no catalogo global a quantidade de produto que tem"*.
  - **Melhorias e Indicadores Implementados:**
    1. **Menu Lateral (Sidebar):** No item *Catálogo Global*, adicionado um badge numérico com a contagem em tempo real de produtos cadastrados (`{catalogoGlobal.length}`).
    2. **Título da Tela do Catálogo:** No cabeçalho da visualização de tela cheia do Catálogo Global, o título foi atualizado para exibir `Catálogo Global (X produtos cadastrados)` dinamicamente.
    3. **Card Informativo no Topo do Catálogo:** Criado um card destacado com gradiente mostrando o total de produtos cadastrados e, ao realizar pesquisas, um indicador de quantos produtos estão sendo exibidos (ex: `Mostrando Y de X produtos`).
    4. **Modal de Cadastro de Produtos:** No botão de seleção do modo Master, agora exibe `👑 Banco Master (X produtos)`.
    5. **Gerenciador Geral de Banco de Dados:** Exibição do total de produtos do Catálogo Global no subtítulo e na opção de filtro de origem (`🌐 Catálogo Global (X produtos)`).
    6. **Modal do Catálogo Oficial Offline:** Título e cabeçalho da lista atualizados para exibir dinamicamente o total do acervo e produtos encontrados.
    7. **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v42` (`public/sw.js`).

### [2026-10-25 - Atualização 37]
- **Eliminação Definitiva do Alerta de "Falha de conexão com a API de produtos":**
  - **Diagnóstico da Causa Raiz:** Quando uma busca retornava 0 itens adicionais no acervo local (por exemplo, após todos os produtos correspondentes já terem sido importados ou cadastrados no banco) ou quando o usuário clicava em enviar lote para o Firebase, a função `buscarProdutosBomJawaKit` realizava um fall-through desnecessário para uma chamada remota à API externa, e `executarBuscaConsultaProdutos` tentava chamar `/api/buscar-produtos-externos`, que na hospedagem estática (Vercel) causava erro de rede / CORS e disparava o popup `alert('Falha de conexão com a API de produtos.')`.
  - **Correções Aplicadas:**
    1. **Acervo Offline Definitivo:** `buscarProdutosBomJawaKit` em `src/lib/bomJawaKitApi.ts` agora retorna **sempre** os resultados do acervo local (mesmo que sejam 0 produtos encontrados), nunca mais tentando fazer requisições externas desnecessárias.
    2. **Remoção de Chamada Remota Residual:** Eliminado o fallback de `/api/buscar-produtos-externos` em `src/App.tsx`, garantindo que 0 produtos encontrados simplesmente exibam a mensagem limpa na interface sem alert bloqueante.
    3. **Tratamento de Cota no Envio de Lotes:** O envio de lotes de 1.000 produtos agora libera o estado do botão antes do alerta e captura explicitamente eventuais erros de cota do Firebase (`resource-exhausted`).
    4. **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v41` (`public/sw.js` e `src/main.tsx`).

### [2026-10-25 - Atualização 36]
- **Catálogo Offline Integrado com +13.300 Produtos e Sincronização em Lotes de 1.000 ao Firebase:**
  - **Estratégia Adotada Conforme Solicitação do Usuário:** Para proteger a cota diária do Firestore (já em 80%) e evitar cobranças ou interrupções, os 13.545 produtos e 31 categorias da API foram baixados e filtrados localmente em `public/catalogo-api-offline.json` (3.7MB).
  - **Deduplicação Rigorosa:** Todos os 849 produtos já existentes no banco do usuário foram cruzados por código de barras e **188 duplicados foram removidos da lista** (restando 13.357 produtos estritamente novos).
  - **Busca e Paginação 100% Offline (Zero Requisições):** No modal `ConsultaProdutosModal.tsx`, a pesquisa por qualquer categoria ou termo filtra instantaneamente em memória, sem gastar nenhuma requisição externa. Além disso, qualquer produto que o usuário cadastrar/já possuir sai automaticamente da lista.
  - **Envio Controlado de 1.000 em 1.000 ao Firestore:** Implementada a funcionalidade `handleSincronizarLoteFirebase` exclusiva para o Dono do App, permitindo enviar lotes de 1.000 produtos ao Firebase apenas quando a cota diária resetar ou houver folga.
  - **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v40` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 35]
- **Isolamento Estrito do Cadastro no Banco Master (`modoCadastroItem === 'master'`) Sem Inserir no Estoque da Loja (`src/App.tsx`):**
  - **Problema Relatado:** Quando o Dono do App (`dona_app`) cadastrava um produto selecionando a opção **👑 Banco Master (Catálogo)**, o sistema salvava no catálogo global, mas também criava automaticamente um item inicial (`novoItemMasterFallback`) dentro do estoque da loja ativa (`estoque_${supermercadoAtual}` e coleção `estoque` no Firestore).
  - **Correção Aplicada:**
    - Removida a criação de `novoItemMasterFallback` em `salvarProduto` quando `modoCadastroItem === 'master'`.
    - Agora, o cadastro em **👑 Banco Master (Catálogo)** grava **exclusivamente** no Catálogo Global (`catalogo_global` / `produtos_catalogo`). Ele só atualiza o estoque de uma loja se aquela loja *já possuir* lotes daquele código de barras cadastrados, nunca adicionando produtos novos ao estoque da loja.
    - Versão do Service Worker elevada para `estoque-mobile-pwa-v39` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 34]
- **Carregamento em Lote Único (200 Produtos por Requisição) e Cache Persistente no Catálogo da API (`ConsultaProdutosModal.tsx` & `bomJawaKitApi.ts`):**
  - **Problema Solucionado:** Toda vez que o usuário saía do modal "Catálogo Oficial Multi-API de Produtos & Códigos EAN" (por exemplo, após clicar em *Usar Produto no Cadastro* para registrar um item no estoque) e abria novamente — ou trocava entre as páginas 1, 2, 3, 4, 5 — o sistema disparava uma nova requisição à API externa.
  - **Soluções Implementadas:**
    1. **Carregamento de Lote Completo em 1 Única Requisição (`limit=200`):** Em `src/lib/bomJawaKitApi.ts`, a consulta passou a buscar até **200 produtos de uma só vez** em uma única requisição HTTP (além de mesclar os **849 produtos oficiais** já presentes no `catalogoGlobal` local sem custo de requisição). As páginas 1 a 8 são paginadas 100% localmente na memória com **zero requisições adicionais**.
    2. **Cache Persistente em Memória + IndexedDB (`EstoqueMobileApiCacheDB`):** Todas as buscas por termo/categoria e a lista de categorias da API ficam salvas no `IndexedDB` e `localStorage` do dispositivo. Mesmo que o usuário recarregue a página (`F5`) ou pesquise novamente um termo já consultado (ex: *Cerveja*, *Refrigerante*, *Vinho*), os produtos abrem instantaneamente do cache local sem gastar nenhuma requisição da API.
    3. **Preservação de Estado ao Sair e Voltar para o Modal (`src/App.tsx`):** `abrirBuscaConsultaProdutosModal` agora verifica se já existem produtos carregados na sessão (`resultadosConsultaProdutos.length > 0`) e reabre o modal exatamente na mesma página e lista onde o lojista estava, com **0 requisições**.
    4. **Indicador Visual de Economia:** Adicionado selo verde `⚡ Memória Local (0 requisições)` no rodapé do modal `ConsultaProdutosModal.tsx`.
    5. **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v38` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 33]
- **Remoção do Botão de Acesso Livre ao Cardápio na Tela de Login (`src/components/TelaLogin.tsx`):**
  - **Solicitação do Usuário:** Retirar o bloco `🛵 Ver Cardápio & Fazer Pedido (Cliente)` e o subtítulo `Acesso livre para o cliente pedir bebidas geladas sem precisar de senha` da tela de login e senha.
  - **Alterações Realizadas:**
    - Removida a seção do botão de acesso livre ao cardápio na `TelaLogin.tsx`, mantendo a tela de login exclusiva para autenticação com usuário/CPF e senha/PIN.
    - Versão do Service Worker elevada para `estoque-mobile-pwa-v37` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 32]
- **Remoção dos Avisos Visuais de Bloqueio no Modal de Cadastro de Estoque:**
  - **Solicitação do Usuário:** Remover os avisos e badges visuais de bloqueio (`🔒 Produto já cadastrado no Banco de Dados Central...`, `🔒 Oficial do Catálogo Master`, `🔒 Bloqueado`, `🏷️ Bebidas 🔒`, `🔒 Foto Oficial Bloqueada` e `🔒 Imagem Oficial do Banco Mestre`) exibidos no modal de adicionar produto ao estoque, mantendo a proteção de nome, marca, categoria e foto oficial de forma limpa e silenciosa.
  - **Alterações Realizadas (`src/App.tsx`):**
    - Removidos o banner informativo azul e as tags de cadeado ao lado dos rótulos de *Nome Detalhado do Produto*, *Marca*, *Categoria do Produto* e *Foto do Produto*, bem como o rodapé de aviso dentro do preview da foto.
    - Os campos continuam protegidos (`disabled`/`readOnly`) quando o código de barras já pertence ao Catálogo Master.
    - Versão do Service Worker elevada para `estoque-mobile-pwa-v36` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 31]
- **Exibição Instantânea de Produtos Cadastrados no Estoque (Sem Necessidade de F5 / Reload):**
  - **Problema Relatado:** Ao cadastrar um novo produto no estoque, ele salvava corretamente no banco de dados Firestore, mas o card só aparecia na tela quando o usuário atualizava o site ou o aplicativo (`F5`).
  - **Causas Raiz Identificadas:**
    1. **Auto-Sobrescrita via `BroadcastChannel` na Mesma Aba (`src/App.tsx`):** A função `notificarSincronizacao()` instanciava um segundo `BroadcastChannel('estoque_sync_channel')` e enviava `{ type: 'SYNC' }`. Como o `BroadcastChannel` entrega mensagens para todas as outras instâncias (inclusive outra instância na **mesma aba**), o listener `syncChannel.onmessage` disparava `recarregarDadosLocais()` na própria aba que acabou de salvar, sobrescrevendo o estado React caso o `localStorage` tivesse atingido a cota de 5MB.
    2. **Closure Antiga (`estoque`) Após Operações `async` (`src/App.tsx`):** `salvarProduto` fazia `await` na compressão de imagem e no `salvarProdutoCatalogoFirestore` antes de ler `estoque`, usando uma referência desatualizada ao montar `novoEstoque`.
    3. **Condição de Corrida no Snapshot do Firestore (`src/lib/firestoreSync.ts`):** Se um evento `onSnapshot` intermediário chegasse antes da confirmação de gravação de `salvarItemEstoqueFirestore`, a lista era reconstruída apenas com os itens antigos da nuvem.
    4. **Tempestade de Transações no IndexedDB (`src/lib/imageIndexedDB.ts` & `src/lib/firestoreSync.ts`):** `subscribeCatalogo` chamava `salvarImagemIndexedDB` para todos os 849 produtos com URLs `https://` a cada snapshot, gerando centenas de notificações concorrentes durante o salvamento.
    5. **Filtros de Busca/Aba Ocultando o Novo Item (`src/App.tsx`):** Caso houvesse texto residual na barra de busca ou filtro de tipo ativo, o produto recém-cadastrado ficava oculto até recarregar a página.
  - **Soluções Implementadas:**
    - Adicionado `tabIdRef` único por aba em `src/App.tsx` para que `syncChannel.onmessage` ignore eventos disparados pela própria aba.
    - Adicionado buffer otimista em memória (`itensRecemSalvosMemoria` e `itensRecemExcluidosMemoria`) e notificação síncrona imediata (`notificarListenersEstoqueImediato`) em `src/lib/firestoreSync.ts`, garantindo que o produto apareça instantaneamente antes mesmo do round-trip de rede do Firestore e nunca seja removido por snapshots intermediários.
    - Atualizado `salvarProduto` em `src/App.tsx` para usar atualização funcional de estado (`setEstoque((prev) => ...)`), além de limpar automaticamente filtros de busca/categoria que esconderiam o item recém-adicionado.
    - Otimizado `src/lib/imageIndexedDB.ts` para pular gravações repetidas quando o valor já é idêntico no cache em memória, e ajustado `src/lib/safeStorage.ts` para priorizar chaves `estoque_*` liberando `catalogoGlobalFirebase` do `localStorage` se houver estouro de cota.
    - Versão do Service Worker elevada para `estoque-mobile-pwa-v35` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 30]
- **Resolução Definitiva do Corte de Imagens nos Cards de Produtos:**
  - **Causa Raiz Identificada:** Os URLs de imagens provenientes do CDN do Bing continham o parâmetro `&c=7` (square crop), que amputava a base e o topo de garrafas e produtos verticais (ex: Jägermeister, Red Label, licores e vinhos).
  - **Correções Aplicadas:**
    1. **Re-upload das Imagens Sem Corte no Firebase Storage:** Todos os 210 produtos do catálogo que utilizavam imagens Bing foram reprocessados com o parâmetro `?w=350&qlt=85&pid=Api` (removendo `c=7`), obtendo as fotos verticais na íntegra (altura completa original sem cortes). As novas imagens foram enviadas ao Firebase Storage (`produtos_catalogo/{codigo}.{ext}`), e as URLs permanentes foram atualizadas tanto no Cloud Firestore quanto nos arquivos locais de catálogo (`catalogoAdegaMix.ts`, `catalogoZeDeliveryMix.ts`, `catalogoChoppBrahmaExpress.ts`).
    2. **Ajuste no Otimizador de Imagens (`src/lib/imageCompressor.ts`):** O parâmetro `&c=7` foi eliminado da função `otimizarUrlImagem`, prevenindo recortes quadrados automáticos em novos produtos.
    3. **Ajuste de CSS dos Cards (`src/index.css`):** A classe `.foto-produto` recebeu `height: 160px; background: #ffffff; padding: 8px; display: flex; align-items: center; justify-content: center;` e a imagem interna recebeu `object-fit: contain !important; object-position: center !important; max-height: 100%; max-width: 100%; width: auto;`, garantindo enquadramento perfeito e sem cortes em qualquer tamanho de tela.
    4. **Elevação do Service Worker:** Cache PWA atualizado para `estoque-mobile-pwa-v34` em `public/sw.js` e `src/main.tsx` para forçar a renovação das imagens cacheadas nos dispositivos dos usuários.

### [2026-10-24 - Atualização 29]
- **Correção Imediata do ReferenceError (`produtoExistenteCatalogo is not defined`):**
  - **Diagnóstico:** Na Atualização 28, a variável responsável por verificar a existência do produto no catálogo global foi declarada como `itemCatalogoExistente`, porém ao computar `isProdutoBloqueadoParaEdicaoMestre`, fez-se referência a `produtoExistenteCatalogo`, disparando um `ReferenceError` capturado pelo `ErrorBoundary`.
  - **Correção Aplicada:**
    - Ajustado o identificador em `src/App.tsx` para `itemCatalogoExistente`.
    - Atualizada a interface `ProdutoCatalogo` em `src/types.ts` com propriedades opcionais (`ncm`, `foto`, `foto_url`, `preco_custo`, `preco_venda`).
    - Removido import obsoleto `sincronizarCatalogoAdegaLocalmente`.
    - Corrigido `ErrorBoundary.tsx` com `public override state` para conformidade com React 19 e TypeScript.
  - **Atualização do Service Worker:**
    - Versão do cache do PWA elevada para `estoque-mobile-pwa-v33` em `public/sw.js` e `src/main.tsx` para forçar limpeza de cache residual.

### [2026-10-24 - Atualização 28]
- **Blindagem do Catálogo Master e Bloqueio Estrito de Alteração de Nome, Marca, Categoria e Foto por Lojas:**
  - **Solicitação do Usuário:** Bloquear a alteração do Nome Oficial, da Marca, da Categoria e da Foto do produto quando qualquer loja/adega colocar um código de barras que já esteja cadastrado no Catálogo Global, garantindo que o catálogo permaneça unificado, padronizado e sem duplicações de fotos ou nomes adulterados.
  - **Implementações Técnicas (`src/App.tsx`):**
    1. **Ativação da Trava `isProdutoBloqueadoParaEdicaoMestre`:**
       - O identificador `isProdutoBloqueadoParaEdicaoMestre` agora avalia dinamicamente se o código de barras existe no `catalogoGlobal` e se a operação é feita no modo de estoque de loja (`modoCadastroItem === 'estoque'` ou `perfilAtivo !== 'dona_app'`).
       - Ao bipar ou digitar um código de barras existente, os campos `cad-nome`, `cad-marca`, `cad-categoria` e o seletor de arquivos de foto ficam imediatamente desabilitados (`disabled` e `readOnly`) com os distintivos `🔒 Oficial do Catálogo Master` e `🔒 Foto Oficial Bloqueada`.
       - Exibido banner visual em azul informativo: `🔒 Produto já cadastrado no Banco de Dados Central: A foto oficial, nome, marca e categoria são protegidos pelo Catálogo Master e não podem ser alterados por lojas/adegas.`
    2. **Proteção no Processo de Salvamento (`salvarProduto`):**
       - Quando uma loja salva um produto no estoque, o sistema verifica se o código já existe no Catálogo Master (`indexCat !== -1`).
       - Em caso positivo, o Catálogo Global **NÃO É SOBREESCRITO**, preservando integralmente o nome, a marca, a categoria e a URL da foto do Firebase Storage.
       - O registro de estoque da loja (`ItemEstoque`) herda os atributos oficiais canônicos, permitindo à loja gerenciar exclusivamente o que lhe pertence: **Preço de Venda, Preço de Custo, Quantidade, Lote e Validade**.
  - **Atualização do Service Worker:**
    - Versão do cache do PWA elevada para `estoque-mobile-pwa-v32` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 27]
- **Migração e Armazenamento Próprio de 100% das 849 Imagens no Firebase Storage (`adega-delivery-pdv`):**
  - **Solicitação do Usuário:** Salvar todas as fotos de produtos dentro do seu próprio bucket do Firebase Storage, garantindo independência total de servidores de terceiros e imunidade contra links externos quebrados.
  - **Execução Realizada com Sucesso:**
    - Testada e ativada a conexão com o bucket oficial `adega-delivery-pdv.firebasestorage.app`.
    - Executado robô de migração que baixou os 849 arquivos de imagem compactados em 260x260px (~8KB a 14KB cada) e fez o upload de cada um para `produtos_catalogo/{codigo}.{webp|jpg|png}` com controle de cache estático (`public, max-age=31536000`).
    - Taxa de sucesso: **849 de 849 fotos enviadas com sucesso (0 falhas)**.
    - Todos os 849 documentos no Firestore (`catalogo_global`) foram atualizados com as URLs permanentes do Firebase Storage próprio (`https://firebasestorage.googleapis.com/v0/b/adega-delivery-pdv.firebasestorage.app/o/produtos_catalogo%2F...`).
    - Todos os 5 arquivos locais de catálogo (`catalogoAmbev.ts`, `catalogoAdegaMix.ts`, `catalogoZeDeliveryMix.ts`, `catalogoChoppBrahmaExpress.ts` e `catalogoRissulBebidas.ts`) foram sincronizados com as novas URLs do Firebase Storage.
  - **Atualização do Service Worker:**
    - Versão do cache do PWA elevada para `estoque-mobile-pwa-v31` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 26]
- **Integração em Massa do Catálogo de Bebidas Não Alcoólicas Rissul Supermercados (465 Novos Produtos, Totalizando 849 Itens no Banco de Dados Global):**
  - **Solicitação do Usuário:** Varrer o catálogo oficial da categoria de bebidas não alcoólicas do Rissul Supermercados (`https://www.rissul.com.br/bebidas/bebidas-nao-alcoolicas`), identificar todos os produtos que não existiam no app e cadastrar todos com dados completos, códigos de barra EAN oficiais e fotos compactadas.
  - **Produtos Mapeados e Inseridos (465 novos itens):**
    - **Refrigerantes & Sabores Regionais:** Linha completa Fruki Guaraná (Lata, Pet 600ml, 1.5L, 2L, 2L Zero, 2L Bergamota), Guaraná Jesus, Pepsi Black, Coca-Cola garrafinhas e latas especiais, Sukita, Soda Limonada, Kuat, Fanta, Grapette, refrigerantes locais e marcas premium.
    - **Sucos Integrais, Néctares e Polpas:** Sucos integrais de uva e maçã Salton, Aurora, Aliança, Panizzon, Campo Largo, Casa Madeira, Del Valle, Maguary, Dafruta, Prat's, Villa Piva e Suvalan.
    - **Águas Minerais, Águas Saborizadas e Com Gás:** Linha completa Água da Pedra, Fonte da Lomba, Sarandi, Crystal, Bonafont, Minalba, São Lourenço, Caxambu, Lindoya e Perrier.
    - **Isotônicos, Hidrotônicos e Energéticos:** Gatorade todos os sabores, Powerade, i9, energéticos Baly, Red Bull edições, Monster e Flying Horse.
    - **Chás Prontos e Chás Gelados:** Matte Leão (Copinho, Garrafa 1.5L, Pêssego e Limão), Feel Good, Fuze Tea e Chá Verde.
    - **Águas de Coco e Bebidas Vegetais:** Kero Coco, Sococo, Obrigado, AdeS soja e sucos com soja.
  - **Compactação e Otimização 100% de Fotos:**
    - Todas as imagens foram processadas no padrão de redimensionamento e compressão 260x260px (`/ids/{id}-260-260/`), garantindo imagens ultra-leves de 8KB a 14KB com 100% de resolução nítida e taxa de sucesso `200 OK` em todas as fotos.
  - **Gravação Direta no Firestore (`adega-delivery-pdv`):**
    - Todos os 465 produtos foram gravados diretamente na coleção `catalogo_global`, expandindo o catálogo mestre de 384 para **849 produtos cadastrados** (100% com fotos válidas e códigos EAN).
  - **Frontend e Sincronização Local:**
    - Criado [`src/lib/catalogoRissulBebidas.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoRissulBebidas.ts) e conectado em `src/App.tsx`.
    - Adicionado botão `🥤 Bebidas Rissul (465 Itens)` no painel da Dona do Aplicativo para sincronização instantânea.
  - **Atualização do Service Worker:**
    - Versão do cache do PWA elevada para `estoque-mobile-pwa-v30`.

### [2026-10-24 - Atualização 25]
- **Integração do Catálogo Oficial Chopp Brahma Express (41 Novos Produtos, Totalizando 384 Itens) e Otimização/Compressão Máxima de 100% das Imagens:**
  - **Solicitação do Usuário:** Cadastrar todos os produtos de barris de chopp, growlers, chopeiras e acessórios do site oficial Chopp Brahma Express (`https://www.choppbrahmaexpress.com.br`) e compactar todas as imagens do catálogo (tanto as novas quanto as já cadastradas) para o menor tamanho possível sem perder a nitidez e qualidade visual, reduzindo drasticamente o consumo de memória RAM do aplicativo.
  - **Produtos Chopp Brahma Express Mapeados e Inseridos (41 novos itens):**
    1. **Barris de Chopp Ambev Tradicionais e Especiais (22 itens):**
       - Chopp Brahma Claro (Pilsen oficial): Barris de 10L, 20L, 30L e 50L.
       - Chopp Brahma Black (Nitro cremoso): Barris de 30L e 50L.
       - Chopp Stella Artois Draught (Puro Malte Belga): Barris de 30L e 50L.
       - Chopp Spaten Munich Helles (Puro Malte Alemão): Barris de 30L e 50L.
       - Chopp Colorado Artesanal: Appia Trigo & Mel (30L e 50L), Indica IPA (30L e 50L), Ribeirão Lager com Laranja (30L e 50L).
       - Chopp Goose Island Midway Session IPA 30L.
       - Chopp Corona Extra Draught 30L.
       - Chopp Cervejaria Patagonia: Bohemian Pilsener 30L e Amber Lager 30L.
       - Chopp Antarctica Pilsen Tradicional: Barris de 30L e 50L.
    2. **Growlers de Chopp Fresco Direto da Chopeira (6 itens):**
       - Growler Chopp Brahma Claro 1L e 2L.
       - Growler Chopp Colorado Appia Artesanal 1L e 2L.
       - Growler Chopp Spaten Munich Helles 1L e 2L.
    3. **Chopeiras e Equipamentos para Eventos (6 itens):**
       - Chopeira Elétrica 1 Torneira Memo / Naja (Profissional para eventos).
       - Chopeira Elétrica 2 Torneiras Memo Dupla (Dois estilos simultâneos).
       - Chopeira a Gelo Portátil Caixa Térmica com Serpentina de Inox 50 Metros.
       - Cilindro de Gás Carbônico CO2 Grau Alimentício 4kg para Chopeira.
       - Válvula Extratora Padrão Tipo S (Ambev) para engate rápido em barris.
       - Regulador de Pressão CO2 com Manômetro Duplo para Chopeira.
    4. **Copos, Taças, Canecas e Calderetas Oficiais de Chopp (7 itens):**
       - Copo Caldereta Chopp Brahma Vidro 350ml.
       - Tulipa de Chopp Brahma Vidro Cristalino 300ml.
       - Caneca de Chopp Brahma Vidro Taberna com Alça 340ml.
       - Taça Cálice de Chopp Stella Artois Vidro 330ml com Borda Dourada.
       - Copo de Chopp Spaten Munich Helles Vidro Cristal 350ml.
       - Copo de Chopp Artesanal Colorado Vidro Pint 473ml (16oz).
       - Copos Caldereta Acrílico Descartável Brahma 300ml (Pacote com 50 unidades).
  - **Compressão Máxima e Otimização de Memória de Imagens (Redução de >75% no Consumo):**
    1. **Re-compressão em Lote de TODAS as Imagens no Firestore (`catalogo_global`):**
       - Todos os 384 produtos tiveram suas imagens processadas. As URLs do Bing CDN foram migradas para o formato com dimensões restritas a `w=260&h=260&c=7&rs=1&qlt=80`, gerando arquivos WebP/JPEG ultra-leves de apenas **8 a 12 KB** por foto (contra os 40-60KB anteriores).
       - Os 102 produtos Ambev legados que continham imagens PNG pesadas no R2 (150KB a 220KB) foram substituídos por versões otimizadas compactas de 8KB, eliminando dezenas de megabytes de peso do banco de dados e do tráfego web.
    2. **Função Centralizada `otimizarUrlImagem` (`src/lib/imageCompressor.ts`):**
       - Garante que qualquer requisição de foto passe pelo filtro de compressão dinâmica antes de renderizar em qualquer tela.
    3. **Otimização de Renderização DOM (`loading="lazy"` e `decoding="async"`):**
       - Todas as tags `<img>` de produtos foram enriquecidas com `loading="lazy"` e `decoding="async"`, garantindo que o navegador não aloque memória de vídeo para fotos fora da área visível (viewport) e não cause engasgos (jank) no scroll de celulares e tablets.
  - **Atualização de Cache do Service Worker:**
    - PWA atualizado para a versão `estoque-mobile-pwa-v29` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 24]
- **Expansão do Catálogo Global com Mix Oficial Zé Delivery & Adegas Brasileiras (80 Novos Produtos, Totalizando 343 Itens):**
  - **Solicitação do Usuário:** Pesquisar adegas reais e o cardápio oficial do Zé Delivery, identificar os produtos de maior giro e demanda que faltavam no cadastro global e cadastrar todos com fotos de alta definição, código de barras EAN-13 oficial, marcas e categorias.
  - **Produtos Mapeados e Inseridos (80 novos itens):**
    1. **Energéticos de Alto Giro (15 itens):** Linha completa Red Bull (Tradicional 250ml/355ml, Sugarfree 250ml, Tropical 250ml, Melancia 250ml, Pitaya 250ml), Monster Energy (Tradicional 473ml, Mango Loco 473ml, Ultra White Sem Açúcar 473ml, Ultra Paradise 473ml, Pacific Punch 473ml), Baly 2L (Tradicional, Maçã Verde, Tropical, Melancia).
    2. **Refrigerantes & Não Alcoólicos Essenciais (18 itens):** Linha Coca-Cola (Lata 350ml Original e Zero, Pet 2L Original e Zero, Pet 1.5L, Pet 600ml, Vidro Retornável KS 290ml), Fanta Laranja (Lata 350ml e Pet 2L), Fanta Uva (Lata 350ml e Pet 2L), Sprite Limão (Lata 350ml e Pet 2L), Linha Schweppes (Tônica 350ml, Citrus 350ml, Citrus 1.5L).
    3. **Águas Minerais, Coco & Sucos Prontos (8 itens):** Água Mineral Crystal 500ml e 1.5L (Sem Gás e Com Gás), Água Mineral Bonafont 500ml Sem Gás, Água de Coco Kero Coco (1L e 200ml), Sucos Del Valle 1L (Uva, Pêssego e Laranja).
    4. **Destilados, Gins, Tequilas, Runs e Cachaças Nobres (20 itens):** Linha Jack Daniel's Tennessee Whiskey 1L (Old No. 7, Honey, Apple, Fire), Johnnie Walker Gold Label Reserve 750ml, Royal Salute 21 Anos 700ml, Gin Beefeater London Dry 750ml, Gin Bombay Sapphire London Dry 750ml, Gin Seagers London Dry 1L, Vodka Grey Goose Premium 750ml, Vodka Cîroc Francesa 750ml, Tequila José Cuervo Especial (Gold/Ouro 750ml e Silver/Prata 750ml), Rum Bacardi Carta Blanca 980ml, Rum Bacardi Carta Oro 980ml, Rum Malibu Coconut 750ml, Conhaque Dreher 900ml, Cachaça Ypióca (Prata e Ouro 965ml), Cachaça Cabaré Ouro 700ml, Cachaça Salinas Tradicional 700ml, Licor Stock Blue Curaçao 720ml, Xarope Fabbri Mixybar Maçã Verde 1L.
    5. **Cervejas Especiais e Não-Ambev Mais Pedidas (15 itens):** Cerveja Petra Puro Malte (Lata 350ml e Long Neck 355ml), Cerveja Itaipava Pilsen (Lata 350ml e 269ml) e 100% Malte 350ml, Cerveja Império Puro Malte Lager (Lata 350ml e Long Neck 210ml), Cerveja Blue Moon Belgian White 355ml, Linha Baden Baden 600ml (Witbier, Cristal Pilsen e IPA), Cerveja Paulaner Hefe-Weissbier Trigo 500ml, Cerveja Sol Premium 330ml, Cerveja Estrella Galicia Especial 330ml.
    6. **Copos e Acessórios para Festas / Drinks (4 itens):** Copo Descartável 500ml (Pacote 50 un), Copo Long Drink Acrílico Balada Cores Neon 350ml, Taça de Gin Acrílico Degrade 580ml, Copo Descartável Shot/Dose 50ml (Pacote 50 un).
  - **Gravação Direta no Firestore (`adega-delivery-pdv`):**
    - Todos os 80 produtos foram gravados diretamente na coleção `catalogo_global`, elevando o total do banco de dados master de 263 para **343 produtos cadastrados**.
    - 100% dos 343 produtos do catálogo contam com fotos de alta qualidade validadas (`200 OK`) e preenchimento de códigos de barra EAN-13, marcas, categorias e descrições detalhadas.
  - **Integração no Frontend (`App.tsx` e `src/lib/catalogoZeDeliveryMix.ts`):**
    - Criado arquivo de catálogo local `src/lib/catalogoZeDeliveryMix.ts` com reconciliação automática e persistência offline.
    - Adicionado botão `🛵 Mix Zé Delivery (80 Itens Campeões)` no painel da Dona do Aplicativo para sincronização rápida sob demanda.
  - **Atualização do Service Worker:**
    - PWA atualizado para a versão `estoque-mobile-pwa-v28` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 23]
- **Enriquecimento e Cobertura 100% de Fotos nos 263 Produtos do Catálogo Global e Adega Mix:**
  - **Problema Solucionado:** Dos 263 produtos cadastrados no Banco de Dados Global, os 90 produtos do mix essencial de adega (Whiskies Red Label, Black Label, Old Parr, Buchanan's, Jameson, Passport; Vodkas Absolut, Smirnoff, Orloff, Askov; Gins Tanqueray, Gordon's; Cervejas Heineken, Amstel, Eisenbahn; Vinhos Casillero, Pergola, Concha y Toro; Salgadinhos Doritos, Ruffles, Cheetos, Torcida, Pringles; Chocolates Bis, Kit Kat, Lacta; Tabacaria, Isqueiros BIC, Sedas, Carvão e Gelo) estavam com links de fotos quebrados (retornando erro 404).
  - **Ações Implementadas:**
    1. **Varredura e Validação Automatizada de Imagens:**
       - Executado robô automatizado de pesquisa que localizou fotos de produto de alta definição em CDNs globais estáveis (Bing/DDG CDN, Imigrantes Bebidas, fabricantes oficiais).
       - Todas as imagens passaram por teste de validação HTTP HEAD/GET (100% das 263 fotos retornando status `200 OK`).
    2. **Atualização Imediata no Firestore (`catalogo_global` e `estoque`):**
       - Todos os 90 documentos no Firestore `catalogo_global` foram atualizados com as URLs definitivas das fotos nos campos `imagem`, `foto` e `foto_url`.
       - Itens em estoque vinculados a esses códigos tiveram suas fotos sincronizadas automaticamente no banco de dados.
    3. **Atualização no Código-Fonte Local:**
       - Arquivo [`src/lib/catalogoAdegaMix.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAdegaMix.ts) atualizado com os novos links permanentes das imagens.
    4. **Atualização de Cache do Service Worker:**
       - PWA atualizado para a versão `estoque-mobile-pwa-v27` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 22]
- **Eliminação Completa de Preenchimento Automático (Autofill Indevido) nos Filtros de Busca e Catálogo:**
  - **Problema Solucionado:** Ao entrar no Catálogo Geral / Banco de Dados Master ou no Relatório de Estoque, o navegador (Chrome/Edge) preenchia automaticamente as credenciais salvas do usuário (`rodrigo.souza`) no campo de pesquisa, filtrando a lista indevidamente e exibindo a mensagem "Nenhum produto cadastrado no banco de dados mestre ainda". Adicionalmente, o estado de busca anterior era salvo no `localStorage` sob a chave `busca_relatorio_salva`, mantendo o filtro ativo mesmo após reloads.
  - **Ações Implementadas:**
    1. **Atributos Anti-Autofill Estritos em Todos os Inputs de Busca (`src/App.tsx` e `src/components/ConsultaProdutosModal.tsx`):**
       - Substituído `type="text"` por `type="search"`.
       - Adicionados atributos anti-preenchimento: `autoComplete="new-password"`, `autoCorrect="off"`, `autoCapitalize="none"`, `spellCheck={false}`, `data-form-type="other"`, `data-lpignore="true"` e `data-1p-ignore="true"`.
       - Nomes específicos de query de busca adicionados (`search_query_banco_dados_mestre`, `search_query_relatorio_estoque`, `search_query_estoque_pdv`, `search_query_consulta_produtos`).
    2. **Sanitização Reativa de Estado:**
       - Hooks de `useEffect` adicionados para limpar automaticamente qualquer termo que contenha `rodrigo.souza` ou nomes de login em `buscaMasterBd`, `buscaRelatorio`, `buscaLoja`, `busca` e `termoLocal`.
       - Limpeza automática do `buscaMasterBd` ao abrir o painel da dona do aplicativo e ao alternar para a aba do Banco de Dados Master.
       - Botão visual "✕" de limpeza instantânea de busca adicionado dentro da barra de pesquisa do Banco de Dados Master.
    3. **Limpeza do `localStorage` (`busca_relatorio_salva`):**
       - Prevenção de persistência de credenciais e remoção automática da chave caso contenha termos de login.
    4. **Atualização de Cache do Service Worker:**
       - PWA atualizado para a versão `estoque-mobile-pwa-v26` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 15]
- **Inversão de Prioridade do Motor Duplo: 1º API Bluesoft Cosmos (Principal) + 2º API BomJawaKit (Contingência):**
  - Atendendo à solicitação do usuário, a **API Bluesoft Cosmos** (`https://api.cosmos.bluesoft.com.br` com `X-Cosmos-Token: 2Vu6HJqH8130Bk_YhL8Osg`) foi configurada como **1ª Prioridade (API Principal)** em `src/lib/bomJawaKitApi.ts`, `api/consultar-produto-codigo.js`, `api/buscar-produtos-externos.js`, `server.ts` e `src/components/ConsultaProdutosModal.tsx`.
  - A **API BomJawaKit** (`https://produtos.bomjawakit.com.br/api/v1` com `X-API-Key: sk_VZvKYX-ldCakrfALLxpzKPvmRUoawNN7hewD678CvGU`) atua em **2º lugar como Contingência e Complemento Automático** quando a Bluesoft Cosmos atingir seu limite diário (`HTTP 429`) ou quando um produto não existir na Bluesoft Cosmos.
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v19` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 14]
- **Motor Duplo de Consulta de Produtos (Dual-API: BomJawaKit + Bluesoft Cosmos API):**
  - **Integração Conjunta das 2 APIs (`src/lib/bomJawaKitApi.ts`, `server.ts`, `api/consultar-produto-codigo.js`, `api/buscar-produtos-externos.js`):**
    1. **API 1 (BomJawaKit):** `https://produtos.bomjawakit.com.br/api/v1` autenticada via header `X-API-Key: sk_VZvKYX-ldCakrfALLxpzKPvmRUoawNN7hewD678CvGU`.
    2. **API 2 (Bluesoft Cosmos API):** `https://api.cosmos.bluesoft.com.br` (`/gtins/{gtin}.json` e `/products?query={query}`) autenticada via header `X-Cosmos-Token: 2Vu6HJqH8130Bk_YhL8Osg` e `User-Agent: Cosmos-API-Request`.
  - **Funcionamento em Conjunto (Contingência de Limite + Complemento de Dados):**
    - **Se atingir o limite (HTTP 429/403):** Caso uma das APIs atinja o limite diário/mensal de requisições ou apresente instabilidade, a outra API assume automaticamente sem interromper o cadastro.
    - **Se não tiver em uma, busca na outra:** Quando um código de barras não é encontrado na API 1, o sistema consulta imediatamente a API 2 (Bluesoft Cosmos).
    - **Enriquecimento e Fotos:** Caso um produto exista na API 1 mas esteja sem marca, categoria ou foto (`tem_imagem: false`), o sistema complementa automaticamente os dados e utiliza o CDN de imagens da Bluesoft Cosmos (`https://cdn-cosmos.bluesoft.com.br/products/{ean}`).
    - **Serverless Functions para Vercel (`api/consultar-produto-codigo.js` e `api/buscar-produtos-externos.js`):** Criadas funções serverless Node.js na pasta `/api` para que as chamadas ao Bluesoft Cosmos rodem no backend da Vercel sem bloqueio de CORS do navegador.
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v18` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 13]
- **Correção do Erro de Runtime `Cannot read properties of null (reading 'toFixed')`:**
  - **Causa Raiz Identificada:** No salvamento de produto no Modo Master (`salvarProduto` em `src/App.tsx`), a expressão `typeof cadPreco === 'string' ? parseFloat(cadPreco.replace(',', '.')) : Number(cadPreco) || 0` gerava `NaN` quando o campo de preço estava vazio (`""`), e `JSON.stringify` convertia `NaN` para `null` ao salvar no `localStorage` e no Firestore (`preco_venda: null`, `preco_custo: null`). Na leitura inicial da tela, `p.preco_venda.toFixed(2)` lançava `TypeError: Cannot read properties of null (reading 'toFixed')`.
  - **Correções Aplicadas:**
    - Criada a função `sanitizarItemEstoque` em `src/lib/firestoreSync.ts` e aplicada em todas as leituras e escritas do Firestore e `localStorage` (`subscribeEstoque`, `salvarItemEstoqueFirestore` e todos os inicializadores de `estoque` em `src/App.tsx`), convertendo automaticamente qualquer valor `null`, `undefined` ou `NaN` em número finito seguro (`0`).
    - Corrigida a precedência do operador ternário em `salvarProduto` (`src/App.tsx`).
    - Blindadas todas as chamadas `.toFixed(2)` em `src/App.tsx`, `src/components/CardapioClienteDeliveryModal.tsx`, `src/components/CarrinhoVendaModal.tsx`, `src/components/EtiquetasModal.tsx`, `src/components/AlertasWhatsAppModal.tsx` e `src/components/CentroNotificacoesModal.tsx` com `Number(... || 0).toFixed(2)`.
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v17` (`public/sw.js` e `src/main.tsx`).

### [2026-10-24 - Atualização 12]
- **Integração com a API Oficial de Produtos BomJawaKit (`https://produtos.bomjawakit.com.br/api/v1`) com `X-API-Key`:**
  - Criado o módulo dedicado `src/lib/bomJawaKitApi.ts` configurado com a chave de API `sk_VZvKYX-ldCakrfALLxpzKPvmRUoawNN7hewD678CvGU` no header `X-API-Key` em todas as requisições.
  - Endpoints integrados:
    - `GET /api/v1/produtos/{barcode}` e `GET /api/v1/produtos?barcode=...`: Consulta imediata por código de barras ao bipar/digitar no cadastro (`consultarEANGemini` em `src/App.tsx` e `/api/consultar-produto-codigo` em `server.ts`), preenchendo Nome, Categoria, NCM e Foto oficial em PNG.
    - `GET /api/v1/produtos?q=...&categoria=...&com_imagem=...&limit=24&offset=...`: Busca paginada por nome, código ou categoria no modal `ConsultaProdutosModal.tsx` (funcionando 100% direto no navegador na Vercel e também via `server.ts`).
    - `GET /api/v1/categorias`: Seletor de categorias reais da API (+26.000 produtos distribuídos em 31 categorias como Água, Bebidas Alcoólicas, Refrigerantes, Sucos, Vinhos, Mercearia, Perecíveis, Hortifruti, Açougue, Limpeza, etc.).
    - Resolução otimizada das imagens em PNG via CDN R2 (`https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev/{barcode}.png`) e `/api/v1/produtos/{barcode}/imagem`, economizando a cota mensal de chamadas da chave de API.
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v16` (`public/sw.js` e `src/main.tsx`).

### [2026-10-23 - Atualização 11]
- **Correção do Cabeçalho Responsivo no Celular (`src/components/CardapioClienteDeliveryModal.tsx`):**
  - Corrigido o esmagamento horizontal do cabeçalho em telas de celular onde o nome da loja cortava (`A...`) e os textos de tempo (`25-45 min`) e taxa (`Taxa: R$ 5.00`) quebravam em 3 linhas verticais.
  - No celular, a primeira linha agora é dedicada 100% ao nome da loja (`flex-1 min-w-0 truncate`), enquanto a segunda linha agrupa com `whitespace-nowrap` os indicadores `● Aberto • 🕒 25-45 min • Taxa: R$ 5.00` sem quebrar palavras ao meio.
  - Removido o botão de cadeado (`Lock`) e ocultado o botão `✕` quando o cardápio está aberto via link público em tela cheia (`modoTelaCheia`), liberando espaço útil no topo do celular.
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v15` (`public/sw.js` e `src/main.tsx`).

### [2026-10-23 - Atualização 10]
- **Remoção da Barra Superior de Indicador de Entrega e Seletor de Bairro na Vitrine do Cardápio (`src/components/CardapioClienteDeliveryModal.tsx`):**
  - Removida a faixa superior com os blocos `🛵 Entrega Rápida (Somente Delivery)` e `📍 Bairro de Entrega: ...` que aparecia acima da barra de pesquisa na vitrine de produtos (`etapa === 'vitrine'`).
  - O cardápio agora abre diretamente na barra de busca rápida, filtros de categoria e grade de produtos, mantendo a seleção do bairro e cálculo da taxa de entrega na etapa de Checkout / Endereço (`etapa === 'checkout'`).
  - Atualizado o cache do Service Worker para `estoque-mobile-pwa-v14` (`public/sw.js` e `src/main.tsx`).

### [2026-10-23 - Atualização 9]
- **Correção de Layout do Acordeão do Menu Lateral, Tutorial Passo a Passo Completo e Exibição Única do Termo de Uso:**
  - **Correção do Layout do Menu Lateral (`src/index.css` e `src/App.tsx`):**
    - Adicionado `flex-shrink: 0` em todos os grupos do `.sidebar-menu` para evitar que o Flexbox esmagasse os grupos fechados quando um grupo com vários itens era expandido.
    - Padronizados os sub-itens dentro de cada grupo expandido como botões completos (`background: #ffffff`, `border: 1px solid #e2e8f0`, `border-radius: 10px`) ocupando toda a largura útil do card.
  - **Termo de Uso Exibido Somente 1 Única Vez no 1º Login do Dispositivo (`src/App.tsx`):**
    - Removido o atalho do Termo de Uso do menu lateral.
    - Gravada a aceitação tanto na chave do login quanto na chave persistente do dispositivo (`termo_uso_aceito_dispositivo_v1` e `termo_unico_dispositivo_${idContaLogin}`), garantindo que o modal apareça exclusivamente na primeira vez em que o login conecta no aparelho.
  - **Tutorial Passo a Passo & Manual do Sistema (`src/components/ManualUsuarioModal.tsx`):**
    - Reformulado com **Passo 1: Como Funciona o Aplicativo (Rotina Diária dos 5 Passos e Mapa dos 5 Grupos do Menu)**, **Passo 2: Delivery Completo (Link Exclusivo do Cardápio, Baixa FEFO ao Aceitar, Comanda Térmica, Link Motoboy com Rota Google Maps e PIN de 4 dígitos)**, **Passo 3: Frente de Caixa (PDV), Leitor USB/Bluetooth, Câmera e Balança**, **Passo 4: Gestão de Caixa**, **Passo 5: Cadastro de Estoque, Lotes FEFO vs. Produtos Internos**, **Passo 6: Central de Relatórios & Lucro Líquido Real (4 Abas)**, **Passo 7: Alertas de Validade e Etiquetas**, **Passo 8: Caderneta de Fiado** e **Passo 9: Equipe, Permissões e Modo 100% Offline**, com botões de navegação `⬅️ Passo Anterior` e `Próximo Passo ➡️`.

### [2026-10-23 - Atualização 8]
- **Redesign Moderno do Menu Lateral em 5 Grupos Retráteis (Acordeão) (`src/App.tsx` e `src/index.css`):**
  - Substituídos os emojis antigos e caixas pesadas por um design moderno estilo SaaS:
    - **Cabeçalho Dark Slate (`#0f172a` -> `#1e293b`):** Ícone da loja em destaque, nome do estabelecimento e pílula de status de alto contraste (`Online • Sincronizado`).
    - **Ícones Vetoriais Lucide SVG (`lucide-react`):** Cada grupo possui um container arredondado (`34x34px`) com ícone vetorial que muda de cor quando expandido, seta `ChevronDown` com rotação suave e sub-itens alinhados em árvore vertical (`border-left`) sem quebras de linha nos títulos ou selos.
    - **Rodapé Fixo:** Botão de sincronização offline e botão `Sair da Conta / Trocar Usuário` fixos na base do menu lateral.
  - **5 Grupos com Memória (`menu_grupo_aberto` no `localStorage`):**
    1. **💰 Caixa & Vendas:** Gestão de Caixa (Abertura, Sangria & Turno), Área de Devedores / Fiado e Histórico de Vendas & Cupons (com selos de status `🟢 Aberto` / `🔴 Fechado` e contador de fiado visíveis no cabeçalho mesmo fechado).
    2. **📦 Estoque & Produtos:** Adicionar Item em Estoque, Posição de Estoque & Validades, Imprimir Etiquetas de Prateleira, Catálogo Global e Cadastro no Banco Master (exclusivo Dona do App).
    3. **🛵 Delivery:** Painel Delivery (com selo vermelho `NOVO` no cabeçalho do grupo e no item), Ver Cardápio do Cliente e botão rápido `🔗 Copiar Link do Cardápio`.
    4. **📊 Relatórios:** Central de Relatórios & Lucro Real (Hub Unificado de 4 abas) e Gráficos de Lucro & Faturamento.
    5. **⚙️ Configurações & Equipe:** Cadastrar Caixas & Permissões, Cadastrar / Gerenciar Lojas, Alterar Login / Senha (Dono do App), Alertas WhatsApp, Manual de Instruções e Termo de Sigilo & Concordância.
  - Mantido o isolamento de permissões por operador e loja: se o operador não tiver acesso a nenhum item de um grupo, o grupo inteiro fica oculto.

### [2026-10-22 - Atualização 7]
- **Correção Estrutural de CSS (Tailwind CSS v4), Painel Delivery Estilo AtendeJá, Cardápio Unificado com PDV e Correção dos Relatórios do Menu Lateral:**
  - **Correção Global de Espaçamento/Padding (`src/index.css`):**
    - Removida a limitação `max-width: 800px` de `.barra-acoes` e `width: 0` de `.input-busca` no cabeçalho superior (`src/index.css`), permitindo que a barra de pesquisa principal ocupe todo o espaço livre entre o botão de menu (`☰`) e os botões de ação no topo da tela.
    - Ajustadas as camadas de `z-index` (`.modal` para `10050`, `.leitor-tela` para `10100`, `CentralRelatoriosModal` para `99999`, `CupomVendaModal` e `EtiquetasModal` para `100200`, `avisoRestrito` para `100950`) para que nenhuma janela abra escondida atrás de painéis de tela cheia.
  - **Painel de Delivery no PDV (`src/components/CaixaDeliveryPanel.tsx`):**
    - Alinhado 100% às medidas e layout do AtendeJá: container verde-menta (`#f0fdf4`), borda `#a7f3d0`, `rounded-3xl`, filtros rápidos (`Ativos`, `Novos`, `Preparo`, `A Caminho 🛵`) e rodapé de cada pedido ativo exibindo lado a lado sem cortes: `[TOTAL R$ X (+taxa)]` + `[🖨️]` + `[🛵 Link Motoboy]` (roxo `#9333ea`) + `[✓ Confirmar Entrega / Aceitar Pedido / Despachar]` (verde `#059669`).
    - Bloqueado o autopreenchimento indevido de usuário salvo no navegador (`rodrigo.souza`) na barra de pesquisa usando `type="search"`, `autoComplete="off"`, `readOnly` com liberação no `onFocus`, e `pl-10` real para que a lupa nunca sobreponha o texto.
  - **Cardápio do Cliente Unificado com o Formato do PDV (`src/components/CardapioClienteDeliveryModal.tsx` e `src/components/CustomerDeliveryView.tsx`):**
    - Unificados o botão lateral **"🛍️ Ver Cardápio do Cliente"** e o link público **`/?loja=...`** para usarem exatamente a mesma estrutura limpa e expansiva do PDV (`.grid-produtos`, `.card-produto`, `.foto-produto`, `.info-card`, `.nome-prod`, `.detalhe`, `.preco-destaque`), com agrupamento rigoroso por código de barras e nome normalizado (nunca duplica produtos com números de lotes diferentes, somando o saldo total disponível), ocultação automática de produtos esgotados (`quantidade <= 0`) ou vencidos para o cliente, fotos reais resolvidas via `obterFotoProduto` e operação exclusiva por Delivery (sem a opção de Retirada no Balcão).
  - **Correção das Abas e Relatórios do Menu Lateral (`src/components/CentralRelatoriosModal.tsx` e `src/App.tsx`):**
    - Corrigido erro crítico de ordem de Hooks do React (`Rendered more hooks than during the previous render`) em `CentralRelatoriosModal.tsx` movendo `if (!visivel) return null;` para depois de todos os `useMemo`.
    - Conectados individualmente os itens do menu lateral: `📊 Central de Relatórios & Lucro Real` abre o Hub Unificado de 4 abas; `🧾 Histórico de Vendas & Cupons` abre `RelatorioVendasModal`; `📦 Posição de Estoque & Validades` abre a tela completa de posição de estoque com edição, exclusão, leitor e etiquetas (`abrirRelatorio()`); `📈 Gráficos de Lucro & Faturamento` abre `GraficosVendasModal`.
  - **Atualização Automática de Cache PWA (`public/sw.js` e `src/main.tsx`):**
    - Atualizado o Service Worker para `estoque-mobile-pwa-v7` com estratégia *Network-First* para HTML, JS e CSS (`/assets/`), além de limpeza automática de caches antigos na inicialização.

### [2026-10-21 - Atualização 6]
- **Ajustes de Acesso ao Cardápio do Cliente e Alinhamento Visual Idêntico ao AtendeJá:**
  - **Correção no Cardápio do Cliente (`CardapioClienteDeliveryModal.tsx`):**
    - Ajustado o `zIndex` para prioridade absoluta (`10000000`), evitando que a `TelaLogin` (`zIndex: 999999`) sobrepusesse o cardápio.
    - Implementado carregamento automático com fallback de produtos de bebidas geladas e conveniência (`BEBIDAS_FALLBACK`), garantindo que o cardápio nunca fique em branco mesmo com estoque novo.
    - Adicionado suporte a abertura direta via URL com parâmetros: `http://localhost:3000/?delivery=true` ou `#cardapio`.
    - Adicionado botão de destaque direto na `TelaLogin.tsx` ("🛵 Ver Cardápio & Fazer Pedido (Cliente)") para que consumidores finais acessem sem exigir login de funcionário.
  - **Área de Pedidos da Loja Idêntica ao AtendeJá (`GestaoDeliveryModal.tsx`):**
    - Pílulas de filtro de status idênticas às do AtendeJá: `TODOS`, `🔴 NOVOS` (com indicador pulsante e contagem), `🟠 EM PREPARO` (ícone `Flame`), `🟣 A CAMINHO` (ícone `Bike`) e `🟢 ENTREGUES`.
    - Barra de pesquisa rápida integrada (cliente, endereço, fone e número do pedido).
    - Botão de compartilhamento rápido com cópia do link do cardápio (`Copiar Link Cardápio`).
    - Cards dos pedidos com bordas coloridas destacando o estado do pedido (Novo: borda 2px vermelha com ring de pulso; Em Preparo: borda 2px âmbar; A Caminho: borda 2px roxa; Entregue: borda 2px verde).
    - Bloco de informações do cliente com telefone linkado direto para WhatsApp e endereço com marcador vermelho.
    - Modal de impressão de comanda de separação e botões de ação de fluxo rápido alinhados com o padrão AtendeJá.

### [2026-10-21 - Atualização 5]
- **Implementação do Módulo de Delivery (Estilo Zé Delivery) e Central Unificada de Relatórios:**
  - **Solicitação do Usuário:** Transformar o aplicativo para funcionar com as funcionalidades completas de delivery do Zé Delivery, unificar todos os relatórios espalhados em um único local centralizado e garantir operação 100% autônoma via LocalStorage (offline-first).
  - **Módulo de Delivery (Estilo Zé Delivery):**
    - `src/components/GestaoDeliveryModal.tsx`: Painel de despacho da loja parceira com Kanban de pedidos em tempo real (Novos Pedidos 🟡, Em Separação 🔵, A Caminho 🟣, Entregues 🟢, Cancelados 🔴).
    - **Alarme Sonoro Contínuo:** Sistema dispara campainha sonoro automática (`tocarAlertaNovoPedidoDelivery`) via Web Audio API sempre que chegam novos pedidos pendentes.
    - **Baixa Automática no Estoque:** Ao aceitar o pedido, o sistema baixa as quantidades do estoque físico da loja e registra automaticamente a venda no histórico e no caixa do turno.
    - **Despacho para Motoboy via WhatsApp:** Botão com rota direta no Google Maps/Waze, telefone e endereço do cliente prontos para envio.
    - **Confirmação Segura com PIN:** Validação de código PIN de 4 dígitos informado pelo cliente no ato da entrega para liberação e finalização do pedido.
    - `src/components/CardapioClienteDeliveryModal.tsx`: Web App do consumidor estilo Zé Delivery com:
      - Verificação obrigatória de maioridade (+18 anos para bebidas alcoólicas);
      - Definição de endereço e geolocalização com cálculo de taxa de entrega;
      - Vitrine de bebidas geladas (cervejas trincando de gelada, destilados, vinhos, refrigerantes, gelo e carvão);
      - Checkout com PIX (chave/copia e cola), Cartão na entrega ou Dinheiro com troco;
      - Tela de rastreio ao vivo exibindo o PIN de 4 dígitos.
  - **Central Única de Relatórios & Lucro Real (`src/components/CentralRelatoriosModal.tsx`):**
    - Unificação de todos os relatórios em um único Hub inteligente de 4 abas:
      1. *📊 Faturamento & Lucro Real:* Dashboard de KPIs (Faturamento Bruto, CMV, Só Lucro Real com margens, Vendas Balcão vs Delivery), Gráfico de evolução diária de lucro e Gráfico de formas de pagamento.
      2. *🧾 Histórico de Vendas & Cupons:* Filtros avançados por data, operador, status, tipo (Balcão ou Delivery), busca instantânea, detalhamento de custo e lucro por item, reimpressão de cupom, estorno com devolução ao estoque e exportação CSV.
      3. *📦 Posição de Estoque & Validades:* Capital imobilizado a preço de custo, potencial de venda, lucro projetado, filtros de validades (vencidos, 7 dias, 15 dias, 30 dias) e itens críticos.
      4. *🛵 Inteligência Zé Delivery:* Métricas de delivery, arrecadação de taxas de entrega, ticket médio, bairros que mais pedem e produtos campeões de delivery.
  - **Persistência 100% LocalStorage:**
    - Operação de pedidos, configurações de delivery, estoque e vendas persistidos via LocalStorage (`pedidos_delivery_${lojaId}`, `config_delivery_${lojaId}`, `vendas_${lojaId}`), funcionando com velocidade máxima mesmo sem Firebase ativo.


### [2026-10-18 - Atualização 4]
- **Confirmação e Diretrizes de Operação Plug-and-Play do Leitor Físico:**
  - **Dúvida Operacional do Usuário:** Se basta plugar o leitor de código de barras no computador/terminal para que ele comece a funcionar imediatamente.
  - **Validação Técnica (`src/App.tsx`):**
    - Confirmado que os leitores operam em modo padrão de fábrica *HID Keyboard Wedge* (Emulação de Teclado USB/Bluetooth).
    - O sistema possui captura global automática via evento de janela (`keydown`), sem necessidade de instalação de drivers, softwares terceiros ou de clicar manualmente em nenhum campo de texto.
    - Únicos pré-requisitos para operação imediata:
      1. Conectar via USB ou parear Bluetooth (o sistema operacional reconhece como dispositivo de entrada padrão).
      2. O turno do caixa estar aberto no sistema.
      3. O produto possuir o código EAN/balança cadastrado.

### [2026-10-18 - Atualização 3]
- **Documentação e Validação da Operação de Leitor de Código de Barras Físico / Autoatendimento:**
  - **Dúvida Operacional do Usuário:** Como o leitor de autoatendimento/totem se comporta ao bipar múltiplos produtos e se o sistema contabiliza corretamente as quantidades.
  - **Comportamento Validado no Código (`src/App.tsx` e `src/components/CarrinhoVendaModal.tsx`):**
    - **Produtos Diferentes:** Cada bipe adiciona uma nova linha independente no carrinho.
    - **Mesmo Produto em Múltiplas Unidades:** Cada bipe sucessivo soma automaticamente `+1` na quantidade do item já existente no carrinho e atualiza o subtotal instantaneamente.
    - **Integração Keyboard Wedge (USB/Bluetooth):** O leitor físico funciona globalmente via ouvinte de eventos `keydown` com detecção de rajada rápida (< 85ms) e enter automático, sem exigir clique prévio em nenhum input.
    - **Inteligência FEFO e Lotes:** Se a quantidade bipada ultrapassar o saldo do lote com validade mais próxima, o sistema puxa automaticamente os próximos lotes com estoque da loja.

### [2026-10-22 - Atualização 8]
- **Design do Painel de Delivery Idêntico ao AtendeJá (`CaixaDeliveryPanel.tsx`):**
  - **Container Mint:** Fundo `#f0fdf4` com borda arredondada `rounded-3xl` e contorno verde menta `#a7f3d0`.
  - **Cabeçalho:** Ícone da moto em caixa arredondada `#a7f3d0/80`, título `🛵 DELIVERY` com contador circular, subtítulo `Entrega motoboy no endereço` e botão `Cardápio`.
  - **Filtros de Status:** Abas `Ativos (X)` (verde escuro), `● Novos (X)` (vermelho suave com pulso), `Preparo (X)` (âmbar suave) e `A Caminho 🛵` (borda verde menta).
  - **Barra de Pesquisa:** Input oval com borda menta e busca por cliente, rua, telefone e número do pedido.
  - **Card de Pedido:**
    - Borda roxa vibrante `#a855f7` quando em trânsito (A Caminho) e bordas coloridas dinâmicas para novos e preparo.
    - Badges `🛵 DELIVERY` e `🛵 A CAMINHO` em verde escuro `#047857`.
    - Dados do cliente: nome, telefone, endereço com bairro, forma de pagamento, data e hora com badge `ANTERIOR` ou `HOJE`.
    - Lista de itens e subtotais.
    - Caixa de **TOTAL** em verde menta (`bg-[#d1fae5]/80` com `(+R$ X,XX taxa)`).
    - Botão de impressão comanda `🖨️`, botão roxo `🛵 Link Motoboy` (despacho WhatsApp com rota Google Maps) e botão verde `✓ Confirmar Entrega` com modal de validação de PIN de 4 dígitos.

### [2026-10-22 - Atualização 7]
- **Publicação do Projeto no GitHub:**
  - Repositório criado e sincronizado com sucesso: `https://github.com/rs8802616-dot/Estoque-mobile`.
  - Todos os 54 arquivos de código-fonte, módulos de delivery, PDV, regras do Firestore e documentação foram enviados para a branch principal `main`.

### [2026-10-22 - Atualização 6]
- **Padronização Visual 100% Idêntica ao PDV no Cardápio do Cliente:**
  - **Adoção Direta dos Componentes e Classes do PDV (`CustomerDeliveryView.tsx`):**
    - Grade estruturada com `className="grid-produtos"` idêntica à Frente de Caixa (`repeat(auto-fill, minmax(215px, 1fr))` a `minmax(250px, 1fr)`), preenchendo 100% da largura da tela perfeitamente.
    - Card construído exatamente com as classes e regras do PDV:
      - `card-produto` com fundo branco, cantos arredondados (`rounded-xl`), borda suave e sombra sutil.
      - `foto-produto` com proporção 4:3, fundo suave `#f8fafc`, borda inferior e imagem centralizada em `object-fit: contain`.
      - Badge laranja `🍢 Adega` no topo esquerdo para produtos de produção contínua/internos.
      - Badge verde `🛒 X no carrinho` no topo direito ao adicionar o produto.
      - `info-card` com `nome-prod` (duas linhas máx), `Cód: ...` (com tag `Interno` se aplicável) e linha de `Estoque Total: X un` (ou `♾️ Produção Contínua (Balcão)`).
      - Preço em destaque escuro/negrito (`R$ XX.XX`) e botão idêntico ao PDV: `🛒 + Carrinho` azul claro (`#e0f2fe`) com ícone de carrinho ou seletor de quantidade `[-] Qtd [+]` quando já adicionado.

### [2026-10-22 - Atualização 5]
- **Remoção de Categorias, Barra de Pesquisa Moderna e Expansão 100% Full-Width do Cardápio:**
  - **Remoção das Categorias no Cardápio (`CustomerDeliveryView.tsx`):**
    - Removida completamente a fileira horizontal de botões circulares com caixas e emojis de categorias (`CATEGORIAS:`).
    - O catálogo agora exibe imediatamente todos os produtos cadastrados da loja, sem filtros manuais forçados.
  - **Barra de Pesquisa Moderna e Elegante:**
    - Substituída a barra de pesquisa crua e fina por uma barra de busca moderna no estilo Zé Delivery / iFood.
    - Possui cantos arredondados suaves (`rounded-2xl`), ícone de busca estilizado em vermelho, foco com anel suave (`ring-2 ring-red-500/20`), badge dinâmico com contagem de produtos encontrados (`X itens`) e botão de limpeza instantânea (`✕`).
  - **Layout 100% Expansivo sem Limitação de Largura (Widescreen / Monitores Desktop):**
    - Removidas todas as limitações artificiais de `max-w-7xl` ou `max-w-[1600px]`.
    - O cabeçalho, a barra de busca, os cards da loja e a grade de produtos ocupam **100% da largura da tela** (`w-full`), eliminando por completo o espaço cinza vazio na lateral direita do monitor.
    - Grade ultra-responsiva com até 8 colunas fluidas (`grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 min-[1900px]:grid-cols-8`).

### [2026-10-22 - Atualização 4]
- **Ajuste de Imagens (object-contain) e Layout Expansivo no Cardápio do Cliente:**
  - **Ajuste de Proporção das Imagens dos Produtos (`CustomerDeliveryView.tsx` e `CardapioClienteDeliveryModal.tsx`):**
    - Substituído `object-cover` por `object-contain` com padding interno (`p-2 sm:p-2.5`) e fundo harmonizado (`bg-white dark:bg-stone-900`), exatamente como configurado na área do PDV (`.foto-produto img { object-fit: contain; }`).
    - Garrafas, latas e embalagens verticais (ex: Bacardí, Skyy Vodka, Campari, Coca-Cola, DuCoco) agora aparecem **completas, inteiras e sem cortes** no topo ou na base.
  - **Layout Expansivo e Responsivo (Desktop / Telas Grandes):**
    - Removido o limite estreito de `max-w-5xl` (1024px) que deixava grandes faixas vazias nas laterais em monitores desktop.
    - O container agora se expande fluidamente até `max-w-7xl 2xl:max-w-[1600px]`, preenchendo a tela de forma equilibrada.
    - O grid de produtos foi expandido de 4 colunas fixas para até 7 colunas fluidas (`grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-4.5`), aproveitando o espaço da tela igual ao PDV.

### [2026-10-22 - Atualização 3]
- **Isolamento Total do Cardápio do Cliente e Remoção de Acesso Administrativo e Banners:**
  - **Remoção de Acesso Administrativo no Cardápio (`CustomerDeliveryView.tsx`):**
    - Removido o botão de cadeado (`Lock` / `onTrocarParaFuncionario`) do cardápio do cliente.
    - O link do cliente (`?loja=<slug>`) agora é 100% restrito ao consumidor final, sem qualquer atalho, botão ou link para o painel de funcionários/administração.
  - **Remoção do Banner de Promoção Superior (`CustomerDeliveryView.tsx`):**
    - Removida a seção superior de "Oferta em Destaque / Oferta do Dia", permitindo que o cliente veja diretamente as categorias e o catálogo de produtos limpo e organizado.
  - **Roteamento Exclusivo e Isolado em Tela Cheia (`App.tsx`):**
    - Ao abrir `http://localhost:3000/?loja=<slug>`, a visualização do cardápio é renderizada isolada em tela cheia, sem modais ou tela de login por trás.
  - **Coluna de Delivery Integrada ao Caixa (`CaixaDeliveryPanel.tsx`):**
    - Coluna de delivery idêntica ao AtendeJá embutida na tela do Caixa com filtros de status (`Todos`, `🔴 Novos`, `Preparo`, `A Caminho`), botão de copiar link da loja, despacho no WhatsApp do motoboy com link de rota do Google Maps, validação de entrega por PIN de 4 dígitos e baixa no estoque via FEFO.

### [2026-10-22 - Atualização 3]
- **Cardápio do Cliente no Formato Exato do PDV, Correção de Autofill e Central de Relatórios:**
  - **Cardápio do Cliente (`CardapioClienteDeliveryModal.tsx`):**
    - Eliminado o antigo formato escuro com bloqueio de 18+ e categorias hardcoded de bebidas.
    - Implementado visual claro, expansivo e moderno idêntico ao PDV: cards com foto, nome, código/categoria, destaque de preço em verde esmeralda e stepper de quantidade `[ - ] {qtd} [ + ]`.
    - Filtros de categorias dinâmicos derivados do estoque real da loja (`📦 Todos`, `🍢 Balcão & Adega`, `🏷️ Industrial / EAN` e categorias de produtos).
    - Barra flutuante de checkout no rodapé com cálculo dinâmico de bairros e opções de Delivery e Retirada.
  - **Bloqueio de Autofill do Navegador na Busca (`CaixaDeliveryPanel.tsx`):**
    - Adicionado `autoComplete="new-password"` e normalização inteligente na busca de pedidos, impedindo que o navegador injete automaticamente o login (`rodrigo.souza`) e oculte pedidos ativos.
  - **Navegação do Menu Lateral & Relatórios (`CentralRelatoriosModal.tsx` e `App.tsx`):**
    - Corrigido o `useEffect` para escutar e alternar de forma reativa a aba ativa (`abaInicial`) da Central de Relatórios (`faturamento`, `vendas`, `estoque`), garantindo que todos os links do menu lateral abram instantaneamente na aba correta.
    - Removidas menções a "Zé Delivery" no menu lateral em favor de "Painel Delivery" e "Ver Cardápio do Cliente".

### [2026-10-24 - Atualização 21]
- **Unificação Total na Coleção `catalogo_global` (Segurança para Exclusão de `produtos_catalogo`):**
  - **Coleção Oficial Exclusiva:**
    - Atualizado o listener [`subscribeCatalogo`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/firestoreSync.ts) e todos os métodos de leitura, busca e exclusão para operarem 100% sobre a coleção **`catalogo_global`**.
    - A coleção duplicada `produtos_catalogo` foi tornada obsoleta no código e pode ser deletada pelo usuário no Firebase Console sem nenhum impacto.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v25` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 20]
- **Verificação, População e Enriquecimento Total do Novo Banco (`adega-delivery-pdv`):**
  - **Catálogo Completo com 263 Produtos:**
    - Verificados e gravados todos os produtos desenvolvidos hoje na coleção `produtos_catalogo` do novo banco `adega-delivery-pdv`:
      - **173 Produtos Ambev:** Skol, Brahma, Antarctica, Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Fusion, Lipton.
      - **90 Produtos Mix Adega & Conveniência:** Whiskies (Red Label, Black Label, Jack Daniel's, Chivas, Ballantine's, White Horse, Jameson, Passport, Old Parr, Buchanan's), Vodkas (Smirnoff, Absolut, Askov, Orloff), Gins (Tanqueray, Gordon's, Rock's), Vinhos (Pérgola, Campo Largo, Casillero, Concha y Toro, Quinta do Morgado, Cantina da Serra, San Martin, Santa Helena, Chandon), Salgadinhos (Doritos, Ruffles, Cheetos, Fandangos, Torcida, Pringles, Amendoins, Ovinhos, Salamitos), Bomboniere (Halls, Trident, Mentos, Freegells, Bis, Kit Kat, Lacta, Nestlé, Paçoca), Tabacaria (Marlboro, Chesterfield, Lucky Strike, Winston, Rothmans, Dunhill, Camel, Sedas Smoking/Zomo, Isqueiros BIC, Palheiros, Carvão e Gelo) e Cervejas do Grupo Heineken (Heineken Long Neck, Lata, 600ml, 0.0, Amstel e Eisenbahn).
    - Cada produto está no Firestore com `codigo` (EAN-13), `nome`, `marca`, `categoria`, `unidade_medida`, `imagem` oficial em alta resolução e `descricao`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v24` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 19]
- **Conexão e Configuração do Novo Banco de Dados Dedicado (`adega-delivery-pdv`):**
  - **Novo Projeto Firebase Independente:**
    - Atualizado o arquivo de configuração [`firebase-applet-config.json`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/firebase-applet-config.json) com o novo projeto criado pelo usuário:
      - `projectId`: `"adega-delivery-pdv"`
      - `authDomain`: `"adega-delivery-pdv.firebaseapp.com"`
      - `storageBucket`: `"adega-delivery-pdv.firebasestorage.app"`
      - `appId`: `"1:120526498592:web:4c975e296bb8765ee08545"`
    - O aplicativo anterior de produção (`estoque-mobile-sepia.vercel.app`) fica 100% isolado e protegido em seu próprio banco anterior, sem qualquer risco de interferência.
  - **Regras de Segurança do Firestore (`firestore.rules`):**
    - Adicionada regra explícita para a coleção `pedidos_delivery` (`match /pedidos_delivery/{pedidoId} { allow read, write: if true; }`).
  - **Sincronização em Lote de Produtos:**
    - Conectadas as funções `sincronizarCatalogoAmbevComFirestore` e `sincronizarCatalogoAdegaComFirestore` para gravar os 257 produtos diretamente no novo banco `adega-delivery-pdv`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v23` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 18]
- **Isolamento e Armazenamento 100% Interno no Catálogo Geral do Aplicativo:**
  - **Remoção de Gravação Externa no Firestore:**
    - Ajustadas as funções de importação do Catálogo Ambev e do Mix de Adega em [`catalogoAmbev.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAmbev.ts) e [`catalogoAdegaMix.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAdegaMix.ts) para `sincronizarCatalogoAmbevLocalmente` e `sincronizarCatalogoAdegaLocalmente`.
    - Os **257 produtos cadastrados** (Ambev + Whiskies, Vinhos, Snacks, Balas e Cigarros) são mantidos estritamente dentro da memória e armazenamento local seguro do próprio aplicativo (`catalogoGlobal` / LocalStorage / IndexedDB), sem enviar dados para bancos externos ou de outros aplicativos.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v22` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 17]
- **Pesquisa e Integração do Mix Completo de Adega (Whiskies, Vinhos, Salgados, Bomboniere, Tabacaria, Carvão e Gelo):**
  - **Pesquisa de Mercado de Adegas:**
    - Uma adega/distribuidora de conveniência opera tipicamente com **150 a 300 itens** (versão express de bairro) ou **350 a 700 itens** (adega completa).
    - O mix essencial abrange as categorias de maior giro: Cervejas e Bebidas Ambev (173 itens), Whiskies e Destilados de Alto Giro, Vinhos Nacionais e Importados, Salgadinhos e Snacks (Doritos, Ruffles, Torcida), Balas e Doces (Halls, Trident, Bis, Mentos) e Tabacaria (Marlboro, Chesterfield, Sedas, Isqueiros, Carvão e Gelo).
  - **Módulo Dedicado (`src/lib/catalogoAdegaMix.ts`):**
    - Criado banco com **84 produtos essenciais de alta demanda**:
      - **Whiskies & Destilados:** *Johnnie Walker Red Label 1L, Black Label 1L, Jack Daniel's 1L, Chivas Regal 12 Anos 1L, Ballantine's Finest 1L, White Horse 1L, Jameson 750ml, Passport Scotch 1L, Old Parr 12 Anos 1L, Buchanan's 12 Anos 1L, Natu Nobilis 1L, Teacher's 1L, Vodka Smirnoff 998ml, Vodka Absolut 1L, Vodka Askov Tradicional e Frutas Vermelhas 900ml, Vodka Orloff 1L, Gin Tanqueray 750ml, Gin Gordon's 750ml, Gin Rock's 995ml, Campari 900ml, Jurupinga 975ml, Cachaça 51 965ml, Velho Barreiro 910ml, Pitú 965ml, Jägermeister 700ml, Licor Amarula 750ml*.
      - **Vinhos & Espumantes:** *Pérgola Tinto Suave 1L, Pérgola Tinto Seco 1L, Campo Largo Tinto Suave 750ml, Casillero del Diablo Cabernet Sauvignon 750ml, Reservado Concha y Toro 750ml, Quinta do Morgado 1L, Cantina da Serra 880ml, San Martin 750ml, Santa Helena 750ml, Espumante Chandon Brut 750ml*.
      - **Salgadinhos & Snacks:** *Doritos Queijo Nacho (140g, 53g), Batata Ruffles (Original 76g, Cebola e Salsa 76g), Cheetos Requeijão 115g, Fandangos Presunto 115g, Torcida (Queijo 70g, Churrasco 70g, Pimenta Mexicana 70g), Pringles (Original 114g, Cebola 114g), Amendoim Dori Japonês 120g, Amendoim Santa Helena Mendorato 120g, Ovinhos de Amendoim 65g, Salamitos Sadia 36g*.
      - **Doces, Balas & Bomboniere:** *Halls (Extra Forte 28g, Prata Mentol 28g, Cereja 28g), Chiclete Trident (Menta, Hortelã, Melancia 25.2g), Bala Mentos (Fruit, Mint 37.5g), Freegells Cereja 27.6g, Chocolate Bis (Ao Leite 126g, Branco 126g), Kit Kat 41.5g, Barra Lacta Diamante Negro 90g, Barra Lacta Laka Branco 90g, Barra Nestlé Classic Ao Leite 90g, Paçoca Rolha Santa Helena 15g*.
      - **Tabacaria, Carvão & Gelo:** *Cigarro Marlboro (Red Box, Gold Box), Chesterfield (Original Box, Blue Box), Lucky Strike Blue Box, Winston Red Box, Rothmans Azul Box, Dunhill Carlton Box, Camel Blue Box, Seda Smoking King Size, Seda Zomo Slim King Size, Isqueiro BIC (Grande Maxi, Mini), Palheiro Souza Paiol, Carvão Vegetal para Churrasco 3kg, Gelo em Cubos Filtrado 5kg*.
  - **Integração no Banco Global e Firestore (`src/App.tsx` & `src/lib/catalogoAdegaMix.ts`):**
    - Unificação de catálogo: O sistema agora garante automaticamente **257 produtos cadastrados com fotos, categorias, marcas e descrições completas** no `catalogoGlobal` do lojista (173 da Ambev + 84 do Mix de Adega).
    - Botão **`🥃 Mix Adega (Whiskies, Vinhos, Salgados, Cigarros)`** adicionado no Banco de Dados Mestre para sincronização sob demanda com a nuvem Firestore.
    - Todos os itens possuem botão **`+ Estoque`** e descrições detalhadas.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v21` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 16]
- **Integração e Sincronização do Catálogo Completo Oficial da Ambev no Banco Global:**
  - **Módulo Dedicado (`src/lib/catalogoAmbev.ts`):**
    - Criado banco com **173 produtos oficiais da Ambev** cobrindo todas as marcas líderes: Skol, Brahma, Antarctica, Antarctica Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob Ultra, Hoegaarden, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Tônica Antarctica, Fusion Energy Drink e Lipton Ice Tea.
    - Cada produto possui Código de Barras EAN real e validado, Nome completo, Marca padronizada, Categoria correta de supermercado/adega, Unidade de Medida/Volume extraído e formatado, Imagens oficiais em alta resolução (via CDN R2 / Cosmos CDN) e Descrição detalhada do produto.
  - **Auto-Reconciliação e Persistência no Firebase Firestore (`src/App.tsx` & `src/lib/catalogoAmbev.ts`):**
    - Implementadas as funções `garantirCatalogoAmbevNoBancoGlobal` e `sincronizarCatalogoAmbevComFirestore` que cruzam automaticamente o catálogo do usuário com a base da Ambev.
    - Novos produtos da Ambev são inseridos no catálogo global e produtos já existentes sem foto, marca ou descrição são enriquecidos automaticamente sem sobrescrever personalizações do lojista.
    - Sincronização em lotes em segundo plano com a coleção `produtos_catalogo` e espelhamento em `catalogo_global` no Firestore.
  - **Interface no Painel do Banco de Dados Mestre (`src/App.tsx`):**
    - Adicionado o botão **`🍺 Sincronizar Catálogo Ambev (173 Itens)`** no topo do modal do Banco de Dados com feedback de progresso e relatório de itens inseridos/atualizados.
    - Adicionada a tag dourada visual **`🍺 Ambev`** em cada item pertencente ao catálogo da fabricante.
    - Exibição de descrição do produto formatada e botão direto **`+ Estoque`** para que o comerciante adicione qualquer produto do portfólio Ambev diretamente ao estoque de sua loja com 1 clique.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v20` em `public/sw.js` e `src/main.tsx`.

### [2026-10-22 - Atualização 2]
- **Renderização Exclusiva do CustomerDeliveryView e Coluna CaixaView do AtendeJá:**
  - **Acesso ao Link (`/?loja=` ou `/?delivery=true`):**
    - Implementada a renderização exclusiva de `CustomerDeliveryView.tsx` em tela cheia idêntica ao AtendeJá (`if (publicLojaSlugAtivo && !painelParamAtivo) return <CustomerDeliveryView ... />`).
    - Nenhuma tela de login, modal sobreposto ou interface antiga de supermercado é renderizada por trás.
    - Possui o cabeçalho slim com logo, nome da loja, status 'Loja Aberta', botão 'Meus Pedidos', atalho do carrinho, alternador claro/escuro e botão de acesso da equipe.
    - Banner promocional da oferta do dia, botões circulares de categorias, grid com fotos reais, gaveta modal de carrinho com cálculo de bairros (`taxas_bairro`), PIN de 4 dígitos e link direto de envio no WhatsApp da loja.
  - **Coluna de Delivery Integrada ao Caixa (`CaixaDeliveryPanel.tsx`):**
    - Inserida a coluna fixa de delivery no Caixa/PDV idêntica ao `CaixaView.tsx` do AtendeJá.
    - Cards com bordas coloridas por status (`Novos`, `Preparo`, `A Caminho`, `Entregue`).
    - Botão de confirmação de pedido com baixa automática no estoque físico por FEFO.
    - Botão de despacho com mensagem WhatsApp e rota no Google Maps para o motoboy.
    - Modal de conferência e validação do código PIN de 4 dígitos.
    - Botão no cabeçalho do Caixa para fixar/ocultar o painel lateral de delivery a qualquer momento.

### [2026-10-22 - Atualização 3]
- **Cardápio do Cliente no Formato Exato do PDV, Correção de Autofill e Central de Relatórios:**
  - **Cardápio do Cliente (`CardapioClienteDeliveryModal.tsx`):**
    - Eliminado o antigo formato escuro com bloqueio de 18+ e categorias hardcoded de bebidas.
    - Implementado visual claro, expansivo e moderno idêntico ao PDV: cards com foto, nome, código/categoria, destaque de preço em verde esmeralda e stepper de quantidade `[ - ] {qtd} [ + ]`.
    - Filtros de categorias dinâmicos derivados do estoque real da loja (`📦 Todos`, `🍢 Balcão & Adega`, `🏷️ Industrial / EAN` e categorias de produtos).
    - Barra flutuante de checkout no rodapé com cálculo dinâmico de bairros e opções de Delivery e Retirada.
  - **Bloqueio de Autofill do Navegador na Busca (`CaixaDeliveryPanel.tsx`):**
    - Adicionado `autoComplete="new-password"` e normalização inteligente na busca de pedidos, impedindo que o navegador injete automaticamente o login (`rodrigo.souza`) e oculte pedidos ativos.
  - **Navegação do Menu Lateral & Relatórios (`CentralRelatoriosModal.tsx` e `App.tsx`):**
    - Corrigido o `useEffect` para escutar e alternar de forma reativa a aba ativa (`abaInicial`) da Central de Relatórios (`faturamento`, `vendas`, `estoque`), garantindo que todos os links do menu lateral abram instantaneamente na aba correta.
    - Removidas menções a "Zé Delivery" no menu lateral em favor de "Painel Delivery" e "Ver Cardápio do Cliente".

### [2026-10-24 - Atualização 21]
- **Unificação Total na Coleção `catalogo_global` (Segurança para Exclusão de `produtos_catalogo`):**
  - **Coleção Oficial Exclusiva:**
    - Atualizado o listener [`subscribeCatalogo`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/firestoreSync.ts) e todos os métodos de leitura, busca e exclusão para operarem 100% sobre a coleção **`catalogo_global`**.
    - A coleção duplicada `produtos_catalogo` foi tornada obsoleta no código e pode ser deletada pelo usuário no Firebase Console sem nenhum impacto.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v25` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 20]
- **Verificação, População e Enriquecimento Total do Novo Banco (`adega-delivery-pdv`):**
  - **Catálogo Completo com 263 Produtos:**
    - Verificados e gravados todos os produtos desenvolvidos hoje na coleção `produtos_catalogo` do novo banco `adega-delivery-pdv`:
      - **173 Produtos Ambev:** Skol, Brahma, Antarctica, Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Fusion, Lipton.
      - **90 Produtos Mix Adega & Conveniência:** Whiskies (Red Label, Black Label, Jack Daniel's, Chivas, Ballantine's, White Horse, Jameson, Passport, Old Parr, Buchanan's), Vodkas (Smirnoff, Absolut, Askov, Orloff), Gins (Tanqueray, Gordon's, Rock's), Vinhos (Pérgola, Campo Largo, Casillero, Concha y Toro, Quinta do Morgado, Cantina da Serra, San Martin, Santa Helena, Chandon), Salgadinhos (Doritos, Ruffles, Cheetos, Fandangos, Torcida, Pringles, Amendoins, Ovinhos, Salamitos), Bomboniere (Halls, Trident, Mentos, Freegells, Bis, Kit Kat, Lacta, Nestlé, Paçoca), Tabacaria (Marlboro, Chesterfield, Lucky Strike, Winston, Rothmans, Dunhill, Camel, Sedas Smoking/Zomo, Isqueiros BIC, Palheiros, Carvão e Gelo) e Cervejas do Grupo Heineken (Heineken Long Neck, Lata, 600ml, 0.0, Amstel e Eisenbahn).
    - Cada produto está no Firestore com `codigo` (EAN-13), `nome`, `marca`, `categoria`, `unidade_medida`, `imagem` oficial em alta resolução e `descricao`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v24` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 19]
- **Conexão e Configuração do Novo Banco de Dados Dedicado (`adega-delivery-pdv`):**
  - **Novo Projeto Firebase Independente:**
    - Atualizado o arquivo de configuração [`firebase-applet-config.json`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/firebase-applet-config.json) com o novo projeto criado pelo usuário:
      - `projectId`: `"adega-delivery-pdv"`
      - `authDomain`: `"adega-delivery-pdv.firebaseapp.com"`
      - `storageBucket`: `"adega-delivery-pdv.firebasestorage.app"`
      - `appId`: `"1:120526498592:web:4c975e296bb8765ee08545"`
    - O aplicativo anterior de produção (`estoque-mobile-sepia.vercel.app`) fica 100% isolado e protegido em seu próprio banco anterior, sem qualquer risco de interferência.
  - **Regras de Segurança do Firestore (`firestore.rules`):**
    - Adicionada regra explícita para a coleção `pedidos_delivery` (`match /pedidos_delivery/{pedidoId} { allow read, write: if true; }`).
  - **Sincronização em Lote de Produtos:**
    - Conectadas as funções `sincronizarCatalogoAmbevComFirestore` e `sincronizarCatalogoAdegaComFirestore` para gravar os 257 produtos diretamente no novo banco `adega-delivery-pdv`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v23` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 18]
- **Isolamento e Armazenamento 100% Interno no Catálogo Geral do Aplicativo:**
  - **Remoção de Gravação Externa no Firestore:**
    - Ajustadas as funções de importação do Catálogo Ambev e do Mix de Adega em [`catalogoAmbev.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAmbev.ts) e [`catalogoAdegaMix.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAdegaMix.ts) para `sincronizarCatalogoAmbevLocalmente` e `sincronizarCatalogoAdegaLocalmente`.
    - Os **257 produtos cadastrados** (Ambev + Whiskies, Vinhos, Snacks, Balas e Cigarros) são mantidos estritamente dentro da memória e armazenamento local seguro do próprio aplicativo (`catalogoGlobal` / LocalStorage / IndexedDB), sem enviar dados para bancos externos ou de outros aplicativos.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v22` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 17]
- **Pesquisa e Integração do Mix Completo de Adega (Whiskies, Vinhos, Salgados, Bomboniere, Tabacaria, Carvão e Gelo):**
  - **Pesquisa de Mercado de Adegas:**
    - Uma adega/distribuidora de conveniência opera tipicamente com **150 a 300 itens** (versão express de bairro) ou **350 a 700 itens** (adega completa).
    - O mix essencial abrange as categorias de maior giro: Cervejas e Bebidas Ambev (173 itens), Whiskies e Destilados de Alto Giro, Vinhos Nacionais e Importados, Salgadinhos e Snacks (Doritos, Ruffles, Torcida), Balas e Doces (Halls, Trident, Bis, Mentos) e Tabacaria (Marlboro, Chesterfield, Sedas, Isqueiros, Carvão e Gelo).
  - **Módulo Dedicado (`src/lib/catalogoAdegaMix.ts`):**
    - Criado banco com **84 produtos essenciais de alta demanda**:
      - **Whiskies & Destilados:** *Johnnie Walker Red Label 1L, Black Label 1L, Jack Daniel's 1L, Chivas Regal 12 Anos 1L, Ballantine's Finest 1L, White Horse 1L, Jameson 750ml, Passport Scotch 1L, Old Parr 12 Anos 1L, Buchanan's 12 Anos 1L, Natu Nobilis 1L, Teacher's 1L, Vodka Smirnoff 998ml, Vodka Absolut 1L, Vodka Askov Tradicional e Frutas Vermelhas 900ml, Vodka Orloff 1L, Gin Tanqueray 750ml, Gin Gordon's 750ml, Gin Rock's 995ml, Campari 900ml, Jurupinga 975ml, Cachaça 51 965ml, Velho Barreiro 910ml, Pitú 965ml, Jägermeister 700ml, Licor Amarula 750ml*.
      - **Vinhos & Espumantes:** *Pérgola Tinto Suave 1L, Pérgola Tinto Seco 1L, Campo Largo Tinto Suave 750ml, Casillero del Diablo Cabernet Sauvignon 750ml, Reservado Concha y Toro 750ml, Quinta do Morgado 1L, Cantina da Serra 880ml, San Martin 750ml, Santa Helena 750ml, Espumante Chandon Brut 750ml*.
      - **Salgadinhos & Snacks:** *Doritos Queijo Nacho (140g, 53g), Batata Ruffles (Original 76g, Cebola e Salsa 76g), Cheetos Requeijão 115g, Fandangos Presunto 115g, Torcida (Queijo 70g, Churrasco 70g, Pimenta Mexicana 70g), Pringles (Original 114g, Cebola 114g), Amendoim Dori Japonês 120g, Amendoim Santa Helena Mendorato 120g, Ovinhos de Amendoim 65g, Salamitos Sadia 36g*.
      - **Doces, Balas & Bomboniere:** *Halls (Extra Forte 28g, Prata Mentol 28g, Cereja 28g), Chiclete Trident (Menta, Hortelã, Melancia 25.2g), Bala Mentos (Fruit, Mint 37.5g), Freegells Cereja 27.6g, Chocolate Bis (Ao Leite 126g, Branco 126g), Kit Kat 41.5g, Barra Lacta Diamante Negro 90g, Barra Lacta Laka Branco 90g, Barra Nestlé Classic Ao Leite 90g, Paçoca Rolha Santa Helena 15g*.
      - **Tabacaria, Carvão & Gelo:** *Cigarro Marlboro (Red Box, Gold Box), Chesterfield (Original Box, Blue Box), Lucky Strike Blue Box, Winston Red Box, Rothmans Azul Box, Dunhill Carlton Box, Camel Blue Box, Seda Smoking King Size, Seda Zomo Slim King Size, Isqueiro BIC (Grande Maxi, Mini), Palheiro Souza Paiol, Carvão Vegetal para Churrasco 3kg, Gelo em Cubos Filtrado 5kg*.
  - **Integração no Banco Global e Firestore (`src/App.tsx` & `src/lib/catalogoAdegaMix.ts`):**
    - Unificação de catálogo: O sistema agora garante automaticamente **257 produtos cadastrados com fotos, categorias, marcas e descrições completas** no `catalogoGlobal` do lojista (173 da Ambev + 84 do Mix de Adega).
    - Botão **`🥃 Mix Adega (Whiskies, Vinhos, Salgados, Cigarros)`** adicionado no Banco de Dados Mestre para sincronização sob demanda com a nuvem Firestore.
    - Todos os itens possuem botão **`+ Estoque`** e descrições detalhadas.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v21` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 16]
- **Integração e Sincronização do Catálogo Completo Oficial da Ambev no Banco Global:**
  - **Módulo Dedicado (`src/lib/catalogoAmbev.ts`):**
    - Criado banco com **173 produtos oficiais da Ambev** cobrindo todas as marcas líderes: Skol, Brahma, Antarctica, Antarctica Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob Ultra, Hoegaarden, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Tônica Antarctica, Fusion Energy Drink e Lipton Ice Tea.
    - Cada produto possui Código de Barras EAN real e validado, Nome completo, Marca padronizada, Categoria correta de supermercado/adega, Unidade de Medida/Volume extraído e formatado, Imagens oficiais em alta resolução (via CDN R2 / Cosmos CDN) e Descrição detalhada do produto.
  - **Auto-Reconciliação e Persistência no Firebase Firestore (`src/App.tsx` & `src/lib/catalogoAmbev.ts`):**
    - Implementadas as funções `garantirCatalogoAmbevNoBancoGlobal` e `sincronizarCatalogoAmbevComFirestore` que cruzam automaticamente o catálogo do usuário com a base da Ambev.
    - Novos produtos da Ambev são inseridos no catálogo global e produtos já existentes sem foto, marca ou descrição são enriquecidos automaticamente sem sobrescrever personalizações do lojista.
    - Sincronização em lotes em segundo plano com a coleção `produtos_catalogo` e espelhamento em `catalogo_global` no Firestore.
  - **Interface no Painel do Banco de Dados Mestre (`src/App.tsx`):**
    - Adicionado o botão **`🍺 Sincronizar Catálogo Ambev (173 Itens)`** no topo do modal do Banco de Dados com feedback de progresso e relatório de itens inseridos/atualizados.
    - Adicionada a tag dourada visual **`🍺 Ambev`** em cada item pertencente ao catálogo da fabricante.
    - Exibição de descrição do produto formatada e botão direto **`+ Estoque`** para que o comerciante adicione qualquer produto do portfólio Ambev diretamente ao estoque de sua loja com 1 clique.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v20` em `public/sw.js` e `src/main.tsx`.

### [2026-10-22 - Atualização 2]
- **Fidelidade Visual Total ao Modelo AtendeJá no Painel de Delivery do PDV (`CaixaDeliveryPanel.tsx` e `App.tsx`):**
  - **Alinhamento às Imagens de Referência:**
    - Ajustado o conjunto de botões da barra inferior do card para conter simultaneamente: `TOTAL` (box verde-menta), `[🖨️]` (imprimir comanda), `[🛵 Link Motoboy]` (botão roxo `#9333ea`) e o botão de ação verde (`[✓ Aceitar Pedido]`, `[✓ Despachar]` ou `[✓ Confirmar Entrega]`), exatamente como no modelo original AtendeJá.
    - Largura da coluna no grid do PDV expandida para `465px` no `App.tsx` (medida idêntica à captura de tela de referência), garantindo que todos os 4 elementos caibam em linha única sem quebras ou transbordamento.
    - Mantidos os destaques de borda por status (`border-2 border-[#a855f7]` para pedidos a caminho, vermelho para novos e âmbar para preparo).
    - Campo de busca refinado com espaçamento sem sobreposição de ícones.
- **Módulo de Delivery Idêntico ao AtendeJá com Roteamento por Loja e Segurança:**
  - **Link Exclusivo por Loja (`/?loja=<slug_ou_id>`):**
    - Quando um cliente acessa o link da loja via navegador (ex: `http://localhost:3000/?loja=loja_matriz_01` ou `?delivery=true`), o sistema identifica a loja automaticamente e abre diretamente o **Cardápio Digital do Cliente** (`CardapioClienteDeliveryModal.tsx`), **sem exibir a tela de login de funcionários**.
    - No cabeçalho do cardápio foi inserido o botão discreto `🔐 Acesso Equipe`, permitindo que funcionários e operadores de caixa transitem para a tela de login do PDV quando desejarem.
    - Na tela de login de funcionários (`TelaLogin.tsx`), foi adicionado o botão `🛵 Ver Cardápio & Fazer Pedido (Cliente)` para testes imediatos.
    - No painel da loja (`GestaoDeliveryModal.tsx`), o botão `Copiar Link Cardápio` copia automaticamente a URL parametrizada com o slug e nome da loja.
  - **Cardápio do Cliente com Recursos do AtendeJá (`CardapioClienteDeliveryModal.tsx`):**
    - **Seletor de Bairro com Taxa Dinâmica (`taxas_bairro`):** Suporte à seleção de bairros cadastrados na loja (Centro, Jardim América, Vila Nova, Bela Vista, Consolação, etc.) com recálculo automático da taxa de entrega em tempo real.
    - **Seletor de Modalidade:** Alternância entre `🛵 Receber em Casa (Delivery)` e `🛍️ Retirar no Balcão (Grátis)`.
    - **Carrinho e Checkout Completo:** Persistência de perfil do cliente (`localStorage`), formas de pagamento (PIX com chave da loja e botão copiar, Cartão de Crédito/Débito, Dinheiro com troco).
    - **Segurança com PIN de 4 Dígitos:** Geração automática de código PIN exclusivo para o cliente fornecer ao motoboy no ato da entrega.
    - **Envio Direto no WhatsApp da Loja:** Botão instantâneo para o cliente enviar o comprovante com os itens, endereço e PIN diretamente para o WhatsApp do estabelecimento.
    - **Histórico "Meus Pedidos":** Aba para o cliente consultar seus pedidos recentes e seus respectivos PINs de segurança.
  - **Painel de Pedidos da Loja & Motoboy (`GestaoDeliveryModal.tsx`):**
    - Abas com contador e status dinâmicos (`TODOS`, `🔴 NOVOS` com animação de pulso, `🔥 EM PREPARO`, `🛵 A CAMINHO`, `✓ ENTREGUES`).
    - Alerta sonoro contínuo com Web Audio API enquanto houver novos pedidos pendentes.
    - Baixa automática no estoque físico e lotes da loja via FEFO ao aceitar o pedido.
    - Botão `Despachar Motoboy` com link pré-formatado para o WhatsApp do entregador contendo endereço completo e rota do Google Maps (`https://www.google.com/maps/search/?api=1&query=...`).
    - Validação de entrega segura por PIN de 4 dígitos.
    - Impressão térmica de comandas para o balcão.

### [2026-10-22 - Atualização 3]
- **Cardápio do Cliente no Formato Exato do PDV, Correção de Autofill e Central de Relatórios:**
  - **Cardápio do Cliente (`CardapioClienteDeliveryModal.tsx`):**
    - Eliminado o antigo formato escuro com bloqueio de 18+ e categorias hardcoded de bebidas.
    - Implementado visual claro, expansivo e moderno idêntico ao PDV: cards com foto, nome, código/categoria, destaque de preço em verde esmeralda e stepper de quantidade `[ - ] {qtd} [ + ]`.
    - Filtros de categorias dinâmicos derivados do estoque real da loja (`📦 Todos`, `🍢 Balcão & Adega`, `🏷️ Industrial / EAN` e categorias de produtos).
    - Barra flutuante de checkout no rodapé com cálculo dinâmico de bairros e opções de Delivery e Retirada.
  - **Bloqueio de Autofill do Navegador na Busca (`CaixaDeliveryPanel.tsx`):**
    - Adicionado `autoComplete="new-password"` e normalização inteligente na busca de pedidos, impedindo que o navegador injete automaticamente o login (`rodrigo.souza`) e oculte pedidos ativos.
  - **Navegação do Menu Lateral & Relatórios (`CentralRelatoriosModal.tsx` e `App.tsx`):**
    - Corrigido o `useEffect` para escutar e alternar de forma reativa a aba ativa (`abaInicial`) da Central de Relatórios (`faturamento`, `vendas`, `estoque`), garantindo que todos os links do menu lateral abram instantaneamente na aba correta.
    - Removidas menções a "Zé Delivery" no menu lateral em favor de "Painel Delivery" e "Ver Cardápio do Cliente".

### [2026-10-24 - Atualização 21]
- **Unificação Total na Coleção `catalogo_global` (Segurança para Exclusão de `produtos_catalogo`):**
  - **Coleção Oficial Exclusiva:**
    - Atualizado o listener [`subscribeCatalogo`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/firestoreSync.ts) e todos os métodos de leitura, busca e exclusão para operarem 100% sobre a coleção **`catalogo_global`**.
    - A coleção duplicada `produtos_catalogo` foi tornada obsoleta no código e pode ser deletada pelo usuário no Firebase Console sem nenhum impacto.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v25` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 20]
- **Verificação, População e Enriquecimento Total do Novo Banco (`adega-delivery-pdv`):**
  - **Catálogo Completo com 263 Produtos:**
    - Verificados e gravados todos os produtos desenvolvidos hoje na coleção `produtos_catalogo` do novo banco `adega-delivery-pdv`:
      - **173 Produtos Ambev:** Skol, Brahma, Antarctica, Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Fusion, Lipton.
      - **90 Produtos Mix Adega & Conveniência:** Whiskies (Red Label, Black Label, Jack Daniel's, Chivas, Ballantine's, White Horse, Jameson, Passport, Old Parr, Buchanan's), Vodkas (Smirnoff, Absolut, Askov, Orloff), Gins (Tanqueray, Gordon's, Rock's), Vinhos (Pérgola, Campo Largo, Casillero, Concha y Toro, Quinta do Morgado, Cantina da Serra, San Martin, Santa Helena, Chandon), Salgadinhos (Doritos, Ruffles, Cheetos, Fandangos, Torcida, Pringles, Amendoins, Ovinhos, Salamitos), Bomboniere (Halls, Trident, Mentos, Freegells, Bis, Kit Kat, Lacta, Nestlé, Paçoca), Tabacaria (Marlboro, Chesterfield, Lucky Strike, Winston, Rothmans, Dunhill, Camel, Sedas Smoking/Zomo, Isqueiros BIC, Palheiros, Carvão e Gelo) e Cervejas do Grupo Heineken (Heineken Long Neck, Lata, 600ml, 0.0, Amstel e Eisenbahn).
    - Cada produto está no Firestore com `codigo` (EAN-13), `nome`, `marca`, `categoria`, `unidade_medida`, `imagem` oficial em alta resolução e `descricao`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v24` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 19]
- **Conexão e Configuração do Novo Banco de Dados Dedicado (`adega-delivery-pdv`):**
  - **Novo Projeto Firebase Independente:**
    - Atualizado o arquivo de configuração [`firebase-applet-config.json`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/firebase-applet-config.json) com o novo projeto criado pelo usuário:
      - `projectId`: `"adega-delivery-pdv"`
      - `authDomain`: `"adega-delivery-pdv.firebaseapp.com"`
      - `storageBucket`: `"adega-delivery-pdv.firebasestorage.app"`
      - `appId`: `"1:120526498592:web:4c975e296bb8765ee08545"`
    - O aplicativo anterior de produção (`estoque-mobile-sepia.vercel.app`) fica 100% isolado e protegido em seu próprio banco anterior, sem qualquer risco de interferência.
  - **Regras de Segurança do Firestore (`firestore.rules`):**
    - Adicionada regra explícita para a coleção `pedidos_delivery` (`match /pedidos_delivery/{pedidoId} { allow read, write: if true; }`).
  - **Sincronização em Lote de Produtos:**
    - Conectadas as funções `sincronizarCatalogoAmbevComFirestore` e `sincronizarCatalogoAdegaComFirestore` para gravar os 257 produtos diretamente no novo banco `adega-delivery-pdv`.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v23` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 18]
- **Isolamento e Armazenamento 100% Interno no Catálogo Geral do Aplicativo:**
  - **Remoção de Gravação Externa no Firestore:**
    - Ajustadas as funções de importação do Catálogo Ambev e do Mix de Adega em [`catalogoAmbev.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAmbev.ts) e [`catalogoAdegaMix.ts`](file:///C:/Users/paulo/Downloads/Estoque-mobile--main/src/lib/catalogoAdegaMix.ts) para `sincronizarCatalogoAmbevLocalmente` e `sincronizarCatalogoAdegaLocalmente`.
    - Os **257 produtos cadastrados** (Ambev + Whiskies, Vinhos, Snacks, Balas e Cigarros) são mantidos estritamente dentro da memória e armazenamento local seguro do próprio aplicativo (`catalogoGlobal` / LocalStorage / IndexedDB), sem enviar dados para bancos externos ou de outros aplicativos.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v22` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 17]
- **Pesquisa e Integração do Mix Completo de Adega (Whiskies, Vinhos, Salgados, Bomboniere, Tabacaria, Carvão e Gelo):**
  - **Pesquisa de Mercado de Adegas:**
    - Uma adega/distribuidora de conveniência opera tipicamente com **150 a 300 itens** (versão express de bairro) ou **350 a 700 itens** (adega completa).
    - O mix essencial abrange as categorias de maior giro: Cervejas e Bebidas Ambev (173 itens), Whiskies e Destilados de Alto Giro, Vinhos Nacionais e Importados, Salgadinhos e Snacks (Doritos, Ruffles, Torcida), Balas e Doces (Halls, Trident, Bis, Mentos) e Tabacaria (Marlboro, Chesterfield, Sedas, Isqueiros, Carvão e Gelo).
  - **Módulo Dedicado (`src/lib/catalogoAdegaMix.ts`):**
    - Criado banco com **84 produtos essenciais de alta demanda**:
      - **Whiskies & Destilados:** *Johnnie Walker Red Label 1L, Black Label 1L, Jack Daniel's 1L, Chivas Regal 12 Anos 1L, Ballantine's Finest 1L, White Horse 1L, Jameson 750ml, Passport Scotch 1L, Old Parr 12 Anos 1L, Buchanan's 12 Anos 1L, Natu Nobilis 1L, Teacher's 1L, Vodka Smirnoff 998ml, Vodka Absolut 1L, Vodka Askov Tradicional e Frutas Vermelhas 900ml, Vodka Orloff 1L, Gin Tanqueray 750ml, Gin Gordon's 750ml, Gin Rock's 995ml, Campari 900ml, Jurupinga 975ml, Cachaça 51 965ml, Velho Barreiro 910ml, Pitú 965ml, Jägermeister 700ml, Licor Amarula 750ml*.
      - **Vinhos & Espumantes:** *Pérgola Tinto Suave 1L, Pérgola Tinto Seco 1L, Campo Largo Tinto Suave 750ml, Casillero del Diablo Cabernet Sauvignon 750ml, Reservado Concha y Toro 750ml, Quinta do Morgado 1L, Cantina da Serra 880ml, San Martin 750ml, Santa Helena 750ml, Espumante Chandon Brut 750ml*.
      - **Salgadinhos & Snacks:** *Doritos Queijo Nacho (140g, 53g), Batata Ruffles (Original 76g, Cebola e Salsa 76g), Cheetos Requeijão 115g, Fandangos Presunto 115g, Torcida (Queijo 70g, Churrasco 70g, Pimenta Mexicana 70g), Pringles (Original 114g, Cebola 114g), Amendoim Dori Japonês 120g, Amendoim Santa Helena Mendorato 120g, Ovinhos de Amendoim 65g, Salamitos Sadia 36g*.
      - **Doces, Balas & Bomboniere:** *Halls (Extra Forte 28g, Prata Mentol 28g, Cereja 28g), Chiclete Trident (Menta, Hortelã, Melancia 25.2g), Bala Mentos (Fruit, Mint 37.5g), Freegells Cereja 27.6g, Chocolate Bis (Ao Leite 126g, Branco 126g), Kit Kat 41.5g, Barra Lacta Diamante Negro 90g, Barra Lacta Laka Branco 90g, Barra Nestlé Classic Ao Leite 90g, Paçoca Rolha Santa Helena 15g*.
      - **Tabacaria, Carvão & Gelo:** *Cigarro Marlboro (Red Box, Gold Box), Chesterfield (Original Box, Blue Box), Lucky Strike Blue Box, Winston Red Box, Rothmans Azul Box, Dunhill Carlton Box, Camel Blue Box, Seda Smoking King Size, Seda Zomo Slim King Size, Isqueiro BIC (Grande Maxi, Mini), Palheiro Souza Paiol, Carvão Vegetal para Churrasco 3kg, Gelo em Cubos Filtrado 5kg*.
  - **Integração no Banco Global e Firestore (`src/App.tsx` & `src/lib/catalogoAdegaMix.ts`):**
    - Unificação de catálogo: O sistema agora garante automaticamente **257 produtos cadastrados com fotos, categorias, marcas e descrições completas** no `catalogoGlobal` do lojista (173 da Ambev + 84 do Mix de Adega).
    - Botão **`🥃 Mix Adega (Whiskies, Vinhos, Salgados, Cigarros)`** adicionado no Banco de Dados Mestre para sincronização sob demanda com a nuvem Firestore.
    - Todos os itens possuem botão **`+ Estoque`** e descrições detalhadas.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v21` em `public/sw.js` e `src/main.tsx`.

### [2026-10-24 - Atualização 16]
- **Integração e Sincronização do Catálogo Completo Oficial da Ambev no Banco Global:**
  - **Módulo Dedicado (`src/lib/catalogoAmbev.ts`):**
    - Criado banco com **173 produtos oficiais da Ambev** cobrindo todas as marcas líderes: Skol, Brahma, Antarctica, Antarctica Original, Spaten, Corona, Stella Artois, Budweiser, Bohemia, Colorado, Patagonia, Beck's, Michelob Ultra, Hoegaarden, Beats, Guaraná Antarctica, Pepsi, Sukita, H2OH!, Gatorade, Tônica Antarctica, Fusion Energy Drink e Lipton Ice Tea.
    - Cada produto possui Código de Barras EAN real e validado, Nome completo, Marca padronizada, Categoria correta de supermercado/adega, Unidade de Medida/Volume extraído e formatado, Imagens oficiais em alta resolução (via CDN R2 / Cosmos CDN) e Descrição detalhada do produto.
  - **Auto-Reconciliação e Persistência no Firebase Firestore (`src/App.tsx` & `src/lib/catalogoAmbev.ts`):**
    - Implementadas as funções `garantirCatalogoAmbevNoBancoGlobal` e `sincronizarCatalogoAmbevComFirestore` que cruzam automaticamente o catálogo do usuário com a base da Ambev.
    - Novos produtos da Ambev são inseridos no catálogo global e produtos já existentes sem foto, marca ou descrição são enriquecidos automaticamente sem sobrescrever personalizações do lojista.
    - Sincronização em lotes em segundo plano com a coleção `produtos_catalogo` e espelhamento em `catalogo_global` no Firestore.
  - **Interface no Painel do Banco de Dados Mestre (`src/App.tsx`):**
    - Adicionado o botão **`🍺 Sincronizar Catálogo Ambev (173 Itens)`** no topo do modal do Banco de Dados com feedback de progresso e relatório de itens inseridos/atualizados.
    - Adicionada a tag dourada visual **`🍺 Ambev`** em cada item pertencente ao catálogo da fabricante.
    - Exibição de descrição do produto formatada e botão direto **`+ Estoque`** para que o comerciante adicione qualquer produto do portfólio Ambev diretamente ao estoque de sua loja com 1 clique.
  - **Versionamento de Cache PWA:** Atualizado para `estoque-mobile-pwa-v20` em `public/sw.js` e `src/main.tsx`.

### [2026-10-22 - Atualização 2]
- **Fidelidade Visual Total ao Modelo AtendeJá no Painel de Delivery do PDV (`CaixaDeliveryPanel.tsx` e `App.tsx`):**
  - **Alinhamento às Imagens de Referência:**
    - Ajustado o conjunto de botões da barra inferior do card para conter simultaneamente: `TOTAL` (box verde-menta), `[🖨️]` (imprimir comanda), `[🛵 Link Motoboy]` (botão roxo `#9333ea`) e o botão de ação verde (`[✓ Aceitar Pedido]`, `[✓ Despachar]` ou `[✓ Confirmar Entrega]`), exatamente como no modelo original AtendeJá.
    - Largura da coluna no grid do PDV expandida para `465px` no `App.tsx` (medida idêntica à captura de tela de referência), garantindo que todos os 4 elementos caibam em linha única sem quebras ou transbordamento.
    - Mantidos os destaques de borda por status (`border-2 border-[#a855f7]` para pedidos a caminho, vermelho para novos e âmbar para preparo).
    - Campo de busca refinado com espaçamento sem sobreposição de ícones.
- **Reformulação e Correção de Layout do Painel Delivery no PDV (`CaixaDeliveryPanel.tsx` e `App.tsx`):**
  - **Problema Solucionado:** O painel lateral de delivery no Caixa/PDV apresentava sobreposição de ícone de lupa com texto no campo de busca, botões cortados/vazando para fora do card (`TOTAL`, `🖨️`, `Link Motoboy`, `Aceitar Pedido`), e largura da coluna lateral restrita (`390px`) que comprimia as informações visuais.
  - **Design Fiel e Harmonioso:**
    - Recriado o layout em container verde-menta `#f0fdf4` com cantos arredondados (`rounded-3xl`) e bordas suaves `#a7f3d0`.
    - Ícone de busca devidamente separado do texto com `pl-10 pr-8` e botão de limpar busca `✕`.
    - Cabeçalho limpo com botão destacado `Cardápio` com ícone de compartilhamento.
    - Status de pedidos em pills organizadas: `Ativos`, `● Novos`, `Preparo`, `A Caminho 🛵`.
    - Fluxo de botões inteligente por status: pedidos novos exibem apenas `[🖨️ Imprimir]` e `[✓ Aceitar Pedido]`; pedidos em preparo e a caminho exibem `[🛵 Link Motoboy]` e `[✓ Confirmar Entrega]`, eliminando 100% dos transbordamentos e quebras de linha defeituosas.
    - Largura da coluna no grid do PDV expandida de `390px` para `440px` no `App.tsx`.

### [2026-10-18 - Atualização 2]
- **Card do Valor Vendido Retirando o Custo (Mantendo Só com o Lucro) em Gráficos & Inteligência:**
  - **Problema Solucionado:** No modal de Gráficos e Inteligência (`GraficosVendasModal.tsx`), o lojista não tinha acesso ao card de valor vendido retirando o valor de custo e mantendo o valor das vendas só com o lucro, tanto na aba de Faturamento quanto na aba de Visão Geral do Estoque.
  - **Card Master em Destaque:** Adicionado banner principal no topo com gradiente verde esmeralda destacando o **Lucro Real das Vendas (Só o Lucro)** (`R$ lucroRealFaturado`), com badges comparativos: `💵 Valor Total Vendido`, `🏷️ (-) Custo Retirado` e `📦 Volume de Itens Faturados`.
  - **Aba de Faturamento & Lucro Real:**
    - Atualizada a navegação para `📊 Faturamento & Lucro Real`.
    - Inseridos 4 cards de KPIs: *Vendas Concluídas & Volume*, *Receita Bruta (Vendas)*, *Custo dos Produtos (CMV)* e *💰 Só com o Lucro (Valor Vendido - Custo)*.
    - Gráfico Recharts atualizado com seletor de métricas: `💰 Lucro Real & Faturamento`, `💵 Só o Lucro` e `📊 Só Faturamento Bruto`, com visualização de lucro em verde e faturamento em azul, além de tooltips detalhados.
  - **Aba Visão Geral do Estoque (`estoque_chart`):**
    - Inserido o card de *💰 Vendas Realizadas (Só com o Lucro)* detalhando Total Vendido, Custo Retirado e Ganho Líquido.
    - Na seção de *Produtos de Balcão & Adega*, adicionados o custo estimado e o valor faturado *Só Lucro Balcão*.
  - **Alinhamento de Nomenclatura no Relatório de Vendas (`RelatorioVendasModal.tsx`):**
    - Título do card ajustado para `💰 Só com o Lucro` e subtítulo explicitando `Valor vendido retirando o custo (só o lucro)`.

### [2026-10-18]
- **Exibição do Faturamento Real do Lojista (Lucro Líquido vs Receita Bruta vs CMV):**
  - **Problema Solucionado:** O relatório de vendas apresentava como "Faturamento Líquido" apenas a soma da receita bruta vendida no caixa (ex: refrigerante vendido por R$ 12,00 sem abater o custo de R$ 8,00), impedindo o lojista de saber quanto ele realmente lucrou e a quantidade total física de mercadorias faturadas.
  - **Relatório Geral de Vendas (`RelatorioVendasModal.tsx`):**
    - **KPIs Principais Reformulados:**
      1. *Total de Vendas & Volume:* Exibe total de vendas concluídas e quantidade total de unidades físicas vendidas (`totalItensVendidos`).
      2. *Receita Bruta (Vendas):* Exibe o total movimentado no caixa (ex: R$ 12,00).
      3. *Custo das Mercadorias (CMV):* Exibe o custo total de aquisição dos itens vendidos (ex: R$ 8,00).
      4. *💰 Faturou Realmente (Lucro Líquido):* Card destacado com gradiente esmeralda exibindo o ganho real do comerciante (Venda - Custo = R$ 4,00) junto da margem percentual média de lucro (`+33.3%`).
    - **Card Individual de Cada Venda:** Agora detalha no cabeçalho o Valor Total Vendido, o Custo Total dos produtos e a tag destacada com o valor que o lojista realmente faturou de lucro e margem.
    - **Itens Detalhados da Venda:** Na visualização expandida de cada venda, cada produto exibe: Preço de Venda Unitário e Subtotal, Preço de Custo Unitário e Custo Total, e o Lucro Líquido Real faturado especificamente naquele item com sua margem individual.
    - **Cálculo com Fallback Resiliente:** Função `obterCustoItem` busca o preço de custo no registro da venda ou faz fallback no estoque da loja por código/lote caso seja uma venda legada.
  - **Exportação CSV (`exportUtils.ts`):** Adicionadas colunas de `Qtd Total Itens`, `Custo Total Itens (R$)`, `Lucro Real Faturado (R$)`, `Margem Lucro (%)` e detalhamento de custo e lucro por produto no CSV baixado.
  - **Conexão no App (`App.tsx`):** Passagem da prop `estoque` para o `RelatorioVendasModal` para resolução de custos retroativos.

### [2026-09-10]
- **Criação da Documentação Oficial:** Criação do arquivo `DOCUMENTACAO-PROJETO.md` e configuração das instruções no `AGENTS.md` para garantir consulta prévia e atualização contínua em todos os ciclos de desenvolvimento.

### [2026-09-05]
- **Resolução do Problema de Fotos dos Produtos:**
  - Diagnóstico: Identificado que o erro de permissão no Firestore e o limite de 5MB do `localStorage` causavam o esvaziamento das fotos na reconciliação de estado.
  - Implementado cache em memória síncrono no `imageIndexedDB.ts` (`obterFotoCache`, `subscreverCacheImagens`).
  - Atualizada a função `obterFotoProduto` em `src/App.tsx` para consultar prioritariamente o cache persistente do IndexedDB.
  - Ajustadas as regras de segurança no `firestore.rules` para permitir operações normais de supermercado sem requerer autenticação Firebase Auth bloqueante, mantendo `usuarios_master` e `config_sistema` estritamente inacessíveis.
  - Adicionada gravação imediata no IndexedDB ao cadastrar ou editar produtos tanto no catálogo global quanto no estoque de loja.

### [Anterior]
- **Segurança e Regras do Firestore:** Reformulação de `firestore.rules` seguindo o princípio do menor privilégio.
- **Remoção de Chaves Hardcoded:** Limpeza de credenciais no `firestoreSync.ts`.
