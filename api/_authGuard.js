// Helper compartilhado de autenticação e rate limit para rotas /api/*
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const rateMap = new Map();
let cachedFirebaseApiKey = null;

const FIREBASE_WEB_API_KEY_FALLBACK = 'AIzaSyCHr0xEmgY8qQG41xyYU7T4AK8Y3ALvDnY';

function obterFirebaseWebApiKey() {
  const envKey = String(
    process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || ''
  ).trim();
  if (envKey) return envKey;
  if (cachedFirebaseApiKey !== null) return cachedFirebaseApiKey;
  try {
    const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cachedFirebaseApiKey = String(cfg?.apiKey || '').trim() || FIREBASE_WEB_API_KEY_FALLBACK;
  } catch {
    cachedFirebaseApiKey = FIREBASE_WEB_API_KEY_FALLBACK;
  }
  return cachedFirebaseApiKey;
}

function compararTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function parseCookies(req) {
  const raw = String(req?.headers?.cookie || '');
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

export function verificarCookieUsuarioAuth(req) {
  const masterSecret = String(process.env.MASTER_PORTAL_TOKEN || '').trim();
  const hmacSecret = String(process.env.SENHA_PEPPER || masterSecret || '').trim();
  if (!hmacSecret) return null;

  const cookies = parseCookies(req);
  const cookieVal = cookies.em_usuario_auth;
  if (!cookieVal || typeof cookieVal !== 'string' || !cookieVal.includes('.')) return null;
  const [payload, sig] = cookieVal.split('.');
  if (!payload || !sig) return null;
  const esperado = crypto.createHmac('sha256', hmacSecret).update(payload).digest('base64url');
  if (!compararTempoConstante(sig, esperado)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (
      !parsed ||
      parsed.type !== 'usuario_auth' ||
      !parsed.uid ||
      !parsed.role ||
      Number(parsed.exp || 0) <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function verificarFirebaseIdTokenBearer(req) {
  const authHeader = String(req?.headers?.authorization || '').trim();
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 20) return null;

  const apiKey = obterFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user?.localId) return null;
    let claims = {};
    try {
      if (user.customAttributes) claims = JSON.parse(user.customAttributes);
    } catch {}
    const isMasterClaim = Boolean(
      claims.isMaster ||
        claims.is_master ||
        (String(user.email || '').toLowerCase() === 'musuario688@gmail.com' && Boolean(user.emailVerified))
    );
    return {
      type: 'firebase_bearer',
      uid: user.localId,
      role: String(claims.role || (isMasterClaim ? 'dona_app' : '')),
      is_master: isMasterClaim,
      lojaId: claims.lojaId ? String(claims.lojaId) : null,
      operadorId: claims.operadorId ? String(claims.operadorId) : null,
    };
  } catch {
    return null;
  }
}

export async function exigirSessaoApi(req, res) {
  const sessaoCookie = verificarCookieUsuarioAuth(req);
  if (sessaoCookie) return sessaoCookie;

  const sessaoBearer = await verificarFirebaseIdTokenBearer(req);
  if (sessaoBearer) return sessaoBearer;

  res.status(401).json({
    ok: false,
    sucesso: false,
    erro: 'Sessão não autenticada ou expirada. Faça login novamente.',
  });
  return null;
}

export function checarRateLimitSimples(req, maxReq = 45, janelaMs = 60 * 1000) {
  const ip = String(
    req?.headers?.['x-vercel-forwarded-for'] ||
      req?.headers?.['x-real-ip'] ||
      req?.headers?.['x-forwarded-for'] ||
      req?.socket?.remoteAddress ||
      'local'
  )
    .split(',')[0]
    .trim();
  const agora = Date.now();
  const reg = rateMap.get(ip) || { count: 0, resetEm: agora + janelaMs };
  if (agora > reg.resetEm) {
    reg.count = 0;
    reg.resetEm = agora + janelaMs;
  }
  reg.count += 1;
  rateMap.set(ip, reg);
  if (rateMap.size > 1000) {
    for (const [k, v] of rateMap.entries()) {
      if (agora > v.resetEm) rateMap.delete(k);
    }
  }
  return reg.count <= maxReq;
}
