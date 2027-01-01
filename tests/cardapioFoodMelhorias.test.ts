import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isPromocaoFoodAgendada,
  isPromocaoFoodAtiva,
} from '../src/components/FoodCatalogoAdminPanel';
import {
  calcularRankingMaisPedidosReais,
  mesmoRankingMaisPedidos,
  obterTop3MaisPedidosCardapio,
} from '../src/utils/maisPedidosUtils';
import {
  ehProdutoBebidaFood,
  itemComandaVaiParaCozinha,
  produtoVaiParaCozinha,
} from '../src/utils/foodCozinhaUtils';
import type { ItemComanda, ItemEstoque, PedidoDelivery, Venda } from '../src/types';

function makeItem(codigo: string, nome: string, extra: Partial<ItemEstoque> = {}): ItemEstoque {
  return {
    codigo,
    nome,
    quantidade: 10,
    lote: 'UNICO',
    validade: '2099-12-31',
    preco_venda: 30,
    ...extra,
  };
}

test('isPromocaoFoodAtiva e isPromocaoFoodAgendada respeitam janela inicio e fim', () => {
  const agora = new Date('2026-12-26T18:00:00.000Z').getTime();
  const base = makeItem('LAN-01', 'Burger', {
    emPromocaoFood: true,
    precoPromocionalFood: 22.9,
  });

  // Inicio no futuro -> agendada, ainda nao ativa
  const agendada = {
    ...base,
    promocaoFoodInicio: '2026-12-26T20:00:00.000Z',
    promocaoFoodAte: '2026-12-27T02:00:00.000Z',
  };
  assert.equal(isPromocaoFoodAtiva(agendada, agora), false);
  assert.equal(isPromocaoFoodAgendada(agendada, agora), true);

  // Dentro da janela -> ativa, nao agendada
  const ativa = {
    ...base,
    promocaoFoodInicio: '2026-12-26T17:00:00.000Z',
    promocaoFoodAte: '2026-12-26T22:00:00.000Z',
  };
  assert.equal(isPromocaoFoodAtiva(ativa, agora), true);
  assert.equal(isPromocaoFoodAgendada(ativa, agora), false);

  // Apos o fim -> nem ativa nem agendada
  const expirada = {
    ...base,
    promocaoFoodInicio: '2026-12-26T10:00:00.000Z',
    promocaoFoodAte: '2026-12-26T17:59:59.000Z',
  };
  assert.equal(isPromocaoFoodAtiva(expirada, agora), false);
  assert.equal(isPromocaoFoodAgendada(expirada, agora), false);
});

