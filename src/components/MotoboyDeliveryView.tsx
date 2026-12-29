import React, { useState, useEffect } from 'react';
import {
  Bike,
  Phone,
  MessageCircle,
  MapPin,
  Navigation,
  Copy,
  Check,
  CheckCircle2,
  DollarSign,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  ExternalLink,
  ChevronLeft,
  X,
  KeyRound,
  Lock,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { PedidoDelivery, StatusPedidoDelivery, Supermercado } from '../types';
import { formatarNumeroPedido, formatCurrency } from '../utils/formatters';
import { tocarSomEntregaFinalizadaMotoboy } from '../lib/soundUtils';
import { MapaPinVisual } from './MapaPinVisual';

interface MotoboyDeliveryViewProps {
  pedido: PedidoDelivery;
  loja?: Supermercado | null;
  onAtualizarStatus?: (pedidoId: string, novoStatus: StatusPedidoDelivery) => void;
  onChegueiAoEndereco?: (pedido: PedidoDelivery) => void | Promise<void>;
  onConfirmarEntregaPin?: (
    pedidoId: string,
    pin: string
  ) => boolean | { ok: boolean; erro?: string } | Promise<boolean | { ok: boolean; erro?: string }>;
}

export const MotoboyDeliveryView: React.FC<MotoboyDeliveryViewProps> = ({
  pedido,
  loja,
  onAtualizarStatus,
  onChegueiAoEndereco,
  onConfirmarEntregaPin,
}) => {
  const [copiouEndereco, setCopiouEndereco] = useState(false);
  const [chegouNoLocal, setChegouNoLocal] = useState(pedido.chegouAoEndereco || false);
  const [modalPinAberto, setModalPinAberto] = useState(false);
  const [pinDigitado, setPinDigitado] = useState('');
  const [erroPin, setErroPin] = useState('');
  const [validandoPin, setValidandoPin] = useState(false);
  const [entregaSucesso, setEntregaSucesso] = useState(pedido.status === 'entregue');
  const [itensExpandidos, setItensExpandidos] = useState(false);
  const pinTamanhoEsperado =
    pedido.pinTamanho ||
    (pedido.codigoEntregaPin ? pedido.codigoEntregaPin.trim().length : 6);

  // Regra LGPD: O link do motoboy é desativado após 5 minutos da confirmação da entrega
  const EXPIRACAO_MINUTOS = 5;
  const EXPIRACAO_MS = EXPIRACAO_MINUTOS * 60 * 1000;

  const [entregueTimestamp, setEntregueTimestamp] = useState<number | null>(() => {
    if (pedido.status !== 'entregue') return null;
    if (pedido.entregueEmTimestamp) return pedido.entregueEmTimestamp;
    if (typeof window !== 'undefined' && pedido.id) {
      try {
        const salvo = localStorage.getItem(`motoboy_entregue_ts_${pedido.id}`);
        if (salvo) return Number(salvo);
        const agora = Date.now();
        localStorage.setItem(`motoboy_entregue_ts_${pedido.id}`, String(agora));
        return agora;
      } catch {
        return Date.now();
      }
    }
    return null;
  });

  useEffect(() => {
    setChegouNoLocal(Boolean(pedido.chegouAoEndereco));
  }, [pedido.id, pedido.chegouAoEndereco]);

  useEffect(() => {
    if (pedido.status !== 'entregue') return;
    setEntregaSucesso(true);
    if (pedido.entregueEmTimestamp) {
      setEntregueTimestamp(pedido.entregueEmTimestamp);
      return;
    }
    setEntregueTimestamp((prev) => {
      if (prev) return prev;
      if (typeof window !== 'undefined' && pedido.id) {
        try {
          const salvo = localStorage.getItem(`motoboy_entregue_ts_${pedido.id}`);
          if (salvo) return Number(salvo);
          const agora = Date.now();
          localStorage.setItem(`motoboy_entregue_ts_${pedido.id}`, String(agora));
          return agora;
        } catch {
          return Date.now();
        }
      }
      return Date.now();
    });
  }, [pedido.id, pedido.status, pedido.entregueEmTimestamp]);

  const [tempoRestanteSegundos, setTempoRestanteSegundos] = useState<number>(() => {
    if (!entregueTimestamp) return EXPIRACAO_MINUTOS * 60;
    const diff = Math.floor((entregueTimestamp + EXPIRACAO_MS - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (!entregueTimestamp) return;

    const timer = setInterval(() => {
      const diff = Math.floor((entregueTimestamp + EXPIRACAO_MS - Date.now()) / 1000);
      if (diff <= 0) {
        setTempoRestanteSegundos(0);
        clearInterval(timer);
      } else {
        setTempoRestanteSegundos(diff);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [entregueTimestamp]);

  const end = pedido.enderecoEntrega || ({} as PedidoDelivery['enderecoEntrega']);
  const enderecoCompleto = `${end?.logradouro || ''}, ${end?.numero || 'S/N'}${end?.complemento ? ' ' + end.complemento : ''}${end?.bairro ? `, ${end.bairro}` : ''}${end?.cidade ? `, ${end.cidade}` : ''}`;
  const telefoneLimpo = (pedido.cliente?.telefone || '').replace(/\D/g, '');
  const telefoneComDdi =
    telefoneLimpo.length >= 10 && telefoneLimpo.length <= 11 && !telefoneLimpo.startsWith('55')
      ? `55${telefoneLimpo}`
      : telefoneLimpo;

  const handleCopiarEndereco = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(enderecoCompleto)
        .then(() => {
          setCopiouEndereco(true);
          setTimeout(() => setCopiouEndereco(false), 2000);
        })
        .catch(() => {});
    }
  };

  const temLocalizacaoGps =
    typeof end?.latitude === 'number' &&
    typeof end?.longitude === 'number' &&
    Number.isFinite(end.latitude) &&
    Number.isFinite(end.longitude);

  const handleAbrirGoogleMaps = () => {
    const origemLoja = loja?.endereco ? `&origin=${encodeURIComponent(loja.endereco)}` : '';
    const destino = temLocalizacaoGps
      ? `${end.latitude},${end.longitude}`
      : encodeURIComponent(enderecoCompleto);
    const url = `https://www.google.com/maps/dir/?api=1${origemLoja}&destination=${destino}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleAbrirWhatsApp = () => {
    if (!telefoneComDdi) return;
    const texto = `Olá ${pedido.cliente?.nome || 'Cliente'}, aqui é o entregador da loja ${loja?.nome || ''}! Estou a caminho do seu endereço com o seu pedido #${pedido.numeroPedido}.`;
    window.open(`https://wa.me/${telefoneComDdi}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
  };

  const handleLigarCliente = () => {
    window.location.href = `tel:${telefoneLimpo}`;
  };

  const handleChegueiAoEndereco = () => {
    setChegouNoLocal(true);
    if (onChegueiAoEndereco) {
      Promise.resolve(onChegueiAoEndereco(pedido)).catch(() => {});
    }
  };

  const handleConfirmarEntregaClick = () => {
    if (pedido.status === 'entregue' || pedido.status === 'cancelado' || entregaSucesso) return;
    setModalPinAberto(true);
    setPinDigitado('');
    setErroPin('');
  };

  const registrarConclusaoEntrega = () => {
    const agora = Date.now();
    setEntregaSucesso(true);
    setEntregueTimestamp(agora);
    setTempoRestanteSegundos(EXPIRACAO_MINUTOS * 60);
    setModalPinAberto(false);
    tocarSomEntregaFinalizadaMotoboy();
    if (typeof window !== 'undefined') {
      try {
        if (pedido.id) {
          localStorage.setItem(`motoboy_entregue_ts_${pedido.id}`, String(agora));
        }
        const salvoPedido = localStorage.getItem(`motoboy_pedido_${pedido.numeroPedido}`);
        if (salvoPedido) {
          const p = JSON.parse(salvoPedido);
          if (!p.id || p.id === pedido.id) {
            p.status = 'entregue';
            p.entregueEmTimestamp = agora;
            localStorage.setItem(`motoboy_pedido_${pedido.numeroPedido}`, JSON.stringify(p));
          }
        }
      } catch {}
    }
  };

  const handleFinalizarEntregaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validandoPin) return;
    setErroPin('');
    if (onConfirmarEntregaPin) {
      if (pinDigitado.length < 4 || pinDigitado.length < pinTamanhoEsperado) {
        setErroPin(`Digite o PIN de ${pinTamanhoEsperado} dígitos informado pelo cliente.`);
        return;
      }
      setValidandoPin(true);
      try {
        const res = await onConfirmarEntregaPin(pedido.id, pinDigitado);
        const ok = typeof res === 'boolean' ? res : Boolean(res?.ok);
        if (ok) {
          registrarConclusaoEntrega();
        } else {
          setErroPin(
            (typeof res === 'object' && res?.erro) ||
              'PIN incorreto! Solicite o código ao cliente.'
          );
        }
      } catch (err: any) {
        setErroPin(
          err?.message || 'Erro de conexão ao validar o PIN. Tente novamente.'
        );
      } finally {
        setValidandoPin(false);
      }
    } else if (onAtualizarStatus) {
      onAtualizarStatus(pedido.id, 'entregue');
      registrarConclusaoEntrega();
    } else {
      registrarConclusaoEntrega();
    }
  };

  const isCancelado = pedido.status === 'cancelado';
  const isEntregue = pedido.status === 'entregue' || entregaSucesso;
  const isExpirado = Boolean(isEntregue && entregueTimestamp && tempoRestanteSegundos <= 0);

  if (isCancelado) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col items-center justify-center p-4 text-center select-none font-sans">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-red-200 shadow-xl space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center border-2 border-red-200">
            <X className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Pedido Cancelado</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            O pedido <strong>#{formatarNumeroPedido(pedido.numeroPedido)}</strong> foi cancelado pelo estabelecimento. Não realize a entrega e retorne os itens à loja se necessário.
          </p>
          {pedido.motivoCancelamento && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-[11px] text-red-700 font-semibold">
              Motivo: {pedido.motivoCancelamento}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Formatação do tempo restante mm:ss
  const minRestantes = Math.floor(tempoRestanteSegundos / 60);
  const segRestantes = tempoRestanteSegundos % 60;
  const timerTexto = `${String(minRestantes).padStart(2, '0')}:${String(segRestantes).padStart(2, '0')}`;

  // TELA DE LINK EXPIRADO (PROTEÇÃO LGPD APÓS 3 MINUTOS)
  if (isExpirado) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col items-center justify-center p-4 text-center select-none font-sans">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-slate-200 shadow-xl space-y-4 animate-fadeIn">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-700 mx-auto flex items-center justify-center border-2 border-slate-200">
            <Lock className="w-8 h-8 text-slate-700" />
          </div>

          <div className="space-y-1">
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wide inline-block">
              ✓ Entrega Finalizada
            </span>
            <h1 className="text-xl font-black text-slate-900 tracking-tight pt-1">
              Link Desativado
            </h1>
            <p className="text-xs font-mono font-bold text-slate-500">
              Pedido #{formatarNumeroPedido(pedido.numeroPedido)} • {loja?.nome || 'Filial'}
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-1.5 text-left">
            <div className="flex items-center gap-1.5 font-black text-amber-800">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" />
              <span>Privacidade & LGPD</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800/90">
              Por segurança e proteção da privacidade do cliente, este link foi <strong>desativado automaticamente 5 minutos</strong> após a confirmação da entrega.
            </p>
            <p className="text-[10px] text-amber-700 pt-0.5 font-medium">
              Os dados de contato, endereço e itens do cliente não estão mais acessíveis.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                if (window.opener) {
                  window.close();
                } else {
                  window.location.href = '/';
                }
              }}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition cursor-pointer active:scale-95"
            >
              Concluir e Fechar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const itensVisiveis = itensExpandidos ? pedido.itens : pedido.itens.slice(0, 2);

  return (
    <div className="h-[100dvh] bg-[#f8fafc] text-slate-800 flex flex-col font-sans select-none overflow-hidden">
      {/* 1. BARRA SUPERIOR COMPACTA */}
      <header className="bg-white border-b border-slate-200 px-3 py-2 shrink-0 z-30 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
            title="Voltar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center border border-orange-200 shrink-0">
            <Bike className="w-4 h-4" />
          </div>

          <div className="min-w-0 leading-tight">
            <h1 className="text-xs font-black text-slate-900 tracking-tight truncate">
              ENTREGADOR #{formatarNumeroPedido(pedido.numeroPedido)}
            </h1>
            <p className="text-[10px] text-slate-500 font-medium truncate">
              {loja?.nome || 'Loja'}
              {pedido.entregadorNome ? ` • ${pedido.entregadorNome}` : ''}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {isEntregue ? (
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3]" />
              <span className="font-mono">{timerTexto}</span>
            </span>
          ) : (
            <span className="bg-amber-50 text-amber-700 border border-amber-300 font-bold text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Bike className="w-3 h-3" />
              <span>A CAMINHO</span>
            </span>
          )}
        </div>
      </header>

      {/* 2. CONTEÚDO PRINCIPAL COMPACTO (CABE NO CELULAR SEM ROLAGEM) */}
      <main className="max-w-md w-full mx-auto px-3 py-2 flex-1 min-h-0 overflow-y-auto flex flex-col gap-2">
        {/* BANNER DE ENTREGA CONCLUÍDA */}
        {isEntregue && (
          <div className="bg-emerald-500 text-white px-3 py-2 rounded-xl shadow-xs flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
              <div className="min-w-0">
                <h2 className="font-black text-xs leading-tight">Entrega Concluída!</h2>
                <p className="text-[10px] text-emerald-100 truncate">
                  Link desativa em (LGPD)
                </p>
              </div>
            </div>
            <span className="font-mono font-black text-white bg-black/25 px-2 py-0.5 rounded-lg text-[11px] shrink-0">
              ⏱️ {timerTexto}
            </span>
          </div>
        )}

        {/* CARD 1: CLIENTE */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 shadow-2xs shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200 text-sm">
                👤
              </div>
              <div className="min-w-0 leading-tight">
                <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase block">
                  CLIENTE
                </span>
                <h2 className="text-sm font-black text-slate-900 truncate">
                  {pedido.cliente.nome || 'Cliente'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 truncate">
                  {pedido.cliente.telefone}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleAbrirWhatsApp}
                className="py-1.5 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition cursor-pointer active:scale-95"
              >
                <MessageCircle className="w-3.5 h-3.5 fill-white" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={handleLigarCliente}
                className="py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] flex items-center gap-1 border border-slate-200 transition cursor-pointer active:scale-95"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Ligar</span>
              </button>
            </div>
          </div>
        </div>

        {/* CARD 2: ENDEREÇO DE ENTREGA */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 space-y-2 shadow-2xs shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5 leading-tight">
                <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase block">
                  ENDEREÇO DE ENTREGA
                </span>
                <p className="text-xs font-black text-slate-900 leading-snug line-clamp-2">
                  {end.logradouro
                    ? `${end.logradouro}, ${end.numero || 'S/N'}${end.complemento ? ` - ${end.complemento}` : ''}`
                    : pedido.tipo_pedido === 'mesa'
                      ? `Consumo local • Mesa ${pedido.mesaNumero || '-'}`
                      : pedido.tipo_pedido === 'retirada'
                        ? 'Retirada no balcão'
                        : 'Endereço não informado'}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                  <span>
                    Bairro: <strong className="text-slate-800">{end.bairro || 'Centro'}</strong>
                  </span>
                  {end.referencia && (
                    <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded border border-amber-200 truncate max-w-[180px]">
                      Ref: {end.referencia}
                    </span>
                  )}
                  {temLocalizacaoGps && (
                    <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-1.5 py-0.5 rounded border border-emerald-200">
                      📍 GPS exato no mapa
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAbrirGoogleMaps}
              className="w-14 h-12 rounded-lg bg-slate-100 border border-slate-200 flex flex-col items-center justify-center p-1 cursor-pointer shrink-0 hover:border-blue-400 transition"
              title="Abrir no Google Maps"
            >
              <MapPin className="w-4 h-4 text-red-600 fill-red-600/20" />
              <span className="text-[9px] font-black text-blue-600 leading-none mt-0.5">
                Mapa
              </span>
            </button>
          </div>

          {temLocalizacaoGps && (
            <div className="space-y-1">
              <div className="rounded-lg overflow-hidden border border-emerald-200 bg-slate-50">
                <MapaPinVisual
                  latitude={Number(end.latitude)}
                  longitude={Number(end.longitude)}
                  alturaClass="h-40"
                />
              </div>
              <div className="text-[10px] font-mono text-emerald-700 flex items-center justify-between">
                <span>GPS: {Number(end.latitude).toFixed(5)}, {Number(end.longitude).toFixed(5)}</span>
                <a
                  href={`https://www.google.com/maps?q=${end.latitude},${end.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-blue-600"
                >
                  Abrir pino no Maps
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-100">
            <button
              type="button"
              onClick={handleAbrirGoogleMaps}
              className="py-1.5 px-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-2xs transition cursor-pointer active:scale-95"
            >
              <Navigation className="w-3.5 h-3.5 fill-white" />
              <span>Google Maps</span>
            </button>

            <button
              type="button"
              onClick={handleCopiarEndereco}
              className="py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] flex items-center justify-center gap-1 border border-slate-200 transition cursor-pointer active:scale-95"
            >
              {copiouEndereco ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiouEndereco ? 'Copiado!' : 'Copiar endereço'}</span>
            </button>
          </div>
        </div>

        {/* CARD 3: COBRANÇA COMPACTA (DESTACA CLARAMENTE SE PIX JÁ FOI PAGO OU SE DEVE COBRAR) */}
        {pedido.formaPagamento === 'pix' && pedido.pagamentoConfirmado ? (
          <div className="bg-emerald-50 rounded-xl border-2 border-emerald-500 px-3 py-2 shadow-2xs shrink-0 flex items-center justify-between gap-2">
            <div className="min-w-0 leading-tight">
              <span className="text-[10px] font-black text-emerald-800 tracking-wider uppercase flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>PIX JÁ PAGO PELO CLIENTE</span>
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                <span className="text-base font-black text-emerald-800 tracking-tight">
                  NÃO COBRAR
                </span>
                <span className="text-[11px] font-mono font-bold text-emerald-700">
                  ({formatCurrency(pedido.valorTotal)} pago)
                </span>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[3]" />
                <span>JÁ PAGO</span>
              </span>
              <span className="bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase">
                🚫 Não cobrar
              </span>
            </div>
          </div>
        ) : (
          <div
            className={`rounded-xl px-3 py-2 shadow-2xs shrink-0 flex items-center justify-between gap-2 ${
              pedido.formaPagamento === 'pix'
                ? 'bg-amber-50/90 border-2 border-amber-400'
                : 'bg-white border border-slate-200'
            }`}
          >
            <div className="min-w-0 leading-tight">
              <span
                className={`text-[10px] font-black tracking-wider uppercase flex items-center gap-1 ${
                  pedido.formaPagamento === 'pix' ? 'text-amber-800' : 'text-emerald-700'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>
                  {pedido.formaPagamento === 'pix'
                    ? 'PIX PENDENTE — COBRAR NA ENTREGA'
                    : 'COBRAR NA ENTREGA'}
                </span>
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span
                  className={`text-xl font-black font-mono tracking-tight ${
                    pedido.formaPagamento === 'pix' ? 'text-amber-900' : 'text-emerald-600'
                  }`}
                >
                  {formatCurrency(pedido.valorTotal)}
                </span>
                {pedido.trocoPara && pedido.formaPagamento === 'dinheiro' && (
                  <span className="text-[10px] text-amber-700 font-bold">
                    Troco p/ {formatCurrency(pedido.trocoPara)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="bg-slate-100 text-slate-800 text-[10px] font-black px-2 py-0.5 rounded-md border border-slate-200 uppercase">
                ◆ {(pedido.formaPagamento || 'não informado').toUpperCase()}
              </span>
              <span className="bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 uppercase">
                <span>💰 Cobrar cliente</span>
              </span>
            </div>
          </div>
        )}

        {/* CARD 4: ITENS DO PEDIDO (COMPACTO COM EXPANSÃO OPCIONAL) */}
        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 space-y-1.5 shadow-2xs shrink-0">
          <button
            type="button"
            onClick={() => pedido.itens.length > 2 && setItensExpandidos((v) => !v)}
            className={`w-full flex items-center justify-between ${
              pedido.itens.length > 2 ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <span className="text-[10px] font-black text-purple-700 tracking-wider uppercase">
              ITENS DO PEDIDO ({pedido.itens.length})
            </span>
            {pedido.itens.length > 2 && (
              <span className="text-[10px] text-purple-600 font-bold">
                {itensExpandidos ? 'Recolher ▴' : `Ver todos (${pedido.itens.length}) ▾`}
              </span>
            )}
          </button>

          <div className="space-y-1">
            {itensVisiveis.map((it, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-[11px] px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100"
              >
                <span className="text-slate-800 font-medium truncate pr-2">
                  <strong className="text-slate-900 mr-1 font-black">{it.quantidade}x</strong>
                  {it.nome}
                  {it.gelado ? ' ❄️' : ''}
                </span>
                <span className="font-mono font-bold text-slate-900 shrink-0">
                  {formatCurrency(it.subtotal)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* 3. BARRA INFERIOR COMPACTA INTEGRADA NO RODAPÉ (SEM OVERLAP E SEM ROLAGEM) */}
      <footer className="bg-white border-t border-slate-200 px-3 py-2 shrink-0 z-40 shadow-[0_-4px_12px_rgba(15,23,42,0.05)]">
        <div className="max-w-md mx-auto space-y-1.5">
          {!isEntregue && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[10px] text-slate-500 font-medium leading-tight">
                Chegou no local? Confirme abaixo:
              </span>
              <button
                type="button"
                onClick={handleChegueiAoEndereco}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer flex items-center gap-1 shrink-0 ${
                  chegouNoLocal
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
                <span>{chegouNoLocal ? 'No endereço' : 'Cheguei ao endereço'}</span>
              </button>
            </div>
          )}

          {isEntregue ? (
            <div className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Entrega Finalizada!</span>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-mono font-black bg-emerald-700/80 px-2 py-0.5 rounded-lg">
                <Clock className="w-3 h-3" />
                <span>Expira em {timerTexto}</span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConfirmarEntregaClick}
              className="w-full py-2.5 px-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-black text-xs flex items-center justify-between shadow-sm transition cursor-pointer active:scale-98"
            >
              <div className="flex items-center gap-2 text-left">
                <Bike className="w-4 h-4 text-emerald-200 shrink-0" />
                <div>
                  <span className="block leading-tight text-xs font-black">
                    Confirmar entrega
                  </span>
                  <span className="text-[10px] text-emerald-200 font-medium block">
                    Finalize apenas ao entregar o pedido.
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-emerald-200 shrink-0" />
            </button>
          )}
        </div>
      </footer>

      {/* 4. MODAL DE CONFIRMAÇÃO DE PIN PELO MOTOBOY */}
      {modalPinAberto && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-center border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center border border-emerald-200">
              <KeyRound className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-black text-slate-900">
                Confirmar Entrega #{pedido.numeroPedido}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Solicite o PIN de {pinTamanhoEsperado} dígitos ao cliente <strong>{pedido.cliente.nome}</strong>:
              </p>
            </div>

            <form onSubmit={handleFinalizarEntregaSubmit} className="space-y-3">
              <input
                type="text"
                autoFocus
                maxLength={6}
                value={pinDigitado}
                onChange={(e) => setPinDigitado(e.target.value.replace(/\D/g, '').slice(0, pinTamanhoEsperado))}
                placeholder={'0'.repeat(pinTamanhoEsperado)}
                className="w-44 text-center text-2xl font-mono font-black tracking-widest bg-slate-50 border-2 border-emerald-500 text-emerald-800 rounded-2xl p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />

              {erroPin && (
                <p className="text-xs text-rose-500 font-semibold">{erroPin}</p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalPinAberto(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={validandoPin || pinDigitado.length < pinTamanhoEsperado}
                  className="flex-1 py-2.5 bg-[#059669] hover:bg-[#047857] disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  {validandoPin ? 'Validando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
