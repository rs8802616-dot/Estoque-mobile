import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularAlertasDespesas,
  calcularResumoFinanceiroDespesas,
  calcularStatusVencimentoDespesa,
  gerarParcelasDespesa,
  somarDiasDataIso,
  somarMesesDataIso,
} from '../src/utils/despesasUtils';
import type { DespesaLoja } from '../src/types';

function criarDespesaMock(overrides: Partial<DespesaLoja> = {}): DespesaLoja {
  return {
    id: overrides.id || 'desp_1',
    lojaId: overrides.lojaId || 'loja_teste',
    tipo: overrides.tipo || 'boleto',
    descricao: overrides.descricao || 'Boleto Ambev NF 100',
    categoria: overrides.categoria || 'fornecedor_mercadoria',
    valor: overrides.valor ?? 250,
    dataVencimento: overrides.dataVencimento || '2026-05-10',
    status: overrides.status || 'pendente',
    diasAvisoAntecipado: overrides.diasAvisoAntecipado ?? 1,
    criadoEm: overrides.criadoEm ?? 1700000000000,
    atualizadoEm: overrides.atualizadoEm ?? 1700000000000,
    ...overrides,
  };
}

test('calcularStatusVencimentoDespesa identifica vencido, hoje, 1 dia antes e aviso customizado', () => {
  const ref = new Date(2026, 4, 10, 14, 30, 0); // 10/05/2026

  const vencido = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-08' }),
    ref
  );
  assert.equal(vencido.statusVisual, 'vencido');
  assert.equal(vencido.diasParaVencer, -2);
  assert.equal(vencido.exigeAlerta, true);

  const hoje = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-10' }),
    ref
  );
  assert.equal(hoje.statusVisual, 'vence_hoje');
  assert.equal(hoje.diasParaVencer, 0);
  assert.equal(hoje.exigeAlerta, true);

  const amanha = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-11' }),
    ref
  );
  assert.equal(amanha.statusVisual, 'vence_amanha');
  assert.equal(amanha.diasParaVencer, 1);
  assert.equal(amanha.exigeAlerta, true);

  const em3DiasPadrao = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-13', diasAvisoAntecipado: 1 }),
    ref
  );
  assert.equal(em3DiasPadrao.statusVisual, 'a_vencer');
  assert.equal(em3DiasPadrao.diasParaVencer, 3);
  assert.equal(em3DiasPadrao.exigeAlerta, false);

  const em3DiasCustom = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-13', diasAvisoAntecipado: 3 }),
    ref
  );
  assert.equal(em3DiasCustom.statusVisual, 'vencendo_em_breve');
  assert.equal(em3DiasCustom.diasParaVencer, 3);
  assert.equal(em3DiasCustom.exigeAlerta, true);

  const jaPago = calcularStatusVencimentoDespesa(
    criarDespesaMock({ dataVencimento: '2026-05-08', status: 'pago' }),
    ref
  );
  assert.equal(jaPago.statusVisual, 'pago');
  assert.equal(jaPago.exigeAlerta, false);
});