test('calcularRankingMaisPedidosReais soma vendas e delivery sem duplicar nem contar cancelados/estornados', () => {
  const vendas: Venda[] = [
    {
      id: 'ven_ped_1',
      lojaId: 'loja_1',
      pedidoDeliveryId: 'ped_1',
      data: '2026-12-26',
      hora: '18:00',
      timestamp: 1,
      operadorId: 'op_1',
      formaPagamento: 'pix',
      status: 'concluida',
      valorTotal: 60,
      itens: [
        { codigo: 'LAN-01', nome: 'Burger Duplo (Bacon)', quantidade: 2, preco_unitario: 30, subtotal: 60 },
      ],
    },
    {
      id: 'ven_estornada',
      lojaId: 'loja_1',
      status: 'estornada',
      data: '2026-12-26',
      hora: '18:10',
      timestamp: 2,
      operadorId: 'op_1',
      formaPagamento: 'pix',
      valorTotal: 90,
      itens: [
        { codigo: 'PIZ-01', nome: 'Pizza Calabresa', quantidade: 3, preco_unitario: 30, subtotal: 90 },
      ],
    },
  ];

  const pedidosDelivery: PedidoDelivery[] = [
    {
      id: 'ped_1', // ja contado em ven_ped_1!
      numeroPedido: 1,
      lojaId: 'loja_1',
      data: '2026-12-26',
      hora: '18:00',
      timestamp: 1,
      cliente: { nome: 'A', telefone: '11999999999', maior18AnosConfirmado: true },
      enderecoEntrega: { logradouro: 'R', numero: '1', bairro: 'Centro', cidade: 'SP' },
      subtotal: 60,
      taxaEntrega: 0,
      valorTotal: 60,
      formaPagamento: 'pix',
      status: 'entregue',
      codigoEntregaPin: '123456',
      itens: [
        { codigo: 'LAN-01', nome: 'Burger Duplo', quantidade: 2, preco_unitario: 30, preco_custo: 10, subtotal: 60 },
      ],
    },
    {
      id: 'ped_2',
      numeroPedido: 2,
      lojaId: 'loja_1',
      data: '2026-12-26',
      hora: '18:20',
      timestamp: 2,
      cliente: { nome: 'B', telefone: '11988888888', maior18AnosConfirmado: true },
      enderecoEntrega: { logradouro: 'R', numero: '2', bairro: 'Centro', cidade: 'SP' },
      subtotal: 50,
      taxaEntrega: 5,
      valorTotal: 55,
      formaPagamento: 'pix',
      status: 'em_separacao',
      codigoEntregaPin: '234567',
      itens: [
        { codigo: 'ACA-01', nome: 'Acai 500ml', quantidade: 1, preco_unitario: 20, preco_custo: 8, subtotal: 20 },
        { codigo: 'LAN-01', nome: 'Burger Duplo', quantidade: 1, preco_unitario: 30, preco_custo: 10, subtotal: 30 },
      ],
    },
    {
      id: 'ped_cancelado',
      numeroPedido: 3,
      lojaId: 'loja_1',
      data: '2026-12-26',
      hora: '18:25',
      timestamp: 3,
      cliente: { nome: 'C', telefone: '11977777777', maior18AnosConfirmado: true },
      enderecoEntrega: { logradouro: 'R', numero: '3', bairro: 'Centro', cidade: 'SP' },
      subtotal: 100,
      taxaEntrega: 0,
      valorTotal: 100,
      formaPagamento: 'pix',
      status: 'cancelado',
      codigoEntregaPin: '345678',
      itens: [
        { codigo: 'PIZ-01', nome: 'Pizza Calabresa', quantidade: 5, preco_unitario: 20, preco_custo: 8, subtotal: 100 },
      ],
    },
  ];

  const rank = calcularRankingMaisPedidosReais({ vendas, pedidosDelivery });
  assert.equal(rank.length, 2);
  assert.deepEqual(rank[0], { codigo: 'LAN-01', nome: 'Burger Duplo', quantidade: 3 });
  assert.deepEqual(rank[1], { codigo: 'ACA-01', nome: 'Acai 500ml', quantidade: 1 });
  assert.equal(mesmoRankingMaisPedidos(rank, [...rank]), true);
  assert.equal(mesmoRankingMaisPedidos(rank, [rank[0]]), false);
});

test('obterTop3MaisPedidosCardapio nunca retorna fakes sem pedidos reais', () => {
  const estoque = [
    makeItem('LAN-01', 'Burger', { destaqueFood: true }),
    makeItem('PIZ-01', 'Pizza', { emPromocaoFood: true, precoPromocionalFood: 20 }),
    makeItem('ACA-01', 'Acai'),
    makeItem('BEB-01', 'Refri'),
  ];

  assert.deepEqual(
    obterTop3MaisPedidosCardapio({ estoqueAtivo: estoque, rankingSalvo: [], pedidosExistentes: [] }),
    []
  );

  const top = obterTop3MaisPedidosCardapio({
    estoqueAtivo: estoque,
    rankingSalvo: [
      { codigo: 'ACA-01', nome: 'Acai', quantidade: 5 },
      { codigo: 'BEB-01', nome: 'Refri', quantidade: 2 },
    ],
    pedidosExistentes: [],
  });
  assert.equal(top.length, 2);
  assert.equal(top[0].produto.codigo, 'ACA-01');
  assert.equal(top[0].totalPedidos, 5);
  assert.equal(top[1].produto.codigo, 'BEB-01');
  assert.equal(top[1].totalPedidos, 2);
});

