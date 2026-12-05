import test from 'node:test';
import assert from 'node:assert/strict';
import { PERMISSOES_LOJA_PADRAO } from '../src/types';
import {
  extrairErroGravacaoSupermercado,
  isCardapioDigitalBloqueado,
  isDeliveryHabilitadoParaLoja,
  tokenFirebasePertenceAoMaster,
} from '../src/utils/deliveryPermissaoUtils.ts';

test('isDeliveryHabilitadoParaLoja exige loja ativa, permissoesLoja.delivery !== false e extensaoContratada !== false', () => {
  const lojaAtiva = {
    status: 'ativo' as const,
    permissoesLoja: { ...PERMISSOES_LOJA_PADRAO, delivery: true },
  };
  const cfgAtiva = { extensaoContratada: true };

  assert.equal(isDeliveryHabilitadoParaLoja(null, cfgAtiva), false);
  assert.equal(isDeliveryHabilitadoParaLoja(undefined, cfgAtiva), false);
  assert.equal(
    isDeliveryHabilitadoParaLoja({ ...lojaAtiva, status: 'bloqueado' }, cfgAtiva),
    false
  );
  assert.equal(
    isDeliveryHabilitadoParaLoja(
      { status: 'ativo', permissoesLoja: { ...PERMISSOES_LOJA_PADRAO, delivery: false } },
      cfgAtiva
    ),
    false
  );
  assert.equal(
    isDeliveryHabilitadoParaLoja(lojaAtiva, { extensaoContratada: false }),
    false
  );
  assert.equal(isDeliveryHabilitadoParaLoja(lojaAtiva, cfgAtiva), true);
  assert.equal(isDeliveryHabilitadoParaLoja(lojaAtiva, { extensaoContratada: undefined }), true);
  assert.equal(isDeliveryHabilitadoParaLoja(lojaAtiva, null), true);
});

test('isCardapioDigitalBloqueado bloqueia vitrine pública quando extensaoContratada ou delivery estao false', () => {
  const lojaAtiva = {
    status: 'ativo' as const,
    permissoesLoja: { ...PERMISSOES_LOJA_PADRAO, delivery: true },
  };

  assert.equal(isCardapioDigitalBloqueado({ ...lojaAtiva, status: 'bloqueado' }, { extensaoContratada: true }), true);
  assert.equal(
    isCardapioDigitalBloqueado(
      { status: 'ativo', permissoesLoja: { ...PERMISSOES_LOJA_PADRAO, delivery: false } },
      { extensaoContratada: true }
    ),
    true
  );
  assert.equal(isCardapioDigitalBloqueado(lojaAtiva, { extensaoContratada: false }), true);
  assert.equal(isCardapioDigitalBloqueado(lojaAtiva, { extensaoContratada: true }), false);
  assert.equal(isCardapioDigitalBloqueado(lojaAtiva, undefined), false);
});

test('tokenFirebasePertenceAoMaster reconhece apenas claims Master e rejeita tokens de loja/operador', () => {
  assert.equal(tokenFirebasePertenceAoMaster(null), false);
  assert.equal(tokenFirebasePertenceAoMaster(undefined), false);
  assert.equal(tokenFirebasePertenceAoMaster({ role: 'admin_loja', is_master: false }), false);
  assert.equal(tokenFirebasePertenceAoMaster({ role: 'caixa', is_master: false, lojaId: 'loja_01' }), false);
  assert.equal(tokenFirebasePertenceAoMaster({ role: 'master', is_master: false }), true);
  assert.equal(tokenFirebasePertenceAoMaster({ role: 'dona_app' }), true);
  assert.equal(tokenFirebasePertenceAoMaster({ is_master: true }), true);
  assert.equal(tokenFirebasePertenceAoMaster({ admin: true }), true);
});

test('extrairErroGravacaoSupermercado identifica permission-denied e erros genericos do Firestore', () => {
  const negadoCode = extrairErroGravacaoSupermercado({
    code: 'permission-denied',
    message: 'Missing or insufficient permissions.',
  });
  assert.equal(negadoCode.permissaoNegada, true);
  assert.equal(negadoCode.codigo, 'permission-denied');
  assert.match(negadoCode.mensagem, /sessão Master/i);

  const negadoMsg = extrairErroGravacaoSupermercado(
    new Error('FirebaseError: Missing or insufficient permissions.')
  );
  assert.equal(negadoMsg.permissaoNegada, true);

  const outroErro = extrairErroGravacaoSupermercado({
    code: 'unavailable',
    message: 'Rede indisponível temporariamente.',
  });
  assert.equal(outroErro.permissaoNegada, false);
  assert.equal(outroErro.codigo, 'unavailable');
  assert.equal(outroErro.mensagem, 'Rede indisponível temporariamente.');
});
