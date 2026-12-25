import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Flame,
  LayoutGrid,
  List,
  Plus,
  Printer,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type { ComandaLocal, ItemEstoque, PedidoDelivery, StatusPedidoDelivery } from '../../types';
import { correspondeBusca } from '../../utils/buscaUtils';

interface FoodKdsMesasSectionProps {
  modo: 'mesas' | 'cozinha';
  qtdMesas: number;
  estoque: ItemEstoque[];
  comandas: ComandaLocal[];
  pedidosDelivery: PedidoDelivery[];
  onAbrirMesa: (numeroMesa: number, nomeCliente: string) => ComandaLocal;
  onAtualizarComanda: (comanda: ComandaLocal) => void;
  onAbrirMontadorParaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAdicionarDiretoNaMesa: (prod: ItemEstoque, comanda: ComandaLocal) => void;
  onAtualizarStatusDelivery: (id: string, novoStatus: StatusPedidoDelivery) => void;
  onImprimirComandaMesa?: (comanda: ComandaLocal) => void;
  onImprimirPedidoDelivery?: (pedido: PedidoDelivery) => void;
  onIrParaCaixa?: (comandaId?: string) => void;
}

export const FoodKdsMesasSection: React.FC<FoodKdsMesasSectionProps> = ({
  modo,
  qtdMesas,
  estoque,
  comandas,
  pedidosDelivery,
  onAbrirMesa,
  onAtualizarComanda,
  onAbrirMontadorParaMesa,
  onAdicionarDiretoNaMesa,
  onAtualizarStatusDelivery,
  onImprimirComandaMesa,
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

  const comandasAbertas = useMemo(
    () => comandas.filter((c) => c.status === 'aberta'),
    [comandas]
  );

  const mesasLista = useMemo(() => {
    const total = Math.max(4, Math.min(40, qtdMesas || 8));
    return Array.from({ length: total }, (_, idx) => {
      const num = idx + 1;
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
      return { num, rotulo, comandaAtiva, statusMesa };
    });
  }, [qtdMesas, comandasAbertas]);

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
  // MODO 02: COZINHA / KDS AO VIVO (FOTO 5 ATENDEJÁ)
  // =========================================================
  if (modo === 'cozinha') {
    const pedidosDeliveryKds = pedidosDelivery.filter(
      (p) => p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto'
    );
    const comandasKds = comandasAbertas.filter((c) => c.itens.length > 0);
    const totalFila = pedidosDeliveryKds.length + comandasKds.length;
    const totalNovos =
      pedidosDeliveryKds.filter((p) => p.status === 'pendente').length +
      comandasKds.filter((c) => !c.statusCozinha || c.statusCozinha === 'novo').length;
    const totalPreparo =
      pedidosDeliveryKds.filter((p) => p.status === 'em_separacao').length +
      comandasKds.filter((c) => c.statusCozinha === 'em_preparo').length;
    const totalProntos =
      pedidosDeliveryKds.filter((p) => p.status === 'pronto').length +
      comandasKds.filter((c) => c.statusCozinha === 'pronto').length;

    return (
      <div className="space-y-4">
        <div className="bg-stone-900 text-white rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shrink-0">
              <ChefHat className="w-4 h-4 text-white" />
            </div>
            <h2 className="text-sm sm:text-base font-black m-0">KDS — Painel da Cozinha</h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase">
              AO VIVO
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-red-600 text-white">Fila Ativa ({totalFila})</span>
            <span className="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-200">Novos {totalNovos}</span>
            <span className="px-2.5 py-1 rounded-lg bg-stone-800 text-amber-300">Preparando {totalPreparo}</span>
            <span className="px-2.5 py-1 rounded-lg bg-stone-800 text-emerald-300">Prontos {totalProntos}</span>
          </div>
        </div>

        {totalFila === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
            Nenhum pedido na fila da cozinha no momento. Novos pedidos de Delivery, Balcão ou Mesas aparecem aqui automaticamente.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {/* Cards de Delivery / Retirada */}
            {pedidosDeliveryKds.map((ped) => {
              const ehNovo = ped.status === 'pendente';
              const ehPreparo = ped.status === 'em_separacao';
              const ehRetirada =
                String(ped.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada') ||
                (ped as any).tipoEntrega === 'retirada';
              return (
                <div
                  key={`kds_del_${ped.id}`}
                  className="bg-white rounded-2xl border border-stone-200 shadow-xs p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-black text-stone-900">
                            Pedido #{ped.numeroPedido || ped.id.slice(-4)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              ehRetirada
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {ehRetirada ? '🛍️ RETIRADA' : '🛵 DELIVERY'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                          Cliente: <strong>{ped.cliente?.nome || 'Cliente'}</strong>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {ped.hora || '--:--'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {ped.itens.map((it, idx) => (
                        <div
                          key={`${ped.id}_it_${idx}`}
                          className="p-2 rounded-xl bg-stone-50 border border-stone-200/80 text-xs"
                        >
                          <div className="flex items-start gap-1.5 font-black text-stone-900 uppercase">
                            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] shrink-0">
                              {it.quantidade}x
                            </span>
                            <span className="leading-snug">{it.nome}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {ped.observacao && (
                      <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800 uppercase">
                        Obs Pedido: {ped.observacao}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                    {onImprimirPedidoDelivery && (
                      <button
                        type="button"
                        onClick={() => onImprimirPedidoDelivery(ped)}
                        className="p-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                        title="Imprimir ticket da cozinha"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    )}
                    {ehNovo ? (
                      <button
                        type="button"
                        onClick={() => onAtualizarStatusDelivery(ped.id, 'em_separacao')}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Flame className="w-4 h-4" />
                        <span>INICIAR PREPARO</span>
                      </button>
                    ) : ehPreparo ? (
                      <button
                        type="button"
                        onClick={() => onAtualizarStatusDelivery(ped.id, 'pronto')}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>MARCAR COMO PRONTO</span>
                      </button>
                    ) : (
                      <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black text-center">
                        ✓ PRONTO P/ ENTREGA
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Cards de Mesas / Comandas */}
            {comandasKds.map((cmd) => {
              const st = cmd.statusCozinha || 'novo';
              return (
                <div
                  key={`kds_cmd_${cmd.id}`}
                  className="bg-white rounded-2xl border border-stone-200 shadow-xs p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-black text-stone-900">
                            Comanda #{String(cmd.numeroComanda).padStart(4, '0')}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-stone-900 text-white text-[10px] font-black uppercase">
                            {cmd.mesaOuReferencia || 'SALÃO'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                          Cliente: <strong>{cmd.nomeCliente}</strong>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-stone-100 text-stone-700 text-[10px] font-black shrink-0">
                        {new Date(cmd.abertaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {cmd.itens.map((it) => (
                        <div
                          key={it.id}
                          className="p-2 rounded-xl bg-stone-50 border border-stone-200/80 text-xs"
                        >
                          <div className="flex items-start gap-1.5 font-black text-stone-900 uppercase">
                            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] shrink-0">
                              {it.quantidade}x
                            </span>
                            <span className="leading-snug">{it.nome}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                    {onImprimirComandaMesa && (
                      <button
                        type="button"
                        onClick={() => onImprimirComandaMesa(cmd)}
                        className="p-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                        title="Imprimir comanda da cozinha"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    )}
                    {st === 'novo' ? (
                      <button
                        type="button"
                        onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'em_preparo' })}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Flame className="w-4 h-4" />
                        <span>INICIAR PREPARO</span>
                      </button>
                    ) : st === 'em_preparo' ? (
                      <button
                        type="button"
                        onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'pronto' })}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>MARCAR COMO PRONTO</span>
                      </button>
                    ) : (
                      <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black text-center">
                        ✓ PRONTO P/ SERVIR
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // MODO 01: MESAS & COMANDAS (FOTOS 6, 7, 8, 9 ATENDEJÁ)
  // =========================================================
  const mesaAtivaObj = mesaSelecionadaNum
    ? mesasLista.find((m) => m.num === mesaSelecionadaNum) || null
    : null;

  // Tela de lançamento de pedido dentro da Mesa (Fotos 8 e 9)
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva && lancandoPedidoMesa) {
    const cmd = mesaAtivaObj.comandaAtiva;
    return (
      <div className="space-y-3">
        <div className="bg-stone-900 text-white rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setLancandoPedidoMesa(false)}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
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
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVisaoCardapioMesa('lista')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                visaoCardapioMesa === 'lista' ? 'bg-amber-500 text-stone-950' : 'bg-white/10 text-white'
              }`}
              title="Modo Lista"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setVisaoCardapioMesa('cards')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                visaoCardapioMesa === 'cards' ? 'bg-amber-500 text-stone-950' : 'bg-white/10 text-white'
              }`}
              title="Modo Cards"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-stone-900 rounded-2xl p-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={buscaCardapioMesa}
              onChange={(e) => setBuscaCardapioMesa(e.target.value)}
              placeholder="Buscar por nome ou código..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white placeholder:text-stone-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {categoriasCardapio.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatCardapioMesa(cat)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {produtosFiltradosMesa.map((p) => {
              const custom = produtoEhCustomizavel(p);
              return (
                <div
                  key={p.codigo}
                  className="bg-white rounded-2xl border border-stone-200 p-3 flex items-center gap-3 shadow-2xs"
                >
                  <div className="w-20 h-20 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                    {p.foto ? (
                      <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xl">🍕</span>
                    )}
                    {custom && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                        {p.tipoFood === 'pizza' ? 'PIZZA' : p.tipoFood === 'acai' ? 'AÇAÍ' : 'MONTAR'}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-stone-900 truncate">{p.nome}</span>
                        <span className="text-[10px] font-mono text-stone-400 shrink-0">{p.codigo}</span>
                      </div>
                      {(p.descricaoFood || p.descricao) && (
                        <p className="text-[11px] text-stone-500 line-clamp-2 m-0 mt-0.5">
                          {p.descricaoFood || p.descricao}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-amber-600 font-mono leading-none">
                          R$ {Number(p.preco_venda || 0).toFixed(2).replace('.', ',')}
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
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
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
              return (
                <div
                  key={p.codigo}
                  className="bg-white rounded-xl border border-stone-200 px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-stone-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {p.foto ? (
                        <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                      ) : (
                        <span>🍕</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-stone-900 truncate">{p.nome}</span>
                        {custom && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[9px] font-black uppercase">
                            {p.tipoFood || 'MONTAR'}
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-stone-400">#{p.codigo}</span>
                      </div>
                      <div className="text-xs font-black text-amber-600 font-mono">
                        R$ {Number(p.preco_venda || 0).toFixed(2).replace('.', ',')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      custom ? onAbrirMontadorParaMesa(p, cmd) : onAdicionarDiretoNaMesa(p, cmd)
                    }
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                  >
                    {custom ? 'Montar' : '+'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Tela de Detalhe da Mesa Ocupada (Foto 7)
  if (mesaAtivaObj && mesaAtivaObj.comandaAtiva) {
    const cmd = mesaAtivaObj.comandaAtiva;
    return (
      <div className="space-y-4">
        <div className="bg-stone-900 text-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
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
          {onImprimirComandaMesa && (
            <button
              type="button"
              onClick={() => onImprimirComandaMesa(cmd)}
              className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div>
            <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-black uppercase mr-2">
              MESA OCUPADA
            </span>
            <span className="text-xs text-stone-500">
              Aberta às {new Date(cmd.abertaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <div className="text-xs text-stone-700 mt-1">
              Cliente / Responsável: <strong>{cmd.nomeCliente}</strong>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase text-stone-400">Total Consumido</div>
            <div className="text-2xl font-black font-mono text-stone-900">
              R$ {Number(cmd.valorTotal || 0).toFixed(2).replace('.', ',')}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setLancandoPedidoMesa(true)}
            className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ Novo Pedido</span>
          </button>
          <button
            type="button"
            onClick={() => onIrParaCaixa?.(cmd.id)}
            className="py-3 px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
          >
            💲 Ver Conta / Receber no Caixa
          </button>
          <button
            type="button"
            onClick={() =>
              onAtualizarComanda({ ...cmd, pedindoConta: !cmd.pedindoConta })
            }
            className={`py-3 px-4 rounded-xl text-xs font-black cursor-pointer ${
              cmd.pedindoConta
                ? 'bg-amber-100 border border-amber-400 text-amber-900'
                : 'bg-amber-500 hover:bg-amber-600 text-stone-950'
            }`}
          >
            {cmd.pedindoConta ? '✓ Conta Solicitada' : '🕒 Pedir Conta'}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2">
          <h4 className="text-xs font-black uppercase text-stone-500 m-0">
            Itens Lançados na Comanda ({cmd.itens.length})
          </h4>
          {cmd.itens.length === 0 ? (
            <p className="text-xs text-stone-500 py-4 text-center m-0">
              Nenhum item lançado ainda. Clique em <strong>+ Novo Pedido</strong> para lançar pizzas, lanches, açaí ou bebidas.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {cmd.itens.map((it) => (
                <div key={it.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-stone-900">
                      {it.quantidade}x {it.nome}
                    </span>
                    <span className="text-[10px] text-stone-400 ml-2">{it.adicionadoEm}</span>
                  </div>
                  <span className="font-mono font-black text-stone-800">
                    R$ {it.subtotal.toFixed(2).replace('.', ',')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Grid de Mesas (Foto 6)
  const qtdLivres = mesasLista.filter((m) => m.statusMesa === 'livre').length;
  const qtdOcupadas = mesasLista.filter((m) => m.statusMesa === 'ocupada').length;
  const qtdFechar = mesasLista.filter((m) => m.statusMesa === 'fechar').length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-1.5 flex-wrap text-xs font-bold">
          <button
            type="button"
            onClick={() => setFiltroMesas('todas')}
            className={`px-3 py-1.5 rounded-xl cursor-pointer ${
              filtroMesas === 'todas' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            Todas ({mesasLista.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroMesas('livre')}
            className={`px-3 py-1.5 rounded-xl cursor-pointer ${
              filtroMesas === 'livre'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            ● Livre ({qtdLivres})
          </button>
          <button
            type="button"
            onClick={() => setFiltroMesas('ocupada')}
            className={`px-3 py-1.5 rounded-xl cursor-pointer ${
              filtroMesas === 'ocupada'
                ? 'bg-red-600 text-white'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            ● Ocupada ({qtdOcupadas})
          </button>
          <button
            type="button"
            onClick={() => setFiltroMesas('fechar')}
            className={`px-3 py-1.5 rounded-xl cursor-pointer ${
              filtroMesas === 'fechar'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            ● Fechar ({qtdFechar})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={buscaMesa}
            onChange={(e) => setBuscaMesa(e.target.value)}
            placeholder="Buscar mesa ou cliente..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {mesasFiltradas.map((m) => {
          const ocupada = m.statusMesa === 'ocupada';
          const fechar = m.statusMesa === 'fechar';
          return (
            <div
              key={m.num}
              onClick={() => {
                if (m.comandaAtiva) {
                  setMesaSelecionadaNum(m.num);
                  setLancandoPedidoMesa(false);
                } else {
                  const nome = window.prompt(
                    `Abrir ${m.rotulo}\nInforme o nome do cliente (ou deixe "Mesa ${String(m.num).padStart(2, '0')}"):`,
                    `Cliente ${m.rotulo}`
                  );
                  if (!nome || !nome.trim()) return;
                  onAbrirMesa(m.num, nome.trim());
                  setMesaSelecionadaNum(m.num);
                  setLancandoPedidoMesa(true);
                }
              }}
              className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 min-h-[148px] cursor-pointer transition shadow-2xs ${
                ocupada
                  ? 'bg-stone-950 border-stone-800 text-white hover:border-red-500'
                  : fechar
                  ? 'bg-amber-50 border-amber-400 text-stone-900 hover:border-amber-500'
                  : 'bg-white border-stone-200 text-stone-900 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className={`text-[10px] font-bold uppercase ${ocupada ? 'text-stone-400' : 'text-stone-500'}`}>
                    MESA
                  </div>
                  <div className="text-2xl font-black leading-none">{String(m.num).padStart(2, '0')}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
                    ocupada ? 'bg-stone-800 text-stone-300' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  <Users className="w-3 h-3" />4
                </span>
              </div>

              <div>
                <span
                  className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                    ocupada
                      ? 'bg-red-600 text-white'
                      : fechar
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  ● {ocupada ? 'OCUPADA' : fechar ? 'FECHAR' : 'LIVRE'}
                </span>
                {m.comandaAtiva && (
                  <div className={`text-[11px] font-semibold mt-1 truncate ${ocupada ? 'text-stone-300' : 'text-stone-700'}`}>
                    {m.comandaAtiva.nomeCliente}
                  </div>
                )}
              </div>

              <div
                className={`pt-2 border-t flex items-center justify-between text-xs font-bold ${
                  ocupada ? 'border-stone-800' : 'border-stone-200/70'
                }`}
              >
                {m.comandaAtiva ? (
                  <>
                    <span className={ocupada ? 'text-stone-400' : 'text-stone-500'}>Total:</span>
                    <span className={`font-mono font-black ${ocupada ? 'text-amber-400' : 'text-stone-900'}`}>
                      R$ {Number(m.comandaAtiva.valorTotal || 0).toFixed(2).replace('.', ',')}
                    </span>
                  </>
                ) : (
                  <span className="text-emerald-700 flex items-center gap-1 text-[11px]">
                    <Plus className="w-3.5 h-3.5" />
                    Abrir Comanda
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
