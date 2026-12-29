import type { TemaLoginCampanha } from '../types';
import {
  obterFotoCache,
  obterTodasImagensIndexedDB,
  removerImagemIndexedDB,
  salvarImagemIndexedDB,
} from '../lib/imageIndexedDB';

export const CHAVE_CACHE_TEMA_LOGIN = 'tema_login_campanha_cache_v2';
export const CHAVE_IDB_IMAGEM_TEMA_LOGIN = 'tema_login_campanha_img_v2';
export const LIMITE_DATAURL_TEMA_SEM_COMPRESSAO = 3_800_000;
const MARCADOR_IMAGEM_IDB = '__idb__';
const LIMITE_IMAGEM_LOCALSTORAGE = 500_000;

export const TEMA_LOGIN_PADRAO: TemaLoginCampanha = {
  ativo: true,
  tituloCampanha: 'Dezembro Vermelho & Laranja',
  imagemUrl: '/login-campanha-padrao.jpg',
  corGradienteInicio: '#6e0d1d',
  corGradienteFim: '#d95b16',
  corBotao: '#f59e0b',
  corFundoPagina: '#23060c',
  estiloExibicao: 'fundo_cheio',
  posicaoCard: 'centro',
};

export interface PresetCampanhaMes {
  id: string;
  mes: string;
  tituloCampanha: string;
  corGradienteInicio: string;
  corGradienteFim: string;
  corBotao: string;
  corFundoPagina: string;
}

export const PRESETS_CAMPANHAS_MES: PresetCampanhaMes[] = [
  {
    id: 'jan_branco',
    mes: 'Janeiro',
    tituloCampanha: 'Janeiro Branco',
    corGradienteInicio: '#1e3a5f',
    corGradienteFim: '#e2e8f0',
    corBotao: '#0284c7',
    corFundoPagina: '#0f172a',
  },
  {
    id: 'fev_roxo_laranja',
    mes: 'Fevereiro',
    tituloCampanha: 'Fevereiro Roxo & Laranja',
    corGradienteInicio: '#5b21b6',
    corGradienteFim: '#ea580c',
    corBotao: '#f59e0b',
    corFundoPagina: '#1f0b33',
  },
  {
    id: 'mar_azul_lilas',
    mes: 'Março',
    tituloCampanha: 'Março Azul & Lilás',
    corGradienteInicio: '#1d4ed8',
    corGradienteFim: '#7e22ce',
    corBotao: '#38bdf8',
    corFundoPagina: '#0c1630',
  },
  {
    id: 'abr_azul_verde',
    mes: 'Abril',
    tituloCampanha: 'Abril Azul & Verde',
    corGradienteInicio: '#0369a1',
    corGradienteFim: '#15803d',
    corBotao: '#22c55e',
    corFundoPagina: '#061f29',
  },
  {
    id: 'mai_amarelo',
    mes: 'Maio',
    tituloCampanha: 'Maio Amarelo',
    corGradienteInicio: '#78350f',
    corGradienteFim: '#eab308',
    corBotao: '#facc15',
    corFundoPagina: '#1c1205',
  },
  {
    id: 'jun_vermelho',
    mes: 'Junho',
    tituloCampanha: 'Junho Vermelho',
    corGradienteInicio: '#7f1d1d',
    corGradienteFim: '#dc2626',
    corBotao: '#f87171',
    corFundoPagina: '#230606',
  },
  {
    id: 'jul_amarelo',
    mes: 'Julho',
    tituloCampanha: 'Julho Amarelo',
    corGradienteInicio: '#713f12',
    corGradienteFim: '#ca8a04',
    corBotao: '#fde047',
    corFundoPagina: '#1a1104',
  },
  {
    id: 'ago_lilas',
    mes: 'Agosto',
    tituloCampanha: 'Agosto Lilás',
    corGradienteInicio: '#4c1d95',
    corGradienteFim: '#a855f7',
    corBotao: '#c084fc',
    corFundoPagina: '#170829',
  },
  {
    id: 'set_amarelo',
    mes: 'Setembro',
    tituloCampanha: 'Setembro Amarelo',
    corGradienteInicio: '#854d0e',
    corGradienteFim: '#facc15',
    corBotao: '#fbbf24',
    corFundoPagina: '#1f1505',
  },
  {
    id: 'out_rosa',
    mes: 'Outubro',
    tituloCampanha: 'Outubro Rosa',
    corGradienteInicio: '#831843',
    corGradienteFim: '#ec4899',
    corBotao: '#f472b6',
    corFundoPagina: '#240714',
  },
  {
    id: 'nov_azul',
    mes: 'Novembro',
    tituloCampanha: 'Novembro Azul',
    corGradienteInicio: '#1e3a8a',
    corGradienteFim: '#0ea5e9',
    corBotao: '#38bdf8',
    corFundoPagina: '#08142b',
  },
  {
    id: 'dez_vermelho_laranja',
    mes: 'Dezembro',
    tituloCampanha: 'Dezembro Vermelho & Laranja',
    corGradienteInicio: '#6e0d1d',
    corGradienteFim: '#d95b16',
    corBotao: '#f59e0b',
    corFundoPagina: '#23060c',
  },
];

