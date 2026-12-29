import { signInWithCustomToken, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { obterDescricaoDispositivo } from './sessionManager';
import type { GestorRedeLojas, OperadorCaixa, PedidoDelivery, Supermercado, TemaLoginCampanha } from '../types';
import {
  normalizarTemaLogin,
  salvarTemaLoginCacheLocal,
  TEMA_LOGIN_PADRAO,
} from '../utils/temaLoginUtils';

export interface ParametrosAuthServidor {
  papel: 'master' | 'admin_loja' | 'caixa' | 'gerente' | 'garcom' | 'cozinha';
  lojaId?: string | null;
  usuarioId?: string;
}

/**
 * @deprecated Emissão direta de Custom Token sem validação de credencial foi desativada por segurança.
 * Os fluxos autenticados (`autenticarMasterServidor`, `autenticarLojaServidor`,
 * `autenticarOperadorServidor`, `redefinirSenhaRevogadaServidor`) já emitem o Custom Token diretamente.
 */
export async function autenticarSessaoServidor(_params: ParametrosAuthServidor): Promise<boolean> {
  return false;
}

export function isAmbienteLocalDev(): boolean {
  if (typeof window === 'undefined') return false;
  const host = String(window.location?.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1';
}

function deveUsarFallbackLocalDev(resp: Response, data: Record<string, unknown>): boolean {
  return isAmbienteLocalDev() && resp.status === 503 && data?.configurado === false;
}

export async function validarPainelLojaServidor(
  lojaSlug: string,
  tokenUrl?: string | null
): Promise<{
  fallbackLocal?: boolean;
  validado: boolean;
  erroRede?: boolean;
  loja?: Supermercado;
  papelPermitido?: string;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, validado: false };
  const slugLimpo = String(lojaSlug || '').trim();
  if (!slugLimpo) return { fallbackLocal: false, validado: false };

  try {
    const tokenLimpo = tokenUrl ? String(tokenUrl).trim() : '';
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        tokenLimpo
          ? { acao: 'validar_painel_token', lojaSlug: slugLimpo, token: tokenLimpo }
          : { acao: 'checar_sessao_painel', lojaSlug: slugLimpo }
      ),
    });
    const data = await resp.json().catch(() => ({}));
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true, validado: false };
    }
    if (resp.ok && data?.validado && data?.loja) {
      return {
        fallbackLocal: false,
        validado: true,
        loja: data.loja as Supermercado,
        papelPermitido: String(data.papelPermitido || 'admin'),
      };
    }
    return {
      fallbackLocal: false,
      validado: false,
      erroRede: resp.status >= 500,
      erro: data?.erro || 'Link de acesso inválido.',
    };
  } catch {
    return {
      fallbackLocal: false,
      validado: false,
      erroRede: true,
      erro: 'Falha de conexão com o servidor ao validar acesso.',
    };
  }
}

const CHAVE_ERRO_FIREBASE_AUTH = 'ultimo_erro_firebase_auth';

export function obterUltimoErroFirebaseAuth(): string | null {
  try {
    return sessionStorage.getItem(CHAVE_ERRO_FIREBASE_AUTH);
  } catch {
    return null;
  }
}

export function limparUltimoErroFirebaseAuth(): void {
  try {
    sessionStorage.removeItem(CHAVE_ERRO_FIREBASE_AUTH);
  } catch {
    // ignore
  }
}

function registrarErroFirebaseAuth(erro?: string | null): void {
  try {
    const msg = String(erro || '').trim();
    if (!msg) {
      sessionStorage.removeItem(CHAVE_ERRO_FIREBASE_AUTH);
    } else {
      sessionStorage.setItem(CHAVE_ERRO_FIREBASE_AUTH, msg);
    }
  } catch {
    // ignore
  }
}

async function autenticarFirebaseComCustomToken(
  customToken?: string | null,
  serverProjectId?: string | null
): Promise<{ ok: boolean; erro?: string }> {
  const clientProjectId = String(auth?.app?.options?.projectId || '').trim();
  if (serverProjectId && clientProjectId && serverProjectId !== clientProjectId) {
    const msg = `Projeto Firebase incompatível: servidor usa "${serverProjectId}", mas o app usa "${clientProjectId}". Ajuste FIREBASE_SERVICE_ACCOUNT_JSON na Vercel.`;
    registrarErroFirebaseAuth(msg);
    console.error('[Auth]', msg);
    return { ok: false, erro: msg };
  }
  if (!customToken || !auth) {
    const msg = !auth
      ? 'Firebase Auth não inicializado no cliente.'
      : 'Token de autenticação Firebase ausente na resposta do servidor (verifique FIREBASE_SERVICE_ACCOUNT_JSON).';
    registrarErroFirebaseAuth(msg);
    return { ok: false, erro: msg };
  }
  try {
    const cred = await signInWithCustomToken(auth, customToken);
    await cred.user.getIdToken(true);
    registrarErroFirebaseAuth(null);
    return { ok: true };
  } catch (err: any) {
    const code = String(err?.code || '');
    const msg =
      code === 'auth/custom-token-mismatch'
        ? `Token Firebase pertence a outro projeto (auth/custom-token-mismatch; cliente="${clientProjectId || 'adega-delivery-pdv'}"${serverProjectId ? `, servidor="${serverProjectId}"` : ''}). Confira FIREBASE_SERVICE_ACCOUNT_JSON na Vercel.`
        : `${code ? `${code}: ` : ''}${err?.message || 'Erro Firebase Auth'}`;
    registrarErroFirebaseAuth(msg);
    console.error('[Auth] Falha em signInWithCustomToken:', err);
    return { ok: false, erro: msg };
  }
}

