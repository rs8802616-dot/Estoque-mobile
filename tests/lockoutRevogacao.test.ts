import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import handler from '../api/auth.js';
import {
  BLOQUEIO_MS,
  aplicarRevogacaoEmEstadoLockout,
  escolherEstadoLockout,
} from '../api/_lockoutUtils.js';

const TEST_MASTER_TOKEN = 'token_master_lockout_test';
const TEST_MASTER_USER = 'admin_lockout_teste';
const TEST_MASTER_PASS = 'SenhaLockoutForte#2026';
const TEST_PEPPER = 'pepper_lockout_test_seguranca';

const envOriginal = {
  MASTER_PORTAL_TOKEN: process.env.MASTER_PORTAL_TOKEN,
  MASTER_ADMIN_USER: process.env.MASTER_ADMIN_USER,
  MASTER_ADMIN_PASS: process.env.MASTER_ADMIN_PASS,
  SENHA_PEPPER: process.env.SENHA_PEPPER,
  FIREBASE_SERVICE_ACCOUNT_JSON: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
};

before(() => {
  process.env.MASTER_PORTAL_TOKEN = TEST_MASTER_TOKEN;
  process.env.MASTER_ADMIN_USER = TEST_MASTER_USER;
  process.env.MASTER_ADMIN_PASS = TEST_MASTER_PASS;
  process.env.SENHA_PEPPER = TEST_PEPPER;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
});

after(() => {
  const restaurar = (chave: keyof typeof envOriginal) => {
    const val = envOriginal[chave];
    if (val === undefined) {
      delete process.env[chave];
    } else {
      process.env[chave] = val;
    }
  };
  restaurar('MASTER_PORTAL_TOKEN');
  restaurar('MASTER_ADMIN_USER');
  restaurar('MASTER_ADMIN_PASS');
  restaurar('SENHA_PEPPER');
  restaurar('FIREBASE_SERVICE_ACCOUNT_JSON');
});

async function invocarAuth(
  body: Record<string, unknown>,
  opcoes: { ip: string; cookie?: string }
) {
  const headers: Record<string, string | string[]> = {};
  const req = {
    method: 'POST',
    headers: {
      'x-forwarded-for': opcoes.ip,
      ...(opcoes.cookie ? { cookie: opcoes.cookie } : {}),
    },
    socket: { remoteAddress: opcoes.ip },
    body,
  };

  let statusCode = 200;
  let jsonBody: Record<string, unknown> = {};

  const res = {
    setHeader(k: string, v: string | string[]) {
      headers[k] = v;
    },
    getHeader(k: string) {
      return headers[k];
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: Record<string, unknown>) {
      jsonBody = payload;
      return this;
    },
    end() {
      return this;
    },
  };

  await handler(req as any, res as any);
  return { statusCode, headers, body: jsonBody };
}

function extrairCookie(headers: Record<string, string | string[]>, nome: string): string {
  const setCookie = headers['Set-Cookie'];
  const lista = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const par = lista.find((c) => c.startsWith(`${nome}=`));
  assert.ok(par, `Cookie ${nome} deve estar presente`);
  return par.split(';')[0];
}

function criarCookieAssinadoManual(payloadObj: Record<string, unknown>, secret = TEST_PEPPER): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function obterSessaoMaster(ip: string) {
  const gateRes = await invocarAuth(
    { acao: 'validar_master_token', token: TEST_MASTER_TOKEN },
    { ip }
  );
  assert.equal(gateRes.statusCode, 200);
  const cookieGate = extrairCookie(gateRes.headers, 'em_master_sessao');

  const loginRes = await invocarAuth(
    { acao: 'autenticar_master', usuario: TEST_MASTER_USER, senha: TEST_MASTER_PASS },
    { ip, cookie: cookieGate }
  );
  assert.equal(loginRes.statusCode, 200);
  const cookieUsuario = extrairCookie(loginRes.headers, 'em_usuario_auth');
  return { cookieGate, cookieUsuario };
}

