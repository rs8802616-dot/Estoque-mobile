import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarTextoBusca,
  correspondeBusca,
  normalizarChaveCategoria,
  formatarRotuloCategoria,
  agruparCategoriasUnicas,
  categoriaCorresponde,
} from '../src/utils/buscaUtils';

test('normalizarTextoBusca remove acentos, cedilha e normaliza espaços', () => {
  assert.equal(normalizarTextoBusca('  Açúcar   Cristal União  '), 'acucar cristal uniao');
  assert.equal(normalizarTextoBusca('Café Pilão ÁGUA'), 'cafe pilao agua');
});

test('correspondeBusca encontra produtos mesmo sem acento e com palavras fora de ordem', () => {
  assert.equal(correspondeBusca('acucar', 'Açúcar Refinado União 1kg'), true);
  assert.equal(correspondeBusca('Açúcar', 'Acucar Cristal'), true);
  assert.equal(correspondeBusca('cafe 500', 'Café Pilão Tradicional 500g'), true);
  assert.equal(correspondeBusca('coca 2l', '7894900011517', 'Refrigerante Coca-Cola 2 Litros', 'Bebidas'), true);
  assert.equal(correspondeBusca('limao', 'Suco de Limão Natural'), true);
  assert.equal(correspondeBusca('guaraná', 'Guarana Antarctica Lata'), true);
  assert.equal(correspondeBusca('cerveja heineken', 'Cerveja Skol Pilsen'), false);
  assert.equal(correspondeBusca('', 'Qualquer Produto'), true);
});

test('normalizarChaveCategoria e formatarRotuloCategoria padronizam variações de caixa e acentos', () => {
  assert.equal(normalizarChaveCategoria('  Bebidas  '), 'bebidas');
  assert.equal(normalizarChaveCategoria('BEBIDAS'), 'bebidas');
  assert.equal(normalizarChaveCategoria('Águas e Sucos'), 'aguas e sucos');

  assert.equal(formatarRotuloCategoria('bebidas'), 'Bebidas');
  assert.equal(formatarRotuloCategoria('BEBIDAS'), 'Bebidas');
  assert.equal(formatarRotuloCategoria('doces e balas'), 'Doces e Balas');
  assert.equal(formatarRotuloCategoria('Cervejas Artesanais'), 'Cervejas Artesanais');
  assert.equal(formatarRotuloCategoria('   '), '');
});

test('agruparCategoriasUnicas unifica categorias duplicadas por caixa/acento e ordena PT-BR', () => {
  const agrupadas = agruparCategoriasUnicas([
    'bebidas',
    'Bebidas',
    'BEBIDAS ',
    'aguas',
    'Águas',
    'doces e balas',
    '',
    null,
    undefined,
  ]);

  assert.deepEqual(agrupadas, [
    { chave: 'aguas', label: 'Águas' },
    { chave: 'bebidas', label: 'Bebidas' },
    { chave: 'doces e balas', label: 'Doces e Balas' },
  ]);
});

test('categoriaCorresponde compara categorias ignorando maiúsculas, minúsculas e acentos', () => {
  assert.equal(categoriaCorresponde('bebidas', 'Bebidas'), true);
  assert.equal(categoriaCorresponde('BEBIDAS', 'bebidas'), true);
  assert.equal(categoriaCorresponde('Águas', 'aguas'), true);
  assert.equal(categoriaCorresponde('Bebidas', 'todos'), true);
  assert.equal(categoriaCorresponde('Limpeza', 'bebidas'), false);
});
