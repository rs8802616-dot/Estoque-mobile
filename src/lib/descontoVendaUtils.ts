export type TipoDescontoVenda = 'valor' | 'percentual';

export interface CalculoDescontoVenda {
  subtotal: number;
  descontoAplicado: number;
  valorFinal: number;
  percentualEfetivo: number;
  foiLimitado: boolean;
}

/**
 * Converte texto digitado em campo de desconto para número não-negativo.
 * Aceita vírgula ou ponto, descarta negativos e múltiplos separadores.
 */
export function parseValorDescontoEntrada(texto: string): number {
  const raw = String(texto ?? '').replace(/\s+/g, '');
  if (!raw || raw.startsWith('-')) return 0;

  const limpo = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  if (!limpo) return 0;

  const idxPonto = limpo.indexOf('.');
  const norm =
    idxPonto >= 0
      ? limpo.slice(0, idxPonto + 1) + limpo.slice(idxPonto + 1).replace(/\./g, '')
      : limpo;
  if (!norm || norm === '.') return 0;

  const num = Number(norm);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num;
}

/**
 * Calcula desconto em R$ ou % com clamp seguro contra valores negativos ou acima do subtotal.
 */
export function calcularDescontoVenda(
  subtotalBruto: number,
  tipo: TipoDescontoVenda,
  valorEntrada: number
): CalculoDescontoVenda {
  const subtotal =
    Number.isFinite(subtotalBruto) && subtotalBruto > 0
      ? Number(subtotalBruto.toFixed(2))
      : 0;
  const entrada =
    Number.isFinite(valorEntrada) && valorEntrada > 0 ? valorEntrada : 0;

  const percentualLimitado = tipo === 'percentual' && entrada > 100;
  const descontoBruto =
    tipo === 'percentual'
      ? (subtotal * Math.min(100, entrada)) / 100
      : entrada;

  const descontoAplicado = Number(
    Math.min(subtotal, Math.max(0, descontoBruto)).toFixed(2)
  );
  const valorFinal = Number(Math.max(0, subtotal - descontoAplicado).toFixed(2));
  const percentualEfetivo =
    subtotal > 0 ? Number(((descontoAplicado / subtotal) * 100).toFixed(1)) : 0;
  const foiLimitado =
    percentualLimitado || (tipo === 'valor' && entrada > subtotal);

  return {
    subtotal,
    descontoAplicado,
    valorFinal,
    percentualEfetivo,
    foiLimitado,
  };
}
