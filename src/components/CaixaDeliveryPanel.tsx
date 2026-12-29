import React, { useState, useMemo, useEffect, useRef } from 'react';
import { obterDataLocalISO } from '../lib/dateUtils';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';
import { salvarPedidoDeliveryFirestore } from '../lib/firestoreSync';
import { atualizarPagamentoPedidoServidor, registrarTokenMotoboyServidor } from '../lib/authClient';
import {
  Bike,
  Search,
  Printer,
  Check,
  Flame,
  Phone,
  MapPin,
  Clock,
  Share2,
  KeyRound,
  User,
  AlertCircle,
  AlertTriangle,
  Ban,
  Bell,
  CheckCircle2,
  CreditCard,
  FileCheck,
  MessageSquareText,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
  MessageCircle,
  ExternalLink,
  Copy,
} from 'lucide-react';
import {
  ConfiguracaoDelivery,
  ItemEstoque,
  PedidoDelivery,
  StatusPedidoDelivery,
  Supermercado,
  obterSlugCanonicoLoja,
} from '../types';
import { formatarNumeroPedido, formatCurrency } from '../utils/formatters';
import { pararAlertaNovoPedidoDelivery, tocarAlertaNovoPedidoDelivery } from '../lib/soundUtils';
import { PixIcon } from './PixIcon';

interface CaixaDeliveryPanelProps {
  pedidos: PedidoDelivery[];
  loja: Supermercado | null;
  configDelivery?: ConfiguracaoDelivery;
  estoque?: ItemEstoque[];
  onAtualizarStatus: (
    id: string,
    novoStatus: StatusPedidoDelivery,
    motivo?: string,
    pedidoOverride?: PedidoDelivery
  ) => void;
  onAtualizarPedido?: (pedidoAtualizado: PedidoDelivery) => void;
  onRemoverItemPedido?: (pedidoId: string, indiceItem: number, motivo?: string) => void;
  onAbrirPromocoes?: () => void;
  onConfirmarEntregaPin: (
    id: string,
    pin: string
  ) => boolean | { ok: boolean; erro?: string } | Promise<boolean | { ok: boolean; erro?: string }>;
  onAbrirCardapioCliente?: () => void;
  onImprimirComanda?: (pedido: PedidoDelivery) => void;
  onAbrirNfcePedido?: (pedido: PedidoDelivery) => void;
}

function formatarFormaPagamentoCard(forma?: string): string {
  switch (forma) {
    case 'pix':
      return 'PIX';
    case 'cartao_credito':
      return 'Crédito';
    case 'cartao_debito':
      return 'Débito';
    case 'dinheiro':
      return 'Dinheiro';
    default:
      return (forma || 'Não inf.').toUpperCase();
  }
}

