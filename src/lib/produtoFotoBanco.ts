import { auth } from './firebase';
import {
  comprimirImagemParaArmazenamento,
  ehUrlFirebaseStorageProprio,
  ehUrlImagemExternaTerceiro,
} from './imageCompressor';

const LIMITE_CARACTERES_FOTO_BANCO = 500_000;
const cacheMaterializacao = new Map<string, Promise<string>>();

export interface OpcoesMaterializacaoFoto {
  buscarPorEanSeVazio?: boolean;
}

/**
 * Garante que a foto de um produto seja armazenável de forma confiável no Firestore/IndexedDB:
 * - Data URLs locais são comprimidas para ~300px (WebP/JPEG).
 * - URLs do próprio Firebase Storage (`adega-delivery-pdv`) são mantidas intactas.
 * - URLs externas de terceiros (SI5, Cosmos, BomJawaKit, etc.) são baixadas via `/api/baixar-imagem-produto`,
 *   comprimidas e convertidas em `data:image/...` para nunca depender de CDNs externos no celular/tablet do cliente.
 */
export async function materializarFotoProdutoParaBanco(
  fotoUrl?: string,
  codigoEan?: string,
  opcoes?: OpcoesMaterializacaoFoto
): Promise<string> {
  const fotoLimpa = typeof fotoUrl === 'string' ? fotoUrl.trim() : '';
  const eanLimpo = String(codigoEan || '').replace(/\D/g, '');
  const temEanValido = /^\d{8,14}$/.test(eanLimpo) && !/^0+$/.test(eanLimpo);

  if (fotoLimpa && fotoLimpa.toLowerCase().startsWith('data:image/')) {
    try {
      const comprimida = await comprimirImagemParaArmazenamento(fotoLimpa, 300, 0.68);
      if (comprimida && comprimida.length <= LIMITE_CARACTERES_FOTO_BANCO) {
        return comprimida;
      }
    } catch {}
    return '';
  }

  if (fotoLimpa && ehUrlFirebaseStorageProprio(fotoLimpa)) {
    return fotoLimpa;
  }

  const deveBaixarBackend =
    ehUrlImagemExternaTerceiro(fotoLimpa) ||
    (!fotoLimpa && Boolean(opcoes?.buscarPorEanSeVazio) && temEanValido);

  if (!deveBaixarBackend || typeof window === 'undefined') {
    return fotoLimpa;
  }

  const chaveCache = `${fotoLimpa}|${temEanValido ? eanLimpo : ''}`;
  const emAndamento = cacheMaterializacao.get(chaveCache);
  if (emAndamento) {
    return emAndamento;
  }

  const promessa = (async (): Promise<string> => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 10000) : null;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      try {
        const idToken = await auth?.currentUser?.getIdToken?.();
        if (idToken) {
          headers['Authorization'] = `Bearer ${idToken}`;
        }
      } catch {}

      const res = await fetch('/api/baixar-imagem-produto', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          ...(fotoLimpa ? { url: fotoLimpa } : {}),
          ...(temEanValido ? { ean: eanLimpo } : {}),
        }),
      });

      if (!res.ok) {
        cacheMaterializacao.delete(chaveCache);
        return fotoLimpa;
      }

      const json = await res.json().catch(() => null);
      const dataUrlBruta = typeof json?.dataUrl === 'string' ? json.dataUrl.trim() : '';
      if (!json?.ok || !dataUrlBruta.toLowerCase().startsWith('data:image/')) {
        cacheMaterializacao.delete(chaveCache);
        return fotoLimpa;
      }

      let finalDataUrl = '';
      try {
        const comprimida = await comprimirImagemParaArmazenamento(dataUrlBruta, 300, 0.68);
        if (comprimida && comprimida.toLowerCase().startsWith('data:image/')) {
          finalDataUrl = comprimida;
        }
      } catch {
        finalDataUrl = '';
      }

      if (finalDataUrl && finalDataUrl.length < LIMITE_CARACTERES_FOTO_BANCO) {
        return finalDataUrl;
      }

      cacheMaterializacao.delete(chaveCache);
      return fotoLimpa;
    } catch {
      cacheMaterializacao.delete(chaveCache);
      return fotoLimpa;
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  })();

  cacheMaterializacao.set(chaveCache, promessa);
  return promessa;
}
