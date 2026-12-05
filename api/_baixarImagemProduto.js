import { isIP } from 'node:net';
import {
  ALLOWED_IMAGE_MIMES,
  FORBIDDEN_CONTENT_TYPES,
  LIMITE_PADRAO_LARGURA_REMOTA,
  LIMITE_PADRAO_ALTURA_REMOTA,
  LIMITE_PADRAO_PIXELS_REMOTO,
  detectarMimeImagemPorBytes,
  extrairDimensoesImagemPorBytes,
  validarImagemBinariaSegura,
} from './_imagemSeguranca.js';

export {
  ALLOWED_IMAGE_MIMES,
  FORBIDDEN_CONTENT_TYPES,
  detectarMimeImagemPorBytes,
  extrairDimensoesImagemPorBytes,
  validarImagemBinariaSegura,
};

export const ALLOWED_IMAGE_HOST_SUFFIXES = [
  'si5.com.br',
  'bluesoft.com.br',
  'bomjawakit.com.br',
  'pub-648fead133cf496f97cfd8bcb74e4314.r2.dev',
  'openfoodfacts.org',
  'eanimages.com.br',
  'bing.net',
  'googleusercontent.com',
  'r2.cloudflarestorage.com',
  'storage.googleapis.com',
];

async function lerRespostaComLimiteBytes(res, maxBytes, ctrl) {
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          try {
            await reader.cancel();
          } catch {}
          try {
            ctrl?.abort();
          } catch {}
          return null;
        }
        chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      }
      return Buffer.concat(chunks, total);
    } finally {
      try {
        reader.releaseLock();
      } catch {}
    }
  }

  const arrBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (buf.length > maxBytes) return null;
  return buf;
}

const COSMOS_CDN_BASE = 'https://cdn-cosmos.bluesoft.com.br/products';
const BOMJAWAKIT_R2_BASE = 'https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev';

/**
 * Valida se uma URL de imagem de produto é HTTPS segura e pertence à allowlist de CDNs/APIs confiáveis,
 * prevenindo SSRF contra IPs privados, loopback, metadata de nuvem ou domínios arbitrários.
 */
export function validarUrlImagemProdutoSegura(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return null;
  let parsed;
  try {
    parsed = new URL(urlStr.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== '443') return null;

  const hostRaw = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostRaw) return null;
  if (hostRaw === 'localhost' || hostRaw.endsWith('.local') || hostRaw.endsWith('.internal')) {
    return null;
  }
  if (isIP(hostRaw) !== 0 || /^\d+$/.test(hostRaw)) {
    return null;
  }

  const hostPermitido = ALLOWED_IMAGE_HOST_SUFFIXES.some(
    (suffix) => hostRaw === suffix || hostRaw.endsWith(`.${suffix}`)
  );
  if (!hostPermitido) return null;

  return parsed.toString();
}

/**
 * Monta lista ordenada de URLs candidatas para download da foto de um produto:
 * URL principal informada pela API + fallbacks públicos por EAN quando válido.
 */
export function montarCandidatasImagemProduto(urlPrincipal, ean) {
  const lista = [];
  const adicionadas = new Set();

  const adicionarSeValida = (rawUrl) => {
    const segura = validarUrlImagemProdutoSegura(rawUrl);
    if (segura && !adicionadas.has(segura)) {
      adicionadas.add(segura);
      lista.push(segura);
    }
  };

  if (urlPrincipal) {
    adicionarSeValida(urlPrincipal);
  }

  const cleanEan = String(ean || '').replace(/\D/g, '');
  if (/^\d{8,14}$/.test(cleanEan) && !/^0+$/.test(cleanEan)) {
    adicionarSeValida(`${COSMOS_CDN_BASE}/${cleanEan}`);
    adicionarSeValida(`${BOMJAWAKIT_R2_BASE}/${cleanEan}.png`);
  }

  return lista;
}

/**
 * Baixa a foto de uma candidata segura (seguindo até 3 redirects validados) e converte em Data URL base64.
 */
export async function baixarImagemProdutoParaDataUrl(
  { url, ean } = {},
  { fetchImpl = fetch, timeoutMs = 8000, maxBytes = 2_500_000 } = {}
) {
  const candidatas = montarCandidatasImagemProduto(url, ean);
  if (candidatas.length === 0) {
    return {
      ok: false,
      erro: 'Não foi possível baixar uma imagem válida para este produto.',
    };
  }

  for (const candidata of candidatas) {
    let urlAtual = candidata;
    let falhouCandidata = false;

    for (let passo = 0; passo <= 3; passo++) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;

      try {
        const res = await fetchImpl(urlAtual, {
          method: 'GET',
          redirect: 'manual',
          signal: ctrl ? ctrl.signal : undefined,
          headers: {
            Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
        });

        const status = Number(res?.status || 0);
        if (status >= 300 && status < 400) {
          const location = res?.headers?.get?.('location') || '';
          if (!location || passo === 3) {
            falhouCandidata = true;
            break;
          }
          let resolvida = '';
          try {
            resolvida = new URL(location, urlAtual).toString();
          } catch {
            falhouCandidata = true;
            break;
          }
          const destinoSeguro = validarUrlImagemProdutoSegura(resolvida);
          if (!destinoSeguro) {
            falhouCandidata = true;
            break;
          }
          urlAtual = destinoSeguro;
          continue;
        }

        if (!res?.ok) {
          falhouCandidata = true;
          break;
        }

        const contentTypeRaw = String(res.headers?.get?.('content-type') || '');
        const mimeBruto = contentTypeRaw.split(';')[0].trim().toLowerCase();
        if (mimeBruto && FORBIDDEN_CONTENT_TYPES.includes(mimeBruto)) {
          falhouCandidata = true;
          break;
        }
        const mimeCabecalhoPermitido =
          !mimeBruto ||
          mimeBruto === 'application/octet-stream' ||
          mimeBruto === 'binary/octet-stream' ||
          ALLOWED_IMAGE_MIMES.includes(mimeBruto);
        if (!mimeCabecalhoPermitido) {
          falhouCandidata = true;
          break;
        }

        const contentLengthHdr = Number(res.headers?.get?.('content-length') || 0);
        if (Number.isFinite(contentLengthHdr) && contentLengthHdr > maxBytes) {
          falhouCandidata = true;
          break;
        }

        const buf = await lerRespostaComLimiteBytes(res, maxBytes, ctrl);
        if (!buf) {
          falhouCandidata = true;
          break;
        }

        const validacao = validarImagemBinariaSegura(buf, {
          minBytes: 200,
          maxBytes,
          maxLargura: LIMITE_PADRAO_LARGURA_REMOTA,
          maxAltura: LIMITE_PADRAO_ALTURA_REMOTA,
          maxPixels: LIMITE_PADRAO_PIXELS_REMOTO,
        });
        if (!validacao.valido) {
          falhouCandidata = true;
          break;
        }

        return {
          ok: true,
          dataUrl: `data:${validacao.mimeType};base64,${buf.toString('base64')}`,
          mimeType: validacao.mimeType,
          bytes: validacao.bytes,
          width: validacao.width,
          height: validacao.height,
          origemUrl: urlAtual,
        };
      } catch {
        falhouCandidata = true;
        break;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    if (falhouCandidata) {
      continue;
    }
  }

  return {
    ok: false,
    erro: 'Não foi possível baixar uma imagem válida para este produto.',
  };
}
