import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Bell,
  Bike,
  Boxes,
  Check,
  ChefHat,
  ChevronLeft,
  Clock,
  CreditCard,
  Crown,
  FileCheck2,
  FileText,
  Flame,
  Layers,
  Lock,
  LogOut,
  Menu,
  Minus,
  MinusCircle,
  Plus,
  PlusCircle,
  Printer,
  QrCode,
  Receipt,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Unlock,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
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
import {
  FoodCatalogoAdminPanel,
  isPromocaoFoodAtiva,
  obterPrecoEfetivoFood,
} from '../FoodCatalogoAdminPanel';
import { FoodCustomizerModal, type ResultadoCustomizacaoFood } from '../FoodCustomizerModal';
import { correspondeBusca } from '../../utils/buscaUtils';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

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
  onAbrirMenuLateral?: () => void;
  totalNotificacoes?: number;
  onAbrirNotificacoes?: () => void;
  onAbrirDespesas?: () => void;
  onAbrirDevedores?: () => void;
  onAbrirEntradaNota?: () => void;
  onAbrirPosicaoEstoque?: () => void;
  onAbrirCentralPagamentos?: () => void;
  onAbrirDefinicoes?: () => void;
  onAbrirPromocoes?: () => void;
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
  onAbrirMenuLateral,
  totalNotificacoes = 0,
  onAbrirNotificacoes,
  onAbrirDespesas,
  onAbrirDevedores,
  onAbrirEntradaNota,
  onAbrirPosicaoEstoque,
  onAbrirCentralPagamentos,
  onAbrirDefinicoes,
  onAbrirPromocoes,
  onSair,
}) => {
  const [moduloAtivo, setModuloAtivo] = useState<'mesas' | 'cozinha' | 'caixa' | 'admin'>('caixa');
  const [subAbaCaixa, setSubAbaCaixa] = useState<'comandas' | 'balcao' | 'producao'>('comandas');
  const [subAbaAdmin, setSubAbaAdmin] = useState<'cardapio' | 'opcoes' | 'mesas'>('cardapio');
  const [adminSidebarAberta, setAdminSidebarAberta] = useState(true);

  // Estados do Caixa — Conferência & Fechamento
  const [selecionadoCaixa, setSelecionadoCaixa] = useState<
    { tipo: 'comanda'; id: string } | { tipo: 'delivery'; id: string } | null
  >(null);
  const [filtroComandasCol, setFiltroComandasCol] = useState<'todas' | 'fechar'>('todas');
  const [buscaComandaCol, setBuscaComandaCol] = useState('');
  const [filtroDeliveryCol, setFiltroDeliveryCol] = useState<'ativos' | 'novos' | 'preparo' | 'caminho'>('ativos');
  const [buscaDeliveryCol, setBuscaDeliveryCol] = useState('');
  const [filtroRetiradaCol, setFiltroRetiradaCol] = useState<'ativos' | 'novos' | 'preparo' | 'pronto'>('ativos');
  const [buscaRetiradaCol, setBuscaRetiradaCol] = useState('');
  const [formaPgtoFechamento, setFormaPgtoFechamento] = useState<
    'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'fiado'
  >('pix');
  const [linkCardapioCopiado, setLinkCardapioCopiado] = useState(false);

  // Estados de Produção (Aba 3 do Caixa)
  const [canalProducao, setCanalProducao] = useState<'todos' | 'delivery' | 'retirada' | 'mesas'>('todos');
  const [statusProducao, setStatusProducao] = useState<
    'todos' | 'novos' | 'preparo' | 'prontos' | 'caminho' | 'entregues'
  >('todos');
  const [buscaProducao, setBuscaProducao] = useState('');

  // Estados de Pedido no Balcão (Aba 2 do Caixa)
  const [buscaBalcao, setBuscaBalcao] = useState('');
  const [catBalcao, setCatBalcao] = useState('Todas');
  const [modalidadeBalcao, setModalidadeBalcao] = useState<'retirada' | 'mesa'>('retirada');
  const [mesaBalcaoSel, setMesaBalcaoSel] = useState('Mesa 01');
  const [clienteBalcao, setClienteBalcao] = useState('');
  const [telBalcao, setTelBalcao] = useState('');
  const [pgtoBalcao, setPgtoBalcao] = useState<
    'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'pagar_retirada'
  >('pix');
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
  const qtdMesasTotal = Math.max(4, Math.min(40, configDelivery.qtdMesasFood || 12));
  const comandasAbertas = useMemo(() => comandas.filter((c) => c.status === 'aberta'), [comandas]);
  const ehPedidoRetirada = (p: PedidoDelivery) =>
    String(p.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada') ||
    (p as any).tipoEntrega === 'retirada';

  const pedidosDeliveryAtivos = useMemo(
    () =>
      pedidosDelivery.filter(
        (p) =>
          !ehPedidoRetirada(p) &&
          (p.status === 'pendente' ||
            p.status === 'em_separacao' ||
            p.status === 'pronto' ||
            p.status === 'saiu_para_entrega')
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

  const countNovosDelivery = pedidosDeliveryAtivos.filter((p) => p.status === 'pendente').length;
  const countNovosRetirada = pedidosRetiradaAtivos.filter((p) => p.status === 'pendente').length;
  const countNovosMesas = comandasAbertas.filter(
    (c) => c.itens.length > 0 && (!c.statusCozinha || c.statusCozinha === 'novo')
  ).length;
  const totalNovos = countNovosDelivery + countNovosRetirada + countNovosMesas;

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

  // Resumo financeiro do caixa e KPIs (hoje)
  const { resumoCaixa, vendasDiaTotal, ticketMedio } = useMemo(() => {
    const hojeStr = new Date().toISOString().slice(0, 10);
    const vendasHoje = vendas.filter(
      (v) => v.status !== 'estornada' && String(v.data || '').startsWith(hojeStr)
    );
    const somar = (fp: string) =>
      vendasHoje
        .filter((v) => v.formaPagamento === fp)
        .reduce((acc, v) => acc + (Number(v.valorTotal) || 0), 0);
    const total = vendasHoje.reduce((acc, v) => acc + (Number(v.valorTotal) || 0), 0);
    return {
      resumoCaixa: {
        dinheiro: somar('dinheiro'),
        pix: somar('pix'),
        debito: somar('cartao_debito'),
        credito: somar('cartao_credito'),
      },
      vendasDiaTotal: total,
      ticketMedio: vendasHoje.length > 0 ? total / vendasHoje.length : 0,
    };
  }, [vendas]);

  const mesasOcupadasCount = useMemo(() => {
    let count = 0;
    for (let num = 1; num <= qtdMesasTotal; num++) {
      const rotulo = `mesa ${String(num).padStart(2, '0')}`;
      const ativa = comandasAbertas.some(
        (c) =>
          String(c.mesaOuReferencia || '').toLowerCase().includes(rotulo) ||
          String(c.mesaOuReferencia || '').trim() === String(num)
      );
      if (ativa) count++;
    }
    return count;
  }, [qtdMesasTotal, comandasAbertas]);

  const copiarLinkCardapio = () => {
    const slug = loja?.slug || loja?.id || '';
    const url = slug
      ? `${window.location.origin}/?loja=${encodeURIComponent(slug)}`
      : window.location.origin;
    navigator.clipboard?.writeText(url).catch(() => {});
    setLinkCardapioCopiado(true);
    setTimeout(() => setLinkCardapioCopiado(false), 2000);
  };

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
    const precoUnit = obterPrecoEfetivoFood(prod);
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

  const alterarQtdItemBalcao = (id: string, delta: number) => {
    setItensBalcao((prev) =>
      prev
        .map((it) => (it.id === id ? { ...it, quantidade: it.quantidade + delta } : it))
        .filter((it) => it.quantidade > 0)
    );
  };

  // Opções & Bordas globais da loja (Aba 04 ADMIN -> Opções & Bordas)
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
  const qtdItensBalcao = itensBalcao.reduce((acc, it) => acc + it.quantidade, 0);

  // Listas filtradas de Produção
  const filtrarStatusPedido = (status: StatusPedidoDelivery) => {
    if (statusProducao === 'todos') return true;
    if (statusProducao === 'novos') return status === 'pendente';
    if (statusProducao === 'preparo') return status === 'em_separacao';
    if (statusProducao === 'prontos') return status === 'pronto';
    if (statusProducao === 'caminho') return status === 'saiu_para_entrega';
    if (statusProducao === 'entregues') return status === 'entregue';
    return true;
  };

  const filtrarStatusComanda = (cmd: ComandaLocal) => {
    const st = cmd.statusCozinha || 'novo';
    if (statusProducao === 'todos') return true;
    if (statusProducao === 'novos') return st === 'novo';
    if (statusProducao === 'preparo') return st === 'em_preparo';
    if (statusProducao === 'prontos') return st === 'pronto';
    if (statusProducao === 'caminho') return false;
    if (statusProducao === 'entregues') return cmd.status === 'fechada';
    return true;
  };

  const prodDeliveryFiltrados = pedidosDelivery
    .filter((p) => !ehPedidoRetirada(p) && p.status !== 'cancelado')
    .filter((p) => filtrarStatusPedido(p.status))
    .filter((p) =>
      buscaProducao.trim()
        ? correspondeBusca(buscaProducao, p.cliente?.nome, p.cliente?.telefone, String(p.numeroPedido || ''))
        : true
    );

  const prodRetiradaFiltrados = pedidosDelivery
    .filter((p) => ehPedidoRetirada(p) && p.status !== 'cancelado')
    .filter((p) => filtrarStatusPedido(p.status))
    .filter((p) =>
      buscaProducao.trim()
        ? correspondeBusca(buscaProducao, p.cliente?.nome, p.cliente?.telefone, String(p.numeroPedido || ''))
        : true
    );

  const prodMesasFiltradas = comandas
    .filter((c) => c.itens.length > 0 && c.status !== 'cancelada')
    .filter((c) => (statusProducao === 'entregues' ? c.status === 'fechada' : c.status === 'aberta'))
    .filter((c) => filtrarStatusComanda(c))
    .filter((c) =>
      buscaProducao.trim()
        ? correspondeBusca(buscaProducao, c.nomeCliente, c.mesaOuReferencia, String(c.numeroComanda))
        : true
    );

  const renderKpiStrip = () => (
    <div className="hidden xl:flex items-center gap-6 px-4 py-1.5 rounded-xl bg-stone-950/70 border border-stone-800 shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Vendas do Dia:</span>
        <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(vendasDiaTotal)}</span>
      </div>
      <div className="w-px h-4 bg-stone-800" />
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Mesas Ocupadas:</span>
        <span className="text-xs sm:text-sm font-mono font-bold text-white">
          {mesasOcupadasCount} / {qtdMesasTotal}
        </span>
      </div>
      <div className="w-px h-4 bg-stone-800" />
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">Ticket Médio:</span>
        <span className="text-xs sm:text-sm font-mono font-bold text-white">{formatarBRL(ticketMedio)}</span>
      </div>
    </div>
  );

  return (
    <div className="food-workspace-root min-h-screen w-full bg-[#FAF7F2] text-stone-900 flex flex-col">
      {/* NAVBAR SUPERIOR PRINCIPAL — EDGE-TO-EDGE (1:1 Navbar.tsx) */}
      <header className="sticky top-0 z-40 w-full bg-stone-900 text-stone-100 border-b border-stone-800 shadow-sm min-h-[56px]">
        <div className="w-full max-w-[1920px] mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Esquerda: Botão Menu Completo (☰) + Marca */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            {onAbrirMenuLateral && (
              <button
                type="button"
                onClick={onAbrirMenuLateral}
                className="relative w-9 h-9 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 flex items-center justify-center shrink-0 cursor-pointer transition"
                title="Abrir Menu Lateral Completo (Despesas, Fiado, Estoque, XML, Definições...)"
                aria-label="Abrir Menu Lateral"
              >
                <Menu className="w-5 h-5" />
                {totalNotificacoes > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                    {totalNotificacoes > 99 ? '99+' : totalNotificacoes}
                  </span>
                )}
              </button>
            )}

            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-amber-500 to-yellow-600 flex items-center justify-center shadow-sm text-stone-950 font-bold shrink-0">
              {perfilAtivo === 'dona_app' ? '👑' : '🍕'}
            </div>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-extrabold tracking-tight leading-none text-white uppercase truncate">
                {loja?.marca || loja?.nome || 'ALPHA HUB'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-amber-400 mt-0.5 font-bold truncate">
                {perfilAtivo === 'dona_app'
                  ? '👑 Dono da Plataforma (SaaS)'
                  : `Operador: ${nomeOperador}`}
              </div>
            </div>
          </div>

          {/* Centro: Módulos 01 a 04 */}
          <nav className="flex items-center gap-1 sm:gap-1.5 flex-wrap py-0.5">
            <button
              type="button"
              onClick={() => setModuloAtivo('mesas')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold tracking-tight transition-all border shrink-0 cursor-pointer ${
                moduloAtivo === 'mesas'
                  ? 'bg-red-600/25 border-red-500 text-white shadow-xs'
                  : 'border-transparent text-stone-400 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <span className="text-[10px] font-mono text-red-400 font-bold">01</span>
              <span className="uppercase text-[11px] sm:text-xs">MESAS</span>
            </button>

            <button
              type="button"
              onClick={() => setModuloAtivo('cozinha')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold tracking-tight transition-all border shrink-0 cursor-pointer ${
                moduloAtivo === 'cozinha'
                  ? 'bg-amber-500/25 border-amber-500 text-white shadow-xs'
                  : 'border-transparent text-stone-400 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <span className="text-[10px] font-mono text-amber-400 font-bold">02</span>
              <span className="uppercase text-[11px] sm:text-xs">
                COZINHA {filaCozinhaCount > 0 ? `(${filaCozinhaCount})` : '(0)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setModuloAtivo('caixa')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold tracking-tight transition-all border shrink-0 cursor-pointer ${
                moduloAtivo === 'caixa'
                  ? 'bg-emerald-600/25 border-emerald-500 text-white shadow-xs'
                  : 'border-transparent text-stone-400 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <span className="text-[10px] font-mono text-emerald-400 font-bold">03</span>
              <span className="uppercase text-[11px] sm:text-xs">CAIXA</span>
            </button>

            <button
              type="button"
              onClick={() => setModuloAtivo('admin')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold tracking-tight transition-all border shrink-0 cursor-pointer ${
                moduloAtivo === 'admin'
                  ? 'bg-purple-600/25 border-purple-500 text-white shadow-xs'
                  : 'border-transparent text-stone-400 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <span className="text-[10px] font-mono text-purple-400 font-bold">04</span>
              <span className="uppercase text-[11px] sm:text-xs">ADMIN</span>
            </button>
          </nav>

          {/* Direita: Delivery, Notificações, Lojas, Sair */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={onAbrirCardapioCliente}
              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bike className="w-3.5 h-3.5 text-amber-400" />
              <span>Delivery</span>
            </button>

            {onAbrirNotificacoes && (
              <button
                type="button"
                onClick={onAbrirNotificacoes}
                className="relative p-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 cursor-pointer"
                title={`Notificações & Alertas (${totalNotificacoes})`}
              >
                <Bell className="w-4 h-4" />
                {totalNotificacoes > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                    {totalNotificacoes > 99 ? '99+' : totalNotificacoes}
                  </span>
                )}
              </button>
            )}

            {perfilAtivo === 'dona_app' && listaLojasMaster.length > 0 && onTrocarLojaMaster && (
              <select
                value={loja?.id || ''}
                onChange={(e) => onTrocarLojaMaster(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-stone-950 border border-amber-500/40 text-xs font-bold text-amber-300 max-w-[170px] cursor-pointer"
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
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>+ Lojas</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSair}
              className="p-2 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-300 cursor-pointer"
              title="Sair / Trocar usuário"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================
          MÓDULO 01 (MESAS) & 02 (COZINHA KDS) — EDGE-TO-EDGE
         ========================================================= */}
      {(moduloAtivo === 'mesas' || moduloAtivo === 'cozinha') && (
        <FoodKdsMesasSection
          modo={moduloAtivo}
          qtdMesas={qtdMesasTotal}
          estoque={estoque}
          comandas={comandas}
          pedidosDelivery={pedidosDelivery}
          vendasDiaTotal={vendasDiaTotal}
          ticketMedio={ticketMedio}
          mesasOcupadasCount={mesasOcupadasCount}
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

      {/* =========================================================
          MÓDULO 03: PAINEL DO CAIXA & PAGAMENTOS (1:1 CaixaView.tsx)
         ========================================================= */}
      {moduloAtivo === 'caixa' && (
        <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
          {/* Barra 1: Painel do Caixa & Pagamentos — Edge-to-Edge */}
          <header className="w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2.5">
            <div className="max-w-[1920px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-xs flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight m-0">
                    Painel do Caixa &amp; Pagamentos
                  </h1>
                  <p className="text-xs text-stone-400 m-0">
                    Operador: <strong className="text-emerald-400">{nomeOperador}</strong> • Status do Caixa:{' '}
                    <span className={`font-bold uppercase ${caixaAberto ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {caixaAberto ? 'ABERTO' : 'FECHADO'}
                    </span>
                  </p>
                </div>
              </div>

              {renderKpiStrip()}

              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs mr-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Sistema Online</span>
                </span>

                {!caixaAberto ? (
                  <button
                    type="button"
                    onClick={onAbrirModalCaixa}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Abrir Caixa</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Suprimento</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <MinusCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>Sangria</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Fechar Caixa</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Barra 2: Sub-abas do Caixa — Edge-to-Edge */}
          <div className="w-full bg-stone-900 text-white border-b border-stone-800 px-4 sm:px-6 py-2 shadow-xs">
            <div className="max-w-[1920px] mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSubAbaCaixa('comandas')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'comandas'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <Receipt className="w-4 h-4" />
                <span>Comandas &amp; Mesas ({comandasAbertas.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSubAbaCaixa('balcao')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'balcao'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <ShoppingBag className={`w-4 h-4 ${subAbaCaixa === 'balcao' ? 'text-white' : 'text-amber-400'}`} />
                <span>Pedido no Balcão</span>
                {qtdItensBalcao > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-black bg-white text-stone-950 rounded-full">
                    {qtdItensBalcao}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSubAbaCaixa('producao')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'producao'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <ChefHat className="w-4 h-4" />
                <span>Gestão de Pedidos &amp; Produção</span>
                {totalNovos > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-black bg-red-600 text-white rounded-full animate-pulse">
                    {totalNovos} {totalNovos === 1 ? 'novo' : 'novos'}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* SUB-ABA 1: COMANDAS & MESAS — 4 COLUNAS FULL-WIDTH & FULL-HEIGHT */}
          {subAbaCaixa === 'comandas' && (
            <main className="max-w-[1920px] mx-auto w-full p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5 flex-1 items-stretch min-h-[calc(100vh-176px)]">
              {/* Coluna 1: DELIVERY */}
              <div className="col-span-12 md:col-span-1 xl:col-span-3 flex flex-col">
                <div className="bg-emerald-50/60 border border-emerald-200/90 rounded-2xl shadow-xs p-3.5 space-y-3 flex-1 flex flex-col min-h-[540px]">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-emerald-200/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300/80 shrink-0">
                        <Bike className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5 m-0">
                          <span>🛵 Delivery</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-900 font-bold border border-emerald-300/80">
                            {pedidosDeliveryAtivos.length}
                          </span>
                        </h2>
                        <p className="text-[10px] text-emerald-900/80 font-medium m-0 truncate">
                          Entrega motoboy no endereço
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={copiarLinkCardapio}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition flex items-center gap-1 cursor-pointer shadow-xs ${
                          linkCardapioCopiado
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white hover:bg-emerald-100/70 text-stone-800 border-emerald-200'
                        }`}
                        title="Copiar link do cardápio online"
                      >
                        <Share2 className="w-3 h-3 text-emerald-700" />
                        <span>{linkCardapioCopiado ? 'Copiado!' : 'Cardápio'}</span>
                      </button>
                      {countNovosDelivery > 0 && (
                        <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-red-600 text-white rounded-full animate-pulse">
                          {countNovosDelivery} novo{countNovosDelivery > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    {([
                      { id: 'ativos', label: `Ativos (${pedidosDeliveryAtivos.length})` },
                      { id: 'novos', label: `Novos (${countNovosDelivery})` },
                      { id: 'preparo', label: 'Preparo' },
                      { id: 'caminho', label: 'A Caminho 🛵' },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFiltroDeliveryCol(f.id)}
                        className={`px-2 py-0.5 rounded-md border transition cursor-pointer ${
                          filtroDeliveryCol === f.id
                            ? f.id === 'novos'
                              ? 'bg-red-600 text-white border-red-700'
                              : 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-stone-700 border-emerald-200 hover:bg-emerald-100/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                    <input
                      type="text"
                      value={buscaDeliveryCol}
                      onChange={(e) => setBuscaDeliveryCol(e.target.value)}
                      placeholder="Buscar cliente, rua, fone..."
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-emerald-200/90 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto pr-0.5">
                    {(() => {
                      const filtrados = pedidosDeliveryAtivos.filter((p) => {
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
                      });
                      if (filtrados.length === 0) {
                        return (
                          <div className="py-12 text-center text-stone-400 text-xs space-y-1.5">
                            <Bike className="w-8 h-8 mx-auto opacity-50 text-emerald-600" />
                            <p className="font-bold text-stone-800 m-0">Nenhum pedido de delivery pendente.</p>
                            <p className="text-[11px] text-stone-500 m-0">
                              Novos pedidos para entrega via motoboy aparecerão aqui automaticamente.
                            </p>
                          </div>
                        );
                      }
                      return filtrados.map((ped) => {
                        const isNovo = ped.status === 'pendente';
                        const selecionado = selecionadoCaixa?.tipo === 'delivery' && selecionadoCaixa.id === ped.id;
                        return (
                          <div
                            key={ped.id}
                            onClick={() => setSelecionadoCaixa({ tipo: 'delivery', id: ped.id })}
                            className={`p-3 rounded-xl border text-xs transition shadow-2xs space-y-2 cursor-pointer ${
                              selecionado
                                ? 'bg-emerald-50 border-2 border-emerald-600 ring-2 ring-emerald-500/20'
                                : isNovo
                                ? 'bg-red-50/50 border-2 border-red-500'
                                : 'bg-white border-emerald-200 hover:bg-emerald-50/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-stone-900">
                                  #{ped.numeroPedido || ped.id.slice(-4)}
                                </span>
                                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-emerald-600 text-white rounded">
                                  DELIVERY
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 text-[9px] font-black uppercase rounded-md text-white ${
                                  isNovo ? 'bg-red-600 animate-pulse' : 'bg-emerald-700'
                                }`}
                              >
                                {isNovo ? '● NOVO' : ped.status.replace('_', ' ').toUpperCase()}
                              </span>
                            </div>
                            <div className="font-black text-stone-950 truncate">
                              👤 {ped.cliente?.nome || 'Cliente'}
                            </div>
                            {ped.enderecoEntrega?.logradouro && (
                              <div className="text-[11px] text-stone-600 truncate">
                                📍 {ped.enderecoEntrega.logradouro}, {ped.enderecoEntrega.numero} - {ped.enderecoEntrega.bairro}
                              </div>
                            )}
                            <div className="pt-1.5 border-t border-emerald-200/70 space-y-1">
                              {ped.itens.slice(0, 4).map((it, i) => (
                                <div key={i} className="flex justify-between items-baseline text-[11px] gap-1">
                                  <span className="truncate text-stone-800 font-medium">
                                    {it.quantidade}x {it.nome}
                                  </span>
                                  <span className="font-mono font-bold text-stone-900 shrink-0">
                                    {formatarBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="pt-2 border-t border-emerald-200/70 flex items-center justify-between gap-1.5">
                              <div className="bg-emerald-100/90 border border-emerald-300 px-2.5 py-1 rounded-xl">
                                <span className="text-[9px] uppercase font-extrabold text-emerald-800 block">Total</span>
                                <span className="font-mono font-black text-sm text-emerald-950 leading-tight">
                                  {formatarBRL(Number(ped.valorTotal || 0))}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                {onImprimirPedidoDelivery && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onImprimirPedidoDelivery(ped);
                                    }}
                                    className="p-1.5 bg-white hover:bg-stone-100 border border-emerald-200 rounded-lg cursor-pointer"
                                    title="Reimprimir comanda"
                                  >
                                    <Printer className="w-3.5 h-3.5 text-emerald-700" />
                                  </button>
                                )}
                                {isNovo && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onAtualizarStatusDelivery(ped.id, 'em_separacao');
                                    }}
                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                  >
                                    ✓ Confirmar
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* Coluna 2: RETIRADA & BALCÃO */}
              <div className="col-span-12 md:col-span-1 xl:col-span-3 flex flex-col">
                <div className="bg-amber-50/60 border border-amber-200/90 rounded-2xl shadow-xs p-3.5 space-y-3 flex-1 flex flex-col min-h-[540px]">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-amber-200/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300/80 shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5 m-0">
                          <span>🛍️ Retirada &amp; Balcão</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-950 font-bold border border-amber-300/80">
                            {pedidosRetiradaAtivos.length}
                          </span>
                        </h2>
                        <p className="text-[10px] text-amber-950/80 font-medium m-0 truncate">
                          Pedidos para retirar no balcão
                        </p>
                      </div>
                    </div>
                    {countNovosRetirada > 0 && (
                      <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-red-600 text-white rounded-full animate-pulse shrink-0">
                        {countNovosRetirada} novo{countNovosRetirada > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    {([
                      { id: 'ativos', label: `Ativos (${pedidosRetiradaAtivos.length})` },
                      { id: 'novos', label: `Novos (${countNovosRetirada})` },
                      { id: 'preparo', label: 'Preparo' },
                      { id: 'pronto', label: 'Pronto p/ Retirar 🛍️' },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFiltroRetiradaCol(f.id)}
                        className={`px-2 py-0.5 rounded-md border transition cursor-pointer ${
                          filtroRetiradaCol === f.id
                            ? f.id === 'novos'
                              ? 'bg-red-600 text-white border-red-700'
                              : f.id === 'pronto'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-100/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                    <input
                      type="text"
                      value={buscaRetiradaCol}
                      onChange={(e) => setBuscaRetiradaCol(e.target.value)}
                      placeholder="Buscar cliente, fone, #..."
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-amber-200/90 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto pr-0.5">
                    {(() => {
                      const filtrados = pedidosRetiradaAtivos.filter((p) => {
                        if (filtroRetiradaCol === 'novos' && p.status !== 'pendente') return false;
                        if (filtroRetiradaCol === 'preparo' && p.status !== 'em_separacao') return false;
                        if (filtroRetiradaCol === 'pronto' && p.status !== 'pronto') return false;
                        if (buscaRetiradaCol.trim()) {
                          return correspondeBusca(
                            buscaRetiradaCol,
                            p.cliente?.nome,
                            p.cliente?.telefone,
                            String(p.numeroPedido || '')
                          );
                        }
                        return true;
                      });
                      if (filtrados.length === 0) {
                        return (
                          <div className="py-12 text-center text-stone-400 text-xs space-y-1.5">
                            <ShoppingBag className="w-8 h-8 mx-auto opacity-50 text-amber-600" />
                            <p className="font-bold text-stone-800 m-0">Nenhum pedido de retirada pendente.</p>
                            <p className="text-[11px] text-stone-500 m-0">
                              Pedidos para retirar no balcão aparecerão aqui.
                            </p>
                          </div>
                        );
                      }
                      return filtrados.map((ped) => {
                        const isNovo = ped.status === 'pendente';
                        const selecionado = selecionadoCaixa?.tipo === 'delivery' && selecionadoCaixa.id === ped.id;
                        return (
                          <div
                            key={ped.id}
                            onClick={() => setSelecionadoCaixa({ tipo: 'delivery', id: ped.id })}
                            className={`p-3 rounded-xl border text-xs transition shadow-2xs space-y-2 cursor-pointer ${
                              selecionado
                                ? 'bg-amber-100/70 border-2 border-amber-600 ring-2 ring-amber-500/20'
                                : isNovo
                                ? 'bg-red-50/50 border-2 border-red-500'
                                : 'bg-white border-amber-200 hover:bg-amber-50/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono font-bold text-stone-900">
                                #{ped.numeroPedido || ped.id.slice(-4)}{' '}
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                                  RETIRADA
                                </span>
                              </span>
                              <span className="font-mono font-black text-amber-950">
                                {formatarBRL(Number(ped.valorTotal || 0))}
                              </span>
                            </div>
                            <div className="font-black text-stone-950 truncate">
                              👤 {ped.cliente?.nome || 'Cliente'}
                            </div>
                            <div className="pt-1.5 border-t border-amber-200/70 flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold uppercase text-amber-800">
                                {isNovo ? '● NOVO' : ped.status === 'pronto' ? '✓ PRONTO' : 'EM PREPARO'}
                              </span>
                              {isNovo && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAtualizarStatusDelivery(ped.id, 'em_separacao');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  ✓ Confirmar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* Coluna 3: MESAS & COMANDAS + RESUMO DO CAIXA */}
              <div className="col-span-12 md:col-span-1 xl:col-span-3 flex flex-col">
                <div className="bg-sky-50/60 border border-sky-200/90 rounded-2xl shadow-xs p-3.5 space-y-3 flex-1 flex flex-col min-h-[540px]">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-sky-200/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1.5 bg-sky-100 text-sky-800 rounded-lg border border-sky-300/80 shrink-0">
                        <UtensilsCrossed className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5 m-0">
                          <span>🍽️ Mesas &amp; Comandas</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-950 font-bold border border-sky-300/80">
                            {comandasAbertas.length}
                          </span>
                        </h2>
                        <p className="text-[10px] text-sky-950/80 font-medium m-0 truncate">
                          Consumo presencial no salão
                        </p>
                      </div>
                    </div>

                    <div className="flex bg-white p-0.5 rounded-lg border border-sky-200/90 text-[10px] font-semibold shrink-0">
                      <button
                        type="button"
                        onClick={() => setFiltroComandasCol('todas')}
                        className={`px-2 py-0.5 rounded transition cursor-pointer ${
                          filtroComandasCol === 'todas'
                            ? 'bg-sky-700 text-white font-bold'
                            : 'text-stone-700 hover:text-stone-950'
                        }`}
                      >
                        Todas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiltroComandasCol('fechar')}
                        className={`px-2 py-0.5 rounded transition cursor-pointer ${
                          filtroComandasCol === 'fechar'
                            ? 'bg-amber-400 text-stone-950 font-bold'
                            : 'text-stone-700 hover:text-stone-950'
                        }`}
                      >
                        Pedindo Conta
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                    <input
                      type="text"
                      value={buscaComandaCol}
                      onChange={(e) => setBuscaComandaCol(e.target.value)}
                      placeholder="Buscar comanda # ou mesa..."
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-sky-200/90 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-2 flex-1 overflow-y-auto pr-0.5">
                    {(() => {
                      const filtradas = comandasAbertas.filter((c) => {
                        if (filtroComandasCol === 'fechar' && !c.pedindoConta) return false;
                        if (buscaComandaCol.trim()) {
                          return correspondeBusca(
                            buscaComandaCol,
                            c.nomeCliente,
                            c.mesaOuReferencia,
                            String(c.numeroComanda)
                          );
                        }
                        return true;
                      });
                      if (filtradas.length === 0) {
                        return (
                          <div className="py-12 text-center text-stone-400 text-xs">
                            Nenhuma comanda aberta no salão.
                          </div>
                        );
                      }
                      return filtradas.map((cmd) => {
                        const isSelected = selecionadoCaixa?.tipo === 'comanda' && selecionadoCaixa.id === cmd.id;
                        return (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={() => setSelecionadoCaixa({ tipo: 'comanda', id: cmd.id })}
                            className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-stone-900 text-white border-2 border-sky-500 ring-2 ring-sky-500/30 shadow-lg'
                                : cmd.pedindoConta
                                ? 'bg-amber-50/90 text-stone-900 border-2 border-amber-400 hover:bg-amber-100/80'
                                : 'bg-white text-stone-900 border border-sky-200/80 hover:bg-sky-100/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-xs font-mono font-bold ${
                                    isSelected ? 'text-sky-400' : 'text-stone-500'
                                  }`}
                                >
                                  #{String(cmd.numeroComanda).padStart(4, '0')}
                                </span>
                                <span className="font-bold text-xs truncate">
                                  {cmd.mesaOuReferencia || cmd.nomeCliente}
                                </span>
                                {cmd.pedindoConta && (
                                  <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase bg-red-600 text-white rounded-full animate-pulse">
                                    Conta
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] block mt-0.5 truncate ${
                                  isSelected ? 'text-sky-300' : 'text-stone-600'
                                }`}
                              >
                                {cmd.nomeCliente}
                              </span>
                            </div>

                            <div className="text-right shrink-0">
                              <div
                                className={`px-2.5 py-1 rounded-xl border text-right font-mono ${
                                  isSelected
                                    ? 'bg-sky-500 text-white border-sky-400'
                                    : cmd.pedindoConta
                                    ? 'bg-amber-100 text-amber-950 border-amber-300'
                                    : 'bg-stone-100 text-stone-900 border-stone-300'
                                }`}
                              >
                                <span className="text-[9px] uppercase tracking-wider block font-black opacity-75">
                                  Total
                                </span>
                                <span className="text-xs sm:text-sm font-black block leading-none">
                                  {formatarBRL(Number(cmd.valorTotal || 0))}
                                </span>
                              </div>
                              <span
                                className={`text-[10px] font-mono block mt-1 ${
                                  isSelected ? 'text-sky-200' : 'text-stone-500'
                                }`}
                              >
                                {cmd.itens.length} {cmd.itens.length === 1 ? 'item' : 'itens'}
                              </span>
                            </div>
                          </button>
                        );
                      });
                    })()}
                  </div>

                  {/* RESUMO DO CAIXA — Fixado na base da coluna */}
                  <div className="mt-auto pt-2.5 border-t border-sky-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-extrabold uppercase tracking-wider text-sky-950 text-[10px]">
                        Resumo do Caixa
                      </span>
                      <span className="text-[11px] text-stone-700 font-mono">
                        Abertura: <strong className="font-black text-stone-950">{formatarBRL(Number(sessaoCaixa?.valorInicialSuprimento || 0))}</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-center text-[11px]">
                      <div className="p-2 bg-stone-100/90 rounded-xl border border-stone-300/80 shadow-2xs">
                        <span className="text-[9px] text-stone-600 block uppercase font-bold">Dinheiro</span>
                        <span className="font-black text-stone-950 font-mono text-xs sm:text-sm block">
                          {formatarBRL(resumoCaixa.dinheiro)}
                        </span>
                      </div>
                      <div className="p-2 bg-emerald-100/80 rounded-xl border border-emerald-300/90 shadow-2xs">
                        <span className="text-[9px] text-emerald-800 block uppercase font-bold">PIX</span>
                        <span className="font-black text-emerald-950 font-mono text-xs sm:text-sm block">
                          {formatarBRL(resumoCaixa.pix)}
                        </span>
                      </div>
                      <div className="p-2 bg-sky-100/80 rounded-xl border border-sky-300/90 shadow-2xs">
                        <span className="text-[9px] text-sky-800 block uppercase font-bold">Débito</span>
                        <span className="font-black text-sky-950 font-mono text-xs sm:text-sm block">
                          {formatarBRL(resumoCaixa.debito)}
                        </span>
                      </div>
                      <div className="p-2 bg-purple-100/80 rounded-xl border border-purple-300/90 shadow-2xs">
                        <span className="text-[9px] text-purple-800 block uppercase font-bold">Crédito</span>
                        <span className="font-black text-purple-950 font-mono text-xs sm:text-sm block">
                          {formatarBRL(resumoCaixa.credito)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Coluna 4: CONFERÊNCIA & PAGAMENTO */}
              <div className="col-span-12 md:col-span-1 xl:col-span-3 flex flex-col">
                <div className="bg-stone-100/70 border border-stone-300/80 rounded-2xl shadow-xs p-5 flex-1 flex flex-col justify-between min-h-[540px]">
                  {comandaSelecionadaObj ? (
                    <>
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-200">
                          <div>
                            <div className="text-base font-black text-stone-900">
                              {comandaSelecionadaObj.mesaOuReferencia || `Comanda #${comandaSelecionadaObj.numeroComanda}`}
                            </div>
                            <div className="text-xs text-stone-500">
                              #{String(comandaSelecionadaObj.numeroComanda).padStart(4, '0')} • {comandaSelecionadaObj.nomeCliente}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {onImprimirComandaMesa && (
                              <button
                                type="button"
                                onClick={() => onImprimirComandaMesa(comandaSelecionadaObj)}
                                className="px-2 py-1.5 bg-white hover:bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                title="Imprimir comanda"
                              >
                                <Printer className="w-3.5 h-3.5 text-amber-600" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelecionadoCaixa(null)}
                              className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200/70 cursor-pointer"
                              title="Desmarcar"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 divide-y divide-stone-200/60 text-xs">
                          {comandaSelecionadaObj.itens.length === 0 ? (
                            <p className="text-stone-500 text-center py-6 m-0">Nenhum item lançado nesta comanda.</p>
                          ) : (
                            comandaSelecionadaObj.itens.map((it) => (
                              <div key={it.id} className="pt-2 first:pt-0 flex justify-between gap-2">
                                <span className="font-semibold text-stone-800">
                                  {it.quantidade}x {it.nome}
                                </span>
                                <span className="font-mono font-bold text-stone-900 shrink-0">
                                  {formatarBRL(it.subtotal)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-stone-200 space-y-1.5 text-xs">
                          <div className="flex justify-between text-stone-600">
                            <span>Subtotal dos produtos:</span>
                            <span className="font-mono font-bold">
                              {formatarBRL(comandaSelecionadaObj.itens.reduce((a, b) => a + b.subtotal, 0))}
                            </span>
                          </div>
                          {Number(comandaSelecionadaObj.desconto || 0) > 0 && (
                            <div className="flex justify-between text-emerald-700 font-bold">
                              <span>Desconto:</span>
                              <span className="font-mono">-{formatarBRL(Number(comandaSelecionadaObj.desconto || 0))}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center pt-2 border-t border-stone-200">
                            <span className="font-black text-stone-950 text-sm">Total da Conta:</span>
                            <span className="text-lg font-black font-mono text-emerald-700">
                              {formatarBRL(Number(comandaSelecionadaObj.valorTotal || 0))}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase tracking-wider text-stone-500 block">
                            Forma de Pagamento
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            {([
                              { id: 'pix', label: 'PIX' },
                              { id: 'dinheiro', label: 'Dinheiro' },
                              { id: 'cartao_debito', label: 'Débito' },
                              { id: 'cartao_credito', label: 'Crédito' },
                              { id: 'fiado', label: 'Fiado / Caderneta' },
                            ] as const).map((fp) => (
                              <button
                                key={fp.id}
                                type="button"
                                onClick={() => setFormaPgtoFechamento(fp.id)}
                                className={`py-2 px-2.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                                  fp.id === 'fiado' ? 'col-span-2' : ''
                                } ${
                                  formaPgtoFechamento === fp.id
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                                }`}
                              >
                                {fp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onFecharComanda(comandaSelecionadaObj.id, formaPgtoFechamento);
                          setSelecionadoCaixa(null);
                        }}
                        className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black cursor-pointer shadow-sm mt-4"
                      >
                        ✓ Finalizar Pagamento &amp; Fechar Mesa
                      </button>
                    </>
                  ) : deliverySelecionadoObj ? (
                    <>
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-200">
                          <div>
                            <div className="text-base font-black text-stone-900">
                              Pedido #{deliverySelecionadoObj.numeroPedido || deliverySelecionadoObj.id.slice(-4)}
                            </div>
                            <div className="text-xs text-stone-500">
                              {deliverySelecionadoObj.cliente?.nome || 'Cliente'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {onImprimirPedidoDelivery && (
                              <button
                                type="button"
                                onClick={() => onImprimirPedidoDelivery(deliverySelecionadoObj)}
                                className="px-2 py-1.5 bg-white hover:bg-stone-50 border border-stone-200 rounded-xl cursor-pointer"
                                title="Imprimir pedido"
                              >
                                <Printer className="w-3.5 h-3.5 text-amber-600" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelecionadoCaixa(null)}
                              className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200/70 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1 divide-y divide-stone-200/60 text-xs">
                          {deliverySelecionadoObj.itens.map((it, idx) => (
                            <div key={idx} className="pt-2 first:pt-0 flex justify-between gap-2">
                              <span className="font-semibold text-stone-800">
                                {it.quantidade}x {it.nome}
                              </span>
                              <span className="font-mono font-bold text-stone-900 shrink-0">
                                {formatarBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-stone-200 flex justify-between items-center">
                          <span className="font-black text-stone-950 text-sm">Total do Pedido:</span>
                          <span className="text-lg font-black font-mono text-emerald-700">
                            {formatarBRL(Number(deliverySelecionadoObj.valorTotal || 0))}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onAtualizarStatusDelivery(deliverySelecionadoObj.id, 'entregue');
                          setSelecionadoCaixa(null);
                        }}
                        className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black cursor-pointer shadow-sm mt-4"
                      >
                        ✓ Finalizar Pagamento &amp; Concluir Entrega
                      </button>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-stone-500 p-6 space-y-3">
                      <Receipt className="w-12 h-12 text-stone-400" />
                      <p className="text-sm font-bold text-stone-800 m-0">Selecione uma comanda ou pedido</p>
                      <p className="text-xs text-stone-500 max-w-xs m-0 leading-relaxed">
                        Ao selecionar uma mesa, retirada ou delivery, você poderá conferir o consumo, aplicar descontos e registrar pagamentos.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </main>
          )}

          {/* SUB-ABA 2: PEDIDO NO BALCÃO (1:1 CaixaView.tsx) */}
          {subAbaCaixa === 'balcao' && (
            <main className="max-w-[1920px] mx-auto w-full p-3 sm:p-4 flex-1">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Catálogo à esquerda */}
                <div className="lg:col-span-7 xl:col-span-8 space-y-3.5">
                  <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={buscaBalcao}
                        onChange={(e) => setBuscaBalcao(e.target.value)}
                        placeholder="Buscar produtos por nome, código ou ingrediente..."
                        className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {categoriasBalcao.map((cat) => {
                        const count =
                          cat === 'Todas'
                            ? produtosUnicos.length
                            : produtosUnicos.filter((p) => String(p.categoria || 'Geral').trim() === cat).length;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCatBalcao(cat)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer border ${
                              catBalcao === cat
                                ? 'bg-[#FF8A00] text-white border-[#FF8A00] shadow-xs'
                                : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
                            }`}
                          >
                            {cat} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {produtosBalcaoFiltrados.length === 0 ? (
                    <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center space-y-2">
                      <div className="text-3xl">🔍</div>
                      <h4 className="text-sm font-bold text-stone-800 m-0">Nenhum produto encontrado</h4>
                      <p className="text-xs text-stone-500 m-0">
                        Tente buscar por outro termo ou selecione outra categoria.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3.5 sm:gap-4">
                      {produtosBalcaoFiltrados.map((p) => {
                        const custom = produtoCustomizavel(p);
                        const promo = isPromocaoFoodAtiva(p);
                        const precoEfetivo = obterPrecoEfetivoFood(p);
                        const noCarrinho = itensBalcao
                          .filter((it) => it.codigo === p.codigo)
                          .reduce((s, it) => s + it.quantidade, 0);

                        return (
                          <div
                            key={p.codigo}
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
                                    preco_unitario: precoEfetivo,
                                  },
                                ]);
                              }
                            }}
                            className={`bg-white border rounded-2xl p-3.5 sm:p-4 flex gap-3.5 sm:gap-4 shadow-2xs hover:shadow-md transition-all cursor-pointer group relative ${
                              noCarrinho > 0
                                ? 'border-[#FF8A00] ring-2 ring-[#FF8A00]/30'
                                : 'border-stone-200/90 hover:border-amber-400'
                            }`}
                          >
                            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shrink-0 bg-stone-100 border border-stone-200/60 flex items-center justify-center">
                              {p.foto ? (
                                <img
                                  src={p.foto}
                                  alt={p.nome}
                                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                />
                              ) : (
                                <span className="text-3xl">🍕</span>
                              )}
                              {promo && (
                                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-lg text-[10px] font-black bg-red-600 text-white shadow-xs uppercase">
                                  Promoção
                                </span>
                              )}
                              {custom && (
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-lg text-[10px] font-black bg-[#FF8A00] text-white shadow-xs uppercase">
                                  {p.tipoFood === 'pizza' ? 'Pizza' : p.tipoFood === 'acai' ? 'Açaí' : 'Montar'}
                                </span>
                              )}
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                              <div>
                                <div className="flex items-start justify-between gap-1.5">
                                  <h4 className="font-black text-sm sm:text-base text-stone-900 leading-tight truncate m-0">
                                    {p.nome}
                                  </h4>
                                  <span className="text-[10px] font-mono font-bold text-stone-400 uppercase shrink-0">
                                    {p.codigo}
                                  </span>
                                </div>
                                <p className="text-xs text-stone-500 line-clamp-2 sm:line-clamp-3 mt-1.5 mb-0 leading-relaxed">
                                  {p.descricaoFood || p.descricao || 'Preparado artesanalmente com ingredientes selecionados.'}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-2.5 mt-auto gap-2">
                                <div className="flex flex-col">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-base sm:text-lg font-black font-mono text-[#FF8A00]">
                                      {formatarBRL(precoEfetivo)}
                                    </span>
                                    {promo && (
                                      <span className="text-xs line-through text-stone-400 font-mono">
                                        {formatarBRL(Number(p.preco_venda || 0))}
                                      </span>
                                    )}
                                  </div>
                                  {custom && (
                                    <span className="text-[10px] text-stone-400 font-medium uppercase leading-tight">
                                      A partir de
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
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
                                          preco_unitario: precoEfetivo,
                                        },
                                      ]);
                                    }
                                  }}
                                  className={
                                    custom
                                      ? 'px-3 py-2 bg-[#FF8A00] hover:bg-[#E07A00] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0'
                                      : 'relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FF8A00] hover:bg-[#E07A00] text-white font-bold flex items-center justify-center transition shadow-xs cursor-pointer shrink-0'
                                  }
                                >
                                  {custom ? (
                                    <>
                                      <span>{p.tipoFood === 'pizza' ? 'Montar Pizza' : 'Montar'}</span>
                                      {noCarrinho > 0 && (
                                        <span className="px-1.5 text-[10px] bg-stone-950 text-white rounded-full font-mono font-bold">
                                          {noCarrinho}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-5 h-5 stroke-[3]" />
                                      {noCarrinho > 0 && (
                                        <span className="absolute -top-1.5 -right-1.5 bg-stone-950 text-white text-[10px] min-w-4 h-4 px-1 rounded-full font-mono font-bold flex items-center justify-center border border-white">
                                          {noCarrinho}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Resumo do Pedido no Balcão (Direita) */}
                <div className="lg:col-span-5 xl:col-span-4">
                  <div className="bg-white border border-stone-200 rounded-2xl shadow-xs p-4 space-y-4 sticky top-[76px]">
                    <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-amber-500/10 text-amber-600 rounded-xl">
                          <ShoppingBag className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider m-0">
                            Resumo do Pedido no Balcão
                          </h3>
                          <p className="text-[11px] text-stone-500 m-0">
                            {itensBalcao.length} {itensBalcao.length === 1 ? 'item diferente' : 'itens diferentes'} no carrinho
                          </p>
                        </div>
                      </div>
                      {itensBalcao.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setItensBalcao([])}
                          className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                        >
                          Limpar
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block">
                        Modalidade do Pedido
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200">
                        <button
                          type="button"
                          onClick={() => setModalidadeBalcao('retirada')}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            modalidadeBalcao === 'retirada'
                              ? 'bg-amber-600 text-white shadow-2xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Retirada / Levar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalidadeBalcao('mesa')}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            modalidadeBalcao === 'mesa'
                              ? 'bg-sky-600 text-white shadow-2xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <UtensilsCrossed className="w-3.5 h-3.5" />
                          <span>Na Mesa</span>
                        </button>
                      </div>
                    </div>

                    {modalidadeBalcao === 'mesa' && (
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
                          Selecione a Mesa
                        </label>
                        <select
                          value={mesaBalcaoSel}
                          onChange={(e) => setMesaBalcaoSel(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900"
                        >
                          {Array.from({ length: qtdMesasTotal }, (_, i) => {
                            const label = `Mesa ${String(i + 1).padStart(2, '0')}`;
                            return (
                              <option key={label} value={label}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
                          Nome do Cliente {modalidadeBalcao === 'retirada' ? '(para chamar na retirada)' : ''}
                        </label>
                        <input
                          type="text"
                          value={clienteBalcao}
                          onChange={(e) => setClienteBalcao(e.target.value)}
                          placeholder="Ex: Paulo ou Cliente Balcão"
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
                          Telefone / WhatsApp (opcional)
                        </label>
                        <input
                          type="tel"
                          value={telBalcao}
                          onChange={(e) => setTelBalcao(e.target.value)}
                          placeholder="(99) 99999-9999"
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                        />
                      </div>
                    </div>

                    {modalidadeBalcao === 'retirada' && (
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block">
                          Forma de Pagamento
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { id: 'pix', label: 'PIX', icon: QrCode },
                            { id: 'dinheiro', label: 'Dinheiro', icon: Banknote },
                            { id: 'cartao_debito', label: 'Débito', icon: CreditCard },
                            { id: 'cartao_credito', label: 'Crédito', icon: CreditCard },
                            { id: 'pagar_retirada', label: 'Pagar na Retirada', icon: Clock },
                          ].map((fp) => {
                            const Icon = fp.icon;
                            const isSelected = pgtoBalcao === fp.id;
                            return (
                              <button
                                key={fp.id}
                                type="button"
                                onClick={() => setPgtoBalcao(fp.id as typeof pgtoBalcao)}
                                className={`p-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                                  fp.id === 'pagar_retirada' ? 'col-span-2' : ''
                                } ${
                                  isSelected
                                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{fp.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
                        Observações da Comanda / Cozinha
                      </label>
                      <textarea
                        rows={2}
                        value={obsBalcao}
                        onChange={(e) => setObsBalcao(e.target.value)}
                        placeholder="Ex: Sem cebola, caprichar no orégano, cliente vai aguardar no balcão..."
                        className="w-full p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs text-stone-900"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase text-stone-500">
                        <span>Itens do Pedido ({qtdItensBalcao})</span>
                        <span>Subtotal</span>
                      </div>
                      <div className="border border-stone-200/80 rounded-xl bg-stone-50/70 p-2 space-y-1.5 max-h-48 overflow-y-auto">
                        {itensBalcao.length === 0 ? (
                          <div className="text-center text-xs text-stone-400 py-5">
                            Nenhum item adicionado ainda.
                            <br />
                            Selecione os produtos ao lado para incluir no pedido.
                          </div>
                        ) : (
                          itensBalcao.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 text-xs bg-white p-2 rounded-lg border border-stone-200/70"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-stone-800 truncate">{it.nome}</div>
                                <div className="text-[10px] font-mono text-stone-500">
                                  {formatarBRL(it.preco_unitario * it.quantidade)}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => alterarQtdItemBalcao(it.id, -1)}
                                  className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-5 text-center font-mono font-bold text-xs">
                                  {it.quantidade}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => alterarQtdItemBalcao(it.id, 1)}
                                  className="w-6 h-6 rounded-md bg-[#FF8A00] text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="border-t border-stone-200 pt-3 flex items-center justify-between">
                      <span className="text-xs font-black text-stone-700 uppercase">Total do Pedido</span>
                      <span className="text-xl font-black font-mono text-emerald-700">
                        {formatarBRL(totalBalcao)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={itensBalcao.length === 0}
                      onClick={() => {
                        onRegistrarPedidoBalcao({
                          itens: itensBalcao,
                          modalidade: modalidadeBalcao,
                          nomeCliente:
                            modalidadeBalcao === 'mesa'
                              ? clienteBalcao.trim()
                                ? `${mesaBalcaoSel} - ${clienteBalcao.trim()}`
                                : mesaBalcaoSel
                              : clienteBalcao.trim() || 'Cliente Balcão',
                          telefone: telBalcao.trim(),
                          formaPagamento: pgtoBalcao,
                          observacao: obsBalcao.trim(),
                        });
                        setItensBalcao([]);
                        setClienteBalcao('');
                        setTelBalcao('');
                        setObsBalcao('');
                      }}
                      className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-black cursor-pointer shadow-sm"
                    >
                      ✓ Lançar Pedido &amp; Enviar p/ Cozinha
                    </button>
                  </div>
                </div>
              </div>
            </main>
          )}

          {/* SUB-ABA 3: GESTÃO DE PEDIDOS & PRODUÇÃO — 3 COLUNAS FULL-WIDTH */}
          {subAbaCaixa === 'producao' && (
            <main className="max-w-[1920px] mx-auto w-full p-3 sm:p-4 space-y-4 flex-1">
              <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="text-stone-500 uppercase text-[10px] mr-1">CANAL:</span>
                  {([
                    { id: 'todos', label: `Todos (${prodDeliveryFiltrados.length + prodRetiradaFiltrados.length + prodMesasFiltradas.length})` },
                    { id: 'delivery', label: `🛵 Delivery (${prodDeliveryFiltrados.length})` },
                    { id: 'retirada', label: `🛍️ Retirada / Buscar (${prodRetiradaFiltrados.length})` },
                    { id: 'mesas', label: `🍽️ Mesas (${prodMesasFiltradas.length})` },
                  ] as const).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCanalProducao(c.id)}
                      className={`px-3 py-1.5 rounded-lg border cursor-pointer transition ${
                        canalProducao === c.id
                          ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                    {([
                      { id: 'todos', label: 'TODOS' },
                      { id: 'novos', label: `● NOVOS (${totalNovos})` },
                      { id: 'preparo', label: 'EM PREPARO' },
                      { id: 'prontos', label: 'PRONTOS' },
                      { id: 'caminho', label: 'A CAMINHO' },
                      { id: 'entregues', label: 'ENTREGUES' },
                    ] as const).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStatusProducao(st.id)}
                        className={`px-3 py-1.5 rounded-lg border cursor-pointer transition ${
                          statusProducao === st.id
                            ? st.id === 'novos'
                              ? 'bg-red-700 text-white border-red-800'
                              : st.id === 'preparo'
                              ? 'bg-amber-600 text-white border-amber-700'
                              : st.id === 'prontos'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : st.id === 'caminho'
                              ? 'bg-purple-600 text-white border-purple-700'
                              : 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200/70'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaProducao}
                      onChange={(e) => setBuscaProducao(e.target.value)}
                      placeholder="Buscar cliente, mesa, fone..."
                      className="w-full pl-9 pr-3.5 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch min-h-[calc(100vh-290px)]">
                {(canalProducao === 'todos' || canalProducao === 'delivery') && (
                  <div className="bg-emerald-50/60 border border-emerald-200/90 rounded-2xl p-3.5 space-y-3 flex flex-col">
                    <div className="flex items-center gap-2 pb-2 border-b border-emerald-200/70">
                      <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300/80">
                        <Bike className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🛵 Delivery ({prodDeliveryFiltrados.length})
                        </h3>
                        <p className="text-[10px] text-emerald-950/80 m-0">Entregas motoboy com histórico</p>
                      </div>
                    </div>
                    <div className="space-y-3 flex-1">
                      {prodDeliveryFiltrados.length === 0 ? (
                        <p className="text-xs text-stone-400 py-8 text-center font-medium m-0">
                          Nenhum pedido de delivery neste filtro.
                        </p>
                      ) : (
                        prodDeliveryFiltrados.map((ped) => (
                          <div key={ped.id} className="bg-white rounded-2xl border border-emerald-200 p-3.5 space-y-2 shadow-2xs text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-emerald-600 text-white rounded-md">
                                DELIVERY #{ped.numeroPedido || ped.id.slice(-4)}
                              </span>
                              <span className="font-mono font-bold text-emerald-800">
                                {formatarBRL(Number(ped.valorTotal || 0))}
                              </span>
                            </div>
                            <div className="font-black text-stone-900">👤 {ped.cliente?.nome || 'Cliente'}</div>
                            <div className="text-stone-600">
                              {ped.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}
                            </div>
                            <div className="flex items-center gap-1.5 pt-2 border-t border-stone-100 flex-wrap">
                              {onImprimirPedidoDelivery && (
                                <button
                                  type="button"
                                  onClick={() => onImprimirPedidoDelivery(ped)}
                                  className="p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 text-stone-600" />
                                </button>
                              )}
                              {ped.status === 'pendente' && (
                                <button
                                  type="button"
                                  onClick={() => onAtualizarStatusDelivery(ped.id, 'em_separacao')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirmar
                                </button>
                              )}
                              {ped.status === 'em_separacao' && (
                                <button
                                  type="button"
                                  onClick={() => onAtualizarStatusDelivery(ped.id, 'pronto')}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 text-[11px] font-bold cursor-pointer"
                                >
                                  Pronto
                                </button>
                              )}
                              {ped.status !== 'entregue' && (
                                <button
                                  type="button"
                                  onClick={() => onAtualizarStatusDelivery(ped.id, 'entregue')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  ✓ Entregue
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {(canalProducao === 'todos' || canalProducao === 'retirada') && (
                  <div className="bg-amber-50/60 border border-amber-200/90 rounded-2xl p-3.5 space-y-3 flex flex-col">
                    <div className="flex items-center gap-2 pb-2 border-b border-amber-200/70">
                      <span className="p-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300/80">
                        <ShoppingBag className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🛍️ Retirada / Buscar ({prodRetiradaFiltrados.length})
                        </h3>
                        <p className="text-[10px] text-amber-950/80 m-0">Retiradas no balcão com histórico</p>
                      </div>
                    </div>
                    <div className="space-y-3 flex-1">
                      {prodRetiradaFiltrados.length === 0 ? (
                        <p className="text-xs text-stone-400 py-8 text-center font-medium m-0">
                          Nenhum pedido de retirada neste filtro.
                        </p>
                      ) : (
                        prodRetiradaFiltrados.map((ped) => (
                          <div key={ped.id} className="bg-white rounded-2xl border border-amber-200 p-3.5 space-y-2 shadow-2xs text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-amber-500 text-white rounded-md">
                                RETIRADA #{ped.numeroPedido || ped.id.slice(-4)}
                              </span>
                              <span className="font-mono font-bold text-amber-900">
                                {formatarBRL(Number(ped.valorTotal || 0))}
                              </span>
                            </div>
                            <div className="font-black text-stone-900">👤 {ped.cliente?.nome || 'Cliente'}</div>
                            <div className="text-stone-600">
                              {ped.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}
                            </div>
                            <div className="flex items-center gap-1.5 pt-2 border-t border-stone-100 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelecionadoCaixa({ tipo: 'delivery', id: ped.id });
                                  setSubAbaCaixa('comandas');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Caixa →
                              </button>
                              {ped.status === 'pendente' && (
                                <button
                                  type="button"
                                  onClick={() => onAtualizarStatusDelivery(ped.id, 'em_separacao')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirmar
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {(canalProducao === 'todos' || canalProducao === 'mesas') && (
                  <div className="bg-sky-50/60 border border-sky-200/90 rounded-2xl p-3.5 space-y-3 flex flex-col">
                    <div className="flex items-center gap-2 pb-2 border-b border-sky-200/70">
                      <span className="p-1.5 rounded-lg bg-sky-100 text-sky-800 border border-sky-300/80">
                        <UtensilsCrossed className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🍽️ Mesas &amp; Salão ({prodMesasFiltradas.length})
                        </h3>
                        <p className="text-[10px] text-sky-950/80 m-0">Consumo em mesas com histórico</p>
                      </div>
                    </div>
                    <div className="space-y-3 flex-1">
                      {prodMesasFiltradas.length === 0 ? (
                        <p className="text-xs text-stone-400 py-8 text-center font-medium m-0">
                          Nenhuma comanda de mesa neste filtro.
                        </p>
                      ) : (
                        prodMesasFiltradas.map((cmd) => (
                          <div key={cmd.id} className="bg-white rounded-2xl border border-sky-200 p-3.5 space-y-2 shadow-2xs text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-stone-900 text-white rounded-md">
                                {cmd.mesaOuReferencia || `Comanda #${cmd.numeroComanda}`}
                              </span>
                              <span className="font-mono font-bold text-sky-900">
                                {formatarBRL(Number(cmd.valorTotal || 0))}
                              </span>
                            </div>
                            <div className="font-black text-stone-900">👤 {cmd.nomeCliente}</div>
                            <div className="text-stone-600">
                              {cmd.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}
                            </div>
                            <div className="flex items-center gap-1.5 pt-2 border-t border-stone-100 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelecionadoCaixa({ tipo: 'comanda', id: cmd.id });
                                  setSubAbaCaixa('comandas');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Caixa →
                              </button>
                              {onImprimirComandaMesa && (
                                <button
                                  type="button"
                                  onClick={() => onImprimirComandaMesa(cmd)}
                                  className="p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 text-stone-600" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </main>
          )}
        </div>
      )}

      {/* =========================================================
          MÓDULO 04: ADMIN & GESTÃO — FULL-HEIGHT SIDEBAR (1:1 AdminView.tsx)
         ========================================================= */}
      {moduloAtivo === 'admin' && (
        <div className="flex flex-col flex-1 w-full min-h-[calc(100vh-56px)] bg-[#FAF7F2]">
          {/* Header edge-to-edge */}
          <header className="w-full shrink-0 z-20 bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 py-2">
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setAdminSidebarAberta((prev) => !prev)}
                  className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white border border-stone-700/80 transition cursor-pointer shrink-0 flex items-center justify-center"
                  title={adminSidebarAberta ? 'Ocultar menu lateral' : 'Mostrar menu lateral'}
                  aria-label="Alternar menu lateral admin"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="w-8 h-8 rounded-xl bg-red-700 text-white flex items-center justify-center shadow-xs shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate m-0">
                    Painel do Administrador &amp; Gestão
                  </h1>
                  <p className="text-[11px] text-stone-400 font-medium truncate m-0">
                    📍 Loja: {loja?.nome || 'Matriz'} • BI • Cardápio • Mesas • Equipe
                  </p>
                </div>
              </div>

              {renderKpiStrip()}

              <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Sistema Online</span>
              </span>
            </div>

            {/* Mobile Tab Selector */}
            <div className="md:hidden pt-2.5 w-full">
              <select
                value={subAbaAdmin}
                onChange={(e) => setSubAbaAdmin(e.target.value as 'cardapio' | 'opcoes' | 'mesas')}
                className="w-full px-3.5 py-2.5 bg-stone-950 border-2 border-stone-700 text-white text-xs font-bold rounded-xl"
              >
                <option value="cardapio">🍕 Cardápio ({produtosUnicos.length} produtos)</option>
                <option value="opcoes">📦 Opções &amp; Bordas</option>
                <option value="mesas">🪑 Mesas ({qtdMesasTotal} mesas)</option>
              </select>
            </div>
          </header>

          {/* Split Full-Height Container: Sidebar fixa à esquerda + Conteúdo */}
          <div className="flex-1 flex w-full overflow-hidden relative min-h-[calc(100vh-116px)]">
            <aside
              className={`hidden md:flex flex-col shrink-0 bg-stone-900 border-r border-stone-800 text-white overflow-y-auto z-10 shadow-xl transition-all duration-200 ${
                adminSidebarAberta
                  ? 'w-64 lg:w-72 opacity-100'
                  : 'w-0 overflow-hidden border-r-0 pointer-events-none opacity-0 p-0'
              }`}
            >
              <div className="p-3 border-b border-stone-800/80 shrink-0 bg-stone-900 sticky top-0 z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdminSidebarAberta((prev) => !prev)}
                    className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer flex items-center justify-center shrink-0"
                    title="Recolher menu"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 py-1 m-0 select-none">
                    Módulos Administrativos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminSidebarAberta(false)}
                  className="p-1 rounded-lg text-stone-500 hover:text-white hover:bg-stone-800 transition cursor-pointer"
                  title="Recolher menu lateral"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <nav className="p-3 space-y-1.5 flex-1">
                <button
                  type="button"
                  onClick={onAbrirGraficos}
                  className="w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                >
                  <BarChart3 className="w-4 h-4 shrink-0 text-amber-400" />
                  <span className="truncate">Gráficos (BI)</span>
                </button>

                <button
                  type="button"
                  onClick={onAbrirRelatorios}
                  className="w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                >
                  <TrendingUp className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span className="truncate">Métricas de Vendas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('cardapio')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-between text-xs text-left ${
                    subAbaAdmin === 'cardapio'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UtensilsCrossed className="w-4 h-4 shrink-0" />
                    <span className="truncate">Cardápio</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      subAbaAdmin === 'cardapio' ? 'bg-red-900/80 text-white' : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {produtosUnicos.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('opcoes')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs text-left ${
                    subAbaAdmin === 'opcoes'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <Boxes className="w-4 h-4 shrink-0" />
                  <span className="truncate">Opções &amp; Bordas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('mesas')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-between text-xs text-left ${
                    subAbaAdmin === 'mesas'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" />
                    <span className="truncate">Mesas</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      subAbaAdmin === 'mesas' ? 'bg-red-900/80 text-white' : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {qtdMesasTotal}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onAbrirEquipe}
                  className="w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                >
                  <Users className="w-4 h-4 shrink-0 text-sky-400" />
                  <span className="truncate">Equipe &amp; Acessos</span>
                </button>

                <div className="pt-2 pb-1">
                  <hr className="border-stone-800" />
                </div>

                <button
                  type="button"
                  onClick={onAbrirConfigDeliveryModal}
                  className="w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="truncate">Configurações &amp; Taxas</span>
                </button>

                <button
                  type="button"
                  onClick={onAbrirFiscal}
                  className="w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">Fiscal &amp; NFC-e</span>
                </button>

                {/* Seção de Gestão Completa — Redundância zero-perda do Menu Lateral */}
                <div className="pt-3 pb-1">
                  <hr className="border-stone-800 mb-2" />
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-stone-500 m-0">
                    Gestão Completa (PDV)
                  </p>
                </div>

                {onAbrirPromocoes && (
                  <button
                    type="button"
                    onClick={onAbrirPromocoes}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <Flame className="w-4 h-4 shrink-0 text-amber-400" />
                    <span className="truncate">Promoções &amp; Combos</span>
                  </button>
                )}

                {onAbrirDespesas && (
                  <button
                    type="button"
                    onClick={onAbrirDespesas}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <Tag className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span className="truncate">Despesas &amp; Boletos</span>
                  </button>
                )}

                {onAbrirDevedores && (
                  <button
                    type="button"
                    onClick={onAbrirDevedores}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <CreditCard className="w-4 h-4 shrink-0 text-rose-400" />
                    <span className="truncate">Devedores / Fiado</span>
                  </button>
                )}

                {onAbrirEntradaNota && (
                  <button
                    type="button"
                    onClick={onAbrirEntradaNota}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <FileCheck2 className="w-4 h-4 shrink-0 text-sky-400" />
                    <span className="truncate">Entrada XML / NF-e</span>
                  </button>
                )}

                {onAbrirPosicaoEstoque && (
                  <button
                    type="button"
                    onClick={onAbrirPosicaoEstoque}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <Layers className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span className="truncate">Posição de Estoque</span>
                  </button>
                )}

                {onAbrirCentralPagamentos && (
                  <button
                    type="button"
                    onClick={onAbrirCentralPagamentos}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <Wallet className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span className="truncate">Pagamentos &amp; Fiscal</span>
                  </button>
                )}

                {onAbrirDefinicoes && (
                  <button
                    type="button"
                    onClick={onAbrirDefinicoes}
                    className="w-full px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs font-semibold text-stone-300 hover:text-white hover:bg-white/10 text-left"
                  >
                    <Sparkles className="w-4 h-4 shrink-0 text-orange-400" />
                    <span className="truncate">Definições</span>
                  </button>
                )}

                {onAbrirMenuLateral && (
                  <button
                    type="button"
                    onClick={onAbrirMenuLateral}
                    className="w-full px-3.5 py-2.5 mt-1 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 transition cursor-pointer flex items-center gap-2.5 text-xs font-bold text-amber-300 text-left"
                  >
                    <Menu className="w-4 h-4 shrink-0" />
                    <span className="truncate">Menu Lateral Completo (☰)</span>
                  </button>
                )}
              </nav>
            </aside>

            {/* Conteúdo Principal à Direita — Preenche 100% da largura restante */}
            <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 space-y-5">
              {subAbaAdmin === 'cardapio' && (
                <FoodCatalogoAdminPanel
                  estoque={estoque}
                  onSalvarProdutoFood={onSalvarProdutoFood}
                  onExcluirProdutoFood={onExcluirProdutoFood}
                />
              )}

              {subAbaAdmin === 'opcoes' && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs">
                    <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                      OPÇÕES DE PERSONALIZAÇÃO &amp; BORDAS
                    </h3>
                    <p className="text-xs text-stone-500 m-0 mt-0.5">
                      Cadastre tamanhos, bordas recheadas e adicionais disponíveis para sua loja.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tamanhos */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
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
                          className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                        >
                          + Tamanho
                        </button>
                      </div>
                      <div className="space-y-2">
                        {tamanhosGlobais.map((t) => (
                          <div
                            key={t.id}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold text-stone-900">{t.nome}</div>
                              <div className="text-[11px] text-stone-500">Mult: {t.multiplicador}x</div>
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
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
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
                          className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer"
                        >
                          + Borda
                        </button>
                      </div>
                      <div className="space-y-2">
                        {bordasGlobais.map((b) => (
                          <div
                            key={b.nome}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold text-stone-900">{b.nome}</div>
                              <div className="text-[11px] text-stone-500">
                                {b.preco > 0 ? `+ ${formatarBRL(b.preco)}` : 'Sem custo extra'}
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
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs md:col-span-2">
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
                          className="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer"
                        >
                          + Adicional
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {adicionaisGlobais.map((a) => (
                          <div
                            key={a.nome}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold text-stone-900">{a.nome}</div>
                              <div className="text-[11px] text-stone-500">+ {formatarBRL(a.preco)}</div>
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
                <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 shadow-2xs">
                  <div>
                    <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                      Configuração de Mesas do Salão
                    </h3>
                    <p className="text-xs text-stone-500 m-0 mt-1">
                      Defina quantas mesas aparecem na aba <strong>01 MESAS</strong>.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={4}
                      max={40}
                      value={qtdMesasTotal}
                      onChange={(e) =>
                        onSalvarConfigDelivery({
                          ...configDelivery,
                          qtdMesasFood: Math.max(4, Math.min(40, Number(e.target.value) || 12)),
                        })
                      }
                      className="w-28 px-3 py-2.5 rounded-xl border border-stone-200 text-base font-black font-mono"
                    />
                    <span className="text-xs font-bold text-stone-600">mesas ativas no mapa</span>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      )}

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
