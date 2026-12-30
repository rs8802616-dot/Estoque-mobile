import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Supermercado, OperadorCaixa, SessaoUsuario, TemaLoginCampanha } from '../types';
import {
  MIN_CARACTERES_SENHA,
  MAX_TENTATIVAS_LOGIN,
  MINUTOS_BLOQUEIO_LOGIN,
  TEMPO_BLOQUEIO_LOGIN_MS,
  criarHashComSalt,
  verificarSenhaComHash,
  validarPoliticaSenha,
  registrarAuditoriaLogin,
  obterChavesLockout,
} from '../utils/security';
import {
  autenticarGestorRedeServidor,
  autenticarLojaServidor,
  autenticarMasterServidor,
  autenticarOperadorServidor,
  checarStatusLockoutServidor,
  obterTemaLoginServidor,
  redefinirSenhaRevogadaServidor,
} from '../lib/authClient';
import {
  calcularCorTextoContraste,
  hidratarImagemTemaLoginLocal,
  lerTemaLoginCacheLocal,
} from '../utils/temaLoginUtils';

interface TelaLoginProps {
  visivel: boolean;
  listaSupermercados: Supermercado[];
  onLoginSucesso: (sessao: SessaoUsuario) => void;
  senhaMasterPadrao?: string;
  onAbrirCardapioCliente?: () => void;
  modoPortal?: 'master' | 'loja' | 'rede';
  gestorRedePortal?: { id: string; nome: string; lojas: Supermercado[] } | null;
  tokenRedePortal?: string | null;
  lojaAlvo?: Supermercado | null;
  painelAlvo?: string | null;
  avisoSessaoEncerrada?: string | null;
  onLimparAvisoSessaoEncerrada?: () => void;
  onRedefinirSenhaLojaRevogada?: (
    lojaId: string,
    senhaHash: string,
    senhaSalt: string,
    jaPersistidoNoServidor?: boolean
  ) => void;
}

