import { doc, setDoc, updateDoc, onSnapshot, getDoc, deleteDoc, collection, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { safeLocalStorageSet } from './safeStorage';
import { SessaoUsuario, SessaoAtivaDoc } from '../types';

// Detecta nome amigável do dispositivo
export function obterDescricaoDispositivo(): string {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'Dispositivo Desconhecido';
  const ua = navigator.userAgent;

  let os = 'Dispositivo';
  if (/android/i.test(ua)) os = '📱 Celular/Tablet Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = '🍎 iPhone/iPad Apple';
  else if (/windows/i.test(ua)) os = '💻 Computador Windows';
  else if (/macintosh|mac os x/i.test(ua)) os = '🖥️ Computador Mac';
  else if (/linux/i.test(ua)) os = '🐧 Computador Linux';

  let browser = '';
  if (/edge|edg/i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';

  return browser ? `${os} (${browser})` : os;
}

// Gera token único para a sessão do dispositivo
export function gerarSessaoToken(): string {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  const devicePart = (typeof navigator !== 'undefined' ? (navigator.userAgent.length % 999).toString(36) : 'dev');
  return `sess_${time}_${random}_${devicePart}`;
}

// Canal de comunicação entre abas no mesmo navegador
let sessionBroadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    sessionBroadcastChannel = new BroadcastChannel('supermercado_session_channel');
  }
} catch (e) {
  // Fallback
}

// Gera a chave única de identificação da conta
export function obterUserKey(sessao?: Partial<SessaoUsuario>): string {
  if (!sessao) return 'user_anonimo';
  if (sessao.tipo === 'dona_app') {
    return 'user_master';
  }
  if (sessao.tipo === 'admin_loja') {
    return `admin_loja_${sessao.lojaId || 'default'}`;
  }
  if (sessao.tipo === 'caixa') {
    return `operador_${sessao.lojaId || 'loja'}_${sessao.operadorId || 'caixa_default'}`;
  }
  return 'user_anonimo';
}

// Registra a nova sessão ativa no Firestore e desautoriza sessões anteriores deste mesmo usuário
export async function registrarSessaoAtivaNoFirestore(
  sessao: SessaoUsuario,
  sessaoToken: string,
  opcoes?: { jaRegistradoNoServidor?: boolean }
): Promise<boolean> {
  if (!sessao) return false;
  const userKey = sessao.userKey || obterUserKey(sessao);
  const infoAparelho = obterDescricaoDispositivo();
  
  // Salva localmente o token e userKey de forma segura
  safeLocalStorageSet('sessao_ativa_token', sessaoToken);
  safeLocalStorageSet('sessao_ativa_user_key', userKey);

  // Notifica outras abas locais
  if (sessionBroadcastChannel) {
    try {
      sessionBroadcastChannel.postMessage({
        type: 'NEW_LOGIN',
        userKey,
        sessaoToken,
        dispositivo: infoAparelho,
      });
    } catch (e) {}
  }

  try {
    const docRef = doc(db, 'sessoes_ativas', userKey);
    const agoraIso = new Date().toISOString();
    const payload: SessaoAtivaDoc = {
      userKey,
      sessaoToken,
      tipo: sessao.tipo,
      usuarioNome: sessao.operadorNome || sessao.lojaNome || 'Proprietário(a) do App',
      lojaId: sessao.lojaId || '',
      lojaNome: sessao.lojaNome || '',
      operadorId: sessao.operadorId || '',
      cargo:
        sessao.operadorCargo ||
        (sessao.tipo === 'dona_app' ? 'Dono / Master' : sessao.tipo === 'admin_loja' ? 'Admin da Loja' : 'Operador'),
      dataLogin: agoraIso,
      ultimaAtividade: agoraIso,
      dispositivoInfo: infoAparelho,
      revogada: false,
      motivoInvalidacao: '',
    };

    await setDoc(docRef, payload);
    console.log(`🔒 Sessão única ativada no Firestore para [${userKey}] com token [${sessaoToken}] no ${infoAparelho}`);
    return true;
  } catch (err) {
    console.warn('Aviso: Falha ao registrar sessão ativa no Firestore (operando em modo offline local):', err);
    return Boolean(opcoes?.jaRegistradoNoServidor);
  }
}

