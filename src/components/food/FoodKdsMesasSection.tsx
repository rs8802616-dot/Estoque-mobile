import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Bookmark,
  Check,
  CheckCircle,
  ChefHat,
  Clock,
  Edit2,
  Flame,
  LayoutGrid,
  List,
  Minus,
  Plus,
  PlusCircle,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CancelamentoAuditFood,
  ChamadoGarcomMesa,
  ComandaLocal,
  FoodMesaConfig,
  ItemComanda,
  ItemEstoque,
  PedidoDelivery,
  StatusPedidoDelivery,
} from '../../types';
import { correspondeBusca } from '../../utils/buscaUtils';
import { playAddPop, playKitchenBell } from '../../utils/foodAudio';
import {
  QUICK_OBS_BEBIDA,
  QUICK_OBS_COZINHA,
  comandaTemItensParaCozinha,
  ehProdutoBebidaFood,
  itemComandaVaiParaCozinha,
  produtoVaiParaCozinha,
} from '../../utils/foodCozinhaUtils';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from '../FoodCatalogoAdminPanel';

const MOTIVOS_CANCELAMENTO = [
  'Cliente desistiu',
  'Pedido lançado errado',
  'Produto indisponível na cozinha',
  'Erro de digitação do garçom',
  'Demora excessiva no preparo',
  'Outro motivo',
];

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
  onCancelarComanda?: (comandaId: string) => void;
  onTransferirMesa?: (comandaId: string, numeroMesaDestino: number) => void;
  mesaFocoExterna?: { num: number; seq: number } | null;
  onAbrirMontadorParaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAdicionarDiretoNaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAtualizarStatusDelivery: (id: string, novoStatus: StatusPedidoDelivery) => void;
  onImprimirComandaMesa?: (comanda: ComandaLocal) => void;
  onImprimirContaMesa?: (comanda: ComandaLocal) => void;
  onImprimirPedidoDelivery?: (pedido: PedidoDelivery) => void;
  onIrParaCaixa?: (comandaId?: string) => void;
  nomeOperador?: string;
  podeCancelarItem?: boolean;
  podeIrParaCaixa?: boolean;
  podeImprimir?: boolean;
  onRegistrarCancelamentoAudit?: (audit: CancelamentoAuditFood) => void;
  onAlternarReservaMesa?: (numeroMesa: number, reservada: boolean, nomeReserva?: string) => void;
  chamadosGarcom?: ChamadoGarcomMesa[];
  onAtenderChamadoGarcom?: (chamadoId: string) => void;
  onEnviarLoteParaMesa?: (
    comanda: ComandaLocal,
    itensLote: { produto: ItemEstoque; quantidade: number; precoUnitario: number }[],
    obsGeral: string
  ) => void;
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
  onCancelarComanda,
  onTransferirMesa,
  mesaFocoExterna,
  onAbrirMontadorParaMesa,
  onAdicionarDiretoNaMesa,
  onAtualizarStatusDelivery,
  onImprimirComandaMesa,
  onImprimirContaMesa,
  onImprimirPedidoDelivery,
  onIrParaCaixa,
  nomeOperador = 'Atendente',
  podeCancelarItem = true,
  podeIrParaCaixa = true,
  podeImprimir = true,
  onRegistrarCancelamentoAudit,
  onAlternarReservaMesa,
  chamadosGarcom = [],
  onAtenderChamadoGarcom,
  onEnviarLoteParaMesa,
}) => {
  const [filtroMesas, setFiltroMesas] = useState<'todas' | 'livre' | 'ocupada' | 'fechar' | 'reservada'>('todas');
  const [filtroArea, setFiltroArea] = useState<string>('todas');
  const [viewModeMesas, setViewModeMesas] = useState<'detalhado' | 'compacto'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'compacto' : 'detalhado'
  );
  const [colsDensity, setColsDensity] = useState<'auto' | '3' | '4'>('auto');
  const [buscaMesa, setBuscaMesa] = useState('');
  const [mesaSelecionadaNum, setMesaSelecionadaNum] = useState<number | null>(null);
  const [lancandoPedidoMesa, setLancandoPedidoMesa] = useState(false);
  const [buscaCardapioMesa, setBuscaCardapioMesa] = useState('');
  const [catCardapioMesa, setCatCardapioMesa] = useState('Todas');
  const [visaoCardapioMesa, setVisaoCardapioMesa] = useState<'cards' | 'lista'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'lista' : 'cards'
  );
  const [filtroKds, setFiltroKds] = useState<'ativos' | 'novos' | 'preparo' | 'prontos'>('ativos');
  const [kdsTick, setKdsTick] = useState(0);
  const prevKdsNovosRef = useRef<number | null>(null);

  // Carrinho do garçom (revisão em lote antes de enviar para cozinha / mesa)
  const [carrinhoGarcom, setCarrinhoGarcom] = useState<
    { produto: ItemEstoque; quantidade: number; precoUnitario: number; observacao?: string }[]
  >([]);
  const [carrinhoModalAberto, setCarrinhoModalAberto] = useState(false);
  const [obsGeralCarrinho, setObsGeralCarrinho] = useState('');
  const [itemObsAbertaCodigo, setItemObsAbertaCodigo] = useState<string | null>(null);
  const [toastGarcom, setToastGarcom] = useState<string | null>(null);

  // Edição do nome do cliente e de item individual na comanda
  const [editandoNomeClienteMesa, setEditandoNomeClienteMesa] = useState(false);
  const [nomeClienteMesaDraft, setNomeClienteMesaDraft] = useState('');
  const [itemEditarModal, setItemEditarModal] = useState<{ comanda: ComandaLocal; item: ItemComanda } | null>(null);
  const [editItemQtd, setEditItemQtd] = useState(1);
  const [editItemObs, setEditItemObs] = useState('');
  const [editItemDetalhe, setEditItemDetalhe] = useState('');

  // Transferência com confirmação visual
  const [mesaDestinoConfirmar, setMesaDestinoConfirmar] = useState<{
    num: number;
    rotulo: string;
    localizacao: string;
    capacidade: number;
  } | null>(null);

  const [somKdsAtivo, setSomKdsAtivo] = useState<boolean>(() => {
    try {
      return localStorage.getItem('food_kds_som') !== '0';
    } catch {
      return true;
    }
  });

  // Modais internos (substituem window.prompt)
  const [mesaParaAbrir, setMesaParaAbrir] = useState<{
    num: number;
    rotulo: string;
    reservada?: boolean;
    reservaNome?: string;
    capacidade?: number;
    localizacao?: string;
  } | null>(null);
  const [nomeClienteAbrir, setNomeClienteAbrir] = useState('');
  const [mesaTransferirModal, setMesaTransferirModal] = useState(false);
  const [itemCancelarModal, setItemCancelarModal] = useState<{ comanda: ComandaLocal; item: ItemComanda } | null>(null);
  const [motivoPresetCancel, setMotivoPresetCancel] = useState<string>(MOTIVOS_CANCELAMENTO[0]);
  const [motivoCancelamentoItem, setMotivoCancelamentoItem] = useState('');
  const [mesaCancelarModal, setMesaCancelarModal] = useState(false);
  const [motivoCancelMesaPreset, setMotivoCancelMesaPreset] = useState<string>(MOTIVOS_CANCELAMENTO[0]);
  const [motivoCancelMesaTexto, setMotivoCancelMesaTexto] = useState('');

  const limparCarrinhoGarcom = () => {
    setCarrinhoGarcom([]);
    setObsGeralCarrinho('');
    setItemObsAbertaCodigo(null);
    setCarrinhoModalAberto(false);
  };

  useEffect(() => {
    if (!mesaFocoExterna) return;
    setMesaSelecionadaNum(mesaFocoExterna.num);
    setLancandoPedidoMesa(false);
    limparCarrinhoGarcom();
  }, [mesaFocoExterna?.seq, mesaFocoExterna?.num]);

  useEffect(() => {
    if (modo !== 'cozinha') return;
    const id = setInterval(() => setKdsTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, [modo]);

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
    const baseConfigs: FoodMesaConfig[] = Array.isArray(mesasConfig)
      ? [...mesasConfig].sort((a, b) => a.numero - b.numero)
      : Array.from({ length: Math.max(4, Math.min(40, qtdMesas || 12)) }, (_, idx) => ({
            numero: idx + 1,
            capacidade: 4,
            localizacao: 'Salão Principal',
          }));

    return baseConfigs.map((cfg) => {
      const num = cfg.numero;
      const rotulo = `Mesa ${String(num).padStart(2, '0')}`;
      const comandaAtiva = comandasAbertas.find((c) => {
        const ref = String(c.mesaOuReferencia || '').trim();
        const matchNum = ref.match(/(?:^|\D)0*(\d+)(?:\D|$)/);
        return matchNum ? Number(matchNum[1]) === num : false;
      });
      const statusMesa: 'livre' | 'ocupada' | 'fechar' | 'reservada' = comandaAtiva
        ? comandaAtiva.pedindoConta
          ? 'fechar'
          : 'ocupada'
        : cfg.reservada
        ? 'reservada'
        : 'livre';
      return {
        num,
        rotulo,
        capacidade: cfg.capacidade || 4,
        localizacao: cfg.localizacao || 'Salão Principal',
        reservada: Boolean(cfg.reservada && !comandaAtiva),
        reservaNome: cfg.reservaNome || '',
        reservaHorario: cfg.reservaHorario || '',
        comandaAtiva,
        statusMesa,
      };
    });
  }, [mesasConfig, qtdMesas, comandasAbertas]);

  const areasDisponiveis = useMemo(() => {
    const set = new Set(mesasLista.map((m) => m.localizacao).filter(Boolean));
    return ['todas', ...Array.from(set)];
  }, [mesasLista]);

  const totalMesas = mesasLista.length;
  const ocupadasDerivado = mesasLista.filter(
    (m) => m.statusMesa === 'ocupada' || m.statusMesa === 'fechar'
  ).length;
  const kpiMesasOcupadas = mesasOcupadasCount !== undefined ? mesasOcupadasCount : ocupadasDerivado;

  const mesasFiltradas = useMemo(() => {
    return mesasLista.filter((m) => {
      if (filtroMesas !== 'todas' && m.statusMesa !== filtroMesas) return false;
      if (filtroArea !== 'todas' && m.localizacao !== filtroArea) return false;
      if (buscaMesa.trim()) {
        const b = buscaMesa.toLowerCase();
        const matchRotulo = m.rotulo.toLowerCase().includes(b);
        const matchCli = (m.comandaAtiva?.nomeCliente || '').toLowerCase().includes(b);
        const matchGarcom = (m.comandaAtiva?.garcomNome || m.comandaAtiva?.operadorAbertura || '').toLowerCase().includes(b);
        const matchReserva = (m.reservaNome || '').toLowerCase().includes(b);
        if (!matchRotulo && !matchCli && !matchGarcom && !matchReserva) return false;
      }
      return true;
    });
  }, [mesasLista, filtroMesas, filtroArea, buscaMesa]);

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
        (Array.isArray(p.adicionaisFood) && p.adicionaisFood.length > 0) ||
        (Array.isArray(p.gruposAdicionaisFood) && p.gruposAdicionaisFood.length > 0) ||
        (Array.isArray(p.saboresFood) && p.saboresFood.length > 0) ||
        (Array.isArray(p.massasFood) && p.massasFood.length > 0)
    );

  const atualizarStatusComandaKds = (
    cmd: ComandaLocal,
    novoStatus: 'em_preparo' | 'pronto' | 'entregue'
  ) => {
    const itensAtualizados = (cmd.itens || []).map((it) =>
      !it.cancelado && itemComandaVaiParaCozinha(it, estoque)
        ? { ...it, statusCozinhaItem: novoStatus }
        : it
    );
    onAtualizarComanda({
      ...cmd,
      statusCozinha: novoStatus,
      itens: itensAtualizados,
    });
  };

  const countNovosKdsMemo = useMemo(() => {
    const pedidosNovos = pedidosDelivery.filter((p) => p.status === 'pendente').length;
    const comandasNovas = comandasAbertas.filter(
      (c) =>
        comandaTemItensParaCozinha(c, estoque) &&
        c.statusCozinha !== 'entregue' &&
        (!c.statusCozinha || c.statusCozinha === 'novo')
    ).length;
    return pedidosNovos + comandasNovas;
  }, [pedidosDelivery, comandasAbertas, estoque]);

  useEffect(() => {
    if (modo !== 'cozinha') {
      prevKdsNovosRef.current = null;
      return;
    }
    if (prevKdsNovosRef.current !== null && countNovosKdsMemo > prevKdsNovosRef.current && somKdsAtivo) {
      playKitchenBell();
    }
    prevKdsNovosRef.current = countNovosKdsMemo;
  }, [modo, countNovosKdsMemo, somKdsAtivo]);

  // =========================================================
  // MODO 02: COZINHA / KDS AO VIVO (1:1 CozinhaView.tsx)
  // =========================================================
  if (modo === 'cozinha') {
    const pedidosDeliveryKdsAll = pedidosDelivery.filter(
      (p) => p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto'
    );
    const comandasKdsAll = comandasAbertas.filter(
      (c) => comandaTemItensParaCozinha(c, estoque) && c.statusCozinha !== 'entregue'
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
    void kdsTick;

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
        <header className="sm:sticky sm:top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-3 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="p-2 bg-red-600 text-white rounded-xl shadow-xs flex items-center justify-center shrink-0">
                <ChefHat className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight m-0 truncate">
                    KDS — Painel da Cozinha
                  </h1>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full uppercase shrink-0">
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
            <div className="flex items-center gap-2 w-full lg:w-auto min-w-0 flex-wrap">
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

              <div className="flex flex-1 lg:flex-initial min-w-0 max-w-full bg-stone-800/90 p-1 rounded-xl border border-stone-700/70 overflow-x-auto no-scrollbar text-xs font-semibold gap-1">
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
                const ehMesaQr =
                  ped.tipo_pedido === 'mesa' || Boolean(ped.mesaNumero && String(ped.mesaNumero).trim());
                const numMesaQr = String(ped.mesaNumero || ped.enderecoEntrega?.numero || '').trim();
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
                              ehMesaQr ? 'bg-purple-700' : ehRetirada ? 'bg-amber-600' : 'bg-red-600'
                            }`}
                          >
                            {ehMesaQr
                              ? `🍽️ MESA ${numMesaQr.padStart(2, '0')} (QR)`
                              : ehRetirada
                              ? '🛍️ RETIRADA (BUSCAR)'
                              : '🛵 DELIVERY'}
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
                          {atrasado ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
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
                          {(it as any).detalheCustomizacao && (
                            <p className="text-[11px] font-semibold text-stone-700 mt-1.5 ml-8 m-0 leading-relaxed">
                              {(it as any).detalheCustomizacao}
                            </p>
                          )}
                          {(it as any).variacaoDetalhe && (
                            <p className="text-[11px] font-semibold text-amber-800 mt-1 ml-8 m-0">
                              {(it as any).variacaoDetalhe}
                            </p>
                          )}
                          {(it as any).observacaoItem && (
                            <div className="mt-1.5 ml-8 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
                              Obs: {(it as any).observacaoItem}
                            </div>
                          )}
                        </div>
                      ))}

                      {ped.observacao && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-900 font-semibold text-xs">
                          Obs Pedido: {ped.observacao.toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-stone-50 border-t border-stone-200 flex items-center gap-2">
                      {podeImprimir && onImprimirPedidoDelivery && (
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
                            onAtualizarStatusDelivery(
                              ped.id,
                              ehRetirada || ehMesaQr ? 'entregue' : 'saiu_para_entrega'
                            )
                          }
                          className="flex-1 py-2.5 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold text-center cursor-pointer transition shadow-xs"
                        >
                          {ehMesaQr
                            ? '✓ Servido na Mesa'
                            : ehRetirada
                            ? '✓ Entregue ao Cliente'
                            : '✓ Saiu p/ Entrega'}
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
                          {atrasado ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          <span>{minutos} min</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 overflow-y-auto max-h-72 bg-white">
                      {cmd.itens
                        .filter((it) => !it.cancelado && itemComandaVaiParaCozinha(it, estoque))
                        .map((it) => (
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
                            {it.observacaoItem && (
                              <div className="text-[10.5px] font-bold text-red-800 bg-red-50 border border-red-200 rounded-lg px-2 py-1 mt-1.5">
                                Obs: {it.observacaoItem}
                              </div>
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
                      {podeImprimir && onImprimirComandaMesa && (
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
                          onClick={() => atualizarStatusComandaKds(cmd, 'em_preparo')}
                          className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-300" />
                          <span>INICIAR PREPARO</span>
                        </button>
                      ) : st === 'em_preparo' ? (
                        <button
                          type="button"
                          onClick={() => atualizarStatusComandaKds(cmd, 'pronto')}
                          className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-white" />
                          <span>MARCAR COMO PRONTO</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => atualizarStatusComandaKds(cmd, 'entregue')}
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

  // Tela de lançamento de pedido dentro da Mesa (com Carrinho de Revisão igual CardapioGarcom)
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva && lancandoPedidoMesa) {
    const cmd = mesaAtivaObj.comandaAtiva;
    const totalItensCarrinho = carrinhoGarcom.reduce((acc, it) => acc + it.quantidade, 0);
    const totalValorCarrinho = carrinhoGarcom.reduce(
      (acc, it) => acc + it.precoUnitario * it.quantidade,
      0
    );

    const adicionarAoCarrinhoGarcom = (prod: ItemEstoque, delta = 1) => {
      const preco = obterPrecoEfetivoFood(prod);
      setCarrinhoGarcom((prev) => {
        const idx = prev.findIndex((x) => x.produto.codigo === prod.codigo);
        if (idx >= 0) {
          const novaQtd = prev[idx].quantidade + delta;
          if (novaQtd <= 0) return prev.filter((_, i) => i !== idx);
          return prev.map((x, i) => (i === idx ? { ...x, quantidade: novaQtd } : x));
        }
        if (delta <= 0) return prev;
        return [...prev, { produto: prod, quantidade: delta, precoUnitario: preco }];
      });
      if (delta > 0) {
        playAddPop();
        setToastGarcom(`+1 ${prod.nome}`);
        setTimeout(() => setToastGarcom((t) => (t === `+1 ${prod.nome}` ? null : t)), 1600);
      }
    };

    const temItemCozinhaNoCarrinho = carrinhoGarcom.some((c) => produtoVaiParaCozinha(c.produto));
    const somenteBebidasNoCarrinho =
      carrinhoGarcom.length > 0 && carrinhoGarcom.every((c) => ehProdutoBebidaFood(c.produto));
    const chipsObsGeral = somenteBebidasNoCarrinho
      ? QUICK_OBS_BEBIDA
      : temItemCozinhaNoCarrinho
      ? QUICK_OBS_COZINHA
      : QUICK_OBS_BEBIDA;

    const enviarCarrinhoParaCozinha = () => {
      if (carrinhoGarcom.length === 0) return;
      if (onEnviarLoteParaMesa) {
        onEnviarLoteParaMesa(cmd, carrinhoGarcom, obsGeralCarrinho.trim());
      } else {
        const loteId = `lote_${Date.now()}`;
        const horaAgora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const novosItens: ItemComanda[] = carrinhoGarcom.map((c, idx) => {
          const vaiCozinha = produtoVaiParaCozinha(c.produto);
          return {
            id: `it_${Date.now()}_${idx}`,
            codigo: c.produto.codigo,
            nome: c.produto.nome,
            quantidade: c.quantidade,
            preco_unitario: c.precoUnitario,
            preco_custo: Number(c.produto.preco_custo || 0),
            subtotal: Math.round(c.precoUnitario * c.quantidade * 100) / 100,
            tipoCadastro: c.produto.tipoCadastro,
            vaiParaCozinha: vaiCozinha,
            estoqueIlimitado: c.produto.estoqueIlimitado,
            adicionadoEm: horaAgora,
            pedidoLoteId: loteId,
            statusCozinhaItem: vaiCozinha ? 'novo' : 'entregue',
            observacaoItem: c.observacao?.trim() || undefined,
          };
        });
        const todosItens = [...cmd.itens, ...novosItens];
        const subtotal = todosItens
          .filter((x) => !x.cancelado)
          .reduce((acc, x) => acc + Number(x.subtotal || 0), 0);
        const taxaServico = cmd.aplicarTaxaServico ? Number((subtotal * 0.1).toFixed(2)) : 0;
        const desconto = Math.min(subtotal + taxaServico, Math.max(0, Number(cmd.desconto || 0)));
        const obsCombinada = obsGeralCarrinho.trim()
          ? cmd.observacaoCozinha
            ? `${cmd.observacaoCozinha} | ${obsGeralCarrinho.trim()}`
            : obsGeralCarrinho.trim()
          : cmd.observacaoCozinha;
        onAtualizarComanda({
          ...cmd,
          itens: todosItens,
          taxaServico: taxaServico > 0 ? taxaServico : undefined,
          valorTotal: Number(Math.max(0, subtotal + taxaServico - desconto).toFixed(2)),
          statusCozinha: temItemCozinhaNoCarrinho ? 'novo' : cmd.statusCozinha,
          observacaoCozinha: obsCombinada,
        });
      }
      setCarrinhoGarcom([]);
      setObsGeralCarrinho('');
      setItemObsAbertaCodigo(null);
      setCarrinhoModalAberto(false);
      setLancandoPedidoMesa(false);
    };

    return (
      <div className="flex flex-col flex-1 w-full bg-[#FAF7F2] pb-20">
        {toastGarcom && (
          <div className="fixed top-20 right-4 z-[100080] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black shadow-lg animate-bounce">
            {toastGarcom}
          </div>
        )}
        <header className="sticky top-[48px] sm:top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  limparCarrinhoGarcom();
                  setLancandoPedidoMesa(false);
                }}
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
                onClick={() => setCarrinhoModalAberto(true)}
                className="relative px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
                title="Revisar pedido"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Pedido</span>
                {totalItensCarrinho > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black">
                    {totalItensCarrinho}
                  </span>
                )}
              </button>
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

        <div className="max-w-[1920px] mx-auto w-full p-3 sm:p-6 pb-24 sm:pb-6 space-y-4 flex-1">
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
                    className="bg-white rounded-2xl border border-stone-200 p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3.5 shadow-2xs hover:shadow-md transition"
                  >
                    <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 relative flex items-center justify-center">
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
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
                        {custom ? (
                          <button
                            type="button"
                            onClick={() => onAbrirMontadorParaMesa(p, cmd)}
                            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                          >
                            Montar
                          </button>
                        ) : (() => {
                          const qtdNoCarr =
                            carrinhoGarcom.find((x) => x.produto.codigo === p.codigo)?.quantidade || 0;
                          return qtdNoCarr > 0 ? (
                            <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-xl px-1.5 py-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => adicionarAoCarrinhoGarcom(p, -1)}
                                className="w-6 h-6 rounded-lg bg-white text-stone-800 flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-mono text-xs font-black text-stone-900 min-w-[16px] text-center">
                                {qtdNoCarr}
                              </span>
                              <button
                                type="button"
                                onClick={() => adicionarAoCarrinhoGarcom(p, 1)}
                                className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => adicionarAoCarrinhoGarcom(p, 1)}
                              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                            >
                              +
                            </button>
                          );
                        })()}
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
                    {custom ? (
                      <button
                        type="button"
                        onClick={() => onAbrirMontadorParaMesa(p, cmd)}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                      >
                        Montar
                      </button>
                    ) : (() => {
                      const qtdNoCarr =
                        carrinhoGarcom.find((x) => x.produto.codigo === p.codigo)?.quantidade || 0;
                      return qtdNoCarr > 0 ? (
                        <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-xl px-1.5 py-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => adicionarAoCarrinhoGarcom(p, -1)}
                            className="w-6 h-6 rounded-lg bg-white text-stone-800 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-xs font-black text-stone-900 min-w-[16px] text-center">
                            {qtdNoCarr}
                          </span>
                          <button
                            type="button"
                            onClick={() => adicionarAoCarrinhoGarcom(p, 1)}
                            className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => adicionarAoCarrinhoGarcom(p, 1)}
                          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                        >
                          +
                        </button>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Barra flutuante inferior do Carrinho do Garçom */}
        {totalItensCarrinho > 0 && (
          <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] sm:bottom-4 left-1/2 -translate-x-1/2 z-[100040] w-[92%] max-w-lg bg-stone-950 text-white rounded-2xl shadow-2xl border border-stone-800 px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase font-bold text-stone-400">TOTAL DO PEDIDO</div>
              <div className="text-base font-black font-mono text-amber-400">
                {formatarBRL(totalValorCarrinho)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCarrinhoModalAberto(true)}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Ver Pedido ({totalItensCarrinho})</span>
            </button>
          </div>
        )}

        {/* Modal Carrinho de Revisão antes de enviar para Cozinha */}
        {carrinhoModalAberto && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCarrinhoModalAberto(false);
            }}
          >
            <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[88vh] text-stone-900">
              <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-amber-400" />
                  <h3 className="font-black text-sm m-0">
                    Revisar Pedido — {mesaAtivaObj.rotulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCarrinhoModalAberto(false)}
                  className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
                {carrinhoGarcom.length === 0 ? (
                  <p className="text-center text-stone-400 py-8">Nenhum item no carrinho.</p>
                ) : (
                  <>
                    <div className="divide-y divide-stone-100">
                      {carrinhoGarcom.map((c) => {
                        const vaiCozinhaItem = produtoVaiParaCozinha(c.produto);
                        const ehBebidaItem = ehProdutoBebidaFood(c.produto);
                        const chipsDoItem = ehBebidaItem ? QUICK_OBS_BEBIDA : QUICK_OBS_COZINHA;
                        const obsAberta = itemObsAbertaCodigo === c.produto.codigo;
                        return (
                          <div key={c.produto.codigo} className="py-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-stone-900 truncate">{c.produto.nome}</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      vaiCozinhaItem
                                        ? 'bg-orange-100 text-orange-800'
                                        : 'bg-sky-100 text-sky-800'
                                    }`}
                                  >
                                    {vaiCozinhaItem ? '🍳 Cozinha' : '🥤 Bar / Balcão'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                  <span className="text-[11px] text-stone-500 font-mono">
                                    {formatarBRL(c.precoUnitario)} cada
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemObsAbertaCodigo(obsAberta ? null : c.produto.codigo)
                                    }
                                    className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <Edit2 className="w-2.5 h-2.5" />
                                    <span>{c.observacao?.trim() ? `Obs: ${c.observacao.trim()}` : 'Obs. do item'}</span>
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adicionarAoCarrinhoGarcom(c.produto, -1)}
                                  className="w-7 h-7 rounded-lg bg-stone-100 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-mono font-black w-5 text-center">{c.quantidade}</span>
                                <button
                                  type="button"
                                  onClick={() => adicionarAoCarrinhoGarcom(c.produto, 1)}
                                  className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCarrinhoGarcom((prev) =>
                                      prev.filter((x) => x.produto.codigo !== c.produto.codigo)
                                    )
                                  }
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Remover"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {obsAberta && (
                              <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                                <div className="flex flex-wrap gap-1">
                                  {chipsDoItem.map((chip) => (
                                    <button
                                      key={chip}
                                      type="button"
                                      onClick={() =>
                                        setCarrinhoGarcom((prev) =>
                                          prev.map((x) =>
                                            x.produto.codigo === c.produto.codigo
                                              ? {
                                                  ...x,
                                                  observacao: x.observacao?.trim()
                                                    ? `${x.observacao.trim()}, ${chip}`
                                                    : chip,
                                                }
                                              : x
                                          )
                                        )
                                      }
                                      className="px-2 py-0.5 rounded-full bg-white border border-stone-200 hover:bg-amber-100 text-[10px] font-bold text-stone-700 cursor-pointer"
                                    >
                                      + {chip}
                                    </button>
                                  ))}
                                </div>
                                <input
                                  type="text"
                                  value={c.observacao || ''}
                                  onChange={(e) =>
                                    setCarrinhoGarcom((prev) =>
                                      prev.map((x) =>
                                        x.produto.codigo === c.produto.codigo
                                          ? { ...x, observacao: e.target.value }
                                          : x
                                      )
                                    )
                                  }
                                  placeholder={
                                    ehBebidaItem
                                      ? 'Ex: Com copo e gelo, bem gelada...'
                                      : 'Ex: Sem cebola, carne bem passada...'
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-[11px] outline-none focus:border-amber-500"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-stone-200 space-y-2">
                      <label className="font-bold text-stone-700 block">
                        {temItemCozinhaNoCarrinho
                          ? 'Observação Geral da Cozinha'
                          : 'Observação do Pedido (Bar / Balcão)'}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {chipsObsGeral.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setObsGeralCarrinho((prev) =>
                                prev.trim() ? `${prev.trim()}, ${chip}` : chip
                              )
                            }
                            className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-amber-100 text-[11px] font-bold text-stone-700 cursor-pointer"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={obsGeralCarrinho}
                        onChange={(e) => setObsGeralCarrinho(e.target.value)}
                        placeholder={
                          temItemCozinhaNoCarrinho
                            ? 'Ex: Entregar tudo junto, bem passado...'
                            : 'Ex: Trazer copos com gelo e limão...'
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 outline-none focus:border-red-600"
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="p-3.5 sm:p-4 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shrink-0">
                <div>
                  <div className="text-[10px] font-bold text-stone-500 uppercase">Total</div>
                  <div className="text-lg font-black font-mono text-stone-900">
                    {formatarBRL(totalValorCarrinho)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={carrinhoGarcom.length === 0}
                  onClick={enviarCarrinhoParaCozinha}
                  className="px-4 sm:px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {temItemCozinhaNoCarrinho ? '🍳 ENVIAR P/ COZINHA' : '✓ LANÇAR NA MESA'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Tela de Detalhe da Mesa Ocupada
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva) {
    const cmd = mesaAtivaObj.comandaAtiva;
    const itensAtivosMesa = cmd.itens.filter((i) => !i.cancelado);
    const possuiPagamentosParciais =
      Number(cmd.valorPago || 0) > 0 || (Array.isArray(cmd.pagamentos) && cmd.pagamentos.length > 0);
    const podeLiberarMesa = !possuiPagamentosParciais && (itensAtivosMesa.length === 0 || podeCancelarItem);
    return (
      <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
        <header className="sm:sticky sm:top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-2.5 sm:px-6 py-2.5">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                limparCarrinhoGarcom();
                setMesaSelecionadaNum(null);
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                Voltar<span className="hidden sm:inline"> / Mesas</span>
              </span>
            </button>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-red-600 text-white text-xs font-black uppercase">
                {mesaAtivaObj.rotulo}
              </span>
              <span className="text-xs font-mono font-bold text-amber-300">
                #{String(cmd.numeroComanda).padStart(4, '0')}
              </span>
            </div>
            {podeImprimir && (onImprimirContaMesa || onImprimirComandaMesa) ? (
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

        <div className="max-w-[1920px] mx-auto w-full p-3 sm:p-6 pb-24 sm:pb-6 space-y-4 flex-1">
          {cmd.statusCozinha === 'pronto' && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div className="text-xs sm:text-sm font-black flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span>🔔 Aviso da Cozinha! Pedido PRONTO para servir na mesa!</span>
              </div>
              <button
                type="button"
                onClick={() => atualizarStatusComandaKds(cmd, 'entregue')}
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
              {editandoNomeClienteMesa ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nomeLimpo = nomeClienteMesaDraft.trim();
                    if (!nomeLimpo) return;
                    onAtualizarComanda({ ...cmd, nomeCliente: nomeLimpo });
                    setEditandoNomeClienteMesa(false);
                  }}
                  className="flex items-center gap-1.5 mt-2 flex-wrap"
                >
                  <input
                    type="text"
                    required
                    value={nomeClienteMesaDraft}
                    onChange={(e) => setNomeClienteMesaDraft(e.target.value)}
                    placeholder="Nome do cliente / responsável"
                    autoFocus
                    className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-stone-50 text-xs font-bold text-stone-900 focus:outline-hidden focus:border-red-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditandoNomeClienteMesa(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                </form>
              ) : (
                <div className="text-sm text-stone-700 mt-1.5 flex items-center gap-2 flex-wrap">
                  <span>
                    Cliente / Responsável: <strong>{cmd.nomeCliente}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNomeClienteMesaDraft(cmd.nomeCliente || '');
                      setEditandoNomeClienteMesa(true);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    title="Editar nome do cliente"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Editar</span>
                  </button>
                </div>
              )}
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
            {podeImprimir && (
            <button
              type="button"
              onClick={() => (onImprimirContaMesa ? onImprimirContaMesa(cmd) : onIrParaCaixa?.(cmd.id))}
              className="py-3.5 px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs sm:text-sm font-bold cursor-pointer"
            >
              🧾 Ver Conta
            </button>
            )}
            {podeIrParaCaixa && (
            <button
              type="button"
              onClick={() => onIrParaCaixa?.(cmd.id)}
              className="py-3.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold cursor-pointer"
            >
              💲 Caixa / Fechar
            </button>
            )}
            <button
              type="button"
              onClick={() => onAtualizarComanda({ ...cmd, pedindoConta: !cmd.pedindoConta })}
              className={`py-3.5 px-4 rounded-xl text-xs sm:text-sm font-black cursor-pointer ${
                podeLiberarMesa ? 'col-span-1 lg:col-span-2' : 'col-span-2 lg:col-span-4'
              } ${
                cmd.pedindoConta
                  ? 'bg-amber-100 border border-amber-400 text-amber-900'
                  : 'bg-amber-500 hover:bg-amber-600 text-stone-950'
              }`}
            >
              {cmd.pedindoConta ? '✓ Conta Solicitada' : '🕒 Pedir Conta'}
            </button>
            {podeLiberarMesa && (
              <button
                type="button"
                onClick={() => {
                  setMotivoCancelMesaPreset(MOTIVOS_CANCELAMENTO[0]);
                  setMotivoCancelMesaTexto('');
                  setMesaCancelarModal(true);
                }}
                className="py-3.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer col-span-2"
                title={
                  itensAtivosMesa.length === 0
                    ? 'Liberar esta mesa aberta por engano'
                    : 'Cancelar comanda e liberar a mesa'
                }
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>
                  {itensAtivosMesa.length === 0
                    ? 'Liberar Mesa'
                    : 'Cancelar Comanda / Liberar Mesa'}
                </span>
              </button>
            )}
          </div>

          {/* FAB Mobile */}
          <button
            type="button"
            onClick={() => setLancandoPedidoMesa(true)}
            className="sm:hidden fixed bottom-[calc(4.35rem+env(safe-area-inset-bottom))] right-4 z-[100040] px-4 py-3.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-2xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>NOVO PEDIDO</span>
          </button>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h4 className="text-xs font-black uppercase text-stone-500 m-0">
              Itens Lançados na Comanda ({itensAtivosMesa.length})
            </h4>
            {cmd.itens.length === 0 ? (
              <div className="text-xs text-stone-500 py-8 text-center space-y-2.5">
                <p className="m-0">
                  Nenhum item lançado ainda. Clique em <strong>+ Novo Pedido</strong> para lançar pizzas, lanches, açaí ou bebidas.
                </p>
                <p className="m-0 text-[11px] text-rose-600 font-semibold">
                  Abriu a mesa errada? Toque abaixo para deixá-la livre novamente.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setMotivoCancelMesaPreset(MOTIVOS_CANCELAMENTO[0]);
                      setMotivoCancelMesaTexto('');
                      setMesaCancelarModal(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Liberar Mesa Agora</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {cmd.itens.map((it) => {
                  const vaiCozinhaItem = itemComandaVaiParaCozinha(it, estoque);
                  return (
                    <div
                      key={it.id}
                      className={`py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm ${
                        it.cancelado ? 'opacity-65 bg-rose-50/40 px-2 rounded-lg' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`font-bold ${
                              it.cancelado ? 'line-through text-rose-700' : 'text-stone-900'
                            }`}
                          >
                            {it.quantidade}x {it.nome}
                          </span>
                          {!it.cancelado && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                vaiCozinhaItem
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {vaiCozinhaItem ? '🍳 Cozinha' : '🥤 Bar'}
                            </span>
                          )}
                          <span className="text-[11px] text-stone-400">{it.adicionadoEm}</span>
                          {it.pedidoLoteId && !it.cancelado && (
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[10px] font-mono">
                              Lote #{it.pedidoLoteId.slice(-4)}
                            </span>
                          )}
                        </div>
                        {it.detalheCustomizacao && (
                          <p className="text-xs text-stone-500 m-0 mt-0.5">{it.detalheCustomizacao}</p>
                        )}
                        {it.observacaoItem && !it.cancelado && (
                          <p className="text-[11px] font-semibold text-amber-800 m-0 mt-0.5">
                            Obs: {it.observacaoItem}
                          </p>
                        )}
                        {it.cancelado && (
                          <p className="text-[11px] font-bold text-rose-600 m-0 mt-0.5">
                            Cancelado: {it.motivoCancelamento || 'Sem motivo'} (por {it.canceladoPor || 'Operador'})
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        <span
                          className={`font-mono font-black ${
                            it.cancelado ? 'line-through text-rose-400' : 'text-stone-800'
                          }`}
                        >
                          {formatarBRL(it.subtotal)}
                        </span>
                        {!it.cancelado && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditItemQtd(Math.max(1, Number(it.quantidade) || 1));
                              setEditItemObs(it.observacaoItem || '');
                              setEditItemDetalhe(it.detalheCustomizacao || '');
                              setItemEditarModal({ comanda: cmd, item: it });
                            }}
                            className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            title="Editar quantidade, observação ou remover este item"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Editar</span>
                          </button>
                        )}
                        {!it.cancelado && podeCancelarItem && (
                          <button
                            type="button"
                            onClick={() => {
                              setMotivoPresetCancel(MOTIVOS_CANCELAMENTO[0]);
                              setMotivoCancelamentoItem('');
                              setItemCancelarModal({ comanda: cmd, item: it });
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                            title="Cancelar este item"
                          >
                            ✕ Cancelar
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

        {/* Modal Transferir Mesa com Comparativo Visual e Confirmação */}
        {mesaTransferirModal && onTransferirMesa && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setMesaTransferirModal(false);
                setMesaDestinoConfirmar(null);
              }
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
                  onClick={() => {
                    setMesaTransferirModal(false);
                    setMesaDestinoConfirmar(null);
                  }}
                  className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                {mesaDestinoConfirmar ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 bg-stone-50 p-3.5 rounded-xl border border-stone-200">
                      <div className="text-center flex-1">
                        <div className="text-[10px] font-bold uppercase text-stone-400">Mesa Atual</div>
                        <div className="text-base font-black text-red-700">{mesaAtivaObj.rotulo}</div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-sky-600 shrink-0" />
                      <div className="text-center flex-1">
                        <div className="text-[10px] font-bold uppercase text-stone-400">Nova Mesa</div>
                        <div className="text-base font-black text-emerald-700">{mesaDestinoConfirmar.rotulo}</div>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 space-y-1">
                      <div className="font-black">O que é transferido:</div>
                      <ul className="list-disc pl-4 m-0 space-y-0.5">
                        <li>Comanda #{String(cmd.numeroComanda).padStart(4, '0')} ({cmd.nomeCliente})</li>
                        <li>Todos os {cmd.itens.filter((i) => !i.cancelado).length} itens e histórico</li>
                        <li>{mesaAtivaObj.rotulo} será liberada automaticamente</li>
                      </ul>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setMesaDestinoConfirmar(null)}
                        className="flex-1 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                      >
                        Voltar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTransferirMesa(cmd.id, mesaDestinoConfirmar.num);
                          setMesaSelecionadaNum(mesaDestinoConfirmar.num);
                          setMesaDestinoConfirmar(null);
                          setMesaTransferirModal(false);
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                      >
                        Confirmar Transferência
                      </button>
                    </div>
                  </div>
                ) : mesasLista.filter((x) => x.statusMesa === 'livre' && x.num !== mesaAtivaObj.num).length === 0 ? (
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
                          onClick={() => setMesaDestinoConfirmar(dest)}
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

        {/* Modal Editar Item Individual da Comanda */}
        {itemEditarModal && (() => {
          const { comanda: alvoCmd, item: alvoItem } = itemEditarModal;
          const ehBebidaEdit = ehProdutoBebidaFood({
            nome: alvoItem.nome,
            categoria:
              estoque.find(
                (p) => String(p.codigo || '').trim().toLowerCase() === String(alvoItem.codigo || '').trim().toLowerCase()
              )?.categoria || '',
          });
          const chipsEdit = ehBebidaEdit ? QUICK_OBS_BEBIDA : QUICK_OBS_COZINHA;
          const podeRemoverItemEdit =
            alvoItem.statusCozinhaItem === 'novo' ||
            !itemComandaVaiParaCozinha(alvoItem, estoque) ||
            podeCancelarItem;

          const recalcularComanda = (novosItens: ItemComanda[]): ComandaLocal => {
            const subtotal = novosItens
              .filter((x) => !x.cancelado)
              .reduce((acc, x) => acc + Number(x.subtotal || 0), 0);
            const taxaServico = alvoCmd.aplicarTaxaServico ? Number((subtotal * 0.1).toFixed(2)) : 0;
            const desconto = Math.min(subtotal + taxaServico, Math.max(0, Number(alvoCmd.desconto || 0)));
            return {
              ...alvoCmd,
              itens: novosItens,
              desconto: desconto > 0 ? Number(desconto.toFixed(2)) : undefined,
              taxaServico: taxaServico > 0 ? taxaServico : undefined,
              valorTotal: Number(Math.max(0, subtotal + taxaServico - desconto).toFixed(2)),
            };
          };

          return (
            <div
              className="fixed inset-0 z-[100075] flex items-center justify-center p-2.5 sm:p-4 bg-stone-950/70 backdrop-blur-xs"
              onClick={(e) => {
                if (e.target === e.currentTarget) setItemEditarModal(null);
              }}
            >
              <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
                <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-stone-900 text-white flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm m-0 truncate">Editar Item da Comanda</h3>
                    <p className="text-[11px] text-stone-400 m-0 truncate">{alvoItem.nome}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setItemEditarModal(null)}
                    className="p-2 rounded-md text-stone-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const qtdFinal = Math.max(1, editItemQtd);
                    const unit = Number(alvoItem.preco_unitario || 0);
                    const novosItens = alvoCmd.itens.map((x) =>
                      x.id === alvoItem.id
                        ? {
                            ...x,
                            quantidade: qtdFinal,
                            subtotal: Number((unit * qtdFinal).toFixed(2)),
                            observacaoItem: editItemObs.trim() || undefined,
                            detalheCustomizacao: editItemDetalhe.trim() || undefined,
                          }
                        : x
                    );
                    onAtualizarComanda(recalcularComanda(novosItens));
                    setItemEditarModal(null);
                  }}
                  className="p-4 sm:p-5 space-y-4 text-xs flex-1 overflow-y-auto overscroll-contain"
                >
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div>
                      <div className="font-bold text-stone-800">Quantidade</div>
                      <div className="text-[11px] font-mono text-stone-500">
                        Unit.: {formatarBRL(Number(alvoItem.preco_unitario || 0))} • Subtotal:{' '}
                        <strong className="text-stone-900">
                          {formatarBRL(Number(alvoItem.preco_unitario || 0) * Math.max(1, editItemQtd))}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditItemQtd((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 rounded-lg bg-white border border-stone-300 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-mono font-black">{editItemQtd}</span>
                      <button
                        type="button"
                        onClick={() => setEditItemQtd((q) => q + 1)}
                        className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-stone-700">Observação do Item</label>
                    <div className="flex flex-wrap gap-1">
                      {chipsEdit.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setEditItemObs((prev) =>
                              prev.trim() ? `${prev.trim()}, ${chip}` : chip
                            )
                          }
                          className="px-2 py-0.5 rounded-full bg-stone-100 hover:bg-amber-100 text-[10px] font-bold text-stone-700 cursor-pointer"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={editItemObs}
                      onChange={(e) => setEditItemObs(e.target.value)}
                      placeholder={
                        ehBebidaEdit
                          ? 'Ex: Sem gelo, gelo e limão...'
                          : 'Ex: Sem cebola, bem passada...'
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>

                  {alvoItem.detalheCustomizacao !== undefined && (
                    <div className="space-y-1">
                      <label className="block font-bold text-stone-700">Detalhe / Customização</label>
                      <input
                        type="text"
                        value={editItemDetalhe}
                        onChange={(e) => setEditItemDetalhe(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 focus:outline-hidden focus:border-amber-500"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    {podeRemoverItemEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!itemComandaVaiParaCozinha(alvoItem, estoque) || alvoItem.statusCozinhaItem === 'novo') {
                            const novosItens = alvoCmd.itens.filter((x) => x.id !== alvoItem.id);
                            onAtualizarComanda(recalcularComanda(novosItens));
                            setItemEditarModal(null);
                          } else {
                            setItemEditarModal(null);
                            setMotivoPresetCancel(MOTIVOS_CANCELAMENTO[0]);
                            setMotivoCancelamentoItem('');
                            setItemCancelarModal({ comanda: alvoCmd, item: alvoItem });
                          }
                        }}
                        className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remover Item</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setItemEditarModal(null)}
                      className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer"
                    >
                      Salvar Alterações
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

        {/* Modal Liberar Mesa / Cancelar Comanda */}
        {mesaCancelarModal && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-2.5 sm:p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMesaCancelarModal(false);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-rose-700 text-white flex items-center justify-between gap-2 shrink-0">
                <h3 className="font-bold text-sm m-0 inline-flex items-center gap-2 min-w-0">
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {itensAtivosMesa.length === 0
                      ? `Liberar ${mesaAtivaObj.rotulo}`
                      : `Cancelar Comanda da ${mesaAtivaObj.rotulo}`}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => setMesaCancelarModal(false)}
                  className="p-2 rounded-md text-rose-100 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (possuiPagamentosParciais) {
                    alert('Esta mesa já possui pagamento parcial registrado. Finalize ou estorne o pagamento no Caixa antes de liberar.');
                    setMesaCancelarModal(false);
                    return;
                  }
                  if (itensAtivosMesa.length > 0) {
                    const motivoFinal =
                      motivoCancelMesaPreset === 'Outro motivo'
                        ? motivoCancelMesaTexto.trim() || 'Outro motivo'
                        : motivoCancelMesaPreset;
                    const agoraStr = new Date().toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    onRegistrarCancelamentoAudit?.({
                      id: `canc_mesa_${Date.now()}`,
                      dataHora: agoraStr,
                      mesaOuPedido: cmd.mesaOuReferencia || `Comanda #${cmd.numeroComanda}`,
                      nomeItem: `Comanda completa (${itensAtivosMesa.length} ${itensAtivosMesa.length === 1 ? 'item' : 'itens'})`,
                      valorEstornado: Number(cmd.valorTotal || 0),
                      motivo: motivoFinal,
                      operador: nomeOperador,
                    });
                  }
                  if (onCancelarComanda) {
                    onCancelarComanda(cmd.id);
                  } else {
                    onAtualizarComanda({
                      ...cmd,
                      status: 'cancelada',
                      fechadaEm: new Date().toISOString(),
                    });
                  }
                  setMesaCancelarModal(false);
                  setMotivoCancelMesaTexto('');
                  setMesaSelecionadaNum(null);
                }}
                className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto overscroll-contain"
              >
                {itensAtivosMesa.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950 leading-relaxed">
                    Nenhum item ativo nesta mesa. A comanda{' '}
                    <strong className="font-mono">#{String(cmd.numeroComanda).padStart(4, '0')}</strong>{' '}
                    será cancelada e a <strong>{mesaAtivaObj.rotulo}</strong> voltará a ficar{' '}
                    <strong className="text-emerald-700">LIVRE</strong> imediatamente.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950">
                      <div className="font-bold">
                        Comanda #{String(cmd.numeroComanda).padStart(4, '0')} • {cmd.nomeCliente}
                      </div>
                      <div className="font-mono text-rose-700 mt-0.5">
                        {itensAtivosMesa.length} {itensAtivosMesa.length === 1 ? 'item ativo' : 'itens ativos'} •{' '}
                        {formatarBRL(Number(cmd.valorTotal || 0))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-stone-700">
                        Motivo obrigatório do cancelamento:
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {MOTIVOS_CANCELAMENTO.map((m) => (
                          <label
                            key={m}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                              motivoCancelMesaPreset === m
                                ? 'bg-rose-50 border-rose-400 font-bold text-rose-900'
                                : 'bg-stone-50 border-stone-200 text-stone-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name="motivoCancelMesa"
                              checked={motivoCancelMesaPreset === m}
                              onChange={() => setMotivoCancelMesaPreset(m)}
                              className="accent-rose-600"
                            />
                            <span>{m}</span>
                          </label>
                        ))}
                      </div>
                      {motivoCancelMesaPreset === 'Outro motivo' && (
                        <textarea
                          rows={2}
                          required
                          value={motivoCancelMesaTexto}
                          onChange={(e) => setMotivoCancelMesaTexto(e.target.value)}
                          placeholder="Descreva o motivo..."
                          className="w-full mt-2 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:border-rose-500"
                        />
                      )}
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMesaCancelarModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                  >
                    {itensAtivosMesa.length === 0 ? 'Sim, Liberar Mesa' : 'Confirmar Cancelamento'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Cancelar Item com Motivo Obrigatório e Auditoria */}
        {itemCancelarModal && (
          <div
            className="fixed inset-0 z-[100070] flex items-center justify-center p-2.5 sm:p-4 bg-stone-950/70 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setItemCancelarModal(null);
            }}
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-rose-700 text-white flex items-center justify-between gap-2 shrink-0">
                <h3 className="font-bold text-sm m-0 truncate">Cancelar Item da Comanda</h3>
                <button
                  type="button"
                  onClick={() => setItemCancelarModal(null)}
                  className="p-2 rounded-md text-rose-100 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const { comanda: alvoCmd, item: alvoItem } = itemCancelarModal;
                  const motivoFinal =
                    motivoPresetCancel === 'Outro motivo'
                      ? motivoCancelamentoItem.trim() || 'Outro motivo'
                      : motivoPresetCancel;
                  const agoraStr = new Date().toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const novosItens = alvoCmd.itens.map((x) =>
                    x.id === alvoItem.id
                      ? {
                          ...x,
                          cancelado: true,
                          motivoCancelamento: motivoFinal,
                          canceladoPor: nomeOperador,
                          canceladoEm: agoraStr,
                          statusCozinhaItem: 'cancelado' as const,
                        }
                      : x
                  );
                  const subtotal = novosItens
                    .filter((x) => !x.cancelado)
                    .reduce((acc, x) => acc + Number(x.subtotal || 0), 0);
                  const taxaServico = alvoCmd.aplicarTaxaServico ? Number((subtotal * 0.1).toFixed(2)) : 0;
                  const desconto = Math.min(subtotal + taxaServico, Math.max(0, Number(alvoCmd.desconto || 0)));
                  const notaCancel = `[Cancelado: ${alvoItem.quantidade}x ${alvoItem.nome} — ${motivoFinal} (${nomeOperador})]`;
                  const novaObs = alvoCmd.observacaoCozinha
                    ? `${alvoCmd.observacaoCozinha} | ${notaCancel}`
                    : notaCancel;
                  onAtualizarComanda({
                    ...alvoCmd,
                    itens: novosItens,
                    desconto: desconto > 0 ? Number(desconto.toFixed(2)) : undefined,
                    taxaServico: taxaServico > 0 ? taxaServico : undefined,
                    valorTotal: Number(Math.max(0, subtotal + taxaServico - desconto).toFixed(2)),
                    observacaoCozinha: novaObs,
                  });
                  onRegistrarCancelamentoAudit?.({
                    id: `canc_${Date.now()}`,
                    dataHora: agoraStr,
                    mesaOuPedido: alvoCmd.mesaOuReferencia || `Comanda #${alvoCmd.numeroComanda}`,
                    nomeItem: `${alvoItem.quantidade}x ${alvoItem.nome}`,
                    valorEstornado: Number(alvoItem.subtotal || 0),
                    motivo: motivoFinal,
                    operador: nomeOperador,
                  });
                  setItemCancelarModal(null);
                  setMotivoCancelamentoItem('');
                }}
                className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto overscroll-contain"
              >
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                  <div className="font-bold text-rose-950">
                    {itemCancelarModal.item.quantidade}x {itemCancelarModal.item.nome}
                  </div>
                  <div className="font-mono text-rose-700 mt-0.5">
                    {formatarBRL(itemCancelarModal.item.subtotal)}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-stone-700">
                    Motivo obrigatório do cancelamento:
                  </label>
                  <div className="grid grid-cols-1 gap-1.5">
                    {MOTIVOS_CANCELAMENTO.map((m) => (
                      <label
                        key={m}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                          motivoPresetCancel === m
                            ? 'bg-rose-50 border-rose-400 font-bold text-rose-900'
                            : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="motivoCancel"
                          checked={motivoPresetCancel === m}
                          onChange={() => setMotivoPresetCancel(m)}
                          className="accent-rose-600"
                        />
                        <span>{m}</span>
                      </label>
                    ))}
                  </div>
                  {motivoPresetCancel === 'Outro motivo' && (
                    <textarea
                      rows={2}
                      required
                      value={motivoCancelamentoItem}
                      onChange={(e) => setMotivoCancelamentoItem(e.target.value)}
                      placeholder="Descreva o motivo..."
                      className="w-full mt-2 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:border-rose-500"
                    />
                  )}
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

  // Grid de Mesas (1:1 MesasGrid.tsx + MesasGridCompacto.tsx)
  const qtdLivres = mesasLista.filter((m) => m.statusMesa === 'livre').length;
  const qtdOcupadas = mesasLista.filter((m) => m.statusMesa === 'ocupada').length;
  const qtdFechar = mesasLista.filter((m) => m.statusMesa === 'fechar').length;
  const qtdReservadas = mesasLista.filter((m) => m.statusMesa === 'reservada').length;
  const gridColsClass =
    colsDensity === '3'
      ? 'grid-cols-2 sm:grid-cols-3'
      : colsDensity === '4'
      ? 'grid-cols-2 sm:grid-cols-4'
      : viewModeMesas === 'compacto'
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6';

  return (
    <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
      {/* Header edge-to-edge full-width (oculto em celular para liberar espaço ao mapa de mesas) */}
      <header className="hidden sm:block sticky top-[56px] z-20 w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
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

      <div className="max-w-[1920px] mx-auto w-full p-2.5 sm:p-6 space-y-2.5 sm:space-y-4 flex-1">
        {/* Refined Filter Bar */}
        <div className="flex flex-col gap-2 sm:gap-3 bg-white p-2 sm:p-3.5 border border-stone-200 rounded-xl shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap sm:flex-wrap no-scrollbar w-full lg:w-auto pb-0.5 sm:pb-0">
              <button
                type="button"
                onClick={() => setFiltroMesas('todas')}
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-bold rounded-lg border transition cursor-pointer ${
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
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  filtroMesas === 'fechar'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100/70'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <span>Fechar ({qtdFechar})</span>
              </button>
              <button
                type="button"
                onClick={() => setFiltroMesas('reservada')}
                className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs font-bold rounded-lg border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  filtroMesas === 'reservada'
                    ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                    : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100/70'
                }`}
              >
                <Bookmark className="w-3 h-3" />
                <span>Reservadas ({qtdReservadas})</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap">
              <div className="relative flex-1 min-w-0 sm:min-w-[220px]">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={buscaMesa}
                  onChange={(e) => setBuscaMesa(e.target.value)}
                  placeholder="Buscar mesa, cliente ou garçom..."
                  className="w-full pl-9 pr-3 py-1.5 sm:py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:bg-white focus:border-red-500 text-stone-900"
                />
              </div>
              <div className="inline-flex bg-stone-100 p-0.5 rounded-lg text-[10px] sm:text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setViewModeMesas('detalhado')}
                  className={`px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-md font-bold cursor-pointer ${
                    viewModeMesas === 'detalhado' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                  }`}
                >
                  Detalhado
                </button>
                <button
                  type="button"
                  onClick={() => setViewModeMesas('compacto')}
                  className={`px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-md font-bold cursor-pointer ${
                    viewModeMesas === 'compacto' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                  }`}
                >
                  Compacto
                </button>
              </div>
              <select
                value={colsDensity}
                onChange={(e) => setColsDensity(e.target.value as any)}
                className="hidden sm:block px-2 py-1.5 rounded-lg border border-stone-200 bg-stone-50 text-[11px] font-bold text-stone-700"
              >
                <option value="auto">Cols: Auto</option>
                <option value="3">Cols: 3</option>
                <option value="4">Cols: 4</option>
              </select>
            </div>
          </div>

          {areasDisponiveis.length > 2 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-stone-100">
              <span className="text-[11px] font-bold text-stone-500 mr-1">Área:</span>
              {areasDisponiveis.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setFiltroArea(area)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    filtroArea === area
                      ? 'bg-red-700 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {area === 'todas' ? 'Todas' : area}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Chamados em tempo real via QR Code da Mesa */}
        {(() => {
          const chamadosPendentes = chamadosGarcom.filter((c) => c && c.status === 'pendente');
          if (chamadosPendentes.length === 0) return null;
          return (
            <div className="mb-3 p-3 rounded-2xl bg-amber-50 border-2 border-amber-400 shadow-xs space-y-2">
              <div className="text-xs font-black uppercase text-amber-950">
                Chamados de Mesa via QR Code ({chamadosPendentes.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {chamadosPendentes.map((ch) => (
                  <div
                    key={ch.id}
                    className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 flex items-center gap-2 text-xs shadow-2xs"
                  >
                    <span className="font-black text-stone-900">
                      Mesa {String(ch.mesaNumero).padStart(2, '0')}
                    </span>
                    <span className="text-amber-800 font-bold">
                      {ch.tipo === 'conta' ? 'Pediu a conta' : 'Chamando garçom'}
                    </span>
                    {onAtenderChamadoGarcom && (
                      <button
                        type="button"
                        onClick={() => onAtenderChamadoGarcom(ch.id)}
                        className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black cursor-pointer"
                      >
                        Atender
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Visual Table Grid */}
        <div className={`grid ${gridColsClass} gap-3.5`}>
          {mesasFiltradas.map((m) => {
            const ocupada = m.statusMesa === 'ocupada';
            const fechar = m.statusMesa === 'fechar';
            const reservada = m.statusMesa === 'reservada';
            const livre = m.statusMesa === 'livre';
            const chamadoMesa = chamadosGarcom.find(
              (c) => c && c.status === 'pendente' && Number(c.mesaNumero) === m.num
            );
            return (
              <button
                key={m.num}
                type="button"
                onClick={() => {
                  if (m.comandaAtiva) {
                    setMesaSelecionadaNum(m.num);
                    setLancandoPedidoMesa(false);
                  } else {
                    setNomeClienteAbrir(m.reservada ? m.reservaNome : '');
                    setMesaParaAbrir({
                      num: m.num,
                      rotulo: m.rotulo,
                      reservada: m.reservada,
                      reservaNome: m.reservaNome,
                      capacidade: m.capacidade,
                      localizacao: m.localizacao,
                    });
                  }
                }}
                className={`relative rounded-xl border p-3.5 text-left transition-all duration-150 flex flex-col justify-between ${
                  viewModeMesas === 'compacto' ? 'min-h-[125px]' : 'min-h-[195px]'
                } h-full group cursor-pointer shadow-xs hover:shadow-md ${
                  chamadoMesa ? 'ring-2 ring-amber-400 ' : ''
                }${
                  livre
                    ? 'bg-white border-stone-200/90 hover:border-emerald-500 hover:bg-emerald-50/20'
                    : reservada
                    ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 hover:bg-sky-100/70'
                    : ocupada
                    ? 'bg-stone-900 border-stone-800 text-white hover:border-red-500'
                    : 'bg-amber-50/90 border-2 border-amber-400 text-stone-900 hover:bg-amber-100/70'
                }`}
              >
                {chamadoMesa && (
                  <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 text-[9px] font-black uppercase shadow-sm animate-pulse z-10">
                    {chamadoMesa.tipo === 'conta' ? 'Conta!' : 'Chamou!'}
                  </span>
                )}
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

                  {reservada && (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-600 text-white text-[10px] font-bold rounded-md">
                        <Bookmark className="w-2.5 h-2.5" /> RESERVADA
                      </span>
                      {m.reservaNome && (
                        <p className="text-[11px] text-sky-900 font-bold truncate mt-1 mb-0">
                          {m.reservaNome}
                        </p>
                      )}
                      <p className="text-[10px] text-sky-700 m-0 truncate">{m.localizacao}</p>
                    </div>
                  )}

                  {ocupada && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-600 border border-red-500 text-white text-[10px] font-bold rounded-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-white" /> OCUPADA
                        </span>
                        {m.comandaAtiva?.statusCozinha === 'em_preparo' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 bg-amber-500 text-stone-950 text-[9px] font-black rounded-md">
                            🔥 FORNO
                          </span>
                        )}
                        {m.comandaAtiva?.statusCozinha === 'pronto' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 bg-emerald-500 text-white text-[9px] font-black rounded-md animate-pulse">
                            🔔 PRONTO!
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
                            {(m.comandaAtiva.garcomNome || m.comandaAtiva.operadorAbertura) && (
                              <span className="text-stone-400 font-sans ml-1">
                                • {m.comandaAtiva.garcomNome || m.comandaAtiva.operadorAbertura}
                              </span>
                            )}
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
                  ) : reservada ? (
                    <span className="text-xs font-bold tracking-tight text-sky-700 flex items-center gap-1 group-hover:underline">
                      <Bookmark className="w-3.5 h-3.5" />
                      Gerenciar Reserva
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
          className="fixed inset-0 z-[100060] flex items-center justify-center p-2.5 sm:p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMesaParaAbrir(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full max-h-[92dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-stone-900 text-white flex items-center justify-between gap-2 border-b border-stone-800 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-mono text-red-400 font-bold shrink-0">01</span>
                <h3 className="font-bold text-sm tracking-wide m-0 truncate">
                  {mesaParaAbrir.reservada ? 'Abertura de Comanda (Reserva)' : 'Abertura de Comanda'} — {mesaParaAbrir.rotulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMesaParaAbrir(null)}
                className="p-2 rounded-md text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nomeFinal = nomeClienteAbrir.trim() || `Cliente ${mesaParaAbrir.rotulo}`;
                if (mesaParaAbrir.reservada && onAlternarReservaMesa) {
                  onAlternarReservaMesa(mesaParaAbrir.num, false);
                }
                onAbrirMesa(mesaParaAbrir.num, nomeFinal);
                const num = mesaParaAbrir.num;
                setMesaParaAbrir(null);
                setNomeClienteAbrir('');
                setMesaSelecionadaNum(num);
                setLancandoPedidoMesa(true);
              }}
              className="p-5 space-y-4"
            >
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px]">
                <div>
                  <span className="text-stone-400 block">Área / Capacidade</span>
                  <strong className="text-stone-800">
                    {mesaParaAbrir.localizacao || 'Salão'} • {mesaParaAbrir.capacidade || 4} lug.
                  </strong>
                </div>
                <div>
                  <span className="text-stone-400 block">Garçom / Abertura</span>
                  <strong className="text-stone-800">
                    {nomeOperador} • {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </strong>
                </div>
                <div className="col-span-2 pt-1 border-t border-stone-200 flex justify-between">
                  <span className="text-stone-500">Total Inicial:</span>
                  <strong className="font-mono text-emerald-700">R$ 0,00</strong>
                </div>
              </div>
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
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black cursor-pointer shadow-xs"
                >
                  {mesaParaAbrir.reservada ? '✓ Cliente Chegou — Abrir Comanda' : 'Abrir Mesa & Lançar Pedido'}
                </button>
                {onAlternarReservaMesa && (
                  <button
                    type="button"
                    onClick={() => {
                      if (mesaParaAbrir.reservada) {
                        onAlternarReservaMesa(mesaParaAbrir.num, false);
                      } else {
                        onAlternarReservaMesa(
                          mesaParaAbrir.num,
                          true,
                          nomeClienteAbrir.trim() || `Reserva ${mesaParaAbrir.rotulo}`
                        );
                      }
                      setMesaParaAbrir(null);
                    }}
                    className={`w-full py-2 px-4 rounded-xl text-xs font-bold cursor-pointer border ${
                      mesaParaAbrir.reservada
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                    }`}
                  >
                    {mesaParaAbrir.reservada
                      ? 'Liberar Mesa (Cancelar Reserva)'
                      : '🔖 Apenas Reservar Mesa'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMesaParaAbrir(null)}
                  className="w-full py-2 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
