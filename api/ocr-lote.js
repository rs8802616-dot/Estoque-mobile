// Vercel Serverless Function: /api/ocr-lote
// Identificação de produto, lote e validade via Gemini Vision (com fallback para OCR local)
import { GoogleGenAI, Type } from '@google/genai';
import { exigirSessaoApi, checarRateLimitSimples } from './_authGuard.js';
import { ALLOWED_IMAGE_MIMES, validarImagemBinariaSegura } from './_imagemSeguranca.js';

const MAX_IMAGE_BASE64_LEN = 6 * 1024 * 1024; // ~4.5MB binário

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  if (!checarRateLimitSimples(req, 20)) {
    return res.status(429).json({ error: 'Muitas requisições de OCR. Aguarde 1 minuto.' });
  }

  const sessao = await exigirSessaoApi(req, res);
  if (!sessao) return;

  try {
    const { image } = req.body || {};
    if (!image || typeof image !== 'string') {
      return res.status(400).json({ error: 'Imagem não fornecida' });
    }

    const trimmedImg = image.trim();
    const matchDataUrl = trimmedImg.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/i);
    let base64Data = trimmedImg;
    if (matchDataUrl) {
      const mimeHeader = matchDataUrl[1].toLowerCase().trim();
      if (mimeHeader === 'image/svg+xml' || !ALLOWED_IMAGE_MIMES.includes(mimeHeader)) {
        return res.status(400).json({ error: 'Formato de imagem não permitido para OCR.' });
      }
      base64Data = matchDataUrl[2].replace(/\s+/g, '');
    } else if (trimmedImg.toLowerCase().startsWith('data:')) {
      return res.status(400).json({ error: 'Formato de imagem inválido para OCR.' });
    }

    if (base64Data.length > MAX_IMAGE_BASE64_LEN) {
      return res.status(413).json({ error: 'Imagem muito grande para processamento OCR.' });
    }

    const buf = Buffer.from(base64Data, 'base64');
    const validacao = validarImagemBinariaSegura(buf, {
      minBytes: 100,
      maxBytes: 4_500_000,
      maxLargura: 10000,
      maxAltura: 10000,
      maxPixels: 50_000_000,
    });
    if (!validacao.valido) {
      return res.status(400).json({ error: validacao.erro || 'Imagem inválida para OCR.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({
        error: 'fallback_local',
        message: 'GEMINI_API_KEY não configurada. Usando OCR local.',
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: validacao.mimeType,
              data: base64Data,
            },
          },
          {
            text: "Analise esta foto de embalagem ou produto de supermercado. Identifique o NOME DO PRODUTO (marca, tipo e peso/volume, ex: 'Café Pilão Tradicional 500g'), a CATEGORIA mais adequada, o LOTE (ex: P120526, L123) e a DATA DE VALIDADE (VAL, VENC, EXP) no formato YYYY-MM-DD. Se houver código de barras numérico impresso visível, identifique-o também.",
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nomeProduto: { type: Type.STRING },
            categoria: { type: Type.STRING },
            lote: { type: Type.STRING },
            validade: { type: Type.STRING },
            codigoBarras: { type: Type.STRING },
            textoCompleto: { type: Type.STRING },
          },
        },
      },
    });

    const jsonText = response.text || '{}';
    return res.status(200).json(JSON.parse(jsonText));
  } catch (err) {
    return res.status(200).json({
      error: 'fallback_local',
      message: 'Acionando OCR local',
    });
  }
}
