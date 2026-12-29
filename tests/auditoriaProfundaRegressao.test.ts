import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  gerarWorkbookRelatorioExcelA4,
  gerarWorkbookRelatorioGeralVendasExcelA4,
  DadosRelatorioExcelA4,
  DadosRelatorioGeralVendasA4,
} from '../src/utils/relatorioExcelA4.ts';
import { normalizarStatusStoneOrder } from '../api/_maquininhaUtils.js';
import { validarValorPagoConfirmado } from '../api/_pixOnlineUtils.js';
import { calcularCombosDisponiveis } from '../src/utils/promocoesBannerUtils.ts';
import { resolverRotaPersistidaPwa, StorageLike } from '../src/utils/pwaRotaPersistida.ts';
import { calcularMetricasVenda } from '../src/utils/relatoriosFinanceiros.ts';
import { validarCodigoBarrasConfiavel, validarChecksumUPCE } from '../src/lib/barcodeScanner.ts';
import { extrairDadosFinanceirosXmlNfe } from '../src/utils/boletoParser.ts';
import { resolverItensOrcamentoNoEstoque } from '../src/utils/orcamentoUtils.ts';
import type { ItemEstoque, Venda } from '../src/types.ts';

const repoRoot = path.resolve(process.cwd());

function mkStorage(initial: Record<string, string>): StorageLike {
  const entries = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return entries.has(key) ? entries.get(key)! : null;
    },
    get length() {
      return entries.size;
    },
    key(index: number) {
      return Array.from(entries.keys())[index] ?? null;
    },
  };
}

function encontrarLinhaPorRotulo(ws: any, rotulo: string): number {
  let encontrada = -1;
  ws.eachRow((row: any, rowNumber: number) => {
    if (String(row.getCell(1).value || '').trim() === rotulo) {
      encontrada = rowNumber;
    }
  });
  return encontrada;
}

test('1. Excel A4 aplica formato monetario e inteiro exatos em resumo_executivo, visao_estoque e resumo_kpis', async () => {
  const dadosA4: DadosRelatorioExcelA4 = {
    nomeLoja: 'Loja Auditoria',
    periodoLabel: 'Hoje',
    dataInicioStr: '29/12/2026',
    dataFimStr: '29/12/2026',
    resumo: {
      faturamentoTotal: 1250.5,
      faturamentoAnterior: 900,
      variacaoPercentual: 38.9,
      volumePedidos: 18,
      ticketMedio: 69.47,
      lucroBrutoTotal: 450.5,
      custoTotal: 800,
      margemMediaPct: 36,
    },
    curvaVendas: [],
    topProdutos: [],
    horariosPico: { faixaPico: '18h-20h', maxPedidos: 5, faixas: [] },
    categorias: [],
    formasPagamento: {
      labelPeriodo: 'Hoje',
      totalGeral: 1250.5,
      totalQtd: 18,
      ticketMedioGeral: 69.47,
      lista: [],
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
      totalPecasEstoque: 42,
      totalValorVendaEstoque: 840,
      totalValorCustoEstoque: 420,
      lucroBrutoProjetado: 420,
      itens: [],
    },
    ranking: { periodoLabel: 'Hoje', maisVendidos: [], menosVendidos: [] },
    inteligencia: { totalCapitalParado: 0, naoInvestir: [], investirMais: [] },
  };

  const wb1 = await gerarWorkbookRelatorioExcelA4(dadosA4, {
    secoes: ['resumo_executivo', 'visao_estoque'],
    orientacao: 'portrait',
  });
  const wsResumo = wb1.getWorksheet('Resumo KPIs');
  assert.ok(wsResumo);
  const linFat = encontrarLinhaPorRotulo(wsResumo, 'Faturamento Total');
  const linVol = encontrarLinhaPorRotulo(wsResumo, 'Volume de Pedidos');
  const linLucro = encontrarLinhaPorRotulo(wsResumo, 'Lucro Bruto Estimado');
  assert.match(String(wsResumo.getCell(linFat, 2).numFmt), /R\$/);
  assert.equal(wsResumo.getCell(linVol, 2).numFmt, '#,##0');
  assert.match(String(wsResumo.getCell(linLucro, 2).numFmt), /R\$/);

  const wsEst = wb1.getWorksheet('Estoque Geral');
  assert.ok(wsEst);
  const linQtd = encontrarLinhaPorRotulo(wsEst, 'Total de Unidades Físicas em Estoque');
  const linCustoEst = encontrarLinhaPorRotulo(wsEst, 'Valor Total a Preço de Custo');
  const linLucroEst = encontrarLinhaPorRotulo(wsEst, 'Lucro Bruto Projetado');
  assert.equal(wsEst.getCell(linQtd, 2).numFmt, '#,##0');
  assert.match(String(wsEst.getCell(linCustoEst, 2).numFmt), /R\$/);
  assert.match(String(wsEst.getCell(linLucroEst, 2).numFmt), /R\$/);

  const dadosGeral: DadosRelatorioGeralVendasA4 = {
    nomeLoja: 'Loja Auditoria',
    filtroResumo: 'Hoje',
    kpis: {
      receitaBruta: 500,
      lucroLiquidoReal: 180,
      margemMediaPct: 36,
      custoCmv: 320,
      ticketMedio: 100,
      totalEstornos: 25,
      qtdConcluidas: 5,
      qtdEstornadas: 1,
      totalItensVendidos: 12,
    },
    formasPagamento: [{ nome: 'PIX', qtd: 5, valor: 500 }],
    vendas: [],
  };
  const wb2 = await gerarWorkbookRelatorioGeralVendasExcelA4(dadosGeral, {
    secoes: ['resumo_kpis'],
    orientacao: 'landscape',
  });
  const wsKpis = wb2.getWorksheet('Relatório Vendas A4');
  assert.ok(wsKpis);
  for (const label of [
    'Receita Bruta (Concluídas)',
    'Custo das Mercadorias (CMV)',
    'Lucro Líquido Real',
    'Ticket Médio',
    'Total em Estornos',
  ]) {
    const lin = encontrarLinhaPorRotulo(wsKpis, label);
    assert.ok(lin > 0, `Linha ausente: ${label}`);
    assert.match(String(wsKpis.getCell(lin, 2).numFmt), /R\$/);
  }
});

