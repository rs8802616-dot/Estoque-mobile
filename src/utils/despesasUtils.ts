import {
  CategoriaDespesaLoja,
  DespesaLoja,
  FormaPagamentoDespesa,
  TipoDespesaLoja,
} from '../types';
import { ehFotoBoletoSegura } from './boletoParser';
import { calcularDiasParaVencer, parseDataFlexivel } from './relatoriosFinanceiros';

export const DIAS_AVISO_BOLETO_PADRAO = 1;

export const CATEGORIAS_DESPESA: {
  id: CategoriaDespesaLoja;
  rotulo: string;
  icone: string;
}[] = [
  { id: 'fornecedor_mercadoria', rotulo: 'Fornecedor / Mercadoria', icone: '📦' },
  { id: 'aluguel', rotulo: 'Aluguel / Ponto', icone: '🏪' },
  { id: 'energia_agua_internet', rotulo: 'Energia, Água e Internet', icone: '⚡' },
  { id: 'salarios_equipe', rotulo: 'Salários / Diárias / Equipe', icone: '👥' },
  { id: 'impostos_taxas', rotulo: 'Impostos / Contabilidade', icone: '🧾' },
  { id: 'manutencao_equipamentos', rotulo: 'Manutenção / Equipamentos', icone: '🛠️' },
  { id: 'frete_entregas', rotulo: 'Frete / Entregas / Combustível', icone: '🚚' },
  { id: 'outros', rotulo: 'Outras Despesas', icone: '💸' },
];

export const FORMAS_PAGAMENTO_DESPESA: {
  id: FormaPagamentoDespesa;
  rotulo: string;
}[] = [
  { id: 'pix', rotulo: 'PIX' },
  { id: 'boleto', rotulo: 'Boleto Bancário' },
  { id: 'dinheiro', rotulo: 'Dinheiro' },
  { id: 'cartao', rotulo: 'Cartão' },
  { id: 'transferencia', rotulo: 'Transferência / TED' },
];

export type StatusVisualDespesa =
  | 'pago'
  | 'vencido'
  | 'vence_hoje'
  | 'vence_amanha'
  | 'vencendo_em_breve'
  | 'a_vencer';

export interface DespesaComAlerta {
  despesa: DespesaLoja;
  diasParaVencer: number;
  statusVisual: StatusVisualDespesa;
  rotulo: string;
}

export interface ResumoAlertasDespesas {
  vencidas: DespesaComAlerta[];
  vencemHoje: DespesaComAlerta[];
  vencemAmanha: DespesaComAlerta[];
  vencendoAntecipado: DespesaComAlerta[];
  alertasAtivos: DespesaComAlerta[];
  proximos7Dias: DespesaComAlerta[];
  valorTotalAlertas: number;
  totalAlertas: number;
  temUrgente: boolean;
}

export interface ResumoFinanceiroDespesas {
  totalPendente: number;
  qtdPendente: number;
  totalVencido: number;
  qtdVencido: number;
  totalVenceHojeOuAmanha: number;
  qtdVenceHojeOuAmanha: number;
  totalPagoMes: number;
  qtdPagoMes: number;
  totalBoletosPendentes: number;
  totalDespesasPendentes: number;
}

export function obterRotuloCategoriaDespesa(categoria?: string): string {
  const encontrada = CATEGORIAS_DESPESA.find((c) => c.id === categoria);
  return encontrada ? `${encontrada.icone} ${encontrada.rotulo}` : '💸 Outras Despesas';
}

export function obterRotuloFormaPagamentoDespesa(forma?: string): string {
  const encontrada = FORMAS_PAGAMENTO_DESPESA.find((f) => f.id === forma);
  return encontrada ? encontrada.rotulo : 'Não informado';
}

export function formatarDataBR(dataIso?: string | null): string {
  const dt = parseDataFlexivel(dataIso, false);
  if (!dt) return String(dataIso || '--/--/----');
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const a = String(dt.getFullYear());
  return `${d}/${m}/${a}`;
}

