// Service Worker para Estoque Mobile Multi-Supermercado
// Permite funcionamento 100% offline mesmo ao recarregar a página (F5 ou abrir app sem conexão)

const CACHE_NAME = 'estoque-mobile-pwa-v130';

const ASSETS_PARA_CACHE_INICIAL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/login-campanha-padrao.jpg',
  '/pdf.worker.min.js',
  '/som_novo_pedido.mp3',
];

// Instalação do Service Worker: pré-armazena o shell da aplicação item a item e ativa imediatamente
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        ASSETS_PARA_CACHE_INICIAL.map((asset) =>
          cache.add(new Request(asset, { cache: 'reload' }))
        )
      );
    })
  );
});

// Ativação: remove IMEDIATAMENTE todos os caches antigos (v44, v45, etc.) e assume controle
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => {
            console.info('[SW] Removendo cache legado expirado:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// Interceptação de requisições:
// 1. Requisições de navegação e bundles JS/CSS: Network-first com fallback para cache offline
// 2. Imagens e fontes: Stale-While-Revalidate
// 3. APIs externas ou Firebase: Pass-through de rede
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Ignorar métodos que não sejam GET
  if (request.method !== 'GET') {
    return;
  }

  // Ignorar requisições de outros domínios (fotos S3/CDN sem CORS, Firebase, Focus NFe, etc.)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Ignorar chamadas de APIs locais (/api/*) e verificação de versão — nunca cachear
  if (url.pathname.startsWith('/api/') || url.pathname === '/version.json') {
    return;
  }

  // 1a. Bundles JS/CSS com hash em /assets/ -> Cache-First (imutáveis) com validação de content-type
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const contentType = String(response.headers.get('content-type') || '').toLowerCase();
            if (!contentType.includes('text/html')) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone).catch(() => {});
              });
            }
          }
          return response;
        });
      })
    );
    return;
  }

  // 1b. Requisições de Navegação (HTML) -> SEMPRE Network-First (nunca prende HTML antigo)
  if (
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.destination === 'script' ||
    request.destination === 'style'
  ) {
    const ehDocumento = request.mode === 'navigate' || request.destination === 'document';
    event.respondWith(
      fetch(
        ehDocumento
          ? new Request(url.href, { cache: 'no-store', credentials: 'same-origin' })
          : request
      )
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone).catch(() => {});
            });
          }
          return response;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          if (ehDocumento) {
            const indexResponse = (await caches.match('/index.html')) || (await caches.match('/'));
            if (indexResponse) {
              return indexResponse;
            }
            return new Response(
              '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atualizando...</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#f5f6f8;color:#1c1917;padding:24px;text-align:center"><div style="max-width:340px;background:#fff;border-radius:20px;padding:24px;box-shadow:0 10px 30px rgba(0,0,0,.08)"><h2 style="margin:0 0 8px;font-size:18px">Reconectando...</h2><p style="margin:0 0 16px;font-size:13px;color:#57534e;line-height:1.45">Não foi possível carregar a versão mais recente agora. Toque abaixo para recarregar.</p><button onclick="location.reload()" style="width:100%;padding:12px 16px;border:0;border-radius:12px;background:#D9231B;color:#fff;font-weight:700;font-size:14px;cursor:pointer">Recarregar</button></div></body></html>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // 2. Demais Recursos Estáticos (Fontes, Imagens)
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            (networkResponse.type === 'basic' || networkResponse.type === 'cors')
          ) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || new Response('', { status: 503, statusText: 'Offline' }));

      return cachedResponse || fetchPromise;
    })
  );
});