test('calcularAlertasDespesas separa alertas ativos, temUrgente e proximos7Dias ignorando pagos', () => {
  const ref = new Date(2026, 4, 10, 9, 0, 0);

  // Cenário apenas com vencimento amanhã (1 dia antes): gera alerta, mas temUrgente = false
  const apenasAmanha = calcularAlertasDespesas(
    [
      criarDespesaMock({ id: 'a1', dataVencimento: '2026-05-11', valor: 320 }),
      criarDespesaMock({ id: 'p1', dataVencimento: '2026-05-10', status: 'pago', valor: 500 }),
      criarDespesaMock({ id: 'f1', dataVencimento: '2026-05-14', valor: 150 }),
    ],
    ref
  );
  assert.equal(apenasAmanha.totalAlertas, 1);
  assert.equal(apenasAmanha.vencemAmanha.length, 1);
  assert.equal(apenasAmanha.temUrgente, false);
  assert.equal(apenasAmanha.valorTotalAlertas, 320);
  assert.equal(apenasAmanha.proximos7Dias.length, 1);
  assert.equal(apenasAmanha.proximos7Dias[0].despesa.id, 'f1');

  // Cenário completo com vencido, hoje, amanhã e aviso antecipado
  const completo = calcularAlertasDespesas(
    [
      criarDespesaMock({ id: 'v1', dataVencimento: '2026-05-07', valor: 100 }),
      criarDespesaMock({ id: 'h1', dataVencimento: '2026-05-10', valor: 200 }),
      criarDespesaMock({ id: 'a1', dataVencimento: '2026-05-11', valor: 50 }),
      criarDespesaMock({ id: 'c1', dataVencimento: '2026-05-13', diasAvisoAntecipado: 3, valor: 75 }),
      criarDespesaMock({ id: 'ok1', dataVencimento: '2026-05-16', diasAvisoAntecipado: 1, valor: 90 }),
      criarDespesaMock({ id: 'pg1', dataVencimento: '2026-05-01', status: 'pago', valor: 999 }),
    ],
    ref
  );
  assert.equal(completo.vencidas.length, 1);
  assert.equal(completo.vencemHoje.length, 1);
  assert.equal(completo.vencemAmanha.length, 1);
  assert.equal(completo.vencendoAntecipado.length, 1);
  assert.equal(completo.totalAlertas, 4);
  assert.equal(completo.temUrgente, true);
  assert.equal(completo.valorTotalAlertas, 425);
  assert.equal(completo.proximos7Dias.length, 1);
  assert.equal(completo.proximos7Dias[0].despesa.id, 'ok1');
  // Ordenação por urgência (menor diasParaVencer primeiro)
  assert.deepEqual(
    completo.alertasAtivos.map((a) => a.despesa.id),
    ['v1', 'h1', 'a1', 'c1']
  );
});

test('calcularResumoFinanceiroDespesas totaliza pendentes, vencidos, hoje/amanhã e pagos do mês', () => {
  const ref = new Date(2026, 4, 10, 10, 0, 0);
  const resumo = calcularResumoFinanceiroDespesas(
    [
      criarDespesaMock({ id: '1', tipo: 'boleto', valor: 400.5, dataVencimento: '2026-05-09' }),
      criarDespesaMock({ id: '2', tipo: 'boleto', valor: 150.25, dataVencimento: '2026-05-10' }),
      criarDespesaMock({ id: '3', tipo: 'despesa', valor: 99.25, dataVencimento: '2026-05-11' }),
      criarDespesaMock({ id: '4', tipo: 'despesa', valor: 800, dataVencimento: '2026-05-25' }),
      criarDespesaMock({
        id: '5',
        tipo: 'boleto',
        valor: 300,
        dataVencimento: '2026-04-30',
        dataPagamento: '2026-05-02',
        status: 'pago',
      }),
      criarDespesaMock({
        id: '6',
        tipo: 'despesa',
        valor: 200,
        dataVencimento: '2026-04-15',
        dataPagamento: '2026-04-15',
        status: 'pago',
      }),
    ],
    '2026-05',
    ref
  );

  assert.equal(resumo.totalPendente, 1450);
  assert.equal(resumo.qtdPendente, 4);
  assert.equal(resumo.totalVencido, 400.5);
  assert.equal(resumo.qtdVencido, 1);
  assert.equal(resumo.totalVenceHojeOuAmanha, 249.5);
  assert.equal(resumo.qtdVenceHojeOuAmanha, 2);
  assert.equal(resumo.totalBoletosPendentes, 550.75);
  assert.equal(resumo.totalDespesasPendentes, 899.25);
  assert.equal(resumo.totalPagoMes, 300);
  assert.equal(resumo.qtdPagoMes, 1);
});

