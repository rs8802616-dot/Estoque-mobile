import type { Workbook, Worksheet } from 'exceljs';
import { Venda, ItemEstoque } from '../types';

export type SecaoRelatorioExcelId =
  | 'resumo_executivo'
  | 'curva_vendas'
  | 'top_produtos'
  | 'horarios_pico'
  | 'formas_pagamento'
  | 'devolucoes_estornos'
  | 'perdas_vencidos'
  | 'visao_estoque'
  | 'ranking_vendas'
  | 'inteligencia_dono';

export interface OpcaoSecaoExcel {
  id: SecaoRelatorioExcelId;
  label: string;
  descricao: string;
  icone: string;
  abaOrigem:
    | 'grafico'
    | 'formas_pgto'
    | 'devolucoes'
    | 'perdas'
    | 'estoque_chart'
    | 'ranking'
    | 'inteligencia';
}

export const OPCOES_SECOES_EXCEL: OpcaoSecaoExcel[] = [
  {
    id: 'resumo_executivo',
    label: 'Resumo Executivo (KPIs)',
    descricao: 'Faturamento, lucro estimado, ticket médio, volume de pedidos e variação.',
    icone: '📊',
    abaOrigem: 'grafico',
  },
  {
    id: 'curva_vendas',
    label: 'Curva de Vendas por Período',
    descricao: 'Evolução detalhada de faturamento e pedidos dia a dia / hora a hora / mês a mês.',
    icone: '📈',
    abaOrigem: 'grafico',
  },
  {
    id: 'top_produtos',
    label: 'Top Produtos Mais Vendidos',
    descricao: 'Produtos líderes com código, categoria, quantidade vendida, receita e participação.',
    icone: '🏆',
    abaOrigem: 'grafico',
  },
  {
    id: 'horarios_pico',
    label: 'Horários de Pico & Categorias',
    descricao: 'Distribuição de pedidos por faixa horária (24h) e faturamento por categoria.',
    icone: '⏰',
    abaOrigem: 'grafico',
  },
  {
    id: 'formas_pagamento',
    label: 'Formas de Pagamento (Detalhado)',
    descricao: 'PIX, Dinheiro, Crédito, Débito, Fiado, participação %, quantidade e ticket médio.',
    icone: '💳',
    abaOrigem: 'formas_pgto',
  },
  {
    id: 'devolucoes_estornos',
    label: 'Devoluções & Estornos',
    descricao: 'Lista detalhada de vendas estornadas, data, operador, motivo e valor.',
    icone: '↩️',
    abaOrigem: 'devolucoes',
  },
  {
    id: 'perdas_vencidos',
    label: 'Perdas & Lotes Vencidos / A Vencer',
    descricao: 'Resumo de risco e relação de lotes vencidos ou próximos do vencimento (30 dias).',
    icone: '⚠️',
    abaOrigem: 'perdas',
  },
  {
    id: 'visao_estoque',
    label: 'Visão Geral do Estoque',
    descricao: 'Inventário detalhado com código, produto, lote, validade, quantidade, custo e venda.',
    icone: '📦',
    abaOrigem: 'estoque_chart',
  },
  {
    id: 'ranking_vendas',
    label: 'Ranking de Vendas Completo',
    descricao: 'Produtos mais vendidos e produtos com menor saída no período selecionado.',
    icone: '🥇',
    abaOrigem: 'ranking',
  },
  {
    id: 'inteligencia_dono',
    label: 'Inteligência (Dono) — Capital Parado & Reposição',
    descricao: 'Itens com excesso parado em estoque, sugestões de reposição e capital imobilizado.',
    icone: '💡',
    abaOrigem: 'inteligencia',
  },
];

export interface DadosRelatorioExcelA4 {
  nomeLoja: string;
  periodoLabel: string;
  dataInicioStr: string;
  dataFimStr: string;
  resumo: {
    faturamentoTotal: number;
    faturamentoAnterior: number;
    variacaoPercentual: number;
    volumePedidos: number;
    ticketMedio: number;
    lucroBrutoTotal: number;
    custoTotal: number;
    margemMediaPct: number;
  };
  curvaVendas: { label: string; faturamento: number; pedidos: number }[];
  topProdutos: {
    codigo: string;
    nome: string;
    categoria: string;
    qtdVendida: number;
    faturamentoTotal: number;
    lucroEstimado?: number;
  }[];
  horariosPico: {
    faixaPico: string;
    maxPedidos: number;
    faixas: { faixa: string; pedidos: number }[];
  };
  categorias: { nome: string; valor: number; porcentagem: number }[];
  formasPagamento: {
    labelPeriodo: string;
    totalGeral: number;
    totalQtd: number;
    ticketMedioGeral: number;
    lista: {
      nome: string;
      valor: number;
      qtd: number;
      porcentagem: number;
      ticketMedio: number;
    }[];
  };
  vendasEstornadas: Venda[];
  perdas: {
    totalVencidosQtd: number;
    totalVencidosValor: number;
    totalAVencer7DiasQtd: number;
    totalAVencer7DiasValor: number;
    totalAVencer30DiasQtd: number;
    totalAVencer30DiasValor: number;
    listaVencidos: {
      codigo: string;
      nome: string;
      lote: string;
      validade: string;
      quantidade: number;
      custoUnitario: number;
      perdaTotalR$: number;
      diasParaVencer: number;
      status: string;
    }[];
  };
  estoqueResumo: {
    totalPecasEstoque: number;
    totalValorVendaEstoque: number;
    totalValorCustoEstoque: number;
    lucroBrutoProjetado: number;
    itens: ItemEstoque[];
  };
  ranking: {
    periodoLabel: string;
    maisVendidos: { codigo: string; nome: string; qtdVendida: number; totalFaturado: number }[];
    menosVendidos: { codigo: string; nome: string; qtdVendida: number; totalFaturado: number }[];
  };
  inteligencia: {
    totalCapitalParado: number;
    naoInvestir: {
      codigo: string;
      nome: string;
      qtdEstoque: number;
      qtdVendida: number;
      valorParado: number;
      motivo: string;
    }[];
    investirMais: {
      codigo: string;
      nome: string;
      qtdEstoque: number;
      qtdVendida: number;
      precoVenda: number;
      motivo: string;
    }[];
  };
}

