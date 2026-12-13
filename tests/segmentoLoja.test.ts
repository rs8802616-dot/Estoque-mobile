import test from 'node:test';
import assert from 'node:assert/strict';
import type { ItemEstoque, PermissoesLoja } from '../src/types';
import {
  obterSegmentoLoja,
  ehLojaSegmentoUtilidadesLar,
  lojaUsaCadastroLivreSemEan,
  calcularDigitoVerificadorEan13,
  gerarEan13InternoUnicoParaLoja,
  ehCodigoGeradoInternoLoja,
  inferirPrefixoPorCategoriaLar,
  alternarTermoVariacaoDetalhe,
} from '../src/utils/segmentoLojaUtils';
import { podeEditarFotoProdutoNoCadastro } from '../src/utils/permissaoFotoProdutoUtils';
import { validarChecksumEAN13 } from '../src/lib/barcodeScanner';
import { processarCodigoBarraBalanca } from '../src/lib/balancaUtils';

function criarPermissoesMock(parcial: Partial<PermissoesLoja> = {}): PermissoesLoja {
  return {
    caixa: true,
    gestao_caixa: true,
    estoque: true,
    usuarios: true,
    relatorios: true,
    estorno: true,
    graficos: true,
    devedores: true,
    inteligencia_estoque: true,
    ocr_ia: true,
    etiquetas: true,
    balanca: true,
    alertas: true,
    alertas_whatsapp: true,
    baixa_estoque: true,
    exportar_dados: true,
    catalogo_global: true,
    reimprimir_cupom: true,
    manual_ajuda: true,
    ...parcial,
  };
}

function criarItemMock(parcial: Partial<ItemEstoque> = {}): ItemEstoque {
  return {
    firestoreDocId: parcial.firestoreDocId ?? 'item_1',
    codigo: parcial.codigo ?? 'COP-01',
    codigo_barras: parcial.codigo_barras ?? parcial.codigo ?? 'COP-01',
    nome: parcial.nome ?? 'Copo Vidro 300ml',
    quantidade: parcial.quantidade ?? 12,
    preco_custo: parcial.preco_custo ?? 4.5,
    preco_venda: parcial.preco_venda ?? 9.9,
    validade: parcial.validade ?? '',
    lote: parcial.lote ?? '',
    categoria: parcial.categoria ?? '🥛 Copos, Taças, Canecas & Jarras',
    ...parcial,
  };
}

test('obterSegmentoLoja e ehLojaSegmentoUtilidadesLar mantêm adega_bebidas como padrão retrocompatível', () => {
  assert.equal(obterSegmentoLoja(undefined), 'adega_bebidas');
  assert.equal(obterSegmentoLoja(null), 'adega_bebidas');
  assert.equal(obterSegmentoLoja({}), 'adega_bebidas');
  assert.equal(ehLojaSegmentoUtilidadesLar({}), false);

  assert.equal(obterSegmentoLoja({ segmentoLoja: 'utilidades_lar' }), 'utilidades_lar');
  assert.equal(ehLojaSegmentoUtilidadesLar({ segmentoLoja: 'utilidades_lar' }), true);
  assert.equal(obterSegmentoLoja({ segmentoLoja: 'mercado_mercearia' }), 'mercado_mercearia');
});

test('lojaUsaCadastroLivreSemEan respeita segmento utilidades_lar e override explícito em permissoesLoja', () => {
  // Padrão adega: cadastro tradicional com foco em EAN
  assert.equal(lojaUsaCadastroLivreSemEan({}), false);
  assert.equal(lojaUsaCadastroLivreSemEan({ segmentoLoja: 'adega_bebidas' }), false);

  // Segmento utilidades_lar: ativa automaticamente quando flag não foi desligada
  assert.equal(lojaUsaCadastroLivreSemEan({ segmentoLoja: 'utilidades_lar' }), true);

  // Override explícito para ativar em uma adega ou mercado
  assert.equal(
    lojaUsaCadastroLivreSemEan({
      segmentoLoja: 'adega_bebidas',
      permissoesLoja: criarPermissoesMock({ cadastro_livre_sem_codigo_barras: true }),
    }),
    true
  );

  // Override explícito para desativar mesmo em loja utilidades_lar
  assert.equal(
    lojaUsaCadastroLivreSemEan({
      segmentoLoja: 'utilidades_lar',
      permissoesLoja: criarPermissoesMock({ cadastro_livre_sem_codigo_barras: false }),
    }),
    false
  );
});

