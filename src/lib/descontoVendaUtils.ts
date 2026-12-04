export type TipoDescontoVenda = 'valor' | 'percentual';

export const LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL = 5;

export interface CalculoDescontoVenda {
  subtotal: number;
  descontoAplicado: number;
  valorFinal: number;
  percentualEfetivo: number;
  foiLimitado: boolean;
}

export interface ValidacaoDescontoVenda {
  valido: boolean;
  erro?: string;
  exigeConfirmacao: boolean;
  mensagemConfirmacao?: string;
  calculo: CalculoDescontoVenda;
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

/**
 * Valida o desconto antes de aplicar na venda:
 * - Bloqueia valores negativos, > 100% ou maiores que o subtotal da compra.
 * - Sinaliza confirmação obrigatória quando o desconto efetivo ultrapassa 5%.
 */
export function validarDescontoVenda(
  subtotalBruto: number,
  tipo: TipoDescontoVenda,
  valorEntrada: number
): ValidacaoDescontoVenda {
  const subtotal =
    Number.isFinite(subtotalBruto) && subtotalBruto > 0
      ? Number(subtotalBruto.toFixed(2))
      : 0;
  const entradaRaw = Number.isFinite(valorEntrada) ? valorEntrada : 0;

  if (entradaRaw < 0) {
    return {
      valido: false,
      erro: 'O desconto não pode ser negativo.',
      exigeConfirmacao: false,
      calculo: {
        subtotal,
        descontoAplicado: 0,
        valorFinal: subtotal,
        percentualEfetivo: 0,
        foiLimitado: false,
      },
    };
  }

  if (entradaRaw === 0) {
    return {
      valido: true,
      exigeConfirmacao: false,
      calculo: {
        subtotal,
        descontoAplicado: 0,
        valorFinal: subtotal,
        percentualEfetivo: 0,
        foiLimitado: false,
      },
    };
  }

  if (subtotal <= 0) {
    return {
      valido: false,
      erro: 'Adicione produtos ao carrinho antes de aplicar desconto.',
      exigeConfirmacao: false,
      calculo: {
        subtotal: 0,
        descontoAplicado: 0,
        valorFinal: 0,
        percentualEfetivo: 0,
        foiLimitado: true,
      },
    };
  }

  if (tipo === 'percentual' && entradaRaw > 100) {
    return {
      valido: false,
      erro: 'O desconto em porcentagem não pode ser maior que 100%.',
      exigeConfirmacao: false,
      calculo: {
        subtotal,
        descontoAplicado: 0,
        valorFinal: subtotal,
        percentualEfetivo: 0,
        foiLimitado: true,
      },
    };
  }

  if (tipo === 'valor' && entradaRaw > subtotal + 0.0001) {
    return {
      valido: false,
      erro: `O desconto (R$ ${entradaRaw.toFixed(2).replace('.', ',')}) não pode ser maior que o valor da compra (R$ ${subtotal.toFixed(2).replace('.', ',')}).`,
      exigeConfirmacao: false,
      calculo: {
        subtotal,
        descontoAplicado: 0,
        valorFinal: subtotal,
        percentualEfetivo: 0,
        foiLimitado: true,
      },
    };
  }

  const calculo = calcularDescontoVenda(subtotal, tipo, entradaRaw);
  const exigeConfirmacao =
    tipo === 'percentual'
      ? entradaRaw > LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL
      : (calculo.descontoAplicado / subtotal) * 100 >
        LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL + 1e-9;

  const mensagemConfirmacao = exigeConfirmacao
    ? `⚠️ Atenção: Desconto acima de ${LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL}% (${calculo.percentualEfetivo.toFixed(1).replace('.', ',')}%)\n\n` +
      `Subtotal da compra: R$ ${calculo.subtotal.toFixed(2).replace('.', ',')}\n` +
      `Desconto aplicado: -R$ ${calculo.descontoAplicado.toFixed(2).replace('.', ',')}\n` +
      `Total final a cobrar: R$ ${calculo.valorFinal.toFixed(2).replace('.', ',')}\n\n` +
      `Deseja confirmar este desconto e finalizar a venda?`
    : undefined;

  return {
    valido: true,
    exigeConfirmacao,
    ...(mensagemConfirmacao ? { mensagemConfirmacao } : {}),
    calculo,
  };
}

export const MIN_PESSOAS_DIVISAO = 2;
export const MAX_PESSOAS_DIVISAO = 50;

export interface CalculoDivisaoConta {
  total: number;
  pessoas: number;
  valorPorPessoa: number;
}

/**
 * Calcula a divisão igualitária do valor total da venda pela quantidade de pessoas.
 */
export function calcularDivisaoConta(
  total: number,
  qtdPessoas: number
): CalculoDivisaoConta {
  const totalSeguro =
    Number.isFinite(total) && total > 0 ? Number(total.toFixed(2)) : 0;
  const pessoas = Math.max(
    1,
    Math.min(MAX_PESSOAS_DIVISAO, Math.floor(Number(qtdPessoas) || 1))
  );
  const valorPorPessoa =
    totalSeguro > 0 ? Number((totalSeguro / pessoas).toFixed(2)) : 0;

  return {
    total: totalSeguro,
    pessoas,
    valorPorPessoa,
  };
}

/**
 * Sanitiza texto digitado no campo de quantidade de pessoas:
 * aceita somente dígitos (máx. 2), remove zeros à esquerda (ex: "02" -> "2")
 * e permite string vazia ao apagar sem travar o cursor.
 */
export function sanitizarQuantidadePessoasInput(valorBruto: string): string {
  const digitos = String(valorBruto ?? '').replace(/\D/g, '').slice(0, 2);
  if (!digitos) return '';
  return digitos.replace(/^0+/, '');
}

/**
 * Define se a forma de pagamento selecionada permite exibir a divisão de conta por pessoas.
 * Na venda em Fiado (caderneta de cliente), o botão de divisão não é exibido.
 */
export function permiteDivisaoContaPorFormaPagamento(formaPagamento?: string | null): boolean {
  return String(formaPagamento || '').trim().toLowerCase() !== 'fiado';
}