test('2. normalizarStatusStoneOrder mantem pendente em pagamento parcial Stone', () => {
  const parcial = normalizarStatusStoneOrder({
    status: 'pending',
    amount: 10000,
    charges: [{ status: 'paid', paid_amount: 4000, amount: 4000 }],
  });
  assert.equal(parcial.status, 'pendente');

  const integral = normalizarStatusStoneOrder({
    status: 'pending',
    amount: 10000,
    charges: [{ status: 'paid', paid_amount: 10000, amount: 10000 }],
  });
  assert.equal(integral.status, 'aprovado');
});

test('3. validarValorPagoConfirmado e fail-closed para zero, negativo, NaN e valor menor', () => {
  assert.equal(validarValorPagoConfirmado(50, 0), false);
  assert.equal(validarValorPagoConfirmado(50, -10), false);
  assert.equal(validarValorPagoConfirmado(50, NaN), false);
  assert.equal(validarValorPagoConfirmado(50, 49.9), false);
  assert.equal(validarValorPagoConfirmado(0, 0), false);
  assert.equal(validarValorPagoConfirmado(50, 49.995), true);
  assert.equal(validarValorPagoConfirmado(50, 50), true);
});

test('4. api/maquininha.js protege isolamento entre caixas/cobrancas com correspondeDocAtual', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'api', 'maquininha.js'), 'utf8');
  assert.match(src, /correspondeDocAtual/);
  assert.match(src, /sanitizarConfigParaFrontend\([^)]*incluirSegredos\s*=\s*false/);
});

test('5. api/display-pix.js valida mesmaCobranca e valorOk sem autoaprovar aguardando', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'api', 'display-pix.js'), 'utf8');
  assert.match(src, /mesmaCobranca/);
  assert.match(src, /valorOk/);
  assert.doesNotMatch(src, /\|\|\s*aguardando\b/);
  assert.match(src, /date_of_expiration/);
});

test('6. calcularCombosDisponiveis ignora itens ilimitados ou internos', () => {
  const combos = calcularCombosDisponiveis(
    [
      { codigo: 'ENERG1', nome: 'Energético', quantidade: 2 },
      { codigo: 'GELO1', nome: 'Gelo', quantidade: 1 },
    ],
    [
      { codigo: 'ENERG1', quantidade: 6, validade: '2099-12-31' },
      { codigo: 'GELO1', quantidade: 0, validade: '2020-01-01', estoqueIlimitado: true, tipoCadastro: 'interno' },
    ],
    '2026-12-29'
  );
  assert.equal(combos, 3);
});

