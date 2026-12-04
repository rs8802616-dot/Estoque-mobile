import test from 'node:test';
import assert from 'node:assert/strict';
import { ItemEstoque, ProdutoCatalogo } from '../src/types';
import {
  ItemNotaEnriquecivel,
  localizarProdutoExistenteParaNota,
  calcularPrecificacaoInicialItemNota,
  sanitizarEntradaDecimal,
  parseEntradaDecimal,
  formatarValorNumericoCampo,
  isEanConsultavelNota,
  enriquecerItemNotaPorEAN,
  enriquecerListaEansNota,
  aplicarEnriquecimentoEmItemNota,
  buscarOpenFoodFactsPorEAN,
} from '../src/lib/entradaNotaFiscalUtils';

function criarItem(overrides: Partial<ItemEstoque>): ItemEstoque {
  return {
    lojaId: 'rodrigo',
    codigo: '7894900011517',
    codigo_barras: '7894900011517',
    nome: 'Refrigerante Coca-Cola Original 2L',
    quantidade: 10,
    lote: 'LOTE-01',
    validade: '2027-06-30',
    preco_custo: 7.5,
    preco_venda: 12,
    tipoCadastro: 'padrao',
    ...overrides,
  };
}

test('localizarProdutoExistenteParaNota casa EAN exato e EAN com zero à esquerda', () => {
  const coca = criarItem({ codigo: '7894900011517', codigo_barras: '7894900011517', preco_venda: 12, quantidade: 8 });
  const matchExato = localizarProdutoExistenteParaNota([coca], '7894900011517', 'BEB002');
  assert.equal(matchExato.produtoExistente?.nome, coca.nome);
  assert.equal(matchExato.precoVendaExistente, 12);
  assert.equal(matchExato.saldoTotalEstoque, 8);

  const matchZeroEsquerda = localizarProdutoExistenteParaNota([coca], '07894900011517', 'BEB002');
  assert.equal(matchZeroEsquerda.produtoExistente?.codigo, '7894900011517');
  assert.equal(matchZeroEsquerda.precoVendaExistente, 12);
});

test('localizarProdutoExistenteParaNota soma saldo de múltiplos lotes e recupera preço de venda positivo', () => {
  const lotePrincipalSemPreco = criarItem({
    lote: 'L1',
    quantidade: 6,
    validade: '2027-01-15',
    preco_venda: 0,
  });
  const loteSecundarioComPreco = criarItem({
    lote: 'L2',
    quantidade: 14,
    validade: '2027-03-20',
    preco_venda: 12,
  });

  const match = localizarProdutoExistenteParaNota(
    [lotePrincipalSemPreco, loteSecundarioComPreco],
    '7894900011517',
    'BEB002'
  );
  assert.equal(match.saldoTotalEstoque, 20);
  assert.equal(match.precoVendaExistente, 12);
});

test('localizarProdutoExistenteParaNota só usa fallback cProd quando não há EAN e cProd >= 4 caracteres', () => {
  const itemCurto = criarItem({ codigo: '001', codigo_barras: undefined, preco_venda: 9 });
  const itemInterno = criarItem({ codigo: 'INT1001', codigo_barras: undefined, preco_venda: 15, quantidade: 5 });

  const semMatchCurto = localizarProdutoExistenteParaNota([itemCurto, itemInterno], '', '001');
  assert.equal(semMatchCurto.produtoExistente, undefined);
  assert.equal(semMatchCurto.precoVendaExistente, 0);

  const comMatchLongo = localizarProdutoExistenteParaNota([itemCurto, itemInterno], '', 'INT1001');
  assert.equal(comMatchLongo.produtoExistente?.codigo, 'INT1001');
  assert.equal(comMatchLongo.precoVendaExistente, 15);
  assert.equal(comMatchLongo.saldoTotalEstoque, 5);

  const naoUsaCProdSeEanNaoEncontrado = localizarProdutoExistenteParaNota([itemInterno], '7899999999999', 'INT1001');
  assert.equal(naoUsaCProdSeEanNaoEncontrado.produtoExistente, undefined);
});

