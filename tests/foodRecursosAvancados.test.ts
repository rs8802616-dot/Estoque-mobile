import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  avaliarCompreGanhe,
  calcularCashbackPedido,
  calcularDistanciaKmHaversine,
  calcularPrecoPizzaMeioAMeio,
  calcularResumoAcertoMotoboys,
  calcularTaxaPorFaixaKm,
  consolidarBaseClientesFood,
  extrairMetadadosPedidoFood,
  gerarLinkMesaQrCode,
  gerarMensagemWhatsappCrm,
  montarObservacaoComMetadadosFood,
  normalizarTelefoneCliente,
  obterStatusDisponibilidadeItemFood,
  validarAplicarCupom,
} from '../src/utils/foodPromocoesAvancadasUtils';
import { verificarStatusFuncionamentoDelivery } from '../src/utils/deliveryHorarios';
import type { CupomDescontoDelivery, ItemEstoque, PedidoDelivery } from '../src/types';

const repoRoot = path.resolve(process.cwd());
const srcRoot = path.join(repoRoot, 'src');

function criarPedidoStub(overrides: Partial<PedidoDelivery> = {}): PedidoDelivery {
  return {
    id: overrides.id || 'ped_1',
    numeroPedido: overrides.numeroPedido || 1,
    lojaId: 'loja_teste',
    data: overrides.data || '2026-12-28',
    hora: overrides.hora || '20:00',
    timestamp: overrides.timestamp || new Date('2026-12-28T20:00:00').getTime(),
    cliente: overrides.cliente || {
      nome: 'Maria Silva',
      telefone: '(11) 99999-1111',
      maior18AnosConfirmado: true,
    },
    enderecoEntrega: overrides.enderecoEntrega || {
      logradouro: 'Rua A',
      numero: '10',
      bairro: 'Centro',
      cidade: 'SP',
    },
    itens: overrides.itens || [
      { codigo: '1', nome: 'X-Bacon', quantidade: 1, preco_unitario: 30, subtotal: 30 },
    ],
    subtotal: overrides.subtotal ?? 30,
    taxaEntrega: overrides.taxaEntrega ?? 5,
    valorTotal: overrides.valorTotal ?? 35,
    formaPagamento: overrides.formaPagamento || 'dinheiro',
    status: overrides.status || 'entregue',
    tipo_pedido: overrides.tipo_pedido || 'delivery',
    codigoEntregaPin: overrides.codigoEntregaPin || '123456',
    entregadorNome: overrides.entregadorNome,
    observacao: overrides.observacao,
  };
}

test('validarAplicarCupom valida percentual, fixo, frete gratis, minimo, 1o pedido e limites', () => {
  const cupons: CupomDescontoDelivery[] = [
    {
      id: 'c1',
      codigo: 'BEMVINDO10',
      ativo: true,
      tipo: 'percentual',
      valor: 10,
      valorMinimoPedido: 30,
      apenasPrimeiroPedido: true,
    },
    {
      id: 'c2',
      codigo: 'MENOS15',
      ativo: true,
      tipo: 'valor_fixo',
      valor: 15,
      limiteUsoTotal: 5,
      usosAtuais: 5,
    },
    {
      id: 'c3',
      codigo: 'FRETEZERO',
      ativo: true,
      tipo: 'frete_gratis',
      valor: 0,
      limiteUsoPorCliente: 1,
    },
  ];

  const agora = new Date('2026-12-28T19:00:00');
  const r1 = validarAplicarCupom({
    codigo: 'bemvindo10',
    cupons,
    subtotal: 50,
    taxaEntrega: 7,
    telefoneCliente: '11999991111',
    pedidosAnterioresCliente: [],
    agora,
  });
  assert.equal(r1.valido, true);
  assert.equal(r1.descontoValor, 5);

  const r1Bloq = validarAplicarCupom({
    codigo: 'BEMVINDO10',
    cupons,
    subtotal: 50,
    taxaEntrega: 7,
    telefoneCliente: '11999991111',
    pedidosAnterioresCliente: [criarPedidoStub()],
    agora,
  });
  assert.equal(r1Bloq.valido, false);

  const rMin = validarAplicarCupom({
    codigo: 'BEMVINDO10',
    cupons,
    subtotal: 20,
    taxaEntrega: 7,
    agora,
  });
  assert.equal(rMin.valido, false);

  const rEsgot = validarAplicarCupom({
    codigo: 'MENOS15',
    cupons,
    subtotal: 50,
    taxaEntrega: 7,
    agora,
  });
  assert.equal(rEsgot.valido, false);

  const rFrete = validarAplicarCupom({
    codigo: 'FRETEZERO',
    cupons,
    subtotal: 40,
    taxaEntrega: 8,
    telefoneCliente: '11999991111',
    pedidosAnterioresCliente: [],
    agora,
  });
  assert.equal(rFrete.valido, true);
  assert.equal(rFrete.freteGratis, true);

  const rFreteRep = validarAplicarCupom({
    codigo: 'FRETEZERO',
    cupons,
    subtotal: 40,
    taxaEntrega: 8,
    telefoneCliente: '11999991111',
    pedidosAnterioresCliente: [criarPedidoStub({ observacao: '[CUPOM: FRETEZERO FRETE GRÁTIS]' })],
    agora,
  });
  assert.equal(rFreteRep.valido, false);
});

