// Vercel Serverless Function / Express Handler: /api/auth
// - Emite Firebase Custom Token (JWT RS256) com Custom Claims (role, lojaId, operadorId, sessaoId, is_master)
// - Valida tokens de painel (adm_, cx_, gar_, coz_) e link Master no servidor com cookies HttpOnly assinados
// - Valida credenciais de loja e operadores/caixas no servidor com PBKDF2-SHA256 (210k iterações + pepper)
// - Controla lockout de tentativas (5 falhas / 15 min) no Firestore via Service Account

import crypto from 'node:crypto';
import { parseServiceAccountEnv } from './_serviceAccount.js';
import { verificarFirebaseIdTokenBearer } from './_authGuard.js';
import {
  isDocumentoLojaValido,
  lojaCorrespondeSlug,
  normalizarSlugLojaServer,
  resolverDocumentoLojaPorSlugOuId,
} from './_lojaLookup.js';
import {
  MAX_TENTATIVAS_LOCKOUT,
  BLOQUEIO_MS,
  CHAVE_REVOGACAO_GLOBAL,
  sanitizarChaveLockout,
  chaveRevogacaoLoja,
  isChaveMarcadorRevogacao,
  extrairContextoChaveLockout,
  normalizarEstadoLockout,
  escolherEstadoLockout,
} from './_lockoutUtils.js';

const RATE_JANELA_MS = 60 * 1000;
const RATE_MAX = 25;
const RATE_STATUS_MAX = 90;
const PBKDF2_ITERACOES = 210000;
const SENHAS_PADRAO_FRACAS = new Set([
  '123',
  '1234',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  'mudar@123',
  'mudar123',
  'senha123',
  'senha@123',
  'admin123',
  'qwerty123',
  'abc12345',
]);
const tentativasIp = new Map();
const tentativasStatusIp = new Map();
const lockoutMemoria = new Map();
const revogacoesMemoria = new Map();

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
    .split(',')[0]
    .trim();
}

async function obterContextoFirestoreOpcional() {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSa) return null;
  try {
    const serviceAccount = parseServiceAccountEnv(rawSa);
    const accessToken = await obterAccessTokenAdmin(serviceAccount);
    return { projectId: serviceAccount.project_id, accessToken };
  } catch (err) {
    console.warn('[api/auth] Lockout Firestore opcional indisponível:', err?.message || err);
    return null;
  }
}

async function lerLockoutCombinado(lockoutKey, firestoreCtx = null) {
  const agora = Date.now();
  const { safeLojaId } = extrairContextoChaveLockout(lockoutKey);
  const chaveRevLoja = safeLojaId ? chaveRevogacaoLoja(safeLojaId) : null;

  let revogadoEm = Math.max(
    Number(revogacoesMemoria.get(CHAVE_REVOGACAO_GLOBAL) || 0),
    chaveRevLoja ? Number(revogacoesMemoria.get(chaveRevLoja) || 0) : 0
  );

  const memEstado = normalizarEstadoLockout(lockoutMemoria.get(lockoutKey), agora);
  let fsEstado = null;
  if (firestoreCtx) {
    try {
      const [docLock, docRevGlobal, docRevLoja] = await Promise.all([
        lerDocFirestoreAdmin(
          firestoreCtx.projectId,
          firestoreCtx.accessToken,
          `controle_login/${lockoutKey}`
        ).catch(() => null),
        lerDocFirestoreAdmin(
          firestoreCtx.projectId,
          firestoreCtx.accessToken,
          `controle_login/${CHAVE_REVOGACAO_GLOBAL}`
        ).catch(() => null),
        chaveRevLoja
          ? lerDocFirestoreAdmin(
              firestoreCtx.projectId,
              firestoreCtx.accessToken,
              `controle_login/${chaveRevLoja}`
            ).catch(() => null)
          : Promise.resolve(null),
      ]);

      const revGlobalFs = Number(docRevGlobal?.revogadoEm || 0);
      if (revGlobalFs > Number(revogacoesMemoria.get(CHAVE_REVOGACAO_GLOBAL) || 0)) {
        revogacoesMemoria.set(CHAVE_REVOGACAO_GLOBAL, revGlobalFs);
      }
      const revLojaFs = Number(docRevLoja?.revogadoEm || 0);
      if (chaveRevLoja && revLojaFs > Number(revogacoesMemoria.get(chaveRevLoja) || 0)) {
        revogacoesMemoria.set(chaveRevLoja, revLojaFs);
      }
      revogadoEm = Math.max(revogadoEm, revGlobalFs, revLojaFs);

      if (docLock) {
        fsEstado = normalizarEstadoLockout(docLock, agora);
      }
    } catch (err) {
      console.warn('[api/auth] Falha ao ler lockout no Firestore:', err?.message || err);
    }
  }
  const combinado = escolherEstadoLockout(memEstado, fsEstado, agora, revogadoEm);
  if (combinado.tentativas > 0 || combinado.bloqueadoAte > 0) {
    lockoutMemoria.set(lockoutKey, combinado);
  } else {
    lockoutMemoria.delete(lockoutKey);
  }
  return combinado;
}

async function registrarFalhaLockout(lockoutKey, estadoAtual, firestoreCtx = null) {
  const revBase = Number(estadoAtual?.revogadoEm || 0);
  const agora = Math.max(Date.now(), revBase + 1);
  const base = normalizarEstadoLockout(estadoAtual, agora);
  const novasTentativas = base.tentativas + 1;
  const bloqueadoAte =
    novasTentativas >= MAX_TENTATIVAS_LOCKOUT ? agora + BLOQUEIO_MS : 0;
  const novoEstado = {
    tentativas: novasTentativas,
    bloqueadoAte,
    atualizadoEm: agora,
    revogadoEm: revBase,
  };
  lockoutMemoria.set(lockoutKey, novoEstado);
  if (firestoreCtx) {
    try {
      await gravarDocFirestoreAdmin(
        firestoreCtx.projectId,
        firestoreCtx.accessToken,
        `controle_login/${lockoutKey}`,
        novoEstado
      );
    } catch (err) {
      console.warn('[api/auth] Falha ao gravar lockout no Firestore:', err?.message || err);
    }
  }
  const segundosRestantes =
    bloqueadoAte > agora ? Math.max(1, Math.ceil((bloqueadoAte - agora) / 1000)) : 0;
  return {
    tentativas: novasTentativas,
    bloqueadoAte,
    bloqueado: bloqueadoAte > 0,
    segundosRestantes,
  };
}

async function limparLockoutCombinado(lockoutKey, firestoreCtx = null, agoraOverride = null) {
  const agora = Number(agoraOverride || Date.now());
  lockoutMemoria.delete(lockoutKey);
  if (firestoreCtx) {
    try {
      await gravarDocFirestoreAdmin(
        firestoreCtx.projectId,
        firestoreCtx.accessToken,
        `controle_login/${lockoutKey}`,
        {
          tentativas: 0,
          bloqueadoAte: 0,
          atualizadoEm: agora,
          revogadoEm: agora,
        }
      );
    } catch (err) {
      console.warn('[api/auth] Falha ao limpar lockout no Firestore:', err?.message || err);
    }
  }
}

function checarRateLimitBucket(req, mapa, limiteMax) {
  const ip = getClientIp(req);
  const agora = Date.now();
  const reg = mapa.get(ip) || { count: 0, resetEm: agora + RATE_JANELA_MS };
  if (agora > reg.resetEm) {
    reg.count = 0;
    reg.resetEm = agora + RATE_JANELA_MS;
  }
  reg.count += 1;
  mapa.set(ip, reg);
  if (mapa.size > 500) {
    for (const [k, v] of mapa.entries()) {
      if (agora > v.resetEm) mapa.delete(k);
    }
  }
  const segundosRestantes = Math.max(1, Math.ceil((reg.resetEm - agora) / 1000));
  return {
    permitido: reg.count <= limiteMax,
    segundosRestantes,
  };
}

function checarRateLimit(req) {
  return checarRateLimitBucket(req, tentativasIp, RATE_MAX);
}

function checarRateLimitStatus(req) {
  return checarRateLimitBucket(req, tentativasStatusIp, RATE_STATUS_MAX);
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

function derivarPbkdf2(senha, saltHex, pepper) {
  return crypto
    .pbkdf2Sync(`${senha}${pepper}`, Buffer.from(saltHex, 'utf8'), PBKDF2_ITERACOES, 32, 'sha256')
    .toString('hex');
}

function sha256Legado(senha, salt) {
  return crypto.createHash('sha256').update(`${salt}:${senha}`).digest('hex');
}

function criarCustomTokenFirebase(serviceAccount, uid, claims = {}) {
  const agora = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: agora,
    exp: agora + 3600,
    uid: String(uid).slice(0, 128),
    claims,
  };

  const segmentoHeader = base64Url(JSON.stringify(header));
  const segmentoPayload = base64Url(JSON.stringify(payload));
  const assinaturaBase = `${segmentoHeader}.${segmentoPayload}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(assinaturaBase);
  signer.end();
  const assinatura = signer
    .sign(serviceAccount.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${assinaturaBase}.${assinatura}`;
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
    return { mapValue: { fields: converterParaFirestoreFields(v) } };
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
  const keys = Object.keys(payloadObj).filter((k) => payloadObj[k] !== undefined);
  const masks = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}?${masks}`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: converterParaFirestoreFields(payloadObj) }),
  });
  if (!resp.ok) throw new Error(`Firestore PATCH ${resp.status}`);
}

async function excluirDocFirestoreAdmin(projectId, accessToken, caminho) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}`;
  const resp = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 404) return;
  if (!resp.ok) throw new Error(`Firestore DELETE ${resp.status}`);
}

function normalizarLojasPermitidas(lista) {
  if (!Array.isArray(lista)) return [];
  const vistas = new Set();
  const out = [];
  for (const item of lista) {
    const limpo = String(item || '').trim().slice(0, 128);
    if (!limpo || vistas.has(limpo)) continue;
    vistas.add(limpo);
    out.push(limpo);
    if (out.length >= 50) break;
  }
  return out;
}

function sanitizarGestorRedeParaMaster(docObj) {
  if (!docObj) return null;
  return {
    id: String(docObj.id || docObj._docId || ''),
    nome: String(docObj.nome || '').slice(0, 120),
    usuario: String(docObj.usuario || '').slice(0, 80),
    lojasPermitidas: normalizarLojasPermitidas(docObj.lojasPermitidas),
    tokenAcesso: String(docObj.tokenAcesso || ''),
    ativo: docObj.ativo !== false,
    criadoEm: String(docObj.criadoEm || ''),
    atualizadoEm: String(docObj.atualizadoEm || ''),
  };
}

async function buscarLojasSanitizadasPermitidas(projectId, accessToken, lojasPermitidas) {
  const ids = normalizarLojasPermitidas(lojasPermitidas);
  const resultados = await Promise.all(
    ids.map(async (lojaId) => {
      try {
        const doc = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `supermercados/${encodeURIComponent(lojaId)}`
        );
        return doc ? sanitizarLojaParaPainel(doc) : null;
      } catch {
        return null;
      }
    })
  );
  return resultados.filter(Boolean);
}

const TEMA_LOGIN_PADRAO_SERVIDOR = {
  ativo: true,
  tituloCampanha: 'Dezembro Vermelho & Laranja',
  imagemUrl: '/login-campanha-padrao.jpg',
  corGradienteInicio: '#6e0d1d',
  corGradienteFim: '#d95b16',
  corBotao: '#f59e0b',
  corFundoPagina: '#23060c',
  estiloExibicao: 'fundo_cheio',
  posicaoCard: 'centro',
};

