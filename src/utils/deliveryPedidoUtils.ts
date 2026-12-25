import { PedidoDelivery } from '../types';

const CAMPOS_CLIENTE_PERMITIDOS = ['nome', 'telefone', 'cpf', 'maior18AnosConfirmado'] as const;
const CAMPOS_ENDERECO_PERMITIDOS = [
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'referencia',
  'cep',
] as const;

/**
 * Sanitiza um PedidoDelivery para gravação no Firestore mantendo EXCLUSIVAMENTE
 * os 33 campos permitidos pelas regras estritas de `isValidPedidoDelivery`
 * (evitando `permission-denied` por campos legados como `_docId` ou `firestoreDocId`).
 */
export function sanitizarPedidoDeliveryParaFirestore(pedido: PedidoDelivery): PedidoDelivery {
  const bruto = (pedido || {}) as unknown as Record<string, unknown>;
  const lojaId = String(bruto.lojaId || 'loja_matriz_01').trim().slice(0, 128) || 'loja_matriz_01';

  const clienteRaw =
    bruto.cliente && typeof bruto.cliente === 'object'
      ? (bruto.cliente as Record<string, unknown>)
      : {};
  const clienteLimpo: Record<string, unknown> = {};
  for (const campo of CAMPOS_CLIENTE_PERMITIDOS) {
    const val = clienteRaw[campo];
    if (val === undefined) continue;
    if (campo === 'maior18AnosConfirmado') {
      if (val === null || typeof val === 'boolean') clienteLimpo[campo] = val;
    } else if (val === null) {
      clienteLimpo[campo] = null;
    } else {
      const maxLen = campo === 'nome' ? 150 : campo === 'telefone' ? 40 : 32;
      clienteLimpo[campo] = String(val).slice(0, maxLen);
    }
  }

  const endRaw =
    bruto.enderecoEntrega && typeof bruto.enderecoEntrega === 'object'
      ? (bruto.enderecoEntrega as Record<string, unknown>)
      : {};
  const enderecoLimpo: Record<string, unknown> = {};
  for (const campo of CAMPOS_ENDERECO_PERMITIDOS) {
    const val = endRaw[campo];
    if (val === undefined) continue;
    if (val === null) {
      enderecoLimpo[campo] = null;
    } else {
      const maxLen =
        campo === 'logradouro' || campo === 'referencia'
          ? 250
          : campo === 'complemento'
          ? 150
          : campo === 'bairro' || campo === 'cidade'
          ? 120
          : campo === 'numero'
          ? 40
          : 20;
      enderecoLimpo[campo] = String(val).slice(0, maxLen);
    }
  }
  if (
    endRaw.latitude !== undefined &&
    endRaw.latitude !== null &&
    endRaw.longitude !== undefined &&
    endRaw.longitude !== null
  ) {
    const lat = Number(endRaw.latitude);
    const lng = Number(endRaw.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      enderecoLimpo.latitude = Number(lat.toFixed(6));
      enderecoLimpo.longitude = Number(lng.toFixed(6));
      if (endRaw.precisao !== undefined && endRaw.precisao !== null) {
        const prec = Number(endRaw.precisao);
        if (Number.isFinite(prec) && prec >= 0) {
          enderecoLimpo.precisao = Math.round(prec);
        }
      }
    }
  }

  const itensRaw = Array.isArray(bruto.itens) ? bruto.itens.slice(0, 200) : [];
  const itensLimpos = itensRaw.map((item) => {
    if (!item || typeof item !== 'object') return item;
    return JSON.parse(JSON.stringify(item));
  });

  const numNonNeg = (v: unknown): number | undefined => {
    if (v === undefined || v === null) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const strOpt = (v: unknown, maxLen: number): string | undefined => {
    if (v === undefined || v === null) return undefined;
    return String(v).slice(0, maxLen);
  };

  const saida: Record<string, unknown> = {
    lojaId,
    valorTotal: numNonNeg(bruto.valorTotal) ?? 0,
    itens: itensLimpos,
    cliente: clienteLimpo,
    enderecoEntrega: enderecoLimpo,
  };

  const setIfDefined = (chave: string, valor: unknown) => {
    if (valor !== undefined) saida[chave] = valor;
  };

  setIfDefined('id', strOpt(bruto.id, 128));
  if (bruto.numeroPedido !== undefined && bruto.numeroPedido !== null) {
    if (typeof bruto.numeroPedido === 'number' && Number.isFinite(bruto.numeroPedido)) {
      saida.numeroPedido = bruto.numeroPedido;
    } else {
      saida.numeroPedido = String(bruto.numeroPedido).slice(0, 64);
    }
  }
  setIfDefined('data', strOpt(bruto.data, 40));
  setIfDefined('hora', strOpt(bruto.hora, 20));
  setIfDefined('timestamp', numNonNeg(bruto.timestamp));
  setIfDefined('subtotal', numNonNeg(bruto.subtotal));
  setIfDefined('taxaEntrega', numNonNeg(bruto.taxaEntrega));
  setIfDefined('formaPagamento', strOpt(bruto.formaPagamento, 50));
  if (typeof bruto.pagamentoConfirmado === 'boolean') {
    saida.pagamentoConfirmado = bruto.pagamentoConfirmado;
  }
  setIfDefined('trocoPara', numNonNeg(bruto.trocoPara));
  if (
    typeof bruto.status === 'string' &&
    ['pendente', 'em_separacao', 'pronto', 'saiu_para_entrega', 'entregue', 'cancelado'].includes(
      bruto.status
    )
  ) {
    saida.status = bruto.status;
  }
  setIfDefined('tipo_pedido', strOpt(bruto.tipo_pedido, 32));
  setIfDefined('mesaNumero', strOpt(bruto.mesaNumero, 32));
  setIfDefined('atendenteNome', strOpt(bruto.atendenteNome, 150));
  setIfDefined('observacao', strOpt(bruto.observacao, 1000));
  setIfDefined('codigoEntregaPin', strOpt(bruto.codigoEntregaPin, 16));
  setIfDefined('pinTamanho', numNonNeg(bruto.pinTamanho));
  setIfDefined('tentativasPinEntrega', numNonNeg(bruto.tentativasPinEntrega));
  if (typeof bruto.pinBloqueado === 'boolean') {
    saida.pinBloqueado = bruto.pinBloqueado;
  }
  setIfDefined('motivoCancelamento', strOpt(bruto.motivoCancelamento, 500));
  setIfDefined('dataFinalizacao', strOpt(bruto.dataFinalizacao, 40));
  setIfDefined('horaFinalizacao', strOpt(bruto.horaFinalizacao, 20));
  setIfDefined('entregadorNome', strOpt(bruto.entregadorNome, 150));
  setIfDefined('motoboyToken', strOpt(bruto.motoboyToken, 128));
  setIfDefined('motoboyTokenExpiraEm', numNonNeg(bruto.motoboyTokenExpiraEm));
  if (typeof bruto.chegouAoEndereco === 'boolean') {
    saida.chegouAoEndereco = bruto.chegouAoEndereco;
  }
  setIfDefined('chegouAoEnderecoTimestamp', numNonNeg(bruto.chegouAoEnderecoTimestamp));
  setIfDefined('entregueEmTimestamp', numNonNeg(bruto.entregueEmTimestamp));

  return saida as unknown as PedidoDelivery;
}
