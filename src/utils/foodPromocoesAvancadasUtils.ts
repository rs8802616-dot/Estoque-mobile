import type {
  ConfigCashbackDelivery,
  CupomDescontoDelivery,
  EntregadorDelivery,
  FaixaTaxaKmDelivery,
  ItemEstoque,
  PedidoDelivery,
  RegraCompreGanheDelivery,
  RegraPrecoMeioAMeio,
  SaldoCashbackCliente,
  TagAlimentarFood,
  Venda,
} from '../types';
import { formatarHoraMinutoLocal } from './deliveryHorarios';

export interface TagAlimentarMeta {
  id: TagAlimentarFood;
  label: string;
  corClasse: string;
}

export const TAGS_ALIMENTARES_CATALOGO: TagAlimentarMeta[] = [
  { id: 'vegetariano', label: 'Vegetariano', corClasse: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { id: 'vegano', label: 'Vegano', corClasse: 'bg-green-50 text-green-700 border-green-200' },
  { id: 'sem_gluten', label: 'Sem Glúten', corClasse: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'sem_lactose', label: 'Sem Lactose', corClasse: 'bg-sky-50 text-sky-700 border-sky-200' },
  { id: 'picante', label: 'Picante', corClasse: 'bg-rose-50 text-rose-700 border-rose-200' },
  { id: 'artesanal', label: 'Artesanal', corClasse: 'bg-orange-50 text-orange-800 border-orange-200' },
  { id: 'serve_2', label: 'Serve 2', corClasse: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'serve_4', label: 'Serve 4', corClasse: 'bg-purple-50 text-purple-700 border-purple-200' },
];

export function normalizarTelefoneCliente(telefone?: string): string {
  const digitos = String(telefone || '').replace(/\D/g, '');
  if (!digitos) return '';
  if (digitos.length > 11 && digitos.startsWith('55')) {
    return digitos.slice(2);
  }
  return digitos;
}

function formatarIsoLocal(data: Date): string {
  const y = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function validarAplicarCupom(params: {
  codigo: string;
  cupons?: CupomDescontoDelivery[];
  subtotal: number;
  taxaEntrega: number;
  telefoneCliente?: string;
  pedidosAnterioresCliente?: PedidoDelivery[];
  agora?: Date;
}): {
  valido: boolean;
  erro?: string;
  cupom?: CupomDescontoDelivery;
  descontoValor: number;
  freteGratis: boolean;
  mensagem?: string;
} {
  const agora = params.agora || new Date();
  const codNorm = String(params.codigo || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

  if (!codNorm) {
    return { valido: false, erro: 'Digite um código de cupom.', descontoValor: 0, freteGratis: false };
  }

  const cupom = (params.cupons || []).find(
    (c) => String(c.codigo || '').trim().toUpperCase() === codNorm
  );
  if (!cupom) {
    return { valido: false, erro: `Cupom "${codNorm}" não encontrado.`, descontoValor: 0, freteGratis: false };
  }
  if (!cupom.ativo) {
    return { valido: false, erro: `O cupom "${codNorm}" está pausado ou inativo.`, descontoValor: 0, freteGratis: false };
  }

  const hojeIso = formatarIsoLocal(agora);
  if (cupom.dataInicio && hojeIso < cupom.dataInicio.slice(0, 10)) {
    return { valido: false, erro: `Este cupom começa a valer em ${cupom.dataInicio.slice(0, 10)}.`, descontoValor: 0, freteGratis: false };
  }
  if (cupom.dataFim && hojeIso > cupom.dataFim.slice(0, 10)) {
    return { valido: false, erro: `O cupom "${codNorm}" expirou.`, descontoValor: 0, freteGratis: false };
  }

  if (Array.isArray(cupom.diasSemana) && cupom.diasSemana.length > 0) {
    if (!cupom.diasSemana.includes(agora.getDay())) {
      return { valido: false, erro: `O cupom "${codNorm}" não é válido hoje.`, descontoValor: 0, freteGratis: false };
    }
  }

  const subtotal = Math.max(0, Number(params.subtotal || 0));
  const valorMin = Math.max(0, Number(cupom.valorMinimoPedido || 0));
  if (valorMin > 0 && subtotal < valorMin) {
    return {
      valido: false,
      erro: `Pedido mínimo para este cupom: R$ ${valorMin.toFixed(2).replace('.', ',')}.`,
      descontoValor: 0,
      freteGratis: false,
    };
  }

  const limiteTotal = Number(cupom.limiteUsoTotal || 0);
  const usosAtuais = Number(cupom.usosAtuais || 0);
  if (limiteTotal > 0 && usosAtuais >= limiteTotal) {
    return { valido: false, erro: `O cupom "${codNorm}" já atingiu o limite de usos.`, descontoValor: 0, freteGratis: false };
  }

  const telCliente = normalizarTelefoneCliente(params.telefoneCliente);
  const anterioresValidos = (params.pedidosAnterioresCliente || []).filter((p) => {
    if (!p || p.status === 'cancelado') return false;
    if (!telCliente) return true;
    return normalizarTelefoneCliente(p.cliente?.telefone) === telCliente;
  });

  if (cupom.apenasPrimeiroPedido && anterioresValidos.length > 0) {
    return {
      valido: false,
      erro: `O cupom "${codNorm}" é exclusivo para o primeiro pedido.`,
      descontoValor: 0,
      freteGratis: false,
    };
  }

  const limitePorCliente = Number(cupom.limiteUsoPorCliente || 0);
  if (limitePorCliente > 0 && anterioresValidos.length > 0) {
    const regexCupom = new RegExp(`\\[CUPOM:\\s*${codNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|\\]|-)`, 'i');
    const usosCliente = anterioresValidos.filter((p) => regexCupom.test(String(p.observacao || ''))).length;
    if (usosCliente >= limitePorCliente) {
      return {
        valido: false,
        erro: `Você já atingiu o limite de ${limitePorCliente} uso(s) deste cupom.`,
        descontoValor: 0,
        freteGratis: false,
      };
    }
  }

  let descontoValor = 0;
  let freteGratis = false;
  if (cupom.tipo === 'percentual') {
    const pct = Math.min(100, Math.max(0, Number(cupom.valor || 0)));
    descontoValor = Number(((subtotal * pct) / 100).toFixed(2));
  } else if (cupom.tipo === 'valor_fixo') {
    descontoValor = Number(Math.min(subtotal, Math.max(0, Number(cupom.valor || 0))).toFixed(2));
  } else if (cupom.tipo === 'frete_gratis') {
    freteGratis = true;
    descontoValor = 0;
  }

  const msg = freteGratis
    ? `Frete grátis aplicado com ${codNorm}!`
    : `Desconto de R$ ${descontoValor.toFixed(2).replace('.', ',')} aplicado!`;

  return { valido: true, cupom, descontoValor, freteGratis, mensagem: msg };
}

export function calcularCashbackPedido(params: {
  cashbackConfig?: ConfigCashbackDelivery;
  saldosCashbackClientes?: Record<string, SaldoCashbackCliente>;
  telefoneCliente?: string;
  subtotalLiquido: number;
  usarCashback: boolean;
}): {
  ativo: boolean;
  saldoDisponivel: number;
  maximoUsavel: number;
  cashbackUsado: number;
  cashbackGerado: number;
} {
  const cfg = params.cashbackConfig;
  const subtotal = Math.max(0, Number(params.subtotalLiquido || 0));
  if (!cfg || !cfg.ativo || Number(cfg.percentual || 0) <= 0) {
    return { ativo: false, saldoDisponivel: 0, maximoUsavel: 0, cashbackUsado: 0, cashbackGerado: 0 };
  }

  const tel = normalizarTelefoneCliente(params.telefoneCliente);
  const registro = tel && params.saldosCashbackClientes ? params.saldosCashbackClientes[tel] : undefined;
  const saldoDisponivel = Math.max(0, Number((Number(registro?.saldo || 0)).toFixed(2)));
  const pctMaxUso = Math.min(100, Math.max(1, Number(cfg.percentualMaximoUsoPedido ?? 50)));
  const tetoPorPedido = Number(((subtotal * pctMaxUso) / 100).toFixed(2));
  const maximoUsavel = Number(Math.min(saldoDisponivel, tetoPorPedido).toFixed(2));
  const cashbackUsado = params.usarCashback && tel ? maximoUsavel : 0;

  const baseParaGerar = Math.max(0, Number((subtotal - cashbackUsado).toFixed(2)));
  const minPedido = Math.max(0, Number(cfg.valorMinimoPedido || 0));
  const pctCashback = Math.min(100, Math.max(0, Number(cfg.percentual || 0)));
  const cashbackGerado =
    baseParaGerar >= minPedido && baseParaGerar > 0
      ? Number(((baseParaGerar * pctCashback) / 100).toFixed(2))
      : 0;

  return {
    ativo: true,
    saldoDisponivel,
    maximoUsavel,
    cashbackUsado,
    cashbackGerado,
  };
}

export function avaliarCompreGanhe(params: {
  regras?: RegraCompreGanheDelivery[];
  subtotal: number;
}): {
  descontoProgressivo: number;
  regraDescontoAplicada: RegraCompreGanheDelivery | null;
  brindeDesbloqueado: RegraCompreGanheDelivery | null;
  proximaRegra: RegraCompreGanheDelivery | null;
  faltamParaProxima: number;
} {
  const subtotal = Math.max(0, Number(params.subtotal || 0));
  const ativas = (params.regras || [])
    .filter((r) => r && r.ativo && Number(r.valorMinimo || 0) > 0)
    .sort((a, b) => Number(a.valorMinimo) - Number(b.valorMinimo));

  if (ativas.length === 0) {
    return {
      descontoProgressivo: 0,
      regraDescontoAplicada: null,
      brindeDesbloqueado: null,
      proximaRegra: null,
      faltamParaProxima: 0,
    };
  }

  let regraDescontoAplicada: RegraCompreGanheDelivery | null = null;
  let brindeDesbloqueado: RegraCompreGanheDelivery | null = null;
  let proximaRegra: RegraCompreGanheDelivery | null = null;

  for (const r of ativas) {
    const min = Number(r.valorMinimo || 0);
    if (subtotal >= min) {
      if (r.tipo === 'desconto_progressivo') {
        const pctAtual = Number(regraDescontoAplicada?.descontoPercentual || 0);
        const pctNova = Number(r.descontoPercentual || 0);
        if (!regraDescontoAplicada || pctNova >= pctAtual) {
          regraDescontoAplicada = r;
        }
      } else if (r.tipo === 'brinde_acima_valor' && r.brindeNome?.trim()) {
        brindeDesbloqueado = r;
      }
    } else if (!proximaRegra) {
      proximaRegra = r;
    }
  }

  const pct = Math.min(100, Math.max(0, Number(regraDescontoAplicada?.descontoPercentual || 0)));
  const descontoProgressivo =
    regraDescontoAplicada && pct > 0 ? Number(((subtotal * pct) / 100).toFixed(2)) : 0;

  return {
    descontoProgressivo,
    regraDescontoAplicada,
    brindeDesbloqueado,
    proximaRegra,
    faltamParaProxima: proximaRegra
      ? Number(Math.max(0, Number(proximaRegra.valorMinimo) - subtotal).toFixed(2))
      : 0,
  };
}

export function obterStatusDisponibilidadeItemFood(
  item: ItemEstoque,
  agora: Date = new Date()
): { disponivel: boolean; motivo?: string; precoDiaSemana?: number } {
  const dia = agora.getDay();
  const horaAtual = formatarHoraMinutoLocal(agora);

  let disponivel = true;
  let motivo: string | undefined;

  if (Array.isArray(item.diasDisponiveisFood) && item.diasDisponiveisFood.length > 0) {
    if (!item.diasDisponiveisFood.includes(dia)) {
      disponivel = false;
      motivo = 'Indisponível neste dia da semana';
    }
  }

  if (disponivel && item.horarioInicioFood && item.horarioFimFood) {
    const ini = item.horarioInicioFood;
    const fim = item.horarioFimFood;
    const dentro =
      ini <= fim ? horaAtual >= ini && horaAtual <= fim : horaAtual >= ini || horaAtual <= fim;
    if (!dentro) {
      disponivel = false;
      motivo = `Disponível das ${ini} às ${fim}`;
    }
  }

  const precoEspRaw = item.precoPorDiaSemanaFood ? item.precoPorDiaSemanaFood[dia] : undefined;
  const precoDiaSemana =
    typeof precoEspRaw === 'number' && Number.isFinite(precoEspRaw) && precoEspRaw > 0
      ? Number(precoEspRaw.toFixed(2))
      : undefined;

  return { disponivel, motivo, precoDiaSemana };
}

export function calcularPrecoPizzaMeioAMeio(
  preco1: number,
  preco2: number,
  multiplicador: number,
  regra: RegraPrecoMeioAMeio = 'maior_valor'
): number {
  const p1 = Math.max(0, Number(preco1 || 0));
  const p2 = Math.max(0, Number(preco2 || 0));
  const mult = Math.max(0.1, Number(multiplicador || 1));
  const base = regra === 'media' ? (p1 + p2) / 2 : Math.max(p1, p2);
  return Number((base * mult).toFixed(2));
}

export function calcularDistanciaKmHaversine(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function calcularTaxaPorFaixaKm(
  distanciaKm: number,
  faixas?: FaixaTaxaKmDelivery[],
  raioMaximoKm?: number
): { dentroDoRaio: boolean; taxa: number | null; tempoEstimado?: string; distanciaKm: number } {
  const dist = Math.max(0, Number(distanciaKm || 0));
  const ordenadas = (faixas || [])
    .filter((f) => f && Number(f.ateKm) > 0 && Number(f.taxa) >= 0)
    .sort((a, b) => Number(a.ateKm) - Number(b.ateKm));

  const raioMaxEfetivo =
    Number(raioMaximoKm || 0) > 0
      ? Number(raioMaximoKm)
      : ordenadas.length > 0
      ? Number(ordenadas[ordenadas.length - 1].ateKm)
      : 0;

  if (raioMaxEfetivo > 0 && dist > raioMaxEfetivo) {
    return { dentroDoRaio: false, taxa: null, distanciaKm: Number(dist.toFixed(2)) };
  }

  const faixa = ordenadas.find((f) => dist <= Number(f.ateKm));
  if (faixa) {
    return {
      dentroDoRaio: true,
      taxa: Number(Number(faixa.taxa).toFixed(2)),
      tempoEstimado: faixa.tempoEstimado,
      distanciaKm: Number(dist.toFixed(2)),
    };
  }

  if (ordenadas.length > 0) {
    return { dentroDoRaio: false, taxa: null, distanciaKm: Number(dist.toFixed(2)) };
  }

  return { dentroDoRaio: true, taxa: null, distanciaKm: Number(dist.toFixed(2)) };
}

export interface MetadadosPedidoFoodExtraidos {
  observacaoLimpa: string;
  cupomCodigo?: string;
  cupomDescontoTexto?: string;
  cashbackUsadoTexto?: string;
  brindeNome?: string;
  agendadoPara?: string;
  compreGanheTexto?: string;
}

export function montarObservacaoComMetadadosFood(params: {
  observacaoBase?: string;
  cupomCodigo?: string;
  cupomDescontoValor?: number;
  cupomFreteGratis?: boolean;
  cashbackUsado?: number;
  compreGanheDesconto?: number;
  brindeNome?: string;
  agendadoPara?: string;
}): string {
  const tags: string[] = [];
  if (params.cupomCodigo) {
    const cod = params.cupomCodigo.trim().toUpperCase();
    if (params.cupomFreteGratis) {
      tags.push(`[CUPOM: ${cod} FRETE GRÁTIS]`);
    } else if (Number(params.cupomDescontoValor || 0) > 0) {
      tags.push(`[CUPOM: ${cod} -R$ ${Number(params.cupomDescontoValor).toFixed(2).replace('.', ',')}]`);
    } else {
      tags.push(`[CUPOM: ${cod}]`);
    }
  }
  if (Number(params.cashbackUsado || 0) > 0) {
    tags.push(`[CASHBACK: -R$ ${Number(params.cashbackUsado).toFixed(2).replace('.', ',')}]`);
  }
  if (Number(params.compreGanheDesconto || 0) > 0) {
    tags.push(`[COMPRE+GANHE: -R$ ${Number(params.compreGanheDesconto).toFixed(2).replace('.', ',')}]`);
  }
  if (params.brindeNome && params.brindeNome.trim()) {
    tags.push(`[BRINDE: ${params.brindeNome.trim()}]`);
  }
  if (params.agendadoPara && params.agendadoPara.trim()) {
    tags.push(`[AGENDADO: ${params.agendadoPara.trim()}]`);
  }
  const base = String(params.observacaoBase || '').trim();
  const combinado = [...tags, base].filter(Boolean).join(' ').trim();
  return combinado.slice(0, 1000);
}

export function extrairMetadadosPedidoFood(observacao?: string): MetadadosPedidoFoodExtraidos {
  let texto = String(observacao || '');
  const res: MetadadosPedidoFoodExtraidos = { observacaoLimpa: texto };

  const cupomMatch = texto.match(/\[CUPOM:\s*([^\s\]]+)(?:\s+([^\]]+))?\]/i);
  if (cupomMatch) {
    res.cupomCodigo = cupomMatch[1].trim().toUpperCase();
    res.cupomDescontoTexto = (cupomMatch[2] || '').trim() || undefined;
    texto = texto.replace(cupomMatch[0], '');
  }

  const cashMatch = texto.match(/\[CASHBACK:\s*([^\]]+)\]/i);
  if (cashMatch) {
    res.cashbackUsadoTexto = cashMatch[1].trim();
    texto = texto.replace(cashMatch[0], '');
  }

  const cgMatch = texto.match(/\[COMPRE\+GANHE:\s*([^\]]+)\]/i);
  if (cgMatch) {
    res.compreGanheTexto = cgMatch[1].trim();
    texto = texto.replace(cgMatch[0], '');
  }

  const brindeMatch = texto.match(/\[BRINDE:\s*([^\]]+)\]/i);
  if (brindeMatch) {
    res.brindeNome = brindeMatch[1].trim();
    texto = texto.replace(brindeMatch[0], '');
  }

  const agendMatch = texto.match(/\[AGENDADO:\s*([^\]]+)\]/i);
  if (agendMatch) {
    res.agendadoPara = agendMatch[1].trim();
    texto = texto.replace(agendMatch[0], '');
  }

  res.observacaoLimpa = texto.replace(/\s{2,}/g, ' ').trim();
  return res;
}