function obterMetaCanalCard(order: PedidoDelivery) {
  if (order.tipo_pedido === 'retirada') {
    return {
      label: 'RETIRADA',
      Icon: ShoppingBag,
      pillClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    };
  }
  if (order.tipo_pedido === 'mesa') {
    return {
      label: `MESA ${order.mesaNumero || ''}`.trim(),
      Icon: UtensilsCrossed,
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'DELIVERY',
    Icon: Bike,
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
}

function obterMetaStatusCard(status: StatusPedidoDelivery) {
  switch (status) {
    case 'pendente':
      return {
        label: 'Novo',
        barClass: 'bg-red-500',
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
        Icon: Bell,
        pulse: true,
      };
    case 'em_separacao':
      return {
        label: 'Em Preparo',
        barClass: 'bg-amber-400',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        Icon: Flame,
        pulse: false,
      };
    case 'pronto':
      return {
        label: 'Pronto',
        barClass: 'bg-teal-500',
        badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
        Icon: Check,
        pulse: false,
      };
    case 'saiu_para_entrega':
      return {
        label: 'A Caminho',
        barClass: 'bg-sky-500',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        Icon: Bike,
        pulse: false,
      };
    case 'entregue':
      return {
        label: 'Entregue',
        barClass: 'bg-emerald-500',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Icon: CheckCircle2,
        pulse: false,
      };
    case 'cancelado':
    default:
      return {
        label: 'Cancelado',
        barClass: 'bg-slate-400',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        Icon: Ban,
        pulse: false,
      };
  }
}

function formatarEnderecoResumoCard(order: PedidoDelivery): string {
  const end = order.enderecoEntrega;
  if (order.tipo_pedido === 'mesa' && !end?.logradouro) {
    return `Consumo local • Mesa ${order.mesaNumero || '-'}`;
  }
  if (order.tipo_pedido === 'retirada' && !end?.logradouro) {
    return 'Retirada no balcão da loja';
  }
  if (!end?.logradouro) return '';
  const numero = end.numero ? `, ${end.numero}` : '';
  const compLimpo = String(end.complemento || '').trim();
  const logLimpo = String(end.logradouro || '').trim();
  const complemento =
    compLimpo && compLimpo.toLowerCase() !== logLimpo.toLowerCase() ? ` (${compLimpo})` : '';
  const bairro = end.bairro ? ` — ${end.bairro}` : '';
  const ref = end.referencia ? ` (Ref: ${end.referencia})` : '';
  return `${end.logradouro}${numero}${complemento}${bairro}${ref}`;
}

export const CaixaDeliveryPanel: React.FC<CaixaDeliveryPanelProps> = ({
  pedidos,
  loja,
  configDelivery,
  estoque,
  onAtualizarStatus,
  onAtualizarPedido,
  onRemoverItemPedido,
  onAbrirPromocoes,
  onConfirmarEntregaPin,
  onAbrirCardapioCliente,
  onImprimirComanda,
  onAbrirNfcePedido,
}) => {
  const [deliveryFilter, setDeliveryFilter] = useState<'ativos' | 'novo' | 'em_preparo' | 'a_caminho' | 'cancelados' | 'todos'>('ativos');
  const [deliverySearch, setDeliverySearch] = useState<string>('');
  const [copiedDeliveryLink, setCopiedDeliveryLink] = useState(false);

  // Modal de validação de PIN de 6 dígitos
  const [validandoPinPedido, setValidandoPinPedido] = useState<PedidoDelivery | null>(null);
  const [pinDigitado, setPinDigitado] = useState('');
  const [erroPin, setErroPin] = useState('');
  const [validandoPin, setValidandoPin] = useState(false);
  const pedidosRef = useRef(pedidos);
  pedidosRef.current = pedidos;

  // Modal de Link do Motoboy com token exclusivo
  const [pedidoLinkMotoboy, setPedidoLinkMotoboy] = useState<PedidoDelivery | null>(null);
  const [copiouLinkMotoboy, setCopiouLinkMotoboy] = useState(false);
  const [entregadorSelecionadoId, setEntregadorSelecionadoId] = useState<string>('');

  useEffect(() => {
    if (!pedidoLinkMotoboy) {
      setEntregadorSelecionadoId('');
      return;
    }
    const listaEnt = configDelivery?.entregadores || [];
    if (pedidoLinkMotoboy.entregadorNome) {
      const match = listaEnt.find(
        (e) => e.nome.trim().toLowerCase() === pedidoLinkMotoboy.entregadorNome?.trim().toLowerCase()
      );
      if (match) {
        setEntregadorSelecionadoId(match.id);
        return;
      }
    }
    setEntregadorSelecionadoId('');
  }, [pedidoLinkMotoboy?.id, configDelivery?.entregadores]);

  // Modal de Cancelamento de Pedido pelo Lojista
  const [pedidoParaCancelar, setPedidoParaCancelar] = useState<PedidoDelivery | null>(null);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');

  // Modal de Ação ao Clicar no Número do Cliente (Ligar ou WhatsApp)
  const [clienteContatoModal, setClienteContatoModal] = useState<{
    nome: string;
    telefone: string;
    numeroPedido: number;
  } | null>(null);

  // Copiar link do cardápio digital
  const handleCopyDeliveryLink = () => {
    const slug = encodeURIComponent(obterSlugCanonicoLoja(loja, 'loja_matriz_01'));
    let url = `${window.location.origin}/?loja=${slug}`;
    if (loja?.marca) url += `&marca=${encodeURIComponent(loja.marca)}`;
    if (loja?.nome) url += `&nome=${encodeURIComponent(loja.nome)}`;
    navigator.clipboard.writeText(url);
    setCopiedDeliveryLink(true);
    setTimeout(() => setCopiedDeliveryLink(false), 2500);
  };

  const gerarTokenSeguroLocal = (): string => {
    try {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const bytes = new Uint8Array(12);
        window.crypto.getRandomValues(bytes);
        return 'mto_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {}
    return 'mto_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
  };

  const registrarTokenComRetry = async (
    pedido: PedidoDelivery,
    token: string,
    expiraEm: number
  ): Promise<boolean> => {
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      try {
        const res = await registrarTokenMotoboyServidor(pedido, token, expiraEm);
        if (res?.ok) return true;
      } catch {}
      await new Promise((r) => setTimeout(r, 600 * tentativa));
    }
    return false;
  };

  // Obter ou gerar token único criptográfico para o motoboy (somente sob ação, nunca no render)
  const obterOuGerarTokenMotoboy = async (pedido: PedidoDelivery): Promise<string> => {
    const tokenExistente =
      pedido.motoboyToken &&
      (!pedido.motoboyTokenExpiraEm || pedido.motoboyTokenExpiraEm > Date.now())
        ? pedido.motoboyToken
        : null;

    const token = tokenExistente || gerarTokenSeguroLocal();
    const expiraEm =
      (tokenExistente ? pedido.motoboyTokenExpiraEm : null) ||
      Date.now() + 12 * 60 * 60 * 1000;

    const pedidoComToken: PedidoDelivery = {
      ...pedido,
      motoboyToken: token,
      motoboyTokenExpiraEm: expiraEm,
    };

    await registrarTokenComRetry(pedidoComToken, token, expiraEm);

    const pedidoMaisRecente = pedidosRef.current.find((p) => p.id === pedido.id) || pedido;
    const pedidoMesclado: PedidoDelivery = {
      ...pedidoMaisRecente,
      motoboyToken: token,
      motoboyTokenExpiraEm: expiraEm,
    };

    setPedidoLinkMotoboy((prev) => (prev && prev.id === pedido.id ? pedidoMesclado : prev));
    onAtualizarPedido?.(pedidoMesclado);

    try {
      await salvarPedidoDeliveryFirestore(pedidoComToken);
    } catch {}
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`motoboy_pedido_${pedidoComToken.numeroPedido}`, JSON.stringify(pedidoComToken));
      } catch {}
    }
    return token;
  };

  useEffect(() => {
    if (pedidoLinkMotoboy) {
      void obterOuGerarTokenMotoboy(pedidoLinkMotoboy);
    }
  }, [pedidoLinkMotoboy?.id]);

  const construirLinkMotoboyCompleto = (pedido: PedidoDelivery, _token: string): string => {
    // Link limpo exibindo apenas loja e número formatado (#0001); garante isolamento entre lojas quando ambas iniciam em 0001
    const lojaSlugLink = encodeURIComponent(obterSlugCanonicoLoja(loja, pedido.lojaId));
    const numFmt = formatarNumeroPedido(pedido.numeroPedido);
    return lojaSlugLink
      ? `${window.location.origin}/p/${lojaSlugLink}/${numFmt}`
      : `${window.location.origin}/p/${numFmt}`;
  };

  const montarUrlMotoboySomenteLeitura = (pedido: PedidoDelivery): string => {
    return pedido.motoboyToken
      ? construirLinkMotoboyCompleto(pedido, pedido.motoboyToken)
      : 'Gerando link seguro...';
  };

  const handleCopiarLinkMotoboy = async (pedido: PedidoDelivery) => {
    const token = await obterOuGerarTokenMotoboy(pedido);
    const url = construirLinkMotoboyCompleto(pedido, token);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiouLinkMotoboy(true);
          setTimeout(() => setCopiouLinkMotoboy(false), 2500);
        })
        .catch(() => {});
    }
  };

  const handleDefinirPagamentoPix = async (pedido: PedidoDelivery, pago: boolean) => {
    const atualizado: PedidoDelivery = {
      ...pedido,
      pagamentoConfirmado: pago,
    };
    setPedidoLinkMotoboy((prev) => (prev && prev.id === pedido.id ? atualizado : prev));
    onAtualizarPedido?.(atualizado);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`motoboy_pedido_${atualizado.numeroPedido}`, JSON.stringify(atualizado));
      } catch {}
    }
    try {
      await salvarPedidoDeliveryFirestore(atualizado);
    } catch {}
    void atualizarPagamentoPedidoServidor(atualizado, pago);
  };

  const obterEnderecoOrigemLoja = (): string => {
    const endCfg = configDelivery?.enderecoLoja;
    if (endCfg && (endCfg.rua || endCfg.bairro || endCfg.cidade)) {
      return [
        [endCfg.rua, endCfg.numero].filter(Boolean).join(', '),
        endCfg.bairro,
        endCfg.cidade,
      ]
        .filter(Boolean)
        .join(' - ');
    }
    return loja?.endereco || '';
  };

  const handleSelecionarEntregadorLink = async (pedido: PedidoDelivery, entregadorId: string) => {
    setEntregadorSelecionadoId(entregadorId);
    const ent = (configDelivery?.entregadores || []).find((e) => e.id === entregadorId);
    const atualizado: PedidoDelivery = {
      ...pedido,
      entregadorNome: ent ? ent.nome : undefined,
    };
    setPedidoLinkMotoboy(atualizado);
    onAtualizarPedido?.(atualizado);
    try {
      await salvarPedidoDeliveryFirestore(atualizado);
    } catch {}
    if (atualizado.motoboyToken) {
      void registrarTokenMotoboyServidor(
        atualizado,
        atualizado.motoboyToken,
        atualizado.motoboyTokenExpiraEm || Date.now() + 12 * 60 * 60 * 1000
      );
    }
  };

  const handleEnviarWhatsAppMotoboyModal = async (pedido: PedidoDelivery) => {
    const entObj = (configDelivery?.entregadores || []).find(
      (e) =>
        (entregadorSelecionadoId && e.id === entregadorSelecionadoId) ||
        (pedido.entregadorNome && e.nome.trim().toLowerCase() === pedido.entregadorNome.trim().toLowerCase())
    );
    const pedidoComEnt = entObj ? { ...pedido, entregadorNome: entObj.nome } : pedido;
    const token = await obterOuGerarTokenMotoboy(pedidoComEnt);
    const link = construirLinkMotoboyCompleto(pedidoComEnt, token);
    const end = pedido.enderecoEntrega;
    const enderecoCompleto = `${end?.logradouro || ''}, ${end?.numero || 'S/N'}${end?.complemento ? ' ' + end.complemento : ''}${end?.bairro ? `, ${end.bairro}` : ''}`;
    const origemLojaStr = obterEnderecoOrigemLoja();
    const linkMaps = end?.logradouro
      ? `https://www.google.com/maps/dir/?api=1${origemLojaStr ? `&origin=${encodeURIComponent(origemLojaStr)}` : ''}&destination=${encodeURIComponent(enderecoCompleto)}`
      : '';
    const linhaCobranca =
      pedido.formaPagamento === 'pix' && pedido.pagamentoConfirmado
        ? `✅ *PAGAMENTO:* JÁ PAGO NO PIX — *NÃO COBRAR O CLIENTE* (${formatCurrency(pedido.valorTotal)})\n`
        : `💰 *Total a Cobrar na Entrega:* ${formatCurrency(pedido.valorTotal)}\n` +
          `💳 *Forma de Pgto:* ${(pedido.formaPagamento || '').toUpperCase()}${
            pedido.formaPagamento === 'pix' ? ' (PENDENTE — COBRAR)' : ''
          }\n` +
          (pedido.trocoPara ? `💵 *Troco para:* ${formatCurrency(pedido.trocoPara)}\n` : '');
    const texto = `🛵 *ENTREGA DE PEDIDO #${formatarNumeroPedido(pedido.numeroPedido)}*\n` +
      (entObj ? `🪪 *Entregador:* ${entObj.nome}\n` : '') +
      `\n` +
      `👤 *Cliente:* ${pedido.cliente?.nome || 'Cliente'}\n` +
      `📱 *WhatsApp:* ${pedido.cliente?.telefone || '-'}\n` +
      `📍 *Endereço:* ${enderecoCompleto}\n` +
      (end?.referencia ? `🏷️ *Ref:* ${end.referencia}\n` : '') +
      (linkMaps ? `🗺️ *Rota GPS:* ${linkMaps}\n` : '') +
      linhaCobranca +
      `\n📲 *ABRA O LINK DE ENTREGA COM GPS E DADOS COMPLETOS:*\n${link}`;

    const foneLimpo = (entObj?.whatsapp || '').replace(/\D/g, '');
    const phoneParam =
      foneLimpo.length >= 10
        ? `phone=${encodeURIComponent(foneLimpo.startsWith('55') ? foneLimpo : `55${foneLimpo}`)}&`
        : '';
    const url = `https://api.whatsapp.com/send?${phoneParam}text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleVisualizarTelaMotoboy = async (pedido: PedidoDelivery) => {
    const token = await obterOuGerarTokenMotoboy(pedido);
    const link = construirLinkMotoboyCompleto(pedido, token);
    window.open(link, '_blank', 'noopener,noreferrer');
  };

  // Despacho no WhatsApp do motoboy com link de rota do Google Maps e Painel Exclusivo
  const handleDespacharMotoboy = async (pedido: PedidoDelivery) => {
    const token = await obterOuGerarTokenMotoboy(pedido);
    const pedidoComToken: PedidoDelivery = {
      ...pedido,
      motoboyToken: token,
      motoboyTokenExpiraEm: pedido.motoboyTokenExpiraEm || Date.now() + 12 * 60 * 60 * 1000,
    };
    const linkMotoboy = construirLinkMotoboyCompleto(pedidoComToken, token);

    const end = pedido.enderecoEntrega;
    const temEndereco = Boolean(end?.logradouro);
    const enderecoCompleto = temEndereco
      ? `${end!.logradouro}, ${end!.numero || 'S/N'}${end!.complemento ? ' ' + end!.complemento : ''}${end!.bairro ? `, ${end!.bairro}` : ''}${end!.cidade ? `, ${end!.cidade}` : ''}`
      : pedido.tipo_pedido === 'mesa'
        ? `Consumo local • Mesa ${pedido.mesaNumero || '-'}`
        : pedido.tipo_pedido === 'retirada'
          ? 'Retirada no balcão da loja'
          : 'Endereço não informado';
    const origemLojaStr = obterEnderecoOrigemLoja();
    const linkMaps = temEndereco
      ? `https://www.google.com/maps/dir/?api=1${origemLojaStr ? `&origin=${encodeURIComponent(origemLojaStr)}` : ''}&destination=${encodeURIComponent(enderecoCompleto)}`
      : '';

    const listaItens = (pedido.itens || [])
      .map((it) => `• ${it.quantidade}x ${it.nome} (R$ ${Number(it.subtotal || 0).toFixed(2)})`)
      .join('\n');

    const blocoPgtoWhatsApp =
      pedido.formaPagamento === 'pix' && pedido.pagamentoConfirmado
        ? `✅ *PAGAMENTO:* JÁ PAGO NO PIX — *NÃO COBRAR O CLIENTE* (R$ ${Number(pedido.valorTotal || 0).toFixed(2)})\n\n`
        : `💳 *Forma de Pgto:* ${(pedido.formaPagamento || 'não informado').toUpperCase()}${
            pedido.formaPagamento === 'pix' ? ' (PENDENTE — COBRAR)' : ''
          }\n` +
          (pedido.trocoPara ? `💵 *Troco para:* R$ ${Number(pedido.trocoPara).toFixed(2)}\n` : '') +
          `💰 *Total a Cobrar na Entrega:* R$ ${Number(pedido.valorTotal || 0).toFixed(2)}\n\n`;

    const texto = `🛵 *PEDIDO DE DELIVERY #${pedido.numeroPedido}*\n\n` +
      `👤 *Cliente:* ${pedido.cliente?.nome || 'Cliente'}\n` +
      `📱 *WhatsApp:* ${pedido.cliente?.telefone || '-'}\n` +
      `📍 *Endereço:* ${enderecoCompleto}\n` +
      (end?.referencia ? `🏷️ *Ref:* ${end.referencia}\n` : '') +
      (linkMaps ? `🗺️ *Rota Google Maps:* ${linkMaps}\n\n` : '\n') +
      `📦 *Itens a Entregar:*\n${listaItens}\n\n` +
      blocoPgtoWhatsApp +
      `📱 *LINK EXCLUSIVO DO ENTREGADOR (GPS & ITENS):*\n${linkMotoboy}\n\n` +
      `🔐 *PIN de Confirmação:* O cliente fornecerá o PIN de segurança no ato da entrega.`;

    if (pedido.status === 'pendente' || pedido.status === 'em_separacao' || pedido.status === 'pronto') {
      onAtualizarStatus(pedido.id, 'saiu_para_entrega', undefined, pedidoComToken);
    }

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');
  };

  // Confirmação de PIN
  const handleValidarPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validandoPinPedido || validandoPin) return;
    if (pinDigitado.length < 4) {
      setErroPin('Digite o PIN de confirmação (mínimo 4 dígitos).');
      return;
    }

    setValidandoPin(true);
    setErroPin('');
    try {
      const res = await onConfirmarEntregaPin(validandoPinPedido.id, pinDigitado);
      const ok = typeof res === 'boolean' ? res : Boolean(res?.ok);
      if (ok) {
        setValidandoPinPedido(null);
        setPinDigitado('');
        setErroPin('');
      } else {
        setErroPin((typeof res === 'object' && res?.erro) || 'PIN incorreto! Solicite o código ao cliente ou entregador.');
      }
    } catch (err: any) {
      setErroPin(err?.message || 'Erro ao validar PIN. Tente novamente.');
    } finally {
      setValidandoPin(false);
    }
  };

  // Contadores de pedidos
  const countAtivosDelivery = useMemo(() => {
    return pedidos.filter((p) => p.status !== 'entregue' && p.status !== 'cancelado').length;
  }, [pedidos]);

  const countNovosDelivery = useMemo(() => {
    return pedidos.filter((p) => p.status === 'pendente').length;
  }, [pedidos]);

  const countPreparoDelivery = useMemo(() => {
    return pedidos.filter((p) => p.status === 'em_separacao' || p.status === 'pronto').length;
  }, [pedidos]);

  const countACaminhoDelivery = useMemo(() => {
    return pedidos.filter((p) => p.status === 'saiu_para_entrega').length;
  }, [pedidos]);

  const countCanceladosDelivery = useMemo(() => {
    return pedidos.filter((p) => p.status === 'cancelado').length;
  }, [pedidos]);

  const handleConfirmarCancelamento = (avisarWhatsApp: boolean) => {
    if (!pedidoParaCancelar) return;
    const motivoFinal = motivoCancelamento.trim() || 'Cancelado pelo estabelecimento';
    onAtualizarStatus(pedidoParaCancelar.id, 'cancelado', motivoFinal);

    if (avisarWhatsApp && pedidoParaCancelar.cliente?.telefone) {
      const foneLimpo = pedidoParaCancelar.cliente.telefone.replace(/\D/g, '');
      const foneComDdi = foneLimpo.startsWith('55') ? foneLimpo : `55${foneLimpo}`;
      const texto =
        `Olá, *${pedidoParaCancelar.cliente.nome}*!\n` +
        `Infelizmente precisamos cancelar o seu *Pedido #${pedidoParaCancelar.numeroPedido}* em *${loja?.nome || 'nossa loja'}*.\n\n` +
        `📌 *Motivo:* ${motivoFinal}\n\n` +
        `Pedimos desculpas pelo transtorno! Qualquer dúvida estamos à disposição.`;
      window.open(`https://api.whatsapp.com/send?phone=${foneComDdi}&text=${encodeURIComponent(texto)}`, '_blank');
    }

    setPedidoParaCancelar(null);
    setMotivoCancelamento('');
  };

  // Lista filtrada de pedidos
  const filteredOrders = useMemo(() => {
    return pedidos
      .filter((p) => {
        if (deliveryFilter === 'ativos') return p.status !== 'entregue' && p.status !== 'cancelado';
        if (deliveryFilter === 'novo') return p.status === 'pendente';
        if (deliveryFilter === 'em_preparo') return p.status === 'em_separacao' || p.status === 'pronto';
        if (deliveryFilter === 'a_caminho') return p.status === 'saiu_para_entrega';
        if (deliveryFilter === 'cancelados') return p.status === 'cancelado';
        return true;
      })
      .filter((p) => {
        if (!deliverySearch.trim()) return true;
        const q = deliverySearch.toLowerCase().trim();
        const qNormalized = q.replace(/[.\-_]/g, ' ');
        const nome = (p.cliente?.nome || '').toLowerCase();
        const nomeNormalized = nome.replace(/[.\-_]/g, ' ');
        const fone = (p.cliente?.telefone || '').replace(/\D/g, '');
        const qDigits = q.replace(/\D/g, '');
        const rua = (p.enderecoEntrega?.logradouro || '').toLowerCase();
        const bairro = (p.enderecoEntrega?.bairro || '').toLowerCase();
        const id = String(p.numeroPedido ?? '');

        return (
          nome.includes(q) ||
          nomeNormalized.includes(qNormalized) ||
          (qDigits.length > 2 && fone.includes(qDigits)) ||
          rua.includes(q) ||
          bairro.includes(q) ||
          id.includes(q)
        );
      })
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [pedidos, deliveryFilter, deliverySearch]);

  const hojeFormatado = obterDataLocalISO();

  const bgColunaAnotaAi =
    deliveryFilter === 'novo'
      ? 'bg-[#fdeee9]'
      : deliveryFilter === 'em_preparo'
      ? 'bg-[#fff5e0]'
      : deliveryFilter === 'a_caminho'
      ? 'bg-[#e6f7ef]'
      : deliveryFilter === 'cancelados'
      ? 'bg-[#edf2f7]'
      : 'bg-[#e6f4ff]';

  return (
    <div className="bg-[#e6f4ff] border border-[#b8dcff] rounded-[14px] shadow-[0_4px_16px_rgba(0,154,255,0.09)] flex-1 flex flex-col text-slate-900 w-full min-w-0 lg:h-full lg:max-h-full overflow-hidden overscroll-contain">
      {/* 1. Cabeçalho da coluna Delivery (#009aff) */}
      <div
        className={`px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5 shrink-0 ${
          loja?.segmentoLoja === 'food_service'
            ? 'bg-stone-900 border-b-2 border-red-600'
            : loja?.segmentoLoja === 'agropecuaria'
            ? 'bg-gradient-to-r from-[#14532d] to-[#15803d] border-b border-[#166534]'
            : 'bg-gradient-to-r from-[#009aff] to-[#0082e6] border-b border-[#0077d4]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-white/20 text-white border border-white/30 flex items-center justify-center shrink-0">
            <Bike className="w-3.5 h-3.5" />
          </div>
          <span className="text-[0.86rem] font-extrabold text-white tracking-tight shrink-0 whitespace-nowrap">
            Delivery
          </span>
          <span
            title={`${countAtivosDelivery} pedido(s) ativo(s)`}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 whitespace-nowrap ${
              countAtivosDelivery > 0
                ? 'bg-[#2ecc71] text-white border border-white/40 shadow-2xs'
                : 'bg-white/20 text-white border border-white/25'
            }`}
          >
            {countAtivosDelivery}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-auto">
          {onAbrirPromocoes && (
            <button
              type="button"
              onClick={onAbrirPromocoes}
              className="px-2 py-1 rounded-lg border border-amber-300 bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-black transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap shadow-xs"
              title="Criar ou editar promoções e combos com foto, prazo e baixa automática"
            >
              <span>🎯</span>
              <span>Promoções</span>
            </button>
          )}

          {/* Botão Testar Toque Delivery */}
          <button
            type="button"
            onClick={() => tocarAlertaNovoPedidoDelivery()}
            className="px-2 py-1 rounded-lg border border-white/35 bg-white/15 hover:bg-white/25 text-white text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap"
            title="Testar o toque sonoro e falado de Novo Pedido (Delivery!)"
          >
            <Bell className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
            <span className="hidden 2xl:inline">Testar Toque</span>
          </button>

          {/* Botão Copiar Link Cardápio */}
          <button
            type="button"
            onClick={handleCopyDeliveryLink}
            className={`px-2 py-1 rounded-lg border text-[10.5px] font-extrabold shadow-xs transition flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap ${
              copiedDeliveryLink
                ? 'border-[#2ecc71] bg-[#2ecc71] text-white'
                : 'border-white bg-white hover:bg-[#f0f8ff] text-[#0082e6]'
            }`}
            title="Copiar link do cardápio digital para o cliente"
          >
            {copiedDeliveryLink ? (
              <Check className="w-3.5 h-3.5 text-white shrink-0" />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-[#0082e6] shrink-0" />
            )}
            <span>{copiedDeliveryLink ? 'Copiado!' : 'Cardápio'}</span>
          </button>
        </div>
      </div>

      {/* 2. Barra de Busca e Etapas do Gestor de Pedidos */}
      <div className="px-2.5 py-2 bg-[#f0f7ff] border-b border-[#c5e0ff] space-y-2 shrink-0">
        {/* Busca Rápida */}
        <div className="relative w-full">
          <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none text-[#5b86b5]">
            <Search className="w-3.5 h-3.5" />
          </div>
          <input
            type="search"
            name="busca_delivery_pedidos_input"
            id="busca_delivery_pedidos_input"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            readOnly
            onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={deliverySearch}
            onChange={(e) => setDeliverySearch(e.target.value)}
            placeholder="Buscar cliente, rua, fone ou #pedido..."
            className="w-full pl-8 pr-7 py-1.5 bg-white border border-[#bcdbff] rounded-lg text-xs text-[#0b1d3a] placeholder:text-[#7a9cc2] focus:outline-none focus:border-[#009aff] focus:ring-2 focus:ring-[#009aff]/20 shadow-2xs transition"
          />
          {deliverySearch && (
            <button
              type="button"
              onClick={() => setDeliverySearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5b86b5] hover:text-[#0b1d3a] text-xs cursor-pointer p-0.5"
            >
              ✕
            </button>
          )}
        </div>

        {/* Etapas / Abas nas cores de status */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px] font-bold scrollbar-none">
          {/* Ativos — Azul */}
          <button
            type="button"
            onClick={() => setDeliveryFilter('ativos')}
            className={`px-2 py-1 rounded-md border transition cursor-pointer shrink-0 whitespace-nowrap ${
              deliveryFilter === 'ativos'
                ? 'bg-[#009aff] border-[#0088e6] text-white shadow-xs'
                : 'bg-white border-[#c5e0ff] text-[#1e3a5f] hover:bg-[#e6f4ff]'
            }`}
          >
            Ativos ({countAtivosDelivery})
          </button>

          {/* Novos — Coral/Vermelho Em Análise */}
          <button
            type="button"
            onClick={() => setDeliveryFilter('novo')}
            className={`px-2 py-1 rounded-md border transition flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap ${
              deliveryFilter === 'novo'
                ? 'bg-[#f05a4f] border-[#e0483d] text-white shadow-xs'
                : countNovosDelivery > 0
                ? 'bg-[#fff0ed] border-[#ffb8b0] text-[#d63b2f] hover:bg-[#ffe3de]'
                : 'bg-white border-[#c5e0ff] text-[#1e3a5f] hover:bg-[#fff0ed]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                deliveryFilter === 'novo'
                  ? 'bg-white'
                  : countNovosDelivery > 0
                  ? 'bg-[#f05a4f] animate-pulse'
                  : 'bg-[#f05a4f]/70'
              }`}
            />
            <span>Novos ({countNovosDelivery})</span>
          </button>

          {/* Preparo — Amarelo/Laranja Em Produção */}
          <button
            type="button"
            onClick={() => setDeliveryFilter('em_preparo')}
            className={`px-2 py-1 rounded-md border transition cursor-pointer shrink-0 whitespace-nowrap ${
              deliveryFilter === 'em_preparo'
                ? 'bg-[#f59e0b] border-[#d97706] text-white shadow-xs'
                : 'bg-white border-[#c5e0ff] text-[#1e3a5f] hover:bg-[#fff7e6]'
            }`}
          >
            Preparo{countPreparoDelivery > 0 ? ` (${countPreparoDelivery})` : ''}
          </button>

          {/* A Caminho — Verde Pronto p/ Entrega */}
          <button
            type="button"
            onClick={() => setDeliveryFilter('a_caminho')}
            className={`px-2 py-1 rounded-md border transition cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap ${
              deliveryFilter === 'a_caminho'
                ? 'bg-[#2ecc71] border-[#25b360] text-white shadow-xs'
                : 'bg-white border-[#c5e0ff] text-[#1e3a5f] hover:bg-[#e8faef]'
            }`}
          >
            <Bike className="w-3 h-3 shrink-0" />
            <span>A Caminho{countACaminhoDelivery > 0 ? ` (${countACaminhoDelivery})` : ''}</span>
          </button>

          {/* Cancelados */}
          {countCanceladosDelivery > 0 && (
            <button
              type="button"
              onClick={() => setDeliveryFilter('cancelados')}
              className={`px-2 py-1 rounded-md border transition cursor-pointer shrink-0 whitespace-nowrap ${
                deliveryFilter === 'cancelados'
                  ? 'bg-[#5a6c82] border-[#4a5a6e] text-white shadow-xs'
                  : 'bg-white border-[#c5e0ff] text-[#5a6c82] hover:bg-slate-50'
              }`}
            >
              Cancelados ({countCanceladosDelivery})
            </button>
          )}
        </div>
      </div>

      {/* 3. Lista de Cards de Pedidos */}
      <div
        className={`${bgColunaAnotaAi} p-2.5 pb-3 flex-1 min-h-0 max-h-[68vh] lg:max-h-none overflow-y-auto overscroll-contain flex flex-col gap-2.5 transition-colors duration-150`}
      >
        {filteredOrders.length === 0 ? (
          <div className="m-auto text-center px-5 py-7 max-w-[280px] rounded-2xl bg-white/95 border border-[#c5e0ff] shadow-[0_2px_10px_rgba(0,154,255,0.08)]">
            <div className="w-11 h-11 mx-auto mb-2.5 rounded-xl bg-[#e6f4ff] border border-[#b8dcff] flex items-center justify-center text-[#009aff]">
              <Bike className="w-5 h-5" />
            </div>
            <p className="text-[13px] font-extrabold text-[#0b1d3a] mb-1">
              Nenhum pedido encontrado nesta aba
            </p>
            <p className="text-xs text-[#4a6585] leading-relaxed">
              Novos pedidos feitos no cardápio do cliente tocarão alerta e aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const isNovo = order.status === 'pendente';
            const isPreparo = order.status === 'em_separacao';
            const isPronto = order.status === 'pronto';
            const isACaminho = order.status === 'saiu_para_entrega';
            const isEntregue = order.status === 'entregue';
            const isCancelado = order.status === 'cancelado';
            const isRetiradaOuMesa = order.tipo_pedido === 'retirada' || order.tipo_pedido === 'mesa';

            const partesData = (order.data || '').split('-');
            const dataCurta =
              partesData.length === 3 ? `${partesData[2]}/${partesData[1]}` : order.data || '';
            const isAnterior = Boolean(order.data && order.data < hojeFormatado);

            const canal = obterMetaCanalCard(order);
            const statusMeta = obterMetaStatusCard(order.status);
            const CanalIcon = canal.Icon;
            const StatusIcon = statusMeta.Icon;
            const enderecoTexto = formatarEnderecoResumoCard(order);
            const mostrarLinkMotoboy = !isRetiradaOuMesa && !isNovo && !isEntregue && !isCancelado;
            const temAcaoPrincipal = isNovo || isPreparo || isPronto || isACaminho;

            const itensSemSaldo =
              isNovo && estoque
                ? (order.itens || []).filter((it) => {
                    const codAlvo = String(it.codigo || '').trim();
                    const nomeAlvo = String(it.nome || '').trim().toLowerCase();
                    const lotesCorrespondentes = estoque.filter(
                      (e) =>
                        (codAlvo && String(e.codigo || '').trim() === codAlvo) ||
                        (!codAlvo && nomeAlvo && String(e.nome || '').trim().toLowerCase() === nomeAlvo)
                    );
                    const temIlimitado = lotesCorrespondentes.some(
                      (e) => ehProdutoEstoqueIlimitado(e)
                    );
                    if (temIlimitado) return false;
                    const saldoTotal = lotesCorrespondentes.reduce(
                      (acc, e) => acc + Math.max(0, Number(e.quantidade) || 0),
                      0
                    );
                    return saldoTotal < (Number(it.quantidade) || 1);
                  })
                : [];

            return (
              <div
                key={order.id}
                className={`bg-white rounded-xl border shadow-sm hover:shadow-md transition flex flex-col overflow-hidden shrink-0 ${
                  isNovo ? 'border-red-300 ring-2 ring-red-500/15' : 'border-slate-300/90'
                }`}
              >
                {/* Faixa superior de status */}
                <div className={`h-1 w-full shrink-0 ${statusMeta.barClass}`} />

                {/* Corpo compacto na mesma proporção do card de Gestão Delivery */}
                <div className="p-2.5 flex-1 flex flex-col gap-2">
                  {/* Topo: Canal + #Pedido | Badge Status */}
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide shrink-0 ${canal.pillClass}`}
                      >
                        <CanalIcon className="w-2.5 h-2.5 shrink-0" />
                        <span>{canal.label}</span>
                      </span>
                      <span className="font-mono font-black text-slate-900 text-[11px] shrink-0">
                        #{formatarNumeroPedido(order.numeroPedido)}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wide shrink-0 ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.pulse ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                      ) : (
                        <StatusIcon className="w-2.5 h-2.5 shrink-0" />
                      )}
                      <span>{statusMeta.label}</span>
                    </span>
                  </div>

                  {/* Cliente + Fone inline | Endereço 1 linha | Meta compacta */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 min-w-0 flex-1">
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-extrabold text-xs text-slate-900 truncate">
                          {order.cliente?.nome || 'Cliente'}
                        </span>
                      </div>

                      {order.cliente?.telefone && (
                        <button
                          type="button"
                          onClick={() =>
                            setClienteContatoModal({
                              nome: order.cliente?.nome || 'Cliente',
                              telefone: order.cliente?.telefone || '',
                              numeroPedido: order.numeroPedido,
                            })
                          }
                          className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-sky-700 hover:underline transition cursor-pointer shrink-0"
                          title="Ligar ou enviar WhatsApp para o cliente"
                        >
                          <Phone className="w-2.5 h-2.5 shrink-0" />
                          <span>{order.cliente.telefone}</span>
                        </button>
                      )}
                    </div>

                    {enderecoTexto && (
                      <div
                        className="flex items-center gap-1 text-[11px] text-slate-600 leading-tight"
                        title={enderecoTexto}
                      >
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">{enderecoTexto}</span>
                      </div>
                    )}

                    <div className="flex items-center flex-wrap gap-1 pt-0.5 text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-0.5 font-mono text-slate-500">
                        <Clock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        <span>
                          {dataCurta} {order.hora}
                        </span>
                      </span>

                      <span
                        className={`text-[9px] font-bold px-1 py-0.2 rounded uppercase ${
                          isAnterior
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {isAnterior ? 'Anterior' : 'Hoje'}
                      </span>

                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                        <CreditCard className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                        <span>{formatarFormaPagamentoCard(order.formaPagamento)}</span>
                        {order.trocoPara ? (
                          <span className="text-slate-500 font-normal">
                            (p/ {formatCurrency(order.trocoPara)})
                          </span>
                        ) : null}
                      </span>

                      {order.formaPagamento === 'pix' && !isCancelado && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDefinirPagamentoPix(order, !Boolean(order.pagamentoConfirmado))
                          }
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-[9px] border transition cursor-pointer active:scale-95 ${
                            order.pagamentoConfirmado
                              ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                              : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300'
                          }`}
                          title={
                            order.pagamentoConfirmado
                              ? 'PIX já confirmado! O motoboy verá "NÃO COBRAR". Clique para desmarcar se necessário.'
                              : 'Clique se o cliente já pagou no PIX para avisar o motoboy que JÁ ESTÁ PAGO'
                          }
                        >
                          {order.pagamentoConfirmado ? (
                            <>
                              <Check className="w-2.5 h-2.5 stroke-[3] shrink-0" />
                              <span>PIX JÁ PAGO</span>
                            </>
                          ) : (
                            <span>⏳ Marcar PIX Pago</span>
                          )}
                        </button>
                      )}

                      {Number(order.taxaEntrega) > 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium border border-slate-200">
                          +{formatCurrency(order.taxaEntrega)} ent.
                        </span>
                      )}
                    </div>

                    {order.observacao && (
                      <div className="flex items-start gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[10px]">
                        <MessageSquareText className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{order.observacao}</span>
                      </div>
                    )}
                  </div>

                  {/* Motivo de cancelamento */}
                  {isCancelado && order.motivoCancelamento && (
                    <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[10px] font-semibold flex items-start gap-1">
                      <Ban className="w-3 h-3 shrink-0 mt-0.5" />
                      <span>Motivo: {order.motivoCancelamento}</span>
                    </div>
                  )}

                  {/* Alerta de falta de estoque para pedidos pendentes */}
                  {itensSemSaldo.length > 0 && (
                    <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[10px] font-bold space-y-0.5">
                      <div className="flex items-center gap-1 text-red-700 font-black">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>Estoque insuficiente para aceitar:</span>
                      </div>
                      {itensSemSaldo.map((it, idx) => (
                        <div key={idx} className="text-[10px] text-red-700 pl-3 font-semibold">
                          • {it.nome} ({it.quantidade} un)
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Caixa de itens compacta */}
                  <div className="bg-slate-50 border border-slate-100 rounded-lg px-2 py-1.5 max-h-24 overflow-y-auto space-y-0.5 text-[11px]">
                    {(Array.isArray(order.itens) ? order.itens : []).map((it, idx) => (
                      <div key={idx} className="flex justify-between items-start gap-1.5 leading-snug">
                        <span
                          className="text-slate-700 flex-1 min-w-0 truncate"
                          title={`${it.quantidade}x ${it.nome}`}
                        >
                          <strong className="text-slate-900 mr-1 font-bold">{it.quantidade}x</strong>
                          <span>{it.nome}</span>
                          {it.gelado && (
                            <span className="ml-1 inline-block text-[9px] font-bold px-1 rounded bg-cyan-100 text-cyan-800 border border-cyan-200">
                              Gelada
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {formatCurrency(it.subtotal)}
                          </span>
                          {isNovo && onRemoverItemPedido && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  confirm(
                                    `Deseja retirar o produto "${it.nome}" do Pedido #${order.numeroPedido}?\n\nO valor total do pedido será recalculado automaticamente.`
                                  )
                                ) {
                                  onRemoverItemPedido(order.id, idx);
                                }
                              }}
                              className="p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                              title={`Retirar ${it.nome} do pedido`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rodapé compacto com todas as funções e botões preservados */}
                <div className="px-2.5 py-2 bg-slate-50/70 border-t border-slate-100 mt-auto flex flex-col gap-1.5">
                  {/* Linha 1: Valor total + Imprimir + NFC-e + Cancelar */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-sm font-black text-slate-900 font-mono tabular-nums">
                      {formatCurrency(order.valorTotal)}
                    </span>

                    <div className="flex items-center gap-1">
                      {onImprimirComanda && (
                        <button
                          type="button"
                          onClick={() => onImprimirComanda(order)}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition cursor-pointer active:scale-95"
                          title="Imprimir comanda térmica"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {(onAbrirNfcePedido || onImprimirComanda) && (
                        <button
                          type="button"
                          onClick={() =>
                            onAbrirNfcePedido ? onAbrirNfcePedido(order) : onImprimirComanda?.(order)
                          }
                          className="h-7 px-2 rounded-lg border border-cyan-200 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-bold text-[10px] flex items-center gap-1 transition cursor-pointer active:scale-95"
                          title="Emitir ou verificar NFC-e"
                        >
                          <FileCheck className="w-3 h-3 shrink-0" />
                          <span>NFC-e</span>
                        </button>
                      )}

                      {!isEntregue && !isCancelado && (
                        <button
                          type="button"
                          onClick={() => {
                            setPedidoParaCancelar(order);
                            setMotivoCancelamento('');
                          }}
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 flex items-center justify-center transition cursor-pointer active:scale-95"
                          title="Cancelar ou recusar este pedido"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Linha 2: Ações principais do ciclo (Aceitar, Link Motoboy, Despachar, Confirmar Entrega) */}
                  {temAcaoPrincipal && (
                    <div className="w-full">
                      {isNovo && (
                        <button
                          type="button"
                          onClick={() => {
                            pararAlertaNovoPedidoDelivery();
                            onAtualizarStatus(order.id, 'em_separacao');
                          }}
                          className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer active:scale-[0.99]"
                          title="Aceitar pedido e iniciar separação com baixa FEFO"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Aceitar Pedido</span>
                        </button>
                      )}

                      {(isPreparo || isPronto) && (
                        <div className="flex gap-1.5">
                          {mostrarLinkMotoboy && (
                            <button
                              type="button"
                              onClick={() => setPedidoLinkMotoboy(order)}
                              className="py-1.5 px-2 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap active:scale-[0.99]"
                              title="Abrir link do motoboy para envio no WhatsApp"
                            >
                              <Share2 className="w-3 h-3 shrink-0" />
                              <span>Link Motoboy</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onAtualizarStatus(
                                order.id,
                                isRetiradaOuMesa ? 'entregue' : 'saiu_para_entrega'
                              )
                            }
                            className="flex-1 min-w-0 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer whitespace-nowrap active:scale-[0.99]"
                            title={
                              isRetiradaOuMesa
                                ? 'Finalizar retirada/mesa do cliente'
                                : 'Despachar entrega para o motoboy'
                            }
                          >
                            {isRetiradaOuMesa ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Bike className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {order.tipo_pedido === 'mesa'
                                ? 'Concluir Mesa'
                                : order.tipo_pedido === 'retirada'
                                ? 'Finalizar Retirada'
                                : 'Despachar'}
                            </span>
                          </button>
                        </div>
                      )}

                      {isACaminho && (
                        <div className="flex gap-1.5">
                          {mostrarLinkMotoboy && (
                            <button
                              type="button"
                              onClick={() => setPedidoLinkMotoboy(order)}
                              className="py-1.5 px-2 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap active:scale-[0.99]"
                              title="Abrir link do motoboy para envio no WhatsApp"
                            >
                              <Share2 className="w-3 h-3 shrink-0" />
                              <span>Link Motoboy</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setValidandoPinPedido(order);
                              setPinDigitado('');
                              setErroPin('');
                            }}
                            className="flex-1 min-w-0 py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer whitespace-nowrap active:scale-[0.99]"
                            title="Confirmar entrega digitando o PIN do cliente"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Confirmar Entrega</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal de Cancelamento / Recusa de Pedido */}
      {/* Modal de Escolha ao Clicar no Telefone: Ligar ou WhatsApp */}
      {clienteContatoModal && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          style={{ zIndex: 10000002 }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-stone-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-stone-900 leading-tight">
                    Falar com o Cliente
                  </h4>
                  <span className="text-[11px] text-stone-500">
                    Pedido #{clienteContatoModal.numeroPedido} • {clienteContatoModal.nome}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClienteContatoModal(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center py-2 bg-stone-50 rounded-2xl border border-stone-100">
              <span className="text-base font-black font-mono text-stone-800">
                {clienteContatoModal.telefone}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <a
                href={`tel:${clienteContatoModal.telefone.replace(/\D/g, '')}`}
                onClick={() => setClienteContatoModal(null)}
                className="py-3 px-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex flex-col items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Phone className="w-5 h-5" />
                <span>📞 Ligar Agora</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  const fone = clienteContatoModal.telefone.replace(/\D/g, '');
                  const foneDdi = fone.startsWith('55') ? fone : `55${fone}`;
                  const msg = `Olá, ${clienteContatoModal.nome}! Somos da loja ${loja?.nome || ''}. Estamos com seu pedido #${clienteContatoModal.numeroPedido}.`;
                  window.open(`https://api.whatsapp.com/send?phone=${foneDdi}&text=${encodeURIComponent(msg)}`, '_blank');
                  setClienteContatoModal(null);
                }}
                className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex flex-col items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <MessageCircle className="w-5 h-5" />
                <span>💬 WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {pedidoParaCancelar && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
          style={{ zIndex: 10000001 }}
        >
          <div className="bg-white border border-stone-200 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl text-stone-900">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center border border-red-200">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-stone-900">
                    Cancelar Pedido #{pedidoParaCancelar.numeroPedido}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Cliente: {pedidoParaCancelar.cliente.nome} ({formatCurrency(pedidoParaCancelar.valorTotal)})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPedidoParaCancelar(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pedidoParaCancelar.status !== 'pendente' && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                ⚠️ Como este pedido já havia sido aceito, os produtos retornarão automaticamente ao estoque e a venda será estornada do caixa.
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-700 block">
                Selecione ou digite o motivo do cancelamento:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Fora da área de entrega',
                  'Produto em falta no estoque',
                  'Sem motoboy disponível no momento',
                  'Loja encerrando expediente',
                  'Endereço não localizado',
                  'Cancelado a pedido do cliente',
                ].map((sugestao) => (
                  <button
                    key={sugestao}
                    type="button"
                    onClick={() => setMotivoCancelamento(sugestao)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      motivoCancelamento === sugestao
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-red-50 hover:border-red-200'
                    }`}
                  >
                    {sugestao}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={motivoCancelamento}
                onChange={(e) => setMotivoCancelamento(e.target.value)}
                placeholder="Ou digite outro motivo (opcional)..."
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPedidoParaCancelar(null)}
                className="py-2.5 px-3 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => handleConfirmarCancelamento(false)}
                className="flex-1 py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
                <span>Confirmar Cancelamento</span>
              </button>
              {pedidoParaCancelar.cliente?.telefone && (
                <button
                  type="button"
                  onClick={() => handleConfirmarCancelamento(true)}
                  className="flex-1 py-2.5 px-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                  title="Cancela o pedido e abre o WhatsApp com mensagem pronta para avisar o cliente"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Cancelar + WhatsApp</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Validação de PIN de 4 Dígitos */}
      {validandoPinPedido && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
          style={{ zIndex: 10000001 }}
        >
          <div className="bg-white border border-stone-200 rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl text-stone-900">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">Validar PIN da Entrega</h3>
              </div>
              <button
                type="button"
                onClick={() => setValidandoPinPedido(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-600">
              Digite o código PIN (6 dígitos ou 4 em pedidos antigos) fornecido pelo cliente <strong>{validandoPinPedido.cliente.nome}</strong> (Pedido #{validandoPinPedido.numeroPedido}):
            </p>

            <form onSubmit={handleValidarPinSubmit} className="space-y-3">
              <input
                type="text"
                autoFocus
                maxLength={6}
                value={pinDigitado}
                onChange={(e) => setPinDigitado(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Ex: 489120"
                className="w-full text-center tracking-widest text-2xl font-mono font-black p-3 rounded-2xl bg-stone-50 border-2 border-emerald-500 text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />

              {erroPin && (
                <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{erroPin}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setValidandoPinPedido(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pinDigitado.length < 4 || validandoPin}
                  className="flex-1 py-2.5 bg-[#059669] hover:bg-[#047857] disabled:opacity-40 rounded-xl text-xs font-bold text-white shadow transition cursor-pointer"
                >
                  {validandoPin ? 'Validando...' : 'Confirmar Entrega'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Link Exclusivo do Motoboy */}
      {pedidoLinkMotoboy && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          style={{ zIndex: 10000000 }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-fadeIn">
            {/* Header do Modal */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-200 shrink-0">
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">
                    Link do Motoboy • Pedido #{pedidoLinkMotoboy.numeroPedido}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Acesso direto sem necessidade de login ou senha
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPedidoLinkMotoboy(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Box Informativo */}
            <div className="bg-[#f0f9ff] border border-[#bae6fd] rounded-2xl p-4 text-xs text-[#0c4a6e] space-y-2">
              <p className="font-extrabold flex items-center gap-1.5 text-[#0369a1]">
                <span>📱</span>
                <span>Esta página leve abre no celular do motoboy com:</span>
              </p>
              <ul className="space-y-1.5 pl-1 text-[11px] text-slate-700">
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Endereço do cliente com GPS (Google Maps e Waze)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Telefone do cliente com botão para ligar ou abrir WhatsApp</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Valor total a cobrar e troco exato a devolver</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Botão &quot;Finalizar Entrega&quot; para atualizar no sistema</span>
                </li>
                <li className="flex items-start gap-1.5 text-emerald-700 font-semibold pt-0.5">
                  <span>🛡️</span>
                  <span>Expira 5 minutos após confirmada a entrega (proteção LGPD)</span>
                </li>
              </ul>
            </div>

            {/* Seletor claro para pedidos PIX: Já Pago vs Cobrar na Entrega */}
            {pedidoLinkMotoboy.formaPagamento === 'pix' && (
              <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                  <PixIcon className="w-4 h-4 shrink-0" />
                  <span>O cliente já realizou o pagamento via PIX?</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDefinirPagamentoPix(pedidoLinkMotoboy, true)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
                      pedidoLinkMotoboy.pagamentoConfirmado
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
                    <span>Já Pago (Não cobrar)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDefinirPagamentoPix(pedidoLinkMotoboy, false)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
                      !pedidoLinkMotoboy.pagamentoConfirmado
                        ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <span>💰 Cobrar na Entrega</span>
                  </button>
                </div>
              </div>
            )}

            {/* Selecionar entregador cadastrado para esta rota */}
            {(configDelivery?.entregadores || []).length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Entregador / Motoboy da Rota:
                </label>
                <select
                  value={entregadorSelecionadoId}
                  onChange={(e) => void handleSelecionarEntregadorLink(pedidoLinkMotoboy, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-sky-500 cursor-pointer"
                >
                  <option value="">Escolher contato manualmente no WhatsApp</option>
                  {(configDelivery?.entregadores || []).map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.nome}{ent.whatsapp ? ` (${ent.whatsapp})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Campo do Link com Botão Copiar */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Link de Entrega Exclusivo:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={montarUrlMotoboySomenteLeitura(pedidoLinkMotoboy)}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleCopiarLinkMotoboy(pedidoLinkMotoboy)}
                  className="px-4 py-2 bg-[#1e293b] hover:bg-slate-900 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95"
                >
                  {copiouLinkMotoboy ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiouLinkMotoboy ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {/* Botões de Ação na Parte Inferior */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleEnviarWhatsAppMotoboyModal(pedidoLinkMotoboy)}
                className="py-2.5 px-3 bg-[#059669] hover:bg-[#047857] text-white font-black text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                <span>Enviar no WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleVisualizarTelaMotoboy(pedidoLinkMotoboy)}
                className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-800 font-black text-xs rounded-xl border border-slate-300 shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Visualizar Tela</span>
              </button>
            </div>

            {/* Botão Fechar no rodapé */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPedidoLinkMotoboy(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