test('escolherEstadoLockout respeita limpeza mais recente no Firestore mesmo com memoria bloqueada', () => {
  const agora = 1_700_000_000_000;
  const memBloqueada = {
    tentativas: 5,
    bloqueadoAte: agora + BLOQUEIO_MS,
    atualizadoEm: agora - 10_000,
    revogadoEm: 0,
  };
  const fsLimpoRecente = {
    tentativas: 0,
    bloqueadoAte: 0,
    atualizadoEm: agora - 1_000,
    revogadoEm: agora - 1_000,
  };

  const resultado = escolherEstadoLockout(memBloqueada, fsLimpoRecente, agora, 0);
  assert.equal(resultado.tentativas, 0);
  assert.equal(resultado.bloqueadoAte, 0);
  assert.equal(resultado.segundosRestantes, 0);
});

test('aplicarRevogacaoEmEstadoLockout zera falhas antigas e preserva falhas posteriores a revogacao', () => {
  const agora = 1_700_000_100_000;
  const revogadoEm = agora - 5_000;

  const estadoAntigo = {
    tentativas: 5,
    bloqueadoAte: agora + BLOQUEIO_MS,
    atualizadoEm: revogadoEm - 100,
  };
  const limpo = aplicarRevogacaoEmEstadoLockout(estadoAntigo, revogadoEm, agora);
  assert.equal(limpo.tentativas, 0);
  assert.equal(limpo.bloqueadoAte, 0);
  assert.equal(limpo.revogadoEm, revogadoEm);

  const estadoPosterior = {
    tentativas: 2,
    bloqueadoAte: 0,
    atualizadoEm: revogadoEm + 50,
    revogadoEm,
  };
  const mantido = escolherEstadoLockout(estadoPosterior, null, agora, revogadoEm);
  assert.equal(mantido.tentativas, 2);
  assert.equal(mantido.bloqueadoAte, 0);
  assert.equal(mantido.revogadoEm, revogadoEm);
});

test('revogar_lockout exige sessao Master e retorna 403 sem autorizacao', async () => {
  const semSessao = await invocarAuth(
    { acao: 'revogar_lockout', lojaId: 'loja_rodrigo' },
    { ip: '198.51.100.10' }
  );
  assert.equal(semSessao.statusCode, 403);
  assert.equal(semSessao.body.revogado, false);

  const cookieLoja = `em_usuario_auth=${encodeURIComponent(
    criarCookieAssinadoManual({
      type: 'usuario_auth',
      uid: 'loja_rodrigo_admin',
      role: 'admin_loja',
      is_master: false,
      lojaId: 'loja_rodrigo',
      exp: Date.now() + 60_000,
    })
  )}`;
  const comSessaoLoja = await invocarAuth(
    { acao: 'revogar_lockout', lojaId: 'loja_rodrigo' },
    { ip: '198.51.100.10', cookie: cookieLoja }
  );
  assert.equal(comSessaoLoja.statusCode, 403);
  assert.equal(comSessaoLoja.body.revogado, false);
});

test('checar_status_lockout exige sessao valida da loja e bloqueia loja divergente com 403', async () => {
  const semCookie = await invocarAuth(
    { acao: 'checar_status_lockout', lojaId: 'loja_a' },
    { ip: '198.51.100.11' }
  );
  assert.equal(semCookie.statusCode, 401);

  const cookiePainelOutraLoja = `em_painel_sessao=${encodeURIComponent(
    criarCookieAssinadoManual({
      type: 'painel',
      lojaId: 'loja_b',
      lojaSlug: 'loja-b',
      papelPermitido: 'admin',
      exp: Date.now() + 60_000,
    })
  )}`;
  const lojaErrada = await invocarAuth(
    { acao: 'checar_status_lockout', lojaId: 'loja_a' },
    { ip: '198.51.100.11', cookie: cookiePainelOutraLoja }
  );
  assert.equal(lojaErrada.statusCode, 403);

  const ok = await invocarAuth(
    { acao: 'checar_status_lockout', lojaId: 'loja_b' },
    { ip: '198.51.100.11', cookie: cookiePainelOutraLoja }
  );
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.bloqueado, false);
  assert.equal(ok.body.tentativas, 0);
});