test('gerarEan13InternoUnicoParaLoja gera EAN-13 válido 040..., sem conflitar com balança e incrementando sequência', () => {
  const ean1 = gerarEan13InternoUnicoParaLoja([], 'loja_casa_lar_01');
  assert.match(ean1, /^040\d{10}$/);
  assert.equal(validarChecksumEAN13(ean1), true);
  assert.equal(
    Number(ean1[12]),
    calcularDigitoVerificadorEan13(ean1.slice(0, 12))
  );

  const estoque1 = [criarItemMock({ firestoreDocId: '1', codigo: ean1, codigo_barras: ean1 })];
  // Não deve ser interpretado como etiqueta pesável de balança (que começa com '2')
  assert.deepEqual(processarCodigoBarraBalanca(ean1, estoque1), { isBalanca: false });

  // Próximo código na mesma loja incrementa sem colidir
  const ean2 = gerarEan13InternoUnicoParaLoja(estoque1, 'loja_casa_lar_01');
  assert.notEqual(ean2, ean1);
  assert.equal(ean2.slice(0, 7), ean1.slice(0, 7));
  assert.equal(ean2.slice(7, 12), '00002');
  assert.equal(validarChecksumEAN13(ean2), true);

  // Outra loja gera prefixo de 4 dígitos distinto para isolamento
  const eanOutraLoja = gerarEan13InternoUnicoParaLoja([], 'loja_utilidades_centro_99');
  assert.match(eanOutraLoja, /^040\d{10}$/);
  assert.notEqual(eanOutraLoja.slice(0, 7), ean1.slice(0, 7));
  assert.equal(validarChecksumEAN13(eanOutraLoja), true);
});

test('ehCodigoGeradoInternoLoja isola SKUs curtos e EANs internos 040... sem bloquear EANs industriais', () => {
  assert.equal(ehCodigoGeradoInternoLoja(''), true);
  assert.equal(ehCodigoGeradoInternoLoja('COP-01'), true);
  assert.equal(ehCodigoGeradoInternoLoja('LAR-125'), true);
  assert.equal(ehCodigoGeradoInternoLoja('0401234000018'), true);

  // EAN-13, UPC-A e EAN-8 industriais de fábrica NÃO são códigos gerados internos
  assert.equal(ehCodigoGeradoInternoLoja('7891000379585'), false);
  assert.equal(ehCodigoGeradoInternoLoja('070847033301'), false);
  assert.equal(ehCodigoGeradoInternoLoja('78912343'), false);
});

test('inferirPrefixoPorCategoriaLar e alternarTermoVariacaoDetalhe facilitam cadastro de utilidades do lar', () => {
  assert.equal(inferirPrefixoPorCategoriaLar('🍽️ Louças, Pratos & Travessas'), 'LOU');
  assert.equal(inferirPrefixoPorCategoriaLar('🥛 Copos, Taças, Canecas & Jarras'), 'COP');
  assert.equal(inferirPrefixoPorCategoriaLar('🍴 Talheres & Utensílios de Cozinha'), 'TAL');
  assert.equal(inferirPrefixoPorCategoriaLar('🍳 Panelas, Formas & Assadeiras'), 'PAN');
  assert.equal(inferirPrefixoPorCategoriaLar('Categoria Personalizada'), 'LAR');

  let variacao = '';
  variacao = alternarTermoVariacaoDetalhe(variacao, 'Inox');
  assert.equal(variacao, 'Inox');
  variacao = alternarTermoVariacaoDetalhe(variacao, 'Jogo 6 pçs');
  assert.equal(variacao, 'Inox • Jogo 6 pçs');
  // Clicar novamente remove o chip sem deixar separadores órfãos
  variacao = alternarTermoVariacaoDetalhe(variacao, 'inox');
  assert.equal(variacao, 'Jogo 6 pçs');
});

test('podeEditarFotoProdutoNoCadastro permite foto própria em SKUs e EANs internos 040... mesmo sem permissão de EAN global', () => {
  const lojaSemPermissaoEan = {
    permissoesLoja: criarPermissoesMock({ editar_foto_produto_codigo_barras: false }),
  };

  // EAN industrial já existente continua bloqueado quando o Dono do App desabilitou edição de foto EAN
  const bloqueadoEanIndustrial = podeEditarFotoProdutoNoCadastro({
    perfilAtivo: 'admin_loja',
    modoCadastroItem: 'estoque',
    tipoProdutoCadastro: 'padrao',
    lojaAtual: lojaSemPermissaoEan,
    existeNoCatalogoGlobal: true,
    existeNoEstoqueLoja: true,
    codigoProduto: '7891000379585',
  });
  assert.equal(bloqueadoEanIndustrial.podeEditar, false);

  // SKU curto (ex.: COP-01) sempre permite foto da própria loja
  const liberadoSku = podeEditarFotoProdutoNoCadastro({
    perfilAtivo: 'admin_loja',
    modoCadastroItem: 'estoque',
    tipoProdutoCadastro: 'padrao',
    lojaAtual: lojaSemPermissaoEan,
    existeNoCatalogoGlobal: false,
    existeNoEstoqueLoja: true,
    codigoProduto: 'COP-01',
  });
  assert.equal(liberadoSku.podeEditar, true);

  // EAN-13 interno 040... gerado para etiqueta da loja também permite foto própria
  const eanInterno = gerarEan13InternoUnicoParaLoja([], 'loja_casa_lar');
  const liberadoEanInterno = podeEditarFotoProdutoNoCadastro({
    perfilAtivo: 'admin_loja',
    modoCadastroItem: 'estoque',
    tipoProdutoCadastro: 'padrao',
    lojaAtual: lojaSemPermissaoEan,
    existeNoCatalogoGlobal: false,
    existeNoEstoqueLoja: true,
    codigoProduto: eanInterno,
  });
  assert.equal(liberadoEanInterno.podeEditar, true);
});