async function resolverCustomTokenServidor(data: Record<string, unknown>): Promise<string | undefined> {
  let firebaseAuthErro: string | undefined = data?.customTokenErro
    ? String(data.customTokenErro)
    : undefined;
  if (firebaseAuthErro) {
    registrarErroFirebaseAuth(firebaseAuthErro);
  }
  if (data?.autenticado && typeof data?.customToken === 'string' && data.customToken) {
    const fb = await autenticarFirebaseComCustomToken(
      data.customToken,
      typeof data?.firebaseProjectId === 'string' ? data.firebaseProjectId : undefined
    );
    if (!fb.ok) firebaseAuthErro = fb.erro;
  } else if (data?.autenticado && !firebaseAuthErro) {
    firebaseAuthErro = 'Servidor autenticou, mas não retornou Firebase Custom Token.';
    registrarErroFirebaseAuth(firebaseAuthErro);
  }
  return firebaseAuthErro;
}

export async function autenticarLojaServidor(
  lojaId: string,
  senha: string
): Promise<{
  fallbackLocal?: boolean;
  autenticado?: boolean;
  deveTrocarSenha?: boolean;
  senhaRevogada?: boolean;
  bloqueado?: boolean;
  segundosRestantes?: number;
  tentativas?: number;
  erro?: string;
  firebaseAuthErro?: string;
  sessaoId?: string;
  sessaoRegistradaNoServidor?: boolean;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, autenticado: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'autenticar_loja',
        lojaId,
        senha,
        dispositivoInfo: obterDescricaoDispositivo(),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true };
    }
    if (!resp.ok) {
      return {
        fallbackLocal: false,
        autenticado: false,
        senhaRevogada: Boolean(data?.senhaRevogada),
        bloqueado: Boolean(data?.bloqueado || resp.status === 429),
        segundosRestantes:
          typeof data?.segundosRestantes === 'number' ? data.segundosRestantes : undefined,
        tentativas: typeof data?.tentativas === 'number' ? data.tentativas : undefined,
        erro: String(
          data?.erro ||
            (resp.status === 503
              ? 'Servidor de autenticação indisponível no momento.'
              : 'Credenciais inválidas.')
        ),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    return {
      fallbackLocal: false,
      autenticado: Boolean(data?.autenticado),
      deveTrocarSenha: Boolean(data?.deveTrocarSenha),
      sessaoId: typeof data?.sessaoId === 'string' ? data.sessaoId : undefined,
      sessaoRegistradaNoServidor: Boolean(data?.sessaoRegistradaNoServidor),
      ...(firebaseAuthErro ? { firebaseAuthErro } : {}),
    };
  } catch {
    return {
      fallbackLocal: false,
      autenticado: false,
      erro: 'Falha de conexão com o servidor de autenticação. Tente novamente.',
    };
  }
}

export async function autenticarOperadorServidor(
  lojaId: string,
  usuario: string,
  senha: string
): Promise<{
  fallbackLocal?: boolean;
  autenticado?: boolean;
  bloqueado?: boolean;
  segundosRestantes?: number;
  tentativas?: number;
  erro?: string;
  operador?: OperadorCaixa;
  firebaseAuthErro?: string;
  sessaoId?: string;
  sessaoRegistradaNoServidor?: boolean;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, autenticado: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'autenticar_operador',
        lojaId,
        usuario,
        senha,
        dispositivoInfo: obterDescricaoDispositivo(),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true };
    }
    if (!resp.ok) {
      return {
        fallbackLocal: false,
        autenticado: false,
        bloqueado: Boolean(data?.bloqueado || resp.status === 429),
        segundosRestantes:
          typeof data?.segundosRestantes === 'number' ? data.segundosRestantes : undefined,
        tentativas: typeof data?.tentativas === 'number' ? data.tentativas : undefined,
        erro: String(
          data?.erro ||
            (resp.status === 503
              ? 'Servidor de autenticação indisponível no momento.'
              : 'Usuário ou senha inválidos.')
        ),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    return {
      fallbackLocal: false,
      autenticado: Boolean(data?.autenticado),
      operador: data?.operador as OperadorCaixa | undefined,
      sessaoId: typeof data?.sessaoId === 'string' ? data.sessaoId : undefined,
      sessaoRegistradaNoServidor: Boolean(data?.sessaoRegistradaNoServidor),
      ...(firebaseAuthErro ? { firebaseAuthErro } : {}),
    };
  } catch {
    return {
      fallbackLocal: false,
      autenticado: false,
      erro: 'Falha de conexão com o servidor de autenticação. Tente novamente.',
    };
  }
}

