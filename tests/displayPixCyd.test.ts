import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import displayPixHandler from '../api/display-pix.js';
import { serializarComandoDisplayUsb } from '../src/utils/displayPixProtocol.ts';
import { gerarPayloadPix } from '../src/utils/pixUtils.ts';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const PEPPER_TESTE = 'pepper_teste_display_cyd_259';
const envOriginalSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const envOriginalPepper = process.env.SENHA_PEPPER;
const fetchOriginal = globalThis.fetch;

type DocFake = Record<string, unknown>;
const firestoreFake = new Map<string, DocFake>();
let mpPaymentStatusMock: 'pending' | 'approved' = 'pending';
let ultimoMpIdGerado = '9911223344';

function criarCookieSessao(lojaId: string, role = 'admin_loja', isMaster = false): string {
  const payload = Buffer.from(
    JSON.stringify({
      type: 'usuario_auth',
      uid: `${lojaId}_${role}`,
      role,
      is_master: isMaster,
      lojaId,
      operadorId: role === 'caixa' ? 'op_1' : null,
      exp: Date.now() + 3600_000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', PEPPER_TESTE).update(payload).digest('base64url');
  return `em_usuario_auth=${encodeURIComponent(`${payload}.${sig}`)}`;
}

function paraFirestoreValue(v: unknown): unknown {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.map((it) => paraFirestoreValue(it)) } };
  }
  if (typeof v === 'object' && v) {
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = paraFirestoreValue(val);
    }
    return { mapValue: { fields } };
  }
  return undefined;
}

function extrairValorRest(v: any): unknown {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v.mapValue?.fields || {})) {
      out[k] = extrairValorRest(val);
    }
    return out;
  }
  if ('arrayValue' in v) {
    return (v.arrayValue?.values || []).map((it: any) => extrairValorRest(it));
  }
  return undefined;
}

function paraDocRest(caminho: string, doc: DocFake) {
  const fields: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(doc)) {
    if (k.startsWith('_')) continue;
    const conv = paraFirestoreValue(val);
    if (conv !== undefined) fields[k] = conv;
  }
  return {
    name: `projects/projeto-cyd/databases/(default)/documents/${caminho}`,
    fields,
    updateTime: '2026-12-05T13:00:00.000Z',
  };
}

