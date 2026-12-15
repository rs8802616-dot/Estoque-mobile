export const APP_VERSION = 'v284';

/**
 * Remove Service Workers antigos, limpa todos os caches do navegador
 * e recarrega a aplicação buscando os arquivos mais recentes do servidor.
 */
export async function forcarAtualizacaoSistema(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {}
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {}
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith('sw_auto_reload_')) {
        sessionStorage.removeItem(k);
      }
    });
  } catch {}
  window.location.reload();
}