export function validarHexCor(cor: unknown, fallback: string): string {
  const s = String(cor || '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  return fallback.toLowerCase();
}

export function normalizarTemaLogin(raw?: Partial<TemaLoginCampanha> | null): TemaLoginCampanha {
  const imgRaw = typeof raw?.imagemUrl === 'string' ? raw.imagemUrl.trim() : undefined;
  const imgValida =
    imgRaw === undefined
      ? TEMA_LOGIN_PADRAO.imagemUrl
      : imgRaw === ''
      ? ''
      : (imgRaw.startsWith('/') && !imgRaw.startsWith('//') && !imgRaw.includes('..')) ||
        imgRaw.startsWith('https://') ||
        /^data:image\/(jpeg|jpg|png|webp|avif);base64,/i.test(imgRaw)
      ? imgRaw
      : TEMA_LOGIN_PADRAO.imagemUrl;

  return {
    ativo: typeof raw?.ativo === 'boolean' ? raw.ativo : TEMA_LOGIN_PADRAO.ativo,
    tituloCampanha: String(raw?.tituloCampanha ?? TEMA_LOGIN_PADRAO.tituloCampanha)
      .trim()
      .slice(0, 120),
    imagemUrl: imgValida,
    corGradienteInicio: validarHexCor(
      raw?.corGradienteInicio,
      TEMA_LOGIN_PADRAO.corGradienteInicio
    ),
    corGradienteFim: validarHexCor(raw?.corGradienteFim, TEMA_LOGIN_PADRAO.corGradienteFim),
    corBotao: validarHexCor(raw?.corBotao, TEMA_LOGIN_PADRAO.corBotao),
    corFundoPagina: validarHexCor(raw?.corFundoPagina, TEMA_LOGIN_PADRAO.corFundoPagina),
    estiloExibicao: raw?.estiloExibicao === 'lado_a_lado' ? 'lado_a_lado' : 'fundo_cheio',
    posicaoCard:
      raw?.posicaoCard === 'esquerda' || raw?.posicaoCard === 'direita'
        ? raw.posicaoCard
        : 'centro',
    ...(raw?.atualizadoEm ? { atualizadoEm: String(raw.atualizadoEm) } : {}),
  };
}

function hexParaRgb(hex: string): [number, number, number] {
  const limpo = validarHexCor(hex, '#0f172a').slice(1);
  return [
    parseInt(limpo.slice(0, 2), 16),
    parseInt(limpo.slice(2, 4), 16),
    parseInt(limpo.slice(4, 6), 16),
  ];
}

function rgbParaHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g)
    .toString(16)
    .padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

export function calcularCorTextoContraste(hex: string): '#ffffff' | '#0f172a' {
  const [r, g, b] = hexParaRgb(hex);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.64 ? '#0f172a' : '#ffffff';
}