test('calcularPrecificacaoInicialItemNota puxa preço do estoque e calcula margem real sobre custo da nota', () => {
  const cocaSemCusto = criarItem({ preco_custo: 0, preco_venda: 12 });
  const resSemCusto = calcularPrecificacaoInicialItemNota({
    custoUnitario: 7.8,
    margemPadraoGlobal: 35,
    produtoExistente: cocaSemCusto,
    precoVendaExistente: 12,
  });
  assert.equal(resSemCusto.precoVendaSugerido, 12);
  assert.equal(resSemCusto.margemLucroPorcentagem, 53.8);
  assert.equal(resSemCusto.precoVendaEstoqueOriginal, 12);
  assert.equal(resSemCusto.precoMantidoDoEstoque, true);

  const cocaComCusto = criarItem({ preco_custo: 7.0, preco_venda: 12 });
  const resComCusto = calcularPrecificacaoInicialItemNota({
    custoUnitario: 7.8,
    margemPadraoGlobal: 35,
    produtoExistente: cocaComCusto,
    precoVendaExistente: 12,
  });
  assert.equal(resComCusto.precoVendaSugerido, 12);
  assert.equal(resComCusto.margemLucroPorcentagem, 53.8);
  assert.equal(resComCusto.precoMantidoDoEstoque, true);
});

test('calcularPrecificacaoInicialItemNota mantém preço do estoque mesmo se custo superar preço (margem negativa) e aplica margem padrão em novos', () => {
  const existente = criarItem({ preco_venda: 10 });
  const resMargemNegativa = calcularPrecificacaoInicialItemNota({
    custoUnitario: 11,
    margemPadraoGlobal: 35,
    produtoExistente: existente,
    precoVendaExistente: 10,
  });
  assert.equal(resMargemNegativa.precoVendaSugerido, 10);
  assert.equal(resMargemNegativa.margemLucroPorcentagem, -9.1);
  assert.equal(resMargemNegativa.precoMantidoDoEstoque, true);

  const resNovo = calcularPrecificacaoInicialItemNota({
    custoUnitario: 3.15,
    margemPadraoGlobal: 35,
  });
  assert.equal(resNovo.precoVendaSugerido, 4.25);
  assert.equal(resNovo.margemLucroPorcentagem, 35);
  assert.equal(resNovo.precoVendaEstoqueOriginal, undefined);
  assert.equal(resNovo.precoMantidoDoEstoque, false);
});

test('sanitizarEntradaDecimal e parseEntradaDecimal evitam zero persistente e tratam vírgula/ponto e negativos', () => {
  assert.equal(sanitizarEntradaDecimal(''), '');
  assert.equal(parseEntradaDecimal(''), null);

  assert.equal(sanitizarEntradaDecimal('05'), '5');
  assert.equal(sanitizarEntradaDecimal('012'), '12');
  assert.equal(sanitizarEntradaDecimal('00'), '0');
  assert.equal(sanitizarEntradaDecimal('0'), '0');

  assert.equal(parseEntradaDecimal('0,50'), 0.5);
  assert.equal(parseEntradaDecimal(',5'), 0.5);
  assert.equal(parseEntradaDecimal('12,50'), 12.5);
  assert.equal(parseEntradaDecimal('12.50'), 12.5);
  assert.equal(sanitizarEntradaDecimal('12,5,3'), '12,53');

  assert.equal(parseEntradaDecimal('-9,1', true), -9.1);
  assert.equal(parseEntradaDecimal('-9,1', false), 9.1);
  assert.equal(parseEntradaDecimal('-', true), null);
});

test('formatarValorNumericoCampo formata valores inteiros e decimais para exibição em português', () => {
  assert.equal(formatarValorNumericoCampo(12, 2), '12,00');
  assert.equal(formatarValorNumericoCampo(53.8, 1), '53,8');
  assert.equal(formatarValorNumericoCampo(35, 1), '35');
  assert.equal(formatarValorNumericoCampo(48), '48');
  assert.equal(formatarValorNumericoCampo(0, 2), '0,00');
});

