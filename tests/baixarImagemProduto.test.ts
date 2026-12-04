import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validarUrlImagemProdutoSegura,
  montarCandidatasImagemProduto,
  baixarImagemProdutoParaDataUrl,
} from '../api/_baixarImagemProduto.js';
import {
  ehUrlFirebaseStorageProprio,
  ehUrlImagemExternaTerceiro,
} from '../src/lib/imageCompressor';

test('validarUrlImagemProdutoSegura aceita CDNs permitidos HTTPS e bloqueia SSRF/protocolos inseguros', () => {
  assert.equal(
    validarUrlImagemProdutoSegura('https://cdn3.si5.com.br/img/123/78/96/7896005401200.webp'),
    'https://cdn3.si5.com.br/img/123/78/96/7896005401200.webp'
  );
  assert.equal(
    validarUrlImagemProdutoSegura('https://cdn-cosmos.bluesoft.com.br/products/7896005401200'),
    'https://cdn-cosmos.bluesoft.com.br/products/7896005401200'
  );
  assert.equal(
    validarUrlImagemProdutoSegura('https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev/7896005401200.png'),
    'https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev/7896005401200.png'
  );

  // Bloqueios de segurança
  assert.equal(validarUrlImagemProdutoSegura('http://cdn3.si5.com.br/teste.jpg'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://127.0.0.1/img.png'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://169.254.169.254/latest/meta-data/'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://10.0.0.1/img.png'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://localhost/img.png'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://evil.example.com/img.png'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://user:pass@cdn3.si5.com.br/a.jpg'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://cdn3.si5.com.br:8443/a.jpg'), null);
  assert.equal(validarUrlImagemProdutoSegura('https://fakesi5.com.br/img.png'), null);
});

test('montarCandidatasImagemProduto monta ordem correta com fallback Cosmos e BomJawaKit sem duplicatas', () => {
  const lista = montarCandidatasImagemProduto(
    'https://cdn3.si5.com.br/img/962864351987587132289684684213/78/96/7896005401200.webp',
    '7896005401200'
  );
  assert.deepEqual(lista, [
    'https://cdn3.si5.com.br/img/962864351987587132289684684213/78/96/7896005401200.webp',
    'https://cdn-cosmos.bluesoft.com.br/products/7896005401200',
    'https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev/7896005401200.png',
  ]);

  const deduplicada = montarCandidatasImagemProduto(
    'https://cdn-cosmos.bluesoft.com.br/products/7896005401200',
    '7896005401200'
  );
  assert.deepEqual(deduplicada, [
    'https://cdn-cosmos.bluesoft.com.br/products/7896005401200',
    'https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev/7896005401200.png',
  ]);
});

test('baixarImagemProdutoParaDataUrl faz fallback quando SI5 retorna 429 e devolve Data URL base64 válida', async () => {
  const fakeJpeg = Buffer.alloc(320, 0xab);
  const chamadas: string[] = [];

  const res = await baixarImagemProdutoParaDataUrl(
    {
      url: 'https://cdn3.si5.com.br/img/962864351987587132289684684213/78/96/7896005401200.webp',
      ean: '7896005401200',
    },
    {
      fetchImpl: (async (target: string) => {
        chamadas.push(target);
        if (target.includes('si5.com.br')) {
          return new Response(null, { status: 429 });
        }
        return new Response(fakeJpeg, {
          status: 200,
          headers: { 'content-type': 'image/jpeg; charset=binary' },
        });
      }) as typeof fetch,
    }
  );

  assert.equal(chamadas.length, 2);
  assert.equal(res.ok, true);
  assert.equal(res.mimeType, 'image/jpeg');
  assert.equal(res.origemUrl, 'https://cdn-cosmos.bluesoft.com.br/products/7896005401200');
  assert.equal(res.dataUrl, `data:image/jpeg;base64,${fakeJpeg.toString('base64')}`);
});

test('baixarImagemProdutoParaDataUrl rejeita MIME inválido, SVG, payload pequeno/grande e redirect SSRF', async () => {
  const bytesValidos = Buffer.alloc(400, 0x11);

  const resHtml = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/a.webp' },
    {
      fetchImpl: (async () =>
        new Response('<html>403</html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })) as typeof fetch,
    }
  );
  assert.equal(resHtml.ok, false);

  const resSvg = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/a.svg' },
    {
      fetchImpl: (async () =>
        new Response('<svg></svg>', {
          status: 200,
          headers: { 'content-type': 'image/svg+xml' },
        })) as typeof fetch,
    }
  );
  assert.equal(resSvg.ok, false);

  const resPequeno = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/tiny.png' },
    {
      fetchImpl: (async () =>
        new Response(Buffer.alloc(50, 0x01), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        })) as typeof fetch,
    }
  );
  assert.equal(resPequeno.ok, false);

  const resGrande = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/big.png' },
    {
      maxBytes: 300,
      fetchImpl: (async () =>
        new Response(bytesValidos, {
          status: 200,
          headers: { 'content-type': 'image/png' },
        })) as typeof fetch,
    }
  );
  assert.equal(resGrande.ok, false);

  const resRedirectSsrf = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/redir.png' },
    {
      fetchImpl: (async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://169.254.169.254/secret' },
        })) as typeof fetch,
    }
  );
  assert.equal(resRedirectSsrf.ok, false);
});

test('ehUrlFirebaseStorageProprio e ehUrlImagemExternaTerceiro classificam corretamente URLs', () => {
  const urlPropria =
    'https://firebasestorage.googleapis.com/v0/b/adega-delivery-pdv.firebasestorage.app/o/produtos_catalogo%2F7894900011517.jpg?alt=media';
  assert.equal(ehUrlFirebaseStorageProprio(urlPropria), true);
  assert.equal(ehUrlImagemExternaTerceiro(urlPropria), false);

  const urlSi5 = 'https://cdn3.si5.com.br/img/123/78/96/7896005401200.webp';
  assert.equal(ehUrlFirebaseStorageProprio(urlSi5), false);
  assert.equal(ehUrlImagemExternaTerceiro(urlSi5), true);

  assert.equal(ehUrlImagemExternaTerceiro('data:image/webp;base64,UklGR...'), false);
  assert.equal(ehUrlImagemExternaTerceiro(''), false);
});
