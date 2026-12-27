import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  encontrarLojaComMesmoSlug,
  gerarIdUnicoNovaLoja,
} from '../src/utils/lojaCadastroUtils.ts';

test('gerarIdUnicoNovaLoja nunca colide ao reutilizar o mesmo CNPJ/CPF de uma loja de lanches', () => {
  const existentes = [
    { id: 'loja_12345678000199' },
    { id: 'loja_12345678000199_agroalpha' },
  ];

  const primeiroNovo = gerarIdUnicoNovaLoja(
    'Agro Alpha',
    '12.345.678/0001-99',
    [existentes[0]]
  );
  assert.notEqual(primeiroNovo, existentes[0].id);
  assert.equal(primeiroNovo, 'loja_12345678000199_agroalpha');

  const segundoNovo = gerarIdUnicoNovaLoja(
    'Agro Alpha',
    '12.345.678/0001-99',
    existentes
  );
  assert.ok(!existentes.some((l) => l.id === segundoNovo));
  assert.equal(segundoNovo, 'loja_12345678000199_agroalpha_2');
});

test('gerarIdUnicoNovaLoja evita colisao com identificador sem digitos (nao gera loja_ vazio)', () => {
  const existentes = [{ id: 'loja_' }, { id: 'loja_agro-campo' }];
  const idNovo = gerarIdUnicoNovaLoja('Agro Campo', 'matriz', existentes, () => 'nova');
  assert.notEqual(idNovo, 'loja_');
  assert.notEqual(idNovo, 'loja_agro-campo');
  assert.equal(idNovo, 'loja_agro-campo_nova');
});

test('encontrarLojaComMesmoSlug detecta duplicidade de nome/slug e ignora a propria loja em edicao', () => {
  const lojas = [
    { id: 'loja_1', nome: 'Alpha Lanches', slug: 'alpha-lanches' },
    { id: 'loja_2', nome: 'Agro Campo', slug: 'agro-campo' },
  ];

  assert.equal(
    encontrarLojaComMesmoSlug('alpha lanches', lojas, null)?.id,
    'loja_1'
  );
  assert.equal(
    encontrarLojaComMesmoSlug('Alpha Lanches', lojas, 'loja_1'),
    undefined
  );
  assert.equal(
    encontrarLojaComMesmoSlug('Nova Agropecuaria', lojas, null),
    undefined
  );
});

test('App.tsx protege criacao de nova loja contra sobrescrita e limpa estado de edicao ao fechar modal', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');

  assert.match(appCode, /const isEdicao = Boolean\(lojaEditandoId\);/);
  assert.match(appCode, /gerarIdUnicoNovaLoja\(nome, cnpj, listaSupermercados\)/);
  assert.match(appCode, /encontrarLojaComMesmoSlug\(/);
  assert.match(appCode, /if \(!modalSupermercadoVisivel\)\s*\{\s*limparFormularioCadastroLoja\(\);/);
  assert.match(appCode, /Editando loja existente:/);
  assert.match(appCode, /\+ Nova Loja/);
});
