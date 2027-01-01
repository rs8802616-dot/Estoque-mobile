import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Heart,
  Home,
  KeyRound,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Moon,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Sun,
  Tag,
  Timer,
  Trash2,
  User,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import {
  obterSlugCanonicoLoja,
  type ConfiguracaoDelivery,
  type CupomDescontoDelivery,
  type ItemEstoque,
  type PedidoDelivery,
  type PromocaoBannerDelivery,
  type RegraCompreGanheDelivery,
  type Supermercado,
  type TaxaBairro,
} from '../../types';
import {
  TAGS_ALIMENTARES_CATALOGO,
  obterStatusDisponibilidadeItemFood,
} from '../../utils/foodPromocoesAvancadasUtils';
import { ehProdutoEstoqueIlimitado } from '../../utils/relatoriosFinanceiros';
import { ehUrlImagemExternaTerceiro } from '../../lib/imageCompressor';
import { categoriaCorresponde } from '../../utils/buscaUtils';
import { mascaraTelefone } from '../../lib/mascaras';
import {
  calcularCombosDisponiveis,
  obterRestantePromocao,
} from '../../utils/promocoesBannerUtils';
import { obterTop3MaisPedidosCardapio } from '../../utils/maisPedidosUtils';
import { formatarNumeroPedido } from '../../utils/formatters';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from '../FoodCatalogoAdminPanel';
import { MapaPinVisual } from '../MapaPinVisual';
import { PixIcon } from '../PixIcon';
import type { CobrancaPixOnlineAtiva } from '../../lib/pixOnlineClient';

interface ItemCarrinhoFood {
  item: ItemEstoque;
  qtd: number;
}

interface CategoriaFoodItem {
  chave: string;
  label: string;
}

interface EnderecoClienteFood {
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  referencia: string;
  latitude?: number;
  longitude?: number;
  precisao?: number;
}

interface EnderecoSalvoClienteFood {
  id: string;
  apelido: string;
  endereco: EnderecoClienteFood;
  bairroSelecionadoId: string;
}

export interface FoodCardapioClienteViewProps {
  loja: Supermercado | null;
  lojaScopeId: string;
  configDelivery: ConfiguracaoDelivery;
  modoTelaCheia: boolean;
  onFechar: () => void;
  carregando: boolean;
  statusLoja: { aberta: boolean; motivo?: string; horarioFormatado: string };
  etapa: 'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos';
  setEtapa: (etapa: 'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos') => void;
  estoque: ItemEstoque[];
  estoqueAgrupado: ItemEstoque[];
  produtosDisponiveis: ItemEstoque[];
  produtosExibicao: ItemEstoque[];
  totalItensCliente: number;
  limiteVisivelCliente: number;
  onCarregarMais: () => void;
  onMostrarTodos: () => void;
  sentinelaScrollRef: React.RefObject<HTMLDivElement | null>;
  categoriasDisponiveis: CategoriaFoodItem[];
  categoriaSelecionada: string;
  setCategoriaSelecionada: React.Dispatch<React.SetStateAction<string>>;
  busca: string;
  setBusca: (valor: string) => void;
  promocoesBannerVigentes: PromocaoBannerDelivery[];
  promocoesCarrosselVigentes: PromocaoBannerDelivery[];
  mapaPromoCarrosselPorCodigo: Map<string, PromocaoBannerDelivery>;
  pedidosExistentes: PedidoDelivery[];
  pedidosDoCliente: PedidoDelivery[];
  pedidoAtivoVitrine: PedidoDelivery | null;
  pedidoRastreioAtual: PedidoDelivery | null;
  onAbrirRastreio: (pedido: PedidoDelivery) => void;
  onRepetirPedido: (pedido: PedidoDelivery) => void;
  onAbrirCancelarPedido: (pedido: PedidoDelivery) => void;
  onSincronizarPedidos: () => void;
  sincronizandoPedidos: boolean;
  ultimaAtualizacaoRastreio: number | null;
  onEnviarWhatsAppLoja: (pedido: PedidoDelivery) => void;
  carrinho: Record<string, ItemCarrinhoFood>;
  itensCarrinho: ItemCarrinhoFood[];
  totalItensQtd: number;
  subtotalCarrinho: number;
  taxaEntregaCalculada: number;
  valorTotalFinal: number;
  obterChaveItemCarrinho: (item: Pick<ItemEstoque, 'codigo' | 'nome'>) => string;
  produtoTemMontagemFood: (p?: ItemEstoque | null) => boolean;
  onAbrirMontadorFood: (prod: ItemEstoque) => void;
  onAdicionarAoCarrinho: (item: ItemEstoque) => void;
  onRemoverDoCarrinho: (chaveOuCodigo: string) => void;
  onRemoverLinhaCarrinho: (chaveOuCodigo: string) => void;
  tipoPedido: 'delivery' | 'retirada' | 'mesa';
  setTipoPedido: (tipo: 'delivery' | 'retirada' | 'mesa') => void;
  mesaQrNumero?: number | null;
  mesaNumeroInput?: string;
  setMesaNumeroInput?: (v: string) => void;
  chamandoGarcomStatus?: string | null;
  onChamarGarcomMesa?: (tipo: 'garcom' | 'conta') => void;
  cupomInput?: string;
  setCupomInput?: (v: string) => void;
  cupomAplicado?: CupomDescontoDelivery | null;
  descontoCupomValor?: number;
  cupomFreteGratis?: boolean;
  erroCupom?: string | null;
  onAplicarCupom?: () => void;
  onRemoverCupom?: () => void;
  resumoCashback?: {
    ativo: boolean;
    saldoDisponivel: number;
    maximoUsavel: number;
    cashbackUsado: number;
    cashbackGerado: number;
  };
  usarCashback?: boolean;
  setUsarCashback?: (v: boolean) => void;
  resumoCompreGanhe?: {
    descontoProgressivo: number;
    regraDescontoAplicada: RegraCompreGanheDelivery | null;
    brindeDesbloqueado: RegraCompreGanheDelivery | null;
    proximaRegra: RegraCompreGanheDelivery | null;
    faltamParaProxima: number;
  };
  infoTaxaKm?: {
    dentroDoRaio: boolean;
    taxa: number | null;
    tempoEstimado?: string;
    distanciaKm: number;
  } | null;
  modoAgendamento?: 'agora' | 'agendar';
  setModoAgendamento?: (v: 'agora' | 'agendar') => void;
  dataAgendamento?: string;
  setDataAgendamento?: (v: string) => void;
  horaAgendamento?: string;
  setHoraAgendamento?: (v: string) => void;
  enviandoAvaliacao?: boolean;
  avaliacoesEnviadasLocal?: Record<string, number>;
  onEnviarAvaliacaoPedido?: (pedido: PedidoDelivery, nota: number, comentario: string) => void;
  nomeCliente: string;
  setNomeCliente: (nome: string) => void;
  telefoneCliente: string;
  setTelefoneCliente: (tel: string) => void;
  endereco: EnderecoClienteFood;
  setEndereco: React.Dispatch<React.SetStateAction<EnderecoClienteFood>>;
  temTaxasPorBairro: boolean;
  listaBairros: TaxaBairro[];
  bairroSelecionadoId: string;
  onAlterarBairro: (novoId: string) => void;
  capturandoGps: boolean;
  erroGps: string | null;
  onCapturarGps: () => void;
  formaPagamento: 'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro';
  setFormaPagamento: (fp: 'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro') => void;
  trocoPara: string;
  setTrocoPara: (valor: string) => void;
  observacaoGeral: string;
  setObservacaoGeral: (obs: string) => void;
  pixCopiado: boolean;
  onCopiarPix: (chave: string) => void;
  pixOnlineDelivery: { ativo: boolean; provedorNome: string };
  cobrancaDeliveryPix: CobrancaPixOnlineAtiva | null;
  carregandoCobrancaDeliveryPix: boolean;
  erroCobrancaDeliveryPix: string | null;
  qrSvgDeliveryUrl: string;
  pixCopiaColaCopiado: boolean;
  onCopiarPixCopiaCola: (codigo: string) => void;
  onVerificarPagamentoPix: () => void;
  enviandoPedido: boolean;
  onFinalizarPedido: () => void;
  onAbrirPrivacidadeLgpd: () => void;
  onSalvarPerfilCliente?: () => void;
}

