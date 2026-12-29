import crypto from 'node:crypto';
import { parseServiceAccountEnv } from './_serviceAccount.js';
import { resolverDocumentoLojaPorSlugOuId } from './_lojaLookup.js';

const JANELA_RATE_LIMIT_MS = 60 * 1000;
const MAX_REQ_POR_JANELA = 45;
const MAX_CONSULTAS_POR_JANELA = 150;
const rateLimitMemoria = new Map();

function obterIpRequisicao(req) {
  const xvf = req.headers?.['x-vercel-forwarded-for'];
  if (typeof xvf === 'string' && xvf.trim()) {
    return xvf.split(',')[0].trim();
  }
  const xff = req.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'ip_desconhecido';
}

function obterDataHoraBRT(agora = new Date()) {
  const utcMinus3 = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    data: `${utcMinus3.getUTCFullYear()}-${pad(utcMinus3.getUTCMonth() + 1)}-${pad(utcMinus3.getUTCDate())}`,
    hora: `${pad(utcMinus3.getUTCHours())}:${pad(utcMinus3.getUTCMinutes())}`,
  };
}

function checarRateLimit(req, acao = '') {
  const ip = obterIpRequisicao(req);
  const isConsulta = acao === 'consultar_meus_pedidos';
  const bucketKey = `${isConsulta ? 'consulta' : 'escrita'}:${ip}`;
  const limite = isConsulta ? MAX_CONSULTAS_POR_JANELA : MAX_REQ_POR_JANELA;
  const agora = Date.now();
  if (rateLimitMemoria.size > 2000) {
    for (const [k, v] of rateLimitMemoria.entries()) {
      if (agora > v.expiraEm) rateLimitMemoria.delete(k);
    }
  }
  const atual = rateLimitMemoria.get(bucketKey);
  if (!atual || agora > atual.expiraEm) {
    rateLimitMemoria.set(bucketKey, { count: 1, expiraEm: agora + JANELA_RATE_LIMIT_MS });
    return true;
  }
  atual.count += 1;
  return atual.count <= limite;
}

function compararTempoConstante(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  const bufA = Buffer.from(strA, 'utf8');
  const bufB = Buffer.from(strB, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

let cachedAccessToken = null;
let cachedAccessTokenExp = 0;

async function obterAccessTokenAdmin(serviceAccount) {
  const agoraMs = Date.now();
  if (cachedAccessToken && agoraMs < cachedAccessTokenExp - 60_000) {
    return cachedAccessToken;
  }
  const agoraSeg = Math.floor(agoraMs / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: 'https://oauth2.googleapis.com/token',
    iat: agoraSeg,
    exp: agoraSeg + 3600,
    scope: 'https://www.googleapis.com/auth/datastore',
  };
  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${base64UrlEncode(signer.sign(serviceAccount.private_key))}`;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Falha OAuth2 Google (${resp.status}): ${txt.slice(0, 180)}`);
  }
  const data = await resp.json();
  cachedAccessToken = data.access_token;
  cachedAccessTokenExp = agoraMs + Number(data.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

function extrairValorFirestore(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) {
    const out = {};
    for (const [mk, mv] of Object.entries(v.mapValue?.fields || {})) {
      const val = extrairValorFirestore(mv);
      if (val !== undefined) out[mk] = val;
    }
    return out;
  }
  if ('arrayValue' in v) {
    const vals = Array.isArray(v.arrayValue?.values) ? v.arrayValue.values : [];
    return vals.map((item) => extrairValorFirestore(item)).filter((item) => item !== undefined);
  }
  return undefined;
}

function extrairDocFirestore(docObj) {
  if (!docObj || typeof docObj !== 'object') return null;
  const docId = docObj.name ? decodeURIComponent(String(docObj.name).split('/').pop() || '') : '';
  const out = {};
  if (docId) {
    out.id = docId;
    out._docId = docId;
  }
  if (docObj.updateTime) {
    out._updateTime = docObj.updateTime;
  }
  for (const [k, v] of Object.entries(docObj.fields || {})) {
    const val = extrairValorFirestore(v);
    if (val !== undefined) out[k] = val;
  }
  return out;
}

function converterValorParaFirestore(v) {
  if (v === undefined) return undefined;
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return undefined;
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (Array.isArray(v)) {
    return {
      arrayValue: {
        values: v.map((item) => converterValorParaFirestore(item)).filter((x) => x !== undefined),
      },
    };
  }
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      const conv = converterValorParaFirestore(val);
      if (conv !== undefined) fields[k] = conv;
    }
    return { mapValue: { fields } };
  }
  return undefined;
}

function converterParaFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (k.startsWith('_')) continue;
    const converted = converterValorParaFirestore(v);
    if (converted !== undefined) fields[k] = converted;
  }
  return fields;
}

async function lerDocFirestoreAdmin(projectId, accessToken, caminho) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error(`Firestore GET ${resp.status}`);
  const data = await resp.json();
  return extrairDocFirestore(data);
}

