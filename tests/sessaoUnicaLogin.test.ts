import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { avaliarSnapshotSessaoAtiva } from '../src/lib/sessionManager';
import type { SessaoAtivaDoc } from '../src/types';

function mkSessaoDoc(overrides: Partial<SessaoAtivaDoc> = {}): SessaoAtivaDoc {
  return {
    userKey: 'admin_loja_loja_09560620169',
    sessaoToken: 'sessao_atual_123',
    tipo: 'admin_loja',
    usuarioNome: 'rodrigo',
    lojaId: 'loja_09560620169',
    lojaNome: 'rodrigo',
    operadorId: '',
    cargo: 'Admin da Loja',
    dataLogin: '2026-12-05T00:00:00.000Z',
    ultimaAtividade: '2026-12-05T00:00:00.000Z',
    dispositivoInfo: '💻 Computador Windows (Chrome)',
    revogada: false,
    motivoInvalidacao: '',
    ...overrides,
  };
}

test('avaliarSnapshotSessaoAtiva ignora snapshot com revogada=true quando vindo de cache local', () => {
  const res = avaliarSnapshotSessaoAtiva({
    data: mkSessaoDoc({
      revogada: true,
      motivoInvalidacao: 'Senha revogada anteriormente',
    }),
    fromCache: true,
    sessaoTokenAtual: 'sessao_atual_123',
  });
  assert.deepEqual(res, { desconectar: false });
});

test('avaliarSnapshotSessaoAtiva ignora sessaoToken diferente quando snapshot vem apenas do cache local', () => {
  const res = avaliarSnapshotSessaoAtiva({
    data: mkSessaoDoc({
      sessaoToken: 'token_antigo_cache',
    }),
    fromCache: true,
    sessaoTokenAtual: 'sessao_nova_456',
  });
  assert.deepEqual(res, { desconectar: false });
});

test('avaliarSnapshotSessaoAtiva desconecta quando revogada=true confirmado pelo servidor preservando motivoInvalidacao', () => {
  const res = avaliarSnapshotSessaoAtiva({
    data: mkSessaoDoc({
      revogada: true,
      motivoInvalidacao: 'Sua senha foi alterada pelo administrador.',
    }),
    fromCache: false,
    sessaoTokenAtual: 'sessao_atual_123',
  });
  assert.equal(res.desconectar, true);
  assert.equal(res.motivo, 'Sua senha foi alterada pelo administrador.');
});

test('avaliarSnapshotSessaoAtiva desconecta por concorrencia quando servidor traz sessaoToken diferente', () => {
  const res = avaliarSnapshotSessaoAtiva({
    data: mkSessaoDoc({
      sessaoToken: 'outro_token_789',
      dispositivoInfo: '📱 Celular/Tablet Android (Chrome)',
    }),
    fromCache: false,
    sessaoTokenAtual: 'sessao_atual_123',
  });
  assert.equal(res.desconectar, true);
  assert.match(String(res.motivo || ''), /Celular\/Tablet Android/);
});

test('avaliarSnapshotSessaoAtiva mantem conectado quando token coincide ou documento nao existe', () => {
  const igual = avaliarSnapshotSessaoAtiva({
    data: mkSessaoDoc({ sessaoToken: 'sessao_atual_123', revogada: false }),
    fromCache: false,
    sessaoTokenAtual: 'sessao_atual_123',
  });
  assert.deepEqual(igual, { desconectar: false });

  const ausente = avaliarSnapshotSessaoAtiva({
    data: null,
    fromCache: false,
    sessaoTokenAtual: 'sessao_atual_123',
  });
  assert.deepEqual(ausente, { desconectar: false });
});

test('regressao: servidor registra sessoes_ativas no login, TelaLogin nao se auto-revoga e App exibe motivo na TelaLogin', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const authServerCode = fs.readFileSync(path.join(repoRoot, 'api', 'auth.js'), 'utf8');
  const telaLoginCode = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'TelaLogin.tsx'), 'utf8');
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');

  // Todos os fluxos principais de login em api/auth.js gravam sessoes_ativas no Admin SDK
  const chamadasRegistrar = [...authServerCode.matchAll(/registrarSessaoAtivaAdmin\(/g)];
  assert.ok(chamadasRegistrar.length >= 4, 'Deve registrar sessão no Admin SDK nos fluxos de login');

  // TelaLogin não deve chamar invalidarSessoesLojaPorTrocaSenha após redefinição de senha revogada
  assert.doesNotMatch(telaLoginCode, /invalidarSessoesLojaPorTrocaSenha/);
  assert.match(telaLoginCode, /sessaoToken:\s*resSrv\.sessaoId/);
  assert.match(telaLoginCode, /sessaoRegistradaNoServidor:\s*resSrv\.sessaoRegistradaNoServidor/);

  // App repassa aviso de desconexão para dentro de <TelaLogin />
  assert.match(appCode, /avisoSessaoEncerrada=\{avisoDesconectadoMultiAparelho\}/);
});