function calcularSaturacao(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

function distanciaCor(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extrai automaticamente uma paleta harmônica (início do gradiente, fim, botão e fundo)
 * a partir de pixels RGBA de uma imagem de campanha.
 */
export function extrairPaletaDePixelsRgb(rgba: Uint8ClampedArray): {
  corGradienteInicio: string;
  corGradienteFim: string;
  corBotao: string;
  corFundoPagina: string;
} {
  const buckets = new Map<string, { count: number; rSum: number; gSum: number; bSum: number }>();

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum < 0.05 || lum > 0.96) continue;

    const qr = Math.round(r / 32) * 32;
    const qg = Math.round(g / 32) * 32;
    const qb = Math.round(b / 32) * 32;
    const key = `${qr}_${qg}_${qb}`;
    const prev = buckets.get(key) || { count: 0, rSum: 0, gSum: 0, bSum: 0 };
    prev.count += 1;
    prev.rSum += r;
    prev.gSum += g;
    prev.bSum += b;
    buckets.set(key, prev);
  }

  if (buckets.size === 0) {
    return {
      corGradienteInicio: TEMA_LOGIN_PADRAO.corGradienteInicio,
      corGradienteFim: TEMA_LOGIN_PADRAO.corGradienteFim,
      corBotao: TEMA_LOGIN_PADRAO.corBotao,
      corFundoPagina: TEMA_LOGIN_PADRAO.corFundoPagina,
    };
  }

  const cores = Array.from(buckets.values())
    .map((b) => {
      const r = b.rSum / b.count;
      const g = b.gSum / b.count;
      const bl = b.bSum / b.count;
      const lum = (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
      const sat = calcularSaturacao(r, g, bl);
      return { rgb: [r, g, bl] as [number, number, number], count: b.count, lum, sat };
    })
    .sort((a, b) => b.count - a.count);

  // Cor 1 (início): tom dominante mais profundo para boa legibilidade do card
  const candidatasProfundas = cores.filter((c) => c.lum >= 0.12 && c.lum <= 0.62);
  const inicio =
    candidatasProfundas.sort((a, b) => b.count * (0.6 + b.sat) - a.count * (0.6 + a.sat))[0] ||
    cores[0];

  // Cor 2 (fim): tom vibrante e distinto da cor 1
  const candidatasFim = cores
    .filter((c) => distanciaCor(c.rgb, inicio.rgb) >= 65 && c.lum >= 0.2 && c.lum <= 0.85)
    .sort((a, b) => b.count * (0.4 + b.sat * 1.4) - a.count * (0.4 + a.sat * 1.4));

  const fimRgb: [number, number, number] = candidatasFim[0]
    ? candidatasFim[0].rgb
    : [
        Math.min(255, inicio.rgb[0] * 1.35 + 24),
        Math.min(255, inicio.rgb[1] * 1.25 + 18),
        Math.min(255, inicio.rgb[2] * 1.2 + 12),
      ];

  // Botão: cor de maior destaque (alta saturação e boa visibilidade)
  const candidatasBotao = [...cores]
    .filter((c) => c.sat >= 0.35 && c.lum >= 0.38 && c.lum <= 0.82)
    .sort((a, b) => b.sat * 2 + b.lum * 0.6 - (a.sat * 2 + a.lum * 0.6));

  const botaoRgb: [number, number, number] = candidatasBotao[0]
    ? candidatasBotao[0].rgb
    : [
        Math.min(255, fimRgb[0] * 1.15 + 20),
        Math.min(255, fimRgb[1] * 1.1 + 15),
        Math.min(255, fimRgb[2] * 0.95),
      ];

  // Fundo da página: versão bem escurecida da cor de início
  const fundoRgb: [number, number, number] = [
    inicio.rgb[0] * 0.28,
    inicio.rgb[1] * 0.28,
    inicio.rgb[2] * 0.28,
  ];

  return {
    corGradienteInicio: rgbParaHex(inicio.rgb[0], inicio.rgb[1], inicio.rgb[2]),
    corGradienteFim: rgbParaHex(fimRgb[0], fimRgb[1], fimRgb[2]),
    corBotao: rgbParaHex(botaoRgb[0], botaoRgb[1], botaoRgb[2]),
    corFundoPagina: rgbParaHex(fundoRgb[0], fundoRgb[1], fundoRgb[2]),
  };
}

export async function extrairPaletaCoresDeImagem(imagemSrc: string): Promise<{
  corGradienteInicio: string;
  corGradienteFim: string;
  corBotao: string;
  corFundoPagina: string;
} | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !imagemSrc) {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        resolve(extrairPaletaDePixelsRgb(imageData.data));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imagemSrc;
  });
}

export function lerTemaLoginCacheLocal(): TemaLoginCampanha {
  if (typeof window === 'undefined') return TEMA_LOGIN_PADRAO;
  try {
    const raw = window.localStorage.getItem(CHAVE_CACHE_TEMA_LOGIN);
    if (!raw) return TEMA_LOGIN_PADRAO;
    const parsed = JSON.parse(raw) as Partial<TemaLoginCampanha>;
    if (parsed?.imagemUrl === MARCADOR_IMAGEM_IDB) {
      const emMemoria = obterFotoCache(CHAVE_IDB_IMAGEM_TEMA_LOGIN);
      return normalizarTemaLogin({
        ...parsed,
        imagemUrl: emMemoria || '',
      });
    }
    return normalizarTemaLogin(parsed);
  } catch {
    return TEMA_LOGIN_PADRAO;
  }
}

export async function hidratarImagemTemaLoginLocal(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const emMemoria = obterFotoCache(CHAVE_IDB_IMAGEM_TEMA_LOGIN);
  if (emMemoria) return emMemoria;
  try {
    const mapa = await obterTodasImagensIndexedDB();
    return mapa.get(CHAVE_IDB_IMAGEM_TEMA_LOGIN) || null;
  } catch {
    return null;
  }
}

export function salvarTemaLoginCacheLocal(tema: TemaLoginCampanha): void {
  if (typeof window === 'undefined') return;
  try {
    const norm = normalizarTemaLogin(tema);
    if (norm.imagemUrl.length > LIMITE_IMAGEM_LOCALSTORAGE) {
      void salvarImagemIndexedDB(CHAVE_IDB_IMAGEM_TEMA_LOGIN, norm.imagemUrl).catch(() => {});
      window.localStorage.setItem(
        CHAVE_CACHE_TEMA_LOGIN,
        JSON.stringify({ ...norm, imagemUrl: MARCADOR_IMAGEM_IDB })
      );
    } else {
      void removerImagemIndexedDB(CHAVE_IDB_IMAGEM_TEMA_LOGIN).catch(() => {});
      window.localStorage.setItem(CHAVE_CACHE_TEMA_LOGIN, JSON.stringify(norm));
    }
  } catch {
    // ignore quota errors
  }
}
