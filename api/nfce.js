// Vercel Serverless Function: /api/nfce
// Proxy seguro para emissão, consulta, cancelamento e teste de conexão de NFC-e (Modelo 65) via Focus NFe API v2

import crypto from 'node:crypto';
import { parseServiceAccountEnv } from './_serviceAccount.js';

function limparDigitos(val) {
  return String(val || '').replace(/\D/g, '');
}

function compararTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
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

function verificarCookieUsuarioAuth(cookieVal, secretHmac) {
  const parsed = verificarCookieAssinado(cookieVal, secretHmac);
  if (!parsed || parsed.type !== 'usuario_auth' || !parsed.uid || !parsed.role) return null;
  return parsed;
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

// Cache dos certificados públicos do Firebase Auth (securetoken)
let certsCache = null;
let certsCacheExpMs = 0;

async function obterCertificadosFirebase(forcarAtualizacao = false) {
  const agora = Date.now();
  if (!forcarAtualizacao && certsCache && agora < certsCacheExpMs) {
    return certsCache;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Falha ao obter certificados públicos do Firebase Auth.');
  }
  const cc = String(resp.headers.get('cache-control') || '');
  const matchMaxAge = cc.match(/max-age=(\d+)/i);
  const maxAgeSeg = matchMaxAge ? Number(matchMaxAge[1]) : 3600;
  const json = await resp.json();
  certsCache = json || {};
  certsCacheExpMs = agora + Math.max(60, maxAgeSeg) * 1000;
  return certsCache;
}

async function verificarFirebaseIdToken(idToken, projectId) {
  if (!idToken || typeof idToken !== 'string') {
    return { ok: false, motivo: 'token ausente' };
  }
  const partes = idToken.split('.');
  if (partes.length !== 3) {
    return { ok: false, motivo: 'token JWT malformado' };
  }
  const [hB64, pB64, sB64] = partes;
  if (!hB64 || !pB64 || !sB64) {
    return { ok: false, motivo: 'segmentos JWT vazios' };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(hB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(pB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, motivo: 'payload JWT inválido' };
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    return { ok: false, motivo: 'cabeçalho JWT incompatível' };
  }

  let certs = await obterCertificadosFirebase(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await obterCertificadosFirebase(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    return { ok: false, motivo: 'certificado público Firebase não encontrado' };
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${hB64}.${pB64}`);
  verifier.end();
  let assinaturaOk = false;
  try {
    assinaturaOk = verifier.verify(certPem, Buffer.from(sB64, 'base64url'));
  } catch {
    return { ok: false, motivo: 'erro ao verificar assinatura JWT' };
  }
  if (!assinaturaOk) {
    return { ok: false, motivo: 'assinatura do token inválida' };
  }

  const agoraSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== projectId) {
    return {
      ok: false,
      motivo: `projeto incompatível (${String(payload?.aud || 'ausente')} != ${projectId})`,
    };
  }
  if (payload?.iss !== `https://securetoken.googleapis.com/${projectId}`) {
    return { ok: false, motivo: 'emissor Firebase incompatível' };
  }
  if (typeof payload?.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    return { ok: false, motivo: 'identificador de usuário ausente' };
  }
  if (Number(payload?.exp || 0) <= agoraSec) {
    return { ok: false, motivo: 'token Firebase expirado' };
  }
  if (Number(payload?.iat || 0) > agoraSec + 300) {
    return { ok: false, motivo: 'relógio de emissão inválido' };
  }

  // Bloqueia sessões anônimas na API fiscal
  if (payload?.firebase?.sign_in_provider === 'anonymous') {
    return { ok: false, motivo: 'sessão Firebase anônima não autorizada' };
  }

  const isMaster =
    payload?.is_master === true ||
    payload?.role === 'master' ||
    payload?.role === 'dona_app' ||
    (payload?.email === 'musuario688@gmail.com' && payload?.email_verified === true);
  const lojaId = typeof payload?.lojaId === 'string' && payload.lojaId.trim() ? payload.lojaId.trim() : null;
  if (!isMaster && !lojaId) {
    return { ok: false, motivo: 'token sem vínculo de loja ou permissão master' };
  }

  return {
    ok: true,
    claims: {
      uid: payload.sub,
      isMaster,
      lojaId,
      role: String(payload?.role || ''),
    },
  };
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

async function lerDocFirestoreAdmin(projectId, accessToken, caminho) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error(`Firestore GET ${resp.status}`);
  const data = await resp.json();
  const out = {};
  for (const [k, v] of Object.entries(data.fields || {})) {
    const val = extrairValorFirestore(v);
    if (val !== undefined) out[k] = val;
  }
  return out;
}

async function incrementarProximoNumeroNfceAdmin(projectId, accessToken, lojaId, nNfEmitido) {
  try {
    const caminho = `supermercados/${encodeURIComponent(lojaId)}`;
    const lojaDoc = await lerDocFirestoreAdmin(projectId, accessToken, caminho);
    if (!lojaDoc) return;
    const atual = Number(lojaDoc?.configFiscal?.proximoNumeroNfce || 1);
    const proximo = Math.max(Number(nNfEmitido || 1) + 1, atual + 1);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${caminho}?updateMask.fieldPaths=configFiscal.proximoNumeroNfce`;
    await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          configFiscal: {
            mapValue: {
              fields: {
                proximoNumeroNfce: { integerValue: String(proximo) },
              },
            },
          },
        },
      }),
    });
  } catch {}
}

function validarUrlBaseContoraSegura(rawUrl) {
  const padrao = 'https://fiscal.contora.com.br';
  const limpa = String(rawUrl || '').trim().replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
  if (!limpa) return padrao;
  try {
    const u = new URL(limpa);
    if (u.protocol !== 'https:') return padrao;
    if (u.username || u.password) return padrao;
    const host = u.hostname.toLowerCase();
    if (host !== 'fiscal.contora.com.br' && !host.endsWith('.contora.com.br')) {
      return padrao;
    }
    return u.origin;
  } catch {
    return padrao;
  }
}

const UF_PARA_CODIGO_IBGE = {
  RO: 11, AC: 12, AM: 13, RR: 14, PA: 15, AP: 16, TO: 17,
  MA: 21, PI: 22, CE: 23, RN: 24, PB: 25, PE: 26, AL: 27, SE: 28, BA: 29,
  MG: 31, ES: 32, RJ: 33, SP: 35,
  PR: 41, SC: 42, RS: 43,
  MS: 50, MT: 51, GO: 52, DF: 53,
};

function montarIcmsNuvemFiscal(regimeEmitente, origem, csosnOuCst) {
  const orig = Number(origem || 0);
  const cod = String(csosnOuCst || '').trim();
  if (Number(regimeEmitente) === 3) {
    const cst = ['00', '20', '40', '41', '60', '90'].includes(cod) ? cod : '00';
    if (cst === '40' || cst === '41') {
      return { ICMS40: { orig, CST: cst } };
    }
    if (cst === '20') {
      return { ICMS20: { orig, CST: '20', modBC: 3, pRedBC: 0, vBC: 0, pICMS: 0, vICMS: 0 } };
    }
    if (cst === '60') {
      return { ICMS60: { orig, CST: '60', vBCSTRet: 0, pST: 0, vICMSSubstituto: 0, vICMSSTRet: 0 } };
    }
    if (cst === '90') {
      return { ICMS90: { orig, CST: '90', modBC: 3, vBC: 0, pICMS: 0, vICMS: 0 } };
    }
    return { ICMS00: { orig, CST: '00', modBC: 3, vBC: 0, pICMS: 0, vICMS: 0 } };
  }
  const csosn = cod || '102';
  if (csosn === '500') {
    return { ICMSSN500: { orig, CSOSN: '500', vBCSTRet: 0, pST: 0, vICMSSubstituto: 0, vICMSSTRet: 0 } };
  }
  if (csosn === '900') {
    return { ICMSSN900: { orig, CSOSN: '900' } };
  }
  return { ICMSSN102: { orig, CSOSN: ['102', '103', '300', '400'].includes(csosn) ? csosn : '102' } };
}

function getBaseUrl(ambiente) {
  return ambiente === 'producao'
    ? 'https://api.focusnfe.com.br'
    : 'https://homologacao.focusnfe.com.br';
}

function mapearFormaPagamentoSefaz(forma) {
  switch (forma) {
    case 'dinheiro':
      return '01'; // Dinheiro
    case 'cartao_credito':
      return '03'; // Cartão de Crédito
    case 'cartao_debito':
      return '04'; // Cartão de Débito
    case 'fiado':
      return '05'; // Crédito Loja
    case 'pix':
      return '17'; // Pagamento Instantâneo (PIX)
    default:
      return '99'; // Outros
  }
}

function formatarDataIsoBrasil(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const offsetMin = -180; // America/Sao_Paulo (-03:00)
  const local = new Date(date.getTime() + (date.getTimezoneOffset() + offsetMin) * 60000);
  return (
    `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}` +
    `T${pad(local.getHours())}:${pad(local.getMinutes())}:${pad(local.getSeconds())}-03:00`
  );
}

function normalizarUrlFocus(baseUrl, pathOrUrl) {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) return pathOrUrl;
  return `${baseUrl}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

const ACOES_PERMITIDAS = new Set(['testar_conexao', 'emitir', 'consultar', 'cancelar']);
const rateLimitPorIp = new Map();
const RATE_LIMIT_JANELA_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQ = 40;

function verificarRateLimitNfce(req) {
  const ip =
    String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
      .split(',')[0]
      .trim();
  const agora = Date.now();
  const registro = rateLimitPorIp.get(ip) || { count: 0, resetEm: agora + RATE_LIMIT_JANELA_MS };
  if (agora > registro.resetEm) {
    registro.count = 0;
    registro.resetEm = agora + RATE_LIMIT_JANELA_MS;
  }
  registro.count += 1;
  rateLimitPorIp.set(ip, registro);
  if (rateLimitPorIp.size > 500) {
    for (const [k, v] of rateLimitPorIp.entries()) {
      if (agora > v.resetEm) rateLimitPorIp.delete(k);
    }
  }
  return registro.count <= RATE_LIMIT_MAX_REQ;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-NFCE-Secret');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ sucesso: false, erro: 'Método não permitido. Use POST.' });
  }

  if (!verificarRateLimitNfce(req)) {
    return res.status(429).json({
      sucesso: false,
      erro: 'Muitas solicitações fiscais em sequência. Aguarde 1 minuto e tente novamente.',
    });
  }

  const secretServidor = String(process.env.NFCE_API_SECRET || '').trim();
  if (secretServidor) {
    const secretHeader = String(req.headers['x-nfce-secret'] || '').trim();
    if (!compararTempoConstante(secretHeader, secretServidor)) {
      return res.status(401).json({ sucesso: false, erro: 'Não autorizado para emitir NFC-e.' });
    }
  }

  let serviceAccount = null;
  const rawSa = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawSa) {
    try {
      serviceAccount = parseServiceAccountEnv(rawSa);
    } catch {}
  }

  const projectId = String(
    serviceAccount?.project_id || process.env.FIREBASE_PROJECT_ID || 'adega-delivery-pdv'
  ).trim();

  try {
    const body = req.body || {};
    const {
      acao = 'emitir',
      ambiente = 'homologacao',
      provedorFiscal: provedorBody,
      tokenFocusNfe,
      nuvemFiscalClientId: nuvemIdBody,
      nuvemFiscalClientSecret: nuvemSecretBody,
      fiscalContoraToken: contoraTokenBody,
      fiscalContoraEmpresaId: contoraEmpresaBody,
      fiscalContoraBaseUrl: contoraUrlBody,
    } = body;
    const lojaIdBody = String(body.lojaId || '').trim();

    let claims = null;
    {
      const authHeaderReq = String(req.headers.authorization || '');
      let motivoFalhaToken = 'token ausente na requisição';

      if (authHeaderReq.startsWith('Bearer ')) {
        const idToken = authHeaderReq.slice(7).trim();
        const verificacao = await verificarFirebaseIdToken(idToken, projectId);
        if (verificacao.ok) {
          claims = verificacao.claims;
        } else {
          motivoFalhaToken = verificacao.motivo || 'token inválido';
        }
      }

      // Fallback seguro: aceita cookie HttpOnly assinado da sessão autenticada (/api/auth)
      if (!claims) {
        const masterSecret = String(process.env.MASTER_PORTAL_TOKEN || '').trim();
        const hmacSecret = String(process.env.SENHA_PEPPER || masterSecret || '').trim();
        if (hmacSecret) {
          const cookies = parseCookies(req);
          const dadosCookie = verificarCookieUsuarioAuth(cookies.em_usuario_auth, hmacSecret);
          if (dadosCookie) {
            const isMasterCookie =
              dadosCookie.is_master === true ||
              dadosCookie.role === 'master' ||
              dadosCookie.role === 'dona_app' ||
              (dadosCookie.email === 'musuario688@gmail.com' && dadosCookie.email_verified === true);
            const lojaIdCookie =
              typeof dadosCookie.lojaId === 'string' && dadosCookie.lojaId.trim()
                ? dadosCookie.lojaId.trim()
                : null;
            if (isMasterCookie || lojaIdCookie) {
              claims = {
                uid: String(dadosCookie.uid),
                isMaster: isMasterCookie,
                lojaId: lojaIdCookie,
                role: String(dadosCookie.role || ''),
              };
            } else {
              motivoFalhaToken = 'sessão de servidor sem vínculo com loja';
            }
          }
        }
      }

      if (!claims) {
        return res.status(401).json({
          sucesso: false,
          erro: `Sessão fiscal expirada ou não autenticada (${motivoFalhaToken}). Clique em "Sair da Conta / Trocar Usuário" para refazer o login e tente novamente.`,
        });
      }

      const roleNorm = String(claims.role || '').toLowerCase();
      if (roleNorm === 'garcom' || roleNorm === 'cozinha') {
        return res.status(403).json({
          sucesso: false,
          erro: 'Seu perfil operacional não possui permissão para operar NFC-e.',
        });
      }
      if ((acao === 'cancelar' || acao === 'testar_conexao') && !claims.isMaster && !['admin_loja', 'admin', 'gerente', 'dona_app', 'master'].includes(roleNorm)) {
        return res.status(403).json({
          sucesso: false,
          erro: 'Apenas gerentes ou administradores da loja podem cancelar NFC-e ou testar conexões fiscais.',
        });
      }

      if (!claims.isMaster) {
        if (!lojaIdBody || lojaIdBody !== claims.lojaId) {
          return res.status(403).json({
            sucesso: false,
            erro: 'Você não possui permissão para operar NFC-e em nome desta loja.',
          });
        }
      }
    }

    if (!ACOES_PERMITIDAS.has(String(acao))) {
      return res.status(400).json({ sucesso: false, erro: 'Ação fiscal não permitida.' });
    }

    if (acao === 'emitir') {
      if (!body.venda || !body.venda.id) {
        return res.status(400).json({ sucesso: false, erro: 'Dados da venda inválidos para emissão.' });
      }
      const valorTotalNum = Number(body.venda.valorTotal);
      if (!Number.isFinite(valorTotalNum) || valorTotalNum < 0) {
        return res.status(400).json({ sucesso: false, erro: 'Valor total da venda inválido para NFC-e.' });
      }
    }

    // Busca credenciais fiscais seguras no Firestore quando Service Account estiver configurada
    let tokenDoFirestore = '';
    let provedorFirestore = '';
    let nuvemIdFirestore = '';
    let nuvemSecretFirestore = '';
    let contoraTokenFirestore = '';
    let contoraEmpresaFirestore = '';
    let contoraUrlFirestore = '';
    const lojaParaBuscar = lojaIdBody || claims?.lojaId || '';
    if (serviceAccount && lojaParaBuscar) {
      try {
        const accessToken = await obterAccessTokenAdmin(serviceAccount);
        const lojaDoc = await lerDocFirestoreAdmin(
          projectId,
          accessToken,
          `supermercados/${encodeURIComponent(lojaParaBuscar)}`
        );
        provedorFirestore = String(lojaDoc?.configFiscal?.provedorFiscal || '').trim();
        tokenDoFirestore = String(lojaDoc?.configFiscal?.tokenFocusNfe || '').trim();
        nuvemIdFirestore = String(lojaDoc?.configFiscal?.nuvemFiscalClientId || '').trim();
        nuvemSecretFirestore = String(lojaDoc?.configFiscal?.nuvemFiscalClientSecret || '').trim();
        contoraTokenFirestore = String(lojaDoc?.configFiscal?.fiscalContoraToken || '').trim();
        contoraEmpresaFirestore = String(lojaDoc?.configFiscal?.fiscalContoraEmpresaId || '').trim();
        contoraUrlFirestore = String(lojaDoc?.configFiscal?.fiscalContoraBaseUrl || '').trim();
      } catch {}
    }

    const provedorSolicitado = String(provedorBody || provedorFirestore || 'focus_nfe').trim();
    const provedorFinal =
      provedorSolicitado === 'nuvem_fiscal'
        ? 'nuvem_fiscal'
        : provedorSolicitado === 'fiscal_contora'
          ? 'fiscal_contora'
          : 'focus_nfe';

    if (provedorFinal === 'fiscal_contora') {
      const tokenContora =
        acao === 'testar_conexao'
          ? String(contoraTokenBody || tokenFocusNfe || '').trim() || contoraTokenFirestore
          : contoraTokenFirestore || (!serviceAccount ? String(contoraTokenBody || tokenFocusNfe || '').trim() : '');
      const empresaContora =
        String(contoraEmpresaBody || contoraEmpresaFirestore || '').trim();
      const usandoTokenFirestore = Boolean(contoraTokenFirestore && tokenContora === contoraTokenFirestore);
      const baseContora = validarUrlBaseContoraSegura(
        (usandoTokenFirestore ? contoraUrlFirestore : contoraUrlBody || contoraUrlFirestore) ||
          'https://fiscal.contora.com.br'
      );

      if (!tokenContora) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Token / API Key da Fiscal Contora não configurado para esta loja.',
        });
      }

      const headersContora = {
        Authorization: `Bearer ${tokenContora}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };

      const extrairDadosContora = (json) => (json && typeof json === 'object' && json.data ? json.data : json || {});
      const extrairErroContora = (json, statusCode, fallback) =>
        json?.message || json?.error?.message || json?.erro || `${fallback} (HTTP ${statusCode})`;

      if (acao === 'testar_conexao') {
        const respLista = await fetch(`${baseContora}/api/v1/companies`, {
          method: 'GET',
          headers: headersContora,
        });
        const dataLista = await respLista.json().catch(() => ({}));
        if (respLista.status === 401 || respLista.status === 403) {
          return res.status(200).json({
            sucesso: false,
            erro: 'Token / API Key da Fiscal Contora inválido ou sem permissão.',
            detalhe: dataLista,
          });
        }
        if (!respLista.ok) {
          return res.status(200).json({
            sucesso: false,
            erro: extrairErroContora(dataLista, respLista.status, 'Falha ao conectar na Fiscal Contora'),
            detalhe: dataLista,
          });
        }

        const cnpj = limparDigitos(body.cnpj);
        if (empresaContora || cnpj) {
          const urlEmp = empresaContora
            ? `${baseContora}/api/v1/companies/${encodeURIComponent(empresaContora)}`
            : `${baseContora}/api/v1/companies/by-document/${cnpj}`;
          const respEmp = await fetch(urlEmp, { method: 'GET', headers: headersContora });
          const dataEmp = await respEmp.json().catch(() => ({}));
          if (respEmp.status === 404) {
            return res.status(200).json({
              sucesso: true,
              aviso:
                'Token Fiscal Contora válido! Porém esta empresa/CNPJ ainda não está cadastrada na sua conta Fiscal Contora (cadastre a empresa, CSC e Certificado A1 no painel da Contora).',
              ambiente,
              detalhe: dataEmp,
            });
          }
          if (respEmp.ok) {
            const emp = extrairDadosContora(dataEmp);
            return res.status(200).json({
              sucesso: true,
              ambiente,
              mensagem: `Conexão e empresa confirmadas na Fiscal Contora${emp?.legal_name || emp?.name ? ` (${emp.legal_name || emp.name})` : ''}!`,
              detalhe: dataEmp,
            });
          }
        }

        return res.status(200).json({
          sucesso: true,
          ambiente,
          mensagem: `Conexão confirmada com a Fiscal Contora (${ambiente === 'producao' ? 'Produção' : 'Homologação'}).`,
          detalhe: dataLista,
        });
      }

      if (acao === 'consultar') {
        const ref = String(body.ref || '').trim();
        if (!ref) return res.status(400).json({ sucesso: false, erro: 'Referência da NFC-e inválida.' });
        const [compPart, docPart] = ref.includes(':') ? ref.split(':', 2) : [empresaContora, ref];
        if (!compPart || !docPart) {
          return res.status(400).json({
            sucesso: false,
            erro: 'Informe o ID da Empresa na Fiscal Contora para consultar esta NFC-e.',
          });
        }
        const resp = await fetch(
          `${baseContora}/api/v1/companies/${encodeURIComponent(compPart)}/nfe/drafts/${encodeURIComponent(docPart)}/status`,
          { method: 'GET', headers: headersContora }
        );
        const dataJson = await resp.json().catch(() => ({}));
        const d = extrairDadosContora(dataJson);
        const stBruto = String(d?.status || d?.document_status || '').toLowerCase();
        const statusNorm =
          stBruto === 'authorized' || stBruto === 'autorizado'
            ? 'autorizado'
            : stBruto === 'cancelled' || stBruto === 'canceled' || stBruto === 'cancelado'
              ? 'cancelado'
              : stBruto === 'rejected' || stBruto === 'rejeitado' || stBruto === 'error' || stBruto === 'erro' || !resp.ok
                ? 'erro_autorizacao'
                : 'processando_autorizacao';
        return res.status(200).json({
          sucesso: resp.ok && statusNorm !== 'erro_autorizacao',
          ref,
          ambiente,
          status: statusNorm,
          numero: d?.number || d?.numero ? String(d.number || d.numero) : undefined,
          serie: d?.series || d?.serie ? String(d.series || d.serie) : undefined,
          chave: d?.access_key || d?.chave_nfe || d?.chave || undefined,
          danfeUrl: d?.danfe_url || d?.pdf_url || d?.caminho_danfe || undefined,
          xmlUrl: d?.xml_url || d?.caminho_xml || undefined,
          qrcodeUrl: d?.qrcode_url || undefined,
          mensagemSefaz: d?.sefaz_message || d?.mensagem_sefaz || dataJson?.message || undefined,
          erro:
            statusNorm === 'erro_autorizacao'
              ? d?.sefaz_message || d?.mensagem_sefaz || extrairErroContora(dataJson, resp.status, 'Erro ao consultar NFC-e na Fiscal Contora')
              : undefined,
        });
      }

      if (acao === 'cancelar') {
        const ref = String(body.ref || '').trim();
        const justificativa = String(body.justificativa || '').trim();
        if (!ref || justificativa.length < 15) {
          return res.status(400).json({
            sucesso: false,
            erro: 'Referência e justificativa (mínimo 15 caracteres) são obrigatórias para cancelar NFC-e.',
          });
        }
        const [compPart, docPart] = ref.includes(':') ? ref.split(':', 2) : [empresaContora, ref];
        if (!compPart || !docPart) {
          return res.status(400).json({
            sucesso: false,
            erro: 'ID da Empresa na Fiscal Contora ausente para cancelar esta NFC-e.',
          });
        }
        const resp = await fetch(
          `${baseContora}/api/v1/companies/${encodeURIComponent(compPart)}/nfe/drafts/${encodeURIComponent(docPart)}/cancel`,
          {
            method: 'POST',
            headers: { ...headersContora, 'Idempotency-Key': `cancel-${docPart}-${Date.now()}` },
            body: JSON.stringify({ reason: justificativa }),
          }
        );
        const dataJson = await resp.json().catch(() => ({}));
        return res.status(200).json({
          sucesso: resp.ok,
          ref,
          status: resp.ok ? 'cancelado' : 'erro_autorizacao',
          mensagemSefaz: dataJson?.message || (resp.ok ? 'Cancelamento enfileirado na Fiscal Contora.' : undefined),
          erro: !resp.ok ? extrairErroContora(dataJson, resp.status, 'Erro ao cancelar NFC-e na Fiscal Contora') : undefined,
        });
      }

      if (acao === 'emitir') {
        const ref = String(body.ref || '').trim();
        const venda = body.venda;
        const emitente = body.emitente || {};
        const padroes = body.padroes || {};
        if (!ref || !venda || !Array.isArray(venda.itens) || venda.itens.length === 0) {
          return res.status(400).json({ sucesso: false, erro: 'Dados da venda incompletos para emissão.' });
        }

        let companyIdContora = empresaContora;
        if (!companyIdContora) {
          const cnpjEmitente = limparDigitos(emitente.cnpj);
          if (!cnpjEmitente) {
            return res.status(400).json({
              sucesso: false,
              erro: 'CNPJ da loja ou ID da Empresa na Fiscal Contora não informado.',
            });
          }
          const respEmp = await fetch(
            `${baseContora}/api/v1/companies/by-document/${cnpjEmitente}`,
            { method: 'GET', headers: headersContora }
          );
          const empJson = await respEmp.json().catch(() => ({}));
          const empData = extrairDadosContora(empJson);
          if (!respEmp.ok || !empData?.id) {
            return res.status(200).json({
              sucesso: false,
              status: 'erro_autorizacao',
              erro:
                respEmp.status === 404
                  ? 'CNPJ da loja ainda não cadastrado na Fiscal Contora. Cadastre a empresa, CSC e Certificado A1 no painel da Contora.'
                  : extrairErroContora(empJson, respEmp.status, 'Não foi possível localizar a empresa na Fiscal Contora'),
            });
          }
          companyIdContora = String(empData.id);
        }

        const formaPgtoMap = {
          dinheiro: '01',
          cartao_credito: '03',
          cartao_debito: '04',
          pix: '17',
          fiado: '05',
        };
        const cpfDest = limparDigitos(body.cpfNaNota);
        const numeroNota = Number(emitente.proximoNumeroNfce || Date.now().toString().slice(-6));
        const serieNota = Number(emitente.serieNfce || 1);

        const payloadDraft = {
          document_type: 'nfce',
          payload: {
            number: numeroNota,
            series: serieNota,
            nature_operation: 'Venda ao consumidor',
            operation_type: 'saida',
            consumer_final: true,
            presence_indicator: 1,
            ...(cpfDest
              ? {
                  recipient: {
                    name: 'Consumidor Final',
                    document: cpfDest,
                    state_registration_indicator: 9,
                  },
                }
              : {}),
            items: venda.itens.map((it, idx) => ({
              code: String(it.codigo || `ITEM_${idx + 1}`),
              name: String(it.nome || 'Produto').slice(0, 120),
              ncm: limparDigitos(it.ncm || padroes.ncmPadrao || '21069090').padEnd(8, '0').slice(0, 8),
              cfop: limparDigitos(it.cfop || padroes.cfopPadrao || '5102').slice(0, 4),
              unit: String(it.unidade_medida || padroes.unidadePadrao || 'UN').slice(0, 6),
              quantity: Number(it.quantidade || 1),
              unit_price: Number(it.preco_unitario || 0),
              taxes: {
                icms: {
                  code: String(it.csosn || padroes.csosnPadrao || '102'),
                  origin: Number(it.origem_fiscal || 0),
                },
                pis: { code: '49', aliquot: 0 },
                cofins: { code: '49', aliquot: 0 },
              },
            })),
            payments: [
              {
                method: formaPgtoMap[String(venda.formaPagamento || 'dinheiro')] || '99',
                amount: Number(venda.valorTotal || 0),
              },
            ],
          },
        };

        const respDraft = await fetch(
          `${baseContora}/api/v1/companies/${encodeURIComponent(companyIdContora)}/nfe/drafts`,
          {
            method: 'POST',
            headers: { ...headersContora, 'Idempotency-Key': ref },
            body: JSON.stringify(payloadDraft),
          }
        );
        const draftJson = await respDraft.json().catch(() => ({}));
        const draftData = extrairDadosContora(draftJson);
        const documentId = String(draftData?.id || draftData?.document_id || '').trim();
        if (!respDraft.ok || !documentId) {
          return res.status(200).json({
            sucesso: false,
            ref,
            ambiente,
            status: 'erro_autorizacao',
            erro: extrairErroContora(draftJson, respDraft.status, 'Erro ao criar rascunho da NFC-e na Fiscal Contora'),
          });
        }

        const respDispatch = await fetch(
          `${baseContora}/api/v1/companies/${encodeURIComponent(companyIdContora)}/nfe/drafts/${encodeURIComponent(documentId)}/dispatch`,
          {
            method: 'POST',
            headers: { ...headersContora, 'Idempotency-Key': `dispatch-${ref}` },
          }
        );
        const dispatchJson = await respDispatch.json().catch(() => ({}));
        const dispData = extrairDadosContora(dispatchJson);
        const refCompleta = `${companyIdContora}:${documentId}`;
        const stBruto = String(dispData?.status || dispData?.document_status || '').toLowerCase();
        const statusNorm =
          stBruto === 'authorized' || stBruto === 'autorizado'
            ? 'autorizado'
            : stBruto === 'rejected' || stBruto === 'rejeitado' || stBruto === 'error' || stBruto === 'erro' || !respDispatch.ok
              ? 'erro_autorizacao'
              : 'processando_autorizacao';

        return res.status(200).json({
          sucesso: respDispatch.ok && statusNorm !== 'erro_autorizacao',
          ref: refCompleta,
          ambiente,
          status: statusNorm,
          numero: dispData?.number ? String(dispData.number) : String(numeroNota),
          serie: dispData?.series ? String(dispData.series) : String(serieNota),
          chave: dispData?.access_key || dispData?.chave_nfe || undefined,
          danfeUrl: dispData?.danfe_url || dispData?.pdf_url || undefined,
          xmlUrl: dispData?.xml_url || undefined,
          qrcodeUrl: dispData?.qrcode_url || undefined,
          mensagemSefaz: dispData?.sefaz_message || dispatchJson?.message || undefined,
          erro:
            statusNorm === 'erro_autorizacao'
              ? dispData?.sefaz_message || extrairErroContora(dispatchJson, respDispatch.status, 'Erro ao transmitir NFC-e na Fiscal Contora')
              : undefined,
        });
      }
    }

    if (provedorFinal === 'nuvem_fiscal') {
      const clientId =
        acao === 'testar_conexao'
          ? String(nuvemIdBody || '').trim() || nuvemIdFirestore
          : nuvemIdFirestore || (!serviceAccount ? String(nuvemIdBody || '').trim() : '');
      const clientSecret =
        acao === 'testar_conexao'
          ? String(nuvemSecretBody || '').trim() || nuvemSecretFirestore
          : nuvemSecretFirestore || (!serviceAccount ? String(nuvemSecretBody || '').trim() : '');
      const tokenDireto =
        acao === 'testar_conexao'
          ? String(tokenFocusNfe || '').trim() || tokenDoFirestore
          : tokenDoFirestore || (!serviceAccount ? String(tokenFocusNfe || '').trim() : '');

      let bearerNuvem = tokenDireto;
      if (clientId && clientSecret) {
        const tokenResp = await fetch('https://auth.nuvemfiscal.com.br/oauth/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'nfce empresa',
          }).toString(),
        });
        const tokenJson = await tokenResp.json().catch(() => ({}));
        if (!tokenResp.ok || !tokenJson?.access_token) {
          return res.status(200).json({
            sucesso: false,
            erro:
              tokenJson?.error_description ||
              tokenJson?.message ||
              'Falha ao autenticar Client ID / Client Secret na Nuvem Fiscal.',
          });
        }
        bearerNuvem = String(tokenJson.access_token);
      }

      if (!bearerNuvem) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Credenciais da Nuvem Fiscal não configuradas (informe Client ID + Client Secret ou Token).',
        });
      }

      const baseNuvem =
        ambiente === 'producao'
          ? 'https://api.nuvemfiscal.com.br'
          : 'https://api.sandbox.nuvemfiscal.com.br';
      const headersNuvem = {
        Authorization: `Bearer ${bearerNuvem}`,
        'Content-Type': 'application/json',
      };

      if (acao === 'testar_conexao') {
        const cnpj = limparDigitos(body.cnpj);
        const url = cnpj ? `${baseNuvem}/empresas/${cnpj}` : `${baseNuvem}/empresas`;
        const resp = await fetch(url, { method: 'GET', headers: headersNuvem });
        const data = await resp.json().catch(() => ({}));
        if (resp.status === 401 || resp.status === 403) {
          return res.status(200).json({
            sucesso: false,
            erro: 'Credenciais Nuvem Fiscal inválidas ou sem permissão para este ambiente.',
            detalhe: data,
          });
        }
        if (resp.status === 404 && cnpj) {
          return res.status(200).json({
            sucesso: true,
            aviso: 'Credenciais Nuvem Fiscal válidas! Porém este CNPJ ainda não está cadastrado na sua conta Nuvem Fiscal.',
            ambiente,
            detalhe: data,
          });
        }
        return res.status(200).json({
          sucesso: resp.ok,
          ambiente,
          mensagem: resp.ok
            ? `Conexão confirmada com a Nuvem Fiscal (${ambiente === 'producao' ? 'Produção' : 'Homologação'}).`
            : data?.error?.message || data?.message || `Resposta Nuvem Fiscal: HTTP ${resp.status}`,
        });
      }

      if (acao === 'consultar') {
        const ref = String(body.ref || '').trim();
        if (!ref) return res.status(400).json({ sucesso: false, erro: 'Referência da NFC-e inválida.' });
        const resp = await fetch(`${baseNuvem}/nfce/${encodeURIComponent(ref)}`, {
          method: 'GET',
          headers: headersNuvem,
        });
        const data = await resp.json().catch(() => ({}));
        const stBruto = String(data?.status || '').toLowerCase();
        const statusNorm =
          stBruto === 'autorizado'
            ? 'autorizado'
            : stBruto === 'cancelado'
              ? 'cancelado'
              : stBruto === 'rejeitado' || stBruto === 'erro' || !resp.ok
                ? 'erro_autorizacao'
                : 'processando_autorizacao';
        return res.status(200).json({
          sucesso: resp.ok && statusNorm !== 'erro_autorizacao',
          ref: data?.id || ref,
          ambiente,
          status: statusNorm,
          numero: data?.numero ? String(data.numero) : undefined,
          serie: data?.serie ? String(data.serie) : undefined,
          chave: data?.chave || undefined,
          danfeUrl: data?.id ? `${baseNuvem}/nfce/${encodeURIComponent(data.id)}/pdf` : undefined,
          xmlUrl: data?.id ? `${baseNuvem}/nfce/${encodeURIComponent(data.id)}/xml` : undefined,
          mensagemSefaz:
            data?.autorizacao?.motivo_status || data?.error?.message || data?.mensagem || undefined,
          raw: data,
        });
      }

      if (acao === 'cancelar') {
        const ref = String(body.ref || '').trim();
        const justificativa = String(body.justificativa || '').trim();
        if (!ref) return res.status(400).json({ sucesso: false, erro: 'Referência da NFC-e inválida.' });
        if (justificativa.length < 15) {
          return res.status(400).json({
            sucesso: false,
            erro: 'A justificativa de cancelamento na SEFAZ precisa ter pelo menos 15 caracteres.',
          });
        }
        const resp = await fetch(`${baseNuvem}/nfce/${encodeURIComponent(ref)}/cancelamento`, {
          method: 'POST',
          headers: headersNuvem,
          body: JSON.stringify({ justificativa }),
        });
        const data = await resp.json().catch(() => ({}));
        const stCancel = String(data?.status || '').toLowerCase();
        const okCancel = resp.ok && (stCancel === 'registrado' || stCancel === 'pendente');
        return res.status(200).json({
          sucesso: okCancel,
          status: okCancel ? 'cancelado' : 'erro',
          mensagemSefaz: data?.motivo_status || data?.error?.message || 'Solicitação processada na Nuvem Fiscal.',
          raw: data,
        });
      }

      if (acao === 'emitir') {
        const { venda, emitente, padroes = {}, cpfNaNota, ref } = body;
        if (!venda || !Array.isArray(venda.itens) || venda.itens.length === 0) {
          return res.status(400).json({ sucesso: false, erro: 'A venda não possui itens para emissão fiscal.' });
        }
        const cnpjEmit = limparDigitos(emitente?.cnpj);
        if (cnpjEmit.length !== 14) {
          return res.status(400).json({ sucesso: false, erro: 'CNPJ do emitente inválido (14 dígitos).' });
        }
        const refFinal = String(ref || `pdv_${venda.id || Date.now()}`).trim();
        const itensLista = venda.itens.map((it, idx) => {
          const qtd = Math.max(0.001, Number(it.quantidade) || 1);
          const vUnit = Math.max(0, Number(it.preco_unitario) || 0);
          const vProd = Number((qtd * vUnit).toFixed(2));
          const ncm = limparDigitos(it.ncm || padroes.ncmPadrao || '21069090').padEnd(8, '0').slice(0, 8);
          const cfop = limparDigitos(it.cfop || padroes.cfopPadrao || '5102').slice(0, 4) || '5102';
          const csosn = limparDigitos(it.csosn || padroes.csosnPadrao || '102') || '102';
          const eanRaw = limparDigitos(it.codigo_barras || it.codigo);
          const gtin = [8, 12, 13, 14].includes(eanRaw.length) ? eanRaw : 'SEM GTIN';
          return {
            nItem: idx + 1,
            prod: {
              cProd: String(it.codigo || `ITEM${idx + 1}`).slice(0, 60),
              cEAN: gtin,
              xProd: String(it.nome || 'Produto').slice(0, 120),
              NCM: ncm,
              CFOP: cfop,
              uCom: String(it.unidade_medida || padroes.unidadePadrao || 'UN').slice(0, 6).toUpperCase(),
              qCom: qtd,
              vUnCom: vUnit,
              vProd,
              cEANTrib: gtin,
              uTrib: String(it.unidade_medida || padroes.unidadePadrao || 'UN').slice(0, 6).toUpperCase(),
              qTrib: qtd,
              vUnTrib: vUnit,
              indTot: 1,
            },
            imposto: {
              ICMS: montarIcmsNuvemFiscal(
                Number(emitente?.regimeTributario || 1),
                it.origem_fiscal || 0,
                csosn
              ),
              PIS: { PISOutr: { CST: '99', vBC: 0, pPIS: 0, vPIS: 0 } },
              COFINS: { COFINSOutr: { CST: '99', vBC: 0, pCOFINS: 0, vCOFINS: 0 } },
            },
          };
        });
        const totalProd = Number(itensLista.reduce((acc, i) => acc + i.prod.vProd, 0).toFixed(2));
        const taxaEntregaNuvem = Math.max(0, Number(venda?.taxaEntrega || 0));
        const acrescimoNuvem = Math.max(0, Number(venda?.acrescimo || 0));
        const vOutroTotalNuvem = Number((taxaEntregaNuvem + acrescimoNuvem).toFixed(2));
        const totalVenda = Number(
          (Number.isFinite(Number(venda.valorTotal)) ? Number(venda.valorTotal) : totalProd + vOutroTotalNuvem).toFixed(2)
        );
        const descontoExplicitoNuvem = Number(venda?.desconto);
        const descontoCalculadoNuvem =
          Number.isFinite(descontoExplicitoNuvem) && descontoExplicitoNuvem > 0
            ? descontoExplicitoNuvem
            : Math.max(0, totalProd + vOutroTotalNuvem - totalVenda);
        const descontoTotalNuvem = Number(
          Math.min(totalProd, Math.max(0, descontoCalculadoNuvem)).toFixed(2)
        );

        if (descontoTotalNuvem > 0 && totalProd > 0) {
          let restanteDesc = descontoTotalNuvem;
          const aloc = itensLista.map((itemDet) => {
            const raw = Math.min(
              itemDet.prod.vProd,
              Number(((itemDet.prod.vProd / totalProd) * descontoTotalNuvem).toFixed(2))
            );
            restanteDesc = Number((restanteDesc - raw).toFixed(2));
            return raw;
          });
          if (restanteDesc > 0) {
            for (let i = aloc.length - 1; i >= 0 && restanteDesc > 0; i -= 1) {
              const margem = Number((itensLista[i].prod.vProd - aloc[i]).toFixed(2));
              if (margem <= 0) continue;
              const add = Math.min(margem, restanteDesc);
              aloc[i] = Number((aloc[i] + add).toFixed(2));
              restanteDesc = Number((restanteDesc - add).toFixed(2));
            }
          } else if (restanteDesc < 0) {
            let excesso = Number((-restanteDesc).toFixed(2));
            for (let i = aloc.length - 1; i >= 0 && excesso > 0; i -= 1) {
              if (aloc[i] <= 0) continue;
              const sub = Math.min(aloc[i], excesso);
              aloc[i] = Number((aloc[i] - sub).toFixed(2));
              excesso = Number((excesso - sub).toFixed(2));
            }
          }
          itensLista.forEach((itemDet, idx) => {
            if (aloc[idx] > 0) {
              itemDet.prod.vDesc = aloc[idx];
            }
          });
        }

        if (vOutroTotalNuvem > 0 && totalProd > 0) {
          let outroAcumulado = 0;
          itensLista.forEach((itemDet, idx) => {
            const outroItem =
              idx === itensLista.length - 1
                ? Number(Math.max(0, vOutroTotalNuvem - outroAcumulado).toFixed(2))
                : Number(((itemDet.prod.vProd / totalProd) * vOutroTotalNuvem).toFixed(2));
            outroAcumulado = Number((outroAcumulado + outroItem).toFixed(2));
            if (outroItem > 0) {
              itemDet.prod.vOutro = outroItem;
            }
          });
        }
        const docDest = limparDigitos(cpfNaNota);
        const formaMap = { dinheiro: '01', cartao_credito: '03', cartao_debito: '04', pix: '17', fiado: '05' };
        const tPag = formaMap[venda.formaPagamento] || '99';

        const ufEmit = String(emitente?.uf || 'SP').toUpperCase().slice(0, 2);
        const cUfEmit = UF_PARA_CODIGO_IBGE[ufEmit] || 35;
        const cMunEmit = Number(limparDigitos(emitente?.codigoMunicipioIbge) || `${cUfEmit}00000`);
        const isDeliveryNfce = Boolean(venda?.origem === 'delivery' || Number(venda?.taxaEntrega || 0) > 0);
        const nNfEmitido = Number(emitente?.proximoNumeroNfce) || 1;

        const payloadNuvem = {
          ambiente: ambiente === 'producao' ? 'producao' : 'homologacao',
          referencia: refFinal,
          infNFe: {
            versao: '4.00',
            ide: {
              cUF: cUfEmit,
              natOp: 'VENDA A CONSUMIDOR',
              mod: 65,
              serie: Number(emitente?.serieNfce) || 1,
              nNF: nNfEmitido,
              dhEmi: formatarDataIsoBrasil(),
              tpNF: 1,
              idDest: 1,
              cMunFG: cMunEmit,
              tpImp: 4,
              tpEmis: 1,
              tpAmb: ambiente === 'producao' ? 1 : 2,
              finNFe: 1,
              indFinal: 1,
              indPres: isDeliveryNfce ? 4 : 1,
              procEmi: 0,
              verProc: 'EstoqueMobile 1.0',
            },
            emit: {
              CNPJ: cnpjEmit,
              xNome: String(emitente?.razaoSocial || 'ESTABELECIMENTO').slice(0, 60),
              xFant: String(emitente?.nomeFantasia || emitente?.razaoSocial || 'ESTABELECIMENTO').slice(0, 60),
              enderEmit: {
                xLgr: String(emitente?.logradouro || 'Rua Principal').slice(0, 60),
                nro: String(emitente?.numero || 'S/N').slice(0, 60),
                xBairro: String(emitente?.bairro || 'Centro').slice(0, 60),
                cMun: cMunEmit,
                xMun: String(emitente?.municipio || 'Sao Paulo').slice(0, 60),
                UF: ufEmit,
                CEP: limparDigitos(emitente?.cep).padEnd(8, '0').slice(0, 8),
              },
              IE: limparDigitos(emitente?.inscricaoEstadual),
              CRT: Number(emitente?.regimeTributario || 1),
            },
            ...(docDest.length === 11
              ? { dest: { CPF: docDest, indIEDest: 9 } }
              : docDest.length === 14
                ? { dest: { CNPJ: docDest, indIEDest: 9 } }
                : {}),
            det: itensLista,
            total: {
              ICMSTot: {
                vBC: 0,
                vICMS: 0,
                vICMSDeson: 0,
                vFCP: 0,
                vBCST: 0,
                vST: 0,
                vFCPST: 0,
                vFCPSTRet: 0,
                vProd: totalProd,
                vFrete: 0,
                vSeg: 0,
                vDesc: descontoTotalNuvem,
                vII: 0,
                vIPI: 0,
                vIPIDevol: 0,
                vPIS: 0,
                vCOFINS: 0,
                vOutro: vOutroTotalNuvem,
                vNF: totalVenda,
              },
            },
            transp: { modFrete: 9 },
            pag: {
              detPag: [{ tPag, vPag: totalVenda }],
            },
          },
        };

        const resp = await fetch(`${baseNuvem}/nfce`, {
          method: 'POST',
          headers: headersNuvem,
          body: JSON.stringify(payloadNuvem),
        });
        const data = await resp.json().catch(() => ({}));
        const stBruto = String(data?.status || '').toLowerCase();
        const statusRet =
          stBruto === 'autorizado'
            ? 'autorizado'
            : stBruto === 'rejeitado' || stBruto === 'erro' || !resp.ok
              ? 'erro_autorizacao'
              : 'processando_autorizacao';

        if (resp.ok && statusRet !== 'erro_autorizacao' && serviceAccount && lojaParaBuscar) {
          try {
            const accessTokenInc = await obterAccessTokenAdmin(serviceAccount);
            await incrementarProximoNumeroNfceAdmin(
              projectId,
              accessTokenInc,
              lojaParaBuscar,
              Number(data?.numero || nNfEmitido)
            );
          } catch {}
        }

        return res.status(200).json({
          sucesso: resp.ok && statusRet !== 'erro_autorizacao',
          ref: data?.id || refFinal,
          ambiente,
          status: statusRet,
          numero: data?.numero ? String(data.numero) : undefined,
          serie: data?.serie ? String(data.serie) : undefined,
          chave: data?.chave || undefined,
          danfeUrl: data?.id ? `${baseNuvem}/nfce/${encodeURIComponent(data.id)}/pdf` : undefined,
          xmlUrl: data?.id ? `${baseNuvem}/nfce/${encodeURIComponent(data.id)}/xml` : undefined,
          mensagemSefaz:
            data?.autorizacao?.motivo_status || data?.error?.message || data?.mensagem || undefined,
          raw: data,
        });
      }

      return res.status(400).json({ sucesso: false, erro: `Ação fiscal desconhecida: ${acao}` });
    }

    let token = '';
    if (acao === 'testar_conexao') {
      token = String(tokenFocusNfe || '').trim() || tokenDoFirestore;
    } else {
      token =
        tokenDoFirestore ||
        (!serviceAccount ? String(tokenFocusNfe || '').trim() : '');
    }

    if (!token) {
      return res.status(400).json({
        sucesso: false,
        erro: 'Token da Focus NFe não configurado para esta loja. Salve o token nas Configurações Fiscais antes de emitir.',
      });
    }

    const baseUrl = getBaseUrl(ambiente);
    const authHeader = 'Basic ' + Buffer.from(`${token}:`).toString('base64');

    // 1. TESTAR CONEXÃO / VALIDAR CREDENCIAIS NA FOCUS NFE
    if (acao === 'testar_conexao') {
      const cnpj = limparDigitos(body.cnpj);
      const url = cnpj ? `${baseUrl}/v2/empresas/${cnpj}` : `${baseUrl}/v2/hooks`;
      const resp = await fetch(url, {
        method: 'GET',
        headers: { Authorization: authHeader },
      });
      const text = await resp.text();
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }

      if (resp.status === 401 || resp.status === 403) {
        return res.status(200).json({
          sucesso: false,
          erro: 'Token Focus NFe inválido ou sem permissão para este ambiente.',
          detalhe: data,
        });
      }

      if (resp.status === 404 && cnpj) {
        return res.status(200).json({
          sucesso: true,
          aviso: 'Token válido! Porém este CNPJ ainda não está cadastrado na sua conta Focus NFe (ou está em outro ambiente).',
          ambiente,
          detalhe: data,
        });
      }

      return res.status(200).json({
        sucesso: resp.ok,
        ambiente,
        mensagem: resp.ok
          ? `Conexão confirmada com a Focus NFe (${ambiente === 'producao' ? 'Produção' : 'Homologação'}).`
          : data?.mensagem || `Resposta Focus NFe: HTTP ${resp.status}`,
        empresa: resp.ok ? data : undefined,
      });
    }

    // 2. CONSULTAR STATUS DE NFC-E JÁ ENVIADA
    if (acao === 'consultar') {
      const ref = String(body.ref || '').trim();
      if (!/^[a-zA-Z0-9._-]{1,120}$/.test(ref)) {
        return res.status(400).json({ sucesso: false, erro: 'Referência (ref) da NFC-e inválida.' });
      }

      const resp = await fetch(`${baseUrl}/v2/nfce/${encodeURIComponent(ref)}?completa=1`, {
        method: 'GET',
        headers: { Authorization: authHeader },
      });
      const data = await resp.json().catch(() => ({}));
      const statusConsultado =
        data.status ||
        (resp.ok ? 'processando_autorizacao' : resp.status === 422 ? 'erro_autorizacao' : undefined);

      return res.status(200).json({
        sucesso: resp.ok && statusConsultado !== 'erro_autorizacao',
        ref,
        ambiente,
        status: statusConsultado,
        numero: data.numero ? String(data.numero) : undefined,
        serie: data.serie ? String(data.serie) : undefined,
        chave: data.chave_nfe || undefined,
        danfeUrl: normalizarUrlFocus(baseUrl, data.caminho_danfe),
        xmlUrl: normalizarUrlFocus(baseUrl, data.caminho_xml_nota_fiscal),
        qrcodeUrl: data.qrcode_url || undefined,
        mensagemSefaz:
          data.mensagem_sefaz ||
          data.mensagem ||
          (!resp.ok ? `Erro HTTP ${resp.status} ao consultar NFC-e na Focus NFe.` : undefined),
        raw: data,
      });
    }

    // 3. CANCELAR NFC-E
    if (acao === 'cancelar') {
      const ref = String(body.ref || '').trim();
      const justificativa = String(body.justificativa || '').trim();
      if (!/^[a-zA-Z0-9._-]{1,120}$/.test(ref)) {
        return res.status(400).json({ sucesso: false, erro: 'Referência (ref) da NFC-e inválida.' });
      }
      if (justificativa.length < 15) {
        return res.status(400).json({
          sucesso: false,
          erro: 'A justificativa de cancelamento na SEFAZ precisa ter pelo menos 15 caracteres.',
        });
      }

      const resp = await fetch(`${baseUrl}/v2/nfce/${encodeURIComponent(ref)}`, {
        method: 'DELETE',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ justificativa }),
      });
      const data = await resp.json().catch(() => ({}));

      return res.status(200).json({
        sucesso: resp.ok && data.status === 'cancelado',
        status: data.status || 'erro',
        mensagemSefaz: data.mensagem_sefaz || data.mensagem || 'Solicitação processada.',
        raw: data,
      });
    }

    // 4. EMITIR NFC-E (MODELO 65)
    if (acao === 'emitir') {
      const { ref, emitente = {}, venda = {}, cpfNaNota = '', padroes = {} } = body;
      const refFinal = String(ref || `pdv_${Date.now()}`).trim();
      if (!refFinal || refFinal.length > 120) {
        return res.status(400).json({ sucesso: false, erro: 'Referência da NFC-e inválida ou longa demais.' });
      }
      const cnpjEmitente = limparDigitos(emitente.cnpj);

      if (cnpjEmitente.length !== 14) {
        return res.status(400).json({
          sucesso: false,
          erro: 'CNPJ da loja inválido para emissão fiscal. Verifique as Configurações Fiscais.',
        });
      }

      const itensVenda = Array.isArray(venda.itens) ? venda.itens : [];
      if (itensVenda.length === 0 || itensVenda.length > 500) {
        return res.status(400).json({
          sucesso: false,
          erro: 'Quantidade de itens inválida para emissão de NFC-e (1 a 500 itens).',
        });
      }

      const ncmPadrao = (limparDigitos(padroes.ncmPadrao) || '21069090').padEnd(8, '0').slice(0, 8);
      const cfopPadrao = limparDigitos(padroes.cfopPadrao || '5102').slice(0, 4) || '5102';
      const regimeEmitente = Number(emitente.regimeTributario || 1);
      const csosnPadrao =
        limparDigitos(padroes.csosnPadrao || (regimeEmitente === 3 ? '00' : '102')).slice(0, 3) ||
        (regimeEmitente === 3 ? '00' : '102');
      const unidadePadrao = String(padroes.unidadePadrao || 'UN').trim().toUpperCase() || 'UN';

      const descontoTotal = venda.desconto && Number(venda.desconto) > 0 ? Number(Number(venda.desconto).toFixed(2)) : 0;
      const taxaEntregaVal = venda.taxaEntrega && Number(venda.taxaEntrega) > 0 ? Number(venda.taxaEntrega) : 0;
      const acrescimoVal = venda.acrescimo && Number(venda.acrescimo) > 0 ? Number(venda.acrescimo) : 0;
      const taxaEntrega = Number((taxaEntregaVal + acrescimoVal).toFixed(2));
      const somaBrutaItens = itensVenda.reduce(
        (acc, item) => acc + Number((item.subtotal != null ? item.subtotal : Number(item.quantidade || 1) * Number(item.preco_unitario || 0)).toFixed(2)),
        0
      );
      const descontoAplicavel = Math.min(descontoTotal, somaBrutaItens);
      const brutosItens = itensVenda.map((item) => {
        const qtd = Number(item.quantidade || 1);
        const vUnit = Number(item.preco_unitario || 0);
        return Number((item.subtotal != null ? item.subtotal : qtd * vUnit).toFixed(2));
      });
      const descontosPorItem = brutosItens.map(() => 0);
      if (descontoAplicavel > 0 && somaBrutaItens > 0) {
        let restanteDescFocus = descontoAplicavel;
        for (let i = 0; i < brutosItens.length; i += 1) {
          const d = Math.min(
            brutosItens[i],
            Number(((brutosItens[i] / somaBrutaItens) * descontoAplicavel).toFixed(2))
          );
          descontosPorItem[i] = d;
          restanteDescFocus = Number((restanteDescFocus - d).toFixed(2));
        }
        if (restanteDescFocus > 0) {
          for (let i = brutosItens.length - 1; i >= 0 && restanteDescFocus > 0; i -= 1) {
            const margem = Number((brutosItens[i] - descontosPorItem[i]).toFixed(2));
            if (margem <= 0) continue;
            const add = Math.min(margem, restanteDescFocus);
            descontosPorItem[i] = Number((descontosPorItem[i] + add).toFixed(2));
            restanteDescFocus = Number((restanteDescFocus - add).toFixed(2));
          }
        } else if (restanteDescFocus < 0) {
          let excesso = Number((-restanteDescFocus).toFixed(2));
          for (let i = brutosItens.length - 1; i >= 0 && excesso > 0; i -= 1) {
            if (descontosPorItem[i] <= 0) continue;
            const sub = Math.min(descontosPorItem[i], excesso);
            descontosPorItem[i] = Number((descontosPorItem[i] - sub).toFixed(2));
            excesso = Number((excesso - sub).toFixed(2));
          }
        }
      }
      let outrasDespesasAcumuladas = 0;

      const itemsMapeados = itensVenda.map((item, idx) => {
        const qtd = Number(item.quantidade || 1);
        const vUnit = Number(item.preco_unitario || 0);
        const vBruto = brutosItens[idx];
        const ncmDigitos = limparDigitos(item.ncm);
        const ncmItem = (ncmDigitos || ncmPadrao).padEnd(8, '0').slice(0, 8);
        const cfopItem = limparDigitos(item.cfop || cfopPadrao).slice(0, 4) || cfopPadrao;
        const csosnItem = limparDigitos(item.csosn || csosnPadrao).slice(0, 3) || csosnPadrao;
        const unItem = String(item.unidade_medida || unidadePadrao).trim().toUpperCase().slice(0, 6) || 'UN';

        const objItem = {
          numero_item: idx + 1,
          codigo_produto: String(item.codigo || `ITEM${idx + 1}`).slice(0, 60),
          descricao: String(item.nome || 'PRODUTO').slice(0, 120),
          codigo_ncm: ncmItem,
          cfop: cfopItem,
          unidade_comercial: unItem,
          quantidade_comercial: qtd,
          valor_unitario_comercial: Number(vUnit.toFixed(4)),
          valor_bruto: vBruto,
          unidade_tributavel: unItem,
          quantidade_tributavel: qtd,
          valor_unitario_tributavel: Number(vUnit.toFixed(4)),
          icms_origem: Number(item.origem_fiscal || 0),
          icms_situacao_tributaria: csosnItem,
          pis_situacao_tributaria: regimeEmitente === 3 ? '49' : '07',
          cofins_situacao_tributaria: regimeEmitente === 3 ? '49' : '07',
        };

        if (descontosPorItem[idx] > 0) {
          objItem.valor_desconto = descontosPorItem[idx];
        }

        if (taxaEntrega > 0 && somaBrutaItens > 0) {
          const despItem =
            idx === itensVenda.length - 1
              ? Number(Math.max(0, taxaEntrega - outrasDespesasAcumuladas).toFixed(2))
              : Number(((vBruto / somaBrutaItens) * taxaEntrega).toFixed(2));
          outrasDespesasAcumuladas = Number((outrasDespesasAcumuladas + despItem).toFixed(2));
          if (despItem > 0) {
            objItem.valor_outras_despesas = despItem;
          }
        }

        if (item.cest) {
          objItem.cest = limparDigitos(item.cest).slice(0, 7);
        }
        return objItem;
      });

      const payloadFocus = {
        natureza_operacao: 'VENDA AO CONSUMIDOR',
        data_emissao: formatarDataIsoBrasil(),
        tipo_documento: 1,
        finalidade_emissao: 1,
        consumidor_final: 1,
        presenca_comprador: venda.origem === 'delivery' || taxaEntrega > 0 ? 4 : 1,
        cnpj_emitente: cnpjEmitente,
        nome_emitente: emitente.razaoSocial || emitente.nomeFantasia || 'ESTABELECIMENTO COMERCIAL',
        nome_fantasia_emitente: emitente.nomeFantasia || emitente.razaoSocial || undefined,
        inscricao_estadual_emitente: limparDigitos(emitente.inscricaoEstadual) || undefined,
        regime_tributario_emitente: Number(emitente.regimeTributario || 1),
        logradouro_emitente: emitente.logradouro || undefined,
        numero_emitente: emitente.numero || 'S/N',
        bairro_emitente: emitente.bairro || undefined,
        municipio_emitente: emitente.municipio || undefined,
        uf_emitente: emitente.uf ? String(emitente.uf).toUpperCase() : undefined,
        cep_emitente: limparDigitos(emitente.cep) || undefined,
        items: itemsMapeados,
        formas_pagamento: [
          {
            forma_pagamento: mapearFormaPagamentoSefaz(venda.formaPagamento),
            valor_pagamento: Number(Number(venda.valorTotal || 0).toFixed(2)),
          },
        ],
      };

      const docDest = limparDigitos(cpfNaNota);
      if (docDest.length === 11) {
        payloadFocus.cpf_destinatario = docDest;
      } else if (docDest.length === 14) {
        payloadFocus.cnpj_destinatario = docDest;
      }

      if (emitente.serieNfce) {
        payloadFocus.serie = Number(emitente.serieNfce) || 1;
      }
      if (emitente.codigoMunicipioIbge) {
        payloadFocus.codigo_municipio_emitente = limparDigitos(emitente.codigoMunicipioIbge);
      }

      if (descontoAplicavel > 0) {
        payloadFocus.valor_desconto = descontoAplicavel;
      }

      if (taxaEntrega > 0) {
        payloadFocus.valor_outras_despesas = taxaEntrega;
      }

      const resp = await fetch(`${baseUrl}/v2/nfce?ref=${encodeURIComponent(refFinal)}`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadFocus),
      });

      const data = await resp.json().catch(() => ({}));
      const statusRet = data.status || (resp.ok ? 'processando_autorizacao' : 'erro_autorizacao');

      return res.status(200).json({
        sucesso: resp.ok && statusRet !== 'erro_autorizacao',
        ref: refFinal,
        ambiente,
        status: statusRet,
        numero: data.numero ? String(data.numero) : undefined,
        serie: data.serie ? String(data.serie) : undefined,
        chave: data.chave_nfe || undefined,
        danfeUrl: normalizarUrlFocus(baseUrl, data.caminho_danfe),
        xmlUrl: normalizarUrlFocus(baseUrl, data.caminho_xml_nota_fiscal),
        qrcodeUrl: data.qrcode_url || undefined,
        mensagemSefaz:
          data.mensagem_sefaz ||
          data.mensagem ||
          (Array.isArray(data.erros) ? data.erros.map((e) => e.mensagem || e).join('; ') : undefined),
        raw: data,
      });
    }

    return res.status(400).json({ sucesso: false, erro: `Ação fiscal desconhecida: ${acao}` });
  } catch (err) {
    console.error('[API /api/nfce] Erro inesperado:', err);
    return res.status(500).json({
      sucesso: false,
      erro: err?.message || 'Erro interno ao comunicar com a Focus NFe.',
    });
  }
}