export function formatarDataIso(dt: Date): string {
  const ano = dt.getFullYear();
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const dia = String(dt.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Soma meses civis preservando o dia sem overflow (ex: 31/01 + 1 mês -> 28 ou 29/02).
 */
export function somarMesesDataIso(dataIso: string, meses: number): string {
  const base = parseDataFlexivel(dataIso, false);
  if (!base) return dataIso;
  const diaOriginal = base.getDate();
  const alvoMesZero = base.getFullYear() * 12 + base.getMonth() + meses;
  const novoAno = Math.floor(alvoMesZero / 12);
  const novoMes = ((alvoMesZero % 12) + 12) % 12;
  const ultimoDiaDoMes = new Date(novoAno, novoMes + 1, 0).getDate();
  const novoDia = Math.min(diaOriginal, ultimoDiaDoMes);
  return formatarDataIso(new Date(novoAno, novoMes, novoDia));
}

export function somarDiasDataIso(dataIso: string, dias: number): string {
  const base = parseDataFlexivel(dataIso, false);
  if (!base) return dataIso;
  return formatarDataIso(
    new Date(base.getFullYear(), base.getMonth(), base.getDate() + Math.trunc(dias))
  );
}

/**
 * Avalia o status visual e de alerta de uma despesa ou boleto.
 * Por padrão avisa **1 dia antes** (`diasParaVencer === 1`), **no dia** (`diasParaVencer === 0`) e **vencidos** (`diasParaVencer < 0`).
 */
export function calcularStatusVencimentoDespesa(
  despesa: DespesaLoja,
  referencia: Date = new Date()
): {
  statusVisual: StatusVisualDespesa;
  diasParaVencer: number | null;
  exigeAlerta: boolean;
  rotulo: string;
} {
  if (despesa.status === 'pago') {
    return {
      statusVisual: 'pago',
      diasParaVencer: null,
      exigeAlerta: false,
      rotulo: 'Pago',
    };
  }

  const dias = calcularDiasParaVencer(despesa.dataVencimento, referencia);
  if (dias === null) {
    return {
      statusVisual: 'a_vencer',
      diasParaVencer: null,
      exigeAlerta: false,
      rotulo: 'Sem data válida',
    };
  }

  const janelaAviso = Math.max(
    1,
    Math.min(90, Math.floor(Number(despesa.diasAvisoAntecipado ?? DIAS_AVISO_BOLETO_PADRAO) || 1))
  );

  if (dias < 0) {
    const atraso = Math.abs(dias);
    return {
      statusVisual: 'vencido',
      diasParaVencer: dias,
      exigeAlerta: true,
      rotulo: atraso === 1 ? 'Vencido ontem' : `Vencido há ${atraso} dias`,
    };
  }

  if (dias === 0) {
    return {
      statusVisual: 'vence_hoje',
      diasParaVencer: 0,
      exigeAlerta: true,
      rotulo: 'Vence HOJE',
    };
  }

  if (dias === 1) {
    return {
      statusVisual: 'vence_amanha',
      diasParaVencer: 1,
      exigeAlerta: true,
      rotulo: 'Vence AMANHÃ',
    };
  }

  if (dias <= janelaAviso) {
    return {
      statusVisual: 'vencendo_em_breve',
      diasParaVencer: dias,
      exigeAlerta: true,
      rotulo: `Vence em ${dias} dias`,
    };
  }

  return {
    statusVisual: 'a_vencer',
    diasParaVencer: dias,
    exigeAlerta: false,
    rotulo: `Vence em ${dias} dias`,
  };
}

export function calcularAlertasDespesas(
  despesas: DespesaLoja[],
  referencia: Date = new Date()
): ResumoAlertasDespesas {
  const vencidas: DespesaComAlerta[] = [];
  const vencemHoje: DespesaComAlerta[] = [];
  const vencemAmanha: DespesaComAlerta[] = [];
  const vencendoAntecipado: DespesaComAlerta[] = [];
  const alertasAtivos: DespesaComAlerta[] = [];
  const proximos7Dias: DespesaComAlerta[] = [];

  if (Array.isArray(despesas)) {
    despesas.forEach((despesa) => {
      if (!despesa || despesa.status === 'pago') return;
      const aval = calcularStatusVencimentoDespesa(despesa, referencia);
      if (aval.diasParaVencer === null) return;

      const entry: DespesaComAlerta = {
        despesa,
        diasParaVencer: aval.diasParaVencer,
        statusVisual: aval.statusVisual,
        rotulo: aval.rotulo,
      };

      if (aval.exigeAlerta) {
        alertasAtivos.push(entry);
        if (aval.statusVisual === 'vencido') vencidas.push(entry);
        else if (aval.statusVisual === 'vence_hoje') vencemHoje.push(entry);
        else if (aval.statusVisual === 'vence_amanha') vencemAmanha.push(entry);
        else if (aval.statusVisual === 'vencendo_em_breve') vencendoAntecipado.push(entry);
      }

      if (aval.diasParaVencer > 0 && aval.diasParaVencer <= 7 && !aval.exigeAlerta) {
        proximos7Dias.push(entry);
      }
    });
  }

  const porUrgencia = (a: DespesaComAlerta, b: DespesaComAlerta) =>
    a.diasParaVencer - b.diasParaVencer || Number(b.despesa.valor || 0) - Number(a.despesa.valor || 0);

  vencidas.sort(porUrgencia);
  vencemHoje.sort(porUrgencia);
  vencemAmanha.sort(porUrgencia);
  vencendoAntecipado.sort(porUrgencia);
  alertasAtivos.sort(porUrgencia);
  proximos7Dias.sort(porUrgencia);

  const valorTotalAlertas = Number(
    alertasAtivos.reduce((acc, item) => acc + Math.max(0, Number(item.despesa.valor) || 0), 0).toFixed(2)
  );

  return {
    vencidas,
    vencemHoje,
    vencemAmanha,
    vencendoAntecipado,
    alertasAtivos,
    proximos7Dias,
    valorTotalAlertas,
    totalAlertas: alertasAtivos.length,
    temUrgente: vencidas.length > 0 || vencemHoje.length > 0,
  };
}

export function calcularResumoFinanceiroDespesas(
  despesas: DespesaLoja[],
  mesAnoIso?: string,
  referencia: Date = new Date()
): ResumoFinanceiroDespesas {
  const mesAlvo =
    mesAnoIso && /^\d{4}-\d{2}$/.test(mesAnoIso)
      ? mesAnoIso
      : `${referencia.getFullYear()}-${String(referencia.getMonth() + 1).padStart(2, '0')}`;

  let totalPendente = 0;
  let qtdPendente = 0;
  let totalVencido = 0;
  let qtdVencido = 0;
  let totalVenceHojeOuAmanha = 0;
  let qtdVenceHojeOuAmanha = 0;
  let totalPagoMes = 0;
  let qtdPagoMes = 0;
  let totalBoletosPendentes = 0;
  let totalDespesasPendentes = 0;

  if (Array.isArray(despesas)) {
    despesas.forEach((d) => {
      if (!d) return;
      const valor = Math.max(0, Number(d.valor) || 0);

      if (d.status === 'pago') {
        const refData = String(d.dataPagamento || d.dataVencimento || '').slice(0, 7);
        if (refData === mesAlvo) {
          totalPagoMes += valor;
          qtdPagoMes += 1;
        }
        return;
      }

      totalPendente += valor;
      qtdPendente += 1;
      if (d.tipo === 'boleto') totalBoletosPendentes += valor;
      else totalDespesasPendentes += valor;

      const aval = calcularStatusVencimentoDespesa(d, referencia);
      if (aval.statusVisual === 'vencido') {
        totalVencido += valor;
        qtdVencido += 1;
      } else if (aval.statusVisual === 'vence_hoje' || aval.statusVisual === 'vence_amanha') {
        totalVenceHojeOuAmanha += valor;
        qtdVenceHojeOuAmanha += 1;
      }
    });
  }

  return {
    totalPendente: Number(totalPendente.toFixed(2)),
    qtdPendente,
    totalVencido: Number(totalVencido.toFixed(2)),
    qtdVencido,
    totalVenceHojeOuAmanha: Number(totalVenceHojeOuAmanha.toFixed(2)),
    qtdVenceHojeOuAmanha,
    totalPagoMes: Number(totalPagoMes.toFixed(2)),
    qtdPagoMes,
    totalBoletosPendentes: Number(totalBoletosPendentes.toFixed(2)),
    totalDespesasPendentes: Number(totalDespesasPendentes.toFixed(2)),
  };
}

export interface ParamsGerarParcelasDespesa {
  lojaId: string;
  tipo: TipoDespesaLoja;
  descricao: string;
  categoria: CategoriaDespesaLoja;
  fornecedor?: string;
  valorBase: number;
  dataPrimeiroVencimento: string;
  quantidadeParcelas?: number;
  intervaloTipo?: 'mensal' | 'dias';
  intervaloDias?: number;
  modoValor?: 'dividir_total' | 'valor_por_parcela';
  codigoBoleto?: string;
  numeroDocumento?: string;
  diasAvisoAntecipado?: number;
  fotoBoleto?: string;
  fotoBoletoNome?: string;
  observacao?: string;
  criadoPor?: string;
  jaPago?: boolean;
  formaPagamento?: FormaPagamentoDespesa;
  dataPagamento?: string;
  agoraMs?: number;
}

export function gerarParcelasDespesa(params: ParamsGerarParcelasDespesa): DespesaLoja[] {
  const qtd = Math.max(1, Math.min(24, Math.floor(Number(params.quantidadeParcelas) || 1)));
  const totalCentavos = Math.max(0, Math.round((Number(params.valorBase) || 0) * 100));
  const modo = params.modoValor === 'valor_por_parcela' ? 'valor_por_parcela' : 'dividir_total';
  const intervaloTipo = params.intervaloTipo === 'dias' ? 'dias' : 'mensal';
  const intervaloDias = Math.max(1, Math.min(365, Math.floor(Number(params.intervaloDias) || 30)));
  const agora = Number(params.agoraMs || Date.now());
  const sufixoUnico = Math.random().toString(36).slice(2, 7);
  const grupoParcelamentoId = qtd > 1 ? `grp_${agora}_${sufixoUnico}` : undefined;
  const diasAviso = Math.max(
    1,
    Math.min(90, Math.floor(Number(params.diasAvisoAntecipado ?? DIAS_AVISO_BOLETO_PADRAO) || 1))
  );

  const valoresCentavos: number[] = [];
  if (modo === 'valor_por_parcela' || qtd === 1) {
    for (let i = 0; i < qtd; i += 1) {
      valoresCentavos.push(totalCentavos);
    }
  } else {
    const baseCentavos = Math.floor(totalCentavos / qtd);
    let acumulado = 0;
    for (let i = 0; i < qtd; i += 1) {
      if (i === qtd - 1) {
        valoresCentavos.push(totalCentavos - acumulado);
      } else {
        valoresCentavos.push(baseCentavos);
        acumulado += baseCentavos;
      }
    }
  }

  const descBase = String(params.descricao || '').trim().slice(0, 175) || 'Lançamento';
  const fornecedorLimpo = String(params.fornecedor || '').trim().slice(0, 150);
  const codBoletoLimpo = String(params.codigoBoleto || '').trim().slice(0, 120);
  const numDocLimpo = String(params.numeroDocumento || '').trim().slice(0, 80);
  const fotoBoletoBruta = String(params.fotoBoleto || '').trim();
  const fotoBoletoLimpa = ehFotoBoletoSegura(fotoBoletoBruta) ? fotoBoletoBruta : '';
  const fotoBoletoNomeLimpo = fotoBoletoLimpa
    ? String(params.fotoBoletoNome || '').trim().slice(0, 120)
    : '';
  const obsLimpa = String(params.observacao || '').trim().slice(0, 500);
  const criadoPorLimpo = String(params.criadoPor || '').trim().slice(0, 120);
  const pagoParcelaUnica = Boolean(params.jaPago && qtd === 1);

  const parcelas: DespesaLoja[] = [];
  for (let i = 0; i < qtd; i += 1) {
    const numParcela = i + 1;
    const vencimento =
      i === 0
        ? params.dataPrimeiroVencimento
        : intervaloTipo === 'dias'
        ? somarDiasDataIso(params.dataPrimeiroVencimento, intervaloDias * i)
        : somarMesesDataIso(params.dataPrimeiroVencimento, i);

    const id = `desp_${params.lojaId.slice(0, 24)}_${agora}_${sufixoUnico}_${numParcela}`;
    const descFinal =
      qtd > 1 ? `${descBase} (${numParcela}/${qtd})`.slice(0, 200) : descBase;

    const item: DespesaLoja = {
      id,
      lojaId: params.lojaId,
      tipo: params.tipo,
      descricao: descFinal,
      categoria: params.categoria,
      ...(fornecedorLimpo ? { fornecedor: fornecedorLimpo } : {}),
      valor: Number((valoresCentavos[i] / 100).toFixed(2)),
      dataVencimento: vencimento,
      status: pagoParcelaUnica ? 'pago' : 'pendente',
      ...(pagoParcelaUnica
        ? {
            dataPagamento: params.dataPagamento || params.dataPrimeiroVencimento,
            formaPagamento: params.formaPagamento || (params.tipo === 'boleto' ? 'boleto' : 'pix'),
            ...(criadoPorLimpo ? { pagoPor: criadoPorLimpo } : {}),
          }
        : {}),
      ...(codBoletoLimpo && (qtd === 1 || i === 0) ? { codigoBoleto: codBoletoLimpo } : {}),
      ...(numDocLimpo ? { numeroDocumento: numDocLimpo } : {}),
      ...(qtd > 1
        ? {
            parcelaAtual: numParcela,
            totalParcelas: qtd,
            grupoParcelamentoId,
          }
        : {}),
      diasAvisoAntecipado: diasAviso,
      ...(fotoBoletoLimpa && (qtd === 1 || i === 0)
        ? {
            fotoBoleto: fotoBoletoLimpa,
            ...(fotoBoletoNomeLimpo ? { fotoBoletoNome: fotoBoletoNomeLimpo } : {}),
          }
        : {}),
      ...(obsLimpa ? { observacao: obsLimpa } : {}),
      criadoEm: agora,
      atualizadoEm: agora,
      ...(criadoPorLimpo ? { criadoPor: criadoPorLimpo } : {}),
    };
    parcelas.push(item);
  }

  return parcelas;
}
