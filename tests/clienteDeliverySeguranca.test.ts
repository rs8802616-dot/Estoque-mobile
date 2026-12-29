import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import handler, { calcularProximoNumeroCiclico } from '../api/cliente-delivery.js';
import {
  calcularProximoNumeroPedidoCiclico,
  formatarNumeroPedido,
  mesmoNumeroPedido,
} from '../src/utils/formatters.ts';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const envOriginal = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const fetchOriginal = globalThis.fetch;

type DocFake = Record<string, unknown> & { _updateTime?: string };
const firestoreFake = new Map<string, DocFake>();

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

function paraDocRest(caminho: string, doc: DocFake) {
  const fields: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(doc)) {
    if (k.startsWith('_')) continue;
    const conv = paraFirestoreValue(val);
    if (conv !== undefined) fields[k] = conv;
  }
  return {
    name: `projects/projeto-teste/databases/(default)/documents/${caminho}`,
    fields,
    updateTime: doc._updateTime || '2026-11-30T23:00:00.000Z',
  };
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

before(() => {
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    project_id: 'projeto-teste',
    client_email: 'teste@projeto-teste.iam.gserviceaccount.com',
    private_key: privateKey,
  });

  firestoreFake.set('supermercados/loja_a', {
    id: 'loja_a',
    nome: 'Loja A',
    status: 'ativo',
    permissoesLoja: { delivery: true },
  });
  firestoreFake.set('supermercados/loja_b', {
    id: 'loja_b',
    nome: 'Loja B',
    status: 'ativo',
    permissoesLoja: { delivery: true },
  });
  firestoreFake.set('pedidos_delivery/ped_loja_a_1', {
    id: 'ped_loja_a_1',
    numeroPedido: 1,
    lojaId: 'loja_a',
    status: 'pendente',
    codigoEntregaPin: '111222',
    valorTotal: 50,
    cliente: { nome: 'Alice', telefone: '(11) 91111-1111', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'SP' },
    itens: [{ codigo: '1', nome: 'Item 1', quantidade: 1, preco_unitario: 50, preco_custo: 30, subtotal: 50 }],
  });
  firestoreFake.set('pedidos_delivery/ped_loja_a_preparo', {
    id: 'ped_loja_a_preparo',
    numeroPedido: 2,
    lojaId: 'loja_a',
    status: 'em_separacao',
    codigoEntregaPin: '333444',
    valorTotal: 80,
    cliente: { nome: 'Bruno', telefone: '(11) 92222-2222', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua B', numero: '20', bairro: 'Centro', cidade: 'SP' },
    itens: [{ codigo: '2', nome: 'Item 2', quantidade: 1, preco_unitario: 80, preco_custo: 50, subtotal: 80 }],
  });
  firestoreFake.set('pedidos_delivery/ped_loja_b_1', {
    id: 'ped_loja_b_1',
    numeroPedido: 1,
    lojaId: 'loja_b',
    status: 'pendente',
    codigoEntregaPin: '999888',
    valorTotal: 90,
    cliente: { nome: 'Carlos', telefone: '(11) 93333-3333', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua C', numero: '30', bairro: 'Sul', cidade: 'SP' },
    itens: [{ codigo: '3', nome: 'Item 3', quantidade: 1, preco_unitario: 90, preco_custo: 60, subtotal: 90 }],
  });

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('oauth2.googleapis.com/token')) {
      return new Response(JSON.stringify({ access_token: 'tok_teste', expires_in: 3600 }), {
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
  if (envOriginal === undefined) {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  } else {
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = envOriginal;
  }
  globalThis.fetch = fetchOriginal;
});

async function invocarClienteApi(body: Record<string, unknown>, ip = '198.51.100.1') {
  let statusCode = 200;
  let jsonBody: any = null;
  const req: any = {
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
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
  await handler(req, res);
  return { statusCode, jsonBody };
}

test('formatarNumeroPedido e calcularProximoNumeroPedidoCiclico respeitam ciclo 0001..1000', () => {
  assert.equal(formatarNumeroPedido(1), '0001');
  assert.equal(formatarNumeroPedido(42), '0042');
  assert.equal(formatarNumeroPedido(999), '0999');
  assert.equal(formatarNumeroPedido(1000), '1000');

  assert.equal(calcularProximoNumeroPedidoCiclico(0), 1);
  assert.equal(calcularProximoNumeroPedidoCiclico(1), 2);
  assert.equal(calcularProximoNumeroPedidoCiclico(999), 1000);
  assert.equal(calcularProximoNumeroPedidoCiclico(1000), 1);
  assert.equal(calcularProximoNumeroCiclico(999), 1000);
  assert.equal(calcularProximoNumeroCiclico(1000), 1);

  assert.equal(mesmoNumeroPedido('0001', 1), true);
  assert.equal(mesmoNumeroPedido(1, '0002'), false);
});

test('criar_pedido gera sequencia 0001..1000 e reinicia em 0001 após 1000 por loja', async () => {
  firestoreFake.set('contadores_pedidos/loja_b', {
    lojaId: 'loja_b',
    ultimoNumero: 999,
    atualizadoEm: Date.now(),
  });

  const payloadPedido = {
    valorTotal: 25,
    subtotal: 20,
    taxaEntrega: 5,
    formaPagamento: 'pix',
    codigoEntregaPin: '554433',
    cliente: { nome: 'Teste', telefone: '(11) 90000-0000', maior18AnosConfirmado: true },
    enderecoEntrega: { logradouro: 'Rua X', numero: '1', bairro: 'Centro', cidade: 'SP' },
    itens: [{ codigo: '10', nome: 'Prod X', quantidade: 1, preco_unitario: 20, preco_custo: 12, subtotal: 20 }],
  };

  // Loja A inicia em 1 (0001)
  const resA1 = await invocarClienteApi({ acao: 'criar_pedido', lojaId: 'loja_a', pedido: payloadPedido });
  assert.equal(resA1.statusCode, 200);
  assert.equal(resA1.jsonBody.pedido.numeroPedido, 1);
  assert.equal(resA1.jsonBody.pedido.itens[0].preco_custo, undefined);

  // Loja A vai para 2 (0002)
  const resA2 = await invocarClienteApi({ acao: 'criar_pedido', lojaId: 'loja_a', pedido: payloadPedido });
  assert.equal(resA2.statusCode, 200);
  assert.equal(resA2.jsonBody.pedido.numeroPedido, 2);

  // Loja B vai para 1000 e depois reinicia para 1 (0001)
  const resB1000 = await invocarClienteApi({ acao: 'criar_pedido', lojaId: 'loja_b', pedido: payloadPedido });
  assert.equal(resB1000.statusCode, 200);
  assert.equal(resB1000.jsonBody.pedido.numeroPedido, 1000);

  const resBReinicia = await invocarClienteApi({ acao: 'criar_pedido', lojaId: 'loja_b', pedido: payloadPedido });
  assert.equal(resBReinicia.statusCode, 200);
  assert.equal(resBReinicia.jsonBody.pedido.numeroPedido, 1);
});

test('isolamento estrito entre clientes e lojas em consultar_meus_pedidos', async () => {
  const res = await invocarClienteApi({
    acao: 'consultar_meus_pedidos',
    lojaId: 'loja_a',
    comprovantes: [
      // Pedido válido da Alice na loja_a
      { pedidoId: 'ped_loja_a_1', codigoEntregaPin: '111222' },
      // PIN errado para Bruno (outro cliente na loja_a)
      { pedidoId: 'ped_loja_a_preparo', codigoEntregaPin: '000000' },
      // Pedido válido da loja_b consultado a partir da loja_a (isolamento entre lojas)
      { pedidoId: 'ped_loja_b_1', codigoEntregaPin: '999888' },
    ],
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.jsonBody.pedidos.length, 1);
  assert.equal(res.jsonBody.pedidos[0].id, 'ped_loja_a_1');
  assert.equal(res.jsonBody.pedidos[0].cliente.nome, 'Alice');
});

test('cancelar_meu_pedido segue regra Zé Delivery e impede cancelar pedido de outra loja/cliente', async () => {
  // Tentativa de cancelar pedido de outra loja falha com 403
  const crossStore = await invocarClienteApi({
    acao: 'cancelar_meu_pedido',
    lojaId: 'loja_a',
    pedidoId: 'ped_loja_b_1',
    codigoEntregaPin: '999888',
    motivo: 'Teste',
  });
  assert.equal(crossStore.statusCode, 403);

  // Pedido já em preparo (em_separacao) bloqueia auto-cancelamento (HTTP 409)
  const emPreparo = await invocarClienteApi({
    acao: 'cancelar_meu_pedido',
    lojaId: 'loja_a',
    pedidoId: 'ped_loja_a_preparo',
    codigoEntregaPin: '333444',
    motivo: 'Demora',
  });
  assert.equal(emPreparo.statusCode, 409);
  assert.equal(emPreparo.jsonBody.bloqueadoRegra, true);

  // Pedido ainda pendente pode ser cancelado diretamente pelo cliente
  const pendenteOk = await invocarClienteApi({
    acao: 'cancelar_meu_pedido',
    lojaId: 'loja_a',
    pedidoId: 'ped_loja_a_1',
    codigoEntregaPin: '111222',
    motivo: 'Pedi o item errado',
  });
  assert.equal(pendenteOk.statusCode, 200);
  assert.equal(pendenteOk.jsonBody.pedido.status, 'cancelado');
  assert.match(pendenteOk.jsonBody.pedido.motivoCancelamento, /Cancelado pelo cliente/);
});

test('excluir_meus_dados bloqueia se houver pedido em preparo e anonimiza quando concluído/cancelado', async () => {
  // Se incluir pedido em_separacao, bloqueia (409) para não apagar endereço durante entrega ativa
  const bloqueado = await invocarClienteApi({
    acao: 'excluir_meus_dados',
    lojaId: 'loja_a',
    comprovantes: [{ pedidoId: 'ped_loja_a_preparo', codigoEntregaPin: '333444' }],
  });
  assert.equal(bloqueado.statusCode, 409);
  assert.equal(bloqueado.jsonBody.possuiPedidoEmAndamento, true);

  // Pedido já cancelado/concluído permite anonimização LGPD
  const ok = await invocarClienteApi({
    acao: 'excluir_meus_dados',
    lojaId: 'loja_a',
    comprovantes: [{ pedidoId: 'ped_loja_a_1', codigoEntregaPin: '111222' }],
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.jsonBody.anonimizados, 1);

  const docAnon = firestoreFake.get('pedidos_delivery/ped_loja_a_1') as any;
  assert.equal(docAnon.cliente.nome, 'Cliente (Dados Excluídos LGPD)');
  assert.equal(docAnon.cliente.telefone, '');
  assert.equal(docAnon.enderecoEntrega.logradouro, 'Dados excluídos pelo titular (LGPD)');
});

test('criar_pedido rejeita sobrescrita de pedido existente (409) e limita cashback por valorTotal', async () => {
  const sobrescrita = await invocarClienteApi({
    acao: 'criar_pedido',
    lojaId: 'loja_a',
    pedido: {
      id: 'ped_loja_a_1',
      subtotal: 50,
      taxaEntrega: 0,
      valorTotal: 50,
      codigoEntregaPin: '555666',
      cliente: { nome: 'Invasor', telefone: '11999990000' },
      itens: [{ codigo: '1', nome: 'Item 1', quantidade: 1, preco_unitario: 50, subtotal: 50 }],
    },
  });
  assert.equal(sobrescrita.statusCode, 409);

  firestoreFake.set('config_delivery/loja_a', {
    cashbackConfig: {
      ativo: true,
      percentual: 10,
      valorMinimoPedido: 10,
      percentualMaximoUsoPedido: 50,
    },
    saldosCashbackClientes: {},
  });

  const pedidoZero = await invocarClienteApi({
    acao: 'criar_pedido',
    lojaId: 'loja_a',
    pedido: {
      id: 'ped_cashback_zero_1',
      subtotal: 200,
      taxaEntrega: 0,
      valorTotal: 0,
      codigoEntregaPin: '444555',
      cliente: { nome: 'Teste Zero', telefone: '11977776666' },
      itens: [{ codigo: '1', nome: 'Item', quantidade: 1, preco_unitario: 200, subtotal: 200 }],
    },
    metaPromocao: {
      cashbackUsado: 0,
      cashbackGerado: 20,
    },
  });
  assert.equal(pedidoZero.statusCode, 200);
  const cfgDepois = firestoreFake.get('config_delivery/loja_a') as any;
  assert.equal(cfgDepois?.saldosCashbackClientes?.['11977776666']?.saldo ?? 0, 0);
});
