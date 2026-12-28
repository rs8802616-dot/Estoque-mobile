import { ConfiguracaoDelivery, HorarioDiaSemanaDelivery } from '../types';

export const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function criarHorariosPorDiaPadrao(
  abertura = '08:00',
  fechamento = '23:59'
): Record<number, HorarioDiaSemanaDelivery> {
  const mapa: Record<number, HorarioDiaSemanaDelivery> = {};
  for (let d = 0; d <= 6; d += 1) {
    mapa[d] = {
      aberto: true,
      abertura: abertura || '08:00',
      fechamento: fechamento || '23:59',
      pausaInicio: '',
      pausaFim: '',
    };
  }
  return mapa;
}

export const DEFAULT_CONFIG_DELIVERY: ConfiguracaoDelivery = {
  ativo: true,
  raioMaximoKm: 7,
  taxaEntregaFixa: 5.0,
  valorMinimoPedido: 15.0,
  pedidoMinimo: 15.0,
  tempoMinimoMinutos: 25,
  tempoMaximoMinutos: 45,
  tempoMedioMinutos: 35,
  aceitaPix: true,
  chavePix: '',
  aceitaCartaoEntrega: true,
  aceitaDinheiro: true,
  horarioAbertura: '08:00',
  horarioFechamento: '23:59',
  mensagemBoasVindas: 'Peça direto pelo nosso catálogo online e receba rapidinho em casa!',
  repeticoesAlerta: 3,
  aceitarAutomatico: false,
  imprimirAutomatico: false,
  larguraImpressao: '80mm',
};

export interface StatusHorarioDelivery {
  aberta: boolean;
  motivo?: string;
  horarioFormatado: string;
}

/**
 * Formata HH:MM local sem depender de Intl/ICU (evita "24:xx" em navegadores antigos).
 */
export function formatarHoraMinutoLocal(data: Date = new Date()): string {
  const hh = String(data.getHours()).padStart(2, '0');
  const mm = String(data.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Verifica se a loja está aberta para delivery considerando:
 * 1. O botão manual ativo (Ligar/Desligar)
 * 2. Abertura manual forçada temporária (aberturaForcadaAte)
 * 3. O horário de início e término configurado (ex: 08:00 às 23:00 ou 18:00 às 02:00)
 */
export function verificarStatusFuncionamentoDelivery(
  config?: ConfiguracaoDelivery | null,
  agora: Date = new Date()
): StatusHorarioDelivery {
  if (!config) {
    return {
      aberta: true,
      horarioFormatado: '08:00 às 23:00',
    };
  }

  const inicio = config.horarioAbertura || '08:00';
  const fim = config.horarioFechamento || '23:00';
  const horarioFormatado = `${inicio} às ${fim}`;

  // Se a loja foi desligada manualmente no botão Ligar/Desligar
  if (config.ativo === false) {
    return {
      aberta: false,
      motivo: 'A loja está temporariamente fechada para pedidos delivery no momento.',
      horarioFormatado,
    };
  }

  // Se o lojista abriu manualmente fora do horário até um timestamp limite
  if (typeof config.aberturaForcadaAte === 'number' && config.aberturaForcadaAte > agora.getTime()) {
    return {
      aberta: true,
      horarioFormatado,
    };
  }

  // Verifica horário atual local (HH:MM)
  const horaMinutoAtual = formatarHoraMinutoLocal(agora);
  const diaSemana = agora.getDay();
  const diaCfg = config.horariosPorDia ? config.horariosPorDia[diaSemana] : undefined;

  if (diaCfg) {
    if (diaCfg.aberto === false) {
      return {
        aberta: false,
        motivo: `A loja não abre neste dia da semana (${DIAS_SEMANA_CURTO[diaSemana]}).`,
        horarioFormatado: 'Fechado hoje',
      };
    }

    const aberturaDia = diaCfg.abertura || inicio;
    const fechamentoDia = diaCfg.fechamento || fim;
    const horarioDiaFmt = `${aberturaDia} às ${fechamentoDia}`;

    if (diaCfg.pausaInicio && diaCfg.pausaFim) {
      const emPausa =
        diaCfg.pausaInicio <= diaCfg.pausaFim
          ? horaMinutoAtual >= diaCfg.pausaInicio && horaMinutoAtual < diaCfg.pausaFim
          : horaMinutoAtual >= diaCfg.pausaInicio || horaMinutoAtual < diaCfg.pausaFim;
      if (emPausa) {
        return {
          aberta: false,
          motivo: `Pausa temporária no atendimento (retorno às ${diaCfg.pausaFim}).`,
          horarioFormatado: horarioDiaFmt,
        };
      }
    }

    const dentroHorarioDia =
      aberturaDia <= fechamentoDia
        ? horaMinutoAtual >= aberturaDia && horaMinutoAtual <= fechamentoDia
        : horaMinutoAtual >= aberturaDia || horaMinutoAtual <= fechamentoDia;

    if (!dentroHorarioDia) {
      return {
        aberta: false,
        motivo: `Nosso atendimento de ${DIAS_SEMANA_CURTO[diaSemana]} funciona das ${aberturaDia} às ${fechamentoDia}.`,
        horarioFormatado: horarioDiaFmt,
      };
    }

    return {
      aberta: true,
      horarioFormatado: horarioDiaFmt,
    };
  }

  let dentroDoHorario = false;
  if (inicio <= fim) {
    // Horário normal no mesmo dia (ex: 08:00 às 23:00)
    dentroDoHorario = horaMinutoAtual >= inicio && horaMinutoAtual <= fim;
  } else {
    // Horário que cruza a meia-noite (ex: 18:00 às 02:00)
    dentroDoHorario = horaMinutoAtual >= inicio || horaMinutoAtual <= fim;
  }

  if (!dentroDoHorario) {
    return {
      aberta: false,
      motivo: `Nosso delivery funciona das ${inicio} às ${fim}. No momento estamos fora do horário de atendimento.`,
      horarioFormatado,
    };
  }

  return {
    aberta: true,
    horarioFormatado,
  };
}