test('somarMesesDataIso e somarDiasDataIso preservam fim de mês e anos bissextos', () => {
  assert.equal(somarMesesDataIso('2026-01-31', 1), '2026-02-28');
  assert.equal(somarMesesDataIso('2024-01-31', 1), '2024-02-29');
  assert.equal(somarMesesDataIso('2026-01-31', 2), '2026-03-31');
  assert.equal(somarDiasDataIso('2026-02-27', 3), '2026-03-02');
});

test('gerarParcelasDespesa divide centavos exatamente e mantém código do boleto só na 1a parcela', () => {
  const parcelas = gerarParcelasDespesa({
    lojaId: 'adega_andre',
    tipo: 'boleto',
    descricao: 'Pedido Heineken',
    categoria: 'fornecedor_mercadoria',
    fornecedor: 'Distribuidora Central',
    valorBase: 100,
    dataPrimeiroVencimento: '2026-01-31',
    quantidadeParcelas: 3,
    modoValor: 'dividir_total',
    intervaloTipo: 'mensal',
    codigoBoleto: '34191.79001 01043.510047 91020.150008 6 99990000010000',
    agoraMs: 1700000000000,
  });

  assert.equal(parcelas.length, 3);
  assert.deepEqual(
    parcelas.map((p) => p.valor),
    [33.33, 33.33, 33.34]
  );
  assert.deepEqual(
    parcelas.map((p) => p.dataVencimento),
    ['2026-01-31', '2026-02-28', '2026-03-31']
  );
  assert.deepEqual(
    parcelas.map((p) => p.parcelaAtual),
    [1, 2, 3]
  );
  assert.ok(parcelas.every((p) => p.totalParcelas === 3));
  assert.ok(parcelas[0].grupoParcelamentoId);
  assert.equal(parcelas[0].grupoParcelamentoId, parcelas[1].grupoParcelamentoId);
  assert.equal(parcelas[1].grupoParcelamentoId, parcelas[2].grupoParcelamentoId);
  assert.equal(parcelas[0].codigoBoleto, '34191.79001 01043.510047 91020.150008 6 99990000010000');
  assert.equal(parcelas[1].codigoBoleto, undefined);
  assert.equal(parcelas[2].codigoBoleto, undefined);
});

test('gerarParcelasDespesa suporta valor_por_parcela em dias e parcela única já paga', () => {
  const parcelasDias = gerarParcelasDespesa({
    lojaId: 'loja_1',
    tipo: 'boleto',
    descricao: 'Compra Refrigerante',
    categoria: 'fornecedor_mercadoria',
    valorBase: 450,
    dataPrimeiroVencimento: '2026-06-01',
    quantidadeParcelas: 3,
    modoValor: 'valor_por_parcela',
    intervaloTipo: 'dias',
    intervaloDias: 14,
    agoraMs: 1700000001000,
  });

  assert.deepEqual(
    parcelasDias.map((p) => p.valor),
    [450, 450, 450]
  );
  assert.deepEqual(
    parcelasDias.map((p) => p.dataVencimento),
    ['2026-06-01', '2026-06-15', '2026-06-29']
  );

  const paga = gerarParcelasDespesa({
    lojaId: 'loja_1',
    tipo: 'despesa',
    descricao: 'Conta de Luz',
    categoria: 'energia_agua_internet',
    valorBase: 289.9,
    dataPrimeiroVencimento: '2026-06-05',
    quantidadeParcelas: 1,
    jaPago: true,
    formaPagamento: 'pix',
    dataPagamento: '2026-06-04',
    criadoPor: 'André',
    agoraMs: 1700000002000,
  });

  assert.equal(paga.length, 1);
  assert.equal(paga[0].status, 'pago');
  assert.equal(paga[0].dataPagamento, '2026-06-04');
  assert.equal(paga[0].formaPagamento, 'pix');
  assert.equal(paga[0].pagoPor, 'André');
  assert.equal(paga[0].grupoParcelamentoId, undefined);
});
