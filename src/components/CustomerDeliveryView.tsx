import React, { useMemo } from 'react';
import {
  ItemEstoque,
  Supermercado,
  PedidoDelivery,
  ConfiguracaoDelivery,
  normalizarSlugLoja,
} from '../types';
import { CardapioClienteDeliveryModal } from './CardapioClienteDeliveryModal';
import { UnrecognizedLinkView } from './UnrecognizedLinkView';
import { DEFAULT_CONFIG_DELIVERY } from '../utils/deliveryHorarios';

export interface CustomerDeliveryViewProps {
  lojaSlug: string;
  lojas?: Supermercado[];
  estoque?: ItemEstoque[];
  onCriarPedido?: (pedido: PedidoDelivery, opcoes?: { jaSalvoServidor?: boolean }) => void;
  pedidos?: PedidoDelivery[];
  configDelivery?: ConfiguracaoDelivery;
  obterFotoProduto?: (codigo: string, fotoFallback?: string) => string;
  obterNomeProduto?: (codigo: string, nomeFallback?: string) => string;
  onTrocarParaFuncionario?: () => void;
  carregando?: boolean;
  carregandoLoja?: boolean;
}

export const CustomerDeliveryView: React.FC<CustomerDeliveryViewProps> = ({
  lojaSlug,
  lojas = [],
  estoque = [],
  onCriarPedido,
  pedidos = [],
  configDelivery,
  obterFotoProduto,
  obterNomeProduto,
  onTrocarParaFuncionario,
  carregando = false,
  carregandoLoja = false,
}) => {
  const lojaAtiva = useMemo(() => {
    const slugLimpo = (lojaSlug || '').trim().toLowerCase();
    if (!slugLimpo) return null;

    const encontrada = lojas.find(
      (l) =>
        l.id.toLowerCase() === slugLimpo ||
        (l.slug && l.slug.toLowerCase() === slugLimpo) ||
        normalizarSlugLoja(l.nome) === slugLimpo
    );

    return encontrada || null;
  }, [lojaSlug, lojas]);

  const aguardandoLoja = carregandoLoja || (!lojaAtiva && carregando);

  if (aguardandoLoja) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-slate-700 flex flex-col items-center justify-center p-6 select-none font-sans">
        <div
          className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-slate-600 animate-spin mb-4"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-slate-800">Carregando cardápio...</p>
        <p className="text-xs text-slate-500 mt-1">Aguarde um instante...</p>
      </div>
    );
  }

  if (!lojaAtiva) {
    return <UnrecognizedLinkView />;
  }

  return (
    <CardapioClienteDeliveryModal
      visivel={true}
      modoTelaCheia={true}
      onFechar={() => {}}
      estoque={estoque}
      loja={lojaAtiva}
      configDelivery={configDelivery || DEFAULT_CONFIG_DELIVERY}
      onCriarPedido={(novoPedido, opcoes) => {
        if (onCriarPedido) onCriarPedido(novoPedido, opcoes);
      }}
      pedidosExistentes={[]}
      obterFotoProduto={obterFotoProduto}
      obterNomeProduto={obterNomeProduto}
      carregando={carregando}
    />
  );
};

export default CustomerDeliveryView;