export interface ClienteCrmConsolidado {
  chave: string;
  nome: string;
  telefone: string;
  totalPedidos: number;
  totalGasto: number;
  ticketMedio: number;
  ultimoPedidoTs: number;
  diasSemPedir: number;
  ultimoEndereco: string;
  tag: 'VIP' | 'Recorrente' | 'Sumido' | 'Novo';
}

export function consolidarBaseClientesFood(
  pedidosDelivery: PedidoDelivery[],
  _vendas?: Venda[],
  agoraMs: number = Date.now()
): ClienteCrmConsolidado[] {
  const mapa = new Map<string, ClienteCrmConsolidado>();
  const diaMs = 24 * 60 * 60 * 1000;

  for (const p of pedidosDelivery || []) {
    if (!p || p.status === 'cancelado') continue;
    const tel = normalizarTelefoneCliente(p.cliente?.telefone);
    const nome = String(p.cliente?.nome || 'Cliente').trim() || 'Cliente';
    const chave = tel || `nome:${nome.toLowerCase()}`;
    const ts = Number(p.timestamp || 0);
    const valor = Math.max(0, Number(p.valorTotal || 0));
    const endFmt =
      p.tipo_pedido === 'retirada'
        ? 'Retirada no Balcão'
        : p.tipo_pedido === 'mesa'
        ? `Mesa ${p.mesaNumero || ''}`.trim()
        : [p.enderecoEntrega?.logradouro, p.enderecoEntrega?.numero, p.enderecoEntrega?.bairro]
            .filter(Boolean)
            .join(', ');

    const atual = mapa.get(chave);
    if (!atual) {
      mapa.set(chave, {
        chave,
        nome,
        telefone: tel,
        totalPedidos: 1,
        totalGasto: valor,
        ticketMedio: valor,
        ultimoPedidoTs: ts,
        diasSemPedir: ts > 0 ? Math.max(0, Math.floor((agoraMs - ts) / diaMs)) : 0,
        ultimoEndereco: endFmt,
        tag: 'Novo',
      });
    } else {
      atual.totalPedidos += 1;
      atual.totalGasto = Number((atual.totalGasto + valor).toFixed(2));
      atual.ticketMedio = Number((atual.totalGasto / atual.totalPedidos).toFixed(2));
      if (ts >= atual.ultimoPedidoTs) {
        atual.ultimoPedidoTs = ts;
        atual.nome = nome;
        if (endFmt) atual.ultimoEndereco = endFmt;
      }
      atual.diasSemPedir =
        atual.ultimoPedidoTs > 0
          ? Math.max(0, Math.floor((agoraMs - atual.ultimoPedidoTs) / diaMs))
          : 0;
    }
  }

  return Array.from(mapa.values())
    .map((c) => {
      let tag: ClienteCrmConsolidado['tag'] = 'Novo';
      if (c.diasSemPedir >= 15) tag = 'Sumido';
      else if (c.totalPedidos >= 5 || c.totalGasto >= 300) tag = 'VIP';
      else if (c.totalPedidos >= 2) tag = 'Recorrente';
      return { ...c, tag };
    })
    .sort((a, b) => b.totalGasto - a.totalGasto || b.ultimoPedidoTs - a.ultimoPedidoTs);
}