let temaLoginCache = { valor: null, expMs: 0 };
const TEMA_LOGIN_CHUNK_TAM = 700000;
const TEMA_LOGIN_MAX_CHUNKS = 6;
const TEMA_LOGIN_CACHE_MS = 300000;

function validarHexCorServidor(cor, fallback) {
  const s = String(cor || '').trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(s) ? s : fallback;
}

function sanitizarImagemTemaLogin(val) {
  if (val === undefined || val === null) return { ok: true, valor: TEMA_LOGIN_PADRAO_SERVIDOR.imagemUrl };
  if (typeof val !== 'string') return { ok: false, erro: 'URL de imagem inválida.' };
  const s = val.trim();
  if (!s) return { ok: true, valor: '' };
  if (s.startsWith('/')) {
    if (s.startsWith('//') || s.includes('..') || s.length > 512) {
      return { ok: false, erro: 'Caminho relativo de imagem inválido.' };
    }
    return { ok: true, valor: s };
  }
  if (/^https:\/\//i.test(s)) {
    if (s.length > 2048) {
      return { ok: false, erro: 'URL de imagem muito longa.' };
    }
    return { ok: true, valor: s };
  }
  if (/^data:image\/(jpeg|jpg|png|webp|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
    if (s.length > 4000000) {
      return { ok: false, erro: 'Imagem muito grande (máximo ~3 MB em qualidade original).' };
    }
    return { ok: true, valor: s };
  }
  return {
    ok: false,
    erro: 'Formato de imagem não permitido. Utilize JPG, PNG, WebP, AVIF ou link HTTPS seguro.',
  };
}

function sanitizarTemaLoginServidor(raw, fallbackPadrao = TEMA_LOGIN_PADRAO_SERVIDOR) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const imgCheck =
    obj.imagemUrl === undefined
      ? { ok: true, valor: fallbackPadrao.imagemUrl }
      : sanitizarImagemTemaLogin(obj.imagemUrl);
  const imagemFinal = imgCheck.ok ? imgCheck.valor : fallbackPadrao.imagemUrl;
  return {
    ativo: typeof obj.ativo === 'boolean' ? obj.ativo : fallbackPadrao.ativo,
    tituloCampanha: String(obj.tituloCampanha ?? fallbackPadrao.tituloCampanha)
      .trim()
      .slice(0, 120),
    imagemUrl: imagemFinal,
    corGradienteInicio: validarHexCorServidor(
      obj.corGradienteInicio,
      fallbackPadrao.corGradienteInicio
    ),
    corGradienteFim: validarHexCorServidor(obj.corGradienteFim, fallbackPadrao.corGradienteFim),
    corBotao: validarHexCorServidor(obj.corBotao, fallbackPadrao.corBotao),
    corFundoPagina: validarHexCorServidor(obj.corFundoPagina, fallbackPadrao.corFundoPagina),
    estiloExibicao: obj.estiloExibicao === 'lado_a_lado' ? 'lado_a_lado' : 'fundo_cheio',
    posicaoCard:
      obj.posicaoCard === 'esquerda' || obj.posicaoCard === 'direita'
        ? obj.posicaoCard
        : 'centro',
    ...(obj.atualizadoEm ? { atualizadoEm: String(obj.atualizadoEm) } : {}),
  };
}

function descreverDispositivoServidor(req, body) {
  const informado = String(body?.dispositivoInfo || '').trim();
  if (informado) return informado.slice(0, 200);
  const ua = String(req?.headers?.['user-agent'] || '');
  let os = 'Dispositivo';
  if (/android/i.test(ua)) os = '📱 Celular/Tablet Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = '🍎 iPhone/iPad Apple';
  else if (/windows/i.test(ua)) os = '💻 Computador Windows';
  else if (/macintosh|mac os x/i.test(ua)) os = '🖥️ Computador Mac';
  else if (/linux/i.test(ua)) os = '🐧 Computador Linux';

  let browser = '';
  if (/chrome|crios/i.test(ua) && !/edge|edg|opr\//i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/edge|edg/i.test(ua)) browser = 'Edge';
  else if (/opera|opr\//i.test(ua)) browser = 'Opera';

  return browser ? `${os} (${browser})` : os || 'Navegador';
}

async function registrarSessaoAtivaAdmin(projectId, accessToken, params) {
  const userKey = String(params?.userKey || '').trim();
  const sessaoToken = String(params?.sessaoToken || '').trim();
  if (!projectId || !accessToken || !userKey || !sessaoToken) return false;
  const agoraIso = new Date().toISOString();
  const payload = {
    userKey,
    sessaoToken,
    tipo: String(params.tipo || 'admin_loja'),
    usuarioNome: String(params.usuarioNome || 'Administrador').slice(0, 150),
    lojaId: String(params.lojaId || '').slice(0, 128),
    lojaNome: String(params.lojaNome || '').slice(0, 200),
    operadorId: String(params.operadorId || '').slice(0, 128),
    cargo: String(params.cargo || 'Admin da Loja').slice(0, 80),
    dataLogin: agoraIso,
    ultimaAtividade: agoraIso,
    dispositivoInfo: String(params.dispositivoInfo || 'Navegador').slice(0, 200),
    revogada: false,
    motivoInvalidacao: '',
  };
  try {
    await gravarDocFirestoreAdmin(
      projectId,
      accessToken,
      `sessoes_ativas/${encodeURIComponent(userKey)}`,
      payload
    );
    return true;
  } catch (err) {
    console.warn('[api/auth] Aviso ao gravar sessoes_ativas no servidor:', err?.message || err);
    return false;
  }
}

async function consultarColecaoPorCampoAdmin(projectId, accessToken, colecao, campo, valor) {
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
            value: { stringValue: String(valor) },
          },
        },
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

async function localizarLojaFirestoreAdmin(projectId, accessToken, slugOuId, opcoes = {}) {
  return resolverDocumentoLojaPorSlugOuId({
    slugOuId,
    lerDocPorId: (id) =>
      lerDocFirestoreAdmin(projectId, accessToken, `supermercados/${encodeURIComponent(id)}`),
    buscarPorSlug: (slug) =>
      consultarColecaoPorCampoAdmin(projectId, accessToken, 'supermercados', 'slug', slug),
    listarTodas: () => listarColecaoFirestoreAdmin(projectId, accessToken, 'supermercados', 200),
    exigirTokenPainel: Boolean(opcoes?.exigirTokenPainel),
  });
}

function sanitizarLojaParaPainel(lojaDoc) {
  if (!lojaDoc) return null;
  const id = String(lojaDoc.id || lojaDoc._docId || '');
  return {
    id,
    nome: String(lojaDoc.nome || 'Supermercado'),
    slug: String(
      lojaDoc.nome && String(lojaDoc.nome).trim()
        ? normalizarSlugLojaServer(lojaDoc.nome)
        : lojaDoc.slug || normalizarSlugLojaServer(id)
    ),
    cnpj: String(lojaDoc.cnpj || ''),
    senha: '',
    senhaAdmin: '',
    status: lojaDoc.status === 'bloqueado' ? 'bloqueado' : 'ativo',
    motivoBloqueio: String(lojaDoc.motivoBloqueio || ''),
    senha_revogada: Boolean(lojaDoc.senha_revogada),
    limiteCaixas: lojaDoc.limiteCaixas,
    limiteSupervisores: lojaDoc.limiteSupervisores,
    permissoesLoja: lojaDoc.permissoesLoja,
    endereco: lojaDoc.endereco,
    cidade: lojaDoc.cidade,
    telefone: lojaDoc.telefone,
    taxa_entrega: lojaDoc.taxa_entrega,
    tempo_estimado_entrega: lojaDoc.tempo_estimado_entrega,
    segmentoLoja: lojaDoc.segmentoLoja,
    marca: lojaDoc.marca,
    logo_url: lojaDoc.logo_url,
    permitirVendaSemEstoque: lojaDoc.permitirVendaSemEstoque,
    botoesOcultosPdv: lojaDoc.botoesOcultosPdv,
  };
}

function sanitizarOperadorParaCliente(opDoc) {
  if (!opDoc) return null;
  return {
    id: String(opDoc.id || opDoc._docId || ''),
    lojaId: String(opDoc.lojaId || ''),
    nome: String(opDoc.nome || 'Operador'),
    cargo: String(opDoc.cargo || 'Operador de Caixa'),
    cpfOuUsuario: String(opDoc.cpfOuUsuario || ''),
    pinSenha: '',
    permissoes: opDoc.permissoes || {},
    ativo: opDoc.ativo !== false,
    dataCadastro: opDoc.dataCadastro,
  };
}

function verificarSenhaDocumento(docObj, senhaDigitada, pepper, senhaLegadaTexto = '') {
  if (!docObj || typeof senhaDigitada !== 'string' || !senhaDigitada) {
    return { ok: false, precisaMigrarPbkdf2: false };
  }

  const saltPbkdf2Atual = docObj.senhaSaltPbkdf2 || docObj.senhaSalt;
  const pbkdf2AtualValido =
    docObj.senhaAlgo === 'pbkdf2' &&
    Boolean(docObj.senhaHashPbkdf2) &&
    Boolean(saltPbkdf2Atual) &&
    (!docObj.senhaSalt ||
      !docObj.senhaPbkdf2RefSalt ||
      docObj.senhaSalt === docObj.senhaPbkdf2RefSalt);

  if (pbkdf2AtualValido) {
    const ok = compararTempoConstante(
      derivarPbkdf2(senhaDigitada, saltPbkdf2Atual, pepper),
      String(docObj.senhaHashPbkdf2)
    );
    return { ok, precisaMigrarPbkdf2: false };
  }

  if (docObj.senhaHash && docObj.senhaSalt) {
    const ok = compararTempoConstante(
      sha256Legado(senhaDigitada, docObj.senhaSalt),
      String(docObj.senhaHash)
    );
    return { ok, precisaMigrarPbkdf2: ok };
  }

  if (senhaLegadaTexto && String(senhaLegadaTexto).trim().length > 0) {
    const ok = compararTempoConstante(senhaDigitada, String(senhaLegadaTexto));
    return { ok, precisaMigrarPbkdf2: ok };
  }

  return { ok: false, precisaMigrarPbkdf2: false };
}

function parseCookies(req) {
  const raw = String(req.headers?.cookie || '');
  const out = {};
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  });
  return out;
}

