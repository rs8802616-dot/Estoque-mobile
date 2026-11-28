import test from 'node:test';
import assert from 'node:assert/strict';
import {
  obterTokensEanImages,
  consultarEanImagesPorCodigo,
} from '../api/_eanImages.js';

test('obterTokensEanImages faz parse de múltiplas chaves separadas por vírgula ou espaço', () => {
  const tokens = obterTokensEanImages('k1, k2;k3\nk4');
  assert.deepEqual(tokens, ['k1', 'k2', 'k3', 'k4']);

  const anterior = process.env.EANIMAGES_TOKENS;
  try {
    process.env.EANIMAGES_TOKENS = 'env_a,env_b';
    assert.deepEqual(obterTokensEanImages(), ['env_a', 'env_b']);
  } finally {
    if (anterior === undefined) delete process.env.EANIMAGES_TOKENS;
    else process.env.EANIMAGES_TOKENS = anterior;
  }
});

test('consultarEanImagesPorCodigo rotaciona chaves em 429/401 e normaliza produto encontrado', async () => {
  const chamadasAuth: string[] = [];
  let tentativa = 0;

  const mockFetch = async (_url: string, init?: RequestInit) => {
    const auth = (init?.headers as Record<string, string>)?.Authorization || '';
    chamadasAuth.push(auth);
    tentativa += 1;

    if (tentativa === 1) {
      return new Response(JSON.stringify({ error: 'rate limit' }), { status: 429 });
    }
    if (tentativa === 2) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    }

    return new Response(
      JSON.stringify({
        items: [
          {
            ean: '7894900011517',
            found: true,
            name: 'Refrigerante Coca-Cola 2L',
            brand: 'Coca-Cola',
            category: 'Bebidas',
            ncm: '2202.10.00',
            description: 'Refrigerante sabor cola',
            image: {
              available: true,
              downloadUrl: 'https://cdn.eanimages.com.br/7894900011517.png',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const resultado = await consultarEanImagesPorCodigo('7894900011517', {
    tokensOverride: 'key_1,key_2,key_3,key_4',
    fetchImpl: mockFetch as typeof fetch,
  });

  assert.equal(chamadasAuth.length, 3);
  assert.equal(new Set(chamadasAuth).size, 3);
  assert.ok(resultado);
  assert.equal(resultado.ean, '7894900011517');
  assert.equal(resultado.nomeProduto, 'Refrigerante Coca-Cola 2L');
  assert.equal(resultado.marca, 'Coca-Cola');
  assert.equal(resultado.categoria, 'Bebidas');
  assert.equal(resultado.ncm, '22021000');
  assert.equal(resultado.fotoUrl, 'https://cdn.eanimages.com.br/7894900011517.png');
  assert.match(resultado.fonte, /EAN Images/i);
});

test('consultarEanImagesPorCodigo para imediatamente quando API retorna found: false', async () => {
  let chamadas = 0;
  const mockFetch = async () => {
    chamadas += 1;
    return new Response(
      JSON.stringify({
        items: [{ ean: '7890000000000', found: false }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const resultado = await consultarEanImagesPorCodigo('7890000000000', {
    tokensOverride: 'k1,k2,k3,k4',
    fetchImpl: mockFetch as typeof fetch,
  });

  assert.equal(resultado, null);
  assert.equal(chamadas, 1);
});

test('consultarEanImagesPorCodigo ignora EAN inválido e ausência de tokens sem chamar fetch', async () => {
  let chamadas = 0;
  const mockFetch = async () => {
    chamadas += 1;
    return new Response('{}', { status: 200 });
  };

  const curto = await consultarEanImagesPorCodigo('1234', {
    tokensOverride: 'k1',
    fetchImpl: mockFetch as typeof fetch,
  });
  assert.equal(curto, null);
  assert.equal(chamadas, 0);
});
