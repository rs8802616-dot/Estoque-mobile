import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularCombosDisponiveis,
  filtrarPromocoesBannerVigentes,
  obterEstiloBannerPromo,
  promocaoBannerEstaVigente,
} from '../src/utils/promocoesBannerUtils.ts';

test('promocaoBannerEstaVigente respeita ativo, titulo, dataInicio e dataFim', () => {
  const agora = new Date(2026, 11, 24, 14, 0, 0).getTime(); // 24/12/2026 14:00

  assert.equal(
    promocaoBannerEstaVigente(
      {
        id: '1',
        ativo: true,
        titulo: 'Combo Natal',
        precoPromocional: 49.9,
        dataInicio: '2026-12-24',
        dataFim: '2026-12-25',
      },
      agora
    ),
    true
  );

  // Inativa
  assert.equal(
    promocaoBannerEstaVigente(
      { id: '2', ativo: false, titulo: 'Pausada', precoPromocional: 10 },
      agora
    ),
    false
  );

  // Expirada
  assert.equal(
    promocaoBannerEstaVigente(
      { id: '3', ativo: true, titulo: 'Expirada', precoPromocional: 10, dataFim: '2026-12-24T12:00' },
      agora
    ),
    false
  );

  // Ainda nao iniciou
  assert.equal(
    promocaoBannerEstaVigente(
      { id: '4', ativo: true, titulo: 'Futura', precoPromocional: 10, dataInicio: '2026-12-24T18:00' },
      agora
    ),
    false
  );
});

test('filtrarPromocoesBannerVigentes retorna lista vazia quando nao ha promocoes vigentes', () => {
  const agora = new Date(2026, 11, 24, 14, 0, 0).getTime();
  assert.deepEqual(filtrarPromocoesBannerVigentes([], agora), []);
  assert.deepEqual(
    filtrarPromocoesBannerVigentes(
      [{ id: '1', ativo: true, titulo: 'Antiga', precoPromocional: 20, dataFim: '2026-12-20' }],
      agora
    ),
    []
  );
});

test('calcularCombosDisponiveis calcula quantos combos podem ser feitos com o estoque atual', () => {
  const estoqueMock = [
    { codigo: 'WHISKY1', quantidade: 3 },
    { codigo: 'ENERG1', quantidade: 5 },
    { codigo: 'GELO1', quantidade: 10 },
  ];
  const combo = [
    { codigo: 'WHISKY1', nome: 'Whisky', quantidade: 1 },
    { codigo: 'ENERG1', nome: 'Energético', quantidade: 2 },
    { codigo: 'GELO1', nome: 'Gelo', quantidade: 3 },
  ];

  // Whisky dá 3, Energético (5/2) dá 2, Gelo (10/3) dá 3 => mínimo = 2 combos
  assert.equal(calcularCombosDisponiveis(combo, estoqueMock), 2);
  assert.equal(obterEstiloBannerPromo('roxo').id, 'roxo');
  assert.equal(obterEstiloBannerPromo(undefined, 0).id, 'verde');
  assert.equal(obterEstiloBannerPromo(undefined, 2).id, 'azul');

  // Esgotada por quantidadeDisponivel mesmo com prazo ainda valido
  const agora = new Date(2026, 11, 24, 14, 0, 0).getTime();
  assert.equal(
    promocaoBannerEstaVigente(
      {
        id: '5',
        ativo: true,
        titulo: 'Combo Limitado',
        precoPromocional: 50,
        quantidadeDisponivel: 5,
        quantidadeVendida: 5,
        dataFim: '2026-12-31',
      },
      agora
    ),
    false
  );
});