const COR_PRIMARIA = 'FF0F172A';
const COR_DESTAQUE = 'FF0284C7';
const COR_SUBHEADER = 'FFE0F2FE';
const COR_ZEBRA = 'FFF8FAFC';
const COR_BORDA = 'FFCBD5E1';
const COR_TOTAL_BG = 'FFDCFCE7';

const FORMATO_MOEDA = '"R$" #,##0.00';
const FORMATO_PCT = '0.0%';

function configurarFolhaA4(ws: Worksheet, orientacao: 'portrait' | 'landscape', linhaTituloRepetir?: number) {
  ws.pageSetup = {
    paperSize: 9, // A4 (210mm x 297mm)
    orientation: orientacao,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.45,
      bottom: 0.45,
      header: 0.2,
      footer: 0.2,
    },
    ...(linhaTituloRepetir ? { printTitlesRow: `1:${linhaTituloRepetir}` } : {}),
  };
  ws.views = [{ showGridLines: true }];
  ws.headerFooter = {
    oddFooter: '&LRelatório Gerencial — Formato A4&RPágina &P de &N',
  };
}

function aplicarBordasCelula(cell: any) {
  cell.border = {
    top: { style: 'thin', color: { argb: COR_BORDA } },
    left: { style: 'thin', color: { argb: COR_BORDA } },
    bottom: { style: 'thin', color: { argb: COR_BORDA } },
    right: { style: 'thin', color: { argb: COR_BORDA } },
  };
}

function adicionarCabecalhoDocumento(
  ws: Worksheet,
  titulo: string,
  nomeLoja: string,
  periodo: string,
  numColunas: number
) {
  const colFinal = Math.max(numColunas, 4);
  ws.mergeCells(1, 1, 1, colFinal);
  const c1 = ws.getCell(1, 1);
  c1.value = `${titulo} — ${nomeLoja || 'Loja'}`;
  c1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COR_PRIMARIA } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, colFinal);
  const c2 = ws.getCell(2, 1);
  c2.value = `Período: ${periodo}  |  Gerado em: ${new Date().toLocaleString('pt-BR')}  |  Layout: Folha A4`;
  c2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COR_SUBHEADER } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;

  ws.addRow([]);
}

function adicionarTabelaEstilizada(
  ws: Worksheet,
  tituloSecao: string,
  colunas: { header: string; width: number; numFmt?: string; align?: 'left' | 'center' | 'right' }[],
  linhas: (string | number)[][],
  linhaTotal?: (string | number)[]
): { primeiraLinhaDados: number; ultimaLinhaDados: number } {
  const numCols = colunas.length;
  const rTitulo = ws.addRow([tituloSecao]);
  ws.mergeCells(rTitulo.number, 1, rTitulo.number, numCols);
  const cellTit = rTitulo.getCell(1);
  cellTit.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  cellTit.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COR_DESTAQUE } };
  cellTit.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  rTitulo.height = 22;

  const rHeader = ws.addRow(colunas.map((c) => c.header));
  rHeader.height = 20;
  colunas.forEach((col, idx) => {
    const cell = rHeader.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COR_PRIMARIA } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.alignment = { vertical: 'middle', horizontal: col.align || 'left', wrapText: true };
    aplicarBordasCelula(cell);
    const colObj = ws.getColumn(idx + 1);
    if (!colObj.width || colObj.width < col.width) {
      colObj.width = col.width;
    }
  });

  const primeiraLinhaDados = rHeader.number + 1;
  let ultimaLinhaDados = primeiraLinhaDados;

  if (linhas.length === 0) {
    const rVazio = ws.addRow(['Nenhum registro encontrado para este critério no período.']);
    ws.mergeCells(rVazio.number, 1, rVazio.number, numCols);
    const cVazio = rVazio.getCell(1);
    cVazio.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
    cVazio.alignment = { vertical: 'middle', horizontal: 'center' };
    aplicarBordasCelula(cVazio);
    ultimaLinhaDados = rVazio.number;
  } else {
    linhas.forEach((dadosLinha, rowIdx) => {
      const r = ws.addRow(dadosLinha);
      r.height = 18;
      colunas.forEach((col, idx) => {
        const cell = r.getCell(idx + 1);
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
        if (rowIdx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COR_ZEBRA } };
        }
        if (col.numFmt) cell.numFmt = col.numFmt;
        cell.alignment = { vertical: 'middle', horizontal: col.align || 'left', wrapText: true };
        aplicarBordasCelula(cell);
      });
      ultimaLinhaDados = r.number;
    });
  }

  if (linhaTotal) {
    const rTot = ws.addRow(linhaTotal);
    rTot.height = 20;
    colunas.forEach((col, idx) => {
      const cell = rTot.getCell(idx + 1);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF14532D' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COR_TOTAL_BG } };
      if (col.numFmt) cell.numFmt = col.numFmt;
      cell.alignment = { vertical: 'middle', horizontal: col.align || 'left' };
      aplicarBordasCelula(cell);
    });
  }

  ws.addRow([]);
  return { primeiraLinhaDados, ultimaLinhaDados };
}