test('regressao estatica: bairro em branco, sem mensagem persistente e sem pill duplicada de promocoes', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const modalCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'CardapioClienteDeliveryModal.tsx'),
    'utf8'
  );
  const viewCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'food', 'FoodCardapioClienteView.tsx'),
    'utf8'
  );

  assert.doesNotMatch(modalCode, /const primeiroBairro = listaBairros\[0\]/);
  assert.match(modalCode, /<option value="">Selecione seu bairro\.\.\.<\/option>/);
  assert.match(viewCode, /<option value="">Selecione seu bairro\.\.\.<\/option>/);
  assert.doesNotMatch(modalCode, /localStorage\.getItem\('delivery_cliente_nome'\)/);
  assert.doesNotMatch(modalCode, /localStorage\.getItem\('delivery_bairro_selecionado'\)/);
  assert.doesNotMatch(viewCode, /Seus dados de entrega já estão salvos/);
  assert.doesNotMatch(viewCode, /list\.push\(\{\s*chave:\s*'promocoes'/);
  assert.doesNotMatch(viewCode, /setCategoriaSelecionada\('todas'\)/);
  assert.doesNotMatch(viewCode, /🏠 Início/);
  assert.match(
    modalCode,
    /categoriaSelecionada === 'todos' \|\| categoriaSelecionada === 'todas'/
  );
  assert.match(viewCode, /h-full max-h-full rounded-none border-0 sm:h-auto/);

  const arquivosSemZeDelivery = [
    path.join(repoRoot, 'src', 'components', 'CentralRelatoriosModal.tsx'),
    path.join(repoRoot, 'src', 'App.tsx'),
    path.join(repoRoot, 'src', 'components', 'CardapioClienteDeliveryModal.tsx'),
    path.join(repoRoot, 'src', 'components', 'food', 'FoodCardapioClienteView.tsx'),
    path.join(repoRoot, 'src', 'lib', 'catalogoZeDeliveryMix.ts'),
    path.join(repoRoot, 'src', 'utils', 'segmentoLojaUtils.ts'),
    path.join(repoRoot, 'api', 'cliente-delivery.js'),
    path.join(repoRoot, 'src', 'types.ts'),
  ];
  for (const arq of arquivosSemZeDelivery) {
    const texto = fs.readFileSync(arq, 'utf8');
    assert.doesNotMatch(
      texto,
      /Z[eé]\s+Delivery/i,
      `${path.basename(arq)} ainda menciona Ze Delivery`
    );
  }
});

test('regressao melhorias UI: sem raios, sem botao de exemplo, checkout aberto, mapa interativo e paleta completa', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const srcRoot = path.join(repoRoot, 'src');

  const listarArquivos = (dir: string): string[] => {
    const saida: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) saida.push(...listarArquivos(full));
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) saida.push(full);
    }
    return saida;
  };

  for (const arq of listarArquivos(srcRoot)) {
    const texto = fs.readFileSync(arq, 'utf8');
    assert.doesNotMatch(texto, /⚡/, `${path.relative(repoRoot, arq)} ainda contem emoji de raio`);
    assert.doesNotMatch(texto, /<Zap\b/, `${path.relative(repoRoot, arq)} ainda usa icone <Zap>`);
  }

  const catalogoAdmin = fs.readFileSync(
    path.join(srcRoot, 'components', 'FoodCatalogoAdminPanel.tsx'),
    'utf8'
  );
  assert.doesNotMatch(catalogoAdmin, /Carregar Cardápio \+ Rotas/);
  assert.doesNotMatch(catalogoAdmin, /onImportarCardapioCompleto/);

  const cardapioView = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodCardapioClienteView.tsx'),
    'utf8'
  );
  assert.match(cardapioView, /useState\(true\)/);
  assert.match(cardapioView, /const \[mostrarItensCheckout, setMostrarItensCheckout\] = useState\(true\)/);
  assert.match(cardapioView, /Abrir no Google Maps \/ Rotas/);
  assert.match(cardapioView, /<MapaPinVisual/);

  const mapaPin = fs.readFileSync(
    path.join(srcRoot, 'components', 'MapaPinVisual.tsx'),
    'utf8'
  );
  assert.match(mapaPin, /interativo\?:\s*boolean/);
  assert.match(mapaPin, /onSelecionarPosicao\?:\s*\(latitude:\s*number,\s*longitude:\s*number\)\s*=>\s*void/);

  const shell = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  assert.match(shell, /<MapaPinVisual/);
  assert.match(shell, /interativo/);
  assert.match(shell, /Paleta Livre \(Cor do Topo\)/);
  assert.match(shell, /Paleta Livre \(Cor do Banner\)/);
  assert.match(shell, /totalModulosPermitidos <= 1/);
  assert.doesNotMatch(shell, /PRODUTOS_EXEMPLO_ALPHALANCHES/);

  const mesasSection = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodKdsMesasSection.tsx'),
    'utf8'
  );
  assert.match(mesasSection, /hidden sm:block sticky top-\[56px\]/);
  assert.match(mesasSection, /overflow-x-auto flex-nowrap sm:flex-wrap/);
  assert.match(mesasSection, /hidden sm:block px-2 py-1\.5 rounded-lg/);
});

