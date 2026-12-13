import test from 'node:test';
import assert from 'node:assert/strict';
import type { SessaoAtivaDoc, Supermercado } from '../src/types';
import {
  LIMITE_ONLINE_TEMPO_REAL_MS,
  classificarPresencaSessao,
  resumirPresencaLojas,
  formatarTempoDesdeSinal,
} from '../src/utils/presencaLojasUtils';

function criarLojaMock(id: string, nome: string): Supermercado {
  return { id, nome, cnpj: '00.000.000/0000-00', senha: '' };
}

function criarSessaoMock(parcial: Partial<SessaoAtivaDoc>): SessaoAtivaDoc {
  return {
    userKey: parcial.userKey ?? 'admin_loja_1',
    sessaoToken: parcial.sessaoToken ?? 'sess_ok',
    tipo: parcial.tipo ?? 'admin_loja',
    usuarioNome: parcial.usuarioNome ?? 'Gerente',
    lojaId: parcial.lojaId ?? 'loja_1',
    lojaNome: parcial.lojaNome ?? 'Loja 1',
    dataLogin: parcial.dataLogin ?? '2026-12-13T20:00:00.000Z',
    ultimaAtividade: parcial.ultimaAtividade ?? '2026-12-13T20:00:00.000Z',
    dispositivoInfo: parcial.dispositivoInfo ?? '💻 Computador Windows (Chrome)',
    revogada: parcial.revogada ?? false,
    ...parcial,
  };
}

test('classificarPresencaSessao distingue online em tempo real, sessão logada antiga e revogada', () => {
  const agoraMs = Date.parse('2026-12-13T20:10:00.000Z');

  // Heartbeat recente (30s atrás) => online em tempo real
  assert.equal(
    classificarPresencaSessao(
      criarSessaoMock({ ultimaAtividade: new Date(agoraMs - 30_000).toISOString() }),
      agoraMs
    ),
    'online'
  );

  // Heartbeat antigo (> 2m30s) => sessão logada, mas sem sinal em tempo real
  assert.equal(
    classificarPresencaSessao(
      criarSessaoMock({ ultimaAtividade: new Date(agoraMs - LIMITE_ONLINE_TEMPO_REAL_MS - 10_000).toISOString() }),
      agoraMs
    ),
    'sessao_ativa'
  );

  // Sessão revogada => offline
  assert.equal(
    classificarPresencaSessao(
      criarSessaoMock({ revogada: true, ultimaAtividade: new Date(agoraMs - 5_000).toISOString() }),
      agoraMs
    ),
    'offline'
  );
  assert.equal(
    classificarPresencaSessao(
      criarSessaoMock({ sessaoToken: 'REVOGADA_123', ultimaAtividade: new Date(agoraMs - 5_000).toISOString() }),
      agoraMs
    ),
    'offline'
  );
});

test('resumirPresencaLojas agrupa acessos por loja e ignora sessão do próprio Dono do App', () => {
  const agoraMs = Date.parse('2026-12-13T20:10:00.000Z');
  const lojas = [
    criarLojaMock('loja_lar', 'Lar & Detalhe'),
    criarLojaMock('loja_adega', 'Adega do Andrezão'),
    criarLojaMock('loja_rodrigo', 'rodrigo'),
  ];

  const sessoes: SessaoAtivaDoc[] = [
    // Sessão do próprio Master não deve contar como loja online
    criarSessaoMock({
      userKey: 'user_master',
      tipo: 'dona_app',
      lojaId: '',
      ultimaAtividade: new Date(agoraMs - 5_000).toISOString(),
    }),
    // Lar & Detalhe com 2 acessos online agora (Admin + Caixa)
    criarSessaoMock({
      userKey: 'admin_loja_lar',
      tipo: 'admin_loja',
      lojaId: 'loja_lar',
      lojaNome: 'Lar & Detalhe',
      ultimaAtividade: new Date(agoraMs - 15_000).toISOString(),
    }),
    criarSessaoMock({
      userKey: 'operador_loja_lar_op1',
      tipo: 'caixa',
      lojaId: 'loja_lar',
      lojaNome: 'Lar & Detalhe',
      ultimaAtividade: new Date(agoraMs - 45_000).toISOString(),
    }),
    // Adega com sessão logada antiga (sem heartbeat recente)
    criarSessaoMock({
      userKey: 'admin_loja_adega',
      tipo: 'admin_loja',
      lojaId: 'loja_adega',
      lojaNome: 'Adega do Andrezão',
      ultimaAtividade: new Date(agoraMs - 3600_000).toISOString(),
    }),
  ];

  const resumo = resumirPresencaLojas(lojas, sessoes, agoraMs);
  assert.equal(resumo.lojasOnline.length, 1);
  assert.equal(resumo.lojasOnline[0]?.lojaId, 'loja_lar');
  assert.equal(resumo.lojasOnline[0]?.qtdOnlineAgora, 2);
  assert.equal(resumo.totalAcessosOnline, 2);

  assert.equal(resumo.lojasSomenteLogadas.length, 1);
  assert.equal(resumo.lojasSomenteLogadas[0]?.lojaId, 'loja_adega');

  assert.equal(resumo.lojasOffline.length, 1);
  assert.equal(resumo.lojasOffline[0]?.id, 'loja_rodrigo');
});

test('formatarTempoDesdeSinal exibe rótulos legíveis em PT-BR', () => {
  const agoraMs = Date.parse('2026-12-13T20:10:00.000Z');
  assert.equal(formatarTempoDesdeSinal(agoraMs - 20_000, agoraMs), 'agora');
  assert.equal(formatarTempoDesdeSinal(agoraMs - 5 * 60_000, agoraMs), 'há 5 min');
  assert.equal(formatarTempoDesdeSinal(agoraMs - 3 * 3600_000, agoraMs), 'há 3h');
  assert.equal(formatarTempoDesdeSinal(0, agoraMs), 'sem sinal recente');
});