test('isEanConsultavelNota valida formato GTIN/EAN e rejeita inválidos ou zerados', () => {
  assert.equal(isEanConsultavelNota('7894900011517'), true);
  assert.equal(isEanConsultavelNota('78912345'), true);
  assert.equal(isEanConsultavelNota('07894900011517'), true);

  assert.equal(isEanConsultavelNota(''), false);
  assert.equal(isEanConsultavelNota('SEM GTIN'), false);
  assert.equal(isEanConsultavelNota('00000000'), false);
  assert.equal(isEanConsultavelNota('0000000000000'), false);
  assert.equal(isEanConsultavelNota('1234567'), false);
  assert.equal(isEanConsultavelNota('BEB001'), false);
});

test('enriquecerItemNotaPorEAN segue cascata Catálogo Local -> Banco -> APIs sem chamadas desnecessárias', async () => {
  const catLocal: ProdutoCatalogo[] = [
    {
      codigo: '7894900011517',
      nome: 'Refrigerante Coca-Cola 2L',
      marca: 'Coca-Cola',
      categoria: 'Bebidas Não Alcoólicas',
      foto: 'https://cdn.exemplo/coca.png',
    },
  ];

  let chamadasBanco = 0;
  let chamadasApi = 0;

  // 1. Encontra no catálogo local (inclusive com zero à esquerda) -> não chama banco nem API
  const resLocal = await enriquecerItemNotaPorEAN('07894900011517', {
    catalogoLocal: catLocal,
    buscarCatalogoBanco: async () => {
      chamadasBanco++;
      return null;
    },
    buscarApisExternas: async () => {
      chamadasApi++;
      return null;
    },
  });
  assert.equal(resLocal?.origem, 'catalogo_local');
  assert.equal(resLocal?.marca, 'Coca-Cola');
  assert.equal(resLocal?.foto, 'https://cdn.exemplo/coca.png');
  assert.equal(chamadasBanco, 0);
  assert.equal(chamadasApi, 0);

  // 2. Não tem local, encontra no banco Firestore -> não chama API externa
  const resBanco = await enriquecerItemNotaPorEAN('7891149103300', {
    catalogoLocal: catLocal,
    buscarCatalogoBanco: async (ean) =>
      ean === '7891149103300'
        ? {
            codigo: ean,
            nome: 'Cerveja Pilsen 350ml',
            marca: 'Skol',
            categoria: 'Cervejas',
            imagem: 'https://cdn.exemplo/skol.jpg',
          }
        : null,
    buscarApisExternas: async () => {
      chamadasApi++;
      return null;
    },
  });
  assert.equal(resBanco?.origem, 'catalogo_banco');
  assert.equal(resBanco?.marca, 'Skol');
  assert.equal(resBanco?.categoria, 'Cervejas');
  assert.equal(resBanco?.foto, 'https://cdn.exemplo/skol.jpg');
  assert.equal(chamadasApi, 0);

  // 3. Não tem local nem no banco -> busca nas APIs externas e retorna metadados
  const resApi = await enriquecerItemNotaPorEAN('7896045506156', {
    catalogoLocal: catLocal,
    buscarCatalogoBanco: async () => null,
    buscarApisExternas: async () => ({
      nomeProduto: 'Cerveja Heineken Long Neck 330ml',
      marca: 'Heineken',
      categoria: 'Cervejas',
      fotoUrl: 'https://cdn.exemplo/heineken.png',
      ncm: '22030000',
      fonte: 'API SI5 Global',
    }),
  });
  assert.equal(resApi?.origem, 'api');
  assert.equal(resApi?.nome, 'Cerveja Heineken Long Neck 330ml');
  assert.equal(resApi?.marca, 'Heineken');
  assert.equal(resApi?.categoria, 'Cervejas');
  assert.equal(resApi?.foto, 'https://cdn.exemplo/heineken.png');
  assert.equal(resApi?.fonteLabel, 'API SI5 Global');
});