async function consultarColecaoPorCampoAdmin(projectId, accessToken, colecao, campo, valor, limite = 10) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: colecao }],
        where: {
          fieldFilter: {
            field: { fieldPath: campo },
            op: 'EQUAL',
            value:
              typeof valor === 'number' && Number.isInteger(valor)
                ? { integerValue: String(valor) }
                : { stringValue: String(valor) },
          },
        },
        limit: limite,
      },
    }),
  });
  if (!resp.ok) throw new Error(`Firestore runQuery ${resp.status}`);
  const rows = await resp.json();
  if (!Array.isArray(rows)) return [];
  const docs = [];
  for (const row of rows) {
    if (row?.document) {
      const parsed = extrairDocFirestore(row.document);
      if (parsed) docs.push(parsed);
    }
  }
  return docs;
}

async function listarColecaoFirestoreAdmin(projectId, accessToken, colecao, pageSize = 200) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${encodeURIComponent(colecao)}?pageSize=${pageSize}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (resp.status === 404) return [];
  if (!resp.ok) throw new Error(`Firestore LIST ${resp.status}`);
  const data = await resp.json();
  return Array.isArray(data?.documents) ? data.documents.map(extrairDocFirestore).filter(Boolean) : [];
}

async function resolverLojaCanonico(projectId, accessToken, lojaIdOuSlug) {
  return resolverDocumentoLojaPorSlugOuId({
    slugOuId: lojaIdOuSlug,
    lerDocPorId: (id) =>
      lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(id)}`
      ).catch(() => null),
    buscarPorSlug: (slug) =>
      consultarColecaoPorCampoAdmin(
        projectId,
        accessToken,
        'supermercados',
        'slug',
        slug,
        10
      ).catch(() => []),
    listarTodas: () =>
      listarColecaoFirestoreAdmin(projectId, accessToken, 'supermercados', 200).catch(() => []),
  });
}

async function gravarDocFirestoreAdmin(projectId, accessToken, caminho, payloadObj, precondicaoQuery = '') {
  const chaves = Object.keys(payloadObj || {}).filter((k) => !k.startsWith('_') && payloadObj[k] !== undefined);
  const maskParams = chaves.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const queryParts = [maskParams, precondicaoQuery].filter(Boolean).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}${
    queryParts ? `?${queryParts}` : ''
  }`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: converterParaFirestoreFields(payloadObj) }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    const err = new Error(`Firestore PATCH ${resp.status}: ${txt.slice(0, 180)}`);
    err.status = resp.status;
    throw err;
  }
  return extrairDocFirestore(await resp.json());
}

export function calcularProximoNumeroCiclico(ultimoNumero) {
  const atual = Math.floor(Number(ultimoNumero) || 0);
  if (!Number.isFinite(atual) || atual < 1 || atual >= 1000) {
    return 1;
  }
  return atual + 1;
}

async function alocarProximoNumeroPedidoLoja(projectId, accessToken, lojaId) {
  const docPath = `contadores_pedidos/${encodeURIComponent(lojaId)}`;
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const atualDoc = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
    const proximo = atualDoc ? calcularProximoNumeroCiclico(atualDoc.ultimoNumero) : 1;
    const precondicao = atualDoc?._updateTime
      ? `currentDocument.updateTime=${encodeURIComponent(atualDoc._updateTime)}`
      : 'currentDocument.exists=false';
    try {
      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        docPath,
        {
          lojaId,
          ultimoNumero: proximo,
          atualizadoEm: Date.now(),
        },
        precondicao
      );
      return proximo;
    } catch (err) {
      if (err?.status === 400 || err?.status === 409 || err?.status === 412) {
        continue;
      }
      throw err;
    }
  }
  // Fallback caso haja contenção extrema
  const leituraFinal = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
  const proximoFallback = leituraFinal ? calcularProximoNumeroCiclico(leituraFinal.ultimoNumero) : 1;
  await gravarDocFirestoreAdmin(projectId, accessToken, docPath, {
    lojaId,
    ultimoNumero: proximoFallback,
    atualizadoEm: Date.now(),
  });
  return proximoFallback;
}