/** Avalia se um snapshot remoto de `sessoes_ativas` deve desconectar o dispositivo atual (ignora snapshots em cache). */
export function avaliarSnapshotSessaoAtiva(params: {
  data: SessaoAtivaDoc | null | undefined;
  fromCache: boolean;
  sessaoTokenAtual: string;
}): { desconectar: boolean; motivo?: string } {
  const { data, fromCache, sessaoTokenAtual } = params;
  if (!data || fromCache) {
    return { desconectar: false };
  }
  if (data.revogada) {
    return {
      desconectar: true,
      motivo:
        data.motivoInvalidacao ||
        'Sua senha foi alterada ou sua sessão foi encerrada por segurança. Faça login novamente.',
    };
  }
  if (data.sessaoToken && data.sessaoToken !== sessaoTokenAtual) {
    return {
      desconectar: true,
      motivo:
        data.motivoInvalidacao ||
        `Você foi desconectado porque esta conta acabou de ser acessada em outro dispositivo (${
          data.dispositivoInfo || 'Outro aparelho'
        }). Para sua segurança, não é permitido o mesmo usuário conectado em dois aparelhos simultaneamente.`,
    };
  }
  return { desconectar: false };
}

// Ouve em tempo real o documento da sessão. Se outro aparelho fizer login com esta mesma conta, o token muda e este aparelho é desconectado!
export function monitorarSessaoUnicaDispositivo(
  userKey: string,
  sessaoTokenAtual: string,
  onDesconectarPorConcorrencia: (motivo: string) => void,
  opcoes?: { monitorarFirestore?: boolean }
): () => void {
  if (!userKey || !sessaoTokenAtual) {
    return () => {};
  }

  // Listener para outras abas locais
  const handleBroadcastMessage = (event: MessageEvent) => {
    if (event.data && event.data.type === 'NEW_LOGIN') {
      if (event.data.userKey === userKey && event.data.sessaoToken !== sessaoTokenAtual) {
        console.warn(`🛑 Sessão invalidada via Broadcast! Conta acessada em outra aba/dispositivo.`);
        onDesconectarPorConcorrencia(
          `Você foi desconectado porque esta conta acabou de ser acessada em outro dispositivo (${event.data.dispositivo || 'Outro aparelho'}). Para sua segurança, não é permitido o mesmo usuário conectado em dois aparelhos simultaneamente.`
        );
      }
    } else if (event.data && event.data.type === 'SESSION_REVOKED') {
      if (event.data.userKey === userKey) {
        onDesconectarPorConcorrencia(
          event.data.motivo || 'Sua senha foi alterada ou sua sessão foi encerrada por segurança. Faça login novamente.'
        );
      }
    }
  };

  if (sessionBroadcastChannel) {
    sessionBroadcastChannel.addEventListener('message', handleBroadcastMessage);
  }

  if (opcoes?.monitorarFirestore === false) {
    return () => {
      if (sessionBroadcastChannel) {
        sessionBroadcastChannel.removeEventListener('message', handleBroadcastMessage);
      }
    };
  }

  try {
    const docRef = doc(db, 'sessoes_ativas', userKey);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        const res = avaliarSnapshotSessaoAtiva({
          data: snapshot.exists() ? (snapshot.data() as SessaoAtivaDoc) : null,
          fromCache: Boolean(snapshot.metadata?.fromCache),
          sessaoTokenAtual,
        });
        if (res.desconectar && res.motivo) {
          console.warn(`🛑 Sessão invalidada para [${userKey}].`);
          onDesconectarPorConcorrencia(res.motivo);
        }
      },
      (error) => {
        // Fallback silencioso se offline
        console.warn('Monitoramento de sessão em espera (offline):', error);
      }
    );

    return () => {
      unsubscribe();
      if (sessionBroadcastChannel) {
        sessionBroadcastChannel.removeEventListener('message', handleBroadcastMessage);
      }
    };
  } catch (err) {
    console.warn('Erro ao inicializar monitoramento de sessão única:', err);
    return () => {
      if (sessionBroadcastChannel) {
        sessionBroadcastChannel.removeEventListener('message', handleBroadcastMessage);
      }
    };
  }
}

// Encerra a sessão ativa ao fazer logout
export async function encerrarSessaoAtivaNoFirestore(userKey: string, sessaoTokenAtual: string): Promise<void> {
  try {
    localStorage.removeItem('sessao_ativa_token');
    localStorage.removeItem('sessao_ativa_user_key');
    const docRef = doc(db, 'sessoes_ativas', userKey);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists()) {
        const data = snap.data() as SessaoAtivaDoc;
        if (data.sessaoToken === sessaoTokenAtual) {
          tx.delete(docRef);
        }
      }
    });
  } catch (e) {
    console.warn('Aviso ao encerrar sessão no Firestore:', e);
  }
}

