import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isDocumentoLojaValido,
  lojaCorrespondeSlug,
  possuiTokenPainelLoja,
  resolverDocumentoLojaPorSlugOuId,
} from '../api/_lojaLookup.js';

const docFantasmaRodrigo = {
  id: 'rodrigo',
  _docId: 'rodrigo',
  taxa_entrega: 5,
  tempo_estimado_entrega: '25-45 min',
  taxas_bairro: [],
};

const lojaRealRodrigo = {
  id: 'loja_09560620169',
  _docId: 'loja_09560620169',
  nome: 'rodrigo',
  slug: 'rodrigo',
  token_admin: 'adm_rodrigo_12345',
};

test('rejeita documento fantasma que possui apenas campos de entrega e id sintetico', () => {
  assert.equal(isDocumentoLojaValido(docFantasmaRodrigo), false);
  assert.equal(lojaCorrespondeSlug(docFantasmaRodrigo, 'rodrigo'), false);
  assert.equal(possuiTokenPainelLoja(docFantasmaRodrigo), false);
});

test('aceita documento real da loja e reconhece presenca de token de painel', () => {
  assert.equal(isDocumentoLojaValido(lojaRealRodrigo), true);
  assert.equal(possuiTokenPainelLoja(lojaRealRodrigo), true);
  assert.equal(lojaCorrespondeSlug(lojaRealRodrigo, 'rodrigo'), true);
});

test('ignora documento fantasma ao resolver por slug e encontra loja real via buscarPorSlug', async () => {
  let chamouListarTodas = false;
  const encontrada = await resolverDocumentoLojaPorSlugOuId({
    slugOuId: 'rodrigo',
    lerDocPorId: async (id) => (id === 'rodrigo' ? docFantasmaRodrigo : null),
    buscarPorSlug: async (slug) => (slug === 'rodrigo' ? [docFantasmaRodrigo, lojaRealRodrigo] : []),
    listarTodas: async () => {
      chamouListarTodas = true;
      return [lojaRealRodrigo];
    },
    exigirTokenPainel: true,
  });

  assert.equal(encontrada?.id, 'loja_09560620169');
  assert.equal(chamouListarTodas, false);
});

test('prefere documento com token quando doc direto possui nome mas nao possui tokens e exigirTokenPainel esta ativo', async () => {
  const docSemTokens = {
    id: 'rodrigo',
    _docId: 'rodrigo',
    nome: 'rodrigo',
    slug: 'rodrigo',
  };

  const encontrada = await resolverDocumentoLojaPorSlugOuId({
    slugOuId: 'rodrigo',
    lerDocPorId: async (id) => (id === 'rodrigo' ? docSemTokens : null),
    buscarPorSlug: async (slug) => (slug === 'rodrigo' ? [docSemTokens, lojaRealRodrigo] : []),
    exigirTokenPainel: true,
  });

  assert.equal(encontrada?.id, 'loja_09560620169');
});

test('retorna loja imediatamente quando buscada diretamente pelo ID real sem chamar listarTodas', async () => {
  let chamouBuscarPorSlug = false;
  let chamouListarTodas = false;

  const encontrada = await resolverDocumentoLojaPorSlugOuId({
    slugOuId: 'loja_09560620169',
    lerDocPorId: async (id) => (id === 'loja_09560620169' ? lojaRealRodrigo : null),
    buscarPorSlug: async () => {
      chamouBuscarPorSlug = true;
      return [];
    },
    listarTodas: async () => {
      chamouListarTodas = true;
      return [];
    },
    exigirTokenPainel: true,
  });

  assert.equal(encontrada?.id, 'loja_09560620169');
  assert.equal(chamouBuscarPorSlug, false);
  assert.equal(chamouListarTodas, false);
});

test('resolve loja-centro para loja_matriz_01 mesmo se supermercados/loja-centro for fantasma', async () => {
  const lojaMatriz = {
    id: 'loja_matriz_01',
    _docId: 'loja_matriz_01',
    nome: 'Loja Centro',
    slug: 'loja-centro',
    token_admin: 'adm_centro_99999',
  };

  const encontrada = await resolverDocumentoLojaPorSlugOuId({
    slugOuId: 'loja-centro',
    lerDocPorId: async (id) => {
      if (id === 'loja-centro') {
        return { id: 'loja-centro', _docId: 'loja-centro', taxa_entrega: 8 };
      }
      if (id === 'loja_matriz_01') {
        return lojaMatriz;
      }
      return null;
    },
    buscarPorSlug: async () => [],
    exigirTokenPainel: true,
  });

  assert.equal(encontrada?.id, 'loja_matriz_01');
});

test('regressao: salvarConfigDeliveryFirestore usa updateDoc ao espelhar e App passa espelharLoja false ao salvar por slug', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const firestoreSyncCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'lib', 'firestoreSync.ts'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');

  const inicioFn = firestoreSyncCode.indexOf('export async function salvarConfigDeliveryFirestore');
  const fimFn = firestoreSyncCode.indexOf('export function subscribeConfigDelivery');
  assert.notEqual(inicioFn, -1);
  assert.notEqual(fimFn, -1);
  const corpoSalvarConfig = firestoreSyncCode.slice(inicioFn, fimFn);

  assert.match(corpoSalvarConfig, /updateDoc\(superRef,\s*dadosEspelho\)/);
  assert.match(corpoSalvarConfig, /updateDoc\(pubRef,\s*dadosEspelho\)/);
  assert.doesNotMatch(corpoSalvarConfig, /setDoc\(superRef/);
  assert.doesNotMatch(corpoSalvarConfig, /setDoc\(pubRef/);
  assert.match(corpoSalvarConfig, /if\s*\(\s*opcoes\?\.espelharLoja\s*===\s*false\s*\)/);

  const matchesSlug = [...appCode.matchAll(/salvarConfigDeliveryFirestore\([^\n]*\.slug[^\n]*\)/g)];
  assert.equal(matchesSlug.length, 4);
  for (const m of matchesSlug) {
    assert.match(m[0], /espelharLoja:\s*false/);
  }
});
