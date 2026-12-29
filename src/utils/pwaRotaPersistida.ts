export interface StorageLike {
  getItem(key: string): string | null;
  length: number;
  key(index: number): string | null;
}

/**
 * Restaura a última rota autorizada do dispositivo quando o PWA instalado
 * abre na raiz (`/`) sem query string após reiniciar o PC ou tablet.
 */
export function resolverRotaPersistidaPwa(
  rawPath: string,
  rawSearch: string,
  localStore?: StorageLike | null
): string {
  const pathLimpo = String(rawPath || '');
  const searchLimpo = String(rawSearch || '');
  const params = new URLSearchParams(searchLimpo);
  const temParametroRota =
    /^\/p\/([^/]+\/)?\d{1,12}\/?$/.test(pathLimpo) ||
    params.has('portal') ||
    params.has('rede') ||
    params.has('loja') ||
    params.has('loja_id') ||
    params.has('painel') ||
    params.has('motoboy') ||
    params.has('p') ||
    params.has('e') ||
    params.has('delivery');

  if (temParametroRota || !localStore) {
    return searchLimpo;
  }

  try {
    const salvo = localStore.getItem('ultimo_acesso_autorizado_v1');
    if (salvo && salvo.startsWith('?')) {
      return salvo;
    }

    const perfilSalvo = localStore.getItem('perfilAtivoTipo');
    const lojaSalva = localStore.getItem('supermercadoAtualId');
    const masterTokenSalvo = localStore.getItem('portal_master_token_sessao');
    const redeTokenSalvo = localStore.getItem('portal_rede_token_sessao');

    if (perfilSalvo === 'dona_app') {
      return '?portal=master';
    }

    if (redeTokenSalvo && !masterTokenSalvo) {
      return '?portal=rede';
    }

    if (lojaSalva && localStore.getItem(`painel_token_sessao_${lojaSalva}`)) {
      return `?loja=${encodeURIComponent(lojaSalva)}&painel=admin`;
    }

    if (masterTokenSalvo) {
      return '?portal=master';
    }

    if (lojaSalva) {
      return `?loja=${encodeURIComponent(lojaSalva)}&painel=admin`;
    }

    let slugTokenLoja: string | null = null;
    for (let i = 0; i < localStore.length; i += 1) {
      const k = localStore.key(i);
      if (k && k.startsWith('painel_token_sessao_')) {
        const val = localStore.getItem(k);
        if (val) {
          slugTokenLoja = k.slice('painel_token_sessao_'.length).trim();
          break;
        }
      }
    }

    if (slugTokenLoja) {
      return `?loja=${encodeURIComponent(slugTokenLoja)}&painel=admin`;
    }
  } catch {
    return searchLimpo;
  }

  return searchLimpo;
}