test('7. resolverRotaPersistidaPwa respeita precedencia lojaSalva+token -> masterToken -> lojaSalva -> slugToken', () => {
  assert.equal(
    resolverRotaPersistidaPwa(
      '/',
      '',
      mkStorage({
        supermercadoAtualId: 'alpha',
        painel_token_sessao_alpha: 'tok_alpha',
        portal_master_token_sessao: 'tok_master',
        painel_token_sessao_outra: 'tok_outra',
      })
    ),
    '?loja=alpha&painel=admin'
  );

  assert.equal(
    resolverRotaPersistidaPwa(
      '/',
      '',
      mkStorage({
        supermercadoAtualId: 'alpha',
        portal_master_token_sessao: 'tok_master',
        painel_token_sessao_outra: 'tok_outra',
      })
    ),
    '?portal=master'
  );

  assert.equal(
    resolverRotaPersistidaPwa(
      '/',
      '',
      mkStorage({
        supermercadoAtualId: 'alpha',
        painel_token_sessao_outra: 'tok_outra',
      })
    ),
    '?loja=alpha&painel=admin'
  );

  assert.equal(
    resolverRotaPersistidaPwa(
      '/',
      '',
      mkStorage({
        painel_token_sessao_outra: 'tok_outra',
      })
    ),
    '?loja=outra&painel=admin'
  );
});

test('8. calcularMetricasVenda usa valorTotal ?? total corretamente', () => {
  const vendaLegada = {
    id: 'v_leg',
    data: '2026-12-29',
    hora: '12:00',
    timestamp: Date.now(),
    operadorId: 'op1',
    operadorNome: 'Op',
    formaPagamento: 'pix',
    status: 'concluida',
    total: 85.5,
    itens: [{ codigo: 'P1', nome: 'Item', quantidade: 1, preco_unitario: 85.5, preco_custo: 40, subtotal: 85.5 }],
  } as unknown as Venda;

  const met = calcularMetricasVenda(vendaLegada, new Map());
  assert.equal(met.valorTotal, 85.5);
  assert.equal(met.custoTotal, 40);
  assert.equal(met.lucroReal, 45.5);
});

test('9. validarCodigoBarrasConfiavel aceita UPC-E valido de 8 digitos e rejeita invalido', () => {
  // UPC-E 04210005 expande para UPC-A 042100000005? (0 + 42 + 0 + 0000 + 100 + 5 = 042100000005; checar 01234565 -> 012345000065)
  // Exemplo oficial UPC-E: 04252614 -> UPC-A 042100005264 (esperado: 04252614)
  assert.equal(validarChecksumUPCE('04252614'), true);
  assert.equal(validarCodigoBarrasConfiavel('04252614'), true);
  assert.equal(validarChecksumUPCE('04252619'), false);
  assert.equal(validarCodigoBarrasConfiavel('04252619'), false);
});

test('10. boletoParser decodifica entidades XML em extrairDadosFinanceirosXmlNfe', () => {
  const xml = `
    <nfeProc><NFe><infNFe>
      <ide><nNF>123</nNF><dhEmi>2026-12-29T10:00:00-03:00</dhEmi></ide>
      <emit><CNPJ>12345678000199</CNPJ><xNome>Fornecedor A &amp; B &lt;Ltda&gt; &quot;Top&quot; &#39;1&#39;</xNome></emit>
      <total><ICMSTot><vNF>150.00</vNF></ICMSTot></total>
      <cobr><dup><nDup>001</nDup><dVenc>2027-01-15</dVenc><vDup>150.00</vDup></dup></cobr>
    </infNFe></NFe></nfeProc>
  `;
  const res = extrairDadosFinanceirosXmlNfe(xml);
  assert.ok(res);
  assert.equal(res.fornecedorNome, `Fornecedor A & B <Ltda> "Top" '1'`);
  assert.equal(res.valorTotalNF, 150);
  assert.equal(res.duplicatas.length, 1);
});

test('11. resolverItensOrcamentoNoEstoque aloca em multiplos lotes seguindo FEFO', () => {
  const estoque: ItemEstoque[] = [
    { codigo: '7891', nome: 'Suco', quantidade: 2, validade: '2026-12-30', lote: 'L1', preco_custo: 4, preco_venda: 8 },
    { codigo: '7891', nome: 'Suco', quantidade: 5, validade: '2027-03-01', lote: 'L2', preco_custo: 4, preco_venda: 8 },
  ];
  const res = resolverItensOrcamentoNoEstoque(
    {
      itens: [
        { codigo: '7891', nome: 'Suco', quantidade: 4, preco_unitario: 8, subtotal: 32 },
      ],
    },
    estoque,
    false
  );
  assert.equal(res.naoEncontrados.length, 0);
  assert.equal(res.quantidadeReduzida.length, 0);
  assert.equal(res.encontrados.length, 2);
  assert.equal(res.encontrados[0].itemEstoque.lote, 'L1');
  assert.equal(res.encontrados[0].quantidade, 2);
  assert.equal(res.encontrados[1].itemEstoque.lote, 'L2');
  assert.equal(res.encontrados[1].quantidade, 2);
});

test('12. api/si5.js define Cache-Control private, no-store', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'api', 'si5.js'), 'utf8');
  assert.match(src, /Cache-Control['"]\s*,\s*['"]private,\s*no-store['"]/i);
});
