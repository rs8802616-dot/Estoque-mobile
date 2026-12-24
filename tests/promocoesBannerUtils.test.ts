import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filtrarPromocoesBannerVigentes,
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