function sanitizarIdSeguro(valor) {
  return String(valor || '')
    .trim()
    .replace(/[\/\\]/g, '_')
    .replace(/[\s\t\n#?\[\]]/g, '_')
    .slice(0, 128);
}

function sanitizarPedidoParaCliente(pedidoDoc) {
  if (!pedidoDoc) return null;
  const clone = { ...pedidoDoc };
  delete clone._docId;
  delete clone._updateTime;
  delete clone.motoboyToken;
  delete clone.motoboyTokenExpiraEm;
  if (Array.isArray(clone.itens)) {
    clone.itens = clone.itens.map((it) => {
      if (!it || typeof it !== 'object') return it;
      const itemLimpo = { ...it };
      delete itemLimpo.preco_custo;
      return itemLimpo;
    });
  }
  return clone;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const body = req.body || {};
  const acao = String(body.acao || '').trim();

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ configurado: false, sucesso: false, erro: 'Método não permitido. Use POST.' });
  }
  if (!checarRateLimit(req, acao)) {
    return res.status(429).json({
      configurado: true,
      sucesso: false,
      erro: 'Muitas requisições em sequência. Aguarde alguns instantes.',
    });
  }

  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSa) {
    return res.status(503).json({
      configurado: false,
      sucesso: false,
      erro: 'FIREBASE_SERVICE_ACCOUNT_JSON não configurado no servidor.',
    });
  }

  let serviceAccount;
  try {
    serviceAccount = parseServiceAccountEnv(rawSa);
  } catch (err) {
    return res.status(500).json({
      configurado: false,
      sucesso: false,
      erro: `FIREBASE_SERVICE_ACCOUNT_JSON inválido: ${String(err?.message || err || 'formato incorreto')}`,
    });
  }

  const projectId = serviceAccount.project_id;

  try {
    const accessToken = await obterAccessTokenAdmin(serviceAccount);

    let lojaCanonicaPromise = null;
    const obterLojaCanonicaId = (lojaInformada) => {
      if (!lojaCanonicaPromise) {
        lojaCanonicaPromise = resolverLojaCanonico(projectId, accessToken, lojaInformada)
          .then((docLoja) => sanitizarIdSeguro(docLoja?._docId || docLoja?.id || lojaInformada))
          .catch(() => lojaInformada);
      }
      return lojaCanonicaPromise;
    };
    const pedidoPertenceALoja = async (docPedido, lojaInformada) => {
      const lojaDocId = String(docPedido?.lojaId || '').trim();
      if (!lojaDocId || !lojaInformada) return false;
      if (lojaDocId === lojaInformada) return true;
      const canonicaId = await obterLojaCanonicaId(lojaInformada);
      return Boolean(canonicaId && lojaDocId === canonicaId);
    };

    // 1. CRIAR PEDIDO COM NUMERAÇÃO SEQUENCIAL POR LOJA (0001 -> 1000 -> 0001)
    if (acao === 'criar_pedido') {
      const lojaRefBruta = sanitizarIdSeguro(body.lojaId || body.pedido?.lojaId);
      const pedidoBruto = body.pedido && typeof body.pedido === 'object' ? body.pedido : null;
      if (!lojaRefBruta || !pedidoBruto) {
        return res.status(400).json({ configurado: true, sucesso: false, erro: 'Dados do pedido inválidos.' });
      }

      const lojaDoc = await resolverLojaCanonico(projectId, accessToken, lojaRefBruta).catch(() => null);
      if (!lojaDoc || lojaDoc.status === 'bloqueado' || lojaDoc.permissoesLoja?.delivery === false) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Este estabelecimento não está disponível para pedidos online no momento.',
        });
      }
      const lojaId = sanitizarIdSeguro(lojaDoc._docId || lojaDoc.id || lojaRefBruta);

      const itens = Array.isArray(pedidoBruto.itens) ? pedidoBruto.itens.slice(0, 200) : [];
      const valorTotal = Number(pedidoBruto.valorTotal);
      const pinLimpo = String(pedidoBruto.codigoEntregaPin || '').replace(/\D/g, '').slice(0, 8);
      if (itens.length === 0 || !Number.isFinite(valorTotal) || valorTotal < 0 || pinLimpo.length < 4) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Itens, valor total ou código de segurança inválidos.',
        });
      }

      const pedidoId = sanitizarIdSeguro(pedidoBruto.id || `del_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
      const pedidoDocPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const existentePedido = await lerDocFirestoreAdmin(projectId, accessToken, pedidoDocPath).catch(() => null);
      if (existentePedido) {
        return res.status(409).json({
          configurado: true,
          sucesso: false,
          erro: 'ID de pedido já utilizado.',
        });
      }
      const numeroSequencial = await alocarProximoNumeroPedidoLoja(projectId, accessToken, lojaId);
      const agora = new Date();
      const agoraBrt = obterDataHoraBRT(agora);
      const dataIso =
        typeof pedidoBruto.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pedidoBruto.data)
          ? pedidoBruto.data
          : agoraBrt.data;
      const horaStr =
        typeof pedidoBruto.hora === 'string' && pedidoBruto.hora.trim()
          ? String(pedidoBruto.hora).trim().slice(0, 10)
          : agoraBrt.hora;

      const pedidoParaGravar = {
        id: pedidoId,
        numeroPedido: numeroSequencial,
        lojaId,
        data: dataIso,
        hora: horaStr,
        timestamp: Number(pedidoBruto.timestamp) > 0 ? Number(pedidoBruto.timestamp) : Date.now(),
        cliente: {
          nome: String(pedidoBruto.cliente?.nome || 'Cliente').trim().slice(0, 150),
          telefone: String(pedidoBruto.cliente?.telefone || '').trim().slice(0, 40),
          ...(pedidoBruto.cliente?.cpf
            ? { cpf: String(pedidoBruto.cliente.cpf).trim().slice(0, 32) }
            : {}),
          maior18AnosConfirmado: Boolean(pedidoBruto.cliente?.maior18AnosConfirmado ?? true),
        },
        enderecoEntrega: {
          logradouro: String(pedidoBruto.enderecoEntrega?.logradouro || '').trim().slice(0, 250),
          numero: String(pedidoBruto.enderecoEntrega?.numero || 'S/N').trim().slice(0, 40),
          complemento: String(pedidoBruto.enderecoEntrega?.complemento || '').trim().slice(0, 150),
          bairro: String(pedidoBruto.enderecoEntrega?.bairro || '').trim().slice(0, 120),
          cidade: String(pedidoBruto.enderecoEntrega?.cidade || '').trim().slice(0, 120),
          referencia: String(pedidoBruto.enderecoEntrega?.referencia || '').trim().slice(0, 250),
          ...(Number.isFinite(Number(pedidoBruto.enderecoEntrega?.latitude)) &&
          Number.isFinite(Number(pedidoBruto.enderecoEntrega?.longitude)) &&
          Math.abs(Number(pedidoBruto.enderecoEntrega?.latitude)) <= 90 &&
          Math.abs(Number(pedidoBruto.enderecoEntrega?.longitude)) <= 180
            ? {
                latitude: Number(Number(pedidoBruto.enderecoEntrega.latitude).toFixed(6)),
                longitude: Number(Number(pedidoBruto.enderecoEntrega.longitude).toFixed(6)),
                ...(Number.isFinite(Number(pedidoBruto.enderecoEntrega?.precisao)) &&
                Number(pedidoBruto.enderecoEntrega?.precisao) >= 0
                  ? { precisao: Math.round(Number(pedidoBruto.enderecoEntrega.precisao)) }
                  : {}),
              }
            : {}),
        },
        itens: itens.map((it) => ({
          codigo: String(it?.codigo || '').trim().slice(0, 80),
          nome: String(it?.nome || 'Produto').trim().slice(0, 200),
          quantidade: Math.max(0.001, Number(it?.quantidade) || 1),
          preco_unitario: Math.max(0, Number(it?.preco_unitario) || 0),
          preco_custo: Math.max(0, Number(it?.preco_custo) || 0),
          subtotal: Math.max(0, Number(it?.subtotal) || 0),
          ...(it?.foto ? { foto: String(it.foto).slice(0, 2000) } : {}),
          ...(it?.lote ? { lote: String(it.lote).slice(0, 80) } : {}),
          ...(it?.validade ? { validade: String(it.validade).slice(0, 40) } : {}),
          ...(typeof it?.gelado === 'boolean' ? { gelado: it.gelado } : {}),
          ...(it?.promoId ? { promoId: String(it.promoId).trim().slice(0, 120) } : {}),
          ...(Array.isArray(it?.itensCombo) && it.itensCombo.length > 0
            ? {
                itensCombo: it.itensCombo.slice(0, 30).map((ic) => ({
                  codigo: String(ic?.codigo || '').trim().slice(0, 80),
                  nome: String(ic?.nome || 'Item').trim().slice(0, 150),
                  quantidade: Math.max(1, Number(ic?.quantidade) || 1),
                })),
              }
            : {}),
        })),
        subtotal: Math.max(0, Number(pedidoBruto.subtotal) || 0),
        taxaEntrega: Math.max(0, Number(pedidoBruto.taxaEntrega) || 0),
        valorTotal,
        formaPagamento: ['pix', 'cartao_credito', 'cartao_debito', 'dinheiro'].includes(
          pedidoBruto.formaPagamento
        )
          ? pedidoBruto.formaPagamento
          : 'pix',
        ...(Number(pedidoBruto.trocoPara) > 0 ? { trocoPara: Number(pedidoBruto.trocoPara) } : {}),
        status: 'pendente',
        tipo_pedido: ['delivery', 'retirada', 'mesa'].includes(pedidoBruto.tipo_pedido)
          ? pedidoBruto.tipo_pedido
          : 'delivery',
        ...(pedidoBruto.mesaNumero
          ? { mesaNumero: String(pedidoBruto.mesaNumero).trim().slice(0, 32) }
          : {}),
        observacao: String(pedidoBruto.observacao || '').trim().slice(0, 1000),
        codigoEntregaPin: pinLimpo,
      };

      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        pedidoDocPath,
        pedidoParaGravar,
        'currentDocument.exists=false'
      );

      // Atualiza ranking real de "Mais Pedidos", usos de cupom e saldo de cashback em config_delivery (best-effort)
      try {
        const cfgPath = `config_delivery/${encodeURIComponent(lojaId)}`;
        const cfgAtual = await lerDocFirestoreAdmin(projectId, accessToken, cfgPath).catch(() => null);
        const mapaRank = new Map();
        const registrarRank = (codigo, nome, qtd) => {
          const nQtd = Number(qtd) || 0;
          if (!Number.isFinite(nQtd) || nQtd <= 0) return;
          const codLimpo = String(codigo || '').trim();
          const nomeLimpo = String(nome || '').split('(')[0].trim();
          const chave = codLimpo ? `cod:${codLimpo.toLowerCase()}` : nomeLimpo ? `nome:${nomeLimpo.toLowerCase()}` : '';
          if (!chave) return;
          const prev = mapaRank.get(chave);
          if (prev) {
            prev.quantidade = Number((prev.quantidade + nQtd).toFixed(3));
            if (!prev.codigo && codLimpo) prev.codigo = codLimpo;
            if (!prev.nome && nomeLimpo) prev.nome = nomeLimpo;
          } else {
            mapaRank.set(chave, {
              codigo: codLimpo,
              nome: nomeLimpo || codLimpo || 'Produto',
              quantidade: Number(nQtd.toFixed(3)),
            });
          }
        };
        if (cfgAtual && Array.isArray(cfgAtual.rankingMaisPedidos)) {
          for (const r of cfgAtual.rankingMaisPedidos) {
            registrarRank(r?.codigo, r?.nome, r?.quantidade);
          }
        }
        for (const it of pedidoParaGravar.itens) {
          registrarRank(it.codigo, it.nome, it.quantidade);
        }
        const rankingAtualizado = Array.from(mapaRank.values())
          .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'))
          .slice(0, 15);

        const patchConfig = {
          rankingMaisPedidos: rankingAtualizado,
        };

        const metaPromocao = body.metaPromocao && typeof body.metaPromocao === 'object' ? body.metaPromocao : null;
        if (metaPromocao && cfgAtual) {
          const cupomCod = String(metaPromocao.cupomCodigo || '').trim().toUpperCase();
          if (cupomCod && Array.isArray(cfgAtual.cuponsDesconto)) {
            let alterouCupom = false;
            const cuponsAtualizados = cfgAtual.cuponsDesconto.map((c) => {
              if (String(c?.codigo || '').trim().toUpperCase() === cupomCod) {
                const limiteTotal = Number(c?.limiteUsoTotal || 0);
                const usos = Math.max(0, Number(c?.usosAtuais || 0));
                if (c?.ativo && (limiteTotal === 0 || usos < limiteTotal)) {
                  alterouCupom = true;
                  return {
                    ...c,
                    usosAtuais: usos + 1,
                  };
                }
              }
              return c;
            });
            if (alterouCupom) {
              patchConfig.cuponsDesconto = cuponsAtualizados;
            }
          }

          const cashbackCfg =
            cfgAtual.cashbackConfig && typeof cfgAtual.cashbackConfig === 'object'
              ? cfgAtual.cashbackConfig
              : null;
          const pctCashback = cashbackCfg?.ativo
            ? Math.min(50, Math.max(0, Number(cashbackCfg.percentual || 0)))
            : 0;
          const telDigitosBruto = String(pedidoParaGravar.cliente?.telefone || '').replace(/\D/g, '');
          const telLimpo =
            telDigitosBruto.length > 11 && telDigitosBruto.startsWith('55')
              ? telDigitosBruto.slice(2)
              : telDigitosBruto;
          if (pctCashback > 0 && telLimpo.length >= 8) {
            const mapaSaldos =
              cfgAtual.saldosCashbackClientes && typeof cfgAtual.saldosCashbackClientes === 'object'
                ? { ...cfgAtual.saldosCashbackClientes }
                : {};
            const atual = mapaSaldos[telLimpo] && typeof mapaSaldos[telLimpo] === 'object'
              ? mapaSaldos[telLimpo]
              : { saldo: 0, totalPedidos: 0 };
            const saldoAnterior = Math.max(0, Number(atual.saldo || 0));
            const subtotalPedido = Math.max(0, Number(pedidoParaGravar.subtotal || 0));
            const baseElegivelCashback = Math.max(0, Math.min(subtotalPedido, valorTotal));
            const pctMaxUso = Math.min(100, Math.max(1, Number(cashbackCfg.percentualMaximoUsoPedido ?? 50)));
            const tetoUso = Number(((subtotalPedido * pctMaxUso) / 100).toFixed(2));
            const cashbackUsadoEfetivo = Number(
              Math.min(Math.max(0, Number(metaPromocao.cashbackUsado || 0)), saldoAnterior, tetoUso).toFixed(2)
            );
            const baseGerar = Math.max(0, Number((baseElegivelCashback - cashbackUsadoEfetivo).toFixed(2)));
            const minPedCashback = Math.max(0, Number(cashbackCfg.valorMinimoPedido || 0));
            const cashbackGeradoTeto =
              baseGerar >= minPedCashback && baseGerar > 0
                ? Number(((baseGerar * pctCashback) / 100).toFixed(2))
                : 0;
            const cashbackGeradoEfetivo = Number(
              Math.min(Math.max(0, Number(metaPromocao.cashbackGerado || 0)), cashbackGeradoTeto).toFixed(2)
            );
            if (cashbackUsadoEfetivo > 0 || cashbackGeradoEfetivo > 0) {
              const novoSaldo = Math.max(
                0,
                Number((saldoAnterior - cashbackUsadoEfetivo + cashbackGeradoEfetivo).toFixed(2))
              );
              mapaSaldos[telLimpo] = {
                saldo: novoSaldo,
                atualizadoEm: new Date().toISOString(),
                nome: String(pedidoParaGravar.cliente?.nome || atual.nome || 'Cliente').slice(0, 120),
                totalPedidos: Math.max(0, Number(atual.totalPedidos || 0)) + 1,
              };
              patchConfig.saldosCashbackClientes = mapaSaldos;
            }
          }
        }

        await gravarDocFirestoreAdmin(projectId, accessToken, cfgPath, patchConfig);
      } catch {}

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        pedido: sanitizarPedidoParaCliente(pedidoParaGravar),
      });
    }

    // 2. CONSULTAR APENAS OS PEDIDOS DO PRÓPRIO CLIENTE (EXIGE PROVA DE POSSE: pedidoId + lojaId + PIN)
    if (acao === 'consultar_meus_pedidos') {
      const lojaId = sanitizarIdSeguro(body.lojaId);
      const comprovantes = Array.isArray(body.comprovantes) ? body.comprovantes.slice(0, 25) : [];
      if (!lojaId || comprovantes.length === 0) {
        return res.status(200).json({ configurado: true, sucesso: true, pedidos: [] });
      }

      const resultados = await Promise.all(
        comprovantes.map(async (comp) => {
          const pid = sanitizarIdSeguro(comp?.pedidoId || comp?.id);
          const pinInformado = String(comp?.codigoEntregaPin || comp?.pin || '').trim();
          if (!pid || pinInformado.length < 4) return null;
          const doc = await lerDocFirestoreAdmin(
            projectId,
            accessToken,
            `pedidos_delivery/${encodeURIComponent(pid)}`
          ).catch(() => null);
          if (!doc) return null;
          // Isolamento estrito de loja E prova criptográfica em tempo constante do PIN do pedido
          if (!(await pedidoPertenceALoja(doc, lojaId))) return null;
          const pinSalvo = String(doc.codigoEntregaPin || '').trim();
          if (!compararTempoConstante(pinInformado, pinSalvo)) return null;
          return sanitizarPedidoParaCliente(doc);
        })
      );

      const pedidosValidos = resultados
        .filter(Boolean)
        .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        pedidos: pedidosValidos,
      });
    }

    // 3. CANCELAMENTO PELO CLIENTE (REGRA PADRÃO DELIVERY ONLINE)
    if (acao === 'cancelar_meu_pedido') {
      const lojaId = sanitizarIdSeguro(body.lojaId);
      const pedidoId = sanitizarIdSeguro(body.pedidoId);
      const pinInformado = String(body.codigoEntregaPin || '').trim();
      const motivoBruto = String(body.motivo || '').trim().slice(0, 300);

      if (!lojaId || !pedidoId || pinInformado.length < 4) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Dados de autenticação do pedido inválidos.',
        });
      }

      const docPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const doc = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
      if (!doc || !(await pedidoPertenceALoja(doc, lojaId))) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Pedido não localizado ou sem permissão de acesso.',
        });
      }

      const pinSalvo = String(doc.codigoEntregaPin || '').trim();
      if (!compararTempoConstante(pinInformado, pinSalvo)) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Sem permissão para alterar este pedido.',
        });
      }

      if (doc.status === 'cancelado') {
        return res.status(200).json({
          configurado: true,
          sucesso: true,
          pedido: sanitizarPedidoParaCliente(doc),
        });
      }

      // Cancelamento direto pelo cliente permitido APENAS enquanto "pendente" (antes do preparo/rota)
      if (doc.status !== 'pendente') {
        const msgStatus =
          doc.status === 'entregue'
            ? 'Este pedido já foi entregue e finalizado.'
            : 'Seu pedido já foi aceito e está em preparo ou a caminho. Pela política de cancelamento da loja, entre em contato pelo WhatsApp para solicitar o cancelamento.';
        return res.status(409).json({
          configurado: true,
          sucesso: false,
          bloqueadoRegra: true,
          statusAtual: doc.status,
          erro: msgStatus,
        });
      }

      const agora = new Date();
      const agoraBrt = obterDataHoraBRT(agora);
      const motivoFinal = `Cancelado pelo cliente: ${motivoBruto || 'Solicitado antes do aceite'}`.slice(0, 500);
      const patchCancelamento = {
        status: 'cancelado',
        motivoCancelamento: motivoFinal,
        dataFinalizacao: agoraBrt.data,
        horaFinalizacao: agoraBrt.hora,
      };

      const atualizado = await gravarDocFirestoreAdmin(projectId, accessToken, docPath, patchCancelamento);
      return res.status(200).json({
        configurado: true,
        sucesso: true,
        pedido: sanitizarPedidoParaCliente({ ...doc, ...atualizado, ...patchCancelamento }),
      });
    }

    // 4. EXCLUSÃO / ANONIMIZAÇÃO DE DADOS PESSOAIS DO CLIENTE (LGPD Art. 18, VI)
    if (acao === 'excluir_meus_dados') {
      const lojaId = sanitizarIdSeguro(body.lojaId);
      const comprovantes = Array.isArray(body.comprovantes) ? body.comprovantes.slice(0, 50) : [];

      if (!lojaId || comprovantes.length === 0) {
        return res.status(200).json({ configurado: true, sucesso: true, anonimizados: 0 });
      }

      const docsVerificados = [];
      for (const comp of comprovantes) {
        const pid = sanitizarIdSeguro(comp?.pedidoId || comp?.id);
        const pinInformado = String(comp?.codigoEntregaPin || comp?.pin || '').trim();
        if (!pid || pinInformado.length < 4) continue;
        const doc = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `pedidos_delivery/${encodeURIComponent(pid)}`
        ).catch(() => null);
        if (!doc || !(await pedidoPertenceALoja(doc, lojaId))) continue;
        if (!compararTempoConstante(pinInformado, String(doc.codigoEntregaPin || '').trim())) continue;
        docsVerificados.push(doc);
      }

      const emAndamento = docsVerificados.find(
        (d) => d.status === 'em_separacao' || d.status === 'pronto' || d.status === 'saiu_para_entrega'
      );
      if (emAndamento) {
        return res.status(409).json({
          configurado: true,
          sucesso: false,
          possuiPedidoEmAndamento: true,
          erro: 'Você possui um pedido em preparo ou em rota de entrega no momento. Aguarde a entrega (ou solicite o cancelamento à loja) antes de anonimizar seus dados de entrega.',
        });
      }

      let anonimizados = 0;
      const agora = new Date();
      const agoraBrt = obterDataHoraBRT(agora);
      const telefonesAnonimizados = new Set();
      const pedidoIdsAnonimizados = new Set();
      for (const doc of docsVerificados) {
        const docIdReal = doc._docId || doc.id;
        const docPath = `pedidos_delivery/${encodeURIComponent(docIdReal)}`;
        const telDigitosBruto = String(doc.cliente?.telefone || '').replace(/\D/g, '');
        if (telDigitosBruto.length >= 8) {
          telefonesAnonimizados.add(telDigitosBruto);
          if (telDigitosBruto.length > 11 && telDigitosBruto.startsWith('55')) {
            telefonesAnonimizados.add(telDigitosBruto.slice(2));
          }
        }
        pedidoIdsAnonimizados.add(String(docIdReal));
        const patchAnonimizacao = {
          ...(doc.status === 'pendente'
            ? {
                status: 'cancelado',
                motivoCancelamento: 'Cancelado pelo cliente (exclusão de dados LGPD)',
                dataFinalizacao: agoraBrt.data,
                horaFinalizacao: agoraBrt.hora,
              }
            : {}),
          cliente: {
            nome: 'Cliente (Dados Excluídos LGPD)',
            telefone: '',
            maior18AnosConfirmado: true,
          },
          enderecoEntrega: {
            logradouro: 'Dados excluídos pelo titular (LGPD)',
            numero: 'S/N',
            complemento: '',
            bairro: '-',
            cidade: '-',
            referencia: '',
          },
          observacao: '',
        };
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, patchAnonimizacao);
        anonimizados += 1;
      }

      if (anonimizados > 0) {
        try {
          const cfgPath = `config_delivery/${encodeURIComponent(lojaId)}`;
          const cfgAtual = await lerDocFirestoreAdmin(projectId, accessToken, cfgPath).catch(() => null);
          if (cfgAtual) {
            const patchLgpdCfg = {};
            if (cfgAtual.saldosCashbackClientes && typeof cfgAtual.saldosCashbackClientes === 'object') {
              const mapaCopia = { ...cfgAtual.saldosCashbackClientes };
              let alterouSaldo = false;
              for (const telKey of Object.keys(mapaCopia)) {
                const keyNorm = String(telKey || '').replace(/\D/g, '');
                if (telefonesAnonimizados.has(keyNorm)) {
                  delete mapaCopia[telKey];
                  alterouSaldo = true;
                }
              }
              if (alterouSaldo) patchLgpdCfg.saldosCashbackClientes = mapaCopia;
            }
            if (Array.isArray(cfgAtual.avaliacoesDeliveryFood)) {
              let alterouAval = false;
              const avsAtualizadas = cfgAtual.avaliacoesDeliveryFood.map((a) => {
                if (a && pedidoIdsAnonimizados.has(String(a.pedidoId || ''))) {
                  alterouAval = true;
                  return {
                    ...a,
                    clienteNome: 'Cliente (Dados Excluídos LGPD)',
                    clienteTelefone: '',
                    comentario: '',
                  };
                }
                return a;
              });
              if (alterouAval) patchLgpdCfg.avaliacoesDeliveryFood = avsAtualizadas;
            }
            if (Object.keys(patchLgpdCfg).length > 0) {
              await gravarDocFirestoreAdmin(projectId, accessToken, cfgPath, patchLgpdCfg);
            }
          }
        } catch {}
      }

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        anonimizados,
      });
    }

    // 5. AVALIAÇÃO PÓS-PEDIDO PELO CLIENTE (EXIGE PROVA DE POSSE: pedidoId + lojaId + PIN + entregue)
    if (acao === 'avaliar_pedido') {
      const lojaId = sanitizarIdSeguro(body.lojaId);
      const pedidoId = sanitizarIdSeguro(body.pedidoId);
      const pinInformado = String(body.codigoEntregaPin || '').trim();
      const notaRaw = Math.round(Number(body.nota));
      const comentario = String(body.comentario || '').trim().slice(0, 500);

      if (!lojaId || !pedidoId || pinInformado.length < 4 || !Number.isFinite(notaRaw) || notaRaw < 1 || notaRaw > 5) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Informe uma nota de 1 a 5 estrelas válida.',
        });
      }

      const docPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const doc = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
      if (!doc || !(await pedidoPertenceALoja(doc, lojaId))) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Pedido não localizado para avaliação.',
        });
      }

      const pinSalvo = String(doc.codigoEntregaPin || '').trim();
      if (!compararTempoConstante(pinInformado, pinSalvo)) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Código do pedido inválido para avaliação.',
        });
      }

      if (doc.status !== 'entregue') {
        return res.status(409).json({
          configurado: true,
          sucesso: false,
          erro: 'A avaliação só fica disponível após a entrega ser concluída.',
        });
      }

      const lojaDocId = sanitizarIdSeguro(doc.lojaId || lojaId);
      const cfgPath = `config_delivery/${encodeURIComponent(lojaDocId)}`;
      const cfgAtual = await lerDocFirestoreAdmin(projectId, accessToken, cfgPath).catch(() => null);
      const listaAtual = Array.isArray(cfgAtual?.avaliacoesDeliveryFood) ? cfgAtual.avaliacoesDeliveryFood : [];

      const avaliacao = {
        id: `aval_${pedidoId}`,
        pedidoId,
        numeroPedido: Number(doc.numeroPedido || 0),
        clienteNome: String(doc.cliente?.nome || 'Cliente').trim().slice(0, 120),
        clienteTelefone: String(doc.cliente?.telefone || '').trim().slice(0, 40),
        nota: notaRaw,
        comentario,
        criadoEm: new Date().toISOString(),
        timestamp: Date.now(),
      };

      const semDuplicata = listaAtual.filter((a) => a && a.pedidoId !== pedidoId);
      const listaAtualizada = [avaliacao, ...semDuplicata].slice(0, 300);

      await gravarDocFirestoreAdmin(projectId, accessToken, cfgPath, {
        avaliacoesDeliveryFood: listaAtualizada,
      });

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        avaliacao,
      });
    }

    // 6. CHAMAR GARÇOM / PEDIR A CONTA VIA QR CODE DA MESA
    if (acao === 'chamar_garcom') {
      const lojaRefBruta = sanitizarIdSeguro(body.lojaId);
      const mesaNumero = Math.round(Number(body.mesaNumero));
      const tipo = body.tipo === 'conta' ? 'conta' : 'garcom';
      const clienteNome = String(body.clienteNome || '').trim().slice(0, 80);
      const observacao = String(body.observacao || '').trim().slice(0, 200);

      if (!lojaRefBruta || !Number.isFinite(mesaNumero) || mesaNumero < 1 || mesaNumero > 500) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Número da mesa inválido.',
        });
      }

      const lojaDoc = await resolverLojaCanonico(projectId, accessToken, lojaRefBruta).catch(() => null);
      if (!lojaDoc || lojaDoc.status === 'bloqueado') {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Estabelecimento indisponível no momento.',
        });
      }
      const lojaId = sanitizarIdSeguro(lojaDoc._docId || lojaDoc.id || lojaRefBruta);
      const cfgPath = `config_delivery/${encodeURIComponent(lojaId)}`;
      const cfgAtual = await lerDocFirestoreAdmin(projectId, accessToken, cfgPath).catch(() => null);
      const listaAtual = Array.isArray(cfgAtual?.chamadosGarcomFood) ? cfgAtual.chamadosGarcomFood : [];

      const agoraMs = Date.now();
      const duplicadoRecente = listaAtual.find(
        (c) =>
          c &&
          c.status === 'pendente' &&
          Number(c.mesaNumero) === mesaNumero &&
          c.tipo === tipo &&
          agoraMs - Number(c.timestamp || 0) < 60_000
      );
      if (duplicadoRecente) {
        return res.status(200).json({
          configurado: true,
          sucesso: true,
          chamado: duplicadoRecente,
          deduplicado: true,
        });
      }

      const chamado = {
        id: `ch_${agoraMs}_${crypto.randomBytes(2).toString('hex')}`,
        mesaNumero,
        tipo,
        clienteNome,
        observacao,
        criadoEm: new Date(agoraMs).toISOString(),
        timestamp: agoraMs,
        status: 'pendente',
      };

      const listaAtualizada = [chamado, ...listaAtual].slice(0, 100);
      await gravarDocFirestoreAdmin(projectId, accessToken, cfgPath, {
        chamadosGarcomFood: listaAtualizada,
      });

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        chamado,
      });
    }

    return res.status(400).json({ configurado: true, sucesso: false, erro: `Ação desconhecida: ${acao}` });
  } catch (err) {
    console.error('[api/cliente-delivery] Erro:', err);
    return res.status(500).json({
      configurado: true,
      sucesso: false,
      erro: err?.message || 'Erro interno no serviço de delivery do cliente.',
    });
  }
}
