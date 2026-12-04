import test from 'node:test';
import assert from 'node:assert/strict';
import { ItemEstoque } from '../src/types';
import {
  resolverPermitirVendaSemEstoque,
  podeVenderQuantidadeSemBloqueio,
  calcularBaixaLoteEstoque,
  aplicarBaixaFefoProduto,
  filtrarProdutosVisiveisCardapioCliente,
} from '../src/lib/estoqueZeroUtils';

function criarItem(overrides: Partial<ItemEstoque> = {}): ItemEstoque {
  return {
    codigo: '7894900011517',
    nome: 'Coca-Cola 2L',
    quantidade: 5,
    lote: 'L1',
    validade: '2027-06-01',
    preco_venda: 12,
    tipoCadastro: 'padrao',
    estoqueIlimitado: false,
    ...overrides,
  };
}

test('resolverPermitirVendaSemEstoque aplica padrão false, prioridade da loja e espelho do operador', () => {
  assert.equal(resolverPermitirVendaSemEstoque(undefined, undefined), false);
  assert.equal(resolverPermitirVendaSemEstoque({}, {}), false);
  assert.equal(resolverPermitirVendaSemEstoque({ permitirVendaSemEstoque: true }, { permitirVendaSemEstoque: false }), true);
  assert.equal(resolverPermitirVendaSemEstoque({ permitirVendaSemEstoque: false }, { permitirVendaSemEstoque: true }), false);
  assert.equal(resolverPermitirVendaSemEstoque({}, { permitirVendaSemEstoque: true }), true);
  assert.equal(resolverPermitirVendaSemEstoque(null, { permitirVendaSemEstoque: true }), true);
});

test('podeVenderQuantidadeSemBloqueio respeita configuração ativa/desativada e estoque ilimitado', () => {
  const itemNormal = criarItem({ quantidade: 2 });
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 2, 2, false), true);
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 3, 2, false), false);
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 1, 0, false), false);
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 0, 2, true), false);
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, -1, 2, true), false);

  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 3, 2, true), true);
  assert.equal(podeVenderQuantidadeSemBloqueio(itemNormal, 5, 0, true), true);

  const itemIlimitado = criarItem({ tipoCadastro: 'interno', estoqueIlimitado: true, quantidade: 0 });
  assert.equal(podeVenderQuantidadeSemBloqueio(itemIlimitado, 10, 0, false), true);

  const itemBalcaoLegado = criarItem({ tipoCadastro: 'interno', estoqueIlimitado: undefined, quantidade: 0 });
  assert.equal(podeVenderQuantidadeSemBloqueio(itemBalcaoLegado, 4, 0, false), true);
});

test('calcularBaixaLoteEstoque exclui lote zerado quando desativado e preserva último lote em 0 quando ativado', () => {
  const loteUnico = criarItem({ quantidade: 2 });

  const baixaParcial = calcularBaixaLoteEstoque([loteUnico], 0, 1, false);
  assert.equal(baixaParcial.acao, 'atualizar');
  assert.equal(baixaParcial.novoEstoque.length, 1);
  assert.equal(baixaParcial.novoEstoque[0].quantidade, 1);

  const baixaExcluiDesativado = calcularBaixaLoteEstoque([loteUnico], 0, 2, false);
  assert.equal(baixaExcluiDesativado.acao, 'excluir');
  assert.equal(baixaExcluiDesativado.novoEstoque.length, 0);

  const baixaAcimaSaldoAtivado = calcularBaixaLoteEstoque([loteUnico], 0, 5, true);
  assert.equal(baixaAcimaSaldoAtivado.acao, 'atualizar');
  assert.equal(baixaAcimaSaldoAtivado.novoEstoque.length, 1);
  assert.equal(baixaAcimaSaldoAtivado.novoEstoque[0].quantidade, 0);
  assert.equal(baixaAcimaSaldoAtivado.itemAfetado?.quantidade, 0);

  const loteJaZerado = criarItem({ quantidade: 0 });
  const baixaJaZerado = calcularBaixaLoteEstoque([loteJaZerado], 0, 3, true);
  assert.equal(baixaJaZerado.acao, 'atualizar');
  assert.equal(baixaJaZerado.novoEstoque.length, 1);
  assert.equal(baixaJaZerado.novoEstoque[0].quantidade, 0);
});

test('calcularBaixaLoteEstoque remove lote antigo esgotado quando existe outro lote e mantém apenas o último em 0', () => {
  const lote1 = criarItem({ lote: 'L1', validade: '2026-12-10', quantidade: 1 });
  const lote2 = criarItem({ lote: 'L2', validade: '2027-02-10', quantidade: 3 });

  const primeiraBaixa = calcularBaixaLoteEstoque([lote1, lote2], 0, 1, true);
  assert.equal(primeiraBaixa.acao, 'excluir');
  assert.equal(primeiraBaixa.novoEstoque.length, 1);
  assert.equal(primeiraBaixa.novoEstoque[0].lote, 'L2');

  const segundaBaixa = calcularBaixaLoteEstoque(primeiraBaixa.novoEstoque, 0, 3, true);
  assert.equal(segundaBaixa.acao, 'atualizar');
  assert.equal(segundaBaixa.novoEstoque.length, 1);
  assert.equal(segundaBaixa.novoEstoque[0].lote, 'L2');
  assert.equal(segundaBaixa.novoEstoque[0].quantidade, 0);

  const itemIlimitado = criarItem({ tipoCadastro: 'interno', estoqueIlimitado: true, quantidade: 99999 });
  const resIlimitado = calcularBaixaLoteEstoque([itemIlimitado], 0, 10, false);
  assert.equal(resIlimitado.acao, 'nenhuma');
  assert.equal(resIlimitado.novoEstoque[0].quantidade, 99999);
});

