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
  if ('caches' in window) {
    caches.keys().then((names) => {
      names.forEach((name) => {
        if (name !== 'estoque-mobile-pwa-v281') {
          caches.delete(name).catch(() => {});
        }
      });
    }).catch(() => {});
  }
  if ('serviceWorker' in navigator) {
    let recarregandoSw = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recarregandoSw) return;
      if (sessionStorage.getItem('sw_auto_reload_v281') === '1') return;
      recarregandoSw = true;
      sessionStorage.setItem('sw_auto_reload_v281', '1');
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