test('apos 5 falhas, revogar_lockout pelo Master desbloqueia imediatamente e novas 5 falhas voltam a bloquear no mesmo ms', async () => {
  const realNow = Date.now;
  let tempoFixo = realNow();
  Date.now = () => tempoFixo;

  try {
    const ipMaster = '198.51.100.12';
    const { cookieUsuario: cookieMasterAuth } = await obterSessaoMaster(ipMaster);

    const ipAlvo = '198.51.100.13';
    const resGateAlvo = await invocarAuth(
      { acao: 'validar_master_token', token: TEST_MASTER_TOKEN },
      { ip: ipAlvo }
    );
    const cookieGateAlvo = extrairCookie(resGateAlvo.headers, 'em_master_sessao');

    // 5 falhas seguidas no ipAlvo -> bloqueia na 5a tentativa
    for (let i = 1; i <= 4; i++) {
      const f = await invocarAuth(
        { acao: 'autenticar_master', usuario: 'err', senha: 'err' },
        { ip: ipAlvo, cookie: cookieGateAlvo }
      );
      assert.equal(f.statusCode, 401);
      assert.equal(f.body.tentativas, i);
    }
    const r5 = await invocarAuth(
      { acao: 'autenticar_master', usuario: 'err', senha: 'err' },
      { ip: ipAlvo, cookie: cookieGateAlvo }
    );
    assert.equal(r5.statusCode, 429);
    assert.equal(r5.body.bloqueado, true);

    // Master executa revogacao global
    const revRes = await invocarAuth(
      { acao: 'revogar_lockout' },
      { ip: ipMaster, cookie: cookieMasterAuth }
    );
    assert.equal(revRes.statusCode, 200);
    assert.equal(revRes.body.revogado, true);
    assert.equal(revRes.body.escopo, 'global');

    // Ainda no mesmo milissegundo (`tempoFixo` congelado), 5 novas falhas devem voltar a bloquear na 5a
    for (let i = 1; i <= 4; i++) {
      const nova = await invocarAuth(
        { acao: 'autenticar_master', usuario: 'err', senha: 'err' },
        { ip: ipAlvo, cookie: cookieGateAlvo }
      );
      assert.equal(nova.statusCode, 401);
      assert.equal(nova.body.tentativas, i);
    }
    const rebloqueio = await invocarAuth(
      { acao: 'autenticar_master', usuario: 'err', senha: 'err' },
      { ip: ipAlvo, cookie: cookieGateAlvo }
    );
    assert.equal(rebloqueio.statusCode, 429);
    assert.equal(rebloqueio.body.bloqueado, true);

    // Master revoga novamente e o login valido passa na hora
    const rev2 = await invocarAuth(
      { acao: 'revogar_lockout' },
      { ip: ipMaster, cookie: cookieMasterAuth }
    );
    assert.equal(rev2.statusCode, 200);

    const loginOk = await invocarAuth(
      { acao: 'autenticar_master', usuario: TEST_MASTER_USER, senha: TEST_MASTER_PASS },
      { ip: ipAlvo, cookie: cookieGateAlvo }
    );
    assert.equal(loginOk.statusCode, 200);
    assert.equal(loginOk.body.autenticado, true);
  } finally {
    Date.now = realNow;
  }
});

test('polling de checar_status_lockout 30 vezes em 1 minuto nao dispara o rate limit de 25 req/min do login', async () => {
  const ip = '198.51.100.14';
  const cookiePainel = `em_painel_sessao=${encodeURIComponent(
    criarCookieAssinadoManual({
      type: 'painel',
      lojaId: 'loja_rodrigo',
      lojaSlug: 'rodrigo',
      papelPermitido: 'admin',
      exp: Date.now() + 60_000,
    })
  )}`;

  for (let i = 0; i < 30; i++) {
    const statusRes = await invocarAuth(
      { acao: 'checar_status_lockout', lojaId: 'loja_rodrigo' },
      { ip, cookie: cookiePainel }
    );
    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.body.bloqueado, false);
  }

  // O bucket de login (25/min) do mesmo IP continua intacto
  const gateRes = await invocarAuth(
    { acao: 'validar_master_token', token: TEST_MASTER_TOKEN },
    { ip }
  );
  assert.equal(gateRes.statusCode, 200);
});
