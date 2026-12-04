// Vercel Serverless Function / Express Handler: /api/baixar-imagem-produto
// Baixa com segurança imagens retornadas por APIs externas (SI5, Cosmos, BomJawaKit, etc.)
// e devolve em base64 para que sejam comprimidas e salvas diretamente no banco Firestore.
import { exigirSessaoApi, checarRateLimitSimples } from './_authGuard.js';
import { baixarImagemProdutoParaDataUrl } from './_baixarImagemProduto.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, erro: 'Método não permitido. Use POST.' });
  }

  if (!checarRateLimitSimples(req, 90)) {
    return res.status(429).json({ ok: false, erro: 'Muitas solicitações de imagem. Aguarde 1 minuto.' });
  }

  const sessao = await exigirSessaoApi(req, res);
  if (!sessao) return;

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const url = typeof body?.url === 'string' ? body.url.trim() : '';
    const ean = typeof body?.ean === 'string' ? body.ean.trim() : '';

    const resultado = await baixarImagemProdutoParaDataUrl({ url, ean });
    if (resultado?.ok) {
      return res.status(200).json(resultado);
    }
    return res.status(422).json(resultado);
  } catch (err) {
    return res.status(422).json({
      ok: false,
      erro: err?.message || 'Não foi possível processar a imagem do produto.',
    });
  }
}