async function invocarDisplayApi(opcoes: {
  method?: 'GET' | 'POST';
  url?: string;
  body?: Record<string, unknown>;
  cookie?: string;
  ip?: string;
}) {
  let statusCode = 200;
  let jsonBody: any = null;
  const ip = opcoes.ip || '198.51.100.99';
  const req: any = {
    method: opcoes.method || 'POST',
    url: opcoes.url || '/api/display-pix',
    headers: {
      host: 'pdv.exemplo.com.br',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': ip,
      ...(opcoes.cookie ? { cookie: opcoes.cookie } : {}),
    },
    socket: { remoteAddress: ip },
    body: opcoes.body || {},
  };
  const res: any = {
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      jsonBody = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  await displayPixHandler(req, res);
  return { statusCode, jsonBody };
}

before(() => {
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    project_id: 'projeto-cyd',
    client_email: 'cyd@projeto-cyd.iam.gserviceaccount.com',
    private_key: privateKey,
  });
  process.env.SENHA_PEPPER = PEPPER_TESTE;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);

    if (url.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok_cyd', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Mercado Pago API mocks
    if (url === 'https://api.mercadopago.com/users/me') {
      return new Response(JSON.stringify({ id: 777, nickname: 'RODRIGO_PDV', email: 'loja@teste.com' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url === 'https://api.mercadopago.com/v1/payments' && (init?.method || '').toUpperCase() === 'POST') {
      return new Response(
        JSON.stringify({
          id: ultimoMpIdGerado,
          status: 'pending',
          point_of_interaction: {
            transaction_data: {
              qr_code: '00020101021226580014br.gov.bcb.pix0136mp-dinamico-teste-12345204000053039865802BR6304ABCD',
            },
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.startsWith('https://api.mercadopago.com/v1/payments/')) {
      return new Response(
        JSON.stringify({
          id: ultimoMpIdGerado,
          status: mpPaymentStatusMock,
          status_detail: mpPaymentStatusMock === 'approved' ? 'accredited' : 'pending_waiting_transfer',
          transaction_amount: 42.5,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Firestore REST mocks
    if (url.includes(':runQuery')) {
      const parsed = JSON.parse(String(init?.body || '{}'));
      const col = parsed?.structuredQuery?.from?.[0]?.collectionId;
      const campo = parsed?.structuredQuery?.where?.fieldFilter?.field?.fieldPath;
      const valObj = parsed?.structuredQuery?.where?.fieldFilter?.value || {};
      const alvo =
        'integerValue' in valObj ? Number(valObj.integerValue) : String(valObj.stringValue ?? '');
      const encontrados: any[] = [];
      for (const [k, d] of firestoreFake.entries()) {
        if (!k.startsWith(`${col}/`)) continue;
        if (campo && d[campo] !== alvo) continue;
        encontrados.push({ document: paraDocRest(k, d) });
      }
      return new Response(JSON.stringify(encontrados), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const marker = '/databases/(default)/documents/';
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const rest = url.slice(idx + marker.length);
      const [rawPath] = rest.split('?');
      const pathDecoded = decodeURIComponent(rawPath);
      const method = (init?.method || 'GET').toUpperCase();

      if (method === 'GET') {
        const doc = firestoreFake.get(pathDecoded);
        if (!doc) return new Response('Not found', { status: 404 });
        return new Response(JSON.stringify(paraDocRest(pathDecoded, doc)), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (method === 'PATCH') {
        const parsed = JSON.parse(String(init?.body || '{}'));
        const existente = firestoreFake.get(pathDecoded) || {};
        const patch: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(parsed.fields || {})) {
          patch[k] = extrairValorRest(val);
        }
        const atualizado: DocFake = { ...existente, ...patch };
        firestoreFake.set(pathDecoded, atualizado);
        return new Response(JSON.stringify(paraDocRest(pathDecoded, atualizado)), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Unhandled mock URL', { status: 500 });
  }) as typeof fetch;
});

after(() => {
  if (envOriginalSa === undefined) {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  } else {
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = envOriginalSa;
  }
  if (envOriginalPepper === undefined) {
    delete process.env.SENHA_PEPPER;
  } else {
    process.env.SENHA_PEPPER = envOriginalPepper;
  }
  globalThis.fetch = fetchOriginal;
});

test('seguranca multi-loja e RBAC em /api/display-pix', async () => {
  const semAuth = await invocarDisplayApi({
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  assert.equal(semAuth.statusCode, 401);

  const cookieOutraLoja = criarCookieSessao('loja_outra');
  const crossStore = await invocarDisplayApi({
    cookie: cookieOutraLoja,
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  assert.equal(crossStore.statusCode, 403);

  const cookieCaixa = criarCookieSessao('loja_rodrigo', 'caixa');
  const caixaSalvarConfig = await invocarDisplayApi({
    cookie: cookieCaixa,
    body: { acao: 'salvar_config', lojaId: 'loja_rodrigo', ativo: true },
  });
  assert.equal(caixaSalvarConfig.statusCode, 403);

  const cookieAdmin = criarCookieSessao('loja_rodrigo', 'admin_loja');
  const salvarRes = await invocarDisplayApi({
    cookie: cookieAdmin,
    body: {
      acao: 'salvar_config',
      lojaId: 'loja_rodrigo',
      ativo: true,
      nomeExibicao: 'Adega do Rodrigo',
      modoConfirmacao: 'manual',
      mpAccessToken: 'APP_USR-1234567890-SECRET-6789',
    },
  });
  assert.equal(salvarRes.statusCode, 200);
  assert.equal(salvarRes.jsonBody.config.mercadopagoConfigurado, true);
  assert.match(salvarRes.jsonBody.config.mercadopagoTokenMascarado, /\*\*\*\*6789$/);
  assert.equal('mpAccessToken' in salvarRes.jsonBody.config, false);
  assert.match(salvarRes.jsonBody.config.displayToken, /^dpx_[a-f0-9]{24,}$/);
  assert.match(salvarRes.jsonBody.config.webhookUrl, /https:\/\/pdv\.exemplo\.com\.br\/api\/display-pix\?webhook=mercadopago/);
});

test('ciclo Wi-Fi ESP32 CYD: token invalido, QR ativo, cache por rev, pago e auto-reset para livre', async () => {
  const cookieCaixa = criarCookieSessao('loja_rodrigo', 'caixa');
  const cookieAdmin = criarCookieSessao('loja_rodrigo', 'admin_loja');
  const cfgRes = await invocarDisplayApi({
    cookie: cookieAdmin,
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  const displayToken = cfgRes.jsonBody.config.displayToken as string;

  // Token invalido do ESP32 e rejeitado com 403
  const espInvalido = await invocarDisplayApi({
    method: 'GET',
    url: '/api/display-pix?token=dpx_0000000000000000000000000000',
  });
  assert.equal(espInvalido.statusCode, 403);

  // Operador de caixa pode enviar QR Code PIX estatico ao display
  const payloadPix = gerarPayloadPix({
    chavePix: '09560620169',
    nomeRecebedor: 'ADEGA DO RODRIGO',
    cidadeRecebedor: 'BRASILIA',
    valor: 35.5,
    txid: 'PDVCAIXA',
  });
  const updRes = await invocarDisplayApi({
    cookie: cookieCaixa,
    body: {
      acao: 'atualizar_display',
      lojaId: 'loja_rodrigo',
      status: 'aguardando_pix',
      valor: 35.5,
      payloadPix,
      nomeLoja: 'Adega do Rodrigo',
      txid: 'PDVCAIXA',
    },
  });
  assert.equal(updRes.statusCode, 200);

  // ESP32 consulta e recebe payload completo
  const poll1 = await invocarDisplayApi({
    method: 'GET',
    url: `/api/display-pix?token=${encodeURIComponent(displayToken)}`,
  });
  assert.equal(poll1.statusCode, 200);
  assert.equal(poll1.jsonBody.status, 'aguardando_pix');
  assert.equal(poll1.jsonBody.valor, 35.5);
  assert.equal(poll1.jsonBody.payload, payloadPix);

  // ESP32 consulta com mesmo rev -> retorna unchanged: true
  const pollMesmoRev = await invocarDisplayApi({
    method: 'GET',
    url: `/api/display-pix?token=${encodeURIComponent(displayToken)}&rev=${poll1.jsonBody.rev}`,
  });
  assert.equal(pollMesmoRev.statusCode, 200);
  assert.equal(pollMesmoRev.jsonBody.unchanged, true);

  // Finalizacao da venda envia status 'pago'
  const pagoRes = await invocarDisplayApi({
    cookie: cookieCaixa,
    body: {
      acao: 'atualizar_display',
      lojaId: 'loja_rodrigo',
      status: 'pago',
      valor: 35.5,
      nomeLoja: 'Adega do Rodrigo',
    },
  });
  assert.equal(pagoRes.statusCode, 200);

  const pollPago = await invocarDisplayApi({
    method: 'GET',
    url: `/api/display-pix?token=${encodeURIComponent(displayToken)}`,
  });
  assert.equal(pollPago.statusCode, 200);
  assert.equal(pollPago.jsonBody.status, 'pago');
  assert.equal(pollPago.jsonBody.valor, 35.5);

  // Apos janela de exibicao (8s), volta para livre automaticamente
  const estadoSalvo = firestoreFake.get('display_pix_estado/loja_rodrigo')!;
  estadoSalvo.atualizadoEm = Date.now() - 10_000;
  const pollLivre = await invocarDisplayApi({
    method: 'GET',
    url: `/api/display-pix?token=${encodeURIComponent(displayToken)}`,
  });
  assert.equal(pollLivre.statusCode, 200);
  assert.equal(pollLivre.jsonBody.status, 'livre');
});

test('Mercado Pago automatico: cria cobranca, consulta e webhook aprovam display para pago', async () => {
  mpPaymentStatusMock = 'pending';
  const cookieAdmin = criarCookieSessao('loja_rodrigo', 'admin_loja');
  const cookieCaixa = criarCookieSessao('loja_rodrigo', 'caixa');

  const testeMp = await invocarDisplayApi({
    cookie: cookieAdmin,
    body: { acao: 'testar_mercadopago', lojaId: 'loja_rodrigo' },
  });
  assert.equal(testeMp.statusCode, 200);
  assert.equal(testeMp.jsonBody.conta.nickname, 'RODRIGO_PDV');

  const criarRes = await invocarDisplayApi({
    cookie: cookieCaixa,
    body: {
      acao: 'criar_cobranca_mp',
      lojaId: 'loja_rodrigo',
      valor: 42.5,
      nomeLoja: 'Adega do Rodrigo',
    },
  });
  assert.equal(criarRes.statusCode, 200);
  assert.equal(criarRes.jsonBody.cobrancaId, ultimoMpIdGerado);
  assert.match(criarRes.jsonBody.payloadPix, /br\.gov\.bcb\.pix/);

  // Ainda pendente -> pago: false
  const consPend = await invocarDisplayApi({
    cookie: cookieCaixa,
    body: { acao: 'consultar_cobranca_mp', lojaId: 'loja_rodrigo', cobrancaId: ultimoMpIdGerado },
  });
  assert.equal(consPend.statusCode, 200);
  assert.equal(consPend.jsonBody.pago, false);

  // Webhook com segredo errado -> 403
  const whErro = await invocarDisplayApi({
    method: 'POST',
    url: '/api/display-pix?webhook=mercadopago&loja=loja_rodrigo&segredo=errado',
    body: { data: { id: ultimoMpIdGerado } },
  });
  assert.equal(whErro.statusCode, 403);

  // Webhook valido quando pagamento aprova no MP -> display vira 'pago'
  mpPaymentStatusMock = 'approved';
  const cfgDoc = firestoreFake.get('display_pix_config/loja_rodrigo')!;
  const whOk = await invocarDisplayApi({
    method: 'POST',
    url: `/api/display-pix?webhook=mercadopago&loja=loja_rodrigo&segredo=${encodeURIComponent(
      String(cfgDoc.mpWebhookToken)
    )}`,
    body: { data: { id: ultimoMpIdGerado } },
  });
  assert.equal(whOk.statusCode, 200);
  assert.equal(whOk.jsonBody.aprovado, true);
  assert.equal(firestoreFake.get('display_pix_estado/loja_rodrigo')?.status, 'pago');
});

test('protocolo USB serial CYD e arquivos de firmware existem e sao validos', () => {
  const linhaPix = serializarComandoDisplayUsb({
    cmd: 'pix',
    valor: 19.9,
    payload: '000201...CRC',
    loja: 'Adega do Rodrigo',
    txid: 'PDV1',
  });
  assert.equal(linhaPix.endsWith('\n'), true);
  const parsedPix = JSON.parse(linhaPix.trim());
  assert.equal(parsedPix.cmd, 'pix');
  assert.equal(parsedPix.valor, 19.9);
  assert.equal(parsedPix.payload, '000201...CRC');

  const linhaCfg = serializarComandoDisplayUsb({
    cmd: 'config',
    ssid: 'Loja_WiFi',
    senha: '123',
    api: 'https://pdv.exemplo.com.br/api/display-pix',
    token: 'dpx_abc',
    loja: 'Rodrigo',
  });
  assert.equal(JSON.parse(linhaCfg.trim()).cmd, 'config');

  const raiz = process.cwd();
  const pio = fs.readFileSync(path.join(raiz, 'firmware/cyd-pix-display/platformio.ini'), 'utf8');
  const mainCpp = fs.readFileSync(path.join(raiz, 'firmware/cyd-pix-display/src/main.cpp'), 'utf8');
  const ino = fs.readFileSync(
    path.join(raiz, 'firmware/cyd-pix-display/cyd_pix_display_arduino/cyd_pix_display_arduino.ino'),
    'utf8'
  );
  const readme = fs.readFileSync(path.join(raiz, 'firmware/cyd-pix-display/README.md'), 'utf8');

  assert.match(pio, /cyd_35_st7796/);
  assert.match(pio, /cyd_28_ili9341/);
  assert.match(pio, /DUSE_HSPI_PORT=1/);
  assert.match(mainCpp, /qrcode_initText/);
  assert.match(ino, /qrcode_initText/);
  assert.match(readme, /ESP32-3248S035/);
});