test('enriquecerItemNotaPorEAN ignora nomes placeholder e trata falhas de rede sem lançar exceção', async () => {
  const resPlaceholder = await enriquecerItemNotaPorEAN('7890000012345', {
    catalogoLocal: [],
    buscarCatalogoBanco: async () => {
      throw new Error('offline');
    },
    buscarApisExternas: async () => ({
      nomeProduto: 'Produto Sem Título',
      fonte: 'API Teste',
    }),
  });
  assert.equal(resPlaceholder, null);

  const resErroApi = await enriquecerItemNotaPorEAN('7890000012345', {
    catalogoLocal: [],
    buscarCatalogoBanco: async () => null,
    buscarApisExternas: async () => {
      throw new Error('timeout');
    },
  });
  assert.equal(resErroApi, null);
});

test('enriquecerListaEansNota deduplica EANs, respeita concorrência e suporta cancelamento', async () => {
  const consultados: string[] = [];
  let cancelado = false;
  let progressos = 0;

  const mapa = await enriquecerListaEansNota(
    ['7891111111111', '7891111111111', 'SEM GTIN', '7892222222222', '7893333333333'],
    {
      catalogoLocal: [],
      buscarCatalogoBanco: async () => null,
      buscarApisExternas: async (ean) => {
        consultados.push(ean);
        if (consultados.length === 2) {
          cancelado = true;
        }
        return {
          nomeProduto: `Prod ${ean}`,
          fonte: 'API Mock',
        };
      },
    },
    {
      concorrencia: 1,
      deveCancelar: () => cancelado,
      onProgresso: () => {
        progressos++;
      },
    }
  );

  assert.equal(consultados.length, 2);
  assert.equal(progressos, 1);
  assert.equal(mapa.has('7891111111111'), true);
  assert.equal(mapa.has('7893333333333'), false);
});

test('aplicarEnriquecimentoEmItemNota preserva NCM fiscal da NF-e e guarda nomeOriginalNota', () => {
  const itemBase: ItemNotaEnriquecivel = {
    xProd: 'REFRIG COCA COLA PET 2L',
    ncm: '22021000',
    buscandoDadosExternos: true,
  };

  const enriquecido = aplicarEnriquecimentoEmItemNota(itemBase, {
    nome: 'Refrigerante Coca-Cola Original 2L',
    marca: 'Coca-Cola',
    categoria: 'Bebidas Não Alcoólicas',
    foto: 'https://cdn.exemplo/coca.png',
    ncm: '99999999',
    origem: 'api',
    fonteLabel: 'Bluesoft Cosmos',
  });

  assert.equal(enriquecido.xProd, 'Refrigerante Coca-Cola Original 2L');
  assert.equal(enriquecido.nomeOriginalNota, 'REFRIG COCA COLA PET 2L');
  assert.equal(enriquecido.ncm, '22021000');
  assert.equal(enriquecido.marca, 'Coca-Cola');
  assert.equal(enriquecido.categoria, 'Bebidas Não Alcoólicas');
  assert.equal(enriquecido.foto, 'https://cdn.exemplo/coca.png');
  assert.equal(enriquecido.origemEnriquecimento, 'api');
  assert.equal(enriquecido.fonteEnriquecimento, 'Bluesoft Cosmos');
  assert.equal(enriquecido.buscandoDadosExternos, false);

  const semDados = aplicarEnriquecimentoEmItemNota(itemBase, null);
  assert.equal(semDados.xProd, 'REFRIG COCA COLA PET 2L');
  assert.equal(semDados.buscandoDadosExternos, false);
});

test('buscarOpenFoodFactsPorEAN extrai nome, marca, categoria e foto quando API responde status 1', async () => {
  const mockFetch = (async () =>
    ({
      ok: true,
      json: async () => ({
        status: 1,
        product: {
          product_name_pt: 'Biscoito Recheado Chocolate',
          brands: 'Oreo',
          quantity: '90g',
          categories_tags: ['en:snacks', 'en:biscuits'],
          image_front_url: 'https://images.openfoodfacts.org/oreo.jpg',
        },
      }),
    }) as unknown as Response) as typeof fetch;

  const res = await buscarOpenFoodFactsPorEAN('7622210615015', mockFetch);
  assert.ok(res);
  assert.equal(res.marca, 'Oreo');
  assert.equal(res.categoria, 'Biscoitos & Snacks');
  assert.equal(res.fotoUrl, 'https://images.openfoodfacts.org/oreo.jpg');
  assert.equal(res.fonte, 'Open Food Facts');
});