export const TelaLogin: React.FC<TelaLoginProps> = ({
  visivel,
  listaSupermercados,
  onLoginSucesso,
  modoPortal = 'loja',
  gestorRedePortal = null,
  tokenRedePortal = null,
  lojaAlvo = null,
  painelAlvo = null,
  avisoSessaoEncerrada = null,
  onLimparAvisoSessaoEncerrada,
  onRedefinirSenhaLojaRevogada,
}) => {
  const isMasterMode = modoPortal === 'master';
  const isRedeMode = modoPortal === 'rede';
  const isPainelRestritoEquipe = Boolean(painelAlvo && painelAlvo !== 'admin');
  const escopoLockout = isMasterMode
    ? 'master'
    : isRedeMode
    ? `rede_${gestorRedePortal?.id || 'portal'}`
    : lojaAlvo?.id || 'global';
  const chavesLockout = obterChavesLockout(escopoLockout);

  const [usuarioOuCpf, setUsuarioOuCpf] = useState<string>('');
  const [senhaOuPin, setSenhaOuPin] = useState<string>('');
  const [senhaVisivel, setSenhaVisivel] = useState<boolean>(false);
  const [erro, setErro] = useState<string>('');
  const [carregando, setCarregando] = useState<boolean>(false);
  const [temaLogin, setTemaLogin] = useState<TemaLoginCampanha>(() => lerTemaLoginCacheLocal());

  React.useEffect(() => {
    if (!visivel) return;
    let ativo = true;
    void hidratarImagemTemaLoginLocal().then((imgLocal) => {
      if (!ativo || !imgLocal) return;
      setTemaLogin((prev) => (prev.imagemUrl ? prev : { ...prev, imagemUrl: imgLocal }));
    });
    obterTemaLoginServidor()
      .then((res) => {
        if (ativo && res?.ok && res?.tema) {
          setTemaLogin(res.tema);
        }
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [visivel]);

  // Estados para quando a senha da loja foi revogada pelo Dono (senha_revogada: true)
  const [novaSenhaRevogada, setNovaSenhaRevogada] = useState<string>('');
  const [confirmarSenhaRevogada, setConfirmarSenhaRevogada] = useState<string>('');
  const [forcarTelaRedefinicao, setForcarTelaRedefinicao] = useState<boolean>(false);
  const [senhaAtualParaReset, setSenhaAtualParaReset] = useState<string>('');

  // Estados de proteção contra força bruta (5 tentativas / 15 minutos, inclusive Master)
  const [tentativasFalhas, setTentativasFalhas] = useState<number>(() => {
    const salvo =
      localStorage.getItem(chavesLockout.tentativas) ||
      (!isMasterMode && !lojaAlvo?.id ? localStorage.getItem('tentativas_falhas_login') : null);
    return salvo ? parseInt(salvo, 10) || 0 : 0;
  });
  const [bloqueadoAte, setBloqueadoAte] = useState<number | null>(() => {
    const salvo =
      localStorage.getItem(chavesLockout.bloqueioTs) ||
      (!isMasterMode && !lojaAlvo?.id ? localStorage.getItem('bloqueio_login_timestamp') : null);
    if (salvo) {
      const ts = parseInt(salvo, 10);
      if (ts > Date.now()) return ts;
    }
    return null;
  });
  const [segundosRestantes, setSegundosRestantes] = useState<number>(0);
  const [avisoDesbloqueio, setAvisoDesbloqueio] = useState<string>('');
  const [verificandoDesbloqueio, setVerificandoDesbloqueio] = useState<boolean>(false);
  const bloqueadoAteRef = React.useRef<number | null>(bloqueadoAte);
  React.useEffect(() => {
    bloqueadoAteRef.current = bloqueadoAte;
  }, [bloqueadoAte]);

  // Detecta se a loja atual está com senha_revogada: true
  const lojaComSenhaRevogada =
    !isMasterMode && !isRedeMode && !isPainelRestritoEquipe && Boolean(lojaAlvo?.senha_revogada || forcarTelaRedefinicao);

  // Efeito para checar e atualizar o bloqueio ativo com cronômetro em tempo real
  React.useEffect(() => {
    if (!bloqueadoAte) {
      setSegundosRestantes(0);
      return;
    }

    const atualizarContador = () => {
      const agora = Date.now();
      const dif = Math.max(0, Math.ceil((bloqueadoAte - agora) / 1000));
      setSegundosRestantes(dif);

      if (dif <= 0) {
        bloqueadoAteRef.current = null;
        setBloqueadoAte(null);
        setTentativasFalhas(0);
        localStorage.removeItem(chavesLockout.bloqueioTs);
        localStorage.removeItem(chavesLockout.tentativas);
        localStorage.removeItem(chavesLockout.primeiroErroTs);
        if (!isMasterMode) {
          localStorage.removeItem('bloqueio_login_timestamp');
          localStorage.removeItem('tentativas_falhas_login');
        }
        setErro('');
      }
    };

    atualizarContador();
    const timer = setInterval(atualizarContador, 1000);
    return () => clearInterval(timer);
  }, [bloqueadoAte, isMasterMode, chavesLockout.bloqueioTs, chavesLockout.tentativas, chavesLockout.primeiroErroTs]);

  // Garante que toda vez que a tela de login for exibida, os campos fiquem limpos
  React.useEffect(() => {
    if (visivel) {
      setUsuarioOuCpf('');
      setSenhaOuPin('');
      setNovaSenhaRevogada('');
      setConfirmarSenhaRevogada('');
      setSenhaAtualParaReset('');
      setForcarTelaRedefinicao(false);
      setSenhaVisivel(false);
      setCarregando(false);
      setErro('');
      setAvisoDesbloqueio('');

      const salvoBloqueio =
        localStorage.getItem(chavesLockout.bloqueioTs) ||
        (!isMasterMode && !lojaAlvo?.id ? localStorage.getItem('bloqueio_login_timestamp') : null);
      const salvoTentativas =
        localStorage.getItem(chavesLockout.tentativas) ||
        (!isMasterMode && !lojaAlvo?.id ? localStorage.getItem('tentativas_falhas_login') : null);
      if (salvoBloqueio) {
        const ts = parseInt(salvoBloqueio, 10);
        if (ts > Date.now()) {
          bloqueadoAteRef.current = ts;
          setBloqueadoAte(ts);
          setTentativasFalhas(salvoTentativas ? parseInt(salvoTentativas, 10) || 0 : 0);
        } else {
          bloqueadoAteRef.current = null;
          setBloqueadoAte(null);
          setTentativasFalhas(0);
          localStorage.removeItem(chavesLockout.bloqueioTs);
          localStorage.removeItem(chavesLockout.tentativas);
          if (!isMasterMode) {
            localStorage.removeItem('bloqueio_login_timestamp');
            localStorage.removeItem('tentativas_falhas_login');
          }
        }
      } else {
        bloqueadoAteRef.current = null;
        setBloqueadoAte(null);
        setTentativasFalhas(salvoTentativas ? parseInt(salvoTentativas, 10) || 0 : 0);
      }
    }
  }, [visivel, isMasterMode, lojaAlvo?.id, chavesLockout.bloqueioTs, chavesLockout.tentativas]);

  const sincronizarLockoutComServidor = React.useCallback(
    async (manual = false) => {
      const lojaIdAlvo = lojaAlvo?.id;
      if (!visivel || isMasterMode || !lojaIdAlvo) return;
      if (manual) setVerificandoDesbloqueio(true);
      try {
        const res = await checarStatusLockoutServidor(lojaIdAlvo);
        if (res.fallbackLocal || !res.autorizado) {
          if (manual) {
            setErro('Não foi possível consultar o servidor agora. Tente novamente em instantes.');
          }
          return;
        }
        if (res.bloqueado && res.segundosRestantes && res.segundosRestantes > 0) {
          const tsBloqueio = Date.now() + res.segundosRestantes * 1000;
          bloqueadoAteRef.current = tsBloqueio;
          setBloqueadoAte(tsBloqueio);
          setSegundosRestantes(res.segundosRestantes);
          const tent = res.tentativas || MAX_TENTATIVAS_LOGIN;
          setTentativasFalhas(tent);
          try {
            localStorage.setItem(chavesLockout.bloqueioTs, String(tsBloqueio));
            localStorage.setItem(chavesLockout.tentativas, String(tent));
          } catch {}
          setAvisoDesbloqueio('');
          return;
        }

        if (bloqueadoAteRef.current) {
          bloqueadoAteRef.current = null;
          setTentativasFalhas(0);
          setBloqueadoAte(null);
          setSegundosRestantes(0);
          localStorage.removeItem(chavesLockout.tentativas);
          localStorage.removeItem(chavesLockout.primeiroErroTs);
          localStorage.removeItem(chavesLockout.bloqueioTs);
          localStorage.removeItem('tentativas_falhas_login');
          localStorage.removeItem('bloqueio_login_timestamp');
          setErro('');
          setAvisoDesbloqueio(
            '🔓 Tempo de bloqueio revogado pela administração! Você já pode fazer login novamente.'
          );
        } else {
          if (res.tentativas === 0) {
            setTentativasFalhas(0);
            localStorage.removeItem(chavesLockout.tentativas);
            localStorage.removeItem(chavesLockout.primeiroErroTs);
            localStorage.removeItem(chavesLockout.bloqueioTs);
          }
          if (manual) {
            setErro('');
            setAvisoDesbloqueio('🔓 Acesso liberado! Você já pode digitar sua senha e entrar.');
          }
        }
      } finally {
        if (manual) setVerificandoDesbloqueio(false);
      }
    },
    [visivel, isMasterMode, lojaAlvo?.id, chavesLockout.bloqueioTs, chavesLockout.tentativas, chavesLockout.primeiroErroTs]
  );

  // Sincroniza status do lockout ao abrir a tela de login da loja
  React.useEffect(() => {
    if (!visivel || isMasterMode || !lojaAlvo?.id) return;
    void sincronizarLockoutComServidor(false);
  }, [visivel, isMasterMode, lojaAlvo?.id, sincronizarLockoutComServidor]);

  // Enquanto bloqueado na tela de login da loja, verifica periodicamente se o Master revogou o bloqueio
  React.useEffect(() => {
    if (!visivel || isMasterMode || !lojaAlvo?.id || !bloqueadoAte || segundosRestantes <= 0) {
      return;
    }
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void sincronizarLockoutComServidor(false);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [visivel, isMasterMode, lojaAlvo?.id, bloqueadoAte, segundosRestantes, sincronizarLockoutComServidor]);

  // Destrava imediatamente quando o Master revoga no mesmo navegador em outra aba
  React.useEffect(() => {
    if (typeof window === 'undefined' || !visivel) return;
    const onStorageChange = (e: StorageEvent) => {
      const chaveEhLockout =
        !e.key ||
        e.key === chavesLockout.bloqueioTs ||
        (!isMasterMode && !lojaAlvo?.id && e.key === 'bloqueio_login_timestamp');
      if (!chaveEhLockout) return;
      const aindaBloqueado =
        localStorage.getItem(chavesLockout.bloqueioTs) ||
        (!isMasterMode && !lojaAlvo?.id ? localStorage.getItem('bloqueio_login_timestamp') : null);
      if (!aindaBloqueado && bloqueadoAteRef.current) {
        bloqueadoAteRef.current = null;
        setBloqueadoAte(null);
        setTentativasFalhas(0);
        setSegundosRestantes(0);
        setErro('');
        setAvisoDesbloqueio(
          '🔓 Tempo de bloqueio revogado pela administração! Você já pode fazer login novamente.'
        );
      }
    };
    window.addEventListener('storage', onStorageChange);
    return () => window.removeEventListener('storage', onStorageChange);
  }, [visivel, isMasterMode, lojaAlvo?.id, chavesLockout.bloqueioTs]);

  if (!visivel) return null;

  const registrarFalhaLogin = (usuarioTentado: string, motivoAuditoria: string) => {
    registrarAuditoriaLogin({
      usuario: usuarioTentado || '(vazio)',
      lojaId: lojaAlvo?.id,
      lojaNome: lojaAlvo?.nome,
      portal: isMasterMode ? 'master' : 'loja',
      sucesso: false,
      motivo: motivoAuditoria,
    });

    const agora = Date.now();
    const primeiroErroSalvo = parseInt(localStorage.getItem(chavesLockout.primeiroErroTs) || '0', 10);
    const dentroJanela15Min = primeiroErroSalvo > 0 && agora - primeiroErroSalvo <= TEMPO_BLOQUEIO_LOGIN_MS;

    const novasFalhas = dentroJanela15Min ? tentativasFalhas + 1 : 1;
    if (!dentroJanela15Min) {
      localStorage.setItem(chavesLockout.primeiroErroTs, String(agora));
    }

    setTentativasFalhas(novasFalhas);
    localStorage.setItem(chavesLockout.tentativas, String(novasFalhas));
    if (!isMasterMode) {
      localStorage.setItem('tentativas_falhas_login', String(novasFalhas));
    }

    if (novasFalhas >= MAX_TENTATIVAS_LOGIN) {
      const timestampBloqueio = agora + TEMPO_BLOQUEIO_LOGIN_MS;
      setBloqueadoAte(timestampBloqueio);
      localStorage.setItem(chavesLockout.bloqueioTs, String(timestampBloqueio));
      if (!isMasterMode) {
        localStorage.setItem('bloqueio_login_timestamp', String(timestampBloqueio));
      }
      setErro(
        isMasterMode
          ? '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde o temporizador expirar.'
          : '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde 15 min ou solicite ao Dono do App para revogar o tempo no painel.'
      );
    } else {
      const restantes = MAX_TENTATIVAS_LOGIN - novasFalhas;
      setErro(
        `Login ou senha incorretos. Tentativa ${novasFalhas} de ${MAX_TENTATIVAS_LOGIN} (${restantes} tentativa${
          restantes > 1 ? 's restantes' : ' restante'
        } antes do bloqueio de ${MINUTOS_BLOQUEIO_LOGIN} min).`
      );
    }
  };

  const limparFalhasLogin = () => {
    bloqueadoAteRef.current = null;
    setTentativasFalhas(0);
    setBloqueadoAte(null);
    setSegundosRestantes(0);
    localStorage.removeItem(chavesLockout.tentativas);
    localStorage.removeItem(chavesLockout.primeiroErroTs);
    localStorage.removeItem(chavesLockout.bloqueioTs);
    if (!isMasterMode) {
      localStorage.removeItem('tentativas_falhas_login');
      localStorage.removeItem('bloqueio_login_timestamp');
    }
  };

  const aplicarFalhaAutenticacaoServidor = (
    res: {
      bloqueado?: boolean;
      segundosRestantes?: number;
      tentativas?: number;
      erro?: string;
    },
    mensagemPadrao: string
  ) => {
    const agora = Date.now();
    if (typeof res.tentativas === 'number' && res.tentativas >= 0) {
      setTentativasFalhas(res.tentativas);
      try {
        localStorage.setItem(chavesLockout.tentativas, String(res.tentativas));
      } catch {}
    }
    if (res.bloqueado) {
      const seg =
        typeof res.segundosRestantes === 'number' && res.segundosRestantes > 0
          ? res.segundosRestantes
          : MINUTOS_BLOQUEIO_LOGIN * 60;
      const tsBloqueio = agora + seg * 1000;
      bloqueadoAteRef.current = tsBloqueio;
      setBloqueadoAte(tsBloqueio);
      setSegundosRestantes(seg);
      setAvisoDesbloqueio('');
      try {
        localStorage.setItem(chavesLockout.bloqueioTs, String(tsBloqueio));
      } catch {}
    }
    setCarregando(false);
    setErro(res.erro || mensagemPadrao);
  };

  const formatarTempo = (seg: number) => {
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Salvar Nova Senha quando o Dono revogou a senha da loja (senha_revogada: true)
  const handleSalvarNovaSenhaRevogada = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');

    if (!lojaAlvo) {
      setErro('Loja não identificada para redefinição de senha.');
      return;
    }

    const validacao = validarPoliticaSenha(novaSenhaRevogada, confirmarSenhaRevogada);
    if (!validacao.valida) {
      setErro(validacao.erro || 'Senha inválida.');
      return;
    }

    setCarregando(true);
    try {
      const { senhaHash, senhaSalt } = await criarHashComSalt(novaSenhaRevogada.trim());
      const resReset = await redefinirSenhaRevogadaServidor(
        lojaAlvo.id,
        novaSenhaRevogada.trim(),
        senhaHash,
        senhaSalt,
        senhaAtualParaReset
      );
      if (!resReset.fallbackLocal && !resReset.autenticado) {
        setCarregando(false);
        setErro(resReset.erro || 'Erro ao salvar a nova senha no servidor.');
        return;
      }

      if (onRedefinirSenhaLojaRevogada) {
        onRedefinirSenhaLojaRevogada(lojaAlvo.id, senhaHash, senhaSalt, !resReset.fallbackLocal);
      }

      registrarAuditoriaLogin({
        usuario: lojaAlvo.nome,
        lojaId: lojaAlvo.id,
        lojaNome: lojaAlvo.nome,
        portal: 'loja',
        sucesso: true,
        motivo: !resReset.fallbackLocal
          ? 'Lojista cadastrou nova senha no servidor (PBKDF2 + Custom Token) após revogação/troca obrigatória'
          : 'Lojista cadastrou nova senha criptografada (SHA-256 + Salt) após revogação pelo Dono',
      });

      setForcarTelaRedefinicao(false);
      setSenhaAtualParaReset('');
      limparFalhasLogin();
      setCarregando(false);

      onLoginSucesso({
        tipo: 'admin_loja',
        lojaId: lojaAlvo.id,
        lojaNome: lojaAlvo.nome,
        sessaoToken: resReset.sessaoId,
        sessaoRegistradaNoServidor: resReset.sessaoRegistradaNoServidor,
      });
    } catch (err) {
      setCarregando(false);
      setErro('Erro ao criptografar a nova senha. Tente novamente.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (avisoDesbloqueio) setAvisoDesbloqueio('');
    onLimparAvisoSessaoEncerrada?.();

    if (bloqueadoAte && Date.now() < bloqueadoAte) {
      setErro(
        isMasterMode
          ? '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde o temporizador expirar.'
          : '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde 15 min ou solicite ao Dono do App para revogar o tempo no painel.'
      );
      return;
    }

    setErro('');
    setCarregando(true);

    const userDigitado = usuarioOuCpf.trim();
    const userDigitadoLower = userDigitado.toLowerCase();
    const passDigitada = senhaOuPin.trim();

    if (!userDigitado) {
      setErro('Por favor, informe seu usuário, CPF ou login.');
      setCarregando(false);
      return;
    }

    if (!passDigitada) {
      setErro('Por favor, digite sua senha.');
      setCarregando(false);
      return;
    }

    // =========================================================================
    // 1. PORTAL EXCLUSIVO DO DONO (?portal=master&token=...)
    // Validação estritamente no servidor com bloqueio após 5 tentativas (15 min)
    // =========================================================================
    if (isMasterMode) {
      const resMasterSrv = await autenticarMasterServidor(userDigitado, passDigitada);
      if (resMasterSrv.autenticado) {
        limparFalhasLogin();
        registrarAuditoriaLogin({
          usuario: userDigitado,
          portal: 'master',
          sucesso: true,
          motivo: 'Login Master autenticado no servidor',
        });
        setCarregando(false);
        onLoginSucesso({
          tipo: 'dona_app',
          sessaoToken: resMasterSrv.sessaoId,
          sessaoRegistradaNoServidor: resMasterSrv.sessaoRegistradaNoServidor,
        });
        return;
      }
      registrarAuditoriaLogin({
        usuario: userDigitado,
        portal: 'master',
        sucesso: false,
        motivo: resMasterSrv.erro || 'Credenciais Master inválidas no servidor',
      });
      aplicarFalhaAutenticacaoServidor(
        resMasterSrv,
        'Usuário ou senha Master inválidos.'
      );
      return;
    }

    // =========================================================================
    // 1B. PORTAL MULTI-LOJAS / FRANQUIAS (?rede=<token> -> ?portal=rede)
    // Validação estritamente no servidor com PBKDF2 + lockout + Custom Token
    // =========================================================================
    if (isRedeMode) {
      const resRedeSrv = await autenticarGestorRedeServidor(
        userDigitado,
        passDigitada,
        tokenRedePortal
      );
      if (resRedeSrv.autenticado && resRedeSrv.gestor && resRedeSrv.lojaInicial) {
        limparFalhasLogin();
        registrarAuditoriaLogin({
          usuario: userDigitado,
          portal: 'loja',
          lojaId: resRedeSrv.lojaInicial.id,
          lojaNome: resRedeSrv.lojaInicial.nome,
          sucesso: true,
          motivo: `Login Portal Multi-Lojas (${resRedeSrv.gestor.nome})`,
        });
        setCarregando(false);
        onLoginSucesso({
          tipo: 'admin_loja',
          lojaId: resRedeSrv.lojaInicial.id,
          lojaNome: resRedeSrv.lojaInicial.nome,
          gestorRedeId: resRedeSrv.gestor.id,
          gestorRedeNome: resRedeSrv.gestor.nome,
          lojasPermitidas: resRedeSrv.gestor.lojasPermitidas,
          lojasRedeResumo: resRedeSrv.lojas || [resRedeSrv.lojaInicial],
          sessaoToken: resRedeSrv.sessaoId,
          sessaoRegistradaNoServidor: true,
        });
        return;
      }
      registrarAuditoriaLogin({
        usuario: userDigitado,
        portal: 'loja',
        sucesso: false,
        motivo: resRedeSrv.erro || 'Credenciais multi-lojas inválidas no servidor',
      });
      aplicarFalhaAutenticacaoServidor(resRedeSrv, 'Usuário ou senha inválidos.');
      return;
    }

    // =========================================================================
    // 2. ISOLAMENTO MULTI-TENANCY DA LOJA (Sem backdoors ou senhas genéricas)
    // =========================================================================
    const lojasParaChecar: Supermercado[] = lojaAlvo ? [lojaAlvo] : [...listaSupermercados];

    for (const loja of lojasParaChecar) {
      const lojaNomeLower = (loja.nome || '').trim().toLowerCase();
      const lojaSlugLower = (loja.slug || '').trim().toLowerCase();
      const cnpjTrimLower = (loja.cnpj || '').trim().toLowerCase();
      const cnpjNumeros = (loja.cnpj || '').replace(/\D/g, '');
      const userNumeros = userDigitado.replace(/\D/g, '');
      const ehIdentificadorCnpj =
        (cnpjTrimLower !== '' && userDigitadoLower === cnpjTrimLower) ||
        (cnpjNumeros.length >= 2 &&
          userNumeros === cnpjNumeros &&
          userDigitado.replace(/[\d./\-\s]/g, '') === '');

      const isStoreAdminUser =
        loja.segmentoLoja === 'food_service'
          ? ehIdentificadorCnpj
          : userDigitadoLower === lojaNomeLower ||
            (lojaSlugLower && userDigitadoLower === lojaSlugLower) ||
            userDigitadoLower === loja.id.toLowerCase() ||
            userDigitadoLower === 'admin' ||
            userDigitadoLower === 'gerente' ||
            ehIdentificadorCnpj;

      if (isStoreAdminUser) {
        if (isPainelRestritoEquipe) {
          registrarAuditoriaLogin({
            usuario: userDigitado,
            lojaId: loja.id,
            lojaNome: loja.nome,
            portal: 'loja',
            sucesso: false,
            motivo: `Tentativa de login Admin bloqueada em link restrito (${painelAlvo})`,
          });
          setCarregando(false);
          setErro(
            'Este link é restrito à equipe operacional. Utilize o Link Oficial da Loja (Admin) para acessar como administrador.'
          );
          return;
        }

        if (loja.status === 'bloqueado') {
          setCarregando(false);
          registrarAuditoriaLogin({
            usuario: userDigitado,
            lojaId: loja.id,
            lojaNome: loja.nome,
            portal: 'loja',
            sucesso: false,
            motivo: 'Tentativa de acesso em loja bloqueada pelo Dono',
          });
          setErro(
            `🛑 ACESSO SUSPENSO: O estabelecimento "${loja.nome}" está bloqueado pela administração. Motivo: ${
              loja.motivoBloqueio || 'Entre em contato com o administrador.'
            }`
          );
          return;
        }

        // Se o Dono revogou a senha atual do lojista, abre a tela de Cadastrar Nova Senha
        if (loja.senha_revogada) {
          setCarregando(false);
          setForcarTelaRedefinicao(true);
          return;
        }

        // Tenta autenticar no servidor (/api/auth com PBKDF2 + lockout persistente no Firestore)
        const resSrv = await autenticarLojaServidor(loja.id, passDigitada);
        if (!resSrv.fallbackLocal) {
          if (!resSrv.autenticado) {
            if (resSrv.senhaRevogada) {
              setCarregando(false);
              setForcarTelaRedefinicao(true);
              return;
            }
            registrarAuditoriaLogin({
              usuario: userDigitado,
              lojaId: loja.id,
              lojaNome: loja.nome,
              portal: 'loja',
              sucesso: false,
              motivo: resSrv.erro || 'Senha incorreta no servidor',
            });
            aplicarFalhaAutenticacaoServidor(resSrv, 'Usuário ou senha inválidos.');
            return;
          }
          limparFalhasLogin();
          if (resSrv.deveTrocarSenha) {
            setSenhaAtualParaReset(passDigitada);
            setCarregando(false);
            setForcarTelaRedefinicao(true);
            return;
          }
          registrarAuditoriaLogin({
            usuario: userDigitado,
            lojaId: loja.id,
            lojaNome: loja.nome,
            portal: 'loja',
            sucesso: true,
            motivo: 'Login autenticado no servidor com PBKDF2 + Custom Token',
          });
          setCarregando(false);
          onLoginSucesso({
            tipo: 'admin_loja',
            lojaId: loja.id,
            lojaNome: loja.nome,
            sessaoToken: resSrv.sessaoId,
            sessaoRegistradaNoServidor: resSrv.sessaoRegistradaNoServidor,
          });
          return;
        }

        const senhaValidaLoja = await verificarSenhaComHash(
          passDigitada,
          loja.senhaHash,
          loja.senhaSalt,
          loja.senha || loja.senhaAdmin
        );

        if (senhaValidaLoja) {
          limparFalhasLogin();
          registrarAuditoriaLogin({
            usuario: userDigitado,
            lojaId: loja.id,
            lojaNome: loja.nome,
            portal: 'loja',
            sucesso: true,
            motivo: 'Login de Gerente/Admin da Loja realizado com sucesso',
          });
          setCarregando(false);
          onLoginSucesso({
            tipo: 'admin_loja',
            lojaId: loja.id,
            lojaNome: loja.nome,
          });
          return;
        }
      }
    }

    // =========================================================================
    // 3. FUNCIONÁRIOS / OPERADORES CADASTRADOS NA LOJA (Servidor PBKDF2 + Fallback local)
    // =========================================================================
    if (lojaAlvo) {
      if (lojaAlvo.status === 'bloqueado') {
        setCarregando(false);
        setErro(`🛑 ACESSO SUSPENSO: O estabelecimento "${lojaAlvo.nome}" está temporariamente bloqueado.`);
        return;
      }

      const resOpSrv = await autenticarOperadorServidor(lojaAlvo.id, userDigitado, passDigitada);
      if (!resOpSrv.fallbackLocal) {
        if (!resOpSrv.autenticado || !resOpSrv.operador) {
          registrarAuditoriaLogin({
            usuario: userDigitado,
            lojaId: lojaAlvo.id,
            lojaNome: lojaAlvo.nome,
            portal: 'loja',
            sucesso: false,
            motivo: resOpSrv.erro || 'Credenciais de operador inválidas no servidor',
          });
          aplicarFalhaAutenticacaoServidor(resOpSrv, 'Usuário ou senha inválidos.');
          return;
        }

        const opSrv = resOpSrv.operador;
        limparFalhasLogin();
        registrarAuditoriaLogin({
          usuario: `${opSrv.nome} (${opSrv.cpfOuUsuario || userDigitado})`,
          lojaId: lojaAlvo.id,
          lojaNome: lojaAlvo.nome,
          portal: 'loja',
          sucesso: true,
          motivo: `Login de funcionário (${opSrv.cargo || 'Operador'}) autenticado no servidor com PBKDF2 + Custom Token`,
        });
        setCarregando(false);
        onLoginSucesso({
          tipo: 'caixa',
          lojaId: lojaAlvo.id,
          lojaNome: lojaAlvo.nome,
          operadorId: opSrv.id,
          operadorNome: opSrv.nome,
          operadorCargo: opSrv.cargo || 'Operador de Caixa',
          operadorDados: opSrv,
          sessaoToken: resOpSrv.sessaoId,
          sessaoRegistradaNoServidor: resOpSrv.sessaoRegistradaNoServidor,
        });
        return;
      }
    }

    const mapaOperadores = new Map<string, { op: OperadorCaixa; loja: Supermercado }>();

    for (const loja of lojasParaChecar) {
      let opsLoja: OperadorCaixa[] = [];
      const salvoOps = localStorage.getItem(`operadores_caixa_${loja.id}`);
      if (salvoOps) {
        try {
          opsLoja = JSON.parse(salvoOps);
        } catch (e) {}
      }
      opsLoja.forEach((o) => {
        if (o && o.id) mapaOperadores.set(`${loja.id}_${o.id}`, { op: o, loja });
      });
    }

    for (const { op, loja } of Array.from(mapaOperadores.values())) {
      const opCpfLimpo = (op.cpfOuUsuario || '').trim().toLowerCase();
      const opNomeLimpo = (op.nome || '').trim().toLowerCase();
      const opCpfDigitos = (op.cpfOuUsuario || '').replace(/\D/g, '');
      const userDigitos = userDigitado.replace(/\D/g, '');

      const isOpMatch =
        opCpfLimpo === userDigitadoLower ||
        opNomeLimpo === userDigitadoLower ||
        (userDigitos.length >= 6 && opCpfDigitos === userDigitos);

      if (isOpMatch) {
        if (loja.status === 'bloqueado') {
          setCarregando(false);
          setErro(`🛑 ACESSO SUSPENSO: O estabelecimento "${loja.nome}" está temporariamente bloqueado.`);
          return;
        }

        if (op.ativo === false) {
          setCarregando(false);
          setErro(`🛑 ACESSO BLOQUEADO: O funcionário "${op.nome}" está inativo no cadastro da loja.`);
          return;
        }

        const isPinCorreto = await verificarSenhaComHash(
          passDigitada,
          op.senhaHash,
          op.senhaSalt,
          op.pinSenha
        );

        if (isPinCorreto) {
          limparFalhasLogin();
          registrarAuditoriaLogin({
            usuario: `${op.nome} (${op.cpfOuUsuario})`,
            lojaId: loja.id,
            lojaNome: loja.nome,
            portal: 'loja',
            sucesso: true,
            motivo: `Login de funcionário (${op.cargo || 'Operador'}) realizado com sucesso`,
          });
          setCarregando(false);
          onLoginSucesso({
            tipo: 'caixa',
            lojaId: loja.id,
            lojaNome: loja.nome,
            operadorId: op.id,
            operadorNome: op.nome,
            operadorCargo: op.cargo || 'Operador de Caixa',
            operadorDados: op,
          });
          return;
        }
      }
    }

    // =========================================================================
    // 4. CREDENCIAIS INVÁLIDAS -> REGISTRA FALHA E LOCKOUT DE 15 MIN APÓS 5 ERROS
    // =========================================================================
    setCarregando(false);
    registrarFalhaLogin(userDigitado, 'Senha ou usuário inválido');
  };

  const nomePainelLabel =
    painelAlvo === 'caixa'
      ? 'Acesso Operacional — Frente de Caixa'
      : painelAlvo === 'garcom'
        ? 'Acesso Operacional — Garçom / Salão'
        : painelAlvo === 'cozinha'
          ? 'Acesso Operacional — Cozinha (KDS)'
          : 'Acesso Oficial da Loja (Admin & Equipe)';

  const temImagemCampanha = Boolean(temaLogin.ativo && temaLogin.imagemUrl);
  const ehFundoCheio = temImagemCampanha && temaLogin.estiloExibicao !== 'lado_a_lado';
  const ehLadoALado = temImagemCampanha && temaLogin.estiloExibicao === 'lado_a_lado';
  const cardGradient = ehFundoCheio
    ? `linear-gradient(135deg, ${temaLogin.corGradienteInicio}e8 0%, ${temaLogin.corGradienteFim}e8 100%)`
    : `linear-gradient(135deg, ${temaLogin.corGradienteInicio} 0%, ${temaLogin.corGradienteFim} 100%)`;
  const corTextoCard = calcularCorTextoContraste(temaLogin.corGradienteInicio);
  const corTextoSubtitulo =
    corTextoCard === '#0f172a' ? 'rgba(15, 23, 42, 0.8)' : 'rgba(255, 255, 255, 0.88)';
  const corTextoBotao = calcularCorTextoContraste(temaLogin.corBotao);
  const alinhamentoFundoCheio =
    temaLogin.posicaoCard === 'esquerda'
      ? 'justify-center lg:justify-start lg:px-14'
      : temaLogin.posicaoCard === 'direita'
      ? 'justify-center lg:justify-end lg:px-14'
      : 'justify-center';
  const corBordaBadge =
    corTextoCard === '#0f172a' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.28)';
  const corFundoBadge =
    corTextoCard === '#0f172a' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.15)';
  const labelPortalBadge = isMasterMode
    ? '👑 Portal Master'
    : isRedeMode
    ? `🏢 ${gestorRedePortal?.nome || 'Portal Multi-Lojas'}`
    : lojaAlvo?.nome
    ? `🏪 ${lojaAlvo.nome}`
    : 'Sistema de Gestão';
  const subtituloPortal = isMasterMode
    ? 'Acesso exclusivo do Dono'
    : isRedeMode
    ? `${(gestorRedePortal?.lojas || []).length} unidade(s) vinculada(s)`
    : lojaComSenhaRevogada
    ? `${lojaAlvo?.nome || 'Loja'} • Redefinição liberada pelo Dono`
    : nomePainelLabel;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        minHeight: '100dvh',
        background: temaLogin.corFundoPagina,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
    >
      {/* BACKGROUND DECORATIVO INTERNO 100% OPACO */}
      {ehFundoCheio ? (
        <>
          <img
            src={temaLogin.imagemUrl}
            alt={temaLogin.tituloCampanha || 'Campanha do Mês'}
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.12)',
              pointerEvents: 'none',
            }}
          />
        </>
      ) : (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: `radial-gradient(circle at 22% 28%, ${temaLogin.corGradienteInicio}55 0%, transparent 55%), radial-gradient(circle at 82% 72%, ${temaLogin.corGradienteFim}44 0%, transparent 52%), ${temaLogin.corFundoPagina}`,
            pointerEvents: 'none',
          }}
        />
      )}

      <div
        className={`relative z-10 w-full flex flex-col lg:flex-row items-center gap-6 lg:gap-10 m-auto ${
          ehLadoALado ? 'justify-center' : alinhamentoFundoCheio
        }`}
        style={{ maxWidth: ehLadoALado ? '1140px' : '1280px' }}
      >
        {ehLadoALado && (
          <div className="w-full lg:flex-1 max-w-[680px] rounded-[28px] overflow-hidden shadow-2xl border border-white/15 bg-black/20">
            <img
              src={temaLogin.imagemUrl}
              alt={temaLogin.tituloCampanha || 'Campanha do Mês'}
              className="w-full h-auto block object-cover"
            />
          </div>
        )}

        <div
          className="w-full max-w-[400px] shrink-0"
          style={{
            position: 'relative',
            background: cardGradient,
            ...(ehFundoCheio
              ? {
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                }
              : {}),
            borderRadius: '36px',
            padding: '34px 28px 30px 28px',
            boxShadow:
              '0 26px 65px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
        >
          {/* CABEÇALHO MINIMALISTA CENTRALIZADO (ESTILO PILL-GRADIENT) */}
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 14px',
                borderRadius: '9999px',
                background: corFundoBadge,
                border: `1px solid ${corBordaBadge}`,
                color: corTextoCard,
                fontSize: '0.78rem',
                fontWeight: 700,
                maxWidth: '100%',
                marginBottom: '12px',
              }}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {labelPortalBadge}
              </span>
            </div>
            <h2
              style={{
                fontSize: '2rem',
                fontWeight: 600,
                margin: 0,
                letterSpacing: '-0.02em',
                color: corTextoCard,
                lineHeight: 1.15,
              }}
            >
              {lojaComSenhaRevogada ? 'Nova Senha' : 'Login'}
            </h2>
            <p
              style={{
                fontSize: '0.82rem',
                margin: '6px 0 0 0',
                color: corTextoSubtitulo,
                fontWeight: 600,
              }}
            >
              {subtituloPortal}
            </p>
            {isRedeMode && gestorRedePortal && gestorRedePortal.lojas.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: '6px',
                  marginTop: '12px',
                }}
              >
                {gestorRedePortal.lojas.map((l) => (
                  <span
                    key={l.id}
                    style={{
                      background: corFundoBadge,
                      border: `1px solid ${corBordaBadge}`,
                      borderRadius: '9999px',
                      padding: '3px 10px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: corTextoCard,
                    }}
                  >
                    🏪 {l.nome}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* CORPO DO CARD: REDEFINIÇÃO DE SENHA REVOGADA OU LOGIN PADRÃO */}
          <div>
            {lojaComSenhaRevogada ? (
              <form onSubmit={handleSalvarNovaSenhaRevogada} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.92)',
                    border: '1px solid rgba(255, 255, 255, 0.6)',
                    borderRadius: '18px',
                    padding: '12px 14px',
                    fontSize: '0.82rem',
                    color: '#3b0764',
                    lineHeight: 1.45,
                    fontWeight: 600,
                  }}
                >
                  🔐 Sua senha anterior foi revogada pela administração para recuperação de acesso. Crie abaixo sua{' '}
                  <b>Nova Senha</b> (mínimo de {MIN_CARACTERES_SENHA} caracteres, protegida com criptografia SHA-256 + Salt).
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 600, color: corTextoCard, opacity: 0.92, marginBottom: '6px', paddingLeft: '8px' }}>
                    Nova Senha (mínimo {MIN_CARACTERES_SENHA} caracteres)
                  </label>
                  <input
                    type={senhaVisivel ? 'text' : 'password'}
                    placeholder="Digite a nova senha da loja"
                    value={novaSenhaRevogada}
                    onChange={(e) => setNovaSenhaRevogada(e.target.value)}
                    minLength={MIN_CARACTERES_SENHA}
                    required
                    style={{
                      width: '100%',
                      padding: '13px 20px',
                      borderRadius: '9999px',
                      border: '1.5px solid rgba(255, 255, 255, 0.45)',
                      background: 'rgba(241, 245, 249, 0.94)',
                      color: '#0f172a',
                      fontSize: '0.96rem',
                      boxSizing: 'border-box',
                      outline: 'none',
                      boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 600, color: corTextoCard, opacity: 0.92, marginBottom: '6px', paddingLeft: '8px' }}>
                    Confirmar Nova Senha
                  </label>
                  <input
                    type={senhaVisivel ? 'text' : 'password'}
                    placeholder="Repita exatamente a nova senha"
                    value={confirmarSenhaRevogada}
                    onChange={(e) => setConfirmarSenhaRevogada(e.target.value)}
                    minLength={MIN_CARACTERES_SENHA}
                    required
                    style={{
                      width: '100%',
                      padding: '13px 20px',
                      borderRadius: '9999px',
                      border: '1.5px solid rgba(255, 255, 255, 0.45)',
                      background: 'rgba(241, 245, 249, 0.94)',
                      color: '#0f172a',
                      fontSize: '0.96rem',
                      boxSizing: 'border-box',
                      outline: 'none',
                      boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: corTextoCard, opacity: 0.92, paddingLeft: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={senhaVisivel}
                    onChange={(e) => setSenhaVisivel(e.target.checked)}
                  />
                  Mostrar senhas digitadas
                </label>

                {erro && (
                  <div
                    style={{
                      background: 'rgba(254, 242, 242, 0.96)',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      padding: '11px 14px',
                      borderRadius: '18px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                    }}
                  >
                    ⚠️ {erro}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={carregando}
                  style={{
                    background: temaLogin.corBotao,
                    color: corTextoBotao,
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '9999px',
                    fontWeight: 800,
                    fontSize: '1rem',
                    cursor: carregando ? 'wait' : 'pointer',
                    boxShadow: '0 10px 24px rgba(0, 0, 0, 0.25)',
                  }}
                >
                  {carregando ? 'Criptografando Senha...' : 'Salvar Nova Senha e Entrar'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* BANNER DE BLOQUEIO DE FORÇA BRUTA (5 TENTATIVAS / 15 MINUTOS) */}
                {bloqueadoAte && segundosRestantes > 0 ? (
                  <div
                    style={{
                      background: 'rgba(254, 242, 242, 0.96)',
                      border: '1.5px solid #ef4444',
                      borderRadius: '20px',
                      padding: '16px',
                      textAlign: 'center',
                      color: '#991b1b',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div style={{ fontSize: '1.8rem' }}>🔒</div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#b91c1c', lineHeight: 1.45 }}>
                      {isMasterMode
                        ? '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde o temporizador expirar antes de tentar novamente.'
                        : '⚠️ Acesso bloqueado por segurança! Limite de 5 tentativas excedido. Aguarde 15 min ou solicite ao Dono do App para revogar o tempo no painel.'}
                    </div>
                    <div
                      style={{
                        fontSize: '1.3rem',
                        fontWeight: 900,
                        color: '#dc2626',
                        fontFamily: 'monospace',
                        background: '#ffffff',
                        padding: '6px 16px',
                        borderRadius: '9999px',
                        border: '1px solid #fca5a5',
                        letterSpacing: '2px',
                        marginTop: '4px',
                      }}
                    >
                      ⏱️ {formatarTempo(segundosRestantes)}
                    </div>
                    {!isMasterMode && lojaAlvo?.id && (
                      <button
                        type="button"
                        onClick={() => void sincronizarLockoutComServidor(true)}
                        disabled={verificandoDesbloqueio}
                        style={{
                          marginTop: '4px',
                          background: '#ffffff',
                          color: '#0369a1',
                          border: '1px solid #bae6fd',
                          borderRadius: '9999px',
                          padding: '6px 14px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: verificandoDesbloqueio ? 'wait' : 'pointer',
                        }}
                      >
                        {verificandoDesbloqueio ? 'Verificando...' : '🔄 Verificar se já foi liberado'}
                      </button>
                    )}
                  </div>
                ) : null}

                {avisoDesbloqueio && !bloqueadoAte && (
                  <div
                    style={{
                      background: 'rgba(240, 253, 244, 0.96)',
                      border: '1px solid #86efac',
                      color: '#166534',
                      padding: '10px 14px',
                      borderRadius: '18px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      lineHeight: 1.4,
                    }}
                  >
                    {avisoDesbloqueio}
                  </div>
                )}

                {avisoSessaoEncerrada && !bloqueadoAte && (
                  <div
                    style={{
                      background: 'rgba(255, 251, 235, 0.96)',
                      border: '1px solid #fcd34d',
                      color: '#92400e',
                      padding: '11px 14px',
                      borderRadius: '18px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      lineHeight: 1.45,
                    }}
                  >
                    ⚠️ {avisoSessaoEncerrada}
                  </div>
                )}

                {/* CAMPO: LOGIN / USUÁRIO / CPF */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', paddingLeft: '8px', paddingRight: '6px' }}>
                    <label
                      style={{
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: corTextoCard,
                        opacity: 0.92,
                        margin: 0,
                      }}
                    >
                      {isMasterMode ? 'Usuário Master' : 'Usuário ou Login'}
                    </label>
                    {tentativasFalhas > 0 && !bloqueadoAte && (
                      <span
                        style={{
                          fontSize: '0.74rem',
                          color: corTextoCard,
                          background: 'rgba(220, 38, 38, 0.85)',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontWeight: 700,
                        }}
                      >
                        Tentativa {tentativasFalhas}/{MAX_TENTATIVAS_LOGIN}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    name="username_login_input"
                    autoComplete="off"
                    placeholder={
                      isMasterMode
                        ? 'Digite o usuário Master'
                        : lojaAlvo?.segmentoLoja === 'food_service'
                        ? 'CNPJ / Identificador da loja ou login do operador'
                        : 'Digite seu login, CPF ou usuário'
                    }
                    value={usuarioOuCpf}
                    onChange={(e) => {
                      setUsuarioOuCpf(e.target.value);
                      if (avisoDesbloqueio) setAvisoDesbloqueio('');
                      onLimparAvisoSessaoEncerrada?.();
                    }}
                    style={{
                      width: '100%',
                      padding: '13px 20px',
                      borderRadius: '9999px',
                      border: '1.5px solid rgba(255, 255, 255, 0.45)',
                      fontSize: '0.96rem',
                      boxSizing: 'border-box',
                      outline: 'none',
                      color: '#0f172a',
                      background: 'rgba(241, 245, 249, 0.94)',
                      boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.08)',
                      transition: 'border-color 0.2s, background 0.2s',
                    }}
                    required
                    autoCapitalize="none"
                    autoFocus
                  />
                </div>

                {/* CAMPO: SENHA */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: corTextoCard,
                      opacity: 0.92,
                      marginBottom: '6px',
                      paddingLeft: '8px',
                    }}
                  >
                    {isMasterMode ? 'Senha Master' : 'Senha'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={senhaVisivel ? 'text' : 'password'}
                      name="password_login_input"
                      autoComplete="new-password"
                      placeholder={isMasterMode ? 'Digite sua senha Master' : 'Digite sua senha'}
                      value={senhaOuPin}
                      onChange={(e) => {
                        setSenhaOuPin(e.target.value);
                        if (avisoDesbloqueio) setAvisoDesbloqueio('');
                        onLimparAvisoSessaoEncerrada?.();
                      }}
                      style={{
                        width: '100%',
                        padding: '13px 48px 13px 20px',
                        borderRadius: '9999px',
                        border: '1.5px solid rgba(255, 255, 255, 0.45)',
                        fontSize: '0.96rem',
                        boxSizing: 'border-box',
                        outline: 'none',
                        color: '#0f172a',
                        background: 'rgba(241, 245, 249, 0.94)',
                        boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.08)',
                        transition: 'border-color 0.2s, background 0.2s',
                      }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setSenhaVisivel(!senhaVisivel)}
                      disabled={!!bloqueadoAte}
                      style={{
                        position: 'absolute',
                        right: '14px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: bloqueadoAte ? 'not-allowed' : 'pointer',
                        color: '#475569',
                        padding: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      title={senhaVisivel ? 'Ocultar senha' : 'Ver senha'}
                    >
                      {senhaVisivel ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* MENSAGEM DE ERRO */}
                {erro && !bloqueadoAte && (
                  <div
                    style={{
                      background: 'rgba(254, 242, 242, 0.96)',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      padding: '11px 14px',
                      borderRadius: '18px',
                      fontSize: '0.84rem',
                      lineHeight: 1.45,
                      fontWeight: 700,
                    }}
                  >
                    {erro.startsWith('⚠️') ? erro : `⚠️ ${erro}`}
                  </div>
                )}

                {/* BOTÃO DE ENTRADA */}
                <button
                  type="submit"
                  disabled={carregando || !!bloqueadoAte}
                  style={{
                    background: bloqueadoAte ? '#94a3b8' : temaLogin.corBotao,
                    color: bloqueadoAte ? '#ffffff' : corTextoBotao,
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '9999px',
                    fontWeight: 800,
                    fontSize: '1.02rem',
                    cursor: bloqueadoAte ? 'not-allowed' : carregando ? 'wait' : 'pointer',
                    boxShadow: bloqueadoAte ? 'none' : '0 10px 24px rgba(0, 0, 0, 0.28)',
                    marginTop: '8px',
                    transition: 'transform 0.15s ease, opacity 0.15s ease',
                  }}
                >
                  {bloqueadoAte
                    ? `🔒 Bloqueado (${formatarTempo(segundosRestantes)})`
                    : carregando
                    ? 'Validando...'
                    : 'Login'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
