import test from 'node:test';
import assert from 'node:assert/strict';
import { ItemEstoque, Venda } from '../src/types';
import {
  parseValorDescontoEntrada,
  calcularDescontoVenda,
  validarDescontoVenda,
  calcularDivisaoConta,
  sanitizarQuantidadePessoasInput,
  permiteDivisaoContaPorFormaPagamento,
  LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL,
  MAX_PESSOAS_DIVISAO,
} from '../src/lib/descontoVendaUtils';
import {
  ehProdutoEstoqueIlimitado,
  calcularMetricasVenda,
} from '../src/utils/relatoriosFinanceiros';
import { localizarMelhorLoteEstoque } from '../src/lib/balancaUtils';

test('parseValorDescontoEntrada trata vírgula, ponto, múltiplos separadores, vazio, letras e negativos', () => {
  assert.equal(parseValorDescontoEntrada('12,50'), 12.5);
  assert.equal(parseValorDescontoEntrada('12.50'), 12.5);
  assert.equal(parseValorDescontoEntrada('12,5,3'), 12.53);
  assert.equal(parseValorDescontoEntrada(''), 0);
  assert.equal(parseValorDescontoEntrada('abc'), 0);
  assert.equal(parseValorDescontoEntrada('-15'), 0);
  assert.equal(parseValorDescontoEntrada('-0,50'), 0);
  assert.equal(parseValorDescontoEntrada('0'), 0);
});

test('calcularDescontoVenda calcula R$ e % com clamp seguro e precisão de 2 casas decimais', () => {
  const resValor = calcularDescontoVenda(100, 'valor', 15.556);
  assert.equal(resValor.subtotal, 100);
  assert.equal(resValor.descontoAplicado, 15.56);
  assert.equal(resValor.valorFinal, 84.44);
  assert.equal(resValor.percentualEfetivo, 15.6);
  assert.equal(resValor.foiLimitado, false);

  const resPct = calcularDescontoVenda(80, 'percentual', 12.5);
  assert.equal(resPct.descontoAplicado, 10);
  assert.equal(resPct.valorFinal, 70);
  assert.equal(resPct.percentualEfetivo, 12.5);
  assert.equal(resPct.foiLimitado, false);

  const resExcedeValor = calcularDescontoVenda(50, 'valor', 90);
  assert.equal(resExcedeValor.descontoAplicado, 50);
  assert.equal(resExcedeValor.valorFinal, 0);
  assert.equal(resExcedeValor.percentualEfetivo, 100);
  assert.equal(resExcedeValor.foiLimitado, true);

  const resExcedePct = calcularDescontoVenda(50, 'percentual', 150);
  assert.equal(resExcedePct.descontoAplicado, 50);
  assert.equal(resExcedePct.valorFinal, 0);
  assert.equal(resExcedePct.percentualEfetivo, 100);
  assert.equal(resExcedePct.foiLimitado, true);

  const resZero = calcularDescontoVenda(0, 'valor', 0);
  assert.equal(resZero.valorFinal, 0);
  assert.equal(resZero.descontoAplicado, 0);
  assert.equal(resZero.foiLimitado, false);
});

test('ehProdutoEstoqueIlimitado respeita escolha individual nos produtos de balcão/internos', () => {
  assert.equal(ehProdutoEstoqueIlimitado({ tipoCadastro: 'interno', quantidade: 10 }), true);
  assert.equal(
    ehProdutoEstoqueIlimitado({ tipoCadastro: 'interno', estoqueIlimitado: true, quantidade: 99999 }),
    true
  );
  assert.equal(
    ehProdutoEstoqueIlimitado({ tipoCadastro: 'interno', estoqueIlimitado: false, quantidade: 20 }),
    false
  );
  assert.equal(
    ehProdutoEstoqueIlimitado({ tipoCadastro: 'interno', estoqueIlimitado: false, quantidade: 99999 }),
    false
  );
  assert.equal(
    ehProdutoEstoqueIlimitado({ tipoCadastro: 'padrao', estoqueIlimitado: false, quantidade: 10 }),
    false
  );
});

test('localizarMelhorLoteEstoque prioriza lote com saldo quando item interno tem estoque controlado', () => {
  const loteZerado: ItemEstoque = {
    codigo: 'ESP-01',
    nome: 'Espetinho de Carne',
    quantidade: 0,
    lote: 'L1',
    validade: '2027-01-10',
    preco_venda: 12,
    tipoCadastro: 'interno',
    estoqueIlimitado: false,
  };
  const loteComSaldo: ItemEstoque = {
    codigo: 'ESP-01',
    nome: 'Espetinho de Carne',
    quantidade: 5,
    lote: 'L2',
    validade: '2027-02-10',
    preco_venda: 12,
    tipoCadastro: 'interno',
    estoqueIlimitado: false,
  };

  const escolhido = localizarMelhorLoteEstoque('ESP-01', [loteZerado, loteComSaldo]);
  assert.equal(escolhido?.lote, 'L2');
  assert.equal(escolhido?.quantidade, 5);
});

test('calcularMetricasVenda calcula receita e lucro líquido considerando o desconto aplicado', () => {
  const vendaComDesconto: Venda = {
    id: 'ven_desc_1',
    lojaId: 'rodrigo',
    data: '2026-12-03',
    hora: '22:00',
    timestamp: Date.now(),
    operadorId: 'admin',
    itens: [
      {
        codigo: '7894900011517',
        nome: 'Coca-Cola 2L',
        quantidade: 5,
        preco_unitario: 20,
        preco_custo: 10,
        subtotal: 100,
      },
    ],
    subtotal: 100,
    desconto: 15,
    valorTotal: 85,
    formaPagamento: 'cartao_credito',
    status: 'concluida',
  };

  const metricas = calcularMetricasVenda(vendaComDesconto);
  assert.equal(metricas.valorTotal, 85);
  assert.equal(metricas.custoTotal, 50);
  assert.equal(metricas.lucroReal, 35);
});