test('regressao garcom: liberar mesa errada e alertas em tempo real com som e vibracao', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const srcRoot = path.join(repoRoot, 'src');

  const audioCode = fs.readFileSync(path.join(srcRoot, 'utils', 'foodAudio.ts'), 'utf8');
  assert.match(audioCode, /export function desbloquearAudioFood/);
  assert.match(audioCode, /export function playWaiterReadyBell/);
  assert.match(audioCode, /export function vibrarCelularGarcom/);
  assert.match(audioCode, /navigator\.vibrate/);

  const mesasCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodKdsMesasSection.tsx'),
    'utf8'
  );
  assert.match(mesasCode, /onCancelarComanda\?:\s*\(comandaId:\s*string\)\s*=>\s*void/);
  assert.match(mesasCode, /mesaFocoExterna\?:\s*\{\s*num:\s*number;\s*seq:\s*number\s*\}\s*\|\s*null/);
  assert.match(mesasCode, /Liberar Mesa/);
  assert.match(mesasCode, /Sim, Liberar Mesa/);

  const shellCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  assert.match(shellCode, /const podeVerAlertasLoja =/);
  assert.match(shellCode, /!podeVerAlertasLoja \?/);
  assert.match(shellCode, /setModalAlertasGarcomAberto\(true\)/);
  assert.match(shellCode, /playWaiterReadyBell\(\)/);
  assert.match(shellCode, /vibrarCelularGarcom\(\)/);
  assert.match(shellCode, /c\.statusCozinha === 'pronto' && comandaTemItensParaCozinha\(c, estoque\)/);
  assert.match(shellCode, /Pedidos Prontos para Servir/);

  const appCode = fs.readFileSync(path.join(srcRoot, 'App.tsx'), 'utf8');
  assert.match(appCode, /onCancelarComanda=\{handleCancelarComandaLocal\}/);
  assert.match(appCode, /visivel=\{modalNotificacoesVisivel && podeVerAlertasLojaApp\}/);
});

