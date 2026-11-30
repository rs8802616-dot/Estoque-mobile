import type { PedidoDelivery, Supermercado } from '../types';

interface PayloadMotoboyCompacto {
  id: string;
  n: number | string;
  lId: string;
  lNome?: string;
  lTel?: string;
  st: PedidoDelivery['status'];
  dt?: string;
  hr?: string;
  ts?: number;
  cli: PedidoDelivery['cliente'];
  end: PedidoDelivery['enderecoEntrega'];
  it: Array<{
    c: string;
    nm: string;
    q: number;
    pu: number;
    sb: number;
    g?: boolean;
  }>;
  sub: number;
  tx: number;
  tot: number;
  fp: PedidoDelivery['formaPagamento'];
  tr?: number;
  obs?: string;
  tp?: PedidoDelivery['tipo_pedido'];
  tk: string;
  exp?: number;
  pLen?: number;
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64u: string): string {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Codifica os dados essenciais do pedido para o fragmento #d= do link do motoboy.
 * Nunca inclui o PIN secreto (codigoEntregaPin) na URL.
 */
export function codificarPayloadMotoboyUrl(
  pedido: PedidoDelivery,
  token: string,
  expiraEm?: number,
  loja?: Partial<Supermercado> | null
): string {
  try {
    const compacto: PayloadMotoboyCompacto = {
      id: pedido.id,
      n: pedido.numeroPedido,
      lId: pedido.lojaId || loja?.id || '',
      lNome: loja?.nome || undefined,
      lTel: loja?.telefone || undefined,
      st: pedido.status === 'pendente' ? 'saiu_para_entrega' : pedido.status,
      dt: pedido.data,
      hr: pedido.hora,
      ts: pedido.timestamp,
      cli: {
        nome: pedido.cliente?.nome || 'Cliente',
        telefone: pedido.cliente?.telefone || '',
        maior18AnosConfirmado: Boolean(pedido.cliente?.maior18AnosConfirmado),
      },
      end: pedido.enderecoEntrega,
      it: (pedido.itens || []).slice(0, 30).map((it) => ({
        c: it.codigo || '',
        nm: String(it.nome || '').slice(0, 80),
        q: Number(it.quantidade) || 1,
        pu: Number(it.preco_unitario) || 0,
        sb: Number(it.subtotal) || 0,
        ...(it.gelado ? { g: true } : {}),
      })),
      sub: Number(pedido.subtotal) || 0,
      tx: Number(pedido.taxaEntrega) || 0,
      tot: Number(pedido.valorTotal) || 0,
      fp: pedido.formaPagamento,
      ...(pedido.trocoPara ? { tr: Number(pedido.trocoPara) } : {}),
      ...(pedido.observacao ? { obs: String(pedido.observacao).slice(0, 200) } : {}),
      ...(pedido.tipo_pedido ? { tp: pedido.tipo_pedido } : {}),
      tk: token,
      exp: expiraEm || pedido.motoboyTokenExpiraEm || Date.now() + 12 * 60 * 60 * 1000,
      pLen: pedido.pinTamanho || (pedido.codigoEntregaPin ? pedido.codigoEntregaPin.trim().length : 6),
    };
    return utf8ToBase64Url(JSON.stringify(compacto));
  } catch {
    return '';
  }
}

export function decodificarPayloadMotoboyUrl(
  hashOuParam: string,
  numeroPedidoEsperado: string,
  tokenEsperado: string
): { pedido: PedidoDelivery; loja: Partial<Supermercado> | null } | null {
  try {
    const raw = String(hashOuParam || '').trim();
    if (!raw) return null;
    const match = raw.match(/(?:^|[#&?])d=([A-Za-z0-9_-]+)/);
    const encoded = match ? match[1] : /^[A-Za-z0-9_-]{20,}$/.test(raw) ? raw : '';
    if (!encoded) return null;

    const jsonStr = base64UrlToUtf8(encoded);
    const d = JSON.parse(jsonStr) as PayloadMotoboyCompacto;
    if (!d || !d.id || !d.tk) return null;
    if (String(d.n) !== String(numeroPedidoEsperado).trim()) return null;
    if (String(d.tk) !== String(tokenEsperado).trim()) return null;
    if (d.exp && Date.now() > Number(d.exp)) return null;

    const pedido: PedidoDelivery = {
      id: d.id,
      numeroPedido: Number(d.n) || 0,
      lojaId: d.lId || '',
      data: d.dt || '',
      hora: d.hr || '',
      timestamp: d.ts || Date.now(),
      cliente: {
        nome: d.cli?.nome || 'Cliente',
        telefone: d.cli?.telefone || '',
        maior18AnosConfirmado: Boolean(d.cli?.maior18AnosConfirmado),
      },
      enderecoEntrega: d.end || { logradouro: '', numero: 'S/N', bairro: '', cidade: '' },
      itens: (d.it || []).map((it) => ({
        codigo: it.c || '',
        nome: it.nm || '',
        quantidade: Number(it.q) || 1,
        preco_unitario: Number(it.pu) || 0,
        subtotal: Number(it.sb) || 0,
        gelado: Boolean(it.g),
      })),
      subtotal: Number(d.sub) || 0,
      taxaEntrega: Number(d.tx) || 0,
      valorTotal: Number(d.tot) || 0,
      formaPagamento: d.fp || 'dinheiro',
      trocoPara: d.tr,
      status: d.st || 'saiu_para_entrega',
      tipo_pedido: d.tp || 'delivery',
      observacao: d.obs,
      codigoEntregaPin: '',
      pinTamanho: d.pLen || 6,
      motoboyToken: d.tk,
      motoboyTokenExpiraEm: d.exp,
    };

    const loja: Partial<Supermercado> | null = d.lNome
      ? { id: d.lId || '', nome: d.lNome, telefone: d.lTel || '' }
      : null;

    return { pedido, loja };
  } catch {
    return null;
  }
}