export async function redefinirSenhaRevogadaServidor(
  lojaId: string,
  novaSenha: string,
  senhaHash: string,
  senhaSalt: string,
  senhaAtual?: string
): Promise<{
  fallbackLocal?: boolean;
  autenticado?: boolean;
  erro?: string;
  firebaseAuthErro?: string;
  sessaoId?: string;
  sessaoRegistradaNoServidor?: boolean;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, autenticado: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'redefinir_senha_revogada',
        lojaId,
        novaSenha,
        senhaHash,
        senhaSalt,
        senhaAtual: senhaAtual || '',
        dispositivoInfo: obterDescricaoDispositivo(),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true };
    }
    if (!resp.ok) {
      return {
        fallbackLocal: false,
        autenticado: false,
        erro: String(data?.erro || 'Erro ao salvar nova senha no servidor.'),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    return {
      fallbackLocal: false,
      autenticado: Boolean(data?.autenticado),
      sessaoId: typeof data?.sessaoId === 'string' ? data.sessaoId : undefined,
      sessaoRegistradaNoServidor: Boolean(data?.sessaoRegistradaNoServidor),
      ...(firebaseAuthErro ? { firebaseAuthErro } : {}),
    };
  } catch {
    return {
      fallbackLocal: false,
      autenticado: false,
      erro: 'Falha de conexão com o servidor ao salvar nova senha.',
    };
  }
}

export async function revogarLockoutLojaServidor(lojaId?: string): Promise<{
  fallbackLocal?: boolean;
  revogado: boolean;
  revogadoEm?: number;
  registrosLimpos?: number;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, revogado: false };
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const idToken = await auth?.currentUser?.getIdToken();
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    } catch {
      // prossegue apenas com cookie HttpOnly em_usuario_auth
    }
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ acao: 'revogar_lockout', ...(lojaId ? { lojaId } : {}) }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true, revogado: false };
    }
    if (!resp.ok || !data?.revogado) {
      return {
        fallbackLocal: false,
        revogado: false,
        erro: String(data?.erro || 'Não foi possível revogar o bloqueio no servidor.'),
      };
    }
    return {
      fallbackLocal: false,
      revogado: true,
      revogadoEm: typeof data?.revogadoEm === 'number' ? data.revogadoEm : undefined,
      registrosLimpos: typeof data?.registrosLimpos === 'number' ? data.registrosLimpos : undefined,
    };
  } catch {
    return {
      fallbackLocal: false,
      revogado: false,
      erro: 'Falha de conexão com o servidor ao revogar o bloqueio.',
    };
  }
}

export async function checarStatusLockoutServidor(lojaId: string): Promise<{
  fallbackLocal?: boolean;
  autorizado?: boolean;
  bloqueado?: boolean;
  tentativas?: number;
  segundosRestantes?: number;
  revogadoEm?: number;
}> {
  if (typeof window === 'undefined' || !lojaId) return { fallbackLocal: true };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'checar_status_lockout', lojaId }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true };
    }
    if (!resp.ok) {
      return { fallbackLocal: false, autorizado: false };
    }
    return {
      fallbackLocal: false,
      autorizado: true,
      bloqueado: Boolean(data?.bloqueado),
      tentativas: Number(data?.tentativas || 0),
      segundosRestantes: Number(data?.segundosRestantes || 0),
      revogadoEm: Number(data?.revogadoEm || 0),
    };
  } catch {
    return { fallbackLocal: true };
  }
}

export async function autenticarMasterServidor(
  usuario: string,
  senha: string
): Promise<{
  fallbackLocal?: boolean;
  autenticado?: boolean;
  bloqueado?: boolean;
  segundosRestantes?: number;
  tentativas?: number;
  erro?: string;
  firebaseAuthErro?: string;
  sessaoId?: string;
  sessaoRegistradaNoServidor?: boolean;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: false, autenticado: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'autenticar_master',
        usuario,
        senha,
        dispositivoInfo: obterDescricaoDispositivo(),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok) {
      const erroPadrao =
        resp.status === 503
          ? 'Autenticação Master não configurada no servidor.'
          : resp.status === 429
            ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
            : 'Credenciais Master inválidas.';
      return {
        fallbackLocal: false,
        autenticado: false,
        bloqueado: Boolean(data?.bloqueado || resp.status === 429),
        segundosRestantes:
          typeof data?.segundosRestantes === 'number' ? data.segundosRestantes : undefined,
        tentativas: typeof data?.tentativas === 'number' ? data.tentativas : undefined,
        erro: String(data?.erro || erroPadrao),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    return {
      fallbackLocal: false,
      autenticado: Boolean(data?.autenticado),
      sessaoId: typeof data?.sessaoId === 'string' ? data.sessaoId : undefined,
      sessaoRegistradaNoServidor: Boolean(data?.sessaoRegistradaNoServidor),
      ...(firebaseAuthErro ? { firebaseAuthErro } : {}),
    };
  } catch {
    return {
      fallbackLocal: false,
      autenticado: false,
      erro: 'Falha de conexão com o servidor ao validar acesso Master. Tente novamente.',
    };
  }
}