test('roteamento cozinha vs bar, obs por item, edicao de cliente/item, busca EAN e bloqueio de alertas do garcom', () => {
  const cocaLegada = makeItem('BEB-01', 'Coca-Cola 2L', {
    categoria: 'Bebidas',
    tipoCadastro: 'interno',
    estoqueIlimitado: false,
  });
  const guaranaLegado = makeItem('BEB-05', 'Guaraná 600ml', {
    categoria: 'Bebidas',
    tipoCadastro: 'interno',
    estoqueIlimitado: false,
  });
  const burger = makeItem('LAN-01', 'X-Burger Artesanal', {
    categoria: 'Hambúrgueres & Lanches',
    tipoCadastro: 'interno',
    estoqueIlimitado: true,
  });
  const pizza = makeItem('PIZ-01', 'Pizza Calabresa', {
    categoria: 'Pizzas',
    tipoCadastro: 'interno',
    isCustomizavel: true,
  });
  const sucoPolpa = makeItem('BEB-06', 'Suco Polpa de Morango', {
    categoria: 'Bebidas',
    tipoCadastro: 'interno',
    estoqueIlimitado: false,
  });

  assert.equal(ehProdutoBebidaFood(cocaLegada), true);
  assert.equal(produtoVaiParaCozinha(cocaLegada), false);
  assert.equal(produtoVaiParaCozinha(guaranaLegado), false);
  assert.equal(produtoVaiParaCozinha(burger), true);
  assert.equal(produtoVaiParaCozinha(pizza), true);
  assert.equal(produtoVaiParaCozinha(sucoPolpa), true);
  assert.equal(produtoVaiParaCozinha({ ...cocaLegada, enviarParaCozinha: true }), true);
  assert.equal(produtoVaiParaCozinha({ ...burger, enviarParaCozinha: false }), false);

  const itemCoca: ItemComanda = {
    id: 'it_1',
    codigo: 'BEB-01',
    nome: 'Coca-Cola 2L',
    quantidade: 1,
    preco_unitario: 14,
    subtotal: 14,
    tipoCadastro: 'interno',
    adicionadoEm: '20:00',
  };
  assert.equal(itemComandaVaiParaCozinha(itemCoca, [cocaLegada]), false);
  assert.equal(itemComandaVaiParaCozinha({ ...itemCoca, vaiParaCozinha: true }, [cocaLegada]), true);

  const repoRoot = path.resolve(import.meta.dirname, '..');
  const srcRoot = path.join(repoRoot, 'src');

  const mesasCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodKdsMesasSection.tsx'),
    'utf8'
  );
  assert.match(mesasCode, /QUICK_OBS_BEBIDA/);
  assert.match(mesasCode, /QUICK_OBS_COZINHA/);
  assert.match(mesasCode, /LANÇAR NA MESA/);
  assert.match(mesasCode, /Editar Item da Comanda/);
  assert.match(mesasCode, /Liberar Mesa Agora/);
  assert.match(mesasCode, /editandoNomeClienteMesa/);

  const catalogoCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'FoodCatalogoAdminPanel.tsx'),
    'utf8'
  );
  assert.match(catalogoCode, /buscarProdutoPorCodigoBarrasApi/);
  assert.match(catalogoCode, /consultarProdutoBomJawaKitPorCodigo/);
  assert.match(catalogoCode, /materializarFotoProdutoParaBanco/);
  assert.match(catalogoCode, /enviarParaCozinha:\s*imprimeCozinha/);

  const shellCode = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  assert.match(shellCode, /isGarcomApenas/);
  assert.match(shellCode, /comandaTemItensParaCozinha/);

  const appCode = fs.readFileSync(path.join(srcRoot, 'App.tsx'), 'utf8');
  assert.match(appCode, /isGarcomOuCozinhaApp/);

  const swCode = fs.readFileSync(path.join(repoRoot, 'public', 'sw.js'), 'utf8');
  assert.match(swCode, /estoque-mobile-pwa-v138/);

  const cardapioView = fs.readFileSync(
    path.join(srcRoot, 'components', 'food', 'FoodCardapioClienteView.tsx'),
    'utf8'
  );
  assert.doesNotMatch(cardapioView, /heroOffers\[0\]\?\.imagemUrl/);
  assert.doesNotMatch(cardapioView, /Loja Fechada no momento:/);
  assert.match(cardapioView, /capaImgErro/);
  assert.match(cardapioView, /corBannerPromoEfetiva/);
  assert.match(cardapioView, /mostrarImagemCapa/);
  assert.match(cardapioView, /tipoCapaCardapio !== 'cor'/);

  assert.match(shellCode, /aplicarCorCapaImediata/);
  assert.match(shellCode, /aplicarCorBannerImediata/);
  assert.match(shellCode, /Cor do Banner de Promoções/);
  assert.match(shellCode, /Foto \/ Imagem/);
});

test('regressao checkout food, remocao Mais Modulos e NFC-e integrada', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const shellCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');

  // Botao Mais Modulos removido da faixa Admin
  assert.doesNotMatch(shellCode, /Mais Módulos \(Menu\)/);

  // NFC-e integrada em Mesas, Delivery e Balcao
  assert.match(shellCode, /Emitir NFC-e ao fechar mesa/);
  assert.match(shellCode, /Emitir NFC-e ao concluir entrega/);
  assert.match(shellCode, /Emitir NFC-e ao finalizar/);
  assert.match(shellCode, /emitirNfce:\s*fiscalHabilitado && emitirNfceCaixa/);
  assert.match(shellCode, /nfcePreferenciasDeliveryRef/);
  assert.match(appCode, /onConcluirPedidoDeliveryCaixa=\{\(ped, opcoesFiscais\)/);
  assert.match(appCode, /deveEmitirNfce/);

  // Checkout redesenhado (cabecalho escuro, icones pagamento, divisao contextual)
  assert.match(shellCode, /<PixIcon className="w-4 h-4 shrink-0" \/>/);
  assert.match(shellCode, /const mostrarBlocoParcial = modoDivisao !== 'integral' \|\| pagamentosCmd\.length > 0/);
  assert.match(shellCode, /Fechar Mesa • \{formatarBRL\(valorBotaoFechar\)\}/);
});
