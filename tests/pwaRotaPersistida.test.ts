import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverRotaPersistidaPwa, StorageLike } from '../src/utils/pwaRotaPersistida';

function mkStorage(initial: Record<string, string>): StorageLike {
  const entries = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return entries.has(key) ? entries.get(key)! : null;
    },
    get length() {
      return entries.size;
    },
    key(index: number) {
      return Array.from(entries.keys())[index] ?? null;
    },
  };
}

test('preserva URL quando ja possui parametros de rota', () => {
  const store = mkStorage({ ultimo_acesso_autorizado_v1: '?portal=master' });
  assert.equal(
    resolverRotaPersistidaPwa('/', '?loja=rodrigo&painel=admin', store),
    '?loja=rodrigo&painel=admin'
  );
  assert.equal(resolverRotaPersistidaPwa('/p/rodrigo/12', '', store), '');
});

test('restaura ultimo_acesso_autorizado_v1 ao abrir PWA na raiz apos desligar PC/tablet', () => {
  const store = mkStorage({ ultimo_acesso_autorizado_v1: '?portal=master' });
  assert.equal(resolverRotaPersistidaPwa('/', '', store), '?portal=master');
});

test('recupera rota via portal_master_token_sessao ou painel_token_sessao mesmo se ultimo_acesso faltar', () => {
  const storeMaster = mkStorage({ portal_master_token_sessao: 'tok_master_123' });
  assert.equal(resolverRotaPersistidaPwa('/', '', storeMaster), '?portal=master');

  const storeLoja = mkStorage({
    painel_token_sessao_rodrigo: 'adm_tok_123',
    supermercadoAtualId: 'rodrigo',
  });
  assert.equal(resolverRotaPersistidaPwa('/', '', storeLoja), '?loja=rodrigo&painel=admin');
});

test('recupera rota da loja via supermercadoAtualId mesmo apos logout', () => {
  const store = mkStorage({ supermercadoAtualId: 'rodrigo' });
  assert.equal(resolverRotaPersistidaPwa('/', '', store), '?loja=rodrigo&painel=admin');
});

test('nao vaza rota para visitante sem contexto salvo na raiz', () => {
  const store = mkStorage({});
  assert.equal(resolverRotaPersistidaPwa('/', '', store), '');
});