export async function checarSessaoUsuarioServidor(): Promise<{
  autenticado: boolean;
  fallbackLocal?: boolean;
  uid?: string;
  role?: string;
  is_master?: boolean;
  lojaId?: string | null;
  operadorId?: string | null;
  is_gestor_rede?: boolean;
  gestorRedeId?: string | null;
  gestorRedeNome?: string | null;
  lojasPermitidas?: string[] | null;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { autenticado: false, fallbackLocal: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'checar_sessao_usuario' }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { autenticado: false, fallbackLocal: true };
    }
    if (!resp.ok || !data?.autenticado) {
      return {
        autenticado: false,
        fallbackLocal: false,
        erro: String(data?.erro || 'Sessão inválida ou expirada.'),
      };
    }
    return {
      autenticado: true,
      fallbackLocal: false,
      uid: String(data?.uid || ''),
      role: String(data?.role || ''),
      is_master: Boolean(data?.is_master),
      lojaId: data?.lojaId ? String(data.lojaId) : null,
      operadorId: data?.operadorId ? String(data.operadorId) : null,
      is_gestor_rede: Boolean(data?.is_gestor_rede),
      gestorRedeId: data?.gestorRedeId ? String(data.gestorRedeId) : null,
      gestorRedeNome: data?.gestorRedeNome ? String(data.gestorRedeNome) : null,
      lojasPermitidas: Array.isArray(data?.lojasPermitidas)
        ? data.lojasPermitidas.map((x) => String(x))
        : null,
    };
  } catch {
    return {
      autenticado: false,
      fallbackLocal: false,
      erro: 'Falha ao verificar sessão no servidor.',
    };
  }
}

export async function renovarSessaoFirebaseServidor(): Promise<{
  autenticado: boolean;
  fallbackLocal?: boolean;
  sessaoExpirada?: boolean;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { autenticado: false, fallbackLocal: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'renovar_custom_token' }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      const msg = String(
        data?.erro || 'FIREBASE_SERVICE_ACCOUNT_JSON não configurado no servidor.'
      );
      registrarErroFirebaseAuth(msg);
      return { autenticado: false, fallbackLocal: true, erro: msg };
    }
    if (resp.status === 503 || data?.configurado === false) {
      const msg = String(
        data?.erro || 'FIREBASE_SERVICE_ACCOUNT_JSON não configurado no servidor.'
      );
      registrarErroFirebaseAuth(msg);
      return { autenticado: false, fallbackLocal: false, erro: msg };
    }
    if (resp.status === 401 || resp.status === 403) {
      const msg = String(
        data?.customTokenErro || data?.erro || 'Sessão de servidor expirada. Faça login novamente.'
      );
      registrarErroFirebaseAuth(msg);
      return {
        autenticado: false,
        fallbackLocal: false,
        sessaoExpirada: true,
        erro: msg,
      };
    }
    if (!resp.ok || !data?.autenticado || !data?.customToken) {
      const msg = String(
        data?.customTokenErro || data?.erro || 'Sessão de servidor expirada. Faça login novamente.'
      );
      registrarErroFirebaseAuth(msg);
      return {
        autenticado: false,
        fallbackLocal: false,
        erro: msg,
      };
    }
    const fb = await autenticarFirebaseComCustomToken(
      String(data.customToken),
      typeof data?.firebaseProjectId === 'string' ? data.firebaseProjectId : undefined
    );
    if (!fb.ok) {
      return {
        autenticado: false,
        fallbackLocal: false,
        erro: fb.erro || 'Falha ao autenticar token no Firebase.',
      };
    }
    return { autenticado: true, fallbackLocal: false };
  } catch {
    return {
      autenticado: false,
      fallbackLocal: false,
      erro: 'Falha de conexão ao renovar token Firebase.',
    };
  }
}

export async function validarSessaoMasterServidor(
  tokenUrl?: string | null
): Promise<{ validado: boolean; erroRede?: boolean }> {
  if (typeof window === 'undefined') return { validado: false };
  try {
    const tokenLimpo = tokenUrl ? String(tokenUrl).trim() : '';
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        tokenLimpo
          ? { acao: 'validar_master_token', token: tokenLimpo }
          : { acao: 'checar_sessao_master' }
      ),
    });
    if (!resp.ok) {
      return { validado: false, erroRede: resp.status >= 500 };
    }
    const data = await resp.json().catch(() => ({}));
    return { validado: Boolean(data?.validado) };
  } catch {
    return { validado: false, erroRede: true };
  }
}