function criarCookieAssinado(payloadObj, secretHmac) {
  const payload = base64Url(JSON.stringify(payloadObj));
  const sig = crypto.createHmac('sha256', secretHmac).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verificarCookieAssinado(cookieVal, secretHmac) {
  if (!cookieVal || typeof cookieVal !== 'string' || !cookieVal.includes('.')) return null;
  const [payload, sig] = cookieVal.split('.');
  if (!payload || !sig) return null;
  const esperado = crypto.createHmac('sha256', secretHmac).update(payload).digest('base64url');
  if (!compararTempoConstante(sig, esperado)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || Number(parsed?.exp || 0) <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const TTL_COOKIE_GATE_MS = 30 * 24 * 60 * 60 * 1000;
const TTL_COOKIE_GATE_SEC = 30 * 24 * 60 * 60;
const TTL_COOKIE_USUARIO_MS = 7 * 24 * 60 * 60 * 1000;
const TTL_COOKIE_USUARIO_SEC = 7 * 24 * 60 * 60;

function criarCookieMasterAssinado(secretHmac) {
  return criarCookieAssinado({ role: 'master', exp: Date.now() + TTL_COOKIE_GATE_MS }, secretHmac);
}

function verificarCookieMasterAssinado(cookieVal, secretHmac) {
  const parsed = verificarCookieAssinado(cookieVal, secretHmac);
  return parsed?.role === 'master';
}

function criarCookieUsuarioAuth(dados, secretHmac) {
  const lojasPermitidas = Array.isArray(dados.lojasPermitidas)
    ? normalizarLojasPermitidas(dados.lojasPermitidas)
    : null;
  return criarCookieAssinado(
    {
      type: 'usuario_auth',
      uid: String(dados.uid || '').slice(0, 128),
      role: String(dados.role || ''),
      is_master: Boolean(dados.is_master),
      lojaId: dados.lojaId ? String(dados.lojaId) : null,
      operadorId: dados.operadorId ? String(dados.operadorId) : null,
      is_gestor_rede: Boolean(dados.is_gestor_rede),
      gestorRedeId: dados.gestorRedeId ? String(dados.gestorRedeId).slice(0, 128) : null,
      gestorRedeNome: dados.gestorRedeNome ? String(dados.gestorRedeNome).slice(0, 120) : null,
      lojasPermitidas,
      exp: Date.now() + TTL_COOKIE_USUARIO_MS,
    },
    secretHmac
  );
}

async function verificarAtorMaster(req, hmacSecret) {
  const cookies = parseCookies(req);
  const sessaoUsuario = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
  const bearer = sessaoUsuario ? null : await verificarFirebaseIdTokenBearer(req);
  const ator = sessaoUsuario || bearer;
  const ok = Boolean(
    ator && (ator.is_master === true || ator.role === 'master' || ator.role === 'dona_app')
  );
  return { ok, ator };
}

function verificarCookieUsuarioAuth(cookieVal, secretHmac) {
  const parsed = verificarCookieAssinado(cookieVal, secretHmac);
  if (!parsed || parsed.type !== 'usuario_auth' || !parsed.uid || !parsed.role) return null;
  return parsed;
}

function definirCookieHttpOnly(req, res, nome, valor, maxAgeSec = TTL_COOKIE_USUARIO_SEC) {
  const isHttps =
    String(req.headers['x-forwarded-proto'] || '').includes('https') ||
    Boolean(process.env.VERCEL);
  const flags = `HttpOnly; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${isHttps ? '; Secure' : ''}`;
  const novoCookie = `${nome}=${encodeURIComponent(valor)}; ${flags}`;
  const existente = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
  if (Array.isArray(existente)) {
    res.setHeader('Set-Cookie', [...existente, novoCookie]);
  } else if (typeof existente === 'string' && existente.length > 0) {
    res.setHeader('Set-Cookie', [existente, novoCookie]);
  } else {
    res.setHeader('Set-Cookie', novoCookie);
  }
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
    return res.status(405).json({
      configurado: true,
      autenticado: false,
      erro: 'Método não permitido. Use POST.',
    });
  }
  const body = req.body || {};
  const acao = String(body.acao || '').trim();
  const rate = acao === 'checar_status_lockout' ? checarRateLimitStatus(req) : checarRateLimit(req);
  if (!rate.permitido) {
    return res.status(429).json({
      configurado: true,
      autenticado: false,
      bloqueado: true,
      segundosRestantes: rate.segundosRestantes,
      erro: 'Muitas tentativas. Aguarde 1 minuto.',
    });
  }

  const masterSecret = String(process.env.MASTER_PORTAL_TOKEN || '').trim();
  const hmacSecret = String(process.env.SENHA_PEPPER || masterSecret || '').trim();
  if (!hmacSecret && acao !== 'logout_sessao' && acao !== 'obter_tema_login') {
    return res.status(500).json({
      configurado: false,
      erro: 'Segredo HMAC do servidor não configurado (SENHA_PEPPER / MASTER_PORTAL_TOKEN).',
    });
  }

  if (acao === 'logout_sessao') {
    definirCookieHttpOnly(req, res, 'em_usuario_auth', '', 0);
    return res.status(200).json({ ok: true });
  }

  if (acao === 'obter_tema_login') {
    const agora = Date.now();
    if (temaLoginCache.valor && agora < temaLoginCache.expMs) {
      return res.status(200).json({
        configurado: true,
        ok: true,
        tema: temaLoginCache.valor,
      });
    }
    try {
      const firestoreCtx = await obterContextoFirestoreOpcional();
      if (!firestoreCtx) {
        return res.status(200).json({
          configurado: true,
          ok: true,
          tema: TEMA_LOGIN_PADRAO_SERVIDOR,
        });
      }
      const docTema = await lerDocFirestoreAdmin(
        firestoreCtx.projectId,
        firestoreCtx.accessToken,
        'config_sistema/tema_login'
      );
      let docTemaMontado = docTema;
      const qtdChunks = Math.min(
        TEMA_LOGIN_MAX_CHUNKS,
        Math.max(0, Number(docTema?.imagemChunks || 0))
      );
      if (docTema && qtdChunks > 0) {
        const partes = await Promise.all(
          Array.from({ length: qtdChunks }, (_, i) =>
            lerDocFirestoreAdmin(
              firestoreCtx.projectId,
              firestoreCtx.accessToken,
              `config_sistema/tema_login_chunk_${i}`
            )
          )
        );
        const imagemCompleta = partes.map((p) => String(p?.dados || '')).join('');
        docTemaMontado = { ...docTema, imagemUrl: imagemCompleta };
      }
      const tema = docTemaMontado
        ? sanitizarTemaLoginServidor(docTemaMontado)
        : TEMA_LOGIN_PADRAO_SERVIDOR;
      temaLoginCache = { valor: tema, expMs: agora + TEMA_LOGIN_CACHE_MS };
      return res.status(200).json({ configurado: true, ok: true, tema });
    } catch {
      return res.status(200).json({
        configurado: true,
        ok: true,
        tema: temaLoginCache.valor || TEMA_LOGIN_PADRAO_SERVIDOR,
      });
    }
  }

  if (acao === 'validar_master_token') {
    const tokenRecebido = String(body.token || '').trim();
    if (!masterSecret || !tokenRecebido || !compararTempoConstante(tokenRecebido, masterSecret)) {
      return res.status(401).json({ validado: false, erro: 'Token master inválido.' });
    }
    const cookieVal = criarCookieMasterAssinado(hmacSecret);
    definirCookieHttpOnly(req, res, 'em_master_sessao', cookieVal, TTL_COOKIE_GATE_SEC);
    return res.status(200).json({ validado: true });
  }

  if (acao === 'checar_sessao_master') {
    const cookies = parseCookies(req);
    const ok = verificarCookieMasterAssinado(cookies.em_master_sessao, hmacSecret);
    if (ok) {
      definirCookieHttpOnly(
        req,
        res,
        'em_master_sessao',
        criarCookieMasterAssinado(hmacSecret),
        TTL_COOKIE_GATE_SEC
      );
    }
    return res.status(ok ? 200 : 401).json({ validado: ok });
  }

  if (acao === 'checar_sessao_usuario') {
    const cookies = parseCookies(req);
    const dados = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
    if (!dados) {
      return res.status(401).json({
        configurado: true,
        autenticado: false,
        erro: 'Sessão não autenticada no servidor.',
      });
    }
    const firestoreCtx = await obterContextoFirestoreOpcional();
    if (firestoreCtx && !dados.is_master) {
      try {
        if (dados.is_gestor_rede && dados.gestorRedeId) {
          const gDoc = await lerDocFirestoreAdmin(
            firestoreCtx.projectId,
            firestoreCtx.accessToken,
            `gestores_rede/${encodeURIComponent(String(dados.gestorRedeId))}`
          );
          if (!gDoc || gDoc.ativo === false) {
            limparCookieHttpOnly(req, res, 'em_usuario_auth');
            return res.status(403).json({
              configurado: true,
              autenticado: false,
              erro: 'Conta de gestor de rede desativada ou removida.',
            });
          }
        } else if (dados.lojaId) {
          const lojaDoc = await lerDocFirestoreAdmin(
            firestoreCtx.projectId,
            firestoreCtx.accessToken,
            `supermercados/${encodeURIComponent(String(dados.lojaId))}`
          );
          if (!lojaDoc || lojaDoc.status === 'bloqueado') {
            limparCookieHttpOnly(req, res, 'em_usuario_auth');
            return res.status(403).json({
              configurado: true,
              autenticado: false,
              erro: 'Estabelecimento bloqueado ou removido.',
            });
          }
          if (!dados.operadorId && lojaDoc.senha_revogada === true) {
            limparCookieHttpOnly(req, res, 'em_usuario_auth');
            return res.status(403).json({
              configurado: true,
              autenticado: false,
              erro: 'Senha administrativa revogada. Faça login novamente.',
            });
          }
          if (dados.operadorId) {
            const opsLoja = await consultarColecaoPorCampoAdmin(
              firestoreCtx.projectId,
              firestoreCtx.accessToken,
              'operadores',
              'lojaId',
              String(dados.lojaId)
            );
            const opDoc = opsLoja.find(
              (o) => String(o.id || o._docId) === String(dados.operadorId)
            );
            if (!opDoc || opDoc.ativo === false) {
              limparCookieHttpOnly(req, res, 'em_usuario_auth');
              return res.status(403).json({
                configurado: true,
                autenticado: false,
                erro: 'Operador desativado ou removido.',
              });
            }
          }
        }
      } catch {
        // Se houver falha transitória no Firestore, não derruba erroneamente sessão HMAC válida
      }
    }
    definirCookieHttpOnly(
      req,
      res,
      'em_usuario_auth',
      criarCookieUsuarioAuth(dados, hmacSecret),
      TTL_COOKIE_USUARIO_SEC
    );
    return res.status(200).json({
      configurado: true,
      autenticado: true,
      uid: String(dados.uid || ''),
      role: String(dados.role || ''),
      is_master: Boolean(dados.is_master),
      lojaId: dados.lojaId ? String(dados.lojaId) : null,
      operadorId: dados.operadorId ? String(dados.operadorId) : null,
      is_gestor_rede: Boolean(dados.is_gestor_rede),
      gestorRedeId: dados.gestorRedeId ? String(dados.gestorRedeId) : null,
      gestorRedeNome: dados.gestorRedeNome ? String(dados.gestorRedeNome) : null,
      lojasPermitidas: Array.isArray(dados.lojasPermitidas) ? dados.lojasPermitidas : null,
    });
  }

  if (acao === 'revogar_lockout') {
    const { ok: isMasterAutorizado } = await verificarAtorMaster(req, hmacSecret);
    if (!isMasterAutorizado) {
      return res.status(403).json({
        configurado: true,
        revogado: false,
        erro: 'Apenas o administrador Master pode revogar bloqueios de login.',
      });
    }

    const lojaId = String(body.lojaId || '').trim();
    const agora = Date.now();
    const firestoreCtx = await obterContextoFirestoreOpcional();
    const chavesLimpas = new Set();

    try {
      if (lojaId) {
        const safeLoja = sanitizarChaveLockout(lojaId);
        const prefixoLoja = `${safeLoja}__`;
        const chaveRev = chaveRevogacaoLoja(lojaId);
        revogacoesMemoria.set(chaveRev, agora);

        for (const k of [...lockoutMemoria.keys()]) {
          if (k.startsWith(prefixoLoja)) {
            lockoutMemoria.delete(k);
            chavesLimpas.add(k);
          }
        }

        if (firestoreCtx) {
          await gravarDocFirestoreAdmin(
            firestoreCtx.projectId,
            firestoreCtx.accessToken,
            `controle_login/${encodeURIComponent(chaveRev)}`,
            { revogadoEm: agora, lojaId, atualizadoEm: agora }
          );
          const docs = await listarColecaoFirestoreAdmin(
            firestoreCtx.projectId,
            firestoreCtx.accessToken,
            'controle_login',
            200
          ).catch(() => []);
          await Promise.all(
            docs
              .filter((d) => {
                const docId = String(d?._docId || d?.id || '');
                return (
                  docId.startsWith(prefixoLoja) &&
                  (Number(d?.tentativas || 0) > 0 || Number(d?.bloqueadoAte || 0) > 0)
                );
              })
              .map(async (d) => {
                const docId = String(d._docId || d.id);
                chavesLimpas.add(docId);
                await limparLockoutCombinado(docId, firestoreCtx, agora);
              })
          );
        }

        return res.status(200).json({
          configurado: true,
          revogado: true,
          escopo: 'loja',
          lojaId,
          revogadoEm: agora,
          registrosLimpos: chavesLimpas.size,
        });
      }

      revogacoesMemoria.set(CHAVE_REVOGACAO_GLOBAL, agora);
      for (const k of [...lockoutMemoria.keys()]) {
        lockoutMemoria.delete(k);
        chavesLimpas.add(k);
      }

      if (firestoreCtx) {
        await gravarDocFirestoreAdmin(
          firestoreCtx.projectId,
          firestoreCtx.accessToken,
          `controle_login/${CHAVE_REVOGACAO_GLOBAL}`,
          { revogadoEm: agora, escopo: 'global', atualizadoEm: agora }
        );
        const docs = await listarColecaoFirestoreAdmin(
          firestoreCtx.projectId,
          firestoreCtx.accessToken,
          'controle_login',
          200
        ).catch(() => []);
        await Promise.all(
          docs
            .filter((d) => {
              const docId = String(d?._docId || d?.id || '');
              return (
                docId &&
                !isChaveMarcadorRevogacao(docId) &&
                (Number(d?.tentativas || 0) > 0 || Number(d?.bloqueadoAte || 0) > 0)
              );
            })
            .map(async (d) => {
              const docId = String(d._docId || d.id);
              chavesLimpas.add(docId);
              await limparLockoutCombinado(docId, firestoreCtx, agora);
            })
        );
      }

      return res.status(200).json({
        configurado: true,
        revogado: true,
        escopo: 'global',
        revogadoEm: agora,
        registrosLimpos: chavesLimpas.size,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        revogado: false,
        erro: err?.message || 'Erro ao revogar bloqueio de login no servidor.',
      });
    }
  }

  if (acao === 'checar_status_lockout') {
    const lojaId = String(body.lojaId || '').trim();
    if (!lojaId) {
      return res.status(400).json({
        configurado: true,
        bloqueado: false,
        erro: 'Informe lojaId.',
      });
    }

    const cookies = parseCookies(req);
    const sessaoPainel = verificarCookieAssinado(cookies.em_painel_sessao, hmacSecret);
    const sessaoUsuario = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
    const isMaster = Boolean(
      sessaoUsuario &&
        (sessaoUsuario.is_master === true ||
          sessaoUsuario.role === 'master' ||
          sessaoUsuario.role === 'dona_app')
    );

    if (!isMaster) {
      if (sessaoPainel?.type === 'painel') {
        if (String(sessaoPainel.lojaId || '') !== lojaId) {
          return res.status(403).json({
            configurado: true,
            autorizado: false,
            erro: 'Sessão não corresponde a esta loja.',
          });
        }
      } else if (sessaoUsuario?.lojaId) {
        if (String(sessaoUsuario.lojaId) !== lojaId) {
          return res.status(403).json({
            configurado: true,
            autorizado: false,
            erro: 'Sessão não corresponde a este painel.',
          });
        }
      } else {
        return res.status(401).json({
          configurado: true,
          autorizado: false,
          erro: 'Sessão de painel ausente ou expirada.',
        });
      }
    }

    const firestoreCtx = await obterContextoFirestoreOpcional();
    const ip = sanitizarChaveLockout(getClientIp(req));
    const safeLoja = sanitizarChaveLockout(lojaId);
    const [estAdmin, estOp] = await Promise.all([
      lerLockoutCombinado(`${safeLoja}__${ip}`, firestoreCtx),
      lerLockoutCombinado(`${safeLoja}__op__${ip}`, firestoreCtx),
    ]);

    const agora = Date.now();
    const segAdmin =
      estAdmin.bloqueadoAte > agora
        ? estAdmin.segundosRestantes || Math.max(1, Math.ceil((estAdmin.bloqueadoAte - agora) / 1000))
        : 0;
    const segOp =
      estOp.bloqueadoAte > agora
        ? estOp.segundosRestantes || Math.max(1, Math.ceil((estOp.bloqueadoAte - agora) / 1000))
        : 0;
    const segundosRestantes = Math.max(segAdmin, segOp);
    const bloqueado = segundosRestantes > 0;
    const tentativas = Math.max(Number(estAdmin.tentativas || 0), Number(estOp.tentativas || 0));
    const revogadoEm = Math.max(Number(estAdmin.revogadoEm || 0), Number(estOp.revogadoEm || 0));

    return res.status(200).json({
      configurado: true,
      bloqueado,
      tentativas,
      segundosRestantes,
      revogadoEm,
    });
  }

  if (acao === 'autenticar_master') {
    const masterUserEnv = String(process.env.MASTER_ADMIN_USER || '').trim().toLowerCase();
    const masterPassEnv = String(process.env.MASTER_ADMIN_PASS || '').trim();
    if (!masterUserEnv || !masterPassEnv) {
      return res.status(503).json({
        configurado: false,
        erro: 'Credenciais Master não configuradas no servidor.',
      });
    }

    const ip = sanitizarChaveLockout(getClientIp(req));
    const lockoutKey = `master__${ip}`;
    const firestoreCtx = await obterContextoFirestoreOpcional();
    const lockEstado = await lerLockoutCombinado(lockoutKey, firestoreCtx);

    if (lockEstado.bloqueadoAte > Date.now()) {
      const seg =
        lockEstado.segundosRestantes ||
        Math.max(1, Math.ceil((lockEstado.bloqueadoAte - Date.now()) / 1000));
      return res.status(429).json({
        configurado: true,
        autenticado: false,
        bloqueado: true,
        tentativas: lockEstado.tentativas,
        segundosRestantes: seg,
        erro: `Acesso bloqueado por segurança. Tente novamente em ${Math.ceil(seg / 60)} min.`,
      });
    }

    const cookies = parseCookies(req);
    if (!verificarCookieMasterAssinado(cookies.em_master_sessao, hmacSecret)) {
      const falha = await registrarFalhaLockout(lockoutKey, lockEstado, firestoreCtx);
      return res.status(falha.bloqueado ? 429 : 401).json({
        configurado: true,
        autenticado: false,
        tentativas: falha.tentativas,
        bloqueado: falha.bloqueado,
        ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
        erro: falha.bloqueado
          ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
          : 'Sessão master inválida.',
      });
    }

    const u = String(body.usuario || '').trim().toLowerCase();
    const s = String(body.senha || '').trim();
    if (!compararTempoConstante(u, masterUserEnv) || !compararTempoConstante(s, masterPassEnv)) {
      const falha = await registrarFalhaLockout(lockoutKey, lockEstado, firestoreCtx);
      return res.status(falha.bloqueado ? 429 : 401).json({
        configurado: true,
        autenticado: false,
        tentativas: falha.tentativas,
        bloqueado: falha.bloqueado,
        ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
        erro: falha.bloqueado
          ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
          : `Usuário ou senha Master inválidos (${falha.tentativas}/${MAX_TENTATIVAS_LOCKOUT}).`,
      });
    }

    await limparLockoutCombinado(lockoutKey, firestoreCtx);

    const sessaoId = crypto.randomUUID();
    let sessaoRegistradaNoServidor = false;
    const uidMaster = `master_${u}`;
    let customToken = null;
    let customTokenErro = '';
    let firebaseProjectId = null;
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      try {
        const sa = parseServiceAccountEnv(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        firebaseProjectId = sa.project_id;
        customToken = criarCustomTokenFirebase(sa, uidMaster, {
          role: 'master',
          is_master: true,
          sessaoId,
        });
        if (firestoreCtx) {
          sessaoRegistradaNoServidor = await registrarSessaoAtivaAdmin(
            firestoreCtx.projectId,
            firestoreCtx.accessToken,
            {
              userKey: 'user_master',
              sessaoToken: sessaoId,
              tipo: 'dona_app',
              usuarioNome: 'Proprietário(a) do App',
              lojaId: '',
              lojaNome: '',
              operadorId: '',
              cargo: 'Dono / Master',
              dispositivoInfo: descreverDispositivoServidor(req, body),
            }
          );
        }
      } catch (err) {
        customTokenErro = String(err?.message || err || 'Erro ao assinar Firebase Custom Token.');
        console.error('[api/auth] Falha ao assinar customToken Master:', customTokenErro);
      }
    } else {
      customTokenErro = 'FIREBASE_SERVICE_ACCOUNT_JSON não configurada no servidor.';
      console.warn('[api/auth] Master autenticado sem FIREBASE_SERVICE_ACCOUNT_JSON para emitir Custom Token.');
    }
    definirCookieHttpOnly(
      req,
      res,
      'em_usuario_auth',
      criarCookieUsuarioAuth(
        {
          uid: uidMaster,
          role: 'master',
          is_master: true,
          lojaId: null,
          operadorId: null,
        },
        hmacSecret
      )
    );
    return res.status(200).json({
      configurado: true,
      autenticado: true,
      customToken,
      sessaoId,
      sessaoRegistradaNoServidor,
      ...(firebaseProjectId ? { firebaseProjectId } : {}),
      ...(customTokenErro ? { customTokenErro } : {}),
    });
  }

  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSa) {
    return res.status(503).json({
      configurado: false,
      erro: 'FIREBASE_SERVICE_ACCOUNT_JSON não configurado no servidor.',
    });
  }

  let serviceAccount;
  try {
    serviceAccount = parseServiceAccountEnv(rawSa);
  } catch (err) {
    const detalhe = String(err?.message || err || 'formato incorreto');
    console.error('[api/auth] FIREBASE_SERVICE_ACCOUNT_JSON inválido:', detalhe);
    return res.status(500).json({
      configurado: true,
      autenticado: false,
      erro: `FIREBASE_SERVICE_ACCOUNT_JSON inválido: ${detalhe}`,
    });
  }

  const pepper = String(process.env.SENHA_PEPPER || 'estoque_mobile_pepper_v1');

  if (acao === 'salvar_tema_login') {
    const { ok: isMasterAutorizado } = await verificarAtorMaster(req, hmacSecret);
    if (!isMasterAutorizado) {
      return res.status(403).json({
        configurado: true,
        ok: false,
        erro: 'Apenas o administrador Master pode alterar o tema da tela de login.',
      });
    }
    const payloadRaw = body.tema && typeof body.tema === 'object' ? body.tema : body;
    const imgCheck = sanitizarImagemTemaLogin(payloadRaw.imagemUrl);
    if (!imgCheck.ok) {
      return res.status(400).json({
        configurado: true,
        ok: false,
        erro: imgCheck.erro,
      });
    }
    const agoraIso = new Date().toISOString();
    const temaFinal = sanitizarTemaLoginServidor({
      ...payloadRaw,
      imagemUrl: imgCheck.valor,
      atualizadoEm: agoraIso,
    });
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      if (temaFinal.imagemUrl.length > TEMA_LOGIN_CHUNK_TAM) {
        const chunks = [];
        for (let i = 0; i < temaFinal.imagemUrl.length; i += TEMA_LOGIN_CHUNK_TAM) {
          chunks.push(temaFinal.imagemUrl.slice(i, i + TEMA_LOGIN_CHUNK_TAM));
        }
        if (chunks.length > TEMA_LOGIN_MAX_CHUNKS) {
          return res.status(400).json({
            configurado: true,
            ok: false,
            erro: 'Imagem excede o limite de armazenamento em alta qualidade.',
          });
        }
        await Promise.all(
          chunks.map((dados, i) =>
            gravarDocFirestoreAdmin(
              projectId,
              accessToken,
              `config_sistema/tema_login_chunk_${i}`,
              { indice: i, dados, atualizadoEm: agoraIso }
            )
          )
        );
        await gravarDocFirestoreAdmin(
          projectId,
          accessToken,
          'config_sistema/tema_login',
          { ...temaFinal, imagemUrl: '', imagemChunks: chunks.length }
        );
        await Promise.all(
          Array.from(
            { length: Math.max(0, TEMA_LOGIN_MAX_CHUNKS - chunks.length) },
            (_, idx) =>
              excluirDocFirestoreAdmin(
                projectId,
                accessToken,
                `config_sistema/tema_login_chunk_${chunks.length + idx}`
              ).catch(() => {})
          )
        );
      } else {
        await gravarDocFirestoreAdmin(
          projectId,
          accessToken,
          'config_sistema/tema_login',
          { ...temaFinal, imagemChunks: 0 }
        );
        await Promise.all(
          Array.from({ length: TEMA_LOGIN_MAX_CHUNKS }, (_, i) =>
            excluirDocFirestoreAdmin(
              projectId,
              accessToken,
              `config_sistema/tema_login_chunk_${i}`
            ).catch(() => {})
          )
        );
      }
      temaLoginCache = { valor: temaFinal, expMs: Date.now() + TEMA_LOGIN_CACHE_MS };
      return res.status(200).json({ configurado: true, ok: true, tema: temaFinal });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        ok: false,
        erro: err?.message || 'Erro ao salvar tema da tela de login.',
      });
    }
  }

  if (acao === 'renovar_custom_token') {
    const cookies = parseCookies(req);
    const dados = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
    if (!dados) {
      return res.status(401).json({
        configurado: true,
        autenticado: false,
        erro: 'Sessão de servidor expirada. Faça login novamente.',
      });
    }
    try {
      if (!dados.is_master && dados.lojaId) {
        const accessTokenAdm = await obterAccessTokenAdmin(serviceAccount);
        if (dados.is_gestor_rede && dados.gestorRedeId) {
          const gestorDoc = await lerDocFirestoreAdmin(
            serviceAccount.project_id,
            accessTokenAdm,
            `gestores_rede/${encodeURIComponent(String(dados.gestorRedeId))}`
          );
          const permitidasAtuais = normalizarLojasPermitidas(gestorDoc?.lojasPermitidas);
          if (!gestorDoc || gestorDoc.ativo === false || !permitidasAtuais.includes(String(dados.lojaId))) {
            definirCookieHttpOnly(req, res, 'em_usuario_auth', '', 0);
            return res.status(403).json({
              configurado: true,
              autenticado: false,
              erro: 'Acesso multi-lojas revogado ou loja removida. Faça login novamente.',
            });
          }
          dados.lojasPermitidas = permitidasAtuais;
          dados.gestorRedeNome = String(gestorDoc.nome || dados.gestorRedeNome || '');
        }
        const lojaDoc = await lerDocFirestoreAdmin(
          serviceAccount.project_id,
          accessTokenAdm,
          `supermercados/${encodeURIComponent(String(dados.lojaId))}`
        );
        if (!lojaDoc || lojaDoc.status === 'bloqueado' || lojaDoc.senha_revogada) {
          definirCookieHttpOnly(req, res, 'em_usuario_auth', '', 0);
          return res.status(403).json({
            configurado: true,
            autenticado: false,
            erro: 'Loja bloqueada ou credencial revogada. Faça login novamente.',
          });
        }
        if (dados.operadorId && !dados.is_gestor_rede) {
          const opDoc = await lerDocFirestoreAdmin(
            serviceAccount.project_id,
            accessTokenAdm,
            `operadores/${encodeURIComponent(String(dados.operadorId))}`
          );
          if (!opDoc || opDoc.ativo === false) {
            definirCookieHttpOnly(req, res, 'em_usuario_auth', '', 0);
            return res.status(403).json({
              configurado: true,
              autenticado: false,
              erro: 'Operador desativado. Faça login novamente.',
            });
          }
        }
      }
      const claims = {
        role: dados.role,
        is_master: Boolean(dados.is_master),
        ...(dados.lojaId ? { lojaId: dados.lojaId } : {}),
        ...(dados.operadorId ? { operadorId: dados.operadorId } : {}),
        ...(dados.is_gestor_rede && dados.gestorRedeId ? { gestorRedeId: dados.gestorRedeId } : {}),
        sessaoId: crypto.randomUUID(),
      };
      const customToken = criarCustomTokenFirebase(serviceAccount, dados.uid, claims);
      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(dados, hmacSecret),
        TTL_COOKIE_USUARIO_SEC
      );
      return res.status(200).json({
        configurado: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
      });
    } catch (err) {
      console.error('[api/auth] Falha ao renovar customToken:', err?.message || err);
      return res.status(500).json({
        configurado: true,
        autenticado: false,
        erro: err?.message || 'Erro interno ao renovar token Firebase.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // GESTORES DE REDE / FRANQUIAS (Multi-Lojas — SuperAdmin das Próprias Lojas)
  // ---------------------------------------------------------------------------
  if (acao === 'listar_gestores_rede') {
    const { ok: isMasterAutorizado } = await verificarAtorMaster(req, hmacSecret);
    if (!isMasterAutorizado) {
      return res.status(403).json({
        configurado: true,
        ok: false,
        erro: 'Apenas o administrador Master pode gerenciar acessos multi-lojas.',
      });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const docs = await listarColecaoFirestoreAdmin(
        serviceAccount.project_id,
        accessToken,
        'gestores_rede',
        200
      );
      const gestores = docs
        .map(sanitizarGestorRedeParaMaster)
        .filter(Boolean)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      return res.status(200).json({ configurado: true, ok: true, gestores });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        ok: false,
        erro: err?.message || 'Erro ao listar acessos multi-lojas.',
      });
    }
  }

  if (acao === 'salvar_gestor_rede') {
    const { ok: isMasterAutorizado } = await verificarAtorMaster(req, hmacSecret);
    if (!isMasterAutorizado) {
      return res.status(403).json({
        configurado: true,
        ok: false,
        erro: 'Apenas o administrador Master pode salvar acessos multi-lojas.',
      });
    }
    const idInformado = String(body.id || '').trim().slice(0, 128);
    const nome = String(body.nome || '').trim().slice(0, 120);
    const usuario = String(body.usuario || '').trim().toLowerCase().slice(0, 80);
    const senha = String(body.senha || '').trim();
    const ativo = body.ativo !== false;
    const regenerarToken = body.regenerarToken === true;
    const lojasPermitidas = normalizarLojasPermitidas(body.lojasPermitidas);

    if (!nome || !usuario) {
      return res.status(400).json({
        configurado: true,
        ok: false,
        erro: 'Informe o nome e o usuário de login do gestor multi-lojas.',
      });
    }
    if (lojasPermitidas.length === 0) {
      return res.status(400).json({
        configurado: true,
        ok: false,
        erro: 'Selecione pelo menos uma loja para este acesso.',
      });
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const existentes = await listarColecaoFirestoreAdmin(projectId, accessToken, 'gestores_rede', 200);
      const existenteAtual = idInformado
        ? existentes.find((g) => String(g.id || g._docId) === idInformado) || null
        : null;

      if (!existenteAtual && senha.length < 6) {
        return res.status(400).json({
          configurado: true,
          ok: false,
          erro: 'Informe uma senha com pelo menos 6 caracteres.',
        });
      }
      if (existenteAtual && senha.length > 0 && senha.length < 6) {
        return res.status(400).json({
          configurado: true,
          ok: false,
          erro: 'A nova senha deve ter pelo menos 6 caracteres.',
        });
      }

      const usuarioDuplicado = existentes.find(
        (g) =>
          String(g.usuario || '').trim().toLowerCase() === usuario &&
          String(g.id || g._docId) !== String(existenteAtual?.id || existenteAtual?._docId || '')
      );
      if (usuarioDuplicado) {
        return res.status(409).json({
          configurado: true,
          ok: false,
          erro: `Já existe um acesso multi-lojas com o usuário "${usuario}".`,
        });
      }

      const agoraIso = new Date().toISOString();
      const idFinal =
        existenteAtual
          ? String(existenteAtual._docId || existenteAtual.id)
          : `rede_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const tokenAcesso =
        existenteAtual && existenteAtual.tokenAcesso && !regenerarToken
          ? String(existenteAtual.tokenAcesso)
          : `rede_${crypto.randomBytes(18).toString('hex')}`;

      const payloadSalvar = {
        id: idFinal,
        nome,
        usuario,
        lojasPermitidas,
        tokenAcesso,
        ativo,
        criadoEm: existenteAtual?.criadoEm || agoraIso,
        atualizadoEm: agoraIso,
      };

      if (senha.length >= 6) {
        const novoSaltPbkdf2 = crypto.randomBytes(16).toString('hex');
        payloadSalvar.senhaAlgo = 'pbkdf2';
        payloadSalvar.senhaSaltPbkdf2 = novoSaltPbkdf2;
        payloadSalvar.senhaHashPbkdf2 = derivarPbkdf2(senha, novoSaltPbkdf2, pepper);
        payloadSalvar.senhaSalt = '';
        payloadSalvar.senhaHash = '';
        payloadSalvar.senhaPbkdf2RefSalt = '';
        payloadSalvar.senha = '';
      }

      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        `gestores_rede/${encodeURIComponent(idFinal)}`,
        payloadSalvar
      );

      const salvoFinal = existenteAtual ? { ...existenteAtual, ...payloadSalvar } : payloadSalvar;
      return res.status(200).json({
        configurado: true,
        ok: true,
        gestor: sanitizarGestorRedeParaMaster(salvoFinal),
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        ok: false,
        erro: err?.message || 'Erro ao salvar gestor multi-lojas.',
      });
    }
  }

  if (acao === 'excluir_gestor_rede') {
    const { ok: isMasterAutorizado } = await verificarAtorMaster(req, hmacSecret);
    if (!isMasterAutorizado) {
      return res.status(403).json({
        configurado: true,
        ok: false,
        erro: 'Apenas o administrador Master pode excluir acessos multi-lojas.',
      });
    }
    const id = String(body.id || '').trim().slice(0, 128);
    if (!id) {
      return res.status(400).json({ configurado: true, ok: false, erro: 'Informe o id do gestor.' });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      await excluirDocFirestoreAdmin(
        serviceAccount.project_id,
        accessToken,
        `gestores_rede/${encodeURIComponent(id)}`
      );
      return res.status(200).json({ configurado: true, ok: true });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        ok: false,
        erro: err?.message || 'Erro ao excluir gestor multi-lojas.',
      });
    }
  }

  if (acao === 'validar_rede_token') {
    const tokenRecebido = String(body.token || '').trim();
    if (!tokenRecebido) {
      return res.status(400).json({
        configurado: true,
        validado: false,
        erro: 'Token do portal multi-lojas não informado.',
      });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const candidatos = await consultarColecaoPorCampoAdmin(
        projectId,
        accessToken,
        'gestores_rede',
        'tokenAcesso',
        tokenRecebido
      );
      const gestorDoc = candidatos.find(
        (g) => g?.tokenAcesso && compararTempoConstante(tokenRecebido, String(g.tokenAcesso))
      );
      if (!gestorDoc) {
        return res.status(401).json({
          configurado: true,
          validado: false,
          erro: 'Link de acesso multi-lojas inválido ou revogado.',
        });
      }
      if (gestorDoc.ativo === false) {
        return res.status(403).json({
          configurado: true,
          validado: false,
          erro: 'Este acesso multi-lojas está temporariamente bloqueado pela administração.',
        });
      }
      const gestorId = String(gestorDoc._docId || gestorDoc.id);
      const lojasPermitidas = normalizarLojasPermitidas(gestorDoc.lojasPermitidas);
      const lojas = await buscarLojasSanitizadasPermitidas(projectId, accessToken, lojasPermitidas);
      const cookieVal = criarCookieAssinado(
        {
          type: 'rede',
          gestorId,
          exp: Date.now() + TTL_COOKIE_GATE_MS,
        },
        hmacSecret
      );
      definirCookieHttpOnly(req, res, 'em_rede_sessao', cookieVal, TTL_COOKIE_GATE_SEC);
      return res.status(200).json({
        configurado: true,
        validado: true,
        gestor: {
          id: gestorId,
          nome: String(gestorDoc.nome || 'Portal Multi-Lojas'),
          lojasPermitidas,
        },
        lojas,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        validado: false,
        erro: err?.message || 'Erro interno ao validar link multi-lojas.',
      });
    }
  }

  if (acao === 'checar_sessao_rede') {
    const cookies = parseCookies(req);
    const sessaoRede = verificarCookieAssinado(cookies.em_rede_sessao, hmacSecret);
    if (!sessaoRede || sessaoRede.type !== 'rede' || !sessaoRede.gestorId) {
      return res.status(401).json({
        configurado: true,
        validado: false,
        erro: 'Sessão do portal multi-lojas ausente ou expirada.',
      });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const gestorId = String(sessaoRede.gestorId);
      const gestorDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `gestores_rede/${encodeURIComponent(gestorId)}`
      );
      if (!gestorDoc || gestorDoc.ativo === false) {
        definirCookieHttpOnly(req, res, 'em_rede_sessao', '', 0);
        return res.status(403).json({
          configurado: true,
          validado: false,
          erro: 'Este acesso multi-lojas foi revogado ou bloqueado.',
        });
      }
      const lojasPermitidas = normalizarLojasPermitidas(gestorDoc.lojasPermitidas);
      const lojas = await buscarLojasSanitizadasPermitidas(projectId, accessToken, lojasPermitidas);
      const cookieRenovado = criarCookieAssinado(
        {
          type: 'rede',
          gestorId,
          exp: Date.now() + TTL_COOKIE_GATE_MS,
        },
        hmacSecret
      );
      definirCookieHttpOnly(req, res, 'em_rede_sessao', cookieRenovado, TTL_COOKIE_GATE_SEC);
      return res.status(200).json({
        configurado: true,
        validado: true,
        gestor: {
          id: gestorId,
          nome: String(gestorDoc.nome || 'Portal Multi-Lojas'),
          lojasPermitidas,
        },
        lojas,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        validado: false,
        erro: err?.message || 'Erro interno ao verificar sessão multi-lojas.',
      });
    }
  }

  if (acao === 'autenticar_gestor_rede') {
    const usuario = String(body.usuario || '').trim().toLowerCase();
    const senha = String(body.senha || '').trim();
    const tokenFallback = String(body.token || '').trim();
    if (!usuario || !senha) {
      return res.status(400).json({
        configurado: true,
        autenticado: false,
        erro: 'Informe usuário e senha.',
      });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const cookies = parseCookies(req);
      let gestorDoc = null;
      const sessaoRede = verificarCookieAssinado(cookies.em_rede_sessao, hmacSecret);
      if (sessaoRede?.type === 'rede' && sessaoRede.gestorId) {
        gestorDoc = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `gestores_rede/${encodeURIComponent(String(sessaoRede.gestorId))}`
        );
      } else if (tokenFallback) {
        const candidatos = await consultarColecaoPorCampoAdmin(
          projectId,
          accessToken,
          'gestores_rede',
          'tokenAcesso',
          tokenFallback
        );
        gestorDoc =
          candidatos.find(
            (g) => g?.tokenAcesso && compararTempoConstante(tokenFallback, String(g.tokenAcesso))
          ) || null;
      }
      if (!gestorDoc) {
        return res.status(401).json({
          configurado: true,
          autenticado: false,
          erro: 'Link do portal multi-lojas inválido ou expirado.',
        });
      }
      if (gestorDoc.ativo === false) {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: 'Este acesso multi-lojas está bloqueado pela administração.',
        });
      }

      const gestorId = String(gestorDoc._docId || gestorDoc.id);
      const firestoreCtx = { projectId, accessToken };
      const ip = sanitizarChaveLockout(getClientIp(req));
      const lockoutKey = `${sanitizarChaveLockout(`rede_${gestorId}`)}__${ip}`;
      const lockEstado = await lerLockoutCombinado(lockoutKey, firestoreCtx);

      if (lockEstado.bloqueadoAte > Date.now()) {
        const seg =
          lockEstado.segundosRestantes ||
          Math.max(1, Math.ceil((lockEstado.bloqueadoAte - Date.now()) / 1000));
        return res.status(429).json({
          configurado: true,
          autenticado: false,
          bloqueado: true,
          tentativas: lockEstado.tentativas,
          segundosRestantes: seg,
          erro: `Acesso bloqueado por segurança. Tente novamente em ${Math.ceil(seg / 60)} min.`,
        });
      }

      const userOk = compararTempoConstante(
        usuario,
        String(gestorDoc.usuario || '').trim().toLowerCase()
      );
      const senhaCheck = userOk
        ? verificarSenhaDocumento(gestorDoc, senha, pepper)
        : { ok: false, precisaMigrarPbkdf2: false };

      if (!userOk || !senhaCheck.ok) {
        const falha = await registrarFalhaLockout(lockoutKey, lockEstado, firestoreCtx);
        return res.status(falha.bloqueado ? 429 : 401).json({
          configurado: true,
          autenticado: false,
          tentativas: falha.tentativas,
          bloqueado: falha.bloqueado,
          ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
          erro: falha.bloqueado
            ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
            : `Usuário ou senha inválidos (${falha.tentativas}/${MAX_TENTATIVAS_LOCKOUT}).`,
        });
      }

      await limparLockoutCombinado(lockoutKey, firestoreCtx);

      const lojasPermitidasRaw = normalizarLojasPermitidas(gestorDoc.lojasPermitidas);
      const lojasCarregadas = await buscarLojasSanitizadasPermitidas(
        projectId,
        accessToken,
        lojasPermitidasRaw
      );
      const lojasAtivas = lojasCarregadas.filter((l) => l.status !== 'bloqueado');
      if (lojasAtivas.length === 0) {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: 'Nenhuma loja ativa está vinculada a este acesso no momento.',
        });
      }

      const primeiraLoja = lojasAtivas[0];
      const idsAtivos = lojasAtivas.map((l) => l.id);
      const sessaoId = crypto.randomUUID();
      const uid = `rede_${gestorId}_${primeiraLoja.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const customToken = criarCustomTokenFirebase(serviceAccount, uid, {
        role: 'admin_loja',
        is_master: false,
        lojaId: primeiraLoja.id,
        gestorRedeId: gestorId,
        sessaoId,
      });

      const cookieGate = criarCookieAssinado(
        { type: 'rede', gestorId, exp: Date.now() + TTL_COOKIE_GATE_MS },
        hmacSecret
      );
      definirCookieHttpOnly(req, res, 'em_rede_sessao', cookieGate, TTL_COOKIE_GATE_SEC);
      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(
          {
            uid,
            role: 'admin_loja',
            is_master: false,
            lojaId: primeiraLoja.id,
            operadorId: null,
            is_gestor_rede: true,
            gestorRedeId: gestorId,
            gestorRedeNome: String(gestorDoc.nome || 'Gestor Multi-Lojas'),
            lojasPermitidas: idsAtivos,
          },
          hmacSecret
        )
      );

      return res.status(200).json({
        configurado: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
        sessaoId,
        gestor: {
          id: gestorId,
          nome: String(gestorDoc.nome || 'Gestor Multi-Lojas'),
          lojasPermitidas: idsAtivos,
        },
        lojaInicial: primeiraLoja,
        lojas: lojasAtivas,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        autenticado: false,
        erro: err?.message || 'Erro interno ao autenticar gestor multi-lojas.',
      });
    }
  }

  if (acao === 'trocar_loja_gestor_rede') {
    const cookies = parseCookies(req);
    const dados = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
    if (!dados || !dados.is_gestor_rede || !dados.gestorRedeId) {
      return res.status(403).json({
        configurado: true,
        ok: false,
        autenticado: false,
        erro: 'Sessão multi-lojas inválida ou expirada.',
      });
    }
    const lojaId = String(body.lojaId || '').trim();
    if (!lojaId) {
      return res.status(400).json({ configurado: true, ok: false, erro: 'Informe a loja de destino.' });
    }
    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const gestorId = String(dados.gestorRedeId);
      const gestorDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `gestores_rede/${encodeURIComponent(gestorId)}`
      );
      if (!gestorDoc || gestorDoc.ativo === false) {
        definirCookieHttpOnly(req, res, 'em_usuario_auth', '', 0);
        return res.status(403).json({
          configurado: true,
          ok: false,
          autenticado: false,
          erro: 'Seu acesso multi-lojas foi revogado ou bloqueado.',
        });
      }
      const permitidasAtuais = normalizarLojasPermitidas(gestorDoc.lojasPermitidas);
      if (!permitidasAtuais.includes(lojaId)) {
        return res.status(403).json({
          configurado: true,
          ok: false,
          autenticado: false,
          erro: 'Você não possui permissão para acessar esta loja.',
        });
      }
      const lojaDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(lojaId)}`
      );
      if (!lojaDoc) {
        return res.status(404).json({
          configurado: true,
          ok: false,
          erro: 'Loja não encontrada.',
        });
      }
      if (lojaDoc.status === 'bloqueado') {
        return res.status(403).json({
          configurado: true,
          ok: false,
          erro: `A loja "${lojaDoc.nome || lojaId}" está bloqueada pela administração.`,
        });
      }
      const lojaSanitizada = sanitizarLojaParaPainel(lojaDoc);
      const sessaoId = crypto.randomUUID();
      const uid = `rede_${gestorId}_${lojaId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const customToken = criarCustomTokenFirebase(serviceAccount, uid, {
        role: 'admin_loja',
        is_master: false,
        lojaId,
        gestorRedeId: gestorId,
        sessaoId,
      });

      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(
          {
            uid,
            role: 'admin_loja',
            is_master: false,
            lojaId,
            operadorId: null,
            is_gestor_rede: true,
            gestorRedeId: gestorId,
            gestorRedeNome: String(gestorDoc.nome || dados.gestorRedeNome || 'Gestor Multi-Lojas'),
            lojasPermitidas: permitidasAtuais,
          },
          hmacSecret
        )
      );

      return res.status(200).json({
        configurado: true,
        ok: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
        loja: lojaSanitizada,
        lojasPermitidas: permitidasAtuais,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        ok: false,
        erro: err?.message || 'Erro interno ao trocar de loja.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // A. Validação server-side dos links exclusivos da loja (adm_/cx_/gar_/coz_)
  // ---------------------------------------------------------------------------
  if (acao === 'validar_painel_token') {
    const lojaSlug = String(body.lojaSlug || '').trim();
    const tokenRecebido = String(body.token || '').trim();
    if (!lojaSlug || !tokenRecebido) {
      return res.status(400).json({ configurado: true, validado: false, erro: 'Parâmetros de link incompletos.' });
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const lojaDoc = await localizarLojaFirestoreAdmin(projectId, accessToken, lojaSlug, {
        exigirTokenPainel: true,
      });
      if (!lojaDoc) {
        return res.status(404).json({ configurado: true, validado: false, erro: 'Link não reconhecido.' });
      }

      let papelPermitido = null;
      if (lojaDoc.token_admin && compararTempoConstante(tokenRecebido, String(lojaDoc.token_admin))) {
        papelPermitido = 'admin';
      } else if (lojaDoc.token_caixa && compararTempoConstante(tokenRecebido, String(lojaDoc.token_caixa))) {
        papelPermitido = 'caixa';
      } else if (lojaDoc.token_garcom && compararTempoConstante(tokenRecebido, String(lojaDoc.token_garcom))) {
        papelPermitido = 'garcom';
      } else if (lojaDoc.token_cozinha && compararTempoConstante(tokenRecebido, String(lojaDoc.token_cozinha))) {
        papelPermitido = 'cozinha';
      }

      if (!papelPermitido) {
        return res.status(401).json({ configurado: true, validado: false, erro: 'Token de acesso inválido.' });
      }

      const lojaSanitizada = sanitizarLojaParaPainel(lojaDoc);
      const cookieVal = criarCookieAssinado(
        {
          type: 'painel',
          lojaId: lojaSanitizada.id,
          lojaSlug: lojaSanitizada.slug || normalizarSlugLojaServer(lojaSlug),
          papelPermitido,
          exp: Date.now() + TTL_COOKIE_GATE_MS,
        },
        hmacSecret
      );
      definirCookieHttpOnly(req, res, 'em_painel_sessao', cookieVal, TTL_COOKIE_GATE_SEC);

      return res.status(200).json({
        configurado: true,
        validado: true,
        papelPermitido,
        loja: lojaSanitizada,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        validado: false,
        erro: err?.message || 'Erro interno ao validar link do painel.',
      });
    }
  }

  if (acao === 'checar_sessao_painel') {
    const lojaSlug = String(body.lojaSlug || '').trim();
    const cookies = parseCookies(req);
    const sessaoPainel = verificarCookieAssinado(cookies.em_painel_sessao, hmacSecret);
    if (!sessaoPainel || sessaoPainel.type !== 'painel' || !sessaoPainel.lojaId) {
      return res.status(401).json({ configurado: true, validado: false, erro: 'Sessão de painel ausente ou expirada.' });
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const lojaDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(String(sessaoPainel.lojaId))}`
      );
      if (!isDocumentoLojaValido(lojaDoc)) {
        return res.status(404).json({ configurado: true, validado: false, erro: 'Loja não encontrada.' });
      }

      const slugLimpo = lojaSlug.toLowerCase();
      const correspondeSlug =
        !lojaSlug ||
        lojaCorrespondeSlug(lojaDoc, lojaSlug) ||
        String(sessaoPainel.lojaSlug || '').toLowerCase() === slugLimpo;

      if (!correspondeSlug) {
        return res.status(403).json({ configurado: true, validado: false, erro: 'Sessão não corresponde a esta loja.' });
      }

      const cookieRenovado = criarCookieAssinado(
        {
          type: 'painel',
          lojaId: String(sessaoPainel.lojaId),
          lojaSlug: String(sessaoPainel.lojaSlug || normalizarSlugLojaServer(lojaSlug)),
          papelPermitido: String(sessaoPainel.papelPermitido || 'admin'),
          exp: Date.now() + TTL_COOKIE_GATE_MS,
        },
        hmacSecret
      );
      definirCookieHttpOnly(req, res, 'em_painel_sessao', cookieRenovado, TTL_COOKIE_GATE_SEC);

      return res.status(200).json({
        configurado: true,
        validado: true,
        papelPermitido: String(sessaoPainel.papelPermitido || 'admin'),
        loja: sanitizarLojaParaPainel(lojaDoc),
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        validado: false,
        erro: err?.message || 'Erro ao verificar sessão do painel.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // B. Login de Administrador da Loja com PBKDF2 + lockout + Custom Token
  // ---------------------------------------------------------------------------
  if (acao === 'autenticar_loja') {
    const lojaId = String(body.lojaId || '').trim();
    const senha = String(body.senha || '');
    if (!lojaId || !senha) {
      return res.status(400).json({ configurado: true, erro: 'Informe lojaId e senha.' });
    }

    const cookies = parseCookies(req);
    const sessaoPainel = verificarCookieAssinado(cookies.em_painel_sessao, hmacSecret);
    if (body.painelToken && (!sessaoPainel || sessaoPainel.type !== 'painel')) {
      return res.status(403).json({
        configurado: true,
        autenticado: false,
        erro: 'Sessão de painel ausente ou expirada. Recarregue o link oficial da loja.',
      });
    }
    if (sessaoPainel?.type === 'painel') {
      if (String(sessaoPainel.lojaId || '') !== lojaId) {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: 'Link de acesso não corresponde a esta loja.',
        });
      }
      if (sessaoPainel.papelPermitido && sessaoPainel.papelPermitido !== 'admin') {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: 'Este link é restrito à equipe operacional. Utilize o Link Oficial da Loja (Admin) para acessar como administrador.',
        });
      }
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const firestoreCtx = { projectId, accessToken };
      const ip = sanitizarChaveLockout(getClientIp(req));
      const safeLojaLock = sanitizarChaveLockout(lojaId);
      const lockoutKey = `${safeLojaLock}__${ip}`;
      const lockEstado = await lerLockoutCombinado(lockoutKey, firestoreCtx);

      if (lockEstado.bloqueadoAte > Date.now()) {
        const seg =
          lockEstado.segundosRestantes ||
          Math.max(1, Math.ceil((lockEstado.bloqueadoAte - Date.now()) / 1000));
        return res.status(429).json({
          configurado: true,
          autenticado: false,
          bloqueado: true,
          tentativas: lockEstado.tentativas,
          segundosRestantes: seg,
          erro: `Acesso bloqueado por segurança. Tente novamente em ${Math.ceil(seg / 60)} min.`,
        });
      }

      const lojaDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(lojaId)}`
      );
      if (!lojaDoc) {
        return res.status(404).json({ configurado: true, autenticado: false, erro: 'Loja não encontrada.' });
      }
      if (lojaDoc.status === 'bloqueado') {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: `Acesso suspenso: estabelecimento "${lojaDoc.nome || lojaId}" bloqueado pela administração.`,
        });
      }
      if (lojaDoc.senha_revogada === true) {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          senhaRevogada: true,
          erro: 'Senha revogada pela administração. Cadastre uma nova senha para continuar.',
        });
      }

      const { ok: senhaOk, precisaMigrarPbkdf2 } = verificarSenhaDocumento(
        lojaDoc,
        senha,
        pepper,
        lojaDoc.senha || lojaDoc.senhaAdmin || ''
      );

      if (!senhaOk) {
        const falha = await registrarFalhaLockout(lockoutKey, lockEstado, firestoreCtx);
        return res.status(falha.bloqueado ? 429 : 401).json({
          configurado: true,
          autenticado: false,
          tentativas: falha.tentativas,
          bloqueado: falha.bloqueado,
          ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
          erro: falha.bloqueado
            ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
            : `Senha incorreta (${falha.tentativas}/${MAX_TENTATIVAS_LOCKOUT}).`,
        });
      }

      await limparLockoutCombinado(lockoutKey, firestoreCtx);

      const lojaDocId = String(lojaDoc._docId || lojaId);
      if (precisaMigrarPbkdf2) {
        const novoSalt = crypto.randomBytes(16).toString('hex');
        await gravarDocFirestoreAdmin(
          projectId,
          accessToken,
          `supermercados/${encodeURIComponent(lojaDocId)}`,
          {
            senha: '',
            senhaAdmin: '',
            senhaAlgo: 'pbkdf2',
            senhaSaltPbkdf2: novoSalt,
            senhaHashPbkdf2: derivarPbkdf2(senha, novoSalt, pepper),
            senhaPbkdf2RefSalt: lojaDoc.senhaSalt || '',
          }
        );
      }

      const sessaoId = crypto.randomUUID();
      const customToken = criarCustomTokenFirebase(serviceAccount, `${lojaId}_admin`, {
        role: 'admin_loja',
        is_master: false,
        lojaId,
        sessaoId,
      });

      const sessaoRegistradaNoServidor = await registrarSessaoAtivaAdmin(projectId, accessToken, {
        userKey: `admin_loja_${lojaId}`,
        sessaoToken: sessaoId,
        tipo: 'admin_loja',
        usuarioNome: String(lojaDoc.nome || lojaId),
        lojaId,
        lojaNome: String(lojaDoc.nome || lojaId),
        operadorId: '',
        cargo: 'Admin da Loja',
        dispositivoInfo: descreverDispositivoServidor(req, body),
      });

      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(
          {
            uid: `${lojaId}_admin`,
            role: 'admin_loja',
            is_master: false,
            lojaId,
            operadorId: null,
          },
          hmacSecret
        )
      );

      return res.status(200).json({
        configurado: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
        sessaoId,
        sessaoRegistradaNoServidor,
        deveTrocarSenha: Boolean(lojaDoc.senha_revogada) || SENHAS_PADRAO_FRACAS.has(senha.toLowerCase()),
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        autenticado: false,
        erro: err?.message || 'Erro interno ao autenticar loja.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // C. Redefinição server-side de senha revogada (ou senha fraca obrigatória)
  // ---------------------------------------------------------------------------
  if (acao === 'redefinir_senha_revogada') {
    const lojaId = String(body.lojaId || '').trim();
    const novaSenha = String(body.novaSenha || '').trim();
    const senhaAtual = String(body.senhaAtual || '');
    const senhaHashCliente = String(body.senhaHash || '').trim();
    const senhaSaltCliente = String(body.senhaSalt || '').trim();

    if (!lojaId || !novaSenha) {
      return res.status(400).json({ configurado: true, autenticado: false, erro: 'Dados incompletos para redefinir senha.' });
    }

    const cookies = parseCookies(req);
    const sessaoPainel = verificarCookieAssinado(cookies.em_painel_sessao, hmacSecret);
    if (!sessaoPainel || sessaoPainel.type !== 'painel' || String(sessaoPainel.lojaId || '') !== lojaId || sessaoPainel.papelPermitido !== 'admin') {
      return res.status(401).json({
        configurado: true,
        autenticado: false,
        erro: 'Link de administrador não validado para redefinir a senha desta loja.',
      });
    }

    if (novaSenha.length < 8 || SENHAS_PADRAO_FRACAS.has(novaSenha.toLowerCase())) {
      return res.status(400).json({
        configurado: true,
        autenticado: false,
        erro: 'A nova senha deve ter no mínimo 8 caracteres e não pode ser comum ou padrão.',
      });
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const lojaDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(lojaId)}`
      );
      if (!lojaDoc) {
        return res.status(404).json({ configurado: true, autenticado: false, erro: 'Loja não encontrada.' });
      }
      if (lojaDoc.status === 'bloqueado') {
        return res.status(403).json({ configurado: true, autenticado: false, erro: 'Estabelecimento bloqueado pela administração.' });
      }

      const ipRedef = sanitizarChaveLockout(getClientIp(req));
      const safeLojaRedef = sanitizarChaveLockout(lojaId);
      const lockoutKeyRedef = `${safeLojaRedef}__${ipRedef}`;
      const lockEstadoRedef = await lerLockoutCombinado(lockoutKeyRedef, { projectId, accessToken });
      if (lockEstadoRedef.bloqueado) {
        return res.status(429).json({
          configurado: true,
          autenticado: false,
          bloqueado: true,
          segundosRestantes: lockEstadoRedef.segundosRestantes,
          erro: 'Muitas tentativas incorretas. Aguarde antes de tentar redefinir a senha.',
        });
      }

      const podeRedefinir =
        lojaDoc.senha_revogada === true ||
        (senhaAtual.length > 0 &&
          verificarSenhaDocumento(
            lojaDoc,
            senhaAtual,
            pepper,
            lojaDoc.senha || lojaDoc.senhaAdmin || ''
          ).ok);

      if (!podeRedefinir) {
        const falha = await registrarFalhaLockout(lockoutKeyRedef, lockEstadoRedef, { projectId, accessToken });
        return res.status(falha.bloqueado ? 429 : 403).json({
          configurado: true,
          autenticado: false,
          bloqueado: falha.bloqueado,
          ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
          erro: falha.bloqueado
            ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
            : 'A redefinição não está liberada ou a senha atual não confere.',
        });
      }

      const saltShaFinal = senhaSaltCliente.length >= 16 ? senhaSaltCliente : crypto.randomBytes(16).toString('hex');
      const hashShaFinal = /^[a-f0-9]{64}$/i.test(senhaHashCliente) && senhaSaltCliente === saltShaFinal
        ? senhaHashCliente
        : sha256Legado(novaSenha, saltShaFinal);
      const novoSaltPbkdf2 = crypto.randomBytes(16).toString('hex');
      const novoHashPbkdf2 = derivarPbkdf2(novaSenha, novoSaltPbkdf2, pepper);

      const lojaDocId = String(lojaDoc._docId || lojaId);
      await gravarDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(lojaDocId)}`,
        {
          senha: '',
          senhaAdmin: '',
          senhaHash: hashShaFinal,
          senhaSalt: saltShaFinal,
          senhaAlgo: 'pbkdf2',
          senhaSaltPbkdf2: novoSaltPbkdf2,
          senhaHashPbkdf2: novoHashPbkdf2,
          senhaPbkdf2RefSalt: saltShaFinal,
          senha_revogada: false,
        }
      );

      const ip = sanitizarChaveLockout(getClientIp(req));
      const safeLojaLock = sanitizarChaveLockout(lojaId);
      await limparLockoutCombinado(`${safeLojaLock}__${ip}`, { projectId, accessToken });

      const sessaoId = crypto.randomUUID();
      const customToken = criarCustomTokenFirebase(serviceAccount, `${lojaId}_admin`, {
        role: 'admin_loja',
        is_master: false,
        lojaId,
        sessaoId,
      });

      const sessaoRegistradaNoServidor = await registrarSessaoAtivaAdmin(projectId, accessToken, {
        userKey: `admin_loja_${lojaId}`,
        sessaoToken: sessaoId,
        tipo: 'admin_loja',
        usuarioNome: String(lojaDoc.nome || lojaId),
        lojaId,
        lojaNome: String(lojaDoc.nome || lojaId),
        operadorId: '',
        cargo: 'Admin da Loja',
        dispositivoInfo: descreverDispositivoServidor(req, body),
      });

      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(
          {
            uid: `${lojaId}_admin`,
            role: 'admin_loja',
            is_master: false,
            lojaId,
            operadorId: null,
          },
          hmacSecret
        )
      );

      return res.status(200).json({
        configurado: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
        sessaoId,
        sessaoRegistradaNoServidor,
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        autenticado: false,
        erro: err?.message || 'Erro interno ao salvar nova senha.',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // D. Login de Operadores / Caixas / Supervisores no servidor (PBKDF2 + lockout)
  // ---------------------------------------------------------------------------
  if (acao === 'autenticar_operador') {
    const lojaId = String(body.lojaId || '').trim();
    const usuario = String(body.usuario || '').trim();
    const senha = String(body.senha || '').trim();
    if (!lojaId || !usuario || !senha) {
      return res.status(400).json({
        configurado: true,
        autenticado: false,
        erro: 'Informe lojaId, usuário e senha.',
      });
    }

    const cookies = parseCookies(req);
    const sessaoPainel = verificarCookieAssinado(cookies.em_painel_sessao, hmacSecret);
    if (sessaoPainel?.type === 'painel' && String(sessaoPainel.lojaId || '') !== lojaId) {
      return res.status(403).json({
        configurado: true,
        autenticado: false,
        erro: 'Link de acesso não corresponde a esta loja.',
      });
    }

    try {
      const accessToken = await obterAccessTokenAdmin(serviceAccount);
      const projectId = serviceAccount.project_id;
      const firestoreCtx = { projectId, accessToken };
      const ip = sanitizarChaveLockout(getClientIp(req));
      const safeLojaLock = sanitizarChaveLockout(lojaId);
      const lockoutKey = `${safeLojaLock}__op__${ip}`;
      const lockEstado = await lerLockoutCombinado(lockoutKey, firestoreCtx);

      if (lockEstado.bloqueadoAte > Date.now()) {
        const seg =
          lockEstado.segundosRestantes ||
          Math.max(1, Math.ceil((lockEstado.bloqueadoAte - Date.now()) / 1000));
        return res.status(429).json({
          configurado: true,
          autenticado: false,
          bloqueado: true,
          tentativas: lockEstado.tentativas,
          segundosRestantes: seg,
          erro: `Acesso bloqueado por segurança. Tente novamente em ${Math.ceil(seg / 60)} min.`,
        });
      }

      const lojaDoc = await lerDocFirestoreAdmin(
        projectId,
        accessToken,
        `supermercados/${encodeURIComponent(lojaId)}`
      );
      if (!lojaDoc) {
        return res.status(404).json({ configurado: true, autenticado: false, erro: 'Loja não encontrada.' });
      }
      if (lojaDoc.status === 'bloqueado') {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: `Acesso suspenso: o estabelecimento "${lojaDoc.nome || lojaId}" está temporariamente bloqueado.`,
        });
      }

      const opsLoja = await consultarColecaoPorCampoAdmin(
        projectId,
        accessToken,
        'operadores',
        'lojaId',
        lojaId
      );

      const userLower = usuario.toLowerCase();
      const userDigitos = usuario.replace(/\D/g, '');
      const opsCorrespondentes = opsLoja.filter((op) => {
        const opCpf = String(op.cpfOuUsuario || '').trim().toLowerCase();
        const opNome = String(op.nome || '').trim().toLowerCase();
        const opDigitos = String(op.cpfOuUsuario || '').replace(/\D/g, '');
        return (
          opCpf === userLower ||
          opNome === userLower ||
          (userDigitos.length >= 6 && opDigitos === userDigitos)
        );
      });
      const opEncontrado =
        opsCorrespondentes.find((op) => op.ativo !== false) || opsCorrespondentes[0];

      if (opEncontrado && opEncontrado.ativo === false) {
        return res.status(403).json({
          configurado: true,
          autenticado: false,
          erro: `Acesso bloqueado: o funcionário "${opEncontrado.nome || usuario}" está inativo no cadastro da loja.`,
        });
      }

      const resSenha = opEncontrado
        ? verificarSenhaDocumento(opEncontrado, senha, pepper, opEncontrado.pinSenha || '')
        : { ok: false, precisaMigrarPbkdf2: false };

      if (!resSenha.ok) {
        const falha = await registrarFalhaLockout(lockoutKey, lockEstado, firestoreCtx);
        return res.status(falha.bloqueado ? 429 : 401).json({
          configurado: true,
          autenticado: false,
          tentativas: falha.tentativas,
          bloqueado: falha.bloqueado,
          ...(falha.segundosRestantes > 0 ? { segundosRestantes: falha.segundosRestantes } : {}),
          erro: falha.bloqueado
            ? 'Limite de 5 tentativas excedido. Acesso bloqueado por 15 minutos.'
            : `Usuário ou senha inválidos (${falha.tentativas}/${MAX_TENTATIVAS_LOCKOUT}).`,
        });
      }

      await limparLockoutCombinado(lockoutKey, firestoreCtx);

      const opDocId = String(opEncontrado._docId || opEncontrado.id);
      if (resSenha.precisaMigrarPbkdf2) {
        const novoSalt = crypto.randomBytes(16).toString('hex');
        await gravarDocFirestoreAdmin(
          projectId,
          accessToken,
          `operadores/${encodeURIComponent(opDocId)}`,
          {
            pinSenha: '',
            senhaAlgo: 'pbkdf2',
            senhaSaltPbkdf2: novoSalt,
            senhaHashPbkdf2: derivarPbkdf2(senha, novoSalt, pepper),
            senhaPbkdf2RefSalt: opEncontrado.senhaSalt || '',
          }
        );
      }

      const opId = String(opEncontrado.id || opDocId);
      const cargo = String(opEncontrado.cargo || 'Operador de Caixa');
      const cargoNorm = cargo
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const role =
        cargo === 'Administrador' || cargo === 'Supervisor'
          ? 'gerente'
          : cargoNorm.includes('garcom')
            ? 'garcom'
            : cargoNorm.includes('cozinha') || cargoNorm.includes('kds')
              ? 'cozinha'
              : 'caixa';
      const sessaoId = crypto.randomUUID();
      const uid = `${lojaId}_op_${opId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

      const customToken = criarCustomTokenFirebase(serviceAccount, uid, {
        role,
        is_master: false,
        lojaId,
        operadorId: opId,
        sessaoId,
      });

      const sessaoRegistradaNoServidor = await registrarSessaoAtivaAdmin(projectId, accessToken, {
        userKey: `operador_${lojaId}_${opId}`,
        sessaoToken: sessaoId,
        tipo: 'caixa',
        usuarioNome: String(opEncontrado.nome || usuario),
        lojaId,
        lojaNome: String(lojaDoc.nome || lojaId),
        operadorId: opId,
        cargo,
        dispositivoInfo: descreverDispositivoServidor(req, body),
      });

      definirCookieHttpOnly(
        req,
        res,
        'em_usuario_auth',
        criarCookieUsuarioAuth(
          {
            uid,
            role,
            is_master: false,
            lojaId,
            operadorId: opId,
          },
          hmacSecret
        )
      );

      return res.status(200).json({
        configurado: true,
        autenticado: true,
        customToken,
        firebaseProjectId: serviceAccount.project_id,
        sessaoId,
        sessaoRegistradaNoServidor,
        operador: sanitizarOperadorParaCliente(opEncontrado),
      });
    } catch (err) {
      return res.status(500).json({
        configurado: true,
        autenticado: false,
        erro: err?.message || 'Erro interno ao autenticar operador.',
      });
    }
  }

  return res.status(403).json({
    configurado: true,
    erro: 'Ação de autenticação não autorizada. Utilize o login autenticado.',
  });
}
