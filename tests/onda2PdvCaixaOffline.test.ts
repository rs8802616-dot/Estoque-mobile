import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { processarCodigoBarraBalanca } from '../src/lib/balancaUtils';
import {
  adicionarItemFilaOffline,
  obterFilaOfflinePrioritaria,
} from '../src/lib/offlineSync';
import { ItemEstoque } from '../src/types';

// Mock mínimo de window + localStorage para ambiente Node.js
const storageMap = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
  setItem: (k: string, v: string) => storageMap.set(k, String(v)),
  removeItem: (k: string) => storageMap.delete(k),
  clear: () => storageMap.clear(),
  key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
  get length() {
    return storageMap.size;
  },
};
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

describe('Onda 2 — Balança EAN-13 e Decimais', () => {
  it('prioriza código de 5 dígitos exato e não casa falso positivo de 4 dígitos', () => {
    const estoque: ItemEstoque[] = [
      {
        codigo: '123',
        nome: 'Banana Prata',
        quantidade: 10,
        lote: 'L1',
        validade: '2026-12-31',
        preco_venda: 10,
      },
      {
        codigo: '1234',
        nome: 'Alcatra',
        quantidade: 5,
        lote: 'L1',
        validade: '2026-12-31',
        preco_venda: 40,
      },
    ];
    // 2 + 12345 (5 dígitos) + 0 + 02000 (R$ 20,00) + 0
    const res = processarCodigoBarraBalanca('2123450020000', estoque);
    assert.equal(res.isBalanca, true);
    assert.equal(res.itemEncontrado, undefined);
  });

  it('calcula peso decimal com precisão de 3 casas', () => {
    const estoque: ItemEstoque[] = [
      {
        codigo: '00123',
        nome: 'Patinho Bovino',
        quantidade: 10,
        lote: 'L1',
        validade: '2026-12-31',
        preco_venda: 40,
      },
    ];
    // 2 + 00123 + 0 + 18500 (R$ 185,00 / 40 = 4.625 kg) + 0
    const res = processarCodigoBarraBalanca('2001230185000', estoque);
    assert.equal(res.isBalanca, true);
    assert.equal(res.itemEncontrado?.codigo, '00123');
    assert.equal(res.quantidadeCalculada, 4.625);
  });
});

describe('Onda 2 — Fila Offline Prioritária', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('atualiza venda já enfileirada em vez de descartar alterações (ex.: estorno offline)', () => {
    adicionarItemFilaOffline(
      'VENDA',
      { id: 'ven_1', status: 'concluida', valorTotal: 50 },
      'loja_1'
    );
    adicionarItemFilaOffline(
      'VENDA',
      { id: 'ven_1', status: 'estornada', valorTotal: 50 },
      'loja_1'
    );

    const fila = obterFilaOfflinePrioritaria();
    assert.equal(fila.length, 1);
    assert.equal(fila[0].payload.status, 'estornada');
  });
});