export async function encerrarSessaoServidor(): Promise<void> {
  limparUltimoErroFirebaseAuth();
  if (typeof window === 'undefined') return;
  try {
    await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'logout_sessao' }),
    }).catch(() => {});
  } catch {}
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {}
}

export async function registrarTokenMotoboyServidor(
  pedido: PedidoDelivery,
  motoboyToken: string,
  motoboyTokenExpiraEm: number
): Promise<{ ok: boolean; conflitoOutraLoja?: boolean; erro?: string }> {
  if (typeof window === 'undefined' || !pedido?.id || !motoboyToken) {
    return { ok: false, erro: 'Dados insuficientes para registrar token do motoboy.' };
  }
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        acao: 'registrar_token_motoboy',
        pedidoId: pedido.id,
        numeroPedido: pedido.numeroPedido,
        motoboyToken,
        motoboyTokenExpiraEm,
        codigoEntregaPin: pedido.codigoEntregaPin || '',
        pedidoCompleto: pedido,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      ok: Boolean(resp.ok && data?.sucesso),
      conflitoOutraLoja: Boolean(data?.conflitoOutraLoja),
      erro: data?.erro,
    };
  } catch (err: any) {
    return { ok: false, erro: err?.message || 'Falha de rede ao registrar token do motoboy.' };
  }
}

export async function atualizarPagamentoPedidoServidor(
  pedido: PedidoDelivery,
  pagamentoConfirmado: boolean
): Promise<{ ok: boolean; erro?: string }> {
  if (typeof window === 'undefined' || !pedido?.id) {
    return { ok: false, erro: 'Pedido inválido.' };
  }
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        acao: 'atualizar_pagamento_pedido',
        pedidoId: pedido.id,
        pagamentoConfirmado,
        codigoEntregaPin: pedido.codigoEntregaPin || '',
        pedidoCompleto: { ...pedido, pagamentoConfirmado },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      ok: Boolean(resp.ok && data?.sucesso),
      erro: data?.erro,
    };
  } catch (err: any) {
    return { ok: false, erro: err?.message || 'Falha de rede ao atualizar pagamento.' };
  }
}

export async function atualizarStatusPedidoServidor(
  pedido: PedidoDelivery
): Promise<{ ok: boolean; erro?: string }> {
  if (typeof window === 'undefined' || !pedido?.id || !pedido?.status) {
    return { ok: false, erro: 'Dados do pedido inválidos.' };
  }
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        acao: 'atualizar_status_pedido',
        pedidoId: pedido.id,
        status: pedido.status,
        motivoCancelamento: pedido.motivoCancelamento,
        motoboyToken: pedido.motoboyToken,
        motoboyTokenExpiraEm: pedido.motoboyTokenExpiraEm,
        entregadorNome: pedido.entregadorNome,
        pagamentoConfirmado: pedido.pagamentoConfirmado,
        dataFinalizacao: pedido.dataFinalizacao,
        horaFinalizacao: pedido.horaFinalizacao,
        entregueEmTimestamp: pedido.entregueEmTimestamp,
        pedidoCompleto: pedido,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    return {
      ok: Boolean(resp.ok && data?.sucesso),
      erro: data?.erro,
    };
  } catch (err: any) {
    return { ok: false, erro: err?.message || 'Falha de rede ao atualizar status.' };
  }
}

export async function buscarPedidoMotoboyServidor(
  numeroPedido: string,
  motoboyToken: string,
  pedidoId?: string,
  lojaRef?: string
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  expirado?: boolean;
  cancelado?: boolean;
  pedido?: PedidoDelivery;
  loja?: Partial<Supermercado> | null;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ acao: 'buscar_pedido', pedidoId, numeroPedido, motoboyToken, lojaRef }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return {
        fallbackLocal: false,
        sucesso: false,
        expirado: Boolean(data?.expirado),
        cancelado: Boolean(data?.cancelado),
        erro: data?.erro || 'Pedido de entrega não encontrado.',
      };
    }
    return {
      fallbackLocal: false,
      sucesso: true,
      pedido: data.pedido as PedidoDelivery,
      loja: (data.loja as Partial<Supermercado>) || null,
    };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function confirmarPinEntregaMotoboyServidor(
  pedidoId: string,
  numeroPedido: string,
  motoboyToken: string,
  pin: string
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  bloqueado?: boolean;
  tentativasPinEntrega?: number;
  pedido?: PedidoDelivery;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ acao: 'confirmar_pin', pedidoId, numeroPedido, motoboyToken, pin }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return {
        fallbackLocal: false,
        sucesso: false,
        bloqueado: Boolean(data?.bloqueado || resp.status === 429),
        tentativasPinEntrega:
          typeof data?.tentativasPinEntrega === 'number' ? data.tentativasPinEntrega : undefined,
        erro: data?.erro || 'PIN incorreto.',
      };
    }
    return {
      fallbackLocal: false,
      sucesso: true,
      pedido: data.pedido as PedidoDelivery | undefined,
    };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function registrarChegadaMotoboyServidor(
  pedidoId: string,
  numeroPedido: string,
  motoboyToken: string
): Promise<{ fallbackLocal?: boolean; sucesso: boolean; erro?: string }> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
    const resp = await fetch('/api/motoboy', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ acao: 'chegou_endereco', pedidoId, numeroPedido, motoboyToken }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    return {
      fallbackLocal: false,
      sucesso: Boolean(resp.ok && data?.sucesso),
      erro: data?.erro,
    };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export interface ComprovantePedidoCliente {
  pedidoId: string;
  codigoEntregaPin: string;
}

