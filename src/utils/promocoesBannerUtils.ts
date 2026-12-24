import type { PromocaoBannerDelivery } from '../types';

function parseDataPromocao(valor: string | undefined, fimDoDiaPadrao: boolean): number | null {
  const bruto = String(valor || '').trim();
  if (!bruto) return null;

  // Formato YYYY-MM-DD (sem hora): início às 00:00:00 ou fim às 23:59:59.999 local
  const matchDataSimples = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bruto);
  if (matchDataSimples) {
    const ano = Number(matchDataSimples[1]);
    const mes = Number(matchDataSimples[2]) - 1;
    const dia = Number(matchDataSimples[3]);
    const d = fimDoDiaPadrao
      ? new Date(ano, mes, dia, 23, 59, 59, 999)
      : new Date(ano, mes, dia, 0, 0, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  // Formato YYYY-MM-DDTHH:mm
  const parsed = new Date(bruto);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

export function promocaoBannerEstaVigente(
  promo: PromocaoBannerDelivery,
  agoraMs: number = Date.now()
): boolean {
  if (!promo || !promo.ativo) return false;
  if (!String(promo.titulo || '').trim()) return false;

  const inicioMs = parseDataPromocao(promo.dataInicio, false);
  if (inicioMs !== null && agoraMs < inicioMs) return false;

  const fimMs = parseDataPromocao(promo.dataFim, true);
  if (fimMs !== null && agoraMs > fimMs) return false;

  return true;
}

export function filtrarPromocoesBannerVigentes(
  promocoes?: PromocaoBannerDelivery[],
  agoraMs: number = Date.now()
): PromocaoBannerDelivery[] {
  if (!Array.isArray(promocoes) || promocoes.length === 0) return [];
  return promocoes.filter((p) => promocaoBannerEstaVigente(p, agoraMs));
}
