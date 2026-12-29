import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, Trash2, X } from 'lucide-react';
import type { ItemEstoque, ItemPedidoDelivery, PedidoDelivery } from '../../types';
import { obterPrecoEfetivoFood } from '../FoodCatalogoAdminPanel';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

export interface FoodEditarPedidoDeliveryModalProps {
  pedido: PedidoDelivery;
  estoque: ItemEstoque[];
  onFechar: () => void;
  onSalvar: (pedidoAtualizado: PedidoDelivery) => void;
}

export const FoodEditarPedidoDeliveryModal: React.FC<FoodEditarPedidoDeliveryModalProps> = ({
  pedido,
  estoque,
  onFechar,
  onSalvar,
}) => {
  const [itens, setItens] = useState<ItemPedidoDelivery[]>(() =>
    (pedido.itens || []).map((it) => ({ ...it }))
  );
  const [taxaEntrega, setTaxaEntrega] = useState(String(pedido.taxaEntrega ?? 0));
  const [formaPagamento, setFormaPagamento] = useState(pedido.formaPagamento);
  const [observacao, setObservacao] = useState(pedido.observacao || '');
  const [buscaProd, setBuscaProd] = useState('');

  // Preserva eventual desconto de cupom/cashback já embutido no pedido original
  const descontoOriginal = useMemo(() => {
    const esperadoSemDesc = Number(pedido.subtotal || 0) + Number(pedido.taxaEntrega || 0);
    return Math.max(0, Number((esperadoSemDesc - Number(pedido.valorTotal || 0)).toFixed(2)));
  }, [pedido.subtotal, pedido.taxaEntrega, pedido.valorTotal]);

  const subtotalNovo = useMemo(
    () =>
      Number(
        itens
          .reduce((acc, it) => acc + Number(it.preco_unitario || 0) * Number(it.quantidade || 0), 0)
          .toFixed(2)
      ),
    [itens]
  );
  const taxaNova = Math.max(0, Number(String(taxaEntrega).replace(',', '.')) || 0);
  const totalNovo = Math.max(0, Number((subtotalNovo + taxaNova - descontoOriginal).toFixed(2)));

  const resultadosEstoque = useMemo(() => {
    const q = buscaProd.trim().toLowerCase();
    return estoque
      .filter((p) => p && p.ativoFood !== false)
      .filter((p) => {
        if (!q) return true;
        return (
          String(p.nome || '').toLowerCase().includes(q) ||
          String(p.codigo || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [estoque, buscaProd]);

  const alterarQtd = (idx: number, delta: number) => {
    setItens((prev) =>
      prev
        .map((it, i) => {
          if (i !== idx) return it;
          const novaQtd = Math.max(0, Number(it.quantidade || 0) + delta);
          return {
            ...it,
            quantidade: novaQtd,
            subtotal: Number((novaQtd * Number(it.preco_unitario || 0)).toFixed(2)),
          };
        })
        .filter((it) => it.quantidade > 0)
    );
  };

  const adicionarItem = (prod: ItemEstoque) => {
    setItens((prev) => {
      const idxExist = prev.findIndex(
        (it) => it.codigo && prod.codigo && it.codigo === prod.codigo && it.nome === prod.nome
      );
      if (idxExist !== -1) {
        return prev.map((it, i) => {
          if (i !== idxExist) return it;
          const novaQtd = Number(it.quantidade || 0) + 1;
          return {
            ...it,
            quantidade: novaQtd,
            subtotal: Number((novaQtd * Number(it.preco_unitario || 0)).toFixed(2)),
          };
        });
      }
      const precoEfetivo = Number(obterPrecoEfetivoFood(prod) || 0);
      return [
        ...prev,
        {
          codigo: prod.codigo,
          nome: prod.nome,
          quantidade: 1,
          preco_unitario: precoEfetivo,
          preco_custo: Number(prod.preco_custo || 0),
          subtotal: precoEfetivo,
          foto: prod.foto,
        },
      ];
    });
  };

  const handleConfirmar = () => {
    if (itens.length === 0) return;
    onSalvar({
      ...pedido,
      itens,
      subtotal: subtotalNovo,
      taxaEntrega: taxaNova,
      valorTotal: totalNovo,
      formaPagamento,
      trocoPara: formaPagamento === 'dinheiro' ? pedido.trocoPara : undefined,
      observacao: observacao.trim().slice(0, 1000),
    });
    onFechar();
  };

  return (
    <div
      className="fixed inset-0 z-[100150] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="bg-white w-full max-w-2xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="bg-stone-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-black m-0 truncate">
              Editar Pedido #{String(pedido.numeroPedido || 0).padStart(4, '0')}
            </h3>
            <p className="text-[11px] text-stone-400 m-0 truncate">
              {pedido.cliente?.nome || 'Cliente'}
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4 text-xs">
          <div className="space-y-2">
            <h4 className="font-black uppercase text-stone-800 m-0">Itens do Pedido</h4>
            {itens.length === 0 ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold text-center">
                Adicione ao menos 1 item para salvar o pedido.
              </div>
            ) : (
              itens.map((it, idx) => (
                <div
                  key={`${it.codigo}_${idx}`}
                  className="p-2.5 rounded-xl border border-stone-200 bg-stone-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-stone-900 truncate">{it.nome}</div>
                    <div className="text-[11px] font-mono text-stone-500">
                      {formatarBRL(it.preco_unitario)} un
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => alterarQtd(idx, -1)}
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono font-black">{it.quantidade}</span>
                      <button
                        type="button"
                        onClick={() => alterarQtd(idx, 1)}
                        className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-stone-900 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-right font-mono font-black text-stone-900 whitespace-nowrap">
                        {formatarBRL(it.subtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItens((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 sm:p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaProd}
                onChange={(e) => setBuscaProd(e.target.value)}
                placeholder="Adicionar produto do cardápio..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
              {resultadosEstoque.map((prod) => (
                <button
                  key={prod.codigo}
                  type="button"
                  onClick={() => adicionarItem(prod)}
                  className="p-2 rounded-lg bg-white hover:bg-emerald-50 border border-stone-200 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-bold text-stone-800 truncate">{prod.nome}</span>
                  <span className="font-mono font-black text-emerald-700 shrink-0">
                    + {formatarBRL(obterPrecoEfetivoFood(prod))}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-600 mb-1">Taxa de Entrega (R$)</label>
              <input
                type="text"
                value={taxaEntrega}
                onChange={(e) => setTaxaEntrega(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-600 mb-1">Forma de Pagamento</label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold"
              >
                <option value="pix">PIX</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao_credito">Cartão Crédito</option>
                <option value="cartao_debito">Cartão Débito</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-stone-600 mb-1">Observações</label>
            <textarea
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
            />
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-stone-50 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs space-y-0.5">
            <div className="text-stone-500">
              Subtotal: <strong className="font-mono">{formatarBRL(subtotalNovo)}</strong> • Taxa:{' '}
              <strong className="font-mono">{formatarBRL(taxaNova)}</strong>
              {descontoOriginal > 0 && (
                <span> • Desc.: <strong className="font-mono text-emerald-700">-{formatarBRL(descontoOriginal)}</strong></span>
              )}
            </div>
            <div className="text-base font-black text-stone-900 font-mono">
              Total: {formatarBRL(totalNovo)}
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onFechar}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-xs font-bold text-stone-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={itens.length === 0}
              onClick={handleConfirmar}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
            >
              Salvar Alterações
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