export interface MetaPromocaoPedidoCliente {
  cupomCodigo?: string;
  cashbackUsado?: number;
  cashbackGerado?: number;
}

export async function criarPedidoClienteServidor(
  lojaId: string,
  pedido: PedidoDelivery,
  metaPromocao?: MetaPromocaoPedidoCliente
): Promise<{ fallbackLocal?: boolean; sucesso: boolean; pedido?: PedidoDelivery; erro?: string }> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'criar_pedido',
        lojaId,
        pedido,
        ...(metaPromocao ? { metaPromocao } : {}),
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso || !data?.pedido) {
      return { fallbackLocal: false, sucesso: false, erro: data?.erro || 'Não foi possível criar o pedido.' };
    }
    return { fallbackLocal: false, sucesso: true, pedido: data.pedido as PedidoDelivery };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function consultarMeusPedidosClienteServidor(
  lojaId: string,
  comprovantes: ComprovantePedidoCliente[]
): Promise<{ fallbackLocal?: boolean; sucesso: boolean; pedidos: PedidoDelivery[] }> {
  if (typeof window === 'undefined' || !lojaId || comprovantes.length === 0) {
    return { sucesso: true, pedidos: [] };
  }
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'consultar_meus_pedidos', lojaId, comprovantes }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false, pedidos: [] };
    }
    if (!resp.ok || !data?.sucesso) {
      return { fallbackLocal: false, sucesso: false, pedidos: [] };
    }
    return {
      fallbackLocal: false,
      sucesso: true,
      pedidos: Array.isArray(data.pedidos) ? (data.pedidos as PedidoDelivery[]) : [],
    };
  } catch {
    return { fallbackLocal: true, sucesso: false, pedidos: [] };
  }
}

export async function cancelarMeuPedidoClienteServidor(
  lojaId: string,
  pedidoId: string,
  codigoEntregaPin: string,
  motivo: string
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  bloqueadoRegra?: boolean;
  statusAtual?: string;
  pedido?: PedidoDelivery;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'cancelar_meu_pedido',
        lojaId,
        pedidoId,
        codigoEntregaPin,
        motivo,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return {
        fallbackLocal: false,
        sucesso: false,
        bloqueadoRegra: Boolean(data?.bloqueadoRegra),
        statusAtual: data?.statusAtual,
        erro: data?.erro || 'Não foi possível cancelar o pedido.',
      };
    }
    return {
      fallbackLocal: false,
      sucesso: true,
      pedido: data.pedido as PedidoDelivery | undefined,
    };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function excluirMeusDadosClienteServidor(
  lojaId: string,
  comprovantes: ComprovantePedidoCliente[]
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  possuiPedidoEmAndamento?: boolean;
  anonimizados?: number;
  erro?: string;
}> {
  if (typeof window === 'undefined' || !lojaId || comprovantes.length === 0) {
    return { sucesso: true, anonimizados: 0 };
  }
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'excluir_meus_dados', lojaId, comprovantes }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return {
        fallbackLocal: false,
        sucesso: false,
        possuiPedidoEmAndamento: Boolean(data?.possuiPedidoEmAndamento),
        erro: data?.erro || 'Não foi possível excluir os dados dos pedidos no momento.',
      };
    }
    return {
      fallbackLocal: false,
      sucesso: true,
      anonimizados: Number(data.anonimizados || 0),
    };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function avaliarPedidoClienteServidor(
  lojaId: string,
  pedidoId: string,
  codigoEntregaPin: string,
  nota: number,
  comentario?: string
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  avaliacao?: {
    id: string;
    pedidoId: string;
    numeroPedido: number;
    clienteNome: string;
    clienteTelefone?: string;
    nota: number;
    comentario?: string;
    criadoEm: string;
    timestamp: number;
  };
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'avaliar_pedido',
        lojaId,
        pedidoId,
        codigoEntregaPin,
        nota,
        comentario: comentario || '',
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return { fallbackLocal: false, sucesso: false, erro: data?.erro || 'Não foi possível enviar sua avaliação.' };
    }
    return { fallbackLocal: false, sucesso: true, avaliacao: data.avaliacao };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

