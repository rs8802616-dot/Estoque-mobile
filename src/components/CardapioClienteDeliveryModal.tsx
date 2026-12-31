import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ItemEstoque,
  Supermercado,
  ConfiguracaoDelivery,
  PedidoDelivery,
  ItemPedidoDelivery,
  PromocaoBannerDelivery,
  TaxaBairro,
  obterSlugCanonicoLoja,
} from '../types';
import {
  DEFAULT_CONFIG_DELIVERY,
  verificarStatusFuncionamentoDelivery,
} from '../utils/deliveryHorarios';
import {
  calcularPrecoComAcrescimoHorario,
  resolverConfigAcrescimoHorario,
} from '../utils/acrescimoHorarioUtils';
import { isCardapioDigitalBloqueado } from '../utils/deliveryPermissaoUtils';
import { mascaraTelefone } from '../lib/mascaras';
import { obterDataLocalISO } from '../lib/dateUtils';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';
import { filtrarProdutosVisiveisCardapioCliente } from '../lib/estoqueZeroUtils';
import { ehUrlImagemExternaTerceiro } from '../lib/imageCompressor';
import { agruparCategoriasUnicas, categoriaCorresponde } from '../utils/buscaUtils';
import {
  calcularCombosDisponiveis,
  filtrarPromocoesBannerVigentes,
  obterEstiloBannerPromo,
  obterRestantePromocao,
} from '../utils/promocoesBannerUtils';
import { MapaPinVisual } from './MapaPinVisual';
import { FoodCardapioClienteView } from './food/FoodCardapioClienteView';
import { FoodCustomizerModal, type ResultadoCustomizacaoFood } from './FoodCustomizerModal';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from './FoodCatalogoAdminPanel';
import {
  calcularProximoNumeroPedidoCiclico,
  formatarNumeroPedido,
} from '../utils/formatters';
import {
  avaliarPedidoClienteServidor,
  cancelarMeuPedidoClienteServidor,
  chamarGarcomMesaServidor,
  ComprovantePedidoCliente,
  consultarMeusPedidosClienteServidor,
  criarPedidoClienteServidor,
  excluirMeusDadosClienteServidor,
} from '../lib/authClient';
import {
  avaliarCompreGanhe,
  calcularCashbackPedido,
  calcularDistanciaKmHaversine,
  calcularTaxaPorFaixaKm,
  montarObservacaoComMetadadosFood,
  validarAplicarCupom,
} from '../utils/foodPromocoesAvancadasUtils';
import type { CupomDescontoDelivery } from '../types';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import { PixIcon } from './PixIcon';
import {
  CobrancaPixOnlineAtiva,
  consultarCobrancaPixDeliveryServidor,
  criarCobrancaPixDeliveryServidor,
  obterStatusPixOnlineDeliveryPublico,
} from '../lib/pixOnlineClient';
import { gerarQrCodeSvgDataUrl } from '../utils/pixUtils';
import { tocarSomSucessoVenda } from '../lib/soundUtils';
import {
  X,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  MapPin,
  Clock,
  ShieldCheck,
  ChevronRight,
  CheckCircle2,
  Bike,
  Sparkles,
  KeyRound,
  ArrowLeft,
  Copy,
  Check,
  Phone,
  Store,
  Send,
  Lock,
  AlertTriangle,
  Trash2,
  RefreshCw,
} from 'lucide-react';

interface CardapioClienteDeliveryModalProps {
  visivel: boolean;
  onFechar: () => void;
  estoque: ItemEstoque[];
  loja: Supermercado | null;
  configDelivery: ConfiguracaoDelivery;
  onCriarPedido: (novoPedido: PedidoDelivery, opcoes?: { jaSalvoServidor?: boolean }) => void;
  onAtualizarPedidoCliente?: (pedidoAtualizado: PedidoDelivery) => void;
  pedidosExistentes?: PedidoDelivery[];
  onTrocarParaFuncionario?: () => void;
  modoTelaCheia?: boolean;
  obterFotoProduto?: (codigo: string, fotoFallback?: string) => string;
  obterNomeProduto?: (codigo: string, nomeFallback?: string) => string;
  carregando?: boolean;
}

interface ItemCarrinhoCliente {
  item: ItemEstoque;
  qtd: number;
}

const BAIRROS_PADRAO: TaxaBairro[] = [
  { id: 'b1', nome: 'Centro', bairro: 'Centro', taxa: 5.00, valor: 5.00 },
  { id: 'b2', nome: 'Jardim América', bairro: 'Jardim América', taxa: 7.00, valor: 7.00 },
  { id: 'b3', nome: 'Vila Nova', bairro: 'Vila Nova', taxa: 6.00, valor: 6.00 },
  { id: 'b4', nome: 'Bela Vista', bairro: 'Bela Vista', taxa: 6.50, valor: 6.50 },
  { id: 'b5', nome: 'Consolação', bairro: 'Consolação', taxa: 6.50, valor: 6.50 },
  { id: 'b6', nome: 'Pinheiros', bairro: 'Pinheiros', taxa: 8.00, valor: 8.00 },
  { id: 'b7', nome: 'Outro Bairro (Taxa Padrão)', bairro: 'Outro Bairro (Taxa Padrão)', taxa: 8.00, valor: 8.00 },
];

function carregarDadosIsoladosCliente(scopeId: string): {
  comprovantes: ComprovantePedidoCliente[];
  pedidos: PedidoDelivery[];
} {
  const chComp = `delivery_meus_comprovantes_${scopeId}`;
  const chPed = `delivery_meus_pedidos_${scopeId}`;
  let comprovantes: ComprovantePedidoCliente[] = [];
  let pedidos: PedidoDelivery[] = [];
  try {
    const rawComp = localStorage.getItem(chComp);
    const parsed = rawComp ? JSON.parse(rawComp) : [];
    if (Array.isArray(parsed)) {
      comprovantes = parsed.filter(
        (c) =>
          c &&
          typeof c.pedidoId === 'string' &&
          c.pedidoId.trim().length > 0 &&
          typeof c.codigoEntregaPin === 'string' &&
          c.codigoEntregaPin.trim().length >= 4
      );
    }
  } catch {}
  try {
    const rawPed = localStorage.getItem(chPed);
    const parsed = rawPed ? JSON.parse(rawPed) : [];
    if (Array.isArray(parsed)) {
      pedidos = parsed.filter((p) => p && typeof p.id === 'string' && p.id.trim().length > 0);
    }
  } catch {}

  if (pedidos.length > 0) {
    const mapa = new Map<string, string>();
    comprovantes.forEach((c) => mapa.set(c.pedidoId, String(c.codigoEntregaPin).trim()));
    let hidratou = false;
    for (const ped of pedidos) {
      const pid = String(ped.id || '').trim();
      const pin = String(ped.codigoEntregaPin || '').trim();
      if (pid && pin.length >= 4 && !mapa.has(pid)) {
        mapa.set(pid, pin);
        hidratou = true;
      }
    }
    if (hidratou) {
      comprovantes = Array.from(mapa.entries())
        .map(([pedidoId, codigoEntregaPin]) => ({ pedidoId, codigoEntregaPin }))
        .slice(0, 30);
      try {
        localStorage.setItem(chComp, JSON.stringify(comprovantes));
      } catch {}
    }
  }

  return { comprovantes, pedidos };
}

function obterMetaStatusRastreioCliente(pedido: PedidoDelivery) {
  if (pedido.status === 'cancelado') {
    return {
      badge: 'Pedido Cancelado',
      titulo: 'Pedido Cancelado',
      subtitulo: pedido.motivoCancelamento || 'Cancelado pelo estabelecimento',
      badgeClass: 'text-red-600',
      iconWrapClass: 'bg-red-100 text-red-600 border-red-200',
    };
  }
  if (pedido.status === 'em_separacao') {
    return {
      badge: '🔥 Pedido em Preparação!',
      titulo: 'Seu Pedido Está Sendo Preparado',
      subtitulo: 'A loja aceitou seu pedido e já está separando os itens.',
      badgeClass: 'text-amber-700',
      iconWrapClass: 'bg-amber-100 text-amber-700 border-amber-200',
    };
  }
  if (pedido.status === 'pronto') {
    const ehRetirada = pedido.tipo_pedido === 'retirada';
    return {
      badge: ehRetirada ? '📦 Pronto para Retirada!' : '📦 Pedido Pronto!',
      titulo: ehRetirada ? 'Pedido Pronto no Balcão!' : 'Pedido Separado e Embalado',
      subtitulo: ehRetirada
        ? 'Você já pode retirar na loja apresentando o PIN abaixo.'
        : 'Pedido pronto e aguardando a saída do entregador.',
      badgeClass: 'text-teal-700',
      iconWrapClass: 'bg-teal-100 text-teal-700 border-teal-200',
    };
  }
  if (pedido.status === 'saiu_para_entrega') {
    if (pedido.chegouAoEndereco) {
      return {
        badge: '📍 Entregador Chegou no Endereço!',
        titulo: 'O Entregador Chegou!',
        subtitulo: pedido.entregadorNome
          ? `${pedido.entregadorNome} está no local. Informe o PIN abaixo para receber.`
          : 'O entregador está no seu endereço! Informe o PIN abaixo para receber.',
        badgeClass: 'text-purple-700',
        iconWrapClass: 'bg-purple-100 text-purple-700 border-purple-200',
      };
    }
    return {
      badge: '🛵 Pedido Despachado — A Caminho!',
      titulo: 'Motoboy a Caminho!',
      subtitulo: pedido.entregadorNome
        ? `Entregador: ${pedido.entregadorNome} está levando seu pedido.`
        : 'Seu pedido saiu para entrega e está a caminho do seu endereço.',
      badgeClass: 'text-purple-700',
      iconWrapClass: 'bg-purple-100 text-purple-700 border-purple-200',
    };
  }
  if (pedido.status === 'entregue') {
    return {
      badge: '✅ Pedido Entregue com Sucesso!',
      titulo: 'Entrega Concluída!',
      subtitulo: 'Pedido entregue e confirmado com segurança. Obrigado!',
      badgeClass: 'text-emerald-700',
      iconWrapClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    };
  }
  return {
    badge: '⏳ Aguardando Confirmação da Loja',
    titulo: 'Pedido Recebido com Sucesso!',
    subtitulo: 'Aguardando a loja aceitar e iniciar o preparo (atualiza automaticamente).',
    badgeClass: 'text-emerald-700',
    iconWrapClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  };
}

