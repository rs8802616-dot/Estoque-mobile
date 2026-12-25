import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  CheckCircle,
  ChefHat,
  Clock,
  Flame,
  LayoutGrid,
  List,
  Plus,
  PlusCircle,
  Printer,
  Search,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ComandaLocal,
  FoodMesaConfig,
  ItemComanda,
  ItemEstoque,
  PedidoDelivery,
  StatusPedidoDelivery,
} from '../../types';
import { correspondeBusca } from '../../utils/buscaUtils';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from '../FoodCatalogoAdminPanel';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

function calcularMinutosDecorridos(tsOuData?: number | string): number {
  if (!tsOuData) return 0;
  const ms = typeof tsOuData === 'number' ? tsOuData : new Date(tsOuData).getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 60000));
}

export interface FoodKdsMesasSectionProps {
  modo: 'mesas' | 'cozinha';
  qtdMesas: number;
  mesasConfig?: FoodMesaConfig[];
  estoque: ItemEstoque[];
  comandas: ComandaLocal[];
  pedidosDelivery: PedidoDelivery[];
  vendasDiaTotal?: number;
  ticketMedio?: number;
  mesasOcupadasCount?: number;
  onAbrirMesa: (numeroMesa: number, nomeCliente: string) => ComandaLocal;
  onAtualizarComanda: (comanda: ComandaLocal) => void;
  onTransferirMesa?: (comandaId: string, numeroMesaDestino: number) => void;
  onAbrirMontadorParaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAdicionarDiretoNaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAtualizarStatusDelivery: (id: string, novoStatus: StatusPedidoDelivery) => void;
  onImprimirComandaMesa?: (comanda: ComandaLocal) => void;
  onImprimirContaMesa?: (comanda: ComandaLocal) => void;
  onImprimirPedidoDelivery?: (pedido: PedidoDelivery) => void;
  onIrParaCaixa?: (comandaId?: string) => void;
}

