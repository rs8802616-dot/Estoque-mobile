import type { ConfigAcrescimoHorario, ConfiguracaoDelivery, Supermercado } from '../types';

export const DEFAULT_ACRESCIMO_HORARIO: ConfigAcrescimoHorario = {
  ativo: false,
  horaInicio: '22:00',
  horaFim: '06:00',
  modo: 'todos',
  percentualGeral: 10,
  percentuaisPorItem: {},
  aplicarNoDelivery: true,
};

export function parseHorarioParaMinutos(hhmm?: string | null): number | null {
  const limpo = String(hhmm || '').trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(limpo);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

/**
 * Verifica se o horário atual está dentro da janela [horaInicio, horaFim).
 * Suporta janelas no mesmo dia (ex.: 18:00 -> 23:30) e janelas que atravessam a meia-noite (ex.: 22:00 -> 06:00).
 */
export function estaDentroDoHorarioAcrescimo(
  horaInicio?: string | null,
  horaFim?: string | null,
  agora: Date = new Date()
): boolean {
  const ini = parseHorarioParaMinutos(horaInicio);
  const fim = parseHorarioParaMinutos(horaFim);
  if (ini === null || fim === null || ini === fim) return false;
  const atual = agora.getHours() * 60 + agora.getMinutes();
  if (ini < fim) {
    return atual >= ini && atual < fim;
  }
  // Atravessa a meia-noite (ex: 22:00 -> 06:00)
  return atual >= ini || atual < fim;
}

export function sanitizarConfigAcrescimoHorario(
  raw?: Partial<ConfigAcrescimoHorario> | null
): ConfigAcrescimoHorario {
  const horaInicio =
    parseHorarioParaMinutos(raw?.horaInicio) !== null
      ? String(raw?.horaInicio).trim().padStart(5, '0')
      : DEFAULT_ACRESCIMO_HORARIO.horaInicio;
  const horaFim =
    parseHorarioParaMinutos(raw?.horaFim) !== null
      ? String(raw?.horaFim).trim().padStart(5, '0')
      : DEFAULT_ACRESCIMO_HORARIO.horaFim;
  const modo: 'todos' | 'por_item' = raw?.modo === 'por_item' ? 'por_item' : 'todos';
  const pctGeral = Math.min(500, Math.max(0, Number(raw?.percentualGeral) || 0));

  const mapaLimpo: Record<string, number> = {};
  if (raw?.percentuaisPorItem && typeof raw.percentuaisPorItem === 'object') {
    for (const [cod, val] of Object.entries(raw.percentuaisPorItem)) {
      const codLimpo = String(cod || '').trim();
      const num = Math.min(500, Math.max(0, Number(val) || 0));
      if (codLimpo && num > 0) {
        mapaLimpo[codLimpo] = Number(num.toFixed(2));
      }
    }
  }

  return {
    ativo: Boolean(raw?.ativo),
    horaInicio,
    horaFim,
    modo,
    percentualGeral: Number(pctGeral.toFixed(2)),
    percentuaisPorItem: mapaLimpo,
    aplicarNoDelivery: raw?.aplicarNoDelivery !== false,
  };
}

export function resolverConfigAcrescimoHorario(
  loja?: Pick<Supermercado, 'acrescimoHorario'> | null,
  configDelivery?: Pick<ConfiguracaoDelivery, 'acrescimoHorario'> | null
): ConfigAcrescimoHorario | null {
  if (loja?.acrescimoHorario) {
    return sanitizarConfigAcrescimoHorario(loja.acrescimoHorario);
  }
  if (configDelivery?.acrescimoHorario) {
    return sanitizarConfigAcrescimoHorario(configDelivery.acrescimoHorario);
  }
  return null;
}

export function obterPercentualAcrescimoItem(
  config?: ConfigAcrescimoHorario | null,
  codigoProduto?: string | null,
  agora: Date = new Date()
): number {
  if (!config || !config.ativo) return 0;
  if (!estaDentroDoHorarioAcrescimo(config.horaInicio, config.horaFim, agora)) return 0;

  if (config.modo === 'por_item') {
    const cod = String(codigoProduto || '').trim();
    if (!cod || !config.percentuaisPorItem) return 0;
    const pct = Number(config.percentuaisPorItem[cod] || 0);
    return pct > 0 ? pct : 0;
  }

  const geral = Number(config.percentualGeral) || 0;
  return geral > 0 ? geral : 0;
}

export interface ResultadoPrecoHorario {
  precoBase: number;
  precoFinal: number;
  percentualAplicado: number;
  acrescimoAtivo: boolean;
}

export function calcularPrecoComAcrescimoHorario(
  precoBase: number,
  config?: ConfigAcrescimoHorario | null,
  codigoProduto?: string | null,
  agora: Date = new Date()
): ResultadoPrecoHorario {
  const base = Math.max(0, Number(precoBase) || 0);
  const pct = obterPercentualAcrescimoItem(config, codigoProduto, agora);
  if (pct <= 0 || base <= 0) {
    return {
      precoBase: Number(base.toFixed(2)),
      precoFinal: Number(base.toFixed(2)),
      percentualAplicado: 0,
      acrescimoAtivo: false,
    };
  }
  const precoFinal = Number((base * (1 + pct / 100)).toFixed(2));
  return {
    precoBase: Number(base.toFixed(2)),
    precoFinal,
    percentualAplicado: pct,
    acrescimoAtivo: true,
  };
}