export interface ResumoAcertoMotoboy {
  nome: string;
  entregadorId?: string;
  whatsapp?: string;
  centralNome?: string;
  qtdEntregas: number;
  totalDinheiro: number;
  totalCartao: number;
  totalPix: number;
  totalTaxasEntrega: number;
  diaria: number;
  taxaPorEntregaConfig: number;
  valorPagarMotoboy: number;
  valorRepassarCaixa: number;
}

export function calcularResumoAcertoMotoboys(
  pedidosDelivery: PedidoDelivery[],
  entregadores?: EntregadorDelivery[],
  dataInicioIso?: string,
  dataFimIso?: string
): ResumoAcertoMotoboy[] {
  const mapaEnt = new Map<string, EntregadorDelivery>();
  for (const e of entregadores || []) {
    if (e?.nome) mapaEnt.set(e.nome.trim().toLowerCase(), e);
  }

  const mapaResumo = new Map<string, ResumoAcertoMotoboy>();

  const obterOuCriar = (nome: string): ResumoAcertoMotoboy => {
    const key = nome.trim().toLowerCase();
    const existente = mapaResumo.get(key);
    if (existente) return existente;
    const cadastro = mapaEnt.get(key);
    const novo: ResumoAcertoMotoboy = {
      nome: cadastro?.nome || nome,
      entregadorId: cadastro?.id,
      whatsapp: cadastro?.whatsapp,
      centralNome: cadastro?.centralNome,
      qtdEntregas: 0,
      totalDinheiro: 0,
      totalCartao: 0,
      totalPix: 0,
      totalTaxasEntrega: 0,
      diaria: Math.max(0, Number(cadastro?.diaria || 0)),
      taxaPorEntregaConfig: Math.max(0, Number(cadastro?.taxaPorEntrega || 0)),
      valorPagarMotoboy: 0,
      valorRepassarCaixa: 0,
    };
    mapaResumo.set(key, novo);
    return novo;
  };

  for (const p of pedidosDelivery || []) {
    if (!p) continue;
    if (p.tipo_pedido === 'retirada' || p.tipo_pedido === 'mesa') continue;
    if (p.status !== 'entregue' && p.status !== 'saiu_para_entrega') continue;
    const dataPed = String(p.data || '').slice(0, 10);
    if (dataInicioIso && dataPed && dataPed < dataInicioIso) continue;
    if (dataFimIso && dataPed && dataPed > dataFimIso) continue;

    const nomeMotoboy = String(p.entregadorNome || '').trim() || 'Sem entregador vinculado';
    const r = obterOuCriar(nomeMotoboy);
    const total = Math.max(0, Number(p.valorTotal || 0));
    const taxa = Math.max(0, Number(p.taxaEntrega || 0));

    r.qtdEntregas += 1;
    r.totalTaxasEntrega = Number((r.totalTaxasEntrega + taxa).toFixed(2));
    if (p.formaPagamento === 'dinheiro') {
      r.totalDinheiro = Number((r.totalDinheiro + total).toFixed(2));
    } else if (p.formaPagamento === 'pix') {
      r.totalPix = Number((r.totalPix + total).toFixed(2));
    } else {
      r.totalCartao = Number((r.totalCartao + total).toFixed(2));
    }
  }

  return Array.from(mapaResumo.values())
    .map((r) => {
      const repasseTaxas =
        r.taxaPorEntregaConfig > 0
          ? r.qtdEntregas * r.taxaPorEntregaConfig
          : r.totalTaxasEntrega;
      const valorPagarMotoboy = Number((r.diaria + repasseTaxas).toFixed(2));
      const valorRepassarCaixa = Number((r.totalDinheiro - valorPagarMotoboy).toFixed(2));
      return {
        ...r,
        valorPagarMotoboy,
        valorRepassarCaixa,
      };
    })
    .sort((a, b) => b.qtdEntregas - a.qtdEntregas || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function gerarLinkMesaQrCode(origin: string, lojaSlug: string, numeroMesa: number): string {
  const base = String(origin || '').replace(/\/+$/, '');
  const slug = encodeURIComponent(String(lojaSlug || '').trim());
  const mesa = Math.max(1, Math.round(Number(numeroMesa) || 1));
  return `${base}/?loja=${slug}&mesa=${mesa}`;
}

export function gerarMensagemWhatsappCrm(
  template: string,
  vars: { nome: string; loja: string; link: string }
): string {
  const primeiroNome = String(vars.nome || 'cliente').trim().split(/\s+/)[0] || 'cliente';
  return String(template || '')
    .replace(/\{nome\}/gi, primeiroNome)
    .replace(/\{loja\}/gi, vars.loja || 'nossa loja')
    .replace(/\{link\}/gi, vars.link || '');
}
