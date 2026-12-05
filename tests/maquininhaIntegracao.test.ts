import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import maquininhaHandler from '../api/maquininha.js';
import {
  montarPayloadMercadoPagoPoint,
  montarPayloadStoneConnect,
  normalizarStatusMercadoPagoOrder,
  normalizarStatusStoneOrder,
} from '../api/_maquininhaUtils.js';
import {
  descreverFormaMaquininha,
  descreverProvedorMaquininha,
  isMaquininhaPronta,
  suportaFormaNaMaquininha,
} from '../src/utils/maquininhaProtocol.ts';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const PEPPER_TESTE = 'pepper_teste_maquininha_v260';
const envOriginalSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const envOriginalPepper = process.env.SENHA_PEPPER;
const fetchOriginal = globalThis.fetch;

type DocFake = Record<string, unknown>;
const firestoreFake = new Map<string, DocFake>();

let mpOrderStatusMock = 'at_terminal';
let stoneOrderStatusMock = 'pending';
let ultimoHeaderMpCancel: Record<string, string> = {};
let ultimoHeaderStoneTest: Record<string, string> = {};
let ultimoPayloadMpSetup: any = null;
let ultimoPayloadMpOrder: any = null;
let ultimoPayloadStoneOrder: any = null;
let ultimoPayloadStoneCancel: any = null;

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
    name: `projects/projeto-maq/databases/(default)/documents/${caminho}`,
    fields,
    updateTime: '2026-12-05T14:50:00.000Z',
  };
}

function headersParaRecord(headers?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  if (headers instanceof Headers) {
    headers.forEach((v, k) => {
      out[k.toLowerCase()] = v;
    });
  } else if (Array.isArray(headers)) {
    for (const [k, v] of headers) {
      out[String(k).toLowerCase()] = String(v);
    }
  } else {
    for (const [k, v] of Object.entries(headers)) {
      out[String(k).toLowerCase()] = String(v);
    }
  }
  return out;
}

