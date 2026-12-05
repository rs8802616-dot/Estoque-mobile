import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validarUrlImagemProdutoSegura,
  montarCandidatasImagemProduto,
  baixarImagemProdutoParaDataUrl,
  detectarMimeImagemPorBytes,
  extrairDimensoesImagemPorBytes,
  validarImagemBinariaSegura,
} from '../api/_baixarImagemProduto.js';
import { validarDataUrlImagemSegura } from '../src/lib/imageSecurity';
import {
  ehUrlFirebaseStorageProprio,
  ehUrlImagemExternaTerceiro,
} from '../src/lib/imageCompressor';

function criarJpegSintetico(width: number, height: number, extraBytes = 280): Buffer {
  const app0 = Buffer.from([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);
  const sof0 = Buffer.alloc(19);
  sof0[0] = 0xff;
  sof0[1] = 0xc0;
  sof0.writeUInt16BE(17, 2);
  sof0[4] = 8;
  sof0.writeUInt16BE(height, 5);
  sof0.writeUInt16BE(width, 7);
  sof0[9] = 3;
  return Buffer.concat([app0, sof0, Buffer.alloc(extraBytes, 0xab)]);
}

function criarPngSintetico(width: number, height: number, extraBytes = 320): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(21);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4, 'ascii');
  ihdr.writeUInt32BE(width, 8);
  ihdr.writeUInt32BE(height, 12);
  ihdr[16] = 8;
  ihdr[17] = 2;
  return Buffer.concat([sig, ihdr, Buffer.alloc(extraBytes, 0x11)]);
}

function criarGifSintetico(width: number, height: number, extraBytes = 250): Buffer {
  const hdr = Buffer.alloc(10);
  hdr.write('GIF89a', 0, 'ascii');
  hdr.writeUInt16LE(width, 6);
  hdr.writeUInt16LE(height, 8);
  return Buffer.concat([hdr, Buffer.alloc(extraBytes, 0x22)]);
}

function criarWebpVp8xSintetico(width: number, height: number, extraBytes = 260): Buffer {
  const hdr = Buffer.alloc(30);
  hdr.write('RIFF', 0, 'ascii');
  hdr.writeUInt32LE(22 + extraBytes, 4);
  hdr.write('WEBP', 8, 'ascii');
  hdr.write('VP8X', 12, 'ascii');
  hdr.writeUInt32LE(10, 16);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  hdr[24] = wMinus1 & 0xff;
  hdr[25] = (wMinus1 >> 8) & 0xff;
  hdr[26] = (wMinus1 >> 16) & 0xff;
  hdr[27] = hMinus1 & 0xff;
  hdr[28] = (hMinus1 >> 8) & 0xff;
  hdr[29] = (hMinus1 >> 16) & 0xff;
  return Buffer.concat([hdr, Buffer.alloc(extraBytes, 0x33)]);
}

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

test('detectarMimeImagemPorBytes reconhece JPEG, PNG, GIF, WebP e AVIF e rejeita não-imagens', () => {
  assert.equal(detectarMimeImagemPorBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])), 'image/jpeg');
  assert.equal(
    detectarMimeImagemPorBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png'
  );
  assert.equal(detectarMimeImagemPorBytes(Buffer.from('GIF89a......', 'ascii')), 'image/gif');
  assert.equal(detectarMimeImagemPorBytes(Buffer.from('RIFF1234WEBP', 'ascii')), 'image/webp');
  assert.equal(
    detectarMimeImagemPorBytes(Buffer.from([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66])),
    'image/avif'
  );
  assert.equal(detectarMimeImagemPorBytes(Buffer.from('<html>erro</html>', 'utf8')), null);
});

test('baixarImagemProdutoParaDataUrl faz fallback quando SI5 retorna 429 e devolve Data URL base64 válida', async () => {
  const fakeJpeg = criarJpegSintetico(320, 240);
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
  assert.equal(res.width, 320);
  assert.equal(res.height, 240);
  assert.equal(res.origemUrl, 'https://cdn-cosmos.bluesoft.com.br/products/7896005401200');
  assert.equal(res.dataUrl, `data:image/jpeg;base64,${fakeJpeg.toString('base64')}`);
});

test('baixarImagemProdutoParaDataUrl aceita resposta do Cosmos sem header Content-Type quando magic bytes são JPEG válidos', async () => {
  const cosmosJpeg = criarJpegSintetico(400, 400);

  const res = await baixarImagemProdutoParaDataUrl(
    {
      url: 'https://cdn3.si5.com.br/img/962864351987587132289684684213/78/96/7896005401200.webp',
      ean: '7896005401200',
    },
    {
      fetchImpl: (async (target: string) => {
        if (target.includes('si5.com.br')) {
          return new Response(null, { status: 429 });
        }
        return new Response(cosmosJpeg, {
          status: 200,
        });
      }) as typeof fetch,
    }
  );

  assert.equal(res.ok, true);
  assert.equal(res.mimeType, 'image/jpeg');
  assert.equal(res.width, 400);
  assert.equal(res.height, 400);
  assert.equal(res.origemUrl, 'https://cdn-cosmos.bluesoft.com.br/products/7896005401200');
  assert.equal(res.dataUrl, `data:image/jpeg;base64,${cosmosJpeg.toString('base64')}`);
});