test('calcularCashbackPedido e avaliarCompreGanhe respeitam teto, saldo e progresso', () => {
  const cash = calcularCashbackPedido({
    cashbackConfig: { ativo: true, percentual: 10, valorMinimoPedido: 20, percentualMaximoUsoPedido: 50 },
    saldosCashbackClientes: {
      '11999991111': { saldo: 40, atualizadoEm: '2026-12-28T00:00:00Z' },
    },
    telefoneCliente: '+55 (11) 99999-1111',
    subtotalLiquido: 50,
    usarCashback: true,
  });
  assert.equal(cash.saldoDisponivel, 40);
  assert.equal(cash.maximoUsavel, 25);
  assert.equal(cash.cashbackUsado, 25);
  assert.equal(cash.cashbackGerado, 2.5);

  const cg = avaliarCompreGanhe({
    regras: [
      { id: 'r1', ativo: true, titulo: '5% acima de 50', tipo: 'desconto_progressivo', valorMinimo: 50, descontoPercentual: 5 },
      { id: 'r2', ativo: true, titulo: 'Refri grátis', tipo: 'brinde_acima_valor', valorMinimo: 100, brindeNome: 'Coca Lata' },
    ],
    subtotal: 60,
  });
  assert.equal(cg.descontoProgressivo, 3);
  assert.equal(cg.brindeDesbloqueado, null);
  assert.equal(cg.proximaRegra?.id, 'r2');
  assert.equal(cg.faltamParaProxima, 40);
});

test('disponibilidade por dia/horario, preco especial e pizza meio-a-meio', () => {
  const item: ItemEstoque = {
    codigo: 'p1',
    nome: 'Pizza Calabresa',
    quantidade: 10,
    lote: 'UN',
    validade: '2099-12-31',
    preco_venda: 50,
    diasDisponiveisFood: [1, 2], // Seg, Ter
    horarioInicioFood: '18:00',
    horarioFimFood: '23:00',
    precoPorDiaSemanaFood: { 1: 39.9 },
  };
  const segNoite = new Date('2026-12-28T19:30:00'); // Segunda
  assert.equal(segNoite.getDay(), 1);
  const ok = obterStatusDisponibilidadeItemFood(item, segNoite);
  assert.equal(ok.disponivel, true);
  assert.equal(ok.precoDiaSemana, 39.9);

  const segManha = new Date('2026-12-28T10:00:00');
  assert.equal(obterStatusDisponibilidadeItemFood(item, segManha).disponivel, false);

  const dom = new Date('2026-12-27T20:00:00');
  assert.equal(obterStatusDisponibilidadeItemFood(item, dom).disponivel, false);

  assert.equal(calcularPrecoPizzaMeioAMeio(40, 60, 1, 'maior_valor'), 60);
  assert.equal(calcularPrecoPizzaMeioAMeio(40, 60, 1, 'media'), 50);
  assert.equal(calcularPrecoPizzaMeioAMeio(40, 60, 1.2, 'media'), 60);
});

