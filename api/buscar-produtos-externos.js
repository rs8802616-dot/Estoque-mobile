// Vercel Serverless Function: /api/buscar-produtos-externos
// Ordem de Prioridade:
// 1º PRIORIDADE PRINCIPAL (API 1): Bluesoft Cosmos API (https://api.cosmos.bluesoft.com.br/products?query=...)
// 2º CONTINGÊNCIA / COMPLEMENTO (API 2): BomJawaKit API (https://produtos.bomjawakit.com.br/api/v1/produtos)
// 3º CONTINGÊNCIA PARA EAN NUMÉRICO (API 3): EAN Images API (rotação em EANIMAGES_TOKENS)

import { consultarEanImagesPorCodigo } from './_eanImages.js';
import { exigirSessaoApi, checarRateLimitSimples } from './_authGuard.js';

const COSMOS_API_BASE = 'https://api.cosmos.bluesoft.com.br';
const COSMOS_TOKEN = String(process.env.COSMOS_TOKEN || '').trim();
const COSMOS_CDN = 'https://cdn-cosmos.bluesoft.com.br/products';

const BOMJAWAKIT_API_BASE = 'https://produtos.bomjawakit.com.br';
const BOMJAWAKIT_API_KEY = String(process.env.BOMJAWAKIT_API_KEY || '').trim();
const BOMJAWAKIT_R2_CDN = 'https://pub-648fead133cf496f97cfd8bcb74e4314.r2.dev';
const FETCH_TIMEOUT_MS = 6000;

async function fetchComTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, X-Cosmos-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!checarRateLimitSimples(req, 45)) {
    return res.status(429).json({ error: 'Muitas buscas. Aguarde 1 minuto.', produtos: [] });
  }

  const sessao = await exigirSessaoApi(req, res);
  if (!sessao) return;

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const query = String(body.query || req.query?.query || '').trim().slice(0, 120);
    const pageRaw = Number(body.page || req.query?.page || 1);
    const page = Number.isFinite(pageRaw) ? Math.min(Math.max(1, Math.floor(pageRaw)), 50) : 1;
    const cosmosTokenRaw =
      typeof body.cosmosToken === 'string' && body.cosmosToken.trim()
        ? body.cosmosToken.trim()
        : process.env.COSMOS_TOKEN || process.env.COSMOS_BLUESOFT_TOKEN || COSMOS_TOKEN;
    const cosmosToken = String(cosmosTokenRaw || '').trim();
    const onlyCosmos = Boolean(body.onlyCosmos);

    if (!query) {
      return res.status(400).json({ error: 'Termo de busca não informado', produtos: [] });
    }

    // 1º PRIORIDADE PRINCIPAL: Bluesoft Cosmos API Oficial (https://api.cosmos.bluesoft.com.br/products?query=...)
    if (cosmosToken) {
    try {
      const rCosmos = await fetchComTimeout(
        `${COSMOS_API_BASE}/products?query=${encodeURIComponent(query)}&page=${page}`,
        {
          headers: {
            'X-Cosmos-Token': cosmosToken,
            'Content-Type': 'application/json',
            'User-Agent': 'Cosmos-API-Request',
            Accept: 'application/json',
          },
        }
      );

      if (rCosmos.ok) {
        const jCosmos = await rCosmos.json();
        const listaRaw = Array.isArray(jCosmos?.products)
          ? jCosmos.products
          : Array.isArray(jCosmos)
          ? jCosmos
          : [];
        if (listaRaw.length > 0) {
          const produtos = listaRaw.map((item) => {
            const gtin = String(item.gtin || '').trim();
            const thumb = String(item.thumbnail || '').trim();
            return {
              ean: gtin,
              nomeProduto: String(item.description || '').trim(),
              marca: String(item.brand?.name || '').trim(),
              categoria: String(item.gpc?.description || item.ncm?.description || '').trim(),
              fotoUrl: thumb && !thumb.includes('default') ? thumb : `${COSMOS_CDN}/${gtin}`,
              ncm: String(item.ncm?.code || '').trim(),
              fonte: 'API Bluesoft Cosmos (cosmos.bluesoft.com.br)',
            };
          });
          return res.status(200).json({
            produtos,
            total: Number(jCosmos?.total_count || produtos.length),
            page,
            query,
          });
        }
      }
    } catch {}
    }

    if (onlyCosmos) {
      return res.status(200).json({ produtos: [], total: 0, page, query });
    }

    // 2º CONTINGÊNCIA AUTOMÁTICA: API BomJawaKit (https://produtos.bomjawakit.com.br/api/v1/produtos)
    if (BOMJAWAKIT_API_KEY) {
    try {
      const qSemAcento = query
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
      const queryDigitos = query.replace(/\D/g, '');
      const isNum = /^\d{4,}$/.test(queryDigitos) && queryDigitos.length === query.replace(/[\s-]/g, '').length;
      const paramKey = isNum ? 'barcode' : 'q';
      const offset = (page - 1) * 24;
      const urlBomJawa = `${BOMJAWAKIT_API_BASE}/api/v1/produtos?${paramKey}=${encodeURIComponent(
        isNum ? queryDigitos : qSemAcento
      )}&limit=24&offset=${offset}`;

      const r1 = await fetchComTimeout(urlBomJawa, {
        headers: {
          'X-API-Key': BOMJAWAKIT_API_KEY,
          Accept: 'application/json',
        },
      });
      if (r1.ok) {
        const j1 = await r1.json();
        const itens = Array.isArray(j1?.itens) ? j1.itens : [];
        if (itens.length > 0) {
          const produtos = itens.map((item) => {
            const barcode = String(item.barcode || '').trim();
            const temImg = Boolean(item.tem_imagem);
            return {
              ean: barcode,
              nomeProduto: String(item.nome || '').replace(/\|\|.*$/g, '').trim(),
              marca: String(item.dados?.marca || '').trim(),
              categoria: String(item.categoria || '')
                .replace(/^Carrefour\s*-\s*Mercearia\s*-\s*/i, '')
                .replace(/^Carrefour\s*-\s*/i, '')
                .replace(/^Amig[aã]o\s*-\s*/i, '')
                .trim(),
              fotoUrl: temImg ? `${BOMJAWAKIT_R2_CDN}/${barcode}.png` : `${COSMOS_CDN}/${barcode}`,
              ncm:
                item.ncm && !String(item.ncm).toLowerCase().includes('não disponível')
                  ? String(item.ncm).trim()
                  : '',
              fonte: 'API BomJawaKit (produtos.bomjawakit.com.br)',
            };
          });
          return res.status(200).json({
            produtos,
            total: Number(j1?.total || produtos.length),
            page,
            query,
          });
        }
      }
    } catch {}
    }

    // 3º CONTINGÊNCIA PARA EAN NUMÉRICO: EAN Images API
    const eanLimpo = query.replace(/\D/g, '');
    if (/^\d{8,14}$/.test(eanLimpo) && eanLimpo.length === query.replace(/[\s-]/g, '').length) {
      const prodEanImg = await consultarEanImagesPorCodigo(eanLimpo).catch(() => null);
      if (prodEanImg && prodEanImg.nomeProduto) {
        return res.status(200).json({
          produtos: [prodEanImg],
          total: 1,
          page,
          query,
        });
      }
    }

    return res.status(200).json({ produtos: [], total: 0, page, query });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Erro ao buscar produtos', produtos: [] });
  }
}
