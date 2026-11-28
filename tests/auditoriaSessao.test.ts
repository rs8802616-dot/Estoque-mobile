import test from 'node:test';
import assert from 'node:assert/strict';
import { mesclarLogsAuditoriaLogin, LogAuditoriaLogin } from '../src/utils/security';

test('mesclarLogsAuditoriaLogin deduplica por id, mescla Master e Lojas e ordena por timestamp desc', () => {
  const locais: LogAuditoriaLogin[] = [
    {
      id: 'log_1',
      dataHora: '28/11/2026 às 18:00:00',
      timestamp: 1000,
      usuario: 'rodrigo.souza',
      portal: 'master',
      sucesso: true,
      motivo: 'Login Master',
    },
    {
      id: 'log_2',
      dataHora: '28/11/2026 às 18:05:00',
      timestamp: 2000,
      usuario: 'caixa1',
      lojaId: 'loja_1',
      lojaNome: 'Adega Central',
      portal: 'loja',
      sucesso: false,
      motivo: 'Senha incorreta',
    },
  ];

  const remotos: LogAuditoriaLogin[] = [
    {
      id: 'log_2',
      dataHora: '28/11/2026 às 18:05:00',
      timestamp: 2000,
      usuario: 'caixa1',
      lojaId: 'loja_1',
      lojaNome: 'Adega Central',
      portal: 'loja',
      sucesso: false,
      motivo: 'Senha incorreta',
    },
    {
      id: 'log_3',
      dataHora: '28/11/2026 às 18:10:00',
      timestamp: 3000,
      usuario: 'admin_loja2',
      lojaId: 'loja_2',
      lojaNome: 'Mercado Bom Preço',
      portal: 'loja',
      sucesso: true,
      motivo: 'Login Loja',
    },
  ];

  const resultado = mesclarLogsAuditoriaLogin(locais, remotos);
  assert.equal(resultado.length, 3);
  assert.deepEqual(
    resultado.map((r) => r.id),
    ['log_3', 'log_2', 'log_1']
  );
  assert.equal(resultado.filter((r) => r.portal === 'master').length, 1);
  assert.equal(resultado.filter((r) => r.portal === 'loja').length, 2);
});