test('aplicarBaixaFefoProduto executa baixa FEFO respeitando lotePreferencial, vencidos e último lote em 0', () => {
  const vencido = criarItem({ lote: 'VENC', validade: '2026-01-01', quantidade: 4 });
  const lote1 = criarItem({ lote: 'L1', validade: '2026-12-20', quantidade: 2 });
  const lote2 = criarItem({ lote: 'L2', validade: '2027-03-10', quantidade: 3 });

  // 1. Ignora lote vencido no delivery sem tocá-lo e consome L1 + L2
  const resIgnoraVencido = aplicarBaixaFefoProduto(
    [vencido, lote1, lote2],
    { codigo: '7894900011517', ignorarVencidos: true, hojeIso: '2026-12-04' },
    5,
    true
  );
  assert.deepEqual(resIgnoraVencido.primeiroLoteUsado, { lote: 'L1', validade: '2026-12-20' });
  assert.equal(resIgnoraVencido.novoEstoque.some((x) => x.lote === 'VENC' && x.quantidade === 4), true);

  // 2. Com múltiplos lotes ativos e permitirVendaSemEstoque = true, exclui o lote antigo esgotado (L1) e mantém o último (L2) em 0
  const resAtivado = aplicarBaixaFefoProduto(
    [lote1, lote2],
    { codigo: '7894900011517' },
    5,
    true
  );
  assert.deepEqual(resAtivado.primeiroLoteUsado, { lote: 'L1', validade: '2026-12-20' });
  assert.equal(resAtivado.itensExcluir.map((x) => x.lote).join(','), 'L1');
  assert.equal(resAtivado.itensAtualizar.map((x) => `${x.lote}:${x.quantidade}`).join(','), 'L2:0');
  assert.equal(resAtivado.novoEstoque.length, 1);
  assert.equal(resAtivado.novoEstoque[0].lote, 'L2');
  assert.equal(resAtivado.novoEstoque[0].quantidade, 0);

  // 3. Respeita lotePreferencial antes da ordenação por validade
  const resPreferencial = aplicarBaixaFefoProduto(
    [lote1, lote2],
    { codigo: '7894900011517', lotePreferencial: 'L2' },
    2,
    true
  );
  assert.deepEqual(resPreferencial.primeiroLoteUsado, { lote: 'L2', validade: '2027-03-10' });
  assert.equal(resPreferencial.novoEstoque.find((x) => x.lote === 'L2')?.quantidade, 1);
  assert.equal(resPreferencial.novoEstoque.find((x) => x.lote === 'L1')?.quantidade, 2);

  // 4. Vendendo com lote único já zerado quando permitirVendaSemEstoque = true mantém em 0 sem excluir
  const zerado = criarItem({ lote: 'Z1', validade: '2027-05-01', quantidade: 0 });
  const resZerado = aplicarBaixaFefoProduto([zerado], { codigo: '7894900011517' }, 2, true);
  assert.equal(resZerado.novoEstoque.length, 1);
  assert.equal(resZerado.novoEstoque[0].quantidade, 0);
  assert.equal(resZerado.itensExcluir.length, 0);
  assert.deepEqual(resZerado.primeiroLoteUsado, { lote: 'Z1', validade: '2027-05-01' });

  // 5. Com permitirVendaSemEstoque = false e venda consumindo todo lote único, exclui
  const resDesativado = aplicarBaixaFefoProduto([lote1], { codigo: '7894900011517' }, 2, false);
  assert.equal(resDesativado.novoEstoque.length, 0);
  assert.equal(resDesativado.itensExcluir.length, 1);
});

test('filtrarProdutosVisiveisCardapioCliente sempre oculta itens controlados zerados do cardápio do cliente', () => {
  const itensCardapio: ItemEstoque[] = [
    criarItem({ codigo: 'ZERADO_PADRAO', nome: 'Cerveja Lata', quantidade: 0 }),
    criarItem({ codigo: 'NEGATIVO_SEGURANCA', nome: 'Água Mineral', quantidade: -2 }),
    criarItem({
      codigo: 'BALCAO_CONTROLADO_ZERADO',
      nome: 'Porção Controlada',
      tipoCadastro: 'interno',
      estoqueIlimitado: false,
      quantidade: 0,
    }),
    criarItem({
      codigo: 'BALCAO_ILIMITADO_ZERADO',
      nome: 'Espetinho Contínuo',
      tipoCadastro: 'interno',
      estoqueIlimitado: true,
      quantidade: 0,
    }),
    criarItem({
      codigo: 'BALCAO_LEGADO',
      nome: 'Drink da Casa',
      tipoCadastro: 'interno',
      estoqueIlimitado: undefined,
      quantidade: 0,
    }),
    criarItem({ codigo: 'DISPONIVEL', nome: 'Refrigerante 2L', quantidade: 4 }),
  ];

  const visiveis = filtrarProdutosVisiveisCardapioCliente(itensCardapio);
  assert.deepEqual(
    visiveis.map((v) => v.codigo),
    ['BALCAO_ILIMITADO_ZERADO', 'BALCAO_LEGADO', 'DISPONIVEL']
  );
});