function popularSecaoNaPlanilha(ws: Worksheet, secao: SecaoRelatorioExcelId, dados: DadosRelatorioExcelA4) {
  switch (secao) {
    case 'resumo_executivo': {
      const { primeiraLinhaDados: baseRow } = adicionarTabelaEstilizada(
        ws,
        '📊 RESUMO EXECUTIVO DO PERÍODO',
        [
          { header: 'Indicador (KPI)', width: 38 },
          { header: 'Valor / Resultado', width: 24, align: 'right' },
          { header: 'Observação', width: 36 },
        ],
        [
          ['Faturamento Total', dados.resumo.faturamentoTotal, `Período: ${dados.periodoLabel}`],
          ['Faturamento Período Anterior', dados.resumo.faturamentoAnterior, 'Base comparativa'],
          [
            'Variação vs Período Anterior',
            `${dados.resumo.variacaoPercentual >= 0 ? '+' : ''}${dados.resumo.variacaoPercentual.toFixed(1)}%`,
            dados.resumo.variacaoPercentual >= 0 ? 'Crescimento' : 'Retração',
          ],
          ['Volume de Pedidos', dados.resumo.volumePedidos, 'Vendas válidas (sem estornos)'],
          ['Ticket Médio', dados.resumo.ticketMedio, 'Média por venda'],
          ['Custo dos Produtos (CMV)', dados.resumo.custoTotal, 'Custo estimado dos itens vendidos'],
          ['Lucro Bruto Estimado', dados.resumo.lucroBrutoTotal, 'Faturamento menos CMV'],
          ['Margem Média (%)', `${dados.resumo.margemMediaPct.toFixed(1)}%`, 'Sobre o faturamento'],
        ]
      );
      // Formatar linhas monetárias e inteiras do resumo com índice exato
      [0, 1, 4, 5, 6].forEach((offset) => {
        const cell = ws.getCell(baseRow + offset, 2);
        if (typeof cell.value === 'number') cell.numFmt = FORMATO_MOEDA;
      });
      const cellVol = ws.getCell(baseRow + 3, 2);
      if (typeof cellVol.value === 'number') cellVol.numFmt = '#,##0';
      break;
    }

    case 'curva_vendas': {
      const totalFat = dados.curvaVendas.reduce((a, b) => a + b.faturamento, 0);
      const totalPed = dados.curvaVendas.reduce((a, b) => a + b.pedidos, 0);
      adicionarTabelaEstilizada(
        ws,
        `📈 CURVA DE VENDAS POR PERÍODO (${dados.periodoLabel})`,
        [
          { header: 'Período / Ponto', width: 24 },
          { header: 'Pedidos', width: 14, align: 'right', numFmt: '#,##0' },
          { header: 'Faturamento (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Ticket Médio (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
          { header: '% do Total', width: 14, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.curvaVendas.map((p) => [
          p.label,
          p.pedidos,
          p.faturamento,
          p.pedidos > 0 ? p.faturamento / p.pedidos : 0,
          totalFat > 0 ? p.faturamento / totalFat : 0,
        ]),
        ['TOTAL DO PERÍODO', totalPed, totalFat, totalPed > 0 ? totalFat / totalPed : 0, 1]
      );
      break;
    }

    case 'top_produtos': {
      const totalQtd = dados.topProdutos.reduce((a, b) => a + b.qtdVendida, 0);
      const totalFat = dados.topProdutos.reduce((a, b) => a + b.faturamentoTotal, 0);
      adicionarTabelaEstilizada(
        ws,
        '🏆 TOP PRODUTOS MAIS VENDIDOS',
        [
          { header: '#', width: 6, align: 'center' },
          { header: 'Código', width: 18 },
          { header: 'Produto', width: 38 },
          { header: 'Categoria', width: 20 },
          { header: 'Qtd Vendida', width: 14, align: 'right', numFmt: '#,##0' },
          { header: 'Faturamento (R$)', width: 18, align: 'right', numFmt: FORMATO_MOEDA },
          { header: '% Receita', width: 12, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.topProdutos.map((it, idx) => [
          idx + 1,
          it.codigo,
          it.nome,
          it.categoria || 'Geral',
          it.qtdVendida,
          it.faturamentoTotal,
          totalFat > 0 ? it.faturamentoTotal / totalFat : 0,
        ]),
        ['-', '', 'TOTAL DOS TOP PRODUTOS', '', totalQtd, totalFat, 1]
      );
      break;
    }

    case 'horarios_pico': {
      const totalPedidos = dados.horariosPico.faixas.reduce((a, b) => a + b.pedidos, 0);
      adicionarTabelaEstilizada(
        ws,
        `⏰ HORÁRIOS DE PICO (Líder: ${dados.horariosPico.faixaPico})`,
        [
          { header: 'Faixa Horária', width: 22 },
          { header: 'Qtd Pedidos', width: 16, align: 'right', numFmt: '#,##0' },
          { header: '% do Movimento', width: 18, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.horariosPico.faixas.map((f) => [
          f.faixa,
          f.pedidos,
          totalPedidos > 0 ? f.pedidos / totalPedidos : 0,
        ]),
        ['TOTAL', totalPedidos, 1]
      );

      const totalCat = dados.categorias.reduce((a, b) => a + b.valor, 0);
      adicionarTabelaEstilizada(
        ws,
        '🏷️ FATURAMENTO POR CATEGORIA',
        [
          { header: 'Categoria', width: 30 },
          { header: 'Faturamento (R$)', width: 22, align: 'right', numFmt: FORMATO_MOEDA },
          { header: '% Participação', width: 18, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.categorias.map((c) => [
          c.nome,
          c.valor,
          totalCat > 0 ? c.valor / totalCat : 0,
        ]),
        ['TOTAL CATEGORIAS', totalCat, 1]
      );
      break;
    }

    case 'formas_pagamento': {
      adicionarTabelaEstilizada(
        ws,
        `💳 FORMAS DE PAGAMENTO (${dados.formasPagamento.labelPeriodo})`,
        [
          { header: 'Forma de Pagamento', width: 26 },
          { header: 'Qtd Vendas', width: 14, align: 'right', numFmt: '#,##0' },
          { header: 'Faturamento (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Ticket Médio (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
          { header: '% Participação', width: 16, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.formasPagamento.lista.map((f) => [
          f.nome,
          f.qtd,
          f.valor,
          f.ticketMedio,
          dados.formasPagamento.totalGeral > 0 ? f.valor / dados.formasPagamento.totalGeral : 0,
        ]),
        [
          'TOTAL GERAL',
          dados.formasPagamento.totalQtd,
          dados.formasPagamento.totalGeral,
          dados.formasPagamento.ticketMedioGeral,
          1,
        ]
      );
      break;
    }

    case 'devolucoes_estornos': {
      const totalEst = dados.vendasEstornadas.reduce((a, v) => a + (Number(v.valorTotal) || 0), 0);
      adicionarTabelaEstilizada(
        ws,
        `↩️ DEVOLUÇÕES & ESTORNOS (${dados.vendasEstornadas.length} registros)`,
        [
          { header: 'Data / Hora', width: 20 },
          { header: 'Forma Pgto', width: 16 },
          { header: 'Operador', width: 22 },
          { header: 'Motivo / Observação', width: 34 },
          { header: 'Valor Estornado (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        dados.vendasEstornadas.map((v) => [
          v.data || '-',
          v.formaPagamento || '-',
          v.operadorNome || '-',
          v.motivoEstorno || 'Estorno registrado',
          Number(v.valorTotal) || 0,
        ]),
        ['TOTAL ESTORNADO', '', '', '', totalEst]
      );
      break;
    }

    case 'perdas_vencidos': {
      adicionarTabelaEstilizada(
        ws,
        '⚠️ RESUMO DE RISCO & VALIDADES',
        [
          { header: 'Categoria de Risco', width: 34 },
          { header: 'Qtd Unidades', width: 18, align: 'right', numFmt: '#,##0' },
          { header: 'Valor de Custo em Risco (R$)', width: 26, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        [
          ['Já Vencidos (Perda Real)', dados.perdas.totalVencidosQtd, dados.perdas.totalVencidosValor],
          ['Vence em até 7 dias (Crítico)', dados.perdas.totalAVencer7DiasQtd, dados.perdas.totalAVencer7DiasValor],
          ['Vence entre 8 e 30 dias (Atenção)', dados.perdas.totalAVencer30DiasQtd, dados.perdas.totalAVencer30DiasValor],
        ]
      );

      const totalPerda = dados.perdas.listaVencidos.reduce((a, b) => a + b.perdaTotalR$, 0);
      const totalQtd = dados.perdas.listaVencidos.reduce((a, b) => a + b.quantidade, 0);
      adicionarTabelaEstilizada(
        ws,
        '📋 LOTES VENCIDOS OU A VENCER (ATÉ 30 DIAS)',
        [
          { header: 'Código', width: 16 },
          { header: 'Produto', width: 34 },
          { header: 'Lote', width: 14 },
          { header: 'Validade', width: 14, align: 'center' },
          { header: 'Qtd', width: 10, align: 'right', numFmt: '#,##0' },
          { header: 'Custo Unit.', width: 14, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Valor Risco', width: 16, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Status', width: 22 },
        ],
        dados.perdas.listaVencidos.map((p) => [
          p.codigo,
          p.nome,
          p.lote || '-',
          p.validade || '-',
          p.quantidade,
          p.custoUnitario,
          p.perdaTotalR$,
          p.status,
        ]),
        ['TOTAL', '', '', '', totalQtd, '', totalPerda, '']
      );
      break;
    }

    case 'visao_estoque': {
      const { primeiraLinhaDados: baseRow } = adicionarTabelaEstilizada(
        ws,
        '📦 RESUMO FINANCEIRO DO ESTOQUE ATUAL',
        [
          { header: 'Indicador de Estoque', width: 38 },
          { header: 'Valor / Quantidade', width: 24, align: 'right' },
        ],
        [
          ['Total de Unidades Físicas em Estoque', dados.estoqueResumo.totalPecasEstoque],
          ['Valor Total a Preço de Custo', dados.estoqueResumo.totalValorCustoEstoque],
          ['Valor Total a Preço de Venda', dados.estoqueResumo.totalValorVendaEstoque],
          ['Lucro Bruto Projetado', dados.estoqueResumo.lucroBrutoProjetado],
        ]
      );
      [1, 2, 3].forEach((offset) => {
        ws.getCell(baseRow + offset, 2).numFmt = FORMATO_MOEDA;
      });
      ws.getCell(baseRow, 2).numFmt = '#,##0';

      adicionarTabelaEstilizada(
        ws,
        '📋 INVENTÁRIO DETALHADO POR ITEM E LOTE',
        [
          { header: 'Código', width: 16 },
          { header: 'Produto', width: 34 },
          { header: 'Categoria', width: 18 },
          { header: 'Lote', width: 12 },
          { header: 'Validade', width: 12, align: 'center' },
          { header: 'Qtd', width: 10, align: 'right', numFmt: '#,##0' },
          { header: 'Custo (R$)', width: 14, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Venda (R$)', width: 14, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        dados.estoqueResumo.itens.map((it) => [
          it.codigo || '-',
          it.nome || 'Sem nome',
          it.categoria || 'Geral',
          it.lote || '-',
          it.validade || '-',
          Number(it.quantidade) || 0,
          Number(it.preco_custo) || 0,
          Number(it.preco_venda) || 0,
        ])
      );
      break;
    }

    case 'ranking_vendas': {
      const totMaisQtd = dados.ranking.maisVendidos.reduce((a, b) => a + b.qtdVendida, 0);
      const totMaisFat = dados.ranking.maisVendidos.reduce((a, b) => a + b.totalFaturado, 0);
      adicionarTabelaEstilizada(
        ws,
        `🥇 RANKING — MAIS VENDIDOS (${dados.ranking.periodoLabel})`,
        [
          { header: '#', width: 6, align: 'center' },
          { header: 'Código', width: 18 },
          { header: 'Produto', width: 38 },
          { header: 'Qtd Vendida', width: 16, align: 'right', numFmt: '#,##0' },
          { header: 'Faturamento (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        dados.ranking.maisVendidos.map((it, idx) => [
          idx + 1,
          it.codigo,
          it.nome,
          it.qtdVendida,
          it.totalFaturado,
        ]),
        ['-', '', 'TOTAL MAIS VENDIDOS', totMaisQtd, totMaisFat]
      );

      const totMenosQtd = dados.ranking.menosVendidos.reduce((a, b) => a + b.qtdVendida, 0);
      const totMenosFat = dados.ranking.menosVendidos.reduce((a, b) => a + b.totalFaturado, 0);
      adicionarTabelaEstilizada(
        ws,
        `📉 RANKING — MENOR SAÍDA (${dados.ranking.periodoLabel})`,
        [
          { header: '#', width: 6, align: 'center' },
          { header: 'Código', width: 18 },
          { header: 'Produto', width: 38 },
          { header: 'Qtd Vendida', width: 16, align: 'right', numFmt: '#,##0' },
          { header: 'Faturamento (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        dados.ranking.menosVendidos.map((it, idx) => [
          idx + 1,
          it.codigo,
          it.nome,
          it.qtdVendida,
          it.totalFaturado,
        ]),
        ['-', '', 'TOTAL MENOR SAÍDA', totMenosQtd, totMenosFat]
      );
      break;
    }

    case 'inteligencia_dono': {
      adicionarTabelaEstilizada(
        ws,
        '💡 INTELIGÊNCIA (DONO) — ESTOQUE PARADO / EVITAR COMPRA',
        [
          { header: 'Código', width: 16 },
          { header: 'Produto', width: 34 },
          { header: 'Estoque', width: 12, align: 'right', numFmt: '#,##0' },
          { header: 'Vendas', width: 12, align: 'right', numFmt: '#,##0' },
          { header: 'Capital Parado (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Diagnóstico', width: 42 },
        ],
        dados.inteligencia.naoInvestir.map((it) => [
          it.codigo,
          it.nome,
          it.qtdEstoque,
          it.qtdVendida,
          it.valorParado,
          it.motivo,
        ]),
        ['', 'TOTAL CAPITAL PARADO', '', '', dados.inteligencia.totalCapitalParado, '']
      );

      adicionarTabelaEstilizada(
        ws,
        '🚀 INTELIGÊNCIA (DONO) — SUGESTÃO DE REPOSIÇÃO',
        [
          { header: 'Código', width: 16 },
          { header: 'Produto', width: 34 },
          { header: 'Estoque Atual', width: 14, align: 'right', numFmt: '#,##0' },
          { header: 'Qtd Vendida', width: 14, align: 'right', numFmt: '#,##0' },
          { header: 'Preço Venda (R$)', width: 18, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Recomendação', width: 42 },
        ],
        dados.inteligencia.investirMais.map((it) => [
          it.codigo,
          it.nome,
          it.qtdEstoque,
          it.qtdVendida,
          it.precoVenda,
          it.motivo,
        ])
      );
      break;
    }
  }
}

export async function gerarWorkbookRelatorioExcelA4(
  dados: DadosRelatorioExcelA4,
  opcoes: { secoes: SecaoRelatorioExcelId[]; orientacao?: 'portrait' | 'landscape' }
): Promise<Workbook> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Estoque Mobile';
  workbook.created = new Date();

  const orientacao = opcoes.orientacao || 'portrait';
  const secoesSelecionadas =
    opcoes.secoes.length > 0 ? opcoes.secoes : (['resumo_executivo', 'curva_vendas', 'top_produtos'] as SecaoRelatorioExcelId[]);

  // 1. Aba Consolidada A4
  const wsGeral = workbook.addWorksheet('Relatório Geral A4');
  configurarFolhaA4(wsGeral, orientacao, 2);
  adicionarCabecalhoDocumento(
    wsGeral,
    'RELATÓRIO GERENCIAL DETALHADO',
    dados.nomeLoja,
    `${dados.dataInicioStr} até ${dados.dataFimStr} (${dados.periodoLabel})`,
    7
  );
  secoesSelecionadas.forEach((sec) => popularSecaoNaPlanilha(wsGeral, sec, dados));

  // 2. Abas individuais dedicadas em A4 para impressão isolada de cada seção selecionada
  const nomesAbas: Record<SecaoRelatorioExcelId, string> = {
    resumo_executivo: 'Resumo KPIs',
    curva_vendas: 'Curva de Vendas',
    top_produtos: 'Top Produtos',
    horarios_pico: 'Horários e Categorias',
    formas_pagamento: 'Formas Pagamento',
    devolucoes_estornos: 'Estornos',
    perdas_vencidos: 'Perdas e Vencidos',
    visao_estoque: 'Estoque Geral',
    ranking_vendas: 'Ranking Vendas',
    inteligencia_dono: 'Inteligência Dono',
  };

  if (secoesSelecionadas.length > 1) {
    secoesSelecionadas.forEach((sec) => {
      const wsAba = workbook.addWorksheet(nomesAbas[sec]);
      configurarFolhaA4(wsAba, orientacao, 2);
      adicionarCabecalhoDocumento(
        wsAba,
        nomesAbas[sec].toUpperCase(),
        dados.nomeLoja,
        `${dados.dataInicioStr} até ${dados.dataFimStr} (${dados.periodoLabel})`,
        6
      );
      popularSecaoNaPlanilha(wsAba, sec, dados);
    });
  }

  return workbook;
}

export async function exportarRelatorioExcelA4(
  dados: DadosRelatorioExcelA4,
  opcoes: { secoes: SecaoRelatorioExcelId[]; orientacao?: 'portrait' | 'landscape' }
): Promise<string> {
  const workbook = await gerarWorkbookRelatorioExcelA4(dados, opcoes);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const slugLoja = (dados.nomeLoja || 'loja')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const dataArquivo = new Date().toISOString().slice(0, 10);
  const nomeArquivo = `Relatorio_A4_${slugLoja || 'loja'}_${dataArquivo}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return nomeArquivo;
}

export type SecaoGeralVendasExcelId =
  | 'resumo_kpis'
  | 'formas_pagamento'
  | 'lista_vendas'
  | 'itens_vendidos'
  | 'estornos';

export const OPCOES_SECOES_GERAL_VENDAS_EXCEL: {
  id: SecaoGeralVendasExcelId;
  label: string;
  descricao: string;
  icone: string;
}[] = [
  {
    id: 'resumo_kpis',
    label: 'Resumo Financeiro (KPIs)',
    descricao: 'Receita bruta, custo (CMV), lucro líquido real, margem média, ticket médio e estornos.',
    icone: '📊',
  },
  {
    id: 'formas_pagamento',
    label: 'Totais por Forma de Pagamento',
    descricao: 'PIX, Cartão Crédito, Cartão Débito, Dinheiro e Fiado com quantidade e participação %.',
    icone: '💳',
  },
  {
    id: 'lista_vendas',
    label: 'Vendas Detalhadas (Linha a Linha)',
    descricao: 'Todas as vendas filtradas com #ID, data/hora, operador, pagamento, valor, custo e lucro real.',
    icone: '🧾',
  },
  {
    id: 'itens_vendidos',
    label: 'Detalhamento de Itens por Venda',
    descricao: 'Cada produto vendido em cada pedido com quantidade, preço unitário, custo e lucro.',
    icone: '📦',
  },
  {
    id: 'estornos',
    label: 'Devoluções & Estornos',
    descricao: 'Relação de vendas estornadas no filtro atual com operador, motivo e valor.',
    icone: '↩️',
  },
];

export interface DadosRelatorioGeralVendasA4 {
  nomeLoja: string;
  filtroResumo: string;
  kpis: {
    receitaBruta: number;
    lucroLiquidoReal: number;
    margemMediaPct: number;
    custoCmv: number;
    ticketMedio: number;
    totalEstornos: number;
    qtdConcluidas: number;
    qtdEstornadas: number;
    totalItensVendidos: number;
  };
  formasPagamento: {
    nome: string;
    qtd: number;
    valor: number;
  }[];
  vendas: {
    id: string;
    dataHora: string;
    operador: string;
    pagamento: string;
    status: string;
    qtdItens: number;
    valorTotal: number;
    custoTotal: number;
    lucroReal: number;
    margemPct: number;
    motivoEstorno?: string;
    itens: {
      codigo: string;
      nome: string;
      quantidade: number;
      precoUnitario: number;
      custoUnitario: number;
      subtotal: number;
      lucroItem: number;
    }[];
  }[];
}

function popularSecaoGeralVendas(
  ws: Worksheet,
  secao: SecaoGeralVendasExcelId,
  dados: DadosRelatorioGeralVendasA4
) {
  switch (secao) {
    case 'resumo_kpis': {
      const { primeiraLinhaDados: baseRow } = adicionarTabelaEstilizada(
        ws,
        '📊 RESUMO FINANCEIRO DO RELATÓRIO DE VENDAS',
        [
          { header: 'Indicador Financeiro', width: 38 },
          { header: 'Valor / Resultado', width: 22, align: 'right' },
          { header: 'Detalhamento', width: 34 },
        ],
        [
          ['Receita Bruta (Concluídas)', dados.kpis.receitaBruta, `${dados.kpis.qtdConcluidas} venda(s) • ${dados.kpis.totalItensVendidos} un`],
          ['Custo das Mercadorias (CMV)', dados.kpis.custoCmv, 'Custo total dos produtos vendidos'],
          ['Lucro Líquido Real', dados.kpis.lucroLiquidoReal, `Margem média: ${dados.kpis.margemMediaPct.toFixed(1)}%`],
          ['Ticket Médio', dados.kpis.ticketMedio, 'Média por venda concluída'],
          ['Total em Estornos', dados.kpis.totalEstornos, `${dados.kpis.qtdEstornadas} venda(s) estornada(s)`],
        ]
      );
      [0, 1, 2, 3, 4].forEach((offset) => {
        const cell = ws.getCell(baseRow + offset, 2);
        if (typeof cell.value === 'number') cell.numFmt = FORMATO_MOEDA;
      });
      break;
    }

    case 'formas_pagamento': {
      const totalValor = dados.formasPagamento.reduce((a, b) => a + b.valor, 0);
      const totalQtd = dados.formasPagamento.reduce((a, b) => a + b.qtd, 0);
      adicionarTabelaEstilizada(
        ws,
        '💳 TOTAIS POR FORMA DE PAGAMENTO',
        [
          { header: 'Forma de Pagamento', width: 28 },
          { header: 'Qtd Vendas', width: 16, align: 'right', numFmt: '#,##0' },
          { header: 'Valor Total (R$)', width: 22, align: 'right', numFmt: FORMATO_MOEDA },
          { header: '% Participação', width: 18, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.formasPagamento.map((f) => [
          f.nome,
          f.qtd,
          f.valor,
          totalValor > 0 ? f.valor / totalValor : 0,
        ]),
        ['TOTAL', totalQtd, totalValor, 1]
      );
      break;
    }

    case 'lista_vendas': {
      const concluidas = dados.vendas.filter((v) => v.status !== 'Estornada');
      const totValor = concluidas.reduce((a, b) => a + b.valorTotal, 0);
      const totCusto = concluidas.reduce((a, b) => a + b.custoTotal, 0);
      const totLucro = concluidas.reduce((a, b) => a + b.lucroReal, 0);
      const totItens = concluidas.reduce((a, b) => a + b.qtdItens, 0);
      adicionarTabelaEstilizada(
        ws,
        `🧾 VENDAS DETALHADAS (${dados.vendas.length} registros)`,
        [
          { header: '#ID Venda', width: 16 },
          { header: 'Data / Hora', width: 19 },
          { header: 'Operador', width: 24 },
          { header: 'Pagamento', width: 16 },
          { header: 'Status', width: 13, align: 'center' },
          { header: 'Itens', width: 10, align: 'right', numFmt: '#,##0' },
          { header: 'Valor (R$)', width: 16, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Custo (R$)', width: 16, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Lucro Real (R$)', width: 16, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Margem', width: 11, align: 'right', numFmt: FORMATO_PCT },
        ],
        dados.vendas.map((v) => [
          v.id,
          v.dataHora,
          v.operador,
          v.pagamento,
          v.status,
          v.qtdItens,
          v.valorTotal,
          v.custoTotal,
          v.lucroReal,
          v.margemPct / 100,
        ]),
        [
          'TOTAL (CONCLUÍDAS)',
          '',
          '',
          '',
          '',
          totItens,
          totValor,
          totCusto,
          totLucro,
          totValor > 0 ? totLucro / totValor : 0,
        ]
      );
      break;
    }

    case 'itens_vendidos': {
      const linhasItens: (string | number)[][] = [];
      let totalQtd = 0;
      let totalSub = 0;
      let totalLucro = 0;

      dados.vendas.forEach((v) => {
        if (v.status === 'Estornada') return;
        v.itens.forEach((it) => {
          totalQtd += it.quantidade;
          totalSub += it.subtotal;
          totalLucro += it.lucroItem;
          linhasItens.push([
            v.id,
            v.dataHora,
            it.codigo,
            it.nome,
            it.quantidade,
            it.precoUnitario,
            it.custoUnitario,
            it.subtotal,
            it.lucroItem,
          ]);
        });
      });

      adicionarTabelaEstilizada(
        ws,
        '📦 DETALHAMENTO DE ITENS VENDIDOS (CONCLUÍDAS)',
        [
          { header: '#ID Venda', width: 14 },
          { header: 'Data / Hora', width: 18 },
          { header: 'Código', width: 16 },
          { header: 'Produto', width: 34 },
          { header: 'Qtd', width: 10, align: 'right', numFmt: '#,##0' },
          { header: 'Unit. (R$)', width: 14, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Custo Unit.', width: 14, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Subtotal (R$)', width: 16, align: 'right', numFmt: FORMATO_MOEDA },
          { header: 'Lucro (R$)', width: 15, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        linhasItens,
        ['TOTAL ITENS', '', '', '', totalQtd, '', '', totalSub, totalLucro]
      );
      break;
    }

    case 'estornos': {
      const estornadas = dados.vendas.filter((v) => v.status === 'Estornada');
      const totalEst = estornadas.reduce((a, b) => a + b.valorTotal, 0);
      adicionarTabelaEstilizada(
        ws,
        `↩️ VENDAS ESTORNADAS (${estornadas.length} registros)`,
        [
          { header: '#ID Venda', width: 16 },
          { header: 'Data / Hora', width: 19 },
          { header: 'Operador', width: 24 },
          { header: 'Pagamento', width: 16 },
          { header: 'Motivo do Estorno', width: 36 },
          { header: 'Valor Estornado (R$)', width: 20, align: 'right', numFmt: FORMATO_MOEDA },
        ],
        estornadas.map((v) => [
          v.id,
          v.dataHora,
          v.operador,
          v.pagamento,
          v.motivoEstorno || 'Estorno registrado',
          v.valorTotal,
        ]),
        ['TOTAL ESTORNADO', '', '', '', '', totalEst]
      );
      break;
    }
  }
}

export async function gerarWorkbookRelatorioGeralVendasExcelA4(
  dados: DadosRelatorioGeralVendasA4,
  opcoes: { secoes: SecaoGeralVendasExcelId[]; orientacao?: 'portrait' | 'landscape' }
): Promise<Workbook> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default || ExcelJSModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Estoque Mobile';
  workbook.created = new Date();

  const orientacao = opcoes.orientacao || 'landscape';
  const secoesSelecionadas: SecaoGeralVendasExcelId[] =
    opcoes.secoes.length > 0 ? opcoes.secoes : ['resumo_kpis', 'formas_pagamento', 'lista_vendas'];

  const wsGeral = workbook.addWorksheet('Relatório Vendas A4');
  configurarFolhaA4(wsGeral, orientacao, 2);
  adicionarCabecalhoDocumento(
    wsGeral,
    'RELATÓRIO GERAL DE VENDAS',
    dados.nomeLoja,
    dados.filtroResumo,
    10
  );
  secoesSelecionadas.forEach((sec) => popularSecaoGeralVendas(wsGeral, sec, dados));

  const nomesAbas: Record<SecaoGeralVendasExcelId, string> = {
    resumo_kpis: 'Resumo KPIs',
    formas_pagamento: 'Formas Pagamento',
    lista_vendas: 'Vendas Detalhadas',
    itens_vendidos: 'Itens Vendidos',
    estornos: 'Estornos',
  };

  if (secoesSelecionadas.length > 1) {
    secoesSelecionadas.forEach((sec) => {
      const wsAba = workbook.addWorksheet(nomesAbas[sec]);
      configurarFolhaA4(wsAba, orientacao, 2);
      adicionarCabecalhoDocumento(
        wsAba,
        nomesAbas[sec].toUpperCase(),
        dados.nomeLoja,
        dados.filtroResumo,
        8
      );
      popularSecaoGeralVendas(wsAba, sec, dados);
    });
  }

  return workbook;
}

export async function exportarRelatorioGeralVendasExcelA4(
  dados: DadosRelatorioGeralVendasA4,
  opcoes: { secoes: SecaoGeralVendasExcelId[]; orientacao?: 'portrait' | 'landscape' }
): Promise<string> {
  const workbook = await gerarWorkbookRelatorioGeralVendasExcelA4(dados, opcoes);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const slugLoja = (dados.nomeLoja || 'loja')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const dataArquivo = new Date().toISOString().slice(0, 10);
  const nomeArquivo = `Relatorio_Geral_Vendas_A4_${slugLoja || 'loja'}_${dataArquivo}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return nomeArquivo;
}
