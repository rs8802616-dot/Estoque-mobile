import test from 'node:test';
import assert from 'node:assert/strict';
import { ItemEstoque } from '../src/types';
import {
  localizarProdutoExistenteParaNota,
  calcularPrecificacaoInicialItemNota,
  sanitizarEntradaDecimal,
  parseEntradaDecimal,
  formatarValorNumericoCampo,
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
