import React, { useEffect, useMemo, useRef, useState } from 'react';
import { obterDataLocalISO } from '../../lib/dateUtils';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Bell,
  Bike,
  Boxes,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Edit2,
  ExternalLink,
  FileCheck2,
  FileText,
  Flame,
  Layers,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  MinusCircle,
  Navigation,
  Package,
  Percent,
  Phone,
  Plus,
  PlusCircle,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Unlock,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CancelamentoAuditFood,
  ClienteDevedor,
  ComandaLocal,
  ConfiguracaoDelivery,
  FoodExtraOption,
  FoodMesaConfig,
  FoodSizeOption,
  IngredienteFood,
  ItemComanda,
  ItemEstoque,
  PagamentoComanda,
  PedidoDelivery,
  PermissoesOperador,
  SessaoCaixaTurno,
  StatusPedidoDelivery,
  Supermercado,
  TaxaBairro,
  Venda,
} from '../../types';
import {
  obterLinksExclusivosLoja,
  obterSlugCanonicoLoja,
  tokenPertenceAoNomeAtualLoja,
} from '../../types';
import { mascaraTelefone } from '../../lib/mascaras';
import { FoodKdsMesasSection } from './FoodKdsMesasSection';
import { FoodTicketPrintModal } from './FoodTicketPrintModal';
import { FoodIngredientesPanel } from './FoodIngredientesPanel';
import { FoodGraficosBiPanel } from './FoodGraficosBiPanel';
import { FoodCuponsFidelidadePanel } from './FoodCuponsFidelidadePanel';
import { FoodEntregadoresPanel } from './FoodEntregadoresPanel';
import { FoodClientesAvaliacoesPanel } from './FoodClientesAvaliacoesPanel';
import { FoodEditarPedidoDeliveryModal } from './FoodEditarPedidoDeliveryModal';
import {
  DIAS_SEMANA_CURTO,
  criarHorariosPorDiaPadrao,
} from '../../utils/deliveryHorarios';
import {
  extrairMetadadosPedidoFood,
  gerarLinkMesaQrCode,
} from '../../utils/foodPromocoesAvancadasUtils';
import { gerarQrCodeSvgDataUrl } from '../../utils/pixUtils';
import type { FaixaTaxaKmDelivery, HorarioDiaSemanaDelivery, RegraPrecoMeioAMeio } from '../../types';
import {
  FoodCatalogoAdminPanel,
  isPromocaoFoodAtiva,
  obterPrecoEfetivoFood,
} from '../FoodCatalogoAdminPanel';
import { FoodCustomizerModal, type ResultadoCustomizacaoFood } from '../FoodCustomizerModal';
import { correspondeBusca } from '../../utils/buscaUtils';
import { formatarNumeroPedido } from '../../utils/formatters';
import { ehProdutoEstoqueIlimitado } from '../../utils/relatoriosFinanceiros';
import { salvarPedidoDeliveryFirestore } from '../../lib/firestoreSync';
import {
  atualizarPagamentoPedidoServidor,
  registrarTokenMotoboyServidor,
} from '../../lib/authClient';
import { comprimirImagemParaArmazenamento } from '../../lib/imageCompressor';
import {
  desbloquearAudioFood,
  playWaiterReadyBell,
  vibrarCelularGarcom,
} from '../../utils/foodAudio';
import {
  comandaTemItensParaCozinha,
  produtoVaiParaCozinha,
} from '../../utils/foodCozinhaUtils';
import { MapaPinVisual } from '../MapaPinVisual';
import { PixIcon } from '../PixIcon';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

function escapeHtml(texto: string): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface FoodWorkspaceShellProps {
  loja: Supermercado | null;
  perfilAtivo: string | null;
  permissoesOperador?: PermissoesOperador;
  cargoOperador?: string;
  nomeOperador: string;
  listaLojasMaster?: Supermercado[];
  onTrocarLojaMaster?: (lojaId: string) => void;
  isGestorRede?: boolean;
  gestorRedeNome?: string;
  trocandoLoja?: boolean;
  estoque: ItemEstoque[];
  comandas: ComandaLocal[];
  pedidosDelivery: PedidoDelivery[];
  vendas: Venda[];
  sessaoCaixa: SessaoCaixaTurno | null;
  configDelivery: ConfiguracaoDelivery;
  onSalvarConfigDelivery: (nova: ConfiguracaoDelivery) => void;
  onSalvarProdutoFood: (item: ItemEstoque, editandoCodigo?: string) => Promise<void> | void;
  onExcluirProdutoFood: (item: ItemEstoque, pularConfirmacao?: boolean) => Promise<void> | void;
  onAbrirMesa: (numeroMesa: number, nomeCliente: string) => ComandaLocal;
  onAtualizarComanda: (comanda: ComandaLocal) => void;
  onCancelarComanda?: (comandaId: string) => void;
  onTransferirMesa?: (comandaId: string, numeroMesaDestino: number) => void;
  onFecharComanda: (
    comandaId: string,
    formaPagamento: 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado',
    opcoesFiscais?: { emitirNfce?: boolean; cpfNaNota?: string; clienteFiadoId?: string }
  ) => void;
  onRegistrarPedidoBalcao: (dados: {
    itens: { codigo: string; nome: string; quantidade: number; preco_unitario: number; detalhe?: string }[];
    modalidade: 'retirada' | 'mesa';
    mesaNumero?: number;
    nomeCliente: string;
    telefone: string;
    formaPagamento: 'pix' | 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'pagar_retirada';
    observacao: string;
  }) => { comanda?: ComandaLocal; pedidoDelivery?: PedidoDelivery } | void;
  onAtualizarStatusDelivery: (
    id: string,
    novoStatus: StatusPedidoDelivery,
    motivo?: string,
    pedidoOverride?: PedidoDelivery
  ) => void;
  onAtualizarPedidoDelivery?: (pedido: PedidoDelivery) => void;
  onConcluirPedidoDeliveryCaixa?: (
    pedido: PedidoDelivery,
    opcoesFiscais?: { emitirNfce?: boolean; cpfNaNota?: string }
  ) => void;
  clientesDevedores?: ClienteDevedor[];
  chavePix?: string;
  onAbrirCadastroDevedor?: () => void;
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
  onRegenerarTokensLoja?: (idLoja: string) => Promise<void> | void;
  onSair: () => void;
}