export async function chamarGarcomMesaServidor(
  lojaId: string,
  dados: {
    mesaNumero: number;
    tipo: 'garcom' | 'conta';
    clienteNome?: string;
    observacao?: string;
  }
): Promise<{
  fallbackLocal?: boolean;
  sucesso: boolean;
  chamado?: {
    id: string;
    mesaNumero: number;
    tipo: 'garcom' | 'conta';
    clienteNome?: string;
    observacao?: string;
    criadoEm: string;
    timestamp: number;
    status: 'pendente' | 'atendido';
  };
  erro?: string;
}> {
  if (typeof window === 'undefined') return { fallbackLocal: true, sucesso: false };
  try {
    const resp = await fetch('/api/cliente-delivery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'chamar_garcom',
        lojaId,
        mesaNumero: dados.mesaNumero,
        tipo: dados.tipo,
        clienteNome: dados.clienteNome || '',
        observacao: dados.observacao || '',
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 503 || data?.configurado === false) {
      return { fallbackLocal: true, sucesso: false };
    }
    if (!resp.ok || !data?.sucesso) {
      return { fallbackLocal: false, sucesso: false, erro: data?.erro || 'Não foi possível chamar o garçom agora.' };
    }
    return { fallbackLocal: false, sucesso: true, chamado: data.chamado };
  } catch {
    return { fallbackLocal: true, sucesso: false };
  }
}

// =============================================================================
// GESTORES DE REDE / FRANQUIAS (Multi-Lojas)
// =============================================================================

async function obterHeadersAuthMaster(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const idToken = await auth?.currentUser?.getIdToken();
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
  } catch {
    // prossegue apenas com cookie HttpOnly em_usuario_auth
  }
  return headers;
}

export async function listarGestoresRedeServidor(): Promise<{
  ok: boolean;
  gestores: GestorRedeLojas[];
  erro?: string;
}> {
  if (typeof window === 'undefined') return { ok: false, gestores: [] };
  try {
    const headers = await obterHeadersAuthMaster();
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ acao: 'listar_gestores_rede' }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data?.ok) {
      return {
        ok: false,
        gestores: [],
        erro: String(data?.erro || 'Não foi possível carregar os acessos multi-lojas.'),
      };
    }
    return {
      ok: true,
      gestores: Array.isArray(data.gestores) ? (data.gestores as GestorRedeLojas[]) : [],
    };
  } catch {
    return { ok: false, gestores: [], erro: 'Falha de conexão ao listar acessos multi-lojas.' };
  }
}

export async function salvarGestorRedeServidor(payload: {
  id?: string;
  nome: string;
  usuario: string;
  senha?: string;
  lojasPermitidas: string[];
  ativo: boolean;
  regenerarToken?: boolean;
}): Promise<{ ok: boolean; gestor?: GestorRedeLojas; erro?: string }> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const headers = await obterHeadersAuthMaster();
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ acao: 'salvar_gestor_rede', ...payload }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data?.ok || !data?.gestor) {
      return { ok: false, erro: String(data?.erro || 'Não foi possível salvar o acesso multi-lojas.') };
    }
    return { ok: true, gestor: data.gestor as GestorRedeLojas };
  } catch {
    return { ok: false, erro: 'Falha de conexão ao salvar acesso multi-lojas.' };
  }
}

export async function excluirGestorRedeServidor(id: string): Promise<{ ok: boolean; erro?: string }> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const headers = await obterHeadersAuthMaster();
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ acao: 'excluir_gestor_rede', id }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data?.ok) {
      return { ok: false, erro: String(data?.erro || 'Não foi possível excluir o acesso multi-lojas.') };
    }
    return { ok: true };
  } catch {
    return { ok: false, erro: 'Falha de conexão ao excluir acesso multi-lojas.' };
  }
}

export async function validarRedeServidor(tokenUrl?: string | null): Promise<{
  fallbackLocal?: boolean;
  validado: boolean;
  erroRede?: boolean;
  gestor?: { id: string; nome: string; lojasPermitidas: string[] };
  lojas?: Supermercado[];
  erro?: string;
}> {
  if (typeof window === 'undefined') return { validado: false };
  try {
    const tokenLimpo = tokenUrl ? String(tokenUrl).trim() : '';
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        tokenLimpo
          ? { acao: 'validar_rede_token', token: tokenLimpo }
          : { acao: 'checar_sessao_rede' }
      ),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true, validado: false };
    }
    if (resp.ok && data?.validado && data?.gestor) {
      return {
        fallbackLocal: false,
        validado: true,
        gestor: data.gestor as { id: string; nome: string; lojasPermitidas: string[] },
        lojas: Array.isArray(data.lojas) ? (data.lojas as Supermercado[]) : [],
      };
    }
    return {
      fallbackLocal: false,
      validado: false,
      erroRede: resp.status >= 500,
      erro: String(data?.erro || 'Link multi-lojas inválido.'),
    };
  } catch {
    return {
      fallbackLocal: false,
      validado: false,
      erroRede: true,
      erro: 'Falha de conexão com o servidor ao validar acesso multi-lojas.',
    };
  }
}