test('haversine, faixas de taxa por km e round-trip de metadados de observacao', () => {
  const dist = calcularDistanciaKmHaversine(-23.55052, -46.633308, -23.561414, -46.655881);
  assert.ok(dist > 2 && dist < 3.5);

  const faixas = [
    { id: 'f1', ateKm: 2, taxa: 5 },
    { id: 'f2', ateKm: 5, taxa: 9, tempoEstimado: '30-40 min' },
  ];
  const dentro = calcularTaxaPorFaixaKm(3.2, faixas, 7);
  assert.equal(dentro.dentroDoRaio, true);
  assert.equal(dentro.taxa, 9);
  assert.equal(dentro.tempoEstimado, '30-40 min');

  const fora = calcularTaxaPorFaixaKm(8, faixas, 7);
  assert.equal(fora.dentroDoRaio, false);
  assert.equal(fora.taxa, null);

  const obs = montarObservacaoComMetadadosFood({
    observacaoBase: 'Sem cebola',
    cupomCodigo: 'VIP10',
    cupomDescontoValor: 5,
    cashbackUsado: 2.5,
    brindeNome: 'Coca Lata',
    agendadoPara: '29/12 20:30',
  });
  const extraido = extrairMetadadosPedidoFood(obs);
  assert.equal(extraido.cupomCodigo, 'VIP10');
  assert.equal(extraido.brindeNome, 'Coca Lata');
  assert.equal(extraido.agendadoPara, '29/12 20:30');
  assert.equal(extraido.observacaoLimpa, 'Sem cebola');
});

test('CRM, acerto motoboys, QR mesa e horarios por dia da semana', () => {
  const agoraMs = new Date('2026-12-28T20:00:00').getTime();
  const pedidos = [
    criarPedidoStub({ id: 'p1', entregadorNome: 'João', formaPagamento: 'dinheiro', taxaEntrega: 6, valorTotal: 56 }),
    criarPedidoStub({ id: 'p2', entregadorNome: 'João', formaPagamento: 'pix', taxaEntrega: 6, valorTotal: 46 }),
    criarPedidoStub({
      id: 'p3',
      cliente: { nome: 'Carlos', telefone: '11988887777', maior18AnosConfirmado: true },
      timestamp: agoraMs - 20 * 86_400_000,
      entregadorNome: 'Pedro',
      formaPagamento: 'cartao_credito',
      taxaEntrega: 8,
      valorTotal: 80,
    }),
  ];

  const crm = consolidarBaseClientesFood(pedidos, [], agoraMs);
  assert.equal(crm.length, 2);
  assert.equal(crm.find((c) => c.telefone === '11988887777')?.tag, 'Sumido');
  assert.equal(normalizarTelefoneCliente('+5511999991111'), '11999991111');

  const msg = gerarMensagemWhatsappCrm('Oi {nome}, {loja} -> {link}', {
    nome: 'Maria Souza',
    loja: 'Alpha',
    link: 'https://x.com',
  });
  assert.equal(msg, 'Oi Maria, Alpha -> https://x.com');

  const acerto = calcularResumoAcertoMotoboys(
    pedidos,
    [{ id: 'e1', nome: 'João', whatsapp: '1199', diaria: 30, taxaPorEntrega: 5 }],
    '2026-12-28',
    '2026-12-28'
  );
  const joao = acerto.find((a) => a.nome === 'João');
  assert.ok(joao);
  assert.equal(joao.qtdEntregas, 2);
  assert.equal(joao.totalDinheiro, 56);
  assert.equal(joao.valorPagarMotoboy, 40); // 30 diaria + 2 * 5
  assert.equal(joao.valorRepassarCaixa, 16); // 56 - 40

  assert.equal(
    gerarLinkMesaQrCode('https://app.com/', 'alpha-lanches', 7),
    'https://app.com/?loja=alpha-lanches&mesa=7'
  );

  // Horários por dia da semana (segunda fechada e terça com pausa)
  const cfgSemanal: any = {
    ativo: true,
    horariosPorDia: {
      1: { aberto: false, abertura: '18:00', fechamento: '23:00' },
      2: { aberto: true, abertura: '11:00', fechamento: '23:00', pausaInicio: '15:00', pausaFim: '18:00' },
    },
  };
  assert.equal(verificarStatusFuncionamentoDelivery(cfgSemanal, new Date('2026-12-28T19:00:00')).aberta, false);
  assert.equal(verificarStatusFuncionamentoDelivery(cfgSemanal, new Date('2026-12-29T16:00:00')).aberta, false);
  assert.equal(verificarStatusFuncionamentoDelivery(cfgSemanal, new Date('2026-12-29T20:00:00')).aberta, true);
});