test('extrairDimensoesImagemPorBytes e validarImagemBinariaSegura bloqueiam pixel bombs e cabeçalhos falsos', () => {
  const pngOk = criarPngSintetico(800, 600);
  assert.deepEqual(extrairDimensoesImagemPorBytes(pngOk), {
    width: 800,
    height: 600,
    mimeType: 'image/png',
  });

  const gifOk = criarGifSintetico(320, 180);
  assert.deepEqual(extrairDimensoesImagemPorBytes(gifOk), {
    width: 320,
    height: 180,
    mimeType: 'image/gif',
  });

  const webpOk = criarWebpVp8xSintetico(640, 480);
  assert.deepEqual(extrairDimensoesImagemPorBytes(webpOk), {
    width: 640,
    height: 480,
    mimeType: 'image/webp',
  });

  // WebP VP8L (300 x 200 -> bits = (299) | (199 << 14))
  const webpLossless = Buffer.alloc(32);
  webpLossless.write('RIFF', 0, 'ascii');
  webpLossless.write('WEBPVP8L', 8, 'ascii');
  webpLossless[20] = 0x2f;
  webpLossless.writeUInt32LE((299 | (199 << 14)) >>> 0, 21);
  assert.deepEqual(extrairDimensoesImagemPorBytes(webpLossless), {
    width: 300,
    height: 200,
    mimeType: 'image/webp',
  });

  // Bomba de descompressão PNG (~349 bytes declarando 65000 x 65000 = ~16 GB descomprimido)
  const pngBomb = criarPngSintetico(65000, 65000);
  const resPngBomb = validarImagemBinariaSegura(pngBomb);
  assert.equal(resPngBomb.valido, false);
  assert.equal(resPngBomb.motivo, 'pixel_bomb');

  // Bomba de descompressão JPEG (~319 bytes declarando 12000 x 12000)
  const jpegBomb = criarJpegSintetico(12000, 12000);
  const resJpegBomb = validarImagemBinariaSegura(jpegBomb);
  assert.equal(resJpegBomb.valido, false);
  assert.equal(resJpegBomb.motivo, 'pixel_bomb');

  // Bomba de descompressão WebP VP8X (9000 x 9000 > 50 MP)
  const webpBomb = criarWebpVp8xSintetico(9000, 9000);
  const resWebpBomb = validarImagemBinariaSegura(webpBomb);
  assert.equal(resWebpBomb.valido, false);
  assert.equal(resWebpBomb.motivo, 'pixel_bomb');

  // Magic bytes PNG sem chunk IHDR válido -> rejeitado como corrompido
  const pngFalso = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(300, 0x41),
  ]);
  const resFalso = validarImagemBinariaSegura(pngFalso);
  assert.equal(resFalso.valido, false);
  assert.equal(resFalso.motivo, 'cabecalho_corrompido');
});

test('baixarImagemProdutoParaDataUrl bloqueia pixel bomb remota e interrompe stream chunked acima do limite sem Content-Length', async () => {
  const pngBomb = criarPngSintetico(65000, 65000);
  const resBomb = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/bomb.png' },
    {
      fetchImpl: (async () =>
        new Response(pngBomb, {
          status: 200,
          headers: { 'content-type': 'image/png' },
        })) as typeof fetch,
    }
  );
  assert.equal(resBomb.ok, false);

  let leiturasStream = 0;
  let streamCancelado = false;
  const chunkValido = criarJpegSintetico(400, 400, 150);
  const streamSemContentLength = new ReadableStream<Uint8Array>({
    pull(controller) {
      leiturasStream++;
      if (leiturasStream > 100) {
        controller.close();
        return;
      }
      controller.enqueue(new Uint8Array(chunkValido.length).fill(0xab));
    },
    cancel() {
      streamCancelado = true;
    },
  });

  const resStreamGigante = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/huge-stream.jpg' },
    {
      maxBytes: 1024,
      fetchImpl: (async () =>
        new Response(streamSemContentLength, {
          status: 200,
          headers: { 'content-type': 'image/jpeg' },
        })) as typeof fetch,
    }
  );
  assert.equal(resStreamGigante.ok, false);
  assert.equal(streamCancelado, true);
  assert.ok(leiturasStream < 10);
});

test('validarDataUrlImagemSegura rejeita SVG, HTML e pixel bomb e aceita JPEG/PNG válidos', () => {
  const svgUrl = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"></svg>').toString('base64')}`;
  assert.equal(validarDataUrlImagemSegura(svgUrl).valido, false);

  const htmlUrl = `data:text/html;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
  assert.equal(validarDataUrlImagemSegura(htmlUrl).valido, false);

  const bombUrl = `data:image/png;base64,${criarPngSintetico(20000, 20000).toString('base64')}`;
  const resBombUrl = validarDataUrlImagemSegura(bombUrl);
  assert.equal(resBombUrl.valido, false);
  assert.equal(resBombUrl.motivo, 'pixel_bomb');

  const okUrl = `data:image/jpeg;base64,${criarJpegSintetico(300, 300).toString('base64')}`;
  const resOk = validarDataUrlImagemSegura(okUrl);
  assert.equal(resOk.valido, true);
  assert.equal(resOk.mimeType, 'image/jpeg');
  assert.equal(resOk.width, 300);
  assert.equal(resOk.height, 300);
});

test('baixarImagemProdutoParaDataUrl rejeita MIME inválido, HTML disfarçado, SVG, payload pequeno/grande e redirect SSRF', async () => {
  const bytesValidos = criarPngSintetico(300, 300);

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

  const resSpoofedHtml = await baixarImagemProdutoParaDataUrl(
    { url: 'https://cdn3.si5.com.br/spoof.jpg' },
    {
      fetchImpl: (async () =>
        new Response('<html>not a jpeg</html>'.padEnd(300, ' '), {
          status: 200,
          headers: { 'content-type': 'image/jpeg' },
        })) as typeof fetch,
    }
  );
  assert.equal(resSpoofedHtml.ok, false);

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
        new Response(
          Buffer.concat([
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            Buffer.alloc(42, 0x01),
          ]),
          {
            status: 200,
            headers: { 'content-type': 'image/png' },
          }
        )) as typeof fetch,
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
