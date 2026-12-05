import test from 'node:test';
import assert from 'node:assert/strict';
import { Supermercado, Venda } from '../src/types';
import {
  formatarFormaPagamentoCupom,
  montarLayoutCupomImagem,
  quebrarTextoPorCaracteres,
} from '../src/utils/cupomImagemUtils.ts';

const lojaTeste: Supermercado = {
  id: 'loja_01',
  nome: 'rodrigo',
  cnpj: '09.560.620/169',
  senha: 'hash_fixture_nao_usado',
  endereco: 'QNN 12 Conjunto A Lote 4 - Ceilândia',
  telefone: '(61) 99999-8888',
  dataCadastro: '2026-12-01',
};

const vendaBase: Venda = {
  id: 'venda_95142714',
  lojaId: 'loja_01',
  data: '2026-12-05',
  hora: '15:25',
  timestamp: 1796495100000,
  operadorId: 'admin_01',
  operadorNome: 'Administrador do Supermercado',
  formaPagamento: 'pix',
  status: 'concluida',
  valorTotal: 12.0,
  itens: [
    {
      codigo: '7894900011517',
      nome: 'Refrigerante Coca-Cola Original Garrafa Pet 2 Litros',
      quantidade: 1,
      preco_unitario: 12.0,
      subtotal: 12.0,
    },
  ],
};

test('formatarFormaPagamentoCupom traduz todas as modalidades do caixa', () => {
  assert.equal(formatarFormaPagamentoCupom('pix'), 'PIX ONLINE / INSTANTÂNEO');
  assert.equal(formatarFormaPagamentoCupom('cartao_credito'), 'CARTÃO DE CRÉDITO');
  assert.equal(formatarFormaPagamentoCupom('cartao_debito'), 'CARTÃO DE DÉBITO');
  assert.equal(formatarFormaPagamentoCupom('dinheiro'), 'DINHEIRO (ESPÉCIE)');
  assert.equal(formatarFormaPagamentoCupom('fiado'), 'CADERNETA / FIADO');
  assert.equal(formatarFormaPagamentoCupom('vale'), 'VALE');
});

test('quebrarTextoPorCaracteres quebra palavras longas e chaves NFC-e sem perder caracteres', () => {
  const normal = quebrarTextoPorCaracteres('Refrigerante Coca-Cola Original Garrafa Pet 2 Litros', 22);
  assert.equal(normal.length >= 2, true);
  assert.equal(normal.every((l) => l.length <= 22), true);
  assert.equal(normal.join(' '), 'Refrigerante Coca-Cola Original Garrafa Pet 2 Litros');

  const chave44 = '53261209560620000169650010000001231123456789';
  const quebrada = quebrarTextoPorCaracteres(chave44, 20);
  assert.deepEqual(quebrada, [
    '53261209560620000169',
    '65001000000123112345',
    '6789',
  ]);
});

test('montarLayoutCupomImagem gera layout nao fiscal completo em 80mm e 58mm', () => {
  const layout80 = montarLayoutCupomImagem({
    venda: vendaBase,
    loja: lojaTeste,
    larguraBobina: '80mm',
    dataImpressao: new Date(2026, 11, 5, 15, 25),
  });
  assert.equal(layout80.larguraPx, 680);
  assert.equal(layout80.alturaPx > 350, true);
  assert.equal(layout80.nomeArquivo, 'Cupom_Venda_95142714.png');
  assert.match(layout80.legendaCurta, /Cupom de Venda #95142714/);
  assert.match(layout80.legendaCurta, /R\$ 12,00/);

  const temTituloLoja = layout80.linhas.some((l) => l.tipo === 'titulo' && l.texto === 'rodrigo');
  const temSubtituloNaoFiscal = layout80.linhas.some(
    (l) => l.tipo === 'subtitulo' && l.texto === 'CUPOM NÃO FISCAL DE VENDA'
  );
  const itemLinha = layout80.linhas.find((l) => l.tipo === 'itemTabela');
  assert.equal(temTituloLoja, true);
  assert.equal(temSubtituloNaoFiscal, true);
  assert.ok(itemLinha && itemLinha.tipo === 'itemTabela');
  assert.equal(itemLinha.codigo, '7894900011517');
  assert.equal(itemLinha.totalTexto, '12.00');

  const layout58 = montarLayoutCupomImagem({
    venda: vendaBase,
    loja: lojaTeste,
    larguraBobina: '58mm',
  });
  assert.equal(layout58.larguraPx, 560);
  assert.equal(layout58.alturaPx > layout80.alturaPx - 10, true);
});

test('montarLayoutCupomImagem inclui delivery, desconto, troco, estorno e NFC-e autorizada', () => {
  const vendaDeliveryEstornada: Venda = {
    ...vendaBase,
    id: 'venda_AABBCCDD',
    formaPagamento: 'dinheiro',
    origem: 'delivery',
    status: 'estornada',
    taxaEntrega: 5.0,
    desconto: 2.0,
    valorRecebido: 20.0,
    troco: 5.0,
    valorTotal: 15.0,
  };
  const layoutDel = montarLayoutCupomImagem({
    venda: vendaDeliveryEstornada,
    loja: lojaTeste,
    nomeCliente: 'Maria Silva',
  });
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'linhaMeta' && l.valor === 'ENTREGA / DELIVERY'),
    true
  );
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'linhaMeta' && l.valor === 'Maria Silva'),
    true
  );
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'linhaTotal' && l.rotulo === 'TAXA DE ENTREGA:'),
    true
  );
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'linhaTotal' && l.rotulo === 'DESCONTO:'),
    true
  );
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'linhaTotal' && l.rotulo === 'TROCO:'),
    true
  );
  assert.equal(
    layoutDel.linhas.some((l) => l.tipo === 'alertaEstorno' && /ESTORNADA/.test(l.texto)),
    true
  );

  const vendaNfce: Venda = {
    ...vendaBase,
    id: 'venda_NFCE9988',
    cpfNaNota: '123.456.789-00',
    nfce: {
      ref: 'nfce_ref_1042',
      status: 'autorizado',
      ambiente: 'producao',
      numero: '1042',
      serie: '1',
      chave: '53261209560620000169650010000010421123456789',
      danfeUrl: 'https://sefaz.exemplo.gov.br/danfe/1042',
      mensagemSefaz: 'Autorizado o uso da NF-e',
    },
  };
  const layoutNfce = montarLayoutCupomImagem({ venda: vendaNfce, loja: lojaTeste });
  assert.equal(layoutNfce.nomeArquivo, 'Nota_Fiscal_NFCE9988.png');
  assert.equal(
    layoutNfce.linhas.some((l) => l.tipo === 'subtitulo' && l.texto === 'DANFE NFC-e'),
    true
  );
  assert.equal(
    layoutNfce.linhas.some(
      (l) => l.tipo === 'textoCentral' && l.texto.includes('123.456.789-00')
    ),
    true
  );
  assert.match(layoutNfce.legendaCurta, /DANFE: https:\/\/sefaz\.exemplo\.gov\.br\/danfe\/1042/);
});