// Invalida imediatamente qualquer sessão ativa de uma conta (por troca de senha ou desconexão remota)
export async function invalidarSessaoPorSeguranca(userKey: string, motivo: string): Promise<void> {
  if (!userKey) return;
  const motivoLimpo = (motivo || 'Sua senha foi alterada. Faça login novamente.').slice(0, 280);

  // 1. Notifica abas no mesmo navegador imediatamente
  if (sessionBroadcastChannel) {
    try {
      sessionBroadcastChannel.postMessage({
        type: 'SESSION_REVOKED',
        userKey,
        motivo: motivoLimpo,
      });
    } catch {}
  }

  // 2. Se for a própria sessão atual nesta aba, limpa tokens locais
  try {
    const localKey = localStorage.getItem('sessao_ativa_user_key');
    if (localKey === userKey) {
      localStorage.removeItem('sessao_ativa_token');
      localStorage.removeItem('sessao_ativa_user_key');
    }
  } catch {}

  // 3. Atualiza documento no Firestore para derrubar outros dispositivos em tempo real via onSnapshot
  try {
    const docRef = doc(db, 'sessoes_ativas', userKey);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists()) {
        const atual = snap.data() as SessaoAtivaDoc;
        tx.set(docRef, {
          ...atual,
          sessaoToken: `REVOGADA_${Date.now()}`,
          revogada: true,
          motivoInvalidacao: motivoLimpo,
          ultimaAtividade: new Date().toISOString(),
        });
      } else {
        tx.set(
          docRef,
          {
            userKey,
            sessaoToken: `REVOGADA_${Date.now()}`,
            revogada: true,
            motivoInvalidacao: motivoLimpo,
            ultimaAtividade: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    });
  } catch (err) {
    console.warn('Aviso ao invalidar sessão no Firestore:', err);
  }
}

export async function invalidarSessoesLojaPorTrocaSenha(
  lojaId: string,
  operadoresIds: string[] = [],
  motivo = 'A senha desta conta foi alterada. Por segurança, sua sessão foi encerrada automaticamente. Faça login novamente com a nova senha.'
): Promise<void> {
  if (!lojaId) return;
  const alvos = [`admin_loja_${lojaId}`, ...operadoresIds.map((opId) => `operador_${lojaId}_${opId}`)];
  await Promise.all(alvos.map((key) => invalidarSessaoPorSeguranca(key, motivo)));
}

// Atualiza o carimbo de presença em tempo real da sessão ativa (heartbeat leve)
export async function atualizarHeartbeatSessaoAtiva(userKey: string, sessaoTokenEsperado?: string): Promise<void> {
  if (!userKey) return;
  try {
    const docRef = doc(db, 'sessoes_ativas', userKey);
    const tokenLocal =
      sessaoTokenEsperado ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('sessao_ativa_token') || '' : '');
    if (tokenLocal) {
      const snap = await getDoc(docRef);
      if (!snap.exists()) return;
      const atual = snap.data() as SessaoAtivaDoc;
      if (atual.revogada || (atual.sessaoToken && atual.sessaoToken !== tokenLocal)) {
        return;
      }
    }
    await updateDoc(docRef, {
      ultimaAtividade: new Date().toISOString(),
    });
  } catch {
    // Falha silenciosa se offline ou se o documento não existir mais
  }
}

// Monitora todas as sessões ativas em tempo real (para a Central de Auditoria do Dono/Master)
export function monitorarTodasSessoesAtivas(onChange: (sessoes: SessaoAtivaDoc[]) => void): () => void {
  try {
    const colRef = collection(db, 'sessoes_ativas');
    return onSnapshot(
      colRef,
      (snap) => {
        const lista: SessaoAtivaDoc[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as SessaoAtivaDoc;
          if (d && !d.revogada && !String(d.sessaoToken || '').startsWith('REVOGADA_')) {
            lista.push({ ...d, userKey: d.userKey || docSnap.id });
          }
        });
        lista.sort((a, b) => String(b.dataLogin || '').localeCompare(String(a.dataLogin || '')));
        onChange(lista);
      },
      (err) => {
        console.warn('Monitoramento global de sessões indisponível:', err);
        onChange([]);
      }
    );
  } catch {
    onChange([]);
    return () => {};
  }
}