async function invocarMaquininhaApi(opcoes: {
  method?: 'GET' | 'POST';
  url?: string;
  body?: Record<string, unknown>;
  cookie?: string;
  ip?: string;
}) {
  let statusCode = 200;
  let jsonBody: any = null;
  const ip = opcoes.ip || '198.51.100.77';
  const req: any = {
    method: opcoes.method || 'POST',
    url: opcoes.url || '/api/maquininha',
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
  await maquininhaHandler(req, res);
  return { statusCode, jsonBody };
}

before(() => {
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    project_id: 'projeto-maq',
    client_email: 'maq@projeto-maq.iam.gserviceaccount.com',
    private_key: privateKey,
  });
  process.env.SENHA_PEPPER = PEPPER_TESTE;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();
    const hdrs = headersParaRecord(init?.headers);

    if (url.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok_maq', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Mercado Pago API mocks
    if (url === 'https://api.mercadopago.com/users/me') {
      return new Response(JSON.stringify({ id: 555, nickname: 'LOJA_POINT', email: 'point@loja.com' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url === 'https://api.mercadopago.com/terminals/v1/list') {
      return new Response(
        JSON.stringify({
          data: {
            terminals: [
              {
                id: 'NEWLAND_N950__N950NCB123456',
                pos_id: '112233',
                store_id: '998877',
                operating_mode: 'STANDALONE',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url === 'https://api.mercadopago.com/terminals/v1/setup' && method === 'PATCH') {
      ultimoPayloadMpSetup = JSON.parse(String(init?.body || '{}'));
      return new Response(JSON.stringify(ultimoPayloadMpSetup), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url === 'https://api.mercadopago.com/v1/orders' && method === 'POST') {
      ultimoPayloadMpOrder = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          id: 'ORD01MP_TESTE_999',
          type: 'point',
          status: 'at_terminal',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url === 'https://api.mercadopago.com/v1/orders/ORD01MP_TESTE_999/cancel' && method === 'POST') {
      ultimoHeaderMpCancel = hdrs;
      return new Response(
        JSON.stringify({
          id: 'ORD01MP_TESTE_999',
          status: 'at_terminal',
        }),
        { status: 202, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.startsWith('https://api.mercadopago.com/v1/orders/') && method === 'GET') {
      return new Response(
        JSON.stringify({
          id: 'ORD01MP_TESTE_999',
          type: 'point',
          status: mpOrderStatusMock,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Stone Connect / Pagar.me API v5 mocks
    if (url.startsWith('https://api.pagar.me/core/v5/orders?size=1') && method === 'GET') {
      ultimoHeaderStoneTest = hdrs;
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url === 'https://api.pagar.me/core/v5/orders' && method === 'POST') {
      ultimoPayloadStoneOrder = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          id: 'or_stone_teste_777',
          status: 'pending',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url === 'https://api.pagar.me/core/v5/orders/or_stone_teste_777/closed' && method === 'PATCH') {
      ultimoPayloadStoneCancel = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          id: 'or_stone_teste_777',
          status: 'canceled',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.startsWith('https://api.pagar.me/core/v5/orders/') && method === 'GET') {
      return new Response(
        JSON.stringify({
          id: 'or_stone_teste_777',
          status: stoneOrderStatusMock,
          charges: [{ status: stoneOrderStatusMock }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Firestore REST mocks
    const marker = '/databases/(default)/documents/';
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const rest = url.slice(idx + marker.length);
      const [rawPath] = rest.split('?');
      const pathDecoded = decodeURIComponent(rawPath);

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

    return new Response(`Unhandled mock URL: ${method} ${url}`, { status: 500 });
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

test('payloads Mercado Pago Point e Stone Connect respeitam contratos oficiais', () => {
  // MP Point: crédito 1x NÃO envia default_installments nem installments_cost
  const mp1x = montarPayloadMercadoPagoPoint({
    valor: 50,
    formaPagamento: 'cartao_credito',
    terminalId: 'NEWLAND_N950__N950NCB123',
    parcelas: 1,
    quemPagaJuros: 'buyer',
    imprimirComprovante: true,
    descricao: 'Venda Balcao',
    externalReference: 'ref_1',
  });
  assert.equal(mp1x.type, 'point');
  assert.equal(mp1x.transactions.payments[0].amount, '50.00');
  assert.equal(mp1x.config.point.print_on_terminal, 'seller_ticket');
  assert.deepEqual(mp1x.config.payment_method, { default_type: 'credit_card' });

  // MP Point: crédito 3x seller e 6x buyer
  const mp3x = montarPayloadMercadoPagoPoint({
    valor: 120.5,
    formaPagamento: 'cartao_credito',
    terminalId: 'NEWLAND_N950__N950NCB123',
    parcelas: 3,
    quemPagaJuros: 'seller',
  });
  assert.deepEqual(mp3x.config.payment_method, {
    default_type: 'credit_card',
    default_installments: 3,
    installments_cost: 'seller',
  });

  const mp6x = montarPayloadMercadoPagoPoint({
    valor: 300,
    formaPagamento: 'cartao_credito',
    terminalId: 'PAX_A910__ABC',
    parcelas: 6,
    quemPagaJuros: 'buyer',
  });
  assert.deepEqual(mp6x.config.payment_method, {
    default_type: 'credit_card',
    default_installments: 6,
    installments_cost: 'buyer',
  });

  // MP Point: débito e PIX ('qr')
  const mpDebito = montarPayloadMercadoPagoPoint({
    valor: 29.9,
    formaPagamento: 'cartao_debito',
    terminalId: 'PAX_A910__ABC',
    parcelas: 4,
  });
  assert.deepEqual(mpDebito.config.payment_method, { default_type: 'debit_card' });

  const mpPix = montarPayloadMercadoPagoPoint({
    valor: 15,
    formaPagamento: 'pix',
    terminalId: 'PAX_A910__ABC',
  });
  assert.deepEqual(mpPix.config.payment_method, { default_type: 'qr' });

  // Stone Connect: centavos inteiros, closed: false, customer, credit/debit/pix e devices_serial_number
  const stoneCred = montarPayloadStoneConnect({
    valor: 49.9,
    formaPagamento: 'cartao_credito',
    serialDispositivo: '6C582505',
    parcelas: 2,
    quemPagaJuros: 'buyer',
    imprimirComprovante: true,
    descricao: 'Compra Loja',
    externalReference: 'st_1',
  });
  assert.equal(stoneCred.closed, false);
  assert.equal(stoneCred.items[0].amount, 4990);
  assert.equal(stoneCred.customer.name, 'Cliente Balcao');
  assert.deepEqual(stoneCred.poi_payment_settings.devices_serial_number, ['6C582505']);
  assert.deepEqual(stoneCred.poi_payment_settings.payment_setup, {
    type: 'credit',
    installments: 2,
    installment_type: 'issuer',
  });

  const stoneDebVazio = montarPayloadStoneConnect({
    valor: 19.99,
    formaPagamento: 'cartao_debito',
    serialDispositivo: '',
  });
  assert.equal(stoneDebVazio.items[0].amount, 1999);
  assert.deepEqual(stoneDebVazio.poi_payment_settings.devices_serial_number, []);
  assert.deepEqual(stoneDebVazio.poi_payment_settings.payment_setup, { type: 'debit' });

  const stonePix = montarPayloadStoneConnect({
    valor: 100,
    formaPagamento: 'pix',
  });
  assert.deepEqual(stonePix.poi_payment_settings.payment_setup, { type: 'pix' });
});

test('normalizadores de status e helpers maquininhaProtocol', () => {
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'processed' }).status, 'aprovado');
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'at_terminal' }).status, 'pendente');
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'action_required' }).status, 'pendente');
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'canceled' }).status, 'cancelado');
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'expired' }).status, 'expirado');
  assert.equal(normalizarStatusMercadoPagoOrder({ status: 'failed' }).status, 'recusado');

  assert.equal(normalizarStatusStoneOrder({ status: 'paid' }).status, 'aprovado');
  assert.equal(
    normalizarStatusStoneOrder({ status: 'pending', charges: [{ status: 'paid' }] }).status,
    'aprovado'
  );
  assert.equal(normalizarStatusStoneOrder({ status: 'pending' }).status, 'pendente');
  assert.equal(normalizarStatusStoneOrder({ status: 'canceled' }).status, 'cancelado');
  assert.equal(normalizarStatusStoneOrder({ status: 'failed' }).status, 'recusado');

  assert.equal(descreverProvedorMaquininha('mercadopago_point'), 'Mercado Pago Point');
  assert.equal(descreverProvedorMaquininha('stone_connect'), 'Stone Connect');
  assert.equal(descreverFormaMaquininha('cartao_credito', 1), 'Crédito à vista');
  assert.equal(descreverFormaMaquininha('cartao_credito', 4), 'Crédito 4x');
  assert.equal(descreverFormaMaquininha('cartao_debito'), 'Débito');
  assert.equal(descreverFormaMaquininha('pix'), 'PIX QR na Máquina');

  const cfgMpOk: any = {
    lojaId: 'l1',
    ativo: true,
    provedor: 'mercadopago_point',
    usaTokenDisplayPix: true,
    mercadopagoConfigurado: true,
    mpTerminalId: 'NEWLAND_N950__1',
    enviarPixParaMaquininha: false,
  };
  assert.equal(isMaquininhaPronta(cfgMpOk), true);
  assert.equal(suportaFormaNaMaquininha(cfgMpOk, 'cartao_credito'), true);
  assert.equal(suportaFormaNaMaquininha(cfgMpOk, 'cartao_debito'), true);
  assert.equal(suportaFormaNaMaquininha(cfgMpOk, 'pix'), false);
  assert.equal(suportaFormaNaMaquininha(cfgMpOk, 'dinheiro'), false);
});

test('seguranca multi-loja, RBAC e reaproveitamento de token Display PIX em /api/maquininha', async () => {
  const semAuth = await invocarMaquininhaApi({
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  assert.equal(semAuth.statusCode, 401);

  const crossTenant = await invocarMaquininhaApi({
    cookie: criarCookieSessao('loja_outra'),
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  assert.equal(crossTenant.statusCode, 403);

  const caixaSalvar = await invocarMaquininhaApi({
    cookie: criarCookieSessao('loja_rodrigo', 'caixa'),
    body: { acao: 'salvar_config', lojaId: 'loja_rodrigo', ativo: true },
  });
  assert.equal(caixaSalvar.statusCode, 403);

  // Simula Display PIX ja configurado com token Mercado Pago
  firestoreFake.set('display_pix_config/loja_rodrigo', {
    lojaId: 'loja_rodrigo',
    mpAccessToken: 'APP_USR-99887766-DISPLAY-4321',
  });

  const cookieAdmin = criarCookieSessao('loja_rodrigo', 'admin_loja');
  const obterComFallback = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: { acao: 'obter_config', lojaId: 'loja_rodrigo' },
  });
  assert.equal(obterComFallback.statusCode, 200);
  assert.equal(obterComFallback.jsonBody.config.mercadopagoConfigurado, true);
  assert.equal(obterComFallback.jsonBody.config.usaTokenDisplayPix, true);
  assert.match(obterComFallback.jsonBody.config.mercadopagoTokenMascarado, /\*\*\*\*4321$/);
  assert.equal('mpAccessToken' in obterComFallback.jsonBody.config, false);
  assert.equal('stoneSecretKey' in obterComFallback.jsonBody.config, false);
  assert.equal('webhookToken' in obterComFallback.jsonBody.config, false);
});

test('fluxo completo Mercado Pago Point: testar, listar, modo PDV, criar, consultar, cancelar e webhook', async () => {
  mpOrderStatusMock = 'at_terminal';
  const cookieAdmin = criarCookieSessao('loja_rodrigo', 'admin_loja');
  const cookieCaixa = criarCookieSessao('loja_rodrigo', 'caixa');

  const testarRes = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: { acao: 'testar_conexao', lojaId: 'loja_rodrigo', provedor: 'mercadopago_point' },
  });
  assert.equal(testarRes.statusCode, 200);
  assert.equal(testarRes.jsonBody.conta.nickname, 'LOJA_POINT');
  assert.equal(testarRes.jsonBody.terminais.length, 1);
  assert.equal(testarRes.jsonBody.terminais[0].operating_mode, 'STANDALONE');

  const ativarModoRes = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: {
      acao: 'configurar_modo_terminal_mp',
      lojaId: 'loja_rodrigo',
      terminalId: 'NEWLAND_N950__N950NCB123456',
      modo: 'PDV',
    },
  });
  assert.equal(ativarModoRes.statusCode, 200);
  assert.equal(ultimoPayloadMpSetup.terminals[0].operating_mode, 'PDV');

  const salvarMp = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: {
      acao: 'salvar_config',
      lojaId: 'loja_rodrigo',
      ativo: true,
      provedor: 'mercadopago_point',
      mpTerminalId: 'NEWLAND_N950__N950NCB123456',
      quemPagaJuros: 'seller',
    },
  });
  assert.equal(salvarMp.statusCode, 200);

  const criarRes = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'criar_cobranca',
      lojaId: 'loja_rodrigo',
      valor: 85.4,
      formaPagamento: 'cartao_credito',
      parcelas: 3,
      descricao: 'Venda Caixa 01',
    },
  });
  assert.equal(criarRes.statusCode, 200);
  assert.equal(criarRes.jsonBody.cobranca.cobrancaId, 'ORD01MP_TESTE_999');
  assert.equal(criarRes.jsonBody.cobranca.status, 'pendente');
  assert.equal(ultimoPayloadMpOrder.config.payment_method.default_installments, 3);

  const consPend = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'consultar_cobranca',
      lojaId: 'loja_rodrigo',
      cobrancaId: 'ORD01MP_TESTE_999',
    },
  });
  assert.equal(consPend.statusCode, 200);
  assert.equal(consPend.jsonBody.cobranca.status, 'pendente');

  const whInvalido = await invocarMaquininhaApi({
    url: '/api/maquininha?webhook=mercadopago&loja=loja_rodrigo&segredo=segredo_errado',
    body: { data: { id: 'ORD01MP_TESTE_999' } },
  });
  assert.equal(whInvalido.statusCode, 403);

  mpOrderStatusMock = 'processed';
  const cfgDoc = firestoreFake.get('maquininha_config/loja_rodrigo')!;
  const whValido = await invocarMaquininhaApi({
    url: `/api/maquininha?webhook=mercadopago&loja=loja_rodrigo&segredo=${encodeURIComponent(
      String(cfgDoc.webhookToken)
    )}`,
    body: { data: { id: 'ORD01MP_TESTE_999' } },
  });
  assert.equal(whValido.statusCode, 200);
  assert.equal(whValido.jsonBody.status, 'aprovado');
  assert.equal(firestoreFake.get('maquininha_cobrancas/loja_rodrigo')?.status, 'aprovado');

  // Cancelamento deve enviar x-allow-cancelable-status: at_terminal
  const cancelRes = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'cancelar_cobranca',
      lojaId: 'loja_rodrigo',
      cobrancaId: 'ORD01MP_TESTE_999',
    },
  });
  assert.equal(cancelRes.statusCode, 200);
  assert.equal(ultimoHeaderMpCancel['x-allow-cancelable-status'], 'at_terminal');
  assert.equal(cancelRes.jsonBody.cobranca.status, 'cancelado');
});

