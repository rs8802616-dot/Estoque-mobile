import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarWorkbookRelatorioExcelA4, DadosRelatorioExcelA4 } from '../src/utils/relatorioExcelA4.ts';

const dadosExemplo: DadosRelatorioExcelA4 = {
  nomeLoja: 'Adega Teste A4',
  periodoLabel: 'Este Mês',
  dataInicioStr: '01/12/2026',
  dataFimStr: '19/12/2026',
  resumo: {
    faturamentoTotal: 1500,
    faturamentoAnterior: 1200,
    variacaoPercentual: 25,
    volumePedidos: 30,
    ticketMedio: 50,
    lucroBrutoTotal: 600,
    custoTotal: 900,
    margemMediaPct: 40,
  },
  curvaVendas: [
    { label: '01/12', faturamento: 500, pedidos: 10 },
    { label: '02/12', faturamento: 1000, pedidos: 20 },
  ],
  topProdutos: [
    { codigo: '7891', nome: 'Cerveja 350ml', categoria: 'Bebidas', qtdVendida: 50, faturamentoTotal: 300 },
  ],
  horariosPico: {
    faixaPico: '18h-20h',
    maxPedidos: 15,
    faixas: [{ faixa: '18h-20h', pedidos: 15 }],
  },
  categorias: [{ nome: 'Bebidas', valor: 1500, porcentagem: 100 }],
  formasPagamento: {
    labelPeriodo: 'Este Mês',
    totalGeral: 1500,
    totalQtd: 30,
    ticketMedioGeral: 50,
    lista: [{ nome: 'PIX', valor: 1500, qtd: 30, porcentagem: 100, ticketMedio: 50 }],
  },
  vendasEstornadas: [],
  perdas: {
    totalVencidosQtd: 0,
    totalVencidosValor: 0,
    totalAVencer7DiasQtd: 0,
    totalAVencer7DiasValor: 0,
    totalAVencer30DiasQtd: 0,
    totalAVencer30DiasValor: 0,
    listaVencidos: [],
  },
  estoqueResumo: {
    totalPecasEstoque: 100,
    totalValorVendaEstoque: 2000,
    totalValorCustoEstoque: 1200,
    lucroBrutoProjetado: 800,
    itens: [],
  },
  ranking: {
    periodoLabel: 'todos',
    maisVendidos: [{ codigo: '7891', nome: 'Cerveja 350ml', qtdVendida: 50, totalFaturado: 300 }],
    menosVendidos: [],
  },
  inteligencia: {
    totalCapitalParado: 0,
    naoInvestir: [],
    investirMais: [],
  },
};

test('gerarWorkbookRelatorioExcelA4 configura folha A4 e cria abas conforme secoes escolhidas', async () => {
  const wb = await gerarWorkbookRelatorioExcelA4(dadosExemplo, {
    secoes: ['curva_vendas', 'top_produtos', 'formas_pagamento'],
    orientacao: 'landscape',
  });

  assert.equal(wb.worksheets.length, 4);
  assert.equal(wb.worksheets[0].name, 'Relatório Geral A4');
  assert.equal(wb.worksheets[1].name, 'Curva de Vendas');
  assert.equal(wb.worksheets[2].name, 'Top Produtos');
  assert.equal(wb.worksheets[3].name, 'Formas Pagamento');

  for (const ws of wb.worksheets) {
    assert.equal(ws.pageSetup.paperSize, 9);
    assert.equal(ws.pageSetup.orientation, 'landscape');
    assert.equal(ws.pageSetup.fitToPage, true);
    assert.equal(ws.pageSetup.fitToWidth, 1);
  }

  const buffer = await wb.xlsx.writeBuffer();
  assert.ok(buffer.byteLength > 1000);
});