export const CardapioClienteDeliveryModal: React.FC<CardapioClienteDeliveryModalProps> = ({
  visivel,
  onFechar,
  estoque = [],
  loja,
  configDelivery: configDeliveryProp,
  onCriarPedido,
  onAtualizarPedidoCliente,
  pedidosExistentes = [],
  onTrocarParaFuncionario,
  modoTelaCheia = false,
  obterFotoProduto,
  obterNomeProduto,
  carregando = false,
}) => {
  const configDelivery = configDeliveryProp ?? DEFAULT_CONFIG_DELIVERY;
  const lojaScopeId = String(loja?.id || 'loja_matriz_01').trim();
  const chaveComprovantes = `delivery_meus_comprovantes_${lojaScopeId}`;
  const chaveMeusPedidosLocal = `delivery_meus_pedidos_${lojaScopeId}`;
  const chaveNomeCliente = `delivery_cliente_nome_${lojaScopeId}`;
  const chaveTelefoneCliente = `delivery_cliente_telefone_${lojaScopeId}`;
  const chaveEnderecoCliente = `delivery_cliente_endereco_${lojaScopeId}`;
  const chaveBairroCliente = `delivery_bairro_selecionado_${lojaScopeId}`;
  const chaveUltimoPedidoId = `delivery_ultimo_pedido_id_${lojaScopeId}`;

  // Etapa atual: 'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos'
  const [etapa, setEtapa] = useState<'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos'>('vitrine');

  // QR Code da mesa (?mesa=N)
  const mesaQrNumero = useMemo<number | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const m = Number(new URLSearchParams(window.location.search).get('mesa'));
      return Number.isFinite(m) && m >= 1 && m <= 500 ? Math.round(m) : null;
    } catch {
      return null;
    }
  }, []);

  // Tipo de Pedido: 'delivery', 'retirada' ou 'mesa'
  const [tipoPedido, setTipoPedido] = useState<'delivery' | 'retirada' | 'mesa'>(() =>
    mesaQrNumero ? 'mesa' : 'delivery'
  );
  const [mesaNumeroInput, setMesaNumeroInput] = useState<string>(() =>
    mesaQrNumero ? String(mesaQrNumero) : ''
  );
  const [chamandoGarcomStatus, setChamandoGarcomStatus] = useState<string | null>(null);
  const [cupomInput, setCupomInput] = useState('');
  const [cupomAplicado, setCupomAplicado] = useState<CupomDescontoDelivery | null>(null);
  const [erroCupom, setErroCupom] = useState<string | null>(null);
  const [usarCashback, setUsarCashback] = useState(false);
  const [modoAgendamento, setModoAgendamento] = useState<'agora' | 'agendar'>('agora');
  const [dataAgendamento, setDataAgendamento] = useState('');
  const [horaAgendamento, setHoraAgendamento] = useState('');
  const [enviandoAvaliacao, setEnviandoAvaliacao] = useState(false);
  const [avaliacoesEnviadasLocal, setAvaliacoesEnviadasLocal] = useState<Record<string, number>>({});

  // Comprovantes exclusivos deste aparelho para esta loja (id + PIN) — impede qualquer acesso a pedidos de outros clientes ou de outras lojas
  const [meusComprovantes, setMeusComprovantes] = useState<ComprovantePedidoCliente[]>(() => {
    return carregarDadosIsoladosCliente(lojaScopeId).comprovantes;
  });

  // Pedido ativo em acompanhamento e pedidos exclusivos deste cliente nesta loja
  const [pedidoAtivoRastreio, setPedidoAtivoRastreio] = useState<PedidoDelivery | null>(null);
  const [pedidosLocaisSync, setPedidosLocaisSync] = useState<PedidoDelivery[]>(() => {
    return carregarDadosIsoladosCliente(lojaScopeId).pedidos;
  });
  const [sincronizandoPedidos, setSincronizandoPedidos] = useState(false);
  const [ultimaAtualizacaoRastreio, setUltimaAtualizacaoRastreio] = useState<number | null>(null);

  const meusComprovantesRef = useRef<ComprovantePedidoCliente[]>(meusComprovantes);
  useEffect(() => {
    meusComprovantesRef.current = meusComprovantes;
  }, [meusComprovantes]);

  const pedidosLocaisSyncRef = useRef<PedidoDelivery[]>(pedidosLocaisSync);
  useEffect(() => {
    pedidosLocaisSyncRef.current = pedidosLocaisSync;
  }, [pedidosLocaisSync]);

  const sincronizandoPedidosRef = useRef(false);

  // Controles de envio, cancelamento e Política/LGPD
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [pedidoParaCancelarCliente, setPedidoParaCancelarCliente] = useState<PedidoDelivery | null>(null);
  const [motivoCancelamentoCliente, setMotivoCancelamentoCliente] = useState('');
  const [cancelandoPedidoCliente, setCancelandoPedidoCliente] = useState(false);
  const [modalPrivacidadeVisivel, setModalPrivacidadeVisivel] = useState(false);
  const [confirmandoExclusaoDados, setConfirmandoExclusaoDados] = useState(false);
  const [excluindoDadosCliente, setExcluindoDadosCliente] = useState(false);
  const [avisoPrivacidadeResultado, setAvisoPrivacidadeResultado] = useState<string | null>(null);
  const [tentativaFotoCardapio, setTentativaFotoCardapio] = useState<Record<string, number>>({});
  const [pixOnlineDelivery, setPixOnlineDelivery] = useState<{ ativo: boolean; provedorNome: string }>({
    ativo: false,
    provedorNome: '',
  });
  const [cobrancaDeliveryPix, setCobrancaDeliveryPix] = useState<CobrancaPixOnlineAtiva | null>(null);
  const [carregandoCobrancaDeliveryPix, setCarregandoCobrancaDeliveryPix] = useState(false);
  const [erroCobrancaDeliveryPix, setErroCobrancaDeliveryPix] = useState<string | null>(null);
  const [pixCopiaColaCopiado, setPixCopiaColaCopiado] = useState(false);
  const pixDeliveryConfirmadoRef = useRef<string>('');

  const pedidoPertenceAEsteEscopo = (p?: PedidoDelivery | null): boolean => {
    if (!p || !p.id) return false;
    const pLoja = String(p.lojaId || '').trim().toLowerCase();
    if (!pLoja) return false;
    if (pLoja === lojaScopeId.toLowerCase()) return true;
    const slugAtual = String(loja?.slug || '').trim().toLowerCase();
    const slugCanonico = loja ? obterSlugCanonicoLoja(loja).toLowerCase() : '';
    return Boolean(
      (slugAtual && pLoja === slugAtual) || (slugCanonico && pLoja === slugCanonico)
    );
  };

  const atualizarPedidosPropriosLocal = (lista: PedidoDelivery[]) => {
    const mapaComprovantes = new Map<string, string>();
    meusComprovantesRef.current.forEach((c) => {
      if (c?.pedidoId && c?.codigoEntregaPin) {
        mapaComprovantes.set(c.pedidoId, String(c.codigoEntregaPin).trim());
      }
    });
    const filtradosServidor = (lista || []).filter((p) => {
      if (!pedidoPertenceAEsteEscopo(p)) return false;
      const pinComp = mapaComprovantes.get(p.id);
      return Boolean(pinComp && pinComp === String(p.codigoEntregaPin || '').trim());
    });

    const mapaMesclado = new Map<string, PedidoDelivery>();
    const agoraMs = Date.now();
    for (const pLocal of pedidosLocaisSyncRef.current || []) {
      if (!pedidoPertenceAEsteEscopo(pLocal)) continue;
      const pinComp = mapaComprovantes.get(pLocal.id);
      if (!pinComp || pinComp !== String(pLocal.codigoEntregaPin || '').trim()) continue;
      const idadeMs = agoraMs - Number(pLocal.timestamp || 0);
      if (idadeMs >= 0 && idadeMs < 60_000) {
        mapaMesclado.set(pLocal.id, pLocal);
      }
    }
    for (const pServ of filtradosServidor) {
      mapaMesclado.set(pServ.id, pServ);
    }

    const consolidados = Array.from(mapaMesclado.values()).sort(
      (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
    );
    pedidosLocaisSyncRef.current = consolidados;
    setPedidosLocaisSync(consolidados);
    try {
      localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(consolidados));
    } catch {}
    setPedidoAtivoRastreio((prev) => {
      if (!prev) return prev;
      const atualizado = consolidados.find((p) => p.id === prev.id);
      return atualizado || prev;
    });
    setUltimaAtualizacaoRastreio(Date.now());
  };

  const sincronizarMeusPedidosAgora = async (exibirSpinner = false) => {
    const comprovantesAtuais = meusComprovantesRef.current;
    if (!visivel || !lojaScopeId || comprovantesAtuais.length === 0) return;
    if (sincronizandoPedidosRef.current) return;
    sincronizandoPedidosRef.current = true;
    if (exibirSpinner) setSincronizandoPedidos(true);
    try {
      const res = await consultarMeusPedidosClienteServidor(lojaScopeId, comprovantesAtuais);
      if (!res.sucesso || res.fallbackLocal) return;
      atualizarPedidosPropriosLocal(res.pedidos);
    } finally {
      sincronizandoPedidosRef.current = false;
      if (exibirSpinner) setSincronizandoPedidos(false);
    }
  };

  // Recarrega os dados isolados quando trocar de loja
  useEffect(() => {
    const { comprovantes, pedidos } = carregarDadosIsoladosCliente(lojaScopeId);
    meusComprovantesRef.current = comprovantes;
    pedidosLocaisSyncRef.current = pedidos;
    setMeusComprovantes(comprovantes);
    setPedidosLocaisSync(pedidos);
    setPedidoAtivoRastreio(null);
    setCobrancaDeliveryPix(null);
    setErroCobrancaDeliveryPix(null);
  }, [lojaScopeId]);

  // Verifica se a loja ativa tem PIX Automático habilitado para Delivery
  useEffect(() => {
    if (!visivel || !lojaScopeId) return;
    let ativoEffect = true;
    void obterStatusPixOnlineDeliveryPublico(lojaScopeId).then((res) => {
      if (!ativoEffect) return;
      setPixOnlineDelivery({
        ativo: Boolean(res.ativoNoDelivery),
        provedorNome: String(res.provedorNome || ''),
      });
    });
    return () => {
      ativoEffect = false;
    };
  }, [visivel, lojaScopeId]);

  const possuiPedidoEmAndamento = useMemo(
    () =>
      pedidosLocaisSync.some((p) =>
        ['pendente', 'em_separacao', 'pronto', 'saiu_para_entrega'].includes(String(p?.status || ''))
      ),
    [pedidosLocaisSync]
  );

  // Sincroniza EXCLUSIVAMENTE os pedidos do próprio cliente via /api/cliente-delivery (exige lojaId + pedidoId + PIN)
  useEffect(() => {
    if (!visivel || !lojaScopeId || meusComprovantes.length === 0) return;
    let ativo = true;
    const buscarProprios = async () => {
      if (!ativo) return;
      await sincronizarMeusPedidosAgora(false);
    };
    void buscarProprios();

    const intervaloMs =
      etapa === 'rastreio' || etapa === 'meus_pedidos'
        ? 3000
        : possuiPedidoEmAndamento
        ? 6000
        : 0;
    const interval = intervaloMs > 0 ? window.setInterval(buscarProprios, intervaloMs) : null;

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void buscarProprios();
      }
    };
    const handleFocusOrOnline = () => {
      void buscarProprios();
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocusOrOnline);
      window.addEventListener('online', handleFocusOrOnline);
    }

    return () => {
      ativo = false;
      if (interval) window.clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocusOrOnline);
        window.removeEventListener('online', handleFocusOrOnline);
      }
    };
  }, [visivel, lojaScopeId, etapa, meusComprovantes, possuiPedidoEmAndamento]);

  // Busca e categoria
  const [busca, setBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string>('todos');
  const [indiceBannerPromo, setIndiceBannerPromo] = useState<number>(0);
  const [produtoFoodCustomizandoCardapio, setProdutoFoodCustomizandoCardapio] = useState<ItemEstoque | null>(null);
  const ehFoodService = loja?.segmentoLoja === 'food_service';

  const produtoTemMontagemFood = (p?: ItemEstoque | null): boolean =>
    Boolean(
      p &&
        (p.isCustomizavel ||
          (Array.isArray(p.tamanhosFood) && p.tamanhosFood.length > 0) ||
          (Array.isArray(p.bordasFood) && p.bordasFood.length > 0) ||
          (Array.isArray(p.adicionaisFood) && p.adicionaisFood.length > 0) ||
          (Array.isArray(p.gruposAdicionaisFood) && p.gruposAdicionaisFood.length > 0))
    );

  const promocoesVigentesTodas = useMemo(
    () => filtrarPromocoesBannerVigentes(configDelivery?.promocoesBanner),
    [configDelivery?.promocoesBanner]
  );

  const promocoesBannerVigentes = useMemo(
    () => promocoesVigentesTodas.filter((p) => p.exibicao !== 'carrossel'),
    [promocoesVigentesTodas]
  );

  const promocoesCarrosselVigentes = useMemo<PromocaoBannerDelivery[]>(() => {
    const base = promocoesVigentesTodas.filter((p) => p.exibicao === 'carrossel');
    const codigosExistentes = new Set(
      base.map((p) => String(p.codigoProdutoVinculado || '').trim()).filter(Boolean)
    );
    const extrasFood: PromocaoBannerDelivery[] = [];
    const vistos = new Set<string>();
    (estoque || []).forEach((p) => {
      if (!p || p.ativoFood === false || !isPromocaoFoodAtiva(p)) return;
      const cod = String(p.codigo || '').trim();
      if (!cod || codigosExistentes.has(cod) || vistos.has(cod)) return;
      vistos.add(cod);
      extrasFood.push({
        id: `foodpromo_${cod}`,
        ativo: true,
        titulo: p.nome,
        precoOriginal: Number(p.preco_venda || 0),
        precoPromocional: Number(p.precoPromocionalFood || 0),
        codigoProdutoVinculado: cod,
        imagemUrl: p.foto,
        exibicao: 'carrossel',
        dataInicio: p.promocaoFoodInicio || undefined,
        dataFim: p.promocaoFoodAte || undefined,
      });
    });
    return [...base, ...extrasFood];
  }, [promocoesVigentesTodas, estoque]);

  const mapaPromoCarrosselPorCodigo = useMemo(() => {
    const mapa = new Map<string, (typeof promocoesCarrosselVigentes)[number]>();
    promocoesCarrosselVigentes.forEach((p) => {
      const cod = String(p.codigoProdutoVinculado || '').trim();
      if (cod && !mapa.has(cod)) {
        mapa.set(cod, p);
      }
    });
    return mapa;
  }, [promocoesCarrosselVigentes]);

  useEffect(() => {
    if (promocoesBannerVigentes.length <= 1) {
      setIndiceBannerPromo(0);
      return;
    }
    const timer = window.setInterval(() => {
      setIndiceBannerPromo((prev) => (prev + 1) % promocoesBannerVigentes.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [promocoesBannerVigentes.length]);

  // Lista de bairros/rotas disponíveis para cálculo de taxa (prioriza rotas configuradas na loja)
  const rotasConfiguradas = useMemo(() => {
    if (Array.isArray(configDelivery?.taxasBairro) && configDelivery.taxasBairro.length > 0) {
      return configDelivery.taxasBairro.filter((r) => r && r.ativo !== false);
    }
    if (Array.isArray(loja?.taxas_bairro) && loja.taxas_bairro.length > 0) {
      return loja.taxas_bairro.filter((r) => r && r.ativo !== false);
    }
    return [];
  }, [configDelivery?.taxasBairro, loja?.taxas_bairro]);

  const temTaxasPorBairro = rotasConfiguradas.length > 0;
  const listaBairros = useMemo(() => {
    if (temTaxasPorBairro) {
      return rotasConfiguradas;
    }
    return BAIRROS_PADRAO;
  }, [temTaxasPorBairro, rotasConfiguradas]);

  // Bairro Selecionado (ID ou Nome) — isolado por loja e em branco na 1ª visita
  const [bairroSelecionadoId, setBairroSelecionadoId] = useState<string>(() => {
    try {
      return localStorage.getItem(chaveBairroCliente) || '';
    } catch {
      return '';
    }
  });

  // Endereço de entrega do cliente com persistência isolada por loja
  const [endereco, setEndereco] = useState<{
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    referencia: string;
    latitude?: number;
    longitude?: number;
    precisao?: number;
  }>(() => {
    try {
      const salvo = localStorage.getItem(chaveEnderecoCliente);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (parsed && typeof parsed === 'object') {
          return {
            logradouro: parsed.logradouro || '',
            numero: parsed.numero || '',
            complemento: parsed.complemento || '',
            bairro: parsed.bairro || '',
            cidade: parsed.cidade || loja?.cidade || 'São Paulo',
            referencia: parsed.referencia || '',
            ...(typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number'
              ? { latitude: parsed.latitude, longitude: parsed.longitude, precisao: parsed.precisao }
              : {}),
          };
        }
      }
    } catch {}
    return {
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: loja?.cidade || 'São Paulo',
      referencia: '',
    };
  });
  const [capturandoGps, setCapturandoGps] = useState(false);
  const [erroGps, setErroGps] = useState<string | null>(null);

  const handleCapturarLocalizacaoCliente = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErroGps('Seu navegador não suporta localização pelo mapa.');
      return;
    }
    setCapturandoGps(true);
    setErroGps(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setEndereco((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          precisao: Math.round(pos.coords.accuracy || 0),
        }));
        setCapturandoGps(false);
      },
      (err) => {
        setCapturandoGps(false);
        if (err.code === 1) {
          setErroGps('Permissão de localização negada. Libere o GPS no navegador se quiser enviar o mapa.');
        } else {
          setErroGps('Não foi possível obter sua localização agora. Você pode finalizar normalmente pelo endereço escrito.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  // Dados do cliente (isolados por loja — nunca preenche com pedido de outro cliente)
  const [nomeCliente, setNomeCliente] = useState(() => {
    try {
      return localStorage.getItem(chaveNomeCliente) || '';
    } catch {
      return '';
    }
  });

  const [telefoneCliente, setTelefoneCliente] = useState(() => {
    try {
      return localStorage.getItem(chaveTelefoneCliente) || '';
    } catch {
      return '';
    }
  });

  const [observacaoGeral, setObservacaoGeral] = useState('');

  // Carrinho do cliente
  const [carrinho, setCarrinho] = useState<Record<string, ItemCarrinhoCliente>>({});

  // Forma de pagamento
  const [formaPagamento, setFormaPagamento] = useState<'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro'>('pix');
  const [trocoPara, setTrocoPara] = useState<string>('');
  const [pixCopiado, setPixCopiado] = useState(false);

  // Calcula a taxa de entrega baseada em faixa de raio GPS (km), bairro ou taxa fixa
  const infoTaxaKm = useMemo(() => {
    if (tipoPedido !== 'delivery') return null;
    const latLoja = configDelivery?.enderecoLoja?.latitude;
    const lngLoja = configDelivery?.enderecoLoja?.longitude;
    const latCli = endereco.latitude;
    const lngCli = endereco.longitude;
    if (
      typeof latLoja === 'number' &&
      typeof lngLoja === 'number' &&
      typeof latCli === 'number' &&
      typeof lngCli === 'number' &&
      Array.isArray(configDelivery?.faixasTaxaKm) &&
      configDelivery.faixasTaxaKm.length > 0
    ) {
      const distKm = calcularDistanciaKmHaversine(latLoja, lngLoja, latCli, lngCli);
      return calcularTaxaPorFaixaKm(distKm, configDelivery.faixasTaxaKm, configDelivery.raioMaximoKm);
    }
    return null;
  }, [
    tipoPedido,
    configDelivery?.enderecoLoja?.latitude,
    configDelivery?.enderecoLoja?.longitude,
    configDelivery?.faixasTaxaKm,
    configDelivery?.raioMaximoKm,
    endereco.latitude,
    endereco.longitude,
  ]);

  const taxaEntregaBaseCalculada = useMemo(() => {
    if (tipoPedido === 'retirada' || tipoPedido === 'mesa') return 0;
    if (infoTaxaKm && infoTaxaKm.dentroDoRaio) {
      if (infoTaxaKm.taxa !== null) {
        return infoTaxaKm.taxa;
      }
      if (Number(configDelivery?.taxaPorKm || 0) > 0 && infoTaxaKm.distanciaKm >= 0) {
        return Number((infoTaxaKm.distanciaKm * Number(configDelivery.taxaPorKm)).toFixed(2));
      }
    }
    if (!temTaxasPorBairro) {
      return Number(configDelivery?.taxaEntregaFixa ?? loja?.taxa_entrega ?? 0) || 0;
    }
    const porId = bairroSelecionadoId
      ? listaBairros.find((b) => b.id === bairroSelecionadoId)
      : undefined;
    if (porId) return Number(porId.taxa ?? porId.valor) || 0;
    const bairroTexto = (endereco.bairro || '').trim().toLowerCase();
    if (bairroTexto) {
      const porNome = listaBairros.find(
        (b) => (b.nome || b.bairro || '').trim().toLowerCase() === bairroTexto
      );
      if (porNome) return Number(porNome.taxa ?? porNome.valor) || 0;
    }
    // Sem bairro selecionado na 1ª visita: não assume taxa aleatória
    return 0;
  }, [
    tipoPedido,
    infoTaxaKm,
    temTaxasPorBairro,
    listaBairros,
    bairroSelecionadoId,
    endereco.bairro,
    configDelivery,
    loja,
  ]);
  const taxaEntregaCalculada = taxaEntregaBaseCalculada;

  // Se o endereço já tiver bairro salvo, sincroniza o dropdown com o ID correto sem pré-selecionar o 1º bairro automaticamente
  useEffect(() => {
    if (!temTaxasPorBairro) return;
    const selecionadoObj = listaBairros.find((b) => b.id === bairroSelecionadoId);
    const selecionadoEhOutro = Boolean(
      (selecionadoObj?.nome || selecionadoObj?.bairro || '').toLowerCase().includes('outro')
    );
    if (selecionadoEhOutro) return;

    if (endereco.bairro && listaBairros.length > 0) {
      const match = listaBairros.find(
        (b) =>
          (b.nome || b.bairro || '').trim().toLowerCase() ===
          (endereco.bairro || '').trim().toLowerCase()
      );
      if (match && match.id && match.id !== bairroSelecionadoId) {
        setBairroSelecionadoId(match.id);
      }
    }
  }, [temTaxasPorBairro, endereco.bairro, listaBairros, bairroSelecionadoId]);

  // Altera o bairro selecionado e atualiza o endereço com segurança
  const handleAlterarBairro = (novoId: string) => {
    setBairroSelecionadoId(novoId);
    if (!novoId) {
      try {
        localStorage.removeItem(chaveBairroCliente);
      } catch {}
      setEndereco((prev: any) => {
        const atualizado = { ...prev, bairro: '' };
        try {
          if (atualizado.logradouro || atualizado.numero || atualizado.complemento || atualizado.referencia) {
            localStorage.setItem(chaveEnderecoCliente, JSON.stringify(atualizado));
          } else {
            localStorage.removeItem(chaveEnderecoCliente);
          }
        } catch {}
        return atualizado;
      });
      return;
    }
    try {
      localStorage.setItem(chaveBairroCliente, novoId);
    } catch {}
    const bairroObj = listaBairros.find((b) => b.id === novoId);
    const nomeBairro = bairroObj?.nome || bairroObj?.bairro || '';
    if (nomeBairro.toLowerCase().includes('outro')) {
      setEndereco((prev: any) => {
        const atualizado = { ...prev, bairro: '' };
        try {
          localStorage.setItem(chaveEnderecoCliente, JSON.stringify(atualizado));
        } catch {}
        return atualizado;
      });
    } else if (nomeBairro) {
      setEndereco((prev: any) => {
        const atualizado = { ...prev, bairro: nomeBairro };
        try {
          localStorage.setItem(chaveEnderecoCliente, JSON.stringify(atualizado));
        } catch {}
        return atualizado;
      });
    }
  };

  // AUTO-SALVAMENTO EM TEMPO REAL (isolado por loja; limpa chave quando campo fica vazio)
  useEffect(() => {
    try {
      if (nomeCliente && nomeCliente.trim()) {
        localStorage.setItem(chaveNomeCliente, nomeCliente);
      } else {
        localStorage.removeItem(chaveNomeCliente);
      }
    } catch {}
  }, [nomeCliente, chaveNomeCliente]);

  useEffect(() => {
    try {
      if (telefoneCliente && telefoneCliente.trim()) {
        localStorage.setItem(chaveTelefoneCliente, telefoneCliente);
      } else {
        localStorage.removeItem(chaveTelefoneCliente);
      }
    } catch {}
  }, [telefoneCliente, chaveTelefoneCliente]);

  useEffect(() => {
    try {
      if (
        endereco &&
        (endereco.logradouro || endereco.numero || endereco.bairro || endereco.complemento || endereco.referencia)
      ) {
        localStorage.setItem(chaveEnderecoCliente, JSON.stringify(endereco));
      } else {
        localStorage.removeItem(chaveEnderecoCliente);
      }
    } catch {}
  }, [endereco, chaveEnderecoCliente]);

  useEffect(() => {
    try {
      if (bairroSelecionadoId) {
        localStorage.setItem(chaveBairroCliente, bairroSelecionadoId);
      } else {
        localStorage.removeItem(chaveBairroCliente);
      }
    } catch {}
  }, [bairroSelecionadoId, chaveBairroCliente]);

  // Restaura dados APENAS de pedidos pertencentes ao próprio aparelho (comprovante id + PIN)
  useEffect(() => {
    try {
      const ultimoPedidoId = localStorage.getItem(chaveUltimoPedidoId);
      if (meusComprovantes.length === 0 || pedidosLocaisSync.length === 0) return;
      const compMap = new Map(meusComprovantes.map((c) => [c.pedidoId, c.codigoEntregaPin]));
      const pedidosProprios = pedidosLocaisSync.filter(
        (p) => p && String(p.lojaId || '') === lojaScopeId && compMap.get(p.id) === String(p.codigoEntregaPin || '')
      );
      if (pedidosProprios.length === 0) return;

      const pedidoAnterior =
        pedidosProprios.find((p) => ultimoPedidoId && p.id === ultimoPedidoId) || pedidosProprios[0];

      if (pedidoAnterior && pedidoAnterior.cliente) {
        if (!nomeCliente && pedidoAnterior.cliente.nome) {
          setNomeCliente(pedidoAnterior.cliente.nome);
        }
        if (!telefoneCliente && pedidoAnterior.cliente.telefone) {
          setTelefoneCliente(pedidoAnterior.cliente.telefone);
        }
        if (
          (!endereco.logradouro || !endereco.numero) &&
          pedidoAnterior.enderecoEntrega &&
          pedidoAnterior.tipo_pedido !== 'retirada' &&
          pedidoAnterior.enderecoEntrega.logradouro !== 'Retirada no Balcão da Loja'
        ) {
          const endAnt = pedidoAnterior.enderecoEntrega;
          setEndereco((prev: any) => ({
            logradouro: prev.logradouro || endAnt.logradouro || '',
            numero: prev.numero || endAnt.numero || '',
            complemento: prev.complemento || endAnt.complemento || '',
            bairro: prev.bairro || endAnt.bairro || '',
            cidade: prev.cidade || endAnt.cidade || loja?.cidade || 'São Paulo',
            referencia: prev.referencia || endAnt.referencia || '',
          }));
        }
      }
    } catch (e) {
      console.warn('Erro ao restaurar histórico próprio:', e);
    }
  }, [pedidosLocaisSync, meusComprovantes, lojaScopeId]);

  // Agrupa produtos por código de barras e nome normalizado (nunca duplica por lote diferente),
  // desconta quantidades já reservadas em pedidos pendentes e oculta esgotados
  const [minutoAtualTick, setMinutoAtualTick] = useState<number>(() => Math.floor(Date.now() / 60000));
  const cfgAcrescimoAtivo = Boolean(resolverConfigAcrescimoHorario(loja, configDelivery)?.ativo);

  useEffect(() => {
    if (!cfgAcrescimoAtivo) return;
    setMinutoAtualTick(Math.floor(Date.now() / 60000));
    const timer = window.setInterval(() => {
      setMinutoAtualTick(Math.floor(Date.now() / 60000));
    }, 60000);
    return () => window.clearInterval(timer);
  }, [cfgAcrescimoAtivo]);

  const estoqueAgrupado = useMemo(() => {
    const mapaPorCodigo = new Map<string, ItemEstoque>();
    const mapaNomeParaChave = new Map<string, string>();
    const hojeIso = obterDataLocalISO();

    // Soma quantidades já reservadas em pedidos pendentes (aguardando aceite do caixa) para impedir venda dupla da última unidade
    const reservadoPendentePorCodigo = new Map<string, number>();
    const reservadoPendentePorNome = new Map<string, number>();

    const listaPedidosParaReserva: PedidoDelivery[] = (() => {
      const mapaPed = new Map<string, PedidoDelivery>();
      (pedidosExistentes || []).forEach((p) => {
        if (p && p.id) mapaPed.set(p.id, p);
      });
      if (typeof window !== 'undefined' && loja?.id) {
        try {
          const salvos = localStorage.getItem(`pedidos_delivery_${loja.id}`);
          if (salvos) {
            const parsed = JSON.parse(salvos);
            if (Array.isArray(parsed)) {
              const limiteRecenteMs = Date.now() - 2 * 60 * 60 * 1000;
              parsed.forEach((p: PedidoDelivery) => {
                // Só considera reservas locais recentes (últimas 2h) para evitar estoque preso de pedidos antigos
                if (p && p.id && !mapaPed.has(p.id) && (p.timestamp || 0) >= limiteRecenteMs) {
                  mapaPed.set(p.id, p);
                }
              });
            }
          }
        } catch {}
      }
      return Array.from(mapaPed.values());
    })();

    listaPedidosParaReserva.forEach((ped) => {
      if (!ped || ped.status !== 'pendente') return;
      (ped.itens || []).forEach((it) => {
        const qtdPed = Math.max(0, Number(it.quantidade) || 0);
        if (qtdPed <= 0) return;
        const cod = String(it.codigo || '').trim();
        const nome = String(it.nome || '').trim().toLowerCase();
        if (cod) {
          reservadoPendentePorCodigo.set(cod, (reservadoPendentePorCodigo.get(cod) || 0) + qtdPed);
        } else if (nome) {
          reservadoPendentePorNome.set(nome, (reservadoPendentePorNome.get(nome) || 0) + qtdPed);
        }
      });
    });

    const codigosOcultosSet = new Set(
      (configDelivery?.codigosOcultosCardapio || [])
        .map((c) => String(c || '').trim().toLowerCase())
        .filter(Boolean)
    );

    estoque.forEach((p) => {
      if (!p) return;
      const codLimpo = String(p.codigo || p.codigo_barras || '').trim();
      const codBarrasLimpo = String(p.codigo_barras || '').trim().toLowerCase();
      if (
        (codLimpo && codigosOcultosSet.has(codLimpo.toLowerCase())) ||
        (codBarrasLimpo && codigosOcultosSet.has(codBarrasLimpo))
      ) {
        return;
      }
      const nomeResolvido = (obterNomeProduto ? obterNomeProduto(codLimpo, p.nome) : p.nome || '').trim();
      const fotoResolvida = (obterFotoProduto ? obterFotoProduto(codLimpo, p.foto) : p.foto || '').trim();
      const nomeChave = nomeResolvido.toLowerCase();

      const isIlimitado = ehProdutoEstoqueIlimitado(p);
      // Se o lote estiver vencido (e não for produção contínua/ilimitado), não soma como saldo disponível para o cliente
      const loteVencido = !isIlimitado && p.validade && p.validade < hojeIso;
      const qtdValidaLote = loteVencido ? 0 : Math.max(0, Number(p.quantidade) || 0);

      // Determina chave única (une lotes de mesmo código ou de mesmo nome exato)
      let chave = codLimpo || nomeChave;
      if (!chave) return;
      if (!mapaPorCodigo.has(chave) && nomeChave && mapaNomeParaChave.has(nomeChave)) {
        chave = mapaNomeParaChave.get(nomeChave)!;
      }

      const existente = mapaPorCodigo.get(chave);
      if (!existente) {
        mapaPorCodigo.set(chave, {
          ...p,
          codigo: codLimpo || p.codigo,
          nome: nomeResolvido || p.nome,
          foto: fotoResolvida || p.foto,
          preco_venda: Number(p.preco_venda) || 0,
          preco_custo: Number(p.preco_custo) || 0,
          quantidade: isIlimitado ? 99999 : qtdValidaLote,
          estoqueIlimitado: isIlimitado,
        });
        if (nomeChave) {
          mapaNomeParaChave.set(nomeChave, chave);
        }
      } else {
        const ilimitadoCombinado = Boolean(ehProdutoEstoqueIlimitado(existente) || isIlimitado);
        mapaPorCodigo.set(chave, {
          ...existente,
          nome: existente.nome || nomeResolvido,
          foto: existente.foto || fotoResolvida,
          preco_venda: Number(existente.preco_venda) > 0 ? Number(existente.preco_venda) : (Number(p.preco_venda) || 0),
          quantidade: ilimitadoCombinado
            ? 99999
            : (Number(existente.quantidade) || 0) + qtdValidaLote,
          estoqueIlimitado: ilimitadoCombinado,
          tipoCadastro: existente.tipoCadastro || p.tipoCadastro,
        });
      }
    });

    // Subtrai reservas de pedidos pendentes e filtra produtos esgotados (saldo <= 0)
    // Regra absoluta: produtos zerados SEMPRE somem do cardápio do cliente, mesmo se a loja permitir venda sem estoque no PDV
    const cfgAcrescimo = resolverConfigAcrescimoHorario(loja, configDelivery);
    const aplicarAcrescimoDelivery = Boolean(cfgAcrescimo?.ativo && cfgAcrescimo.aplicarNoDelivery !== false);
    const agoraAcrescimo = new Date();

    const itensComSaldoLiquido = Array.from(mapaPorCodigo.values()).map((item) => {
      const isIlimitado = ehProdutoEstoqueIlimitado(item);
      const precoAjustado = aplicarAcrescimoDelivery
        ? calcularPrecoComAcrescimoHorario(Number(item.preco_venda) || 0, cfgAcrescimo, item.codigo, agoraAcrescimo).precoFinal
        : Number(item.preco_venda) || 0;
      if (isIlimitado) {
        return {
          ...item,
          preco_venda: precoAjustado,
        };
      }
      const cod = String(item.codigo || '').trim();
      const nome = String(item.nome || '').trim().toLowerCase();
      const reservado = (cod ? reservadoPendentePorCodigo.get(cod) : 0) || (nome ? reservadoPendentePorNome.get(nome) : 0) || 0;
      const saldoLiquido = Math.max(0, (Number(item.quantidade) || 0) - reservado);
      return {
        ...item,
        preco_venda: precoAjustado,
        quantidade: saldoLiquido,
      };
    });

    return filtrarProdutosVisiveisCardapioCliente(itensComSaldoLiquido)
      .filter((p) => p.ativoFood !== false)
      .sort((a, b) =>
        (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base', numeric: true })
      );
  }, [estoque, pedidosExistentes, loja, configDelivery, obterFotoProduto, obterNomeProduto, minutoAtualTick]);

  // Categorias únicas baseadas no estoque real (unificando maiúsculas/minúsculas e acentos)
  const categoriasDisponiveis = useMemo(
    () => agruparCategoriasUnicas(estoqueAgrupado.map((p) => p.categoria)),
    [estoqueAgrupado]
  );

  // Filtragem de produtos
  const produtosDisponiveis = useMemo(() => {
    return estoqueAgrupado.filter((p) => {
      // Busca
      if (busca.trim()) {
        const b = busca.toLowerCase().trim();
        const bNormalized = b.replace(/[.\-_]/g, ' ');
        const nome = (p.nome || '').toLowerCase();
        const nomeNormalized = nome.replace(/[.\-_]/g, ' ');
        const marca = (p.marca || '').toLowerCase();
        const cod = (p.codigo || '').toLowerCase();
        if (!nome.includes(b) && !nomeNormalized.includes(bNormalized) && !marca.includes(b) && !cod.includes(b)) {
          return false;
        }
      }

      if (!categoriaSelecionada || categoriaSelecionada === 'todos' || categoriaSelecionada === 'todas') {
        return true;
      }

      if (categoriaSelecionada === 'promocoes') {
        return (
          isPromocaoFoodAtiva(p) ||
          Boolean(mapaPromoCarrosselPorCodigo.get(String(p.codigo || '').trim())) ||
          Boolean(p.destaqueFood)
        );
      }

      return categoriaCorresponde(p.categoria, categoriaSelecionada);
    });
  }, [estoqueAgrupado, busca, categoriaSelecionada, mapaPromoCarrosselPorCodigo]);

  // Carregamento progressivo sob demanda na rolagem (Lazy Load na vitrine do cliente)
  const [limiteVisivelCliente, setLimiteVisivelCliente] = useState<number>(48);
  const sentinelaScrollClienteRef = useRef<HTMLDivElement | null>(null);

  // Reseta para 48 itens ao pesquisar ou trocar de categoria
  useEffect(() => {
    setLimiteVisivelCliente(48);
  }, [busca, categoriaSelecionada]);

  // Observer para carregar mais itens conforme o cliente rola para baixo
  useEffect(() => {
    const sentinela = sentinelaScrollClienteRef.current;
    if (!sentinela || limiteVisivelCliente >= produtosDisponiveis.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLimiteVisivelCliente((prev) =>
            prev < produtosDisponiveis.length ? Math.min(prev + 48, produtosDisponiveis.length) : prev
          );
        }
      },
      { rootMargin: '600px', threshold: 0 }
    );
    observer.observe(sentinela);
    return () => observer.disconnect();
  }, [produtosDisponiveis.length, limiteVisivelCliente]);

  const totalItensCliente = produtosDisponiveis.length;

  const produtosExibicao = useMemo(() => {
    return produtosDisponiveis.slice(0, limiteVisivelCliente);
  }, [produtosDisponiveis, limiteVisivelCliente]);

  // Chave única no carrinho (evita colisão quando produto interno não possui código ou há customizações distintas)
  const obterChaveItemCarrinho = (
    item: Pick<ItemEstoque, 'codigo' | 'nome'> & { chaveCarrinho?: string }
  ): string =>
    String(item.chaveCarrinho || '').trim() ||
    String(item.codigo || '').trim() ||
    `nome:${String(item.nome || '').trim().toLowerCase()}`;

  // Adicionar ao carrinho respeitando o estoque disponível somado dos lotes
  const handleConfirmarCustomizacaoCardapio = (res: ResultadoCustomizacaoFood) => {
    setProdutoFoodCustomizandoCardapio(null);
    const prod = res.produto;
    const isIlim = ehProdutoEstoqueIlimitado(prod);
    const maxDisponivel = isIlim ? 99999 : Math.max(0, Number(prod.quantidade) || 0);
    const codProd = String(prod.codigo || '').trim();
    if (!isIlim) {
      const qtdJaNaSacola = codProd
        ? Object.values(carrinho).reduce(
            (acc, c) =>
              String(c.item.codigo || '').trim() === codProd ? acc + (Number(c.qtd) || 0) : acc,
            0
          )
        : 0;
      if (qtdJaNaSacola + res.quantidade > maxDisponivel) {
        alert(`⚠️ Quantidade máxima disponível em estoque atingida (${maxDisponivel} un).`);
        return;
      }
    }
    const chaveUnica = `food_${prod.codigo}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const itemCustom: ItemEstoque = {
      ...prod,
      codigo: prod.codigo,
      nome: res.detalheCustomizacao
        ? `${res.nomeExibicao} (${res.detalheCustomizacao})`
        : res.nomeExibicao,
      preco_venda: res.precoUnitario,
      preco_custo: Number(prod.preco_custo || 0),
      quantidade: isIlim ? 99999 : Number(prod.quantidade || 0),
      estoqueIlimitado: isIlim,
      lote: prod.lote || 'PROD_INTERNA',
      validade: prod.validade || '2099-12-31',
    };
    (itemCustom as ItemEstoque & { chaveCarrinho?: string }).chaveCarrinho = chaveUnica;
    setCarrinho((prev) => ({
      ...prev,
      [chaveUnica]: { item: itemCustom, qtd: res.quantidade },
    }));
  };

  const adicionarAoCarrinho = (item: ItemEstoque) => {
    const isIlimitado = ehProdutoEstoqueIlimitado(item);
    const maxDisponivel = isIlimitado ? 99999 : (Number(item.quantidade) || 0);
    if (maxDisponivel <= 0) return;

    const chave = obterChaveItemCarrinho(item);
    const codItem = String(item.codigo || '').trim();
    if (!isIlimitado) {
      const totalAtualMesmoCodigo = codItem
        ? Object.values(carrinho).reduce(
            (acc, c) =>
              String(c.item.codigo || '').trim() === codItem ? acc + (Number(c.qtd) || 0) : acc,
            0
          )
        : carrinho[chave]?.qtd || 0;
      if (totalAtualMesmoCodigo >= maxDisponivel) {
        alert(`⚠️ Quantidade máxima disponível em estoque atingida (${maxDisponivel} un).`);
        return;
      }
    }
    setCarrinho((prev) => {
      const atual = prev[chave]?.qtd || 0;
      const totalPrevMesmoCodigo = codItem
        ? Object.values(prev).reduce(
            (acc, c) =>
              String(c.item.codigo || '').trim() === codItem ? acc + (Number(c.qtd) || 0) : acc,
            0
          )
        : atual;
      if (!isIlimitado && totalPrevMesmoCodigo >= maxDisponivel) {
        return prev;
      }
      return {
        ...prev,
        [chave]: { item, qtd: atual + 1 },
      };
    });
  };

  // Remover do carrinho
  const removerDoCarrinho = (chaveOuCodigo: string) => {
    setCarrinho((prev) => {
      const chave = prev[chaveOuCodigo] ? chaveOuCodigo : obterChaveItemCarrinho({ codigo: chaveOuCodigo, nome: '' });
      const atual = prev[chave]?.qtd || 0;
      if (atual <= 1) {
        const copia = { ...prev };
        delete copia[chave];
        return copia;
      }
      return {
        ...prev,
        [chave]: { ...prev[chave], qtd: atual - 1 },
      };
    });
  };

  const handleRemoverLinhaCarrinho = (chaveOuCodigo: string) => {
    setCarrinho((prev) => {
      const chave = prev[chaveOuCodigo] ? chaveOuCodigo : obterChaveItemCarrinho({ codigo: chaveOuCodigo, nome: '' });
      if (!prev[chave]) return prev;
      const copia = { ...prev };
      delete copia[chave];
      return copia;
    });
  };

  const handleRepetirPedido = (pedido: PedidoDelivery) => {
    if (!pedido || !Array.isArray(pedido.itens) || pedido.itens.length === 0) return;
    const indisponiveis: string[] = [];
    let adicionados = 0;
    setCarrinho((prev) => {
      const proximo = { ...prev };
      pedido.itens.forEach((it, idx) => {
        const cod = String(it.codigo || '').trim();
        const encontrado = estoqueAgrupado.find((p) => String(p.codigo || '').trim() === cod);
        if (!encontrado || encontrado.ativoFood === false) {
          indisponiveis.push(it.nome || cod || 'Item');
          return;
        }
        const isIlim = ehProdutoEstoqueIlimitado(encontrado);
        if (!isIlim && Number(encontrado.quantidade || 0) <= 0) {
          indisponiveis.push(it.nome || encontrado.nome);
          return;
        }
        const ehCustomizado = it.nome !== encontrado.nome;
        const precoAtualEfetivo = obterPrecoEfetivoFood(encontrado);
        const itemBase: ItemEstoque = {
          ...encontrado,
          preco_venda: ehCustomizado
            ? Math.max(Number(it.preco_unitario || 0), precoAtualEfetivo)
            : precoAtualEfetivo,
          ...(ehCustomizado ? { nome: it.nome } : {}),
        };
        if (ehCustomizado) {
          (itemBase as ItemEstoque & { chaveCarrinho?: string }).chaveCarrinho = `food_rep_${cod}_${idx}_${Date.now()}`;
        }
        const chave = obterChaveItemCarrinho(itemBase);
        const qtdAdd = Math.max(1, Number(it.quantidade) || 1);
        const atual = proximo[chave]?.qtd || 0;
        proximo[chave] = { item: itemBase, qtd: atual + qtdAdd };
        adicionados += 1;
      });
      return proximo;
    });
    if (indisponiveis.length > 0) {
      alert(
        `Os seguintes itens não estão mais disponíveis e foram ignorados:\n• ${indisponiveis.join('\n• ')}`
      );
    }
    if (adicionados > 0) {
      setEtapa('carrinho');
    }
  };

  // Cálculos do carrinho (Cupom + Compre Mais Ganhe Mais + Cashback)
  const itensCarrinho: ItemCarrinhoCliente[] = Object.values(carrinho);
  const totalItensQtd: number = itensCarrinho.reduce((acc, cur) => acc + (Number(cur.qtd) || 0), 0);
  const subtotalCarrinho: number = itensCarrinho.reduce((acc, cur) => acc + ((Number(cur.item.preco_venda) || 0) * (Number(cur.qtd) || 0)), 0);

  const validacaoCupomAtual = useMemo(() => {
    if (!cupomAplicado) return null;
    return validarAplicarCupom({
      codigo: cupomAplicado.codigo,
      cupons: configDelivery?.cuponsDesconto,
      subtotal: subtotalCarrinho,
      taxaEntrega: taxaEntregaCalculada,
      telefoneCliente,
      pedidosAnterioresCliente: pedidosLocaisSync,
    });
  }, [cupomAplicado, configDelivery?.cuponsDesconto, subtotalCarrinho, taxaEntregaCalculada, telefoneCliente, pedidosLocaisSync]);

  const descontoCupomValor = validacaoCupomAtual?.valido ? validacaoCupomAtual.descontoValor : 0;
  const cupomFreteGratis = Boolean(validacaoCupomAtual?.valido && validacaoCupomAtual.freteGratis);

  const resumoCompreGanhe = useMemo(
    () =>
      avaliarCompreGanhe({
        regras: configDelivery?.regrasCompreGanhe,
        subtotal: subtotalCarrinho,
      }),
    [configDelivery?.regrasCompreGanhe, subtotalCarrinho]
  );

  const subtotalAposDescontosBase = Math.max(
    0,
    Number((subtotalCarrinho - descontoCupomValor - resumoCompreGanhe.descontoProgressivo).toFixed(2))
  );

  const resumoCashback = useMemo(
    () =>
      calcularCashbackPedido({
        cashbackConfig: configDelivery?.cashbackConfig,
        saldosCashbackClientes: configDelivery?.saldosCashbackClientes,
        telefoneCliente,
        subtotalLiquido: subtotalAposDescontosBase,
        usarCashback,
      }),
    [configDelivery?.cashbackConfig, configDelivery?.saldosCashbackClientes, telefoneCliente, subtotalAposDescontosBase, usarCashback]
  );

  const taxaEntregaEfetiva = cupomFreteGratis ? 0 : (totalItensQtd > 0 ? (Number(taxaEntregaCalculada) || 0) : 0);
  const valorTotalFinal: number = Math.max(
    0,
    Number((subtotalAposDescontosBase - resumoCashback.cashbackUsado + taxaEntregaEfetiva).toFixed(2))
  );

  const handleAplicarCupom = () => {
    const res = validarAplicarCupom({
      codigo: cupomInput,
      cupons: configDelivery?.cuponsDesconto,
      subtotal: subtotalCarrinho,
      taxaEntrega: taxaEntregaCalculada,
      telefoneCliente,
      pedidosAnterioresCliente: pedidosLocaisSync,
    });
    if (!res.valido || !res.cupom) {
      setErroCupom(res.erro || 'Cupom inválido.');
      setCupomAplicado(null);
      return;
    }
    setCupomAplicado(res.cupom);
    setErroCupom(null);
  };

  const handleChamarGarcomMesa = async (tipo: 'garcom' | 'conta') => {
    const numMesa = mesaQrNumero || Number(mesaNumeroInput) || 0;
    if (!numMesa) return;
    setChamandoGarcomStatus('enviando');
    const res = await chamarGarcomMesaServidor(lojaScopeId, {
      mesaNumero: numMesa,
      tipo,
      clienteNome: nomeCliente.trim() || undefined,
    });
    if (res.sucesso) {
      setChamandoGarcomStatus(tipo === 'conta' ? 'Conta solicitada! O garçom já está a caminho.' : 'Garçom chamado! Aguarde um instante.');
    } else {
      setChamandoGarcomStatus(res.erro || 'Não foi possível enviar o chamado agora.');
    }
    setTimeout(() => setChamandoGarcomStatus(null), 5000);
  };

  const handleEnviarAvaliacaoPedido = async (
    pedido: PedidoDelivery,
    nota: number,
    comentario: string
  ) => {
    setEnviandoAvaliacao(true);
    try {
      const res = await avaliarPedidoClienteServidor(
        lojaScopeId,
        pedido.id,
        String(pedido.codigoEntregaPin || ''),
        nota,
        comentario
      );
      if (res.sucesso) {
        setAvaliacoesEnviadasLocal((prev) => ({ ...prev, [pedido.id]: nota }));
      } else {
        alert(res.erro || 'Não foi possível registrar sua avaliação agora.');
      }
    } finally {
      setEnviandoAvaliacao(false);
    }
  };

  // Copiar chave PIX
  const handleCopiarPix = (chave: string) => {
    navigator.clipboard.writeText(chave);
    setPixCopiado(true);
    setTimeout(() => setPixCopiado(false), 2500);
  };

  // Status de funcionamento do delivery (reavaliado periodicamente a cada 30s)
  const [tickHorario, setTickHorario] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTickHorario((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const statusLoja = useMemo(() => {
    return verificarStatusFuncionamentoDelivery(configDelivery);
  }, [configDelivery, tickHorario]);

  // Garante que a forma de pagamento selecionada esteja habilitada nas configurações da loja
  useEffect(() => {
    const aceitaPix = configDelivery.aceitaPix !== false;
    const aceitaCartao = configDelivery.aceitaCartaoEntrega !== false;
    const aceitaDinheiro = configDelivery.aceitaDinheiro !== false;

    const atualValida =
      (formaPagamento === 'pix' && aceitaPix) ||
      ((formaPagamento === 'cartao_credito' || formaPagamento === 'cartao_debito') && aceitaCartao) ||
      (formaPagamento === 'dinheiro' && aceitaDinheiro);

    if (!atualValida) {
      if (aceitaPix) setFormaPagamento('pix');
      else if (aceitaCartao) setFormaPagamento('cartao_credito');
      else if (aceitaDinheiro) setFormaPagamento('dinheiro');
    }
  }, [configDelivery.aceitaPix, configDelivery.aceitaCartaoEntrega, configDelivery.aceitaDinheiro, formaPagamento]);

  // Finalizar Pedido (com numeração sequencial cíclica 0001..1000 por loja no servidor)
  const handleFinalizarPedido = async () => {
    if (enviandoPedido) return;
    const statusAgora = verificarStatusFuncionamentoDelivery(configDelivery);
    const podeAgendarAgora = Boolean(configDelivery?.permitirAgendamentoPedido && modoAgendamento === 'agendar');
    if (!statusAgora.aberta && !podeAgendarAgora) {
      alert(statusAgora.motivo || 'A loja está fechada para delivery no momento!');
      return;
    }
    if (itensCarrinho.length === 0 || totalItensQtd <= 0) {
      alert('Sua sacola está vazia. Adicione ao menos 1 produto antes de finalizar.');
      setEtapa('vitrine');
      return;
    }
    if (!nomeCliente.trim() || !telefoneCliente.trim()) {
      alert('Por favor, informe seu nome e WhatsApp para contato.');
      return;
    }
    if (
      tipoPedido === 'delivery' &&
      temTaxasPorBairro &&
      !bairroSelecionadoId &&
      !(infoTaxaKm?.dentroDoRaio && infoTaxaKm.taxa !== null) &&
      !cupomFreteGratis
    ) {
      alert('Por favor, selecione o seu bairro para calcular a taxa de entrega.');
      return;
    }
    if (tipoPedido === 'delivery' && infoTaxaKm && !infoTaxaKm.dentroDoRaio) {
      alert(`Seu endereço está a ${infoTaxaKm.distanciaKm.toFixed(1)} km da loja, fora da área de entrega configurada.`);
      return;
    }
    if (tipoPedido === 'mesa' && !mesaNumeroInput.trim()) {
      alert('Informe o número da mesa para consumo no local.');
      return;
    }
    if (modoAgendamento === 'agendar') {
      if (!dataAgendamento || !horaAgendamento) {
        alert('Selecione a data e o horário para agendar seu pedido.');
        return;
      }
      const tsAgendado = new Date(`${dataAgendamento}T${horaAgendamento}:00`).getTime();
      if (!Number.isFinite(tsAgendado) || tsAgendado <= Date.now() + 5 * 60_000) {
        alert('Escolha uma data e horário futuros (mínimo 5 minutos à frente) para o agendamento.');
        return;
      }
    }
    if (tipoPedido === 'delivery' && (!endereco.logradouro.trim() || !endereco.numero.trim() || !endereco.bairro.trim())) {
      alert('Por favor, preencha o endereço completo de entrega (Rua, Número e Bairro).');
      return;
    }
    if (tipoPedido === 'delivery' && subtotalCarrinho < (configDelivery.valorMinimoPedido || 0)) {
      alert(`O pedido mínimo desta loja é de R$ ${(configDelivery.valorMinimoPedido || 0).toFixed(2)}.`);
      return;
    }
    if (formaPagamento === 'dinheiro' && trocoPara.trim()) {
      const trocoNum = Number(trocoPara.replace(',', '.'));
      if (!Number.isFinite(trocoNum) || trocoNum < valorTotalFinal) {
        alert(`O valor para troco deve ser maior ou igual ao total do pedido (R$ ${valorTotalFinal.toFixed(2)}).`);
        return;
      }
    }

    // Validação estrita de estoque em tempo real no momento exato do envio (impede compra dupla da última unidade)
    const acumuladoPorCodigo = new Map<string, number>();
    for (const c of itensCarrinho) {
      const promoIdItem = (c.item as any).promoId as string | undefined;
      const itensComboItem = (c.item as any).itensCombo as { codigo: string; nome: string; quantidade: number }[] | undefined;
      if (promoIdItem) {
        const promoReg = (configDelivery?.promocoesBanner || []).find((p) => p.id === promoIdItem);
        const restantePromo = promoReg ? obterRestantePromocao(promoReg) : null;
        if (restantePromo !== null && c.qtd > restantePromo) {
          alert(
            restantePromo <= 0
              ? `⚠️ A promoção "${c.item.nome}" esgotou!`
              : `⚠️ Restam apenas ${restantePromo} unidade(s) disponíveis da promoção "${c.item.nome}".`
          );
          return;
        }
      }
      if (Array.isArray(itensComboItem) && itensComboItem.length > 0) {
        const combosDisp = calcularCombosDisponiveis(itensComboItem, estoque);
        if (c.qtd > combosDisp) {
          alert(
            combosDisp <= 0
              ? `⚠️ Ops! O combo "${c.item.nome}" esgotou porque um dos itens do combo acabou no estoque.`
              : `⚠️ Estoque atualizado! Só é possível montar ${combosDisp} unidade(s) do combo "${c.item.nome}".`
          );
          return;
        }
        continue;
      }

      const isIlimitado = ehProdutoEstoqueIlimitado(c.item);
      if (isIlimitado) continue;

      const codItem = String(c.item.codigo || '').trim();
      const nomeItem = String(c.item.nome || '').trim().toLowerCase();
      const prodAtualizado = estoqueAgrupado.find(
        (p) =>
          (codItem && String(p.codigo || '').trim() === codItem) ||
          (nomeItem && String(p.nome || '').trim().toLowerCase() === nomeItem)
      );
      const saldoDisponivelAgora = prodAtualizado ? Math.max(0, Number(prodAtualizado.quantidade) || 0) : 0;
      const chaveAcum = codItem || nomeItem;
      const acumuladoAnterior = chaveAcum ? acumuladoPorCodigo.get(chaveAcum) || 0 : 0;
      const acumuladoNovo = acumuladoAnterior + c.qtd;

      if (acumuladoNovo > saldoDisponivelAgora) {
        const saldoRestante = Math.max(0, saldoDisponivelAgora - acumuladoAnterior);
        alert(
          saldoRestante <= 0
            ? `⚠️ Ops! O produto "${c.item.nome}" acabou de esgotar (ou sua última unidade já foi reservada em outro pedido simultâneo).\n\nEle foi removido da sua sacola automaticamente.`
            : `⚠️ Estoque atualizado! Restam apenas ${saldoRestante} un. disponíveis do produto "${c.item.nome}".\n\nAjustamos a quantidade na sua sacola.`
        );
        setCarrinho((prev) => {
          const copia = { ...prev };
          const chaveItem = obterChaveItemCarrinho(c.item);
          if (saldoRestante <= 0) {
            delete copia[chaveItem];
          } else if (copia[chaveItem]) {
            copia[chaveItem] = { ...copia[chaveItem], qtd: saldoRestante };
          }
          return copia;
        });
        setEtapa('carrinho');
        return;
      }
      if (chaveAcum) {
        acumuladoPorCodigo.set(chaveAcum, acumuladoNovo);
      }
    }

    try {
      localStorage.setItem(chaveNomeCliente, nomeCliente);
      localStorage.setItem(chaveTelefoneCliente, telefoneCliente);
      localStorage.setItem(chaveEnderecoCliente, JSON.stringify(endereco));
      localStorage.setItem(chaveBairroCliente, bairroSelecionadoId);
    } catch {}

    const pinGerado = (() => {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return String(100000 + (arr[0] % 900000));
      }
      return String(Math.floor(100000 + Math.random() * 900000));
    })();

    const maiorNumeroLocal = Math.max(
      0,
      ...[...(pedidosExistentes || []), ...(pedidosLocaisSync || [])]
        .filter((p) => String(p?.lojaId || '') === lojaScopeId)
        .map((p) => {
          const n = Number(p?.numeroPedido || 0);
          return Number.isFinite(n) && n >= 1 && n <= 1000 ? n : 0;
        })
    );
    const numeroFallbackCiclico = calcularProximoNumeroPedidoCiclico(maiorNumeroLocal);
    const agora = new Date();

    const itensPedido: ItemPedidoDelivery[] = itensCarrinho.map((c) => ({
      codigo: c.item.codigo,
      nome: c.item.nome,
      quantidade: c.qtd,
      preco_unitario: c.item.preco_venda,
      preco_custo: c.item.preco_custo || 0,
      subtotal: c.item.preco_venda * c.qtd,
      foto: c.item.foto,
      lote: c.item.lote,
      validade: c.item.validade,
      ...((c.item as any).promoId ? { promoId: (c.item as any).promoId } : {}),
      ...(Array.isArray((c.item as any).itensCombo) && (c.item as any).itensCombo.length > 0
        ? { itensCombo: (c.item as any).itensCombo }
        : {}),
    }));

    const observacaoFinal = montarObservacaoComMetadadosFood({
      observacaoBase: observacaoGeral,
      cupomCodigo: validacaoCupomAtual?.valido ? cupomAplicado?.codigo : undefined,
      cupomDescontoValor: descontoCupomValor,
      cupomFreteGratis,
      cashbackUsado: resumoCashback.cashbackUsado,
      compreGanheDesconto: resumoCompreGanhe.descontoProgressivo,
      brindeNome: resumoCompreGanhe.brindeDesbloqueado?.brindeNome,
      agendadoPara:
        modoAgendamento === 'agendar' && dataAgendamento && horaAgendamento
          ? `${dataAgendamento.split('-').reverse().slice(0, 2).join('/')} ${horaAgendamento}`
          : undefined,
    });

    const idGerado = `del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const rascunhoPedido: PedidoDelivery = {
      id: idGerado,
      numeroPedido: numeroFallbackCiclico,
      lojaId: lojaScopeId,
      data: obterDataLocalISO(agora),
      hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: agora.getTime(),
      cliente: {
        nome: nomeCliente,
        telefone: telefoneCliente,
        maior18AnosConfirmado: true,
      },
      enderecoEntrega:
        tipoPedido === 'retirada'
          ? {
              logradouro: 'Retirada no Balcão da Loja',
              numero: 'S/N',
              bairro: 'Loja Física',
              cidade: loja?.nome || 'Balcão',
              referencia: 'Cliente irá retirar pessoalmente',
            }
          : tipoPedido === 'mesa'
          ? {
              logradouro: `Consumo no Local — Mesa ${mesaNumeroInput.trim()}`,
              numero: mesaNumeroInput.trim() || 'S/N',
              bairro: 'Salão',
              cidade: loja?.nome || 'Loja',
              referencia: 'Pedido feito pelo cardápio da mesa',
            }
          : endereco,
      itens: itensPedido,
      subtotal: subtotalCarrinho,
      taxaEntrega: taxaEntregaEfetiva,
      valorTotal: valorTotalFinal,
      formaPagamento,
      trocoPara: formaPagamento === 'dinheiro' && trocoPara.trim() ? Number(trocoPara.replace(',', '.')) : undefined,
      status: 'pendente',
      tipo_pedido: tipoPedido,
      ...(tipoPedido === 'mesa' && mesaNumeroInput.trim()
        ? { mesaNumero: mesaNumeroInput.trim().slice(0, 32) }
        : {}),
      observacao: observacaoFinal,
      codigoEntregaPin: pinGerado,
    };

    setEnviandoPedido(true);
    let pedidoFinal = rascunhoPedido;
    let jaSalvoServidor = false;

    try {
      const resSrv = await criarPedidoClienteServidor(lojaScopeId, rascunhoPedido, {
        cupomCodigo: validacaoCupomAtual?.valido ? cupomAplicado?.codigo : undefined,
        cashbackUsado: resumoCashback.cashbackUsado,
        cashbackGerado: resumoCashback.cashbackGerado,
      });
      if (resSrv.sucesso && resSrv.pedido) {
        pedidoFinal = {
          ...resSrv.pedido,
          codigoEntregaPin: resSrv.pedido.codigoEntregaPin || pinGerado,
        };
        jaSalvoServidor = true;
      } else if (!resSrv.fallbackLocal && resSrv.erro) {
        alert(resSrv.erro);
        setEnviandoPedido(false);
        return;
      }
    } finally {
      setEnviandoPedido(false);
    }

    const novoComprovante: ComprovantePedidoCliente = {
      pedidoId: pedidoFinal.id,
      codigoEntregaPin: pedidoFinal.codigoEntregaPin,
    };
    const proximosComprovantes = [
      novoComprovante,
      ...meusComprovantes.filter((c) => c.pedidoId !== pedidoFinal.id),
    ].slice(0, 30);
    meusComprovantesRef.current = proximosComprovantes;
    setMeusComprovantes(proximosComprovantes);
    const proximosPedidosProprios = [
      pedidoFinal,
      ...pedidosLocaisSync.filter((p) => p.id !== pedidoFinal.id),
    ].slice(0, 30);
    pedidosLocaisSyncRef.current = proximosPedidosProprios;
    setPedidosLocaisSync(proximosPedidosProprios);

    try {
      localStorage.setItem(chaveComprovantes, JSON.stringify(proximosComprovantes));
      localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(proximosPedidosProprios));
      localStorage.setItem(chaveUltimoPedidoId, pedidoFinal.id);
    } catch {}

    onCriarPedido(pedidoFinal, { jaSalvoServidor });
    setPedidoAtivoRastreio(pedidoFinal);
    setCarrinho({});
    setCupomAplicado(null);
    setCupomInput('');
    setErroCupom(null);
    setUsarCashback(false);
    setModoAgendamento('agora');
    setDataAgendamento('');
    setHoraAgendamento('');
    setObservacaoGeral('');
    setTrocoPara('');
    setEtapa('rastreio');
  };

  // Enviar pedido no WhatsApp da loja
  const handleEnviarPedidoWhatsAppLoja = (pedido: PedidoDelivery) => {
    const end = pedido.enderecoEntrega;
    const isMesa = pedido.tipo_pedido === 'mesa';
    const isRetirada = pedido.tipo_pedido === 'retirada';
    const numMesa = String(pedido.mesaNumero || end?.numero || '').trim();
    const cabecalho = isMesa
      ? `🍽️ *NOVO PEDIDO NA MESA #${formatarNumeroPedido(pedido.numeroPedido)}*`
      : isRetirada
      ? `🛍️ *NOVO PEDIDO RETIRADA #${formatarNumeroPedido(pedido.numeroPedido)}*`
      : `🛵 *NOVO PEDIDO DELIVERY #${formatarNumeroPedido(pedido.numeroPedido)}*`;
    const enderecoCompleto = isMesa
      ? `🍽️ *CONSUMO NO LOCAL — MESA ${numMesa.padStart(2, '0')}*`
      : isRetirada
      ? '🛍️ *RETIRADA NO BALCÃO DA LOJA*'
      : `${end.logradouro}, ${end.numero}${end.complemento ? ' - ' + end.complemento : ''}, ${end.bairro}`;

    const listaItens = (pedido.itens || [])
      .map((it) => `• ${it.quantidade}x ${it.nome} - R$ ${it.subtotal.toFixed(2)}`)
      .join('\n');

    const linhaTaxa =
      pedido.tipo_pedido === 'delivery' || Number(pedido.taxaEntrega || 0) > 0
        ? `🛵 *Taxa de Entrega:* R$ ${pedido.taxaEntrega.toFixed(2)}\n`
        : '';
    const texto = `${cabecalho}\n\n` +
      `🏪 *Estabelecimento:* ${loja?.marca || loja?.nome || 'Supermercado'}\n` +
      `👤 *Cliente:* ${pedido.cliente.nome}\n` +
      `📱 *WhatsApp:* ${pedido.cliente.telefone}\n` +
      `📍 *Endereço:* ${enderecoCompleto}\n` +
      (end.referencia ? `🏷️ *Ref:* ${end.referencia}\n` : '') +
      (pedido.observacao ? `📝 *Obs:* ${pedido.observacao}\n` : '') +
      `\n📦 *Itens do Pedido:*\n${listaItens}\n\n` +
      linhaTaxa +
      `💰 *VALOR TOTAL:* R$ ${pedido.valorTotal.toFixed(2)}\n` +
      `💳 *Forma de Pagamento:* ${pedido.formaPagamento.toUpperCase()}\n` +
      (pedido.trocoPara ? `💵 *Troco para:* R$ ${pedido.trocoPara.toFixed(2)}\n` : '') +
      (typeof end?.latitude === 'number' && typeof end?.longitude === 'number'
        ? `📍 *Localização no Mapa:* https://www.google.com/maps?q=${end.latitude},${end.longitude}\n`
        : '') +
      `\nAguardando confirmação e preparo!`;

    const foneBruto = String(configDelivery?.telefoneContatoLoja || loja?.telefone || '').replace(/\D/g, '');
    const foneLoja =
      foneBruto.length >= 10 && foneBruto.length <= 11 && !foneBruto.startsWith('55')
        ? `55${foneBruto}`
        : foneBruto;
    const url = foneLoja
      ? `https://api.whatsapp.com/send?phone=${foneLoja}&text=${encodeURIComponent(texto)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Cancelamento na área do cliente (permitido enquanto o pedido está pendente):
  // Só permite auto-cancelamento enquanto "pendente" (antes de a loja aceitar). Após aceito, orienta falar com a loja.
  const handleConfirmarCancelamentoCliente = async () => {
    if (!pedidoParaCancelarCliente || cancelandoPedidoCliente) return;
    if (pedidoParaCancelarCliente.status !== 'pendente') {
      alert('Este pedido já foi aceito pela loja e está em preparo/entrega. Fale com a loja pelo WhatsApp para solicitar o cancelamento.');
      setPedidoParaCancelarCliente(null);
      return;
    }
    const motivoLimpo = motivoCancelamentoCliente.trim() || 'Desisti da compra';
    setCancelandoPedidoCliente(true);
    try {
      const res = await cancelarMeuPedidoClienteServidor(
        lojaScopeId,
        pedidoParaCancelarCliente.id,
        pedidoParaCancelarCliente.codigoEntregaPin,
        motivoLimpo
      );

      if (!res.fallbackLocal && !res.sucesso) {
        if (res.bloqueadoRegra) {
          alert(res.erro || 'O pedido já foi aceito pela loja. Solicite o cancelamento pelo WhatsApp da loja.');
        } else {
          alert(res.erro || 'Não foi possível cancelar este pedido agora.');
        }
        setPedidoParaCancelarCliente(null);
        return;
      }

      const agora = new Date();
      const pedidoCanceladoLocal: PedidoDelivery = res.pedido
        ? { ...pedidoParaCancelarCliente, ...res.pedido }
        : {
            ...pedidoParaCancelarCliente,
            status: 'cancelado',
            motivoCancelamento: `Cancelado pelo cliente: ${motivoLimpo}`,
            dataFinalizacao: obterDataLocalISO(agora),
            horaFinalizacao: agora.toTimeString().slice(0, 5),
          };

      const proximos = pedidosLocaisSync.map((p) =>
        p.id === pedidoCanceladoLocal.id ? pedidoCanceladoLocal : p
      );
      setPedidosLocaisSync(proximos);
      try {
        localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(proximos));
      } catch {}
      if (pedidoAtivoRastreio?.id === pedidoCanceladoLocal.id) {
        setPedidoAtivoRastreio(pedidoCanceladoLocal);
      }
      onAtualizarPedidoCliente?.(pedidoCanceladoLocal);
      setPedidoParaCancelarCliente(null);
      setMotivoCancelamentoCliente('');
    } finally {
      setCancelandoPedidoCliente(false);
    }
  };

  const handleSolicitarCancelamentoWhatsApp = (pedido: PedidoDelivery) => {
    const numFmt = formatarNumeroPedido(pedido.numeroPedido);
    const msg =
      `Olá *${loja?.marca || loja?.nome || 'Loja'}*!\n` +
      `Gostaria de solicitar o *cancelamento* do meu *Pedido #${numFmt}* (${pedido.cliente?.nome || nomeCliente || 'Cliente'}).\n` +
      `PIN do pedido: *${pedido.codigoEntregaPin}*`;
    const foneBruto = String(configDelivery?.telefoneContatoLoja || loja?.telefone || '').replace(/\D/g, '');
    const foneLoja =
      foneBruto.length >= 10 && foneBruto.length <= 11 && !foneBruto.startsWith('55')
        ? `55${foneBruto}`
        : foneBruto;
    const url = foneLoja
      ? `https://api.whatsapp.com/send?phone=${foneLoja}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Exclusão / Anonimização de dados pessoais pelo cliente (LGPD Art. 18)
  const handleExcluirDadosClienteLgpd = async () => {
    if (excluindoDadosCliente) return;
    setExcluindoDadosCliente(true);
    setAvisoPrivacidadeResultado(null);
    try {
      const possuiAtivoEmRotaLocal = pedidosDoCliente.some(
        (p) => p.status === 'em_separacao' || p.status === 'pronto' || p.status === 'saiu_para_entrega'
      );
      if (possuiAtivoEmRotaLocal) {
        setAvisoPrivacidadeResultado(
          'Você possui pedido em preparo ou em rota de entrega. Aguarde concluir a entrega (ou solicite o cancelamento à loja) antes de excluir os dados.'
        );
        setConfirmandoExclusaoDados(false);
        return;
      }

      if (meusComprovantes.length > 0) {
        const res = await excluirMeusDadosClienteServidor(lojaScopeId, meusComprovantes);
        if (!res.fallbackLocal && !res.sucesso) {
          setAvisoPrivacidadeResultado(
            res.erro || 'Não foi possível excluir os dados no servidor agora. Tente novamente em instantes.'
          );
          setConfirmandoExclusaoDados(false);
          return;
        }
      }

      try {
        [
          chaveComprovantes,
          chaveMeusPedidosLocal,
          chaveNomeCliente,
          chaveTelefoneCliente,
          chaveEnderecoCliente,
          `delivery_enderecos_salvos_${lojaScopeId}`,
          chaveBairroCliente,
          chaveUltimoPedidoId,
          'delivery_cliente_nome',
          'delivery_cliente_telefone',
          'delivery_cliente_endereco',
          'delivery_bairro_selecionado',
          'delivery_ultimo_pedido_id',
        ].forEach((k) => localStorage.removeItem(k));
      } catch {}

      setNomeCliente('');
      setTelefoneCliente('');
      setBairroSelecionadoId('');
      setEndereco({
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: loja?.cidade || 'São Paulo',
        referencia: '',
      });
      setObservacaoGeral('');
      setMeusComprovantes([]);
      setPedidosLocaisSync([]);
      setPedidoAtivoRastreio(null);
      setConfirmandoExclusaoDados(false);
      setEtapa('vitrine');
      setAvisoPrivacidadeResultado(
        'Seus dados pessoais foram excluídos deste aparelho e anonimizados nos pedidos concluídos/cancelados.'
      );
    } finally {
      setExcluindoDadosCliente(false);
    }
  };

  // Pedidos exclusivos deste cliente nesta loja — validados estritamente por (id + PIN + lojaId) dos comprovantes do próprio aparelho
  const pedidosDoCliente = useMemo(() => {
    const mapaComprovantes = new Map<string, string>();
    for (const c of meusComprovantes) {
      if (c?.pedidoId && c?.codigoEntregaPin) {
        mapaComprovantes.set(c.pedidoId, String(c.codigoEntregaPin).trim());
      }
    }
    if (mapaComprovantes.size === 0) return [];

    const mapa = new Map<string, PedidoDelivery>();
    for (const p of pedidosExistentes) {
      if (pedidoPertenceAEsteEscopo(p) && mapaComprovantes.get(p.id) === String(p.codigoEntregaPin || '').trim()) {
        mapa.set(p.id, p);
      }
    }
    for (const p of pedidosLocaisSync) {
      if (pedidoPertenceAEsteEscopo(p) && mapaComprovantes.get(p.id) === String(p.codigoEntregaPin || '').trim()) {
        mapa.set(p.id, p);
      }
    }
    return Array.from(mapa.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [pedidosExistentes, pedidosLocaisSync, meusComprovantes, lojaScopeId, loja?.slug]);

  const pedidoRastreioAtual = useMemo(() => {
    if (!pedidoAtivoRastreio) return null;
    return pedidosDoCliente.find((p) => p.id === pedidoAtivoRastreio.id) || pedidoAtivoRastreio;
  }, [pedidoAtivoRastreio, pedidosDoCliente]);

  const pedidoAtivoVitrine = useMemo(
    () =>
      pedidosDoCliente.find((p) =>
        ['pendente', 'em_separacao', 'pronto', 'saiu_para_entrega'].includes(p.status)
      ) || null,
    [pedidosDoCliente]
  );

  const marcarPedidoDeliveryPagoLocal = (pedidoAlvo: PedidoDelivery) => {
    if (pixDeliveryConfirmadoRef.current === pedidoAlvo.id) return;
    pixDeliveryConfirmadoRef.current = pedidoAlvo.id;
    tocarSomSucessoVenda();
    const atualizado: PedidoDelivery = {
      ...pedidoAlvo,
      pagamentoConfirmado: true,
    };
    setPedidoAtivoRastreio((prev) => (prev && prev.id === pedidoAlvo.id ? atualizado : prev));
    const listaAtualizada = pedidosLocaisSyncRef.current.map((p) =>
      p.id === pedidoAlvo.id ? atualizado : p
    );
    pedidosLocaisSyncRef.current = listaAtualizada;
    setPedidosLocaisSync(listaAtualizada);
    try {
      localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(listaAtualizada));
    } catch {}
    onAtualizarPedidoCliente?.(atualizado);
  };
  const marcarPedidoDeliveryPagoRef = useRef(marcarPedidoDeliveryPagoLocal);
  marcarPedidoDeliveryPagoRef.current = marcarPedidoDeliveryPagoLocal;

  // Gera ou recupera QR Code PIX dinâmico ao entrar no rastreio de pedido PIX pendente
  useEffect(() => {
    setCobrancaDeliveryPix(null);
    setErroCobrancaDeliveryPix(null);
    if (
      !visivel ||
      etapa !== 'rastreio' ||
      !pixOnlineDelivery.ativo ||
      !pedidoRastreioAtual ||
      pedidoRastreioAtual.formaPagamento !== 'pix' ||
      pedidoRastreioAtual.status === 'cancelado' ||
      pedidoRastreioAtual.pagamentoConfirmado
    ) {
      return;
    }
    const pid = pedidoRastreioAtual.id;
    const pin = String(pedidoRastreioAtual.codigoEntregaPin || '').trim();
    if (!pid || pin.length < 4) return;
    let ativoEffect = true;
    setCarregandoCobrancaDeliveryPix(true);
    setErroCobrancaDeliveryPix(null);
    void criarCobrancaPixDeliveryServidor({
      lojaId: lojaScopeId,
      pedidoId: pid,
      codigoEntregaPin: pin,
    }).then((res) => {
      if (!ativoEffect) return;
      setCarregandoCobrancaDeliveryPix(false);
      if (res.sucesso) {
        if (res.pago) {
          marcarPedidoDeliveryPagoRef.current(pedidoRastreioAtual);
        }
        if (res.cobranca) {
          setCobrancaDeliveryPix(res.cobranca);
        }
      } else if (res.erro) {
        setErroCobrancaDeliveryPix(res.erro);
      }
    });
    return () => {
      ativoEffect = false;
    };
  }, [
    visivel,
    etapa,
    pixOnlineDelivery.ativo,
    lojaScopeId,
    pedidoRastreioAtual?.id,
    pedidoRastreioAtual?.formaPagamento,
    pedidoRastreioAtual?.status,
    pedidoRastreioAtual?.pagamentoConfirmado,
  ]);

  // Polling de confirmação do PIX no rastreio Delivery (complementa o Webhook instantâneo)
  useEffect(() => {
    if (
      !visivel ||
      etapa !== 'rastreio' ||
      !cobrancaDeliveryPix ||
      cobrancaDeliveryPix.status !== 'pendente' ||
      !pedidoRastreioAtual ||
      pedidoRastreioAtual.pagamentoConfirmado
    ) {
      return;
    }
    const pid = pedidoRastreioAtual.id;
    const pin = String(pedidoRastreioAtual.codigoEntregaPin || '').trim();
    const cobId = cobrancaDeliveryPix.cobrancaId;
    const timer = window.setInterval(() => {
      void consultarCobrancaPixDeliveryServidor({
        lojaId: lojaScopeId,
        pedidoId: pid,
        codigoEntregaPin: pin,
        cobrancaId: cobId,
      }).then((res) => {
        if (!res.sucesso || !res.cobranca) return;
        setCobrancaDeliveryPix(res.cobranca);
        if (res.cobranca.pago) {
          marcarPedidoDeliveryPagoRef.current(pedidoRastreioAtual);
        }
      });
    }, 3000);
    return () => {
      window.clearInterval(timer);
    };
  }, [
    visivel,
    etapa,
    lojaScopeId,
    cobrancaDeliveryPix?.cobrancaId,
    cobrancaDeliveryPix?.status,
    pedidoRastreioAtual?.id,
    pedidoRastreioAtual?.pagamentoConfirmado,
  ]);

  const qrSvgDeliveryUrl = useMemo(() => {
    if (!cobrancaDeliveryPix?.qrCode) return '';
    return gerarQrCodeSvgDataUrl(cobrancaDeliveryPix.qrCode, 176);
  }, [cobrancaDeliveryPix?.qrCode]);

  useVoltarHierarquico(visivel, onFechar);

  if (!visivel) return null;

  // Bloqueio imediato do Link do Cliente caso a loja esteja bloqueada ou NÃO tenha a Extensão de Delivery contratada
  const extensaoDeliveryDesativada = isCardapioDigitalBloqueado(loja, configDelivery);

  if (extensaoDeliveryDesativada) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center bg-slate-900/95 p-4"
        style={{ zIndex: 10000000 }}
      >
        <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-7 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center text-3xl mx-auto shadow-xs">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-900">
            Cardápio Digital Indisponível
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            O módulo de <b>Cardápio Online & Delivery</b> não está habilitado para{' '}
            <b className="text-slate-900">{loja?.marca || loja?.nome || 'este estabelecimento'}</b> no momento.
          </p>
          {!modoTelaCheia && (
            <button
              type="button"
              onClick={onFechar}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition cursor-pointer"
            >
              Voltar ao Sistema
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        modoTelaCheia
          ? 'fixed inset-0 flex flex-col bg-[#f1f5f9] overflow-hidden'
          : 'fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200'
      }
      style={{ zIndex: 10000000 }}
    >
      <div
        className={
          modoTelaCheia
            ? `${ehFoodService ? 'bg-[#FAF7F2]' : 'bg-[#f1f5f9]'} w-full h-full flex flex-col overflow-hidden text-stone-900`
            : `${ehFoodService ? 'bg-[#FAF7F2]' : 'bg-[#f1f5f9]'} border border-stone-200 rounded-3xl max-w-7xl w-full h-[94dvh] max-h-[940px] flex flex-col shadow-2xl overflow-hidden text-stone-900`
        }
      >
        
        {ehFoodService ? (
          <FoodCardapioClienteView
            loja={loja}
            lojaScopeId={lojaScopeId}
            configDelivery={configDelivery}
            modoTelaCheia={Boolean(modoTelaCheia)}
            onFechar={onFechar}
            carregando={Boolean(carregando)}
            statusLoja={statusLoja}
            etapa={etapa}
            setEtapa={setEtapa}
            estoque={estoque}
            estoqueAgrupado={estoqueAgrupado}
            produtosDisponiveis={produtosDisponiveis}
            produtosExibicao={produtosExibicao}
            totalItensCliente={totalItensCliente}
            limiteVisivelCliente={limiteVisivelCliente}
            onCarregarMais={() =>
              setLimiteVisivelCliente((prev) => Math.min(prev + 48, totalItensCliente))
            }
            onMostrarTodos={() => setLimiteVisivelCliente(totalItensCliente)}
            sentinelaScrollRef={sentinelaScrollClienteRef}
            categoriasDisponiveis={categoriasDisponiveis}
            categoriaSelecionada={categoriaSelecionada}
            setCategoriaSelecionada={setCategoriaSelecionada}
            busca={busca}
            setBusca={setBusca}
            promocoesBannerVigentes={promocoesBannerVigentes}
            promocoesCarrosselVigentes={promocoesCarrosselVigentes}
            mapaPromoCarrosselPorCodigo={mapaPromoCarrosselPorCodigo}
            pedidosExistentes={pedidosExistentes || []}
            pedidosDoCliente={pedidosDoCliente}
            pedidoAtivoVitrine={pedidoAtivoVitrine}
            pedidoRastreioAtual={pedidoRastreioAtual}
            onAbrirRastreio={(ped) => {
              setPedidoAtivoRastreio(ped);
              setEtapa('rastreio');
            }}
            onRepetirPedido={handleRepetirPedido}
            onAbrirCancelarPedido={(ped) => {
              setMotivoCancelamentoCliente('');
              setPedidoParaCancelarCliente(ped);
            }}
            onSincronizarPedidos={() => void sincronizarMeusPedidosAgora(true)}
            sincronizandoPedidos={sincronizandoPedidos}
            ultimaAtualizacaoRastreio={ultimaAtualizacaoRastreio}
            onEnviarWhatsAppLoja={handleEnviarPedidoWhatsAppLoja}
            carrinho={carrinho}
            itensCarrinho={itensCarrinho}
            totalItensQtd={totalItensQtd}
            subtotalCarrinho={subtotalCarrinho}
            taxaEntregaCalculada={taxaEntregaEfetiva}
            valorTotalFinal={valorTotalFinal}
            obterChaveItemCarrinho={obterChaveItemCarrinho}
            produtoTemMontagemFood={produtoTemMontagemFood}
            onAbrirMontadorFood={(prod) => setProdutoFoodCustomizandoCardapio(prod)}
            onAdicionarAoCarrinho={adicionarAoCarrinho}
            onRemoverDoCarrinho={removerDoCarrinho}
            onRemoverLinhaCarrinho={handleRemoverLinhaCarrinho}
            tipoPedido={tipoPedido}
            setTipoPedido={setTipoPedido}
            mesaQrNumero={mesaQrNumero}
            mesaNumeroInput={mesaNumeroInput}
            setMesaNumeroInput={setMesaNumeroInput}
            chamandoGarcomStatus={chamandoGarcomStatus}
            onChamarGarcomMesa={handleChamarGarcomMesa}
            cupomInput={cupomInput}
            setCupomInput={setCupomInput}
            cupomAplicado={validacaoCupomAtual?.valido ? cupomAplicado : null}
            descontoCupomValor={descontoCupomValor}
            cupomFreteGratis={cupomFreteGratis}
            erroCupom={erroCupom}
            onAplicarCupom={handleAplicarCupom}
            onRemoverCupom={() => {
              setCupomAplicado(null);
              setCupomInput('');
              setErroCupom(null);
            }}
            resumoCashback={resumoCashback}
            usarCashback={usarCashback}
            setUsarCashback={setUsarCashback}
            resumoCompreGanhe={resumoCompreGanhe}
            infoTaxaKm={infoTaxaKm}
            modoAgendamento={modoAgendamento}
            setModoAgendamento={setModoAgendamento}
            dataAgendamento={dataAgendamento}
            setDataAgendamento={setDataAgendamento}
            horaAgendamento={horaAgendamento}
            setHoraAgendamento={setHoraAgendamento}
            enviandoAvaliacao={enviandoAvaliacao}
            avaliacoesEnviadasLocal={avaliacoesEnviadasLocal}
            onEnviarAvaliacaoPedido={handleEnviarAvaliacaoPedido}
            nomeCliente={nomeCliente}
            setNomeCliente={setNomeCliente}
            telefoneCliente={telefoneCliente}
            setTelefoneCliente={setTelefoneCliente}
            endereco={endereco}
            setEndereco={setEndereco}
            temTaxasPorBairro={temTaxasPorBairro}
            listaBairros={listaBairros}
            bairroSelecionadoId={bairroSelecionadoId}
            onAlterarBairro={handleAlterarBairro}
            capturandoGps={capturandoGps}
            erroGps={erroGps}
            onCapturarGps={handleCapturarLocalizacaoCliente}
            formaPagamento={formaPagamento}
            setFormaPagamento={setFormaPagamento}
            trocoPara={trocoPara}
            setTrocoPara={setTrocoPara}
            observacaoGeral={observacaoGeral}
            setObservacaoGeral={setObservacaoGeral}
            pixCopiado={pixCopiado}
            onCopiarPix={handleCopiarPix}
            pixOnlineDelivery={pixOnlineDelivery}
            cobrancaDeliveryPix={cobrancaDeliveryPix}
            carregandoCobrancaDeliveryPix={carregandoCobrancaDeliveryPix}
            erroCobrancaDeliveryPix={erroCobrancaDeliveryPix}
            qrSvgDeliveryUrl={qrSvgDeliveryUrl}
            pixCopiaColaCopiado={pixCopiaColaCopiado}
            onCopiarPixCopiaCola={(codigo) => {
              navigator.clipboard?.writeText(codigo).catch(() => {});
              setPixCopiaColaCopiado(true);
              setTimeout(() => setPixCopiaColaCopiado(false), 2400);
            }}
            onVerificarPagamentoPix={() => {
              if (!pedidoRastreioAtual || !cobrancaDeliveryPix) return;
              void consultarCobrancaPixDeliveryServidor({
                lojaId: lojaScopeId,
                pedidoId: pedidoRastreioAtual.id,
                codigoEntregaPin: String(pedidoRastreioAtual.codigoEntregaPin || ''),
                cobrancaId: cobrancaDeliveryPix.cobrancaId,
              }).then((res) => {
                if (res.sucesso && res.cobranca) {
                  setCobrancaDeliveryPix(res.cobranca);
                  if (res.cobranca.pago) {
                    marcarPedidoDeliveryPagoRef.current(pedidoRastreioAtual);
                  }
                }
              });
            }}
            enviandoPedido={enviandoPedido}
            onFinalizarPedido={handleFinalizarPedido}
            onAbrirPrivacidadeLgpd={() => {
              setAvisoPrivacidadeResultado(null);
              setConfirmandoExclusaoDados(false);
              setModalPrivacidadeVisivel(true);
            }}
            onSalvarPerfilCliente={() => {
              try {
                localStorage.setItem(chaveNomeCliente, nomeCliente);
                localStorage.setItem(chaveTelefoneCliente, telefoneCliente);
                localStorage.setItem(chaveEnderecoCliente, JSON.stringify(endereco));
                localStorage.setItem(chaveBairroCliente, bairroSelecionadoId);
              } catch {}
            }}
          />
        ) : (
        <>
        {/* HEADER MODERNO DO CARDÁPIO */}
        {etapa !== 'checkout' && (
        <div
          className={`${
            ehFoodService
              ? 'bg-stone-900 text-white border-b border-stone-800'
              : 'bg-white border-b border-stone-200'
          } px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3 shrink-0`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {loja?.logo_url ? (
              <img
                src={loja.logo_url}
                alt={loja.nome}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl object-cover border border-stone-200 shadow-2xs shrink-0"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-base sm:text-lg shrink-0">
                🛵
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className={`font-black text-sm sm:text-base truncate leading-tight ${ehFoodService ? 'text-white' : 'text-stone-900'}`}>
                  {loja?.marca || loja?.nome || 'Cardápio Digital'}
                </h1>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-black uppercase px-2 py-0.5 rounded-full border items-center gap-1 shrink-0 ${
                    statusLoja.aberta
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-rose-100 text-rose-800 border-rose-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      statusLoja.aberta ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`}
                  />
                  {statusLoja.aberta ? 'Aberto' : 'Fechado'}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-stone-500 leading-tight mt-0.5">
                <span
                  className={`inline-flex sm:hidden items-center gap-1 text-[10px] font-extrabold whitespace-nowrap ${
                    statusLoja.aberta ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      statusLoja.aberta ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`}
                  />
                  {statusLoja.aberta ? 'Aberto' : 'Fechado'}
                </span>
                <span className="sm:hidden text-stone-300">•</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-3 h-3 text-stone-400 shrink-0" />
                  <span>{loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Meus Pedidos */}
            <button
              type="button"
              onClick={() => setEtapa('meus_pedidos')}
              title="Meus Pedidos"
              className={`h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                etapa === 'meus_pedidos'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Meus Pedidos</span>
              {pedidosDoCliente.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">
                  {pedidosDoCliente.length}
                </span>
              )}
            </button>

            {/* Sacola / Carrinho */}
            <button
              type="button"
              onClick={() => setEtapa(etapa === 'carrinho' ? 'vitrine' : 'carrinho')}
              title="Sacola de Compras"
              className={`h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                totalItensQtd > 0
                  ? ehFoodService
                    ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : ehFoodService
                  ? 'bg-red-600/90 hover:bg-red-600 border-red-500 text-white'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Sacola</span>
              {totalItensQtd > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white text-emerald-800 text-[10px] font-black">
                  {totalItensQtd}
                </span>
              )}
            </button>

            {/* Fechar (Exibido apenas quando aberto como modal dentro do PDV) */}
            {!modoTelaCheia && (
              <button
                type="button"
                onClick={onFechar}
                className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs transition flex items-center justify-center cursor-pointer"
                title="Fechar Cardápio"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        )}

        {/* CORPO EXPANSIVO DO CARDÁPIO */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">

          {/* ======================================================== */}
          {/* ETAPA 1: VITRINE DE PRODUTOS NO FORMATO DO PDV           */}
          {/* ======================================================== */}
          {etapa === 'vitrine' && (
            <div className="space-y-3.5">

              {/* AVISO DE LOJA FECHADA / FORA DO HORÁRIO */}
              {!statusLoja.aberta && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-3.5 text-rose-900 flex items-start gap-3 shadow-xs animate-fadeIn">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-rose-900">🔴 Loja Fechada no Momento</span>
                      <span className="text-[10px] font-bold bg-rose-200 text-rose-800 px-2 py-0.5 rounded-full uppercase">
                        Fora do Horário
                      </span>
                    </div>
                    <p className="text-xs text-rose-800 mt-1 leading-snug">
                      {statusLoja.motivo}
                    </p>
                    <p className="text-[11px] text-rose-700 font-medium mt-1">
                      Você pode navegar pelo catálogo, mas o envio de novos pedidos está pausado até o início do atendimento.
                    </p>
                  </div>
                </div>
              )}

              {/* BARRA DE ACOMPANHAMENTO AO VIVO QUANDO HOUVER PEDIDO EM ANDAMENTO */}
              {pedidoAtivoVitrine && (
                <button
                  type="button"
                  onClick={() => {
                    setPedidoAtivoRastreio(pedidoAtivoVitrine);
                    setEtapa('rastreio');
                  }}
                  className="w-full text-left bg-white border-2 border-emerald-300 hover:border-emerald-400 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-xs transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-stone-900 truncate">
                        Pedido #{formatarNumeroPedido(pedidoAtivoVitrine.numeroPedido)} •{' '}
                        {obterMetaStatusRastreioCliente(pedidoAtivoVitrine).badge}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate">
                        Toque para acompanhar em tempo real e ver seu PIN
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold shrink-0">
                    Acompanhar
                  </span>
                </button>
              )}

              {/* BANNER CARROSSEL DE PROMOÇÕES & COMBOS (SÓ APARECE SE HOUVER PROMOÇÃO ATIVA NO PRAZO) */}
              {promocoesBannerVigentes.length > 0 && (() => {
                const idxAtual = indiceBannerPromo % promocoesBannerVigentes.length;
                const promoAtual = promocoesBannerVigentes[idxAtual];
                const estiloCor = obterEstiloBannerPromo(undefined, idxAtual);
                const temCombo = Array.isArray(promoAtual.itensCombo) && promoAtual.itensCombo.length > 0;
                const restanteLimite = obterRestantePromocao(promoAtual);
                const combosPorEstoque = temCombo
                  ? calcularCombosDisponiveis(promoAtual.itensCombo, estoque)
                  : null;
                const combosDisponiveis =
                  combosPorEstoque !== null
                    ? restanteLimite !== null
                      ? Math.min(combosPorEstoque, restanteLimite)
                      : combosPorEstoque
                    : restanteLimite;
                const produtoVinculado = promoAtual.codigoProdutoVinculado
                  ? produtosDisponiveis.find(
                      (p) =>
                        String(p.codigo || '').trim() === String(promoAtual.codigoProdutoVinculado || '').trim()
                    )
                  : undefined;
                const fotoBanner =
                  promoAtual.imagemUrl?.trim() || produtoVinculado?.foto || '';

                return (
                  <div
                    className="relative rounded-2xl overflow-hidden shadow-md text-white select-none"
                    style={{
                      background: estiloCor.gradient,
                      padding: '14px 16px 26px 16px',
                    }}
                  >
                    {/* Seta Esquerda */}
                    {promocoesBannerVigentes.length > 1 && (
                      <button
                        type="button"
                        aria-label="Promoção anterior"
                        onClick={() =>
                          setIndiceBannerPromo(
                            (idxAtual - 1 + promocoesBannerVigentes.length) % promocoesBannerVigentes.length
                          )
                        }
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-black/30 hover:bg-black/45 text-white flex items-center justify-center text-sm font-bold cursor-pointer"
                      >
                        ‹
                      </button>
                    )}

                    {/* Seta Direita */}
                    {promocoesBannerVigentes.length > 1 && (
                      <button
                        type="button"
                        aria-label="Próxima promoção"
                        onClick={() =>
                          setIndiceBannerPromo((idxAtual + 1) % promocoesBannerVigentes.length)
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-black/30 hover:bg-black/45 text-white flex items-center justify-center text-sm font-bold cursor-pointer"
                      >
                        ›
                      </button>
                    )}

                    <div className="flex items-center justify-between gap-3 px-4 sm:px-6">
                      {/* Lado Esquerdo: Selo, Título, Subtítulo, Preços e Botão */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-full text-white text-[10px] font-black uppercase tracking-wider shadow-xs"
                            style={{ backgroundColor: estiloCor.badgeBg }}
                          >
                            {promoAtual.selo || 'PROMOÇÃO'}
                          </span>
                          {promocoesBannerVigentes.length > 1 && (
                            <span className="text-[11px] font-bold text-white/80">
                              {idxAtual + 1}/{promocoesBannerVigentes.length}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base sm:text-xl font-black uppercase tracking-tight leading-tight text-white">
                          {promoAtual.titulo}
                        </h3>

                        {promoAtual.subtitulo && (
                          <p className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-wide ${estiloCor.accentClass}`}>
                            {promoAtual.subtitulo}
                          </p>
                        )}

                        <div className="flex items-baseline gap-2 pt-0.5 flex-wrap">
                          <span className={`text-lg sm:text-2xl font-black leading-none ${estiloCor.accentClass}`}>
                            R$ {Number(promoAtual.precoPromocional || 0).toFixed(2).replace('.', ',')}
                          </span>
                          {typeof promoAtual.precoOriginal === 'number' &&
                            promoAtual.precoOriginal > Number(promoAtual.precoPromocional || 0) && (
                              <span className="text-xs sm:text-sm font-semibold text-white/65 line-through">
                                R$ {promoAtual.precoOriginal.toFixed(2).replace('.', ',')}
                              </span>
                            )}
                        </div>

                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (temCombo) {
                                if ((combosDisponiveis ?? 0) <= 0) {
                                  alert('⚠️ Este combo está esgotado no momento por falta de estoque em um dos itens.');
                                  return;
                                }
                                const itemComboVirtual: ItemEstoque & { itensCombo?: any[]; promoId?: string } = {
                                  codigo: `COMBO_${promoAtual.id}`,
                                  nome: promoAtual.titulo,
                                  categoria: 'Combos & Promoções',
                                  preco_custo: 0,
                                  preco_venda: Number(promoAtual.precoPromocional) || 0,
                                  quantidade: combosDisponiveis ?? 1,
                                  validade: '',
                                  lote: 'COMBO',
                                  foto: fotoBanner,
                                  itensCombo: promoAtual.itensCombo,
                                  promoId: promoAtual.id,
                                };
                                adicionarAoCarrinho(itemComboVirtual);
                              } else if (produtoVinculado) {
                                adicionarAoCarrinho({
                                  ...produtoVinculado,
                                  preco_venda: Number(promoAtual.precoPromocional) || produtoVinculado.preco_venda,
                                  ...(restanteLimite !== null
                                    ? { quantidade: Math.min(produtoVinculado.quantidade, restanteLimite) }
                                    : {}),
                                  promoId: promoAtual.id,
                                } as ItemEstoque);
                              } else {
                                setBusca(promoAtual.titulo);
                              }
                            }}
                            className="px-4 py-1.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/15 text-white text-[11px] font-black uppercase tracking-wider cursor-pointer transition"
                          >
                            {temCombo
                              ? (combosDisponiveis ?? 0) > 0
                                ? 'ADICIONAR COMBO'
                                : 'ESGOTADO'
                              : produtoVinculado
                              ? 'VER MAIS / ADICIONAR'
                              : 'VER MAIS'}
                          </button>
                        </div>
                      </div>

                      {/* Lado Direito: Foto Maior Adaptada ao Container */}
                      {fotoBanner && (
                        <div className="w-32 h-32 sm:w-44 sm:h-36 rounded-2xl overflow-hidden border border-white/25 shadow-lg shrink-0 bg-black/15">
                          <img
                            src={fotoBanner}
                            alt={promoAtual.titulo}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>

                    {/* Bolinhas de paginação */}
                    {promocoesBannerVigentes.length > 1 && (
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                        {promocoesBannerVigentes.map((pDot, iDot) => (
                          <button
                            key={pDot.id}
                            type="button"
                            aria-label={`Ir para promoção ${iDot + 1}`}
                            onClick={() => setIndiceBannerPromo(iDot)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              iDot === idxAtual ? `w-5 ${estiloCor.dotClass}` : 'w-1.5 bg-white/40'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* BARRA DE PESQUISA RÁPIDA (SEM AUTOFILL INDESEJADO) */}
              <div className="relative w-full">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none text-stone-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="search"
                  name="cardapio_pesquisa_cliente_input"
                  id="cardapio_pesquisa_cliente_input"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  readOnly
                  onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar produto por nome, marca ou código..."
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-stone-200 rounded-2xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-2xs transition"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* CATEGORIAS DO CARDÁPIO (PÍLULAS EM LINHA ÚNICA) */}
              {categoriasDisponiveis.length > 0 && (
                ehFoodService ? (
                  <div className="flex items-center gap-2 overflow-x-auto flex-nowrap whitespace-nowrap pb-1.5 pt-0.5 scrollbar-none">
                    <button
                      type="button"
                      onClick={() => setCategoriaSelecionada('todos')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition shrink-0 cursor-pointer border ${
                        categoriaSelecionada === 'todos'
                          ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                          : 'bg-white border-stone-200 text-stone-700 hover:border-amber-300'
                      }`}
                    >
                      Todos
                    </button>
                    {categoriasDisponiveis.map((cat) => {
                      const ativo = categoriaSelecionada === cat.chave;
                      return (
                        <button
                          key={cat.chave}
                          type="button"
                          onClick={() =>
                            setCategoriaSelecionada((prev) => (prev === cat.chave ? 'todos' : cat.chave))
                          }
                          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition shrink-0 cursor-pointer border inline-flex items-center gap-1.5 ${
                            ativo
                              ? 'bg-[#FF8A00] border-[#FF8A00] text-white shadow-xs'
                              : 'bg-white border-stone-200 text-stone-700 hover:border-amber-300'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs font-bold">
                    {categoriasDisponiveis.map((cat) => (
                      <button
                        key={cat.chave}
                        type="button"
                        onClick={() =>
                          setCategoriaSelecionada((prev) => (prev === cat.chave ? 'todos' : cat.chave))
                        }
                        className={`px-3 py-1.5 rounded-2xl transition whitespace-nowrap cursor-pointer shrink-0 ${
                          categoriaSelecionada === cat.chave
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )
              )}

              {/* CARROSSEL HORIZONTAL DE PRODUTOS EM PROMOÇÃO */}
              {promocoesCarrosselVigentes.length > 0 && !busca.trim() && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h3 className="text-sm sm:text-base font-black text-stone-900 flex items-center gap-1.5 m-0">
                      <span>🔥 Em Promoção</span>
                    </h3>
                    <span className="text-[11px] font-bold text-amber-700">
                      {promocoesCarrosselVigentes.length} oferta{promocoesCarrosselVigentes.length > 1 ? 's' : ''} &gt;
                    </span>
                  </div>
                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-none">
                    {promocoesCarrosselVigentes.map((promoItem) => {
                      const codVinculado = String(promoItem.codigoProdutoVinculado || '').trim();
                      const prodVinculado = codVinculado
                        ? produtosDisponiveis.find(
                            (p) =>
                              String(p.codigo || '').trim() === codVinculado ||
                              String(p.codigo_barras || '').trim() === codVinculado
                          )
                        : undefined;
                      const fotoCard = promoItem.imagemUrl || prodVinculado?.foto || '';
                      const precoPromo = Number(promoItem.precoPromocional || 0);
                      const precoAntigo =
                        typeof promoItem.precoOriginal === 'number' && promoItem.precoOriginal > precoPromo
                          ? promoItem.precoOriginal
                          : prodVinculado && Number(prodVinculado.preco_venda) > precoPromo
                          ? Number(prodVinculado.preco_venda)
                          : undefined;
                      const descontoPct =
                        precoAntigo && precoAntigo > precoPromo
                          ? Math.round(((precoAntigo - precoPromo) / precoAntigo) * 100)
                          : 0;
                      const restanteLimite = obterRestantePromocao(promoItem);
                      const isIlimitado = prodVinculado ? ehProdutoEstoqueIlimitado(prodVinculado) : false;
                      const esgotadoItem =
                        (restanteLimite !== null && restanteLimite <= 0) ||
                        (prodVinculado ? !isIlimitado && (prodVinculado.quantidade || 0) <= 0 : false);
                      const itemParaCarrinho: ItemEstoque = prodVinculado
                        ? ({
                            ...prodVinculado,
                            preco_venda: precoPromo > 0 ? precoPromo : prodVinculado.preco_venda,
                            ...(restanteLimite !== null && !isIlimitado
                              ? { quantidade: Math.min(prodVinculado.quantidade, restanteLimite) }
                              : {}),
                            promoId: promoItem.id,
                          } as ItemEstoque)
                        : ({
                            codigo: codVinculado || `PROMO_${promoItem.id}`,
                            nome: promoItem.titulo,
                            categoria: 'Promoções',
                            preco_custo: 0,
                            preco_venda: precoPromo,
                            quantidade: restanteLimite !== null ? restanteLimite : 99,
                            validade: '',
                            lote: 'PROMO',
                            foto: fotoCard,
                            promoId: promoItem.id,
                          } as ItemEstoque);
                      const qtdNoCarrinhoPromo = carrinho[obterChaveItemCarrinho(itemParaCarrinho)]?.qtd || 0;
                      const ehMontavelPromo = Boolean(prodVinculado && produtoTemMontagemFood(prodVinculado));

                      return (
                        <div
                          key={promoItem.id}
                          onClick={() => {
                            if (!esgotadoItem) {
                              if (ehMontavelPromo) {
                                setProdutoFoodCustomizandoCardapio(itemParaCarrinho);
                              } else {
                                adicionarAoCarrinho(itemParaCarrinho);
                              }
                            }
                          }}
                          className={`w-[138px] sm:w-[156px] shrink-0 snap-start bg-white rounded-2xl border p-2 flex flex-col justify-between gap-1.5 shadow-2xs transition cursor-pointer ${
                            qtdNoCarrinhoPromo > 0
                              ? 'border-emerald-400 ring-1 ring-emerald-200'
                              : 'border-amber-200/90 hover:border-amber-400'
                          }`}
                        >
                          <div>
                            <div className="w-full aspect-square rounded-xl bg-stone-50 border border-stone-100 overflow-hidden relative flex items-center justify-center mb-1.5">
                              {fotoCard ? (
                                <img
                                  src={fotoCard}
                                  alt={promoItem.titulo}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  className="w-full h-full object-contain p-1"
                                />
                              ) : (
                                <span className="text-xl">🏷️</span>
                              )}
                              {descontoPct > 0 && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black shadow-xs">
                                  -{descontoPct}%
                                </span>
                              )}
                              {qtdNoCarrinhoPromo > 0 && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-xs">
                                  {qtdNoCarrinhoPromo}x
                                </span>
                              )}
                            </div>

                            <div className="text-xs font-extrabold text-stone-900 leading-tight line-clamp-2 min-h-[2rem]">
                              {promoItem.titulo}
                            </div>
                          </div>

                          <div className="pt-1 flex items-end justify-between gap-1">
                            <div className="min-w-0">
                              {precoAntigo && (
                                <div className="text-[10px] font-semibold text-stone-400 line-through leading-none">
                                  R$ {precoAntigo.toFixed(2).replace('.', ',')}
                                </div>
                              )}
                              <div className="text-sm font-black text-amber-600 leading-tight">
                                R$ {precoPromo.toFixed(2).replace('.', ',')}
                              </div>
                            </div>
                            {esgotadoItem ? (
                              <span className="text-[10px] font-bold text-rose-500">Esgotado</span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (ehMontavelPromo) {
                                    setProdutoFoodCustomizandoCardapio(itemParaCarrinho);
                                  } else {
                                    adicionarAoCarrinho(itemParaCarrinho);
                                  }
                                }}
                                className="w-7 h-7 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-2xs cursor-pointer"
                                title={ehMontavelPromo ? 'Montar produto em promoção' : 'Adicionar promoção'}
                              >
                                +
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* GRID DE PRODUTOS IDÊNTICO AO FORMATO DO PDV (.grid-produtos / .card-produto) */}
              <div className="grid-produtos">
                {carregando && produtosDisponiveis.length === 0 ? (
                  <div
                    style={{
                      gridColumn: '1 / -1',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '60px 20px',
                      textAlign: 'center',
                      color: '#57534e',
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        border: '4px solid #e7e5e4',
                        borderTopColor: '#059669',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite',
                        marginBottom: '16px',
                      }}
                    />
                    <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1c1917' }}>
                      Carregando cardápio da loja...
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#78716c', marginTop: '4px' }}>
                      Sincronizando produtos e fotos em tempo real
                    </div>
                  </div>
                ) : produtosExibicao.length === 0 ? (
                  <div className="vazio">
                    Nenhum produto encontrado nesta categoria. Tente buscar por outro termo ou selecione Todos.
                  </div>
                ) : (
                  produtosExibicao.map((prod, pIdx) => {
                    const promoCarrosselProd = mapaPromoCarrosselPorCodigo.get(String(prod.codigo || '').trim());
                    const promoFoodProd = !promoCarrosselProd && isPromocaoFoodAtiva(prod);
                    const prodEfetivo = promoCarrosselProd
                      ? ({
                          ...prod,
                          preco_venda:
                            Number(promoCarrosselProd.precoPromocional) > 0
                              ? Number(promoCarrosselProd.precoPromocional)
                              : prod.preco_venda,
                          promoId: promoCarrosselProd.id,
                        } as ItemEstoque)
                      : promoFoodProd
                      ? ({
                          ...prod,
                          preco_venda: obterPrecoEfetivoFood(prod),
                        } as ItemEstoque)
                      : prod;
                    const qtdNoCarrinho = carrinho[obterChaveItemCarrinho(prodEfetivo)]?.qtd || 0;
                    const isInternoCard = prod.tipoCadastro === 'interno';
                    const isIlimitadoCard = ehProdutoEstoqueIlimitado(prod);
                    const esgotado = !isIlimitadoCard && (prod.quantidade || 0) <= 0;
                    const eanLimpoCard = !isInternoCard ? String(prod.codigo || '').replace(/\D/g, '') : '';
                    const urlCosmosFallback =
                      eanLimpoCard.length >= 8 && eanLimpoCard.length <= 14
                        ? `https://cdn-cosmos.bluesoft.com.br/products/${eanLimpoCard}`
                        : '';
                    const podeTentarCosmosFallback =
                      Boolean(prod.foto) &&
                      Boolean(urlCosmosFallback) &&
                      ehUrlImagemExternaTerceiro(prod.foto) &&
                      prod.foto !== urlCosmosFallback;
                    const chaveFotoCard = `${String(prod.codigo || '').trim()}_${String(prod.foto || '').trim()}`;
                    const tentativaFoto = tentativaFotoCardapio[chaveFotoCard] || 0;
                    const srcFotoExibicao =
                      !prod.foto || tentativaFoto >= 2
                        ? ''
                        : tentativaFoto === 1 && podeTentarCosmosFallback
                          ? urlCosmosFallback
                          : prod.foto;

                    return (
                      <div
                        key={`cli_card_${prod.codigo}_${pIdx}`}
                        className="card-produto"
                      >
                        <div
                          className="foto-produto"
                          onClick={() => {
                            if (esgotado) return;
                            if (produtoTemMontagemFood(prod)) {
                              setProdutoFoodCustomizandoCardapio(prodEfetivo);
                            } else {
                              adicionarAoCarrinho(prodEfetivo);
                            }
                          }}
                        >
                          {srcFotoExibicao ? (
                            <img
                              src={srcFotoExibicao}
                              alt={prod.nome}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={() => {
                                setTentativaFotoCardapio((prev) => {
                                  const atual = prev[chaveFotoCard] || 0;
                                  const proximo = atual === 0 && podeTentarCosmosFallback ? 1 : 2;
                                  if (atual === proximo) return prev;
                                  return { ...prev, [chaveFotoCard]: proximo };
                                });
                              }}
                            />
                          ) : (
                            'Sem imagem'
                          )}

                          {isInternoCard && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                background: '#d97706',
                                color: '#fff',
                                borderRadius: '6px',
                                padding: '2px 6px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                              }}
                            >
                              {loja?.segmentoLoja === 'agropecuaria'
                                ? '🌾 Agro'
                                : loja?.segmentoLoja === 'utilidades_lar'
                                ? '🏠 Loja'
                                : '🍢 Adega'}
                            </div>
                          )}

                          {qtdNoCarrinho > 0 && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '6px',
                                right: '6px',
                                background: '#16a34a',
                                color: '#fff',
                                borderRadius: '12px',
                                padding: '2px 7px',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                              }}
                            >
                              🛒 {qtdNoCarrinho} na sacola
                            </div>
                          )}
                        </div>

                        <div className="info-card">
                          <div>
                            <div
                              className="nome-prod"
                              onClick={() => {
                                if (esgotado) return;
                                if (produtoTemMontagemFood(prod)) {
                                  setProdutoFoodCustomizandoCardapio(prodEfetivo);
                                } else {
                                  adicionarAoCarrinho(prodEfetivo);
                                }
                              }}
                            >
                              {prod.nome}
                              {prod.destaqueFood && (
                                <span
                                  style={{
                                    marginLeft: '5px',
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    color: '#b45309',
                                    background: '#fef3c7',
                                    padding: '1px 5px',
                                    borderRadius: '6px',
                                  }}
                                >
                                  🔥 Destaque
                                </span>
                              )}
                            </div>
                            <div className="detalhe" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span>{prod.categoria || prod.marca || `Cód: ${prod.codigo}`}</span>
                              {isInternoCard && (
                                <span
                                  style={{
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    borderRadius: '4px',
                                    padding: '1px 4px',
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  Balcão
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ marginTop: '4px' }}>
                            <div className="detalhe">
                              {isIlimitadoCard ? (
                                <span style={{ color: '#059669', fontWeight: 700 }}>
                                  {ehFoodService ? '🍕 Feito na hora' : '♾️ Disponível (Balcão)'}
                                </span>
                              ) : esgotado ? (
                                <span style={{ color: '#dc2626', fontWeight: 700 }}>
                                  Indisponível no momento
                                </span>
                              ) : (
                                <>
                                  Disponível: <b>{prod.quantidade} un</b>
                                </>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', gap: '4px', flexWrap: 'wrap' }}>
                              <div className="detalhe preco-destaque" style={{ whiteSpace: 'nowrap' }}>
                                {(promoCarrosselProd || promoFoodProd) && Number(prod.preco_venda) > Number(prodEfetivo.preco_venda) && (
                                  <span style={{ fontSize: '0.72rem', color: '#9ca3af', textDecoration: 'line-through', marginRight: '5px', fontWeight: 600 }}>
                                    R$ {Number(prod.preco_venda).toFixed(2)}
                                  </span>
                                )}
                                <span>R$ {Number(prodEfetivo.preco_venda).toFixed(2)}</span>
                              </div>

                              {esgotado ? (
                                <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>Esgotado</span>
                              ) : qtdNoCarrinho > 0 ? (
                                <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-0.5 font-black shadow-2xs shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => removerDoCarrinho(obterChaveItemCarrinho(prodEfetivo))}
                                    className="w-6 h-6 rounded-lg bg-white hover:bg-emerald-100 flex items-center justify-center text-emerald-800 transition cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs px-1 font-mono">{qtdNoCarrinho}</span>
                                  <button
                                    type="button"
                                    onClick={() => adicionarAoCarrinho(prodEfetivo)}
                                    className="w-6 h-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : produtoTemMontagemFood(prod) ? (
                                <button
                                  type="button"
                                  onClick={() => setProdutoFoodCustomizandoCardapio(prodEfetivo)}
                                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-black cursor-pointer whitespace-nowrap shadow-2xs"
                                  title="Escolher tamanho, borda e adicionais"
                                >
                                  ✨ Montar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => adicionarAoCarrinho(prodEfetivo)}
                                  style={{
                                    background: '#e0f2fe',
                                    color: '#0369a1',
                                    border: '1px solid #7dd3fc',
                                    borderRadius: '6px',
                                    padding: '4px 7px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title="Adicionar produto à sacola"
                                >
                                  <span>🛒</span>
                                  <span>+ Sacola</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Sentinela + botões manuais de carregamento para nunca travar no scroll */}
                {limiteVisivelCliente < totalItensCliente && (
                  <div
                    ref={sentinelaScrollClienteRef}
                    className="col-span-full py-4 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs font-bold text-stone-600"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLimiteVisivelCliente((prev) => Math.min(prev + 48, totalItensCliente))
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer transition"
                    >
                      Carregar mais produtos ({Math.min(limiteVisivelCliente, totalItensCliente)} de {totalItensCliente})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLimiteVisivelCliente(totalItensCliente)}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 font-bold text-xs cursor-pointer transition"
                    >
                      Mostrar todos ({totalItensCliente})
                    </button>
                  </div>
                )}
                {limiteVisivelCliente >= totalItensCliente && totalItensCliente > 48 && (
                  <div className="col-span-full py-3 text-center text-xs font-semibold text-stone-400">
                    ✓ Todos os {totalItensCliente} produtos foram carregados
                  </div>
                )}
              </div>



              {/* BARRA FLUTUANTE DE FINALIZAÇÃO NO RODAPÉ */}
              {totalItensQtd > 0 && (
                <div className="sticky bottom-0 z-20 pt-2">
                  <div className="p-3.5 rounded-2xl bg-emerald-700 text-white shadow-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white text-emerald-800 font-black text-sm flex items-center justify-center shadow-xs">
                        {totalItensQtd}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-emerald-100 block leading-tight">
                          Total ({tipoPedido === 'retirada' ? 'Retirada' : 'com Entrega'}):
                        </span>
                        <span className="text-lg font-black font-mono leading-none">
                          R$ {valorTotalFinal.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEtapa('carrinho')}
                      className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer"
                    >
                      <span>Ver Carrinho</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 2: CARRINHO / SACOLA DO CLIENTE                    */}
          {/* ======================================================== */}
          {etapa === 'carrinho' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-600" />
                  <span>Sua Sacola ({totalItensQtd} itens)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setEtapa('vitrine')}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  + Continuar Comprando
                </button>
              </div>

              {itensCarrinho.length > 0 ? (
                <div className="space-y-2.5">
                  {itensCarrinho.map(({ item, qtd }) => (
                    <div
                      key={item.codigo}
                      className="p-3 bg-white border border-stone-200 rounded-2xl flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.foto ? (
                          <img
                            src={item.foto}
                            alt=""
                            className="w-12 h-12 object-contain p-1 bg-stone-50 rounded-xl border border-stone-100 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center text-xs font-bold text-stone-400 shrink-0">
                            Sem foto
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-stone-900 truncate">{item.nome}</h4>
                          <span className="text-xs text-emerald-700 font-black font-mono">
                            R$ {((Number(item.preco_venda) || 0) * (Number(qtd) || 0)).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-stone-100 px-2 py-1 rounded-xl shrink-0">
                        <button
                          type="button"
                          onClick={() => removerDoCarrinho(obterChaveItemCarrinho(item))}
                          className="w-6 h-6 rounded-lg bg-white hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer shadow-2xs"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold font-mono w-4 text-center">{qtd}</span>
                        <button
                          type="button"
                          onClick={() => adicionarAoCarrinho(item)}
                          className="w-6 h-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Resumo Financeiro */}
                  <div className="p-4 bg-white border border-stone-200 rounded-2xl space-y-2 text-xs shadow-2xs">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal Itens:</span>
                      <span className="font-mono font-bold">R$ {subtotalCarrinho.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>Taxa de Entrega:</span>
                      <span className={`font-mono font-bold ${tipoPedido === 'retirada' || tipoPedido === 'mesa' || cupomFreteGratis ? 'text-emerald-700' : 'text-stone-800'}`}>
                        {tipoPedido === 'retirada'
                          ? 'Grátis (Retirada)'
                          : tipoPedido === 'mesa'
                          ? 'Grátis (Mesa)'
                          : cupomFreteGratis
                          ? 'Grátis (Cupom)'
                          : `+ R$ ${taxaEntregaEfetiva.toFixed(2)}`}
                      </span>
                    </div>
                    {resumoCompreGanhe.descontoProgressivo > 0 && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Desconto progressivo:</span>
                        <span className="font-mono">- R$ {resumoCompreGanhe.descontoProgressivo.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-base text-stone-900 pt-2 border-t border-stone-100">
                      <span>Total do Pedido:</span>
                      <span className="text-emerald-700 font-mono">R$ {valorTotalFinal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEtapa('checkout')}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    <span>Ir para o Endereço & Pagamento</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="p-12 text-center text-stone-400 space-y-3 bg-white rounded-3xl border border-stone-200">
                  <ShoppingCart className="w-12 h-12 mx-auto text-stone-300" />
                  <p className="font-bold text-stone-700 text-sm">Sua sacola está vazia.</p>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Escolher Produtos
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 3: CHECKOUT (ENDEREÇO & FORMA DE PAGAMENTO)         */}
          {/* ======================================================== */}
          {etapa === 'checkout' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-emerald-600" />
                  <span>{tipoPedido === 'delivery' ? 'Dados para Entrega' : 'Dados para Retirada'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setEtapa('carrinho')}
                  className="text-xs font-bold text-stone-500 hover:underline cursor-pointer"
                >
                  Voltar ao Carrinho
                </button>
              </div>

              <div className="p-4 bg-white border border-stone-200 rounded-2xl space-y-3 text-xs shadow-2xs">
                {/* Nome e WhatsApp */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-600 block mb-1 font-bold">Seu Nome Completo:</label>
                    <input
                      type="text"
                      value={nomeCliente}
                      onChange={(e) => setNomeCliente(e.target.value)}
                      placeholder="Ex: Carlos Silva"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-stone-600 block mb-1 font-bold">WhatsApp para Contato:</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={telefoneCliente}
                      onChange={(e) => setTelefoneCliente(mascaraTelefone(e.target.value))}
                      placeholder="(00) 90000-0000"
                      maxLength={15}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Seletor de Modalidade: Entrega vs Retirada no Balcão */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoPedido('delivery')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition-all ${
                      tipoPedido === 'delivery'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    🛵 Entrega (Delivery)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoPedido('retirada')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition-all ${
                      tipoPedido === 'retirada'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    🏪 Retirar na Loja (Grátis)
                  </button>
                </div>

                {/* Se for Delivery -> Campos de endereço */}
                {tipoPedido === 'delivery' ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="text-stone-600 block mb-1 font-bold">Rua / Avenida:</label>
                        <input
                          type="text"
                          value={endereco.logradouro}
                          onChange={(e) => setEndereco({ ...endereco, logradouro: e.target.value })}
                          placeholder="Ex: Rua das Flores"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-stone-600 block mb-1 font-bold">Número:</label>
                        <input
                          type="text"
                          value={endereco.numero}
                          onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })}
                          placeholder="123"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-stone-600 block mb-1 font-bold">
                          {temTaxasPorBairro ? 'Região de Entrega' : 'Região / Bairro'}{' '}
                          {temTaxasPorBairro && !bairroSelecionadoId
                            ? '(Selecione o bairro):'
                            : `(Taxa R$ ${taxaEntregaCalculada.toFixed(2)}):`}
                        </label>
                        {temTaxasPorBairro ? (
                          <>
                            <select
                              value={bairroSelecionadoId}
                              onChange={(e) => handleAlterarBairro(e.target.value)}
                              className={`w-full bg-stone-50 border rounded-xl p-2.5 text-stone-900 font-bold focus:outline-none focus:border-emerald-500 ${
                                !bairroSelecionadoId ? 'border-amber-400' : 'border-stone-200'
                              }`}
                            >
                              <option value="">Selecione seu bairro...</option>
                              {listaBairros.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.nome || b.bairro} (R$ {Number(b.taxa ?? b.valor ?? 0).toFixed(2)})
                                </option>
                              ))}
                            </select>
                            {((listaBairros.find((b) => b.id === bairroSelecionadoId)?.nome ||
                              listaBairros.find((b) => b.id === bairroSelecionadoId)?.bairro ||
                              '').toLowerCase().includes('outro')) && (
                              <input
                                type="text"
                                value={endereco.bairro}
                                onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })}
                                placeholder="Digite o nome do seu bairro ou região"
                                className="mt-2 w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                              />
                            )}
                          </>
                        ) : (
                          <input
                            type="text"
                            value={endereco.bairro}
                            onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })}
                            placeholder="Ex: Centro, Vila Nova..."
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                          />
                        )}
                      </div>

                      <div>
                        <label className="text-stone-600 block mb-1 font-bold">Complemento / Apto:</label>
                        <input
                          type="text"
                          value={endereco.complemento}
                          onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })}
                          placeholder="Apto 42 Bloco B"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-stone-600 block mb-1 font-bold">Ponto de Referência (opcional):</label>
                      <input
                        type="text"
                        value={endereco.referencia}
                        onChange={(e) => setEndereco({ ...endereco, referencia: e.target.value })}
                        placeholder="Próximo à padaria, portão branco..."
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    {/* Compartilhar Localização GPS / Mapa (Opcional) */}
                    <div className="p-2.5 rounded-xl border border-stone-200 bg-stone-50 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Localização no Mapa para o Entregador (Opcional)</span>
                        </div>
                        {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleCapturarLocalizacaoCliente}
                              disabled={capturandoGps}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {capturandoGps ? '⏳ Atualizando...' : '🔄 Atualizar GPS'}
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
                              className="px-2 py-1 rounded-lg bg-white border border-stone-300 text-stone-600 text-[11px] font-bold cursor-pointer"
                            >
                              Remover
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleCapturarLocalizacaoCliente}
                            disabled={capturandoGps}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                          >
                            {capturandoGps ? '⏳ Obtendo GPS...' : '📍 Compartilhar Minha Localização'}
                          </button>
                        )}
                      </div>

                      {erroGps && (
                        <p className="text-[11px] text-amber-700 font-semibold">{erroGps}</p>
                      )}

                      {typeof endereco.latitude === 'number' && typeof endereco.longitude === 'number' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-emerald-700 font-bold">
                            <span>
                              ✅ Localização exata anexada
                              {endereco.precisao ? ` (±${endereco.precisao}m)` : ''}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const linkMapa = `https://www.google.com/maps?q=${endereco.latitude},${endereco.longitude}`;
                                  if (navigator.share) {
                                    navigator.share({
                                      title: 'Minha localização para entrega',
                                      text: 'Localização exata para entrega do pedido:',
                                      url: linkMapa,
                                    }).catch(() => {});
                                  } else {
                                    navigator.clipboard?.writeText(linkMapa).catch(() => {});
                                    alert(`Link do mapa copiado:\n${linkMapa}`);
                                  }
                                }}
                                className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-700 font-bold cursor-pointer"
                              >
                                📤 Compartilhar Localização
                              </button>
                              <a
                                href={`https://www.google.com/maps?q=${endereco.latitude},${endereco.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline text-sky-700"
                              >
                                Abrir no Maps
                              </a>
                            </div>
                          </div>
                          <div className="text-[10px] text-stone-500 font-mono">
                            GPS: {endereco.latitude.toFixed(5)}, {endereco.longitude.toFixed(5)}
                          </div>
                          <div className="rounded-lg overflow-hidden border border-emerald-200 bg-white">
                            <MapaPinVisual
                              latitude={endereco.latitude}
                              longitude={endereco.longitude}
                              alturaClass="h-36"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
                    <Store className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>
                      Você escolheu <strong>Retirar no Balcão</strong> da loja ({loja?.nome || 'Loja Física'}
                      {configDelivery.enderecoLoja?.rua
                        ? ` — ${configDelivery.enderecoLoja.rua}, ${configDelivery.enderecoLoja.numero || 'S/N'}`
                        : loja?.endereco
                          ? ` — ${loja.endereco}`
                          : ''}
                      ). Seu pedido estará pronto em aproximadamente 15-20 minutos!
                    </span>
                  </div>
                )}

                <div>
                  <label className="text-stone-600 block mb-1 font-bold">Observações do Pedido:</label>
                  <input
                    type="text"
                    value={observacaoGeral}
                    onChange={(e) => setObservacaoGeral(e.target.value)}
                    placeholder="Ex: Não tocar campainha, ligar quando chegar..."
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Formas de Pagamento */}
              <div className="p-4 bg-white border border-stone-200 rounded-2xl space-y-3 text-xs shadow-2xs">
                <span className="font-bold text-sm text-stone-900 block">Forma de Pagamento:</span>

                <div className="grid grid-cols-2 gap-2">
                  {configDelivery.aceitaPix !== false && (
                    <button
                      type="button"
                      onClick={() => setFormaPagamento('pix')}
                      className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                        formaPagamento === 'pix'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <PixIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div>PIX</div>
                        <span className="text-[10px] font-normal text-stone-500">Chave na tela</span>
                      </div>
                    </button>
                  )}

                  {configDelivery.aceitaCartaoEntrega !== false && (
                    <>
                      <button
                        type="button"
                        onClick={() => setFormaPagamento('cartao_credito')}
                        className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                          formaPagamento === 'cartao_credito'
                            ? 'bg-sky-50 border-sky-500 text-sky-800 shadow-xs'
                            : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        <span className="text-base">💳</span>
                        <div>
                          <div>Cartão Crédito</div>
                          <span className="text-[10px] font-normal text-stone-500">Na maquininha</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormaPagamento('cartao_debito')}
                        className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                          formaPagamento === 'cartao_debito'
                            ? 'bg-sky-50 border-sky-500 text-sky-800 shadow-xs'
                            : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        <span className="text-base">💳</span>
                        <div>
                          <div>Cartão Débito</div>
                          <span className="text-[10px] font-normal text-stone-500">Na maquininha</span>
                        </div>
                      </button>
                    </>
                  )}

                  {configDelivery.aceitaDinheiro !== false && (
                    <button
                      type="button"
                      onClick={() => setFormaPagamento('dinheiro')}
                      className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                        formaPagamento === 'dinheiro'
                          ? 'bg-amber-50 border-amber-500 text-amber-800 shadow-xs'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <span className="text-base">💵</span>
                      <div>
                        <div>Dinheiro</div>
                        <span className="text-[10px] font-normal text-stone-500">No ato da entrega</span>
                      </div>
                    </button>
                  )}
                </div>

                {formaPagamento === 'dinheiro' && (
                  <div className="pt-2">
                    <label className="text-stone-600 block mb-1 font-bold">Troco para quanto? (R$):</label>
                    <input
                      type="number"
                      value={trocoPara}
                      onChange={(e) => setTrocoPara(e.target.value)}
                      placeholder="Ex: 50.00 (deixe vazio se não precisar)"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-stone-900"
                    />
                  </div>
                )}

                {formaPagamento === 'pix' && pixOnlineDelivery.ativo ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5">
                    <PixIcon className="w-5 h-5 shrink-0 text-emerald-700" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-emerald-800">
                        PIX Automático com Confirmação Instantânea ({pixOnlineDelivery.provedorNome})
                      </div>
                      <div className="text-[11px] text-emerald-800/90 leading-snug mt-0.5">
                        Ao confirmar o pedido, o QR Code oficial será gerado na tela seguinte e reconhecido
                        automaticamente assim que você pagar.
                      </div>
                    </div>
                  </div>
                ) : formaPagamento === 'pix' && configDelivery.chavePix ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <PixIcon className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] text-emerald-700 uppercase font-black">Chave PIX da Loja:</div>
                        <span className="font-mono font-bold truncate block">{configDelivery.chavePix}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopiarPix(configDelivery.chavePix || '')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {pixCopiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{pixCopiado ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Botão de Finalizar Pedido (ou aviso cinza sem ação quando loja fechada) */}
              {!statusLoja.aberta ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="w-full py-4 bg-stone-300 text-stone-600 border border-stone-300 font-black text-base rounded-2xl shadow-none cursor-not-allowed pointer-events-none select-none"
                >
                  🚫 LOJA FECHADA ({statusLoja.horarioFormatado})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalizarPedido}
                  disabled={enviandoPedido}
                  className={`w-full py-4 text-white font-black text-base rounded-2xl shadow-xl transition transform active:scale-98 ${
                    !enviandoPedido
                      ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer'
                      : 'bg-emerald-600/80 cursor-wait'
                  }`}
                >
                  {enviandoPedido
                    ? 'ENVIANDO PEDIDO...'
                    : `CONFIRMAR PEDIDO (R$ ${valorTotalFinal.toFixed(2)})`}
                </button>
              )}

              {/* Link discreto de Termos abaixo do botão */}
              <div className="text-center pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAvisoPrivacidadeResultado(null);
                    setConfirmandoExclusaoDados(false);
                    setModalPrivacidadeVisivel(true);
                  }}
                  className="text-[11px] text-emerald-700 font-bold underline cursor-pointer hover:text-emerald-800"
                >
                  Termos de Uso e Política de Privacidade (LGPD)
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 4: RASTREIO DO PEDIDO AO VIVO (COM CÓDIGO PIN)     */}
          {/* ======================================================== */}
          {etapa === 'rastreio' && pedidoRastreioAtual && (() => {
            const metaStatus = obterMetaStatusRastreioCliente(pedidoRastreioAtual);
            const ehRetirada = pedidoRastreioAtual.tipo_pedido === 'retirada';
            const etapaPreparoAtiva = ['em_separacao', 'pronto', 'saiu_para_entrega', 'entregue'].includes(
              pedidoRastreioAtual.status
            );
            const etapaRotaAtiva = ehRetirada
              ? ['pronto', 'saiu_para_entrega', 'entregue'].includes(pedidoRastreioAtual.status)
              : ['saiu_para_entrega', 'entregue'].includes(pedidoRastreioAtual.status);
            const etapaEntregueAtiva = pedidoRastreioAtual.status === 'entregue';

            return (
            <div className="space-y-3.5 max-w-lg mx-auto text-center py-2">
              {pedidoRastreioAtual.status === 'cancelado' ? (
                <>
                  <div className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto border ${metaStatus.iconWrapClass}`}>
                    <X className="w-10 h-10 stroke-[2.5]" />
                  </div>
                  <div>
                    <span className={`text-xs uppercase font-extrabold tracking-widest ${metaStatus.badgeClass}`}>
                      {metaStatus.badge}
                    </span>
                    <h2 className="text-2xl font-black text-stone-900 mt-1 font-mono">
                      Pedido #{formatarNumeroPedido(pedidoRastreioAtual.numeroPedido)}
                    </h2>
                    {pedidoRastreioAtual.motivoCancelamento && (
                      <div className="mt-3 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                        Motivo: {pedidoRastreioAtual.motivoCancelamento}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className={`w-14 h-14 rounded-3xl flex items-center justify-center mx-auto border ${metaStatus.iconWrapClass}`}>
                    {pedidoRastreioAtual.status === 'saiu_para_entrega' ? (
                      <Bike className="w-8 h-8" />
                    ) : pedidoRastreioAtual.status === 'em_separacao' || pedidoRastreioAtual.status === 'pronto' ? (
                      <Clock className="w-8 h-8" />
                    ) : (
                      <CheckCircle2 className="w-8 h-8" />
                    )}
                  </div>

                  <div>
                    <span className={`text-xs uppercase font-extrabold tracking-wider ${metaStatus.badgeClass}`}>
                      {metaStatus.badge}
                    </span>
                    <h2 className="text-2xl font-black text-stone-900 mt-1 font-mono">
                      Pedido #{formatarNumeroPedido(pedidoRastreioAtual.numeroPedido)}
                    </h2>
                    <p className="text-xs text-stone-600 mt-1 leading-snug">
                      {metaStatus.subtitulo}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1">
                      Tempo estimado: <strong>{loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25} a ${configDelivery.tempoMaximoMinutos || 45} min`}</strong>
                    </p>
                  </div>
                </>
              )}

              {/* PAGAMENTO PIX AUTOMÁTICO AO VIVO NO RASTREIO */}
              {pedidoRastreioAtual.formaPagamento === 'pix' && pedidoRastreioAtual.status !== 'cancelado' && (
                pedidoRastreioAtual.pagamentoConfirmado ? (
                  <div className="bg-emerald-50 border-2 border-emerald-400 p-4 rounded-2xl text-left flex items-center gap-3 shadow-2xs">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-emerald-900 uppercase tracking-wide">
                        Pagamento PIX Confirmado!
                      </div>
                      <p className="text-[11px] text-emerald-800 leading-snug mt-0.5">
                        Seu pagamento já foi reconhecido automaticamente pela loja. Não é necessário pagar na entrega.
                      </p>
                    </div>
                  </div>
                ) : pixOnlineDelivery.ativo ? (
                  <div className="bg-white border-2 border-emerald-300 p-4 rounded-2xl text-center space-y-3 shadow-xs">
                    <div className="text-xs font-black text-emerald-800 uppercase tracking-wide">
                      Pague via PIX Automático ({pixOnlineDelivery.provedorNome || 'Banco da Loja'})
                    </div>
                    {carregandoCobrancaDeliveryPix && !cobrancaDeliveryPix && (
                      <div className="py-4 text-xs text-stone-600 font-semibold flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Gerando QR Code PIX exclusivo deste pedido...</span>
                      </div>
                    )}
                    {qrSvgDeliveryUrl && cobrancaDeliveryPix && (
                      <>
                        <div className="inline-block p-2 bg-white border border-stone-200 rounded-xl shadow-2xs">
                          <img
                            src={qrSvgDeliveryUrl}
                            alt="QR Code PIX do Pedido"
                            className="w-44 h-44 mx-auto"
                          />
                        </div>
                        <div className="text-sm font-black text-stone-900">
                          Valor exato: R$ {Number(cobrancaDeliveryPix.valor || pedidoRastreioAtual.valorTotal || 0).toFixed(2).replace('.', ',')}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(cobrancaDeliveryPix.qrCode).catch(() => {});
                              setPixCopiaColaCopiado(true);
                              setTimeout(() => setPixCopiaColaCopiado(false), 2400);
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {pixCopiaColaCopiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            <span>{pixCopiaColaCopiado ? 'Código PIX Copiado!' : 'Copiar PIX Copia e Cola'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void consultarCobrancaPixDeliveryServidor({
                                lojaId: lojaScopeId,
                                pedidoId: pedidoRastreioAtual.id,
                                codigoEntregaPin: String(pedidoRastreioAtual.codigoEntregaPin || ''),
                                cobrancaId: cobrancaDeliveryPix.cobrancaId,
                              }).then((res) => {
                                if (res.sucesso && res.cobranca) {
                                  setCobrancaDeliveryPix(res.cobranca);
                                  if (res.cobranca.pago) {
                                    marcarPedidoDeliveryPagoRef.current(pedidoRastreioAtual);
                                  }
                                }
                              });
                            }}
                            className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-bold text-xs cursor-pointer"
                          >
                            Já paguei • Verificar
                          </button>
                        </div>
                        <p className="text-[11px] text-stone-500">
                          ⏳ A confirmação acontece automaticamente segundos após pagar no aplicativo do seu banco.
                        </p>
                      </>
                    )}
                    {erroCobrancaDeliveryPix && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                        ⚠️ {erroCobrancaDeliveryPix}
                      </div>
                    )}
                  </div>
                ) : null
              )}

              {/* LINHA DO TEMPO DO STATUS AO VIVO (POSICIONADA NO TOPO PARA VISIBILIDADE IMEDIATA) */}
              <div className="bg-white border border-stone-200 p-4 rounded-2xl text-left space-y-3 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <h4 className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
                      Status do Pedido (Ao Vivo)
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void sincronizarMeusPedidosAgora(true)}
                    disabled={sincronizandoPedidos}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold transition cursor-pointer disabled:opacity-60"
                    title="Verificar status atualizado agora"
                  >
                    <RefreshCw className={`w-3 h-3 ${sincronizandoPedidos ? 'animate-spin' : ''}`} />
                    <span>{sincronizandoPedidos ? 'Atualizando...' : 'Atualizar'}</span>
                  </button>
                </div>

                {ultimaAtualizacaoRastreio && (
                  <p className="text-[10px] text-stone-400 font-mono -mt-1.5">
                    Última verificação às{' '}
                    {new Date(ultimaAtualizacaoRastreio).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </p>
                )}

                {pedidoRastreioAtual.status === 'cancelado' ? (
                  <div className="flex items-center gap-3 text-red-600 font-bold text-xs">
                    <div className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shrink-0">✕</div>
                    <span>Pedido cancelado ({pedidoRastreioAtual.motivoCancelamento || 'Cancelado pelo estabelecimento'})</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center gap-3 text-emerald-700 font-bold">
                      <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs shrink-0">✓</div>
                      <span>1. Pedido Recebido na Loja</span>
                    </div>

                    <div className={`flex items-center gap-3 ${etapaPreparoAtiva ? 'text-amber-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${etapaPreparoAtiva ? 'bg-amber-500 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        {etapaPreparoAtiva && pedidoRastreioAtual.status !== 'em_separacao' ? '✓' : '2'}
                      </div>
                      <span className="flex items-center gap-1.5 flex-wrap">
                        <span>2. Em Preparo e Separação</span>
                        {pedidoRastreioAtual.status === 'em_separacao' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                            Atual
                          </span>
                        )}
                        {pedidoRastreioAtual.status === 'pronto' && !ehRetirada && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-black uppercase">
                            Pronto p/ envio
                          </span>
                        )}
                      </span>
                    </div>

                    <div className={`flex items-center gap-3 ${etapaRotaAtiva ? 'text-purple-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${etapaRotaAtiva ? 'bg-purple-600 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        {etapaEntregueAtiva ? '✓' : '3'}
                      </div>
                      <span className="flex items-center gap-1.5 flex-wrap">
                        <span>
                          {ehRetirada ? '3. Pronto para Retirada no Balcão' : '3. Motoboy a Caminho do Endereço'}
                        </span>
                        {pedidoRastreioAtual.status === 'saiu_para_entrega' && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-black uppercase">
                            {pedidoRastreioAtual.chegouAoEndereco ? 'No endereço' : 'Em rota'}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className={`flex items-center gap-3 ${etapaEntregueAtiva ? 'text-emerald-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${etapaEntregueAtiva ? 'bg-emerald-600 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        {etapaEntregueAtiva ? '✓' : '4'}
                      </div>
                      <span>
                        {ehRetirada ? '4. Retirado com Sucesso via PIN' : '4. Entregue com Sucesso via PIN'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* CARD DE DESTAQUE DO PIN DE ENTREGA */}
              {pedidoRastreioAtual.status !== 'cancelado' && (
                <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-4 rounded-3xl text-white shadow-xl space-y-1.5">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-100">
                    <KeyRound className="w-4 h-4" />
                    <span>Código de Segurança (PIN de Entrega)</span>
                  </div>
                  <div className="text-4xl font-mono font-black tracking-widest py-0.5">
                    {pedidoRastreioAtual.codigoEntregaPin}
                  </div>
                  <p className="text-xs text-emerald-100 font-medium">
                    Informe este código de {String(pedidoRastreioAtual.codigoEntregaPin || '').length || 6} dígitos para o entregador para confirmar o recebimento!
                  </p>
                </div>
              )}

              {/* BOTÃO ENVIAR PEDIDO NO WHATSAPP DA LOJA */}
              <button
                type="button"
                onClick={() => handleEnviarPedidoWhatsAppLoja(pedidoRastreioAtual)}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Enviar Confirmação no WhatsApp da Loja</span>
              </button>

              {/* Resumo dos Itens */}
              <div className="p-4 bg-white border border-stone-200 rounded-2xl text-left space-y-2 text-xs shadow-2xs">
                <span className="font-bold text-stone-900 block">Itens do Pedido:</span>
                {pedidoRastreioAtual.itens.map((it, i) => (
                  <div key={i} className="flex justify-between text-stone-700">
                    <span>{it.quantidade}x {it.nome}</span>
                    <span className="font-mono font-bold text-stone-900">R$ {Number(it.subtotal || 0).toFixed(2)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-stone-900 pt-2 border-t border-stone-100">
                  <span>Total ({pedidoRastreioAtual.tipo_pedido === 'retirada' ? 'Retirada' : 'com taxa'}):</span>
                  <span className="text-emerald-700 text-sm font-black font-mono">
                    R$ {Number(pedidoRastreioAtual.valorTotal || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Regra de Cancelamento dentro do Rastreio */}
              {pedidoRastreioAtual.status === 'pendente' && (
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-left space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Aguardando aceite da loja</strong>
                      <span className="text-[11px] text-amber-800">
                        Você pode cancelar grátis diretamente aqui antes da loja iniciar o preparo.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMotivoCancelamentoCliente('');
                      setPedidoParaCancelarCliente(pedidoRastreioAtual);
                    }}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold text-xs transition cursor-pointer"
                  >
                    ✕ Cancelar Pedido Agora
                  </button>
                </div>
              )}

              {(pedidoRastreioAtual.status === 'em_separacao' ||
                pedidoRastreioAtual.status === 'pronto' ||
                pedidoRastreioAtual.status === 'saiu_para_entrega') && (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-left space-y-2">
                  <div className="text-[11px] text-slate-700 leading-relaxed">
                    <strong>Regra de Cancelamento:</strong> seu pedido já foi aceito e está em preparo ou rota de entrega. Para cancelar ou ajustar, fale direto com a loja:
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSolicitarCancelamentoWhatsApp(pedidoRastreioAtual)}
                    className="w-full py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs transition cursor-pointer"
                  >
                    💬 Solicitar Cancelamento no WhatsApp da Loja
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEtapa('vitrine')}
                className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Voltar ao Cardápio
              </button>

            </div>
            );
          })()}

          {/* ======================================================== */}
          {/* ETAPA 5: MEUS PEDIDOS ANTERIORES                          */}
          {/* ======================================================== */}
          {etapa === 'meus_pedidos' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200 flex-wrap gap-2">
                <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-600" />
                  <span>Meus Pedidos Nesta Loja</span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void sincronizarMeusPedidosAgora(true)}
                    disabled={sincronizandoPedidos}
                    className="px-2.5 py-1.5 bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${sincronizandoPedidos ? 'animate-spin' : ''}`} />
                    <span>{sincronizandoPedidos ? 'Atualizando...' : 'Atualizar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Voltar ao Cardápio
                  </button>
                </div>
              </div>

              {pedidosDoCliente.length === 0 ? (
                <div className="p-10 text-center text-stone-500 space-y-2 bg-white rounded-3xl border border-stone-200">
                  <Bike className="w-8 h-8 mx-auto opacity-40 text-emerald-600" />
                  <p className="font-bold text-stone-800 text-sm">Nenhum pedido recente encontrado.</p>
                  <p className="text-xs text-stone-400">
                    Por segurança e privacidade (LGPD), apenas os pedidos realizados neste aparelho aparecem aqui.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pedidosDoCliente.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 bg-white border border-stone-200 rounded-2xl space-y-2 text-xs shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-black text-sm text-stone-900">
                          #{formatarNumeroPedido(p.numeroPedido)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase ${
                          p.status === 'cancelado'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : p.status === 'pendente'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : p.status === 'em_separacao'
                            ? 'bg-amber-100 text-amber-700 border border-amber-200'
                            : p.status === 'pronto'
                            ? 'bg-teal-100 text-teal-700 border border-teal-200'
                            : p.status === 'saiu_para_entrega'
                            ? 'bg-purple-100 text-purple-700 border border-purple-200'
                            : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                        }`}>
                          {p.status === 'cancelado'
                            ? '✕ Cancelado'
                            : p.status === 'pendente'
                            ? '● Em Análise'
                            : p.status === 'em_separacao'
                            ? '🔥 Em Preparo'
                            : p.status === 'pronto'
                            ? '📦 Pronto'
                            : p.status === 'saiu_para_entrega'
                            ? '🛵 A Caminho'
                            : '✓ Entregue'}
                        </span>
                      </div>

                      {p.status === 'cancelado' && p.motivoCancelamento && (
                        <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                          Motivo: {p.motivoCancelamento}
                        </div>
                      )}

                      <div className="flex items-center justify-between bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200">
                        <span className="text-emerald-900 font-bold">PIN de Entrega:</span>
                        <span className="font-mono font-black text-lg text-emerald-800 tracking-wider">
                          {p.codigoEntregaPin}
                        </span>
                      </div>

                      <div className="text-stone-500 text-[11px] font-mono">
                        Data: {p.data} às {p.hora} • Total: <strong className="text-stone-900">R$ {Number(p.valorTotal || 0).toFixed(2)}</strong>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPedidoAtivoRastreio(p);
                            setEtapa('rastreio');
                          }}
                          className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-emerald-800 font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Ver Rastreio
                        </button>
                        {p.status === 'pendente' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setMotivoCancelamentoCliente('');
                              setPedidoParaCancelarCliente(p);
                            }}
                            className="py-2 px-3 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold text-xs rounded-xl transition cursor-pointer"
                          >
                            Cancelar
                          </button>
                        ) : p.status === 'em_separacao' || p.status === 'pronto' || p.status === 'saiu_para_entrega' ? (
                          <button
                            type="button"
                            onClick={() => handleSolicitarCancelamentoWhatsApp(p)}
                            className="py-2 px-3 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 font-bold text-xs rounded-xl transition cursor-pointer"
                            title="Pedido já aceito: solicite cancelamento direto com a loja"
                          >
                            Ajuda / Cancelar
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* RODAPÉ DISCRETO APENAS COM O LINK DE TERMOS & PRIVACIDADE (OCULTO EM DADOS PARA ENTREGA) */}
        {etapa !== 'checkout' && (
        <footer className="bg-white border-t border-stone-200 px-3 py-2 flex items-center justify-center text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => {
              setAvisoPrivacidadeResultado(null);
              setConfirmandoExclusaoDados(false);
              setModalPrivacidadeVisivel(true);
            }}
            className="text-emerald-700 hover:underline font-bold cursor-pointer"
          >
            Termos de Uso e Política de Privacidade (LGPD)
          </button>
        </footer>
        )}
        </>
        )}

        {/* MODAL DE CANCELAMENTO PELO CLIENTE */}
        {pedidoParaCancelarCliente && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
            style={{ zIndex: 10000010 }}
          >
            <div className="bg-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 space-y-4 shadow-2xl border border-stone-200">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div>
                  <h3 className="font-black text-sm text-stone-900">
                    Cancelar Pedido #{formatarNumeroPedido(pedidoParaCancelarCliente.numeroPedido)}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Cancelamento imediato antes do preparo pela loja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPedidoParaCancelarCliente(null)}
                  className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-stone-700 block">
                  Por que você deseja cancelar?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Demora na confirmação da loja',
                    'Pedi item ou quantidade errada',
                    'Endereço de entrega incorreto',
                    'Forma de pagamento incorreta',
                    'Desisti da compra',
                  ].map((motivoSug) => (
                    <button
                      key={motivoSug}
                      type="button"
                      onClick={() => setMotivoCancelamentoCliente(motivoSug)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        motivoCancelamentoCliente === motivoSug
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-red-50'
                      }`}
                    >
                      {motivoSug}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={motivoCancelamentoCliente}
                  onChange={(e) => setMotivoCancelamentoCliente(e.target.value)}
                  placeholder="Ou descreva outro motivo (opcional)..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs text-stone-900 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPedidoParaCancelarCliente(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 cursor-pointer"
                >
                  Manter Pedido
                </button>
                <button
                  type="button"
                  onClick={handleConfirmarCancelamentoCliente}
                  disabled={cancelandoPedidoCliente}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {cancelandoPedidoCliente ? 'Cancelando...' : 'Confirmar Cancelamento'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL DE POLÍTICA DE PRIVACIDADE, TERMOS DE USO & EXCLUSÃO DE DADOS (LGPD) */}
        {modalPrivacidadeVisivel && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
            style={{ zIndex: 10000010 }}
          >
            <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <h3 className="text-sm sm:text-base font-black text-stone-900">
                    Política de Privacidade, Uso &amp; LGPD
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalPrivacidadeVisivel(false)}
                  className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs text-stone-700 leading-relaxed">
                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">1. Termos de Uso do Cardápio Online</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Os pedidos são atendidos exclusivamente pelo estabelecimento{' '}
                      <strong>{loja?.marca || loja?.nome || 'selecionado'}</strong> dentro do seu horário de funcionamento.
                    </li>
                    <li>
                      Bebidas alcoólicas e itens restritos são destinados apenas a maiores de <strong>18 anos</strong>.
                    </li>
                    <li>
                      Para sua segurança contra fraudes, cada pedido gera um <strong>PIN exclusivo</strong> que deve ser informado apenas ao entregador no recebimento.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">2. Regra de Cancelamento</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      <strong>Antes do aceite da loja (Em Análise):</strong> o cliente pode cancelar diretamente pelo botão <em>Cancelar</em> sem custos.
                    </li>
                    <li>
                      <strong>Após o aceite (Em Preparo ou A Caminho):</strong> como os produtos já foram separados/despachados, o cancelamento deve ser solicitado diretamente pelo WhatsApp da loja.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">3. Política de Privacidade &amp; Isolamento (LGPD)</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Coletamos apenas <strong>nome, telefone/WhatsApp e endereço de entrega</strong> para preparar e entregar o seu pedido.
                    </li>
                    <li>
                      <strong>Isolamento estrito:</strong> seus dados e pedidos ficam vinculados exclusivamente a esta loja e validados pelo código PIN do seu dispositivo. <strong>Nenhum outro cliente ou outra loja tem acesso aos seus pedidos.</strong>
                    </li>
                    <li>
                      O link temporário enviado ao motoboy é desativado automaticamente <strong>5 minutos após a entrega</strong>.
                    </li>
                  </ul>
                </section>

                <section className="p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <Trash2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-black text-red-900 text-xs">
                        4. Excluir / Anonimizar Meus Dados (LGPD Art. 18)
                      </h4>
                      <p className="text-[11px] text-red-800 mt-0.5">
                        Você pode apagar seu nome, telefone e endereço salvos neste aparelho e anonimizar seus dados pessoais nos pedidos já concluídos ou cancelados nesta loja.
                      </p>
                    </div>
                  </div>

                  {avisoPrivacidadeResultado && (
                    <div className="p-2.5 rounded-xl bg-white border border-red-200 text-stone-800 text-[11px] font-semibold">
                      {avisoPrivacidadeResultado}
                    </div>
                  )}

                  {!confirmandoExclusaoDados ? (
                    <button
                      type="button"
                      onClick={() => setConfirmandoExclusaoDados(true)}
                      className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-red-100 text-red-700 border border-red-300 font-bold text-xs transition cursor-pointer"
                    >
                      🗑️ Quero Excluir Meus Dados
                    </button>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-bold text-red-900">
                        Confirma a exclusão dos seus dados pessoais deste aparelho e a anonimização dos seus pedidos nesta loja?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmandoExclusaoDados(false)}
                          className="flex-1 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 font-bold text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleExcluirDadosClienteLgpd}
                          disabled={excluindoDadosCliente}
                          className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {excluindoDadosCliente ? 'Excluindo...' : 'Confirmar Exclusão'}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <div className="px-5 py-3 border-t border-stone-200 bg-stone-50 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setModalPrivacidadeVisivel(false)}
                  className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

      <FoodCustomizerModal
        visivel={Boolean(produtoFoodCustomizandoCardapio)}
        produto={produtoFoodCustomizandoCardapio}
        saboresCatalogo={estoqueAgrupado
          .filter(
            (it) =>
              it.tipoFood === 'pizza' ||
              String(it.categoria || '').toLowerCase().includes('pizza')
          )
          .map((it) => it.nome)}
        produtosSaboresCatalogo={estoqueAgrupado}
        massasPadrao={configDelivery?.massasFoodPadrao}
        regraPrecoMeioAMeioPadrao={configDelivery?.regraPrecoMeioAMeioPadrao}
        promocoesCategoriaFood={configDelivery?.promocoesCategoriaFood}
        onFechar={() => setProdutoFoodCustomizandoCardapio(null)}
        onConfirmar={handleConfirmarCustomizacaoCardapio}
      />
      </div>
    </div>
  );
};
