import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolverRotaPersistidaPwa } from '../src/utils/pwaRotaPersistida.ts';

function criarStorageMemoria(inicial: Record<string, string> = {}) {
  const entries = new Map<string, string>(Object.entries(inicial));
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    get length() {
      return entries.size;
    },
    key: (index: number) => Array.from(entries.keys())[index] ?? null,
  };
}

test('resolverRotaPersistidaPwa preserva ?rede= e restaura ?portal=rede quando token existe', () => {
  const storeVazio = criarStorageMemoria();
  assert.equal(
    resolverRotaPersistidaPwa('/', '?rede=rede_abc123', storeVazio),
    '?rede=rede_abc123'
  );
  assert.equal(
    resolverRotaPersistidaPwa('/', '?portal=rede', storeVazio),
    '?portal=rede'
  );

  const storeComRede = criarStorageMemoria({
    portal_rede_token_sessao: 'rede_salvo_xyz',
  });
  assert.equal(
    resolverRotaPersistidaPwa('/', '', storeComRede),
    '?portal=rede'
  );

  const storeMaster = criarStorageMemoria({
    portal_master_token_sessao: 'master_tok',
    portal_rede_token_sessao: 'rede_salvo_xyz',
  });
  assert.notEqual(
    resolverRotaPersistidaPwa('/', '', storeMaster),
    '?portal=rede'
  );
});

test('api/auth.js implementa as 7 acoes de gestor de rede com seguranca Master, PBKDF2, lockout e verificacao viva', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const authCode = fs.readFileSync(path.join(repoRoot, 'api', 'auth.js'), 'utf8');

  for (const acao of [
    'listar_gestores_rede',
    'salvar_gestor_rede',
    'excluir_gestor_rede',
    'validar_rede_token',
    'checar_sessao_rede',
    'autenticar_gestor_rede',
    'trocar_loja_gestor_rede',
  ]) {
    assert.match(authCode, new RegExp(`acao === '${acao}'`), `acao ${acao} ausente em api/auth.js`);
  }

  // CRUD protegido por verificarAtorMaster
  const matchesMasterGuard = authCode.match(/verificarAtorMaster\(req, hmacSecret\)/g) || [];
  assert.ok(matchesMasterGuard.length >= 4, 'CRUD de gestores_rede e revogar_lockout devem exigir verificarAtorMaster');

  // Sanitizador nao vaza hash/salt/senha
  const blocoSanitizar = authCode.slice(
    authCode.indexOf('function sanitizarGestorRedeParaMaster'),
    authCode.indexOf('async function buscarLojasSanitizadasPermitidas')
  );
  assert.ok(blocoSanitizar.length > 0);
  assert.doesNotMatch(blocoSanitizar, /senhaHash|senhaSalt|senhaPbkdf2|docObj\.senha\b/);

  // Hash PBKDF2 ao salvar
  assert.match(authCode, /payloadSalvar\.senhaAlgo = 'pbkdf2'/);
  assert.match(authCode, /payloadSalvar\.senhaHashPbkdf2 = derivarPbkdf2/);

  // Lockout persistente no login de rede
  assert.match(authCode, /sanitizarChaveLockout\(`rede_\$\{gestorId\}`\)/);

  // Verificacao viva em trocar_loja_gestor_rede e renovar_custom_token
  assert.match(authCode, /dados\.is_gestor_rede && dados\.gestorRedeId/);
  assert.match(authCode, /!permitidasAtuais\.includes\(lojaId\)/);
  assert.match(authCode, /gestorDoc\.ativo === false/);
});

test('firestore.rules mantem bloqueio padrao para gestores_rede', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const rules = fs.readFileSync(path.join(repoRoot, 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.doesNotMatch(rules, /match \/gestores_rede\//);
});

test('integracao UI: GestoresRedePanel, TelaLogin rede e seletor multi-lojas sem expor + Lojas', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const panelCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'GestoresRedePanel.tsx'),
    'utf8'
  );
  const loginCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'TelaLogin.tsx'),
    'utf8'
  );
  const shellCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'food', 'FoodWorkspaceShell.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');

  assert.match(panelCode, /listarGestoresRedeServidor/);
  assert.match(panelCode, /salvarGestorRedeServidor/);
  assert.match(panelCode, /excluirGestorRedeServidor/);
  assert.match(panelCode, /\?rede=\$\{encodeURIComponent\(tokenAcesso\)\}/);

  assert.match(loginCode, /autenticarGestorRedeServidor/);
  assert.match(loginCode, /modoPortal\?: 'master' \| 'loja' \| 'rede'/);
  assert.match(loginCode, /Portal Multi-Lojas/);

  assert.match(shellCode, /isGestorRede\?: boolean/);
  assert.match(shellCode, /\(perfilAtivo === 'dona_app' \|\| isGestorRede\) && listaLojasMaster\.length > 0/);
  assert.match(shellCode, /perfilAtivo === 'dona_app' && onAbrirPainelMaster &&/);

  assert.match(appCode, /Acessos Multi-Lojas \(Franquias\)/);
  assert.match(appCode, /<GestoresRedePanel lojas=\{listaSupermercados\} \/>/);
  assert.match(appCode, /trocarLojaGestorRedeServidor/);
  assert.match(appCode, /if \(!perfilAtivo \|\| telaLoginVisivel \|\| gestorRedeAtivo\) return;/);
  assert.match(appCode, /perfilAtivo === 'dona_app' \? \(\) => setModalSupermercadoVisivel\(true\) : undefined/);
});
