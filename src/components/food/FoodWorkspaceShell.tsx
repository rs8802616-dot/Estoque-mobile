import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bike,
  Check,
  ChefHat,
  CreditCard,
  Crown,
  FileText,
  Layers,
  LogOut,
  Plus,
  Printer,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  ComandaLocal,
  ConfiguracaoDelivery,
  FoodExtraOption,
  FoodSizeOption,
  ItemEstoque,
  PedidoDelivery,
  SessaoCaixaTurno,
  StatusPedidoDelivery,
  Supermercado,
  Venda,
} from '../../types';
import { FoodKdsMesasSection } from './FoodKdsMesasSection';
import { FoodCatalogoAdminPanel } from '../FoodCatalogoAdminPanel';
import { FoodCustomizerModal, type ResultadoCustomizacaoFood } from '../FoodCustomizerModal';
import { correspondeBusca } from '../../utils/buscaUtils';

export interface FoodWorkspaceShellProps {
  loja: Supermercado | null;
  perfilAtivo: string | null;
  nomeOperador: string;
  listaLojasMaster?: Supermercado[];
  onTrocarLojaMaster?: (lojaId: string) => void;
  estoque: ItemEstoque[];
  comandas: ComandaLocal[];
  pedidosDelivery: PedidoDelivery[];
  vendas: Venda[];
  sessaoCaixa: SessaoCaixaTurno | null;
  configDelivery: ConfiguracaoDelivery;
  onSalvarConfigDelivery: (nova: ConfiguracaoDelivery) => void;
  onSalvarProdutoFood: (item: ItemEstoque, editandoCodigo?: string) => Promise<void> | void;
  onExcluirProdutoFood: (item: ItemEstoque) => Promise<void> | void;
  onAbrirMesa: (numeroMesa: number, nomeCliente: string) => ComandaLocal;
  onAtualizarComanda: (comanda: ComandaLocal) => void;
  onFecharComanda: (
    comandaId: string,
    formaPagamento: 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado',
    valorRecebido?: number
  ) => void;
  onRegistrarPedidoBalcao: (dados: {
    itens: { codigo: string; nome: string; quantidade: number; preco_unitario: number; detalhe?: string }[];
    modalidade: 'retirada' | 'mesa';
    nomeCliente: string;
    telefone: string;
    formaPagamento: 'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'pagar_retirada';
    observacao: string;
  }) => void;
  onAtualizarStatusDelivery: (id: string, novoStatus: StatusPedidoDelivery) => void;
  onAbrirModalCaixa: () => void;
  onAbrirCardapioCliente: () => void;
  onAbrirRelatorios: () => void;
  onAbrirGraficos: () => void;
  onAbrirEquipe: () => void;
  onAbrirConfigDeliveryModal: () => void;
  onAbrirFiscal: () => void;
  onAbrirPainelMaster?: () => void;
  onImprimirComandaMesa?: (comanda: ComandaLocal) => void;
  onImprimirPedidoDelivery?: (pedido: PedidoDelivery) => void;
  onSair: () => void;
}

