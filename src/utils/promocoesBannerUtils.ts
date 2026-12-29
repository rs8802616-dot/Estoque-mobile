import type { CorBannerPromoId, ItemComboPromocao, ItemEstoque, PromocaoBannerDelivery } from '../types';
import { ehProdutoEstoqueIlimitado } from './relatoriosFinanceiros';

export interface EstiloBannerPromo {
  id: CorBannerPromoId;
  label: string;
  previewHex: string;
  gradient: string;
  badgeBg: string;
  accentClass: string;
  dotClass: string;
}

export const CORES_BANNER_PROMO: EstiloBannerPromo[] = [
  {
    id: 'verde',
    label: 'Verde',
    previewHex: '#047857',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #065f46 55%, #047857 100%)',
    badgeBg: '#10b981',
    accentClass: 'text-amber-300',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'vermelho',
    label: 'Vermelho',
    previewHex: '#dc2626',
    gradient: 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 55%, #dc2626 100%)',
    badgeBg: '#ef4444',
    accentClass: 'text-amber-300',
    dotClass: 'bg-amber-300',
  },
  {
    id: 'azul',
    label: 'Azul',
    previewHex: '#0284c7',
    gradient: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 55%, #0284c7 100%)',
    badgeBg: '#0ea5e9',
    accentClass: 'text-amber-300',
    dotClass: 'bg-amber-300',
  },
  {
    id: 'roxo',
    label: 'Roxo',
    previewHex: '#7c3aed',
    gradient: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 55%, #7c3aed 100%)',
    badgeBg: '#8b5cf6',
    accentClass: 'text-amber-300',
    dotClass: 'bg-amber-300',
  },
  {
    id: 'laranja',
    label: 'Laranja',
    previewHex: '#ea580c',
    gradient: 'linear-gradient(135deg, #7c2d12 0%, #c2410c 55%, #ea580c 100%)',
    badgeBg: '#f97316',
    accentClass: 'text-yellow-200',
    dotClass: 'bg-yellow-300',
  },
  {
    id: 'preto',
    label: 'Preto',
    previewHex: '#0f172a',
    gradient: 'linear-gradient(135deg, #020617 0%, #0f172a 55%, #1e293b 100%)',
    badgeBg: '#f59e0b',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'dourado',
    label: 'Dourado',
    previewHex: '#b45309',
    gradient: 'linear-gradient(135deg, #451a03 0%, #92400e 55%, #b45309 100%)',
    badgeBg: '#f59e0b',
    accentClass: 'text-yellow-200',
    dotClass: 'bg-yellow-300',
  },
];

export function obterEstiloBannerPromo(
  cor?: CorBannerPromoId,
  indiceAutomatico: number = 0
): EstiloBannerPromo {
  if (cor) {
    const encontrada = CORES_BANNER_PROMO.find((c) => c.id === cor);
    if (encontrada) return encontrada;
  }
  const idx = Math.abs(Math.floor(indiceAutomatico)) % CORES_BANNER_PROMO.length;
  return CORES_BANNER_PROMO[idx] || CORES_BANNER_PROMO[0];
}

export function obterRestantePromocao(promo: PromocaoBannerDelivery): number | null {
  const limite = Number(promo.quantidadeDisponivel || 0);
  if (!Number.isFinite(limite) || limite <= 0) return null;
  const vendidas = Math.max(0, Number(promo.quantidadeVendida) || 0);
  return Math.max(0, limite - vendidas);
}

export function calcularCombosDisponiveis(
  itensCombo: ItemComboPromocao[] | undefined,
  estoque: Array<
    Pick<ItemEstoque, 'codigo' | 'quantidade'> &
      Partial<Pick<ItemEstoque, 'codigo_barras' | 'validade' | 'estoqueIlimitado' | 'tipoCadastro'>>
  >,
  hojeIso?: string
): number {
  if (!Array.isArray(itensCombo) || itensCombo.length === 0) return 0;

  let minCombos = Infinity;
  for (const ic of itensCombo) {
    const qtdPorCombo = Math.max(1, Number(ic.quantidade) || 1);
    const codAlvo = String(ic.codigo || '').trim();
    if (!codAlvo) return 0;

    const lotes = estoque.filter((e) => {
      const codE = String(e.codigo || '').trim();
      const barE = String(e.codigo_barras || '').trim();
      if (codE !== codAlvo && barE !== codAlvo) return false;
      if (hojeIso && !ehProdutoEstoqueIlimitado(e as ItemEstoque) && e.validade && e.validade < hojeIso) return false;
      return true;
    });

    if (lotes.some((e) => ehProdutoEstoqueIlimitado(e as ItemEstoque) || Number(e.quantidade) >= 999999)) {
      continue;
    }

    const saldoTotal = lotes.reduce((acc, e) => acc + Math.max(0, Number(e.quantidade) || 0), 0);
    const possiveis = Math.floor(saldoTotal / qtdPorCombo);
    if (possiveis < minCombos) minCombos = possiveis;
  }

  return minCombos === Infinity ? 999 : Math.max(0, minCombos);
}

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

  const restante = obterRestantePromocao(promo);
  if (restante !== null && restante <= 0) return false;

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
