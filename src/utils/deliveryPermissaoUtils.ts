import type { ConfiguracaoDelivery, Supermercado } from '../types';

export interface ErroGravacaoSupermercado {
  codigo: string;
  permissaoNegada: boolean;
  mensagem: string;
}

/**
 * Retorna true apenas quando o módulo de Delivery está ativo para a loja:
 * exige loja ativa, permissoesLoja.delivery !== false e extensaoContratada !== false.
 */
export function isDeliveryHabilitadoParaLoja(
  loja?: Pick<Supermercado, 'status' | 'permissoesLoja'> | null,
  configDelivery?: Pick<ConfiguracaoDelivery, 'extensaoContratada'> | null
): boolean {
  if (!loja || loja.status === 'bloqueado') return false;
  if (loja.permissoesLoja?.delivery === false) return false;
  if (configDelivery?.extensaoContratada === false) return false;
  return true;
}

/**
 * Indica se o Cardápio Digital do cliente deve ser bloqueado na vitrine pública.
 */
export function isCardapioDigitalBloqueado(
  loja?: Pick<Supermercado, 'status' | 'permissoesLoja'> | null,
  configDelivery?: Pick<ConfiguracaoDelivery, 'extensaoContratada'> | null
): boolean {
  return (
    loja?.status === 'bloqueado' ||
    loja?.permissoesLoja?.delivery === false ||
    configDelivery?.extensaoContratada === false
  );
}

/**
 * Verifica pelas Custom Claims do token Firebase Auth se a credencial ativa pertence ao Dono/Master.
 */
export function tokenFirebasePertenceAoMaster(
  claims?: Record<string, unknown> | null
): boolean {
  if (!claims || typeof claims !== 'object') return false;
  return Boolean(
    claims.is_master === true ||
      claims.role === 'master' ||
      claims.role === 'dona_app' ||
      claims.admin === true
  );
}

/**
 * Padroniza erros ao gravar documento em `supermercados/{lojaId}` no Firestore,
 * destacando `permission-denied` para evitar falhas silenciosas no painel Master.
 */
export function extrairErroGravacaoSupermercado(err: unknown): ErroGravacaoSupermercado {
  const errObj = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    message?: unknown;
  };
  const codigo = String(errObj.code || '').trim();
  const msgBruta = String(
    errObj.message || (typeof err === 'string' ? err : '') || 'Erro desconhecido ao salvar no Firestore.'
  ).trim();
  const lowerCod = codigo.toLowerCase();
  const lowerMsg = msgBruta.toLowerCase();
  const permissaoNegada =
    lowerCod.includes('permission-denied') ||
    lowerCod.includes('permission') ||
    lowerMsg.includes('permission-denied') ||
    lowerMsg.includes('missing or insufficient permissions');

  if (permissaoNegada) {
    return {
      codigo: codigo || 'permission-denied',
      permissaoNegada: true,
      mensagem:
        'Permissão negada no Firestore: sua sessão Master foi substituída por um login de loja em outra aba ou expirou. Refaça o login Master para alterar configurações da loja.',
    };
  }

  return {
    codigo: codigo || 'firestore-error',
    permissaoNegada: false,
    mensagem: msgBruta,
  };
}
