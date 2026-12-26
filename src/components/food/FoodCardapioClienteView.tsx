import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Heart,
  Home,
  KeyRound,
  MapPin,
  Menu,
  Minus,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Trash2,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  obterSlugCanonicoLoja,
  type ConfiguracaoDelivery,
  type ItemEstoque,
  type PedidoDelivery,
  type PromocaoBannerDelivery,
  type Supermercado,
  type TaxaBairro,
} from '../../types';
import { ehProdutoEstoqueIlimitado } from '../../utils/relatoriosFinanceiros';
import { ehUrlImagemExternaTerceiro } from '../../lib/imageCompressor';
import { mascaraTelefone } from '../../lib/mascaras';
import {
  calcularCombosDisponiveis,
  obterRestantePromocao,
} from '../../utils/promocoesBannerUtils';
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
  tipoPedido: 'delivery' | 'retirada';
  setTipoPedido: (tipo: 'delivery' | 'retirada') => void;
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
  const [perfilSalvoFeedback, setPerfilSalvoFeedback] = useState(false);
  const [tentativaFoto, setTentativaFoto] = useState<Record<string, number>>({});
  const [linkCompartilhadoFeedback, setLinkCompartilhadoFeedback] = useState(false);
  const [buscaAbertaTopo, setBuscaAbertaTopo] = useState(false);
  const catalogSectionRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const buscaInputRef = useRef<HTMLInputElement | null>(null);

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

  // Categorias com ícone emoji + Promoções se existir oferta ativa
  const temAlgumaPromo = heroOffers.length > 0 || promocoesCarrosselVigentes.length > 0;
  const categoriasComIcone = useMemo(() => {
    const list = categoriasDisponiveis.map((cat) => ({
      ...cat,
      icon: iconeCategoriaFood(cat.label),
    }));
    if (temAlgumaPromo && !list.some((c) => c.chave === 'promocoes')) {
      list.push({ chave: 'promocoes', label: 'Promoções', icon: '🔥' });
    }
    return list;
  }, [categoriasDisponiveis, temAlgumaPromo]);

  // Top 3 Mais pedidos calculados com base nas saídas reais de pedidosExistentes
  const topSellingProducts = useMemo(() => {
    const ativos = estoqueAgrupado.filter((p) => {
      const isIlim = ehProdutoEstoqueIlimitado(p);
      return isIlim || Number(p.quantidade || 0) > 0;
    });
    if (ativos.length === 0) return [];
    const salesMap = new Map<string, number>();
    pedidosExistentes.forEach((ord) => {
      if (ord.status === 'cancelado') return;
      (ord.itens || []).forEach((it) => {
        const cod = String(it.codigo || '').trim();
        const qtd = Math.max(0, Number(it.quantidade) || 0);
        if (cod) salesMap.set(cod, (salesMap.get(cod) || 0) + qtd);
        const nomeBase = String(it.nome || '').toLowerCase();
        ativos.forEach((prod) => {
          const pNome = String(prod.nome || '').toLowerCase();
          if (pNome && nomeBase.includes(pNome) && String(prod.codigo || '').trim() !== cod) {
            const pCod = String(prod.codigo || '').trim();
            salesMap.set(pCod, (salesMap.get(pCod) || 0) + qtd);
          }
        });
      });
    });
    return [...ativos]
      .sort((a, b) => {
        const sA = salesMap.get(String(a.codigo || '').trim()) || 0;
        const sB = salesMap.get(String(b.codigo || '').trim()) || 0;
        if (sB !== sA) return sB - sA;
        if (a.destaqueFood && !b.destaqueFood) return -1;
        if (!a.destaqueFood && b.destaqueFood) return 1;
        const pA = isPromocaoFoodAtiva(a) ? 1 : 0;
        const pB = isPromocaoFoodAtiva(b) ? 1 : 0;
        if (pB !== pA) return pB - pA;
        return 0;
      })
      .slice(0, 3);
  }, [estoqueAgrupado, pedidosExistentes]);

  const produtosFavoritos = useMemo(
    () => estoqueAgrupado.filter((p) => favoritos.includes(String(p.codigo || '').trim())),
    [estoqueAgrupado, favoritos]
  );

  // Resolver dados efetivos de preço/promoção de um produto
  const resolverProdutoEfetivo = (prod: ItemEstoque) => {
    const promoCarrossel = mapaPromoCarrosselPorCodigo.get(String(prod.codigo || '').trim());
    const promoFood = !promoCarrossel && isPromocaoFoodAtiva(prod);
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
      : prod;
    const isPromo = Boolean(
      (promoCarrossel || promoFood) && Number(prod.preco_venda || 0) > Number(prodEfetivo.preco_venda || 0)
    );
    const tempoRestante = promoCarrossel?.dataFim
      ? formatarTempoRestantePromo(promoCarrossel.dataFim)
      : promoFood && prod.promocaoFoodAte
      ? formatarTempoRestantePromo(prod.promocaoFoodAte)
      : '';
    return { prodEfetivo, isPromo, tempoRestante };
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
    if (esgotado) return;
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
      }${configDelivery.enderecoLoja.cidade ? `, ${configDelivery.enderecoLoja.cidade}` : ''}`
    : loja?.endereco || 'Atendimento Delivery e Balcão';

  const renderCardProduto = (prod: ItemEstoque, variante: 'inicio' | 'cardapio' | 'favorito') => {
    const { prodEfetivo, isPromo, tempoRestante } = resolverProdutoEfetivo(prod);
    const cod = String(prod.codigo || '').trim();
    const isFav = favoritos.includes(cod);
    const isIlim = ehProdutoEstoqueIlimitado(prod);
    const esgotado = !isIlim && Number(prod.quantidade || 0) <= 0;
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

    const imgSize =
      variante === 'inicio'
        ? 'w-20 h-20 sm:w-22 sm:h-22 rounded-xl'
        : 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl';

    return (
      <div
        key={`${variante}_${cod}_${prod.lote || ''}`}
        onClick={() => acionarProduto(prod, prodEfetivo)}
        className={`rounded-2xl ${variante === 'inicio' ? 'p-3' : 'p-3 sm:p-3.5'} border shadow-xs hover:shadow-md transition-all flex gap-3 cursor-pointer group ${
          esgotado ? 'opacity-75' : ''
        } ${bgCard}`}
      >
        <div
          className={`relative ${imgSize} overflow-hidden shrink-0 flex items-center justify-center ${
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
            <span className="text-2xl">{ehPizza ? '🍕' : emojiLoja}</span>
          )}
          {esgotado ? (
            <span className="absolute top-1 left-1 bg-red-600 text-white font-black text-[8px] sm:text-[9px] px-1.5 py-0.5 rounded shadow-xs uppercase tracking-wider">
              Esgotado
            </span>
          ) : ehPizza && ehMontavel ? (
            <span className="absolute bottom-1 left-1 bg-[#FF8A00] text-white font-black text-[8px] px-1.5 py-0.5 rounded uppercase">
              {variante === 'inicio' ? '🍕 1/2' : '🍕 Meio a Meio'}
            </span>
          ) : null}
          {qtdNaSacola > 0 && !esgotado && (
            <span className="absolute top-1 right-1 bg-emerald-600 text-white font-black text-[9px] px-1.5 py-0.5 rounded-full shadow-xs">
              {qtdNaSacola}x
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-1">
              <h4
                className={`font-black ${variante === 'inicio' ? 'text-xs sm:text-sm' : 'text-sm'} leading-tight flex items-center gap-1 min-w-0 m-0 ${textTitle}`}
              >
                <span className="truncate">{prod.nome}</span>
                {isPromo && !esgotado ? (
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-red-500 text-white font-black text-[8px] uppercase">
                    PROMO
                  </span>
                ) : prod.destaqueFood && !esgotado ? (
                  <span className="shrink-0">🔥</span>
                ) : null}
              </h4>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorito(cod);
                }}
                className="p-1 text-stone-400 hover:text-red-500 transition shrink-0 cursor-pointer"
                title={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`} />
              </button>
            </div>

            {esgotado ? (
              <span className="inline-block mt-1 text-[10px] font-bold text-red-500">
                ⚠️ Produto esgotado no momento
              </span>
            ) : (
              <p className={`text-[11px] sm:text-xs line-clamp-2 mt-0.5 mb-0 leading-snug ${textSub}`}>
                {prod.descricaoFood || prod.descricao || 'Preparado artesanalmente com ingredientes selecionados.'}
              </p>
            )}

            {isPromo && !esgotado && tempoRestante && (
              <span className="inline-block mt-0.5 text-[9px] sm:text-[10px] font-bold text-amber-500 font-mono">
                ⏱️ {tempoRestante} restantes
              </span>
            )}
          </div>

          <div className="flex items-center justify-between pt-1.5 gap-2">
            {isPromo && !esgotado ? (
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-[#FF8A00] font-black text-sm sm:text-base font-mono">
                  {formatBRL(prodEfetivo.preco_venda)}
                </span>
                <span className="text-[10px] sm:text-xs line-through text-stone-400 font-mono">
                  {formatBRL(prod.preco_venda)}
                </span>
              </div>
            ) : (
              <span className="text-[#FF8A00] font-black text-sm sm:text-base font-mono">
                {formatBRL(prodEfetivo.preco_venda)}
              </span>
            )}

            {esgotado ? (
              <span className={`px-2 py-1 rounded-md font-bold text-[10px] uppercase border select-none ${bgMutedBox}`}>
                Esgotado
              </span>
            ) : qtdNaSacola > 0 && !ehMontavel ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 bg-[#FF8A00]/15 border border-[#FF8A00]/40 rounded-xl p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onRemoverDoCarrinho(obterChaveItemCarrinho(prodEfetivo))}
                  className="w-6 h-6 rounded-lg bg-white text-stone-900 flex items-center justify-center cursor-pointer shadow-2xs"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className={`text-xs font-black font-mono px-1 ${textTitle}`}>{qtdNaSacola}</span>
                <button
                  type="button"
                  onClick={() => onAdicionarAoCarrinho(prodEfetivo)}
                  className="w-6 h-6 rounded-lg bg-[#FF8A00] hover:bg-[#E07A00] text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  acionarProduto(prod, prodEfetivo);
                }}
                disabled={!statusLoja.aberta}
                className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center transition shadow-xs active:scale-90 shrink-0 ${
                  !statusLoja.aberta
                    ? isDarkMode
                      ? 'bg-stone-700 text-stone-400 cursor-not-allowed'
                      : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                    : 'bg-[#FF8A00] hover:bg-[#E07A00] text-white cursor-pointer'
                }`}
                title={ehMontavel ? 'Montar / personalizar item' : 'Adicionar ao pedido'}
              >
                <Plus className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const tituloCatalogo = busca.trim()
    ? `Resultados para "${busca}"`
    : categoriaSelecionada === 'todos'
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
  const imagemCapaLoja =
    configDelivery.capaCardapioUrl?.trim() || heroOffers[0]?.imagemUrl?.trim() || '';
  const corCapaEfetiva = configDelivery.corCapaCardapio?.trim() || '#D9231B';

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
    <div className={`relative flex-1 flex flex-col overflow-hidden font-sans transition-colors duration-200 ${bgPage}`}>
      {/* 1. CORPO ROLÁVEL PRINCIPAL */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto pb-24">
        {ehVitrinePrincipal ? (
          <>
            {/* CABEÇALHO DA LOJA (Rola junto ao descer a página e harmoniza 100% com o tema claro/escuro) */}
            <header className={isDarkMode ? 'bg-[#1A1A22] text-white' : 'bg-white text-stone-900'}>
              {/* Capa superior (usa imagem configurada, imagem do banner ou cor configurada) */}
              <div
                className="relative h-20 sm:h-24 w-full overflow-hidden"
                style={{ backgroundColor: corCapaEfetiva }}
              >
                {imagemCapaLoja && (
                  <>
                    <img
                      src={imagemCapaLoja}
                      alt=""
                      referrerPolicy="no-referrer"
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
                <div className="absolute top-2.5 left-2 sm:left-5 flex items-center gap-0.5 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setAbaAtiva('pedidos');
                    }}
                    className={`p-2 rounded-xl transition relative cursor-pointer ${iconHover}`}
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
                </div>

                <div className="absolute top-2.5 right-2 sm:right-5 flex items-center gap-0.5 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBuscaAbertaTopo(true);
                      setAbaAtiva('cardapio');
                      window.setTimeout(() => buscaInputRef.current?.focus(), 100);
                    }}
                    className={`p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                    title="Buscar produto"
                  >
                    <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className={`p-2 rounded-xl transition cursor-pointer ${iconHover}`}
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
                    className={`p-2 rounded-xl transition cursor-pointer relative ${iconHover}`}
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
                      className={`p-2 rounded-xl transition cursor-pointer ${iconHover}`}
                      title="Fechar Prévia do Cardápio"
                    >
                      <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  )}
                </div>

                {/* Nome da loja */}
                <h1 className={`text-base sm:text-lg font-black tracking-wide uppercase text-center px-20 truncate m-0 mb-2 ${textTitle}`}>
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

                {nomeCliente.trim() && (
                  <div
                    className={`mb-2 px-3 py-2 rounded-xl text-[11px] font-semibold text-center border ${
                      isDarkMode
                        ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    👋 Olá, <strong>{nomeCliente.trim()}</strong>! Seus dados de entrega já estão salvos para agilizar seu pedido.
                  </div>
                )}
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

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setBuscaAbertaTopo(false);
                    setAbaAtiva('inicio');
                    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                    abaAtiva === 'inicio'
                      ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                      : isDarkMode
                      ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                  }`}
                >
                  🏠 Início
                </button>

                {(promocoesCarrosselVigentes.length > 0 || promocoesBannerVigentes.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setCategoriaSelecionada('promocoes');
                      setAbaAtiva('cardapio');
                    }}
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

                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setCategoriaSelecionada('todas');
                    setAbaAtiva('cardapio');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                    abaAtiva === 'cardapio' && categoriaSelecionada === 'todas'
                      ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                      : isDarkMode
                      ? 'bg-[#1E1E28] text-stone-300 border-stone-800 hover:border-stone-700'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300 shadow-2xs'
                  }`}
                >
                  Todos
                </button>

                {categoriasComIcone.map((cat) => {
                  const ativo = abaAtiva === 'cardapio' && categoriaSelecionada === cat.chave;
                  return (
                    <button
                      key={cat.chave}
                      type="button"
                      onClick={() => {
                        setBusca('');
                        setCategoriaSelecionada(cat.chave);
                        setAbaAtiva('cardapio');
                      }}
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
                onClick={() => setAbaAtiva('inicio')}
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

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 space-y-5">
          {/* Barra de Pesquisa Pill (exibida ao clicar na lupa, na aba Cardápio, ou quando há texto) */}
          {(buscaAbertaTopo || abaAtiva === 'cardapio' || Boolean(busca.trim())) && (
            <div className="relative">
              <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={buscaInputRef}
                type="search"
                name="food_cardapio_busca"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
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

          {/* Banner Loja Fechada */}
          {!statusLoja.aberta && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center gap-3 shadow-xs">
              <Clock className="w-5 h-5 text-red-500 shrink-0" />
              <div className={`text-xs ${isDarkMode ? 'text-red-200' : 'text-red-800'}`}>
                <span className="font-black">Loja Fechada no momento: </span>
                <span>
                  {statusLoja.motivo || `Nosso horário de funcionamento é ${statusLoja.horarioFormatado}.`} Novos pedidos estão pausados agora.
                </span>
              </div>
            </div>
          )}

          {/* Banner Pedido Ativo em Andamento */}
          {pedidoAtivoVitrine && !busca.trim() && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FF8A00]/10 border border-[#FF8A00]/30 flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF8A00] animate-ping shrink-0" />
                <div className="min-w-0">
                  <p className={`text-xs font-black truncate m-0 ${textTitle}`}>
                    Pedido #{formatarNumeroPedido(pedidoAtivoVitrine.numeroPedido)} em andamento
                  </p>
                  <p className={`text-[11px] truncate m-0 ${textSub}`}>
                    Status:{' '}
                    {pedidoAtivoVitrine.status === 'em_separacao'
                      ? 'Em Preparo'
                      : pedidoAtivoVitrine.status === 'pronto'
                      ? 'Pronto'
                      : pedidoAtivoVitrine.status === 'saiu_para_entrega'
                      ? 'A Caminho'
                      : 'Recebido'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAbrirRastreio(pedidoAtivoVitrine)}
                className="py-1.5 px-3 bg-[#FF8A00] hover:bg-[#E07A00] text-stone-950 font-black text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0 transition"
              >
                <Bike className="w-3.5 h-3.5" />
                <span>Acompanhar ao Vivo</span>
              </button>
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: INÍCIO (1:1 CustomerDeliveryView)                   */}
          {/* ======================================================== */}
          {abaAtiva === 'inicio' && !busca.trim() && (
            <div className="space-y-6">
              {/* 1. Hero Banner Roxo de Ofertas */}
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
                const tempoRest = formatarTempoRestantePromo(ofertaHeroAtual.dataFim);

                return (
                  <div
                    onMouseEnter={() => setIsBannerHovered(true)}
                    onMouseLeave={() => setIsBannerHovered(false)}
                    className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg bg-gradient-to-r from-[#4A044E] via-[#58085C] to-[#2E0233] text-white p-3 sm:p-6 lg:p-8 border border-purple-900/40 flex flex-row items-center justify-between gap-2 sm:gap-6"
                  >
                    {heroOffers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBannerIndex((prev) => (prev > 0 ? prev - 1 : heroOffers.length - 1))}
                        className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center font-bold text-xs sm:text-sm z-20 cursor-pointer shadow-md"
                        title="Oferta anterior"
                      >
                        ‹
                      </button>
                    )}
                    {heroOffers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBannerIndex((prev) => (prev + 1) % heroOffers.length)}
                        className="absolute right-1.5 sm:right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center font-bold text-xs sm:text-sm z-20 cursor-pointer shadow-md"
                        title="Próxima oferta"
                      >
                        ›
                      </button>
                    )}

                    <div className="space-y-1 sm:space-y-2 z-10 flex-1 min-w-0 pl-7 sm:pl-9 pr-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="inline-flex items-center gap-1 px-2 sm:px-3 py-0.5 rounded-full bg-white/20 text-white font-black text-[9px] sm:text-[10px] uppercase tracking-wider shrink-0">
                          {ofertaHeroAtual.selo || (substantivoLoja === 'hamburgueria' ? 'BURGER ARTESANAL' : 'OFERTA ESPECIAL')}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold text-white/70 font-mono shrink-0">
                          {(bannerIndex % heroOffers.length) + 1}/{heroOffers.length}
                        </span>
                      </div>

                      <h2 className="text-sm sm:text-2xl md:text-3xl font-black tracking-tight uppercase leading-tight text-white line-clamp-2 m-0">
                        {ofertaHeroAtual.titulo}
                      </h2>

                      {(ofertaHeroAtual.subtitulo || prodVinc?.descricaoFood) && (
                        <p className="text-[10px] sm:text-xs text-pink-200/90 font-medium uppercase line-clamp-1 sm:line-clamp-2 m-0">
                          {ofertaHeroAtual.subtitulo || prodVinc?.descricaoFood}
                        </p>
                      )}

                      <div className="pt-0.5 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                          <span className="text-base sm:text-2xl md:text-3xl font-black font-mono text-[#FF8A00]">
                            {formatBRL(precoPromo)}
                          </span>
                          {precoOrig > precoPromo && (
                            <>
                              <span className="text-[10px] sm:text-xs line-through text-white/60 font-mono">
                                {formatBRL(precoOrig)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-black text-[8px] sm:text-[9px] uppercase tracking-wider shrink-0">
                                OFERTA
                              </span>
                            </>
                          )}
                        </div>
                        {tempoRest && (
                          <div className="text-[9px] sm:text-[11px] text-amber-300 font-bold">
                            ⏱️ {tempoRest} restantes
                          </div>
                        )}
                      </div>

                      <div className="pt-1 sm:pt-2">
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
                          className="px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#1A1A1E] hover:bg-black text-white font-black text-[10px] sm:text-xs uppercase tracking-wider transition shadow-md cursor-pointer inline-flex items-center gap-1"
                        >
                          <span>{temCombo && (combosDisp ?? 0) <= 0 ? 'ESGOTADO' : 'VER MAIS'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {fotoBanner && (
                      <div className="w-20 h-20 sm:w-36 sm:h-36 md:w-48 md:h-48 rounded-xl sm:rounded-2xl overflow-hidden shadow-md shrink-0 border border-white/20 bg-stone-900 mr-7 sm:mr-9">
                        <img
                          src={fotoBanner}
                          alt={ofertaHeroAtual.titulo}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    {heroOffers.length > 1 && (
                      <div className="absolute bottom-1.5 sm:bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                        {heroOffers.map((of, idx) => (
                          <button
                            key={of.id}
                            type="button"
                            onClick={() => setBannerIndex(idx)}
                            className={`transition-all rounded-full cursor-pointer ${
                              idx === bannerIndex % heroOffers.length
                                ? 'w-4 sm:w-5 h-1 sm:h-1.5 bg-[#FF8A00]'
                                : 'w-1 sm:w-1.5 h-1 sm:h-1.5 bg-white/40 hover:bg-white/70'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 2. Seção "Mais pedidos" (Top 3) */}
              {topSellingProducts.length > 0 && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between pb-1">
                    <div className="flex items-center gap-2">
                      <h3 className={`text-base sm:text-lg font-black tracking-tight m-0 ${textTitle}`}>
                        Mais pedidos
                      </h3>
                      <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/25">
                        Top 3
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

                  <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-full sm:max-w-3xl">
                    {topSellingProducts.map((prod, idx) => {
                      const { prodEfetivo, isPromo } = resolverProdutoEfetivo(prod);
                      const srcFoto = obterSrcFoto(prod);
                      const ehPizza = prod.tipoFood === 'pizza' || String(prod.categoria || '').toLowerCase().includes('pizza');
                      return (
                        <div
                          key={`top_${prod.codigo}_${idx}`}
                          onClick={() => acionarProduto(prod, prodEfetivo)}
                          className={`rounded-2xl p-2 sm:p-3 border shadow-xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between min-w-0 ${bgCard}`}
                        >
                          <div className={`relative w-full aspect-square rounded-xl overflow-hidden flex items-center justify-center ${isDarkMode ? 'bg-stone-800' : 'bg-stone-100'}`}>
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
                              <span className="text-3xl">{ehPizza ? '🍕' : emojiLoja}</span>
                            )}
                            <span
                              className={`absolute top-1 left-1 sm:top-1.5 sm:left-1.5 px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-black shadow-xs ${
                                idx === 0
                                  ? 'bg-amber-400 text-stone-950'
                                  : idx === 1
                                  ? 'bg-stone-200 text-stone-800'
                                  : 'bg-amber-700 text-white'
                              }`}
                            >
                              {idx === 0 ? '1º' : idx === 1 ? '2º' : '3º'}
                            </span>
                            {ehPizza && produtoTemMontagemFood(prod) && (
                              <span className="absolute bottom-1 left-1 bg-[#FF8A00] text-white font-black text-[7px] sm:text-[8px] px-1 py-0.5 rounded uppercase">
                                🍕 Meio a Meio
                              </span>
                            )}
                          </div>

                          <div className="mt-2 text-left min-w-0">
                            <h4 className={`font-bold text-xs sm:text-sm leading-tight truncate flex items-center gap-1 m-0 ${textTitle}`}>
                              <span className="truncate">{prod.nome}</span>
                              {isPromo ? (
                                <span className="shrink-0 px-1 rounded bg-red-500 text-white font-black text-[7px] sm:text-[8px] uppercase">
                                  PROMO
                                </span>
                              ) : prod.destaqueFood || idx === 0 ? (
                                <span className="shrink-0 text-xs">🔥</span>
                              ) : null}
                            </h4>
                            <div className="mt-0.5 flex items-baseline gap-1">
                              <span className="text-[#FF8A00] font-black text-xs sm:text-sm font-mono">
                                {formatBRL(prodEfetivo.preco_venda)}
                              </span>
                              {isPromo && (
                                <span className="text-[9px] line-through text-stone-400 font-mono hidden sm:inline">
                                  {formatBRL(prod.preco_venda)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Todos os Lanches / Produtos */}
              <div ref={catalogSectionRef} className="space-y-3 pt-2 scroll-mt-20">
                <div className="flex items-center justify-between pb-1">
                  <h3 className={`text-base sm:text-lg font-black tracking-tight m-0 ${textTitle}`}>
                    {tituloCatalogo}
                  </h3>
                  <span className={`text-xs font-bold ${textSub}`}>
                    {totalItensCliente} {totalItensCliente === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                {carregando && produtosDisponiveis.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-10 h-10 border-4 border-stone-200 border-t-[#FF8A00] rounded-full animate-spin mx-auto" />
                    <p className={`text-sm font-bold m-0 ${textTitle}`}>Carregando cardápio...</p>
                  </div>
                ) : produtosExibicao.length === 0 ? (
                  <div className={`py-14 text-center rounded-3xl border border-dashed space-y-1 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                    <p className="text-sm font-bold m-0">Nenhum produto encontrado nesta categoria.</p>
                    <p className="text-xs m-0">Selecione outra categoria ou limpe a busca.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                    {produtosExibicao.map((p) => renderCardProduto(p, 'inicio'))}
                  </div>
                )}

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
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: CARDÁPIO / BUSCA (3 colunas no PC)                  */}
          {/* ======================================================== */}
          {(abaAtiva === 'cardapio' || Boolean(busca.trim())) && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-1">
                <h2 className={`text-lg sm:text-xl font-black tracking-tight m-0 ${textTitle}`}>
                  {tituloCatalogo}
                </h2>
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${isDarkMode ? 'bg-stone-800 text-stone-300' : 'bg-stone-200 text-stone-700'}`}>
                  {totalItensCliente} {totalItensCliente === 1 ? 'item' : 'itens'}
                </span>
              </div>

              {produtosExibicao.length === 0 ? (
                <div className={`py-16 text-center rounded-3xl border border-dashed space-y-2 p-6 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                  <p className="text-sm font-bold m-0">Nenhum produto encontrado.</p>
                  <p className="text-xs m-0">Tente buscar por outro termo ou selecione outra categoria.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: MEUS PEDIDOS                                        */}
          {/* ======================================================== */}
          {abaAtiva === 'pedidos' && !busca.trim() && (
            <div className="space-y-4">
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
                    onClick={() => setAbaAtiva('cardapio')}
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
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className={`text-lg sm:text-xl font-black m-0 ${textTitle}`}>Meus Favoritos</h2>
                <span className={`text-xs font-bold ${textSub}`}>{produtosFavoritos.length} salvos</span>
              </div>

              {produtosFavoritos.length === 0 ? (
                <div className={`py-16 text-center rounded-3xl border border-dashed space-y-3 p-6 ${isDarkMode ? 'border-stone-800 text-stone-400' : 'border-stone-300 text-stone-500'}`}>
                  <Heart className="w-12 h-12 text-stone-300 mx-auto" />
                  <h4 className={`text-sm font-bold m-0 ${textTitle}`}>Nenhum favorito salvo ainda</h4>
                  <p className="text-xs m-0">Toque no coração de qualquer produto para salvar na sua lista.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {produtosFavoritos.map((p) => renderCardProduto(p, 'favorito'))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ABA: PERFIL                                              */}
          {/* ======================================================== */}
          {abaAtiva === 'perfil' && !busca.trim() && (
            <div className="space-y-4 max-w-2xl mx-auto">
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
          <div className="md:hidden absolute bottom-16 left-4 right-4 max-w-md mx-auto z-40">
            <button
              type="button"
              onClick={() => setEtapa('carrinho')}
              className="w-full bg-[#FF8A00] hover:bg-[#E07A00] active:bg-[#C96C00] text-white p-3.5 rounded-2xl shadow-xl flex items-center justify-between font-bold text-sm transition cursor-pointer border border-amber-400"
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

      {/* 4. DOCK DE NAVEGAÇÃO INFERIOR MOBILE (Fixo na base sem vazar conteúdo por baixo) */}
      <nav
        className={`md:hidden shrink-0 border-t py-1.5 px-2 flex justify-around items-center z-40 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] ${
          isDarkMode
            ? 'bg-[#1A1A22] border-stone-800'
            : 'bg-white border-stone-200'
        }`}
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
                setAbaAtiva(item.id);
                scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-2xl transition cursor-pointer relative ${
                ativo ? 'text-[#FF8A00]' : isDarkMode ? 'text-stone-500 hover:text-stone-300' : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${ativo && item.id === 'favoritos' ? 'fill-[#FF8A00]' : ''}`} />
                {'alertDot' in item && item.alertDot && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse" />
                )}
              </div>
              <span className={`text-[10px] tracking-tight mt-0.5 ${ativo ? 'font-black' : 'font-medium'}`}>
                {item.label}
              </span>
              {ativo && <span className="w-3.5 h-0.5 bg-[#FF8A00] rounded-full mt-0.5" />}
            </button>
          );
        })}
      </nav>

      {/* 5. MODAL INFORMAÇÕES DO ESTABELECIMENTO */}
      {showStoreInfoDrawer && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowStoreInfoDrawer(false);
          }}
        >
          <div className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl border ${bgModalCard}`}>
            <div className={`flex items-center justify-between pb-2 border-b ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FF8A00] text-white flex items-center justify-center text-base shrink-0">
                  {emojiLoja}
                </div>
                <div className="min-w-0">
                  <h3 className={`text-sm font-black uppercase truncate m-0 ${textTitle}`}>
                    {loja?.marca || loja?.nome || 'Loja'}
                  </h3>
                  <p className={`text-[10px] font-bold uppercase m-0 truncate ${textSub}`}>
                    {loja?.marca ? loja.nome : 'Cardápio Digital'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStoreInfoDrawer(false)}
                className={`p-1.5 rounded-xl cursor-pointer ${iconHover}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                <span className="font-bold block">📍 Endereço:</span>
                <p className={`m-0 ${textSub}`}>{enderecoLojaTexto}</p>
              </div>
              <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                <span className="font-bold block">⏰ Horário de Funcionamento:</span>
                <p className={`m-0 ${textSub}`}>{statusLoja.horarioFormatado}</p>
                <span className={`inline-block font-bold ${statusLoja.aberta ? 'text-emerald-500' : 'text-red-500'}`}>
                  {statusLoja.aberta ? '● Aberto agora' : '● Fechado no momento'}
                </span>
              </div>
              <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                <span className="font-bold block">🛵 Tempo &amp; Taxa de Entrega:</span>
                <p className={`m-0 ${textSub}`}>
                  {loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`} • Taxa:{' '}
                  {taxaEntregaCalculada > 0 ? formatBRL(taxaEntregaCalculada) : 'Grátis'}
                </p>
              </div>
              {telefoneLojaContato && (
                <div className={`p-3 rounded-2xl border space-y-1 ${bgMutedBox}`}>
                  <span className="font-bold block">📞 Contato / WhatsApp:</span>
                  <a
                    href={`tel:${telefoneLojaContato.replace(/\D/g, '')}`}
                    className="text-[#FF8A00] font-bold hover:underline"
                  >
                    {telefoneLojaContato}
                  </a>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowStoreInfoDrawer(false);
                  onAbrirPrivacidadeLgpd();
                }}
                className="w-full py-2 rounded-xl border border-stone-300/40 text-xs font-bold cursor-pointer hover:underline"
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

      {/* 6. MODAL SACOLA & CHECKOUT UNIFICADO (1:1 AtendeJá) */}
      {modalSacolaAberto && (
        <div
          className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEtapa('vitrine');
          }}
        >
          <div className={`rounded-t-3xl sm:rounded-3xl shadow-2xl border max-w-md w-full overflow-hidden flex flex-col max-h-[92%] ${bgModalCard}`}>
            {/* Cabeçalho Escuro */}
            <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white m-0 truncate">
                  Finalizar Pedido — {loja?.marca || loja?.nome || 'Loja'}
                </h3>
                <p className="text-xs text-stone-400 m-0">
                  Revise seus itens e preencha os dados para envio
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEtapa('vitrine')}
                className="p-1.5 bg-stone-800 text-stone-300 hover:text-white rounded-xl cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {itensCarrinho.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <ShoppingBag className="w-12 h-12 mx-auto text-stone-400" />
                  <p className={`font-bold text-sm m-0 ${textTitle}`}>Sua sacola está vazia.</p>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-4 py-2.5 rounded-xl bg-[#FF8A00] text-white font-bold text-xs cursor-pointer"
                  >
                    Voltar ao Cardápio
                  </button>
                </div>
              ) : (
                <>
                  {/* Itens */}
                  <div className={`space-y-2 pb-3 border-b ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
                    <div className="flex items-center justify-between">
                      <h4 className={`text-xs font-bold uppercase tracking-wider m-0 ${textSub}`}>
                        Itens Escolhidos ({totalItensQtd})
                      </h4>
                      <button
                        type="button"
                        onClick={() => setEtapa('vitrine')}
                        className="text-[11px] font-bold text-[#FF8A00] hover:underline cursor-pointer"
                      >
                        + Adicionar mais
                      </button>
                    </div>
                    {itensCarrinho.map(({ item, qtd }) => {
                      const chave = obterChaveItemCarrinho(item);
                      return (
                        <div
                          key={chave}
                          className={`flex items-center justify-between gap-2 py-2 border-b border-dashed last:border-0 ${
                            isDarkMode ? 'border-stone-800' : 'border-stone-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className={`font-bold truncate ${textTitle}`}>
                              {qtd}x {item.nome}
                            </div>
                            <span className="font-mono font-bold text-[#FF8A00]">
                              {formatBRL((Number(item.preco_venda) || 0) * qtd)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onRemoverDoCarrinho(chave)}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer border ${bgMutedBox}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-4 text-center font-mono font-bold">{qtd}</span>
                            <button
                              type="button"
                              onClick={() => onAdicionarAoCarrinho(item)}
                              className="w-6 h-6 rounded-lg bg-[#FF8A00] text-white flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoverLinhaCarrinho(chave)}
                              className="p-1 text-stone-400 hover:text-red-500 cursor-pointer ml-1"
                              title="Remover item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Modalidade: Delivery vs Retirada */}
                  <div className="space-y-2">
                    <h4 className={`text-xs font-bold uppercase tracking-wider m-0 ${textSub}`}>
                      Como deseja receber o pedido?
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTipoPedido('delivery')}
                        className={`py-2.5 px-2.5 rounded-xl border text-center font-bold text-xs transition flex flex-col items-center justify-center cursor-pointer ${
                          tipoPedido === 'delivery'
                            ? isDarkMode
                              ? 'border-red-500 bg-red-950/50 text-red-200 ring-1 ring-red-500/30'
                              : 'border-red-600 bg-red-50 text-red-900 ring-1 ring-red-500/30'
                            : isDarkMode
                            ? 'border-stone-700 bg-stone-800/60 text-stone-300'
                            : 'border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        <span className="leading-tight">Entrega em Domicílio</span>
                        <span className={`text-[10px] font-normal mt-0.5 ${textSub}`}>
                          Taxa: {taxaEntregaCalculada > 0 ? formatBRL(taxaEntregaCalculada) : 'Grátis'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTipoPedido('retirada')}
                        className={`py-2.5 px-2.5 rounded-xl border text-center font-bold text-xs transition flex flex-col items-center justify-center cursor-pointer ${
                          tipoPedido === 'retirada'
                            ? isDarkMode
                              ? 'border-red-500 bg-red-950/50 text-red-200 ring-1 ring-red-500/30'
                              : 'border-red-600 bg-red-50 text-red-900 ring-1 ring-red-500/30'
                            : isDarkMode
                            ? 'border-stone-700 bg-stone-800/60 text-stone-300'
                            : 'border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        <span className="leading-tight">Buscar no Local</span>
                        <span className="text-[10px] font-semibold text-emerald-500 mt-0.5">
                          Sem taxa de entrega
                        </span>
                      </button>
                    </div>
                  </div>

                  {tipoPedido === 'retirada' && (
                    <div className={`p-3 rounded-2xl border-2 text-xs space-y-1 ${isDarkMode ? 'bg-amber-950/40 border-amber-700/60 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'}`}>
                      <p className="font-bold m-0 flex items-center gap-1">
                        <Store className="w-3.5 h-3.5" />
                        <span>Local de Retirada: {loja?.nome || 'Balcão'}</span>
                      </p>
                      <p className="text-[11px] m-0 opacity-90">{enderecoLojaTexto}</p>
                    </div>
                  )}

                  {/* Dados Cliente */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-bold mb-1">
                        Seu Nome Completo: <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={nomeCliente}
                        onChange={(e) => setNomeCliente(e.target.value)}
                        placeholder="Ex: Ana Maria Silva"
                        className={`w-full px-3.5 py-2.5 rounded-xl ${bgInput}`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">
                        Telefone / WhatsApp: <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={telefoneCliente}
                        onChange={(e) => setTelefoneCliente(mascaraTelefone(e.target.value))}
                        placeholder="(DD) 99999-9999"
                        maxLength={15}
                        className={`w-full px-3.5 py-2.5 rounded-xl font-mono ${bgInput}`}
                      />
                    </div>

                    {tipoPedido === 'delivery' && (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <label className="block font-bold mb-1">
                              Rua / Avenida: <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={endereco.logradouro}
                              onChange={(e) => setEndereco((prev) => ({ ...prev, logradouro: e.target.value }))}
                              placeholder="Ex: Rua das Flores"
                              className={`w-full px-3 py-2 rounded-xl ${bgInput}`}
                            />
                          </div>
                          <div>
                            <label className="block font-bold mb-1">
                              Nº: <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={endereco.numero}
                              onChange={(e) => setEndereco((prev) => ({ ...prev, numero: e.target.value }))}
                              placeholder="123"
                              className={`w-full px-3 py-2 rounded-xl ${bgInput}`}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block font-bold mb-1">
                              {temTaxasPorBairro ? 'Bairro / Taxa:' : 'Bairro:'} <span className="text-red-500">*</span>
                            </label>
                            {temTaxasPorBairro ? (
                              <>
                                <select
                                  value={bairroSelecionadoId}
                                  onChange={(e) => onAlterarBairro(e.target.value)}
                                  className={`w-full px-3 py-2 rounded-xl font-semibold ${bgInput}`}
                                >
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
                                    placeholder="Nome do bairro"
                                    className={`mt-1.5 w-full px-3 py-2 rounded-xl ${bgInput}`}
                                  />
                                )}
                              </>
                            ) : (
                              <input
                                type="text"
                                value={endereco.bairro}
                                onChange={(e) => setEndereco((prev) => ({ ...prev, bairro: e.target.value }))}
                                placeholder="Ex: Centro"
                                className={`w-full px-3 py-2 rounded-xl ${bgInput}`}
                              />
                            )}
                          </div>
                          <div>
                            <label className="block font-bold mb-1">Complemento:</label>
                            <input
                              type="text"
                              value={endereco.complemento}
                              onChange={(e) => setEndereco((prev) => ({ ...prev, complemento: e.target.value }))}
                              placeholder="Apto, Bloco..."
                              className={`w-full px-3 py-2 rounded-xl ${bgInput}`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold mb-1">Ponto de Referência:</label>
                          <input
                            type="text"
                            value={endereco.referencia}
                            onChange={(e) => setEndereco((prev) => ({ ...prev, referencia: e.target.value }))}
                            placeholder="Próximo à padaria..."
                            className={`w-full px-3 py-2 rounded-xl ${bgInput}`}
                          />
                        </div>

                        {/* Bloco GPS + Mapa */}
                        <div className={`p-3 rounded-2xl border space-y-2 ${isDarkMode ? 'bg-amber-950/30 border-amber-500/30' : 'bg-amber-50 border-amber-300'}`}>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-[#FF8A00]" />
                              <span>Localização no Mapa (Opcional)</span>
                            </span>
                            {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={onCapturarGps}
                                  disabled={capturandoGps}
                                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  {capturandoGps ? 'Atualizando...' : 'Atualizar'}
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
                                  className="px-2 py-1 rounded-lg bg-white text-stone-700 border border-stone-300 text-[10px] font-bold cursor-pointer"
                                >
                                  Remover
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={onCapturarGps}
                                disabled={capturandoGps}
                                className="px-3 py-1.5 rounded-xl bg-[#FF8A00] hover:bg-[#E07A00] text-white text-[11px] font-bold cursor-pointer"
                              >
                                {capturandoGps ? 'Obtendo GPS...' : '📍 Usar Minha Localização'}
                              </button>
                            )}
                          </div>
                          {erroGps && <p className="text-[11px] text-red-500 font-semibold m-0">⚠️ {erroGps}</p>}
                          {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-emerald-600">
                                <span>
                                  ✅ GPS anexado{endereco.precisao ? ` (±${endereco.precisao}m)` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const link = `https://www.google.com/maps?q=${endereco.latitude},${endereco.longitude}`;
                                    if (navigator.share) {
                                      navigator.share({ title: 'Minha localização', url: link }).catch(() => {});
                                    } else {
                                      navigator.clipboard?.writeText(link).catch(() => {});
                                      alert(`Link do mapa copiado:\n${link}`);
                                    }
                                  }}
                                  className="underline text-sky-600 cursor-pointer"
                                >
                                  Compartilhar
                                </button>
                              </div>
                              <div className="rounded-xl overflow-hidden border border-emerald-300 bg-white">
                                <MapaPinVisual
                                  latitude={endereco.latitude}
                                  longitude={endereco.longitude}
                                  alturaClass="h-32"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Formas de Pagamento (2x2) */}
                  <div className="space-y-2">
                    <label className="block font-bold">
                      Forma de Pagamento: <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {configDelivery.aceitaPix !== false && (
                        <button
                          type="button"
                          onClick={() => setFormaPagamento('pix')}
                          className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            formaPagamento === 'pix'
                              ? isDarkMode
                                ? 'border-emerald-500 bg-emerald-950/50 text-emerald-200'
                                : 'border-emerald-600 bg-emerald-50 text-emerald-900'
                              : isDarkMode
                              ? 'border-stone-700 bg-stone-800 text-stone-300'
                              : 'border-stone-300 bg-white text-stone-700'
                          }`}
                        >
                          <QrCode className="w-4 h-4 text-emerald-500" />
                          <span>PIX</span>
                        </button>
                      )}
                      {configDelivery.aceitaDinheiro !== false && (
                        <button
                          type="button"
                          onClick={() => setFormaPagamento('dinheiro')}
                          className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            formaPagamento === 'dinheiro'
                              ? isDarkMode
                                ? 'border-amber-500 bg-amber-950/50 text-amber-200'
                                : 'border-amber-600 bg-amber-50 text-amber-900'
                              : isDarkMode
                              ? 'border-stone-700 bg-stone-800 text-stone-300'
                              : 'border-stone-300 bg-white text-stone-700'
                          }`}
                        >
                          <span>💵</span>
                          <span>Dinheiro</span>
                        </button>
                      )}
                      {configDelivery.aceitaCartaoEntrega !== false && (
                        <>
                          <button
                            type="button"
                            onClick={() => setFormaPagamento('cartao_debito')}
                            className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                              formaPagamento === 'cartao_debito'
                                ? isDarkMode
                                  ? 'border-blue-500 bg-blue-950/50 text-blue-200'
                                  : 'border-blue-600 bg-blue-50 text-blue-900'
                                : isDarkMode
                                ? 'border-stone-700 bg-stone-800 text-stone-300'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            <span>💳</span>
                            <span>Débito</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormaPagamento('cartao_credito')}
                            className={`p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                              formaPagamento === 'cartao_credito'
                                ? isDarkMode
                                  ? 'border-indigo-500 bg-indigo-950/50 text-indigo-200'
                                  : 'border-indigo-600 bg-indigo-50 text-indigo-900'
                                : isDarkMode
                                ? 'border-stone-700 bg-stone-800 text-stone-300'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            <span>💳</span>
                            <span>Crédito</span>
                          </button>
                        </>
                      )}
                    </div>

                    {formaPagamento === 'dinheiro' && (
                      <div>
                        <label className="block font-bold mb-1">Troco para quanto? (opcional)</label>
                        <input
                          type="number"
                          value={trocoPara}
                          onChange={(e) => setTrocoPara(e.target.value)}
                          placeholder="Ex: 50 ou 100"
                          className={`w-full px-3.5 py-2 rounded-xl font-mono font-bold ${bgInput}`}
                        />
                      </div>
                    )}

                    {formaPagamento === 'pix' && pixOnlineDelivery.ativo ? (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5">
                        <PixIcon className="w-5 h-5 shrink-0 text-emerald-500" />
                        <div className="min-w-0 text-[11px]">
                          <div className="font-black text-emerald-600">
                            ⚡ PIX Automático ({pixOnlineDelivery.provedorNome})
                          </div>
                          <div className={textSub}>
                            QR Code gerado automaticamente após confirmar o pedido.
                          </div>
                        </div>
                      </div>
                    ) : formaPagamento === 'pix' && configDelivery.chavePix ? (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase text-emerald-600">Chave PIX da Loja</div>
                          <span className="font-mono font-bold truncate block">{configDelivery.chavePix}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopiarPix(configDelivery.chavePix || '')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {pixCopiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{pixCopiado ? 'Copiado!' : 'Copiar'}</span>
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <label className="block font-bold mb-1">Observações do Pedido (opcional):</label>
                    <input
                      type="text"
                      value={observacaoGeral}
                      onChange={(e) => setObservacaoGeral(e.target.value)}
                      placeholder="Ex: Sem cebola, tocar campainha..."
                      className={`w-full px-3.5 py-2 rounded-xl ${bgInput}`}
                    />
                  </div>

                  {/* Totais */}
                  <div className={`pt-3 border-t space-y-1 text-xs ${isDarkMode ? 'border-stone-800' : 'border-stone-200'}`}>
                    <div className={`flex justify-between ${textSub}`}>
                      <span>Subtotal:</span>
                      <span className="font-mono font-bold">{formatBRL(subtotalCarrinho)}</span>
                    </div>
                    <div className={`flex justify-between ${textSub}`}>
                      <span>Taxa de Entrega:</span>
                      <span className="font-mono font-bold">
                        {tipoPedido === 'retirada' || taxaEntregaCalculada <= 0 ? 'Grátis' : formatBRL(taxaEntregaCalculada)}
                      </span>
                    </div>
                    <div className={`flex justify-between font-black text-base pt-1 ${textTitle}`}>
                      <span>Total Final:</span>
                      <span className="font-mono text-[#FF8A00]">{formatBRL(valorTotalFinal)}</span>
                    </div>
                  </div>

                  {/* LGPD */}
                  <div className={`p-3 rounded-xl border text-[11px] flex items-start gap-2 ${bgMutedBox}`}>
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      <strong>Privacidade &amp; LGPD:</strong> seus dados são usados apenas para este pedido.{' '}
                      <button
                        type="button"
                        onClick={onAbrirPrivacidadeLgpd}
                        className="underline font-bold cursor-pointer"
                      >
                        Ver política / excluir dados
                      </button>
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!statusLoja.aberta || enviandoPedido}
                    onClick={onFinalizarPedido}
                    className={`w-full py-3.5 font-black text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 ${
                      !statusLoja.aberta || enviandoPedido
                        ? 'bg-stone-400 text-white cursor-not-allowed'
                        : 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {!statusLoja.aberta
                        ? `LOJA FECHADA (${statusLoja.horarioFormatado})`
                        : enviandoPedido
                        ? 'ENVIANDO PEDIDO...'
                        : tipoPedido === 'retirada'
                        ? `ENVIAR PEDIDO DE RETIRADA (${formatBRL(valorTotalFinal)})`
                        : `ENVIAR PEDIDO DE DELIVERY (${formatBRL(valorTotalFinal)})`}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL ACOMPANHAR PEDIDO AO VIVO (ESCURO 1:1 AtendeJá) */}
      {etapa === 'rastreio' && pedidoRastreioAtual && (() => {
        const ehRetirada = pedidoRastreioAtual.tipo_pedido === 'retirada';
        const st = pedidoRastreioAtual.status;
        const step2 = ['em_separacao', 'pronto', 'saiu_para_entrega', 'entregue'].includes(st);
        const step3 = ehRetirada
          ? ['pronto', 'saiu_para_entrega', 'entregue'].includes(st)
          : ['saiu_para_entrega', 'entregue'].includes(st);
        const step4 = st === 'entregue';

        return (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
            <div className="bg-[#121216] border border-stone-800 text-white rounded-3xl p-4 sm:p-6 max-w-md w-full shadow-2xl my-auto max-h-[94%] overflow-y-auto space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer"
                    title="Voltar"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-black text-white m-0 font-mono">
                    Pedido #{formatarNumeroPedido(pedidoRastreioAtual.numeroPedido)}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onSincronizarPedidos}
                    disabled={sincronizandoPedidos}
                    className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer disabled:opacity-60"
                    title="Atualizar status"
                  >
                    <RefreshCw className={`w-4 h-4 ${sincronizandoPedidos ? 'animate-spin' : ''}`} />
                  </button>
                  <div className="border border-[#FF8A00]/70 bg-[#FF8A00]/10 text-[#FF8A00] text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF8A00] animate-pulse" />
                    <span>AO VIVO</span>
                  </div>
                </div>
              </div>

              {st === 'pendente' && (
                <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-700/60 flex items-center justify-between gap-2">
                  <div className="text-xs text-emerald-200">
                    <strong className="block text-emerald-400">✅ Pedido Recebido com Sucesso!</strong>
                    <span>A loja já foi notificada e está confirmando seu pedido.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer shrink-0"
                  >
                    Novo Pedido
                  </button>
                </div>
              )}

              {/* Tempo Estimado */}
              <div className="bg-[#1A1A22] border border-stone-800 rounded-2xl p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/20 text-[#FF8A00] flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">
                    {ehRetirada ? 'Tempo estimado para retirada' : 'Tempo estimado de entrega'}
                  </span>
                  <span className="text-2xl font-black text-white">
                    {loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}
                  </span>
                </div>
              </div>

              {/* Timeline 4 Etapas */}
              <div className="bg-[#1A1A22] border border-stone-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black font-mono tracking-wider text-white uppercase m-0">
                    STATUS DO PEDIDO
                  </h3>
                  {ultimaAtualizacaoRastreio && (
                    <span className="text-[10px] text-stone-500 font-mono">
                      {new Date(ultimaAtualizacaoRastreio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                {st === 'cancelado' ? (
                  <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl text-red-300 text-xs font-bold">
                    ❌ Pedido cancelado: {pedidoRastreioAtual.motivoCancelamento || 'Cancelado pelo estabelecimento.'}
                  </div>
                ) : (
                  <div className="space-y-0">
                    {[
                      { num: 1, ativo: true, concluido: true, titulo: 'Pedido recebido', desc: `Recebido pela ${substantivoLoja}` },
                      {
                        num: 2,
                        ativo: step2,
                        concluido: step2 && st !== 'em_separacao',
                        titulo: 'Em preparação',
                        desc:
                          substantivoLoja === 'hamburgueria'
                            ? 'Lanche na chapa sendo montado'
                            : substantivoLoja === 'pizzaria'
                            ? 'No forno sendo preparado'
                            : 'Pedido sendo preparado',
                      },
                      {
                        num: 3,
                        ativo: step3,
                        concluido: step4,
                        titulo: ehRetirada ? 'Pronto para retirada' : 'A caminho / Pronto',
                        desc: ehRetirada ? 'Pode retirar no balcão' : 'Entregador em rota até você',
                      },
                      {
                        num: 4,
                        ativo: step4,
                        concluido: step4,
                        titulo: ehRetirada ? 'Retirado com sucesso' : 'Entregue',
                        desc: 'Pedido finalizado. Bom apetite!',
                      },
                    ].map((s, idx) => (
                      <div key={s.num} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              s.concluido
                                ? 'bg-[#FF8A00] text-stone-950'
                                : s.ativo
                                ? 'border-2 border-[#FF8A00] bg-[#FF8A00]/20 text-[#FF8A00]'
                                : 'border border-stone-700 bg-stone-900 text-stone-500'
                            }`}
                          >
                            {s.concluido ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.num}
                          </div>
                          {idx < 3 && (
                            <div className={`w-0.5 h-7 my-1 ${s.concluido ? 'bg-[#FF8A00]' : 'bg-stone-800'}`} />
                          )}
                        </div>
                        <div className="pb-2">
                          <h4 className={`text-xs sm:text-sm font-bold m-0 ${s.ativo ? 'text-white' : 'text-stone-400'}`}>
                            {s.titulo}
                          </h4>
                          <p className="text-[11px] text-stone-400 m-0 mt-0.5">{s.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* PIX Automático / Chave PIX */}
              {pedidoRastreioAtual.formaPagamento === 'pix' && st !== 'cancelado' && (
                pedidoRastreioAtual.pagamentoConfirmado ? (
                  <div className="bg-emerald-950/60 border border-emerald-500/40 p-4 rounded-2xl flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div className="text-xs">
                      <div className="font-black text-emerald-300 uppercase">Pagamento PIX Confirmado!</div>
                      <p className="text-emerald-200/80 m-0 mt-0.5">
                        Não é necessário pagar novamente na entrega.
                      </p>
                    </div>
                  </div>
                ) : pixOnlineDelivery.ativo ? (
                  <div className="bg-[#1A1A22] border border-emerald-500/40 p-4 rounded-2xl text-center space-y-3">
                    <div className="text-xs font-black text-emerald-400 uppercase">
                      ⚡ Pague via PIX Automático
                    </div>
                    {carregandoCobrancaDeliveryPix && !cobrancaDeliveryPix && (
                      <div className="text-xs text-stone-400 flex items-center justify-center gap-2 py-3">
                        <RefreshCw className="w-4 h-4 animate-spin text-[#FF8A00]" />
                        <span>Gerando QR Code PIX...</span>
                      </div>
                    )}
                    {qrSvgDeliveryUrl && cobrancaDeliveryPix && (
                      <>
                        <div className="inline-block p-2 bg-white rounded-xl">
                          <img src={qrSvgDeliveryUrl} alt="QR Code PIX" className="w-40 h-40 mx-auto" />
                        </div>
                        <div className="text-sm font-black font-mono text-[#FF8A00]">
                          {formatBRL(cobrancaDeliveryPix.valor || pedidoRastreioAtual.valorTotal)}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onCopiarPixCopiaCola(cobrancaDeliveryPix.qrCode)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            {pixCopiaColaCopiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{pixCopiaColaCopiado ? 'Copiado!' : 'Copiar PIX'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={onVerificarPagamentoPix}
                            className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Já paguei
                          </button>
                        </div>
                      </>
                    )}
                    {erroCobrancaDeliveryPix && (
                      <p className="text-xs text-amber-300 m-0">⚠️ {erroCobrancaDeliveryPix}</p>
                    )}
                  </div>
                ) : configDelivery.chavePix ? (
                  <div className="bg-[#1A1A22] border border-emerald-500/40 p-3.5 rounded-2xl flex items-center justify-between gap-2">
                    <div className="min-w-0 text-left">
                      <span className="text-[10px] font-black text-emerald-400 uppercase block">Chave PIX da Loja</span>
                      <span className="text-xs font-mono font-bold truncate block">{configDelivery.chavePix}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCopiarPix(configDelivery.chavePix || '')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      {pixCopiado ? 'Copiado!' : 'Copiar'}
                    </button>
                  </div>
                ) : null
              )}

              {/* Código PIN de Segurança */}
              {st !== 'cancelado' && (
                <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-4 rounded-2xl text-center space-y-1">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-black uppercase text-emerald-100">
                    <KeyRound className="w-4 h-4" />
                    <span>Código de Segurança (PIN)</span>
                  </div>
                  <div className="text-3xl font-mono font-black tracking-widest text-white">
                    {pedidoRastreioAtual.codigoEntregaPin}
                  </div>
                  <p className="text-[11px] text-emerald-100 m-0">
                    Informe este PIN somente ao receber o pedido.
                  </p>
                </div>
              )}

              {/* Itens do Pedido */}
              <div className="bg-[#1A1A22] border border-stone-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-black font-mono uppercase text-white m-0">
                  ITENS DO PEDIDO ({(pedidoRastreioAtual.itens || []).reduce((acc, i) => acc + Number(i.quantidade || 0), 0)})
                </h3>
                <div className="space-y-2">
                  {(pedidoRastreioAtual.itens || []).map((it, idx) => (
                    <div key={idx} className="flex justify-between text-xs gap-2">
                      <span className="font-bold text-white">
                        <span className="text-[#FF8A00] mr-1.5">{it.quantidade}x</span>
                        {it.nome}
                      </span>
                      <span className="font-mono font-bold text-white shrink-0">
                        {formatBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-stone-800 pt-2.5 flex justify-between items-center text-xs">
                  <span className="text-stone-400">Total</span>
                  <span className="font-mono font-black text-base text-[#FF8A00]">
                    {formatBRL(pedidoRastreioAtual.valorTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onEnviarWhatsAppLoja(pedidoRastreioAtual)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Enviar Confirmação no WhatsApp</span>
                </button>
                {st === 'pendente' && (
                  <button
                    type="button"
                    onClick={() => onAbrirCancelarPedido(pedidoRastreioAtual)}
                    className="w-full py-2.5 bg-red-950/60 hover:bg-red-900/60 border border-red-700/50 text-red-300 font-bold text-xs rounded-2xl cursor-pointer"
                  >
                    Cancelar Pedido
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEtapa('vitrine')}
                  className="w-full py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-2xl cursor-pointer"
                >
                  Voltar ao Cardápio
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