test('regressao estatica: backend, paineis modulares, SW v114 e ausencia de Zap', () => {
  const apiCode = fs.readFileSync(path.join(repoRoot, 'api', 'cliente-delivery.js'), 'utf8');
  assert.match(apiCode, /acao === 'avaliar_pedido'/);
  assert.match(apiCode, /acao === 'chamar_garcom'/);
  assert.match(apiCode, /mesaNumero/);
  assert.match(apiCode, /cfgAtual\.cashbackConfig/);
  assert.match(apiCode, /cashbackGeradoTeto/);
  assert.match(apiCode, /currentDocument\.exists=false/);
  assert.match(apiCode, /baseElegivelCashback/);
  assert.match(apiCode, /obterDataHoraBRT/);

  const motoboyApiCode = fs.readFileSync(path.join(repoRoot, 'api', 'motoboy.js'), 'utf8');
  assert.match(motoboyApiCode, /delete clone\.motoboyToken;/);
  assert.match(motoboyApiCode, /autorizadoSessao && typeof pedidoCompleto\?\.pagamentoConfirmado === 'boolean'/);

  const nfceApiCode = fs.readFileSync(path.join(repoRoot, 'api', 'nfce.js'), 'utf8');
  assert.match(nfceApiCode, /usandoTokenFirestore/);

  const focusCode = fs.readFileSync(path.join(srcRoot, 'lib', 'focusNfeService.ts'), 'utf8');
  assert.match(focusCode, /proximoNumeroNfce:\s*cfg\.proximoNumeroNfce \|\| 1/);

  const swCode = fs.readFileSync(path.join(repoRoot, 'public', 'sw.js'), 'utf8');
  assert.match(swCode, /estoque-mobile-pwa-v130/);

  const rulesCode = fs.readFileSync(path.join(repoRoot, 'firestore.rules'), 'utf8');
  assert.match(rulesCode, /'cobrancaPixOnlineId'/);
  assert.match(rulesCode, /'pagamentoConfirmadoEm'/);
  assert.match(rulesCode, /'pagamentoProvedor'/);
  assert.match(rulesCode, /'pagamentoCobrancaId'/);
  assert.match(rulesCode, /'chamadosGarcomFood'/);
  assert.match(rulesCode, /'mesasFoodConfig'/);

  const shellCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  assert.match(shellCode, /FoodCuponsFidelidadePanel/);
  assert.match(shellCode, /FoodEntregadoresPanel/);
  assert.match(shellCode, /FoodClientesAvaliacoesPanel/);
  assert.match(shellCode, /FoodEditarPedidoDeliveryModal/);
  assert.match(shellCode, /Loja Aberta/);
  assert.match(shellCode, /Imprimir Todos QR/);
  assert.match(shellCode, /hidden md:flex flex-wrap items-center gap-1\.5 pt-2\.5/);
  assert.match(shellCode, /QR Mesa/);
  assert.match(shellCode, /Média dos 2 sabores/);
  assert.match(shellCode, /Aberta/);
  assert.match(shellCode, /Pausada/);
  assert.match(shellCode, /ehPedidoMesaQr/);
  assert.match(shellCode, /ehPedidoLocalOuRetirada/);
  assert.match(shellCode, /pedidosAutoCanceladosRef/);
  assert.match(shellCode, /function escapeHtml/);
  assert.match(shellCode, /escapeHtml\(loja\?\.nome/);

  const biCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodGraficosBiPanel.tsx'),
    'utf8'
  );
  assert.match(biCode, /v\.valorTotal \?\? v\.total \?\? 0/);

  const kdsCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodKdsMesasSection.tsx'),
    'utf8'
  );
  assert.match(kdsCode, /ehMesaQr/);
  assert.match(kdsCode, /Servido na Mesa/);
  assert.match(kdsCode, /statusCozinhaItem:\s*novoStatus/);
  assert.match(kdsCode, /possuiPagamentosParciais/);

  const ticketCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodTicketPrintModal.tsx'),
    'utf8'
  );
  assert.match(ticketCode, /ehMesaQr/);
  assert.match(ticketCode, /CONSUMO NO LOCAL — MESA/);
  assert.match(ticketCode, /gerarPayloadPix/);
  assert.match(ticketCode, /descontoPedido/);

  const ingCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodIngredientesPanel.tsx'),
    'utf8'
  );
  assert.match(ingCode, /parseNumeroBr/);
  assert.doesNotMatch(ingCode, /Math\.max\(Number\(ing\.estoqueMinimo \|\| 0\),\s*9\)/);

  const cupomCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodCuponsFidelidadePanel.tsx'),
    'utf8'
  );
  assert.match(cupomCode, /configDelivery\.cashbackConfig\?\.ativo/);

  const loginCode = fs.readFileSync(path.join(srcRoot, 'components', 'TelaLogin.tsx'), 'utf8');
  assert.match(loginCode, /res\?\.ok && res\?\.tema/);

  const temaPanelCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'TemaLoginMasterPanel.tsx'),
    'utf8'
  );
  assert.match(temaPanelCode, /norm\.imagemUrl\.startsWith\('data:'\)/);

  const gestoresCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'GestoresRedePanel.tsx'),
    'utf8'
  );
  assert.match(gestoresCode, /case 'mercado_mercearia':/);

  const entregadoresCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodEntregadoresPanel.tsx'),
    'utf8'
  );
  assert.match(entregadoresCode, /function escapeHtml/);
  assert.match(entregadoresCode, /escapeHtml\(r\.nome\)/);
  assert.match(entregadoresCode, /escapeHtml\(nomeLoja\)/);

  const catCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'FoodCatalogoAdminPanel.tsx'),
    'utf8'
  );
  assert.match(catCode, /abaModalProd/);
  assert.match(catCode, /1\. Produto/);
  assert.match(catCode, /2\. Montagem/);
  assert.match(catCode, /3\. Horários & Tags/);
  assert.match(catCode, /4\. Estoque & Fiscal/);
  assert.match(catCode, /Mín:/);
  assert.match(catCode, /Máx:/);
  assert.match(catCode, /Das:/);
  assert.match(catCode, /Até:/);
  assert.match(catCode, /noValidate/);
  assert.match(catCode, /erroFormProduto/);
  assert.match(catCode, /precoPorDiaSemanaFood\?\.\[agora\.getDay\(\)\]/);

  const customizerCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'FoodCustomizerModal.tsx'),
    'utf8'
  );
  assert.match(customizerCode, /promocoesCategoriaFood\?: Record<string, PromocaoCategoriaFood>/);
  assert.match(customizerCode, /obterPrecoSaborEfetivo/);
  assert.match(customizerCode, /lg:max-w-4xl/);
  assert.match(customizerCode, /lg:grid-cols-12/);
  assert.match(customizerCode, /resumoSelecaoDesktop/);

  const modalCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'CardapioClienteDeliveryModal.tsx'),
    'utf8'
  );
  assert.match(modalCode, /tipoPedido === 'delivery' && subtotalCarrinho < \(configDelivery\.valorMinimoPedido \|\| 0\)/);
  assert.match(modalCode, /setCupomAplicado\(null\);\s*setCupomInput\(''\);\s*setErroCupom\(null\);\s*setUsarCashback\(false\);\s*setModoAgendamento\('agora'\);/);
  assert.match(modalCode, /promocoesCategoriaFood=\{configDelivery\?\.promocoesCategoriaFood\}/);
  assert.match(modalCode, /NOVO PEDIDO NA MESA #/);

  const cardapioCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodCardapioClienteView.tsx'),
    'utf8'
  );
  assert.match(cardapioCode, /Tem cupom de desconto\? Clique para aplicar/);
  assert.match(cardapioCode, /Comida excelente/);
  assert.match(cardapioCode, /precoCategoriaDesc/);
  assert.match(cardapioCode, /configDelivery\?\.avaliacoesDeliveryFood\?\.find/);

  const arquivosChecar = [
    path.join(srcRoot, 'utils', 'foodPromocoesAvancadasUtils.ts'),
    path.join(srcRoot, 'components', 'FoodCatalogoAdminPanel.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodCuponsFidelidadePanel.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodEntregadoresPanel.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodClientesAvaliacoesPanel.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodEditarPedidoDeliveryModal.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodCardapioClienteView.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodWorkspaceShell.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodKdsMesasSection.tsx'),
    path.join(srcRoot, 'components', 'food', 'FoodTicketPrintModal.tsx'),
    path.join(srcRoot, 'components', 'FoodCustomizerModal.tsx'),
  ];
  for (const arq of arquivosChecar) {
    const content = fs.readFileSync(arq, 'utf8');
    assert.doesNotMatch(content, /⚡/);
    assert.doesNotMatch(content, /<Zap\b/);
  }
});
