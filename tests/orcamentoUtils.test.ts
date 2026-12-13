import test from 'node:test';
import assert from 'node:assert/strict';
import type { ItemCarrinho, ItemEstoque } from '../src/types';
import {
  lojaUsaOrcamentoNoLugarDeComanda,
  calcularTotaisOrcamento,
  proximoNumeroOrcamento,
  calcularValidoAte,
  orcamentoEstaVencido,
  montarOrcamentoDoCarrinho,
  montarMensagemWhatsAppOrcamento,
  montarLinkWhatsApp,
  resolverItensOrcamentoNoEstoque,
} from '../src/utils/orcamentoUtils';

function criarItemCarrinho(parcial: Partial<ItemCarrinho> = {}): ItemCarrinho {
  return {
    id: parcial.id ?? 'COP-01__',
    codigo: parcial.codigo ?? 'COP-01',
    nome: parcial.nome ?? 'Copo Vidro 300ml',
    quantidade: parcial.quantidade ?? 6,
    preco_unitario: parcial.preco_unitario ?? 10,
    subtotal: parcial.subtotal ?? 60,
    lote: parcial.lote ?? '',
    validade: parcial.validade ?? '',
    estoqueDisponivel: parcial.estoqueDisponivel ?? 20,
    ...parcial,
  };
}

function criarItemEstoque(parcial: Partial<ItemEstoque> = {}): ItemEstoque {
  return {
    codigo: parcial.codigo ?? 'COP-01',
    nome: parcial.nome ?? 'Copo Vidro 300ml',
    quantidade: parcial.quantidade ?? 20,
    lote: parcial.lote ?? '',
    validade: parcial.validade ?? '',
    preco_venda: parcial.preco_venda ?? 10,
    ...parcial,
  };
}

test('lojaUsaOrcamentoNoLugarDeComanda ativa somente para utilidades_lar', () => {
  assert.equal(lojaUsaOrcamentoNoLugarDeComanda(undefined), false);
  assert.equal(lojaUsaOrcamentoNoLugarDeComanda({ segmentoLoja: 'adega_bebidas' }), false);
  assert.equal(lojaUsaOrcamentoNoLugarDeComanda({ segmentoLoja: 'mercado_mercearia' }), false);
  assert.equal(lojaUsaOrcamentoNoLugarDeComanda({ segmentoLoja: 'utilidades_lar' }), true);
});

test('calcularTotaisOrcamento limita desconto ao subtotal e evita negativos', () => {
  const res = calcularTotaisOrcamento([{ subtotal: 60 }, { subtotal: 40 }], 15);
  assert.deepEqual(res, { subtotal: 100, desconto: 15, valorTotal: 85 });

  const limitado = calcularTotaisOrcamento([{ subtotal: 50 }], 120);
  assert.deepEqual(limitado, { subtotal: 50, desconto: 50, valorTotal: 0 });

  const semNegativo = calcularTotaisOrcamento([{ subtotal: 50 }], -10);
  assert.deepEqual(semNegativo, { subtotal: 50, desconto: 0, valorTotal: 50 });
});

test('montarOrcamentoDoCarrinho gera orçamento completo sem baixar estoque e respeita validade', () => {
  const agora = new Date(2026, 11, 13, 15, 30, 0);
  const orc = montarOrcamentoDoCarrinho({
    carrinho: [criarItemCarrinho({ quantidade: 6, preco_unitario: 12.5, subtotal: 75 })],
    lojaId: 'loja_lar',
    numero: proximoNumeroOrcamento([]),
    nomeCliente: 'Maria Souza',
    telefone: '(11) 99999-8888',
    observacao: 'Chá de casa nova',
    descontoValor: 5,
    validadeDias: 7,
    operadorNome: 'Ana',
    agora,
    obterVariacaoDetalhe: () => 'Vidro • Transparente',
  });

  assert.equal(orc.numero, 1);
  assert.equal(orc.status, 'aberto');
  assert.equal(orc.subtotal, 75);
  assert.equal(orc.desconto, 5);
  assert.equal(orc.valorTotal, 70);
  assert.equal(orc.validoAte, '2026-12-20');
  assert.equal(orc.itens[0]?.variacaoDetalhe, 'Vidro • Transparente');

  assert.equal(orcamentoEstaVencido(orc, new Date(2026, 11, 20, 23, 0, 0)), false);
  assert.equal(orcamentoEstaVencido(orc, new Date(2026, 11, 21, 8, 0, 0)), true);
  assert.equal(calcularValidoAte(agora, 3), '2026-12-16');
});

test('montarMensagemWhatsAppOrcamento e montarLinkWhatsApp formatam texto e DDI 55 corretamente', () => {
  const orc = montarOrcamentoDoCarrinho({
    carrinho: [criarItemCarrinho({ quantidade: 2, preco_unitario: 15, subtotal: 30 })],
    lojaId: 'loja_lar',
    numero: 12,
    nomeCliente: 'Carlos',
    telefone: '(11) 98765-4321',
    descontoValor: 0,
    validadeDias: 7,
    agora: new Date(2026, 11, 13, 10, 0, 0),
  });
  const msg = montarMensagemWhatsAppOrcamento(orc, 'Lar & Detalhe');
  assert.match(msg, /\*Lar & Detalhe\*/);
  assert.match(msg, /Orçamento nº 0012/);
  assert.match(msg, /2x Copo Vidro 300ml — R\$ 30,00/);

  const linkComTel = montarLinkWhatsApp(orc.telefone, msg);
  assert.ok(linkComTel.startsWith('https://wa.me/5511987654321?text='));

  const linkSemTel = montarLinkWhatsApp('', msg);
  assert.ok(linkSemTel.startsWith('https://wa.me/?text='));
});

test('resolverItensOrcamentoNoEstoque preserva preço orçado e sinaliza faltantes ou saldo menor', () => {
  const orc = montarOrcamentoDoCarrinho({
    carrinho: [
      criarItemCarrinho({ codigo: 'COP-01', nome: 'Copo', quantidade: 10, preco_unitario: 8, subtotal: 80 }),
      criarItemCarrinho({ codigo: 'PRA-99', nome: 'Prato Fora de Linha', quantidade: 2, preco_unitario: 15, subtotal: 30 }),
    ],
    lojaId: 'loja_lar',
    numero: 1,
    nomeCliente: 'João',
  });

  const estoque: ItemEstoque[] = [
    criarItemEstoque({ codigo: 'COP-01', nome: 'Copo', quantidade: 4, preco_venda: 12 }),
  ];

  const res = resolverItensOrcamentoNoEstoque(orc, estoque, false);
  assert.equal(res.encontrados.length, 1);
  assert.equal(res.encontrados[0]?.quantidade, 4);
  assert.equal(res.encontrados[0]?.preco_unitario, 8);
  assert.deepEqual(res.naoEncontrados, ['Prato Fora de Linha']);
  assert.deepEqual(res.quantidadeReduzida, [{ nome: 'Copo', pedido: 10, disponivel: 4 }]);
});