function formatBRL(v: number): string {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

function formatarTempoRestantePromo(ateIso?: string): string {
  if (!ateIso) return '';
  const diffMs = new Date(ateIso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '';
  const totalMin = Math.floor(diffMs / 60000);
  if (totalMin < 60) return `${Math.max(1, totalMin)}m`;
  const horas = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (horas >= 24) {
    const dias = Math.floor(horas / 24);
    const remH = horas % 24;
    return remH > 0 ? `${dias}d ${remH}h` : `${dias}d`;
  }
  return mins > 0 ? `${horas}h ${mins}m` : `${horas}h`;
}

function iconeCategoriaFood(label: string): string {
  const n = label.toLowerCase();
  if (n.includes('promo')) return '🔥';
  if (n.includes('pizza') && n.includes('doce')) return '🍫';
  if (n.includes('pizza')) return '🍕';
  if (n.includes('bebida') || n.includes('refri') || n.includes('suco')) return '🥤';
  if (n.includes('porç') || n.includes('porc') || n.includes('batata') || n.includes('combo')) return '🍟';
  if (n.includes('lanche') || n.includes('hamb') || n.includes('burger') || n.includes('smash')) return '🍔';
  if (n.includes('açaí') || n.includes('acai')) return '🍧';
  if (n.includes('sobremesa') || n.includes('doce')) return '🍰';
  if (n.includes('café') || n.includes('cafe')) return '☕';
  return '🍽️';
}

function obterEmojiLoja(loja: Supermercado | null): string {
  const txt = `${loja?.marca || ''} ${loja?.nome || ''}`.toLowerCase();
  if (txt.includes('burger') || txt.includes('hamb') || txt.includes('lanche') || txt.includes('smash')) return '🍔';
  if (txt.includes('pizza')) return '🍕';
  if (txt.includes('açaí') || txt.includes('acai')) return '🍧';
  return '🍽️';
}

function obterSubstantivoLoja(loja: Supermercado | null): 'hamburgueria' | 'pizzaria' | 'loja' {
  const txt = `${loja?.marca || ''} ${loja?.nome || ''}`.toLowerCase();
  if (txt.includes('burger') || txt.includes('hamb') || txt.includes('lanche') || txt.includes('smash')) {
    return 'hamburgueria';
  }
  if (txt.includes('pizza')) return 'pizzaria';
  return 'loja';
}

export const FoodCardapioClienteView: React.FC<FoodCardapioClienteViewProps> = ({
  loja,
  lojaScopeId,
  configDelivery,
  modoTelaCheia,
  onFechar,
  carregando,
  statusLoja,
  etapa,
  setEtapa,
  estoque,
  estoqueAgrupado,
  produtosDisponiveis,
  produtosExibicao,
  totalItensCliente,
  limiteVisivelCliente,
  onCarregarMais,
  onMostrarTodos,
  sentinelaScrollRef,
  categoriasDisponiveis,
  categoriaSelecionada,
  setCategoriaSelecionada,
  busca,
  setBusca,
  promocoesBannerVigentes,
  promocoesCarrosselVigentes,
  mapaPromoCarrosselPorCodigo,
  pedidosExistentes,
  pedidosDoCliente,
  pedidoAtivoVitrine,
  pedidoRastreioAtual,
  onAbrirRastreio,
  onRepetirPedido,
  onAbrirCancelarPedido,
  onSincronizarPedidos,
  sincronizandoPedidos,
  ultimaAtualizacaoRastreio,
  onEnviarWhatsAppLoja,
  carrinho,
  itensCarrinho,
  totalItensQtd,
  subtotalCarrinho,
  taxaEntregaCalculada,
  valorTotalFinal,
  obterChaveItemCarrinho,
  produtoTemMontagemFood,
  onAbrirMontadorFood,
  onAdicionarAoCarrinho,
  onRemoverDoCarrinho,
  onRemoverLinhaCarrinho,
  tipoPedido,
  setTipoPedido,
  mesaQrNumero = null,
  mesaNumeroInput = '',
  setMesaNumeroInput,
  chamandoGarcomStatus = null,
  onChamarGarcomMesa,
  cupomInput = '',
  setCupomInput,
  cupomAplicado = null,
  descontoCupomValor = 0,
  cupomFreteGratis = false,
  erroCupom = null,
  onAplicarCupom,
  onRemoverCupom,
  resumoCashback,
  usarCashback = false,
  setUsarCashback,
  resumoCompreGanhe,
  infoTaxaKm = null,
  modoAgendamento = 'agora',
  setModoAgendamento,
  dataAgendamento = '',
  setDataAgendamento,
  horaAgendamento = '',
  setHoraAgendamento,
  enviandoAvaliacao = false,
  avaliacoesEnviadasLocal = {},
  onEnviarAvaliacaoPedido,
  nomeCliente,
  setNomeCliente,
  telefoneCliente,
  setTelefoneCliente,
  endereco,
  setEndereco,
  temTaxasPorBairro,
  listaBairros,
  bairroSelecionadoId,
  onAlterarBairro,
  capturandoGps,
  erroGps,
  onCapturarGps,
  formaPagamento,
  setFormaPagamento,
  trocoPara,
  setTrocoPara,
  observacaoGeral,
  setObservacaoGeral,
  pixCopiado,
  onCopiarPix,
  pixOnlineDelivery,
  cobrancaDeliveryPix,
  carregandoCobrancaDeliveryPix,
  erroCobrancaDeliveryPix,
  qrSvgDeliveryUrl,
  pixCopiaColaCopiado,
  onCopiarPixCopiaCola,
  onVerificarPagamentoPix,
  enviandoPedido,
  onFinalizarPedido,
  onAbrirPrivacidadeLgpd,
  onSalvarPerfilCliente,
}) => {
  const [abaAtiva, setAbaAtiva] = useState<'inicio' | 'cardapio' | 'pedidos' | 'favoritos' | 'perfil'>('inicio');
  const [avaliacaoNotaDraft, setAvaliacaoNotaDraft] = useState<number>(5);
  const [avaliacaoComentarioDraft, setAvaliacaoComentarioDraft] = useState<string>('');
  const [mostrarCampoCupom, setMostrarCampoCupom] = useState<boolean>(false);
  const podePedirOuAgendar = statusLoja.aberta || Boolean(configDelivery?.permitirAgendamentoPedido);
  useEffect(() => {
    setAvaliacaoNotaDraft(5);
    setAvaliacaoComentarioDraft('');
  }, [pedidoRastreioAtual?.id]);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('food_cardapio_dark') === '1';
    } catch {
      return false;
    }
  });
  const [favoritos, setFavoritos] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`food_favoritos_${lojaScopeId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showStoreInfoDrawer, setShowStoreInfoDrawer] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [isBannerHovered, setIsBannerHovered] = useState(false);
  const bannerTouchStartXRef = useRef<number>(0);
  const [perfilSalvoFeedback, setPerfilSalvoFeedback] = useState(false);
  const [tentativaFoto, setTentativaFoto] = useState<Record<string, number>>({});
  const [linkCompartilhadoFeedback, setLinkCompartilhadoFeedback] = useState(false);
  const [buscaAbertaTopo, setBuscaAbertaTopo] = useState(false);
  const [mostrarItensCheckout, setMostrarItensCheckout] = useState(true);
  const [passoSacola, setPassoSacola] = useState<'sacola' | 'entrega' | 'pagamento'>('sacola');
  const [mostrarPreviaItensFinal, setMostrarPreviaItensFinal] = useState(false);
  const [erroPassoEntrega, setErroPassoEntrega] = useState<string | null>(null);

  const chaveEnderecosSalvos = `delivery_enderecos_salvos_${lojaScopeId}`;
  const [enderecosSalvos, setEnderecosSalvos] = useState<EnderecoSalvoClienteFood[]>(() => {
    try {
      const raw = localStorage.getItem(`delivery_enderecos_salvos_${lojaScopeId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [enderecoSalvoAtivoId, setEnderecoSalvoAtivoId] = useState<string>('');
  const [modoFormEndereco, setModoFormEndereco] = useState<'lista' | 'editar' | 'novo'>('lista');
  const [apelidoEnderecoForm, setApelidoEnderecoForm] = useState<string>('Casa');
  const backupEnderecoAnteriorRef = useRef<{
    endereco: EnderecoClienteFood;
    bairroId: string;
    ativoId: string;
  } | null>(null);

  const persistirListaEnderecos = (lista: EnderecoSalvoClienteFood[]) => {
    setEnderecosSalvos(lista);
    try {
      localStorage.setItem(chaveEnderecosSalvos, JSON.stringify(lista));
    } catch {}
  };

  // Inicializa passo da sacola e sincroniza endereço salvo inicial caso o cliente já tenha dados preenchidos
  useEffect(() => {
    if (etapa === 'carrinho') {
      setPassoSacola('sacola');
      setErroPassoEntrega(null);
    } else if (etapa === 'checkout') {
      setPassoSacola('pagamento');
      setErroPassoEntrega(null);
    }
  }, [etapa]);

  useEffect(() => {
    if (etapa !== 'carrinho' && etapa !== 'checkout') return;
    let listaAtual: EnderecoSalvoClienteFood[] = [];
    try {
      const raw = localStorage.getItem(chaveEnderecosSalvos);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) listaAtual = parsed;
    } catch {}

    if (listaAtual.length === 0 && endereco.logradouro.trim()) {
      const migrado: EnderecoSalvoClienteFood = {
        id: `end_${Date.now()}`,
        apelido: 'Casa',
        endereco: { ...endereco },
        bairroSelecionadoId: bairroSelecionadoId || '',
      };
      listaAtual = [migrado];
      persistirListaEnderecos(listaAtual);
      setEnderecoSalvoAtivoId(migrado.id);
      setModoFormEndereco('lista');
      return;
    }

    setEnderecosSalvos(listaAtual);
    if (listaAtual.length === 0) {
      setModoFormEndereco('novo');
      setApelidoEnderecoForm('Casa');
      setEnderecoSalvoAtivoId('');
    } else {
      const correspondente =
        listaAtual.find(
          (e) =>
            e.endereco.logradouro.trim().toLowerCase() === endereco.logradouro.trim().toLowerCase() &&
            e.endereco.numero.trim().toLowerCase() === endereco.numero.trim().toLowerCase()
        ) || listaAtual[0];
      setEnderecoSalvoAtivoId(correspondente.id);
      if (!endereco.logradouro.trim()) {
        setEndereco(correspondente.endereco);
        if (temTaxasPorBairro && correspondente.bairroSelecionadoId) {
          onAlterarBairro(correspondente.bairroSelecionadoId);
        }
      }
      setModoFormEndereco('lista');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, chaveEnderecosSalvos]);

  const selecionarEnderecoSalvo = (item: EnderecoSalvoClienteFood) => {
    setEnderecoSalvoAtivoId(item.id);
    setEndereco({ ...item.endereco });
    if (temTaxasPorBairro) {
      onAlterarBairro(item.bairroSelecionadoId || '');
    }
    setModoFormEndereco('lista');
    setErroPassoEntrega(null);
    try {
      localStorage.setItem(`delivery_cliente_endereco_${lojaScopeId}`, JSON.stringify(item.endereco));
      localStorage.setItem(`delivery_bairro_selecionado_${lojaScopeId}`, item.bairroSelecionadoId || '');
    } catch {}
  };

  const iniciarNovoEnderecoCheckout = () => {
    backupEnderecoAnteriorRef.current = {
      endereco: { ...endereco },
      bairroId: bairroSelecionadoId,
      ativoId: enderecoSalvoAtivoId,
    };
    const temCasa = enderecosSalvos.some((e) => e.apelido.toLowerCase() === 'casa');
    setApelidoEnderecoForm(temCasa ? 'Trabalho' : 'Casa');
    setEndereco({
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: endereco.cidade || loja?.cidade || '',
      referencia: '',
      latitude: undefined,
      longitude: undefined,
      precisao: undefined,
    });
    if (temTaxasPorBairro) {
      onAlterarBairro('');
    }
    setModoFormEndereco('novo');
    setErroPassoEntrega(null);
  };

  const iniciarEdicaoEnderecoSalvo = (item: EnderecoSalvoClienteFood) => {
    backupEnderecoAnteriorRef.current = {
      endereco: { ...endereco },
      bairroId: bairroSelecionadoId,
      ativoId: enderecoSalvoAtivoId,
    };
    setEnderecoSalvoAtivoId(item.id);
    setApelidoEnderecoForm(item.apelido || 'Casa');
    setEndereco({ ...item.endereco });
    if (temTaxasPorBairro) {
      onAlterarBairro(item.bairroSelecionadoId || '');
    }
    setModoFormEndereco('editar');
    setErroPassoEntrega(null);
  };

  const cancelarFormEnderecoCheckout = () => {
    const bkp = backupEnderecoAnteriorRef.current;
    if (bkp && enderecosSalvos.length > 0) {
      setEndereco(bkp.endereco);
      if (temTaxasPorBairro) onAlterarBairro(bkp.bairroId);
      setEnderecoSalvoAtivoId(bkp.ativoId || enderecosSalvos[0].id);
    }
    setModoFormEndereco('lista');
    setErroPassoEntrega(null);
  };

  const excluirEnderecoSalvo = (idRemover: string) => {
    const novaLista = enderecosSalvos.filter((e) => e.id !== idRemover);
    persistirListaEnderecos(novaLista);
    if (novaLista.length === 0) {
      setEnderecoSalvoAtivoId('');
      setApelidoEnderecoForm('Casa');
      setEndereco({
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: endereco.cidade || loja?.cidade || '',
        referencia: '',
      });
      if (temTaxasPorBairro) onAlterarBairro('');
      setModoFormEndereco('novo');
    } else if (enderecoSalvoAtivoId === idRemover) {
      selecionarEnderecoSalvo(novaLista[0]);
    }
  };

  const salvarFormularioEnderecoAtual = (): boolean => {
    if (!endereco.logradouro.trim()) {
      setErroPassoEntrega('Por favor, informe o nome da Rua ou Avenida.');
      return false;
    }
    if (!endereco.numero.trim()) {
      setErroPassoEntrega('Informe o número do local (ou digite S/N).');
      return false;
    }
    const temGpsValido = Boolean(infoTaxaKm?.dentroDoRaio && infoTaxaKm.taxa !== null);
    if (temTaxasPorBairro && !bairroSelecionadoId && !temGpsValido) {
      setErroPassoEntrega('Selecione o seu bairro na lista para calcular a entrega.');
      return false;
    }
    if (!temTaxasPorBairro && !endereco.bairro.trim() && !temGpsValido) {
      setErroPassoEntrega('Informe o nome do seu bairro.');
      return false;
    }

    const bairroObj = temTaxasPorBairro
      ? listaBairros.find((b) => b.id === bairroSelecionadoId)
      : undefined;
    const nomeBairroResolvido =
      endereco.bairro.trim() || bairroObj?.nome || bairroObj?.bairro || '';
    const enderecoNormalizado: EnderecoClienteFood = {
      ...endereco,
      logradouro: endereco.logradouro.trim(),
      numero: endereco.numero.trim(),
      bairro: nomeBairroResolvido,
      complemento: endereco.complemento.trim(),
      referencia: endereco.referencia.trim(),
    };
    setEndereco(enderecoNormalizado);

    const apelidoLimpo = apelidoEnderecoForm.trim() || 'Endereço';
    if (modoFormEndereco === 'editar' && enderecoSalvoAtivoId) {
      const novaLista = enderecosSalvos.map((item) =>
        item.id === enderecoSalvoAtivoId
          ? {
              ...item,
              apelido: apelidoLimpo,
              endereco: enderecoNormalizado,
              bairroSelecionadoId: bairroSelecionadoId || '',
            }
          : item
      );
      persistirListaEnderecos(novaLista);
    } else {
      const novoItem: EnderecoSalvoClienteFood = {
        id: `end_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        apelido: apelidoLimpo,
        endereco: enderecoNormalizado,
        bairroSelecionadoId: bairroSelecionadoId || '',
      };
      const novaLista = [...enderecosSalvos, novoItem];
      persistirListaEnderecos(novaLista);
      setEnderecoSalvoAtivoId(novoItem.id);
    }

    try {
      localStorage.setItem(`delivery_cliente_endereco_${lojaScopeId}`, JSON.stringify(enderecoNormalizado));
      localStorage.setItem(`delivery_bairro_selecionado_${lojaScopeId}`, bairroSelecionadoId || '');
    } catch {}
    onSalvarPerfilCliente?.();
    setModoFormEndereco('lista');
    setErroPassoEntrega(null);
    return true;
  };

  const avancarDaEntregaParaPagamento = () => {
    if (nomeCliente.trim().length < 2) {
      setErroPassoEntrega('Por favor, digite o seu nome.');
      return;
    }
    if (telefoneCliente.replace(/\D/g, '').length < 10) {
      setErroPassoEntrega('Informe seu WhatsApp com DDD para contato do pedido.');
      return;
    }
    if (tipoPedido === 'mesa' && !String(mesaNumeroInput || '').trim()) {
      setErroPassoEntrega('Informe o número da sua mesa.');
      return;
    }
    if (tipoPedido === 'delivery') {
      if (modoFormEndereco !== 'lista' || enderecosSalvos.length === 0) {
        const salvou = salvarFormularioEnderecoAtual();
        if (!salvou) return;
      } else {
        const temGpsValido = Boolean(infoTaxaKm?.dentroDoRaio && infoTaxaKm.taxa !== null);
        if (!endereco.logradouro.trim() || !endereco.numero.trim()) {
          setModoFormEndereco('editar');
          setErroPassoEntrega('Complete a rua e o número do endereço selecionado.');
          return;
        }
        if (temTaxasPorBairro && !bairroSelecionadoId && !temGpsValido) {
          setModoFormEndereco('editar');
          setErroPassoEntrega('Selecione o bairro do endereço para calcular a taxa.');
          return;
        }
      }
      if (infoTaxaKm && !infoTaxaKm.dentroDoRaio) {
        setErroPassoEntrega(
          `Este endereço está fora do raio de entrega da loja (${infoTaxaKm.distanciaKm.toFixed(1)} km).`
        );
        return;
      }
    }
    onSalvarPerfilCliente?.();
    setErroPassoEntrega(null);
    setPassoSacola('pagamento');
  };
  const [capaImgErro, setCapaImgErro] = useState(false);
  const capaUrlConfigRaw = configDelivery.capaCardapioUrl?.trim() || '';
  useEffect(() => {
    setCapaImgErro(false);
  }, [capaUrlConfigRaw]);
  const catalogSectionRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const buscaInputRef = useRef<HTMLInputElement | null>(null);
  const categoryBarScrollRef = useRef<HTMLDivElement | null>(null);
  const categoryPillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const categorySectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const suppressScrollSpyUntilRef = useRef<number>(0);
  const [categoriaScrollAtiva, setCategoriaScrollAtiva] = useState<string>('todos');

  const handleCompartilharCardapio = async () => {
    const slug = obterSlugCanonicoLoja(loja, lojaScopeId);
    const url = slug
      ? `${window.location.origin}/?loja=${encodeURIComponent(slug)}`
      : window.location.href;
    const titulo = loja?.marca || loja?.nome || 'Cardápio Digital';
    try {
      if (navigator.share) {
        await navigator.share({ title: titulo, text: `Confira o cardápio de ${titulo}!`, url });
        return;
      }
    } catch {}
    try {
      await navigator.clipboard?.writeText(url);
      setLinkCompartilhadoFeedback(true);
      window.setTimeout(() => setLinkCompartilhadoFeedback(false), 2200);
    } catch {}
  };

  // Sincroniza aba "pedidos" quando o pai muda etapa para 'meus_pedidos'
  useEffect(() => {
    if (etapa === 'meus_pedidos') {
      setAbaAtiva('pedidos');
      setEtapa('vitrine');
    }
  }, [etapa, setEtapa]);

  // Persistência do tema
  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('food_cardapio_dark', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  // Persistência de favoritos por loja
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`food_favoritos_${lojaScopeId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      setFavoritos(Array.isArray(parsed) ? parsed : []);
    } catch {
      setFavoritos([]);
    }
  }, [lojaScopeId]);

  const toggleFavorito = (codigo: string) => {
    const cod = String(codigo || '').trim();
    if (!cod) return;
    setFavoritos((prev) => {
      const next = prev.includes(cod) ? prev.filter((c) => c !== cod) : [...prev, cod];
      try {
        localStorage.setItem(`food_favoritos_${lojaScopeId}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const emojiLoja = obterEmojiLoja(loja);
  const substantivoLoja = obterSubstantivoLoja(loja);
  const modalSacolaAberto = etapa === 'carrinho' || etapa === 'checkout';

  // Hero Banner: mescla promoções banner vigentes + itens ativos com promoção (sem duplicar código)
  const heroOffers = useMemo(() => {
    const codigosBanner = new Set(
      promocoesBannerVigentes.map((p) => String(p.codigoProdutoVinculado || '').trim()).filter(Boolean)
    );
    const extras: PromocaoBannerDelivery[] = [];
    const vistos = new Set<string>();
    promocoesCarrosselVigentes.forEach((p) => {
      const cod = String(p.codigoProdutoVinculado || '').trim();
      if (cod && !codigosBanner.has(cod) && !vistos.has(cod)) {
        vistos.add(cod);
        extras.push(p);
      }
    });
    return [...promocoesBannerVigentes, ...extras];
  }, [promocoesBannerVigentes, promocoesCarrosselVigentes]);

  useEffect(() => {
    if (heroOffers.length <= 1 || isBannerHovered) return;
    const t = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % heroOffers.length);
    }, 4000);
    return () => window.clearInterval(t);
  }, [heroOffers.length, isBannerHovered]);

  const ofertaHeroAtual = heroOffers.length > 0 ? heroOffers[bannerIndex % heroOffers.length] : null;

  // Categorias com ícone emoji respeitando ordem personalizada configurada pelo admin
  const categoriasComIcone = useMemo(() => {
    const ordem = Array.isArray(configDelivery?.ordemCategoriasFood)
      ? configDelivery.ordemCategoriasFood
      : [];
    return categoriasDisponiveis
      .filter((cat) => cat.chave !== 'promocoes')
      .map((cat) => ({
        ...cat,
        icon: iconeCategoriaFood(cat.label),
      }))
      .sort((a, b) => {
        const ia = ordem.findIndex((o) => o.toLowerCase() === a.label.toLowerCase());
        const ib = ordem.findIndex((o) => o.toLowerCase() === b.label.toLowerCase());
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return 0;
      });
  }, [categoriasDisponiveis, configDelivery?.ordemCategoriasFood]);

  // Agrupamento ordenado por categoria para exibição contínua com scrollspy (estilo iFood / Anota Aí)
  const secoesPorCategoria = useMemo(() => {
    const ordenarItens = (lista: ItemEstoque[]) =>
      [...lista].sort((a, b) => {
        const oa = typeof a.ordemFood === 'number' ? a.ordemFood : 999999;
        const ob = typeof b.ordemFood === 'number' ? b.ordemFood : 999999;
        if (oa !== ob) return oa - ob;
        return 0;
      });

    const usados = new Set<number>();
    const grupos: Array<{ chave: string; label: string; icon: string; itens: ItemEstoque[] }> = [];

    categoriasComIcone.forEach((cat) => {
      const itens: ItemEstoque[] = [];
      estoqueAgrupado.forEach((prod, idx) => {
        if (usados.has(idx)) return;
        if (categoriaCorresponde(prod.categoria, cat.chave)) {
          itens.push(prod);
          usados.add(idx);
        }
      });
      if (itens.length > 0) {
        grupos.push({ chave: cat.chave, label: cat.label, icon: cat.icon, itens: ordenarItens(itens) });
      }
    });

    const restantes: ItemEstoque[] = [];
    estoqueAgrupado.forEach((prod, idx) => {
      if (!usados.has(idx)) restantes.push(prod);
    });
    if (restantes.length > 0) {
      grupos.push({ chave: 'outros', label: 'Outros', icon: '🍽️', itens: ordenarItens(restantes) });
    }

    return grupos;
  }, [categoriasComIcone, estoqueAgrupado]);

  const exibirAgrupadoPorCategoria =
    !busca.trim() &&
    secoesPorCategoria.length > 0 &&
    (abaAtiva === 'inicio' ||
      (abaAtiva === 'cardapio' &&
        (!categoriaSelecionada || categoriaSelecionada === 'todos' || categoriaSelecionada === 'todas')));

  const centralizarPillCategoria = (chave: string) => {
    const bar = categoryBarScrollRef.current;
    const pill = categoryPillRefs.current[chave];
    if (!bar || !pill) return;
    const barRect = bar.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const targetLeft = Math.max(
      0,
      pillRect.left - barRect.left + bar.scrollLeft - (barRect.width - pillRect.width) / 2
    );
    try {
      if (typeof bar.scrollTo === 'function') {
        bar.scrollTo({ left: targetLeft, behavior: 'smooth' });
      } else {
        bar.scrollLeft = targetLeft;
      }
    } catch {
      bar.scrollLeft = targetLeft;
    }
  };

  // Scrollspy: atualiza a categoria ativa no topo enquanto o cliente rola pelo cardápio
  useEffect(() => {
    if (!exibirAgrupadoPorCategoria) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    let rafId = 0;
    const atualizarAtivaNoScroll = () => {
      if (Date.now() < suppressScrollSpyUntilRef.current) return;
      const containerRect = container.getBoundingClientRect();
      const thresholdTop = containerRect.top + 96;
      const maxScroll = container.scrollHeight - container.clientHeight;
      const noFinal = maxScroll > 40 && container.scrollTop >= maxScroll - 32;

      if (container.scrollTop < 80) {
        setCategoriaScrollAtiva((prev) => (prev === 'todos' ? prev : 'todos'));
        return;
      }

      let proxima = 'todos';
      if (noFinal) {
        proxima = secoesPorCategoria[secoesPorCategoria.length - 1]?.chave || 'todos';
      } else {
        for (const secao of secoesPorCategoria) {
          const el = categorySectionRefs.current[secao.chave];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= thresholdTop) {
            proxima = secao.chave;
          } else {
            break;
          }
        }
      }

      setCategoriaScrollAtiva((prev) => (prev === proxima ? prev : proxima));
    };

    const onScroll = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(atualizarAtivaNoScroll);
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    atualizarAtivaNoScroll();
    return () => {
      container.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [exibirAgrupadoPorCategoria, secoesPorCategoria]);

  // Mantém a pílula da categoria ativa visível horizontalmente na barra sticky
  useEffect(() => {
    const chave =
      exibirAgrupadoPorCategoria
        ? categoriaScrollAtiva
        : abaAtiva === 'cardapio'
        ? categoriaSelecionada || 'todos'
        : 'todos';
    centralizarPillCategoria(chave);
  }, [categoriaScrollAtiva, categoriaSelecionada, abaAtiva, exibirAgrupadoPorCategoria]);

  const rolarParaSecaoCategoria = (chave: string) => {
    const container = scrollContainerRef.current;
    const secaoEl = categorySectionRefs.current[chave];
    if (!container || !secaoEl) return false;
    const containerRect = container.getBoundingClientRect();
    const secaoRect = secaoEl.getBoundingClientRect();
    const topDestino = Math.max(0, secaoRect.top - containerRect.top + container.scrollTop - 60);
    suppressScrollSpyUntilRef.current = Date.now() + 800;
    setCategoriaScrollAtiva(chave);
    try {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: topDestino, behavior: 'smooth' });
      } else {
        container.scrollTop = topDestino;
      }
    } catch {
      container.scrollTop = topDestino;
    }
    return true;
  };

  const handleClicarCategoriaBarra = (chave: string) => {
    setBusca('');
    setBuscaAbertaTopo(false);

    if (chave === 'todos') {
      suppressScrollSpyUntilRef.current = Date.now() + 700;
      setCategoriaSelecionada('todos');
      setCategoriaScrollAtiva('todos');
      setAbaAtiva('inicio');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (chave === 'promocoes') {
      setCategoriaSelecionada('promocoes');
      setCategoriaScrollAtiva('promocoes');
      setAbaAtiva('cardapio');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Já está na visualização contínua agrupada: rola direto para a seção
    if (exibirAgrupadoPorCategoria && rolarParaSecaoCategoria(chave)) {
      return;
    }

    // Saindo de Promoções/Favoritos/Pedidos/Perfil: volta para a vitrine agrupada e rola até a categoria
    setCategoriaSelecionada('todos');
    setCategoriaScrollAtiva(chave);
    setAbaAtiva('inicio');
    suppressScrollSpyUntilRef.current = Date.now() + 900;
    window.setTimeout(() => {
      rolarParaSecaoCategoria(chave);
    }, 80);
  };

  // Top 3 Mais pedidos 100% reais (vendas + delivery sincronizados em configDelivery.rankingMaisPedidos)
  const topSellingProducts = useMemo(() => {
    const ativos = estoqueAgrupado.filter((p) => {
      const isIlim = ehProdutoEstoqueIlimitado(p);
      return isIlim || Number(p.quantidade || 0) > 0;
    });
    return obterTop3MaisPedidosCardapio({
      estoqueAtivo: ativos,
      rankingSalvo: configDelivery.rankingMaisPedidos,
      pedidosExistentes,
    });
  }, [estoqueAgrupado, configDelivery.rankingMaisPedidos, pedidosExistentes]);

  const produtosFavoritos = useMemo(
    () => estoqueAgrupado.filter((p) => favoritos.includes(String(p.codigo || '').trim())),
    [estoqueAgrupado, favoritos]
  );

  // Resolver dados efetivos de preço/promoção/disponibilidade de um produto
  const resolverProdutoEfetivo = (prod: ItemEstoque) => {
    const disp = obterStatusDisponibilidadeItemFood(prod);
    const promoCarrossel = mapaPromoCarrosselPorCodigo.get(String(prod.codigo || '').trim());
    const promoFood = !promoCarrossel && isPromocaoFoodAtiva(prod);
    const precoDia = !promoCarrossel && !promoFood ? disp.precoDiaSemana : undefined;
    const catProd = String(prod.categoria || '').trim();
    const promoCat =
      !promoCarrossel && !promoFood && !precoDia && catProd
        ? configDelivery?.promocoesCategoriaFood?.[catProd]
        : undefined;
    const pctDescCat =
      promoCat?.ativo && Number(promoCat.descontoPercentual || 0) > 0
        ? Math.min(90, Math.max(0, Number(promoCat.descontoPercentual)))
        : 0;
    const precoCategoriaDesc =
      pctDescCat > 0 && Number(prod.preco_venda || 0) > 0
        ? Number((Number(prod.preco_venda) * (1 - pctDescCat / 100)).toFixed(2))
        : undefined;
    const prodEfetivo: ItemEstoque = promoCarrossel
      ? ({
          ...prod,
          preco_venda:
            Number(promoCarrossel.precoPromocional) > 0
              ? Number(promoCarrossel.precoPromocional)
              : prod.preco_venda,
          promoId: promoCarrossel.id,
        } as ItemEstoque)
      : promoFood
      ? ({
          ...prod,
          preco_venda: obterPrecoEfetivoFood(prod),
        } as ItemEstoque)
      : precoDia
      ? ({
          ...prod,
          preco_venda: precoDia,
        } as ItemEstoque)
      : precoCategoriaDesc
      ? ({
          ...prod,
          preco_venda: precoCategoriaDesc,
        } as ItemEstoque)
      : prod;
    const precoBase = Number(prod.preco_venda || 0);
    const isPromo = Boolean(
      (promoCarrossel ||
        promoFood ||
        (precoDia && precoDia < precoBase) ||
        (precoCategoriaDesc && precoCategoriaDesc < precoBase)) &&
        precoBase > Number(prodEfetivo.preco_venda || 0)
    );
    const tempoRestante = promoCarrossel?.dataFim
      ? formatarTempoRestantePromo(promoCarrossel.dataFim)
      : promoFood && prod.promocaoFoodAte
      ? formatarTempoRestantePromo(prod.promocaoFoodAte)
      : '';
    return { prodEfetivo, isPromo, tempoRestante, disponivelHorario: disp.disponivel, motivoHorario: disp.motivo };
  };

  // Resolver foto com fallback seguro do Cosmos (para EAN)
  const obterSrcFoto = (prod: ItemEstoque): string => {
    const isInterno = prod.tipoCadastro === 'interno';
    const ean = !isInterno ? String(prod.codigo || '').replace(/\D/g, '') : '';
    const cosmosUrl =
      ean.length >= 8 && ean.length <= 14 ? `https://cdn-cosmos.bluesoft.com.br/products/${ean}` : '';
    const podeCosmos =
      Boolean(prod.foto) &&
      Boolean(cosmosUrl) &&
      ehUrlImagemExternaTerceiro(prod.foto) &&
      prod.foto !== cosmosUrl;
    const chave = `${String(prod.codigo || '').trim()}_${String(prod.foto || '').trim()}`;
    const tent = tentativaFoto[chave] || 0;
    if (!prod.foto || tent >= 2) return '';
    if (tent === 1 && podeCosmos) return cosmosUrl;
    return prod.foto;
  };

  const registrarErroFoto = (prod: ItemEstoque) => {
    const isInterno = prod.tipoCadastro === 'interno';
    const ean = !isInterno ? String(prod.codigo || '').replace(/\D/g, '') : '';
    const cosmosUrl =
      ean.length >= 8 && ean.length <= 14 ? `https://cdn-cosmos.bluesoft.com.br/products/${ean}` : '';
    const podeCosmos =
      Boolean(prod.foto) &&
      Boolean(cosmosUrl) &&
      ehUrlImagemExternaTerceiro(prod.foto) &&
      prod.foto !== cosmosUrl;
    const chave = `${String(prod.codigo || '').trim()}_${String(prod.foto || '').trim()}`;
    setTentativaFoto((prev) => {
      const atual = prev[chave] || 0;
      const prox = atual === 0 && podeCosmos ? 1 : 2;
      if (atual === prox) return prev;
      return { ...prev, [chave]: prox };
    });
  };

  const acionarProduto = (prod: ItemEstoque, prodEfetivo: ItemEstoque) => {
    const isIlim = ehProdutoEstoqueIlimitado(prod);
    const esgotado = !isIlim && Number(prod.quantidade || 0) <= 0;
    const disp = obterStatusDisponibilidadeItemFood(prod);
    if (esgotado || !disp.disponivel) return;
    if (produtoTemMontagemFood(prod)) {
      onAbrirMontadorFood(prodEfetivo);
    } else {
      onAdicionarAoCarrinho(prodEfetivo);
    }
  };

  const handleSelectCategoriaInicio = (chave: string) => {
    setCategoriaSelecionada(chave);
    window.setTimeout(() => {
      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Classes condicionais explícitas (Tailwind v4 sem @custom-variant dark)
  const bgPage = isDarkMode ? 'bg-[#121216] text-white' : 'bg-[#F5F6F8] text-stone-900';
  const bgHeader = isDarkMode ? 'bg-[#16161D] border-stone-800' : 'bg-[#F5F6F8] border-stone-200';
  const bgCard = isDarkMode ? 'bg-[#1E1E28] border-stone-800 text-white' : 'bg-white border-stone-100 text-stone-900';
  const bgInput = isDarkMode
    ? 'bg-[#1E1E28] border border-stone-700 text-white placeholder-stone-400'
    : 'bg-white border border-stone-200 text-stone-900 placeholder-stone-400';
  const bgModalCard = isDarkMode
    ? 'bg-[#1A1A22] border-stone-800 text-white'
    : 'bg-white border-stone-200 text-stone-900';
  const bgMutedBox = isDarkMode
    ? 'bg-stone-900/80 border-stone-800 text-stone-200'
    : 'bg-stone-100/90 border-stone-200 text-stone-700';
  const textSub = isDarkMode ? 'text-stone-400' : 'text-stone-500';
  const textTitle = isDarkMode ? 'text-white' : 'text-stone-900';
  const iconHover = isDarkMode
    ? 'text-stone-300 hover:bg-stone-800'
    : 'text-stone-700 hover:bg-stone-200';

  const telefoneLojaContato = configDelivery.telefoneContatoLoja || loja?.telefone || '';
  const enderecoLojaTexto = configDelivery.enderecoLoja?.rua
    ? `${configDelivery.enderecoLoja.rua}, ${configDelivery.enderecoLoja.numero || 'S/N'}${
        configDelivery.enderecoLoja.bairro ? ` - ${configDelivery.enderecoLoja.bairro}` : ''
      }${configDelivery.enderecoLoja.cidade ? `, ${configDelivery.enderecoLoja.cidade}` : ''}${
        configDelivery.enderecoLoja.cep ? ` • CEP ${configDelivery.enderecoLoja.cep}` : ''
      }`
    : loja?.endereco || 'Atendimento Delivery e Balcão';
  const latLoja =
    typeof configDelivery.enderecoLoja?.latitude === 'number' &&
    Number.isFinite(configDelivery.enderecoLoja.latitude)
      ? configDelivery.enderecoLoja.latitude
      : null;
  const lngLoja =
    typeof configDelivery.enderecoLoja?.longitude === 'number' &&
    Number.isFinite(configDelivery.enderecoLoja.longitude)
      ? configDelivery.enderecoLoja.longitude
      : null;
  const temCoordenadasLoja = latLoja !== null && lngLoja !== null;
  const temEnderecoRealLoja = Boolean(
    temCoordenadasLoja ||
      configDelivery.enderecoLoja?.rua?.trim() ||
      configDelivery.enderecoLoja?.cidade?.trim() ||
      loja?.endereco?.trim()
  );
  const urlMapaLoja = temCoordenadasLoja
    ? `https://www.google.com/maps/search/?api=1&query=${latLoja},${lngLoja}`
    : temEnderecoRealLoja
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoLojaTexto)}`
    : '';
  const instagramHandleLoja = String(configDelivery.instagramLoja || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@+/, '')
    .replace(/\/.*$/, '');
  const whatsDigitsLoja = telefoneLojaContato.replace(/\D/g, '');
  const sobreLojaTexto = String(
    configDelivery.descricaoSobreLoja || configDelivery.mensagemBoasVindas || ''
  ).trim();

  const renderCardProduto = (prod: ItemEstoque, variante: 'inicio' | 'cardapio' | 'favorito') => {
    const { prodEfetivo, isPromo, tempoRestante, disponivelHorario, motivoHorario } = resolverProdutoEfetivo(prod);
    const cod = String(prod.codigo || '').trim();
    const isFav = favoritos.includes(cod);
    const isIlim = ehProdutoEstoqueIlimitado(prod);
    const esgotado = (!isIlim && Number(prod.quantidade || 0) <= 0) || !disponivelHorario;
    const qtdNaSacola = cod
      ? Object.values(carrinho).reduce(
          (acc, c) =>
            String(c.item.codigo || '').trim() === cod ? acc + (Number(c.qtd) || 0) : acc,
          0
        )
      : carrinho[obterChaveItemCarrinho(prodEfetivo)]?.qtd || 0;
    const srcFoto = obterSrcFoto(prod);
    const ehMontavel = produtoTemMontagemFood(prod);
    const ehPizza = prod.tipoFood === 'pizza' || String(prod.categoria || '').toLowerCase().includes('pizza');
    const emListaEditorial = variante === 'inicio' || variante === 'cardapio';

    return (
      <div
        key={`${variante}_${cod}_${prod.lote || ''}`}
        onClick={() => acionarProduto(prod, prodEfetivo)}
        className={`transition-all flex items-center justify-between gap-3.5 cursor-pointer group ${
          emListaEditorial
            ? isDarkMode
              ? 'px-3.5 py-3.5 bg-[#1E1E28] hover:bg-[#23232F] sm:rounded-2xl sm:border sm:border-stone-800 sm:p-4 sm:shadow-xs sm:hover:shadow-md'
              : 'px-3.5 py-3.5 bg-white hover:bg-stone-50/70 sm:rounded-2xl sm:border sm:border-stone-200/80 sm:p-4 sm:shadow-xs sm:hover:shadow-md'
            : isDarkMode
            ? 'px-3.5 py-3.5 bg-[#1E1E28] hover:bg-[#23232F] sm:rounded-2xl sm:border sm:border-stone-800 sm:p-4 sm:shadow-xs sm:hover:shadow-md'
            : 'px-3.5 py-3.5 bg-white hover:bg-stone-50/70 sm:rounded-2xl sm:border sm:border-stone-200/80 sm:p-4 sm:shadow-xs sm:hover:shadow-md'
        } ${esgotado ? 'opacity-70' : ''}`}
      >
        {/* Coluna Esquerda: Título, Descrição e Preço (limpo igual à referência) */}
        <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
          <div className="space-y-1">
            <h4
              className={`font-extrabold text-[15px] sm:text-base leading-snug tracking-tight line-clamp-2 m-0 ${textTitle}`}
            >
              {prod.nome}
              {isPromo && !esgotado && (
                <span className="ml-1.5 inline-block align-middle px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] uppercase tracking-wide">
                  Promo
                </span>
              )}
            </h4>

            {esgotado ? (
              <span className="inline-block text-xs font-semibold text-red-500">
                {!disponivelHorario
                  ? motivoHorario || 'Indisponível neste horário'
                  : 'Produto esgotado no momento'}
              </span>
            ) : (
              <p className={`text-[13px] line-clamp-2 m-0 leading-snug ${isDarkMode ? 'text-stone-400' : 'text-stone-600'}`}>
                {prod.descricaoFood || prod.descricao || 'Preparado artesanalmente com ingredientes selecionados.'}
              </p>
            )}

            {Array.isArray(prod.tagsAlimentaresFood) && prod.tagsAlimentaresFood.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {prod.tagsAlimentaresFood.slice(0, 3).map((tagId) => {
                  const meta = TAGS_ALIMENTARES_CATALOGO.find((t) => t.id === tagId);
                  if (!meta) return null;
                  return (
                    <span
                      key={tagId}
                      className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold ${meta.corClasse}`}
                    >
                      {meta.label}
                    </span>
                  );
                })}
              </div>
            )}

            {isPromo && !esgotado && tempoRestante && (
              <span className="inline-block text-[10px] font-semibold text-amber-600 tabular-nums">
                Termina em {tempoRestante}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2.5">
            {isPromo && !esgotado ? (
              <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                <span className={`font-extrabold text-[15px] sm:text-base tabular-nums ${textTitle}`}>
                  {formatBRL(prodEfetivo.preco_venda)}
                </span>
                <span className="text-xs line-through text-stone-400 tabular-nums">
                  {formatBRL(prod.preco_venda)}
                </span>
              </div>
            ) : (
              <span className={`font-extrabold text-[15px] sm:text-base tabular-nums ${textTitle}`}>
                {formatBRL(prodEfetivo.preco_venda)}
              </span>
            )}

            {esgotado ? (
              <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase border select-none ${bgMutedBox}`}>
                Esgotado
              </span>
            ) : qtdNaSacola > 0 && !ehMontavel ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`flex items-center gap-0.5 rounded-full border px-1 py-0.5 shrink-0 ${
                  isDarkMode ? 'bg-stone-900 border-stone-700' : 'bg-stone-50 border-stone-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onRemoverDoCarrinho(obterChaveItemCarrinho(prodEfetivo))}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#D9231B] hover:bg-red-500/10 cursor-pointer"
                  aria-label="Diminuir quantidade"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className={`text-xs font-extrabold tabular-nums w-5 text-center ${textTitle}`}>{qtdNaSacola}</span>
                <button
                  type="button"
                  onClick={() => onAdicionarAoCarrinho(prodEfetivo)}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#D9231B] hover:bg-red-500/10 cursor-pointer"
                  aria-label="Aumentar quantidade"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Coluna Direita: Foto Quadrada Grande com Cantos Arredondados */}
        <div
          className={`relative w-[116px] h-[116px] sm:w-[132px] sm:h-[132px] rounded-2xl overflow-hidden shrink-0 flex items-center justify-center ${
            isDarkMode ? 'bg-stone-800' : 'bg-stone-100'
          } ${esgotado ? 'grayscale' : ''}`}
        >
          {srcFoto ? (
            <img
              src={srcFoto}
              alt={prod.nome}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              onError={() => registrarErroFoto(prod)}
            />
          ) : (
            <span className="text-4xl">{ehPizza ? '🍕' : emojiLoja}</span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorito(cod);
            }}
            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-xs text-white flex items-center justify-center transition cursor-pointer"
            title={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            aria-label={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-red-500 text-red-500' : 'text-white'}`} />
          </button>

          {esgotado ? (
            <span className="absolute bottom-1.5 left-1.5 bg-red-600 text-white font-black text-[9px] px-1.5 py-0.5 rounded-md shadow-xs uppercase tracking-wider">
              Esgotado
            </span>
          ) : ehPizza && ehMontavel ? (
            <span className="absolute bottom-1.5 left-1.5 bg-stone-900/80 text-white font-bold text-[9px] px-1.5 py-0.5 rounded-md backdrop-blur-xs">
              Meio a meio
            </span>
          ) : null}

          {qtdNaSacola > 0 && !esgotado && (
            <span className="absolute top-1.5 left-1.5 px-1.5 h-5 min-w-[20px] rounded-full bg-[#D9231B] text-white font-black text-[10px] flex items-center justify-center gap-0.5 shadow-sm tabular-nums">
              <Check className="w-3 h-3 stroke-[3]" />
              {qtdNaSacola > 1 ? <span>{qtdNaSacola}</span> : null}
            </span>
          )}
        </div>
      </div>
    );
  };

  const tituloCatalogo = busca.trim()
    ? `Resultados para "${busca}"`
    : categoriaSelecionada === 'todos' || categoriaSelecionada === 'todas'
    ? substantivoLoja === 'hamburgueria'
      ? 'Todos os Lanches'
      : substantivoLoja === 'pizzaria'
      ? 'Todas as Pizzas'
      : 'Nosso Cardápio'
    : categoriaSelecionada === 'promocoes'
    ? 'Promoções'
    : categoriasDisponiveis.find((c) => c.chave === categoriaSelecionada)?.label || 'Cardápio';

  const ehVitrinePrincipal = abaAtiva === 'inicio' || abaAtiva === 'cardapio';
  const logoUrlEfetiva = configDelivery.logoCardapioUrl?.trim() || loja?.logo_url?.trim() || '';
  const imagemCapaLoja = capaUrlConfigRaw;
  const corCapaRaw = String(configDelivery.corCapaCardapio || '').trim();
  const corCapaEfetiva = /^#[0-9a-fA-F]{3,8}$/.test(corCapaRaw) ? corCapaRaw : '#D9231B';
  const mostrarImagemCapa =
    configDelivery.tipoCapaCardapio !== 'cor' && Boolean(imagemCapaLoja) && !capaImgErro;
  const corBannerRaw = String(configDelivery.corBannerPromocoes || '').trim();
  const corBannerPromoEfetiva = /^#[0-9a-fA-F]{3,8}$/.test(corBannerRaw)
    ? corBannerRaw
    : corCapaEfetiva;

  if (
    loja &&
    ((loja as any).ativo === false ||
      (loja as any).ativa === false ||
      (loja as any).status_assinatura === 'suspenso') &&
    abaAtiva !== 'pedidos'
  ) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-stone-950 text-white">
        <div className="max-w-md w-full bg-stone-900 border border-stone-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto text-3xl">
            ⏸️
          </div>
          <h2 className="text-xl font-black m-0">{loja.marca || loja.nome}</h2>
          <p className="text-sm text-stone-300 m-0 leading-relaxed">
            Este estabelecimento está temporariamente indisponível para novos pedidos no momento.
          </p>
          <button
            type="button"
            onClick={() => setAbaAtiva('pedidos')}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs cursor-pointer"
          >
            Consultar Meus Pedidos Anteriores
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`food-cardapio-mobile-inputs relative flex-1 flex flex-col overflow-hidden font-sans transition-colors duration-200 ${bgPage}`}>
      {/* 1. CORPO ROLÁVEL PRINCIPAL */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto pb-28 md:pb-24">
        {ehVitrinePrincipal ? (
          <>
            {/* CABEÇALHO DA LOJA (Rola junto ao descer a página e harmoniza 100% com o tema claro/escuro) */}
            <header className={isDarkMode ? 'bg-[#1A1A22] text-white' : 'bg-white text-stone-900'}>
              {/* Capa superior (usa imagem configurada, imagem do banner ou cor configurada) */}
              <div
                className="relative h-20 sm:h-24 w-full overflow-hidden"
                style={{ backgroundColor: corCapaEfetiva }}
              >
                {mostrarImagemCapa && (
                  <>
                    <img
                      src={imagemCapaLoja}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setCapaImgErro(true)}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />
                  </>
                )}
              </div>

              {/* Card arredondado sobreposto harmonizado com o tema */}
              <div
                className={`rounded-t-3xl -mt-7 pt-2 relative transition-colors ${
                  isDarkMode ? 'bg-[#1A1A22] text-white' : 'bg-white text-stone-900'
                }`}
              >
                {/* Logo circular centralizada */}
                <div className="flex justify-center -mt-12 mb-1.5 pointer-events-none">
                  <div
                    className={`w-20 h-20 sm:w-22 sm:h-22 rounded-full border-4 shadow-lg overflow-hidden flex items-center justify-center ${
                      isDarkMode ? 'border-[#1A1A22]' : 'border-white'
                    }`}
                    style={{ backgroundColor: corCapaEfetiva }}
                  >
                    {logoUrlEfetiva ? (
                      <img
                        src={logoUrlEfetiva}
                        alt={loja?.marca || loja?.nome || 'Logo'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-white text-center px-1 leading-none">
                        <span className="text-2xl sm:text-3xl">{emojiLoja}</span>
                        <span className="text-[8px] font-black uppercase tracking-tighter mt-0.5 line-clamp-1">
                          {(loja?.marca || loja?.nome || 'Lanches').slice(0, 14)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ícones laterais no topo do card */}
                <div className="absolute top-2.5 left-1.5 sm:left-5 flex items-center gap-0.5 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setAbaAtiva('pedidos');
                    }}
                    className={`p-1.5 sm:p-2 rounded-xl transition relative cursor-pointer ${iconHover}`}
                    title="Meus Pedidos"
                  >
                    <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                    {(pedidoAtivoVitrine || pedidosDoCliente.length > 0) && (
                      <span className="absolute top-1 right-1 px-1 min-w-[14px] h-3.5 bg-[#D9231B] text-white text-[8px] font-black rounded-full flex items-center justify-center">
                        {pedidoAtivoVitrine ? '!' : pedidosDoCliente.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setAbaAtiva('favoritos');
                    }}
                    className={`hidden sm:flex p-2 rounded-xl transition relative cursor-pointer ${iconHover}`}
                    title="Favoritos"
                  >
                    <Heart className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setAbaAtiva('perfil');
                    }}
                    className={`hidden sm:flex p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                    title="Meu Perfil"
                  >
                    <User className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEtapa('carrinho')}
                    className={`p-2 rounded-xl transition relative cursor-pointer ${iconHover}`}
                    title="Sacola de Compras"
                  >
                    <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
                    {totalItensQtd > 0 && (
                      <span className="absolute top-1 right-1 px-1 min-w-[14px] h-3.5 bg-[#FF8A00] text-white text-[8px] font-black rounded-full flex items-center justify-center">
                        {totalItensQtd}
                      </span>
                    )}
                  </button>

                  {pedidoAtivoVitrine &&
                    pedidoAtivoVitrine.status !== 'entregue' &&
                    pedidoAtivoVitrine.status !== 'cancelado' &&
                    (() => {
                      const stAtivo = pedidoAtivoVitrine.status;
                      const ehEmPreparo = stAtivo === 'em_separacao';
                      const ehACaminho = stAtivo === 'pronto' || stAtivo === 'saiu_para_entrega';
                      const corPing = ehACaminho
                        ? 'bg-emerald-400'
                        : ehEmPreparo
                        ? 'bg-amber-400'
                        : 'bg-red-400';
                      const corPonto = ehACaminho
                        ? 'bg-emerald-500'
                        : ehEmPreparo
                        ? 'bg-amber-500'
                        : 'bg-red-600';
                      const labelStatus = ehACaminho
                        ? stAtivo === 'pronto'
                          ? 'Pronto / Saindo'
                          : 'A caminho'
                        : ehEmPreparo
                        ? 'Em preparo'
                        : 'Recebido';
                      return (
                        <button
                          type="button"
                          onClick={() => onAbrirRastreio(pedidoAtivoVitrine)}
                          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition cursor-pointer relative ${iconHover}`}
                          title={`Pedido #${formatarNumeroPedido(pedidoAtivoVitrine.numeroPedido)} (${labelStatus}) — Toque para acompanhar`}
                          aria-label={`Acompanhar pedido #${formatarNumeroPedido(pedidoAtivoVitrine.numeroPedido)} - ${labelStatus}`}
                        >
                          <span className="relative flex h-3.5 w-3.5">
                            <span
                              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${corPing}`}
                            />
                            <span
                              className={`relative inline-flex rounded-full h-3.5 w-3.5 shadow-sm ring-2 ring-white/80 ${corPonto}`}
                            />
                          </span>
                        </button>
                      );
                    })()}
                </div>

                <div className="absolute top-2.5 right-1.5 sm:right-5 flex items-center gap-0 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBuscaAbertaTopo(true);
                      setAbaAtiva('cardapio');
                      window.setTimeout(() => buscaInputRef.current?.focus(), 100);
                    }}
                    className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                    title="Buscar produto"
                  >
                    <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                    title={isDarkMode ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
                  >
                    {isDarkMode ? (
                      <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCompartilharCardapio()}
                    className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer relative ${iconHover}`}
                    title="Compartilhar Cardápio"
                  >
                    <Share2 className="w-4 h-4 sm:w-5 sm:h-5" />
                    {linkCompartilhadoFeedback && (
                      <span className="absolute -bottom-6 right-0 bg-emerald-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shadow">
                        Link copiado!
                      </span>
                    )}
                  </button>

                  {!modoTelaCheia && (
                    <button
                      type="button"
                      onClick={onFechar}
                      className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                      title="Fechar Prévia do Cardápio"
                    >
                      <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  )}
                </div>

                {/* Nome da loja */}
                <h1 className={`text-base sm:text-lg font-black tracking-wide uppercase text-center px-4 sm:px-20 truncate m-0 mb-2 ${textTitle}`}>
                  {loja?.marca || loja?.nome || 'ALPHA LANCHES'}
                </h1>

                {/* Faixa amarela de status/horário */}
                <div
                  className={`w-full py-1.5 px-3 text-center text-[11px] sm:text-xs font-bold ${
                    statusLoja.aberta
                      ? 'bg-[#F7B519] text-stone-950'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  {statusLoja.aberta
                    ? configDelivery.horarioFechamento
                      ? `Loja aberta • Peça até às ${configDelivery.horarioFechamento} • Entrega ${loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}`
                      : `Loja aberta agora • Entrega estimada em ${loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}`
                    : statusLoja.motivo || `Loja fechada no momento • Horário: ${statusLoja.horarioFormatado}`}
                </div>

                {/* Link Mais informações */}
                <div className="flex justify-center py-2">
                  <button
                    type="button"
                    onClick={() => setShowStoreInfoDrawer(true)}
                    className={`text-xs font-bold hover:underline underline-offset-2 cursor-pointer ${
                      isDarkMode ? 'text-stone-300 hover:text-white' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Mais informações
                  </button>
                </div>
              </div>
            </header>

            {/* BARRA STICKY DE CATEGORIAS COM PÍLULAS ARREDONDADAS + ÍCONES (Igual à 3ª foto e harmonizada ao tema) */}
            <div
              className={`sticky top-0 z-30 border-y px-2 sm:px-4 py-2 flex items-center gap-2 shadow-xs backdrop-blur-md transition-colors ${
                isDarkMode
                  ? 'bg-[#16161D]/95 border-stone-800 text-white'
                  : 'bg-white/95 border-stone-200 text-stone-900'
              }`}
            >
              <button
                type="button"
                onClick={() => setShowStoreInfoDrawer(true)}
                className={`p-2 rounded-xl cursor-pointer shrink-0 transition ${iconHover}`}
                title="Menu e Informações da Loja"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <div
                ref={categoryBarScrollRef}
                className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5 scroll-smooth"
              >
                <button
                  ref={(el) => {
                    categoryPillRefs.current.todos = el;
                  }}
                  type="button"
                  onClick={() => handleClicarCategoriaBarra('todos')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                    exibirAgrupadoPorCategoria
                      ? categoriaScrollAtiva === 'todos'
                        ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                        : isDarkMode
                        ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                      : abaAtiva === 'inicio'
                      ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                      : isDarkMode
                      ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                  }`}
                >
                  Todos
                </button>

                {(promocoesCarrosselVigentes.length > 0 || promocoesBannerVigentes.length > 0) && (
                  <button
                    ref={(el) => {
                      categoryPillRefs.current.promocoes = el;
                    }}
                    type="button"
                    onClick={() => handleClicarCategoriaBarra('promocoes')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                      abaAtiva === 'cardapio' && categoriaSelecionada === 'promocoes'
                        ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                        : isDarkMode
                        ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                    }`}
                  >
                    🔥 Promoções
                  </button>
                )}

                {categoriasComIcone.map((cat) => {
                  const ativo = exibirAgrupadoPorCategoria
                    ? categoriaScrollAtiva === cat.chave
                    : abaAtiva === 'cardapio' && categoriaSelecionada === cat.chave;
                  return (
                    <button
                      ref={(el) => {
                        categoryPillRefs.current[cat.chave] = el;
                      }}
                      key={cat.chave}
                      type="button"
                      onClick={() => handleClicarCategoriaBarra(cat.chave)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                        ativo
                          ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                          : isDarkMode
                          ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                      }`}
                    >
                      <span className="text-sm leading-none">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* Cabeçalho compacto nas telas secundárias (Pedidos, Favoritos, Perfil) — SEM capa da loja */
          <div
            className={`sticky top-0 z-30 border-b px-3 sm:px-6 py-3 flex items-center justify-between gap-3 ${bgHeader}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setCategoriaSelecionada('todos');
                  setAbaAtiva('inicio');
                }}
                className={`p-1.5 rounded-xl transition cursor-pointer ${iconHover}`}
                title="Voltar ao Cardápio"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <span className={`text-sm font-black truncate ${textTitle}`}>
                {abaAtiva === 'pedidos'
                  ? 'Meus Pedidos'
                  : abaAtiva === 'favoritos'
                  ? 'Favoritos'
                  : 'Meu Perfil'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleDarkMode}
                className={`p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                title={isDarkMode ? 'Tema Claro' : 'Tema Escuro'}
              >
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
              </button>
              <button
                type="button"
                onClick={() => setEtapa('carrinho')}
                className={`p-2 rounded-xl transition relative cursor-pointer ${iconHover}`}
                title="Sacola"
              >
                <ShoppingBag className="w-4 h-4" />
                {totalItensQtd > 0 && (
                  <span className="absolute top-1 right-1 px-1 min-w-[14px] h-3.5 bg-[#FF8A00] text-white text-[8px] font-black rounded-full flex items-center justify-center">
                    {totalItensQtd}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        <main className="max-w-7xl mx-auto px-0 sm:px-6 lg:px-8 pt-3 space-y-5">
          {/* Barra de Pesquisa Pill (exibida ao clicar na lupa, na aba Cardápio, ou quando há texto) */}
          {(buscaAbertaTopo || abaAtiva === 'cardapio' || Boolean(busca.trim())) && (
            <div className="relative mx-3 sm:mx-0">
              <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={buscaInputRef}
                type="search"
                name="food_cardapio_busca"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Pesquise por hambúrguer, pizza, combo, bebida..."
                className={`w-full pl-12 pr-10 py-3 rounded-full text-xs sm:text-sm font-semibold shadow-xs focus:outline-none focus:ring-2 focus:ring-[#D9231B] transition ${bgInput}`}
              />
              {(busca || buscaAbertaTopo) && (
                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setBuscaAbertaTopo(false);
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 font-bold text-xs p-1 cursor-pointer"
                  title="Limpar e fechar busca"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: INÍCIO (1:1 CustomerDeliveryView)                   */}
          {/* ======================================================== */}
          {abaAtiva === 'inicio' && !busca.trim() && (
            <div className="space-y-6">
              {/* 1. Hero Banner Editorial de Promoções (harmonizado com a cor da loja) */}
              {ofertaHeroAtual && (() => {
                const codVinc = String(ofertaHeroAtual.codigoProdutoVinculado || '').trim();
                const prodVinc = codVinc
                  ? estoqueAgrupado.find(
                      (p) =>
                        String(p.codigo || '').trim() === codVinc ||
                        String(p.codigo_barras || '').trim() === codVinc
                    )
                  : undefined;
                const fotoBanner = ofertaHeroAtual.imagemUrl?.trim() || prodVinc?.foto || '';
                const temCombo = Array.isArray(ofertaHeroAtual.itensCombo) && ofertaHeroAtual.itensCombo.length > 0;
                const restanteLimite = obterRestantePromocao(ofertaHeroAtual);
                const combosEstoque = temCombo ? calcularCombosDisponiveis(ofertaHeroAtual.itensCombo, estoque) : null;
                const combosDisp =
                  combosEstoque !== null
                    ? restanteLimite !== null
                      ? Math.min(combosEstoque, restanteLimite)
                      : combosEstoque
                    : restanteLimite;
                const precoPromo = Number(ofertaHeroAtual.precoPromocional || 0);
                const precoOrig = Number(ofertaHeroAtual.precoOriginal || prodVinc?.preco_venda || 0);
                const descontoPct =
                  precoOrig > precoPromo && precoOrig > 0
                    ? Math.round((1 - precoPromo / precoOrig) * 100)
                    : 0;
                const tempoRest = formatarTempoRestantePromo(ofertaHeroAtual.dataFim);

                const precoPromoFormatado = Number(precoPromo || 0).toFixed(2).replace('.', ',');

                return (
                  <div
                    onMouseEnter={() => setIsBannerHovered(true)}
                    onMouseLeave={() => setIsBannerHovered(false)}
                    onTouchStart={(e) => {
                      bannerTouchStartXRef.current = e.touches[0]?.clientX || 0;
                    }}
                    onTouchEnd={(e) => {
                      if (heroOffers.length <= 1) return;
                      const endX = e.changedTouches[0]?.clientX || 0;
                      const diff = endX - bannerTouchStartXRef.current;
                      if (Math.abs(diff) < 35) return;
                      if (diff < 0) {
                        setBannerIndex((prev) => (prev + 1) % heroOffers.length);
                      } else {
                        setBannerIndex((prev) => (prev > 0 ? prev - 1 : heroOffers.length - 1));
                      }
                    }}
                    className="relative mx-3 sm:mx-auto max-w-4xl rounded-[24px] sm:rounded-[28px] overflow-hidden shadow-[0_16px_38px_rgba(0,0,0,0.32)] text-white h-[216px] sm:h-[268px] select-none"
                    style={{
                      background: `radial-gradient(circle at 58% 58%, ${corBannerPromoEfetiva}88 0%, #3A0808 32%, #110405 62%, #070203 100%)`,
                    }}
                  >
                    {/* Foto grande e nítida dissolvida com mask-image (zero costura no fundo) */}
                    {fotoBanner && (
                      <div
                        className="pointer-events-none absolute inset-y-0 right-0 w-[62%] sm:w-[58%] overflow-hidden"
                        style={{
                          WebkitMaskImage:
                            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 18%, rgba(0,0,0,0.92) 34%, #000 50%)',
                          maskImage:
                            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 18%, rgba(0,0,0,0.92) 34%, #000 50%)',
                        }}
                      >
                        <img
                          src={fotoBanner}
                          alt={ofertaHeroAtual.titulo}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center"
                        />
                        <div
                          className="absolute inset-x-0 top-0 h-14"
                          style={{
                            background: 'linear-gradient(180deg, rgba(7,2,3,0.58) 0%, transparent 100%)',
                          }}
                        />
                      </div>
                    )}

                    {/* Riscos gráficos finos nos cantos (superior esquerdo e inferior direito) */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 80"
                      className="pointer-events-none absolute top-0 left-0 w-20 h-14 sm:w-24 sm:h-16 z-10"
                      preserveAspectRatio="none"
                    >
                      <polygon points="0,0 38,0 0,54" fill={corBannerPromoEfetiva} opacity="0.92" />
                      <path d="M0,62 L44,0" stroke={corBannerPromoEfetiva} strokeWidth="2.5" opacity="0.65" />
                    </svg>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 50"
                      className="pointer-events-none absolute bottom-0 right-0 w-24 h-10 sm:w-32 sm:h-12 z-10"
                      preserveAspectRatio="none"
                    >
                      <polygon points="120,50 42,50 120,20" fill={corBannerPromoEfetiva} opacity="0.95" />
                    </svg>

                    {/* 3 traços de energia no canto superior direito */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 36"
                      className="pointer-events-none absolute top-5 right-3 sm:top-7 sm:right-6 w-8 h-7 sm:w-11 sm:h-10 z-10"
                    >
                      <path d="M5 17 L13 3" stroke={corBannerPromoEfetiva} strokeWidth="3.8" strokeLinecap="round" />
                      <path d="M14 21 L27 9" stroke={corBannerPromoEfetiva} strokeWidth="3.8" strokeLinecap="round" />
                      <path d="M19 30 L35 25" stroke={corBannerPromoEfetiva} strokeWidth="3.8" strokeLinecap="round" />
                    </svg>

                    {heroOffers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBannerIndex((prev) => (prev > 0 ? prev - 1 : heroOffers.length - 1))}
                        className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/45 hover:bg-black/75 text-white items-center justify-center font-bold text-sm z-30 cursor-pointer backdrop-blur-xs opacity-80 hover:opacity-100"
                        title="Oferta anterior"
                      >
                        ‹
                      </button>
                    )}
                    {heroOffers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBannerIndex((prev) => (prev + 1) % heroOffers.length)}
                        className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/45 hover:bg-black/75 text-white items-center justify-center font-bold text-sm z-30 cursor-pointer backdrop-blur-xs opacity-80 hover:opacity-100"
                        title="Próxima oferta"
                      >
                        ›
                      </button>
                    )}

                    {/* Conteúdo Editorial Esquerdo */}
                    <div className="relative z-10 h-full w-full px-4 py-4 sm:px-7 sm:py-6 flex flex-col justify-between">
                      {/* Topo: 3 Selos */}
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-hidden pr-6">
                        <span className="inline-flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[#242426]/90 border border-white/15 backdrop-blur-xs text-white font-extrabold text-[9px] sm:text-[11px] uppercase tracking-wide shrink-0 whitespace-nowrap leading-none">
                          <Timer className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          <span>
                            {ofertaHeroAtual.selo || (substantivoLoja === 'hamburgueria' ? 'Oferta do Dia' : 'Oferta Especial')}
                          </span>
                        </span>
                        {descontoPct > 0 && (
                          <span className="inline-flex items-center px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-[#FFB800] text-stone-950 font-black text-[9.5px] sm:text-[12px] uppercase shrink-0 whitespace-nowrap leading-none shadow-sm">
                            -{descontoPct}% OFF
                          </span>
                        )}
                        {tempoRest && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full bg-black/65 border border-white/25 text-[#FFD54F] font-extrabold text-[9px] sm:text-[11px] shrink-0 whitespace-nowrap leading-none tabular-nums">
                            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-white" />
                            <span>{tempoRest}</span>
                          </span>
                        )}
                      </div>

                      {/* Meio: Título grande com quebra de linha (sem avançar sobre a foto) */}
                      <div className="my-auto py-1">
                        <h2 className="max-w-[52%] sm:max-w-[48%] text-[21px] sm:text-[32px] font-black tracking-tight leading-[1.08] text-white break-words line-clamp-2 m-0 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                          {ofertaHeroAtual.titulo}
                        </h2>
                      </div>

                      {/* Base: Preços empilhados + botão pill brilhante */}
                      <div className="flex flex-col items-start gap-2.5 sm:gap-3">
                        <div className="leading-none space-y-0.5">
                          <div className="min-h-[15px] sm:min-h-[18px]">
                            {precoOrig > precoPromo && (
                              <span className="relative inline-block text-[13px] sm:text-[17px] font-semibold text-white/65 tabular-nums">
                                {formatBRL(precoOrig)}
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-1 -right-1 top-1/2 h-[2px] -rotate-[8deg] rounded-full"
                                  style={{ backgroundColor: corBannerPromoEfetiva }}
                                />
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1 font-black text-white leading-none tabular-nums drop-shadow-[0_3px_10px_rgba(0,0,0,0.6)]">
                            <span className="text-lg sm:text-2xl font-extrabold">R$</span>
                            <span className="text-[31px] sm:text-[42px] tracking-tight leading-[0.9]">
                              {precoPromoFormatado}
                            </span>
                          </div>
                        </div>

                        <div className="w-full flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (temCombo) {
                                if ((combosDisp ?? 0) <= 0) {
                                  alert('⚠️ Este combo está esgotado no momento.');
                                  return;
                                }
                                const comboItem: ItemEstoque & { itensCombo?: any[]; promoId?: string } = {
                                  codigo: `COMBO_${ofertaHeroAtual.id}`,
                                  nome: ofertaHeroAtual.titulo,
                                  categoria: 'Combos & Promoções',
                                  preco_custo: 0,
                                  preco_venda: precoPromo,
                                  quantidade: combosDisp ?? 1,
                                  validade: '',
                                  lote: 'COMBO',
                                  foto: fotoBanner,
                                  itensCombo: ofertaHeroAtual.itensCombo,
                                  promoId: ofertaHeroAtual.id,
                                };
                                onAdicionarAoCarrinho(comboItem);
                              } else if (prodVinc) {
                                const itemPromo: ItemEstoque = {
                                  ...prodVinc,
                                  preco_venda: precoPromo > 0 ? precoPromo : prodVinc.preco_venda,
                                  promoId: ofertaHeroAtual.id,
                                } as ItemEstoque;
                                acionarProduto(prodVinc, itemPromo);
                              } else {
                                setBusca(ofertaHeroAtual.titulo);
                              }
                            }}
                            className="px-4 sm:px-7 py-2 sm:py-3 rounded-full text-white font-extrabold text-[12.5px] sm:text-[15px] tracking-wide transition hover:brightness-110 active:scale-95 cursor-pointer inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
                            style={{
                              background: `linear-gradient(180deg, ${corBannerPromoEfetiva} 0%, ${corBannerPromoEfetiva}E6 55%, rgba(0,0,0,0.22) 100%), ${corBannerPromoEfetiva}`,
                              border: '1px solid rgba(255,255,255,0.34)',
                              boxShadow: `0 6px 22px ${corBannerPromoEfetiva}AA, 0 2px 6px rgba(0,0,0,0.45), inset 0 1.5px 1px rgba(255,255,255,0.42)`,
                            }}
                          >
                            <ShoppingCart className="w-4 h-4 sm:w-[18px] sm:h-[18px] stroke-[2.3]" />
                            <span>{temCombo && (combosDisp ?? 0) <= 0 ? 'Esgotado' : 'Pedir agora'}</span>
                            <ChevronRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] stroke-[2.8] -ml-1" />
                          </button>

                          {heroOffers.length > 1 && (
                            <div className="flex items-center gap-1.5 z-20 pr-1.5 bg-black/30 backdrop-blur-xs px-2 py-1 rounded-full">
                              {heroOffers.map((of, idx) => (
                                <button
                                  key={of.id}
                                  type="button"
                                  onClick={() => setBannerIndex(idx)}
                                  className={`transition-all rounded-full cursor-pointer ${
                                    idx === bannerIndex % heroOffers.length
                                      ? 'w-4 h-1.5 bg-[#FFB800]'
                                      : 'w-1.5 h-1.5 bg-white/50 hover:bg-white/85'
                                  }`}
                                  title={`Ver oferta ${idx + 1}`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 2. Seção "Mais pedidos" (2 cards grandes sem moldura branca no celular; carrossel para o 3º) */}
              {topSellingProducts.length > 0 && (
                <div className="space-y-2 pt-0.5">
                  <div className="flex items-center justify-between px-3.5 sm:px-0">
                    <div className="flex items-center gap-2">
                      <h3 className={`text-base sm:text-lg font-extrabold tracking-tight m-0 ${textTitle}`}>
                        Mais pedidos
                      </h3>
                      <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/25">
                        Top {topSellingProducts.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoriaSelecionada('todos');
                        setAbaAtiva('cardapio');
                        scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-xs font-bold text-[#FF8A00] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Ver todos</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex justify-start overflow-x-auto snap-x snap-mandatory scroll-px-3 gap-2 px-3 py-1 no-scrollbar sm:grid sm:grid-cols-3 sm:gap-3.5 sm:px-0 sm:overflow-visible">
                    {topSellingProducts.map(({ produto: prod, totalPedidos }, idx) => {
                      const { prodEfetivo, isPromo } = resolverProdutoEfetivo(prod);
                      const srcFoto = obterSrcFoto(prod);
                      const ehPizza = prod.tipoFood === 'pizza' || String(prod.categoria || '').toLowerCase().includes('pizza');
                      const codTop = String(prod.codigo || '').trim();
                      const qtdNaSacolaTop = codTop
                        ? Object.values(carrinho).reduce(
                            (acc, c) =>
                              String(c.item.codigo || '').trim() === codTop ? acc + (Number(c.qtd) || 0) : acc,
                            0
                          )
                        : carrinho[obterChaveItemCarrinho(prodEfetivo)]?.qtd || 0;
                      const selecionadoTop = qtdNaSacolaTop > 0;
                      return (
                        <div
                          key={`top_${prod.codigo}_${idx}`}
                          onClick={() => acionarProduto(prod, prodEfetivo)}
                          className={`relative w-[calc((100%-8px)/2)] shrink-0 snap-start sm:w-auto sm:min-w-0 rounded-2xl overflow-hidden transition-all cursor-pointer group flex flex-col shadow-xs hover:shadow-md ${
                            selecionadoTop
                              ? 'border-2 border-[#D9231B]'
                              : isDarkMode
                              ? 'border border-stone-800'
                              : 'border border-stone-200/80'
                          } ${isDarkMode ? 'bg-[#1E1E28]' : 'bg-white'}`}
                        >
                          {/* Imagem ocupando 100% da largura do card sem borda branca */}
                          <div
                            className={`relative w-full aspect-[4/3] sm:aspect-[16/11] overflow-hidden flex items-center justify-center shrink-0 ${
                              isDarkMode ? 'bg-stone-800' : 'bg-stone-100'
                            }`}
                          >
                            {srcFoto ? (
                              <img
                                src={srcFoto}
                                alt={prod.nome}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                onError={() => registrarErroFoto(prod)}
                              />
                            ) : (
                              <span className="text-4xl">{ehPizza ? '🍕' : emojiLoja}</span>
                            )}
                            <span
                              className={`absolute top-2 left-2 px-1.5 py-0.5 rounded-md text-[10px] font-black shadow-sm leading-none ${
                                idx === 0
                                  ? 'bg-amber-400 text-stone-950'
                                  : idx === 1
                                  ? 'bg-white/95 text-stone-900'
                                  : 'bg-amber-700 text-white'
                              }`}
                            >
                              {idx === 0 ? '1º' : idx === 1 ? '2º' : '3º'}
                            </span>

                            {selecionadoTop ? (
                              <span
                                className="absolute top-2 right-2 px-1.5 h-5 min-w-[20px] rounded-full bg-[#D9231B] text-white font-black text-[10px] flex items-center justify-center gap-0.5 shadow-sm tabular-nums"
                                title="Selecionado na sacola"
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                                {qtdNaSacolaTop > 1 ? <span>{qtdNaSacolaTop}</span> : null}
                              </span>
                            ) : isPromo ? (
                              <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-red-600 text-white font-black text-[9px] uppercase leading-none shadow-sm">
                                Promo
                              </span>
                            ) : null}

                            {ehPizza && produtoTemMontagemFood(prod) && (
                              <span className="absolute bottom-2 left-2 bg-stone-900/80 text-white font-bold text-[9px] px-1.5 py-0.5 rounded-md backdrop-blur-xs leading-none">
                                Meio a meio
                              </span>
                            )}
                          </div>

                          <div className="px-2.5 py-2 text-left min-w-0 flex flex-col justify-between gap-1">
                            <h4 className={`font-extrabold text-xs sm:text-sm leading-tight truncate m-0 ${textTitle}`}>
                              {prod.nome}
                            </h4>
                            <div className="flex items-baseline justify-between gap-1">
                              <div className="flex items-baseline gap-1.5 min-w-0">
                                <span className={`font-extrabold text-sm sm:text-base tabular-nums leading-none ${textTitle}`}>
                                  {formatBRL(prodEfetivo.preco_venda)}
                                </span>
                                {isPromo && (
                                  <span className="text-[10px] line-through text-stone-400 tabular-nums hidden sm:inline">
                                    {formatBRL(prod.preco_venda)}
                                  </span>
                                )}
                              </div>
                              <span className={`text-[10px] font-semibold leading-none shrink-0 ${textSub}`}>
                                {totalPedidos} ped.
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Banner de Mesa via QR Code (Chamar Garçom / Pedir a Conta) */}
              {mesaQrNumero && (
                <div className="mx-3 sm:mx-0 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-black">
                    <UtensilsCrossed className="w-4 h-4 text-amber-700" />
                    <span>Você está na Mesa {String(mesaQrNumero).padStart(2, '0')}</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={chamandoGarcomStatus === 'enviando'}
                      onClick={() => onChamarGarcomMesa?.('garcom')}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Bell className="w-3 h-3" />
                      <span>Chamar Garçom</span>
                    </button>
                    <button
                      type="button"
                      disabled={chamandoGarcomStatus === 'enviando'}
                      onClick={() => onChamarGarcomMesa?.('conta')}
                      className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Pedir a Conta</span>
                    </button>
                  </div>
                  {chamandoGarcomStatus && chamandoGarcomStatus !== 'enviando' && (
                    <div className="w-full text-[11px] font-bold text-emerald-700">
                      {chamandoGarcomStatus}
                    </div>
                  )}
                </div>
              )}

              {/* 4. Cardápio agrupado por categoria (com scrollspy sincronizado no topo) */}
              <div ref={catalogSectionRef} className="space-y-6 pt-2 scroll-mt-16">
                {carregando && produtosDisponiveis.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-10 h-10 border-4 border-stone-200 border-t-[#FF8A00] rounded-full animate-spin mx-auto" />
                    <p className={`text-sm font-bold m-0 ${textTitle}`}>Carregando cardápio...</p>
                  </div>
                ) : secoesPorCategoria.length === 0 ? (
                  <div className={`mx-3 sm:mx-0 py-14 text-center rounded-3xl border border-dashed space-y-1 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                    <p className="text-sm font-bold m-0">Nenhum produto encontrado nesta categoria.</p>
                    <p className="text-xs m-0">Selecione outra categoria ou limpe a busca.</p>
                  </div>
                ) : exibirAgrupadoPorCategoria ? (
                  secoesPorCategoria.map((secao) => {
                    const promoCatAtiva =
                      secao.label && configDelivery?.promocoesCategoriaFood?.[secao.label];
                    return (
                      <section
                        key={secao.chave}
                        ref={(el) => {
                          categorySectionRefs.current[secao.chave] = el as HTMLDivElement | null;
                        }}
                        data-categoria-chave={secao.chave}
                        className="space-y-2 scroll-mt-16"
                      >
                        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-0">
                          <h3 className={`text-base sm:text-lg font-extrabold tracking-tight m-0 flex items-center gap-1.5 ${textTitle}`}>
                            <span className="text-base leading-none">{secao.icon}</span>
                            <span>{secao.label}</span>
                          </h3>
                          <span className={`text-xs font-semibold ${textSub}`}>
                            {secao.itens.length} {secao.itens.length === 1 ? 'item' : 'itens'}
                          </span>
                        </div>

                        {promoCatAtiva && promoCatAtiva.ativo && (
                          <div className="mx-3 sm:mx-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black flex items-center justify-between gap-2 shadow-xs">
                            <span>{promoCatAtiva.textoFaixa || `Promoção especial em ${secao.label}!`}</span>
                            {promoCatAtiva.descontoPercentual ? (
                              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px]">
                                {promoCatAtiva.descontoPercentual}% OFF
                              </span>
                            ) : null}
                          </div>
                        )}

                        <div
                          className={`rounded-none border-x-0 border-y divide-y sm:overflow-visible sm:border-0 sm:divide-y-0 sm:bg-transparent sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:gap-4 ${
                            isDarkMode
                              ? 'bg-[#1E1E28] border-stone-800 divide-stone-800'
                              : 'bg-white border-stone-200/80 divide-stone-200/80'
                          }`}
                        >
                          {secao.itens.map((p) => renderCardProduto(p, 'inicio'))}
                        </div>
                      </section>
                    );
                  })
                ) : (
                  <>
                    <div className="flex items-center justify-between pb-1 px-3.5 sm:px-0">
                      <h3 className={`text-base sm:text-lg font-black tracking-tight m-0 ${textTitle}`}>
                        {tituloCatalogo}
                      </h3>
                      <span className={`text-xs font-bold ${textSub}`}>
                        {totalItensCliente} {totalItensCliente === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <div
                      className={`rounded-none border-x-0 border-y divide-y sm:overflow-visible sm:border-0 sm:divide-y-0 sm:bg-transparent sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:gap-4 ${
                        isDarkMode
                          ? 'bg-[#1E1E28] border-stone-800 divide-stone-800'
                          : 'bg-white border-stone-200/80 divide-stone-200/80'
                      }`}
                    >
                      {[...produtosExibicao]
                        .sort((a, b) => {
                          const oa = typeof a.ordemFood === 'number' ? a.ordemFood : 999999;
                          const ob = typeof b.ordemFood === 'number' ? b.ordemFood : 999999;
                          if (oa !== ob) return oa - ob;
                          return 0;
                        })
                        .map((p) => renderCardProduto(p, 'inicio'))}
                    </div>

                    {limiteVisivelCliente < totalItensCliente && (
                      <div ref={sentinelaScrollRef} className="py-4 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={onCarregarMais}
                          className="px-4 py-2 rounded-xl bg-[#FF8A00] hover:bg-[#E07A00] text-white font-bold text-xs shadow-xs cursor-pointer"
                        >
                          Carregar mais ({Math.min(limiteVisivelCliente, totalItensCliente)} de {totalItensCliente})
                        </button>
                        <button
                          type="button"
                          onClick={onMostrarTodos}
                          className={`px-3.5 py-2 rounded-xl border font-bold text-xs cursor-pointer ${bgCard}`}
                        >
                          Mostrar todos ({totalItensCliente})
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: CARDÁPIO / BUSCA                                    */}
          {/* ======================================================== */}
          {(abaAtiva === 'cardapio' || Boolean(busca.trim())) && (
            <div className="space-y-5">
              {exibirAgrupadoPorCategoria ? (
                secoesPorCategoria.map((secao) => {
                  const promoCatAtiva =
                    secao.label && configDelivery?.promocoesCategoriaFood?.[secao.label];
                  return (
                    <section
                      key={secao.chave}
                      ref={(el) => {
                        categorySectionRefs.current[secao.chave] = el as HTMLDivElement | null;
                      }}
                      data-categoria-chave={secao.chave}
                      className="space-y-2 scroll-mt-16"
                    >
                      <div className="flex items-center justify-between gap-2 px-3.5 sm:px-0">
                        <h2 className={`text-base sm:text-lg font-extrabold tracking-tight m-0 flex items-center gap-1.5 ${textTitle}`}>
                          <span className="text-base leading-none">{secao.icon}</span>
                          <span>{secao.label}</span>
                        </h2>
                        <span className={`text-xs font-semibold ${textSub}`}>
                          {secao.itens.length} {secao.itens.length === 1 ? 'item' : 'itens'}
                        </span>
                      </div>

                      {promoCatAtiva && promoCatAtiva.ativo && (
                        <div className="mx-3 sm:mx-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black flex items-center justify-between gap-2 shadow-xs">
                          <span>{promoCatAtiva.textoFaixa || `Promoção especial em ${secao.label}!`}</span>
                          {promoCatAtiva.descontoPercentual ? (
                            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px]">
                              {promoCatAtiva.descontoPercentual}% OFF
                            </span>
                          ) : null}
                        </div>
                      )}

                      <div
                        className={`rounded-none border-x-0 border-y divide-y sm:overflow-visible sm:border-0 sm:divide-y-0 sm:bg-transparent sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:gap-4 ${
                          isDarkMode
                            ? 'bg-[#1E1E28] border-stone-800 divide-stone-800'
                            : 'bg-white border-stone-200/80 divide-stone-200/80'
                        }`}
                      >
                        {secao.itens.map((p) => renderCardProduto(p, 'cardapio'))}
                      </div>
                    </section>
                  );
                })
              ) : (
                <>
                  <div className="flex items-center justify-between pb-1 px-3.5 sm:px-0">
                    <h2 className={`text-lg sm:text-xl font-black tracking-tight m-0 ${textTitle}`}>
                      {tituloCatalogo}
                    </h2>
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${isDarkMode ? 'bg-stone-800 text-stone-300' : 'bg-stone-200 text-stone-700'}`}>
                      {totalItensCliente} {totalItensCliente === 1 ? 'item' : 'itens'}
                    </span>
                  </div>

                  {produtosExibicao.length === 0 ? (
                    <div className={`mx-3 sm:mx-0 py-16 text-center rounded-3xl border border-dashed space-y-2 p-6 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                      <p className="text-sm font-bold m-0">Nenhum produto encontrado.</p>
                      <p className="text-xs m-0">Tente buscar por outro termo ou selecione outra categoria.</p>
                    </div>
                  ) : (
                    <div
                      className={`rounded-none border-x-0 border-y divide-y sm:overflow-visible sm:border-0 sm:divide-y-0 sm:bg-transparent sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:gap-4 ${
                        isDarkMode
                          ? 'bg-[#1E1E28] border-stone-800 divide-stone-800'
                          : 'bg-white border-stone-200/80 divide-stone-200/80'
                      }`}
                    >
                      {produtosExibicao.map((p) => renderCardProduto(p, 'cardapio'))}
                    </div>
                  )}

                  {limiteVisivelCliente < totalItensCliente && (
                    <div ref={sentinelaScrollRef} className="py-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={onCarregarMais}
                        className="px-4 py-2 rounded-xl bg-[#FF8A00] hover:bg-[#E07A00] text-white font-bold text-xs cursor-pointer"
                      >
                        Carregar mais ({Math.min(limiteVisivelCliente, totalItensCliente)} de {totalItensCliente})
                      </button>
                      <button
                        type="button"
                        onClick={onMostrarTodos}
                        className={`px-3.5 py-2 rounded-xl border font-bold text-xs cursor-pointer ${bgCard}`}
                      >
                        Mostrar todos ({totalItensCliente})
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: MEUS PEDIDOS                                        */}
          {/* ======================================================== */}
          {abaAtiva === 'pedidos' && !busca.trim() && (
            <div className="space-y-4 px-3 sm:px-0">
              <div className="flex items-center justify-between">
                <h2 className={`text-lg sm:text-xl font-black m-0 ${textTitle}`}>Meus Pedidos</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSincronizarPedidos}
                    disabled={sincronizandoPedidos}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-60 ${bgCard}`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${sincronizandoPedidos ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                  <span className={`text-xs font-bold ${textSub}`}>{pedidosDoCliente.length} no total</span>
                </div>
              </div>

              {pedidosDoCliente.length === 0 ? (
                <div className={`py-16 text-center rounded-3xl border border-dashed space-y-3 p-6 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-[#FF8A00] flex items-center justify-center mx-auto text-2xl">
                    🛍️
                  </div>
                  <h4 className={`text-sm font-bold m-0 ${textTitle}`}>Você ainda não fez nenhum pedido</h4>
                  <p className="text-xs m-0">Seus pedidos ficarão salvos aqui para acompanhar em tempo real.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoriaSelecionada('todos');
                      setAbaAtiva('cardapio');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#FF8A00] hover:bg-[#E07A00] text-white font-bold text-xs shadow-md cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <UtensilsCrossed className="w-4 h-4" />
                    <span>Ir ao Cardápio</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pedidosDoCliente.map((ord) => {
                    const qtdItens = (ord.itens || []).reduce((acc, it) => acc + Number(it.quantidade || 0), 0);
                    let badgeLabel = 'Aguardando Confirmação';
                    let badgeClass = 'bg-amber-500/15 text-amber-600 border-amber-500/30';
                    if (ord.status === 'em_separacao') {
                      badgeLabel = '🔥 Em Preparo';
                      badgeClass = 'bg-orange-500/15 text-orange-600 border-orange-500/30';
                    } else if (ord.status === 'pronto') {
                      badgeLabel = `${emojiLoja} Pronto`;
                      badgeClass = 'bg-sky-500/15 text-sky-600 border-sky-500/30';
                    } else if (ord.status === 'saiu_para_entrega') {
                      badgeLabel = '🛵 A Caminho';
                      badgeClass = 'bg-purple-500/15 text-purple-600 border-purple-500/30';
                    } else if (ord.status === 'entregue') {
                      badgeLabel = '✅ Entregue';
                      badgeClass = 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30';
                    } else if (ord.status === 'cancelado') {
                      badgeLabel = '✕ Cancelado';
                      badgeClass = 'bg-red-500/15 text-red-600 border-red-500/30';
                    }

                    return (
                      <div key={ord.id} className={`p-4 rounded-2xl border shadow-xs space-y-3 ${bgCard}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-black text-sm text-[#FF8A00]">
                                Pedido #{formatarNumeroPedido(ord.numeroPedido)}
                              </span>
                              <span className={`text-[11px] ${textSub}`}>
                                • {ord.data} {ord.hora}
                              </span>
                            </div>
                            <p className={`text-[11px] mt-0.5 mb-0 truncate ${textSub}`}>
                              {ord.tipo_pedido === 'retirada'
                                ? '🛍️ Retirada no Balcão'
                                : `🛵 ${ord.enderecoEntrega?.logradouro || ''}, ${ord.enderecoEntrega?.numero || ''}`}
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold shrink-0 ${badgeClass}`}>
                            {badgeLabel}
                          </span>
                        </div>

                        <div className={`p-2.5 rounded-xl border space-y-1 text-xs ${bgMutedBox}`}>
                          {(ord.itens || []).map((it, idx) => (
                            <div key={idx} className="flex justify-between items-center text-[11px] gap-2">
                              <span className="truncate">
                                {it.quantidade}x {it.nome}
                              </span>
                              <span className="font-mono font-bold shrink-0">
                                {formatBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className={`flex items-center justify-between gap-2 pt-2 border-t flex-wrap ${isDarkMode ? 'border-stone-800' : 'border-stone-100'}`}>
                          <div>
                            <span className="text-[10px] text-stone-400 font-bold uppercase block">
                              Total ({qtdItens} {qtdItens === 1 ? 'item' : 'itens'})
                            </span>
                            <span className="font-mono font-black text-sm text-[#FF8A00]">
                              {formatBRL(ord.valorTotal)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {ord.status === 'pendente' && (
                              <button
                                type="button"
                                onClick={() => onAbrirCancelarPedido(ord)}
                                className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onAbrirRastreio(ord)}
                              className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-[#FF8A00] border border-stone-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Bike className="w-3.5 h-3.5" />
                              <span>Ao Vivo</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRepetirPedido(ord)}
                              className="px-3 py-1.5 bg-[#FF8A00] hover:bg-[#E07A00] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Repetir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: FAVORITOS                                           */}
          {/* ======================================================== */}
          {abaAtiva === 'favoritos' && !busca.trim() && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-3.5 sm:px-0">
                <h2 className={`text-lg sm:text-xl font-black m-0 ${textTitle}`}>Meus Favoritos</h2>
                <span className={`text-xs font-bold ${textSub}`}>{produtosFavoritos.length} salvos</span>
              </div>

              {produtosFavoritos.length === 0 ? (
                <div className={`mx-3 sm:mx-0 py-16 text-center rounded-3xl border border-dashed space-y-3 p-6 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                  <Heart className="w-12 h-12 text-stone-300 mx-auto" />
                  <h4 className={`text-sm font-bold m-0 ${textTitle}`}>Nenhum favorito salvo ainda</h4>
                  <p className="text-xs m-0">Toque no coração de qualquer produto para salvar na sua lista.</p>
                </div>
              ) : (
                <div
                  className={`rounded-none border-x-0 border-y divide-y sm:overflow-visible sm:border-0 sm:divide-y-0 sm:bg-transparent sm:grid sm:grid-cols-2 xl:grid-cols-3 sm:gap-4 ${
                    isDarkMode
                      ? 'bg-[#1E1E28] border-stone-800 divide-stone-800'
                      : 'bg-white border-stone-200/80 divide-stone-200/80'
                  }`}
                >
                  {produtosFavoritos.map((p) => renderCardProduto(p, 'favorito'))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: PERFIL                                              */}
          {/* ======================================================== */}
          {abaAtiva === 'perfil' && !busca.trim() && (
            <div className="space-y-4 max-w-2xl mx-auto px-3 sm:px-0">
              <h2 className={`text-lg sm:text-xl font-black m-0 ${textTitle}`}>Meu Perfil de Entrega</h2>
              <div className={`p-5 sm:p-6 rounded-3xl border shadow-xs space-y-4 ${bgCard}`}>
                <div className={`flex items-center gap-3 pb-3 border-b ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
                  <div className="w-12 h-12 rounded-full bg-[#FF8A00]/20 text-[#FF8A00] flex items-center justify-center text-xl font-black">
                    {nomeCliente ? nomeCliente.charAt(0).toUpperCase() : '👤'}
                  </div>
                  <div className="min-w-0">
                    <h3 className={`font-black text-sm m-0 truncate ${textTitle}`}>
                      {nomeCliente || 'Cliente'}
                    </h3>
                    <p className={`text-xs m-0 truncate ${textSub}`}>
                      {telefoneCliente || 'Telefone não informado'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Seu Nome:</label>
                      <input
                        type="text"
                        value={nomeCliente}
                        onChange={(e) => setNomeCliente(e.target.value)}
                        placeholder="Nome completo"
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">WhatsApp / Telefone:</label>
                      <input
                        type="tel"
                        value={telefoneCliente}
                        onChange={(e) => setTelefoneCliente(mascaraTelefone(e.target.value))}
                        placeholder="(11) 98765-4321"
                        maxLength={15}
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block font-bold mb-1">Rua / Avenida:</label>
                      <input
                        type="text"
                        value={endereco.logradouro}
                        onChange={(e) => setEndereco((prev) => ({ ...prev, logradouro: e.target.value }))}
                        placeholder="Ex: Rua das Flores"
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Número:</label>
                      <input
                        type="text"
                        value={endereco.numero}
                        onChange={(e) => setEndereco((prev) => ({ ...prev, numero: e.target.value }))}
                        placeholder="123"
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Bairro:</label>
                      <input
                        type="text"
                        value={endereco.bairro}
                        onChange={(e) => setEndereco((prev) => ({ ...prev, bairro: e.target.value }))}
                        placeholder="Ex: Centro"
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Complemento / Referência:</label>
                      <input
                        type="text"
                        value={endereco.complemento}
                        onChange={(e) => setEndereco((prev) => ({ ...prev, complemento: e.target.value }))}
                        placeholder="Apto, bloco, próximo a..."
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSalvarPerfilCliente?.();
                      if (endereco.logradouro.trim()) {
                        const atualizado: EnderecoSalvoClienteFood = {
                          id: enderecoSalvoAtivoId || enderecosSalvos[0]?.id || `end_${Date.now()}`,
                          apelido:
                            enderecosSalvos.find((e) => e.id === enderecoSalvoAtivoId)?.apelido ||
                            enderecosSalvos[0]?.apelido ||
                            'Casa',
                          endereco: { ...endereco },
                          bairroSelecionadoId: bairroSelecionadoId || '',
                        };
                        const novaLista =
                          enderecosSalvos.length === 0
                            ? [atualizado]
                            : enderecosSalvos.some((e) => e.id === atualizado.id)
                            ? enderecosSalvos.map((e) => (e.id === atualizado.id ? atualizado : e))
                            : [atualizado, ...enderecosSalvos];
                        persistirListaEnderecos(novaLista);
                        setEnderecoSalvoAtivoId(atualizado.id);
                      }
                      setPerfilSalvoFeedback(true);
                      window.setTimeout(() => setPerfilSalvoFeedback(false), 2200);
                    }}
                    className="w-full py-3 bg-[#FF8A00] hover:bg-[#E07A00] text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer"
                  >
                    {perfilSalvoFeedback ? '✓ Dados de Entrega Salvos!' : 'Salvar Dados de Entrega'}
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={onAbrirPrivacidadeLgpd}
                      className={`text-[11px] font-bold underline cursor-pointer ${textSub}`}
                    >
                      Termos de Uso e Política de Privacidade (LGPD)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Link discreto de Termos no fim do conteúdo */}
          <div className="text-center pt-4 pb-2">
            <button
              type="button"
              onClick={onAbrirPrivacidadeLgpd}
              className={`text-[11px] font-bold underline cursor-pointer ${textSub}`}
            >
              Termos de Uso e Política de Privacidade (LGPD)
            </button>
          </div>
        </main>
      </div>

      {/* 3. BARRA FLUTUANTE DE SACOLA (#FF8A00) */}
      {totalItensQtd > 0 && !modalSacolaAberto && etapa !== 'rastreio' && (
        <>
          <div className="md:hidden absolute bottom-[calc(5.1rem+env(safe-area-inset-bottom))] left-3 right-3 max-w-md mx-auto z-40">
            <button
              type="button"
              onClick={() => setEtapa('carrinho')}
              className="w-full bg-[#FF8A00]/92 backdrop-blur-xl backdrop-saturate-150 hover:bg-[#E07A00] active:scale-[0.99] text-white p-3.5 rounded-full shadow-[0_10px_28px_rgba(255,138,0,0.38),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-between font-bold text-sm transition cursor-pointer border border-white/35"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-black/20 flex items-center justify-center font-mono font-bold text-xs text-white">
                  {totalItensQtd}
                </div>
                <span className="uppercase tracking-wider text-xs">Ver Sacola</span>
              </div>
              <span className="font-mono text-base font-black text-white">
                {formatBRL(valorTotalFinal)}
              </span>
            </button>
          </div>

          <div className="hidden md:flex absolute bottom-6 right-6 z-40">
            <button
              type="button"
              onClick={() => setEtapa('carrinho')}
              className="bg-[#FF8A00] hover:bg-[#E07A00] active:bg-[#C96C00] text-white p-3.5 px-6 rounded-2xl shadow-2xl flex items-center gap-4 font-bold text-sm transition cursor-pointer border border-amber-400"
            >
              <div className="w-8 h-8 rounded-xl bg-black/20 flex items-center justify-center font-mono font-black text-sm text-white">
                {totalItensQtd}
              </div>
              <div className="text-left">
                <span className="uppercase tracking-wider text-[11px] block text-white/85">Sua Sacola</span>
                <span className="font-mono text-base font-black">{formatBRL(valorTotalFinal)}</span>
              </div>
              <ChevronRight className="w-5 h-5 ml-1" />
            </button>
          </div>
        </>
      )}

      {/* 4. DOCK DE NAVEGAÇÃO INFERIOR MOBILE (Estilo Apple iOS 26 Liquid Glass) */}
      <div className="md:hidden pointer-events-none absolute inset-x-0 bottom-[max(0.65rem,env(safe-area-inset-bottom))] px-2.5 z-40 flex items-center justify-center gap-2">
        <nav
          className={`pointer-events-auto relative flex-1 min-w-0 max-w-sm rounded-full p-1 flex items-center justify-between gap-0.5 overflow-hidden transition-all ${
            isDarkMode ? 'text-white' : 'text-stone-900'
          }`}
          style={{
            background: isDarkMode
              ? 'rgba(22, 22, 28, 0.28)'
              : 'rgba(255, 255, 255, 0.28)',
            backdropFilter: 'blur(3.5px) saturate(175%) brightness(1.06)',
            WebkitBackdropFilter: 'blur(3.5px) saturate(175%) brightness(1.06)',
            border: isDarkMode
              ? '0.5px solid rgba(255,255,255,0.32)'
              : '0.5px solid rgba(255,255,255,0.88)',
            boxShadow: isDarkMode
              ? '0 8px 24px rgba(0,0,0,0.34), 0 0 0 0.5px rgba(255,255,255,0.14), inset 0 1px 0 rgba(255,255,255,0.38), inset 0 -1px 1px rgba(0,0,0,0.20)'
              : '0 8px 22px rgba(15,23,42,0.10), 0 0 0 0.5px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 1px rgba(15,23,42,0.06)',
          }}
        >
          {([
            { id: 'inicio', label: 'Início', icon: Home },
            { id: 'cardapio', label: 'Cardápio', icon: UtensilsCrossed },
            { id: 'pedidos', label: 'Pedidos', icon: FileText, alertDot: Boolean(pedidoAtivoVitrine) },
            { id: 'favoritos', label: 'Favoritos', icon: Heart },
            { id: 'perfil', label: 'Perfil', icon: User },
          ] as const).map((item) => {
            const Icon = item.icon;
            const ativo = abaAtiva === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setBusca('');
                  if (item.id === 'inicio') {
                    setCategoriaSelecionada('todos');
                  }
                  setAbaAtiva(item.id);
                  scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative z-10 flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-full transition-all duration-200 cursor-pointer active:scale-95 ${
                  ativo
                    ? 'text-[#FF7A00]'
                    : isDarkMode
                    ? 'text-white/80 hover:text-white'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
                style={
                  ativo
                    ? {
                        background: isDarkMode
                          ? 'rgba(255, 255, 255, 0.16)'
                          : 'rgba(15, 23, 42, 0.075)',
                      }
                    : undefined
                }
              >
                <div className="relative">
                  <Icon
                    className={`w-[19px] h-[19px] transition-transform duration-150 ${
                      ativo
                        ? 'scale-105 stroke-[2.25]'
                        : 'stroke-[2]'
                    } ${ativo && (item.id === 'favoritos' || item.id === 'inicio') ? 'fill-[#FF7A00]/25' : ''}`}
                  />
                  {'alertDot' in item && item.alertDot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse ring-[1.5px] ring-white/90" />
                  )}
                </div>
                <span
                  className={`text-[9.5px] leading-tight tracking-tight mt-0.5 truncate max-w-full ${
                    ativo ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Botão circular separado de Busca (igual ao iOS 26 Music Liquid Glass) */}
        <button
          type="button"
          onClick={() => {
            setBuscaAbertaTopo(true);
            setAbaAtiva('cardapio');
            scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            window.setTimeout(() => buscaInputRef.current?.focus(), 140);
          }}
          aria-label="Buscar no cardápio"
          title="Buscar no cardápio"
          className={`pointer-events-auto w-[50px] h-[50px] rounded-full shrink-0 flex items-center justify-center transition active:scale-95 cursor-pointer ${
            buscaAbertaTopo
              ? 'text-[#FF7A00]'
              : isDarkMode
              ? 'text-white/90'
              : 'text-stone-700'
          }`}
          style={{
            background: isDarkMode
              ? 'rgba(22, 22, 28, 0.28)'
              : 'rgba(255, 255, 255, 0.28)',
            backdropFilter: 'blur(3.5px) saturate(175%) brightness(1.06)',
            WebkitBackdropFilter: 'blur(3.5px) saturate(175%) brightness(1.06)',
            border: isDarkMode
              ? '0.5px solid rgba(255,255,255,0.32)'
              : '0.5px solid rgba(255,255,255,0.88)',
            boxShadow: isDarkMode
              ? '0 8px 24px rgba(0,0,0,0.34), 0 0 0 0.5px rgba(255,255,255,0.14), inset 0 1px 0 rgba(255,255,255,0.38), inset 0 -1px 1px rgba(0,0,0,0.20)'
              : '0 8px 22px rgba(15,23,42,0.10), 0 0 0 0.5px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 1px rgba(15,23,42,0.06)',
          }}
        >
          <Search className="w-5 h-5 stroke-[2.2]" />
        </button>
      </div>

      {/* 5. MODAL INFORMAÇÕES DO ESTABELECIMENTO */}
      {showStoreInfoDrawer && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowStoreInfoDrawer(false);
          }}
        >
          <div className={`w-full max-w-md max-h-[90vh] rounded-3xl overflow-hidden shadow-2xl border flex flex-col ${bgModalCard}`}>
            {/* Cabeçalho */}
            <div className={`flex items-center justify-between gap-2 px-5 py-4 border-b shrink-0 ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-2xl text-white flex items-center justify-center text-lg shrink-0 overflow-hidden shadow-xs border border-black/10"
                  style={{ backgroundColor: corCapaEfetiva }}
                >
                  {logoUrlEfetiva ? (
                    <img
                      src={logoUrlEfetiva}
                      alt={loja?.marca || loja?.nome || 'Loja'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{emojiLoja}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className={`text-sm font-black uppercase truncate m-0 ${textTitle}`}>
                    {loja?.marca || loja?.nome || 'Loja'}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        statusLoja.aberta
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-red-500/15 text-red-500'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusLoja.aberta ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      {statusLoja.aberta ? 'Aberto agora' : 'Fechado'}
                    </span>
                    <span className={`text-[10px] font-semibold truncate ${textSub}`}>
                      {loja?.marca ? loja.nome : 'Cardápio Digital'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStoreInfoDrawer(false)}
                className={`p-1.5 rounded-xl cursor-pointer shrink-0 ${iconHover}`}
                aria-label="Fechar informações"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo Rolável */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs flex-1">
              {sobreLojaTexto && (
                <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                  <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                    <Store className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Sobre a Loja</span>
                  </span>
                  <p className={`m-0 leading-relaxed ${textSub}`}>{sobreLojaTexto}</p>
                </div>
              )}

              {/* Endereço & Localização no Mapa */}
              <div className={`p-3 rounded-2xl border space-y-2 ${bgMutedBox}`}>
                <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                  <MapPin className="w-3.5 h-3.5 text-[#FF8A00]" />
                  <span>Endereço &amp; Localização</span>
                </span>
                <p className={`m-0 leading-snug ${textSub}`}>{enderecoLojaTexto}</p>
                {temCoordenadasLoja && latLoja !== null && lngLoja !== null && (
                  <div className="rounded-xl overflow-hidden border border-stone-300/60 bg-white">
                    <MapaPinVisual
                      latitude={latLoja}
                      longitude={lngLoja}
                      alturaClass="h-36"
                    />
                  </div>
                )}
                {urlMapaLoja && (
                  <a
                    href={urlMapaLoja}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 no-underline"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>Abrir no Google Maps / Rotas</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                )}
              </div>

              {/* Horário de Funcionamento */}
              <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                  <Clock className="w-3.5 h-3.5 text-[#FF8A00]" />
                  <span>Horário de Funcionamento</span>
                </span>
                {configDelivery.diasFuncionamentoTexto?.trim() && (
                  <p className={`m-0 font-semibold ${textTitle}`}>
                    {configDelivery.diasFuncionamentoTexto.trim()}
                  </p>
                )}
                <p className={`m-0 ${textSub}`}>{statusLoja.horarioFormatado}</p>
              </div>

              {/* Entrega & Taxas */}
              <div className={`p-3 rounded-2xl border space-y-2 ${bgMutedBox}`}>
                <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                  <Bike className="w-3.5 h-3.5 text-[#FF8A00]" />
                  <span>Entrega &amp; Taxas</span>
                </span>
                <div className={`space-y-0.5 ${textSub}`}>
                  <p className="m-0">
                    Tempo estimado:{' '}
                    <strong className={textTitle}>
                      {loja?.tempo_estimado_entrega ||
                        `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}
                    </strong>
                  </p>
                  {Number(configDelivery.valorMinimoPedido || 0) > 0 && (
                    <p className="m-0">
                      Pedido mínimo:{' '}
                      <strong className={textTitle}>
                        {formatBRL(Number(configDelivery.valorMinimoPedido || 0))}
                      </strong>
                    </p>
                  )}
                  {listaBairros.length === 0 && (
                    <p className="m-0">
                      Taxa de entrega:{' '}
                      <strong className={textTitle}>
                        {taxaEntregaCalculada > 0 ? formatBRL(taxaEntregaCalculada) : 'Grátis'}
                      </strong>
                    </p>
                  )}
                </div>
                {listaBairros.length > 0 && (
                  <div className={`pt-1.5 border-t max-h-28 overflow-y-auto space-y-1 pr-1 ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
                    {listaBairros.map((b) => (
                      <div key={b.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`truncate ${textSub}`}>
                          {b.nome || b.bairro}
                          {b.tempoEstimado ? ` • ${b.tempoEstimado}` : ''}
                        </span>
                        <span className={`font-mono font-bold shrink-0 ${textTitle}`}>
                          {Number(b.taxa ?? b.valor ?? 0) > 0
                            ? formatBRL(Number(b.taxa ?? b.valor ?? 0))
                            : 'Grátis'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Formas de Pagamento */}
              <div className={`p-3 rounded-2xl border space-y-2 ${bgMutedBox}`}>
                <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                  <CreditCard className="w-3.5 h-3.5 text-[#FF8A00]" />
                  <span>Formas de Pagamento Aceitas</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {configDelivery.aceitaPix !== false && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 text-[11px] font-bold">
                      <QrCode className="w-3 h-3" />
                      <span>PIX</span>
                    </span>
                  )}
                  {configDelivery.aceitaDinheiro !== false && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30 text-[11px] font-bold">
                      <Banknote className="w-3 h-3" />
                      <span>Dinheiro</span>
                    </span>
                  )}
                  {configDelivery.aceitaCartaoEntrega !== false && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-700 border border-sky-500/30 text-[11px] font-bold">
                      <CreditCard className="w-3 h-3" />
                      <span>Cartão (Débito/Crédito)</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Contato & Redes Sociais */}
              {(telefoneLojaContato || instagramHandleLoja) && (
                <div className={`p-3 rounded-2xl border space-y-2 ${bgMutedBox}`}>
                  <span className={`font-bold flex items-center gap-1.5 ${textTitle}`}>
                    <Phone className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>Contato &amp; Redes</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {whatsDigitsLoja && (
                      <a
                        href={`https://wa.me/${whatsDigitsLoja.startsWith('55') ? whatsDigitsLoja : `55${whatsDigitsLoja}`}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 no-underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                    {telefoneLojaContato && (
                      <a
                        href={`tel:${whatsDigitsLoja}`}
                        className={`py-2 px-3 rounded-xl border font-bold text-[11px] inline-flex items-center justify-center gap-1.5 no-underline ${
                          isDarkMode
                            ? 'border-stone-700 text-stone-200 hover:bg-stone-800'
                            : 'border-stone-300 text-stone-800 hover:bg-stone-200/70'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{telefoneLojaContato}</span>
                      </a>
                    )}
                    {instagramHandleLoja && (
                      <a
                        href={`https://instagram.com/${instagramHandleLoja}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 no-underline"
                      >
                        <span>@{instagramHandleLoja}</span>
                        <ExternalLink className="w-3 h-3 opacity-90" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé */}
            <div className={`px-4 sm:px-5 py-3 border-t space-y-2 shrink-0 ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
              <button
                type="button"
                onClick={() => {
                  setShowStoreInfoDrawer(false);
                  onAbrirPrivacidadeLgpd();
                }}
                className={`w-full py-2 rounded-xl border text-xs font-bold cursor-pointer hover:underline ${
                  isDarkMode ? 'border-stone-700 text-stone-300' : 'border-stone-300 text-stone-700'
                }`}
              >
                Termos de Uso &amp; LGPD
              </button>
              <button
                type="button"
                onClick={() => setShowStoreInfoDrawer(false)}
                className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs cursor-pointer"
              >
                Fechar Informações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL SACOLA & CHECKOUT MINIMALISTA (ESTILO ANOTA AÍ / IFOOD) */}
      {modalSacolaAberto && (
        <div
          className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEtapa('vitrine');
          }}
        >
          <div
            className={`h-full max-h-full rounded-none border-0 sm:h-auto sm:max-h-[92dvh] sm:rounded-3xl sm:border shadow-2xl max-w-[460px] w-full overflow-hidden flex flex-col ${
              isDarkMode ? 'bg-[#16161D] border-stone-800 text-white' : 'bg-white border-stone-200 text-stone-900'
            }`}
          >
            {/* Topo Minimalista Claro com Sublinhado de Etapas */}
            <div
              className={`pt-[max(0.65rem,env(safe-area-inset-top))] sm:pt-3 border-b shrink-0 ${
                isDarkMode ? 'bg-[#1A1A22] border-stone-800' : 'bg-white border-stone-100'
              }`}
            >
              <div className="px-4 pb-2.5 flex items-center justify-between gap-2">
                {passoSacola !== 'sacola' && itensCarrinho.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErroPassoEntrega(null);
                      setPassoSacola(passoSacola === 'pagamento' ? 'entrega' : 'sacola');
                    }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                      isDarkMode ? 'hover:bg-stone-800 text-stone-200' : 'hover:bg-stone-100 text-stone-700'
                    }`}
                    title="Voltar"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="w-9 shrink-0" />
                )}

                <h3 className={`text-[15px] font-extrabold tracking-tight text-center m-0 truncate ${textTitle}`}>
                  {passoSacola === 'sacola'
                    ? 'Sua sacola'
                    : passoSacola === 'entrega'
                    ? tipoPedido === 'retirada'
                      ? 'Retirada e identificação'
                      : tipoPedido === 'mesa'
                      ? 'Mesa e identificação'
                      : 'Entrega e identificação'
                    : 'Revisar e pagar'}
                </h3>

                <button
                  type="button"
                  onClick={() => setEtapa('vitrine')}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                    isDarkMode ? 'hover:bg-stone-800 text-stone-400' : 'hover:bg-stone-100 text-stone-500'
                  }`}
                  title="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {itensCarrinho.length > 0 && (
                <div className="grid grid-cols-3 px-4">
                  {(
                    [
                      { id: 'sacola', label: 'Sacola', onClick: () => setPassoSacola('sacola') },
                      {
                        id: 'entrega',
                        label:
                          tipoPedido === 'retirada'
                            ? 'Retirada'
                            : tipoPedido === 'mesa'
                            ? 'Mesa'
                            : 'Endereço',
                        onClick: () => setPassoSacola('entrega'),
                      },
                      { id: 'pagamento', label: 'Pagamento', onClick: avancarDaEntregaParaPagamento },
                    ] as const
                  ).map((step) => {
                    const ativo = passoSacola === step.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={step.onClick}
                        className={`pb-2.5 text-xs tracking-wide text-center border-b-2 transition cursor-pointer ${
                          ativo
                            ? 'border-[#D9231B] text-[#D9231B] font-extrabold'
                            : isDarkMode
                            ? 'border-transparent text-stone-500 hover:text-stone-300 font-semibold'
                            : 'border-transparent text-stone-400 hover:text-stone-600 font-semibold'
                        }`}
                      >
                        {step.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-4 py-3.5 overflow-y-auto flex-1">
              {itensCarrinho.length === 0 ? (
                <div className="py-14 text-center space-y-4">
                  <div
                    className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
                      isDarkMode ? 'bg-stone-800 text-stone-500' : 'bg-stone-100 text-stone-400'
                    }`}
                  >
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className={`font-bold text-base m-0 ${textTitle}`}>Sua sacola está vazia</p>
                    <p className={`text-xs m-0 ${textSub}`}>Adicione itens deliciosos do cardápio para começar.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-6 py-2.5 rounded-full bg-[#D9231B] hover:bg-[#B91C1C] text-white font-bold text-sm cursor-pointer transition"
                  >
                    Ver cardápio
                  </button>
                </div>
              ) : passoSacola === 'sacola' ? (
                <div className="space-y-4">
                  {/* PASSO 1: LISTA LIMPA DE ITENS COM MINIATURA E CONTROLE PILL */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setMostrarItensCheckout((v) => !v)}
                      className={`text-[11px] font-extrabold uppercase tracking-wider cursor-pointer ${textSub}`}
                    >
                      Itens adicionados ({totalItensQtd})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEtapa('vitrine')}
                      className="text-xs font-bold text-[#D9231B] hover:underline cursor-pointer"
                    >
                      + Adicionar mais itens
                    </button>
                  </div>

                  {mostrarItensCheckout && (
                    <div className={`divide-y ${isDarkMode ? 'divide-stone-800' : 'divide-stone-100'}`}>
                      {itensCarrinho.map(({ item, qtd }) => {
                        const chave = obterChaveItemCarrinho(item);
                        const fotoItem = obterSrcFoto(item);
                        return (
                          <div key={chave} className="py-3 first:pt-1 flex items-center justify-between gap-3">
                            {fotoItem && (
                              <img
                                src={fotoItem}
                                alt={item.nome}
                                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-stone-200/60"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className={`font-semibold text-sm leading-snug break-words ${textTitle}`}>
                                {item.nome}
                              </div>
                              <div className={`text-sm font-bold mt-0.5 ${isDarkMode ? 'text-stone-200' : 'text-stone-800'}`}>
                                {formatBRL((Number(item.preco_venda) || 0) * qtd)}
                              </div>
                            </div>

                            <div
                              className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-1 shrink-0 ${
                                isDarkMode ? 'bg-stone-900 border-stone-700' : 'bg-stone-50 border-stone-200'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  qtd <= 1 ? onRemoverLinhaCarrinho(chave) : onRemoverDoCarrinho(chave)
                                }
                                className="w-7 h-7 rounded-full flex items-center justify-center text-[#D9231B] hover:bg-red-500/10 cursor-pointer transition"
                                title={qtd <= 1 ? 'Remover item' : 'Diminuir quantidade'}
                                aria-label={qtd <= 1 ? `Remover ${item.nome}` : 'Diminuir quantidade'}
                              >
                                {qtd <= 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                              </button>
                              <span className={`w-6 text-center font-bold text-sm tabular-nums ${textTitle}`}>
                                {qtd}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAdicionarAoCarrinho(item)}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-[#D9231B] hover:bg-red-500/10 cursor-pointer transition"
                                title="Aumentar quantidade"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {resumoCompreGanhe &&
                    (resumoCompreGanhe.brindeDesbloqueado ||
                      resumoCompreGanhe.regraDescontoAplicada ||
                      resumoCompreGanhe.proximaRegra) && (
                      <div
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          isDarkMode
                            ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
                            : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        {resumoCompreGanhe.brindeDesbloqueado && (
                          <div className="font-bold">
                            Brinde liberado: {resumoCompreGanhe.brindeDesbloqueado.brindeNome}
                          </div>
                        )}
                        {resumoCompreGanhe.regraDescontoAplicada && (
                          <div className="font-bold">
                            Desconto aplicado: -{formatBRL(resumoCompreGanhe.descontoProgressivo)}
                          </div>
                        )}
                        {resumoCompreGanhe.proximaRegra && (
                          <div>
                            Faltam <strong>{formatBRL(resumoCompreGanhe.faltamParaProxima)}</strong> para{' '}
                            <strong>{resumoCompreGanhe.proximaRegra.titulo}</strong>.
                          </div>
                        )}
                      </div>
                    )}
                </div>
              ) : passoSacola === 'entrega' ? (
                <div className="space-y-4">
                  {/* PASSO 2: MODALIDADE PILL + DADOS + LISTA RADIO DE ENDEREÇOS */}
                  {erroPassoEntrega && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                      {erroPassoEntrega}
                    </div>
                  )}

                  {/* Seletor Segmented Pill limpo */}
                  <div
                    className={`grid p-1 rounded-full ${
                      configDelivery?.permitirConsumoLocalCardapio || mesaQrNumero ? 'grid-cols-3' : 'grid-cols-2'
                    } ${isDarkMode ? 'bg-stone-800' : 'bg-stone-100'}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTipoPedido('delivery');
                        setErroPassoEntrega(null);
                      }}
                      className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                        tipoPedido === 'delivery'
                          ? isDarkMode
                            ? 'bg-stone-950 text-white shadow-xs'
                            : 'bg-white text-stone-900 shadow-xs'
                          : isDarkMode
                          ? 'text-stone-400'
                          : 'text-stone-500'
                      }`}
                    >
                      Entrega
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTipoPedido('retirada');
                        setErroPassoEntrega(null);
                      }}
                      className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                        tipoPedido === 'retirada'
                          ? isDarkMode
                            ? 'bg-stone-950 text-white shadow-xs'
                            : 'bg-white text-stone-900 shadow-xs'
                          : isDarkMode
                          ? 'text-stone-400'
                          : 'text-stone-500'
                      }`}
                    >
                      Retirar na loja
                    </button>
                    {(configDelivery?.permitirConsumoLocalCardapio || mesaQrNumero) && (
                      <button
                        type="button"
                        onClick={() => {
                          setTipoPedido('mesa');
                          setErroPassoEntrega(null);
                        }}
                        className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                          tipoPedido === 'mesa'
                            ? isDarkMode
                              ? 'bg-stone-950 text-white shadow-xs'
                              : 'bg-white text-stone-900 shadow-xs'
                            : isDarkMode
                            ? 'text-stone-400'
                            : 'text-stone-500'
                        }`}
                      >
                        Na mesa
                      </button>
                    )}
                  </div>

                  {/* Identificação limpa sem caixa pesada */}
                  <div className="space-y-2.5">
                    <div className={`text-[11px] font-extrabold uppercase tracking-wider ${textSub}`}>
                      {tipoPedido === 'retirada'
                        ? 'Quem vai retirar'
                        : tipoPedido === 'mesa'
                        ? 'Identificação na mesa'
                        : 'Quem vai receber'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={nomeCliente}
                        onChange={(e) => {
                          setNomeCliente(e.target.value);
                          if (erroPassoEntrega) setErroPassoEntrega(null);
                        }}
                        placeholder="Seu nome *"
                        className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={telefoneCliente}
                        onChange={(e) => {
                          setTelefoneCliente(mascaraTelefone(e.target.value));
                          if (erroPassoEntrega) setErroPassoEntrega(null);
                        }}
                        placeholder="WhatsApp (DD) 99999-9999 *"
                        maxLength={15}
                        className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                      />
                    </div>
                  </div>

                  {tipoPedido === 'mesa' && (
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        isDarkMode ? 'border-stone-800 bg-stone-900/50' : 'border-stone-200 bg-stone-50/70'
                      }`}
                    >
                      <span className={`font-semibold text-sm ${textTitle}`}>Número da mesa</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={mesaNumeroInput}
                        onChange={(e) => setMesaNumeroInput?.(e.target.value.replace(/\D/g, '').slice(0, 3))}
                        placeholder="05"
                        className={`w-20 px-3 py-2 rounded-xl text-sm font-bold text-center focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                      />
                    </div>
                  )}

                  {tipoPedido === 'retirada' && (
                    <div
                      className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                        isDarkMode ? 'border-stone-800 bg-stone-900/50' : 'border-stone-200 bg-stone-50/60'
                      }`}
                    >
                      <Store className="w-5 h-5 text-[#D9231B] shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-0.5">
                        <div className={`font-bold text-sm ${textTitle}`}>
                          Retirar em {loja?.nome || 'Balcão da loja'}
                        </div>
                        <div className={`text-xs leading-relaxed ${textSub}`}>{enderecoLojaTexto}</div>
                      </div>
                    </div>
                  )}

                  {tipoPedido === 'delivery' && (
                    <div className="space-y-3 pt-1">
                      {/* LISTA DE ENDEREÇOS SALVOS EM LINHAS RADIO (ESTILO FOODCUSTOMIZER / IFOOD) */}
                      {enderecosSalvos.length > 0 && modoFormEndereco === 'lista' && (
                        <div className="space-y-2">
                          <div className={`text-[11px] font-extrabold uppercase tracking-wider ${textSub}`}>
                            Endereço de entrega
                          </div>

                          <div className="space-y-2">
                            {enderecosSalvos.map((item) => {
                              const selecionado = item.id === enderecoSalvoAtivoId;
                              const bairroItem = temTaxasPorBairro
                                ? listaBairros.find((b) => b.id === item.bairroSelecionadoId)
                                : undefined;
                              const nomeBairroCard =
                                bairroItem?.nome || bairroItem?.bairro || item.endereco.bairro || '';
                              return (
                                <div
                                  key={item.id}
                                  onClick={() => selecionarEnderecoSalvo(item)}
                                  className={`p-3.5 rounded-xl border transition cursor-pointer flex items-start justify-between gap-3 ${
                                    selecionado
                                      ? isDarkMode
                                        ? 'border-[#D9231B] bg-[#D9231B]/10'
                                        : 'border-[#D9231B] bg-red-50/25'
                                      : isDarkMode
                                      ? 'border-stone-800 bg-stone-900/40 hover:border-stone-700'
                                      : 'border-stone-200 bg-white hover:border-stone-300'
                                  }`}
                                >
                                  <div className="flex items-start gap-3 min-w-0">
                                    <span
                                      className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                        selecionado ? 'border-[#D9231B]' : 'border-stone-300'
                                      }`}
                                    >
                                      {selecionado && <span className="w-2 h-2 rounded-full bg-[#D9231B]" />}
                                    </span>
                                    <div className="min-w-0">
                                      <div className={`font-bold text-sm leading-tight ${textTitle}`}>
                                        {item.apelido}
                                      </div>
                                      <div className={`text-xs mt-0.5 leading-snug break-words ${textTitle}`}>
                                        {item.endereco.logradouro}, {item.endereco.numero}
                                      </div>
                                      {[nomeBairroCard, item.endereco.complemento, item.endereco.referencia].some(
                                        Boolean
                                      ) && (
                                        <div className={`text-xs mt-0.5 ${textSub}`}>
                                          {[nomeBairroCard, item.endereco.complemento, item.endereco.referencia]
                                            .filter(Boolean)
                                            .join(' · ')}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    className="flex items-center gap-1 shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => iniciarEdicaoEnderecoSalvo(item)}
                                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                                        isDarkMode
                                          ? 'text-stone-400 hover:text-white hover:bg-stone-800'
                                          : 'text-stone-400 hover:text-stone-800 hover:bg-stone-100'
                                      }`}
                                      title="Editar endereço"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => excluirEnderecoSalvo(item.id)}
                                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                                        isDarkMode
                                          ? 'text-stone-500 hover:text-red-400 hover:bg-stone-800'
                                          : 'text-stone-400 hover:text-red-600 hover:bg-red-50'
                                      }`}
                                      title="Remover endereço"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={iniciarNovoEnderecoCheckout}
                            className={`w-full py-3 px-3.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer transition ${
                              isDarkMode
                                ? 'border-stone-800 text-stone-200 hover:bg-stone-800/60'
                                : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              <Plus className="w-4 h-4 text-[#D9231B]" />
                              <span>Adicionar novo endereço</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-stone-400" />
                          </button>
                        </div>
                      )}

                      {/* FORMULÁRIO LIMPO DE ENDEREÇO (SEM CAIXAS PESADAS) */}
                      {(modoFormEndereco !== 'lista' || enderecosSalvos.length === 0) && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${textSub}`}>
                              {modoFormEndereco === 'editar'
                                ? 'Editar endereço'
                                : enderecosSalvos.length > 0
                                ? 'Novo endereço'
                                : 'Endereço de entrega'}
                            </span>
                            {enderecosSalvos.length > 0 && (
                              <button
                                type="button"
                                onClick={cancelarFormEnderecoCheckout}
                                className="text-xs font-semibold text-[#D9231B] hover:underline cursor-pointer"
                              >
                                Voltar aos salvos
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {(['Casa', 'Trabalho', 'Outro'] as const).map((ap) => (
                              <button
                                key={ap}
                                type="button"
                                onClick={() => setApelidoEnderecoForm(ap)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition ${
                                  apelidoEnderecoForm === ap
                                    ? 'border-[#D9231B] text-[#D9231B] bg-red-50/40 font-bold'
                                    : isDarkMode
                                    ? 'border-stone-700 text-stone-400'
                                    : 'border-stone-200 text-stone-600'
                                }`}
                              >
                                {ap}
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-[1fr_92px] gap-2">
                            <input
                              type="text"
                              value={endereco.logradouro}
                              onChange={(e) => {
                                setEndereco((prev) => ({ ...prev, logradouro: e.target.value }));
                                if (erroPassoEntrega) setErroPassoEntrega(null);
                              }}
                              placeholder="Rua / Avenida *"
                              className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                            />
                            <input
                              type="text"
                              value={endereco.numero}
                              onChange={(e) => {
                                setEndereco((prev) => ({ ...prev, numero: e.target.value }));
                                if (erroPassoEntrega) setErroPassoEntrega(null);
                              }}
                              placeholder="Nº *"
                              className={`w-full px-3 py-2.5 rounded-xl text-sm text-center focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              {temTaxasPorBairro ? (
                                <>
                                  <select
                                    value={bairroSelecionadoId}
                                    onChange={(e) => {
                                      onAlterarBairro(e.target.value);
                                      if (erroPassoEntrega) setErroPassoEntrega(null);
                                    }}
                                    className={`w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                                  >
                                    <option value="">Selecione seu bairro...</option>
                                    {listaBairros.map((b) => (
                                      <option key={b.id} value={b.id}>
                                        {b.nome || b.bairro} ({formatBRL(Number(b.taxa ?? b.valor ?? 0))})
                                      </option>
                                    ))}
                                  </select>
                                  {((listaBairros.find((b) => b.id === bairroSelecionadoId)?.nome ||
                                    listaBairros.find((b) => b.id === bairroSelecionadoId)?.bairro ||
                                    '').toLowerCase().includes('outro')) && (
                                    <input
                                      type="text"
                                      value={endereco.bairro}
                                      onChange={(e) => setEndereco((prev) => ({ ...prev, bairro: e.target.value }))}
                                      placeholder="Qual o nome do bairro?"
                                      className={`mt-2 w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                                    />
                                  )}
                                </>
                              ) : (
                                <input
                                  type="text"
                                  value={endereco.bairro}
                                  onChange={(e) => {
                                    setEndereco((prev) => ({ ...prev, bairro: e.target.value }));
                                    if (erroPassoEntrega) setErroPassoEntrega(null);
                                  }}
                                  placeholder="Bairro *"
                                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                                />
                              )}
                            </div>

                            <input
                              type="text"
                              value={endereco.complemento}
                              onChange={(e) => setEndereco((prev) => ({ ...prev, complemento: e.target.value }))}
                              placeholder="Complemento (apto, casa...)"
                              className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                            />
                          </div>

                          <input
                            type="text"
                            value={endereco.referencia}
                            onChange={(e) => setEndereco((prev) => ({ ...prev, referencia: e.target.value }))}
                            placeholder="Ponto de referência (opcional)"
                            className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                          />

                          {/* Linha limpa de GPS */}
                          <div
                            className={`px-3.5 py-2.5 rounded-xl border space-y-2 ${
                              isDarkMode ? 'border-stone-800 bg-stone-900/40' : 'border-stone-200 bg-stone-50/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-xs font-medium flex items-center gap-2 min-w-0 ${textTitle}`}>
                                <MapPin className="w-4 h-4 text-[#D9231B] shrink-0" />
                                <span className="truncate">
                                  {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number'
                                    ? 'Localização no mapa anexada'
                                    : 'Localização no mapa (opcional)'}
                                </span>
                              </span>
                              {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' ? (
                                <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
                                  <button
                                    type="button"
                                    onClick={onCapturarGps}
                                    disabled={capturandoGps}
                                    className="text-[#D9231B] hover:underline cursor-pointer"
                                  >
                                    {capturandoGps ? '...' : 'Atualizar'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEndereco((prev) => ({
                                        ...prev,
                                        latitude: undefined,
                                        longitude: undefined,
                                        precisao: undefined,
                                      }))
                                    }
                                    className={`hover:underline cursor-pointer ${textSub}`}
                                  >
                                    Remover
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={onCapturarGps}
                                  disabled={capturandoGps}
                                  className="text-xs font-bold text-[#D9231B] hover:underline cursor-pointer shrink-0"
                                >
                                  {capturandoGps ? 'Obtendo...' : 'Usar meu GPS'}
                                </button>
                              )}
                            </div>
                            {erroGps && <p className="text-xs text-red-500 m-0">{erroGps}</p>}
                            {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' && (
                              <div className="rounded-xl overflow-hidden border border-stone-200">
                                <MapaPinVisual
                                  latitude={endereco.latitude}
                                  longitude={endereco.longitude}
                                  alturaClass="h-28"
                                />
                              </div>
                            )}
                          </div>

                          {enderecosSalvos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                salvarFormularioEnderecoAtual();
                              }}
                              className={`w-full py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                                isDarkMode
                                  ? 'border-stone-700 bg-stone-800 text-white hover:bg-stone-700'
                                  : 'border-stone-900 bg-stone-900 text-white hover:bg-stone-800'
                              }`}
                            >
                              Salvar endereço
                            </button>
                          )}
                        </div>
                      )}

                      {infoTaxaKm && (
                        <div
                          className={`px-3.5 py-2 rounded-xl border text-xs font-medium ${
                            infoTaxaKm.dentroDoRaio
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}
                        >
                          {infoTaxaKm.dentroDoRaio
                            ? `Distância: ${infoTaxaKm.distanciaKm.toFixed(1)} km · Frete: ${formatBRL(infoTaxaKm.taxa || 0)}`
                            : `Fora do raio de entrega (${infoTaxaKm.distanciaKm.toFixed(1)} km).`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* PASSO 3: REVISÃO LIMPA ESTILO IFOOD / ANOTA AÍ (LINHAS DIVIDIDAS + LISTA DE PAGAMENTO RADIO) */}
                  {/* Pill Entrega vs Retirada */}
                  <div
                    className={`grid p-1 rounded-full ${
                      configDelivery?.permitirConsumoLocalCardapio || mesaQrNumero ? 'grid-cols-3' : 'grid-cols-2'
                    } ${isDarkMode ? 'bg-stone-800' : 'bg-stone-100'}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTipoPedido('delivery');
                        if (!endereco.logradouro.trim()) setPassoSacola('entrega');
                      }}
                      className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                        tipoPedido === 'delivery'
                          ? isDarkMode
                            ? 'bg-stone-950 text-white shadow-xs'
                            : 'bg-white text-stone-900 shadow-xs'
                          : isDarkMode
                          ? 'text-stone-400'
                          : 'text-stone-500'
                      }`}
                    >
                      Entrega
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoPedido('retirada')}
                      className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                        tipoPedido === 'retirada'
                          ? isDarkMode
                            ? 'bg-stone-950 text-white shadow-xs'
                            : 'bg-white text-stone-900 shadow-xs'
                          : isDarkMode
                          ? 'text-stone-400'
                          : 'text-stone-500'
                      }`}
                    >
                      Retirar na loja
                    </button>
                    {(configDelivery?.permitirConsumoLocalCardapio || mesaQrNumero) && (
                      <button
                        type="button"
                        onClick={() => setTipoPedido('mesa')}
                        className={`py-2 px-3 rounded-full text-xs font-bold transition cursor-pointer ${
                          tipoPedido === 'mesa'
                            ? isDarkMode
                              ? 'bg-stone-950 text-white shadow-xs'
                              : 'bg-white text-stone-900 shadow-xs'
                            : isDarkMode
                            ? 'text-stone-400'
                            : 'text-stone-500'
                        }`}
                      >
                        Na mesa
                      </button>
                    )}
                  </div>

                  {/* Linhas limpas de resumo (Endereço & Sacola) */}
                  <div
                    className={`rounded-2xl border divide-y ${
                      isDarkMode ? 'border-stone-800 divide-stone-800' : 'border-stone-200 divide-stone-100'
                    }`}
                  >
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {tipoPedido === 'delivery' ? (
                          <MapPin className="w-4 h-4 text-[#D9231B] shrink-0 mt-0.5" />
                        ) : tipoPedido === 'mesa' ? (
                          <UtensilsCrossed className="w-4 h-4 text-[#D9231B] shrink-0 mt-0.5" />
                        ) : (
                          <Store className="w-4 h-4 text-[#D9231B] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className={`text-sm font-bold leading-snug break-words ${textTitle}`}>
                            {tipoPedido === 'delivery'
                              ? `${endereco.logradouro}, ${endereco.numero}`
                              : tipoPedido === 'mesa'
                              ? `Consumo no local · Mesa ${mesaNumeroInput || ''}`
                              : `Retirar em ${loja?.nome || 'Balcão da loja'}`}
                          </div>
                          <div className={`text-xs mt-0.5 leading-snug break-words ${textSub}`}>
                            {tipoPedido === 'delivery'
                              ? [
                                  temTaxasPorBairro
                                    ? listaBairros.find((b) => b.id === bairroSelecionadoId)?.nome ||
                                      listaBairros.find((b) => b.id === bairroSelecionadoId)?.bairro
                                    : endereco.bairro,
                                  nomeCliente,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')
                              : tipoPedido === 'mesa'
                              ? [nomeCliente, telefoneCliente].filter(Boolean).join(' · ')
                              : enderecoLojaTexto}
                          </div>
                          {tipoPedido === 'retirada' && (nomeCliente || telefoneCliente) && (
                            <div className={`text-[11px] mt-0.5 truncate ${textSub}`}>
                              Retirada por: {[nomeCliente, telefoneCliente].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPassoSacola('entrega')}
                        className="text-xs font-bold text-[#D9231B] hover:underline shrink-0 cursor-pointer"
                      >
                        {tipoPedido === 'delivery' ? 'Trocar' : 'Alterar'}
                      </button>
                    </div>

                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setMostrarPreviaItensFinal((v) => !v)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4 text-[#D9231B] shrink-0" />
                          <div className="min-w-0">
                            <div className={`text-sm font-bold ${textTitle}`}>
                              {totalItensQtd} {totalItensQtd === 1 ? 'item' : 'itens'} · {formatBRL(subtotalCarrinho)}
                            </div>
                            {!mostrarPreviaItensFinal && (
                              <div className={`text-xs truncate ${textSub}`}>
                                {itensCarrinho.map(({ item, qtd }) => `${qtd}x ${item.nome}`).join(', ')}
                              </div>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassoSacola('sacola')}
                          className="text-xs font-bold text-[#D9231B] hover:underline shrink-0 cursor-pointer"
                        >
                          Editar
                        </button>
                      </div>
                      {mostrarPreviaItensFinal && (
                        <div className="pl-7 space-y-1 text-xs">
                          {itensCarrinho.map(({ item, qtd }) => (
                            <div key={obterChaveItemCarrinho(item)} className="flex items-center justify-between gap-2">
                              <span className={`truncate ${textTitle}`}>
                                {qtd}x {item.nome}
                              </span>
                              <span className={`font-semibold shrink-0 ${textSub}`}>
                                {formatBRL((Number(item.preco_venda) || 0) * qtd)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Pagamento em linhas Radio limpas (igual ao seletor do montador) */}
                  <div className="space-y-2">
                    <div className={`text-[11px] font-extrabold uppercase tracking-wider ${textSub}`}>
                      Forma de pagamento
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {configDelivery.aceitaPix !== false && (
                        <button
                          type="button"
                          onClick={() => setFormaPagamento('pix')}
                          className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                            formaPagamento === 'pix'
                              ? isDarkMode
                                ? 'border-[#D9231B] bg-[#D9231B]/10'
                                : 'border-[#D9231B] bg-red-50/25'
                              : isDarkMode
                              ? 'border-stone-800 bg-stone-900/40'
                              : 'border-stone-200 bg-white'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              formaPagamento === 'pix' ? 'border-[#D9231B]' : 'border-stone-300'
                            }`}
                          >
                            {formaPagamento === 'pix' && <span className="w-2 h-2 rounded-full bg-[#D9231B]" />}
                          </span>
                          <PixIcon className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span className={`text-sm font-semibold ${textTitle}`}>PIX</span>
                        </button>
                      )}

                      {configDelivery.aceitaDinheiro !== false && (
                        <button
                          type="button"
                          onClick={() => setFormaPagamento('dinheiro')}
                          className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                            formaPagamento === 'dinheiro'
                              ? isDarkMode
                                ? 'border-[#D9231B] bg-[#D9231B]/10'
                                : 'border-[#D9231B] bg-red-50/25'
                              : isDarkMode
                              ? 'border-stone-800 bg-stone-900/40'
                              : 'border-stone-200 bg-white'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              formaPagamento === 'dinheiro' ? 'border-[#D9231B]' : 'border-stone-300'
                            }`}
                          >
                            {formaPagamento === 'dinheiro' && <span className="w-2 h-2 rounded-full bg-[#D9231B]" />}
                          </span>
                          <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className={`text-sm font-semibold ${textTitle}`}>Dinheiro</span>
                        </button>
                      )}

                      {configDelivery.aceitaCartaoEntrega !== false && (
                        <>
                          <button
                            type="button"
                            onClick={() => setFormaPagamento('cartao_debito')}
                            className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                              formaPagamento === 'cartao_debito'
                                ? isDarkMode
                                  ? 'border-[#D9231B] bg-[#D9231B]/10'
                                  : 'border-[#D9231B] bg-red-50/25'
                                : isDarkMode
                                ? 'border-stone-800 bg-stone-900/40'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                formaPagamento === 'cartao_debito' ? 'border-[#D9231B]' : 'border-stone-300'
                              }`}
                            >
                              {formaPagamento === 'cartao_debito' && (
                                <span className="w-2 h-2 rounded-full bg-[#D9231B]" />
                              )}
                            </span>
                            <CreditCard className="w-4 h-4 text-stone-500 shrink-0" />
                            <span className={`text-sm font-semibold ${textTitle}`}>Débito</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setFormaPagamento('cartao_credito')}
                            className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                              formaPagamento === 'cartao_credito'
                                ? isDarkMode
                                  ? 'border-[#D9231B] bg-[#D9231B]/10'
                                  : 'border-[#D9231B] bg-red-50/25'
                                : isDarkMode
                                ? 'border-stone-800 bg-stone-900/40'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                formaPagamento === 'cartao_credito' ? 'border-[#D9231B]' : 'border-stone-300'
                              }`}
                            >
                              {formaPagamento === 'cartao_credito' && (
                                <span className="w-2 h-2 rounded-full bg-[#D9231B]" />
                              )}
                            </span>
                            <CreditCard className="w-4 h-4 text-stone-500 shrink-0" />
                            <span className={`text-sm font-semibold ${textTitle}`}>Crédito</span>
                          </button>
                        </>
                      )}
                    </div>

                    {formaPagamento === 'dinheiro' && (
                      <input
                        type="number"
                        value={trocoPara}
                        onChange={(e) => setTrocoPara(e.target.value)}
                        placeholder="Precisa de troco para quanto? (ex: 50)"
                        className={`w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                      />
                    )}

                    {formaPagamento === 'pix' && pixOnlineDelivery.ativo ? (
                      <div
                        className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 text-xs ${
                          isDarkMode ? 'border-stone-800 bg-stone-900/50' : 'border-stone-200 bg-stone-50'
                        }`}
                      >
                        <PixIcon className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span className={textSub}>
                          QR Code PIX ({pixOnlineDelivery.provedorNome}) gerado após confirmar.
                        </span>
                      </div>
                    ) : formaPagamento === 'pix' && configDelivery.chavePix ? (
                      <div
                        className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          isDarkMode ? 'border-stone-800 bg-stone-900/50' : 'border-stone-200 bg-stone-50'
                        }`}
                      >
                        <span className={`font-mono truncate ${textTitle}`}>PIX: {configDelivery.chavePix}</span>
                        <button
                          type="button"
                          onClick={() => onCopiarPix(configDelivery.chavePix || '')}
                          className="text-xs font-bold text-[#D9231B] hover:underline cursor-pointer shrink-0"
                        >
                          {pixCopiado ? 'Copiado!' : 'Copiar chave'}
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {/* Extras enxutos: Cupom, Cashback, Agendamento e Observação */}
                  {(configDelivery?.cuponsDesconto || []).some((c) => c.ativo) && (
                    <div
                      className={`rounded-xl border ${
                        isDarkMode ? 'border-stone-800 bg-stone-900/40' : 'border-stone-200 bg-white'
                      }`}
                    >
                      {cupomAplicado ? (
                        <div className="flex items-center justify-between gap-2 text-xs px-3.5 py-2.5">
                          <span className="font-bold text-emerald-600 inline-flex items-center gap-1.5 min-w-0">
                            <Tag className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              Cupom {cupomAplicado.codigo}{' '}
                              {cupomFreteGratis ? '(Frete grátis)' : `(-${formatBRL(descontoCupomValor)})`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={onRemoverCupom}
                            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer shrink-0"
                          >
                            Remover
                          </button>
                        </div>
                      ) : !mostrarCampoCupom ? (
                        <button
                          type="button"
                          onClick={() => setMostrarCampoCupom(true)}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Tag className="w-4 h-4 text-[#D9231B]" />
                            <span>Tem cupom de desconto? Clique para aplicar</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-stone-400" />
                        </button>
                      ) : (
                        <div className="p-3 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={cupomInput}
                              onChange={(e) => setCupomInput?.(e.target.value.toUpperCase())}
                              placeholder="Código do cupom"
                              className={`flex-1 min-w-0 px-3 py-2 rounded-xl text-sm font-mono uppercase ${bgInput}`}
                            />
                            <button
                              type="button"
                              onClick={onAplicarCupom}
                              className="px-4 py-2 rounded-xl bg-[#D9231B] text-white text-xs font-bold cursor-pointer shrink-0"
                            >
                              Aplicar
                            </button>
                          </div>
                          {erroCupom && <p className="text-xs text-rose-600 m-0">{erroCupom}</p>}
                        </div>
                      )}
                    </div>
                  )}

                  {resumoCashback?.ativo && resumoCashback.maximoUsavel > 0 && (
                    <label
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold ${
                        isDarkMode ? 'border-stone-800 bg-stone-900/40' : 'border-stone-200 bg-stone-50/60'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-emerald-600" />
                        <span>Usar saldo de cashback ({formatBRL(resumoCashback.maximoUsavel)})</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={usarCashback}
                        onChange={(e) => setUsarCashback?.(e.target.checked)}
                        className="accent-[#D9231B] w-4 h-4"
                      />
                    </label>
                  )}

                  {configDelivery?.permitirAgendamentoPedido && (
                    <div className="space-y-2">
                      <div
                        className={`grid grid-cols-2 p-1 rounded-full ${
                          isDarkMode ? 'bg-stone-800' : 'bg-stone-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setModoAgendamento?.('agora')}
                          className={`py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                            modoAgendamento === 'agora'
                              ? isDarkMode
                                ? 'bg-stone-950 text-white'
                                : 'bg-white text-stone-900 shadow-xs'
                              : textSub
                          }`}
                        >
                          Pedir para agora
                        </button>
                        <button
                          type="button"
                          onClick={() => setModoAgendamento?.('agendar')}
                          className={`py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                            modoAgendamento === 'agendar'
                              ? isDarkMode
                                ? 'bg-stone-950 text-white'
                                : 'bg-white text-stone-900 shadow-xs'
                              : textSub
                          }`}
                        >
                          Agendar horário
                        </button>
                      </div>
                      {modoAgendamento === 'agendar' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={dataAgendamento}
                            onChange={(e) => setDataAgendamento?.(e.target.value)}
                            className={`w-full min-w-0 px-3 py-2 rounded-xl text-sm ${bgInput}`}
                          />
                          <input
                            type="time"
                            value={horaAgendamento}
                            onChange={(e) => setHoraAgendamento?.(e.target.value)}
                            className={`w-full min-w-0 px-3 py-2 rounded-xl text-sm font-mono ${bgInput}`}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="food-obs-pedido-final"
                        className={`text-[11px] font-extrabold uppercase tracking-wider ${textSub}`}
                      >
                        Observação do pedido (opcional)
                      </label>
                      <button
                        type="button"
                        onClick={onAbrirPrivacidadeLgpd}
                        className={`text-[11px] hover:underline cursor-pointer ${textSub}`}
                      >
                        Privacidade / LGPD
                      </button>
                    </div>
                    <textarea
                      id="food-obs-pedido-final"
                      rows={2}
                      value={observacaoGeral}
                      onChange={(e) => setObservacaoGeral(e.target.value)}
                      placeholder={
                        tipoPedido === 'retirada'
                          ? 'Ex: chego em 15 min, separar talheres, sem cebola...'
                          : tipoPedido === 'mesa'
                          ? 'Ex: sem cebola, ponto da carne, trazer ketchup...'
                          : 'Ex: tocar campainha, portão azul, sem cebola...'
                      }
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm resize-none focus:outline-none focus:border-[#D9231B] ${bgInput}`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé Minimalista com Botão Pill Vermelho (igual ao montador de produto) */}
            {itensCarrinho.length > 0 && (
              <div
                className={`shrink-0 border-t px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-2.5 ${
                  isDarkMode ? 'bg-[#1A1A22] border-stone-800' : 'bg-white border-stone-100'
                }`}
              >
                {passoSacola === 'sacola' ? (
                  <button
                    type="button"
                    onClick={() => setPassoSacola('entrega')}
                    className="w-full py-3.5 px-5 rounded-full bg-[#D9231B] hover:bg-[#B91C1C] text-white font-bold text-sm shadow-sm transition flex items-center justify-between cursor-pointer"
                  >
                    <span>Continuar</span>
                    <span className="font-extrabold tabular-nums">{formatBRL(subtotalCarrinho)}</span>
                  </button>
                ) : passoSacola === 'entrega' ? (
                  <button
                    type="button"
                    onClick={avancarDaEntregaParaPagamento}
                    className="w-full py-3.5 px-5 rounded-full bg-[#D9231B] hover:bg-[#B91C1C] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Ir para o pagamento</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <div className="space-y-1 text-xs">
                      <div className={`flex items-center justify-between ${textSub}`}>
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatBRL(subtotalCarrinho)}</span>
                      </div>
                      <div className={`flex items-center justify-between ${textSub}`}>
                        <span>Taxa de entrega</span>
                        <span className="tabular-nums font-medium">
                          {tipoPedido === 'retirada' || tipoPedido === 'mesa' || cupomFreteGratis
                            ? 'Grátis'
                            : infoTaxaKm?.dentroDoRaio && infoTaxaKm.taxa !== null
                            ? taxaEntregaCalculada <= 0
                              ? 'Grátis'
                              : formatBRL(taxaEntregaCalculada)
                            : temTaxasPorBairro && !bairroSelecionadoId
                            ? 'A definir'
                            : taxaEntregaCalculada <= 0
                            ? 'Grátis'
                            : formatBRL(taxaEntregaCalculada)}
                        </span>
                      </div>
                      {descontoCupomValor +
                        (resumoCompreGanhe?.descontoProgressivo || 0) +
                        (resumoCashback?.cashbackUsado || 0) >
                        0 && (
                        <div className="flex items-center justify-between text-emerald-600 font-semibold">
                          <span>Descontos</span>
                          <span className="tabular-nums">
                            -
                            {formatBRL(
                              descontoCupomValor +
                                (resumoCompreGanhe?.descontoProgressivo || 0) +
                                (resumoCashback?.cashbackUsado || 0)
                            )}
                          </span>
                        </div>
                      )}
                      <div className={`flex items-center justify-between text-sm font-extrabold pt-1 ${textTitle}`}>
                        <span>Total</span>
                        <span className="tabular-nums">{formatBRL(valorTotalFinal)}</span>
                      </div>
                    </div>

                    {(() => {
                      const podeEnviarAgora =
                        statusLoja.aberta ||
                        Boolean(configDelivery?.permitirAgendamentoPedido && modoAgendamento === 'agendar');
                      return (
                        <button
                          type="button"
                          disabled={!podeEnviarAgora || enviandoPedido}
                          onClick={onFinalizarPedido}
                          className={`w-full py-3.5 px-5 font-bold text-sm rounded-full shadow-sm transition flex items-center justify-between ${
                            !podeEnviarAgora || enviandoPedido
                              ? 'bg-stone-300 text-stone-500 cursor-not-allowed'
                              : 'bg-[#D9231B] hover:bg-[#B91C1C] text-white cursor-pointer'
                          }`}
                        >
                          <span>
                            {!statusLoja.aberta && !podeEnviarAgora
                              ? configDelivery?.permitirAgendamentoPedido
                                ? 'Selecione agendar horário acima'
                                : `Loja fechada (${statusLoja.horarioFormatado})`
                              : enviandoPedido
                              ? 'Enviando pedido...'
                              : !statusLoja.aberta && modoAgendamento === 'agendar'
                              ? 'Agendar pedido'
                              : tipoPedido === 'retirada'
                              ? 'Fazer pedido para retirar'
                              : tipoPedido === 'mesa'
                              ? `Enviar pedido · Mesa ${mesaNumeroInput || ''}`
                              : 'Fazer pedido'}
                          </span>
                          <span className="font-extrabold tabular-nums">{formatBRL(valorTotalFinal)}</span>
                        </button>
                      );
                    })()}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. TELA DE ACOMPANHAMENTO AO VIVO (Tela cheia no celular, limpa e modo claro) */}
      {etapa === 'rastreio' && pedidoRastreioAtual && (() => {
        const ehRetirada = pedidoRastreioAtual.tipo_pedido === 'retirada';
        const ehMesa = pedidoRastreioAtual.tipo_pedido === 'mesa';
        const st = pedidoRastreioAtual.status;
        const step2 = ['em_separacao', 'pronto', 'saiu_para_entrega', 'entregue'].includes(st);
        const step3 = ehRetirada || ehMesa
          ? ['pronto', 'saiu_para_entrega', 'entregue'].includes(st)
          : ['saiu_para_entrega', 'entregue'].includes(st);
        const step4 = st === 'entregue';
        const progressoPct = step4 ? 100 : step3 ? 66 : step2 ? 33 : 0;

        const metaStatus =
          st === 'cancelado'
            ? {
                titulo: 'Pedido cancelado',
                sub: pedidoRastreioAtual.motivoCancelamento || 'Cancelado pelo estabelecimento.',
                corPill: isDarkMode ? 'bg-red-950/60 text-red-300 border-red-800/60' : 'bg-red-50 text-red-700 border-red-200',
                corDot: 'bg-red-500',
              }
            : st === 'entregue'
            ? {
                titulo: ehRetirada ? 'Pedido retirado!' : 'Pedido entregue!',
                sub: 'Obrigado pela preferência. Bom apetite!',
                corPill: isDarkMode ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
                corDot: 'bg-emerald-500',
              }
            : st === 'saiu_para_entrega'
            ? {
                titulo: 'Saiu para entrega!',
                sub: 'O entregador está a caminho do seu endereço.',
                corPill: isDarkMode ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
                corDot: 'bg-emerald-500',
              }
            : st === 'pronto'
            ? {
                titulo: ehRetirada ? 'Pronto para retirada!' : 'Pedido pronto!',
                sub: ehRetirada
                  ? 'Pode retirar no balcão apresentando o PIN.'
                  : 'Embalado e aguardando saída do entregador.',
                corPill: isDarkMode ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
                corDot: 'bg-emerald-500',
              }
            : st === 'em_separacao'
            ? {
                titulo: 'Em preparação',
                sub:
                  substantivoLoja === 'hamburgueria'
                    ? 'Seu lanche já está na chapa.'
                    : substantivoLoja === 'pizzaria'
                    ? 'Sua pizza já está sendo preparada.'
                    : 'A loja já está preparando seu pedido.',
                corPill: isDarkMode ? 'bg-amber-950/60 text-amber-300 border-amber-800/60' : 'bg-amber-50 text-amber-800 border-amber-200',
                corDot: 'bg-amber-500',
              }
            : {
                titulo: 'Pedido recebido!',
                sub: 'A loja já foi notificada e está confirmando.',
                corPill: isDarkMode ? 'bg-red-950/60 text-red-300 border-red-800/60' : 'bg-red-50 text-red-700 border-red-200',
                corDot: 'bg-red-500',
              };

        const cardRastreio = isDarkMode
          ? 'bg-[#1D1D25] border border-stone-800'
          : 'bg-white border border-stone-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

        const passosHorizontais = [
          { label: 'Recebido', ativo: true, concluido: step2 || step3 || step4 },
          { label: 'Preparo', ativo: step2, concluido: step3 || step4 },
          { label: ehRetirada ? 'Pronto' : 'A caminho', ativo: step3, concluido: step4 },
          { label: ehRetirada ? 'Retirado' : 'Entregue', ativo: step4, concluido: step4 },
        ];

        const qtdTotalItensRastreio = (pedidoRastreioAtual.itens || []).reduce(
          (acc, i) => acc + Number(i.quantidade || 0),
          0
        );

        return (
          <div className="fixed inset-0 z-[100110] flex items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs">
            <div
              className={`h-full w-full rounded-none border-0 sm:h-auto sm:max-h-[92dvh] sm:max-w-md sm:rounded-3xl sm:border flex flex-col overflow-hidden ${
                isDarkMode
                  ? 'bg-[#14141A] border-stone-800 text-white'
                  : 'bg-[#F6F7F9] border-stone-200 text-stone-900'
              }`}
            >
              {/* Cabeçalho limpo fixo */}
              <div
                className={`shrink-0 pt-[max(0.6rem,env(safe-area-inset-top))] sm:pt-3 pb-2.5 px-3.5 border-b flex items-center justify-between gap-2 ${
                  isDarkMode ? 'bg-[#1A1A22] border-stone-800' : 'bg-white border-stone-200/80'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                      isDarkMode ? 'hover:bg-stone-800 text-stone-200' : 'hover:bg-stone-100 text-stone-700'
                    }`}
                    title="Voltar ao cardápio"
                    aria-label="Voltar ao cardápio"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="min-w-0">
                    <h2 className={`text-[15px] font-extrabold tracking-tight m-0 leading-tight truncate ${textTitle}`}>
                      Pedido #{formatarNumeroPedido(pedidoRastreioAtual.numeroPedido)}
                    </h2>
                    {ultimaAtualizacaoRastreio && (
                      <span className={`text-[10px] font-medium block leading-tight ${textSub}`}>
                        Atualizado às{' '}
                        {new Date(ultimaAtualizacaoRastreio).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onSincronizarPedidos}
                    disabled={sincronizandoPedidos}
                    className={`w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer disabled:opacity-60 transition ${
                      isDarkMode
                        ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                        : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                    title="Atualizar status"
                    aria-label="Atualizar status"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${sincronizandoPedidos ? 'animate-spin' : ''}`} />
                  </button>
                  {st !== 'entregue' && st !== 'cancelado' && (
                    <span
                      className={`border text-[10px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 ${metaStatus.corPill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${metaStatus.corDot}`} />
                      <span>Ao vivo</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Corpo compacto que cabe em uma tela no celular */}
              <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
                {/* 1. Resumo principal: Status + Tempo estimado lado a lado */}
                <div className={`rounded-2xl p-3.5 ${cardRastreio}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h3 className={`text-base font-extrabold tracking-tight leading-tight m-0 ${textTitle}`}>
                        {metaStatus.titulo}
                      </h3>
                      <p className={`text-xs leading-snug m-0 ${textSub}`}>{metaStatus.sub}</p>
                    </div>

                    {st !== 'cancelado' && st !== 'entregue' && (
                      <div
                        className={`shrink-0 text-right px-3 py-2 rounded-xl border ${
                          isDarkMode
                            ? 'bg-amber-500/10 border-amber-500/25'
                            : 'bg-amber-50 border-amber-200/80'
                        }`}
                      >
                        <span className={`text-[9.5px] font-bold uppercase tracking-wide block leading-none ${isDarkMode ? 'text-amber-300' : 'text-amber-800'}`}>
                          {ehRetirada ? 'Previsão' : 'Entrega'}
                        </span>
                        <span className={`text-sm font-black tabular-nums leading-tight block mt-0.5 ${isDarkMode ? 'text-amber-200' : 'text-stone-900'}`}>
                          {loja?.tempo_estimado_entrega ||
                            `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Stepper horizontal compacto */}
                  {st !== 'cancelado' && (
                    <div className="relative mt-4 pt-1">
                      <div
                        className={`absolute top-[14px] left-[12.5%] right-[12.5%] h-1 rounded-full ${
                          isDarkMode ? 'bg-stone-800' : 'bg-stone-200'
                        }`}
                      >
                        <div
                          className="h-full rounded-full bg-[#FF7A00] transition-all duration-500"
                          style={{ width: `${progressoPct}%` }}
                        />
                      </div>

                      <div className="relative grid grid-cols-4 gap-1">
                        {passosHorizontais.map((p, idx) => (
                          <div key={p.label} className="flex flex-col items-center text-center gap-1.5">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition ${
                                p.concluido
                                  ? 'bg-[#FF7A00] text-white shadow-xs'
                                  : p.ativo
                                  ? 'bg-[#FF7A00] text-white ring-4 ring-[#FF7A00]/20'
                                  : isDarkMode
                                  ? 'bg-stone-800 text-stone-500 border border-stone-700'
                                  : 'bg-white text-stone-400 border-2 border-stone-200'
                              }`}
                            >
                              {p.concluido ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : idx + 1}
                            </span>
                            <span
                              className={`text-[10px] leading-tight ${
                                p.ativo ? `font-extrabold ${textTitle}` : `font-medium ${textSub}`
                              }`}
                            >
                              {p.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Código PIN compacto (visível logo na primeira tela!) */}
                {st !== 'cancelado' && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 border ${
                      isDarkMode
                        ? 'bg-emerald-950/50 border-emerald-700/60'
                        : 'bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-extrabold leading-tight ${isDarkMode ? 'text-emerald-300' : 'text-emerald-900'}`}>
                          Código de entrega (PIN)
                        </div>
                        <div className={`text-[10.5px] leading-tight ${isDarkMode ? 'text-emerald-200/80' : 'text-emerald-800/80'}`}>
                          Informe só ao receber o pedido.
                        </div>
                      </div>
                    </div>
                    <span className={`font-mono font-black text-2xl tracking-[0.14em] shrink-0 ${isDarkMode ? 'text-white' : 'text-emerald-800'}`}>
                      {pedidoRastreioAtual.codigoEntregaPin}
                    </span>
                  </div>
                )}

                {/* 3. PIX Automático / Chave PIX (compacto) */}
                {pedidoRastreioAtual.formaPagamento === 'pix' && st !== 'cancelado' && (
                  pedidoRastreioAtual.pagamentoConfirmado ? (
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 border text-xs ${
                        isDarkMode
                          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                          : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <strong className="font-extrabold">PIX confirmado!</strong> Não precisa pagar na entrega.
                      </div>
                    </div>
                  ) : pixOnlineDelivery.ativo ? (
                    <div className={`rounded-2xl p-3 text-center space-y-2 ${cardRastreio}`}>
                      <div className="text-xs font-extrabold text-emerald-700 uppercase tracking-wide">
                        Pague via PIX Automático
                      </div>
                      {carregandoCobrancaDeliveryPix && !cobrancaDeliveryPix && (
                        <div className={`text-xs flex items-center justify-center gap-2 py-2 ${textSub}`}>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#FF7A00]" />
                          <span>Gerando QR Code PIX...</span>
                        </div>
                      )}
                      {qrSvgDeliveryUrl && cobrancaDeliveryPix && (
                        <div className="flex items-center gap-3 text-left">
                          <div className="p-1.5 bg-white border border-stone-200 rounded-xl shrink-0">
                            <img src={qrSvgDeliveryUrl} alt="QR Code PIX" className="w-24 h-24" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className={`text-base font-black font-mono ${textTitle}`}>
                              {formatBRL(cobrancaDeliveryPix.valor || pedidoRastreioAtual.valorTotal)}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => onCopiarPixCopiaCola(cobrancaDeliveryPix.qrCode)}
                                className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                {pixCopiaColaCopiado ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{pixCopiaColaCopiado ? 'Copiado!' : 'Copiar PIX'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={onVerificarPagamentoPix}
                                className={`px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer ${
                                  isDarkMode
                                    ? 'border-stone-700 bg-stone-800 text-white'
                                    : 'border-stone-300 bg-stone-50 text-stone-800'
                                }`}
                              >
                                Já paguei
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                      {erroCobrancaDeliveryPix && (
                        <p className="text-[11px] text-amber-600 m-0">{erroCobrancaDeliveryPix}</p>
                      )}
                    </div>
                  ) : configDelivery.chavePix ? (
                    <div className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 ${cardRastreio}`}>
                      <div className="min-w-0 text-left">
                        <span className="text-[10px] font-extrabold text-emerald-600 uppercase block leading-none">
                          Chave PIX da loja
                        </span>
                        <span className={`text-xs font-mono font-bold truncate block mt-0.5 ${textTitle}`}>
                          {configDelivery.chavePix}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCopiarPix(configDelivery.chavePix || '')}
                        className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        {pixCopiado ? 'Copiado!' : 'Copiar'}
                      </button>
                    </div>
                  ) : null
                )}

                {/* 4. Resumo enxuto dos itens */}
                <div className={`rounded-2xl p-3.5 space-y-2 ${cardRastreio}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-[11px] font-extrabold uppercase tracking-wider m-0 ${textSub}`}>
                      Itens do pedido ({qtdTotalItensRastreio})
                    </h3>
                    <span className={`text-[10.5px] font-semibold ${textSub}`}>
                      {ehRetirada ? 'Retirada' : ehMesa ? `Mesa ${pedidoRastreioAtual.mesaNumero || ''}` : 'Entrega'}
                    </span>
                  </div>
                  <div className={`divide-y ${isDarkMode ? 'divide-stone-800' : 'divide-stone-100'}`}>
                    {(pedidoRastreioAtual.itens || []).map((it, idx) => (
                      <div key={idx} className="py-1.5 first:pt-0 last:pb-0 flex justify-between text-xs gap-2">
                        <span className={`font-semibold min-w-0 ${textTitle}`}>
                          <span className="text-[#FF7A00] font-extrabold mr-1">{it.quantidade}x</span>
                          {it.nome}
                        </span>
                        <span className={`font-mono font-bold shrink-0 ${textTitle}`}>
                          {formatBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div
                    className={`border-t pt-2 flex justify-between items-center text-xs ${
                      isDarkMode ? 'border-stone-800' : 'border-stone-200/80'
                    }`}
                  >
                    <span className={`font-semibold ${textSub}`}>Total</span>
                    <span className={`font-mono font-black text-base ${textTitle}`}>
                      {formatBRL(pedidoRastreioAtual.valorTotal)}
                    </span>
                  </div>
                </div>

                {/* 5. Avaliação pós-entrega (1 a 5 estrelas) */}
                {st === 'entregue' && onEnviarAvaliacaoPedido && (() => {
                  const notaAvaliacaoSalva =
                    avaliacoesEnviadasLocal[pedidoRastreioAtual.id] ??
                    configDelivery?.avaliacoesDeliveryFood?.find(
                      (a) => a.pedidoId === pedidoRastreioAtual.id
                    )?.nota;
                  return (
                    <div className={`rounded-2xl p-3.5 space-y-2 ${cardRastreio}`}>
                      <h3 className={`text-xs font-extrabold uppercase tracking-wide m-0 text-center ${isDarkMode ? 'text-amber-400' : 'text-amber-700'}`}>
                        Avalie seu pedido
                      </h3>
                      {notaAvaliacaoSalva ? (
                        <div className="text-center text-xs text-emerald-600 font-bold py-1">
                          Obrigado pela sua avaliação ({notaAvaliacaoSalva} estrela(s))!
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setAvaliacaoNotaDraft(n)}
                                className="p-0.5 cursor-pointer"
                                aria-label={`${n} estrela(s)`}
                              >
                                <Star
                                  className={`w-7 h-7 ${
                                    n <= avaliacaoNotaDraft
                                      ? 'fill-amber-400 text-amber-400'
                                      : isDarkMode
                                      ? 'text-stone-600'
                                      : 'text-stone-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {['Comida excelente', 'Chegou quentinho', 'Entrega rápida', 'Bem embalado'].map(
                              (chip) => {
                                const ativo = avaliacaoComentarioDraft
                                  .toLowerCase()
                                  .includes(chip.toLowerCase());
                                return (
                                  <button
                                    key={chip}
                                    type="button"
                                    onClick={() =>
                                      setAvaliacaoComentarioDraft((prev) => {
                                        const cur = prev.trim();
                                        if (!cur) return chip;
                                        if (cur.toLowerCase().includes(chip.toLowerCase())) return cur;
                                        return `${cur}, ${chip}`;
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition ${
                                      ativo
                                        ? 'bg-amber-500 text-white border-amber-500'
                                        : isDarkMode
                                        ? 'bg-stone-800 text-stone-200 border-stone-700'
                                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                                    }`}
                                  >
                                    + {chip}
                                  </button>
                                );
                              }
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={avaliacaoComentarioDraft}
                            onChange={(e) => setAvaliacaoComentarioDraft(e.target.value)}
                            placeholder="Conte o que achou (opcional)..."
                            className={`w-full px-3 py-2 rounded-xl text-xs resize-none ${bgInput}`}
                          />
                          <button
                            type="button"
                            disabled={enviandoAvaliacao}
                            onClick={() =>
                              onEnviarAvaliacaoPedido(
                                pedidoRastreioAtual,
                                avaliacaoNotaDraft,
                                avaliacaoComentarioDraft
                              )
                            }
                            className="w-full py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer"
                          >
                            {enviandoAvaliacao ? 'Enviando...' : 'Enviar Avaliação'}
                          </button>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Rodapé fixo enxuto */}
              <div
                className={`shrink-0 border-t px-3.5 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-1.5 ${
                  isDarkMode ? 'bg-[#1A1A22] border-stone-800' : 'bg-white border-stone-200/80'
                }`}
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEnviarWhatsAppLoja(pedidoRastreioAtual)}
                    className="py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className={`py-2.5 px-3 rounded-full border font-bold text-xs flex items-center justify-center cursor-pointer transition ${
                      isDarkMode
                        ? 'border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700'
                        : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
                    }`}
                  >
                    Voltar ao cardápio
                  </button>
                </div>
                {st === 'pendente' && (
                  <button
                    type="button"
                    onClick={() => onAbrirCancelarPedido(pedidoRastreioAtual)}
                    className="w-full py-1 text-center text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    Cancelar pedido
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
