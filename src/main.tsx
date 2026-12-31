import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { inicializarMonitoramentoErros } from './lib/errorMonitoring';
import './index.css';

inicializarMonitoramentoErros();

// Limpa caches antigos do Service Worker e dados locais de lojas antigas após reset do banco
if (typeof window !== 'undefined') {
  try {
    const RESET_FLAG = 'app_clean_reset_v20261129';
    if (localStorage.getItem(RESET_FLAG) !== '1') {
      const prefixosLojas = [
        'estoque_',
        'vendas_',
        'pedidos_delivery_',
        'motoboy_pedido_',
        'motoboy_entregue_ts_',
        'config_delivery_',
        'clientes_devedores_',
        'comandas_',
        'sessoes_caixa_',
        'movimentacoes_caixa_',
        'operadores_caixa_',
        'painel_token_sessao_',
        'motoboy_token_sessao_',
      ];
      const chavesExatas = [
        'lista_supermercados_app',
        'listaSupermercados',
        'supermercadoAtualId',
        'supermercadoNome',
        'ultimo_acesso_autorizado_v1',
        'usuario_autenticado',
        'perfilAtivoTipo',
        'operadorAtivoId',
        'operadorNomeAtivo',
        'sessao_ativa_token',
      ];
      chavesExatas.forEach((k) => localStorage.removeItem(k));
      Object.keys(localStorage).forEach((k) => {
        if (prefixosLojas.some((p) => k.startsWith(p))) {
          localStorage.removeItem(k);
        }
      });
      sessionStorage.removeItem('sessao_loja_ativa');
      localStorage.setItem(RESET_FLAG, '1');
    }
  } catch {}
  // Auto-recuperação segura caso o celular tenha HTML antigo apontando para chunk/CSS removido em deploy recente
  const recuperarChunkDesatualizado = () => {
    const helperGlobal = (window as unknown as { __recuperarAssetEstoque?: () => void }).__recuperarAssetEstoque;
    if (typeof helperGlobal === 'function') {
      helperGlobal();
      return;
    }
    try {
      const CHAVE_RELOAD_CHUNK = 'asset_recovery_reload_ts';
      const ultimo = Number(sessionStorage.getItem(CHAVE_RELOAD_CHUNK) || '0');
      if (Date.now() - ultimo < 15000) return;
      sessionStorage.setItem(CHAVE_RELOAD_CHUNK, String(Date.now()));
      if ('caches' in window) {
        window.caches.keys().then((names) => {
          return Promise.all(names.map((name) => window.caches.delete(name).catch(() => false)));
        }).finally(() => {
          window.location.reload();
        });
        return;
      }
      globalThis.location?.reload();
    } catch {}
  };

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recuperarChunkDesatualizado();
  });

  // Garante que o CSS principal (/assets/*.css) realmente carregou mesmo se o erro ocorreu antes do bundle JS
  window.addEventListener('load', () => {
    try {
      const linksCss = Array.from(
        document.querySelectorAll('link[rel="stylesheet"][href*="/assets/"]')
      ) as HTMLLinkElement[];
      const algumFalhou = linksCss.some((lnk) => !lnk.sheet);
      if (algumFalhou) {
        recuperarChunkDesatualizado();
      }
    } catch {}
  });

  if ('serviceWorker' in navigator) {
    let recarregandoSw = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recarregandoSw) return;
      const ultimoReloadSw = Number(sessionStorage.getItem('sw_auto_reload_ts') || '0');
      if (Date.now() - ultimoReloadSw < 15000) return;
      recarregandoSw = true;
      sessionStorage.setItem('sw_auto_reload_ts', String(Date.now()));
      window.location.reload();
    });
    const checarAtualizacaoSw = () => {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => {
          reg.update().catch(() => {});
        });
      }).catch(() => {});
    };
    checarAtualizacaoSw();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checarAtualizacaoSw();
    });
    setInterval(checarAtualizacaoSw, 5 * 60 * 1000);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