export async function autenticarGestorRedeServidor(
  usuario: string,
  senha: string,
  tokenFallback?: string | null
): Promise<{
  fallbackLocal?: boolean;
  autenticado?: boolean;
  bloqueado?: boolean;
  segundosRestantes?: number;
  tentativas?: number;
  erro?: string;
  firebaseAuthErro?: string;
  sessaoId?: string;
  gestor?: { id: string; nome: string; lojasPermitidas: string[] };
  lojaInicial?: Supermercado;
  lojas?: Supermercado[];
}> {
  if (typeof window === 'undefined') return { autenticado: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'autenticar_gestor_rede',
        usuario,
        senha,
        ...(tokenFallback ? { token: tokenFallback } : {}),
        dispositivoInfo: obterDescricaoDispositivo(),
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (deveUsarFallbackLocalDev(resp, data)) {
      return { fallbackLocal: true };
    }
    if (!resp.ok) {
      return {
        fallbackLocal: false,
        autenticado: false,
        bloqueado: Boolean(data?.bloqueado || resp.status === 429),
        segundosRestantes:
          typeof data?.segundosRestantes === 'number' ? data.segundosRestantes : undefined,
        tentativas: typeof data?.tentativas === 'number' ? data.tentativas : undefined,
        erro: String(data?.erro || 'Usuário ou senha inválidos.'),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    return {
      fallbackLocal: false,
      autenticado: Boolean(data?.autenticado),
      sessaoId: typeof data?.sessaoId === 'string' ? data.sessaoId : undefined,
      gestor: data?.gestor as { id: string; nome: string; lojasPermitidas: string[] } | undefined,
      lojaInicial: data?.lojaInicial as Supermercado | undefined,
      lojas: Array.isArray(data?.lojas) ? (data.lojas as Supermercado[]) : [],
      ...(firebaseAuthErro ? { firebaseAuthErro } : {}),
    };
  } catch {
    return {
      fallbackLocal: false,
      autenticado: false,
      erro: 'Falha de conexão com o servidor ao autenticar.',
    };
  }
}

export async function trocarLojaGestorRedeServidor(lojaId: string): Promise<{
  ok: boolean;
  revogadoOuExpirado?: boolean;
  loja?: Supermercado;
  lojasPermitidas?: string[];
  firebaseAuthErro?: string;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'trocar_loja_gestor_rede', lojaId }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data?.ok) {
      return {
        ok: false,
        revogadoOuExpirado: resp.status === 401 || (resp.status === 403 && data?.autenticado === false),
        erro: String(data?.erro || 'Não foi possível trocar para esta loja.'),
      };
    }
    const firebaseAuthErro = await resolverCustomTokenServidor(data);
    if (firebaseAuthErro) {
      return {
        ok: false,
        firebaseAuthErro,
        erro: `Falha ao autenticar na loja selecionada: ${firebaseAuthErro}`,
      };
    }
    return {
      ok: true,
      loja: data?.loja as Supermercado | undefined,
      lojasPermitidas: Array.isArray(data?.lojasPermitidas)
        ? data.lojasPermitidas.map((x) => String(x))
        : undefined,
    };
  } catch {
    return { ok: false, erro: 'Falha de conexão ao trocar de loja.' };
  }
}

// =============================================================================
// TEMA DA TELA DE LOGIN / CAMPANHA DO MÊS
// =============================================================================

export async function obterTemaLoginServidor(): Promise<{
  ok: boolean;
  tema: TemaLoginCampanha;
}> {
  if (typeof window === 'undefined') return { ok: false, tema: TEMA_LOGIN_PADRAO };
  try {
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'obter_tema_login' }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (resp.ok && data?.ok && data?.tema && typeof data.tema === 'object') {
      const tema = normalizarTemaLogin(data.tema as Partial<TemaLoginCampanha>);
      salvarTemaLoginCacheLocal(tema);
      return { ok: true, tema };
    }
    return { ok: false, tema: TEMA_LOGIN_PADRAO };
  } catch {
    return { ok: false, tema: TEMA_LOGIN_PADRAO };
  }
}

export async function salvarTemaLoginServidor(tema: TemaLoginCampanha): Promise<{
  ok: boolean;
  tema?: TemaLoginCampanha;
  erro?: string;
}> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const headers = await obterHeadersAuthMaster();
    const temaNormalizado = normalizarTemaLogin(tema);
    const resp = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ acao: 'salvar_tema_login', tema: temaNormalizado }),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || !data?.ok || !data?.tema) {
      return {
        ok: false,
        erro: String(data?.erro || 'Não foi possível salvar o tema da tela de login.'),
      };
    }
    const temaSalvo = normalizarTemaLogin(data.tema as Partial<TemaLoginCampanha>);
    salvarTemaLoginCacheLocal(temaSalvo);
    return { ok: true, tema: temaSalvo };
  } catch {
    return { ok: false, erro: 'Falha de conexão ao salvar o tema da tela de login.' };
  }
}
