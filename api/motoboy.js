// Vercel Serverless Function / Express Handler: /api/motoboy
// - Entrega dados do pedido ao link exclusivo do motoboy sem expor o PIN de confirmação
// - Valida o PIN de entrega no servidor com comparação em tempo constante e bloqueio após 5 erros

import crypto from 'node:crypto';
import { parseServiceAccountEnv } from './_serviceAccount.js';
import { verificarCookieUsuarioAuth, verificarFirebaseIdTokenBearer } from './_authGuard.js';
import { isDocumentoLojaValido, resolverDocumentoLojaPorSlugOuId } from './_lojaLookup.js';

const RATE_JANELA_MS = 60 * 1000;
const RATE_MAX = 60;
const MAX_TENTATIVAS_PIN = 5;
const LGPD_EXPIRACAO_MS = 5 * 60 * 1000;
const tentativasIp = new Map();

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
    .split(',')[0]
    .trim();
}

function checarRateLimit(req) {
  const ip = getClientIp(req);
  const agora = Date.now();
  const reg = tentativasIp.get(ip) || { count: 0, resetEm: agora + RATE_JANELA_MS };
  if (agora > reg.resetEm) {
    reg.count = 0;
    reg.resetEm = agora + RATE_JANELA_MS;
  }
  reg.count += 1;
  tentativasIp.set(ip, reg);
  if (tentativasIp.size > 500) {
    for (const [k, v] of tentativasIp.entries()) {
      if (agora > v.resetEm) tentativasIp.delete(k);
    }
  }
  return reg.count <= RATE_MAX;
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function compararTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function formatarDataHoraBrasil(ts = Date.now()) {
  const utcMinus3 = new Date(ts - 3 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    dataFinalizacao: `${utcMinus3.getUTCFullYear()}-${pad(utcMinus3.getUTCMonth() + 1)}-${pad(utcMinus3.getUTCDate())}`,
    horaFinalizacao: `${pad(utcMinus3.getUTCHours())}:${pad(utcMinus3.getUTCMinutes())}`,
  };
}

async function obterAccessTokenAdmin(serviceAccount) {
  const agora = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: agora,
      exp: agora + 3600,
    })
  );
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  signer.end();
  const sig = signer
    .sign(serviceAccount.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${header}.${claim}.${sig}`,
  });
  const json = await resp.json();
  if (!resp.ok || !json?.access_token) {
    throw new Error('Falha ao obter access_token OAuth2');
  }
  return json.access_token;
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
  for (const [k, v] of Object.entries(docObj.fields || {})) {
    const val = extrairValorFirestore(v);
    if (val !== undefined) out[k] = val;
  }
  if (!out.id && docId) out.id = docId;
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

async function gravarDocFirestoreAdmin(projectId, accessToken, caminho, payloadObj) {
  const fields = converterParaFirestoreFields(payloadObj);
  const keys = Object.keys(fields);
  const masks = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}?${masks}`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Firestore PATCH ${resp.status}: ${errText.slice(0, 200)}`);
  }
}

async function consultarColecaoPorCampoAdmin(projectId, accessToken, colecao, campo, valor, limite = 1) {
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

async function consultarPedidosPorLojaENumeroAdmin(projectId, accessToken, lojaId, numeroPedido, limite = 25) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;
  const valorNumero =
    typeof numeroPedido === 'number' && Number.isInteger(numeroPedido)
      ? { integerValue: String(numeroPedido) }
      : { stringValue: String(numeroPedido) };
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'pedidos_delivery' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'lojaId' }, op: 'EQUAL', value: { stringValue: String(lojaId) } } },
              { fieldFilter: { field: { fieldPath: 'numeroPedido' }, op: 'EQUAL', value: valorNumero } },
            ],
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

function sanitizarPedidoParaMotoboy(pedidoDoc) {
  if (!pedidoDoc) return null;
  const clone = { ...pedidoDoc };
  delete clone._docId;
  const pinLen = String(pedidoDoc.codigoEntregaPin || '').trim().length || 6;
  return {
    ...clone,
    codigoEntregaPin: '',
    pinTamanho: pinLen,
  };
}

function mesmoNumeroPedidoApi(a, b) {
  const sa = String(a ?? '').trim();
  const sb = String(b ?? '').trim();
  if (!sa || !sb) return false;
  if (/^\d+$/.test(sa) && /^\d+$/.test(sb)) {
    return Number(sa) === Number(sb);
  }
  return sa === sb;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ configurado: false, sucesso: false, erro: 'Método não permitido. Use POST.' });
  }
  if (!checarRateLimit(req)) {
    return res.status(429).json({
      configurado: true,
      sucesso: false,
      erro: 'Muitas tentativas em sequência. Aguarde 1 minuto.',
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

  const body = req.body || {};
  const acao = String(body.acao || '').trim();
  const projectId = serviceAccount.project_id;

  try {
    const accessToken = await obterAccessTokenAdmin(serviceAccount);

    if (acao === 'registrar_token_motoboy') {
      const sessao =
        verificarCookieUsuarioAuth(req) || (await verificarFirebaseIdTokenBearer(req));

      const pedidoId = String(body.pedidoId || '')
        .trim()
        .replace(/[\/\\]/g, '_')
        .replace(/[\s\t\n#?\[\]]/g, '_');
      const motoboyToken = String(body.motoboyToken || '').trim();
      const agora = Date.now();
      const maxExpira = agora + 24 * 60 * 60 * 1000;
      const expiraReq = Number(body.motoboyTokenExpiraEm || agora + 12 * 60 * 60 * 1000);
      const motoboyTokenExpiraEm = Number.isFinite(expiraReq) && expiraReq > agora ? Math.min(expiraReq, maxExpira) : agora + 12 * 60 * 60 * 1000;
      const pedidoCompleto = body.pedidoCompleto && typeof body.pedidoCompleto === 'object' ? body.pedidoCompleto : null;
      const pinProva = String(body.codigoEntregaPin || pedidoCompleto?.codigoEntregaPin || '').trim();

      if (!pedidoId || !/^mto_[a-zA-Z0-9_-]{8,128}$/.test(motoboyToken)) {
        return res.status(400).json({ configurado: true, sucesso: false, erro: 'Informe pedidoId e motoboyToken válido.' });
      }

      const docPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const existente = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
      if (existente) {
        const autorizadoSessao = Boolean(
          sessao?.is_master || (sessao?.lojaId && String(existente.lojaId || '') === String(sessao.lojaId))
        );
        const pinExistente = String(existente.codigoEntregaPin || '').trim();
        const autorizadoPorPin = Boolean(
          pinProva && pinExistente && compararTempoConstante(pinProva, pinExistente)
        );
        if (!autorizadoSessao && !autorizadoPorPin) {
          return res.status(403).json({ configurado: true, sucesso: false, erro: 'Sem permissão para alterar este pedido.' });
        }
        const statusPermitidoToken = ['em_separacao', 'pronto', 'saiu_para_entrega'];
        const statusCompleto = String(pedidoCompleto?.status || '').trim();
        const patchToken = {
          motoboyToken,
          motoboyTokenExpiraEm,
          ...(autorizadoSessao && statusPermitidoToken.includes(statusCompleto)
            ? { status: statusCompleto }
            : {}),
          ...(typeof pedidoCompleto?.entregadorNome === 'string' && pedidoCompleto.entregadorNome.trim()
            ? { entregadorNome: pedidoCompleto.entregadorNome.trim().slice(0, 80) }
            : typeof body.entregadorNome === 'string' && body.entregadorNome.trim()
            ? { entregadorNome: body.entregadorNome.trim().slice(0, 80) }
            : {}),
          ...(typeof pedidoCompleto?.pagamentoConfirmado === 'boolean'
            ? { pagamentoConfirmado: pedidoCompleto.pagamentoConfirmado }
            : typeof body.pagamentoConfirmado === 'boolean'
            ? { pagamentoConfirmado: body.pagamentoConfirmado }
            : {}),
        };
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, patchToken);
      } else if (pedidoCompleto) {
        const lojaPedido = String(pedidoCompleto.lojaId || sessao?.lojaId || '').trim();
        if (!lojaPedido) {
          return res.status(400).json({ configurado: true, sucesso: false, erro: 'lojaId ausente no pedido.' });
        }
        const autorizadoSessao = Boolean(
          sessao?.is_master || (sessao?.lojaId && lojaPedido === String(sessao.lojaId))
        );
        if (!autorizadoSessao) {
          // Quando a loja opera em modo local sem cookie de servidor, valida que a loja existe e o pedido traz PIN secreto
          if (pinProva.length < 4) {
            return res.status(401).json({ configurado: true, sucesso: false, erro: 'Sessão ou PIN do pedido obrigatório.' });
          }
          const lojaDoc = await lerDocFirestoreAdmin(
            projectId,
            accessToken,
            `supermercados/${encodeURIComponent(lojaPedido)}`
          ).catch(() => null);
          if (!isDocumentoLojaValido(lojaDoc)) {
            return res.status(403).json({ configurado: true, sucesso: false, erro: 'Loja não localizada para registrar entrega.' });
          }
        }
        const payloadLimpo = { ...pedidoCompleto, lojaId: lojaPedido, motoboyToken, motoboyTokenExpiraEm };
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, payloadLimpo);
      } else {
        return res.status(404).json({ configurado: true, sucesso: false, erro: 'Pedido não encontrado.' });
      }

      // Verifica se outra loja diferente possui entrega ativa com o mesmo numeroPedido simultaneamente
      let conflitoOutraLoja = false;
      const numBruto = existente?.numeroPedido ?? pedidoCompleto?.numeroPedido ?? body.numeroPedido;
      const lojaAlvoConflito = String(existente?.lojaId || pedidoCompleto?.lojaId || sessao?.lojaId || '').trim();
      if (numBruto && lojaAlvoConflito && /^\d+$/.test(String(numBruto))) {
        const mesmosNumeros = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'numeroPedido',
          Number(numBruto),
          20
        ).catch(() => []);
        conflitoOutraLoja = mesmosNumeros.some(
          (outro) =>
            outro &&
            String(outro.lojaId || '') !== lojaAlvoConflito &&
            Boolean(outro.motoboyToken) &&
            outro.status !== 'cancelado' &&
            outro.status !== 'entregue' &&
            (!outro.motoboyTokenExpiraEm || Number(outro.motoboyTokenExpiraEm) > agora)
        );
      }

      return res.status(200).json({ configurado: true, sucesso: true, conflitoOutraLoja });
    }

    if (acao === 'atualizar_pagamento_pedido') {
      const sessao =
        verificarCookieUsuarioAuth(req) || (await verificarFirebaseIdTokenBearer(req));
      const pedidoId = String(body.pedidoId || '')
        .trim()
        .replace(/[\/\\]/g, '_')
        .replace(/[\s\t\n#?\[\]]/g, '_');
      const pagamentoConfirmado = Boolean(body.pagamentoConfirmado);
      const pedidoCompleto =
        body.pedidoCompleto && typeof body.pedidoCompleto === 'object' ? body.pedidoCompleto : null;
      const pinProva = String(body.codigoEntregaPin || pedidoCompleto?.codigoEntregaPin || '').trim();

      if (!pedidoId) {
        return res.status(400).json({ configurado: true, sucesso: false, erro: 'pedidoId obrigatório.' });
      }

      const docPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const existente = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);
      if (existente) {
        const autorizadoSessao = Boolean(
          sessao?.is_master || (sessao?.lojaId && String(existente.lojaId || '') === String(sessao.lojaId))
        );
        const pinExistente = String(existente.codigoEntregaPin || '').trim();
        const autorizadoPorPin = Boolean(
          pinProva && pinExistente && compararTempoConstante(pinProva, pinExistente)
        );
        if (!autorizadoSessao && !autorizadoPorPin) {
          return res.status(403).json({ configurado: true, sucesso: false, erro: 'Sem permissão para alterar pagamento deste pedido.' });
        }
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, { pagamentoConfirmado });
      } else if (pedidoCompleto) {
        const lojaPedido = String(pedidoCompleto.lojaId || sessao?.lojaId || '').trim();
        if (!lojaPedido) {
          return res.status(400).json({ configurado: true, sucesso: false, erro: 'lojaId ausente no pedido.' });
        }
        const autorizadoSessao = Boolean(
          sessao?.is_master || (sessao?.lojaId && lojaPedido === String(sessao.lojaId))
        );
        if (!autorizadoSessao) {
          if (pinProva.length < 4) {
            return res.status(401).json({ configurado: true, sucesso: false, erro: 'Sessão ou PIN do pedido obrigatório.' });
          }
          const lojaDoc = await lerDocFirestoreAdmin(
            projectId,
            accessToken,
            `supermercados/${encodeURIComponent(lojaPedido)}`
          ).catch(() => null);
          if (!isDocumentoLojaValido(lojaDoc)) {
            return res.status(403).json({ configurado: true, sucesso: false, erro: 'Loja não localizada.' });
          }
        }
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, {
          ...pedidoCompleto,
          lojaId: lojaPedido,
          pagamentoConfirmado,
        });
      } else {
        return res.status(404).json({ configurado: true, sucesso: false, erro: 'Pedido não encontrado.' });
      }

      return res.status(200).json({ configurado: true, sucesso: true, pagamentoConfirmado });
    }

    if (acao === 'atualizar_status_pedido') {
      const sessao =
        verificarCookieUsuarioAuth(req) || (await verificarFirebaseIdTokenBearer(req));
      if (!sessao || (!sessao.is_master && !sessao.lojaId)) {
        return res.status(401).json({
          configurado: true,
          sucesso: false,
          erro: 'Sessão autenticada obrigatória para atualizar o status do pedido.',
        });
      }

      const pedidoId = String(body.pedidoId || '')
        .trim()
        .replace(/[\/\\]/g, '_')
        .replace(/[\s\t\n#?\[\]]/g, '_')
        .slice(0, 128);
      const status = String(body.status || '').trim();
      const STATUS_PERMITIDOS = [
        'pendente',
        'em_separacao',
        'pronto',
        'saiu_para_entrega',
        'entregue',
        'cancelado',
      ];
      if (!pedidoId || !STATUS_PERMITIDOS.includes(status)) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'pedidoId ou status inválido.',
        });
      }

      const pedidoCompleto =
        body.pedidoCompleto && typeof body.pedidoCompleto === 'object' ? body.pedidoCompleto : null;
      const docPath = `pedidos_delivery/${encodeURIComponent(pedidoId)}`;
      const existente = await lerDocFirestoreAdmin(projectId, accessToken, docPath).catch(() => null);

      const agoraStatus = Date.now();
      const maxExpiraStatus = agoraStatus + 24 * 60 * 60 * 1000;
      const tokenReq = String(body.motoboyToken || pedidoCompleto?.motoboyToken || '').trim();
      const motoboyTokenValido = /^mto_[a-zA-Z0-9_-]{8,128}$/.test(tokenReq) ? tokenReq : '';
      const expiraReq = Number(
        body.motoboyTokenExpiraEm || pedidoCompleto?.motoboyTokenExpiraEm || 0
      );
      const motoboyTokenExpiraEm =
        motoboyTokenValido && Number.isFinite(expiraReq) && expiraReq > agoraStatus
          ? Math.min(expiraReq, maxExpiraStatus)
          : motoboyTokenValido
          ? agoraStatus + 12 * 60 * 60 * 1000
          : 0;

      const motivoCancelamentoRaw =
        typeof body.motivoCancelamento === 'string'
          ? body.motivoCancelamento
          : typeof pedidoCompleto?.motivoCancelamento === 'string'
          ? pedidoCompleto.motivoCancelamento
          : '';
      const motivoCancelamento = motivoCancelamentoRaw.trim().slice(0, 500);
      const entregadorNomeRaw =
        typeof body.entregadorNome === 'string'
          ? body.entregadorNome
          : typeof pedidoCompleto?.entregadorNome === 'string'
          ? pedidoCompleto.entregadorNome
          : '';
      const entregadorNome = entregadorNomeRaw.trim().slice(0, 150);
      const pagamentoConfirmado =
        typeof body.pagamentoConfirmado === 'boolean'
          ? body.pagamentoConfirmado
          : typeof pedidoCompleto?.pagamentoConfirmado === 'boolean'
          ? pedidoCompleto.pagamentoConfirmado
          : undefined;
      const dataFinalizacaoRaw =
        typeof body.dataFinalizacao === 'string'
          ? body.dataFinalizacao
          : typeof pedidoCompleto?.dataFinalizacao === 'string'
          ? pedidoCompleto.dataFinalizacao
          : '';
      const dataFinalizacao = dataFinalizacaoRaw.trim().slice(0, 40);
      const horaFinalizacaoRaw =
        typeof body.horaFinalizacao === 'string'
          ? body.horaFinalizacao
          : typeof pedidoCompleto?.horaFinalizacao === 'string'
          ? pedidoCompleto.horaFinalizacao
          : '';
      const horaFinalizacao = horaFinalizacaoRaw.trim().slice(0, 20);
      const entregueEmReq = Number(
        body.entregueEmTimestamp || pedidoCompleto?.entregueEmTimestamp || 0
      );
      const entregueEmTimestamp =
        status === 'entregue' && Number.isFinite(entregueEmReq) && entregueEmReq > 0
          ? entregueEmReq
          : status === 'entregue'
          ? agoraStatus
          : 0;

      if (existente) {
        const autorizadoSessao = Boolean(
          sessao.is_master || (sessao.lojaId && String(existente.lojaId || '') === String(sessao.lojaId))
        );
        if (!autorizadoSessao) {
          return res.status(403).json({
            configurado: true,
            sucesso: false,
            erro: 'Sem permissão para alterar o status deste pedido.',
          });
        }
        const patchStatus = {
          status,
          ...(motivoCancelamento ? { motivoCancelamento } : {}),
          ...(motoboyTokenValido ? { motoboyToken: motoboyTokenValido } : {}),
          ...(motoboyTokenExpiraEm ? { motoboyTokenExpiraEm } : {}),
          ...(entregadorNome ? { entregadorNome } : {}),
          ...(typeof pagamentoConfirmado === 'boolean' ? { pagamentoConfirmado } : {}),
          ...(dataFinalizacao ? { dataFinalizacao } : {}),
          ...(horaFinalizacao ? { horaFinalizacao } : {}),
          ...(entregueEmTimestamp ? { entregueEmTimestamp } : {}),
        };
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, patchStatus);
      } else if (pedidoCompleto) {
        const lojaPedido = String(pedidoCompleto.lojaId || sessao.lojaId || '').trim();
        if (!lojaPedido) {
          return res.status(400).json({ configurado: true, sucesso: false, erro: 'lojaId ausente no pedido.' });
        }
        const autorizadoSessao = Boolean(
          sessao.is_master || (sessao.lojaId && lojaPedido === String(sessao.lojaId))
        );
        if (!autorizadoSessao) {
          return res.status(403).json({
            configurado: true,
            sucesso: false,
            erro: 'Sem permissão para gravar pedido desta loja.',
          });
        }
        const { _docId, _updateTime, ...restoPedido } = pedidoCompleto;
        const payloadLimpo = {
          ...restoPedido,
          id: pedidoId,
          lojaId: lojaPedido,
          status,
          ...(motivoCancelamento ? { motivoCancelamento } : {}),
          ...(motoboyTokenValido ? { motoboyToken: motoboyTokenValido } : {}),
          ...(motoboyTokenExpiraEm ? { motoboyTokenExpiraEm } : {}),
          ...(entregadorNome ? { entregadorNome } : {}),
          ...(typeof pagamentoConfirmado === 'boolean' ? { pagamentoConfirmado } : {}),
          ...(dataFinalizacao ? { dataFinalizacao } : {}),
          ...(horaFinalizacao ? { horaFinalizacao } : {}),
          ...(entregueEmTimestamp ? { entregueEmTimestamp } : {}),
        };
        await gravarDocFirestoreAdmin(projectId, accessToken, docPath, payloadLimpo);
      } else {
        return res.status(404).json({ configurado: true, sucesso: false, erro: 'Pedido não encontrado.' });
      }

      return res.status(200).json({ configurado: true, sucesso: true, status });
    }

    if (acao === 'buscar_pedido') {
      const pedidoId = String(body.pedidoId || '')
        .trim()
        .replace(/[\/\\]/g, '_')
        .replace(/[\s\t\n#?\[\]]/g, '_');
      const numeroPedido = String(body.numeroPedido || '').trim();
      const motoboyToken = String(body.motoboyToken || '').trim();
      const lojaRef = String(body.lojaRef || '').trim().toLowerCase();
      if (!numeroPedido) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Informe o número do pedido.',
        });
      }

      let lojaIdResolvida = '';
      if (lojaRef) {
        const lojaDocResolvida = await resolverDocumentoLojaPorSlugOuId({
          slugOuId: lojaRef,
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
            listarColecaoFirestoreAdmin(projectId, accessToken, 'supermercados', 200).catch(
              () => []
            ),
        });
        if (lojaDocResolvida) {
          lojaIdResolvida = String(lojaDocResolvida.id || lojaRef);
        }
      }

      let encontrados = [];
      if (pedidoId) {
        const docDireto = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `pedidos_delivery/${encodeURIComponent(pedidoId)}`
        ).catch(() => null);
        if (docDireto) encontrados.push(docDireto);
      }
      if (!encontrados.length && motoboyToken) {
        encontrados = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'motoboyToken',
          motoboyToken,
          5
        );
      }
      // Busca escopada pela loja: evita que pedidos de mesmo número (0001, 0002...) de outras lojas
      // ocupem o limite da consulta e escondam o pedido correto da loja do link
      const lojaIdsEscopo = Array.from(
        new Set([lojaIdResolvida, lojaRef].map((v) => String(v || '').trim()).filter(Boolean))
      );
      if (!encontrados.length && lojaIdsEscopo.length) {
        const valoresNumero = [];
        if (/^\d+$/.test(numeroPedido)) {
          valoresNumero.push(Number(numeroPedido));
          valoresNumero.push(String(Number(numeroPedido)).padStart(4, '0'));
        }
        valoresNumero.push(numeroPedido);
        for (const lojaIdEscopo of lojaIdsEscopo) {
          for (const valorNum of valoresNumero) {
            const achados = await consultarPedidosPorLojaENumeroAdmin(
              projectId,
              accessToken,
              lojaIdEscopo,
              valorNum,
              25
            ).catch(() => []);
            if (achados.length) {
              encontrados = achados;
              break;
            }
          }
          if (encontrados.length) break;
        }
      }
      if (!encontrados.length && /^\d+$/.test(numeroPedido)) {
        encontrados = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'numeroPedido',
          Number(numeroPedido),
          25
        );
        if (!encontrados.length) {
          const formatado4 = String(Number(numeroPedido)).padStart(4, '0');
          encontrados = await consultarColecaoPorCampoAdmin(
            projectId,
            accessToken,
            'pedidos_delivery',
            'numeroPedido',
            formatado4,
            25
          );
        }
      }
      if (!encontrados.length) {
        encontrados = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'numeroPedido',
          numeroPedido,
          25
        );
      }

      if (lojaIdResolvida) {
        encontrados = encontrados.filter((p) => String(p?.lojaId || '') === lojaIdResolvida);
      } else if (lojaRef) {
        encontrados = encontrados.filter(
          (p) => String(p?.lojaId || '').toLowerCase() === lojaRef
        );
      }

      encontrados.sort((a, b) => Number(b?.timestamp || 0) - Number(a?.timestamp || 0));

      // Proteção de isolamento entre lojas: se duas lojas diferentes tiverem entregas ativas com o mesmo número e nenhum discriminador foi informado, bloqueia ambiguidade
      if (!pedidoId && !motoboyToken && !lojaRef) {
        const agoraAmb = Date.now();
        const lojasAtivasComMesmoNumero = new Set(
          encontrados
            .filter(
              (p) =>
                mesmoNumeroPedidoApi(p.numeroPedido, numeroPedido) &&
                Boolean(p.motoboyToken) &&
                p.status !== 'cancelado' &&
                p.status !== 'entregue' &&
                (!p.motoboyTokenExpiraEm || Number(p.motoboyTokenExpiraEm) > agoraAmb)
            )
            .map((p) => String(p.lojaId || ''))
            .filter(Boolean)
        );
        if (lojasAtivasComMesmoNumero.size > 1) {
          return res.status(409).json({
            configurado: true,
            sucesso: false,
            erro: 'Solicite novamente o link atualizado de entrega ao estabelecimento.',
          });
        }
      }

      const pedido =
        (motoboyToken
          ? encontrados.find(
              (p) =>
                mesmoNumeroPedidoApi(p.numeroPedido, numeroPedido) &&
                compararTempoConstante(motoboyToken, String(p.motoboyToken || ''))
            )
          : encontrados.find(
              (p) =>
                mesmoNumeroPedidoApi(p.numeroPedido, numeroPedido) &&
                Boolean(p.motoboyToken) &&
                p.status !== 'cancelado' &&
                (!p.motoboyTokenExpiraEm || Number(p.motoboyTokenExpiraEm) > Date.now())
            ) ||
            encontrados.find(
              (p) => mesmoNumeroPedidoApi(p.numeroPedido, numeroPedido) && Boolean(p.motoboyToken)
            )) ||
        encontrados.find((p) => mesmoNumeroPedidoApi(p.numeroPedido, numeroPedido)) ||
        encontrados[0] ||
        null;
      if (
        !pedido ||
        !mesmoNumeroPedidoApi(pedido.numeroPedido, numeroPedido) ||
        !pedido.motoboyToken ||
        (motoboyToken && !compararTempoConstante(motoboyToken, String(pedido.motoboyToken || '')))
      ) {
        return res.status(404).json({
          configurado: true,
          sucesso: false,
          erro: 'Link de entrega não encontrado.',
        });
      }

      if (pedido.status === 'cancelado') {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          cancelado: true,
          erro: 'Este pedido foi cancelado pelo estabelecimento. Não realize a entrega.',
        });
      }

      if (pedido.motoboyTokenExpiraEm && Date.now() > Number(pedido.motoboyTokenExpiraEm)) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          expirado: true,
          erro: 'Este link de entrega expirou.',
        });
      }

      if (
        pedido.status === 'entregue' &&
        pedido.entregueEmTimestamp &&
        Date.now() - Number(pedido.entregueEmTimestamp) > LGPD_EXPIRACAO_MS
      ) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          expirado: true,
          erro: 'Link desativado por privacidade após a entrega.',
        });
      }

      let loja = null;
      if (pedido.lojaId) {
        try {
          const lojaDoc = await lerDocFirestoreAdmin(
            projectId,
            accessToken,
            `supermercados/${encodeURIComponent(String(pedido.lojaId))}`
          );
          if (lojaDoc) {
            loja = {
              id: String(lojaDoc.id || pedido.lojaId),
              nome: String(lojaDoc.nome || 'Supermercado'),
              telefone: lojaDoc.telefone || '',
              endereco: lojaDoc.endereco || '',
              cidade: lojaDoc.cidade || '',
            };
          }
        } catch {}
      }

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        pedido: sanitizarPedidoParaMotoboy(pedido),
        loja,
      });
    }

    if (acao === 'confirmar_pin') {
      const pedidoId = String(body.pedidoId || '').trim();
      const numeroPedido = String(body.numeroPedido || '').trim();
      const motoboyToken = String(body.motoboyToken || '').trim();
      const pinDigitado = String(body.pin || '').trim();

      if ((!pedidoId && !numeroPedido) || !motoboyToken || !pinDigitado) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Informe os dados da entrega e o PIN.',
        });
      }

      let pedido = null;
      if (pedidoId) {
        pedido = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `pedidos_delivery/${encodeURIComponent(pedidoId)}`
        );
      }
      if (!pedido) {
        const lista = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'motoboyToken',
          motoboyToken
        );
        pedido = lista[0] || null;
      }

      if (
        !pedido ||
        !pedido.motoboyToken ||
        !compararTempoConstante(motoboyToken, String(pedido.motoboyToken)) ||
        (numeroPedido && !mesmoNumeroPedidoApi(pedido.numeroPedido, numeroPedido))
      ) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Token de entrega inválido.',
        });
      }

      if (pedido.status === 'cancelado') {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          cancelado: true,
          erro: 'Este pedido foi cancelado pelo estabelecimento. Não realize a entrega.',
        });
      }

      if (pedido.motoboyTokenExpiraEm && Date.now() > Number(pedido.motoboyTokenExpiraEm)) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Link de entrega expirado.',
        });
      }

      if (pedido.status === 'cancelado') {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          cancelado: true,
          erro: 'Este pedido foi cancelado pela loja e não pode ser entregue.',
        });
      }

      if (pedido.status === 'pendente') {
        return res.status(409).json({
          configurado: true,
          sucesso: false,
          erro: 'Este pedido ainda está aguardando aceite da loja.',
        });
      }

      if (pedido.status === 'entregue') {
        if (
          pedido.entregueEmTimestamp &&
          Date.now() - Number(pedido.entregueEmTimestamp) > LGPD_EXPIRACAO_MS
        ) {
          return res.status(403).json({
            configurado: true,
            sucesso: false,
            expirado: true,
            erro: 'Link desativado por privacidade após a entrega.',
          });
        }
        return res.status(200).json({
          configurado: true,
          sucesso: true,
          jaEntregue: true,
        });
      }

      const tentativasAtuais = Number(pedido.tentativasPinEntrega || 0);
      if (pedido.pinBloqueado || tentativasAtuais >= MAX_TENTATIVAS_PIN) {
        return res.status(429).json({
          configurado: true,
          sucesso: false,
          bloqueado: true,
          erro: 'PIN bloqueado após 5 tentativas incorretas. Solicite confirmação à loja.',
        });
      }

      const pedidoDocId = String(pedido._docId || pedido.id || pedidoId);
      const pinCorreto = String(pedido.codigoEntregaPin || '').trim();
      if (!pinCorreto || !compararTempoConstante(pinDigitado, pinCorreto)) {
        const novasTentativas = tentativasAtuais + 1;
        const pinBloqueado = novasTentativas >= MAX_TENTATIVAS_PIN;
        await gravarDocFirestoreAdmin(
          projectId,
          accessToken,
          `pedidos_delivery/${encodeURIComponent(pedidoDocId)}`,
          {
            tentativasPinEntrega: novasTentativas,
            pinBloqueado,
          }
        );

        return res.status(pinBloqueado ? 429 : 401).json({
          configurado: true,
          sucesso: false,
          bloqueado: pinBloqueado,
          tentativasPinEntrega: novasTentativas,
          erro: pinBloqueado
            ? 'Limite de 5 tentativas excedido. PIN bloqueado — entre em contato com a loja.'
            : `PIN incorreto (${novasTentativas}/${MAX_TENTATIVAS_PIN}). Peça o código correto ao cliente.`,
        });
      }

      const agoraTs = Date.now();
      const { dataFinalizacao, horaFinalizacao } = formatarDataHoraBrasil(agoraTs);
      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        `pedidos_delivery/${encodeURIComponent(pedidoDocId)}`,
        {
          status: 'entregue',
          dataFinalizacao,
          horaFinalizacao,
          entregueEmTimestamp: agoraTs,
        }
      );

      const pedidoAtualizado = {
        ...pedido,
        status: 'entregue',
        dataFinalizacao,
        horaFinalizacao,
        entregueEmTimestamp: agoraTs,
      };

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        pedido: sanitizarPedidoParaMotoboy(pedidoAtualizado),
      });
    }

    if (acao === 'chegou_endereco') {
      const pedidoId = String(body.pedidoId || '').trim();
      const numeroPedido = String(body.numeroPedido || '').trim();
      const motoboyToken = String(body.motoboyToken || '').trim();

      if ((!pedidoId && !numeroPedido) || !motoboyToken) {
        return res.status(400).json({
          configurado: true,
          sucesso: false,
          erro: 'Informe os dados do pedido e o token.',
        });
      }

      let pedido = null;
      if (pedidoId) {
        pedido = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `pedidos_delivery/${encodeURIComponent(pedidoId)}`
        );
      }
      if (!pedido) {
        const lista = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'pedidos_delivery',
          'motoboyToken',
          motoboyToken
        );
        pedido = lista[0] || null;
      }

      if (
        !pedido ||
        !pedido.motoboyToken ||
        !compararTempoConstante(motoboyToken, String(pedido.motoboyToken)) ||
        (numeroPedido && !mesmoNumeroPedidoApi(pedido.numeroPedido, numeroPedido))
      ) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          erro: 'Token de entrega inválido.',
        });
      }

      if (pedido.status === 'cancelado') {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          cancelado: true,
          erro: 'Este pedido foi cancelado pelo estabelecimento.',
        });
      }

      if (pedido.motoboyTokenExpiraEm && Date.now() > Number(pedido.motoboyTokenExpiraEm)) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          expirado: true,
          erro: 'Token de entrega expirado.',
        });
      }

      if (
        pedido.status === 'entregue' &&
        pedido.entregueEmTimestamp &&
        Date.now() - Number(pedido.entregueEmTimestamp) > LGPD_EXPIRACAO_MS
      ) {
        return res.status(403).json({
          configurado: true,
          sucesso: false,
          expirado: true,
          erro: 'Link desativado por privacidade após a entrega.',
        });
      }

      const pedidoDocId = String(pedido._docId || pedido.id || pedidoId);
      const agoraTs = Date.now();
      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        `pedidos_delivery/${encodeURIComponent(pedidoDocId)}`,
        {
          chegouAoEndereco: true,
          chegouAoEnderecoTimestamp: agoraTs,
        }
      );

      return res.status(200).json({
        configurado: true,
        sucesso: true,
        chegouAoEnderecoTimestamp: agoraTs,
      });
    }

    return res.status(400).json({
      configurado: true,
      sucesso: false,
      erro: 'Ação não reconhecida.',
    });
  } catch (err) {
    return res.status(500).json({
      configurado: true,
      sucesso: false,
      erro: err?.message || 'Erro interno no serviço de entrega.',
    });
  }
}
