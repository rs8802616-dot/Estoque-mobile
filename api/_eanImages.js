// Módulo compartilhado (prefixo _ não expõe rota na Vercel)
// Integração com EAN Images API (https://developers.eanimages.com.br/)
// Suporta múltiplas chaves em EANIMAGES_TOKENS (separadas por vírgula) com rotação automática.

export const EANIMAGES_API_BASE = 'https://api.eanimages.com.br/v1';

let ponteiroRotacao = 0;
const cacheEanImages = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

export function obterTokensEanImages(tokensOverride) {
  const raw =
    typeof tokensOverride === 'string' && tokensOverride.trim()
      ? tokensOverride
      : String(
          process.env.EANIMAGES_TOKENS ||
            process.env.EANIMAGES_API_KEYS ||
            process.env.EANIMAGES_API_KEY ||
            ''
        );

  return raw
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Consulta e libera dados/imagem de um produto pelo EAN na API EAN Images.
 * Rotaciona automaticamente entre as chaves configuradas em caso de limite (429/402),
 * chave inválida/bloqueada (401/403) ou falha transitória.
 */
export async function consultarEanImagesPorCodigo(ean, opcoes = {}) {
  const cleanEan = String(ean || '').replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(cleanEan)) return null;

  if (!opcoes.fetchImpl) {
    const cached = cacheEanImages.get(cleanEan);
    if (cached && Date.now() < cached.expiraEm) {
      return cached.valor;
    }
  }

  const tokens = obterTokensEanImages(opcoes.tokensOverride);
  if (tokens.length === 0) return null;

  const fetchImpl = opcoes.fetchImpl || fetch;
  const timeoutMs = Number(opcoes.timeoutMs || 6500);
  const startIdx = ponteiroRotacao % tokens.length;
  ponteiroRotacao = (ponteiroRotacao + 1) % tokens.length;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[(startIdx + i) % tokens.length];
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;

    try {
      const res = await fetchImpl(`${EANIMAGES_API_BASE}/products/unlock`, {
        method: 'POST',
        signal: ctrl ? ctrl.signal : undefined,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          eans: [cleanEan],
          include: ['image', 'data'],
        }),
      });

      if (timer) clearTimeout(timer);

      if (res.status === 401 || res.status === 402 || res.status === 403 || res.status === 429 || res.status >= 500) {
        continue;
      }

      if (!res.ok) {
        return null;
      }

      const json = await res.json().catch(() => null);
      const items = Array.isArray(json?.items) ? json.items : Array.isArray(json) ? json : [];
      const item = items[0] || (json && json.ean ? json : null);

      if (!item || item.found === false) {
        return null;
      }

      const nomeProduto = String(item.name || item.nome || item.description || '').trim();
      if (!nomeProduto) {
        return null;
      }

      const fotoUrl = String(
        item.image?.downloadUrl ||
          item.image?.url ||
          item.imageUrl ||
          (Array.isArray(item.images) ? item.images[0]?.downloadUrl || item.images[0]?.url || item.images[0] : '') ||
          ''
      ).trim();

      const resultado = {
        ean: String(item.ean || cleanEan).trim(),
        nomeProduto,
        marca: String(item.brand || item.marca || '').trim(),
        categoria: String(item.category || item.categoria || '').trim(),
        fotoUrl,
        ncm: String(item.ncm || '').replace(/\D/g, '').slice(0, 8),
        descricao: String(item.description || nomeProduto).trim(),
        fonte: 'API EAN Images (api.eanimages.com.br)',
      };
      if (!opcoes.fetchImpl) {
        if (cacheEanImages.size > 500) cacheEanImages.clear();
        cacheEanImages.set(cleanEan, { valor: resultado, expiraEm: Date.now() + CACHE_TTL_MS });
      }
      return resultado;
    } catch {
      if (timer) clearTimeout(timer);
      // Tenta próxima chave em caso de timeout ou erro de rede
    }
  }

  return null;
}