test('validarDescontoVenda bloqueia desconto maior que subtotal, > 100% ou negativo sem negativar total', () => {
  const descMaiorQueProduto = validarDescontoVenda(5, 'valor', 6);
  assert.equal(descMaiorQueProduto.valido, false);
  assert.equal(descMaiorQueProduto.calculo.valorFinal, 5);
  assert.equal(descMaiorQueProduto.calculo.descontoAplicado, 0);
  assert.ok(descMaiorQueProduto.erro);

  const desc110Pct = validarDescontoVenda(50, 'percentual', 110);
  assert.equal(desc110Pct.valido, false);
  assert.equal(desc110Pct.calculo.valorFinal, 50);
  assert.equal(desc110Pct.calculo.descontoAplicado, 0);
  assert.ok(desc110Pct.erro);

  const descNegativo = validarDescontoVenda(50, 'valor', -5);
  assert.equal(descNegativo.valido, false);
  assert.equal(descNegativo.calculo.valorFinal, 50);
  assert.ok(descNegativo.erro);
});

test('validarDescontoVenda exige confirmação apenas quando desconto ultrapassa 5%', () => {
  const exato5PctCentavos = validarDescontoVenda(33.33, 'percentual', LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL);
  assert.equal(exato5PctCentavos.valido, true);
  assert.equal(exato5PctCentavos.exigeConfirmacao, false);

  const exato5Valor = validarDescontoVenda(100, 'valor', 5);
  assert.equal(exato5Valor.valido, true);
  assert.equal(exato5Valor.exigeConfirmacao, false);

  const acima5Pct = validarDescontoVenda(100, 'percentual', 6);
  assert.equal(acima5Pct.valido, true);
  assert.equal(acima5Pct.exigeConfirmacao, true);
  assert.ok(acima5Pct.mensagemConfirmacao);

  const acima5Valor = validarDescontoVenda(5, 'valor', 1);
  assert.equal(acima5Valor.valido, true);
  assert.equal(acima5Valor.calculo.percentualEfetivo, 20);
  assert.equal(acima5Valor.exigeConfirmacao, true);
  assert.ok(acima5Valor.mensagemConfirmacao);

  const desc100Pct = validarDescontoVenda(5, 'percentual', 100);
  assert.equal(desc100Pct.valido, true);
  assert.equal(desc100Pct.calculo.valorFinal, 0);
  assert.equal(desc100Pct.exigeConfirmacao, true);

  const descIgualSubtotal = validarDescontoVenda(5, 'valor', 5);
  assert.equal(descIgualSubtotal.valido, true);
  assert.equal(descIgualSubtotal.calculo.valorFinal, 0);
  assert.equal(descIgualSubtotal.exigeConfirmacao, true);
});

test('calcularDivisaoConta divide corretamente com arredondamento e limites de pessoas', () => {
  const exata = calcularDivisaoConta(172.34, 2);
  assert.equal(exata.total, 172.34);
  assert.equal(exata.pessoas, 2);
  assert.equal(exata.valorPorPessoa, 86.17);

  const arredondada = calcularDivisaoConta(100, 3);
  assert.equal(arredondada.pessoas, 3);
  assert.equal(arredondada.valorPorPessoa, 33.33);

  const clampMin = calcularDivisaoConta(50, 0);
  assert.equal(clampMin.pessoas, 1);
  assert.equal(clampMin.valorPorPessoa, 50);

  const clampMax = calcularDivisaoConta(500, 80);
  assert.equal(clampMax.pessoas, MAX_PESSOAS_DIVISAO);
  assert.equal(clampMax.valorPorPessoa, 10);

  const totalZero = calcularDivisaoConta(0, 4);
  assert.equal(totalZero.total, 0);
  assert.equal(totalZero.valorPorPessoa, 0);

  const totalNegativo = calcularDivisaoConta(-25, 2);
  assert.equal(totalNegativo.total, 0);
  assert.equal(totalNegativo.valorPorPessoa, 0);
});

test('sanitizarQuantidadePessoasInput mantém até 2 dígitos sem zero à esquerda e permite apagar', () => {
  assert.equal(sanitizarQuantidadePessoasInput(''), '');
  assert.equal(sanitizarQuantidadePessoasInput('abc'), '');
  assert.equal(sanitizarQuantidadePessoasInput('0'), '');
  assert.equal(sanitizarQuantidadePessoasInput('03'), '3');
  assert.equal(sanitizarQuantidadePessoasInput('2a4b9'), '24');
  assert.equal(sanitizarQuantidadePessoasInput('12'), '12');
});

test('permiteDivisaoContaPorFormaPagamento oculta divisão no Fiado e mantém nas demais formas', () => {
  assert.equal(permiteDivisaoContaPorFormaPagamento('fiado'), false);
  assert.equal(permiteDivisaoContaPorFormaPagamento(' FIADO '), false);
  assert.equal(permiteDivisaoContaPorFormaPagamento('pix'), true);
  assert.equal(permiteDivisaoContaPorFormaPagamento('dinheiro'), true);
  assert.equal(permiteDivisaoContaPorFormaPagamento('cartao_credito'), true);
  assert.equal(permiteDivisaoContaPorFormaPagamento('cartao_debito'), true);
});