export const FoodKdsMesasSection: React.FC<FoodKdsMesasSectionProps> = ({
  modo,
  qtdMesas,
  mesasConfig,
  estoque,
  comandas,
  pedidosDelivery,
  vendasDiaTotal = 0,
  ticketMedio = 0,
  mesasOcupadasCount,
  onAbrirMesa,
  onAtualizarComanda,
  onTransferirMesa,
  onAbrirMontadorParaMesa,
  onAdicionarDiretoNaMesa,
  onAtualizarStatusDelivery,
  onImprimirComandaMesa,
  onImprimirContaMesa,
  onImprimirPedidoDelivery,
  onIrParaCaixa,
}) => {
  const [filtroMesas, setFiltroMesas] = useState<'todas' | 'livre' | 'ocupada' | 'fechar'>('todas');
  const [buscaMesa, setBuscaMesa] = useState('');
  const [mesaSelecionadaNum, setMesaSelecionadaNum] = useState<number | null>(null);
  const [lancandoPedidoMesa, setLancandoPedidoMesa] = useState(false);
  const [buscaCardapioMesa, setBuscaCardapioMesa] = useState('');
  const [catCardapioMesa, setCatCardapioMesa] = useState('Todas');
  const [visaoCardapioMesa, setVisaoCardapioMesa] = useState<'cards' | 'lista'>('cards');
  const [filtroKds, setFiltroKds] = useState<'ativos' | 'novos' | 'preparo' | 'prontos'>('ativos');
  const [somKdsAtivo, setSomKdsAtivo] = useState<boolean>(() => {
    try {
      return localStorage.getItem('food_kds_som') !== '0';
    } catch {
      return true;
    }
  });

  // Modais internos (substituem window.prompt)
  const [mesaParaAbrir, setMesaParaAbrir] = useState<{ num: number; rotulo: string } | null>(null);
  const [nomeClienteAbrir, setNomeClienteAbrir] = useState('');
  const [mesaTransferirModal, setMesaTransferirModal] = useState(false);
  const [itemCancelarModal, setItemCancelarModal] = useState<{ comanda: ComandaLocal; item: ItemComanda } | null>(null);
  const [motivoCancelamentoItem, setMotivoCancelamentoItem] = useState('');

  const alternarSomKds = () => {
    setSomKdsAtivo((prev) => {
      const novo = !prev;
      try {
        localStorage.setItem('food_kds_som', novo ? '1' : '0');
      } catch {}
      return novo;
    });
  };

  const comandasAbertas = useMemo(
    () => comandas.filter((c) => c.status === 'aberta'),
    [comandas]
  );

  const mesasLista = useMemo(() => {
    const baseConfigs: FoodMesaConfig[] =
      Array.isArray(mesasConfig) && mesasConfig.length > 0
        ? [...mesasConfig].sort((a, b) => a.numero - b.numero)
        : Array.from({ length: Math.max(4, Math.min(40, qtdMesas || 12)) }, (_, idx) => ({
            numero: idx + 1,
            capacidade: 4,
            localizacao: 'Salão Principal',
          }));

    return baseConfigs.map((cfg) => {
      const num = cfg.numero;
      const rotulo = `Mesa ${String(num).padStart(2, '0')}`;
      const comandaAtiva = comandasAbertas.find(
        (c) =>
          (c.mesaOuReferencia || '').toLowerCase().includes(rotulo.toLowerCase()) ||
          String(c.mesaOuReferencia || '').trim() === String(num)
      );
      const statusMesa: 'livre' | 'ocupada' | 'fechar' = !comandaAtiva
        ? 'livre'
        : comandaAtiva.pedindoConta
        ? 'fechar'
        : 'ocupada';
      return {
        num,
        rotulo,
        capacidade: cfg.capacidade || 4,
        localizacao: cfg.localizacao || 'Salão Principal',
        comandaAtiva,
        statusMesa,
      };
    });
  }, [mesasConfig, qtdMesas, comandasAbertas]);

  const totalMesas = mesasLista.length;
  const ocupadasDerivado = mesasLista.filter((m) => m.statusMesa !== 'livre').length;
  const kpiMesasOcupadas = mesasOcupadasCount !== undefined ? mesasOcupadasCount : ocupadasDerivado;

  const mesasFiltradas = useMemo(() => {
    return mesasLista.filter((m) => {
      if (filtroMesas !== 'todas' && m.statusMesa !== filtroMesas) return false;
      if (buscaMesa.trim()) {
        const b = buscaMesa.toLowerCase();
        const matchRotulo = m.rotulo.toLowerCase().includes(b);
        const matchCli = (m.comandaAtiva?.nomeCliente || '').toLowerCase().includes(b);
        if (!matchRotulo && !matchCli) return false;
      }
      return true;
    });
  }, [mesasLista, filtroMesas, buscaMesa]);

  const produtosUnicos = useMemo(() => {
    const mapa = new Map<string, ItemEstoque>();
    estoque.forEach((p) => {
      if (p.ativoFood === false) return;
      const cod = String(p.codigo || '').trim();
      if (cod && !mapa.has(cod)) mapa.set(cod, p);
    });
    return Array.from(mapa.values());
  }, [estoque]);

  const categoriasCardapio = useMemo(() => {
    const cats = Array.from(
      new Set(produtosUnicos.map((p) => String(p.categoria || 'Geral').trim()).filter(Boolean))
    );
    return ['Todas', ...cats];
  }, [produtosUnicos]);

  const produtosFiltradosMesa = useMemo(() => {
    return produtosUnicos.filter((p) => {
      if (catCardapioMesa !== 'Todas' && String(p.categoria || 'Geral').trim() !== catCardapioMesa) {
        return false;
      }
      if (buscaCardapioMesa.trim()) {
        return correspondeBusca(buscaCardapioMesa, p.nome, p.codigo, p.categoria);
      }
      return true;
    });
  }, [produtosUnicos, catCardapioMesa, buscaCardapioMesa]);

  const produtoEhCustomizavel = (p: ItemEstoque) =>
    Boolean(
      p.isCustomizavel ||
        (Array.isArray(p.tamanhosFood) && p.tamanhosFood.length > 0) ||
        (Array.isArray(p.bordasFood) && p.bordasFood.length > 0) ||
        (Array.isArray(p.adicionaisFood) && p.adicionaisFood.length > 0)
    );

  // =========================================================
  // MODO 02: COZINHA / KDS AO VIVO (1:1 CozinhaView.tsx)
  // =========================================================
  if (modo === 'cozinha') {
    const pedidosDeliveryKdsAll = pedidosDelivery.filter(
      (p) => p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto'
    );
    const comandasKdsAll = comandasAbertas.filter(
      (c) => c.itens.length > 0 && c.statusCozinha !== 'entregue'
    );

    const countNovos =
      pedidosDeliveryKdsAll.filter((p) => p.status === 'pendente').length +
      comandasKdsAll.filter((c) => !c.statusCozinha || c.statusCozinha === 'novo').length;
    const countPreparo =
      pedidosDeliveryKdsAll.filter((p) => p.status === 'em_separacao').length +
      comandasKdsAll.filter((c) => c.statusCozinha === 'em_preparo').length;
    const countProntos =
      pedidosDeliveryKdsAll.filter((p) => p.status === 'pronto').length +
      comandasKdsAll.filter((c) => c.statusCozinha === 'pronto').length;
    const countAtivos = countNovos + countPreparo;

    const pedidosDeliveryFiltrados = pedidosDeliveryKdsAll.filter((p) => {
      if (filtroKds === 'ativos') return p.status === 'pendente' || p.status === 'em_separacao';
      if (filtroKds === 'novos') return p.status === 'pendente';
      if (filtroKds === 'preparo') return p.status === 'em_separacao';
      if (filtroKds === 'prontos') return p.status === 'pronto';
      return true;
    });

    const comandasFiltradas = comandasKdsAll.filter((c) => {
      const st = c.statusCozinha || 'novo';
      if (filtroKds === 'ativos') return st === 'novo' || st === 'em_preparo';
      if (filtroKds === 'novos') return st === 'novo';
      if (filtroKds === 'preparo') return st === 'em_preparo';
      if (filtroKds === 'prontos') return st === 'pronto';
      return true;
    });

    const totalExibidos = pedidosDeliveryFiltrados.length + comandasFiltradas.length;

    return (
      <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
        {/* Header edge-to-edge full-width */}
        <header className="sticky top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 shrink-0">
              <div className="p-2 bg-red-600 text-white rounded-xl shadow-xs flex items-center justify-center">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight m-0">
                    KDS — Painel da Cozinha
                  </h1>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 px-2.5 py-0.5 rounded-full uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Ao Vivo
                  </span>
                </div>
                <p className="text-xs text-stone-400 m-0 hidden sm:block">
                  Organizado por ordem de chegada • Atualização em tempo real
                </p>
              </div>
            </div>

            {/* Center KPIs */}
            <div className="hidden xl:flex items-center gap-6 px-4 py-1.5 rounded-xl bg-stone-950/70 border border-stone-800 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Vendas do Dia:</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(vendasDiaTotal)}</span>
              </div>
              <div className="w-px h-4 bg-stone-800" />
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Mesas Ocupadas:</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-white">
                  {kpiMesasOcupadas} / {totalMesas}
                </span>
              </div>
              <div className="w-px h-4 bg-stone-800" />
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Ticket Médio:</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(ticketMedio)}</span>
              </div>
            </div>

            {/* Right: Som + Sistema Online + Filter Tabs */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={alternarSomKds}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                  somKdsAtivo
                    ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/70'
                    : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-white'
                }`}
                title={somKdsAtivo ? 'Silenciar alertas sonoros da cozinha' : 'Ativar alertas sonoros da cozinha'}
              >
                {somKdsAtivo ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{somKdsAtivo ? 'Som' : 'Mudo'}</span>
              </button>

              <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Sistema Online</span>
              </span>

              <div className="flex bg-stone-800/90 p-1 rounded-xl border border-stone-700/70 overflow-x-auto text-xs font-semibold shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => setFiltroKds('ativos')}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap cursor-pointer ${
                    filtroKds === 'ativos'
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Fila Ativa ({countAtivos})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroKds('novos')}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    filtroKds === 'novos'
                      ? 'bg-amber-400 text-stone-950 shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <span>Novos</span>
                  <span className="bg-stone-900 text-white px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                    {countNovos}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroKds('preparo')}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    filtroKds === 'preparo'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <span>No Forno</span>
                  <span className="bg-stone-900 text-white px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                    {countPreparo}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroKds('prontos')}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                    filtroKds === 'prontos'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <span>Prontos</span>
                  <span className="bg-stone-900 text-white px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                    {countProntos}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main KDS Grid */}
        <div className="max-w-[1920px] mx-auto w-full p-4 sm:p-6 flex-1">
          {totalExibidos === 0 ? (
            <div className="py-24 text-center text-stone-500 space-y-2">
              <CheckCircle className="w-10 h-10 text-stone-400 mx-auto" />
              <p className="text-sm font-bold text-stone-800 m-0">Nenhum pedido nesta fila no momento.</p>
              <p className="text-xs text-stone-500 m-0">
                Novos pedidos de Delivery, Balcão ou Mesas aparecerão aqui instantaneamente.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {pedidosDeliveryFiltrados.map((ped) => {
                const ehNovo = ped.status === 'pendente';
                const ehPreparo = ped.status === 'em_separacao';
                const ehRetirada =
                  ped.tipo_pedido === 'retirada' ||
                  String(ped.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada') ||
                  (ped as any).tipoEntrega === 'retirada';
                const minutos = calcularMinutosDecorridos(ped.timestamp);
                const atrasado = minutos >= 15 && ped.status !== 'pronto';

                return (
                  <div
                    key={`kds_del_${ped.id}`}
                    className="bg-white rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between overflow-hidden transition-all hover:shadow-md"
                  >
                    <div
                      className={`p-3.5 flex items-start justify-between gap-2 border-b ${
                        ehNovo
                          ? 'bg-amber-50/90 text-amber-950 border-amber-200/70'
                          : ehPreparo
                          ? 'bg-orange-50/90 text-orange-950 border-orange-200/70'
                          : 'bg-emerald-50/90 text-emerald-950 border-emerald-200/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm tracking-tight text-stone-900">
                            Pedido #{ped.numeroPedido || ped.id.slice(-4)}
                          </span>
                          <span
                            className={`font-mono font-bold text-[10px] px-2 py-0.5 rounded-md uppercase text-white ${
                              ehRetirada ? 'bg-amber-600' : 'bg-red-600'
                            }`}
                          >
                            {ehRetirada ? '🛍️ RETIRADA (BUSCAR)' : '🛵 DELIVERY'}
                          </span>
                        </div>
                        <span className="text-xs text-stone-600 block mt-0.5 truncate">
                          Cliente: <strong className="text-stone-900">{ped.cliente?.nome || 'Cliente'}</strong>
                        </span>
                      </div>

                      <div className="text-right flex flex-col items-end shrink-0">
                        <span className="text-xs font-mono font-bold text-stone-700">
                          {ped.hora || '--:--'}
                        </span>
                        <div
                          className={`flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md mt-1 ${
                            atrasado
                              ? 'bg-red-600 text-white animate-pulse'
                              : minutos >= 10
                              ? 'bg-amber-200 text-amber-950 border border-amber-300'
                              : 'bg-stone-100 text-stone-700 border border-stone-200'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{minutos} min</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 overflow-y-auto max-h-72 bg-white">
                      {ped.itens.map((it, idx) => (
                        <div
                          key={`${ped.id}_it_${idx}`}
                          className="bg-stone-50/90 p-2.5 rounded-xl border border-stone-200/80"
                        >
                          <div className="flex items-baseline gap-2">
                            <span className="bg-red-600 text-white font-mono font-bold text-xs px-2 py-0.5 rounded-md shrink-0">
                              {it.quantidade}x
                            </span>
                            <span className="font-bold text-xs text-stone-900 uppercase tracking-tight">
                              {it.nome}
                            </span>
                          </div>
                        </div>
                      ))}

                      {ped.observacao && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-900 font-semibold text-xs">
                          Obs Pedido: {ped.observacao.toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-stone-50 border-t border-stone-200 flex items-center gap-2">
                      {onImprimirPedidoDelivery && (
                        <button
                          type="button"
                          onClick={() => onImprimirPedidoDelivery(ped)}
                          className="p-2.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 rounded-xl shadow-2xs transition cursor-pointer"
                          title="Imprimir comanda de produção"
                        >
                          <Printer className="w-4 h-4 text-amber-600" />
                        </button>
                      )}
                      {ehNovo ? (
                        <button
                          type="button"
                          onClick={() => onAtualizarStatusDelivery(ped.id, 'em_separacao')}
                          className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-300" />
                          <span>INICIAR PREPARO</span>
                        </button>
                      ) : ehPreparo ? (
                        <button
                          type="button"
                          onClick={() => onAtualizarStatusDelivery(ped.id, 'pronto')}
                          className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-white" />
                          <span>MARCAR COMO PRONTO</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onAtualizarStatusDelivery(ped.id, ehRetirada ? 'entregue' : 'saiu_para_entrega')
                          }
                          className="flex-1 py-2.5 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold text-center cursor-pointer transition shadow-xs"
                        >
                          {ehRetirada ? '✓ Entregue ao Cliente' : '✓ Saiu p/ Entrega'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {comandasFiltradas.map((cmd) => {
                const st = cmd.statusCozinha || 'novo';
                const minutos = calcularMinutosDecorridos(cmd.abertaEm);
                const atrasado = minutos >= 15 && st !== 'pronto';

                return (
                  <div
                    key={`kds_cmd_${cmd.id}`}
                    className="bg-white rounded-2xl border border-stone-200 shadow-xs flex flex-col justify-between overflow-hidden transition-all hover:shadow-md"
                  >
                    <div
                      className={`p-3.5 flex items-start justify-between gap-2 border-b ${
                        st === 'novo'
                          ? 'bg-amber-50/90 text-amber-950 border-amber-200/70'
                          : st === 'em_preparo'
                          ? 'bg-orange-50/90 text-orange-950 border-orange-200/70'
                          : 'bg-emerald-50/90 text-emerald-950 border-emerald-200/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm tracking-tight text-stone-900">
                            Comanda #{String(cmd.numeroComanda).padStart(4, '0')}
                          </span>
                          <span className="bg-stone-900 text-white font-mono font-bold text-[10px] px-2 py-0.5 rounded-md uppercase">
                            {cmd.mesaOuReferencia || 'SALÃO'}
                          </span>
                        </div>
                        <span className="text-xs text-stone-600 block mt-0.5 truncate">
                          Cliente: <strong className="text-stone-900">{cmd.nomeCliente}</strong>
                        </span>
                      </div>

                      <div className="text-right flex flex-col items-end shrink-0">
                        <span className="text-xs font-mono font-bold text-stone-700">
                          {new Date(cmd.abertaEm).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <div
                          className={`flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md mt-1 ${
                            atrasado
                              ? 'bg-red-600 text-white animate-pulse'
                              : minutos >= 10
                              ? 'bg-amber-200 text-amber-950 border border-amber-300'
                              : 'bg-stone-100 text-stone-700 border border-stone-200'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{minutos} min</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 overflow-y-auto max-h-72 bg-white">
                      {cmd.itens.map((it) => (
                        <div
                          key={it.id}
                          className="bg-stone-50/90 p-2.5 rounded-xl border border-stone-200/80"
                        >
                          <div className="flex items-baseline gap-2">
                            <span className="bg-red-600 text-white font-mono font-bold text-xs px-2 py-0.5 rounded-md shrink-0">
                              {it.quantidade}x
                            </span>
                            <span className="font-bold text-xs text-stone-900 uppercase tracking-tight">
                              {it.nome}
                            </span>
                          </div>
                          {it.detalheCustomizacao && (
                            <p className="text-[10.5px] text-stone-600 m-0 mt-1 pl-9">
                              {it.detalheCustomizacao}
                            </p>
                          )}
                        </div>
                      ))}

                      {cmd.observacaoCozinha && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-900 font-semibold text-xs">
                          Obs Pedido: {cmd.observacaoCozinha.toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-stone-50 border-t border-stone-200 flex items-center gap-2">
                      {onImprimirComandaMesa && (
                        <button
                          type="button"
                          onClick={() => onImprimirComandaMesa(cmd)}
                          className="p-2.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 rounded-xl shadow-2xs transition cursor-pointer"
                          title="Imprimir comanda de produção"
                        >
                          <Printer className="w-4 h-4 text-amber-600" />
                        </button>
                      )}
                      {st === 'novo' ? (
                        <button
                          type="button"
                          onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'em_preparo' })}
                          className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-300" />
                          <span>INICIAR PREPARO</span>
                        </button>
                      ) : st === 'em_preparo' ? (
                        <button
                          type="button"
                          onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'pronto' })}
                          className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-white" />
                          <span>MARCAR COMO PRONTO</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'entregue' })}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold text-center cursor-pointer transition shadow-xs"
                        >
                          ✓ Entregue ao Garçom
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // MODO 01: MESAS & COMANDAS (1:1 MesasGrid.tsx)
  // =========================================================
  const mesaAtivaObj = mesaSelecionadaNum
    ? mesasLista.find((m) => m.num === mesaSelecionadaNum) || null
    : null;

  // Tela de lançamento de pedido dentro da Mesa
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva && lancandoPedidoMesa) {
    const cmd = mesaAtivaObj.comandaAtiva;
    return (
      <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
        <header className="sticky top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLancandoPedidoMesa(false)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                title="Voltar para a comanda"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-red-600 text-white text-xs font-black uppercase">
                  {mesaAtivaObj.rotulo}
                </span>
                <span className="text-xs font-mono font-bold text-amber-300">
                  #{String(cmd.numeroComanda).padStart(4, '0')}
                </span>
                <span className="text-xs text-stone-400 hidden sm:inline">• {cmd.nomeCliente}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisaoCardapioMesa('lista')}
                className={`p-2 rounded-lg cursor-pointer ${
                  visaoCardapioMesa === 'lista' ? 'bg-amber-500 text-stone-950' : 'bg-white/10 text-white'
                }`}
                title="Modo Lista"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setVisaoCardapioMesa('cards')}
                className={`p-2 rounded-lg cursor-pointer ${
                  visaoCardapioMesa === 'cards' ? 'bg-amber-500 text-stone-950' : 'bg-white/10 text-white'
                }`}
                title="Modo Cards"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-[1920px] mx-auto w-full p-4 sm:p-6 space-y-4 flex-1">
          <div className="bg-stone-900 rounded-2xl p-3.5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={buscaCardapioMesa}
                onChange={(e) => setBuscaCardapioMesa(e.target.value)}
                placeholder="Buscar por nome ou código..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white placeholder:text-stone-400 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {categoriasCardapio.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatCardapioMesa(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                    catCardapioMesa === cat
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {visaoCardapioMesa === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {produtosFiltradosMesa.map((p) => {
                const custom = produtoEhCustomizavel(p);
                const promo = isPromocaoFoodAtiva(p);
                const precoEfetivo = obterPrecoEfetivoFood(p);
                return (
                  <div
                    key={p.codigo}
                    className="bg-white rounded-2xl border border-stone-200 p-3.5 flex items-center gap-3.5 shadow-2xs hover:shadow-md transition"
                  >
                    <div className="w-24 h-24 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                      {p.foto ? (
                        <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl">🍕</span>
                      )}
                      {promo && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase">
                          Promoção
                        </span>
                      )}
                      {custom && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                          {p.tipoFood === 'pizza' ? 'PIZZA' : p.tipoFood === 'acai' ? 'AÇAÍ' : 'MONTAR'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-black text-stone-900 truncate">{p.nome}</span>
                          <span className="text-[10px] font-mono text-stone-400 shrink-0">{p.codigo}</span>
                        </div>
                        {(p.descricaoFood || p.descricao) && (
                          <p className="text-xs text-stone-500 line-clamp-2 m-0 mt-0.5">
                            {p.descricaoFood || p.descricao}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-base font-black text-amber-600 font-mono leading-none">
                              {formatarBRL(precoEfetivo)}
                            </span>
                            {promo && (
                              <span className="text-[10px] line-through text-stone-400 font-mono">
                                {formatarBRL(Number(p.preco_venda || 0))}
                              </span>
                            )}
                          </div>
                          {custom && (
                            <span className="text-[9px] font-bold text-stone-400 uppercase">A partir de</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            custom ? onAbrirMontadorParaMesa(p, cmd) : onAdicionarDiretoNaMesa(p, cmd)
                          }
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                        >
                          {custom ? 'Montar' : '+'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {produtosFiltradosMesa.map((p) => {
                const custom = produtoEhCustomizavel(p);
                const promo = isPromocaoFoodAtiva(p);
                const precoEfetivo = obterPrecoEfetivoFood(p);
                return (
                  <div
                    key={p.codigo}
                    className="bg-white rounded-xl border border-stone-200 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-stone-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {p.foto ? (
                          <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                        ) : (
                          <span>🍕</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-stone-900 truncate">{p.nome}</span>
                          {promo && (
                            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase">
                              Promo
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-stone-400">#{p.codigo}</span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xs font-black text-amber-600 font-mono">
                            {formatarBRL(precoEfetivo)}
                          </span>
                          {promo && (
                            <span className="text-[10px] line-through text-stone-400 font-mono">
                              {formatarBRL(Number(p.preco_venda || 0))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        custom ? onAbrirMontadorParaMesa(p, cmd) : onAdicionarDiretoNaMesa(p, cmd)
                      }
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                    >
                      {custom ? 'Montar' : '+'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Tela de Detalhe da Mesa Ocupada
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva) {
    const cmd = mesaAtivaObj.comandaAtiva;
    return (
      <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
        <header className="sticky top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMesaSelecionadaNum(null)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar / Mesas</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-red-600 text-white text-xs font-black uppercase">
                {mesaAtivaObj.rotulo}
              </span>
              <span className="text-xs font-mono font-bold text-amber-300">
                #{String(cmd.numeroComanda).padStart(4, '0')}
              </span>
            </div>
            {(onImprimirContaMesa || onImprimirComandaMesa) ? (
              <button
                type="button"
                onClick={() =>
                  onImprimirContaMesa ? onImprimirContaMesa(cmd) : onImprimirComandaMesa?.(cmd)
                }
                className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
                title="Imprimir pré-conta da mesa"
              >
                <Printer className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8" />
            )}
          </div>
        </header>

        <div className="max-w-[1920px] mx-auto w-full p-4 sm:p-6 space-y-4 flex-1">
          {cmd.statusCozinha === 'pronto' && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div className="text-xs sm:text-sm font-black flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span>🔔 Aviso da Cozinha! Pedido PRONTO para servir na mesa!</span>
              </div>
              <button
                type="button"
                onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'entregue' })}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                ✓ Marcar como Servido
              </button>
            </div>
          )}

          {cmd.pedindoConta && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 text-xs sm:text-sm font-black flex items-center gap-2 shadow-xs">
              <span>🕒 Conta já solicitada ao Caixa!</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-black uppercase">
                  MESA OCUPADA
                </span>
                <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 text-[10px] font-bold">
                  {mesaAtivaObj.localizacao} • {mesaAtivaObj.capacidade} lug.
                </span>
                <span className="text-xs text-stone-500">
                  Aberta às{' '}
                  {new Date(cmd.abertaEm).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="text-sm text-stone-700 mt-1.5">
                Cliente / Responsável: <strong>{cmd.nomeCliente}</strong>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase text-stone-400">Total Consumido</div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-stone-900">
                {formatarBRL(Number(cmd.valorTotal || 0))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setLancandoPedidoMesa(true)}
              className="py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>+ Novo Pedido</span>
            </button>
            <button
              type="button"
              onClick={() => setMesaTransferirModal(true)}
              disabled={!onTransferirMesa}
              className="py-3.5 px-4 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transferir Mesa</span>
            </button>
            <button
              type="button"
              onClick={() => onIrParaCaixa?.(cmd.id)}
              className="py-3.5 px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs sm:text-sm font-bold cursor-pointer"
            >
              💲 Ver Conta / Caixa
            </button>
            <button
              type="button"
              onClick={() => onAtualizarComanda({ ...cmd, pedindoConta: !cmd.pedindoConta })}
              className={`py-3.5 px-4 rounded-xl text-xs sm:text-sm font-black cursor-pointer ${
                cmd.pedindoConta
                  ? 'bg-amber-100 border border-amber-400 text-amber-900'
                  : 'bg-amber-500 hover:bg-amber-600 text-stone-950'
              }`}
            >
              {cmd.pedindoConta ? '✓ Conta Solicitada' : '🕒 Pedir Conta'}
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h4 className="text-xs font-black uppercase text-stone-500 m-0">
              Itens Lançados na Comanda ({cmd.itens.length})
            </h4>
            {cmd.itens.length === 0 ? (
              <p className="text-xs text-stone-500 py-8 text-center m-0">
                Nenhum item lançado ainda. Clique em <strong>+ Novo Pedido</strong> para lançar pizzas, lanches, açaí ou bebidas.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {cmd.itens.map((it) => (
                  <div key={it.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <span className="font-bold text-stone-900">
                        {it.quantidade}x {it.nome}
                      </span>
                      <span className="text-[11px] text-stone-400 ml-2">{it.adicionadoEm}</span>
                      {it.detalheCustomizacao && (
                        <p className="text-xs text-stone-500 m-0 mt-0.5">{it.detalheCustomizacao}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-black text-stone-800">
                        {formatarBRL(it.subtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMotivoCancelamentoItem('');
                          setItemCancelarModal({ comanda: cmd, item: it });
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                        title="Cancelar este item"
                      >
                        ✕ Cancelar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Transferir Mesa */}
        {mesaTransferirModal && onTransferirMesa && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMesaTransferirModal(false);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-stone-200 text-stone-900">
              <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-sky-400" />
                  <h3 className="font-bold text-sm m-0">
                    Transferir {mesaAtivaObj.rotulo} p/ Mesa Livre
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMesaTransferirModal(false)}
                  className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
                {mesasLista.filter((x) => x.statusMesa === 'livre' && x.num !== mesaAtivaObj.num).length === 0 ? (
                  <p className="text-xs text-stone-500 text-center py-6 m-0">
                    Nenhuma mesa livre disponível para transferência no momento.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {mesasLista
                      .filter((x) => x.statusMesa === 'livre' && x.num !== mesaAtivaObj.num)
                      .map((dest) => (
                        <button
                          key={dest.num}
                          type="button"
                          onClick={() => {
                            onTransferirMesa(cmd.id, dest.num);
                            setMesaTransferirModal(false);
                            setMesaSelecionadaNum(dest.num);
                          }}
                          className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left cursor-pointer transition"
                        >
                          <div className="text-sm font-black font-mono text-emerald-950">
                            {dest.rotulo}
                          </div>
                          <div className="text-[10px] text-emerald-800 truncate">
                            {dest.localizacao} • {dest.capacidade} lug.
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Cancelar Item */}
        {itemCancelarModal && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setItemCancelarModal(null);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-stone-200 text-stone-900">
              <div className="px-5 py-4 bg-rose-700 text-white flex items-center justify-between">
                <h3 className="font-bold text-sm m-0">Cancelar Item da Comanda</h3>
                <button
                  type="button"
                  onClick={() => setItemCancelarModal(null)}
                  className="p-1 rounded-md text-rose-100 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const { comanda: alvoCmd, item: alvoItem } = itemCancelarModal;
                  const novosItens = alvoCmd.itens.filter((x) => x.id !== alvoItem.id);
                  const subtotal = novosItens.reduce((acc, x) => acc + Number(x.subtotal || 0), 0);
                  const desconto = Math.min(subtotal, Math.max(0, Number(alvoCmd.desconto || 0)));
                  const motivoLimpo = motivoCancelamentoItem.trim();
                  const notaCancel = `[Cancelado: ${alvoItem.quantidade}x ${alvoItem.nome}${motivoLimpo ? ` — ${motivoLimpo}` : ''}]`;
                  const novaObs = alvoCmd.observacaoCozinha
                    ? `${alvoCmd.observacaoCozinha} | ${notaCancel}`
                    : notaCancel;
                  onAtualizarComanda({
                    ...alvoCmd,
                    itens: novosItens,
                    desconto: desconto > 0 ? Number(desconto.toFixed(2)) : undefined,
                    valorTotal: Number((subtotal - desconto).toFixed(2)),
                    observacaoCozinha: novaObs,
                  });
                  setItemCancelarModal(null);
                  setMotivoCancelamentoItem('');
                }}
                className="p-5 space-y-4"
              >
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                  <div className="font-bold text-rose-950">
                    {itemCancelarModal.item.quantidade}x {itemCancelarModal.item.nome}
                  </div>
                  <div className="font-mono text-rose-700 mt-0.5">
                    {formatarBRL(itemCancelarModal.item.subtotal)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1.5">
                    Motivo do cancelamento (opcional):
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={motivoCancelamentoItem}
                    onChange={(e) => setMotivoCancelamentoItem(e.target.value)}
                    placeholder="Ex: Cliente desistiu, erro de lançamento..."
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-hidden focus:border-rose-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setItemCancelarModal(null)}
                    className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                  >
                    Confirmar Cancelamento
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Grid de Mesas (1:1 MesasGrid.tsx)
  const qtdLivres = mesasLista.filter((m) => m.statusMesa === 'livre').length;
  const qtdOcupadas = mesasLista.filter((m) => m.statusMesa === 'ocupada').length;
  const qtdFechar = mesasLista.filter((m) => m.statusMesa === 'fechar').length;

  return (
    <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
      {/* Header edge-to-edge full-width */}
      <header className="sticky top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
        <div className="max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-600 text-white rounded-xl shadow-xs flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight m-0">
                Gestão do Salão — Mapa de Mesas
              </h1>
              <p className="text-xs text-stone-400 m-0">
                Salão Principal • Monitoramento em tempo real
              </p>
            </div>
          </div>

          <div className="hidden xl:flex items-center gap-6 px-4 py-1.5 rounded-xl bg-stone-950/70 border border-stone-800">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Vendas do Dia:</span>
              <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(vendasDiaTotal)}</span>
            </div>
            <div className="w-px h-4 bg-stone-800" />
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Mesas Ocupadas:</span>
              <span className="text-xs sm:text-sm font-mono font-bold text-white">
                {kpiMesasOcupadas} / {totalMesas}
              </span>
            </div>
            <div className="w-px h-4 bg-stone-800" />
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Ticket Médio:</span>
              <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(ticketMedio)}</span>
            </div>
          </div>

          <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Sistema Online</span>
          </span>
        </div>
      </header>

      <div className="max-w-[1920px] mx-auto w-full p-4 sm:p-6 space-y-4 flex-1">
        {/* Refined Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 border border-stone-200 rounded-xl shadow-xs">
          <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFiltroMesas('todas')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer ${
                filtroMesas === 'todas'
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200/70'
              }`}
            >
              Todas ({totalMesas})
            </button>
            <button
              type="button"
              onClick={() => setFiltroMesas('livre')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filtroMesas === 'livre'
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>Livre ({qtdLivres})</span>
            </button>
            <button
              type="button"
              onClick={() => setFiltroMesas('ocupada')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filtroMesas === 'ocupada'
                  ? 'bg-red-700 text-white border-red-800 shadow-xs'
                  : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
              <span>Ocupada ({qtdOcupadas})</span>
            </button>
            <button
              type="button"
              onClick={() => setFiltroMesas('fechar')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                filtroMesas === 'fechar'
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <span>Fechar ({qtdFechar})</span>
            </button>
          </div>

          <div className="relative min-w-[200px] sm:min-w-[260px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={buscaMesa}
              onChange={(e) => setBuscaMesa(e.target.value)}
              placeholder="Buscar mesa ou cliente..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:bg-white focus:border-red-500 text-stone-900"
            />
          </div>
        </div>

        {/* Visual Table Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {mesasFiltradas.map((m) => {
            const ocupada = m.statusMesa === 'ocupada';
            const fechar = m.statusMesa === 'fechar';
            const livre = m.statusMesa === 'livre';
            return (
              <button
                key={m.num}
                type="button"
                onClick={() => {
                  if (m.comandaAtiva) {
                    setMesaSelecionadaNum(m.num);
                    setLancandoPedidoMesa(false);
                  } else {
                    setNomeClienteAbrir('');
                    setMesaParaAbrir({ num: m.num, rotulo: m.rotulo });
                  }
                }}
                className={`relative rounded-xl border p-3.5 text-left transition-all duration-150 flex flex-col justify-between min-h-[195px] h-full group cursor-pointer shadow-xs hover:shadow-md ${
                  livre
                    ? 'bg-white border-stone-200/90 hover:border-emerald-500 hover:bg-emerald-50/20'
                    : ocupada
                    ? 'bg-stone-900 border-stone-800 text-white hover:border-red-500'
                    : 'bg-amber-50/90 border-2 border-amber-400 text-stone-900 hover:bg-amber-100/70'
                }`}
              >
                <div className="flex items-start justify-between w-full shrink-0">
                  <div>
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider block ${
                        ocupada ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      MESA
                    </span>
                    <span
                      className={`text-2xl font-black font-mono tracking-tight leading-none ${
                        ocupada ? 'text-white' : 'text-stone-900'
                      }`}
                    >
                      {String(m.num).padStart(2, '0')}
                    </span>
                  </div>
                  <div
                    className={`flex items-center gap-1 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md border ${
                      ocupada
                        ? 'border-stone-700 bg-stone-800 text-stone-300'
                        : 'border-stone-200 bg-stone-100 text-stone-600'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>{m.capacidade}</span>
                  </div>
                </div>

                <div className="w-full my-auto py-1 flex-1 flex flex-col justify-center">
                  {livre && (
                    <div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold rounded-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> LIVRE
                      </span>
                      <p className="text-[11px] text-stone-500 font-medium mt-1.5 mb-0 truncate">
                        {m.localizacao}
                      </p>
                    </div>
                  )}

                  {ocupada && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-600 border border-red-500 text-white text-[10px] font-bold rounded-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" /> OCUPADA
                        </span>
                        {m.comandaAtiva?.statusCozinha === 'pronto' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 bg-emerald-500 text-white text-[9px] font-black rounded-md animate-pulse">
                            PRONTO!
                          </span>
                        )}
                      </div>
                      {m.comandaAtiva && (
                        <>
                          <p className="text-[11px] text-stone-300 font-medium truncate mt-1 mb-0">
                            {m.comandaAtiva.nomeCliente}
                          </p>
                          <p className="text-[10px] font-mono text-amber-300 font-semibold tracking-wider m-0">
                            #{String(m.comandaAtiva.numeroComanda).padStart(4, '0')}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  {fechar && (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500 border border-amber-600 text-white text-[10px] font-bold rounded-md animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" /> FECHAR
                      </span>
                      {m.comandaAtiva && (
                        <p className="text-[11px] text-stone-800 font-bold truncate mt-1 mb-0">
                          {m.comandaAtiva.nomeCliente}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div
                  className={`w-full pt-2 mt-auto shrink-0 border-t flex items-center justify-between ${
                    ocupada ? 'border-stone-800' : 'border-stone-200'
                  }`}
                >
                  {livre ? (
                    <span className="text-xs font-bold tracking-tight text-emerald-700 flex items-center gap-1 group-hover:underline">
                      <PlusCircle className="w-3.5 h-3.5" />
                      Abrir Comanda
                    </span>
                  ) : (
                    <>
                      <span
                        className={`text-[10px] font-medium ${
                          ocupada ? 'text-stone-400' : 'text-stone-500'
                        }`}
                      >
                        Total:
                      </span>
                      <span
                        className={`text-sm font-mono font-black tracking-tight ${
                          ocupada ? 'text-amber-400' : 'text-amber-700'
                        }`}
                      >
                        {formatarBRL(Number(m.comandaAtiva?.valorTotal || 0))}
                      </span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal Abertura de Comanda */}
      {mesaParaAbrir && (
        <div
          className="fixed inset-0 z-[100060] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMesaParaAbrir(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-stone-200 text-stone-900">
            <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-red-400 font-bold">01</span>
                <h3 className="font-bold text-sm tracking-wide m-0">
                  Abertura de Comanda — {mesaParaAbrir.rotulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMesaParaAbrir(null)}
                className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nomeFinal = nomeClienteAbrir.trim() || `Cliente ${mesaParaAbrir.rotulo}`;
                onAbrirMesa(mesaParaAbrir.num, nomeFinal);
                const num = mesaParaAbrir.num;
                setMesaParaAbrir(null);
                setNomeClienteAbrir('');
                setMesaSelecionadaNum(num);
                setLancandoPedidoMesa(true);
              }}
              className="p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Nome do Cliente (opcional):
                </label>
                <input
                  type="text"
                  autoFocus
                  value={nomeClienteAbrir}
                  onChange={(e) => setNomeClienteAbrir(e.target.value)}
                  placeholder={`Ex: João ou Cliente ${mesaParaAbrir.rotulo}`}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-hidden focus:border-red-500 focus:bg-white"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMesaParaAbrir(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer shadow-xs"
                >
                  Abrir Mesa &amp; Lançar Pedido
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
