import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import motoboyHandler from '../api/motoboy.js';
import clienteDeliveryHandler from '../api/cliente-delivery.js';
import { sanitizarPedidoDeliveryParaFirestore } from '../src/utils/deliveryPedidoUtils.ts';
import type { PedidoDelivery } from '../src/types.ts';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const PEPPER_TESTE = 'pepper_teste_delivery_sync_258';
const envOriginalSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const envOriginalPepper = process.env.SENHA_PEPPER;
const fetchOriginal = globalThis.fetch;

type DocFake = Record<string, unknown> & { _updateTime?: string };
const firestoreFake = new Map<string, DocFake>();

function criarCookieSessao(lojaId: string, role = 'admin_loja', isMaster = false): string {
  const payload = Buffer.from(
    JSON.stringify({
      type: 'usuario_auth',
      uid: `${lojaId}_admin`,
      role,
      is_master: isMaster,
      lojaId,
      operadorId: null,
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
    name: `projects/projeto-sync/databases/(default)/documents/${caminho}`,
    fields,
    updateTime: doc._updateTime || '2026-12-05T11:00:00.000Z',
  };
}

async function invocarApi(
  fn: (req: any, res: any) => Promise<unknown>,
  body: Record<string, unknown>,
  opcoes: { cookie?: string; ip?: string } = {}
) {
  let statusCode = 200;
  let jsonBody: any = null;
  const ip = opcoes.ip || '198.51.100.77';
  const req: any = {
    method: 'POST',
    headers: {
      'x-forwarded-for': ip,
      ...(opcoes.cookie ? { cookie: opcoes.cookie } : {}),
    },
    socket: { remoteAddress: ip },
    body,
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
  await fn(req, res);
  return { statusCode, jsonBody };
}

before(() => {
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    project_id: 'projeto-sync',
    client_email: 'sync@projeto-sync.iam.gserviceaccount.com',
    private_key: privateKey,
  });
  process.env.SENHA_PEPPER = PEPPER_TESTE;

  firestoreFake.set('supermercados/loja_09560620169', {
    id: 'loja_09560620169',
    nome: 'rodrigo',
    slug: 'rodrigo',
    status: 'ativo',
    permissoesLoja: { delivery: true },
  });

  firestoreFake.set('supermercados/loja_outra', {
    id: 'loja_outra',
    nome: 'outra',
    slug: 'outra',
    status: 'ativo',
    permissoesLoja: { delivery: true },
  });

  firestoreFake.set('pedidos_delivery/ped_sync_1', {
    id: 'ped_sync_1',
    numeroPedido: 1,
    lojaId: 'loja_09560620169',
    data: '2026-12-05',
    hora: '11:00',
    timestamp: Date.now(),
    status: 'pendente',
    codigoEntregaPin: '654321',
    subtotal: 24,
    taxaEntrega: 5,
    valorTotal: 29,
    formaPagamento: 'pix',
    cliente: { nome: 'Cliente Teste', telefone: '(61) 99999-0000', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua 1', numero: '10', bairro: 'Centro', cidade: 'Brasilia' },
    itens: [
      {
        codigo: '789',
        nome: 'Coca-Cola 2L',
        quantidade: 2,
        preco_unitario: 12,
        preco_custo: 8,
        subtotal: 24,
      },
    ],
  });

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok_sync', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.includes(':runQuery')) {
      const parsed = JSON.parse(String(init?.body || '{}'));
      const col = parsed?.structuredQuery?.from?.[0]?.collectionId;
      const limite = Number(parsed?.structuredQuery?.limit) || 1000;
      const whereObj = parsed?.structuredQuery?.where || {};
      const filtros: any[] = whereObj.compositeFilter
        ? (whereObj.compositeFilter.filters || []).map((f: any) => f.fieldFilter)
        : whereObj.fieldFilter
        ? [whereObj.fieldFilter]
        : [];
      const encontrados: any[] = [];
      for (const [k, d] of firestoreFake.entries()) {
        if (!k.startsWith(`${col}/`)) continue;
        const ok = filtros.every((ff) => {
          const valObj = ff?.value || {};
          const alvo =
            'integerValue' in valObj ? Number(valObj.integerValue) : String(valObj.stringValue ?? '');
          return d[ff?.field?.fieldPath] === alvo;
        });
        if (!ok) continue;
        encontrados.push({ document: paraDocRest(k, d) });
        if (encontrados.length >= limite) break;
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
        if (!pathDecoded.includes('/')) {
          const docs: any[] = [];
          for (const [k, d] of firestoreFake.entries()) {
            if (k.startsWith(`${pathDecoded}/`) && k.slice(pathDecoded.length + 1).indexOf('/') === -1) {
              docs.push(paraDocRest(k, d));
            }
          }
          return new Response(JSON.stringify({ documents: docs }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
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
        const atualizado: DocFake = {
          ...existente,
          ...patch,
          _updateTime: new Date().toISOString(),
        };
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

test('atualizar_status_pedido exige sessao da loja e reflete em tempo real para o cliente', async () => {
  // 1. Sem cookie nem Bearer token -> 401
  const semAuth = await invocarApi(motoboyHandler, {
    acao: 'atualizar_status_pedido',
    pedidoId: 'ped_sync_1',
    status: 'em_separacao',
  });
  assert.equal(semAuth.statusCode, 401);

  // 2. Sessao de outra loja -> 403
  const cookieOutra = criarCookieSessao('loja_outra');
  const crossStore = await invocarApi(
    motoboyHandler,
    {
      acao: 'atualizar_status_pedido',
      pedidoId: 'ped_sync_1',
      status: 'em_separacao',
    },
    { cookie: cookieOutra }
  );
  assert.equal(crossStore.statusCode, 403);

  // 3. Loja correta move para em_separacao -> cliente enxerga imediatamente em consultar_meus_pedidos (mesmo via slug)
  const cookieRodrigo = criarCookieSessao('loja_09560620169');
  const emPreparo = await invocarApi(
    motoboyHandler,
    {
      acao: 'atualizar_status_pedido',
      pedidoId: 'ped_sync_1',
      status: 'em_separacao',
    },
    { cookie: cookieRodrigo }
  );
  assert.equal(emPreparo.statusCode, 200);
  assert.equal(emPreparo.jsonBody.status, 'em_separacao');

  const consultaPreparo = await invocarApi(clienteDeliveryHandler, {
    acao: 'consultar_meus_pedidos',
    lojaId: 'rodrigo',
    comprovantes: [{ pedidoId: 'ped_sync_1', codigoEntregaPin: '654321' }],
  });
  assert.equal(consultaPreparo.statusCode, 200);
  assert.equal(consultaPreparo.jsonBody.pedidos.length, 1);
  assert.equal(consultaPreparo.jsonBody.pedidos[0].status, 'em_separacao');

  // 4. Despacha (saiu_para_entrega) via atualizar_status_pedido e via registrar_token_motoboy -> cliente enxerga saiu_para_entrega
  const despachar = await invocarApi(
    motoboyHandler,
    {
      acao: 'atualizar_status_pedido',
      pedidoId: 'ped_sync_1',
      status: 'saiu_para_entrega',
      motoboyToken: 'mto_teste_token_valido_1234',
      entregadorNome: 'Carlos Motoboy',
    },
    { cookie: cookieRodrigo }
  );
  assert.equal(despachar.statusCode, 200);

  const consultaRota = await invocarApi(clienteDeliveryHandler, {
    acao: 'consultar_meus_pedidos',
    lojaId: 'loja_09560620169',
    comprovantes: [{ pedidoId: 'ped_sync_1', codigoEntregaPin: '654321' }],
  });
  assert.equal(consultaRota.statusCode, 200);
  assert.equal(consultaRota.jsonBody.pedidos[0].status, 'saiu_para_entrega');
  assert.equal(consultaRota.jsonBody.pedidos[0].entregadorNome, 'Carlos Motoboy');
  assert.equal(consultaRota.jsonBody.pedidos[0].motoboyToken, undefined);

  // 5. Entrega finalizada
  const entregue = await invocarApi(
    motoboyHandler,
    {
      acao: 'atualizar_status_pedido',
      pedidoId: 'ped_sync_1',
      status: 'entregue',
      entregueEmTimestamp: Date.now(),
    },
    { cookie: cookieRodrigo }
  );
  assert.equal(entregue.statusCode, 200);
  const consultaEntregue = await invocarApi(clienteDeliveryHandler, {
    acao: 'consultar_meus_pedidos',
    lojaId: 'loja_09560620169',
    comprovantes: [{ pedidoId: 'ped_sync_1', codigoEntregaPin: '654321' }],
  });
  assert.equal(consultaEntregue.jsonBody.pedidos[0].status, 'entregue');
});

test('registrar_token_motoboy com sessao da loja tambem persiste status saiu_para_entrega', async () => {
  const cookieRodrigo = criarCookieSessao('loja_09560620169');
  firestoreFake.set('pedidos_delivery/ped_sync_token', {
    id: 'ped_sync_token',
    numeroPedido: 2,
    lojaId: 'loja_09560620169',
    status: 'em_separacao',
    codigoEntregaPin: '112233',
    valorTotal: 40,
    itens: [{ codigo: '1', nome: 'Item', quantidade: 1, preco_unitario: 40, subtotal: 40 }],
  });

  const reg = await invocarApi(
    motoboyHandler,
    {
      acao: 'registrar_token_motoboy',
      pedidoId: 'ped_sync_token',
      motoboyToken: 'mto_token_despacho_9999',
      pedidoCompleto: {
        id: 'ped_sync_token',
        lojaId: 'loja_09560620169',
        numeroPedido: 2,
        status: 'saiu_para_entrega',
      },
    },
    { cookie: cookieRodrigo }
  );
  assert.equal(reg.statusCode, 200);
  assert.equal(reg.jsonBody.sucesso, true);
  assert.equal(firestoreFake.get('pedidos_delivery/ped_sync_token')?.status, 'saiu_para_entrega');
});

test('consultar_meus_pedidos suporta polling frequente (60+ req/min) sem HTTP 429', async () => {
  const ipPolling = '203.0.113.88';
  for (let i = 0; i < 65; i++) {
    const res = await invocarApi(
      clienteDeliveryHandler,
      {
        acao: 'consultar_meus_pedidos',
        lojaId: 'loja_09560620169',
        comprovantes: [{ pedidoId: 'ped_sync_1', codigoEntregaPin: '654321' }],
      },
      { ip: ipPolling }
    );
    assert.equal(res.statusCode, 200, `Chamada ${i + 1} nao deve sofrer rate limit 429`);
  }
});

test('sanitizarPedidoDeliveryParaFirestore mantem apenas campos permitidos nas Firestore rules', () => {
  const bruto = {
    id: 'ped_x',
    numeroPedido: 15,
    lojaId: 'loja_09560620169',
    data: '2026-12-05',
    hora: '11:10',
    timestamp: 1764943800000,
    status: 'em_separacao',
    valorTotal: 55,
    codigoEntregaPin: '998877',
    cliente: {
      nome: 'Joao',
      telefone: '61999990000',
      maior18AnosConfirmado: true,
      campoExtraProibido: 'x',
    },
    enderecoEntrega: {
      logradouro: 'Rua B',
      numero: '5',
      bairro: 'Centro',
      cidade: 'DF',
      latitude: -15.793889,
      longitude: -47.882778,
      precisao: 12.4,
      coordenadaPrivada: 123,
    },
    itens: [{ codigo: '10', nome: 'Produto', quantidade: 1, preco_unitario: 55, subtotal: 55 }],
    _docId: 'ped_x',
    firestoreDocId: 'ped_x',
    origemDesconhecida: 'nao_permitido',
  } as unknown as PedidoDelivery;

  const limpo = sanitizarPedidoDeliveryParaFirestore(bruto) as any;
  assert.equal('_docId' in limpo, false);
  assert.equal('firestoreDocId' in limpo, false);
  assert.equal('origemDesconhecida' in limpo, false);
  assert.equal('campoExtraProibido' in limpo.cliente, false);
  assert.equal('coordenadaPrivada' in limpo.enderecoEntrega, false);
  assert.equal(limpo.enderecoEntrega.latitude, -15.793889);
  assert.equal(limpo.enderecoEntrega.longitude, -47.882778);
  assert.equal(limpo.enderecoEntrega.precisao, 12);
  assert.equal(limpo.status, 'em_separacao');
  assert.equal(limpo.lojaId, 'loja_09560620169');
  assert.equal(limpo.codigoEntregaPin, '998877');
});

test('regressao visual e sincronizacao em CaixaDeliveryPanel e CardapioClienteDeliveryModal', () => {
  const raiz = process.cwd();
  const painel = fs.readFileSync(path.join(raiz, 'src/components/CaixaDeliveryPanel.tsx'), 'utf8');
  const cardapio = fs.readFileSync(
    path.join(raiz, 'src/components/CardapioClienteDeliveryModal.tsx'),
    'utf8'
  );

  // Card de pedido nao pode encolher verticalmente na lista flex-col (evita cortar botoes ao meio)
  assert.match(painel, /className=\{`bg-white rounded-xl border shadow-sm hover:shadow-md transition flex flex-col overflow-hidden shrink-0/);
  // Titulo Delivery do cabecalho nao pode usar truncate que esmaga para "D..." no tablet
  assert.match(painel, /font-extrabold text-white tracking-tight shrink-0 whitespace-nowrap">\s*Delivery/);
  assert.doesNotMatch(painel, /text-\[0\.92rem\] font-extrabold text-white tracking-tight truncate/);

  // Rastreio do cliente reativo, com retomada em visibilitychange/focus/online e cabecalho dinamico
  assert.match(cardapio, /visibilitychange/);
  assert.match(cardapio, /pedidoRastreioAtual/);
  assert.match(cardapio, /obterMetaStatusRastreioCliente/);
  assert.match(cardapio, /Pedido em Preparação!/);
  assert.match(cardapio, /Pedido Despachado — A Caminho!/);
});

test('regressao FoodWorkspaceShell registra token motoboy com link limpo sem ?t= e api/motoboy resolve loja sem slug via listarTodas', async () => {
  const raiz = process.cwd();
  const foodShell = fs.readFileSync(
    path.join(raiz, 'src/components/food/FoodWorkspaceShell.tsx'),
    'utf8'
  );
  assert.match(foodShell, /registrarTokenMotoboyServidor/);
  assert.match(foodShell, /\/p\/\$\{lojaSlugLink\}\/\$\{numFmt\}/);
  assert.doesNotMatch(foodShell, /ped\.motoboyToken \? `\$\{base\}\?t=/);

  firestoreFake.set('supermercados/loja_agropec_sem_slug', {
    id: 'loja_agropec_sem_slug',
    nome: 'Agropec',
    status: 'ativo',
    segmentoLoja: 'food_service',
    permissoesLoja: { delivery: true },
  });
  firestoreFake.set('pedidos_delivery/ped_agropec_0001', {
    id: 'ped_agropec_0001',
    numeroPedido: 1,
    lojaId: 'loja_agropec_sem_slug',
    data: '2026-12-25',
    hora: '13:50',
    timestamp: Date.now(),
    status: 'saiu_para_entrega',
    codigoEntregaPin: '432100',
    motoboyToken: 'mto_agropec_token_valido_01',
    motoboyTokenExpiraEm: Date.now() + 3600_000,
    valorTotal: 52,
    formaPagamento: 'pix',
    cliente: { nome: 'Cliente Lanches', telefone: '(61) 99888-7766', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua das Laranjeiras', numero: '42', bairro: 'Centro', cidade: 'Brasilia' },
    itens: [{ codigo: 'LAN-01', nome: 'X-Bacon', quantidade: 2, preco_unitario: 26, subtotal: 52 }],
  });

  const busca = await invocarApi(motoboyHandler, {
    acao: 'buscar_pedido',
    lojaRef: 'agropec',
    numeroPedido: '0001',
  });
  assert.equal(busca.statusCode, 200);
  assert.equal(busca.jsonBody.sucesso, true);
  assert.equal(busca.jsonBody.pedido.id, 'ped_agropec_0001');
  assert.equal(busca.jsonBody.pedido.lojaId, 'loja_agropec_sem_slug');
});

test('buscar_pedido encontra pedido da loja mesmo com 30+ pedidos de mesmo numero em outras lojas', async () => {
  for (let i = 0; i < 30; i++) {
    firestoreFake.set(`pedidos_delivery/ped_outra_${i}_0002`, {
      id: `ped_outra_${i}_0002`,
      numeroPedido: 2,
      lojaId: `loja_outra_${i}`,
      timestamp: Date.now() - 100000,
      status: 'entregue',
      motoboyToken: `mto_outra_token_${i}_abcdef`,
      motoboyTokenExpiraEm: Date.now() - 1000,
      valorTotal: 10,
      itens: [],
    });
  }
  firestoreFake.set('supermercados/loja_0', {
    id: 'loja_0',
    nome: 'AlphaLanches',
    slug: 'agropec',
    status: 'ativo',
    segmentoLoja: 'food_service',
    permissoesLoja: { delivery: true },
  });
  firestoreFake.set('pedidos_delivery/ped_alpha_0002', {
    id: 'ped_alpha_0002',
    numeroPedido: 2,
    lojaId: 'loja_0',
    timestamp: Date.now(),
    status: 'saiu_para_entrega',
    codigoEntregaPin: '778899',
    motoboyToken: 'mto_alpha_token_valido_02',
    motoboyTokenExpiraEm: Date.now() + 3600_000,
    valorTotal: 40,
    formaPagamento: 'dinheiro',
    cliente: { nome: 'Cliente Alpha', telefone: '(61) 90000-0000', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'DF' },
    itens: [{ codigo: 'LAN-01', nome: 'X-Tudo', quantidade: 1, preco_unitario: 40, subtotal: 40 }],
  });

  const busca = await invocarApi(motoboyHandler, {
    acao: 'buscar_pedido',
    lojaRef: 'agropec',
    numeroPedido: '0002',
  });
  assert.equal(busca.statusCode, 200);
  assert.equal(busca.jsonBody.sucesso, true);
  assert.equal(busca.jsonBody.pedido.id, 'ped_alpha_0002');
});