export const FoodWorkspaceShell: React.FC<FoodWorkspaceShellProps> = ({
  loja,
  perfilAtivo,
  nomeOperador,
  listaLojasMaster = [],
  onTrocarLojaMaster,
  estoque,
  comandas,
  pedidosDelivery,
  vendas,
  sessaoCaixa,
  configDelivery,
  onSalvarConfigDelivery,
  onSalvarProdutoFood,
  onExcluirProdutoFood,
  onAbrirMesa,
  onAtualizarComanda,
  onFecharComanda,
  onRegistrarPedidoBalcao,
  onAtualizarStatusDelivery,
  onAbrirModalCaixa,
  onAbrirCardapioCliente,
  onAbrirRelatorios,
  onAbrirGraficos,
  onAbrirEquipe,
  onAbrirConfigDeliveryModal,
  onAbrirFiscal,
  onAbrirPainelMaster,
  onImprimirComandaMesa,
  onImprimirPedidoDelivery,
  onSair,
}) => {
  const [moduloAtivo, setModuloAtivo] = useState<'mesas' | 'cozinha' | 'caixa' | 'admin'>('caixa');
  const [subAbaCaixa, setSubAbaCaixa] = useState<'comandas' | 'balcao' | 'producao'>('comandas');
  const [subAbaAdmin, setSubAbaAdmin] = useState<'cardapio' | 'opcoes' | 'mesas'>('cardapio');

  // Estados do Caixa — Conferência & Fechamento
  const [selecionadoCaixa, setSelecionadoCaixa] = useState<
    { tipo: 'comanda'; id: string } | { tipo: 'delivery'; id: string } | null
  >(null);
  const [filtroComandasCol, setFiltroComandasCol] = useState<'todas' | 'fechar'>('todas');
  const [buscaComandaCol, setBuscaComandaCol] = useState('');
  const [filtroDeliveryCol, setFiltroDeliveryCol] = useState<'ativos' | 'novos' | 'preparo' | 'caminho'>('ativos');
  const [buscaDeliveryCol, setBuscaDeliveryCol] = useState('');
  const [formaPgtoFechamento, setFormaPgtoFechamento] = useState<'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito'>('pix');

  // Estados de Produção (Aba 3 do Caixa)
  const [canalProducao, setCanalProducao] = useState<'todos' | 'delivery' | 'retirada' | 'mesas'>('todos');

  // Estados de Pedido no Balcão (Aba 2 do Caixa — Foto 3)
  const [buscaBalcao, setBuscaBalcao] = useState('');
  const [catBalcao, setCatBalcao] = useState('Todas');
  const [modalidadeBalcao, setModalidadeBalcao] = useState<'retirada' | 'mesa'>('retirada');
  const [clienteBalcao, setClienteBalcao] = useState('');
  const [telBalcao, setTelBalcao] = useState('');
  const [pgtoBalcao, setPgtoBalcao] = useState<'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'pagar_retirada'>('pix');
  const [obsBalcao, setObsBalcao] = useState('');
  const [itensBalcao, setItensBalcao] = useState<
    { id: string; codigo: string; nome: string; quantidade: number; preco_unitario: number; detalhe?: string }[]
  >([]);

  // Customizer compartilhado (Balcão ou Mesa)
  const [customizerAlvo, setCustomizerAlvo] = useState<{
    produto: ItemEstoque;
    destino: { tipo: 'balcao' } | { tipo: 'mesa'; comanda: ComandaLocal };
  } | null>(null);

  const caixaAberto = sessaoCaixa?.status === 'aberto';
  const comandasAbertas = useMemo(() => comandas.filter((c) => c.status === 'aberta'), [comandas]);
  const ehPedidoRetirada = (p: PedidoDelivery) =>
    String(p.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada') ||
    (p as any).tipoEntrega === 'retirada';

  const pedidosDeliveryAtivos = useMemo(
    () =>
      pedidosDelivery.filter(
        (p) =>
          !ehPedidoRetirada(p) &&
          (p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto' || p.status === 'saiu_para_entrega')
      ),
    [pedidosDelivery]
  );
  const pedidosRetiradaAtivos = useMemo(
    () =>
      pedidosDelivery.filter(
        (p) =>
          ehPedidoRetirada(p) &&
          (p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto')
      ),
    [pedidosDelivery]
  );

  const filaCozinhaCount =
    pedidosDelivery.filter((p) => p.status === 'pendente' || p.status === 'em_separacao').length +
    comandasAbertas.filter((c) => c.itens.length > 0 && c.statusCozinha !== 'pronto').length;

  const produtosUnicos = useMemo(() => {
    const mapa = new Map<string, ItemEstoque>();
    estoque.forEach((p) => {
      const cod = String(p.codigo || '').trim();
      if (cod && !mapa.has(cod)) mapa.set(cod, p);
    });
    return Array.from(mapa.values());
  }, [estoque]);

  const categoriasBalcao = useMemo(() => {
    const cats = Array.from(
      new Set(produtosUnicos.map((p) => String(p.categoria || 'Geral').trim()).filter(Boolean))
    );
    return ['Todas', ...cats];
  }, [produtosUnicos]);

  const produtosBalcaoFiltrados = useMemo(() => {
    return produtosUnicos.filter((p) => {
      if (catBalcao !== 'Todas' && String(p.categoria || 'Geral').trim() !== catBalcao) return false;
      if (buscaBalcao.trim()) {
        return correspondeBusca(buscaBalcao, p.nome, p.codigo, p.categoria);
      }
      return true;
    });
  }, [produtosUnicos, catBalcao, buscaBalcao]);

  const saboresPizza = useMemo(
    () =>
      produtosUnicos
        .filter((p) => p.tipoFood === 'pizza' || String(p.categoria || '').toLowerCase().includes('pizza'))
        .map((p) => p.nome),
    [produtosUnicos]
  );

  const produtoCustomizavel = (p: ItemEstoque) =>
    Boolean(
      p.isCustomizavel ||
        (Array.isArray(p.tamanhosFood) && p.tamanhosFood.length > 0) ||
        (Array.isArray(p.bordasFood) && p.bordasFood.length > 0) ||
        (Array.isArray(p.adicionaisFood) && p.adicionaisFood.length > 0)
    );

  // Resumo financeiro do caixa (hoje)
  const resumoCaixa = useMemo(() => {
    const hojeStr = new Date().toISOString().slice(0, 10);
    const vendasHoje = vendas.filter((v) => v.status !== 'estornada' && String(v.data || '').startsWith(hojeStr));
    const somar = (fp: string) =>
      vendasHoje
        .filter((v) => v.formaPagamento === fp)
        .reduce((acc, v) => acc + (Number(v.valorTotal) || 0), 0);
    return {
      dinheiro: somar('dinheiro'),
      pix: somar('pix'),
      debito: somar('cartao_debito'),
      credito: somar('cartao_credito'),
    };
  }, [vendas]);

  const handleConfirmarCustomizer = (res: ResultadoCustomizacaoFood) => {
    const alvo = customizerAlvo;
    setCustomizerAlvo(null);
    if (!alvo) return;
    const nomeFinal = res.detalheCustomizacao
      ? `${res.nomeExibicao} (${res.detalheCustomizacao})`
      : res.nomeExibicao;

    if (alvo.destino.tipo === 'balcao') {
      setItensBalcao((prev) => [
        ...prev,
        {
          id: `bal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          codigo: res.produto.codigo,
          nome: nomeFinal,
          quantidade: res.quantidade,
          preco_unitario: res.precoUnitario,
          detalhe: res.detalheCustomizacao,
        },
      ]);
      return;
    }

    const cmd = alvo.destino.comanda;
    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const novoItem = {
      id: `itcmd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      codigo: res.produto.codigo,
      nome: nomeFinal,
      quantidade: res.quantidade,
      preco_unitario: res.precoUnitario,
      preco_custo: Number(res.produto.preco_custo || 0),
      subtotal: Number((res.precoUnitario * res.quantidade).toFixed(2)),
      lote: res.produto.lote || 'PROD_INTERNA',
      validade: res.produto.validade || '2099-12-31',
      tipoCadastro: res.produto.tipoCadastro,
      estoqueIlimitado: true,
      detalheCustomizacao: res.detalheCustomizacao,
      adicionadoEm: agoraHora,
    };
    const novosItens = [...cmd.itens, novoItem];
    const subtotal = novosItens.reduce((acc, it) => acc + it.subtotal, 0);
    const desconto = Math.min(subtotal, Number(cmd.desconto) || 0);
    onAtualizarComanda({
      ...cmd,
      itens: novosItens,
      statusCozinha: 'novo',
      valorTotal: Number((subtotal - desconto).toFixed(2)),
    });
  };

  const adicionarDiretoNaMesa = (prod: ItemEstoque, cmd: ComandaLocal) => {
    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const precoUnit = Number(prod.preco_venda) || 0;
    const novosItens = [
      ...cmd.itens,
      {
        id: `itcmd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        codigo: prod.codigo,
        nome: prod.nome,
        quantidade: 1,
        preco_unitario: precoUnit,
        preco_custo: Number(prod.preco_custo || 0),
        subtotal: precoUnit,
        lote: prod.lote || 'PROD_INTERNA',
        validade: prod.validade || '2099-12-31',
        tipoCadastro: prod.tipoCadastro,
        estoqueIlimitado: true,
        adicionadoEm: agoraHora,
      },
    ];
    const subtotal = novosItens.reduce((acc, it) => acc + it.subtotal, 0);
    const desconto = Math.min(subtotal, Number(cmd.desconto) || 0);
    onAtualizarComanda({
      ...cmd,
      itens: novosItens,
      statusCozinha: 'novo',
      valorTotal: Number((subtotal - desconto).toFixed(2)),
    });
  };

  // Opções & Bordas globais da loja (Aba 04 ADMIN -> Opções & Bordas — Foto 10)
  const tamanhosGlobais: FoodSizeOption[] = configDelivery.tamanhosFoodPadrao || [
    { id: 'P', nome: 'Broto (4 fatias)', detalhe: '4 fatias • Até 1 sabor', maxSabores: 1, multiplicador: 0.7 },
    { id: 'M', nome: 'Média (6 fatias)', detalhe: '6 fatias • Até 2 sabores', maxSabores: 2, multiplicador: 0.85 },
    { id: 'G', nome: 'Grande (8 fatias)', detalhe: '8 fatias • Até 2 sabores', maxSabores: 2, multiplicador: 1 },
    { id: 'GG', nome: 'Gigante (12 fatias)', detalhe: '12 fatias • Até 3 sabores', maxSabores: 3, multiplicador: 1.25 },
  ];
  const bordasGlobais: FoodExtraOption[] = configDelivery.bordasFoodPadrao || [
    { nome: 'Sem borda', preco: 0 },
    { nome: 'Borda Catupiry', preco: 8 },
    { nome: 'Borda Cheddar', preco: 8 },
    { nome: 'Borda Chocolate', preco: 10 },
    { nome: 'Borda Vulcão Catupiry', preco: 14 },
  ];
  const adicionaisGlobais: FoodExtraOption[] = configDelivery.adicionaisFoodPadrao || [
    { nome: 'Bacon crocante', preco: 6 },
    { nome: 'Milho verde', preco: 3.5 },
    { nome: 'Cheddar cremoso', preco: 4 },
    { nome: 'Catupiry extra', preco: 5 },
  ];

  const comandaSelecionadaObj =
    selecionadoCaixa?.tipo === 'comanda'
      ? comandasAbertas.find((c) => c.id === selecionadoCaixa.id) || null
      : null;
  const deliverySelecionadoObj =
    selecionadoCaixa?.tipo === 'delivery'
      ? pedidosDelivery.find((p) => p.id === selecionadoCaixa.id) || null
      : null;

  const totalBalcao = itensBalcao.reduce((acc, it) => acc + it.preco_unitario * it.quantidade, 0);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col">
      {/* BARRA SUPERIOR ALPHA HUB / ATENDEJÁ (FOTOS 2, 5, 6, 10) */}
      <header className="bg-stone-950 text-white border-b border-stone-800 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-red-600 via-amber-500 to-red-500 flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
            🍕
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black tracking-tight truncate leading-none">
              {loja?.marca || loja?.nome || 'ALPHA HUB'}
            </div>
            <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider mt-0.5 truncate">
              {perfilAtivo === 'dona_app' ? '👑 DONO DA PLATAFORMA (SAAS)' : `OPERADOR: ${nomeOperador}`}
            </div>
          </div>
        </div>

        {/* MÓDULOS 01 A 04 */}
        <nav className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setModuloAtivo('mesas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
              moduloAtivo === 'mesas'
                ? 'bg-red-700 text-white shadow-xs'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span className="text-amber-300 mr-1">01</span> MESAS
          </button>
          <button
            type="button"
            onClick={() => setModuloAtivo('cozinha')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer inline-flex items-center gap-1 ${
              moduloAtivo === 'cozinha'
                ? 'bg-red-700 text-white shadow-xs'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span className="text-amber-300">02</span> COZINHA ({filaCozinhaCount})
          </button>
          <button
            type="button"
            onClick={() => setModuloAtivo('caixa')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
              moduloAtivo === 'caixa'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span className="text-emerald-300 mr-1">03</span> CAIXA
          </button>
          <button
            type="button"
            onClick={() => setModuloAtivo('admin')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
              moduloAtivo === 'admin'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            <span className="text-purple-300 mr-1">04</span> ADMIN
          </button>
        </nav>

        {/* AÇÕES À DIREITA */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onAbrirCardapioCliente}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Bike className="w-3.5 h-3.5 text-amber-400" />
            <span>Delivery</span>
          </button>

          {perfilAtivo === 'dona_app' && listaLojasMaster.length > 0 && onTrocarLojaMaster && (
            <select
              value={loja?.id || ''}
              onChange={(e) => onTrocarLojaMaster(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-amber-500/40 text-xs font-bold text-amber-300 max-w-[160px]"
            >
              {listaLojasMaster.map((l) => (
                <option key={l.id} value={l.id}>
                  🏪 {l.nome}
                </option>
              ))}
            </select>
          )}

          {perfilAtivo === 'dona_app' && onAbrirPainelMaster && (
            <button
              type="button"
              onClick={onAbrirPainelMaster}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>+ Lojas</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSair}
            className="p-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-300 cursor-pointer"
            title="Sair / Trocar usuário"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* CORPO PRINCIPAL */}
      <main className="flex-1 p-3 sm:p-4 max-w-[1600px] w-full mx-auto space-y-4">
        {/* MÓDULO 01 & 02 */}
        {(moduloAtivo === 'mesas' || moduloAtivo === 'cozinha') && (
          <FoodKdsMesasSection
            modo={moduloAtivo}
            qtdMesas={configDelivery.qtdMesasFood || 12}
            estoque={estoque}
            comandas={comandas}
            pedidosDelivery={pedidosDelivery}
            onAbrirMesa={onAbrirMesa}
            onAtualizarComanda={onAtualizarComanda}
            onAbrirMontadorParaMesa={(prod, cmd) =>
              setCustomizerAlvo({ produto: prod, destino: { tipo: 'mesa', comanda: cmd } })
            }
            onAdicionarDiretoNaMesa={adicionarDiretoNaMesa}
            onAtualizarStatusDelivery={onAtualizarStatusDelivery}
            onImprimirComandaMesa={onImprimirComandaMesa}
            onImprimirPedidoDelivery={onImprimirPedidoDelivery}
            onIrParaCaixa={(cmdId) => {
              if (cmdId) setSelecionadoCaixa({ tipo: 'comanda', id: cmdId });
              setModuloAtivo('caixa');
              setSubAbaCaixa('comandas');
            }}
          />
        )}

        {/* MÓDULO 03: PAINEL DO CAIXA & PAGAMENTOS (FOTOS 1, 3, 4) */}
        {moduloAtivo === 'caixa' && (
          <div className="space-y-3">
            {/* Barra do Caixa */}
            <div className="bg-stone-900 text-white rounded-2xl p-3 sm:px-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600/25 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-black leading-tight">Painel do Caixa &amp; Pagamentos</div>
                    <div className="text-[11px] text-stone-400">
                      Operador: <strong className="text-stone-200">{nomeOperador}</strong> • Status do Caixa:{' '}
                      <strong className={caixaAberto ? 'text-emerald-400' : 'text-rose-400'}>
                        {caixaAberto ? 'ABERTO' : 'FECHADO'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onAbrirModalCaixa}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      caixaAberto
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {caixaAberto ? '🔒 Fechar / Gerenciar Caixa' : '🔓 Abrir Caixa'}
                  </button>
                </div>
              </div>

              {/* Sub-abas do Caixa */}
              <div className="flex items-center gap-2 flex-wrap border-t border-stone-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setSubAbaCaixa('comandas')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition ${
                    subAbaCaixa === 'comandas'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  💵 Comandas &amp; Mesas ({comandasAbertas.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubAbaCaixa('balcao')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition ${
                    subAbaCaixa === 'balcao'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  🧾 Pedido no Balcão
                </button>
                <button
                  type="button"
                  onClick={() => setSubAbaCaixa('producao')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition ${
                    subAbaCaixa === 'producao'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  🍳 Gestão de Pedidos &amp; Produção
                </button>
              </div>
            </div>

            {/* SUB-ABA 1: COMANDAS & MESAS — 4 COLUNAS (FOTO 1) */}
            {subAbaCaixa === 'comandas' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
                {/* Coluna 1: DELIVERY */}
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                        <Bike className="w-4 h-4 text-emerald-700" />
                        <span>DELIVERY ({pedidosDeliveryAtivos.length})</span>
                      </div>
                      <div className="text-[10px] text-stone-500">Entrega motoboy no endereço</div>
                    </div>
                    <button
                      type="button"
                      onClick={onAbrirCardapioCliente}
                      className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[10px] font-bold text-stone-700 cursor-pointer"
                    >
                      🔗 Cardápio
                    </button>
                  </div>

                  <div className="flex items-center gap-1 flex-wrap text-[10px] font-bold">
                    {([
                      { id: 'ativos', label: `Ativos (${pedidosDeliveryAtivos.length})` },
                      { id: 'novos', label: 'Novos' },
                      { id: 'preparo', label: 'Preparo' },
                      { id: 'caminho', label: 'A Caminho' },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFiltroDeliveryCol(f.id)}
                        className={`px-2 py-0.5 rounded-full cursor-pointer ${
                          filtroDeliveryCol === f.id
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white border border-stone-200 text-stone-600'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="search"
                    value={buscaDeliveryCol}
                    onChange={(e) => setBuscaDeliveryCol(e.target.value)}
                    placeholder="Buscar cliente, rua, fone..."
                    className="w-full px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs"
                  />

                  <div className="space-y-2 max-h-[540px] overflow-y-auto">
                    {pedidosDeliveryAtivos
                      .filter((p) => {
                        if (filtroDeliveryCol === 'novos' && p.status !== 'pendente') return false;
                        if (filtroDeliveryCol === 'preparo' && p.status !== 'em_separacao' && p.status !== 'pronto') return false;
                        if (filtroDeliveryCol === 'caminho' && p.status !== 'saiu_para_entrega') return false;
                        if (buscaDeliveryCol.trim()) {
                          return correspondeBusca(
                            buscaDeliveryCol,
                            p.enderecoEntrega?.logradouro,
                            p.cliente?.nome,
                            p.cliente?.telefone
                          );
                        }
                        return true;
                      })
                      .map((ped) => (
                        <div
                          key={ped.id}
                          onClick={() => setSelecionadoCaixa({ tipo: 'delivery', id: ped.id })}
                          className={`bg-white rounded-2xl border p-3 space-y-2 cursor-pointer transition ${
                            selecionadoCaixa?.id === ped.id
                              ? 'border-emerald-600 ring-2 ring-emerald-200'
                              : 'border-rose-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-stone-900">
                              #{ped.numeroPedido || ped.id.slice(-4)}{' '}
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] uppercase">
                                DELIVERY
                              </span>
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black uppercase">
                              {ped.status === 'pendente' ? '• NOVO' : ped.status.toUpperCase()}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-stone-800">{ped.cliente?.nome || 'Cliente'}</div>
                          <div className="text-[11px] text-stone-500 truncate">
                            {ped.enderecoEntrega
                              ? `${ped.enderecoEntrega.logradouro}, ${ped.enderecoEntrega.numero} - ${ped.enderecoEntrega.bairro}`
                              : ''}
                          </div>
                          <div className="text-[11px] text-stone-700 space-y-0.5 border-t border-stone-100 pt-1.5">
                            {ped.itens.slice(0, 3).map((it, i) => (
                              <div key={i} className="flex justify-between gap-1">
                                <span className="truncate">{it.quantidade}x {it.nome}</span>
                                <span className="font-mono font-bold shrink-0">
                                  R$ {(it.subtotal || it.preco_unitario * it.quantidade).toFixed(2).replace('.', ',')}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-stone-100">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                              <div className="text-[9px] font-bold text-emerald-800">TOTAL</div>
                              <div className="text-sm font-black font-mono text-emerald-900">
                                R$ {Number(ped.valorTotal || 0).toFixed(2).replace('.', ',')}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              {onImprimirPedidoDelivery && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onImprimirPedidoDelivery(ped);
                                  }}
                                  className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {ped.status === 'pendente' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAtualizarStatusDelivery(ped.id, 'em_separacao');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer"
                                >
                                  ✓ Confirmar
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Coluna 2: RETIRADA & BALCÃO */}
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-3 space-y-2.5">
                  <div>
                    <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-amber-700" />
                      <span>RETIRADA &amp; BALCÃO ({pedidosRetiradaAtivos.length})</span>
                    </div>
                    <div className="text-[10px] text-stone-500">Pedidos para retirar no balcão</div>
                  </div>
                  <div className="space-y-2 max-h-[540px] overflow-y-auto">
                    {pedidosRetiradaAtivos.length === 0 ? (
                      <div className="bg-white/70 rounded-xl border border-amber-200/70 p-6 text-center text-xs text-stone-500">
                        Nenhum pedido de retirada pendente.
                      </div>
                    ) : (
                      pedidosRetiradaAtivos.map((ped) => (
                        <div
                          key={ped.id}
                          onClick={() => setSelecionadoCaixa({ tipo: 'delivery', id: ped.id })}
                          className={`bg-white rounded-2xl border p-3 space-y-2 cursor-pointer transition ${
                            selecionadoCaixa?.id === ped.id
                              ? 'border-amber-600 ring-2 ring-amber-200'
                              : 'border-amber-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-stone-900">
                              #{ped.numeroPedido || ped.id.slice(-4)}{' '}
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] uppercase">
                                RETIRADA
                              </span>
                            </span>
                            <span className="text-xs font-mono font-black text-stone-900">
                              R$ {Number(ped.valorTotal || 0).toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-stone-800">{ped.cliente?.nome || 'Cliente'}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Coluna 3: MESAS & COMANDAS + RESUMO DO CAIXA */}
                <div className="bg-sky-50/50 border border-sky-200 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                        <UtensilsCrossed className="w-4 h-4 text-sky-700" />
                        <span>MESAS &amp; COMANDAS ({comandasAbertas.length})</span>
                      </div>
                      <div className="text-[10px] text-stone-500">Consumo presencial no salão</div>
                    </div>
                    <div className="flex rounded-lg overflow-hidden border border-stone-200 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setFiltroComandasCol('todas')}
                        className={`px-2 py-1 cursor-pointer ${
                          filtroComandasCol === 'todas' ? 'bg-sky-700 text-white' : 'bg-white text-stone-600'
                        }`}
                      >
                        Todas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiltroComandasCol('fechar')}
                        className={`px-2 py-1 cursor-pointer ${
                          filtroComandasCol === 'fechar' ? 'bg-amber-500 text-white' : 'bg-white text-stone-600'
                        }`}
                      >
                        Pedindo Conta
                      </button>
                    </div>
                  </div>

                  <input
                    type="search"
                    value={buscaComandaCol}
                    onChange={(e) => setBuscaComandaCol(e.target.value)}
                    placeholder="Buscar comanda # ou mesa..."
                    className="w-full px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs"
                  />

                  <div className="space-y-2 max-h-[340px] overflow-y-auto">
                    {comandasAbertas
                      .filter((c) => {
                        if (filtroComandasCol === 'fechar' && !c.pedindoConta) return false;
                        if (buscaComandaCol.trim()) {
                          return correspondeBusca(buscaComandaCol, c.nomeCliente, c.mesaOuReferencia, String(c.numeroComanda));
                        }
                        return true;
                      })
                      .map((cmd) => (
                        <div
                          key={cmd.id}
                          onClick={() => setSelecionadoCaixa({ tipo: 'comanda', id: cmd.id })}
                          className={`rounded-2xl border p-3 cursor-pointer transition flex items-center justify-between gap-2 ${
                            selecionadoCaixa?.id === cmd.id
                              ? 'border-emerald-500 ring-2 ring-emerald-200 bg-white'
                              : cmd.pedindoConta
                              ? 'border-amber-400 bg-amber-50/70'
                              : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-stone-900 truncate">
                              #{String(cmd.numeroComanda).padStart(4, '0')} {cmd.mesaOuReferencia || cmd.nomeCliente}
                            </div>
                            <div className="text-[11px] text-stone-500 truncate">{cmd.nomeCliente}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-black font-mono text-stone-900">
                              R$ {Number(cmd.valorTotal || 0).toFixed(2).replace('.', ',')}
                            </div>
                            <div className="text-[10px] text-stone-500">{cmd.itens.length} item(ns)</div>
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* RESUMO DO CAIXA */}
                  <div className="pt-2 border-t border-sky-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-black text-stone-700 uppercase">
                      <span>RESUMO DO CAIXA</span>
                      <span>Abertura: R$ {Number(sessaoCaixa?.valorInicialSuprimento || 0).toFixed(2).replace('.', ',')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      <div className="p-2 rounded-xl bg-stone-100 border border-stone-200">
                        <div className="text-[9px] font-bold text-stone-500">DINHEIRO</div>
                        <div className="font-mono font-black text-stone-900">
                          R$ {resumoCaixa.dinheiro.toFixed(2).replace('.', ',')}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <div className="text-[9px] font-bold text-emerald-700">PIX</div>
                        <div className="font-mono font-black text-emerald-900">
                          R$ {resumoCaixa.pix.toFixed(2).replace('.', ',')}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-sky-50 border border-sky-200">
                        <div className="text-[9px] font-bold text-sky-700">DÉBITO</div>
                        <div className="font-mono font-black text-sky-900">
                          R$ {resumoCaixa.debito.toFixed(2).replace('.', ',')}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-purple-50 border border-purple-200">
                        <div className="text-[9px] font-bold text-purple-700">CRÉDITO</div>
                        <div className="font-mono font-black text-purple-900">
                          R$ {resumoCaixa.credito.toFixed(2).replace('.', ',')}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Coluna 4: CONFERÊNCIA & PAGAMENTO */}
                <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3 min-h-[420px] flex flex-col justify-between">
                  {comandaSelecionadaObj ? (
                    <>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                          <div>
                            <div className="text-sm font-black text-stone-900">
                              {comandaSelecionadaObj.mesaOuReferencia || `Comanda #${comandaSelecionadaObj.numeroComanda}`}
                            </div>
                            <div className="text-xs text-stone-500">{comandaSelecionadaObj.nomeCliente}</div>
                          </div>
                          <span className="text-lg font-black font-mono text-emerald-700">
                            R$ {Number(comandaSelecionadaObj.valorTotal || 0).toFixed(2).replace('.', ',')}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-56 overflow-y-auto text-xs">
                          {comandaSelecionadaObj.itens.map((it) => (
                            <div key={it.id} className="flex justify-between gap-2 py-1 border-b border-stone-50">
                              <span>{it.quantidade}x {it.nome}</span>
                              <span className="font-mono font-bold shrink-0">
                                R$ {it.subtotal.toFixed(2).replace('.', ',')}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {([
                            { id: 'pix', label: 'PIX' },
                            { id: 'dinheiro', label: 'Dinheiro' },
                            { id: 'cartao_debito', label: 'Débito' },
                            { id: 'cartao_credito', label: 'Crédito' },
                          ] as const).map((fp) => (
                            <button
                              key={fp.id}
                              type="button"
                              onClick={() => setFormaPgtoFechamento(fp.id)}
                              className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                                formaPgtoFechamento === fp.id
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-stone-50 border-stone-200 text-stone-700'
                              }`}
                            >
                              {fp.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onFecharComanda(comandaSelecionadaObj.id, formaPgtoFechamento);
                          setSelecionadoCaixa(null);
                        }}
                        className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                      >
                        ✓ Finalizar Pagamento &amp; Fechar Mesa
                      </button>
                    </>
                  ) : deliverySelecionadoObj ? (
                    <>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                          <div>
                            <div className="text-sm font-black text-stone-900">
                              Pedido #{deliverySelecionadoObj.numeroPedido || deliverySelecionadoObj.id.slice(-4)}
                            </div>
                            <div className="text-xs text-stone-500">{deliverySelecionadoObj.cliente?.nome || 'Cliente'}</div>
                          </div>
                          <span className="text-lg font-black font-mono text-emerald-700">
                            R$ {Number(deliverySelecionadoObj.valorTotal || 0).toFixed(2).replace('.', ',')}
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
                          {deliverySelecionadoObj.itens.map((it, idx) => (
                            <div key={idx} className="flex justify-between gap-2 py-1 border-b border-stone-50">
                              <span>{it.quantidade}x {it.nome}</span>
                              <span className="font-mono font-bold shrink-0">
                                R$ {(it.subtotal || it.preco_unitario * it.quantidade).toFixed(2).replace('.', ',')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAtualizarStatusDelivery(deliverySelecionadoObj.id, 'entregue');
                          setSelecionadoCaixa(null);
                        }}
                        className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                      >
                        ✓ Finalizar Pagamento &amp; Concluir Entrega
                      </button>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-stone-400 p-4 space-y-2">
                      <CreditCard className="w-8 h-8 text-stone-300" />
                      <div className="text-sm font-bold text-stone-600">
                        Selecione uma comanda ou pedido
                      </div>
                      <p className="text-xs text-stone-500 m-0">
                        Ao selecionar uma mesa, retirada ou delivery, você poderá conferir o consumo e registrar o pagamento.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-ABA 2: PEDIDO NO BALCÃO (FOTO 3) */}
            {subAbaCaixa === 'balcao' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-8 space-y-3">
                  <div className="bg-white rounded-2xl border border-stone-200 p-3 space-y-2.5 shadow-2xs">
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={buscaBalcao}
                        onChange={(e) => setBuscaBalcao(e.target.value)}
                        placeholder="Buscar produtos por nome, código ou ingrediente..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                      {categoriasBalcao.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCatBalcao(cat)}
                          className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                            catBalcao === cat
                              ? 'bg-amber-500 text-white'
                              : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {produtosBalcaoFiltrados.map((p) => {
                      const custom = produtoCustomizavel(p);
                      return (
                        <div
                          key={p.codigo}
                          className="bg-white rounded-2xl border border-stone-200 p-3 flex items-center gap-3 shadow-2xs"
                        >
                          <div className="w-24 h-24 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                            {p.foto ? (
                              <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-2xl">🍕</span>
                            )}
                            {custom && (
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                                {p.tipoFood === 'pizza' ? 'PIZZA' : p.tipoFood === 'acai' ? 'AÇAÍ' : 'MONTAR'}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black text-stone-900 truncate">{p.nome}</span>
                              <span className="text-[10px] font-mono text-stone-400 shrink-0">{p.codigo}</span>
                            </div>
                            {(p.descricaoFood || p.descricao) && (
                              <p className="text-[11px] text-stone-500 line-clamp-2 m-0">
                                {p.descricaoFood || p.descricao}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div>
                                <div className="text-sm font-black font-mono text-amber-600 leading-none">
                                  R$ {Number(p.preco_venda || 0).toFixed(2).replace('.', ',')}
                                </div>
                                {custom && (
                                  <span className="text-[9px] font-bold text-stone-400 uppercase">A PARTIR DE</span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (custom) {
                                    setCustomizerAlvo({ produto: p, destino: { tipo: 'balcao' } });
                                  } else {
                                    setItensBalcao((prev) => [
                                      ...prev,
                                      {
                                        id: `bal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                        codigo: p.codigo,
                                        nome: p.nome,
                                        quantidade: 1,
                                        preco_unitario: Number(p.preco_venda) || 0,
                                      },
                                    ]);
                                  }
                                }}
                                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0"
                              >
                                {custom ? (p.tipoFood === 'pizza' ? 'Montar Pizza' : 'Montar') : '+ Adicionar'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RESUMO DO PEDIDO NO BALCÃO (DIREITA — FOTO 3) */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs sticky top-20">
                  <div className="border-b border-stone-100 pb-2">
                    <div className="text-xs font-black uppercase text-stone-900">
                      RESUMO DO PEDIDO NO BALCÃO
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {itensBalcao.length} item(ns) no pedido
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-black uppercase text-stone-500 mb-1">MODALIDADE DO PEDIDO</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setModalidadeBalcao('retirada')}
                        className={`py-2 rounded-xl text-xs font-black cursor-pointer ${
                          modalidadeBalcao === 'retirada'
                            ? 'bg-amber-600 text-white'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        🛍️ Retirada / Levar
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalidadeBalcao('mesa')}
                        className={`py-2 rounded-xl text-xs font-black cursor-pointer ${
                          modalidadeBalcao === 'mesa'
                            ? 'bg-amber-600 text-white'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        🍽️ Na Mesa
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={clienteBalcao}
                      onChange={(e) => setClienteBalcao(e.target.value)}
                      placeholder="Nome do cliente (ou nº da Mesa)"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                    />
                    <input
                      type="text"
                      value={telBalcao}
                      onChange={(e) => setTelBalcao(e.target.value)}
                      placeholder="Telefone / WhatsApp (opcional)"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                    />
                  </div>

                  <div>
                    <div className="text-[10px] font-black uppercase text-stone-500 mb-1">FORMA DE PAGAMENTO</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        { id: 'pix', label: 'PIX' },
                        { id: 'dinheiro', label: 'Dinheiro' },
                        { id: 'cartao_debito', label: 'Débito' },
                        { id: 'cartao_credito', label: 'Crédito' },
                      ] as const).map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => setPgtoBalcao(fp.id)}
                          className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            pgtoBalcao === fp.id
                              ? 'bg-amber-600 border-amber-600 text-white'
                              : 'bg-stone-50 border-stone-200 text-stone-700'
                          }`}
                        >
                          {fp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={obsBalcao}
                    onChange={(e) => setObsBalcao(e.target.value)}
                    placeholder="Observações da comanda / cozinha..."
                    className="w-full p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                  />

                  <div className="border-t border-stone-100 pt-2 space-y-1.5 max-h-48 overflow-y-auto">
                    {itensBalcao.length === 0 ? (
                      <div className="text-center text-xs text-stone-400 py-4">
                        Selecione os produtos ao lado para incluir no pedido.
                      </div>
                    ) : (
                      itensBalcao.map((it) => (
                        <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-stone-50 p-2 rounded-xl">
                          <span className="font-bold text-stone-800 truncate">
                            {it.quantidade}x {it.nome}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono font-black">
                              R$ {(it.preco_unitario * it.quantidade).toFixed(2).replace('.', ',')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setItensBalcao((prev) => prev.filter((x) => x.id !== it.id))}
                              className="text-red-500 font-black cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="border-t border-stone-200 pt-2.5 flex items-center justify-between">
                    <span className="text-xs font-black text-stone-700">TOTAL DO PEDIDO</span>
                    <span className="text-lg font-black font-mono text-emerald-700">
                      R$ {totalBalcao.toFixed(2).replace('.', ',')}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={itensBalcao.length === 0}
                    onClick={() => {
                      onRegistrarPedidoBalcao({
                        itens: itensBalcao,
                        modalidade: modalidadeBalcao,
                        nomeCliente: clienteBalcao.trim() || 'Cliente Balcão',
                        telefone: telBalcao.trim(),
                        formaPagamento: pgtoBalcao,
                        observacao: obsBalcao.trim(),
                      });
                      setItensBalcao([]);
                      setClienteBalcao('');
                      setTelBalcao('');
                      setObsBalcao('');
                    }}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                  >
                    ✓ Lançar Pedido &amp; Enviar p/ Cozinha
                  </button>
                </div>
              </div>
            )}

            {/* SUB-ABA 3: GESTÃO DE PEDIDOS & PRODUÇÃO — 3 COLUNAS (FOTO 4) */}
            {subAbaCaixa === 'producao' && (
              <div className="space-y-3">
                <div className="bg-white rounded-2xl border border-stone-200 p-3 flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="text-stone-500 uppercase text-[10px]">CANAL:</span>
                  {([
                    { id: 'todos', label: 'Todos' },
                    { id: 'delivery', label: `🛵 Delivery (${pedidosDeliveryAtivos.length})` },
                    { id: 'retirada', label: `🛍️ Retirada (${pedidosRetiradaAtivos.length})` },
                    { id: 'mesas', label: `🍽️ Mesas (${comandasAbertas.length})` },
                  ] as const).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCanalProducao(c.id)}
                      className={`px-3 py-1 rounded-xl cursor-pointer ${
                        canalProducao === c.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(canalProducao === 'todos' || canalProducao === 'delivery') && (
                    <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-3 space-y-2">
                      <div className="text-xs font-black text-stone-900">🛵 DELIVERY ({pedidosDeliveryAtivos.length})</div>
                      {pedidosDeliveryAtivos.map((p) => (
                        <div key={p.id} className="bg-white rounded-xl border border-emerald-200 p-2.5 text-xs space-y-1">
                          <div className="font-black">#{p.numeroPedido} — {p.cliente?.nome || 'Cliente'}</div>
                          <div className="text-stone-600">{p.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(canalProducao === 'todos' || canalProducao === 'retirada') && (
                    <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-3 space-y-2">
                      <div className="text-xs font-black text-stone-900">🛍️ RETIRADA / BUSCAR ({pedidosRetiradaAtivos.length})</div>
                      {pedidosRetiradaAtivos.map((p) => (
                        <div key={p.id} className="bg-white rounded-xl border border-amber-200 p-2.5 text-xs space-y-1">
                          <div className="font-black">#{p.numeroPedido} — {p.cliente?.nome || 'Cliente'}</div>
                          <div className="text-stone-600">{p.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(canalProducao === 'todos' || canalProducao === 'mesas') && (
                    <div className="bg-sky-50/50 border border-sky-200 rounded-2xl p-3 space-y-2">
                      <div className="text-xs font-black text-stone-900">🍽️ MESAS &amp; SALÃO ({comandasAbertas.length})</div>
                      {comandasAbertas.map((c) => (
                        <div key={c.id} className="bg-white rounded-xl border border-sky-200 p-2.5 text-xs space-y-1">
                          <div className="font-black">#{String(c.numeroComanda).padStart(4, '0')} — {c.mesaOuReferencia || c.nomeCliente}</div>
                          <div className="text-stone-600">{c.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MÓDULO 04: ADMIN & GESTÃO (FOTOS 10, 11, 12, 13) */}
        {moduloAtivo === 'admin' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Sidebar Escura do Admin */}
            <aside className="lg:col-span-3 bg-stone-950 text-white rounded-2xl p-3 space-y-1.5 shadow-sm">
              <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-stone-400">
                MÓDULOS ADMINISTRATIVOS
              </div>
              <button
                type="button"
                onClick={onAbrirGraficos}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer text-left"
              >
                <BarChart3 className="w-4 h-4 text-amber-400" />
                <span>Gráficos (BI)</span>
              </button>
              <button
                type="button"
                onClick={onAbrirRelatorios}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer text-left"
              >
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Métricas de Vendas</span>
              </button>
              <button
                type="button"
                onClick={() => setSubAbaAdmin('cardapio')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between cursor-pointer ${
                  subAbaAdmin === 'cardapio' ? 'bg-red-700 text-white' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  <span>Cardápio</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-black/30 text-[10px]">{produtosUnicos.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setSubAbaAdmin('opcoes')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer ${
                  subAbaAdmin === 'opcoes' ? 'bg-red-700 text-white' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Opções &amp; Bordas</span>
              </button>
              <button
                type="button"
                onClick={() => setSubAbaAdmin('mesas')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer ${
                  subAbaAdmin === 'mesas' ? 'bg-red-700 text-white' : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>Mesas ({configDelivery.qtdMesasFood || 12})</span>
              </button>
              <button
                type="button"
                onClick={onAbrirEquipe}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer text-left"
              >
                <Users className="w-4 h-4 text-sky-400" />
                <span>Equipe &amp; Acessos</span>
              </button>
              <button
                type="button"
                onClick={onAbrirConfigDeliveryModal}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer text-left"
              >
                <Settings className="w-4 h-4 text-stone-400" />
                <span>Configurações &amp; Taxas</span>
              </button>
              <button
                type="button"
                onClick={onAbrirFiscal}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:bg-stone-800 flex items-center gap-2 cursor-pointer text-left"
              >
                <FileText className="w-4 h-4 text-stone-400" />
                <span>Fiscal &amp; NFC-e</span>
              </button>
            </aside>

            {/* Conteúdo do Admin */}
            <div className="lg:col-span-9">
              {subAbaAdmin === 'cardapio' && (
                <FoodCatalogoAdminPanel
                  estoque={estoque}
                  onSalvarProdutoFood={onSalvarProdutoFood}
                  onExcluirProdutoFood={onExcluirProdutoFood}
                />
              )}

              {subAbaAdmin === 'opcoes' && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-stone-200 p-4">
                    <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                      OPÇÕES DE PERSONALIZAÇÃO &amp; BORDAS
                    </h3>
                    <p className="text-xs text-stone-500 m-0 mt-0.5">
                      Cadastre tamanhos, bordas recheadas e adicionais disponíveis para sua loja.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tamanhos */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-stone-800">🍕 TAMANHOS REGISTRADOS</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nome = window.prompt('Nome do tamanho (ex: Família 10 fatias):');
                            if (!nome) return;
                            const mult = Number(window.prompt('Multiplicador de preço (ex: 1.2):', '1.2')) || 1;
                            const novaLista = [
                              ...tamanhosGlobais,
                              { id: `T${Date.now()}`, nome: nome.trim(), multiplicador: mult, maxSabores: 2 },
                            ];
                            onSalvarConfigDelivery({ ...configDelivery, tamanhosFoodPadrao: novaLista });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          + Tamanho
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {tamanhosGlobais.map((t) => (
                          <div key={t.id} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-bold text-stone-900">{t.nome}</div>
                              <div className="text-[10px] text-stone-500">Mult: {t.multiplicador}x</div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onSalvarConfigDelivery({
                                  ...configDelivery,
                                  tamanhosFoodPadrao: tamanhosGlobais.filter((x) => x.id !== t.id),
                                })
                              }
                              className="text-red-500 text-xs font-bold cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bordas */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-stone-800">🧀 BORDAS RECHEADAS</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nome = window.prompt('Nome da borda (ex: Borda Cream Cheese):');
                            if (!nome) return;
                            const preco = Number(window.prompt('Preço adicional R$:', '9')) || 0;
                            onSalvarConfigDelivery({
                              ...configDelivery,
                              bordasFoodPadrao: [...bordasGlobais, { nome: nome.trim(), preco }],
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                        >
                          + Borda
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {bordasGlobais.map((b) => (
                          <div key={b.nome} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-bold text-stone-900">{b.nome}</div>
                              <div className="text-[10px] text-stone-500">
                                {b.preco > 0 ? `+ R$ ${b.preco.toFixed(2).replace('.', ',')}` : 'Sem custo extra'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onSalvarConfigDelivery({
                                  ...configDelivery,
                                  bordasFoodPadrao: bordasGlobais.filter((x) => x.nome !== b.nome),
                                })
                              }
                              className="text-red-500 text-xs font-bold cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Adicionais */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 md:col-span-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-stone-800">🥓 ADICIONAIS OPCIONAIS</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nome = window.prompt('Nome do adicional (ex: Calabresa extra):');
                            if (!nome) return;
                            const preco = Number(window.prompt('Preço R$:', '5')) || 0;
                            onSalvarConfigDelivery({
                              ...configDelivery,
                              adicionaisFoodPadrao: [...adicionaisGlobais, { nome: nome.trim(), preco }],
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold cursor-pointer"
                        >
                          + Adicional
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {adicionaisGlobais.map((a) => (
                          <div key={a.nome} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-bold text-stone-900">{a.nome}</div>
                              <div className="text-[10px] text-stone-500">
                                + R$ {a.preco.toFixed(2).replace('.', ',')}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onSalvarConfigDelivery({
                                  ...configDelivery,
                                  adicionaisFoodPadrao: adicionaisGlobais.filter((x) => x.nome !== a.nome),
                                })
                              }
                              className="text-red-500 text-xs font-bold cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {subAbaAdmin === 'mesas' && (
                <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
                  <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                    Configuração de Mesas do Salão
                  </h3>
                  <p className="text-xs text-stone-500 m-0">
                    Defina quantas mesas aparecem na aba <strong>01 MESAS</strong>.
                  </p>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={4}
                      max={40}
                      value={configDelivery.qtdMesasFood || 12}
                      onChange={(e) =>
                        onSalvarConfigDelivery({
                          ...configDelivery,
                          qtdMesasFood: Math.max(4, Math.min(40, Number(e.target.value) || 12)),
                        })
                      }
                      className="w-28 px-3 py-2 rounded-xl border border-stone-200 text-sm font-black"
                    />
                    <span className="text-xs font-bold text-stone-600">mesas ativas no mapa</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <FoodCustomizerModal
        visivel={Boolean(customizerAlvo)}
        produto={customizerAlvo?.produto || null}
        saboresCatalogo={saboresPizza}
        onFechar={() => setCustomizerAlvo(null)}
        onConfirmar={handleConfirmarCustomizer}
      />
    </div>
  );
};