test('fluxo completo Stone Connect / Pagar.me v5: testar, criar, consultar, cancelar e webhook', async () => {
  stoneOrderStatusMock = 'pending';
  const cookieAdmin = criarCookieSessao('loja_stone', 'admin_loja');
  const cookieCaixa = criarCookieSessao('loja_stone', 'caixa');

  const testarStone = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: {
      acao: 'testar_conexao',
      lojaId: 'loja_stone',
      provedor: 'stone_connect',
      stoneSecretKey: 'sk_live_stone_segredo_8899',
      stoneServiceRefererName: 'parceiro_pdv_br',
    },
  });
  assert.equal(testarStone.statusCode, 200);
  assert.equal(testarStone.jsonBody.stoneOk, true);
  assert.match(ultimoHeaderStoneTest.authorization || '', /^Basic /);
  assert.equal(ultimoHeaderStoneTest.servicereferername, 'parceiro_pdv_br');

  const salvarStone = await invocarMaquininhaApi({
    cookie: cookieAdmin,
    body: {
      acao: 'salvar_config',
      lojaId: 'loja_stone',
      ativo: true,
      provedor: 'stone_connect',
      stoneSecretKey: 'sk_live_stone_segredo_8899',
      stoneSerialDispositivo: '6C582505',
      stoneServiceRefererName: 'parceiro_pdv_br',
    },
  });
  assert.equal(salvarStone.statusCode, 200);
  assert.equal(salvarStone.jsonBody.config.stoneConfigurado, true);
  assert.match(salvarStone.jsonBody.config.stoneKeyMascarada, /\*\*\*\*8899$/);

  const criarStone = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'criar_cobranca',
      lojaId: 'loja_stone',
      valor: 64.9,
      formaPagamento: 'pix',
      descricao: 'Comanda #12',
    },
  });
  assert.equal(criarStone.statusCode, 200);
  assert.equal(criarStone.jsonBody.cobranca.cobrancaId, 'or_stone_teste_777');
  assert.equal(criarStone.jsonBody.cobranca.status, 'pendente');
  assert.equal(ultimoPayloadStoneOrder.closed, false);
  assert.equal(ultimoPayloadStoneOrder.items[0].amount, 6490);
  assert.deepEqual(ultimoPayloadStoneOrder.poi_payment_settings.devices_serial_number, ['6C582505']);
  assert.deepEqual(ultimoPayloadStoneOrder.poi_payment_settings.payment_setup, { type: 'pix' });

  stoneOrderStatusMock = 'paid';
  const cfgStone = firestoreFake.get('maquininha_config/loja_stone')!;
  const whStone = await invocarMaquininhaApi({
    url: `/api/maquininha?webhook=stone&loja=loja_stone&segredo=${encodeURIComponent(
      String(cfgStone.webhookToken)
    )}`,
    body: { type: 'order.paid', data: { id: 'or_stone_teste_777' } },
  });
  assert.equal(whStone.statusCode, 200);
  assert.equal(whStone.jsonBody.status, 'aprovado');

  const consStone = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'consultar_cobranca',
      lojaId: 'loja_stone',
      cobrancaId: 'or_stone_teste_777',
    },
  });
  assert.equal(consStone.statusCode, 200);
  assert.equal(consStone.jsonBody.cobranca.status, 'aprovado');

  const cancelStone = await invocarMaquininhaApi({
    cookie: cookieCaixa,
    body: {
      acao: 'cancelar_cobranca',
      lojaId: 'loja_stone',
      cobrancaId: 'or_stone_teste_777',
    },
  });
  assert.equal(cancelStone.statusCode, 200);
  assert.deepEqual(ultimoPayloadStoneCancel, { status: 'canceled' });
  assert.equal(cancelStone.jsonBody.cobranca.status, 'cancelado');
});
