import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTOES_CONFIGURAVEIS_PDV,
  IDS_BOTOES_CONFIGURAVEIS_PDV,
  sanitizarBotoesOcultosPdv,
  resolverBotoesOcultosPdv,
  botaoPdvVisivel,
  exibirAtalhoNaLateralPdv,
  alternarBotaoOcultoPdv,
} from '../src/lib/definicoesPdvUtils';

test('BOTOES_CONFIGURAVEIS_PDV inclui todos os botões configuráveis e nunca inclui o menu 3 traços', () => {
  assert.equal(BOTOES_CONFIGURAVEIS_PDV.length, 9);
  assert.equal((IDS_BOTOES_CONFIGURAVEIS_PDV as readonly string[]).includes('menu'), false);
  assert.deepEqual(IDS_BOTOES_CONFIGURAVEIS_PDV, [
    'com_codigo',
    'balcao',
    'notificacoes',
    'carrinho',
    'delivery',
    'painel_lateral',
    'camera',
    'filtros_tipo',
    'trocar_sair',
  ]);
});

test('sanitizarBotoesOcultosPdv filtra IDs inválidos, remove duplicatas e bloqueia tentativa de ocultar menu', () => {
  assert.deepEqual(
    sanitizarBotoesOcultosPdv(['balcao', 'menu', 'camera', 'balcao', 'inexistente', 123, '']),
    ['balcao', 'camera']
  );
  assert.deepEqual(sanitizarBotoesOcultosPdv(null), []);
  assert.deepEqual(sanitizarBotoesOcultosPdv('balcao'), []);
});

test('resolverBotoesOcultosPdv prioriza Supermercado e usa ConfiguracaoDelivery como espelho', () => {
  assert.deepEqual(
    resolverBotoesOcultosPdv(
      { botoesOcultosPdv: ['com_codigo', 'balcao'] },
      { botoesOcultosPdv: ['camera'] }
    ),
    ['com_codigo', 'balcao']
  );

  assert.deepEqual(
    resolverBotoesOcultosPdv(null, { botoesOcultosPdv: ['delivery', 'painel_lateral'] }),
    ['delivery', 'painel_lateral']
  );

  assert.deepEqual(resolverBotoesOcultosPdv({}, {}), []);
});

test('botaoPdvVisivel mantém menu 3 traços sempre visível mesmo se adulterado', () => {
  const ocultosForcados = ['menu', 'balcao', 'filtros_tipo'];
  assert.equal(botaoPdvVisivel('menu', ocultosForcados), true);
  assert.equal(botaoPdvVisivel('balcao', ocultosForcados), false);
  assert.equal(botaoPdvVisivel('filtros_tipo', ocultosForcados), false);
  assert.equal(botaoPdvVisivel('carrinho', ocultosForcados), true);
});

test('alternarBotaoOcultoPdv adiciona e remove botões ocultos preservando lista limpa', () => {
  const aposOcultar = alternarBotaoOcultoPdv(['com_codigo'], 'balcao');
  assert.deepEqual(aposOcultar, ['com_codigo', 'balcao']);

  const aposMostrar = alternarBotaoOcultoPdv(aposOcultar, 'com_codigo');
  assert.deepEqual(aposMostrar, ['balcao']);
});

test('exibirAtalhoNaLateralPdv exibe atalho na lateral somente quando o botão está oculto no PDV', () => {
  assert.equal(exibirAtalhoNaLateralPdv('carrinho', []), false);
  assert.equal(exibirAtalhoNaLateralPdv('painel_lateral', ['balcao']), false);
  assert.equal(exibirAtalhoNaLateralPdv('carrinho', ['carrinho', 'camera']), true);
  assert.equal(exibirAtalhoNaLateralPdv('camera', ['carrinho', 'camera']), true);
  assert.equal(exibirAtalhoNaLateralPdv('notificacoes', ['notificacoes']), true);
});
