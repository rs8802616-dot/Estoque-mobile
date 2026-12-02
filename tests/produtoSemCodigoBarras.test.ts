import test from 'node:test';
import assert from 'node:assert/strict';
import { ItemEstoque } from '../src/types';
import {
  analisarConversaoParaSemCodigoBarras,
  atualizarCodigosOcultosCardapio,
  gerarCodigoInternoUnicoParaLoja,
  montarEstoqueConvertidoSemCodigoBarras,
} from '../src/utils/produtoSemCodigoBarras';

function mkItem(overrides: Partial<ItemEstoque>): ItemEstoque {
  return {
    lojaId: 'rodrigo',
    codigo: '7890001',
    nome: 'Espetinho de Carne',
    quantidade: 10,
    validade: '2026-12-31',
    lote: '',
    preco_custo: 4,
    preco_venda: 10,
    tipoCadastro: 'padrao',
    exclusivoLoja: false,
    ...overrides,
  };
}

test('gerarCodigoInternoUnicoParaLoja evita colisoes mesmo com codigos fora de ordem', () => {
  const estoque: ItemEstoque[] = [
    mkItem({ codigo: 'BAL-01', tipoCadastro: 'interno', exclusivoLoja: true }),
    mkItem({ codigo: 'BAL-03', tipoCadastro: 'interno', exclusivoLoja: true }),
    mkItem({ codigo: '999', codigo_barras: 'BAL-04' }),
  ];

  assert.equal(gerarCodigoInternoUnicoParaLoja(estoque, 'BAL'), 'BAL-05');
  assert.equal(gerarCodigoInternoUnicoParaLoja([], 'ESP'), 'ESP-01');
});

test('analisarConversaoParaSemCodigoBarras identifica lotes, colisoes e nomes internos equivalentes', () => {
  const estoque: ItemEstoque[] = [
    mkItem({ codigo: '123456', nome: 'Espetinho de Frango', quantidade: 5, validade: '2026-12-20' }),
    mkItem({ codigo: '123456', nome: 'Espetinho de Frango', quantidade: 7, validade: '2026-12-25', lote: 'L2' }),
    mkItem({
      codigo: 'ESP-01',
      nome: 'Espetinho   de Frango',
      quantidade: 3,
      tipoCadastro: 'interno',
      exclusivoLoja: true,
    }),
    mkItem({
      codigo: 'BAL-01',
      nome: 'Água sem Gás',
      quantidade: 20,
      tipoCadastro: 'interno',
      exclusivoLoja: true,
    }),
  ];

  const analiseComColisao = analisarConversaoParaSemCodigoBarras(estoque, '123456', 'BAL-01');
  assert.equal(analiseComColisao.lotesOrigem.length, 2);
  assert.equal(analiseComColisao.totalUnidades, 12);
  assert.equal(analiseComColisao.colisaoCodigo?.codigo, 'BAL-01');
  assert.equal(analiseComColisao.duplicatasNomeInterno.length, 1);
  assert.equal(analiseComColisao.duplicatasNomeInterno[0].codigo, 'ESP-01');
});

test('montarEstoqueConvertidoSemCodigoBarras converte todos os lotes sem duplicar e remove codigo_barras', () => {
  const estoque: ItemEstoque[] = [
    mkItem({
      codigo: '7890001',
      codigo_barras: '7890001',
      firestoreDocId: 'rodrigo_7890001_2026-12-20_semlote',
      nome: 'Porção de Fritas',
      quantidade: 6,
      validade: '2026-12-20',
      lote: '',
      preco_venda: 25,
    }),
    mkItem({
      codigo: '7890001',
      codigo_barras: '7890001',
      firestoreDocId: 'rodrigo_7890001_2026-12-30_L2',
      nome: 'Porção de Fritas',
      quantidade: 4,
      validade: '2026-12-30',
      lote: 'L2',
      preco_venda: 25,
    }),
    mkItem({
      codigo: '7894900011517',
      codigo_barras: '7894900011517',
      nome: 'Coca-Cola 2L',
      quantidade: 12,
    }),
  ];

  const res = montarEstoqueConvertidoSemCodigoBarras(estoque, {
    codigoOrigem: '7890001',
    codigoDestino: 'BAL-01',
    estoqueIlimitado: false,
  });

  assert.equal(res.lotesOriginaisRemovidos.length, 2);
  assert.equal(res.lotesConvertidosSalvos.length, 2);
  assert.equal(res.estoqueAtualizado.length, 3);
  assert.equal(res.estoqueAtualizado.filter((x) => x.codigo === '7890001').length, 0);

  const convertidos = res.estoqueAtualizado.filter((x) => x.codigo === 'BAL-01');
  assert.equal(convertidos.length, 2);
  for (const c of convertidos) {
    assert.equal(c.tipoCadastro, 'interno');
    assert.equal(c.exclusivoLoja, true);
    assert.equal(c.estoqueIlimitado, false);
    assert.equal('codigo_barras' in c, false);
    assert.equal('firestoreDocId' in c, false);
  }
});

test('montarEstoqueConvertidoSemCodigoBarras bloqueia colisao sem merge e soma quantidades quando merge ativado', () => {
  const estoque: ItemEstoque[] = [
    mkItem({
      codigo: '999999',
      codigo_barras: '999999',
      nome: 'Espetinho de Carne',
      quantidade: 5,
      validade: '2026-12-31',
      lote: '',
    }),
    mkItem({
      codigo: 'ESP-01',
      nome: 'Espetinho de Carne',
      quantidade: 8,
      validade: '2026-12-31',
      lote: '',
      tipoCadastro: 'interno',
      exclusivoLoja: true,
    }),
  ];

  assert.throws(() =>
    montarEstoqueConvertidoSemCodigoBarras(estoque, {
      codigoOrigem: '999999',
      codigoDestino: 'ESP-01',
      mesclarNoDestino: false,
    })
  );

  const merged = montarEstoqueConvertidoSemCodigoBarras(estoque, {
    codigoOrigem: '999999',
    codigoDestino: 'ESP-01',
    mesclarNoDestino: true,
    estoqueIlimitado: false,
  });

  assert.equal(merged.estoqueAtualizado.length, 1);
  assert.equal(merged.estoqueAtualizado[0].codigo, 'ESP-01');
  assert.equal(merged.estoqueAtualizado[0].quantidade, 13);
  assert.equal(merged.estoqueAtualizado[0].tipoCadastro, 'interno');
});

test('atualizarCodigosOcultosCardapio substitui codigo antigo sem duplicar entradas', () => {
  const { atualizado, alterou } = atualizarCodigosOcultosCardapio(
    ['7890001', 'ESP-02', 'BAL-01'],
    '7890001',
    'BAL-01'
  );
  assert.equal(alterou, true);
  assert.deepEqual(atualizado, ['BAL-01', 'ESP-02']);
});