export const FoodWorkspaceShell: React.FC<FoodWorkspaceShellProps> = ({
  loja,
  perfilAtivo,
  permissoesOperador,
  cargoOperador,
  nomeOperador,
  listaLojasMaster = [],
  onTrocarLojaMaster,
  isGestorRede = false,
  gestorRedeNome,
  trocandoLoja = false,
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
  onCancelarComanda,
  onTransferirMesa,
  onFecharComanda,
  onRegistrarPedidoBalcao,
  onAtualizarStatusDelivery,
  onAtualizarPedidoDelivery,
  onConcluirPedidoDeliveryCaixa,
  clientesDevedores = [],
  chavePix,
  onAbrirCadastroDevedor,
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
  onRegenerarTokensLoja,
  onSair,
}) => {
  const [moduloAtivo, setModuloAtivo] = useState<'mesas' | 'cozinha' | 'caixa' | 'admin'>(() => {
    if (cargoOperador === 'Garçom') return 'mesas';
    if (cargoOperador === 'Cozinha (KDS)') return 'cozinha';
    return 'caixa';
  });
  const [subAbaCaixa, setSubAbaCaixa] = useState<'comandas' | 'balcao' | 'producao'>('comandas');
  const [subAbaAdmin, setSubAbaAdmin] = useState<
    | 'graficos'
    | 'metricas'
    | 'cardapio'
    | 'insumos'
    | 'opcoes'
    | 'mesas'
    | 'cupons'
    | 'entregadores'
    | 'clientes'
    | 'cancelamentos'
    | 'aparencia'
  >('cardapio');
  const [pedidoEditandoModal, setPedidoEditandoModal] = useState<PedidoDelivery | null>(null);
  const [mesaQrModalNum, setMesaQrModalNum] = useState<number | null>(null);
  const [modalChamadosAberto, setModalChamadosAberto] = useState(false);
  const [faixaAteKmInput, setFaixaAteKmInput] = useState('');
  const [faixaTaxaInput, setFaixaTaxaInput] = useState('');
  const [faixaTempoInput, setFaixaTempoInput] = useState('');
  const prevChamadosPendentesIdsRef = useRef<Set<string> | null>(null);
  const pedidosAutoCanceladosRef = useRef<Set<string>>(new Set());
  const pedidosDeliveryRef = useRef(pedidosDelivery);
  pedidosDeliveryRef.current = pedidosDelivery;
  const configDraftDirtyRef = useRef(false);
  const lojaIdAnteriorDraftRef = useRef(loja?.id);
  const [agoraSlaMs, setAgoraSlaMs] = useState(() => Date.now());
  const [adminSidebarAberta, setAdminSidebarAberta] = useState(true);
  const podeFood = (acao: keyof PermissoesOperador): boolean => {
    if (perfilAtivo === 'dona_app' || perfilAtivo === 'admin_loja') return true;
    if (!permissoesOperador) {
      if (acao === 'acessar_mesas') return cargoOperador === 'Garçom';
      if (acao === 'acessar_cozinha_kds') return cargoOperador === 'Cozinha (KDS)';
      if (acao === 'acessar_caixa_food') return cargoOperador !== 'Garçom' && cargoOperador !== 'Cozinha (KDS)';
      return false;
    }
    if (acao === 'acessar_mesas') {
      return permissoesOperador.acessar_mesas !== undefined
        ? Boolean(permissoesOperador.acessar_mesas)
        : cargoOperador === 'Garçom' || Boolean(permissoesOperador.vender);
    }
    if (acao === 'acessar_cozinha_kds') {
      return permissoesOperador.acessar_cozinha_kds !== undefined
        ? Boolean(permissoesOperador.acessar_cozinha_kds)
        : cargoOperador === 'Cozinha (KDS)' || Boolean(permissoesOperador.vender);
    }
    if (acao === 'acessar_caixa_food') {
      return permissoesOperador.acessar_caixa_food !== undefined
        ? Boolean(permissoesOperador.acessar_caixa_food)
        : cargoOperador !== 'Garçom' &&
            cargoOperador !== 'Cozinha (KDS)' &&
            Boolean(permissoesOperador.gestao_caixa || permissoesOperador.vender);
    }
    if (acao === 'acessar_admin_food') {
      return permissoesOperador.acessar_admin_food !== undefined
        ? Boolean(permissoesOperador.acessar_admin_food)
        : Boolean(
            permissoesOperador.cadastrar_produtos ||
              permissoesOperador.ver_relatorios ||
              permissoesOperador.ver_graficos ||
              permissoesOperador.gerenciar_equipe
          );
    }
    return Boolean(permissoesOperador[acao]);
  };

  const podeVerMesas = podeFood('acessar_mesas');
  const podeVerCozinha = podeFood('acessar_cozinha_kds');
  const podeVerCaixa = podeFood('acessar_caixa_food');
  const podeVerAdmin = podeFood('acessar_admin_food');
  const totalModulosPermitidos = [podeVerMesas, podeVerCozinha, podeVerCaixa, podeVerAdmin].filter(Boolean).length;
  const isModoGarcomSimples = podeVerMesas && !podeVerAdmin && !podeVerCaixa && !podeVerCozinha;
  const isGarcomApenas =
    perfilAtivo !== 'dona_app' &&
    perfilAtivo !== 'admin_loja' &&
    (isModoGarcomSimples || cargoOperador === 'Garçom');
  const podeVerAlertasLoja =
    perfilAtivo === 'dona_app' ||
    perfilAtivo === 'admin_loja' ||
    (!isGarcomApenas &&
      (podeVerAdmin ||
        podeFood('cadastrar_produtos') ||
        podeFood('ver_relatorios') ||
        podeFood('gestao_caixa')));

  const [somGarcomAtivo, setSomGarcomAtivo] = useState<boolean>(() => {
    try {
      return localStorage.getItem('food_garcom_alerta_som') !== '0';
    } catch {
      return true;
    }
  });
  const [vibracaoGarcomAtiva, setVibracaoGarcomAtiva] = useState<boolean>(() => {
    try {
      return localStorage.getItem('food_garcom_alerta_vibracao') !== '0';
    } catch {
      return true;
    }
  });
  const [modalAlertasGarcomAberto, setModalAlertasGarcomAberto] = useState(false);
  const [alertaMesaProntaToast, setAlertaMesaProntaToast] = useState<{
    comandaId: string;
    rotuloMesa: string;
    cliente: string;
    numeroComanda: number;
  } | null>(null);
  const [mesaFocoExterna, setMesaFocoExterna] = useState<{ num: number; seq: number } | null>(null);
  const prevComandasProntasIdsRef = useRef<Set<string> | null>(null);

  const chamadosGarcomPendentes = useMemo(
    () => (configDelivery?.chamadosGarcomFood || []).filter((c) => c && c.status === 'pendente'),
    [configDelivery?.chamadosGarcomFood]
  );

  const handleAtenderChamadoGarcom = (chamadoId: string) => {
    const lista = (configDelivery?.chamadosGarcomFood || []).map((c) =>
      c.id === chamadoId ? { ...c, status: 'atendido' as const } : c
    );
    onSalvarConfigDelivery({
      ...configDelivery,
      chamadosGarcomFood: lista,
    });
  };

  useEffect(() => {
    const atuais = new Set(chamadosGarcomPendentes.map((c) => c.id));
    if (prevChamadosPendentesIdsRef.current === null) {
      prevChamadosPendentesIdsRef.current = atuais;
      return;
    }
    const chegouNovo = chamadosGarcomPendentes.some((c) => !prevChamadosPendentesIdsRef.current!.has(c.id));
    prevChamadosPendentesIdsRef.current = atuais;
    if (chegouNovo && (podeVerMesas || podeVerCaixa || podeVerAdmin)) {
      if (somGarcomAtivo) playWaiterReadyBell();
      if (vibracaoGarcomAtiva) vibrarCelularGarcom();
    }
  }, [chamadosGarcomPendentes, podeVerMesas, podeVerCaixa, podeVerAdmin, somGarcomAtivo, vibracaoGarcomAtiva]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const agora = Date.now();
      setAgoraSlaMs(agora);
      const limiteAutoMin = Number(configDelivery?.cancelarAutoSemAceiteMinutos || 0);
      if (limiteAutoMin > 0 && (podeVerCaixa || podeVerAdmin)) {
        for (const ped of pedidosDelivery) {
          if (ped.status !== 'pendente') continue;
          if (pedidosAutoCanceladosRef.current.has(ped.id)) continue;
          const ts = Number(ped.timestamp || 0);
          if (ts > 0 && agora - ts >= limiteAutoMin * 60_000) {
            pedidosAutoCanceladosRef.current.add(ped.id);
            onAtualizarStatusDelivery(
              ped.id,
              'cancelado',
              `Cancelado automaticamente após ${limiteAutoMin} min sem aceite.`
            );
          }
        }
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [configDelivery?.cancelarAutoSemAceiteMinutos, pedidosDelivery, podeVerCaixa, podeVerAdmin, onAtualizarStatusDelivery]);

  const handleImprimirQrCodesMesas = (numeros: number[]) => {
    const slugCanonico = loja ? obterSlugCanonicoLoja(loja) : '';
    if (!slugCanonico || numeros.length === 0) return;
    const cards = numeros
      .map((num) => {
        const url = gerarLinkMesaQrCode(window.location.origin, slugCanonico, num);
        const svg = gerarQrCodeSvgDataUrl(url, 220);
        return `<div class="card"><div class="loja">${escapeHtml(loja?.nome || 'Cardápio Digital')}</div><div class="mesa">MESA ${String(num).padStart(2, '0')}</div><img src="${svg}" alt="QR Mesa ${num}" /><div class="cta">Aponte a câmera para ver o cardápio, pedir ou chamar o garçom</div></div>`;
      })
      .join('');
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>QR Codes das Mesas</title>
      <style>body{font-family:Arial,sans-serif;padding:16px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.card{border:2px dashed #222;border-radius:16px;padding:18px;text-align:center;page-break-inside:avoid}.loja{font-size:12px;text-transform:uppercase;color:#666;font-weight:bold}.mesa{font-size:28px;font-weight:900;margin:6px 0 10px}.card img{width:190px;height:190px;margin:0 auto}.cta{font-size:11px;color:#333;margin-top:8px}@media print{.grid{gap:10px}}</style>
      </head><body><div class="grid">${cards}</div><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const extrairNumeroMesa = (mesaOuRef?: string): number | null => {
    const m = String(mesaOuRef || '').match(/(\d+)/);
    return m ? Number(m[1]) : null;
  };

  useEffect(() => {
    if (!podeVerMesas) return;
    const desbloquear = () => {
      desbloquearAudioFood();
    };
    window.addEventListener('pointerdown', desbloquear, { once: true, passive: true });
    window.addEventListener('touchstart', desbloquear, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', desbloquear);
      window.removeEventListener('touchstart', desbloquear);
    };
  }, [podeVerMesas]);

  useEffect(() => {
    const permitidos: ('mesas' | 'cozinha' | 'caixa' | 'admin')[] = [];
    if (podeVerMesas) permitidos.push('mesas');
    if (podeVerCozinha) permitidos.push('cozinha');
    if (podeVerCaixa) permitidos.push('caixa');
    if (podeVerAdmin) permitidos.push('admin');
    if (permitidos.length > 0 && !permitidos.includes(moduloAtivo)) {
      if (cargoOperador === 'Garçom' && podeVerMesas) setModuloAtivo('mesas');
      else if (cargoOperador === 'Cozinha (KDS)' && podeVerCozinha) setModuloAtivo('cozinha');
      else setModuloAtivo(permitidos[0]);
    }
  }, [podeVerMesas, podeVerCozinha, podeVerCaixa, podeVerAdmin, moduloAtivo, cargoOperador]);

  const [abaConfigDeliveryFood, setAbaConfigDeliveryFood] = useState<
    'aparencia' | 'taxas' | 'horarios' | 'pagamentos' | 'links'
  >('aparencia');
  const [logoCardapioDraft, setLogoCardapioDraft] = useState(configDelivery.logoCardapioUrl || '');
  const [capaCardapioDraft, setCapaCardapioDraft] = useState(configDelivery.capaCardapioUrl || '');
  const [tipoCapaDraft, setTipoCapaDraft] = useState<'cor' | 'imagem'>(
    configDelivery.tipoCapaCardapio || (configDelivery.capaCardapioUrl?.trim() ? 'imagem' : 'cor')
  );
  const [corCapaDraft, setCorCapaDraft] = useState(configDelivery.corCapaCardapio || '#D9231B');
  const [corBannerPromoDraft, setCorBannerPromoDraft] = useState(
    configDelivery.corBannerPromocoes || configDelivery.corCapaCardapio || '#D9231B'
  );
  const [erroUploadAparencia, setErroUploadAparencia] = useState<string | null>(null);
  const [mensagemBoasVindasDraft, setMensagemBoasVindasDraft] = useState(
    configDelivery.mensagemBoasVindas || ''
  );
  const [deliveryAtivoDraft, setDeliveryAtivoDraft] = useState(configDelivery.ativo !== false);
  const [taxaFixaDraft, setTaxaFixaDraft] = useState(String(configDelivery.taxaEntregaFixa ?? 0));
  const [valorMinimoDraft, setValorMinimoDraft] = useState(
    String(configDelivery.valorMinimoPedido ?? 0)
  );
  const [tempoMinDraft, setTempoMinDraft] = useState(
    String(configDelivery.tempoMinimoMinutos ?? 25)
  );
  const [tempoMaxDraft, setTempoMaxDraft] = useState(
    String(configDelivery.tempoMaximoMinutos ?? 45)
  );
  const [raioKmDraft, setRaioKmDraft] = useState(String(configDelivery.raioMaximoKm ?? 7));
  const [taxasBairroDraft, setTaxasBairroDraft] = useState<TaxaBairro[]>(
    () => (Array.isArray(configDelivery.taxasBairro) ? configDelivery.taxasBairro : [])
  );
  const [novoBairroNome, setNovoBairroNome] = useState('');
  const [novoBairroTaxa, setNovoBairroTaxa] = useState('');
  const [novoBairroTempo, setNovoBairroTempo] = useState('');
  const [horarioAberturaDraft, setHorarioAberturaDraft] = useState(
    configDelivery.horarioAbertura || '08:00'
  );
  const [horarioFechamentoDraft, setHorarioFechamentoDraft] = useState(
    configDelivery.horarioFechamento || '23:59'
  );
  const [diasFuncionamentoDraft, setDiasFuncionamentoDraft] = useState(
    configDelivery.diasFuncionamentoTexto || ''
  );
  const [instagramLojaDraft, setInstagramLojaDraft] = useState(
    configDelivery.instagramLoja || ''
  );
  const [descricaoSobreLojaDraft, setDescricaoSobreLojaDraft] = useState(
    configDelivery.descricaoSobreLoja || ''
  );
  const [enderecoLojaDraft, setEnderecoLojaDraft] = useState<{
    rua: string;
    numero: string;
    bairro: string;
    cidade: string;
    cep: string;
    latitude: number | null;
    longitude: number | null;
  }>({
    rua: configDelivery.enderecoLoja?.rua || '',
    numero: configDelivery.enderecoLoja?.numero || '',
    bairro: configDelivery.enderecoLoja?.bairro || '',
    cidade: configDelivery.enderecoLoja?.cidade || loja?.cidade || '',
    cep: configDelivery.enderecoLoja?.cep || '',
    latitude:
      typeof configDelivery.enderecoLoja?.latitude === 'number' &&
      Number.isFinite(configDelivery.enderecoLoja.latitude)
        ? configDelivery.enderecoLoja.latitude
        : null,
    longitude:
      typeof configDelivery.enderecoLoja?.longitude === 'number' &&
      Number.isFinite(configDelivery.enderecoLoja.longitude)
        ? configDelivery.enderecoLoja.longitude
        : null,
  });
  const [mapaSeletorLojaAberto, setMapaSeletorLojaAberto] = useState(false);
  const [zoomMapaLoja, setZoomMapaLoja] = useState(16);
  const [linkMapaLojaInput, setLinkMapaLojaInput] = useState('');
  const [buscandoGpsLoja, setBuscandoGpsLoja] = useState(false);
  const [buscandoEnderecoMapa, setBuscandoEnderecoMapa] = useState(false);
  const [erroMapaLoja, setErroMapaLoja] = useState<string | null>(null);
  const [chavePixDraft, setChavePixDraft] = useState(configDelivery.chavePix || '');
  const [telefoneContatoDraft, setTelefoneContatoDraft] = useState(
    configDelivery.telefoneContatoLoja || ''
  );
  const [aceitaPixDraft, setAceitaPixDraft] = useState(configDelivery.aceitaPix !== false);
  const [aceitaDinheiroDraft, setAceitaDinheiroDraft] = useState(
    configDelivery.aceitaDinheiro !== false
  );
  const [aceitaCartaoDraft, setAceitaCartaoDraft] = useState(
    configDelivery.aceitaCartaoEntrega !== false
  );
  const [aceitarAutoDraft, setAceitarAutoDraft] = useState(Boolean(configDelivery.aceitarAutomatico));
  const [imprimirAutoDraft, setImprimirAutoDraft] = useState(
    Boolean(configDelivery.imprimirAutomatico)
  );
  const [larguraImpDraft, setLarguraImpDraft] = useState<'80mm' | '58mm'>(
    configDelivery.larguraImpressao === '58mm' ? '58mm' : '80mm'
  );
  const [repeticoesAlertaDraft, setRepeticoesAlertaDraft] = useState(
    String(configDelivery.repeticoesAlerta ?? 3)
  );
  const [aparenciaSalvaOk, setAparenciaSalvaOk] = useState(false);
  const [linkCardapioCopiadoTop, setLinkCardapioCopiadoTop] = useState(false);

  useEffect(() => {
    const onFoodAdminTab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string; subtab?: string }>).detail;
      if (!detail?.tab) return;
      setModuloAtivo('admin');
      setSubAbaAdmin(detail.tab as any);
      if (
        detail.subtab &&
        ['aparencia', 'taxas', 'horarios', 'pagamentos', 'links'].includes(detail.subtab)
      ) {
        setAbaConfigDeliveryFood(
          detail.subtab as 'aparencia' | 'taxas' | 'horarios' | 'pagamentos' | 'links'
        );
      }
    };
    window.addEventListener('food-admin-tab', onFoodAdminTab);
    return () => window.removeEventListener('food-admin-tab', onFoodAdminTab);
  }, []);

  useEffect(() => {
    const abasPermitidas: Array<typeof subAbaAdmin> = [
      ...(podeFood('cadastrar_produtos') ? (['cardapio', 'opcoes'] as const) : []),
      ...(podeFood('configurar_mesas_food') ? (['mesas'] as const) : []),
      ...(podeFood('gerenciar_insumos_food') || podeFood('cadastrar_produtos')
        ? (['insumos'] as const)
        : []),
      ...(podeFood('cadastrar_produtos') ? (['cupons'] as const) : []),
      ...(podeVerCaixa ? (['entregadores'] as const) : []),
      ...(podeFood('ver_relatorios') ? (['clientes'] as const) : []),
      ...(podeFood('ver_graficos') ? (['graficos'] as const) : []),
      ...(podeFood('ver_relatorios') ? (['metricas', 'cancelamentos'] as const) : []),
      ...(podeFood('gerenciar_aparencia_food') ? (['aparencia'] as const) : []),
    ];
    if (abasPermitidas.length > 0 && !abasPermitidas.includes(subAbaAdmin)) {
      setSubAbaAdmin(abasPermitidas[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduloAtivo, subAbaAdmin, perfilAtivo, cargoOperador, permissoesOperador]);

  useEffect(() => {
    if (lojaIdAnteriorDraftRef.current !== loja?.id) {
      lojaIdAnteriorDraftRef.current = loja?.id;
      configDraftDirtyRef.current = false;
      if (corCapaSaveTimerRef.current !== null) {
        window.clearTimeout(corCapaSaveTimerRef.current);
        corCapaSaveTimerRef.current = null;
      }
      if (corBannerSaveTimerRef.current !== null) {
        window.clearTimeout(corBannerSaveTimerRef.current);
        corBannerSaveTimerRef.current = null;
      }
    } else if (configDraftDirtyRef.current) {
      return;
    }
    setLogoCardapioDraft(configDelivery.logoCardapioUrl || '');
    setCapaCardapioDraft(configDelivery.capaCardapioUrl || '');
    setTipoCapaDraft(
      configDelivery.tipoCapaCardapio || (configDelivery.capaCardapioUrl?.trim() ? 'imagem' : 'cor')
    );
    setCorCapaDraft(configDelivery.corCapaCardapio || '#D9231B');
    setCorBannerPromoDraft(
      configDelivery.corBannerPromocoes || configDelivery.corCapaCardapio || '#D9231B'
    );
    setMensagemBoasVindasDraft(configDelivery.mensagemBoasVindas || '');
    setDeliveryAtivoDraft(configDelivery.ativo !== false);
    setTaxaFixaDraft(String(configDelivery.taxaEntregaFixa ?? 0));
    setValorMinimoDraft(String(configDelivery.valorMinimoPedido ?? 0));
    setTempoMinDraft(String(configDelivery.tempoMinimoMinutos ?? 25));
    setTempoMaxDraft(String(configDelivery.tempoMaximoMinutos ?? 45));
    setRaioKmDraft(String(configDelivery.raioMaximoKm ?? 7));
    setTaxasBairroDraft(
      Array.isArray(configDelivery.taxasBairro) ? configDelivery.taxasBairro : []
    );
    setHorarioAberturaDraft(configDelivery.horarioAbertura || '08:00');
    setHorarioFechamentoDraft(configDelivery.horarioFechamento || '23:59');
    setDiasFuncionamentoDraft(configDelivery.diasFuncionamentoTexto || '');
    setInstagramLojaDraft(configDelivery.instagramLoja || '');
    setDescricaoSobreLojaDraft(configDelivery.descricaoSobreLoja || '');
    setEnderecoLojaDraft({
      rua: configDelivery.enderecoLoja?.rua || '',
      numero: configDelivery.enderecoLoja?.numero || '',
      bairro: configDelivery.enderecoLoja?.bairro || '',
      cidade: configDelivery.enderecoLoja?.cidade || loja?.cidade || '',
      cep: configDelivery.enderecoLoja?.cep || '',
      latitude:
        typeof configDelivery.enderecoLoja?.latitude === 'number' &&
        Number.isFinite(configDelivery.enderecoLoja.latitude)
          ? configDelivery.enderecoLoja.latitude
          : null,
      longitude:
        typeof configDelivery.enderecoLoja?.longitude === 'number' &&
        Number.isFinite(configDelivery.enderecoLoja.longitude)
          ? configDelivery.enderecoLoja.longitude
          : null,
    });
    setChavePixDraft(configDelivery.chavePix || '');
    setTelefoneContatoDraft(configDelivery.telefoneContatoLoja || '');
    setAceitaPixDraft(configDelivery.aceitaPix !== false);
    setAceitaDinheiroDraft(configDelivery.aceitaDinheiro !== false);
    setAceitaCartaoDraft(configDelivery.aceitaCartaoEntrega !== false);
    setAceitarAutoDraft(Boolean(configDelivery.aceitarAutomatico));
    setImprimirAutoDraft(Boolean(configDelivery.imprimirAutomatico));
    setLarguraImpDraft(configDelivery.larguraImpressao === '58mm' ? '58mm' : '80mm');
    setRepeticoesAlertaDraft(String(configDelivery.repeticoesAlerta ?? 3));
  }, [configDelivery, loja?.cidade]);

  const salvarTodasConfigsDeliveryFood = (overrides?: Partial<ConfiguracaoDelivery>) => {
    const parseNum = (val: string, fallback: number) => {
      const n = Number(String(val || '').replace(',', '.'));
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };
    const tempoMin = Math.max(1, Math.round(parseNum(tempoMinDraft, 25)));
    const tempoMax = Math.max(tempoMin, Math.round(parseNum(tempoMaxDraft, 45)));
    onSalvarConfigDelivery({
      ...configDelivery,
      ativo: deliveryAtivoDraft,
      logoCardapioUrl: logoCardapioDraft.trim(),
      capaCardapioUrl: capaCardapioDraft.trim(),
      tipoCapaCardapio: tipoCapaDraft,
      corCapaCardapio: corCapaDraft || '#D9231B',
      corBannerPromocoes: corBannerPromoDraft || corCapaDraft || '#D9231B',
      mensagemBoasVindas: mensagemBoasVindasDraft.trim(),
      taxaEntregaFixa: Number(parseNum(taxaFixaDraft, 0).toFixed(2)),
      valorMinimoPedido: Number(parseNum(valorMinimoDraft, 0).toFixed(2)),
      tempoMinimoMinutos: tempoMin,
      tempoMaximoMinutos: tempoMax,
      raioMaximoKm: Number(parseNum(raioKmDraft, 7).toFixed(1)),
      taxasBairro: taxasBairroDraft,
      horarioAbertura: horarioAberturaDraft || '08:00',
      horarioFechamento: horarioFechamentoDraft || '23:59',
      diasFuncionamentoTexto: diasFuncionamentoDraft.trim(),
      instagramLoja: instagramLojaDraft.trim(),
      descricaoSobreLoja: descricaoSobreLojaDraft.trim(),
      enderecoLoja: {
        rua: enderecoLojaDraft.rua.trim(),
        numero: enderecoLojaDraft.numero.trim(),
        bairro: enderecoLojaDraft.bairro.trim(),
        cidade: enderecoLojaDraft.cidade.trim(),
        cep: enderecoLojaDraft.cep.trim(),
        latitude: enderecoLojaDraft.latitude ?? null,
        longitude: enderecoLojaDraft.longitude ?? null,
      },
      chavePix: chavePixDraft.trim(),
      telefoneContatoLoja: telefoneContatoDraft.trim(),
      aceitaPix: aceitaPixDraft,
      aceitaDinheiro: aceitaDinheiroDraft,
      aceitaCartaoEntrega: aceitaCartaoDraft,
      aceitarAutomatico: aceitarAutoDraft,
      imprimirAutomatico: imprimirAutoDraft,
      larguraImpressao: larguraImpDraft,
      repeticoesAlerta: Math.max(1, Math.round(parseNum(repeticoesAlertaDraft, 3))),
      ...(overrides || {}),
    });
    configDraftDirtyRef.current = false;
    setAparenciaSalvaOk(true);
    window.setTimeout(() => setAparenciaSalvaOk(false), 2500);
  };

  const corCapaSaveTimerRef = useRef<number | null>(null);
  const corBannerSaveTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (corCapaSaveTimerRef.current !== null) {
        window.clearTimeout(corCapaSaveTimerRef.current);
      }
      if (corBannerSaveTimerRef.current !== null) {
        window.clearTimeout(corBannerSaveTimerRef.current);
      }
    };
  }, []);

  const corCapaPreview = /^#[0-9a-fA-F]{3,8}$/.test(String(corCapaDraft || '').trim())
    ? String(corCapaDraft).trim().toUpperCase()
    : '#D9231B';

  const corBannerPreview = /^#[0-9a-fA-F]{3,8}$/.test(String(corBannerPromoDraft || '').trim())
    ? String(corBannerPromoDraft).trim().toUpperCase()
    : corCapaPreview;

  const aplicarCorCapaImediata = (corHex: string, imediato = false) => {
    const limpa = String(corHex || '').trim().toUpperCase();
    setCorCapaDraft(limpa);
    setTipoCapaDraft('cor');
    if (!/^#[0-9A-F]{6}$/.test(limpa)) return;
    if (corCapaSaveTimerRef.current !== null) {
      window.clearTimeout(corCapaSaveTimerRef.current);
      corCapaSaveTimerRef.current = null;
    }
    if (imediato) {
      salvarTodasConfigsDeliveryFood({ tipoCapaCardapio: 'cor', corCapaCardapio: limpa });
      return;
    }
    corCapaSaveTimerRef.current = window.setTimeout(() => {
      corCapaSaveTimerRef.current = null;
      salvarTodasConfigsDeliveryFood({ tipoCapaCardapio: 'cor', corCapaCardapio: limpa });
    }, 250);
  };

  const aplicarCorBannerImediata = (corHex: string, imediato = false) => {
    const limpa = String(corHex || '').trim().toUpperCase();
    setCorBannerPromoDraft(limpa);
    if (!/^#[0-9A-F]{6}$/.test(limpa)) return;
    if (corBannerSaveTimerRef.current !== null) {
      window.clearTimeout(corBannerSaveTimerRef.current);
      corBannerSaveTimerRef.current = null;
    }
    if (imediato) {
      salvarTodasConfigsDeliveryFood({ corBannerPromocoes: limpa });
      return;
    }
    corBannerSaveTimerRef.current = window.setTimeout(() => {
      corBannerSaveTimerRef.current = null;
      salvarTodasConfigsDeliveryFood({ corBannerPromocoes: limpa });
    }, 250);
  };

  // Estados do Caixa — Conferência & Fechamento
  const [selecionadoCaixa, setSelecionadoCaixa] = useState<
    { tipo: 'comanda'; id: string } | { tipo: 'delivery'; id: string } | null
  >(null);
  const [abaComandasMobile, setAbaComandasMobile] = useState<
    'delivery' | 'retirada' | 'mesas' | 'pagar'
  >('delivery');
  const [abaComandasOrigemMobile, setAbaComandasOrigemMobile] = useState<
    'delivery' | 'retirada' | 'mesas'
  >('delivery');
  const [abaBalcaoMobile, setAbaBalcaoMobile] = useState<'produtos' | 'carrinho'>('produtos');

  useEffect(() => {
    if (selecionadoCaixa) {
      if (selecionadoCaixa.tipo === 'comanda') {
        setAbaComandasOrigemMobile('mesas');
      }
      setAbaComandasMobile('pagar');
    } else {
      setAbaComandasMobile((prev) => (prev === 'pagar' ? abaComandasOrigemMobile : prev));
    }
  }, [selecionadoCaixa, abaComandasOrigemMobile]);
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
  const [linkMotoboyCopiadoId, setLinkMotoboyCopiadoId] = useState<string | null>(null);
  const [pedidoLinkMotoboy, setPedidoLinkMotoboy] = useState<PedidoDelivery | null>(null);
  const [gerandoLinkMotoboy, setGerandoLinkMotoboy] = useState(false);
  const [erroLinkMotoboy, setErroLinkMotoboy] = useState<string | null>(null);
  const [copiouLinkModalMotoboy, setCopiouLinkModalMotoboy] = useState(false);
  const [entregadorSelMotoboyId, setEntregadorSelMotoboyId] = useState('');

  // Impressão térmica isolada (comanda cozinha / conferência conta)
  const [ticketPrintState, setTicketPrintState] = useState<{
    modo: 'cozinha' | 'conta';
    comanda?: ComandaLocal | null;
    pedidoDelivery?: PedidoDelivery | null;
  } | null>(null);

  // Conferência & Pagamento avançado (Coluna 4)
  const [descontoModalAberto, setDescontoModalAberto] = useState(false);
  const [descontoTipo, setDescontoTipo] = useState<'valor' | 'percentual'>('valor');
  const [descontoValorInput, setDescontoValorInput] = useState('');
  const [descontoMotivoInput, setDescontoMotivoInput] = useState('');
  const [modoDivisao, setModoDivisao] = useState<'integral' | 'pessoas' | 'itens' | 'parcial'>('integral');
  const [numPessoasDivisao, setNumPessoasDivisao] = useState(2);
  const [itensSelecionadosDivisao, setItensSelecionadosDivisao] = useState<string[]>([]);
  const [pagadorDivisaoInput, setPagadorDivisaoInput] = useState('');
  const [valorParcialInput, setValorParcialInput] = useState('');
  const [valorRecebidoDinheiroInput, setValorRecebidoDinheiroInput] = useState('');
  const [clienteFiadoSelecionadoId, setClienteFiadoSelecionadoId] = useState('');
  const [avisoFechamento, setAvisoFechamento] = useState<string | null>(null);

  // NFC-e integrada diretamente no Checkout de Mesas, Delivery e Balcão
  const fiscalHabilitado = Boolean(loja?.configFiscal?.habilitado);
  const fiscalAutoPadrao = Boolean(
    loja?.configFiscal?.habilitado && loja?.configFiscal?.emitirAutomaticoNoPdv
  );
  const fiscalAmbienteLabel =
    loja?.configFiscal?.ambiente === 'producao' ? 'Produção' : 'Homologação';
  const [emitirNfceCaixa, setEmitirNfceCaixa] = useState<boolean>(fiscalAutoPadrao);
  const [cpfNfceCaixa, setCpfNfceCaixa] = useState<string>('');
  const [emitirNfceBalcao, setEmitirNfceBalcao] = useState<boolean>(fiscalAutoPadrao);
  const [cpfNfceBalcao, setCpfNfceBalcao] = useState<string>('');
  const nfcePreferenciasDeliveryRef = useRef<
    Map<string, { emitirNfce: boolean; cpfNaNota: string }>
  >(new Map());

  useEffect(() => {
    setDescontoModalAberto(false);
    setDescontoValorInput('');
    setDescontoMotivoInput('');
    setModoDivisao('integral');
    setNumPessoasDivisao(2);
    setItensSelecionadosDivisao([]);
    setPagadorDivisaoInput('');
    setValorParcialInput('');
    setValorRecebidoDinheiroInput('');
    setClienteFiadoSelecionadoId('');
    setAvisoFechamento(null);
    if (
      selecionadoCaixa?.tipo === 'delivery' &&
      nfcePreferenciasDeliveryRef.current.has(selecionadoCaixa.id)
    ) {
      const pref = nfcePreferenciasDeliveryRef.current.get(selecionadoCaixa.id)!;
      setEmitirNfceCaixa(fiscalHabilitado && pref.emitirNfce);
      setCpfNfceCaixa(pref.cpfNaNota);
    } else {
      setEmitirNfceCaixa(fiscalAutoPadrao);
      setCpfNfceCaixa('');
    }
  }, [selecionadoCaixa?.tipo, selecionadoCaixa?.id, fiscalHabilitado, fiscalAutoPadrao]);

  useEffect(() => {
    setEmitirNfceBalcao(fiscalAutoPadrao);
    setCpfNfceBalcao('');
  }, [loja?.id, fiscalAutoPadrao]);

  // Banner de confirmação do Pedido no Balcão
  const [pedidoBalcaoConfirmado, setPedidoBalcaoConfirmado] = useState<{
    label: string;
    comanda?: ComandaLocal;
    pedidoDelivery?: PedidoDelivery;
  } | null>(null);

  // Modais de Admin -> Opções & Bordas / Mesas (substituem window.prompt)
  const [opcaoModal, setOpcaoModal] = useState<{
    categoria: 'tamanho' | 'borda' | 'massa' | 'adicional';
    editIndex: number | null;
    nome: string;
    preco: string;
    multiplicador: string;
    maxSabores: string;
    fatias?: string;
    detalhe: string;
  } | null>(null);
  const [mesaModal, setMesaModal] = useState<{
    editNumero: number | null;
    numero: string;
    capacidade: string;
    localizacao: string;
  } | null>(null);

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
  const mesasConfigEfetivo = useMemo<FoodMesaConfig[]>(() => {
    if (Array.isArray(configDelivery.mesasFoodConfig)) {
      return [...configDelivery.mesasFoodConfig].sort((a, b) => a.numero - b.numero);
    }
    const total = Math.max(4, Math.min(40, configDelivery.qtdMesasFood || 12));
    return Array.from({ length: total }, (_, idx) => ({
      numero: idx + 1,
      capacidade: 4,
      localizacao: 'Salão Principal',
    }));
  }, [configDelivery.mesasFoodConfig, configDelivery.qtdMesasFood]);
  const qtdMesasTotal = mesasConfigEfetivo.length;
  const comandasAbertas = useMemo(() => comandas.filter((c) => c.status === 'aberta'), [comandas]);
  const ehPedidoRetirada = (p: PedidoDelivery) =>
    p.tipo_pedido === 'retirada' ||
    String(p.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada') ||
    (p as any).tipoEntrega === 'retirada';
  const ehPedidoMesaQr = (p: PedidoDelivery) =>
    p.tipo_pedido === 'mesa' || Boolean(p.mesaNumero && String(p.mesaNumero).trim());
  const ehPedidoLocalOuRetirada = (p: PedidoDelivery) => ehPedidoRetirada(p) || ehPedidoMesaQr(p);

  const abrirPrintComanda = (cmd: ComandaLocal, modo: 'cozinha' | 'conta', autoPrint = false) => {
    setTicketPrintState({ modo, comanda: cmd, pedidoDelivery: null, autoPrint } as any);
  };
  const abrirPrintDelivery = (ped: PedidoDelivery, modo: 'cozinha' | 'conta', autoPrint = false) => {
    setTicketPrintState({ modo, comanda: null, pedidoDelivery: ped, autoPrint } as any);
  };

  const gerarTokenSeguroMotoboy = (): string => {
    try {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const bytes = new Uint8Array(12);
        window.crypto.getRandomValues(bytes);
        return 'mto_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {}
    return 'mto_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
  };

  const construirLinkMotoboyLimpo = (ped: PedidoDelivery): string => {
    const lojaSlugLink = encodeURIComponent(obterSlugCanonicoLoja(loja, ped.lojaId));
    const numFmt = formatarNumeroPedido(ped.numeroPedido);
    return lojaSlugLink
      ? `${window.location.origin}/p/${lojaSlugLink}/${numFmt}`
      : `${window.location.origin}/p/${numFmt}`;
  };

  const copiarTextoSeguro = async (texto: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = texto;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const obterOuGerarTokenMotoboy = async (
    ped: PedidoDelivery
  ): Promise<{ pedidoComToken: PedidoDelivery; token: string; okServidor: boolean; erro?: string }> => {
    const tokenExistente =
      ped.motoboyToken &&
      (!ped.motoboyTokenExpiraEm || ped.motoboyTokenExpiraEm > Date.now())
        ? ped.motoboyToken
        : null;
    const token = tokenExistente || gerarTokenSeguroMotoboy();
    const expiraEm =
      (tokenExistente ? ped.motoboyTokenExpiraEm : null) ||
      Date.now() + 12 * 60 * 60 * 1000;

    const pedidoComToken: PedidoDelivery = {
      ...ped,
      lojaId: ped.lojaId || loja?.id || 'loja_matriz_01',
      motoboyToken: token,
      motoboyTokenExpiraEm: expiraEm,
    };

    let okServidor = false;
    let ultimoErro: string | undefined;
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      try {
        const res = await registrarTokenMotoboyServidor(pedidoComToken, token, expiraEm);
        if (res?.ok) {
          okServidor = true;
          ultimoErro = undefined;
          break;
        }
        ultimoErro = res?.erro || 'Não foi possível registrar o link no servidor.';
      } catch (err: any) {
        ultimoErro = err?.message || 'Falha de rede ao registrar o link do motoboy.';
      }
      if (tentativa < 3) {
        await new Promise((r) => setTimeout(r, 600 * tentativa));
      }
    }

    const pedidoMaisRecente = pedidosDeliveryRef.current.find((p) => p.id === ped.id) || ped;
    const pedidoMesclado: PedidoDelivery = {
      ...pedidoMaisRecente,
      lojaId: pedidoMaisRecente.lojaId || loja?.id || 'loja_matriz_01',
      motoboyToken: token,
      motoboyTokenExpiraEm: expiraEm,
    };

    setPedidoLinkMotoboy((prev) => (prev && prev.id === ped.id ? pedidoMesclado : prev));
    onAtualizarPedidoDelivery?.(pedidoMesclado);

    try {
      await salvarPedidoDeliveryFirestore(pedidoMesclado);
    } catch {}
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          `motoboy_pedido_${pedidoMesclado.numeroPedido}`,
          JSON.stringify(pedidoMesclado)
        );
      } catch {}
    }

    return { pedidoComToken: pedidoMesclado, token, okServidor, erro: ultimoErro };
  };

  const pedidoLinkMotoboyAtual = useMemo<PedidoDelivery | null>(() => {
    if (!pedidoLinkMotoboy) return null;
    const fromList = pedidosDelivery.find((p) => p.id === pedidoLinkMotoboy.id);
    if (!fromList) return pedidoLinkMotoboy;
    return {
      ...pedidoLinkMotoboy,
      ...fromList,
      motoboyToken: fromList.motoboyToken || pedidoLinkMotoboy.motoboyToken,
      motoboyTokenExpiraEm: fromList.motoboyTokenExpiraEm || pedidoLinkMotoboy.motoboyTokenExpiraEm,
    };
  }, [pedidoLinkMotoboy, pedidosDelivery]);

  useEffect(() => {
    if (!pedidoLinkMotoboy) {
      setErroLinkMotoboy(null);
      setCopiouLinkModalMotoboy(false);
      setGerandoLinkMotoboy(false);
      setEntregadorSelMotoboyId('');
      return;
    }
    const alvo = pedidoLinkMotoboy;
    if (alvo.entregadorNome) {
      const entEncontrado = (configDelivery?.entregadores || []).find(
        (e) => e.nome.trim().toLowerCase() === alvo.entregadorNome?.trim().toLowerCase()
      );
      setEntregadorSelMotoboyId(entEncontrado ? entEncontrado.id : '');
    } else {
      setEntregadorSelMotoboyId('');
    }
    let ativo = true;
    setGerandoLinkMotoboy(true);
    setErroLinkMotoboy(null);
    void obterOuGerarTokenMotoboy(alvo).then((res) => {
      if (!ativo) return;
      setGerandoLinkMotoboy(false);
      if (!res.okServidor) {
        setErroLinkMotoboy(
          res.erro ||
            'Não foi possível confirmar o link no servidor. Verifique a conexão e tente novamente.'
        );
      }
    });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoLinkMotoboy?.id]);

  const obterEnderecoOrigemLoja = (): string => {
    const endCfg = configDelivery?.enderecoLoja;
    if (endCfg && (endCfg.rua || endCfg.bairro || endCfg.cidade)) {
      return [
        [endCfg.rua, endCfg.numero].filter(Boolean).join(', '),
        endCfg.bairro,
        endCfg.cidade,
      ]
        .filter(Boolean)
        .join(' - ');
    }
    return loja?.endereco || '';
  };

  const handleCopiarLinkMotoboyModal = async (ped: PedidoDelivery) => {
    setGerandoLinkMotoboy(true);
    setErroLinkMotoboy(null);
    try {
      const res = await obterOuGerarTokenMotoboy(ped);
      if (!res.okServidor) {
        setErroLinkMotoboy(
          res.erro || 'Aviso: não foi possível confirmar o registro no servidor.'
        );
      }
      const url = construirLinkMotoboyLimpo(res.pedidoComToken);
      await copiarTextoSeguro(url);
      setCopiouLinkModalMotoboy(true);
      setLinkMotoboyCopiadoId(ped.id);
      setTimeout(() => setCopiouLinkModalMotoboy(false), 2500);
      setTimeout(() => setLinkMotoboyCopiadoId((cur) => (cur === ped.id ? null : cur)), 2200);
    } finally {
      setGerandoLinkMotoboy(false);
    }
  };

  const handleAbrirTelaMotoboyModal = async (ped: PedidoDelivery) => {
    setGerandoLinkMotoboy(true);
    setErroLinkMotoboy(null);
    try {
      const res = await obterOuGerarTokenMotoboy(ped);
      if (!res.okServidor) {
        setErroLinkMotoboy(
          res.erro || 'Aviso: não foi possível confirmar o registro no servidor.'
        );
      }
      const url = construirLinkMotoboyLimpo(res.pedidoComToken);
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setGerandoLinkMotoboy(false);
    }
  };

  const handleDefinirPagamentoPixMotoboy = async (ped: PedidoDelivery, pago: boolean) => {
    const atualizado: PedidoDelivery = {
      ...ped,
      pagamentoConfirmado: pago,
    };
    setPedidoLinkMotoboy((prev) => (prev && prev.id === ped.id ? atualizado : prev));
    onAtualizarPedidoDelivery?.(atualizado);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          `motoboy_pedido_${atualizado.numeroPedido}`,
          JSON.stringify(atualizado)
        );
      } catch {}
    }
    try {
      await salvarPedidoDeliveryFirestore(atualizado);
    } catch {}
    void atualizarPagamentoPedidoServidor(atualizado, pago);
  };

  const handleSelecionarEntregadorMotoboy = async (ped: PedidoDelivery, entregadorId: string) => {
    setEntregadorSelMotoboyId(entregadorId);
    const ent = (configDelivery?.entregadores || []).find((e) => e.id === entregadorId);
    const atualizado: PedidoDelivery = {
      ...ped,
      entregadorNome: ent ? ent.nome : undefined,
    };
    setPedidoLinkMotoboy(atualizado);
    onAtualizarPedidoDelivery?.(atualizado);
    try {
      await salvarPedidoDeliveryFirestore(atualizado);
    } catch {}
    if (atualizado.motoboyToken) {
      void registrarTokenMotoboyServidor(
        atualizado,
        atualizado.motoboyToken,
        atualizado.motoboyTokenExpiraEm || Date.now() + 12 * 60 * 60 * 1000
      );
    }
  };

  const handleEnviarWhatsAppMotoboyModal = async (ped: PedidoDelivery) => {
    const entObj = entregadorSelMotoboyId
      ? (configDelivery?.entregadores || []).find((e) => e.id === entregadorSelMotoboyId)
      : (configDelivery?.entregadores || []).find(
          (e) =>
            ped.entregadorNome &&
            e.nome.trim().toLowerCase() === ped.entregadorNome.trim().toLowerCase()
        );
    const pedidoComEnt = entObj ? { ...ped, entregadorNome: entObj.nome } : ped;
    setGerandoLinkMotoboy(true);
    setErroLinkMotoboy(null);
    let res;
    try {
      res = await obterOuGerarTokenMotoboy(pedidoComEnt);
    } finally {
      setGerandoLinkMotoboy(false);
    }
    if (!res.okServidor) {
      setErroLinkMotoboy(
        res.erro || 'Aviso: não foi possível confirmar o registro no servidor.'
      );
    }
    const link = construirLinkMotoboyLimpo(res.pedidoComToken);
    const end = ped.enderecoEntrega;
    const enderecoCompleto = `${end?.logradouro || ''}, ${end?.numero || 'S/N'}${
      end?.complemento ? ' ' + end.complemento : ''
    }${end?.bairro ? `, ${end.bairro}` : ''}`;
    const origemLojaStr = obterEnderecoOrigemLoja();
    const linkMaps = end?.logradouro
      ? `https://www.google.com/maps/dir/?api=1${
          origemLojaStr ? `&origin=${encodeURIComponent(origemLojaStr)}` : ''
        }&destination=${encodeURIComponent(enderecoCompleto)}`
      : '';
    const linhaCobranca =
      ped.formaPagamento === 'pix' && ped.pagamentoConfirmado
        ? `✅ *PAGAMENTO:* JÁ PAGO NO PIX — *NÃO COBRAR O CLIENTE* (${formatarBRL(ped.valorTotal)})\n`
        : `💰 *Total a Cobrar na Entrega:* ${formatarBRL(ped.valorTotal)}\n` +
          `💳 *Forma de Pgto:* ${(ped.formaPagamento || '').toUpperCase()}${
            ped.formaPagamento === 'pix' ? ' (PENDENTE — COBRAR)' : ''
          }\n` +
          (ped.trocoPara ? `💵 *Troco para:* ${formatarBRL(ped.trocoPara)}\n` : '');
    const texto =
      `🛵 *ENTREGA DE PEDIDO #${formatarNumeroPedido(ped.numeroPedido)}*\n` +
      (entObj ? `🪪 *Entregador:* ${entObj.nome}\n` : '') +
      `\n` +
      `👤 *Cliente:* ${ped.cliente?.nome || 'Cliente'}\n` +
      `📱 *WhatsApp:* ${ped.cliente?.telefone || '-'}\n` +
      `📍 *Endereço:* ${enderecoCompleto}\n` +
      (end?.referencia ? `🏷️ *Ref:* ${end.referencia}\n` : '') +
      (linkMaps ? `🗺️ *Rota GPS:* ${linkMaps}\n` : '') +
      linhaCobranca +
      `\n📲 *ABRA O LINK DE ENTREGA COM GPS E DADOS COMPLETOS:*\n${link}`;

    const foneLimpo = (entObj?.whatsapp || '').replace(/\D/g, '');
    const phoneParam =
      foneLimpo.length >= 10
        ? `phone=${encodeURIComponent(foneLimpo.startsWith('55') ? foneLimpo : `55${foneLimpo}`)}&`
        : '';
    const url = `https://api.whatsapp.com/send?${phoneParam}text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDespacharPedidoFood = async (ped: PedidoDelivery) => {
    const res = await obterOuGerarTokenMotoboy(ped);
    onAtualizarStatusDelivery(ped.id, 'saiu_para_entrega', undefined, {
      ...res.pedidoComToken,
      status: ped.status,
    });
  };

  const pedidosDeliveryAtivos = useMemo(
    () =>
      pedidosDelivery.filter(
        (p) =>
          !ehPedidoLocalOuRetirada(p) &&
          (p.status === 'pendente' ||
            p.status === 'em_separacao' ||
            p.status === 'pronto' ||
            p.status === 'saiu_para_entrega')
      ),
    [pedidosDelivery]
  );

  // Garante em segundo plano que pedidos ativos de entrega já aceitos tenham motoboyToken registrado no servidor/Firestore
  const tokensAutoProvisionadosRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const agora = Date.now();
    const pendentesToken = pedidosDeliveryAtivos.filter(
      (p) =>
        (p.status === 'em_separacao' ||
          p.status === 'pronto' ||
          p.status === 'saiu_para_entrega') &&
        (!p.motoboyToken || (p.motoboyTokenExpiraEm && p.motoboyTokenExpiraEm <= agora)) &&
        !tokensAutoProvisionadosRef.current.has(p.id)
    );
    if (pendentesToken.length === 0) return;
    pendentesToken.forEach((ped) => {
      tokensAutoProvisionadosRef.current.add(ped.id);
      void obterOuGerarTokenMotoboy(ped);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidosDeliveryAtivos]);
  const pedidosRetiradaAtivos = useMemo(
    () =>
      pedidosDelivery.filter(
        (p) =>
          ehPedidoLocalOuRetirada(p) &&
          (p.status === 'pendente' || p.status === 'em_separacao' || p.status === 'pronto')
      ),
    [pedidosDelivery]
  );

  const countNovosDelivery = pedidosDeliveryAtivos.filter((p) => p.status === 'pendente').length;
  const countNovosRetirada = pedidosRetiradaAtivos.filter((p) => p.status === 'pendente').length;
  const countNovosMesas = comandasAbertas.filter(
    (c) =>
      comandaTemItensParaCozinha(c, estoque) &&
      (!c.statusCozinha || c.statusCozinha === 'novo')
  ).length;
  const totalNovos = countNovosDelivery + countNovosRetirada + countNovosMesas;

  const filaCozinhaCount =
    pedidosDelivery.filter((p) => p.status === 'pendente' || p.status === 'em_separacao').length +
    comandasAbertas.filter(
      (c) =>
        comandaTemItensParaCozinha(c, estoque) &&
        c.statusCozinha !== 'pronto' &&
        c.statusCozinha !== 'entregue'
    ).length;

  const comandasProntasServir = useMemo(
    () =>
      comandasAbertas.filter(
        (c) => c.statusCozinha === 'pronto' && comandaTemItensParaCozinha(c, estoque)
      ),
    [comandasAbertas, estoque]
  );

  useEffect(() => {
    const atuaisIds = new Set(comandasProntasServir.map((c) => c.id));
    if (prevComandasProntasIdsRef.current === null) {
      prevComandasProntasIdsRef.current = atuaisIds;
      return;
    }
    const novasProntas = comandasProntasServir.filter(
      (c) => !prevComandasProntasIdsRef.current!.has(c.id)
    );
    prevComandasProntasIdsRef.current = atuaisIds;

    if (novasProntas.length > 0 && podeVerMesas && moduloAtivo !== 'cozinha') {
      if (somGarcomAtivo) playWaiterReadyBell();
      if (vibracaoGarcomAtiva) vibrarCelularGarcom();
      const primeira = novasProntas[0];
      setAlertaMesaProntaToast({
        comandaId: primeira.id,
        rotuloMesa: primeira.mesaOuReferencia || `Comanda #${String(primeira.numeroComanda).padStart(4, '0')}`,
        cliente: primeira.nomeCliente,
        numeroComanda: primeira.numeroComanda,
      });
    }
  }, [comandasProntasServir, podeVerMesas, moduloAtivo, somGarcomAtivo, vibracaoGarcomAtiva]);

  useEffect(() => {
    if (!alertaMesaProntaToast) return;
    const t = window.setTimeout(() => {
      setAlertaMesaProntaToast((atual) =>
        atual?.comandaId === alertaMesaProntaToast.comandaId ? null : atual
      );
    }, 10000);
    return () => window.clearTimeout(t);
  }, [alertaMesaProntaToast]);

  const produtosUnicos = useMemo(() => {
    const mapa = new Map<string, ItemEstoque>();
    estoque.forEach((p) => {
      const cod = String(p.codigo || '').trim();
      if (cod && !mapa.has(cod)) mapa.set(cod, p);
    });
    return Array.from(mapa.values());
  }, [estoque]);

  const produtosAtivosBalcao = useMemo(
    () => produtosUnicos.filter((p) => p.ativoFood !== false),
    [produtosUnicos]
  );

  const categoriasBalcao = useMemo(() => {
    const cats = Array.from(
      new Set(produtosAtivosBalcao.map((p) => String(p.categoria || 'Geral').trim()).filter(Boolean))
    );
    return ['Todas', ...cats];
  }, [produtosAtivosBalcao]);

  const produtosBalcaoFiltrados = useMemo(() => {
    return produtosAtivosBalcao.filter((p) => {
      if (catBalcao !== 'Todas' && String(p.categoria || 'Geral').trim() !== catBalcao) return false;
      if (buscaBalcao.trim()) {
        return correspondeBusca(buscaBalcao, p.nome, p.codigo, p.categoria);
      }
      return true;
    });
  }, [produtosAtivosBalcao, catBalcao, buscaBalcao]);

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
    const hojeStr = obterDataLocalISO();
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
    for (const cfg of mesasConfigEfetivo) {
      const rotulo = `mesa ${String(cfg.numero).padStart(2, '0')}`;
      const ativa = comandasAbertas.some(
        (c) =>
          String(c.mesaOuReferencia || '').toLowerCase().includes(rotulo) ||
          String(c.mesaOuReferencia || '').trim() === String(cfg.numero)
      );
      if (ativa) count++;
    }
    return count;
  }, [mesasConfigEfetivo, comandasAbertas]);

  const copiarLinkCardapio = () => {
    const url = loja
      ? obterLinksExclusivosLoja(loja, window.location.origin).cardapio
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

    const comandaAlvo = alvo.destino.comanda;
    const cmd = comandas.find((c) => c.id === comandaAlvo.id) || comandaAlvo;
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
      estoqueIlimitado: ehProdutoEstoqueIlimitado(res.produto),
      detalheCustomizacao: res.detalheCustomizacao,
      adicionadoEm: agoraHora,
    };
    const novosItens: ItemComanda[] = [...cmd.itens, novoItem];
    const subtotal = novosItens.filter((it) => !it.cancelado).reduce((acc, it) => acc + it.subtotal, 0);
    const taxaServico = cmd.aplicarTaxaServico ? Number((subtotal * 0.1).toFixed(2)) : 0;
    const desconto = Math.min(subtotal + taxaServico, Number(cmd.desconto) || 0);
    onAtualizarComanda({
      ...cmd,
      itens: novosItens,
      statusCozinha: 'novo',
      taxaServico: taxaServico > 0 ? taxaServico : undefined,
      valorTotal: Number(Math.max(0, subtotal + taxaServico - desconto).toFixed(2)),
    });
  };

  const adicionarDiretoNaMesa = (prod: ItemEstoque, cmd: ComandaLocal) => {
    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const precoUnit = obterPrecoEfetivoFood(prod);
    const vaiCozinha = produtoVaiParaCozinha(prod);
    const novosItens: ItemComanda[] = [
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
        vaiParaCozinha: vaiCozinha,
        statusCozinhaItem: vaiCozinha ? 'novo' : 'entregue',
        estoqueIlimitado: ehProdutoEstoqueIlimitado(prod),
        adicionadoEm: agoraHora,
      },
    ];
    const subtotal = novosItens.filter((it) => !it.cancelado).reduce((acc, it) => acc + it.subtotal, 0);
    const taxaServico = cmd.aplicarTaxaServico ? Number((subtotal * 0.1).toFixed(2)) : 0;
    const desconto = Math.min(subtotal + taxaServico, Number(cmd.desconto) || 0);
    onAtualizarComanda({
      ...cmd,
      itens: novosItens,
      statusCozinha: vaiCozinha ? 'novo' : cmd.statusCozinha,
      taxaServico: taxaServico > 0 ? taxaServico : undefined,
      valorTotal: Number(Math.max(0, subtotal + taxaServico - desconto).toFixed(2)),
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
  const massasGlobais: string[] = Array.isArray(configDelivery.massasFoodPadrao)
    ? configDelivery.massasFoodPadrao
    : ['Tradicional', 'Fina Crocante', 'Pan (Grossa)', 'Integral'];
  const adicionaisGlobais: FoodExtraOption[] = configDelivery.adicionaisFoodPadrao || [
    { nome: 'Bacon crocante', preco: 6 },
    { nome: 'Milho verde', preco: 3.5 },
    { nome: 'Cheddar cremoso', preco: 4 },
    { nome: 'Catupiry extra', preco: 5 },
  ];

  const comandaSelecionadaObj =
    selecionadoCaixa?.tipo === 'comanda'
      ? comandasAbertas.find((c) => c.id === selecionadoCaixa.id) ||
        comandas.find((c) => c.id === selecionadoCaixa.id) ||
        null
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
    .filter((p) => !ehPedidoLocalOuRetirada(p) && p.status !== 'cancelado')
    .filter((p) => filtrarStatusPedido(p.status))
    .filter((p) =>
      buscaProducao.trim()
        ? correspondeBusca(buscaProducao, p.cliente?.nome, p.cliente?.telefone, String(p.numeroPedido || ''))
        : true
    );

  const prodRetiradaFiltrados = pedidosDelivery
    .filter((p) => ehPedidoLocalOuRetirada(p) && p.status !== 'cancelado')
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
    <div
      className={`food-workspace-root min-h-dvh w-full bg-[#FAF7F2] text-stone-900 flex flex-col overflow-x-clip ${
        totalModulosPermitidos <= 1 ? '' : 'pb-16 sm:pb-0'
      }`}
    >
      {/* NAVBAR SUPERIOR PRINCIPAL — EDGE-TO-EDGE (1:1 Navbar.tsx) */}
      <header className="sticky top-0 z-40 w-full bg-stone-900 text-stone-100 border-b border-stone-800 shadow-sm min-h-[48px] sm:min-h-[56px]">
        <div className="w-full max-w-[1920px] mx-auto px-2.5 sm:px-6 py-1.5 sm:py-2 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-3">
          {/* Esquerda: Botão Menu Completo (☰) + Marca */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 sm:flex-initial">
            {onAbrirMenuLateral && (
              <button
                type="button"
                onClick={onAbrirMenuLateral}
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 flex items-center justify-center shrink-0 cursor-pointer transition"
                title="Abrir Menu Lateral Completo (Despesas, Fiado, Estoque, XML, Definições...)"
                aria-label="Abrir Menu Lateral"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
                {podeVerAlertasLoja && totalNotificacoes > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                    {totalNotificacoes > 99 ? '99+' : totalNotificacoes}
                  </span>
                )}
              </button>
            )}

            <div className="hidden sm:flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-tr from-amber-500 to-yellow-600 items-center justify-center shadow-sm text-stone-950 font-bold text-sm sm:text-base shrink-0">
              {perfilAtivo === 'dona_app' ? '👑' : '🍕'}
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-lg font-extrabold tracking-tight leading-none text-white uppercase truncate">
                {loja?.marca || loja?.nome || 'ALPHA HUB'}
              </div>
              <div className="hidden sm:block text-[9px] sm:text-[10px] uppercase tracking-wider text-amber-400 mt-0.5 font-bold truncate">
                {perfilAtivo === 'dona_app'
                  ? '👑 Dono da Plataforma (SaaS)'
                  : `Operador: ${nomeOperador}`}
              </div>
            </div>
          </div>

          {/* Centro: Módulos 01 a 04 (no celular ficam na barra inferior fixa) */}
          <nav className="hidden sm:flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar max-w-full py-0.5">
            {podeVerMesas && (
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
            )}

            {podeVerCozinha && (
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
            )}

            {podeVerCaixa && (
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
            )}

            {podeVerAdmin && (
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
            )}
          </nav>

          {/* Direita: Delivery, Copiar Link, Notificações, Lojas, Sair */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onAbrirCardapioCliente}
              className={`px-2 sm:px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-white items-center gap-1.5 cursor-pointer ${
                isModoGarcomSimples ? 'hidden sm:inline-flex' : 'inline-flex'
              }`}
              title="Abrir Cardápio Digital / Delivery"
            >
              <Bike className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Delivery</span>
            </button>

            {loja && (
              <button
                type="button"
                onClick={async () => {
                  const url = obterLinksExclusivosLoja(loja, window.location.origin).cardapio;
                  try {
                    await navigator.clipboard.writeText(url);
                  } catch {
                    // fallback silencioso
                  }
                  setLinkCardapioCopiadoTop(true);
                  setTimeout(() => setLinkCardapioCopiadoTop(false), 2500);
                }}
                className={`hidden sm:inline-flex px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-semibold items-center gap-1.5 cursor-pointer transition ${
                  linkCardapioCopiadoTop
                    ? 'bg-emerald-700 border-emerald-500 text-white'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-200'
                }`}
                title="Copiar link público do cardápio do cliente"
              >
                {linkCardapioCopiadoTop ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span className="hidden sm:inline">
                  {linkCardapioCopiadoTop ? 'Copiado!' : 'Copiar Link'}
                </span>
              </button>
            )}

            {(podeVerCaixa || podeVerAdmin) && (
              <button
                type="button"
                onClick={() =>
                  onSalvarConfigDelivery({
                    ...configDelivery,
                    ativo: configDelivery.ativo === false,
                  })
                }
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition ${
                  configDelivery.ativo !== false
                    ? 'bg-emerald-950/90 hover:bg-emerald-900 border-emerald-500/60 text-emerald-300'
                    : 'bg-rose-950/90 hover:bg-rose-900 border-rose-500/60 text-rose-300'
                }`}
                title="Clique para pausar ou reabrir o recebimento de pedidos online"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    configDelivery.ativo !== false ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                  }`}
                />
                <span className="sm:hidden">
                  {configDelivery.ativo !== false ? 'Aberta' : 'Pausada'}
                </span>
                <span className="hidden sm:inline">
                  {configDelivery.ativo !== false ? 'Loja Aberta' : 'Loja Pausada'}
                </span>
              </button>
            )}

            {chamadosGarcomPendentes.length > 0 && (podeVerMesas || podeVerCaixa || podeVerAdmin) && (
              <button
                type="button"
                onClick={() => {
                  desbloquearAudioFood();
                  setModalChamadosAberto(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer animate-pulse shrink-0"
                title="Clientes chamando garçom ou pedindo a conta via QR Code"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Mesas ({chamadosGarcomPendentes.length})</span>
              </button>
            )}

            {!podeVerAlertasLoja ? (
              <button
                type="button"
                onClick={() => {
                  desbloquearAudioFood();
                  setModalAlertasGarcomAberto(true);
                }}
                className={`relative p-1.5 sm:p-2 rounded-lg border cursor-pointer transition ${
                  comandasProntasServir.length > 0
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white animate-pulse shadow-sm'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-200'
                }`}
                title={
                  comandasProntasServir.length > 0
                    ? `${comandasProntasServir.length} pedido(s) pronto(s) para servir!`
                    : 'Alertas do Garçom (Som e Vibração)'
                }
                aria-label="Alertas de pedidos prontos do garçom"
              >
                <Bell className="w-4 h-4" />
                {comandasProntasServir.length > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black flex items-center justify-center">
                    {comandasProntasServir.length > 99 ? '99+' : comandasProntasServir.length}
                  </span>
                ) : !somGarcomAtivo && !vibracaoGarcomAtiva ? (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-stone-500 border border-stone-900"
                    title="Som e vibração desligados"
                  />
                ) : null}
              </button>
            ) : (
              <>
                {podeVerMesas && comandasProntasServir.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      desbloquearAudioFood();
                      setModalAlertasGarcomAberto(true);
                    }}
                    className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-400 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer animate-pulse shrink-0"
                    title="Pedidos prontos na cozinha para servir nas mesas"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Prontos ({comandasProntasServir.length})</span>
                  </button>
                )}
                {onAbrirNotificacoes && (
                  <button
                    type="button"
                    onClick={onAbrirNotificacoes}
                    className="relative p-1.5 sm:p-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 cursor-pointer"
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
              </>
            )}

            {(perfilAtivo === 'dona_app' || isGestorRede) && listaLojasMaster.length > 0 && onTrocarLojaMaster && (
              <select
                value={loja?.id || ''}
                disabled={Boolean(trocandoLoja)}
                onChange={(e) => onTrocarLojaMaster(e.target.value)}
                title={
                  trocandoLoja
                    ? 'Trocando de loja...'
                    : isGestorRede && gestorRedeNome
                    ? `Portal Multi-Lojas: ${gestorRedeNome}`
                    : 'Alternar loja'
                }
                className={`px-2 sm:px-2.5 py-1.5 rounded-lg bg-stone-950 border border-amber-500/40 text-xs font-bold text-amber-300 max-w-[104px] sm:max-w-[180px] cursor-pointer ${
                  trocandoLoja ? 'opacity-60 cursor-wait' : ''
                }`}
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
                className="px-2 sm:px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Gerenciar Lojas no Painel Master"
              >
                <Crown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">+ Lojas</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSair}
              className="p-1.5 sm:p-2 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-300 cursor-pointer"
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
          mesasConfig={mesasConfigEfetivo}
          estoque={estoque}
          comandas={comandas}
          pedidosDelivery={pedidosDelivery}
          vendasDiaTotal={vendasDiaTotal}
          ticketMedio={ticketMedio}
          mesasOcupadasCount={mesasOcupadasCount}
          onAbrirMesa={onAbrirMesa}
          onAtualizarComanda={onAtualizarComanda}
          onCancelarComanda={onCancelarComanda}
          onTransferirMesa={onTransferirMesa}
          mesaFocoExterna={mesaFocoExterna}
          onAbrirMontadorParaMesa={(prod, cmd) =>
            setCustomizerAlvo({ produto: prod, destino: { tipo: 'mesa', comanda: cmd } })
          }
          onAdicionarDiretoNaMesa={adicionarDiretoNaMesa}
          onAtualizarStatusDelivery={onAtualizarStatusDelivery}
          onImprimirComandaMesa={(cmd) =>
            onImprimirComandaMesa ? onImprimirComandaMesa(cmd) : abrirPrintComanda(cmd, 'cozinha')
          }
          onImprimirContaMesa={(cmd) => abrirPrintComanda(cmd, 'conta')}
          onImprimirPedidoDelivery={(ped) =>
            onImprimirPedidoDelivery ? onImprimirPedidoDelivery(ped) : abrirPrintDelivery(ped, 'cozinha')
          }
          onIrParaCaixa={(cmdId) => {
            if (cmdId) setSelecionadoCaixa({ tipo: 'comanda', id: cmdId });
            setModuloAtivo('caixa');
            setSubAbaCaixa('comandas');
          }}
          nomeOperador={nomeOperador}
          podeCancelarItem={podeFood('estornar_venda')}
          podeIrParaCaixa={podeVerCaixa}
          podeImprimir={podeFood('reimprimir_cupom')}
          onRegistrarCancelamentoAudit={(audit) => {
            const listaAtual = configDelivery?.cancelamentosAuditFood || [];
            onSalvarConfigDelivery({
              ...configDelivery,
              cancelamentosAuditFood: [audit, ...listaAtual].slice(0, 200),
            });
          }}
          onAlternarReservaMesa={(numeroMesa, reservada, nomeReserva) => {
            const atualizadas = mesasConfigEfetivo.map((m) =>
              m.numero === numeroMesa
                ? {
                    ...m,
                    reservada,
                    reservaNome: reservada ? nomeReserva || `Reserva Mesa ${numeroMesa}` : '',
                    reservaHorario: reservada
                      ? new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                      : '',
                  }
                : m
            );
            onSalvarConfigDelivery({ ...configDelivery, mesasFoodConfig: atualizadas });
          }}
          chamadosGarcom={chamadosGarcomPendentes}
          onAtenderChamadoGarcom={handleAtenderChamadoGarcom}
        />
      )}

      {/* =========================================================
          MÓDULO 03: PAINEL DO CAIXA & PAGAMENTOS (1:1 CaixaView.tsx)
         ========================================================= */}
      {moduloAtivo === 'caixa' && (
        <div className="flex flex-col flex-1 w-full bg-[#FAF7F2]">
          {/* Barra 1: Painel do Caixa & Pagamentos — Edge-to-Edge (compacto em 1 linha no celular) */}
          <header className="w-full bg-stone-900 text-white border-b border-stone-800 shadow-md px-2.5 sm:px-6 py-1.5 sm:py-2.5">
            <div className="max-w-[1920px] mx-auto flex flex-row items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
                <div className="hidden sm:flex p-2 bg-emerald-600 text-white rounded-xl shadow-xs items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="hidden sm:block min-w-0">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate m-0">
                    Painel do Caixa &amp; Pagamentos
                  </h1>
                  <p className="text-xs text-stone-400 m-0">
                    Operador: <strong className="text-emerald-400">{nomeOperador}</strong> • Status do Caixa:{' '}
                    <span className={`font-bold uppercase ${caixaAberto ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {caixaAberto ? 'ABERTO' : 'FECHADO'}
                    </span>
                  </p>
                </div>
                <span className={`sm:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase border shrink-0 ${
                  caixaAberto
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-600/50'
                    : 'bg-rose-950 text-rose-300 border-rose-600/50'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${caixaAberto ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                  <span>{caixaAberto ? 'Caixa Aberto' : 'Caixa Fechado'}</span>
                </span>
              </div>

              {renderKpiStrip()}

              <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap text-xs">
                <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs mr-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Sistema Online</span>
                </span>

                {podeFood('gestao_caixa') && (
                !caixaAberto ? (
                  <button
                    type="button"
                    onClick={onAbrirModalCaixa}
                    className="shrink-0 whitespace-nowrap px-3 sm:px-4 py-1.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Abrir Caixa</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 sm:py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-semibold flex items-center gap-1 sm:gap-1.5 transition cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Suprimento</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 sm:py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-semibold flex items-center gap-1 sm:gap-1.5 transition cursor-pointer"
                    >
                      <MinusCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span>Sangria</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAbrirModalCaixa}
                      className="shrink-0 whitespace-nowrap px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold flex items-center gap-1 sm:gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span className="sm:hidden">Fechar</span>
                      <span className="hidden sm:inline">Fechar Caixa</span>
                    </button>
                  </>
                )
                )}
              </div>
            </div>
          </header>

          {/* Barra 2: Sub-abas do Caixa — Edge-to-Edge */}
          <div className="w-full bg-stone-900 text-white border-b border-stone-800 px-2.5 sm:px-6 py-1.5 sm:py-2 shadow-xs">
            <div className="max-w-[1920px] mx-auto grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSubAbaCaixa('comandas')}
                className={`px-2 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'comandas'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden truncate">Comandas ({comandasAbertas.length})</span>
                <span className="hidden sm:inline">Comandas &amp; Mesas ({comandasAbertas.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSubAbaCaixa('balcao')}
                className={`px-2 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'balcao'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <ShoppingBag className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${subAbaCaixa === 'balcao' ? 'text-white' : 'text-amber-400'}`} />
                <span className="sm:hidden truncate">Balcão</span>
                <span className="hidden sm:inline">Pedido no Balcão</span>
                {qtdItensBalcao > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-black bg-white text-stone-950 rounded-full">
                    {qtdItensBalcao}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSubAbaCaixa('producao')}
                className={`px-2 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
                  subAbaCaixa === 'producao'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden truncate">Pedidos</span>
                <span className="hidden sm:inline">Gestão de Pedidos &amp; Produção</span>
                {totalNovos > 0 && (
                  <span className="px-1.5 sm:px-2 py-0.5 text-[10px] font-black bg-red-600 text-white rounded-full animate-pulse">
                    {totalNovos}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* SUB-ABA 1: COMANDAS & MESAS — 4 COLUNAS FULL-WIDTH & FULL-HEIGHT */}
          {subAbaCaixa === 'comandas' && (
            <main className="max-w-[1920px] mx-auto w-full p-2.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 sm:gap-3.5 flex-1 items-stretch xl:min-h-[calc(100dvh-176px)]">
              {/* Seletor de canal exclusivo no celular (evita empilhar 4 blocos gigantes) */}
              <div className="md:hidden grid grid-cols-4 gap-1 bg-white border border-stone-200 p-1 rounded-xl shadow-2xs">
                <button
                  type="button"
                  onClick={() => {
                    setAbaComandasOrigemMobile('delivery');
                    setAbaComandasMobile('delivery');
                  }}
                  className={`relative py-2 px-1 rounded-lg text-[11px] font-black transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    abaComandasMobile === 'delivery'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>🛵 Delivery</span>
                  <span className="text-[10px] font-mono opacity-85">({pedidosDeliveryAtivos.length})</span>
                  {countNovosDelivery > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAbaComandasOrigemMobile('retirada');
                    setAbaComandasMobile('retirada');
                  }}
                  className={`relative py-2 px-1 rounded-lg text-[11px] font-black transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    abaComandasMobile === 'retirada'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>🛍️ Retirada</span>
                  <span className="text-[10px] font-mono opacity-85">({pedidosRetiradaAtivos.length})</span>
                  {countNovosRetirada > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAbaComandasOrigemMobile('mesas');
                    setAbaComandasMobile('mesas');
                  }}
                  className={`py-2 px-1 rounded-lg text-[11px] font-black transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    abaComandasMobile === 'mesas'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>🍽️ Mesas</span>
                  <span className="text-[10px] font-mono opacity-85">({comandasAbertas.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAbaComandasMobile('pagar')}
                  className={`relative py-2 px-1 rounded-lg text-[11px] font-black transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    abaComandasMobile === 'pagar'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : selecionadoCaixa
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>💳 Pagar</span>
                  <span className="text-[10px] font-mono opacity-85">
                    {selecionadoCaixa ? '● Aberto' : 'Conta'}
                  </span>
                </button>
              </div>

              {/* Coluna 1: DELIVERY */}
              <div className={`col-span-1 xl:col-span-3 flex-col min-w-0 ${abaComandasMobile === 'delivery' ? 'flex' : 'hidden md:flex'}`}>
                <div className="bg-emerald-50/60 border border-emerald-200/90 rounded-2xl shadow-xs p-3 sm:p-3.5 space-y-3 flex-1 flex flex-col xl:min-h-[540px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-emerald-200/70">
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
                            {ped.cliente?.telefone && (
                              <div className="text-[10.5px] text-stone-600 flex items-center gap-1">
                                <Phone className="w-3 h-3 shrink-0 text-emerald-700" />
                                <span>{ped.cliente.telefone}</span>
                              </div>
                            )}
                            {ped.enderecoEntrega?.logradouro && (
                              <div className="text-[11px] text-stone-600 truncate">
                                📍 {ped.enderecoEntrega.logradouro}, {ped.enderecoEntrega.numero} - {ped.enderecoEntrega.bairro}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-stone-600">
                              <span>
                                Pgto: <strong className="uppercase">{String(ped.formaPagamento || 'pix').replace('_', ' ')}</strong>
                                {ped.pagamentoConfirmado ? ' ✓' : ''}
                              </span>
                              {ped.trocoPara ? <span>• Troco p/ {formatarBRL(ped.trocoPara)}</span> : null}
                              {ped.hora && <span>• {ped.hora}</span>}
                            </div>
                            {(() => {
                              const metaPed = extrairMetadadosPedidoFood(ped.observacao);
                              const minsAguardando =
                                isNovo && Number(ped.timestamp || 0) > 0
                                  ? Math.max(0, Math.floor((agoraSlaMs - Number(ped.timestamp)) / 60_000))
                                  : 0;
                              const limiteAlerta = Math.max(1, Number(configDelivery?.tempoAlertaSemAceiteMinutos || 10));
                              return (
                                <>
                                  {isNovo && minsAguardando >= limiteAlerta && (
                                    <div className="text-[10px] px-2 py-0.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-black">
                                      Aguardando aceite há {minsAguardando} min
                                    </div>
                                  )}
                                  {(metaPed.cupomCodigo || metaPed.cashbackUsadoTexto || metaPed.brindeNome || metaPed.agendadoPara) && (
                                    <div className="flex flex-wrap gap-1">
                                      {metaPed.cupomCodigo && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black">
                                          Cupom: {metaPed.cupomCodigo}
                                        </span>
                                      )}
                                      {metaPed.cashbackUsadoTexto && (
                                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-black">
                                          Cashback {metaPed.cashbackUsadoTexto}
                                        </span>
                                      )}
                                      {metaPed.brindeNome && (
                                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-black">
                                          Brinde: {metaPed.brindeNome}
                                        </span>
                                      )}
                                      {metaPed.agendadoPara && (
                                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-black">
                                          Agendado: {metaPed.agendadoPara}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {metaPed.observacaoLimpa && (
                                    <div className="text-[10px] px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 line-clamp-2">
                                      Obs: {metaPed.observacaoLimpa}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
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
                              {ped.itens.length > 4 && (
                                <div className="text-[10px] text-stone-500 italic">
                                  + {ped.itens.length - 4} item(ns)...
                                </div>
                              )}
                            </div>
                            <div className="pt-2 border-t border-emerald-200/70 space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="bg-emerald-100/90 border border-emerald-300 px-2.5 py-1 rounded-xl">
                                  <span className="text-[9px] uppercase font-extrabold text-emerald-800 block">
                                    Total {ped.taxaEntrega > 0 ? `(+${formatarBRL(ped.taxaEntrega)} taxa)` : ''}
                                  </span>
                                  <span className="font-mono font-black text-sm text-emerald-950 leading-tight">
                                    {formatarBRL(Number(ped.valorTotal || 0))}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 flex-wrap justify-end">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPedidoEditandoModal(ped);
                                    }}
                                    className="px-2 py-1 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg text-[10px] font-bold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                    title="Editar itens, taxa ou pagamento do pedido"
                                  >
                                    <Edit2 className="w-3 h-3 text-amber-700" />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onImprimirPedidoDelivery) {
                                        onImprimirPedidoDelivery(ped);
                                      } else {
                                        abrirPrintDelivery(ped, 'cozinha');
                                      }
                                    }}
                                    className="px-2 py-1 bg-white hover:bg-stone-100 border border-emerald-200 rounded-lg text-[10px] font-bold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                    title="Imprimir comanda"
                                  >
                                    <Printer className="w-3 h-3 text-emerald-700" />
                                    <span>Imprimir</span>
                                  </button>
                                  {isNovo && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onAtualizarStatusDelivery(ped.id, 'em_separacao');
                                          abrirPrintDelivery(ped, 'cozinha', true);
                                        }}
                                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                      >
                                        ✓ Confirmar
                                      </button>
                                  )}
                                </div>
                              </div>
                              {!isNovo && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPedidoLinkMotoboy(ped);
                                    }}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                                      linkMotoboyCopiadoId === ped.id
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white text-stone-700 border-emerald-200 hover:bg-emerald-50'
                                    }`}
                                    title="Abrir link exclusivo do motoboy"
                                  >
                                    <Link2 className="w-3 h-3" />
                                    <span>{linkMotoboyCopiadoId === ped.id ? 'Copiado!' : 'Link Motoboy'}</span>
                                  </button>
                                  {(ped.status === 'em_separacao' || ped.status === 'pronto') && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleDespacharPedidoFood(ped);
                                      }}
                                      className="flex-1 px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      🛵 Despachar
                                    </button>
                                  )}
                                  {ped.status === 'saiu_para_entrega' && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onAtualizarStatusDelivery(ped.id, 'entregue');
                                      }}
                                      className="flex-1 px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      ✓ Confirmar Entrega
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* Coluna 2: RETIRADA & BALCÃO */}
              <div className={`col-span-1 xl:col-span-3 flex-col min-w-0 ${abaComandasMobile === 'retirada' ? 'flex' : 'hidden md:flex'}`}>
                <div className="bg-amber-50/60 border border-amber-200/90 rounded-2xl shadow-xs p-3 sm:p-3.5 space-y-3 flex-1 flex flex-col xl:min-h-[540px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-200/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300/80 shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5 m-0">
                          <span>🛍️ Retirada &amp; Mesa QR</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-950 font-bold border border-amber-300/80">
                            {pedidosRetiradaAtivos.length}
                          </span>
                        </h2>
                        <p className="text-[10px] text-amber-950/80 font-medium m-0 truncate">
                          Pedidos de balcão e QR Code das mesas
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
                        const isMesaQr = ehPedidoMesaQr(ped);
                        const numMesaQr = String(ped.mesaNumero || ped.enderecoEntrega?.numero || '').trim();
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
                                {isMesaQr ? (
                                  <span className="ml-1 px-1.5 py-0.5 rounded bg-purple-700 text-white text-[9px] font-black uppercase">
                                    🍽️ MESA {numMesaQr.padStart(2, '0')}
                                  </span>
                                ) : (
                                  <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase">
                                    RETIRADA
                                  </span>
                                )}
                              </span>
                              <span className="font-mono font-black text-amber-950">
                                {formatarBRL(Number(ped.valorTotal || 0))}
                              </span>
                            </div>
                            <div className="font-black text-stone-950 truncate">
                              👤 {ped.cliente?.nome || 'Cliente'}
                            </div>
                            {ped.cliente?.telefone && (
                              <div className="text-[10.5px] text-stone-600 flex items-center gap-1">
                                <Phone className="w-3 h-3 shrink-0 text-amber-700" />
                                <span>{ped.cliente.telefone}</span>
                              </div>
                            )}
                            <div className="text-[10px] text-stone-600 flex flex-wrap items-center gap-x-2">
                              <span>
                                Pgto: <strong className="uppercase">{String(ped.formaPagamento || 'pix').replace('_', ' ')}</strong>
                                {ped.pagamentoConfirmado ? ' (PAGO)' : ' (A RECEBER)'}
                              </span>
                              {ped.hora && <span>• {ped.hora}</span>}
                            </div>
                            {(() => {
                              const metaPed = extrairMetadadosPedidoFood(ped.observacao);
                              const minsAguardando =
                                isNovo && Number(ped.timestamp || 0) > 0
                                  ? Math.max(0, Math.floor((agoraSlaMs - Number(ped.timestamp)) / 60_000))
                                  : 0;
                              const limiteAlerta = Math.max(1, Number(configDelivery?.tempoAlertaSemAceiteMinutos || 10));
                              return (
                                <>
                                  {isNovo && minsAguardando >= limiteAlerta && (
                                    <div className="text-[10px] px-2 py-0.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-black">
                                      Aguardando aceite há {minsAguardando} min
                                    </div>
                                  )}
                                  {(metaPed.cupomCodigo || metaPed.cashbackUsadoTexto || metaPed.brindeNome || metaPed.agendadoPara) && (
                                    <div className="flex flex-wrap gap-1">
                                      {metaPed.cupomCodigo && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black">
                                          Cupom: {metaPed.cupomCodigo}
                                        </span>
                                      )}
                                      {metaPed.cashbackUsadoTexto && (
                                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-black">
                                          Cashback {metaPed.cashbackUsadoTexto}
                                        </span>
                                      )}
                                      {metaPed.brindeNome && (
                                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-black">
                                          Brinde: {metaPed.brindeNome}
                                        </span>
                                      )}
                                      {metaPed.agendadoPara && (
                                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-black">
                                          Agendado: {metaPed.agendadoPara}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {metaPed.observacaoLimpa && (
                                    <div className="text-[10px] px-2 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 line-clamp-2">
                                      Obs: {metaPed.observacaoLimpa}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                            <div className="pt-1 border-t border-amber-200/70 space-y-0.5">
                              {ped.itens.slice(0, 3).map((it, i) => (
                                <div key={i} className="flex justify-between text-[11px] gap-1">
                                  <span className="truncate text-stone-800">{it.quantidade}x {it.nome}</span>
                                  <span className="font-mono font-bold text-stone-900 shrink-0">
                                    {formatarBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="pt-1.5 border-t border-amber-200/70 space-y-1.5">
                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                    isNovo
                                      ? 'bg-red-600 text-white animate-pulse'
                                      : ped.status === 'pronto'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-amber-600 text-white'
                                  }`}
                                >
                                  {isNovo ? '● NOVO' : ped.status === 'pronto' ? '✓ PRONTO' : 'EM PREPARO'}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPedidoEditandoModal(ped);
                                    }}
                                    className="px-2 py-1 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg text-[10px] font-bold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                    title="Editar itens, taxa ou pagamento do pedido"
                                  >
                                    <Edit2 className="w-3 h-3 text-amber-700" />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onImprimirPedidoDelivery) {
                                        onImprimirPedidoDelivery(ped);
                                      } else {
                                        abrirPrintDelivery(ped, 'cozinha');
                                      }
                                    }}
                                    className="px-2 py-1 bg-white hover:bg-stone-100 border border-amber-200 rounded-lg text-[10px] font-bold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                    title="Imprimir comanda"
                                  >
                                    <Printer className="w-3 h-3 text-amber-700" />
                                    <span>Imprimir</span>
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                {isNovo && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onAtualizarStatusDelivery(ped.id, 'em_separacao');
                                      abrirPrintDelivery(ped, 'cozinha', true);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    ✓ Confirmar
                                  </button>
                                )}
                                {ped.status === 'em_separacao' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onAtualizarStatusDelivery(ped.id, 'pronto');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    {isMesaQr ? '✓ Pronto p/ Servir' : '✓ Pronto p/ Retirar'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelecionadoCaixa({ tipo: 'delivery', id: ped.id });
                                  }}
                                  className="flex-1 px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Receber / Entregar ➔
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>

              {/* Coluna 3: MESAS & COMANDAS + RESUMO DO CAIXA */}
              <div className={`col-span-1 xl:col-span-3 flex-col min-w-0 ${abaComandasMobile === 'mesas' ? 'flex' : 'hidden md:flex'}`}>
                <div className="bg-sky-50/60 border border-sky-200/90 rounded-2xl shadow-xs p-3 sm:p-3.5 space-y-3 flex-1 flex flex-col xl:min-h-[540px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-sky-200/70">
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
              <div className={`col-span-1 xl:col-span-3 flex-col min-w-0 ${abaComandasMobile === 'pagar' ? 'flex' : 'hidden md:flex'}`}>
                {selecionadoCaixa && (
                  <button
                    type="button"
                    onClick={() => setAbaComandasMobile(abaComandasOrigemMobile)}
                    className="md:hidden mb-2 px-3 py-2 rounded-xl bg-white border border-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Voltar para lista de pedidos</span>
                  </button>
                )}
                <div className="bg-stone-100/80 border border-stone-300/80 rounded-2xl shadow-sm p-3 sm:p-3.5 flex flex-col justify-between gap-3">
                  {comandaSelecionadaObj ? (() => {
                    const itensAtivosCmd = comandaSelecionadaObj.itens.filter((it) => !it.cancelado);
                    const totalUnidadesCmd = itensAtivosCmd.reduce((a, b) => a + Math.max(1, Number(b.quantidade || 1)), 0);
                    const subtotalCmd = itensAtivosCmd.reduce((a, b) => a + b.subtotal, 0);
                    const taxaServicoCmd = comandaSelecionadaObj.aplicarTaxaServico
                      ? Number((subtotalCmd * 0.1).toFixed(2))
                      : 0;
                    const descontoCmd = Math.min(subtotalCmd + taxaServicoCmd, Math.max(0, Number(comandaSelecionadaObj.desconto || 0)));
                    const totalCmd = Number(Math.max(0, subtotalCmd + taxaServicoCmd - descontoCmd).toFixed(2));
                    const pagamentosCmd = Array.isArray(comandaSelecionadaObj.pagamentos)
                      ? comandaSelecionadaObj.pagamentos
                      : [];
                    const totalPagoCmd = Number(
                      pagamentosCmd.reduce((acc, p) => acc + Number(p.valor || 0), 0).toFixed(2)
                    );
                    const saldoRestanteCmd = Number(Math.max(0, totalCmd - totalPagoCmd).toFixed(2));
                    const progressoPagoPct = totalCmd > 0 ? Math.min(100, Math.round((totalPagoCmd / totalCmd) * 100)) : 0;
                    const valorParcialNum = parseFloat(valorParcialInput.replace(',', '.'));
                    const valorARegistrar =
                      Number.isFinite(valorParcialNum) && valorParcialNum > 0
                        ? Number(valorParcialNum.toFixed(2))
                        : saldoRestanteCmd;
                    const recebidoDinNum = parseFloat(valorRecebidoDinheiroInput.replace(',', '.'));
                    const trocoCalc =
                      formaPgtoFechamento === 'dinheiro' && Number.isFinite(recebidoDinNum) && recebidoDinNum > valorARegistrar
                        ? Number((recebidoDinNum - valorARegistrar).toFixed(2))
                        : 0;
                    const mostrarBlocoParcial = modoDivisao !== 'integral' || pagamentosCmd.length > 0;
                    const valorBotaoFechar = saldoRestanteCmd > 0 ? saldoRestanteCmd : totalCmd;

                    const aplicarDesconto = () => {
                      const raw = parseFloat(descontoValorInput.replace(',', '.'));
                      const baseDesc = subtotalCmd + taxaServicoCmd;
                      const descCalc =
                        Number.isFinite(raw) && raw > 0
                          ? descontoTipo === 'percentual'
                            ? Math.min(baseDesc, (baseDesc * Math.min(100, raw)) / 100)
                            : Math.min(baseDesc, raw)
                          : 0;
                      const descFinal = Number(descCalc.toFixed(2));
                      onAtualizarComanda({
                        ...comandaSelecionadaObj,
                        desconto: descFinal > 0 ? descFinal : undefined,
                        motivoDesconto: descFinal > 0 ? descontoMotivoInput.trim() || undefined : undefined,
                        valorTotal: Number(Math.max(0, baseDesc - descFinal).toFixed(2)),
                      });
                      setDescontoModalAberto(false);
                    };

                    const removerDesconto = () => {
                      const baseDesc = subtotalCmd + taxaServicoCmd;
                      onAtualizarComanda({
                        ...comandaSelecionadaObj,
                        desconto: undefined,
                        motivoDesconto: undefined,
                        valorTotal: Number(baseDesc.toFixed(2)),
                      });
                      setDescontoValorInput('');
                      setDescontoMotivoInput('');
                      setDescontoModalAberto(false);
                    };

                    const alternarTaxaServico = () => {
                      const novoFlag = !comandaSelecionadaObj.aplicarTaxaServico;
                      const novaTaxa = novoFlag ? Number((subtotalCmd * 0.1).toFixed(2)) : 0;
                      const descFinal = Math.min(subtotalCmd + novaTaxa, Math.max(0, Number(comandaSelecionadaObj.desconto || 0)));
                      onAtualizarComanda({
                        ...comandaSelecionadaObj,
                        aplicarTaxaServico: novoFlag,
                        taxaServico: novaTaxa > 0 ? novaTaxa : undefined,
                        valorTotal: Number(Math.max(0, subtotalCmd + novaTaxa - descFinal).toFixed(2)),
                      });
                    };

                    const registrarPagamentoParcial = () => {
                      if (valorARegistrar <= 0) return;
                      if (formaPgtoFechamento === 'fiado' && !clienteFiadoSelecionadoId) {
                        setAvisoFechamento('Selecione um cliente cadastrado para lançar no Fiado.');
                        return;
                      }
                      setAvisoFechamento(null);
                      const agora = new Date();
                      const novoPgto: PagamentoComanda = {
                        id: `pgcmd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                        valor: Math.min(valorARegistrar, saldoRestanteCmd > 0 ? saldoRestanteCmd : valorARegistrar),
                        formaPagamento: formaPgtoFechamento,
                        pagador:
                          formaPgtoFechamento === 'fiado'
                            ? clientesDevedores.find((c) => c.id === clienteFiadoSelecionadoId)?.nome
                            : pagadorDivisaoInput.trim() || undefined,
                        data: obterDataLocalISO(agora),
                        hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                      };
                      const novosPgtos = [...pagamentosCmd, novoPgto];
                      const novoTotalPago = Number(
                        novosPgtos.reduce((acc, p) => acc + Number(p.valor || 0), 0).toFixed(2)
                      );
                      onAtualizarComanda({
                        ...comandaSelecionadaObj,
                        pagamentos: novosPgtos,
                        valorPago: novoTotalPago,
                      });
                      setValorParcialInput('');
                      setPagadorDivisaoInput('');
                      setItensSelecionadosDivisao([]);
                      setValorRecebidoDinheiroInput('');
                    };

                    const removerPagamentoParcial = (pgId: string) => {
                      const novosPgtos = pagamentosCmd.filter((p) => p.id !== pgId);
                      const novoTotalPago = Number(
                        novosPgtos.reduce((acc, p) => acc + Number(p.valor || 0), 0).toFixed(2)
                      );
                      onAtualizarComanda({
                        ...comandaSelecionadaObj,
                        pagamentos: novosPgtos,
                        valorPago: novoTotalPago,
                      });
                    };

                    return (
                    <>
                      <div className="space-y-3 overflow-y-auto pr-0.5 flex-1">
                        {/* Dark Command Header Card */}
                        <div className="bg-stone-950 text-white rounded-2xl p-3.5 shadow-sm space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 text-[10px] font-black uppercase tracking-wider">
                                  {comandaSelecionadaObj.mesaOuReferencia || `Comanda #${comandaSelecionadaObj.numeroComanda}`}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-stone-800 text-stone-300 font-mono text-[10px] font-bold">
                                  #{String(comandaSelecionadaObj.numeroComanda).padStart(4, '0')}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-stone-800 text-stone-200 text-[10px] font-bold">
                                  {totalUnidadesCmd} {totalUnidadesCmd === 1 ? 'item' : 'itens'}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-stone-200 truncate">
                                {comandaSelecionadaObj.nomeCliente}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelecionadoCaixa(null);
                                setDescontoModalAberto(false);
                                setAvisoFechamento(null);
                              }}
                              className="p-1.5 rounded-xl bg-stone-800/80 text-stone-300 hover:text-white hover:bg-stone-700 cursor-pointer shrink-0"
                              title="Fechar conferência"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Action pills with clear labels */}
                          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-stone-800">
                            {podeFood('reimprimir_cupom') && (
                              <button
                                type="button"
                                onClick={() => abrirPrintComanda(comandaSelecionadaObj, 'conta')}
                                className="flex-1 min-w-[78px] px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition"
                                title="Imprimir pré-conta"
                              >
                                <Printer className="w-3 h-3 shrink-0" />
                                <span>Pré-Conta</span>
                              </button>
                            )}
                            {podeFood('dar_desconto') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDescontoTipo('valor');
                                  setDescontoValorInput(descontoCmd > 0 ? String(descontoCmd) : '');
                                  setDescontoModalAberto((prev) => !prev);
                                }}
                                className={`flex-1 min-w-[78px] px-2 py-1.5 rounded-lg text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                                  descontoCmd > 0
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                                }`}
                                title="Aplicar desconto (R$ ou %)"
                              >
                                <Percent className="w-3 h-3 shrink-0" />
                                <span>{descontoCmd > 0 ? `-${formatarBRL(descontoCmd)}` : 'Desconto'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onAbrirFiscal}
                              className="flex-1 min-w-[78px] px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition"
                              title="Configurar emissão de NFC-e"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  fiscalHabilitado ? 'bg-emerald-400' : 'bg-stone-500'
                                }`}
                              />
                              <FileText className="w-3 h-3 shrink-0" />
                              <span>NFC-e</span>
                            </button>
                          </div>
                        </div>

                        {descontoModalAberto && (
                          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2 text-xs shadow-2xs">
                            <div className="flex items-center justify-between font-black text-emerald-900">
                              <span>Desconto na Comanda</span>
                              <div className="flex bg-white rounded-lg border border-emerald-200 p-0.5 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setDescontoTipo('valor')}
                                  className={`px-2 py-0.5 rounded cursor-pointer ${
                                    descontoTipo === 'valor' ? 'bg-emerald-600 text-white' : 'text-stone-600'
                                  }`}
                                >
                                  R$
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDescontoTipo('percentual')}
                                  className={`px-2 py-0.5 rounded cursor-pointer ${
                                    descontoTipo === 'percentual' ? 'bg-emerald-600 text-white' : 'text-stone-600'
                                  }`}
                                >
                                  %
                                </button>
                              </div>
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={descontoValorInput}
                                onChange={(e) => setDescontoValorInput(e.target.value)}
                                placeholder={descontoTipo === 'percentual' ? 'Ex: 10' : 'Ex: 15,00'}
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 font-mono text-xs"
                              />
                              <button
                                type="button"
                                onClick={aplicarDesconto}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                Aplicar
                              </button>
                            </div>
                            <input
                              type="text"
                              value={descontoMotivoInput}
                              onChange={(e) => setDescontoMotivoInput(e.target.value)}
                              placeholder="Motivo / Justificativa do desconto (opcional)"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs"
                            />
                            {descontoCmd > 0 && (
                              <button
                                type="button"
                                onClick={removerDesconto}
                                className="w-full py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                              >
                                Remover Desconto
                              </button>
                            )}
                          </div>
                        )}

                        {/* Consumption Receipt Card */}
                        <div className="bg-white rounded-2xl border border-stone-200/90 p-3 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-stone-500">
                            <span>Consumo da Comanda</span>
                            <span className="font-mono text-stone-700">{totalUnidadesCmd} un</span>
                          </div>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 divide-y divide-stone-100 text-xs">
                            {itensAtivosCmd.length === 0 ? (
                              <p className="text-stone-500 text-center py-3 m-0">Nenhum item ativo nesta comanda.</p>
                            ) : (
                              itensAtivosCmd.map((it) => (
                                <div key={it.id} className="pt-1.5 first:pt-0 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="px-1.5 py-0.5 rounded-md bg-stone-900 text-white font-mono text-[10px] font-bold shrink-0 tabular-nums">
                                      {it.quantidade}x
                                    </span>
                                    <span className="font-semibold text-stone-800 truncate">{it.nome}</span>
                                  </div>
                                  <span className="font-mono font-bold text-stone-900 shrink-0 tabular-nums">
                                    {formatarBRL(it.subtotal)}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        {/* Financial Summary & Hero Total Strip */}
                        <div className="bg-white rounded-2xl border border-stone-200/90 p-3 shadow-2xs space-y-2 text-xs">
                          <div className="flex justify-between text-stone-600">
                            <span>Subtotal</span>
                            <span className="font-mono font-bold tabular-nums">{formatarBRL(subtotalCmd)}</span>
                          </div>
                          <div className="flex items-center justify-between text-stone-700">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(comandaSelecionadaObj.aplicarTaxaServico)}
                              onClick={alternarTaxaServico}
                              className="inline-flex items-center gap-2 cursor-pointer font-semibold"
                            >
                              <span
                                className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                                  comandaSelecionadaObj.aplicarTaxaServico ? 'bg-emerald-600 justify-end' : 'bg-stone-300 justify-start'
                                }`}
                              >
                                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
                              </span>
                              <span>Taxa de Serviço (10%)</span>
                            </button>
                            <span className="font-mono font-bold text-sky-700 tabular-nums">
                              {taxaServicoCmd > 0 ? `+${formatarBRL(taxaServicoCmd)}` : 'R$ 0,00'}
                            </span>
                          </div>
                          {descontoCmd > 0 && (
                            <div className="flex justify-between text-emerald-700 font-bold">
                              <span className="truncate pr-2">
                                Desconto{comandaSelecionadaObj.motivoDesconto ? ` (${comandaSelecionadaObj.motivoDesconto})` : ''}
                              </span>
                              <span className="font-mono tabular-nums shrink-0">-{formatarBRL(descontoCmd)}</span>
                            </div>
                          )}

                          <div className="bg-stone-900 text-white rounded-xl px-3.5 py-2.5 flex items-center justify-between mt-1">
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block leading-none">
                                {totalPagoCmd > 0 ? 'Saldo Restante' : 'Total a Pagar'}
                              </span>
                              {totalPagoCmd > 0 && (
                                <span className="text-[10px] text-stone-400 font-mono">
                                  Total: {formatarBRL(totalCmd)}
                                </span>
                              )}
                            </div>
                            <span className="text-xl font-black font-mono text-emerald-400 tabular-nums">
                              {formatarBRL(totalPagoCmd > 0 ? saldoRestanteCmd : totalCmd)}
                            </span>
                          </div>

                          {totalPagoCmd > 0 && (
                            <div className="space-y-1.5 pt-1">
                              <div className="flex items-center justify-between text-[10px] font-bold text-sky-800">
                                <span>Pago {formatarBRL(totalPagoCmd)} de {formatarBRL(totalCmd)}</span>
                                <span className="font-mono">{progressoPagoPct}%</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-sky-600 transition-all"
                                  style={{ width: `${progressoPagoPct}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Pagamentos parciais já lançados */}
                        {pagamentosCmd.length > 0 && (
                          <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 space-y-1.5 text-[11px]">
                            <div className="font-black text-sky-900 text-[10px] uppercase tracking-wider">
                              Pagamentos Registrados ({pagamentosCmd.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {pagamentosCmd.map((pg) => (
                                <span
                                  key={pg.id}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-sky-200 text-stone-800"
                                >
                                  <strong className="uppercase text-[10px] text-sky-800">
                                    {pg.formaPagamento.replace('cartao_', '')}
                                  </strong>
                                  {pg.pagador ? <span className="text-stone-500">({pg.pagador})</span> : null}
                                  <span className="font-mono font-bold text-stone-900 tabular-nums">
                                    {formatarBRL(pg.valor)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removerPagamentoParcial(pg.id)}
                                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                    title="Remover lançamento"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Payment Method Selector with Icons */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-wider text-stone-500 block">
                            Forma de Pagamento
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            {([
                              { id: 'pix', label: 'PIX', icon: <PixIcon className="w-4 h-4 shrink-0" /> },
                              { id: 'dinheiro', label: 'Dinheiro', icon: <Banknote className="w-4 h-4 shrink-0" /> },
                              { id: 'cartao_debito', label: 'Débito', icon: <CreditCard className="w-4 h-4 shrink-0" /> },
                              { id: 'cartao_credito', label: 'Crédito', icon: <CreditCard className="w-4 h-4 shrink-0" /> },
                              { id: 'fiado', label: 'Fiado / Caderneta', icon: <Receipt className="w-4 h-4 shrink-0" /> },
                            ] as const).map((fp) => {
                              const ativo = formaPgtoFechamento === fp.id;
                              return (
                                <button
                                  key={fp.id}
                                  type="button"
                                  onClick={() => {
                                    setFormaPgtoFechamento(fp.id);
                                    setAvisoFechamento(null);
                                  }}
                                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition flex items-center justify-between gap-2 ${
                                    fp.id === 'fiado' ? 'col-span-2' : ''
                                  } ${
                                    ativo
                                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/25'
                                      : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50 hover:border-stone-300'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-2 min-w-0">
                                    {fp.icon}
                                    <span className="truncate">{fp.label}</span>
                                  </span>
                                  {ativo && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-100" />}
                                </button>
                              );
                            })}
                          </div>

                          {formaPgtoFechamento === 'dinheiro' && (
                            <div className="p-2.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-[10px] font-black uppercase text-amber-900">
                                  Troco em Dinheiro
                                </label>
                                <div className="flex items-center gap-1">
                                  {[
                                    { label: 'Exato', valor: valorARegistrar },
                                    { label: 'R$ 50', valor: 50 },
                                    { label: 'R$ 100', valor: 100 },
                                  ].map((at) => (
                                    <button
                                      key={at.label}
                                      type="button"
                                      onClick={() => setValorRecebidoDinheiroInput(at.valor.toFixed(2))}
                                      className="px-2 py-0.5 rounded-md bg-white hover:bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-900 cursor-pointer"
                                    >
                                      {at.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={valorRecebidoDinheiroInput}
                                onChange={(e) => setValorRecebidoDinheiroInput(e.target.value)}
                                placeholder={`Recebido (Ex: ${(Math.ceil(valorARegistrar / 10) * 10 || 50).toFixed(2)})`}
                                className="w-full px-2.5 py-2 rounded-lg bg-white border border-amber-300 font-mono text-xs text-stone-900"
                              />
                              {trocoCalc > 0 && (
                                <div className="px-2.5 py-1.5 rounded-lg bg-amber-200/70 text-[11px] font-black text-amber-950 flex justify-between">
                                  <span>Troco a devolver:</span>
                                  <span className="font-mono tabular-nums">{formatarBRL(trocoCalc)}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {(formaPgtoFechamento === 'fiado' ||
                            pagamentosCmd.some((p) => p.formaPagamento === 'fiado')) && (
                            <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-[10px] font-black uppercase text-rose-800">
                                  Cliente Devedor *
                                </label>
                                {onAbrirCadastroDevedor && (
                                  <button
                                    type="button"
                                    onClick={onAbrirCadastroDevedor}
                                    className="text-[10px] font-bold text-rose-700 underline cursor-pointer"
                                  >
                                    + Novo Cliente
                                  </button>
                                )}
                              </div>
                              <select
                                value={clienteFiadoSelecionadoId}
                                onChange={(e) => {
                                  setClienteFiadoSelecionadoId(e.target.value);
                                  setAvisoFechamento(null);
                                }}
                                className="w-full px-2.5 py-2 rounded-lg bg-white border border-rose-300 text-xs text-stone-900"
                              >
                                <option value="">Selecione o cliente...</option>
                                {clientesDevedores.map((cli) => (
                                  <option key={cli.id} value={cli.id}>
                                    {cli.nome}{cli.telefone ? ` (${cli.telefone})` : ''}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {/* Contextual Split / Partial Payment */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <label className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                              Divisão
                            </label>
                            <div className="flex max-w-full overflow-x-auto no-scrollbar bg-white p-0.5 rounded-lg border border-stone-200 text-[10px] font-bold">
                              {([
                                { id: 'integral', label: 'Integral' },
                                { id: 'pessoas', label: 'Pessoas' },
                                { id: 'itens', label: 'Por Itens' },
                                { id: 'parcial', label: 'Parcial' },
                              ] as const).map((modo) => (
                                <button
                                  key={modo.id}
                                  type="button"
                                  onClick={() => {
                                    setModoDivisao(modo.id);
                                    if (modo.id === 'integral') {
                                      setValorParcialInput('');
                                    } else if (modo.id === 'pessoas') {
                                      const div = (saldoRestanteCmd > 0 ? saldoRestanteCmd : totalCmd) / numPessoasDivisao;
                                      setValorParcialInput(div.toFixed(2));
                                    } else if (modo.id === 'itens') {
                                      setItensSelecionadosDivisao([]);
                                      setValorParcialInput('0.00');
                                    } else {
                                      setValorParcialInput((saldoRestanteCmd > 0 ? saldoRestanteCmd : totalCmd).toFixed(2));
                                    }
                                  }}
                                  className={`px-2 py-0.5 rounded cursor-pointer transition ${
                                    modoDivisao === modo.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                                  }`}
                                >
                                  {modo.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {mostrarBlocoParcial && (
                            <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-3 space-y-2">
                              {modoDivisao === 'pessoas' && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                  {[2, 3, 4, 5].map((qtd) => {
                                    const cota = (saldoRestanteCmd > 0 ? saldoRestanteCmd : totalCmd) / qtd;
                                    return (
                                      <button
                                        key={qtd}
                                        type="button"
                                        onClick={() => {
                                          setNumPessoasDivisao(qtd);
                                          setValorParcialInput(cota.toFixed(2));
                                        }}
                                        className={`py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                          numPessoasDivisao === qtd
                                            ? 'bg-sky-600 text-white border-sky-600'
                                            : 'bg-white text-stone-700 border-sky-200'
                                        }`}
                                      >
                                        <div>{qtd}x</div>
                                        <div className="font-mono text-[9px] tabular-nums">{formatarBRL(cota)}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              {modoDivisao === 'itens' && (
                                <div className="bg-white border border-sky-200 rounded-xl p-2 space-y-1 max-h-32 overflow-y-auto text-[11px]">
                                  {itensAtivosCmd.map((it) => {
                                    const checked = itensSelecionadosDivisao.includes(it.id);
                                    return (
                                      <label
                                        key={it.id}
                                        className="flex items-center justify-between gap-2 cursor-pointer py-0.5"
                                      >
                                        <span className="flex items-center gap-1.5 truncate">
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => {
                                              const prox = checked
                                                ? itensSelecionadosDivisao.filter((id) => id !== it.id)
                                                : [...itensSelecionadosDivisao, it.id];
                                              setItensSelecionadosDivisao(prox);
                                              const soma = itensAtivosCmd
                                                .filter((x) => prox.includes(x.id))
                                                .reduce((acc, x) => acc + Number(x.subtotal || 0), 0);
                                              setValorParcialInput(soma.toFixed(2));
                                            }}
                                            className="accent-sky-600"
                                          />
                                          <span className="truncate">
                                            {it.quantidade}x {it.nome}
                                          </span>
                                        </span>
                                        <span className="font-mono font-bold shrink-0 tabular-nums">
                                          {formatarBRL(it.subtotal)}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                              {modoDivisao !== 'integral' && (
                                <input
                                  type="text"
                                  value={pagadorDivisaoInput}
                                  onChange={(e) => setPagadorDivisaoInput(e.target.value)}
                                  placeholder="Identificação do pagador (opcional)"
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-sky-200 text-[11px]"
                                />
                              )}
                              <div>
                                <label className="text-[9px] font-bold uppercase text-sky-900 block mb-0.5">
                                  Valor p/ Lançar (R$)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={valorParcialInput}
                                  onChange={(e) => setValorParcialInput(e.target.value)}
                                  placeholder={saldoRestanteCmd.toFixed(2)}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-sky-300 font-mono text-xs"
                                />
                              </div>
                              {saldoRestanteCmd > 0 && (
                                <button
                                  type="button"
                                  onClick={registrarPagamentoParcial}
                                  className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer shadow-2xs"
                                >
                                  + Registrar Pagamento Parcial ({formatarBRL(valorARegistrar)})
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Dedicated NFC-e Fiscal Card */}
                        {fiscalHabilitado && (
                          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={emitirNfceCaixa}
                                onClick={() => setEmitirNfceCaixa((prev) => !prev)}
                                className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-sky-950"
                              >
                                <span
                                  className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                    emitirNfceCaixa ? 'bg-sky-600 justify-end' : 'bg-stone-300 justify-start'
                                  }`}
                                >
                                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
                                </span>
                                <span>Emitir NFC-e ao fechar mesa</span>
                              </button>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                                  loja?.configFiscal?.ambiente === 'producao'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                                }`}
                              >
                                {fiscalAmbienteLabel}
                              </span>
                            </div>
                            {emitirNfceCaixa && (
                              <input
                                type="text"
                                value={cpfNfceCaixa}
                                onChange={(e) => setCpfNfceCaixa(e.target.value)}
                                placeholder="CPF / CNPJ na Nota (opcional)"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-mono text-stone-900"
                              />
                            )}
                          </div>
                        )}

                        {avisoFechamento && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-[11px] font-bold">
                            ⚠️ {avisoFechamento}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-stone-200/80">
                        <button
                          type="button"
                          onClick={() => {
                            const temFiadoNaConta =
                              (saldoRestanteCmd > 0.009 && formaPgtoFechamento === 'fiado') ||
                              pagamentosCmd.some((p) => p.formaPagamento === 'fiado');
                            if (temFiadoNaConta && !clienteFiadoSelecionadoId) {
                              setAvisoFechamento('Selecione um cliente cadastrado para fechar a mesa no Fiado.');
                              return;
                            }
                            setAvisoFechamento(null);
                            onFecharComanda(comandaSelecionadaObj.id, formaPgtoFechamento, {
                              clienteFiadoId: temFiadoNaConta ? clienteFiadoSelecionadoId : undefined,
                              emitirNfce: fiscalHabilitado && emitirNfceCaixa,
                              cpfNaNota:
                                fiscalHabilitado && emitirNfceCaixa && cpfNfceCaixa.trim()
                                  ? cpfNfceCaixa.trim()
                                  : undefined,
                            });
                            setSelecionadoCaixa(null);
                            setDescontoModalAberto(false);
                            setValorParcialInput('');
                            setValorRecebidoDinheiroInput('');
                            setCpfNfceCaixa('');
                          }}
                          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white text-xs sm:text-sm font-black cursor-pointer shadow-md flex items-center justify-center gap-2 transition"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>Fechar Mesa • {formatarBRL(valorBotaoFechar)}</span>
                          {fiscalHabilitado && emitirNfceCaixa && (
                            <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black uppercase tracking-wider">
                              NFC-e
                            </span>
                          )}
                        </button>
                      </div>
                    </>
                    );
                  })() : deliverySelecionadoObj ? (
                    <>
                      <div className="space-y-3 overflow-y-auto pr-0.5 flex-1">
                        {/* Dark Delivery Header Card */}
                        <div className="bg-stone-950 text-white rounded-2xl p-3.5 shadow-sm space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 text-[10px] font-black uppercase tracking-wider">
                                  Pedido #{deliverySelecionadoObj.numeroPedido || deliverySelecionadoObj.id.slice(-4)}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-stone-800 text-stone-200 text-[10px] font-bold">
                                  {ehPedidoMesaQr(deliverySelecionadoObj)
                                    ? `Mesa ${String(deliverySelecionadoObj.mesaNumero || deliverySelecionadoObj.enderecoEntrega?.numero || '').padStart(2, '0')}`
                                    : ehPedidoRetirada(deliverySelecionadoObj)
                                    ? 'Retirada'
                                    : 'Delivery'}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-stone-200 truncate">
                                {deliverySelecionadoObj.cliente?.nome || 'Cliente'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelecionadoCaixa(null)}
                              className="p-1.5 rounded-xl bg-stone-800/80 text-stone-300 hover:text-white hover:bg-stone-700 cursor-pointer shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1 border-t border-stone-800">
                            <button
                              type="button"
                              onClick={() => setPedidoEditandoModal(deliverySelecionadoObj)}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-emerald-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition shrink-0"
                              title="Editar itens, taxa ou pagamento do pedido"
                            >
                              <Edit2 className="w-3 h-3 shrink-0" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirPrintDelivery(deliverySelecionadoObj, 'conta')}
                              className="flex-1 px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition"
                              title="Imprimir conta do pedido"
                            >
                              <Printer className="w-3 h-3 shrink-0" />
                              <span>Imprimir Conta</span>
                            </button>
                            <button
                              type="button"
                              onClick={onAbrirFiscal}
                              className="flex-1 px-2 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition"
                              title="Configurar emissão de NFC-e"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  fiscalHabilitado ? 'bg-emerald-400' : 'bg-stone-500'
                                }`}
                              />
                              <FileText className="w-3 h-3 shrink-0" />
                              <span>NFC-e</span>
                            </button>
                          </div>
                        </div>

                        {/* Items Card */}
                        <div className="bg-white rounded-2xl border border-stone-200/90 p-3 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-stone-500">
                            <span>Itens do Pedido</span>
                            <span className="font-mono text-stone-700">{deliverySelecionadoObj.itens.length}</span>
                          </div>
                          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 divide-y divide-stone-100 text-xs">
                            {deliverySelecionadoObj.itens.map((it, idx) => (
                              <div key={idx} className="pt-1.5 first:pt-0 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="px-1.5 py-0.5 rounded-md bg-stone-900 text-white font-mono text-[10px] font-bold shrink-0 tabular-nums">
                                    {it.quantidade}x
                                  </span>
                                  <span className="font-semibold text-stone-800 truncate">{it.nome}</span>
                                </div>
                                <span className="font-mono font-bold text-stone-900 shrink-0 tabular-nums">
                                  {formatarBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Summary & Hero Total */}
                        <div className="bg-white p-3 rounded-2xl border border-stone-200/90 space-y-2 text-xs shadow-2xs">
                          {Number(deliverySelecionadoObj.taxaEntrega || 0) > 0 && (
                            <div className="flex justify-between text-stone-600">
                              <span>Taxa de Entrega</span>
                              <span className="font-mono font-bold tabular-nums">
                                + {formatarBRL(Number(deliverySelecionadoObj.taxaEntrega || 0))}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between text-stone-600">
                            <span>Pagamento</span>
                            <span className="font-bold uppercase">
                              {String(deliverySelecionadoObj.formaPagamento || 'pix').replace('_', ' ')}
                              {deliverySelecionadoObj.pagamentoConfirmado ? ' (PAGO)' : ''}
                            </span>
                          </div>
                          {deliverySelecionadoObj.trocoPara ? (
                            <div className="flex justify-between text-amber-800 font-bold">
                              <span>Troco p/</span>
                              <span className="font-mono tabular-nums">{formatarBRL(deliverySelecionadoObj.trocoPara)}</span>
                            </div>
                          ) : null}
                          <div className="bg-stone-900 text-white rounded-xl px-3.5 py-2.5 flex items-center justify-between mt-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
                              Total do Pedido
                            </span>
                            <span className="text-xl font-black font-mono text-emerald-400 tabular-nums">
                              {formatarBRL(Number(deliverySelecionadoObj.valorTotal || 0))}
                            </span>
                          </div>
                        </div>

                        {/* Dedicated NFC-e Fiscal Card */}
                        {fiscalHabilitado && (
                          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={emitirNfceCaixa}
                                onClick={() => setEmitirNfceCaixa((prev) => !prev)}
                                className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-sky-950"
                              >
                                <span
                                  className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                    emitirNfceCaixa ? 'bg-sky-600 justify-end' : 'bg-stone-300 justify-start'
                                  }`}
                                >
                                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
                                </span>
                                <span>Emitir NFC-e ao concluir entrega</span>
                              </button>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                                  loja?.configFiscal?.ambiente === 'producao'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                                }`}
                              >
                                {fiscalAmbienteLabel}
                              </span>
                            </div>
                            {emitirNfceCaixa && (
                              <input
                                type="text"
                                value={cpfNfceCaixa}
                                onChange={(e) => setCpfNfceCaixa(e.target.value)}
                                placeholder="CPF / CNPJ na Nota (opcional)"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-mono text-stone-900"
                              />
                            )}
                          </div>
                        )}

                        {!deliverySelecionadoObj.pagamentoConfirmado && onAtualizarPedidoDelivery && (
                          <button
                            type="button"
                            onClick={() =>
                              onAtualizarPedidoDelivery({
                                ...deliverySelecionadoObj,
                                pagamentoConfirmado: true,
                              })
                            }
                            className="w-full py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-xs font-bold cursor-pointer"
                          >
                            ✓ Marcar Pagamento como Recebido
                          </button>
                        )}
                        {!ehPedidoLocalOuRetirada(deliverySelecionadoObj) &&
                          deliverySelecionadoObj.status !== 'cancelado' &&
                          deliverySelecionadoObj.status !== 'entregue' && (
                            <button
                              type="button"
                              onClick={() => setPedidoLinkMotoboy(deliverySelecionadoObj)}
                              className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              <Bike className="w-4 h-4" />
                              <span>Link do Motoboy (GPS / WhatsApp)</span>
                            </button>
                          )}
                      </div>

                      <div className="pt-3 border-t border-stone-200/80">
                        <button
                          type="button"
                          onClick={() => {
                            const opcoesFiscais = {
                              emitirNfce: fiscalHabilitado && emitirNfceCaixa,
                              cpfNaNota:
                                fiscalHabilitado && emitirNfceCaixa && cpfNfceCaixa.trim()
                                  ? cpfNfceCaixa.trim()
                                  : undefined,
                            };
                            nfcePreferenciasDeliveryRef.current.delete(deliverySelecionadoObj.id);
                            if (onConcluirPedidoDeliveryCaixa) {
                              onConcluirPedidoDeliveryCaixa(deliverySelecionadoObj, opcoesFiscais);
                            } else {
                              onAtualizarStatusDelivery(deliverySelecionadoObj.id, 'entregue');
                            }
                            setSelecionadoCaixa(null);
                            setCpfNfceCaixa('');
                          }}
                          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white text-xs sm:text-sm font-black cursor-pointer shadow-md flex items-center justify-center gap-2 transition"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>Concluir Entrega • {formatarBRL(Number(deliverySelecionadoObj.valorTotal || 0))}</span>
                          {fiscalHabilitado && emitirNfceCaixa && (
                            <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black uppercase tracking-wider">
                              NFC-e
                            </span>
                          )}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-stone-500 p-6 min-h-[360px] space-y-3">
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
            <main className="max-w-[1920px] mx-auto w-full p-2.5 sm:p-4 pb-24 lg:pb-4 flex-1">
              {/* Alternador Mobile: Produtos vs Sacola */}
              <div className="lg:hidden grid grid-cols-2 gap-1.5 bg-white border border-stone-200 p-1 rounded-xl shadow-2xs mb-3">
                <button
                  type="button"
                  onClick={() => setAbaBalcaoMobile('produtos')}
                  className={`py-2 px-3 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    abaBalcaoMobile === 'produtos'
                      ? 'bg-[#FF8A00] text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>🍔 Cardápio ({produtosAtivosBalcao.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAbaBalcaoMobile('carrinho')}
                  className={`py-2 px-3 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    abaBalcaoMobile === 'carrinho'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <span>🧾 Sacola ({qtdItensBalcao})</span>
                  {totalBalcao > 0 && (
                    <span className="font-mono text-[11px]">• {formatarBRL(totalBalcao)}</span>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Catálogo à esquerda */}
                <div className={`lg:col-span-7 xl:col-span-8 space-y-3.5 ${abaBalcaoMobile === 'produtos' ? 'block' : 'hidden lg:block'}`}>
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
                            ? produtosAtivosBalcao.length
                            : produtosAtivosBalcao.filter((p) => String(p.categoria || 'Geral').trim() === cat).length;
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
                            className={`bg-white border rounded-2xl p-2.5 sm:p-4 flex gap-2.5 sm:gap-4 shadow-2xs hover:shadow-md transition-all cursor-pointer group relative ${
                              noCarrinho > 0
                                ? 'border-[#FF8A00] ring-2 ring-[#FF8A00]/30'
                                : 'border-stone-200/90 hover:border-amber-400'
                            }`}
                          >
                            <div className="relative w-20 h-20 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shrink-0 bg-stone-100 border border-stone-200/60 flex items-center justify-center">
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

                              <div className="flex flex-wrap items-center justify-between pt-2.5 mt-auto gap-2">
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

                {/* Resumo do Pedido no Balcão (Direita — Fixo ao rolar) */}
                <div className={`lg:col-span-5 xl:col-span-4 lg:self-start lg:sticky lg:top-[76px] ${abaBalcaoMobile === 'carrinho' ? 'block' : 'hidden lg:block'}`}>
                  <div className="bg-white border border-stone-200 rounded-2xl shadow-xs p-4 space-y-4 lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto">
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
                          {mesasConfigEfetivo.map((cfg) => {
                            const label = `Mesa ${String(cfg.numero).padStart(2, '0')}`;
                            const cmdAberta = comandasAbertas.find(
                              (c) =>
                                String(c.mesaOuReferencia || '').toLowerCase().includes(label.toLowerCase()) ||
                                String(c.mesaOuReferencia || '').trim() === String(cfg.numero)
                            );
                            return (
                              <option key={cfg.numero} value={label}>
                                {cmdAberta
                                  ? `🔴 ${label} — Ocupada (${cmdAberta.nomeCliente})`
                                  : `🟢 ${label} — Livre (${cfg.capacidade} lug.)`}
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

                    {pedidoBalcaoConfirmado && (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 space-y-2.5 text-xs">
                        <div className="font-black text-emerald-950 flex items-center gap-1.5">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{pedidoBalcaoConfirmado.label} Lançado com Sucesso!</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (pedidoBalcaoConfirmado.pedidoDelivery) {
                                abrirPrintDelivery(pedidoBalcaoConfirmado.pedidoDelivery, 'cozinha');
                              } else if (pedidoBalcaoConfirmado.comanda) {
                                abrirPrintComanda(pedidoBalcaoConfirmado.comanda, 'cozinha');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Imprimir Ticket</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (pedidoBalcaoConfirmado.pedidoDelivery) {
                                setSelecionadoCaixa({ tipo: 'delivery', id: pedidoBalcaoConfirmado.pedidoDelivery.id });
                              } else if (pedidoBalcaoConfirmado.comanda) {
                                setSelecionadoCaixa({ tipo: 'comanda', id: pedidoBalcaoConfirmado.comanda.id });
                              }
                              setSubAbaCaixa('comandas');
                              setPedidoBalcaoConfirmado(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white font-bold cursor-pointer"
                          >
                            Cobrar no Caixa
                          </button>
                          <button
                            type="button"
                            onClick={() => setPedidoBalcaoConfirmado(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                          >
                            + Novo Pedido
                          </button>
                        </div>
                      </div>
                    )}

                    {fiscalHabilitado && modalidadeBalcao === 'retirada' && (
                      <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={emitirNfceBalcao}
                            onClick={() => setEmitirNfceBalcao((prev) => !prev)}
                            className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-sky-950"
                          >
                            <span
                              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                emitirNfceBalcao ? 'bg-sky-600 justify-end' : 'bg-stone-300 justify-start'
                              }`}
                            >
                              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
                            </span>
                            <span>Emitir NFC-e ao finalizar</span>
                          </button>
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                              loja?.configFiscal?.ambiente === 'producao'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}
                          >
                            {fiscalAmbienteLabel}
                          </span>
                        </div>
                        {emitirNfceBalcao && (
                          <input
                            type="text"
                            value={cpfNfceBalcao}
                            onChange={(e) => setCpfNfceBalcao(e.target.value)}
                            placeholder="CPF / CNPJ na Nota (opcional)"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-mono text-stone-900"
                          />
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={itensBalcao.length === 0}
                      onClick={() => {
                        const mesaNum = Number(mesaBalcaoSel.replace(/\D/g, '')) || 1;
                        const retorno = onRegistrarPedidoBalcao({
                          itens: itensBalcao,
                          modalidade: modalidadeBalcao,
                          mesaNumero: modalidadeBalcao === 'mesa' ? mesaNum : undefined,
                          nomeCliente:
                            modalidadeBalcao === 'mesa'
                              ? clienteBalcao.trim() || mesaBalcaoSel
                              : clienteBalcao.trim() || 'Cliente Balcão',
                          telefone: telBalcao.trim(),
                          formaPagamento: pgtoBalcao,
                          observacao: obsBalcao.trim(),
                        });
                        if (retorno && (retorno.pedidoDelivery || retorno.comanda)) {
                          if (retorno.pedidoDelivery && fiscalHabilitado) {
                            nfcePreferenciasDeliveryRef.current.set(retorno.pedidoDelivery.id, {
                              emitirNfce: emitirNfceBalcao,
                              cpfNaNota: cpfNfceBalcao.trim(),
                            });
                          }
                          const label = retorno.pedidoDelivery
                            ? `Pedido #${formatarNumeroPedido(retorno.pedidoDelivery.numeroPedido)}`
                            : `${retorno.comanda?.mesaOuReferencia || `Comanda #${retorno.comanda?.numeroComanda}`}`;
                          setPedidoBalcaoConfirmado({
                            label,
                            comanda: retorno.comanda,
                            pedidoDelivery: retorno.pedidoDelivery,
                          });
                        } else {
                          setPedidoBalcaoConfirmado({
                            label: modalidadeBalcao === 'mesa' ? mesaBalcaoSel : 'Pedido Balcão',
                          });
                        }
                        setItensBalcao([]);
                        setClienteBalcao('');
                        setTelBalcao('');
                        setObsBalcao('');
                        setCpfNfceBalcao('');
                      }}
                      className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-black cursor-pointer shadow-sm"
                    >
                      ✓ Lançar Pedido &amp; Enviar p/ Cozinha
                    </button>
                  </div>
                </div>
              </div>

              {/* Barra flutuante mobile quando há itens na sacola do Balcão */}
              {abaBalcaoMobile === 'produtos' && qtdItensBalcao > 0 && (
                <div
                  className={`lg:hidden fixed left-3 right-3 z-30 ${
                    totalModulosPermitidos > 1
                      ? 'bottom-[calc(4.1rem+env(safe-area-inset-bottom))]'
                      : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setAbaBalcaoMobile('carrinho')}
                    className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xl flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-white text-emerald-800 font-mono text-[11px]">
                        {qtdItensBalcao}
                      </span>
                      <span>Ver Sacola &amp; Lançar Pedido</span>
                    </span>
                    <span className="font-mono text-sm">{formatarBRL(totalBalcao)} ➔</span>
                  </button>
                </div>
              )}
            </main>
          )}

          {/* SUB-ABA 3: GESTÃO DE PEDIDOS & PRODUÇÃO — 3 COLUNAS FULL-WIDTH */}
          {subAbaCaixa === 'producao' && (
            <main className="max-w-[1920px] mx-auto w-full p-2.5 sm:p-4 space-y-3 sm:space-y-4 flex-1">
              <div className="bg-white border border-stone-200 rounded-2xl p-2.5 sm:p-3.5 space-y-2 sm:space-y-3 shadow-xs">
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold pb-0.5 md:pb-0">
                  <span className="hidden sm:inline text-stone-500 uppercase text-[10px] mr-1 shrink-0">CANAL:</span>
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
                      className={`shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-lg border cursor-pointer transition ${
                        canalProducao === c.id
                          ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
                  <div className="flex flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap items-center gap-1.5 text-xs font-bold pb-0.5 md:pb-0">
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
                        className={`shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-lg border cursor-pointer transition ${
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

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch md:min-h-[calc(100vh-290px)]">
                {(canalProducao === 'todos' || canalProducao === 'delivery') && (
                  <div
                    className={`bg-emerald-50/60 border border-emerald-200/90 rounded-2xl p-3.5 space-y-3 flex-col ${
                      canalProducao === 'todos' &&
                      prodDeliveryFiltrados.length === 0 &&
                      prodRetiradaFiltrados.length + prodMesasFiltradas.length > 0
                        ? 'hidden md:flex'
                        : 'flex'
                    }`}
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-emerald-200/70">
                      <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300/80">
                        <Bike className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🛵 Delivery ({prodDeliveryFiltrados.length})
                        </h3>
                        <p className="hidden md:block text-[10px] text-emerald-950/80 m-0">Entregas motoboy com histórico</p>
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
                              <button
                                type="button"
                                onClick={() =>
                                  onImprimirPedidoDelivery
                                    ? onImprimirPedidoDelivery(ped)
                                    : abrirPrintDelivery(ped, 'cozinha')
                                }
                                className="p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                                title="Imprimir comanda"
                              >
                                <Printer className="w-3.5 h-3.5 text-stone-600" />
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
                              {ped.status === 'em_separacao' && (
                                <button
                                  type="button"
                                  onClick={() => onAtualizarStatusDelivery(ped.id, 'pronto')}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 text-[11px] font-bold cursor-pointer"
                                >
                                  Pronto
                                </button>
                              )}
                              {ped.status !== 'cancelado' && ped.status !== 'entregue' && (
                                <button
                                  type="button"
                                  onClick={() => setPedidoLinkMotoboy(ped)}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                                    linkMotoboyCopiadoId === ped.id
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                  }`}
                                  title="Abrir link exclusivo do motoboy"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>{linkMotoboyCopiadoId === ped.id ? 'Copiado!' : 'Link Motoboy'}</span>
                                </button>
                              )}
                              {(ped.status === 'em_separacao' || ped.status === 'pronto') && (
                                <button
                                  type="button"
                                  onClick={() => void handleDespacharPedidoFood(ped)}
                                  className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  🛵 Despachar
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
                  <div
                    className={`bg-amber-50/60 border border-amber-200/90 rounded-2xl p-3.5 space-y-3 flex-col ${
                      canalProducao === 'todos' &&
                      prodRetiradaFiltrados.length === 0 &&
                      prodDeliveryFiltrados.length + prodMesasFiltradas.length > 0
                        ? 'hidden md:flex'
                        : 'flex'
                    }`}
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-amber-200/70">
                      <span className="p-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300/80">
                        <ShoppingBag className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🛍️ Retirada / Buscar ({prodRetiradaFiltrados.length})
                        </h3>
                        <p className="hidden md:block text-[10px] text-amber-950/80 m-0">Retiradas no balcão com histórico</p>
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
                                onClick={() =>
                                  onImprimirPedidoDelivery
                                    ? onImprimirPedidoDelivery(ped)
                                    : abrirPrintDelivery(ped, 'cozinha')
                                }
                                className="p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                                title="Imprimir ticket"
                              >
                                <Printer className="w-3.5 h-3.5 text-stone-600" />
                              </button>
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
                  <div
                    className={`bg-sky-50/60 border border-sky-200/90 rounded-2xl p-3.5 space-y-3 flex-col ${
                      canalProducao === 'todos' &&
                      prodMesasFiltradas.length === 0 &&
                      prodDeliveryFiltrados.length + prodRetiradaFiltrados.length > 0
                        ? 'hidden md:flex'
                        : 'flex'
                    }`}
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-sky-200/70">
                      <span className="p-1.5 rounded-lg bg-sky-100 text-sky-800 border border-sky-300/80">
                        <UtensilsCrossed className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-stone-900 uppercase m-0">
                          🍽️ Mesas &amp; Salão ({prodMesasFiltradas.length})
                        </h3>
                        <p className="hidden md:block text-[10px] text-sky-950/80 m-0">Consumo em mesas com histórico</p>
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
                              <button
                                type="button"
                                onClick={() =>
                                  onImprimirComandaMesa
                                    ? onImprimirComandaMesa(cmd)
                                    : abrirPrintComanda(cmd, 'cozinha')
                                }
                                className="p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                                title="Imprimir comanda"
                              >
                                <Printer className="w-3.5 h-3.5 text-stone-600" />
                              </button>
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
          {/* Header edge-to-edge sem ícones de menu duplicados */}
          <header className="w-full shrink-0 z-20 bg-stone-900 text-white border-b border-stone-800 shadow-md px-4 sm:px-6 pt-2.5 pb-2">
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-red-700 text-white flex items-center justify-center shadow-xs shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate m-0">
                    Painel do Administrador &amp; Gestão
                  </h1>
                  <p className="hidden sm:block text-[11px] text-stone-400 font-medium truncate m-0">
                    📍 Loja: {loja?.nome || 'Matriz'} • BI • Cardápio • Insumos • Mesas
                  </p>
                </div>
              </div>

              {renderKpiStrip()}

              <span className="hidden sm:flex px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-full items-center gap-1.5 shadow-2xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Sistema Online</span>
              </span>
            </div>

            {/* Abas horizontais visíveis sem rolagem escondida (Desktop) */}
            <div className="hidden md:flex flex-wrap items-center gap-1.5 pt-2.5">
              {[
                { id: 'cardapio', label: `🍕 Cardápio (${produtosUnicos.length})`, permitido: podeFood('cadastrar_produtos') },
                { id: 'opcoes', label: '⚙️ Bordas & Opções', permitido: podeFood('cadastrar_produtos') },
                { id: 'mesas', label: `🪑 Mesas & QR (${qtdMesasTotal})`, permitido: podeFood('configurar_mesas_food') },
                { id: 'insumos', label: `📦 Insumos (${(configDelivery?.ingredientesFood || []).length})`, permitido: podeFood('gerenciar_insumos_food') || podeFood('cadastrar_produtos') },
                { id: 'cupons', label: `🎟️ Cupons & Cashback (${(configDelivery?.cuponsDesconto || []).length})`, permitido: podeFood('cadastrar_produtos') },
                { id: 'entregadores', label: `🛵 Entregadores (${(configDelivery?.entregadores || []).length})`, permitido: podeVerCaixa },
                { id: 'taxas', label: '📍 Taxas de Entrega', permitido: podeFood('gerenciar_aparencia_food') },
                { id: 'clientes', label: `👥 Clientes & Notas (${(configDelivery?.avaliacoesDeliveryFood || []).length})`, permitido: podeFood('ver_relatorios') },
                { id: 'graficos', label: '📊 Gráficos', permitido: podeFood('ver_graficos') },
                { id: 'metricas', label: '📈 Métricas', permitido: podeFood('ver_relatorios') },
                { id: 'cancelamentos', label: `🚫 Cancelamentos (${(configDelivery?.cancelamentosAuditFood || []).length})`, permitido: podeFood('ver_relatorios') },
                { id: 'aparencia', label: '🎨 Aparência & Config.', permitido: podeFood('gerenciar_aparencia_food') },
              ].filter((t) => t.permitido).map((tab) => {
                const ativo =
                  tab.id === 'taxas'
                    ? subAbaAdmin === 'aparencia' && abaConfigDeliveryFood === 'taxas'
                    : tab.id === 'aparencia'
                    ? subAbaAdmin === 'aparencia' && abaConfigDeliveryFood !== 'taxas'
                    : subAbaAdmin === tab.id;
                return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === 'taxas') {
                      setSubAbaAdmin('aparencia');
                      setAbaConfigDeliveryFood('taxas');
                    } else if (tab.id === 'aparencia') {
                      setSubAbaAdmin('aparencia');
                      if (abaConfigDeliveryFood === 'taxas') {
                        setAbaConfigDeliveryFood('aparencia');
                      }
                    } else {
                      setSubAbaAdmin(tab.id as any);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    ativo
                      ? 'bg-red-700 text-white shadow-xs'
                      : 'bg-stone-800/80 text-stone-300 hover:text-white hover:bg-stone-800'
                  }`}
                >
                  {tab.label}
                </button>
                );
              })}
            </div>

            {/* Mobile Tab Selector agrupado por contexto */}
            <div className="md:hidden pt-2.5 w-full">
              <select
                value={
                  subAbaAdmin === 'aparencia' && abaConfigDeliveryFood === 'taxas'
                    ? 'taxas'
                    : subAbaAdmin
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '_equipe') {
                    onAbrirEquipe();
                    return;
                  }
                  if (val === 'taxas') {
                    setSubAbaAdmin('aparencia');
                    setAbaConfigDeliveryFood('taxas');
                    return;
                  }
                  if (val === 'aparencia' && abaConfigDeliveryFood === 'taxas') {
                    setAbaConfigDeliveryFood('aparencia');
                  }
                  setSubAbaAdmin(val as any);
                }}
                className="w-full px-3.5 py-2.5 bg-stone-950 border-2 border-stone-700 text-white text-xs font-bold rounded-xl"
              >
                <optgroup label="Cardápio &amp; Salão">
                  {podeFood('cadastrar_produtos') && <option value="cardapio">🍕 Cardápio ({produtosUnicos.length} produtos)</option>}
                  {podeFood('cadastrar_produtos') && <option value="opcoes">⚙️ Bordas &amp; Opções</option>}
                  {podeFood('configurar_mesas_food') && <option value="mesas">🪑 Mesas &amp; QR ({qtdMesasTotal})</option>}
                  {(podeFood('gerenciar_insumos_food') || podeFood('cadastrar_produtos')) && <option value="insumos">📦 Estoque de Insumos ({(configDelivery?.ingredientesFood || []).length})</option>}
                </optgroup>
                <optgroup label="Vendas &amp; Delivery">
                  {podeFood('cadastrar_produtos') && <option value="cupons">🎟️ Cupons &amp; Cashback</option>}
                  {podeVerCaixa && <option value="entregadores">🛵 Entregadores &amp; Acerto</option>}
                  {podeFood('gerenciar_aparencia_food') && <option value="taxas">📍 Taxas de Entrega</option>}
                  {podeFood('ver_relatorios') && <option value="clientes">👥 Clientes &amp; Avaliações</option>}
                </optgroup>
                <optgroup label="Gestão &amp; Configurações">
                  {podeFood('ver_graficos') && <option value="graficos">📊 Gráficos</option>}
                  {podeFood('ver_relatorios') && <option value="metricas">📈 Métricas &amp; Rankings</option>}
                  {podeFood('ver_relatorios') && <option value="cancelamentos">🚫 Cancelamentos ({(configDelivery?.cancelamentosAuditFood || []).length})</option>}
                  {podeFood('gerenciar_aparencia_food') && <option value="aparencia">🎨 Aparência &amp; Config.</option>}
                  {podeFood('gerenciar_equipe') && <option value="_equipe">👥 Abrir Equipe &amp; Acessos</option>}
                </optgroup>
              </select>
            </div>
          </header>

          {/* Conteúdo Principal 100% largo */}
          <div className="flex-1 flex w-full overflow-x-clip relative">
            <aside className="hidden">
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
                  onClick={() => setSubAbaAdmin('graficos')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs text-left ${
                    subAbaAdmin === 'graficos'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0 text-amber-400" />
                  <span className="truncate">Gráficos (BI)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('metricas')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs text-left ${
                    subAbaAdmin === 'metricas'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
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
                  onClick={() => setSubAbaAdmin('insumos')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-between text-xs text-left ${
                    subAbaAdmin === 'insumos'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Package className="w-4 h-4 shrink-0 text-amber-300" />
                    <span className="truncate">Insumos &amp; Estoque</span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 text-[10px] font-mono">
                    {(configDelivery?.ingredientesFood || []).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('cancelamentos')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-between text-xs text-left ${
                    subAbaAdmin === 'cancelamentos'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span className="truncate">Cancelamentos</span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 text-[10px] font-mono">
                    {(configDelivery?.cancelamentosAuditFood || []).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubAbaAdmin('aparencia')}
                  className={`w-full px-3.5 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2.5 text-xs text-left ${
                    subAbaAdmin === 'aparencia'
                      ? 'bg-red-700 text-white shadow-xs font-bold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10 font-semibold'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0 text-amber-400" />
                  <span className="truncate">Cardápio &amp; Delivery</span>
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
            <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-2.5 sm:p-6 lg:p-8 space-y-5">
              {subAbaAdmin === 'graficos' && podeFood('ver_graficos') && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={onAbrirGraficos}
                      className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Abrir Gráficos Globais do PDV
                    </button>
                  </div>
                  <FoodGraficosBiPanel vendas={vendas} estoque={estoque} />
                </div>
              )}

              {subAbaAdmin === 'metricas' && podeFood('ver_relatorios') && (() => {
                const mapaProdutos = new Map<string, { nome: string; qtd: number; total: number }>();
                const mapaGarcons = new Map<string, { nome: string; pedidos: number; total: number }>();
                vendas.filter((v) => v.status !== 'estornada').forEach((v) => {
                  (v.itens || []).forEach((it) => {
                    const p = mapaProdutos.get(it.nome) || { nome: it.nome, qtd: 0, total: 0 };
                    p.qtd += Number(it.quantidade || 1);
                    p.total += Number(it.subtotal || 0);
                    mapaProdutos.set(it.nome, p);
                  });
                  const garcom = v.operadorNome || 'Caixa / Balcão';
                  const g = mapaGarcons.get(garcom) || { nome: garcom, pedidos: 0, total: 0 };
                  g.pedidos += 1;
                  g.total += Number(v.valorTotal ?? v.total ?? 0);
                  mapaGarcons.set(garcom, g);
                });
                const topProdutos = Array.from(mapaProdutos.values()).sort((a, b) => b.total - a.total).slice(0, 15);
                const topGarcons = Array.from(mapaGarcons.values()).sort((a, b) => b.total - a.total);
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-black text-stone-900 m-0">Métricas &amp; Rankings de Atendimento</h3>
                        <p className="text-xs text-stone-500 m-0">Desempenho por produto, equipe/garçons e produção da cozinha.</p>
                      </div>
                      <button
                        type="button"
                        onClick={onAbrirRelatorios}
                        className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                      >
                        Abrir Relatório Geral (Excel A4)
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white border border-stone-200 rounded-2xl p-4">
                        <div className="text-[11px] font-bold text-stone-500">Comandas / Pedidos na Cozinha</div>
                        <div className="text-xl font-black text-stone-900 mt-1">
                          {comandas.filter((c) => c.status === 'aberta').length} abertas
                        </div>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-2xl p-4">
                        <div className="text-[11px] font-bold text-stone-500">Tempo Médio Cozinha (Estimado)</div>
                        <div className="text-xl font-black text-amber-700 mt-1">~14 min</div>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-2xl p-4">
                        <div className="text-[11px] font-bold text-stone-500">Cancelamentos Auditados</div>
                        <div className="text-xl font-black text-rose-700 mt-1">
                          {(configDelivery?.cancelamentosAuditFood || []).length}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5">
                        <h4 className="text-xs font-black uppercase text-stone-800 m-0">Produtos Mais Vendidos</h4>
                        {topProdutos.length === 0 ? (
                          <p className="text-xs text-stone-400">Nenhuma venda registrada ainda.</p>
                        ) : (
                          <div className="divide-y divide-stone-100 text-xs">
                            {topProdutos.map((p, i) => (
                              <div key={p.nome} className="py-2 flex items-center justify-between gap-2">
                                <span className="font-bold text-stone-800 truncate">
                                  <span className="text-stone-400 mr-1.5">{i + 1}º</span>
                                  {p.nome}
                                </span>
                                <span className="font-mono text-stone-600 shrink-0">
                                  {p.qtd} un • <strong className="text-emerald-700">R$ {p.total.toFixed(2).replace('.', ',')}</strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5">
                        <h4 className="text-xs font-black uppercase text-stone-800 m-0">Vendas por Atendente / Operador</h4>
                        {topGarcons.length === 0 ? (
                          <p className="text-xs text-stone-400">Nenhum atendimento registrado ainda.</p>
                        ) : (
                          <div className="divide-y divide-stone-100 text-xs">
                            {topGarcons.map((g, i) => (
                              <div key={g.nome} className="py-2 flex items-center justify-between gap-2">
                                <span className="font-bold text-stone-800 truncate">
                                  <span className="text-stone-400 mr-1.5">{i + 1}º</span>
                                  {g.nome}
                                </span>
                                <span className="font-mono text-stone-600 shrink-0">
                                  {g.pedidos} ped. • <strong className="text-sky-700">R$ {g.total.toFixed(2).replace('.', ',')}</strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {subAbaAdmin === 'insumos' && (podeFood('gerenciar_insumos_food') || podeFood('cadastrar_produtos')) && (
                <FoodIngredientesPanel
                  ingredientes={configDelivery?.ingredientesFood || []}
                  onSalvarIngredientes={(novos: IngredienteFood[]) =>
                    onSalvarConfigDelivery({ ...configDelivery, ingredientesFood: novos })
                  }
                />
              )}

              {subAbaAdmin === 'cancelamentos' && podeFood('ver_relatorios') && (() => {
                const listaCanc: CancelamentoAuditFood[] = configDelivery?.cancelamentosAuditFood || [];
                const totalEstornado = listaCanc.reduce((acc, c) => acc + Number(c.valorEstornado || 0), 0);
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-black text-stone-900 m-0 flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-rose-600" />
                          <span>Auditoria de Itens Cancelados</span>
                        </h3>
                        <p className="text-xs text-stone-500 m-0">
                          Histórico de cancelamentos realizados nas mesas com justificativa obrigatória e operador responsável.
                        </p>
                      </div>
                      <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-black text-rose-800">
                        Total Estornado: R$ {totalEstornado.toFixed(2).replace('.', ',')} ({listaCanc.length} itens)
                      </div>
                    </div>
                    {listaCanc.length === 0 ? (
                      <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-8 text-center text-xs text-stone-500">
                        Nenhum item cancelado registrado até o momento.
                      </div>
                    ) : (
                      <div className="overflow-x-auto bg-white border border-stone-200 rounded-2xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-stone-50 border-b border-stone-200 text-[11px] font-black text-stone-600 uppercase">
                              <th className="py-2.5 px-3">Data / Hora</th>
                              <th className="py-2.5 px-3">Mesa / Comanda</th>
                              <th className="py-2.5 px-3">Item Cancelado</th>
                              <th className="py-2.5 px-3">Motivo</th>
                              <th className="py-2.5 px-3">Operador</th>
                              <th className="py-2.5 px-3 text-right">Valor</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {listaCanc.map((c) => (
                              <tr key={c.id} className="hover:bg-rose-50/30">
                                <td className="py-2.5 px-3 font-mono text-[11px] text-stone-500">{c.dataHora}</td>
                                <td className="py-2.5 px-3 font-bold text-stone-800">{c.mesaOuPedido}</td>
                                <td className="py-2.5 px-3 font-bold text-rose-700">{c.nomeItem}</td>
                                <td className="py-2.5 px-3 text-stone-700">{c.motivo}</td>
                                <td className="py-2.5 px-3 font-semibold text-stone-600">{c.operador}</td>
                                <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700">
                                  R$ {Number(c.valorEstornado || 0).toFixed(2).replace('.', ',')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {subAbaAdmin === 'cardapio' && podeFood('cadastrar_produtos') && (
                <FoodCatalogoAdminPanel
                  estoque={estoque}
                  tamanhosLoja={tamanhosGlobais}
                  bordasLoja={bordasGlobais}
                  massasLoja={massasGlobais}
                  adicionaisLoja={adicionaisGlobais}
                  ordemCategoriasFood={configDelivery.ordemCategoriasFood}
                  categoriasPersonalizadasFood={configDelivery.categoriasPersonalizadasFood}
                  promocoesCategoriaFood={configDelivery.promocoesCategoriaFood}
                  regraPrecoMeioAMeioPadrao={configDelivery.regraPrecoMeioAMeioPadrao}
                  onAtualizarConfigCatalogoFood={(patch) =>
                    onSalvarConfigDelivery({
                      ...configDelivery,
                      ...patch,
                    })
                  }
                  onSalvarProdutoFood={onSalvarProdutoFood}
                  onExcluirProdutoFood={onExcluirProdutoFood}
                />
              )}

              {subAbaAdmin === 'cupons' && podeFood('cadastrar_produtos') && (
                <FoodCuponsFidelidadePanel
                  configDelivery={configDelivery}
                  onSalvarConfigDelivery={onSalvarConfigDelivery}
                />
              )}

              {subAbaAdmin === 'entregadores' && podeVerCaixa && (
                <FoodEntregadoresPanel
                  configDelivery={configDelivery}
                  pedidosDelivery={pedidosDelivery}
                  nomeLoja={loja?.nome || 'Minha Loja'}
                  onSalvarConfigDelivery={onSalvarConfigDelivery}
                />
              )}

              {subAbaAdmin === 'clientes' && podeFood('ver_relatorios') && (
                <FoodClientesAvaliacoesPanel
                  pedidosDelivery={pedidosDelivery}
                  vendas={vendas}
                  configDelivery={configDelivery}
                  nomeLoja={loja?.nome || 'Minha Loja'}
                  linkCardapio={
                    loja
                      ? `${window.location.origin}/?loja=${encodeURIComponent(obterSlugCanonicoLoja(loja))}`
                      : window.location.origin
                  }
                />
              )}

              {subAbaAdmin === 'opcoes' && podeFood('cadastrar_produtos') && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs space-y-4">
                    <div>
                      <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                        OPÇÕES DE PERSONALIZAÇÃO, MASSAS &amp; BORDAS
                      </h3>
                      <p className="text-xs text-stone-500 m-0 mt-0.5">
                        Cadastre tamanhos, bordas recheadas, tipos de massa, adicionais e escolha como cobrar pizza de 2 sabores.
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-black text-amber-950">
                          Regra de preço para Pizza 2 Sabores (Meio a Meio)
                        </div>
                        <div className="text-[11px] text-amber-800 mt-0.5">
                          {(configDelivery.regraPrecoMeioAMeioPadrao || 'maior_valor') === 'media'
                            ? 'Ex: sabor R$ 40 + sabor R$ 60 = R$ 50,00'
                            : 'Ex: sabor R$ 40 + sabor R$ 60 = R$ 60,00'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onSalvarConfigDelivery({
                              ...configDelivery,
                              regraPrecoMeioAMeioPadrao: 'maior_valor',
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border transition ${
                            (configDelivery.regraPrecoMeioAMeioPadrao || 'maior_valor') === 'maior_valor'
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                          }`}
                        >
                          Maior valor
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSalvarConfigDelivery({
                              ...configDelivery,
                              regraPrecoMeioAMeioPadrao: 'media',
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border transition ${
                            configDelivery.regraPrecoMeioAMeioPadrao === 'media'
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                          }`}
                        >
                          Média dos 2 sabores
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tamanhos */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase text-stone-800">🍕 TAMANHOS REGISTRADOS</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpcaoModal({
                              categoria: 'tamanho',
                              editIndex: null,
                              nome: '',
                              preco: '0',
                              multiplicador: '1.2',
                              maxSabores: '2',
                              fatias: '8',
                              detalhe: '',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer hover:bg-rose-100"
                        >
                          + Tamanho
                        </button>
                      </div>
                      <div className="space-y-2">
                        {tamanhosGlobais.map((t, idx) => (
                          <div
                            key={t.id}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-stone-900 truncate">{t.nome}</div>
                              <div className="text-[11px] text-stone-500">
                                Mult: {t.multiplicador}x • Até {t.maxSabores || 1} sabor(es)
                                {t.detalhe ? ` • ${t.detalhe}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpcaoModal({
                                    categoria: 'tamanho',
                                    editIndex: idx,
                                    nome: t.nome,
                                    preco: '0',
                                    multiplicador: String(t.multiplicador),
                                    maxSabores: String(t.maxSabores || 1),
                                    fatias: String(t.fatias || ''),
                                    detalhe: t.detalhe || '',
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
                                title="Editar tamanho"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    tamanhosFoodPadrao: tamanhosGlobais.filter((_, i) => i !== idx),
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Excluir tamanho"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bordas */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase text-stone-800">🧀 BORDAS RECHEADAS</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpcaoModal({
                              categoria: 'borda',
                              editIndex: null,
                              nome: '',
                              preco: '9',
                              multiplicador: '1',
                              maxSabores: '1',
                              detalhe: '',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer hover:bg-amber-100"
                        >
                          + Borda
                        </button>
                      </div>
                      <div className="space-y-2">
                        {bordasGlobais.map((b, idx) => (
                          <div
                            key={`${b.nome}_${idx}`}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-stone-900 truncate">{b.nome}</div>
                              <div className="text-[11px] text-stone-500">
                                {b.preco > 0 ? `+ ${formatarBRL(b.preco)}` : 'Sem custo extra'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpcaoModal({
                                    categoria: 'borda',
                                    editIndex: idx,
                                    nome: b.nome,
                                    preco: String(b.preco),
                                    multiplicador: '1',
                                    maxSabores: '1',
                                    detalhe: '',
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
                                title="Editar borda"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    bordasFoodPadrao: bordasGlobais.filter((_, i) => i !== idx),
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Excluir borda"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Tipos de Massa */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs md:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase text-stone-800">🌾 TIPOS DE MASSA</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpcaoModal({
                              categoria: 'massa',
                              editIndex: null,
                              nome: '',
                              preco: '0',
                              multiplicador: '1',
                              maxSabores: '1',
                              detalhe: '',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer hover:bg-emerald-100"
                        >
                          + Tipo de Massa
                        </button>
                      </div>
                      {massasGlobais.length === 0 ? (
                        <p className="text-xs text-stone-500 m-0 py-2">
                          Nenhum tipo de massa cadastrado. Clique em <strong>+ Tipo de Massa</strong> se desejar adicionar.
                        </p>
                      ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {massasGlobais.map((m, idx) => (
                          <div
                            key={`${m}_${idx}`}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-bold text-stone-900 truncate">{m}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpcaoModal({
                                    categoria: 'massa',
                                    editIndex: idx,
                                    nome: m,
                                    preco: '0',
                                    multiplicador: '1',
                                    maxSabores: '1',
                                    detalhe: '',
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
                                title="Editar massa"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    massasFoodPadrao: massasGlobais.filter((_, i) => i !== idx),
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Excluir massa"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      )}
                    </div>

                    {/* Adicionais */}
                    <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs md:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase text-stone-800">🥓 ADICIONAIS OPCIONAIS</span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpcaoModal({
                              categoria: 'adicional',
                              editIndex: null,
                              nome: '',
                              preco: '5',
                              multiplicador: '1',
                              maxSabores: '1',
                              detalhe: '',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer hover:bg-sky-100"
                        >
                          + Adicional
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {adicionaisGlobais.map((a, idx) => (
                          <div
                            key={`${a.nome}_${idx}`}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-stone-900 truncate">{a.nome}</div>
                              <div className="text-[11px] text-stone-500">+ {formatarBRL(a.preco)}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpcaoModal({
                                    categoria: 'adicional',
                                    editIndex: idx,
                                    nome: a.nome,
                                    preco: String(a.preco),
                                    multiplicador: '1',
                                    maxSabores: '1',
                                    detalhe: '',
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer"
                                title="Editar adicional"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    adicionaisFoodPadrao: adicionaisGlobais.filter((_, i) => i !== idx),
                                  })
                                }
                                className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Excluir adicional"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {subAbaAdmin === 'aparencia' && podeFood('gerenciar_aparencia_food') && (
                <div className="space-y-4" onChangeCapture={() => { configDraftDirtyRef.current = true; }}>
                  {/* Cabeçalho unificado Cardápio & Delivery */}
                  <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                        ⚙️ Central do Cardápio &amp; Delivery
                      </h3>
                      <p className="text-xs text-stone-500 m-0 mt-1">
                        Tudo do cardápio digital em um só lugar: aparência, taxas por bairro, horários, pagamentos, links e promoções.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={onAbrirConfigDeliveryModal}
                        className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer border border-stone-200"
                      >
                        Abrir Gestão Clássica
                      </button>
                      <button
                        type="button"
                        onClick={() => salvarTodasConfigsDeliveryFood()}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs"
                      >
                        {aparenciaSalvaOk ? '✓ Configurações Salvas!' : 'Salvar Configurações'}
                      </button>
                    </div>
                  </div>

                  {/* Abas internas do hub unificado */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {([
                      { id: 'aparencia', label: '🎨 Aparência & Capa' },
                      { id: 'taxas', label: '🛵 Taxas & Bairros' },
                      { id: 'horarios', label: '🕒 Horários & Regras' },
                      { id: 'pagamentos', label: '💳 Pagamentos & Operação' },
                      { id: 'links', label: '🔗 Links & Promoções' },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAbaConfigDeliveryFood(tab.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition shrink-0 ${
                          abaConfigDeliveryFood === tab.id
                            ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* ABA 1: APARÊNCIA & CAPA */}
                  {abaConfigDeliveryFood === 'aparencia' && (
                    <div className="space-y-4">
                      {/* Prévias ao vivo lado a lado: Topo da Loja + Banner de Promoções */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
                          <div
                            className="relative h-24 w-full overflow-hidden"
                            style={{ backgroundColor: corCapaPreview }}
                          >
                            {tipoCapaDraft === 'imagem' && capaCardapioDraft.trim() && (
                              <>
                                <img
                                  src={capaCardapioDraft}
                                  alt="Capa"
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
                              </>
                            )}
                            {aparenciaSalvaOk && (
                              <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow">
                                ✓ Salvo no cardápio
                              </span>
                            )}
                          </div>
                          <div className="bg-white rounded-t-3xl -mt-6 pt-2 pb-4 px-4 text-center relative">
                            <div className="flex justify-center -mt-12 mb-2">
                              <div
                                className="w-20 h-20 rounded-full border-4 border-white shadow-md overflow-hidden flex items-center justify-center"
                                style={{ backgroundColor: corCapaPreview }}
                              >
                                {logoCardapioDraft ? (
                                  <img
                                    src={logoCardapioDraft}
                                    alt="Logo"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-2xl text-white font-black">🍔</span>
                                )}
                              </div>
                            </div>
                            <div className="text-sm font-black uppercase text-stone-900">
                              {loja?.marca || loja?.nome || 'Minha Loja'}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              Prévia do Topo da Loja ({tipoCapaDraft === 'imagem' && capaCardapioDraft.trim() ? 'Foto / Imagem' : 'Cor Sólida'})
                            </div>
                          </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs flex flex-col justify-center gap-2">
                          <div className="text-[10px] font-black uppercase text-stone-500">
                            Prévia do Banner de Promoções (Individual)
                          </div>
                          <div
                            className="rounded-2xl p-4 text-white flex items-center justify-between gap-3 min-h-[112px]"
                            style={{
                              background: `linear-gradient(125deg, #14141A 0%, #1D1A21 56%, ${corBannerPreview} 165%)`,
                              border: `1px solid ${corBannerPreview}55`,
                            }}
                          >
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full bg-white/15 text-[9px] font-black uppercase">
                                  Oferta do Dia
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black uppercase">
                                  -15% OFF
                                </span>
                              </div>
                              <div className="text-base font-black leading-tight truncate">
                                Combo da Loja
                              </div>
                              <div className="text-sm font-mono font-black">
                                R$ 22,61
                              </div>
                            </div>
                            <span
                              className="px-3.5 py-2 rounded-xl text-white text-[11px] font-black shrink-0"
                              style={{ backgroundColor: corBannerPreview }}
                            >
                              Pedir agora ›
                            </span>
                          </div>
                        </div>
                      </div>

                      {erroUploadAparencia && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center justify-between gap-2">
                          <span>{erroUploadAparencia}</span>
                          <button
                            type="button"
                            onClick={() => setErroUploadAparencia(null)}
                            className="text-rose-500 hover:text-rose-800 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                          <div className="text-xs font-black uppercase text-stone-800">
                            1. Foto do Símbolo (Logo Circular)
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={logoCardapioDraft.startsWith('data:') ? '' : logoCardapioDraft}
                              onChange={(e) => setLogoCardapioDraft(e.target.value)}
                              placeholder={
                                logoCardapioDraft.startsWith('data:')
                                  ? 'Imagem anexada do aparelho'
                                  : 'Cole a URL da logo (https://...)'
                              }
                              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setErroUploadAparencia(null);
                                salvarTodasConfigsDeliveryFood({
                                  logoCardapioUrl: logoCardapioDraft.trim(),
                                });
                              }}
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0"
                            >
                              Aplicar
                            </button>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <label className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer">
                              📷 Escolher Foto da Logo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setErroUploadAparencia(null);
                                  try {
                                    const comp = await comprimirImagemParaArmazenamento(file, 400, 0.8);
                                    setLogoCardapioDraft(comp);
                                    salvarTodasConfigsDeliveryFood({ logoCardapioUrl: comp });
                                  } catch (err: any) {
                                    setErroUploadAparencia(
                                      err?.message || 'Não foi possível carregar a foto da logo.'
                                    );
                                  }
                                }}
                              />
                            </label>
                            {logoCardapioDraft && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLogoCardapioDraft('');
                                  salvarTodasConfigsDeliveryFood({ logoCardapioUrl: '' });
                                }}
                                className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                              >
                                Remover
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="text-xs font-black uppercase text-stone-800">
                              2. Capa do Topo da Loja (Atrás do Logo)
                            </div>
                          </div>

                          {/* Seletor claro: Cor Sólida vs Foto / Imagem */}
                          <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl">
                            <button
                              type="button"
                              onClick={() => {
                                setTipoCapaDraft('cor');
                                setErroUploadAparencia(null);
                                salvarTodasConfigsDeliveryFood({
                                  tipoCapaCardapio: 'cor',
                                  corCapaCardapio: corCapaPreview,
                                });
                              }}
                              className={`py-2 px-2.5 rounded-lg text-xs font-black cursor-pointer transition ${
                                tipoCapaDraft === 'cor'
                                  ? 'bg-stone-900 text-white shadow-xs'
                                  : 'text-stone-700 hover:bg-stone-200/70'
                              }`}
                            >
                              🎨 Cor Sólida
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTipoCapaDraft('imagem');
                                setErroUploadAparencia(null);
                                if (capaCardapioDraft.trim()) {
                                  salvarTodasConfigsDeliveryFood({
                                    tipoCapaCardapio: 'imagem',
                                    capaCardapioUrl: capaCardapioDraft.trim(),
                                  });
                                }
                              }}
                              className={`py-2 px-2.5 rounded-lg text-xs font-black cursor-pointer transition ${
                                tipoCapaDraft === 'imagem'
                                  ? 'bg-stone-900 text-white shadow-xs'
                                  : 'text-stone-700 hover:bg-stone-200/70'
                              }`}
                            >
                              🖼️ Foto / Imagem
                            </button>
                          </div>

                          {tipoCapaDraft === 'cor' ? (
                            <div className="space-y-2.5 pt-1">
                              <div className="text-[11px] font-bold text-stone-600">
                                Escolha a cor de fundo do topo (salva na hora):
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {[
                                  '#D9231B',
                                  '#B91C1C',
                                  '#E11D48',
                                  '#EC4899',
                                  '#EA580C',
                                  '#F97316',
                                  '#D97706',
                                  '#EAB308',
                                  '#16A34A',
                                  '#15803D',
                                  '#0D9488',
                                  '#0284C7',
                                  '#2563EB',
                                  '#4F46E5',
                                  '#7C3AED',
                                  '#581C87',
                                  '#78350F',
                                  '#18181B',
                                ].map((cor) => (
                                  <button
                                    key={cor}
                                    type="button"
                                    onClick={() => aplicarCorCapaImediata(cor, true)}
                                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                                      String(corCapaDraft || '').toUpperCase() === cor.toUpperCase()
                                        ? 'border-stone-950 ring-2 ring-amber-400 scale-110'
                                        : 'border-white shadow hover:scale-105'
                                    }`}
                                    style={{ backgroundColor: cor }}
                                    title={cor}
                                    aria-label={`Selecionar cor do topo ${cor}`}
                                  />
                                ))}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-300 cursor-pointer text-[11px] font-bold text-stone-800 transition">
                                  <input
                                    type="color"
                                    value={
                                      /^#[0-9a-fA-F]{6}$/.test(String(corCapaDraft || ''))
                                        ? corCapaDraft
                                        : '#D9231B'
                                    }
                                    onChange={(e) => aplicarCorCapaImediata(e.target.value.toUpperCase(), false)}
                                    onBlur={(e) => aplicarCorCapaImediata(e.target.value.toUpperCase(), true)}
                                    className="w-6 h-6 rounded-md border border-stone-300 cursor-pointer p-0 bg-transparent"
                                    title="Abrir paleta livre de cores do topo"
                                  />
                                  <span>🎨 Paleta Livre (Cor do Topo)</span>
                                </label>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200">
                                  <span
                                    className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                                    style={{ backgroundColor: corCapaPreview }}
                                  />
                                  <input
                                    type="text"
                                    maxLength={7}
                                    value={corCapaDraft || '#D9231B'}
                                    onChange={(e) => {
                                      const v = e.target.value.trim().toUpperCase();
                                      const normalizado = v.startsWith('#')
                                        ? v
                                        : `#${v.replace(/[^0-9A-F]/g, '').slice(0, 6)}`;
                                      setCorCapaDraft(normalizado);
                                      if (/^#[0-9A-F]{6}$/.test(normalizado)) {
                                        aplicarCorCapaImediata(normalizado, false);
                                      }
                                    }}
                                    placeholder="#D9231B"
                                    className="w-[74px] text-[11px] font-mono font-bold text-stone-800 focus:outline-hidden uppercase"
                                    aria-label="Código HEX da cor do topo"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2.5 pt-1">
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={capaCardapioDraft.startsWith('data:') ? '' : capaCardapioDraft}
                                  onChange={(e) => setCapaCardapioDraft(e.target.value)}
                                  placeholder={
                                    capaCardapioDraft.startsWith('data:')
                                      ? 'Foto / imagem anexada do aparelho'
                                      : 'Cole a URL da imagem de capa (https://...)'
                                  }
                                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-900"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setErroUploadAparencia(null);
                                    const url = capaCardapioDraft.trim();
                                    if (!url) {
                                      setErroUploadAparencia('Cole uma URL de imagem ou escolha uma foto do aparelho.');
                                      return;
                                    }
                                    setTipoCapaDraft('imagem');
                                    salvarTodasConfigsDeliveryFood({
                                      capaCardapioUrl: url,
                                      tipoCapaCardapio: 'imagem',
                                    });
                                  }}
                                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0"
                                >
                                  Aplicar URL
                                </button>
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <label className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer">
                                  🖼️ Escolher Foto / Imagem
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!file) return;
                                      setErroUploadAparencia(null);
                                      try {
                                        const comp = await comprimirImagemParaArmazenamento(file, 900, 0.75);
                                        setCapaCardapioDraft(comp);
                                        setTipoCapaDraft('imagem');
                                        salvarTodasConfigsDeliveryFood({
                                          capaCardapioUrl: comp,
                                          tipoCapaCardapio: 'imagem',
                                        });
                                      } catch (err: any) {
                                        setErroUploadAparencia(
                                          err?.message || 'Não foi possível carregar a imagem de capa.'
                                        );
                                      }
                                    }}
                                  />
                                </label>
                                {capaCardapioDraft && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCapaCardapioDraft('');
                                      setTipoCapaDraft('cor');
                                      salvarTodasConfigsDeliveryFood({
                                        capaCardapioUrl: '',
                                        tipoCapaCardapio: 'cor',
                                      });
                                    }}
                                    className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                                  >
                                    Remover Foto
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 3. Cor do Banner de Promoções (Individual) */}
                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2.5 shadow-2xs">
                        <div>
                          <div className="text-xs font-black uppercase text-stone-800">
                            3. Cor do Banner de Promoções (Individual)
                          </div>
                          <p className="text-[11px] text-stone-500 m-0 mt-0.5">
                            Muda apenas a cor e o botão &quot;Pedir agora&quot; do banner de ofertas, sem alterar a capa do topo.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {[
                            '#D9231B',
                            '#B91C1C',
                            '#E11D48',
                            '#EC4899',
                            '#EA580C',
                            '#F97316',
                            '#D97706',
                            '#EAB308',
                            '#16A34A',
                            '#15803D',
                            '#0D9488',
                            '#0284C7',
                            '#2563EB',
                            '#4F46E5',
                            '#7C3AED',
                            '#581C87',
                            '#78350F',
                            '#18181B',
                          ].map((cor) => (
                            <button
                              key={`banner_${cor}`}
                              type="button"
                              onClick={() => aplicarCorBannerImediata(cor, true)}
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                                String(corBannerPromoDraft || '').toUpperCase() === cor.toUpperCase()
                                  ? 'border-stone-950 ring-2 ring-amber-400 scale-110'
                                  : 'border-white shadow hover:scale-105'
                              }`}
                              style={{ backgroundColor: cor }}
                              title={cor}
                              aria-label={`Selecionar cor do banner ${cor}`}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-300 cursor-pointer text-[11px] font-bold text-stone-800 transition">
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(String(corBannerPromoDraft || ''))
                                  ? corBannerPromoDraft
                                  : '#D9231B'
                              }
                              onChange={(e) => aplicarCorBannerImediata(e.target.value.toUpperCase(), false)}
                              onBlur={(e) => aplicarCorBannerImediata(e.target.value.toUpperCase(), true)}
                              className="w-6 h-6 rounded-md border border-stone-300 cursor-pointer p-0 bg-transparent"
                              title="Abrir paleta livre de cores do banner"
                            />
                            <span>🎨 Paleta Livre (Cor do Banner)</span>
                          </label>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200">
                            <span
                              className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                              style={{ backgroundColor: corBannerPreview }}
                            />
                            <input
                              type="text"
                              maxLength={7}
                              value={corBannerPromoDraft || '#D9231B'}
                              onChange={(e) => {
                                const v = e.target.value.trim().toUpperCase();
                                const normalizado = v.startsWith('#')
                                  ? v
                                  : `#${v.replace(/[^0-9A-F]/g, '').slice(0, 6)}`;
                                setCorBannerPromoDraft(normalizado);
                                if (/^#[0-9A-F]{6}$/.test(normalizado)) {
                                  aplicarCorBannerImediata(normalizado, false);
                                }
                              }}
                              placeholder="#D9231B"
                              className="w-[74px] text-[11px] font-mono font-bold text-stone-800 focus:outline-hidden uppercase"
                              aria-label="Código HEX da cor do banner"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 shadow-2xs">
                        <label className="text-xs font-black uppercase text-stone-800 block">
                          4. Mensagem de Boas-Vindas / Aviso da Loja (Opcional)
                        </label>
                        <textarea
                          value={mensagemBoasVindasDraft}
                          onChange={(e) => setMensagemBoasVindasDraft(e.target.value)}
                          rows={2}
                          placeholder="Ex: Entregas em até 45 min • Peça pelo cardápio sem taxa de app!"
                          className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:border-amber-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* ABA 2: TAXAS & BAIRROS */}
                  {abaConfigDeliveryFood === 'taxas' && (
                    <div className="space-y-4">
                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
                          <div>
                            <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                              Status do Delivery Online
                            </h4>
                            <p className="text-[11px] text-stone-500 m-0 mt-0.5">
                              Ative ou pause o recebimento de pedidos no cardápio digital.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDeliveryAtivoDraft((v) => !v)}
                            className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer border transition ${
                              deliveryAtivoDraft
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-rose-50 text-rose-700 border-rose-300'
                            }`}
                          >
                            {deliveryAtivoDraft ? '● Delivery Ativo' : '● Delivery Pausado'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Taxa Fixa (R$)</label>
                            <input
                              type="number"
                              min={0}
                              step="0.50"
                              value={taxaFixaDraft}
                              onChange={(e) => setTaxaFixaDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Pedido Mínimo (R$)</label>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={valorMinimoDraft}
                              onChange={(e) => setValorMinimoDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Tempo Mín (min)</label>
                            <input
                              type="number"
                              min={1}
                              value={tempoMinDraft}
                              onChange={(e) => setTempoMinDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Tempo Máx (min)</label>
                            <input
                              type="number"
                              min={1}
                              value={tempoMaxDraft}
                              onChange={(e) => setTempoMaxDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Raio Máx (km)</label>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={raioKmDraft}
                              onChange={(e) => setRaioKmDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                              Taxas por Bairro / Região ({taxasBairroDraft.length})
                            </h4>
                            <p className="text-[11px] text-stone-500 m-0 mt-0.5">
                              O cliente escolhe o bairro no checkout (em branco na 1ª visita para evitar erro).
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-stone-50 border border-stone-200">
                          <input
                            type="text"
                            value={novoBairroNome}
                            onChange={(e) => setNovoBairroNome(e.target.value)}
                            placeholder="Nome do bairro (ex: Centro)"
                            className="sm:col-span-5 px-3 py-2 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-900"
                          />
                          <input
                            type="number"
                            min={0}
                            step="0.50"
                            value={novoBairroTaxa}
                            onChange={(e) => setNovoBairroTaxa(e.target.value)}
                            placeholder="Taxa R$"
                            className="sm:col-span-2 px-3 py-2 rounded-lg bg-white border border-stone-200 text-xs font-mono font-bold text-stone-900"
                          />
                          <input
                            type="text"
                            value={novoBairroTempo}
                            onChange={(e) => setNovoBairroTempo(e.target.value)}
                            placeholder="Tempo (ex: 30 min)"
                            className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-stone-200 text-xs text-stone-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nomeLimpo = novoBairroNome.trim();
                              if (!nomeLimpo) return;
                              const taxaNum = Number(String(novoBairroTaxa || taxaFixaDraft || '0').replace(',', '.'));
                              const novo: TaxaBairro = {
                                id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                nome: nomeLimpo,
                                bairro: nomeLimpo,
                                taxa: Number.isFinite(taxaNum) && taxaNum >= 0 ? Number(taxaNum.toFixed(2)) : 0,
                                valor: Number.isFinite(taxaNum) && taxaNum >= 0 ? Number(taxaNum.toFixed(2)) : 0,
                                tempoEstimado: novoBairroTempo.trim() || undefined,
                                ativo: true,
                              };
                              setTaxasBairroDraft((prev) => [...prev, novo]);
                              setNovoBairroNome('');
                              setNovoBairroTaxa('');
                              setNovoBairroTempo('');
                            }}
                            className="sm:col-span-2 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-black cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Adicionar</span>
                          </button>
                        </div>

                        {taxasBairroDraft.length === 0 ? (
                          <p className="text-xs text-stone-500 m-0 py-3 text-center">
                            Nenhum bairro cadastrado. Enquanto vazio, será aplicada a Taxa Fixa.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {taxasBairroDraft.map((reg) => (
                              <div
                                key={reg.id}
                                className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs"
                              >
                                <input
                                  type="text"
                                  value={reg.nome || reg.bairro || ''}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setTaxasBairroDraft((prev) =>
                                      prev.map((r) => (r.id === reg.id ? { ...r, nome: v, bairro: v } : r))
                                    );
                                  }}
                                  className="w-full sm:flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 font-semibold text-stone-900"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  step="0.50"
                                  value={reg.taxa ?? reg.valor ?? 0}
                                  onChange={(e) => {
                                    const v = Math.max(0, Number(e.target.value) || 0);
                                    setTaxasBairroDraft((prev) =>
                                      prev.map((r) => (r.id === reg.id ? { ...r, taxa: v, valor: v } : r))
                                    );
                                  }}
                                  className="flex-1 sm:flex-none sm:w-24 px-2 py-1.5 rounded-lg bg-white border border-stone-200 font-mono font-bold text-stone-900 text-right"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTaxasBairroDraft((prev) => prev.filter((r) => r.id !== reg.id))
                                  }
                                  className="p-2 sm:p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                                  title="Excluir bairro"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* FAIXAS DE TAXA POR RAIO (KM) */}
                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-2xs">
                        <div>
                          <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                            Taxa Automática por Raio (GPS em km)
                          </h4>
                          <p className="text-[11px] text-stone-500 m-0 mt-0.5">
                            Se o cliente compartilhar o pino GPS e a loja tiver localização configurada, o frete é calculado pela distância.
                          </p>
                        </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                        <input
                          type="text"
                          value={faixaAteKmInput}
                          onChange={(e) => setFaixaAteKmInput(e.target.value)}
                          placeholder="Até km (ex: 3)"
                          className="px-3 py-2 rounded-xl border border-stone-300 font-mono"
                        />
                        <input
                          type="text"
                          value={faixaTaxaInput}
                          onChange={(e) => setFaixaTaxaInput(e.target.value)}
                          placeholder="Taxa R$ (ex: 6,00)"
                          className="px-3 py-2 rounded-xl border border-stone-300 font-mono"
                        />
                        <input
                          type="text"
                          value={faixaTempoInput}
                          onChange={(e) => setFaixaTempoInput(e.target.value)}
                          placeholder="Tempo (ex: 25-35 min)"
                          className="px-3 py-2 rounded-xl border border-stone-300"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const ateKm = Number(String(faixaAteKmInput).replace(',', '.'));
                            const taxa = Number(String(faixaTaxaInput).replace(',', '.'));
                            if (!Number.isFinite(ateKm) || ateKm <= 0 || !Number.isFinite(taxa) || taxa < 0) return;
                            const nova: FaixaTaxaKmDelivery = {
                              id: `km_${Date.now()}`,
                              ateKm,
                              taxa,
                              tempoEstimado: faixaTempoInput.trim() || undefined,
                            };
                            const lista = [...(configDelivery.faixasTaxaKm || []), nova].sort(
                              (a, b) => a.ateKm - b.ateKm
                            );
                            onSalvarConfigDelivery({ ...configDelivery, faixasTaxaKm: lista });
                            setFaixaAteKmInput('');
                            setFaixaTaxaInput('');
                            setFaixaTempoInput('');
                          }}
                          className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-black cursor-pointer"
                        >
                          + Adicionar Faixa
                        </button>
                      </div>
                      {(configDelivery.faixasTaxaKm || []).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {(configDelivery.faixasTaxaKm || []).map((f) => (
                            <div
                              key={f.id}
                              className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center gap-2 text-xs"
                            >
                              <span className="font-bold text-stone-900">
                                Até {f.ateKm} km: {formatarBRL(f.taxa)}
                              </span>
                              {f.tempoEstimado && (
                                <span className="text-[10px] text-stone-500">({f.tempoEstimado})</span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    faixasTaxaKm: (configDelivery.faixasTaxaKm || []).filter(
                                      (x) => x.id !== f.id
                                    ),
                                  })
                                }
                                className="text-rose-600 hover:text-rose-800 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      </div>
                    </div>
                  )}

                  {/* ABA 3: HORÁRIOS & LOCALIZAÇÃO */}
                  {abaConfigDeliveryFood === 'horarios' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-4">
                        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                          <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                            Horário de Funcionamento
                          </h4>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-stone-700 mb-1">Abertura</label>
                              <input
                                type="time"
                                value={horarioAberturaDraft}
                                onChange={(e) => setHorarioAberturaDraft(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-stone-700 mb-1">Fechamento</label>
                              <input
                                type="time"
                                value={horarioFechamentoDraft}
                                onChange={(e) => setHorarioFechamentoDraft(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">
                              Dias de Funcionamento
                            </label>
                            <input
                              type="text"
                              value={diasFuncionamentoDraft}
                              onChange={(e) => setDiasFuncionamentoDraft(e.target.value)}
                              placeholder="Ex: Todos os dias • Seg a Dom"
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
                            <button
                              type="button"
                              onClick={() =>
                                salvarTodasConfigsDeliveryFood({
                                  ativo: true,
                                  aberturaForcadaAte: Date.now() + 2 * 3600000,
                                })
                              }
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Abrir Agora (2h)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                salvarTodasConfigsDeliveryFood({
                                  aberturaForcadaAte: 0,
                                })
                              }
                              className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer border border-stone-200"
                            >
                              Voltar ao Automático
                            </button>
                          </div>

                          {/* Grade individual Dom-Sáb */}
                          {(() => {
                            const temGradeSemanal = Boolean(
                              configDelivery.horariosPorDia &&
                                Object.keys(configDelivery.horariosPorDia).length > 0
                            );
                            return (
                          <div className="pt-3 border-t border-stone-100 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black uppercase text-stone-900">
                                Horários por Dia da Semana
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    horariosPorDia: temGradeSemanal
                                      ? {}
                                      : criarHorariosPorDiaPadrao(horarioAberturaDraft, horarioFechamentoDraft),
                                  })
                                }
                                className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                              >
                                {temGradeSemanal ? 'Voltar p/ horário único' : 'Ativar grade Dom–Sáb'}
                              </button>
                            </div>
                            {temGradeSemanal && (
                              <div className="space-y-1.5">
                                {DIAS_SEMANA_CURTO.map((diaNome, diaIdx) => {
                                  const atual: HorarioDiaSemanaDelivery = configDelivery.horariosPorDia?.[diaIdx] || {
                                    aberto: true,
                                    abertura: horarioAberturaDraft || '08:00',
                                    fechamento: horarioFechamentoDraft || '23:59',
                                  };
                                  const atualizarDia = (patch: Partial<HorarioDiaSemanaDelivery>) => {
                                    onSalvarConfigDelivery({
                                      ...configDelivery,
                                      horariosPorDia: {
                                        ...configDelivery.horariosPorDia,
                                        [diaIdx]: { ...atual, ...patch },
                                      },
                                    });
                                  };
                                  return (
                                    <div key={diaNome} className="flex flex-wrap items-center gap-1.5 text-[11px] bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200">
                                      <label className="w-16 flex items-center gap-1 font-bold text-stone-800 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={atual.aberto !== false}
                                          onChange={(e) => atualizarDia({ aberto: e.target.checked })}
                                          className="accent-emerald-600"
                                        />
                                        <span>{diaNome}</span>
                                      </label>
                                      {atual.aberto !== false ? (
                                        <>
                                          <input
                                            type="time"
                                            value={atual.abertura || '08:00'}
                                            onChange={(e) => atualizarDia({ abertura: e.target.value })}
                                            className="px-1.5 py-0.5 rounded border border-stone-200 bg-white font-mono"
                                          />
                                          <span className="text-stone-400">às</span>
                                          <input
                                            type="time"
                                            value={atual.fechamento || '23:59'}
                                            onChange={(e) => atualizarDia({ fechamento: e.target.value })}
                                            className="px-1.5 py-0.5 rounded border border-stone-200 bg-white font-mono"
                                          />
                                        </>
                                      ) : (
                                        <span className="text-rose-600 font-bold">Fechado</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                            );
                          })()}

                          {/* SLA de Aceite + Consumo no Local + Agendamento */}
                          <div className="pt-3 border-t border-stone-100 space-y-2.5 text-xs">
                            <h5 className="text-[11px] font-black uppercase text-stone-900 m-0">
                              Regras Operacionais do Cardápio
                            </h5>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">
                                  Alerta sem aceite (min)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={60}
                                  value={configDelivery.tempoAlertaSemAceiteMinutos ?? 10}
                                  onChange={(e) =>
                                    onSalvarConfigDelivery({
                                      ...configDelivery,
                                      tempoAlertaSemAceiteMinutos: Math.max(1, Number(e.target.value) || 10),
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 font-mono font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-600 mb-0.5">
                                  Auto-cancelar (min, 0=off)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={120}
                                  value={configDelivery.cancelarAutoSemAceiteMinutos ?? 0}
                                  onChange={(e) =>
                                    onSalvarConfigDelivery({
                                      ...configDelivery,
                                      cancelarAutoSemAceiteMinutos: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 font-mono font-bold"
                                />
                              </div>
                            </div>
                            <label className="flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(configDelivery.permitirConsumoLocalCardapio)}
                                onChange={(e) =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    permitirConsumoLocalCardapio: e.target.checked,
                                  })
                                }
                                className="accent-red-700"
                              />
                              <span>Permitir opção &quot;Consumo no Local / Mesa&quot; no cardápio</span>
                            </label>
                            <label className="flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(configDelivery.permitirAgendamentoPedido)}
                                onChange={(e) =>
                                  onSalvarConfigDelivery({
                                    ...configDelivery,
                                    permitirAgendamentoPedido: e.target.checked,
                                  })
                                }
                                className="accent-red-700"
                              />
                              <span>Permitir agendamento de pedidos (data e horário futuros)</span>
                            </label>
                          </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                          <div>
                            <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                              Sobre a Loja &amp; Instagram
                            </h4>
                            <p className="text-[11px] text-stone-500 m-0 mt-0.5">
                              Essas informações aparecem no botão &quot;Mais informações&quot; do cardápio do cliente.
                            </p>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">
                              Instagram da Loja
                            </label>
                            <input
                              type="text"
                              value={instagramLojaDraft}
                              onChange={(e) => setInstagramLojaDraft(e.target.value)}
                              placeholder="@nomedaloja"
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">
                              Sobre a Loja
                            </label>
                            <textarea
                              rows={3}
                              value={descricaoSobreLojaDraft}
                              onChange={(e) => setDescricaoSobreLojaDraft(e.target.value)}
                              placeholder="Ex: Hambúrgueres artesanais, pizzas no forno a lenha e açaí cremoso."
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:border-amber-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                        <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                          Endereço &amp; Localização no Mapa
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Rua / Avenida</label>
                            <input
                              type="text"
                              value={enderecoLojaDraft.rua}
                              onChange={(e) => setEnderecoLojaDraft((p) => ({ ...p, rua: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Nº</label>
                            <input
                              type="text"
                              value={enderecoLojaDraft.numero}
                              onChange={(e) => setEnderecoLojaDraft((p) => ({ ...p, numero: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Bairro</label>
                            <input
                              type="text"
                              value={enderecoLojaDraft.bairro}
                              onChange={(e) => setEnderecoLojaDraft((p) => ({ ...p, bairro: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Cidade</label>
                            <input
                              type="text"
                              value={enderecoLojaDraft.cidade}
                              onChange={(e) => setEnderecoLojaDraft((p) => ({ ...p, cidade: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">CEP</label>
                            <input
                              type="text"
                              value={enderecoLojaDraft.cep}
                              onChange={(e) => setEnderecoLojaDraft((p) => ({ ...p, cep: e.target.value }))}
                              placeholder="00000-000"
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                            />
                          </div>
                        </div>

                        {/* Bloco Localização no Mapa */}
                        <div className="pt-3 border-t border-stone-100 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-black uppercase text-stone-800 inline-flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-red-600" />
                              <span>Localização no Mapa</span>
                            </span>
                            {typeof enderecoLojaDraft.latitude === 'number' &&
                              typeof enderecoLojaDraft.longitude === 'number' && (
                                <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  {enderecoLojaDraft.latitude.toFixed(5)}, {enderecoLojaDraft.longitude.toFixed(5)}
                                </span>
                              )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={buscandoGpsLoja}
                              onClick={() => {
                                setErroMapaLoja(null);
                                if (!navigator.geolocation) {
                                  setErroMapaLoja('Geolocalização não suportada neste dispositivo.');
                                  return;
                                }
                                setBuscandoGpsLoja(true);
                                navigator.geolocation.getCurrentPosition(
                                  (pos) => {
                                    setBuscandoGpsLoja(false);
                                    setEnderecoLojaDraft((p) => ({
                                      ...p,
                                      latitude: Number(pos.coords.latitude.toFixed(6)),
                                      longitude: Number(pos.coords.longitude.toFixed(6)),
                                    }));
                                    setZoomMapaLoja(17);
                                    setMapaSeletorLojaAberto(true);
                                  },
                                  () => {
                                    setBuscandoGpsLoja(false);
                                    setErroMapaLoja('Não foi possível obter o GPS. Permita o acesso à localização ou cole o link do Google Maps.');
                                  },
                                  { enableHighAccuracy: true, timeout: 12000 }
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>{buscandoGpsLoja ? 'Obtendo GPS...' : 'Usar Meu GPS Atual'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={buscandoEnderecoMapa}
                              onClick={async () => {
                                setErroMapaLoja(null);
                                const partes = [
                                  enderecoLojaDraft.rua.trim(),
                                  enderecoLojaDraft.numero.trim(),
                                  enderecoLojaDraft.bairro.trim(),
                                  enderecoLojaDraft.cidade.trim(),
                                  'Brasil',
                                ].filter(Boolean);
                                if (partes.length < 2) {
                                  setErroMapaLoja('Preencha ao menos a Rua e a Cidade para localizar no mapa.');
                                  return;
                                }
                                setBuscandoEnderecoMapa(true);
                                try {
                                  const resp = await fetch(
                                    `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(partes.join(', '))}`
                                  );
                                  const dados = await resp.json();
                                  if (Array.isArray(dados) && dados[0]?.lat && dados[0]?.lon) {
                                    setEnderecoLojaDraft((p) => ({
                                      ...p,
                                      latitude: Number(Number(dados[0].lat).toFixed(6)),
                                      longitude: Number(Number(dados[0].lon).toFixed(6)),
                                    }));
                                    setZoomMapaLoja(16);
                                    setMapaSeletorLojaAberto(true);
                                  } else {
                                    setErroMapaLoja('Endereço não encontrado automaticamente. Abra o mapa ou cole o link do Google Maps.');
                                  }
                                } catch {
                                  setErroMapaLoja('Erro ao consultar endereço no mapa. Tente colar o link do Google Maps.');
                                } finally {
                                  setBuscandoEnderecoMapa(false);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                            >
                              <Search className="w-3.5 h-3.5" />
                              <span>{buscandoEnderecoMapa ? 'Buscando...' : 'Localizar Endereço no Mapa'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setErroMapaLoja(null);
                                const temCoords =
                                  typeof enderecoLojaDraft.latitude === 'number' &&
                                  typeof enderecoLojaDraft.longitude === 'number';
                                if (!mapaSeletorLojaAberto && !temCoords) {
                                  setZoomMapaLoja(4);
                                }
                                setMapaSeletorLojaAberto((v) => !v);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <MapPin className="w-3.5 h-3.5 text-amber-400" />
                              <span>{mapaSeletorLojaAberto ? 'Fechar Mapa' : 'Abrir Mapa / Ajustar Pino'}</span>
                            </button>
                          </div>

                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={linkMapaLojaInput}
                              onChange={(e) => setLinkMapaLojaInput(e.target.value)}
                              placeholder="Colar link do Google Maps ou coordenadas (lat, lng)"
                              className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setErroMapaLoja(null);
                                const texto = linkMapaLojaInput.trim();
                                const match =
                                  texto.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
                                  texto.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/) ||
                                  texto.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
                                if (!match) {
                                  setErroMapaLoja('Cole um link do Google Maps com coordenadas ou no formato -15.79, -47.88.');
                                  return;
                                }
                                const lat = Number(match[1]);
                                const lng = Number(match[2]);
                                if (
                                  !Number.isFinite(lat) ||
                                  !Number.isFinite(lng) ||
                                  lat < -90 ||
                                  lat > 90 ||
                                  lng < -180 ||
                                  lng > 180
                                ) {
                                  setErroMapaLoja('Coordenadas inválidas.');
                                  return;
                                }
                                setEnderecoLojaDraft((p) => ({
                                  ...p,
                                  latitude: Number(lat.toFixed(6)),
                                  longitude: Number(lng.toFixed(6)),
                                }));
                                setZoomMapaLoja(17);
                                setMapaSeletorLojaAberto(true);
                                setLinkMapaLojaInput('');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              Aplicar
                            </button>
                          </div>

                          {erroMapaLoja && (
                            <p className="text-[11px] text-red-600 font-semibold m-0">{erroMapaLoja}</p>
                          )}

                          {(mapaSeletorLojaAberto ||
                            (typeof enderecoLojaDraft.latitude === 'number' &&
                              typeof enderecoLojaDraft.longitude === 'number')) && (
                            <div className="space-y-1.5">
                              <div className="rounded-xl overflow-hidden border border-stone-300 bg-stone-100">
                                <MapaPinVisual
                                  interativo
                                  latitude={
                                    typeof enderecoLojaDraft.latitude === 'number'
                                      ? enderecoLojaDraft.latitude
                                      : -15.793889
                                  }
                                  longitude={
                                    typeof enderecoLojaDraft.longitude === 'number'
                                      ? enderecoLojaDraft.longitude
                                      : -47.882778
                                  }
                                  zoom={zoomMapaLoja}
                                  onAlterarZoom={setZoomMapaLoja}
                                  onSelecionarPosicao={(lat, lng) => {
                                    setEnderecoLojaDraft((p) => ({
                                      ...p,
                                      latitude: lat,
                                      longitude: lng,
                                    }));
                                    if (zoomMapaLoja < 10) setZoomMapaLoja(12);
                                  }}
                                  alturaClass="h-56"
                                />
                              </div>

                              {typeof enderecoLojaDraft.latitude === 'number' &&
                                typeof enderecoLojaDraft.longitude === 'number' && (
                                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${enderecoLojaDraft.latitude},${enderecoLojaDraft.longitude}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="font-bold text-sky-700 hover:underline inline-flex items-center gap-1"
                                    >
                                      <span>Testar no Google Maps</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEnderecoLojaDraft((p) => ({
                                          ...p,
                                          latitude: null,
                                          longitude: null,
                                        }))
                                      }
                                      className="font-bold text-rose-600 hover:underline cursor-pointer"
                                    >
                                      Remover Pino
                                    </button>
                                  </div>
                                )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ABA 4: PAGAMENTOS & OPERAÇÃO */}
                  {abaConfigDeliveryFood === 'pagamentos' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                        <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                          PIX, Contato &amp; Formas Aceitas
                        </h4>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">Chave PIX da Loja</label>
                          <input
                            type="text"
                            value={chavePixDraft}
                            onChange={(e) => setChavePixDraft(e.target.value)}
                            placeholder="CPF, CNPJ, E-mail, Telefone ou Chave Aleatória"
                            className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">WhatsApp de Contato da Loja</label>
                          <input
                            type="tel"
                            value={telefoneContatoDraft}
                            onChange={(e) => setTelefoneContatoDraft(mascaraTelefone(e.target.value))}
                            placeholder="(DD) 99999-9999"
                            className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono text-stone-900"
                          />
                        </div>
                        <div className="space-y-1.5 pt-2 border-t border-stone-100 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-800">
                            <input type="checkbox" checked={aceitaPixDraft} onChange={(e) => setAceitaPixDraft(e.target.checked)} />
                            <span>Aceitar PIX</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-800">
                            <input type="checkbox" checked={aceitaDinheiroDraft} onChange={(e) => setAceitaDinheiroDraft(e.target.checked)} />
                            <span>Aceitar Dinheiro</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-800">
                            <input type="checkbox" checked={aceitaCartaoDraft} onChange={(e) => setAceitaCartaoDraft(e.target.checked)} />
                            <span>Aceitar Cartão (Débito/Crédito na entrega)</span>
                          </label>
                        </div>
                        {onAbrirCentralPagamentos && (
                          <button
                            type="button"
                            onClick={onAbrirCentralPagamentos}
                            className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                          >
                            Configurar PIX Online / Maquininha
                          </button>
                        )}
                      </div>

                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                        <h4 className="text-xs font-black uppercase text-stone-900 m-0">
                          Operação, Alertas &amp; Impressão
                        </h4>
                        <div className="space-y-2 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-800">
                            <input type="checkbox" checked={aceitarAutoDraft} onChange={(e) => setAceitarAutoDraft(e.target.checked)} />
                            <span>Aceitar novos pedidos automaticamente</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-800">
                            <input type="checkbox" checked={imprimirAutoDraft} onChange={(e) => setImprimirAutoDraft(e.target.checked)} />
                            <span>Imprimir cupom automaticamente ao chegar pedido</span>
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Largura Bobina</label>
                            <select
                              value={larguraImpDraft}
                              onChange={(e) => setLarguraImpDraft(e.target.value === '58mm' ? '58mm' : '80mm')}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900"
                            >
                              <option value="80mm">80mm (Padrão)</option>
                              <option value="58mm">58mm (Compacta)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Repetições do Alerta</label>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={repeticoesAlertaDraft}
                              onChange={(e) => setRepeticoesAlertaDraft(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-stone-900"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ABA 5: LINKS & PROMOÇÕES */}
                  {abaConfigDeliveryFood === 'links' && (
                    <div className="space-y-4">
                      <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                        <div>
                          <h4 className="text-sm font-black text-stone-900 m-0">
                            🔥 Banners, Combos &amp; Prévia do Cardápio
                          </h4>
                          <p className="text-xs text-stone-500 m-0 mt-0.5">
                            Gerencie promoções em destaque no banner do topo ou teste o cardápio como cliente.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {onAbrirPromocoes && (
                            <button
                              type="button"
                              onClick={onAbrirPromocoes}
                              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>Gerenciar Banners &amp; Combos</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onAbrirCardapioCliente}
                            className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Ver Prévia do Cardápio</span>
                          </button>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-black text-stone-900 m-0 flex items-center gap-2">
                              <Link2 className="w-4 h-4 text-sky-600" />
                              <span>Links Exclusivos de Acesso da Equipe</span>
                            </h4>
                            <p className="text-xs text-stone-500 m-0 mt-0.5">
                              Compartilhe o acesso direto do PDV para Garçom, Cozinha (KDS) ou Caixa com sincronização em tempo real no Cloud Firestore.
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                            ● Cloud Firestore Sincronizado
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {(() => {
                            const links = loja
                              ? obterLinksExclusivosLoja(
                                  loja,
                                  typeof window !== 'undefined' ? window.location.origin : ''
                                )
                              : null;
                            const podeAtualizarToken = Boolean(
                              loja &&
                                onRegenerarTokensLoja &&
                                (perfilAtivo === 'dona_app' || perfilAtivo === 'admin_loja')
                            );
                            const tokenDesatualizado = Boolean(
                              loja && !tokenPertenceAoNomeAtualLoja(loja)
                            );
                            return [
                              {
                                label: 'Cardápio Público do Cliente',
                                desc: 'Compartilhe no WhatsApp e Instagram para receber pedidos online.',
                                key: 'cardapio',
                                url: links?.cardapio || '',
                              },
                              {
                                label: 'Link Oficial da Equipe (Login único)',
                                desc: 'Admin, Garçom, Cozinha e Caixa entram todos por este mesmo link com CPF/Login e Senha.',
                                key: 'equipe_unico',
                                url: links?.admin || '',
                              },
                            ].map((lnk) => (
                              <div key={lnk.key} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                                <div className="text-xs font-black text-stone-800">{lnk.label}</div>
                                <p className="text-[11px] text-stone-500 m-0">{lnk.desc}</p>
                                <div className="text-[10px] font-mono text-stone-600 bg-white border border-stone-200 rounded-lg px-2 py-1 truncate">
                                  {lnk.url}
                                </div>
                                {lnk.key === 'equipe_unico' && podeAtualizarToken && tokenDesatualizado && (
                                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 space-y-1.5">
                                    <p className="text-[10px] font-bold text-amber-800 m-0 leading-snug">
                                      ⚠️ Este token ainda contém o nome antigo da loja. Atualize para gerar o link com o nome atual.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => loja && onRegenerarTokensLoja && void onRegenerarTokensLoja(loja.id)}
                                      className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1 border-0"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>Atualizar Token com Nome Atual</span>
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(lnk.url);
                                      alert(`Link "${lnk.label}" copiado!`);
                                    } catch {
                                      alert(lnk.url);
                                    }
                                  }}
                                  className="w-full py-1.5 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-[11px] font-bold text-stone-800 cursor-pointer flex items-center justify-center gap-1"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span>Copiar Link</span>
                                </button>
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {subAbaAdmin === 'mesas' && podeFood('configurar_mesas_food') && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                    <div>
                      <h3 className="text-sm font-black text-stone-900 uppercase m-0">
                        Configuração de Mesas do Salão ({mesasConfigEfetivo.length})
                      </h3>
                      <p className="text-xs text-stone-500 m-0 mt-1">
                        Gerencie número, capacidade e área/localização de cada mesa exibida na aba <strong>01 MESAS</strong>.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={mesasConfigEfetivo.length === 0}
                        onClick={() =>
                          handleImprimirQrCodesMesas(mesasConfigEfetivo.map((m) => m.numero))
                        }
                        className="px-3.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Imprimir Todos QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const maiorNum = mesasConfigEfetivo.reduce((mx, m) => Math.max(mx, m.numero), 0);
                          setMesaModal({
                            editNumero: null,
                            numero: String(maiorNum + 1),
                            capacidade: '4',
                            localizacao: 'Salão Principal',
                          });
                        }}
                        className="px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Adicionar Mesa</span>
                      </button>
                    </div>
                  </div>

                  {mesasConfigEfetivo.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                      Nenhuma mesa cadastrada. Clique em <strong>+ Adicionar Mesa</strong> caso trabalhe com atendimento no salão.
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                    {mesasConfigEfetivo.map((m) => (
                      <div
                        key={m.numero}
                        className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-bold uppercase text-stone-400">Mesa</div>
                            <div className="text-2xl font-black font-mono text-stone-900 leading-none">
                              {String(m.numero).padStart(2, '0')}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-700 text-[10px] font-bold inline-flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            <span>{m.capacidade} lug.</span>
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-stone-600 truncate">
                          📍 {m.localizacao}
                        </div>
                        <div className="flex items-center gap-1.5 pt-2 border-t border-stone-100">
                          <button
                            type="button"
                            onClick={() => setMesaQrModalNum(m.numero)}
                            className="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            title="Ver e imprimir QR Code desta mesa"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>QR Mesa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMesaModal({
                                editNumero: m.numero,
                                numero: String(m.numero),
                                capacidade: String(m.capacidade),
                                localizacao: m.localizacao,
                              })
                            }
                            className="flex-1 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const novaLista = mesasConfigEfetivo.filter((x) => x.numero !== m.numero);
                              onSalvarConfigDelivery({
                                ...configDelivery,
                                mesasFoodConfig: novaLista,
                                qtdMesasFood: novaLista.length,
                              });
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 cursor-pointer"
                            title="Excluir mesa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  )}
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
        produtosSaboresCatalogo={produtosAtivosBalcao}
        massasPadrao={massasGlobais}
        regraPrecoMeioAMeioPadrao={configDelivery.regraPrecoMeioAMeioPadrao}
        onFechar={() => setCustomizerAlvo(null)}
        onConfirmar={handleConfirmarCustomizer}
      />

      {pedidoEditandoModal && (
        <FoodEditarPedidoDeliveryModal
          pedido={pedidoEditandoModal}
          estoque={estoque}
          onFechar={() => setPedidoEditandoModal(null)}
          onSalvar={(pedidoAtualizado) => {
            onAtualizarPedidoDelivery?.(pedidoAtualizado);
          }}
        />
      )}

      {mesaQrModalNum !== null && loja && (() => {
        const slugQr = obterSlugCanonicoLoja(loja);
        const urlQr = gerarLinkMesaQrCode(window.location.origin, slugQr, mesaQrModalNum);
        const svgQr = gerarQrCodeSvgDataUrl(urlQr, 260);
        return (
          <div
            className="fixed inset-0 z-[100150] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMesaQrModalNum(null);
            }}
          >
            <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-5 text-center space-y-3 border border-stone-200">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-black uppercase text-stone-900 m-0 min-w-0 truncate">
                  QR Code — Mesa {String(mesaQrModalNum).padStart(2, '0')}
                </h4>
                <button
                  type="button"
                  onClick={() => setMesaQrModalNum(null)}
                  className="p-2 rounded-full hover:bg-stone-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 sm:p-4 rounded-2xl bg-stone-50 border border-stone-200 inline-block">
                <img src={svgQr} alt={`QR Code Mesa ${mesaQrModalNum}`} className="w-44 h-44 sm:w-52 sm:h-52 mx-auto" />
              </div>
              <p className="text-[11px] text-stone-500 m-0 break-all font-mono">{urlQr}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(urlQr);
                  }}
                  className="flex-1 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                >
                  Copiar Link
                </button>
                <button
                  type="button"
                  onClick={() => handleImprimirQrCodesMesas([mesaQrModalNum])}
                  className="flex-1 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black cursor-pointer"
                >
                  Imprimir Placa
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {modalChamadosAberto && (
        <div
          className="fixed inset-0 z-[100150] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalChamadosAberto(false);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[90dvh] flex flex-col overflow-hidden border border-stone-200">
            <div className="bg-amber-500 text-stone-950 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <h4 className="text-sm font-black m-0 min-w-0 truncate">
                Chamados de Mesas ({chamadosGarcomPendentes.length})
              </h4>
              <button
                type="button"
                onClick={() => setModalChamadosAberto(false)}
                className="p-2 rounded-full hover:bg-black/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 flex-1 overflow-y-auto overscroll-contain">
              {chamadosGarcomPendentes.length === 0 ? (
                <p className="text-xs text-stone-500 text-center py-6 m-0">
                  Nenhum chamado pendente no momento.
                </p>
              ) : (
                chamadosGarcomPendentes.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-stone-900">
                        Mesa {String(ch.mesaNumero).padStart(2, '0')} —{' '}
                        {ch.tipo === 'conta' ? 'Pediu a conta' : 'Chamando garçom'}
                      </div>
                      {ch.clienteNome && (
                        <div className="text-[11px] text-stone-600 truncate">{ch.clienteNome}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAtenderChamadoGarcom(ch.id)}
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer shrink-0"
                    >
                      Atender
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <FoodTicketPrintModal
        visivel={Boolean(ticketPrintState)}
        modo={ticketPrintState?.modo || 'cozinha'}
        autoPrint={Boolean((ticketPrintState as any)?.autoPrint)}
        loja={loja}
        chavePix={chavePix || configDelivery.chavePix}
        comanda={ticketPrintState?.comanda || null}
        pedidoDelivery={ticketPrintState?.pedidoDelivery || null}
        onFechar={() => setTicketPrintState(null)}
      />

      {/* Modal Cadastrar/Editar Opção (Tamanho / Borda / Massa / Adicional) */}
      {opcaoModal && (
        <div
          className="fixed inset-0 z-[100120] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpcaoModal(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full max-h-[90dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
              <h3 className="font-bold text-sm m-0 min-w-0 truncate">
                {opcaoModal.editIndex !== null ? 'Editar ' : 'Novo(a) '}
                {opcaoModal.categoria === 'tamanho'
                  ? 'Tamanho'
                  : opcaoModal.categoria === 'borda'
                  ? 'Borda Recheada'
                  : opcaoModal.categoria === 'massa'
                  ? 'Tipo de Massa'
                  : 'Adicional'}
              </h3>
              <button
                type="button"
                onClick={() => setOpcaoModal(null)}
                className="p-2 rounded-md text-stone-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nome = opcaoModal.nome.trim();
                if (!nome) return;
                if (opcaoModal.categoria === 'tamanho') {
                  const mult = Number(opcaoModal.multiplicador.replace(',', '.')) || 1;
                  const maxS = Math.max(1, Math.min(4, Math.floor(Number(opcaoModal.maxSabores) || 1)));
                  const fatiasNum = Math.floor(Number(opcaoModal.fatias) || 0);
                  const novoItem: FoodSizeOption = {
                    id:
                      opcaoModal.editIndex !== null
                        ? tamanhosGlobais[opcaoModal.editIndex].id
                        : `T${Date.now()}`,
                    nome,
                    multiplicador: mult,
                    maxSabores: maxS,
                    ...(fatiasNum > 0 ? { fatias: fatiasNum } : {}),
                    ...(opcaoModal.detalhe.trim() ? { detalhe: opcaoModal.detalhe.trim() } : {}),
                  };
                  const novaLista =
                    opcaoModal.editIndex !== null
                      ? tamanhosGlobais.map((t, i) => (i === opcaoModal.editIndex ? novoItem : t))
                      : [...tamanhosGlobais, novoItem];
                  onSalvarConfigDelivery({ ...configDelivery, tamanhosFoodPadrao: novaLista });
                } else if (opcaoModal.categoria === 'borda') {
                  const preco = Math.max(0, Number(opcaoModal.preco.replace(',', '.')) || 0);
                  const novaLista =
                    opcaoModal.editIndex !== null
                      ? bordasGlobais.map((b, i) => (i === opcaoModal.editIndex ? { nome, preco } : b))
                      : [...bordasGlobais, { nome, preco }];
                  onSalvarConfigDelivery({ ...configDelivery, bordasFoodPadrao: novaLista });
                } else if (opcaoModal.categoria === 'massa') {
                  const novaLista =
                    opcaoModal.editIndex !== null
                      ? massasGlobais.map((m, i) => (i === opcaoModal.editIndex ? nome : m))
                      : [...massasGlobais, nome];
                  onSalvarConfigDelivery({ ...configDelivery, massasFoodPadrao: novaLista });
                } else {
                  const preco = Math.max(0, Number(opcaoModal.preco.replace(',', '.')) || 0);
                  const novaLista =
                    opcaoModal.editIndex !== null
                      ? adicionaisGlobais.map((a, i) => (i === opcaoModal.editIndex ? { nome, preco } : a))
                      : [...adicionaisGlobais, { nome, preco }];
                  onSalvarConfigDelivery({ ...configDelivery, adicionaisFoodPadrao: novaLista });
                }
                setOpcaoModal(null);
              }}
              className="p-4 sm:p-5 space-y-3.5 text-xs flex-1 overflow-y-auto overscroll-contain"
            >
              <div>
                <label className="block font-bold text-stone-700 mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={opcaoModal.nome}
                  onChange={(e) => setOpcaoModal({ ...opcaoModal, nome: e.target.value })}
                  placeholder={
                    opcaoModal.categoria === 'tamanho'
                      ? 'Ex: Família (10 fatias)'
                      : opcaoModal.categoria === 'borda'
                      ? 'Ex: Borda Cream Cheese'
                      : opcaoModal.categoria === 'massa'
                      ? 'Ex: Massa Napolitana'
                      : 'Ex: Calabresa extra'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-sm"
                />
              </div>

              {opcaoModal.categoria === 'tamanho' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">Multiplicador</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        value={opcaoModal.multiplicador}
                        onChange={(e) => setOpcaoModal({ ...opcaoModal, multiplicador: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">Máx. Sabores</label>
                      <input
                        type="number"
                        min="1"
                        max="4"
                        value={opcaoModal.maxSabores}
                        onChange={(e) => setOpcaoModal({ ...opcaoModal, maxSabores: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">Fatias</label>
                      <input
                        type="number"
                        min="0"
                        max="32"
                        value={opcaoModal.fatias}
                        onChange={(e) => setOpcaoModal({ ...opcaoModal, fatias: e.target.value })}
                        placeholder="Ex: 8"
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Detalhe (opcional)</label>
                    <input
                      type="text"
                      value={opcaoModal.detalhe}
                      onChange={(e) => setOpcaoModal({ ...opcaoModal, detalhe: e.target.value })}
                      placeholder="Ex: 10 fatias • Até 2 sabores"
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                    />
                  </div>
                </>
              )}

              {(opcaoModal.categoria === 'borda' || opcaoModal.categoria === 'adicional') && (
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Preço Adicional (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={opcaoModal.preco}
                    onChange={(e) => setOpcaoModal({ ...opcaoModal, preco: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpcaoModal(null)}
                  className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-black cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Adicionar/Editar Mesa */}
      {mesaModal && (
        <div
          className="fixed inset-0 z-[100120] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMesaModal(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full max-h-[90dvh] flex flex-col overflow-hidden border border-stone-200 text-stone-900">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800 shrink-0">
              <h3 className="font-bold text-sm m-0 min-w-0 truncate">
                {mesaModal.editNumero !== null ? `Editar Mesa ${mesaModal.editNumero}` : 'Adicionar Nova Mesa'}
              </h3>
              <button
                type="button"
                onClick={() => setMesaModal(null)}
                className="p-2 rounded-md text-stone-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const numero = Math.max(1, Math.floor(Number(mesaModal.numero) || 1));
                const capacidade = Math.max(1, Math.min(30, Math.floor(Number(mesaModal.capacidade) || 4)));
                const localizacao = mesaModal.localizacao.trim() || 'Salão Principal';
                const mesaAnterior = mesasConfigEfetivo.find(
                  (m) => m.numero === (mesaModal.editNumero ?? numero)
                );
                const semAntiga =
                  mesaModal.editNumero !== null
                    ? mesasConfigEfetivo.filter((m) => m.numero !== mesaModal.editNumero && m.numero !== numero)
                    : mesasConfigEfetivo.filter((m) => m.numero !== numero);
                const novaMesa: FoodMesaConfig = {
                  ...(mesaAnterior || {}),
                  numero,
                  capacidade,
                  localizacao,
                };
                const novaLista = [...semAntiga, novaMesa].sort(
                  (a, b) => a.numero - b.numero
                );
                onSalvarConfigDelivery({
                  ...configDelivery,
                  mesasFoodConfig: novaLista,
                  qtdMesasFood: novaLista.length,
                });
                setMesaModal(null);
              }}
              className="p-4 sm:p-5 space-y-3.5 text-xs flex-1 overflow-y-auto overscroll-contain"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Número da Mesa</label>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    required
                    value={mesaModal.numero}
                    onChange={(e) => setMesaModal({ ...mesaModal, numero: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Capacidade (lug.)</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    required
                    value={mesaModal.capacidade}
                    onChange={(e) => setMesaModal({ ...mesaModal, capacidade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-sm font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">Localização / Área</label>
                <input
                  type="text"
                  list="food-mesas-loc-sugestoes"
                  value={mesaModal.localizacao}
                  onChange={(e) => setMesaModal({ ...mesaModal, localizacao: e.target.value })}
                  placeholder="Ex: Salão Principal, Varanda, Deck..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-sm"
                />
                <datalist id="food-mesas-loc-sugestoes">
                  <option value="Salão Principal" />
                  <option value="Varanda" />
                  <option value="Área Externa" />
                  <option value="Mezanino" />
                  <option value="Deck" />
                  <option value="VIP" />
                </datalist>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMesaModal(null)}
                  className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-black cursor-pointer"
                >
                  Salvar Mesa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal de Link Exclusivo do Motoboy */}
      {pedidoLinkMotoboyAtual && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4"
          style={{ zIndex: 10000000 }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-200 shrink-0">
                  <Bike className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight m-0 truncate">
                    Link do Motoboy • Pedido #{formatarNumeroPedido(pedidoLinkMotoboyAtual.numeroPedido)}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium m-0">
                    Acesso direto sem necessidade de login ou senha
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPedidoLinkMotoboy(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#f0f9ff] border border-[#bae6fd] rounded-2xl p-4 text-xs text-[#0c4a6e] space-y-2">
              <p className="font-extrabold flex items-center gap-1.5 text-[#0369a1] m-0">
                <span>📱</span>
                <span>Esta página leve abre no celular do motoboy com:</span>
              </p>
              <ul className="space-y-1.5 pl-1 text-[11px] text-slate-700 m-0 list-none">
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Endereço do cliente com GPS (Google Maps e Waze)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Telefone do cliente com botão para ligar ou abrir WhatsApp</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Valor total a cobrar e troco exato a devolver</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-sky-600 font-bold">•</span>
                  <span>Botão &quot;Finalizar Entrega&quot; com PIN para atualizar no sistema</span>
                </li>
                <li className="flex items-start gap-1.5 text-emerald-700 font-semibold pt-0.5">
                  <span>🛡️</span>
                  <span>Expira 5 minutos após confirmada a entrega (proteção LGPD)</span>
                </li>
              </ul>
            </div>

            {pedidoLinkMotoboyAtual.formaPagamento === 'pix' && (
              <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                  <PixIcon className="w-4 h-4 shrink-0" />
                  <span>O cliente já realizou o pagamento via PIX?</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDefinirPagamentoPixMotoboy(pedidoLinkMotoboyAtual, true)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
                      pedidoLinkMotoboyAtual.pagamentoConfirmado
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
                    <span>Já Pago (Não cobrar)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDefinirPagamentoPixMotoboy(pedidoLinkMotoboyAtual, false)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
                      !pedidoLinkMotoboyAtual.pagamentoConfirmado
                        ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <span>💰 Cobrar na Entrega</span>
                  </button>
                </div>
              </div>
            )}

            {(configDelivery?.entregadores || []).length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Entregador / Motoboy da Rota:
                </label>
                <select
                  value={entregadorSelMotoboyId}
                  onChange={(e) =>
                    void handleSelecionarEntregadorMotoboy(pedidoLinkMotoboyAtual, e.target.value)
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-sky-500 cursor-pointer"
                >
                  <option value="">Escolher contato manualmente no WhatsApp</option>
                  {(configDelivery?.entregadores || []).map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.nome}
                      {ent.whatsapp ? ` (${ent.whatsapp})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Link de Entrega Exclusivo:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    gerandoLinkMotoboy && !pedidoLinkMotoboyAtual.motoboyToken
                      ? 'Gerando link seguro...'
                      : pedidoLinkMotoboyAtual.motoboyToken
                      ? construirLinkMotoboyLimpo(pedidoLinkMotoboyAtual)
                      : 'Gerando link seguro...'
                  }
                  className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 select-all focus:outline-none"
                />
                <button
                  type="button"
                  disabled={gerandoLinkMotoboy}
                  onClick={() => void handleCopiarLinkMotoboyModal(pedidoLinkMotoboyAtual)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1 shrink-0 disabled:opacity-60 ${
                    copiouLinkModalMotoboy
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                  }`}
                >
                  {copiouLinkModalMotoboy ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              {erroLinkMotoboy && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                  ⚠️ {erroLinkMotoboy}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={gerandoLinkMotoboy}
                onClick={() => void handleEnviarWhatsAppMotoboyModal(pedidoLinkMotoboyAtual)}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar no WhatsApp</span>
              </button>
              <button
                type="button"
                disabled={gerandoLinkMotoboy}
                onClick={() => void handleAbrirTelaMotoboyModal(pedidoLinkMotoboyAtual)}
                className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Abrir Tela do Motoboy</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* =========================================================
          TOAST FLUTUANTE DE PEDIDO PRONTO PARA O GARÇOM
         ========================================================= */}
      {alertaMesaProntaToast && (() => {
        const cmdAlvo = comandasAbertas.find((c) => c.id === alertaMesaProntaToast.comandaId);
        const numMesa = extrairNumeroMesa(alertaMesaProntaToast.rotuloMesa);
        return (
          <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:top-[64px] left-2 right-2 sm:left-auto sm:right-4 sm:max-w-md z-[100080] bg-emerald-700 text-white border-2 border-emerald-300 rounded-2xl shadow-2xl p-3 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0 animate-bounce">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black uppercase tracking-tight leading-tight">
                    Pedido Pronto! • {alertaMesaProntaToast.rotuloMesa}
                  </div>
                  <div className="text-[11px] text-emerald-100 truncate">
                    #{String(alertaMesaProntaToast.numeroComanda).padStart(4, '0')} • {alertaMesaProntaToast.cliente}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAlertaMesaProntaToast(null)}
                className="p-1 rounded-lg bg-emerald-800/70 hover:bg-emerald-900 text-emerald-100 cursor-pointer shrink-0"
                aria-label="Fechar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setModuloAtivo('mesas');
                  if (numMesa !== null) {
                    setMesaFocoExterna({ num: numMesa, seq: Date.now() });
                  }
                  setAlertaMesaProntaToast(null);
                }}
                className="flex-1 py-1.5 px-3 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-black cursor-pointer"
              >
                Abrir Mesa
              </button>
              {cmdAlvo && (
                <button
                  type="button"
                  onClick={() => {
                    onAtualizarComanda({ ...cmdAlvo, statusCozinha: 'entregue' });
                    setAlertaMesaProntaToast(null);
                  }}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Servido</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* =========================================================
          MODAL ALERTAS DO GARÇOM — PEDIDOS PRONTOS (SOM & VIBRAÇÃO)
         ========================================================= */}
      {modalAlertasGarcomAberto && (
        <div
          className="fixed inset-0 z-[100090] flex items-center justify-center p-3 sm:p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalAlertasGarcomAberto(false);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[88vh] overflow-hidden border border-stone-200 flex flex-col text-stone-900">
            <div className="px-5 py-4 bg-emerald-700 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black m-0 leading-tight truncate">
                    Pedidos Prontos para Servir
                  </h3>
                  <p className="text-[11px] text-emerald-100 m-0 truncate">
                    Aviso sonoro e vibração da cozinha no seu celular
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAlertasGarcomAberto(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                aria-label="Fechar alertas do garçom"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Controles Som / Vibração / Testar */}
            <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const novo = !somGarcomAtivo;
                  setSomGarcomAtivo(novo);
                  try {
                    localStorage.setItem('food_garcom_alerta_som', novo ? '1' : '0');
                  } catch {}
                  if (novo) {
                    desbloquearAudioFood();
                    playWaiterReadyBell();
                  }
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  somGarcomAtivo
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-stone-600 border-stone-300'
                }`}
              >
                {somGarcomAtivo ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{somGarcomAtivo ? 'Som: Ligado' : 'Som: Mudo'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const novo = !vibracaoGarcomAtiva;
                  setVibracaoGarcomAtiva(novo);
                  try {
                    localStorage.setItem('food_garcom_alerta_vibracao', novo ? '1' : '0');
                  } catch {}
                  if (novo) vibrarCelularGarcom();
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  vibracaoGarcomAtiva
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-stone-600 border-stone-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{vibracaoGarcomAtiva ? 'Vibração: Ligada' : 'Vibração: Desligada'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  desbloquearAudioFood();
                  playWaiterReadyBell();
                  vibrarCelularGarcom();
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-stone-950 text-xs font-black cursor-pointer ml-auto"
              >
                Testar Alerta
              </button>
            </div>

            {/* Lista de Comandas Prontas */}
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {comandasProntasServir.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-black text-stone-800 m-0">
                    Nenhum pedido pronto agora
                  </p>
                  <p className="text-xs text-stone-500 m-0 max-w-xs mx-auto leading-relaxed">
                    Assim que a cozinha marcar um pedido como <strong>PRONTO</strong>, seu celular vai tocar e vibrar automaticamente mostrando a mesa para servir.
                  </p>
                </div>
              ) : (
                comandasProntasServir.map((cmd) => {
                  const itensAtivos = cmd.itens.filter((i) => !i.cancelado);
                  const previewItens = itensAtivos
                    .slice(0, 4)
                    .map((i) => `${i.quantidade}x ${i.nome}`)
                    .join(', ');
                  const rotuloMesa =
                    cmd.mesaOuReferencia || `Comanda #${String(cmd.numeroComanda).padStart(4, '0')}`;
                  const numMesa = extrairNumeroMesa(cmd.mesaOuReferencia);
                  return (
                    <div
                      key={cmd.id}
                      className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase">
                              {rotuloMesa}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-stone-600">
                              #{String(cmd.numeroComanda).padStart(4, '0')}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-stone-900 mt-1 truncate">
                            {cmd.nomeCliente}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-300 text-stone-950 text-[10px] font-black uppercase shrink-0">
                          Pronto
                        </span>
                      </div>
                      {previewItens && (
                        <p className="text-[11px] text-stone-700 m-0 leading-snug">
                          {previewItens}
                          {itensAtivos.length > 4 ? ` +${itensAtivos.length - 4} item(ns)` : ''}
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setModalAlertasGarcomAberto(false);
                            setModuloAtivo('mesas');
                            if (numMesa !== null) {
                              setMesaFocoExterna({ num: numMesa, seq: Date.now() });
                            }
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-900 text-xs font-bold cursor-pointer"
                        >
                          Abrir Mesa
                        </button>
                        <button
                          type="button"
                          onClick={() => onAtualizarComanda({ ...cmd, statusCozinha: 'entregue' })}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Servido na Mesa</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* BARRA DE NAVEGAÇÃO INFERIOR NATIVA NO CELULAR (01 Mesas | 02 Cozinha | 03 Caixa | 04 Admin) */}
      {totalModulosPermitidos > 1 && (
        <nav
          aria-label="Navegação principal mobile"
          className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-stone-950/95 backdrop-blur-md border-t border-stone-800 px-1.5 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] flex items-center justify-around gap-1 shadow-[0_-4px_16px_rgba(0,0,0,0.35)]"
        >
          {podeVerMesas && (
            <button
              type="button"
              onClick={() => setModuloAtivo('mesas')}
              className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                moduloAtivo === 'mesas'
                  ? 'bg-red-600/25 text-white'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <UtensilsCrossed className={`w-4 h-4 ${moduloAtivo === 'mesas' ? 'text-red-400' : ''}`} />
              <span>Mesas</span>
              {chamadosGarcomPendentes.length > 0 && (
                <span className="absolute top-0.5 right-2 min-w-[15px] h-3.5 px-1 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black flex items-center justify-center">
                  {chamadosGarcomPendentes.length}
                </span>
              )}
            </button>
          )}

          {podeVerCozinha && (
            <button
              type="button"
              onClick={() => setModuloAtivo('cozinha')}
              className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                moduloAtivo === 'cozinha'
                  ? 'bg-amber-500/25 text-white'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <ChefHat className={`w-4 h-4 ${moduloAtivo === 'cozinha' ? 'text-amber-400' : ''}`} />
              <span>Cozinha</span>
              {filaCozinhaCount > 0 && (
                <span className="absolute top-0.5 right-2 min-w-[15px] h-3.5 px-1 rounded-full bg-amber-500 text-stone-950 text-[9px] font-black flex items-center justify-center">
                  {filaCozinhaCount}
                </span>
              )}
            </button>
          )}

          {podeVerCaixa && (
            <button
              type="button"
              onClick={() => setModuloAtivo('caixa')}
              className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                moduloAtivo === 'caixa'
                  ? 'bg-emerald-600/25 text-white'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Receipt className={`w-4 h-4 ${moduloAtivo === 'caixa' ? 'text-emerald-400' : ''}`} />
              <span>Caixa</span>
              {totalNovos > 0 && (
                <span className="absolute top-0.5 right-2 min-w-[15px] h-3.5 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                  {totalNovos}
                </span>
              )}
            </button>
          )}

          {podeVerAdmin && (
            <button
              type="button"
              onClick={() => setModuloAtivo('admin')}
              className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                moduloAtivo === 'admin'
                  ? 'bg-purple-600/25 text-white'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <BarChart3 className={`w-4 h-4 ${moduloAtivo === 'admin' ? 'text-purple-400' : ''}`} />
              <span>Admin</span>
            </button>
          )}
        </nav>
      )}
    </div>
  );
};
