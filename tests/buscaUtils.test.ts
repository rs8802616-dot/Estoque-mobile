import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarTextoBusca, correspondeBusca } from '../src/utils/buscaUtils';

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
