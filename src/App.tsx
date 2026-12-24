import React, { useEffect, useState, useRef, useMemo } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  Store,
  Wallet,
  Package,
  Bike,
  BarChart3,
  Settings,
  ChevronDown,
  DollarSign,
  CreditCard,
  Receipt,
  QrCode,
  PlusCircle,
  Layers,
  Tag,
  FolderKanban,
  Crown,
  ShoppingBag,
  Link2,
  Check,
  PieChart,
  TrendingUp,
  Users,
  Building2,
  KeyRound,
  BellRing,
  BookOpen,
  FileCheck2,
  Zap,
  LogOut,
  X,
  Database,
  Plus,
  ScanBarcode,
  Bell,
  ShoppingCart,
  Camera,
  PanelRightOpen,
  PanelRightClose,
  UtensilsCrossed,
  ArrowLeft,
  ShieldCheck,
  Copy,
  RefreshCw,
  Lock,
  Unlock,
  Pencil,
  Trash2,
  Search,
  Eye,
  EyeOff,
  UserPlus,
  Ban,
  UploadCloud,
  Monitor,
  FileText,
} from 'lucide-react';
import { BrowserMultiFormatReader } from '@zxing/library';
import {
  obterStreamCameraOtimizado,
  prepararVideoElement,
  criarLeitorZXing,
  capturarRecorteCentroVideo,
  decodificarCanvasComRotacao,
  decodificarImagemArquivo,
  alternarLanternaCamera,
  aplicarZoomCamera,
  validarCodigoBarrasConfiavel,
  validarChecksumEAN13,
  validarChecksumEAN8,
  validarChecksumUPCA,
  decodificarComDetectorNativo,
} from './lib/barcodeScanner';
import {
  Venda,
  VendaItem,
  ProdutoCatalogo,
  ItemEstoque,
  ItemCarrinho,
  PermissoesLoja,
  PermissoesOperador,
  OperadorCaixa,
  Supermercado,
  ClienteDevedor,
  CompraFiado,
  PagamentoFiado,
  SessaoUsuario,
  PERMISSOES_LOJA_PADRAO,
  PERMISSOES_CAIXA_PADRAO,
  PERMISSOES_ADMIN_PADRAO,
  ConfiguracaoDelivery,
  PedidoDelivery,
  StatusPedidoDelivery,
  MASTER_PORTAL_TOKEN,
  validarMasterPortalToken,
  garantirTokensLoja,
  obterLinksExclusivosLoja,
  obterLinkPortalMaster,
  normalizarSlugLoja,
  ConfigFiscalLoja,
  NfceRegistro,
  ComandaLocal,
  Orcamento,
  SegmentoLoja,
  DespesaLoja,
  SessaoAtivaDoc,
  ConfigAcrescimoHorario,
} from './types';
import {
  DEFAULT_ACRESCIMO_HORARIO,
  calcularPrecoComAcrescimoHorario,
  estaDentroDoHorarioAcrescimo,
  resolverConfigAcrescimoHorario,
  sanitizarConfigAcrescimoHorario,
} from './utils/acrescimoHorarioUtils';
import {
  resumirPresencaLojas,
  formatarTempoDesdeSinal,
} from './utils/presencaLojasUtils';
import { ConfiguracaoFiscalModal } from './components/ConfiguracaoFiscalModal';
import { ComandasModal, ComandasPanel } from './components/ComandasModal';
import { OrcamentosModal, type DadosNovoOrcamento } from './components/OrcamentosModal';
import {
  lojaUsaOrcamentoNoLugarDeComanda,
  montarOrcamentoDoCarrinho,
  proximoNumeroOrcamento,
  resolverItensOrcamentoNoEstoque,
} from './utils/orcamentoUtils';
import { emitirNfceVenda, consultarNfceVenda, cancelarNfceVenda } from './lib/focusNfeService';
import {
  autenticarMasterServidor,
  checarSessaoUsuarioServidor,
  encerrarSessaoServidor,
  isAmbienteLocalDev,
  validarSessaoMasterServidor,
  validarPainelLojaServidor,
  buscarPedidoMotoboyServidor,
  registrarTokenMotoboyServidor,
  atualizarStatusPedidoServidor,
  confirmarPinEntregaMotoboyServidor,
  registrarChegadaMotoboyServidor,
  renovarSessaoFirebaseServidor,
  revogarLockoutLojaServidor,
  obterUltimoErroFirebaseAuth,
  limparUltimoErroFirebaseAuth,
} from './lib/authClient';
import { UnrecognizedLinkView } from './components/UnrecognizedLinkView';
import { GerenciarSenhaLojaModal } from './components/GerenciarSenhaLojaModal';
import { CentralAuditoriaModal } from './components/CentralAuditoriaModal';
import { PromocoesComboModal } from './components/PromocoesComboModal';
import { ConfigDisplayPixModal } from './components/ConfigDisplayPixModal';
import {
  ConfigDisplayPix,
  assinarEstadoDisplayUsb,
  carregarConfigDisplayPixLocal,
  isDisplayUsbConectado,
  obterConfigDisplayPixServidor,
  publicarPagoNoDisplay,
} from './lib/displayPixClient';
import { ConfigMaquininhaModal } from './components/ConfigMaquininhaModal';
import {
  ConfigMaquininha,
  carregarConfigMaquininhaLocal,
  descreverProvedorMaquininha,
  isMaquininhaPronta,
  obterConfigMaquininhaServidor,
} from './lib/maquininhaClient';
import { ConfigPixOnlineModal } from './components/ConfigPixOnlineModal';
import { CentralPagamentosFiscalModal } from './components/CentralPagamentosFiscalModal';
import {
  ConfigPixOnline,
  carregarConfigPixOnlineLocal,
  descreverProvedorPixOnline,
  isPixOnlinePronto,
  obterConfigPixOnlineServidor,
} from './lib/pixOnlineClient';
import {
  MIN_CARACTERES_SENHA,
  criarHashComSalt,
  validarPoliticaSenha,
  verificarSenhaComHash,
  sanitizeUserForSession,
  revogarLockoutLoja,
} from './utils/security';
import { correspondeBusca, pontuarRelevanciaBusca, agruparCategoriasUnicas, normalizarChaveCategoria } from './utils/buscaUtils';
import { resolverRotaPersistidaPwa } from './utils/pwaRotaPersistida';
import { mesmoNumeroPedido } from './utils/formatters';
import {
  criarDetectorBipHardware,
  isCodigoBarrasNumerico,
  removerSufixoBipado,
} from './utils/barcodeScanner';
import { calcularAlertasEstoque } from './utils/alertasEstoque';
import { calcularAlertasDespesas } from './utils/despesasUtils';
import { APP_VERSION, forcarAtualizacaoSistema } from './lib/appVersion';
import { DespesasBoletosModal, FiltroStatusDespesasModal } from './components/DespesasBoletosModal';
import { calcularDiasParaVencer, ehProdutoEstoqueIlimitado } from './utils/relatoriosFinanceiros';
import { DEFAULT_CONFIG_DELIVERY } from './utils/deliveryHorarios';
import { CarrinhoVendaModal } from './components/CarrinhoVendaModal';
import { RelatorioVendasModal } from './components/RelatorioVendasModal';
import { GraficosVendasModal } from './components/GraficosVendasModal';
import { CentralRelatoriosModal } from './components/CentralRelatoriosModal';
import { GestaoDeliveryModal } from './components/GestaoDeliveryModal';
import { CardapioClienteDeliveryModal } from './components/CardapioClienteDeliveryModal';
import { CustomerDeliveryView } from './components/CustomerDeliveryView';
import { MotoboyDeliveryView } from './components/MotoboyDeliveryView';
import { CaixaDeliveryPanel } from './components/CaixaDeliveryPanel';
import { CaixaPdvLateralPanel } from './components/CaixaPdvLateralPanel';
import { CupomVendaModal } from './components/CupomVendaModal';
import { EtiquetasModal } from './components/EtiquetasModal';
import { GestaoCaixaModal } from './components/GestaoCaixaModal';
import { AlertasWhatsAppModal } from './components/AlertasWhatsAppModal';
import { GestaoDevedoresModal } from './components/GestaoDevedoresModal';
import { EntradaNotaFiscalModal } from './components/EntradaNotaFiscalModal';
import { CentroNotificacoesModal } from './components/CentroNotificacoesModal';
import { useVoltarHierarquico } from './hooks/useVoltarHierarquico';
import { TelaLogin } from './components/TelaLogin';
import { TermoConcordanciaModal } from './components/TermoConcordanciaModal';
import { AlterarCredenciaisDonoModal } from './components/AlterarCredenciaisDonoModal';
import { ManualUsuarioModal } from './components/ManualUsuarioModal';
import { ModalPesquisaCatalogo, ProdutoPesquisaItem } from './components/ModalPesquisaCatalogo';
import { mascaraCnpj, mascaraCpf, mascaraTelefone } from './lib/mascaras';
import {
  consultarProdutoBomJawaKitPorCodigo,
  consultarSI5GlobalCascata,
} from './lib/bomJawaKitApi';
import {
  CATALOGO_AMBEV_OFICIAL,
  garantirCatalogoAmbevNoBancoGlobal,
  sincronizarCatalogoAmbevLocalmente,
  sincronizarCatalogoAmbevComFirestore,
  isProdutoAmbev,
} from './lib/catalogoAmbev';
import {
  CATALOGO_ADEGA_MIX_OFICIAL,
  garantirCatalogoAdegaNoBancoGlobal,
  sincronizarCatalogoAdegaComFirestore,
} from './lib/catalogoAdegaMix';
import {
  CATALOGO_ZE_DELIVERY_MIX_OFICIAL,
  garantirCatalogoZeDeliveryNoBancoGlobal,
  sincronizarCatalogoZeDeliveryComFirestore,
} from './lib/catalogoZeDeliveryMix';
import {
  CATALOGO_CHOPP_BRAHMA_EXPRESS_OFICIAL,
  garantirCatalogoChoppBrahmaNoBancoGlobal,
  sincronizarCatalogoChoppBrahmaComFirestore,
} from './lib/catalogoChoppBrahmaExpress';
import {
  CATALOGO_RISSUL_BEBIDAS_OFICIAL,
  garantirCatalogoRissulNoBancoGlobal,
  sincronizarCatalogoRissulComFirestore,
} from './lib/catalogoRissulBebidas';
import {
  catalogoCocaColaFemsaMix,
  garantirCatalogoCocaColaNoBancoGlobal,
  sincronizarCatalogoCocaColaComFirestore,
} from './lib/catalogoCocaColaFemsa';
import {
  catalogoSalgadinhosCosmosMix,
  garantirCatalogoSalgadinhosNoBancoGlobal,
  sincronizarCatalogoSalgadinhosComFirestore,
} from './lib/catalogoSalgadinhosCosmos';
import {
  tocarBeepCaixa,
  tocarSomSucessoVenda,
  tocarSomAlerta,
  tocarAlertaNovoPedidoDelivery,
  pararAlertaNovoPedidoDelivery,
  tocarSomEntregaFinalizadaMotoboy,
} from './lib/soundUtils';
import { imprimirComandaPedidoDelivery } from './utils/impressaoTermica';
import { decodificarPayloadMotoboyUrl } from './utils/motoboyLinkPayload';
import { exportarEstoqueCSV } from './lib/exportUtils';
import { processarCodigoBarraBalanca, localizarMelhorLoteEstoque } from './lib/balancaUtils';
import {
  resolverPermitirVendaSemEstoque,
  calcularBaixaLoteEstoque,
  aplicarBaixaFefoProduto,
} from './lib/estoqueZeroUtils';
import {
  BOTOES_CONFIGURAVEIS_PDV,
  sanitizarBotoesOcultosPdv,
  resolverBotoesOcultosPdv,
  botaoPdvVisivel,
  exibirAtalhoNaLateralPdv,
  alternarBotaoOcultoPdv,
} from './lib/definicoesPdvUtils';
import {
  obterVendasPendentesOffline,
  adicionarVendaFilaOffline,
  sincronizarVendasPendentesFirestore,
  adicionarItemFilaOffline,
  sincronizarFilaOfflinePrioritaria,
  obterEstatisticasFilaOffline,
  reenviarFilaOfflineErros,
} from './lib/offlineSync';
import {
  SessaoCaixaTurno,
  MovimentacaoCaixa,
  LogAuditoria,
  CredenciaisDonoApp,
  TermoConcordanciaRegistro,
  BotaoTopoPdvId,
} from './types';
import { safeLocalStorageSet, safeLocalStorageGet } from './lib/safeStorage';
import {
  obterTodasImagensIndexedDB,
  obterFotoCache,
  salvarImagemIndexedDB,
  subscreverCacheImagens,
} from './lib/imageIndexedDB';
import {
  comprimirImagemParaArmazenamento,
  calcularTamanhoImagemKB,
  otimizarUrlImagem,
  ehUrlImagemExternaTerceiro,
} from './lib/imageCompressor';
import { validarArquivoImagemSeguro } from './lib/imageSecurity';
import { materializarFotoProdutoParaBanco } from './lib/produtoFotoBanco';
import { obterDataLocalISO, formatarDataIsoParaBr } from './lib/dateUtils';
import { screenWakeLockManager } from './lib/screenWakeLock';
import {
  subscribeSupermercados,
  subscribeLojasPublicas,
  subscribeSupermercadoUnico,
  subscribeEstoque,
  subscribeVendas,
  subscribeOperadores,
  subscribeClientesDevedores,
  subscribeDespesasLoja,
  subscribeComandasLocais,
  salvarComandaLocalFirestore,
  subscribeOrcamentos,
  salvarOrcamentoFirestore,
  salvarSupermercadoFirestore,
  salvarItemEstoqueFirestore,
  salvarProdutoCatalogoFirestore,
  salvarLoteProdutosCatalogoFirestore,
  buscarProdutoCatalogoFirestore,
  buscarItemEstoquePorCodigoFirestore,
  salvarVendaFirestore,
  salvarOperadorFirestore,
  salvarClienteDevedorFirestore,
  salvarDespesaLojaFirestore,
  excluirItemEstoqueFirestore,
  excluirTodosLotesProdutoEstoqueFirestore,
  excluirProdutoCatalogoFirestore,
  excluirSupermercadoFirestore,
  limparTodasLojasDeTesteFirestore,
  excluirOperadorFirestore,
  excluirClienteDevedorFirestore,
  excluirDespesaLojaFirestore,
  inicializarDadosIniciaisFirestore,
  migrarTodosCadastrosParaNovoBanco,
  migrarDiretamenteDoBancoAntigoParaNovo,
  salvarLogAuditoriaFirestore,
  subscribeLogsAuditoria,
  salvarPedidoDeliveryFirestore,
  subscribePedidosDelivery,
  buscarPedidoDeliveryPorTokenFirestore,
  salvarConfigDeliveryFirestore,
  subscribeConfigDelivery,
  sanitizarItemEstoque,
  obterQuantidadeTotalCatalogoFirestore,
  verificarTermoAceitoFirestore,
  salvarTermoAceitoFirestore,
  buscarEstoqueLojaMasterFirestore,
  diagnosticarUsoCodigoOutrasLojasFirestore,
  converterProdutoLojaParaSemCodigoBarrasFirestore,
} from './lib/firestoreSync';
import {
  analisarConversaoParaSemCodigoBarras,
  gerarCodigoInternoUnicoParaLoja,
  isItemSemCodigoBarras,
} from './utils/produtoSemCodigoBarras';
import {
  lojaPodeEditarFotoCodigoBarras,
  podeEditarFotoProdutoNoCadastro,
  resolverFotoFinalAoSalvarEstoque,
} from './utils/permissaoFotoProdutoUtils';
import {
  OPCOES_SEGMENTO_LOJA,
  CATEGORIAS_UTILIDADES_LAR,
  ATALHOS_PREFIXO_UTILIDADES_LAR,
  SUGESTOES_VARIACAO_LAR,
  CATEGORIAS_AGROPECUARIA,
  ATALHOS_PREFIXO_AGROPECUARIA,
  SUGESTOES_VARIACAO_AGROPECUARIA,
  obterSegmentoLoja,
  ehLojaSegmentoUtilidadesLar,
  ehLojaSegmentoAgropecuaria,
  lojaUsaCadastroLivreSemEan,
  gerarEan13InternoUnicoParaLoja,
  ehCodigoGeradoInternoLoja,
  inferirPrefixoPorCategoriaLar,
  alternarTermoVariacaoDetalhe,
} from './utils/segmentoLojaUtils';
import {
  isDeliveryHabilitadoParaLoja,
  tokenFirebasePertenceAoMaster,
} from './utils/deliveryPermissaoUtils';
import {
  gerarSessaoToken,
  obterUserKey,
  registrarSessaoAtivaNoFirestore,
  monitorarSessaoUnicaDispositivo,
  encerrarSessaoAtivaNoFirestore,
  invalidarSessaoPorSeguranca,
  atualizarHeartbeatSessaoAtiva,
  monitorarTodasSessoesAtivas,
} from './lib/sessionManager';

const LISTA_CATEGORIAS = [
  'Mercearia / Grãos & Cereais',
  'Massas & Molhos',
  'Laticínios & Frios',
  'Açougue / Carnes & Aves',
  'Peixaria & Frutos do Mar',
  'Padaria & Confeitaria',
  'Hortifrúti (Frutas, Legumes & Verduras)',
  'Bebidas Não Alcoólicas (Sucos, Refrigerantes, Águas)',
  'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
  'Matinais & Cereais (Café, Chá, Achocolatados)',
  'Congelados & Pratos Prontos',
  'Enlatados, Conservas & Condimentos',
  'Doces, Chocolates & Bomboniere',
  'Biscoitos, Snacks & Salgadinhos',
  'Óleos, Azeites & Temperos',
  'Sobremesas & Confeitaria',
  'Alimentos Saudáveis & Diet / Light / Zero',
  'Higiene Pessoal',
  'Limpeza Doméstica',
  'Bebês & Infantil',
  'Pet Shop',
  'Outros',
];

export const PRODUTOS_PADRAO_ADEGA: ItemEstoque[] = [
  {
    codigo: '7891991000832',
    nome: 'Cerveja Heineken Long Neck 330ml (Gelada)',
    marca: 'Heineken',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 48,
    lote: 'L-HN01',
    validade: '2027-06-30',
    preco_custo: 5.50,
    preco_venda: 8.90,
    foto: 'https://images.unsplash.com/photo-1618886614638-80e3c15cd819?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7891149103223',
    nome: 'Cerveja Brahma Duplo Malte Lata 350ml (Gelada)',
    marca: 'Brahma',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 72,
    lote: 'L-BR02',
    validade: '2027-04-15',
    preco_custo: 3.20,
    preco_venda: 5.49,
    foto: 'https://images.unsplash.com/photo-1608270199147-38e55e378c2e?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7891991010831',
    nome: 'Cerveja Corona Extra 330ml (Gelada)',
    marca: 'Corona',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 36,
    lote: 'L-CR03',
    validade: '2027-08-20',
    preco_custo: 6.00,
    preco_venda: 9.90,
    foto: 'https://images.unsplash.com/photo-1584225064785-c62a8b43d148?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '5000281005400',
    nome: 'Whisky Johnnie Walker Red Label 1L',
    marca: 'Johnnie Walker',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 15,
    lote: 'L-JW01',
    validade: '2030-12-31',
    preco_custo: 68.00,
    preco_venda: 99.90,
    foto: 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '5010106113127',
    nome: 'Gin Tanqueray London Dry 750ml',
    marca: 'Tanqueray',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 12,
    lote: 'L-TQ01',
    validade: '2030-12-31',
    preco_custo: 82.00,
    preco_venda: 119.90,
    foto: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7804320743120',
    nome: 'Vinho Tinto Casillero del Diablo Cabernet 750ml',
    marca: 'Concha y Toro',
    categoria: 'Bebidas Alcoólicas (Cervejas, Vinhos, Destilados)',
    quantidade: 20,
    lote: 'L-CD01',
    validade: '2029-05-10',
    preco_custo: 35.00,
    preco_venda: 54.90,
    foto: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7894900010015',
    nome: 'Refrigerante Coca-Cola 2 Litros (Gelada)',
    marca: 'Coca-Cola',
    categoria: 'Bebidas Não Alcoólicas (Sucos, Refrigerantes, Águas)',
    quantidade: 40,
    lote: 'L-CC01',
    validade: '2027-02-28',
    preco_custo: 7.20,
    preco_venda: 11.50,
    foto: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '9002490100070',
    nome: 'Energético Red Bull Energy Drink 250ml (Gelado)',
    marca: 'Red Bull',
    categoria: 'Bebidas Não Alcoólicas (Sucos, Refrigerantes, Águas)',
    quantidade: 50,
    lote: 'L-RB01',
    validade: '2027-09-15',
    preco_custo: 6.50,
    preco_venda: 10.90,
    foto: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7898901234001',
    nome: 'Saco de Gelo Cubo Filtrado 5kg',
    marca: 'Gelo Cristal',
    categoria: 'Congelados & Pratos Prontos',
    quantidade: 25,
    lote: 'L-GC01',
    validade: '2027-01-01',
    preco_custo: 7.00,
    preco_venda: 14.00,
    foto: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=300&q=80',
    tipoCadastro: 'padrao',
  },
  {
    codigo: '7898901234002',
    nome: 'Carvão Vegetal Especial para Churrasco 3kg',
    marca: 'Bom de Fogo',
    categoria: 'Mercearia / Grãos & Cereais',
    quantidade: 20,
    lote: 'L-CV01',
    validade: '2030-01-01',
    preco_custo: 12.00,
    preco_venda: 21.90,
    foto: 'https://images.unsplash.com/photo-1558030006-450675393462?w=300&q=80',
    tipoCadastro: 'padrao',
  },
];

export default function App() {
  // Congela os parâmetros iniciais da URL para permitir limpar segredos da barra de endereço após leitura
  // Se o usuário abrir o PWA instalado (/) sem query params, restaura o último acesso autorizado salvo no dispositivo
  const initialSearchRef = useRef<string>(
    (() => {
      if (typeof window === 'undefined') return '';
      const rawSearch = window.location.search || '';
      const rawPath = window.location.pathname || '';
      return resolverRotaPersistidaPwa(rawPath, rawSearch, window.localStorage);
    })()
  );
  const urlParamsAtivo = useMemo(
    () => (typeof window !== 'undefined' ? new URLSearchParams(initialSearchRef.current) : null),
    []
  );
  const portalParamAtivo = urlParamsAtivo?.get('portal');
  const painelParamAtivo = urlParamsAtivo?.get('painel');
  const publicLojaSlugAtivo =
    urlParamsAtivo?.get('loja') ||
    urlParamsAtivo?.get('loja_id') ||
    (urlParamsAtivo?.get('delivery') === 'true' || urlParamsAtivo?.get('delivery') === '1' ? 'loja_matriz_01' : null);
  // Link limpo do motoboy: /p/<loja>/<numeroPedido> ou /p/<numeroPedido> (ou ?p=<numeroPedido> / ?e=<numeroPedido>-<codigo>)
  const motoboyPathComLojaMatch =
    typeof window !== 'undefined'
      ? (window.location.pathname || '').match(/^\/p\/([^/]+)\/(\d{1,12})\/?$/)
      : null;
  const motoboyPathMatch =
    typeof window !== 'undefined' && !motoboyPathComLojaMatch
      ? (window.location.pathname || '').match(/^\/p\/(\d{1,12})\/?$/)
      : null;
  const motoboyQueryCurtoMatch = String(urlParamsAtivo?.get('p') || '')
    .trim()
    .match(/^(\d{1,12})$/);
  const motoboyLinkCurtoMatch = String(urlParamsAtivo?.get('e') || '')
    .trim()
    .match(/^(\d{1,12})-([A-Za-z0-9_-]{8,128})$/);
  const isMotoboyUrlFlag = Boolean(
    motoboyPathComLojaMatch ||
      motoboyPathMatch ||
      motoboyQueryCurtoMatch ||
      motoboyLinkCurtoMatch ||
      urlParamsAtivo?.get('motoboy') === '1' ||
      urlParamsAtivo?.get('motoboy') === 'true'
  );
  const motoboyLojaRefParam = motoboyPathComLojaMatch
    ? decodeURIComponent(motoboyPathComLojaMatch[1]).trim()
    : String(urlParamsAtivo?.get('loja') || '').trim();
  const motoboyPedidoParam = motoboyPathComLojaMatch
    ? motoboyPathComLojaMatch[2]
    : motoboyPathMatch
      ? motoboyPathMatch[1]
      : motoboyQueryCurtoMatch
        ? motoboyQueryCurtoMatch[1]
        : motoboyLinkCurtoMatch
          ? motoboyLinkCurtoMatch[1]
          : urlParamsAtivo?.get('pedido');
  const motoboyIdParam = urlParamsAtivo?.get('id') || '';
  const motoboyPayloadQueryParam = urlParamsAtivo?.get('d') || '';
  const tokenUrlRaw = motoboyLinkCurtoMatch
    ? `mto_${motoboyLinkCurtoMatch[2]}`
    : urlParamsAtivo?.get('token');
  const motoboyPedidoScopeKey = motoboyPedidoParam
    ? `${motoboyLojaRefParam ? `${motoboyLojaRefParam.toLowerCase()}_` : ''}${String(Number(motoboyPedidoParam) || motoboyPedidoParam.trim())}`
    : '';
  const chaveCachePedidoMotoboy = motoboyPedidoScopeKey ? `motoboy_pedido_${motoboyPedidoScopeKey}` : '';
  // A. Cardápio Digital Público (Apenas ?loja=slug, sem painel, sem portal e sem token na URL)
  const isModoCliente = Boolean(publicLojaSlugAtivo && !painelParamAtivo && !portalParamAtivo && !tokenUrlRaw && !isMotoboyUrlFlag);
  const chaveTokenSessao =
    portalParamAtivo === 'master'
      ? 'portal_master_token_sessao'
      : isMotoboyUrlFlag && motoboyPedidoScopeKey
        ? `motoboy_token_sessao_${motoboyPedidoScopeKey}`
        : publicLojaSlugAtivo && !isModoCliente
          ? `painel_token_sessao_${publicLojaSlugAtivo.trim().toLowerCase()}`
          : null;
  const isMotoboyLinkLimpoSemToken = Boolean(motoboyPathComLojaMatch || motoboyPathMatch || motoboyQueryCurtoMatch);
  const tokenParamAtivo = (() => {
    if (tokenUrlRaw) return tokenUrlRaw;
    if (isMotoboyLinkLimpoSemToken) return null;
    if (typeof window !== 'undefined' && chaveTokenSessao) {
      try {
        const emSessao = sessionStorage.getItem(chaveTokenSessao);
        if (emSessao) return emSessao;
        return localStorage.getItem(chaveTokenSessao);
      } catch {}
    }
    return null;
  })();

  // Persiste token válido e contexto da rota no dispositivo antes de limpar ?token= da URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (tokenUrlRaw && chaveTokenSessao) {
        sessionStorage.setItem(chaveTokenSessao, tokenUrlRaw);
        safeLocalStorageSet(chaveTokenSessao, tokenUrlRaw);
      }
      if (
        !isMotoboyUrlFlag &&
        (portalParamAtivo === 'master' || (publicLojaSlugAtivo && !isModoCliente && (painelParamAtivo || tokenUrlRaw || tokenParamAtivo)))
      ) {
        const paramsLimpos = new URLSearchParams();
        if (portalParamAtivo) paramsLimpos.set('portal', portalParamAtivo);
        if (publicLojaSlugAtivo) paramsLimpos.set('loja', publicLojaSlugAtivo);
        if (painelParamAtivo || (publicLojaSlugAtivo && portalParamAtivo !== 'master')) {
          paramsLimpos.set('painel', painelParamAtivo || 'admin');
        }
        const searchSalvo = `?${paramsLimpos.toString()}`;
        safeLocalStorageSet('ultimo_acesso_autorizado_v1', searchSalvo);
      }
      const urlAtual = new URL(window.location.href);
      if (urlAtual.searchParams.has('token') || urlAtual.searchParams.has('d') || urlAtual.hash.includes('d=')) {
        urlAtual.searchParams.delete('token');
        urlAtual.searchParams.delete('d');
        const hashLimpo = urlAtual.hash.includes('d=') ? '' : urlAtual.hash;
        const novaUrl = `${urlAtual.pathname}${urlAtual.search}${hashLimpo}`;
        window.history.replaceState({}, '', novaUrl || '/');
      }
    } catch {}
  }, [tokenUrlRaw, tokenParamAtivo, chaveTokenSessao, isMotoboyUrlFlag, isModoCliente, portalParamAtivo, painelParamAtivo, publicLojaSlugAtivo]);

  // D. Link Secreto do Dono (?portal=master&token=...) validado exclusivamente no servidor (/api/auth + cookie HttpOnly)
  const isTentativaPortalMaster = portalParamAtivo === 'master';
  const [masterAutorizadoServidor, setMasterAutorizadoServidor] = useState<boolean>(false);
  const [checandoMasterServidor, setChecandoMasterServidor] = useState<boolean>(isTentativaPortalMaster);
  const [erroRedeRota, setErroRedeRota] = useState<boolean>(false);
  const [tentativaRevalidarRota, setTentativaRevalidarRota] = useState<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onVoltarOnline = () => {
      if (erroRedeRota) {
        setTentativaRevalidarRota((n) => n + 1);
      }
    };
    window.addEventListener('online', onVoltarOnline);
    return () => window.removeEventListener('online', onVoltarOnline);
  }, [erroRedeRota]);

  useEffect(() => {
    if (!isTentativaPortalMaster) return;
    let ativo = true;
    setChecandoMasterServidor(true);
    setErroRedeRota(false);
    const tokenMasterValidar = tokenUrlRaw || tokenParamAtivo;
    validarSessaoMasterServidor(tokenMasterValidar)
      .then((res) => {
        if (!ativo) return;
        setMasterAutorizadoServidor(Boolean(res?.validado));
        if (!res?.validado && res?.erroRede) {
          setErroRedeRota(true);
        }
      })
      .catch(() => {
        if (ativo) {
          setMasterAutorizadoServidor(false);
          setErroRedeRota(true);
        }
      })
      .finally(() => {
        if (ativo) setChecandoMasterServidor(false);
      });
    return () => {
      ativo = false;
    };
  }, [isTentativaPortalMaster, tokenUrlRaw, tokenParamAtivo, tentativaRevalidarRota]);

  const isPortalMasterRoute = Boolean(isTentativaPortalMaster && masterAutorizadoServidor);

  // B2. Links exclusivos da loja (?loja=slug&painel=admin|caixa|garcom|cozinha&token=...) validados no servidor
  const isTentativaPainelLoja = Boolean(
    publicLojaSlugAtivo &&
      !isModoCliente &&
      !isTentativaPortalMaster &&
      !isMotoboyUrlFlag &&
      (painelParamAtivo || tokenParamAtivo)
  );
  const [painelAutorizadoServidor, setPainelAutorizadoServidor] = useState<{
    loja: Supermercado;
    papelPermitido: string;
  } | null>(null);
  const [painelFallbackLocal, setPainelFallbackLocal] = useState<boolean>(false);
  const [checandoPainelServidor, setChecandoPainelServidor] = useState<boolean>(isTentativaPainelLoja);

  useEffect(() => {
    if (!isTentativaPainelLoja || !publicLojaSlugAtivo) return;
    let ativo = true;
    setChecandoPainelServidor(true);
    setErroRedeRota(false);
    const tokenParaValidar = tokenUrlRaw || tokenParamAtivo;
    validarPainelLojaServidor(publicLojaSlugAtivo, tokenParaValidar)
      .then((res) => {
        if (!ativo) return;
        if (res.fallbackLocal) {
          setPainelFallbackLocal(true);
          setPainelAutorizadoServidor(null);
          return;
        }
        if (res.validado && res.loja) {
          setPainelFallbackLocal(false);
          setErroRedeRota(false);
          setPainelAutorizadoServidor({
            loja: res.loja,
            papelPermitido: res.papelPermitido || 'admin',
          });
          setSupermercadoAtual(res.loja.id);
          setNomeSupermercadoAtivo(res.loja.nome);
          safeLocalStorageSet('supermercadoAtualId', res.loja.id);
          safeLocalStorageSet('supermercadoNome', res.loja.nome);
          if (tokenParaValidar) {
            safeLocalStorageSet(`painel_token_sessao_${res.loja.id.trim().toLowerCase()}`, tokenParaValidar);
          }
          safeLocalStorageSet(
            'ultimo_acesso_autorizado_v1',
            `?loja=${encodeURIComponent(res.loja.id)}&painel=${encodeURIComponent(painelParamAtivo || res.papelPermitido || 'admin')}`
          );
          setListaSupermercados((prev) => {
            const idx = prev.findIndex((l) => l.id === res.loja!.id);
            if (idx === -1) return [...prev, res.loja!];
            const atual = prev[idx];
            const mesclada = { ...atual, ...res.loja! };
            const copia = [...prev];
            copia[idx] = mesclada;
            return copia;
          });
        } else if (res.erroRede) {
          const jaAutenticadoLocal =
            typeof window !== 'undefined' && localStorage.getItem('usuario_autenticado') === 'true';
          if (jaAutenticadoLocal && tokenParaValidar) {
            setPainelFallbackLocal(true);
          } else {
            setPainelFallbackLocal(false);
            setErroRedeRota(true);
          }
          setPainelAutorizadoServidor(null);
        } else {
          setPainelFallbackLocal(false);
          setPainelAutorizadoServidor(null);
        }
      })
      .catch(() => {
        if (ativo) {
          const jaAutenticadoLocal =
            typeof window !== 'undefined' && localStorage.getItem('usuario_autenticado') === 'true';
          if (jaAutenticadoLocal && tokenParaValidar) {
            setPainelFallbackLocal(true);
          } else {
            setPainelFallbackLocal(false);
            setErroRedeRota(true);
          }
          setPainelAutorizadoServidor(null);
        }
      })
      .finally(() => {
        if (ativo) setChecandoPainelServidor(false);
      });
    return () => {
      ativo = false;
    };
  }, [isTentativaPainelLoja, publicLojaSlugAtivo, painelParamAtivo, tokenUrlRaw, tokenParamAtivo, tentativaRevalidarRota]);

  // C. Link Exclusivo do Entregador/Motoboy (?motoboy=1&pedido=1042&token=mto_...#d=...)
  const isMotoboyRoute = isMotoboyUrlFlag;
  const motoboyTokenParam = tokenParamAtivo;
  const motoboyHashInicialRef = useRef<string>(
    motoboyPayloadQueryParam || (typeof window !== 'undefined' ? window.location.hash || '' : '')
  );
  const [pedidoMotoboyRemoto, setPedidoMotoboyRemoto] = useState<PedidoDelivery | null>(null);
  const [lojaMotoboyRemota, setLojaMotoboyRemota] = useState<Supermercado | null>(null);
  const [buscandoPedidoMotoboy, setBuscandoPedidoMotoboy] = useState<boolean>(() =>
    Boolean(isMotoboyRoute && motoboyPedidoParam)
  );
  const [motoboyErroServidor, setMotoboyErroServidor] = useState<{
    expirado?: boolean;
    cancelado?: boolean;
    erro?: string;
  } | null>(null);

  useEffect(() => {
    if (!isMotoboyRoute || !motoboyPedidoParam) return;
    let ativo = true;
    setBuscandoPedidoMotoboy(true);
    setMotoboyErroServidor(null);

    buscarPedidoMotoboyServidor(motoboyPedidoParam, motoboyTokenParam || '', motoboyIdParam, motoboyLojaRefParam)
      .then(async (resSrv) => {
        if (!ativo) return;
        if (resSrv.sucesso && resSrv.pedido) {
          setPedidoMotoboyRemoto(resSrv.pedido);
          setMotoboyErroServidor(null);
          if (resSrv.loja) {
            setLojaMotoboyRemota(resSrv.loja as Supermercado);
          }
          try {
            if (chaveCachePedidoMotoboy) {
              localStorage.setItem(chaveCachePedidoMotoboy, JSON.stringify(resSrv.pedido));
            }
            if (resSrv.pedido.motoboyToken && chaveTokenSessao) {
              sessionStorage.setItem(chaveTokenSessao, resSrv.pedido.motoboyToken);
              localStorage.setItem(chaveTokenSessao, resSrv.pedido.motoboyToken);
            }
          } catch {}
          return;
        }

        if (resSrv.expirado || resSrv.cancelado) {
          setPedidoMotoboyRemoto(null);
          setMotoboyErroServidor({
            expirado: resSrv.expirado,
            cancelado: resSrv.cancelado,
            erro: resSrv.erro,
          });
          try {
            if (chaveCachePedidoMotoboy) {
              localStorage.removeItem(chaveCachePedidoMotoboy);
            }
          } catch {}
          return;
        }

        try {
          const rawLocal = chaveCachePedidoMotoboy ? localStorage.getItem(chaveCachePedidoMotoboy) : null;
          if (rawLocal) {
            const parsed = JSON.parse(rawLocal) as PedidoDelivery;
            if (
              parsed &&
              Boolean(parsed.motoboyToken) &&
              (!motoboyTokenParam || parsed.motoboyToken === motoboyTokenParam) &&
              (!parsed.motoboyTokenExpiraEm || parsed.motoboyTokenExpiraEm > Date.now())
            ) {
              setPedidoMotoboyRemoto(parsed);
              setMotoboyErroServidor(null);
              return;
            }
          }
        } catch {}

        try {
          const ped = await buscarPedidoDeliveryPorTokenFirestore(motoboyPedidoParam, motoboyTokenParam);
          if (!ativo) return;
          if (ped) {
            setPedidoMotoboyRemoto(ped);
            setMotoboyErroServidor(null);
            try {
              localStorage.setItem(`motoboy_pedido_${ped.numeroPedido}`, JSON.stringify(ped));
            } catch {}
            return;
          }
        } catch {}

        // Fallback final autossuficiente: decodifica payload #d= embutido no link enviado pelo WhatsApp
        const decodificadoHash = decodificarPayloadMotoboyUrl(
          motoboyHashInicialRef.current,
          motoboyPedidoParam,
          motoboyTokenParam
        );
        if (decodificadoHash?.pedido) {
          setPedidoMotoboyRemoto(decodificadoHash.pedido);
          if (decodificadoHash.loja) {
            setLojaMotoboyRemota(decodificadoHash.loja as Supermercado);
          }
          setMotoboyErroServidor(null);
          try {
            localStorage.setItem(
              `motoboy_pedido_${decodificadoHash.pedido.numeroPedido}`,
              JSON.stringify(decodificadoHash.pedido)
            );
          } catch {}
          return;
        }

        setPedidoMotoboyRemoto(null);
        setMotoboyErroServidor({
          erro: resSrv.erro || 'Link de entrega não encontrado.',
        });
      })
      .catch(async () => {
        if (!ativo) return;
        const decodificadoHash = decodificarPayloadMotoboyUrl(
          motoboyHashInicialRef.current,
          motoboyPedidoParam,
          motoboyTokenParam
        );
        if (decodificadoHash?.pedido) {
          setPedidoMotoboyRemoto(decodificadoHash.pedido);
          if (decodificadoHash.loja) {
            setLojaMotoboyRemota(decodificadoHash.loja as Supermercado);
          }
          setMotoboyErroServidor(null);
          try {
            localStorage.setItem(
              `motoboy_pedido_${decodificadoHash.pedido.numeroPedido}`,
              JSON.stringify(decodificadoHash.pedido)
            );
          } catch {}
          return;
        }
        try {
          const ped = await buscarPedidoDeliveryPorTokenFirestore(motoboyPedidoParam, motoboyTokenParam);
          if (ativo && ped) {
            setPedidoMotoboyRemoto(ped);
            setMotoboyErroServidor(null);
            return;
          }
        } catch {}
        if (ativo) {
          setPedidoMotoboyRemoto(null);
          setMotoboyErroServidor({ erro: 'Falha de conexão ao validar o link. Tente novamente.' });
        }
      })
      .finally(() => {
        if (ativo) setBuscandoPedidoMotoboy(false);
      });
    return () => {
      ativo = false;
    };
  }, [isMotoboyRoute, motoboyPedidoParam, motoboyTokenParam]);

  // Resolução determinística do ID e Nome da loja por slug a partir dos dados locais
  const resolverIdLojaPorSlug = (slugOuId: string | null): string | null => {
    if (!slugOuId) return null;
    const sLimpo = slugOuId.trim().toLowerCase();
    try {
      const salvo = typeof window !== 'undefined' ? localStorage.getItem('lista_supermercados_app') : null;
      if (salvo) {
        const lojas: any[] = JSON.parse(salvo);
        const enc = lojas.find(
          (l) =>
            String(l.id || '').toLowerCase() === sLimpo ||
            (l.slug && String(l.slug).toLowerCase() === sLimpo) ||
            normalizarSlugLoja(l.nome) === sLimpo ||
            (sLimpo === 'loja-centro' && l.id === 'loja_matriz_01')
        );
        if (enc) return enc.id;
      }
    } catch {}
    if (sLimpo === 'loja-centro') return 'loja_matriz_01';
    return slugOuId;
  };

  const idLojaUrlResolvida = resolverIdLojaPorSlug(publicLojaSlugAtivo);

  // Global & Store States
  const [supermercadoAtual, setSupermercadoAtual] = useState<string>(() => {
    if (idLojaUrlResolvida) {
      return idLojaUrlResolvida;
    }
    return (typeof window !== 'undefined' ? localStorage.getItem('supermercadoAtualId') : null) || '';
  });
  const [nomeSupermercadoAtivo, setNomeSupermercadoAtivo] = useState<string>(() => {
    if (idLojaUrlResolvida) {
      try {
        const salvo = typeof window !== 'undefined' ? localStorage.getItem('lista_supermercados_app') : null;
        if (salvo) {
          const lojas: any[] = JSON.parse(salvo);
          const enc = lojas.find((l) => l.id === idLojaUrlResolvida);
          if (enc?.nome) return enc.nome;
        }
      } catch {}
    }
    return (typeof window !== 'undefined' ? localStorage.getItem('supermercadoNome') : null) || '';
  });

  const [totalProdutosCadastrados, setTotalProdutosCadastrados] = useState<number>(() => {
    try {
      const salvo = localStorage.getItem('total_produtos_catalogo_banco');
      if (salvo && !isNaN(Number(salvo)) && Number(salvo) > 0) {
        return Number(salvo);
      }
      return 14207;
    } catch {
      return 14207;
    }
  });

  const [catalogoGlobal, setCatalogoGlobal] = useState<ProdutoCatalogo[]>(() => {
    const salvo = localStorage.getItem('catalogoGlobalFirebase');
    let listaBase: ProdutoCatalogo[] = [];
    if (salvo) {
      try {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed) && parsed.length > 0) {
          listaBase = parsed;
        }
      } catch (e) {}
    }
    // Garante que o catálogo oficial Ambev, Mix Adega, Mix Zé Delivery, Chopp Brahma Express, Bebidas Rissul, Coca-Cola FEMSA e Salgadinhos Cosmos estejam presentes
    const { catalogoCompleto: comAmbev } = garantirCatalogoAmbevNoBancoGlobal(listaBase);
    const { catalogoCompleto: comAdega } = garantirCatalogoAdegaNoBancoGlobal(comAmbev);
    const { catalogoCompleto: comZe } = garantirCatalogoZeDeliveryNoBancoGlobal(comAdega);
    const { catalogoCompleto: comChopp } = garantirCatalogoChoppBrahmaNoBancoGlobal(comZe);
    const { catalogoCompleto: comRissul } = garantirCatalogoRissulNoBancoGlobal(comChopp);
    const { catalogoCompleto: comCoca } = garantirCatalogoCocaColaNoBancoGlobal(comRissul);
    const { catalogoCompleto } = garantirCatalogoSalgadinhosNoBancoGlobal(comCoca);
    try {
      localStorage.setItem('catalogoGlobalFirebase', JSON.stringify(catalogoCompleto));
    } catch (e) {}
    return catalogoCompleto;
  });

  const [carregandoEstoqueInicial, setCarregandoEstoqueInicial] = useState<boolean>(() => {
    try {
      const currentStoreId = typeof window !== 'undefined' ? (localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01') : 'loja_matriz_01';
      const salvo = typeof window !== 'undefined' ? localStorage.getItem(`estoque_${currentStoreId}`) : null;
      if (!salvo) return true;
      const parsed = JSON.parse(salvo);
      // Se tiver apenas o mock demo antigo de carvão/costela, trata como carregando
      if (Array.isArray(parsed) && parsed.some((p: any) => p.codigo === '7898901234002' || p.nome === 'Carvão Vegetal Especial para Churrasco 3kg')) {
        return true;
      }
      return false;
    } catch {
      return true;
    }
  });

  const [estoque, setEstoque] = useState<ItemEstoque[]>(() => {
    const currentStoreId = typeof window !== 'undefined' ? (localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01') : 'loja_matriz_01';
    const salvo = typeof window !== 'undefined' ? localStorage.getItem(`estoque_${currentStoreId}`) : null;
    if (salvo) {
      try {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Descarta mock demo antigo de carvão/costela para não piscar fotos erradas
          const isMockDemo = parsed.some((p: any) => p.codigo === '7898901234002' || p.nome === 'Carvão Vegetal Especial para Churrasco 3kg');
          if (!isMockDemo) {
            return parsed.map(sanitizarItemEstoque);
          }
        }
      } catch (e) {}
    }
    // Inicia vazio para aguardar o Firebase carregar os produtos reais da loja
    return [];
  });

  // UI Search & Navigation States
  const [busca, setBusca] = useState<string>('');
  const [menuAtivo, setMenuAtivo] = useState<boolean>(false);
  const [grupoMenuAberto, setGrupoMenuAberto] = useState<string | null>(() => {
    try {
      return localStorage.getItem('menu_grupo_aberto') || 'caixa';
    } catch {
      return 'caixa';
    }
  });
  const [linkCardapioCopiadoMenu, setLinkCardapioCopiadoMenu] = useState<boolean>(false);

  const alternarGrupoMenu = (grupo: string) => {
    setGrupoMenuAberto((prev) => {
      const proximo = prev === grupo ? null : grupo;
      try {
        localStorage.setItem('menu_grupo_aberto', proximo || '');
      } catch {}
      return proximo;
    });
  };

  // Scanner States (Câmera & Leitor Físico USB/Bluetooth)
  const [leitorAtivo, setLeitorAtivo] = useState<boolean>(false);
  const [destinoLeitor, setDestinoLeitor] = useState<'busca' | 'cadastro' | 'lote' | 'relatorio' | 'carrinho'>('carrinho');
  const [processandoOCR, setProcessandoOCR] = useState<boolean>(false);
  const [ultimoItemBipadoToast, setUltimoItemBipadoToast] = useState<string>('');
  const [ultimoItemScaneadoInfo, setUltimoItemScaneadoInfo] = useState<{
    nome: string;
    codigo: string;
    preco: number;
    quantidadeNoCarrinho: number;
    estoqueDisponivel: number;
    status: 'sucesso' | 'erro' | 'aviso';
    mensagem?: string;
    timestamp: number;
  } | null>(null);
  const [lanternaAtiva, setLanternaAtiva] = useState<boolean>(false);
  const [zoomNivel, setZoomNivel] = useState<number>(1);
  const ultimoCodigoLidoRef = useRef<{ codigo: string; timestamp: number }>({ codigo: '', timestamp: 0 });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const frameScanIntervalRef = useRef<any>(null);
  const destinoLeitorRef = useRef<string>(destinoLeitor);

  useEffect(() => {
    destinoLeitorRef.current = destinoLeitor;
  }, [destinoLeitor]);

  // Carrega fotos cacheadas no IndexedDB (armazenamento persistente imune a QuotaExceededError do localStorage)
  useEffect(() => {
    const aplicarFotosDoCache = (mapaImagens?: Map<string, string>) => {
      setCatalogoGlobal((prev) => {
        let alterou = false;
        const novo = prev.map((p) => {
          if (!p.imagem && p.codigo) {
            const fotoCache = mapaImagens?.get(p.codigo) || obterFotoCache(p.codigo);
            if (fotoCache) {
              alterou = true;
              return { ...p, imagem: fotoCache };
            }
          }
          return p;
        });
        return alterou ? novo : prev;
      });

      setEstoque((prev) => {
        let alterou = false;
        const novo = prev.map((it) => {
          if (!it.foto && it.codigo) {
            const fotoCache = mapaImagens?.get(it.codigo) || obterFotoCache(it.codigo);
            if (fotoCache) {
              alterou = true;
              return { ...it, foto: fotoCache };
            }
          }
          return it;
        });
        return alterou ? novo : prev;
      });
    };

    obterTodasImagensIndexedDB()
      .then((mapaImagens) => {
        if (mapaImagens && mapaImagens.size > 0) {
          aplicarFotosDoCache(mapaImagens);
        }
      })
      .catch((e) => console.warn('Aviso ao sincronizar fotos do IndexedDB:', e));

    const unsubscribeCache = subscreverCacheImagens(() => {
      aplicarFotosDoCache();
    });

    return () => {
      unsubscribeCache();
    };
  }, []);

  // Screen Persistence on Reload/Refresh (O PDV é sempre a tela principal inicial)
  const telaSalvaInicial = (() => {
    try {
      const salva = localStorage.getItem('tela_ativa_sistema') || '';
      if (salva === 'relatorio_catalogo' || salva === 'modal_devedores') {
        localStorage.removeItem('tela_ativa_sistema');
        return '';
      }
      return salva;
    } catch {
      return '';
    }
  })();

  // Modals visibility (o PDV é sempre a tela inicial, nunca abre direto em cadastro/configuração)
  const [modalSupermercadoVisivel, setModalSupermercadoVisivel] = useState<boolean>(false);
  const [modalCadastroVisivel, setModalCadastroVisivel] = useState<boolean>(false);
  const [continuarCadastrandoAposSalvar, setContinuarCadastrandoAposSalvar] = useState<boolean>(true);
  const [abasAbertas, setAbasAbertas] = useState<(
    | 'cadastro'
    | 'caixa'
    | 'relatorios'
    | 'delivery'
    | 'devedores'
    | 'master'
    | 'estoque'
    | 'graficos'
    | 'historico_vendas'
    | 'equipe'
    | 'etiquetas'
    | 'xml'
    | 'manual'
    | 'notificacoes'
    | 'whatsapp'
    | 'catalogo'
    | 'comandas'
    | 'fiscal'
    | 'despesas'
  )[]>([]);
  const [modalPesquisaCatalogoVisivel, setModalPesquisaCatalogoVisivel] = useState<boolean>(false);
  const [modalVendaVisivel, setModalVendaVisivel] = useState<boolean>(false);
  const [modalNotificacoesVisivel, setModalNotificacoesVisivel] = useState<boolean>(() => {
    return telaSalvaInicial.startsWith('modal_notificacoes_');
  });
  const [abaNotificacoesInicial, setAbaNotificacoesInicial] = useState<'estoque_baixo' | 'validade' | 'boletos' | 'resumo'>(() => {
    if (telaSalvaInicial === 'modal_notificacoes_validade') return 'validade';
    if (telaSalvaInicial === 'modal_notificacoes_boletos') return 'boletos';
    if (telaSalvaInicial === 'modal_notificacoes_resumo') return 'resumo';
    return 'estoque_baixo';
  });
  const [modalDespesasVisivel, setModalDespesasVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_despesas';
  });
  const [filtroInicialDespesas, setFiltroInicialDespesas] = useState<FiltroStatusDespesasModal>('todos');
  const [ultimoBipDespesas, setUltimoBipDespesas] = useState<{
    codigo: string;
    timestamp: number;
    targetId?: string | null;
    preValue?: string | null;
  } | null>(null);

  const serializarDespesasParaCacheLocal = (lista: DespesaLoja[]): string =>
    JSON.stringify(
      lista.map((item) => {
        if (!item || !item.fotoBoleto) return item;
        const copia = { ...item };
        delete copia.fotoBoleto;
        return copia;
      })
    );

  // User-Defined Low Stock Reorder Threshold
  const [limiarEstoqueMinimo, setLimiarEstoqueMinimo] = useState<number>(() => {
    const currentStoreId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
    const salvo = localStorage.getItem(`limiar_estoque_minimo_${currentStoreId}`);
    return salvo ? parseInt(salvo, 10) || 5 : 5;
  });

  // Full Screen Report
  const [relatorioCheioVisivel, setRelatorioCheioVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'relatorio_estoque';
  });
  const [modoRelatorioAtual, setModoRelatorioAtual] = useState<'estoque'>('estoque');
  const [buscaRelatorio, setBuscaRelatorio] = useState<string>(() => {
    try {
      const salva = localStorage.getItem('busca_relatorio_salva') || '';
      if (salva.toLowerCase().includes('rodrigo.souza') || salva.toLowerCase() === 'rodrigo') {
        localStorage.removeItem('busca_relatorio_salva');
        return '';
      }
      return salva;
    } catch {
      return '';
    }
  });
  const [consultandoEAN, setConsultandoEAN] = useState<boolean>(false);

  // Supermarket Form & Store List
  const [listaSupermercados, setListaSupermercados] = useState<Supermercado[]>(() => {
    const salvo = localStorage.getItem('lista_supermercados_app');
    if (salvo !== null && salvo !== undefined) {
      try {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((l: Supermercado) => garantirTokensLoja(l));
        }
      } catch (e) {}
    }
    return [];
  });
  const [lojaEditandoId, setLojaEditandoId] = useState<string | null>(null);
  const [buscaLoja, setBuscaLoja] = useState<string>('');
  const [senhasVisiveisLista, setSenhasVisiveisLista] = useState<Record<string, boolean>>({});
  const [linkCopiadoFeedback, setLinkCopiadoFeedback] = useState<string | null>(null);

  const [abaDonaApp, setAbaDonaApp] = useState<'supermercados' | 'banco_dados'>(() => {
    return telaSalvaInicial === 'modal_banco_dados_master' ? 'banco_dados' : 'supermercados';
  });
  const [modulosLojaExpandidos, setModulosLojaExpandidos] = useState<boolean>(false);
  const [buscaMasterBd, setBuscaMasterBd] = useState<string>('');
  const [filtroMasterOrigem, setFiltroMasterOrigem] = useState<'todos' | 'catalogo' | 'estoque'>('todos');
  const [paginaMasterBd, setPaginaMasterBd] = useState<number>(1);
  const [lojaInspecionadaMasterId, setLojaInspecionadaMasterId] = useState<string>('');
  const [estoqueLojaMaster, setEstoqueLojaMaster] = useState<ItemEstoque[]>([]);
  const [carregandoEstoqueLojaMaster, setCarregandoEstoqueLojaMaster] = useState<boolean>(false);
  const [msgConversaoMaster, setMsgConversaoMaster] = useState<string>('');
  const [modalConverterSemCodigo, setModalConverterSemCodigo] = useState<{
    lojaId: string;
    lojaNome: string;
    item: ItemEstoque;
    lotesCount: number;
    totalUnidades: number;
    codigoOrigem: string;
    novoCodigo: string;
    prefixoSelecionado: string;
    estoqueIlimitado: boolean;
    removerDoCatalogoGlobal: boolean;
    mesclarComExistenteCodigo: string | null;
    outrasLojasCount: number | null;
    existeNoCatalogoGlobal: boolean;
    salvando: boolean;
    erro: string;
  } | null>(null);
  const [limiteRelatorioCatalogo, setLimiteRelatorioCatalogo] = useState<number>(50);

  // Carregamento progressivo sob demanda na rolagem (Lazy Load / Infinite Scroll) do PDV
  const [limiteVisivelPdv, setLimiteVisivelPdv] = useState<number>(60);
  const sentinelaScrollPdvRef = useRef<HTMLDivElement | null>(null);

  const [regLojaNome, setRegLojaNome] = useState<string>('');
  const [regLojaCnpj, setRegLojaCnpj] = useState<string>('');
  const [regLojaSenha, setRegLojaSenha] = useState<string>('');
  const [regLojaConfirmarSenha, setRegLojaConfirmarSenha] = useState<string>('');
  const [lojaGerenciandoSenha, setLojaGerenciandoSenha] = useState<Supermercado | null>(null);
  const [modalAuditoriaLoginVisivel, setModalAuditoriaLoginVisivel] = useState<boolean>(false);
  const [sessoesAtivasMaster, setSessoesAtivasMaster] = useState<SessaoAtivaDoc[]>([]);
  const [agoraPresencaMs, setAgoraPresencaMs] = useState<number>(() => Date.now());
  const [popoverPresencaLojasVisivel, setPopoverPresencaLojasVisivel] = useState<boolean>(false);
  const popoverPresencaRef = useRef<HTMLDivElement | null>(null);
  const [regLojaLimiteCaixas, setRegLojaLimiteCaixas] = useState<number>(5);
  const [regLojaLimiteSupervisores, setRegLojaLimiteSupervisores] = useState<number>(2);
  const [regLojaPermissoes, setRegLojaPermissoes] = useState<PermissoesLoja>(PERMISSOES_LOJA_PADRAO);
  const [regLojaSegmento, setRegLojaSegmento] = useState<SegmentoLoja>('adega_bebidas');
  const [senhaVisivel, setSenhaVisivel] = useState<boolean>(false);
  const [msgRegLoja, setMsgRegLoja] = useState<React.ReactNode>('');

  // Active User Profile & Session State (Preservação estrita da sessão no F5)
  const [telaLoginVisivel, setTelaLoginVisivel] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const isPublicDelivery =
        urlParams.get('delivery') === 'true' ||
        urlParams.get('delivery') === '1' ||
        urlParams.get('cardapio') === 'true' ||
        urlParams.get('cardapio') === '1' ||
        urlParams.get('loja') ||
        urlParams.get('loja_id') ||
        window.location.hash.includes('cardapio') ||
        window.location.hash.includes('delivery');
      const painelParam = urlParams.get('painel');
      const portalParam = urlParams.get('portal');
      const tokenParam = urlParams.get('token');
      const isStoreRoute = Boolean(urlParams.get('loja') || urlParams.get('loja_id'));

      // Se for apenas o cardápio público do cliente, abre diretamente sem login
      if (isPublicDelivery && !painelParam && !portalParam && !tokenParam) {
        return false;
      }

      const isAutenticadoUrl = localStorage.getItem('usuario_autenticado') === 'true';
      const perfilSalvoUrl = localStorage.getItem('perfilAtivoTipo');

      // SE JÁ ESTÁ AUTENTICADO NO NAVEGADOR: PRESERVA A SESSÃO NO F5!
      if (isAutenticadoUrl && perfilSalvoUrl) {
        // Se entrou pelo portal master do Dono (?portal=master):
        if (portalParam === 'master') {
          return perfilSalvoUrl !== 'dona_app';
        }

        // Se entrou por link de loja:
        if (isStoreRoute) {
          const sessaoLojaAba = sessionStorage.getItem('sessao_loja_ativa');
          // Só exige login se for uma aba recém-aberta e o perfil for 'dona_app'
          if (perfilSalvoUrl === 'dona_app' && !sessaoLojaAba) {
            return true;
          }
          return false;
        }

        // Sessão geral preservada sem pedir senha
        return false;
      }

      if (portalParam === 'master' || painelParam) {
        return true;
      }
    }

    const isAutenticado = typeof window !== 'undefined' && localStorage.getItem('usuario_autenticado') === 'true';
    const perfilSalvo = typeof window !== 'undefined' ? localStorage.getItem('perfilAtivoTipo') : null;
    return !isAutenticado || !perfilSalvo;
  });
  const [sessaoServidorVerificada, setSessaoServidorVerificada] = useState<boolean>(false);

  const [perfilAtivo, setPerfilAtivo] = useState<'dona_app' | 'admin_loja' | 'caixa'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const isStoreRoute = Boolean(urlParams.get('loja') || urlParams.get('loja_id'));
      const portalParam = urlParams.get('portal');
      const perfilSalvo = localStorage.getItem('perfilAtivoTipo');
      const isAutenticado = localStorage.getItem('usuario_autenticado') === 'true';

      // Se entrou por um link de loja e não é o portal master:
      if (isStoreRoute && portalParam !== 'master') {
        // NUNCA aceita 'dona_app'
        if (isAutenticado && (perfilSalvo === 'admin_loja' || perfilSalvo === 'caixa')) {
          return perfilSalvo;
        }
        return 'admin_loja';
      }

      if (portalParam === 'master') {
        return 'dona_app';
      }

      if (isAutenticado && perfilSalvo) {
        return perfilSalvo as any;
      }
    }
    return 'caixa';
  });
  const [operadorAtivoId, setOperadorAtivoId] = useState<string | null>(() => {
    const isAutenticado = localStorage.getItem('usuario_autenticado') === 'true';
    if (!isAutenticado) return null;
    return localStorage.getItem('operadorAtivoId') || null;
  });
  const [firebaseAuthUid, setFirebaseAuthUid] = useState<string | null>(() =>
    auth?.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null
  );
  const [firebaseAuthEhMaster, setFirebaseAuthEhMaster] = useState<boolean | null>(null);
  const [firebaseAuthRoleAtual, setFirebaseAuthRoleAtual] = useState<string>('');
  const [erroSyncRelatorios, setErroSyncRelatorios] = useState<string | null>(null);
  const tentouRenovarAuthRef = useRef<boolean>(false);
  const sessaoRegistradaFirestoreRef = useRef<boolean>(true);

  const montarDiagnosticoPermissaoFirestore = async (
    colecao: string,
    err?: any
  ): Promise<string> => {
    const cod = err?.code || err?.message || 'permission-denied';
    const ultimoErroAuth = obterUltimoErroFirebaseAuth();
    const u = auth?.currentUser;
    const projectId = auth?.app?.options?.projectId || 'desconhecido';
    if (!u) {
      return `Permissão negada ao ler ${colecao} na nuvem (${cod}). Firebase Auth sem usuário autenticado (projeto=${projectId}${ultimoErroAuth ? `; motivo auth: ${ultimoErroAuth}` : '; possível ausência ou erro em FIREBASE_SERVICE_ACCOUNT_JSON na Vercel'}). Clique em "Refazer Login".`;
    }
    if (u.isAnonymous) {
      return `Permissão negada ao ler ${colecao} na nuvem (${cod}). Sessão anônima residual ativa (uid=${u.uid}, projeto=${projectId}). Clique em "Refazer Login" para autenticar com Custom Token.`;
    }
    try {
      const resToken = await u.getIdTokenResult();
      const claims = resToken?.claims || {};
      const role = String(claims.role || 'ausente');
      const isMaster = claims.is_master === true ? 'true' : String(claims.is_master ?? 'ausente');
      const lojaClaim = String(claims.lojaId || 'ausente');
      const provider = String(resToken?.signInProvider || 'desconhecido');
      return `Permissão negada ao ler ${colecao} na nuvem (${cod}). [uid=${u.uid}, provider=${provider}, role=${role}, is_master=${isMaster}, lojaId=${lojaClaim}, projeto=${projectId}${ultimoErroAuth ? `, erroAuth=${ultimoErroAuth}` : ''}]. Confirme se firestore.rules.strict foi publicado neste projeto (${projectId}).`;
    } catch (tokenErr: any) {
      return `Permissão negada ao ler ${colecao} na nuvem (${cod}). Usuário ${u.uid} sem claims legíveis (${tokenErr?.message || 'erro token'}). Clique em "Refazer Login".`;
    }
  };

  useEffect(() => {
    if (!auth) return;
    let ativo = true;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (!ativo) return;
      const uidValido = u && !u.isAnonymous ? u.uid : null;
      setFirebaseAuthUid(uidValido);
      if (uidValido && u) {
        tentouRenovarAuthRef.current = false;
        setErroSyncRelatorios(null);
        u.getIdTokenResult()
          .then((resToken) => {
            if (!ativo) return;
            const claims = (resToken?.claims || {}) as Record<string, unknown>;
            setFirebaseAuthEhMaster(tokenFirebasePertenceAoMaster(claims));
            setFirebaseAuthRoleAtual(String(claims.role || ''));
          })
          .catch(() => {
            if (!ativo) return;
            setFirebaseAuthEhMaster(false);
            setFirebaseAuthRoleAtual('');
          });
      } else {
        setFirebaseAuthEhMaster(false);
        setFirebaseAuthRoleAtual('');
      }
    });
    return () => {
      ativo = false;
      unsubAuth();
    };
  }, []);

  const conflitoSessaoMasterComLoja =
    perfilAtivo === 'dona_app' &&
    !painelFallbackLocal &&
    Boolean(firebaseAuthUid) &&
    firebaseAuthEhMaster === false;
  const [sessaoTokenAtivo, setSessaoTokenAtivo] = useState<string>(() => {
    const isAutenticado = localStorage.getItem('usuario_autenticado') === 'true';
    if (!isAutenticado) return '';
    return localStorage.getItem('sessao_ativa_token') || '';
  });
  const [avisoDesconectadoMultiAparelho, setAvisoDesconectadoMultiAparelho] = useState<string | null>(null);

  // Modals: Termo de Concordância, Credenciais do Dono & Manual do Usuário
  const [modalTermoVisivel, setModalTermoVisivel] = useState<boolean>(false);
  const [termoApenasLeitura, setTermoApenasLeitura] = useState<boolean>(false);
  const [modalCredenciaisDonoVisivel, setModalCredenciaisDonoVisivel] = useState<boolean>(false);
  const [modalManualVisivel, setModalManualVisivel] = useState<boolean>(false);
  const [filaOfflineStats, setFilaOfflineStats] = useState(() => obterEstatisticasFilaOffline());

  // Operators / Cashiers List (Per Store)
  const [listaOperadores, setListaOperadores] = useState<OperadorCaixa[]>(() => {
    const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
    const salvo = localStorage.getItem(`operadores_caixa_${storeId}`);
    if (salvo) {
      try {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Operator Modal & Form States
  const [modalOperadoresVisivel, setModalOperadoresVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_operadores';
  });
  const [opEditandoId, setOpEditandoId] = useState<string | null>(null);
  const [regOpNome, setRegOpNome] = useState<string>('');
  const [regOpCpf, setRegOpCpf] = useState<string>('');
  const [regOpSenha, setRegOpSenha] = useState<string>('');
  const [mostrarSenhaCadOp, setMostrarSenhaCadOp] = useState<boolean>(false);
  const [mostrarSenhaOpModal, setMostrarSenhaOpModal] = useState<boolean>(false);
  const [regOpConfirmarSenha, setRegOpConfirmarSenha] = useState<string>('');
  const [operadorAlterandoSenha, setOperadorAlterandoSenha] = useState<OperadorCaixa | null>(null);
  const [novaSenhaOpModal, setNovaSenhaOpModal] = useState<string>('');
  const [confirmarSenhaOpModal, setConfirmarSenhaOpModal] = useState<string>('');
  const [erroSenhaOpModal, setErroSenhaOpModal] = useState<string>('');
  const [regOpCargo, setRegOpCargo] = useState<'Operador de Caixa' | 'Supervisor' | 'Administrador'>('Operador de Caixa');
  const [regOpPermissoes, setRegOpPermissoes] = useState<PermissoesOperador>(PERMISSOES_CAIXA_PADRAO);
  const [msgRegOp, setMsgRegOp] = useState<React.ReactNode>('');

  // Restricted Access Warning Popup
  const [avisoRestrito, setAvisoRestrito] = useState<string | null>(null);

  // Firestore Database Migration States
  const [migrandoBanco, setMigrandoBanco] = useState<boolean>(false);
  const [msgMigracao, setMsgMigracao] = useState<string | null>(null);

  // Product Form
  const [modoCadastroItem, setModoCadastroItem] = useState<'estoque' | 'master'>('estoque');
  const [tipoProdutoCadastro, setTipoProdutoCadastro] = useState<'padrao' | 'interno'>('padrao');
  const [cadEstoqueIlimitado, setCadEstoqueIlimitado] = useState<boolean>(true);
  const [filtroTipoProduto, setFiltroTipoProduto] = useState<'todos' | 'interno' | 'padrao'>('todos');
  const [codigoEditando, setCodigoEditando] = useState<{ codigo: string; validade: string; lote: string } | null>(null);
  const [cadCod, setCadCod] = useState<string>('');
  const [cadNome, setCadNome] = useState<string>('');
  const [cadMarca, setCadMarca] = useState<string>('');
  const [cadCategoria, setCadCategoria] = useState<string>('');
  const [cadQtd, setCadQtd] = useState<string>('1');
  const [cadLote, setCadLote] = useState<string>('');
  const [cadVal, setCadVal] = useState<string>('');
  const [cadCusto, setCadCusto] = useState<string>('');
  const [cadPreco, setCadPreco] = useState<string>('');
  const [cadMargemLucro, setCadMargemLucro] = useState<string>('');
  const [cadVariacaoDetalhe, setCadVariacaoDetalhe] = useState<string>('');
  const [mostrarValidadeLoteOpcional, setMostrarValidadeLoteOpcional] = useState<boolean>(false);
  const [modalEntradaNotaVisivel, setModalEntradaNotaVisivel] = useState<boolean>(false);
  const [modalConfigFiscalVisivel, setModalConfigFiscalVisivel] = useState<boolean>(false);
  const [modalConfigPixVisivel, setModalConfigPixVisivel] = useState<boolean>(false);
  const [chavePixInput, setChavePixInput] = useState<string>('');
  const [salvandoConfigPix, setSalvandoConfigPix] = useState<boolean>(false);
  const [modalConfigDisplayPixVisivel, setModalConfigDisplayPixVisivel] = useState<boolean>(false);
  const [configDisplayPix, setConfigDisplayPix] = useState<ConfigDisplayPix | null>(null);
  const [displayUsbConectado, setDisplayUsbConectado] = useState<boolean>(() => isDisplayUsbConectado());
  const [modalConfigMaquininhaVisivel, setModalConfigMaquininhaVisivel] = useState<boolean>(false);
  const [configMaquininha, setConfigMaquininha] = useState<ConfigMaquininha | null>(null);
  const [modalConfigPixOnlineVisivel, setModalConfigPixOnlineVisivel] = useState<boolean>(false);
  const [configPixOnline, setConfigPixOnline] = useState<ConfigPixOnline | null>(null);
  const [modalCentralPagamentosVisivel, setModalCentralPagamentosVisivel] = useState<boolean>(false);
  const [modalConfigEstoqueVisivel, setModalConfigEstoqueVisivel] = useState<boolean>(false);
  const [permitirVendaSemEstoqueInput, setPermitirVendaSemEstoqueInput] = useState<boolean>(false);
  const [botoesOcultosPdvInput, setBotoesOcultosPdvInput] = useState<BotaoTopoPdvId[]>([]);
  const [acrescimoHorarioInput, setAcrescimoHorarioInput] = useState<ConfigAcrescimoHorario>(DEFAULT_ACRESCIMO_HORARIO);
  const [buscaItemAcrescimoInput, setBuscaItemAcrescimoInput] = useState<string>('');
  const [filtroSomenteConfiguradosAcrescimo, setFiltroSomenteConfiguradosAcrescimo] = useState<boolean>(false);
  const [modalAcrescimoPorItemVisivel, setModalAcrescimoPorItemVisivel] = useState<boolean>(false);
  const [categoriaAcrescimoPorItem, setCategoriaAcrescimoPorItem] = useState<string>('todas');
  const [percentualLoteAcrescimoInput, setPercentualLoteAcrescimoInput] = useState<string>('15');
  const [novaVersaoDisponivel, setNovaVersaoDisponivel] = useState<string | null>(null);
  const [bannerAtualizacaoOculto, setBannerAtualizacaoOculto] = useState<boolean>(false);
  const [atualizandoSistema, setAtualizandoSistema] = useState<boolean>(false);

  // Verifica automaticamente se há versão mais nova publicada no servidor (/version.json)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let ativo = true;
    const checarVersaoServidor = async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const resp = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!resp.ok) return;
        const dados = (await resp.json()) as { version?: string };
        const versaoServidor = String(dados?.version || '').trim();
        if (ativo && versaoServidor && versaoServidor !== APP_VERSION) {
          setNovaVersaoDisponivel(versaoServidor);
        }
      } catch {
        // Ignora falhas de rede offline
      }
    };
    checarVersaoServidor();
    const aoVoltarFoco = () => {
      if (document.visibilityState === 'visible') checarVersaoServidor();
    };
    document.addEventListener('visibilitychange', aoVoltarFoco);
    const timer = window.setInterval(checarVersaoServidor, 5 * 60 * 1000);
    return () => {
      ativo = false;
      document.removeEventListener('visibilitychange', aoVoltarFoco);
      window.clearInterval(timer);
    };
  }, []);
  const [agoraAcrescimoMs, setAgoraAcrescimoMs] = useState<number>(() => Date.now());
  const [salvandoConfigEstoque, setSalvandoConfigEstoque] = useState<boolean>(false);
  const [modalComandasVisivel, setModalComandasVisivel] = useState<boolean>(false);
  const [comandasLocais, setComandasLocais] = useState<ComandaLocal[]>([]);
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [fotoTemp, setFotoTemp] = useState<string>('');
  const [msgCad, setMsgCad] = useState<React.ReactNode>('');

  // Helpers para cálculo bidirecional de margem de lucro (%) e preço de venda
  const calcularPrecoPorMargem = (custoStr: string, margemStr: string): string => {
    const c = parseFloat(String(custoStr || '').replace(',', '.'));
    const m = parseFloat(String(margemStr || '').replace(',', '.'));
    if (!isNaN(c) && c > 0 && !isNaN(m)) {
      return (c * (1 + m / 100)).toFixed(2);
    }
    return '';
  };

  const calcularMargemPorPreco = (custoStr: string, precoStr: string): string => {
    const c = parseFloat(String(custoStr || '').replace(',', '.'));
    const p = parseFloat(String(precoStr || '').replace(',', '.'));
    if (!isNaN(c) && c > 0 && !isNaN(p) && p > 0) {
      return (((p - c) / c) * 100).toFixed(1);
    }
    return '';
  };

  const renderBlocoPrecoMargem = () => (
    <div className="modal-cadastro-preco-bloco">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <div className="grupo-input" style={{ margin: 0 }}>
          <label className="rotulo-campo" style={{ fontSize: '0.74rem', marginBottom: '3px' }}>
            Preço de Custo (R$)
          </label>
          <input
            type="number"
            id="cad-custo"
            className="input-modal"
            placeholder="0.00"
            step="0.01"
            min="0"
            value={cadCusto}
            onChange={(e) => {
              const novoC = e.target.value;
              setCadCusto(novoC);
              if (cadMargemLucro) {
                const p = calcularPrecoPorMargem(novoC, cadMargemLucro);
                if (p) setCadPreco(p);
              } else if (cadPreco) {
                setCadMargemLucro(calcularMargemPorPreco(novoC, cadPreco));
              }
            }}
            style={{ padding: '5px 8px', height: '32px', fontSize: '0.84rem' }}
          />
        </div>

        <div className="grupo-input" style={{ margin: 0 }}>
          <label className="rotulo-campo" style={{ fontSize: '0.74rem', marginBottom: '3px' }}>
            Margem de Lucro (%)
          </label>
          <div style={{ position: 'relative' }}>
            <input
              type="number"
              id="cad-margem"
              className="input-modal"
              placeholder="Ex: 40"
              step="0.1"
              value={cadMargemLucro}
              onChange={(e) => {
                const novaM = e.target.value;
                setCadMargemLucro(novaM);
                if (cadCusto) {
                  const p = calcularPrecoPorMargem(cadCusto, novaM);
                  if (p) setCadPreco(p);
                }
              }}
              style={{ padding: '5px 24px 5px 8px', height: '32px', fontSize: '0.84rem' }}
            />
            <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontWeight: 700, fontSize: '0.78rem' }}>%</span>
          </div>
        </div>
      </div>

      {/* ATALHOS RÁPIDOS DE MARGEM (LINHA ÚNICA COMPACTA) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px', marginTop: '6px' }}>
        {['20', '30', '40', '50', '70', '100'].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setCadMargemLucro(m);
              if (cadCusto) {
                const p = calcularPrecoPorMargem(cadCusto, m);
                if (p) setCadPreco(p);
              }
            }}
            style={{
              background: cadMargemLucro === m ? '#0284c7' : '#ffffff',
              color: cadMargemLucro === m ? '#ffffff' : '#0369a1',
              border: '1px solid #bae6fd',
              borderRadius: '6px',
              padding: '3px 2px',
              fontSize: '0.68rem',
              fontWeight: 700,
              lineHeight: 1.2,
              textAlign: 'center',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            +{m}%
          </button>
        ))}
      </div>

      {/* PREÇO DE VENDA FINAL */}
      <div className="grupo-input" style={{ marginTop: '7px', marginBottom: 0 }}>
        <label className="rotulo-campo" style={{ color: '#0f172a', fontWeight: 700, fontSize: '0.75rem', marginBottom: '3px' }}>
          Preço de Venda Final (R$) *
        </label>
        <input
          type="number"
          id="cad-preco"
          className="input-modal"
          placeholder="0.00"
          step="0.01"
          min="0.01"
          value={cadPreco}
          onChange={(e) => {
            const novoP = e.target.value;
            setCadPreco(novoP);
            if (cadCusto) {
              setCadMargemLucro(calcularMargemPorPreco(cadCusto, novoP));
            }
          }}
          style={{ padding: '5px 10px', height: '36px', fontSize: '1rem', fontWeight: 800, color: '#0284c7', border: '1.5px solid #0284c7' }}
          required
        />
      </div>

      {/* INDICADOR VISUAL DE LUCRO / PREJUÍZO EM REAIS */}
      {parseFloat(cadCusto) > 0 && parseFloat(cadPreco) > 0 && (
        <div
          style={{
            background: parseFloat(cadPreco) >= parseFloat(cadCusto) ? '#f0fdf4' : '#fef2f2',
            border: parseFloat(cadPreco) >= parseFloat(cadCusto) ? '1px solid #bbf7d0' : '1px solid #fecaca',
            padding: '4px 8px',
            borderRadius: '6px',
            fontSize: '0.73rem',
            color: parseFloat(cadPreco) >= parseFloat(cadCusto) ? '#166534' : '#991b1b',
            fontWeight: 600,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '6px',
          }}
        >
          <span>
            {parseFloat(cadPreco) >= parseFloat(cadCusto) ? '💰 Lucro Bruto Estimado:' : '⚠️ Prejuízo na Venda:'}
          </span>
          <span>
            <b>R$ {Math.abs(parseFloat(cadPreco) - parseFloat(cadCusto)).toFixed(2)}</b> / un (
            {cadMargemLucro || calcularMargemPorPreco(cadCusto, cadPreco)}%)
          </span>
        </div>
      )}
    </div>
  );

  // Identifica se o produto já existe no Catálogo Global do Banco de Dados Central
  const itemCatalogoExistente = useMemo(() => {
    if (tipoProdutoCadastro === 'interno') return undefined;
    const codLimpo = (cadCod || '').trim();
    if (!codLimpo || ehCodigoGeradoInternoLoja(codLimpo)) return undefined;
    return catalogoGlobal.find((c) => c.codigo?.trim() === codLimpo);
  }, [cadCod, catalogoGlobal, tipoProdutoCadastro]);

  // Se o produto já existe no Catálogo Master e o usuário estiver cadastrando/editando estoque de loja,
  // bloqueia edição de Nome Oficial, Marca, Categoria e Foto para garantir integridade e padronização absoluta
  const isProdutoBloqueadoParaEdicaoMestre = Boolean(
    itemCatalogoExistente && (perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque')
  );

  // Stock Sale/Markdown Modal & Multi-Item Cart
  const [prodAtual, setProdAtual] = useState<ItemEstoque | null>(null);
  const [qtdBaixa, setQtdBaixa] = useState<number | string>(1);
  const [formaPagamento, setFormaPagamento] = useState<'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado'>('pix');
  const [clienteFiadoSelecionadoId, setClienteFiadoSelecionadoId] = useState<string>('');
  const [msgVenda, setMsgVenda] = useState<React.ReactNode>('');

  // Multi-Item Shopping Cart (Carrinho de Vendas Múltiplas)
  const [modalCarrinhoVisivel, setModalCarrinhoVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_carrinho';
  });
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`carrinho_vendas_${storeId}`);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  // Debtors / Fiado Management States (Abre apenas se o usuário clicar no menu/botão)
  const [modalDevedoresVisivel, setModalDevedoresVisivel] = useState<boolean>(false);
  const [clientesDevedores, setClientesDevedores] = useState<ClienteDevedor[]>(() => {
    const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
    const salvo = localStorage.getItem(`clientes_devedores_${storeId}`);
    if (salvo) {
      try { return JSON.parse(salvo); } catch (e) {}
    }
    return [];
  });

  // Central de Relatórios Unificada & Modais
  const [modalCentralRelatoriosVisivel, setModalCentralRelatoriosVisivel] = useState<boolean>(() => {
    return (
      telaSalvaInicial === 'modal_central_relatorios' ||
      telaSalvaInicial === 'modal_relatorio_vendas' ||
      telaSalvaInicial === 'modal_graficos_vendas'
    );
  });
  const [abaRelatorioInicial, setAbaRelatorioInicial] = useState<'faturamento' | 'vendas' | 'estoque' | 'delivery'>('faturamento');

  // Módulo de Delivery (Estilo Zé Delivery)
  const [modalGestaoDeliveryVisivel, setModalGestaoDeliveryVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_gestao_delivery';
  });
  const [modalPromocoesDeliveryVisivel, setModalPromocoesDeliveryVisivel] = useState<boolean>(false);
  const [modalCardapioClienteVisivel, setModalCardapioClienteVisivel] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const temPainelOuToken = Boolean(urlParams.get('painel') || urlParams.get('portal') || urlParams.get('token'));
      if (temPainelOuToken) {
        return false;
      }
      if (
        urlParams.get('delivery') === 'true' ||
        urlParams.get('delivery') === '1' ||
        urlParams.get('cardapio') === 'true' ||
        urlParams.get('cardapio') === '1' ||
        urlParams.get('loja') ||
        window.location.hash.includes('cardapio') ||
        window.location.hash.includes('delivery')
      ) {
        return true;
      }
    }
    return telaSalvaInicial === 'modal_cardapio_cliente';
  });

  // Coluna de Delivery integrada no Caixa (Estilo AtendeJá CaixaView)
  const [colunaDeliveryFixaVisivel, setColunaDeliveryFixaVisivel] = useState<boolean>(() => {
    return localStorage.getItem('coluna_delivery_fixa_visivel') !== 'false';
  });
  const [abaPainelLateral, setAbaPainelLateral] = useState<'caixa' | 'comandas' | 'delivery'>('caixa');
  const [comandaLateralSelecionadaId, setComandaLateralSelecionadaId] = useState<string | null>(null);
  const [comandaLateralAbertaNaTela, setComandaLateralAbertaNaTela] = useState<boolean>(false);

  const [configDelivery, setConfigDelivery] = useState<ConfiguracaoDelivery>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`config_delivery_${storeId}`);
      if (salvo) return JSON.parse(salvo);
    } catch {}
    return {
      ativo: true,
      raioMaximoKm: 7,
      taxaEntregaFixa: 6.90,
      tempoMinimoMinutos: 25,
      tempoMaximoMinutos: 45,
      valorMinimoPedido: 20.00,
      chavePix: 'loja.delivery@pix.com.br',
      telefoneContatoLoja: '(11) 98765-4321',
      repeticoesAlerta: 3,
      aceitarAutomatico: false,
      imprimirAutomatico: false,
      larguraImpressao: '80mm',
    };
  });

  const [pedidosDelivery, setPedidosDelivery] = useState<PedidoDelivery[]>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`pedidos_delivery_${storeId}`);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) {
          const limpos = parsed.filter((p: PedidoDelivery) => p && p.id !== 'del_1001' && p.id !== 'del_1002');
          if (limpos.length !== parsed.length) {
            safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(limpos));
          }
          return limpos;
        }
      }
    } catch {}
    return [];
  });

  // Vendas, Estornos & Gráficos Modals
  const [modalRelatorioVendasVisivel, setModalRelatorioVendasVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_relatorio_vendas';
  });
  const [modalGraficosVendasVisivel, setModalGraficosVendasVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_graficos_vendas';
  });
  const [vendaCupomVer, setVendaCupomVer] = useState<Venda | null>(null);
  const [modalEtiquetasVisivel, setModalEtiquetasVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_etiquetas';
  });

  // New Features: Gestão de Caixa, Alertas WhatsApp, Offline & PIN
  const [modalCaixaVisivel, setModalCaixaVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_caixa';
  });
  const [abaCaixaInicial, setAbaCaixaInicial] = useState<'status' | 'sangria_suprimento' | 'fechamento'>('status');
  const [motivoCaixaObrigatorio, setMotivoCaixaObrigatorio] = useState<string | null>(null);
  const [telaSempreAtiva, setTelaSempreAtiva] = useState<boolean>(true);
  const [modalAlertasWhatsAppVisivel, setModalAlertasWhatsAppVisivel] = useState<boolean>(() => {
    return telaSalvaInicial === 'modal_alertas_whatsapp';
  });
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [vendasPendentesCount, setVendasPendentesCount] = useState<number>(0);

  // Cash Turn Session & Transactions
  const [sessaoCaixaAtiva, setSessaoCaixaAtiva] = useState<SessaoCaixaTurno | null>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const opId = localStorage.getItem('operadorAtivoId') || 'op_padrao';
      const salvo = localStorage.getItem(`sessao_caixa_${storeId}_${opId}`);
      return salvo ? JSON.parse(salvo) : null;
    } catch {
      return null;
    }
  });

  const [movimentacoesCaixa, setMovimentacoesCaixa] = useState<MovimentacaoCaixa[]>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`movimentacoes_caixa_${storeId}`);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  const [logsAuditoria, setLogsAuditoria] = useState<LogAuditoria[]>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`logs_auditoria_${storeId}`);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  const [despesasLoja, setDespesasLoja] = useState<DespesaLoja[]>(() => {
    try {
      const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
      const salvo = localStorage.getItem(`despesas_loja_${storeId}`);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  // Stock Filtering & Sorting
  const [filtroCategoriaEstoque, setFiltroCategoriaEstoque] = useState<string>('todas');
  const [filtroStatusEstoque, setFiltroStatusEstoque] = useState<'todos' | 'vencidos' | 'vencendo30' | 'baixo'>('todos');
  const [ordenacaoEstoque, setOrdenacaoEstoque] = useState<'nome' | 'validade' | 'maior_preco' | 'menor_preco' | 'maior_qtd' | 'menor_qtd'>('nome');

  // Sales History List (Per Store)
  const [vendas, setVendas] = useState<Venda[]>(() => {
    const storeId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
    const salvo = localStorage.getItem(`vendas_${storeId}`);
    if (salvo) {
      try {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) {
          const idsDemo = new Set(['ven_1001', 'ven_1002', 'ven_1003', 'ven_1004']);
          const limpos = parsed.filter((v: Venda) => v && !idsDemo.has(v.id));
          if (limpos.length !== parsed.length) {
            safeLocalStorageSet(`vendas_${storeId}`, JSON.stringify(limpos));
          }
          return limpos;
        }
      } catch (e) {}
    }
    return [];
  });

  // Controla IDs de pedidos pendentes já conhecidos para tocar o alarme sonoro automaticamente quando chegar pedido novo
  const pedidosPendentesConhecidosRef = useRef<Set<string>>(new Set());
  const configDeliveryRef = useRef<ConfiguracaoDelivery>(configDelivery);
  const handleAtualizarStatusPedidoDeliveryRef = useRef<
    (pedidoId: string, novoStatus: StatusPedidoDelivery, motivo?: string, pedidoOverride?: PedidoDelivery) => void
  >(() => {});

  useEffect(() => {
    configDeliveryRef.current = configDelivery;
  }, [configDelivery]);

  const invalidarSessaoLocalParaLogin = (motivo?: string) => {
    try {
      const chaves = [
        'usuario_autenticado',
        'perfilAtivoTipo',
        'operadorAtivoId',
        'operadorNomeAtivo',
        'sessao_ativa_token',
        'lista_supermercados_app',
        'credenciais_dono_app',
        'senha_master_dono',
        'usuario_master_dono',
        'tela_ativa_sistema',
      ];
      chaves.forEach((k) => localStorage.removeItem(k));
    } catch {}
    try {
      sessionStorage.removeItem('sessao_loja_ativa');
    } catch {}
    limparUltimoErroFirebaseAuth();
    setListaSupermercados([]);
    setEstoque([]);
    setVendas([]);
    setClientesDevedores([]);
    setListaOperadores([]);
    setPedidosDelivery([]);
    setComandasLocais([]);
    setLogsAuditoria([]);
    setOperadorAtivoId(null);
    setSessaoTokenAtivo('');
    if (!painelAutorizadoServidor?.loja) {
      setSupermercadoAtual('');
      setNomeSupermercadoAtivo('');
    }
    if (motivo) {
      setAvisoDesconectadoMultiAparelho(motivo);
    }
    setSessaoServidorVerificada(false);
    setTelaLoginVisivel(true);
  };

  // Validação obrigatória do cookie HttpOnly em_usuario_auth no servidor antes de liberar o app
  useEffect(() => {
    if (isModoCliente || isMotoboyRoute || telaLoginVisivel || sessaoServidorVerificada) {
      return;
    }
    if (checandoMasterServidor || checandoPainelServidor) {
      return;
    }
    const rotaEquipePainelValida = Boolean(
      painelAutorizadoServidor?.loja || (painelFallbackLocal && isAmbienteLocalDev())
    );
    if (!isPortalMasterRoute && !rotaEquipePainelValida) {
      return;
    }
    if (painelFallbackLocal && isAmbienteLocalDev() && !isPortalMasterRoute) {
      setSessaoServidorVerificada(true);
      return;
    }

    let ativo = true;
    checarSessaoUsuarioServidor()
      .then((res) => {
        if (!ativo) return;
        if (
          res.fallbackLocal &&
          isAmbienteLocalDev() &&
          !isPortalMasterRoute &&
          perfilAtivo !== 'dona_app'
        ) {
          setSessaoServidorVerificada(true);
          return;
        }
        if (!res.autenticado) {
          invalidarSessaoLocalParaLogin('Sua sessão de segurança expirou. Faça login novamente.');
          return;
        }
        const resEhMaster = Boolean(res.is_master && res.role === 'master');
        if (isPortalMasterRoute && !resEhMaster) {
          invalidarSessaoLocalParaLogin('Sessão incompatível com o Portal Master. Faça login novamente.');
          return;
        }
        if (perfilAtivo === 'dona_app' && !isPortalMasterRoute && !resEhMaster) {
          invalidarSessaoLocalParaLogin('Sessão desconectada por troca de perfil. Faça login novamente.');
          return;
        }
        const lojaIdRota = painelAutorizadoServidor?.loja?.id || null;
        if (rotaEquipePainelValida && !resEhMaster) {
          if (!res.lojaId || !lojaIdRota || res.lojaId !== lojaIdRota) {
            invalidarSessaoLocalParaLogin('Sessão ativa pertence a outra loja. Faça login novamente nesta loja.');
            return;
          }
        }
        if (resEhMaster) {
          setPerfilAtivo('dona_app');
          safeLocalStorageSet('perfilAtivoTipo', 'dona_app');
        } else if (res.role === 'admin_loja') {
          setPerfilAtivo('admin_loja');
          safeLocalStorageSet('perfilAtivoTipo', 'admin_loja');
          setOperadorAtivoId(null);
        } else {
          setPerfilAtivo('caixa');
          safeLocalStorageSet('perfilAtivoTipo', 'caixa');
          if (res.operadorId) {
            setOperadorAtivoId(res.operadorId);
            safeLocalStorageSet('operadorAtivoId', res.operadorId);
          }
        }
        if (!resEhMaster && res.lojaId && res.lojaId !== supermercadoAtual) {
          setSupermercadoAtual(res.lojaId);
          safeLocalStorageSet('supermercadoAtualId', res.lojaId);
        }
        setSessaoServidorVerificada(true);
      })
      .catch(() => {
        if (ativo) {
          invalidarSessaoLocalParaLogin('Não foi possível validar sua sessão no servidor. Faça login novamente.');
        }
      });

    return () => {
      ativo = false;
    };
  }, [
    isModoCliente,
    isMotoboyRoute,
    telaLoginVisivel,
    sessaoServidorVerificada,
    checandoMasterServidor,
    checandoPainelServidor,
    isPortalMasterRoute,
    painelAutorizadoServidor,
    painelFallbackLocal,
    perfilAtivo,
    supermercadoAtual,
  ]);

  // Autorrecuperação do token Firebase Auth via cookie HttpOnly em_usuario_auth caso o usuário já esteja logado localmente
  useEffect(() => {
    if (isModoCliente || telaLoginVisivel || !sessaoServidorVerificada || firebaseAuthUid || painelFallbackLocal) return;
    if (tentouRenovarAuthRef.current) return;

    const timer = window.setTimeout(async () => {
      if (auth?.currentUser && !auth.currentUser.isAnonymous) return;
      if (tentouRenovarAuthRef.current) return;
      tentouRenovarAuthRef.current = true;
      try {
        if (auth?.currentUser?.isAnonymous) {
          await signOut(auth).catch(() => {});
        }
        const res = await renovarSessaoFirebaseServidor();
        if (!res.autenticado) {
          if (res.sessaoExpirada) {
            invalidarSessaoLocalParaLogin('Sua sessão no servidor expirou. Faça login novamente.');
            return;
          }
          const ultimoErro = obterUltimoErroFirebaseAuth();
          if (!res.fallbackLocal || ultimoErro) {
            setErroSyncRelatorios(
              ultimoErro ||
                res.erro ||
                'Sessão de nuvem expirada ou sem token Firebase. Clique em "Refazer Login" para sincronizar vendas e relatórios.'
            );
          }
        }
      } catch {
        // ignore
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [isModoCliente, telaLoginVisivel, sessaoServidorVerificada, firebaseAuthUid, painelFallbackLocal]);

  // Firebase Firestore Real-time Cloud Database Sync
  useEffect(() => {
    if (!isModoCliente && (telaLoginVisivel || !sessaoServidorVerificada) && !painelFallbackLocal) {
      return;
    }
    // Usuário de uma única loja autenticado: assina apenas o documento supermercados/{lojaId} (compatível com firestore.rules.strict)
    if (!isModoCliente && !telaLoginVisivel && perfilAtivo !== 'dona_app' && supermercadoAtual && firebaseAuthUid) {
      const unsubUnica = subscribeSupermercadoUnico(supermercadoAtual, (lojaRaw) => {
        if (!lojaRaw) return;
        const comTokens = garantirTokensLoja(lojaRaw);
        setNomeSupermercadoAtivo(comTokens.nome);
        setListaSupermercados((prev) => {
          const idx = prev.findIndex((l) => l.id === comTokens.id);
          const next = idx === -1 ? [comTokens] : prev.map((l, i) => (i === idx ? comTokens : l));
          safeLocalStorageSet('lista_supermercados_app', JSON.stringify(next));
          return next;
        });
      });
      return () => {
        unsubUnica();
      };
    }

    // Antes do login em modo estrito (ou no cardápio público), usa lojas_publico para evitar permission-denied
    const usarPublico =
      isModoCliente || (telaLoginVisivel && !firebaseAuthUid && !painelFallbackLocal);
    const tratarLojas = (lojasRaw: any[]) => {
      const lojas = Array.isArray(lojasRaw)
        ? lojasRaw.map((l) => (usarPublico ? l : garantirTokensLoja(l)))
        : [];
      if (lojas && lojas.length > 0) {
        setListaSupermercados(lojas);
        safeLocalStorageSet('lista_supermercados_app', JSON.stringify(lojas));

        if (isModoCliente && publicLojaSlugAtivo) {
          const slugLimpo = publicLojaSlugAtivo.trim().toLowerCase();
          const lojaCliente = lojas.find(
            (l) =>
              l.id.toLowerCase() === slugLimpo ||
              (l.slug && l.slug.toLowerCase() === slugLimpo) ||
              normalizarSlugLoja(l.nome) === slugLimpo
          );
          if (lojaCliente) {
            setSupermercadoAtual(lojaCliente.id);
            setNomeSupermercadoAtivo(lojaCliente.nome);
          } else {
            setSupermercadoAtual('');
            setEstoque([]);
          }
          return;
        }

        if (publicLojaSlugAtivo) {
          const slugLimpo = publicLojaSlugAtivo.trim().toLowerCase();
          const lojaUrl = lojas.find(
            (l) =>
              l.id.toLowerCase() === slugLimpo ||
              (l.slug && l.slug.toLowerCase() === slugLimpo) ||
              normalizarSlugLoja(l.nome) === slugLimpo
          );
          if (lojaUrl) {
            setSupermercadoAtual(lojaUrl.id);
            setNomeSupermercadoAtivo(lojaUrl.nome);
            safeLocalStorageSet('supermercadoAtualId', lojaUrl.id);
            safeLocalStorageSet('supermercadoNome', lojaUrl.nome);
            return;
          }
        }

        const atualSalvo = localStorage.getItem('supermercadoAtualId');
        if (!atualSalvo || !lojas.some((l) => l.id === atualSalvo)) {
          setSupermercadoAtual(lojas[0].id);
          setNomeSupermercadoAtivo(lojas[0].nome);
          safeLocalStorageSet('supermercadoAtualId', lojas[0].id);
          safeLocalStorageSet('supermercadoNome', lojas[0].nome);
        } else {
          const lojaAtualObj = lojas.find((l) => l.id === atualSalvo);
          if (lojaAtualObj) {
            setNomeSupermercadoAtivo(lojaAtualObj.nome);
          }
        }
      } else {
        // Proteção contra exclusão offline: NUNCA zera o supermercado atual nem remove do storage!
        const salvo = localStorage.getItem('lista_supermercados_app');
        if (salvo) {
          try {
            const parsed = JSON.parse(salvo);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setListaSupermercados(parsed);
              if (isModoCliente && publicLojaSlugAtivo) {
                const slugLimpo = publicLojaSlugAtivo.trim().toLowerCase();
                const lojaCliente = parsed.find(
                  (l: any) =>
                    String(l.id || '').toLowerCase() === slugLimpo ||
                    (l.slug && String(l.slug).toLowerCase() === slugLimpo) ||
                    normalizarSlugLoja(l.nome || '') === slugLimpo
                );
                if (lojaCliente) {
                  setSupermercadoAtual(lojaCliente.id);
                  setNomeSupermercadoAtivo(lojaCliente.nome);
                } else {
                  setSupermercadoAtual('');
                  setEstoque([]);
                }
                return;
              }
              const atualSalvo = localStorage.getItem('supermercadoAtualId');
              if (atualSalvo && parsed.some((l: any) => l.id === atualSalvo)) {
                setSupermercadoAtual(atualSalvo);
                const obj = parsed.find((l: any) => l.id === atualSalvo);
                if (obj) setNomeSupermercadoAtivo(obj.nome);
              } else {
                setSupermercadoAtual(parsed[0].id);
                setNomeSupermercadoAtivo(parsed[0].nome);
              }
              return;
            }
          } catch (e) {}
        }
        if (usarPublico && publicLojaSlugAtivo) return;
        return;
      }
    };

    const unsubLojas = usarPublico
      ? subscribeLojasPublicas(tratarLojas)
      : subscribeSupermercados(tratarLojas, (err) => {
          if (err?.code === 'permission-denied') {
            void montarDiagnosticoPermissaoFirestore('supermercados', err).then((msg) =>
              setErroSyncRelatorios(msg)
            );
          }
        });

    // Proteção de Cota do Firebase:
    // O download em massa em tempo real do Catálogo Global (8.849 itens) foi DESATIVADO.
    // O catálogo oficial já roda 100% offline da memória/localStorage (Zero custo de leitura).
    // Itens novos são consultados individualmente sob demanda via getDoc(doc(db, 'catalogo_global', barcode)).
    return () => {
      unsubLojas();
    };
  }, [isModoCliente, perfilAtivo, supermercadoAtual, telaLoginVisivel, firebaseAuthUid, painelFallbackLocal, sessaoServidorVerificada]);

  const handleMigrarParaNovoBanco = async () => {
    setMigrandoBanco(true);
    setMsgMigracao('Iniciando migração de todos os cadastros para o novo banco de dados appestoqueprodutos-bb92d...');
    try {
      // 1. Migração direta banco a banco (Firestore Antigo -> Novo)
      const resDireta = await migrarDiretamenteDoBancoAntigoParaNovo();

      // 2. Coletar estoque de todas as lojas cadastradas
      let estoqueCompleto = [...estoque];
      for (const loja of listaSupermercados) {
        const salvo = localStorage.getItem(`estoque_${loja.id}`);
        if (salvo) {
          try {
            const itens = JSON.parse(salvo);
            for (const item of itens) {
              if (!estoqueCompleto.some((e) => e.codigo === item.codigo && e.validade === item.validade && e.lote === item.lote && (e.lojaId || loja.id) === loja.id)) {
                estoqueCompleto.push({ ...item, lojaId: loja.id });
              }
            }
          } catch (e) {}
        }
      }

      // Coletar operadores de todas as lojas
      let operadoresCompletos = [...listaOperadores];
      for (const loja of listaSupermercados) {
        const salvo = localStorage.getItem(`operadores_caixa_${loja.id}`);
        if (salvo) {
          try {
            const ops = JSON.parse(salvo);
            for (const op of ops) {
              if (!operadoresCompletos.some((o) => o.id === op.id)) {
                operadoresCompletos.push(op);
              }
            }
          } catch (e) {}
        }
      }

      // Coletar vendas de todas as lojas
      let vendasCompletas = [...vendas];
      for (const loja of listaSupermercados) {
        const salvo = localStorage.getItem(`vendas_${loja.id}`);
        if (salvo) {
          try {
            const vends = JSON.parse(salvo);
            for (const v of vends) {
              if (!vendasCompletas.some((vn) => vn.id === v.id)) {
                vendasCompletas.push(v);
              }
            }
          } catch (e) {}
        }
      }

      // Coletar clientes devedores de todas as lojas
      let devedoresCompletos = [...clientesDevedores];
      for (const loja of listaSupermercados) {
        const salvo = localStorage.getItem(`clientes_devedores_${loja.id}`);
        if (salvo) {
          try {
            const devs = JSON.parse(salvo);
            for (const d of devs) {
              if (!devedoresCompletos.some((dn) => dn.id === d.id)) {
                devedoresCompletos.push(d);
              }
            }
          } catch (e) {}
        }
      }

      const res = await migrarTodosCadastrosParaNovoBanco({
        supermercados: listaSupermercados,
        catalogo: catalogoGlobal,
        estoque: estoqueCompleto,
        operadores: operadoresCompletos,
        vendas: vendasCompletas,
        clientesDevedores: devedoresCompletos,
      });

      localStorage.setItem('migracao_auto_banco_antigo_concluida_v1', 'true');

      if (res.sucesso || resDireta.sucesso) {
        setMsgMigracao(`✅ Migração concluída com sucesso! Registros do banco antigo e locais transferidos para appestoqueprodutos-bb92d.`);
      } else {
        setMsgMigracao(`⚠️ ${res.detalhe || resDireta.detalhe}`);
      }
    } catch (err) {
      setMsgMigracao(`❌ Falha na migração: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setMigrandoBanco(false);
    }
  };

  useEffect(() => {
    if (!supermercadoAtual) return;
    if (!isModoCliente && (telaLoginVisivel || !sessaoServidorVerificada) && !painelFallbackLocal) {
      return;
    }

    // Recarrega o carrinho específico da loja ativa ao trocar de loja
    try {
      const carrinhoLojaSalvo = localStorage.getItem(`carrinho_vendas_${supermercadoAtual}`);
      setCarrinho(carrinhoLojaSalvo ? JSON.parse(carrinhoLojaSalvo) : []);
    } catch {
      setCarrinho([]);
    }

    // Reseta estados de UI vinculados à loja anterior para evitar vazamento entre lojas
    setComandaLateralSelecionadaId(null);
    setComandaLateralAbertaNaTela(false);
    setCodigoEditando(null);
    pedidosPendentesConhecidosRef.current.clear();

    const lerArrayLocal = <T,>(chave: string): T[] => {
      try {
        const raw = localStorage.getItem(chave);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    // No modo público do cliente (?loja=slug), nunca carrega vendas, operadores, fiado, auditoria ou pedidos de outros clientes em memória
    setEstoque(lerArrayLocal<ItemEstoque>(`estoque_${supermercadoAtual}`).map(sanitizarItemEstoque));
    if (isModoCliente) {
      setVendas([]);
      setListaOperadores([]);
      setClientesDevedores([]);
      setLogsAuditoria([]);
      setMovimentacoesCaixa([]);
      setDespesasLoja([]);
    } else {
      setVendas(lerArrayLocal<Venda>(`vendas_${supermercadoAtual}`));
      setListaOperadores(lerArrayLocal<OperadorCaixa>(`operadores_caixa_${supermercadoAtual}`));
      setClientesDevedores(lerArrayLocal<ClienteDevedor>(`clientes_devedores_${supermercadoAtual}`));
      setLogsAuditoria(lerArrayLocal<any>(`logs_auditoria_${supermercadoAtual}`));
      setMovimentacoesCaixa(lerArrayLocal<MovimentacaoCaixa>(`movimentacoes_caixa_${supermercadoAtual}`));
      setDespesasLoja(lerArrayLocal<DespesaLoja>(`despesas_loja_${supermercadoAtual}`));
    }

    const limiarSalvo = Number(localStorage.getItem(`limiar_estoque_minimo_${supermercadoAtual}`));
    setLimiarEstoqueMinimo(Number.isFinite(limiarSalvo) && limiarSalvo > 0 ? limiarSalvo : 5);

    const pedSalvoImediato = isModoCliente
      ? []
      : lerArrayLocal<PedidoDelivery>(`pedidos_delivery_${supermercadoAtual}`);
    pedSalvoImediato.forEach((p) => {
      if (p && p.id && p.status === 'pendente') {
        pedidosPendentesConhecidosRef.current.add(p.id);
      }
    });
    setPedidosDelivery(pedSalvoImediato);

    const cfgSalvoImediato = localStorage.getItem(`config_delivery_${supermercadoAtual}`);
    if (cfgSalvoImediato) {
      try {
        setConfigDelivery({ ...DEFAULT_CONFIG_DELIVERY, ...JSON.parse(cfgSalvoImediato) });
      } catch {
        setConfigDelivery(DEFAULT_CONFIG_DELIVERY);
      }
    } else {
      setConfigDelivery(DEFAULT_CONFIG_DELIVERY);
    }

    // Subscribe em tempo real às Configurações de Delivery da loja (horários, status aberto/fechado, taxas)
    const unsubConfigDelivery = subscribeConfigDelivery(supermercadoAtual, (cfgRemota) => {
      if (cfgRemota) {
        setConfigDelivery(cfgRemota);
      }
    });

    if (!isModoCliente && !telaLoginVisivel) {
      const cfgDispLocal = carregarConfigDisplayPixLocal(supermercadoAtual);
      setConfigDisplayPix(cfgDispLocal);
      void obterConfigDisplayPixServidor(supermercadoAtual).then((res) => {
        if (res.sucesso && res.config) {
          setConfigDisplayPix(res.config);
        }
      });
      const cfgMaqLocal = carregarConfigMaquininhaLocal(supermercadoAtual);
      setConfigMaquininha(cfgMaqLocal);
      void obterConfigMaquininhaServidor(supermercadoAtual).then((res) => {
        if (res.sucesso && res.config) {
          setConfigMaquininha(res.config);
        }
      });
      const cfgPixOnlineLocal = carregarConfigPixOnlineLocal(supermercadoAtual);
      setConfigPixOnline(cfgPixOnlineLocal);
      void obterConfigPixOnlineServidor(supermercadoAtual).then((res) => {
        if (res.sucesso && res.config) {
          setConfigPixOnline(res.config);
        }
      });
    }

    // Subscribe em tempo real aos Pedidos de Delivery (Apenas para Painel do Lojista/Caixa autenticado)
    // O cliente no catálogo online NUNCA baixa a lista com centenas de pedidos da loja (Zero leituras desnecessárias!)
    const deveAssinarPrivadosLoja =
      !isModoCliente && (!telaLoginVisivel || Boolean(firebaseAuthUid) || painelFallbackLocal);
    let cargaInicialPedidosConcluida = false;
    const statusAnterioresPedidos = new Map<string, string>();
    pedSalvoImediato.forEach((p) => {
      if (p?.id && p?.status) statusAnterioresPedidos.set(p.id, p.status);
    });
    const unsubPedidosDelivery = !deveAssinarPrivadosLoja
      ? () => {}
      : subscribePedidosDelivery(supermercadoAtual, (listaPedidos) => {
      if (Array.isArray(listaPedidos)) {
        const novosPedidosPendentesChegados: PedidoDelivery[] = [];
        let houveEntregaRemota = false;
        listaPedidos.forEach((p) => {
          if (!p?.id) return;
          const statusAnt = statusAnterioresPedidos.get(p.id);
          if (cargaInicialPedidosConcluida && p.status === 'entregue' && statusAnt && statusAnt !== 'entregue') {
            houveEntregaRemota = true;
          }
          statusAnterioresPedidos.set(p.id, p.status);
          if (p.status === 'pendente') {
            if (!pedidosPendentesConhecidosRef.current.has(p.id)) {
              pedidosPendentesConhecidosRef.current.add(p.id);
              if (cargaInicialPedidosConcluida) {
                novosPedidosPendentesChegados.push(p);
              }
            }
          }
        });
        cargaInicialPedidosConcluida = true;
        setPedidosDelivery(listaPedidos);
        if (houveEntregaRemota && !isModoCliente) {
          tocarSomEntregaFinalizadaMotoboy();
        }

        if (novosPedidosPendentesChegados.length > 0 && !isModoCliente) {
          const cfg = configDeliveryRef.current;

          // Toca o sino com a quantidade de repetições configurada pelo lojista
          tocarAlertaNovoPedidoDelivery(cfg?.repeticoesAlerta ?? 3);

          // 1. Se o aceite automático estiver ativado, move sequencialmente sem closure stale
          if (cfg?.aceitarAutomatico) {
            novosPedidosPendentesChegados.forEach((pedRecente, idx) => {
              setTimeout(() => {
                try {
                  handleAtualizarStatusPedidoDeliveryRef.current(pedRecente.id, 'em_separacao', undefined, pedRecente);
                } catch (err) {
                  console.warn('Erro ao aceitar pedido automaticamente:', err);
                }
              }, idx * 80);
            });
          }

          // 2. Se a impressão automática estiver ligada nas configurações de delivery, imprime a comanda na hora
          if (cfg?.imprimirAutomatico) {
            const lojaAtualObj = listaSupermercados.find((l) => l.id === supermercadoAtual) || null;
            novosPedidosPendentesChegados.forEach((pedRecente) => {
              try {
                imprimirComandaPedidoDelivery(
                  pedRecente,
                  lojaAtualObj,
                  cfg?.larguraImpressao || '80mm'
                );
              } catch (err) {
                console.warn('Erro ao disparar impressão automática de comanda:', err);
              }
            });
          }
        }
      }
    }, (err) => {
      if (err?.code === 'permission-denied') {
        void montarDiagnosticoPermissaoFirestore('pedidos_delivery', err).then((msg) =>
          setErroSyncRelatorios(msg)
        );
      }
    });

    // Subscribe to Estoque for active store (com proteção para modo offline e auto-reconciliação de nomes)
    const unsubEstoque = subscribeEstoque(supermercadoAtual, (itens) => {
      setCarregandoEstoqueInicial(false);
      if (itens && itens.length > 0) {
        if (isModoCliente) {
          setEstoque(itens);
          safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(itens));
          return;
        }
        // Reconcilia automaticamente com o catálogo de produtos master
        const catalogoSalvo = (() => {
          try {
            const raw = localStorage.getItem('catalogoGlobalFirebase');
            return raw ? JSON.parse(raw) : [];
          } catch {
            return [];
          }
        })();
        const catBase = catalogoGlobal.length > 0 ? catalogoGlobal : catalogoSalvo;
        const mapaCat = new Map<string, ProdutoCatalogo>();
        catBase.forEach((c: ProdutoCatalogo) => {
          if (c.codigo) mapaCat.set(c.codigo, c);
        });

        const itensReconciliados = itens.map((itOrig) => {
          const it = sanitizarItemEstoque(itOrig);
          const codLimpo = it.codigo ? String(it.codigo).trim() : '';
          const cat = codLimpo ? mapaCat.get(codLimpo) : undefined;
          const fotoCache = codLimpo ? (obterFotoCache(codLimpo) || '') : '';
          const fotoFinal = (it.foto && it.foto.trim()) || (cat?.imagem && cat.imagem.trim()) || fotoCache || '';

          if (!cat) {
            return {
              ...it,
              foto: fotoFinal,
            };
          }
          return {
            ...it,
            nome: (cat.nome && cat.nome.trim()) || it.nome,
            marca: (cat.marca && cat.marca.trim()) || it.marca,
            categoria: (cat.categoria && cat.categoria.trim()) || it.categoria,
            foto: fotoFinal,
          };
        });

        setEstoque(itensReconciliados);
        safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(itensReconciliados));
      } else {
        setCarregandoEstoqueInicial(false);
        const salvosLocais = lerArrayLocal<ItemEstoque>(`estoque_${supermercadoAtual}`).map(sanitizarItemEstoque);
        setEstoque(salvosLocais);
      }
    });

    // Se estiver no Cardápio do Cliente OU ainda na tela de login sem sessão autenticada em modo estrito,
    // NÃO assina coleções privadas (vendas, operadores, devedores, auditoria, pedidos).
    if (!deveAssinarPrivadosLoja) {
      return () => {
        unsubEstoque();
        unsubPedidosDelivery();
        unsubConfigDelivery();
      };
    }

    // Subscribe to Vendas for active store (Apenas para Painel do Lojista)
    const unsubVendas = subscribeVendas(
      supermercadoAtual,
      (listaVendas) => {
        setErroSyncRelatorios(null);
        if (listaVendas && listaVendas.length > 0) {
          setVendas(listaVendas);
          safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(listaVendas));
        } else {
          const salvo = localStorage.getItem(`vendas_${supermercadoAtual}`);
          if (salvo) {
            try {
              const parsed = JSON.parse(salvo);
              if (Array.isArray(parsed) && parsed.length > 0) {
                setVendas(parsed);
                return;
              }
            } catch (e) {}
          }
          setVendas([]);
          safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify([]));
        }
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          void montarDiagnosticoPermissaoFirestore('vendas', err).then((msg) =>
            setErroSyncRelatorios(msg)
          );
        } else {
          setErroSyncRelatorios(
            `Falha ao sincronizar vendas com a nuvem (${err?.code || err?.message || 'erro desconhecido'}).`
          );
        }
      }
    );

    // Subscribe to Operadores for active store
    const unsubOperadores = subscribeOperadores(supermercadoAtual, (ops) => {
      if (ops && ops.length > 0) {
        setListaOperadores(ops);
        safeLocalStorageSet(`operadores_caixa_${supermercadoAtual}`, JSON.stringify(ops));
      } else {
        setListaOperadores(lerArrayLocal<OperadorCaixa>(`operadores_caixa_${supermercadoAtual}`));
      }
    });

    // Subscribe to Clientes Devedores for active store
    const unsubDevedores = subscribeClientesDevedores(supermercadoAtual, (clientes) => {
      if (clientes && clientes.length > 0) {
        setClientesDevedores(clientes);
        safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(clientes));
      } else {
        setClientesDevedores(lerArrayLocal<ClienteDevedor>(`clientes_devedores_${supermercadoAtual}`));
      }
    });

    // Subscribe to Audit Logs for active store
    const unsubLogs = subscribeLogsAuditoria(supermercadoAtual, (logs) => {
      if (logs && logs.length > 0) {
        setLogsAuditoria(logs);
        safeLocalStorageSet(`logs_auditoria_${supermercadoAtual}`, JSON.stringify(logs));
      } else {
        setLogsAuditoria(lerArrayLocal<any>(`logs_auditoria_${supermercadoAtual}`));
      }
    });

    // Subscribe to Despesas & Boletos for active store
    const unsubDespesas = subscribeDespesasLoja(supermercadoAtual, (listaDesp) => {
      setDespesasLoja(listaDesp);
      safeLocalStorageSet(`despesas_loja_${supermercadoAtual}`, serializarDespesasParaCacheLocal(listaDesp));
    });

    return () => {
      unsubEstoque();
      unsubPedidosDelivery();
      unsubConfigDelivery();
      unsubVendas();
      unsubOperadores();
      unsubDevedores();
      unsubLogs();
      unsubDespesas();
    };
  }, [supermercadoAtual, firebaseAuthUid, telaLoginVisivel, isModoCliente, painelFallbackLocal, sessaoServidorVerificada]);

  // Identificador único desta aba para evitar que BroadcastChannel sobrescreva o próprio estado recém-salvo na mesma aba
  const tabIdRef = useRef<string>(`tab_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);
  const fotosExternasMigradasRef = useRef<Set<string>>(new Set());
  const migrandoFotosExternasRef = useRef<boolean>(false);

  // Auto-reparo em segundo plano: converte fotos ainda apontando para CDNs externos de terceiros
  // em imagens comprimidas salvas diretamente no banco da loja (evita bloqueios 429/403 no tablet/celular)
  useEffect(() => {
    if (
      isModoCliente ||
      telaLoginVisivel ||
      !firebaseAuthUid ||
      (perfilAtivo !== 'admin_loja' && perfilAtivo !== 'dona_app' && perfilAtivo !== 'caixa') ||
      !supermercadoAtual ||
      estoque.length === 0 ||
      migrandoFotosExternasRef.current
    ) {
      return;
    }

    const candidatos = estoque
      .filter((item) => {
        if (!item || !ehUrlImagemExternaTerceiro(item.foto)) return false;
        const chave = `${supermercadoAtual}_${String(item.codigo || '').trim()}_${String(item.validade || '').trim()}_${String(item.lote || '').trim()}`;
        return !fotosExternasMigradasRef.current.has(chave);
      })
      .slice(0, 8);

    if (candidatos.length === 0) return;

    migrandoFotosExternasRef.current = true;
    const lojaAlvoSync = supermercadoAtual;
    const isDonaSync = perfilAtivo === 'dona_app';
    const estoqueSnapshot = estoque;
    const catalogoSnapshot = catalogoGlobal;

    candidatos.forEach((item) => {
      const chave = `${lojaAlvoSync}_${String(item.codigo || '').trim()}_${String(item.validade || '').trim()}_${String(item.lote || '').trim()}`;
      fotosExternasMigradasRef.current.add(chave);
    });

    void (async () => {
      try {
        const atualizacoesPorChave = new Map<string, string>();

        for (const item of candidatos) {
          const codItem = String(item.codigo || item.codigo_barras || '').trim();
          const fotoMaterializada = await materializarFotoProdutoParaBanco(item.foto, codItem);
          if (fotoMaterializada && fotoMaterializada.toLowerCase().startsWith('data:image/')) {
            const chave = `${lojaAlvoSync}_${String(item.codigo || '').trim()}_${String(item.validade || '').trim()}_${String(item.lote || '').trim()}`;
            atualizacoesPorChave.set(chave, fotoMaterializada);
            if (codItem) {
              salvarImagemIndexedDB(codItem, fotoMaterializada).catch(() => {});
            }
          }
        }

        if (atualizacoesPorChave.size === 0) return;

        const itensAtualizadosParaFirestore: ItemEstoque[] = [];
        for (const itemOrig of estoqueSnapshot) {
          const chave = `${lojaAlvoSync}_${String(itemOrig.codigo || '').trim()}_${String(itemOrig.validade || '').trim()}_${String(itemOrig.lote || '').trim()}`;
          const novaFoto = atualizacoesPorChave.get(chave);
          if (novaFoto && itemOrig.foto !== novaFoto) {
            itensAtualizadosParaFirestore.push({ ...itemOrig, foto: novaFoto });
          }
        }

        if (itensAtualizadosParaFirestore.length === 0) return;

        setEstoque((prev) => {
          let alterou = false;
          const proximo = prev.map((it) => {
            const chave = `${lojaAlvoSync}_${String(it.codigo || '').trim()}_${String(it.validade || '').trim()}_${String(it.lote || '').trim()}`;
            const novaFoto = atualizacoesPorChave.get(chave);
            if (!novaFoto || it.foto === novaFoto) return it;
            alterou = true;
            return { ...it, foto: novaFoto };
          });
          if (alterou) {
            safeLocalStorageSet(`estoque_${lojaAlvoSync}`, JSON.stringify(proximo));
            return proximo;
          }
          return prev;
        });

        for (const itemAt of itensAtualizadosParaFirestore) {
          await salvarItemEstoqueFirestore(itemAt, lojaAlvoSync).catch(() => {});
        }

        if (isDonaSync) {
          const codigosAtualizados = new Map<string, string>();
          for (const itemAt of itensAtualizadosParaFirestore) {
            const cod = String(itemAt.codigo || '').trim();
            if (cod && itemAt.foto) {
              codigosAtualizados.set(cod, itemAt.foto);
            }
          }

          const atualizacoesCat: ProdutoCatalogo[] = [];
          for (const c of catalogoSnapshot) {
            const cCod = String(c.codigo || '').trim();
            const novaFotoCat = codigosAtualizados.get(cCod);
            if (!novaFotoCat) continue;
            const fotoAtualCat = String(c.imagem || c.foto || '').trim();
            if (fotoAtualCat && !ehUrlImagemExternaTerceiro(fotoAtualCat)) continue;
            atualizacoesCat.push({
              ...c,
              imagem: novaFotoCat,
              foto: novaFotoCat,
            });
          }

          if (atualizacoesCat.length > 0) {
            setCatalogoGlobal((prev) => {
              let mudouCat = false;
              const proxCat = prev.map((c) => {
                const cCod = String(c.codigo || '').trim();
                const novaFotoCat = codigosAtualizados.get(cCod);
                if (!novaFotoCat) return c;
                const fotoAtualCat = String(c.imagem || c.foto || '').trim();
                if (fotoAtualCat && !ehUrlImagemExternaTerceiro(fotoAtualCat)) return c;
                mudouCat = true;
                return {
                  ...c,
                  imagem: novaFotoCat,
                  foto: novaFotoCat,
                };
              });
              if (mudouCat) {
                safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(proxCat));
                return proxCat;
              }
              return prev;
            });

            for (const catAt of atualizacoesCat) {
              await salvarProdutoCatalogoFirestore(catAt, false).catch(() => {});
            }
          }
        }
      } finally {
        migrandoFotosExternasRef.current = false;
      }
    })();
  }, [estoque, supermercadoAtual, perfilAtivo, isModoCliente, telaLoginVisivel, firebaseAuthUid]);

  // BroadcastChannel for Real-time Cross-Tab / Cross-Device Sync
  useEffect(() => {
    let syncChannel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      syncChannel = new BroadcastChannel('estoque_sync_channel');
      syncChannel.onmessage = (event) => {
        if (event.data && event.data.type === 'SYNC') {
          // Ignora mensagens disparadas pela própria aba (que já atualizou o estado em memória de forma otimista)
          if (event.data.senderTabId && event.data.senderTabId === tabIdRef.current) {
            return;
          }
          recarregarDadosLocais();
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key?.startsWith('estoque_') ||
        e.key?.startsWith('pedidos_delivery_') ||
        e.key?.startsWith('config_delivery_') ||
        e.key?.startsWith('motoboy_') ||
        e.key === 'catalogoGlobalFirebase' ||
        e.key === 'supermercadoAtualId'
      ) {
        recarregarDadosLocais();
      }
    };

    window.addEventListener('storage', handleStorage);

    // Online/Offline Status Listener & Priority Auto Sync
    const handleOnline = async () => {
      setIsOnline(true);
      try {
        const resultado = await sincronizarFilaOfflinePrioritaria();
        const stats = obterEstatisticasFilaOffline();
        setFilaOfflineStats(stats);
        setVendasPendentesCount(stats.total);
        if (resultado.sincronizados > 0) {
          registrarLogAuditoria(
            'Sincronização Offline Prioritária',
            `Reconexão: ${resultado.sincronizados} registros críticos (estoque/vendas) sincronizados com o Firestore.`
          );
        }
      } catch (err) {
        console.warn('Erro ao sincronizar fila prioritária offline:', err);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setFilaOfflineStats(obterEstatisticasFilaOffline());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check pending offline items on mount
    const statsIniciais = obterEstatisticasFilaOffline();
    setFilaOfflineStats(statsIniciais);
    setVendasPendentesCount(statsIniciais.total);

    return () => {
      if (syncChannel) syncChannel.close();
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [supermercadoAtual]);

  // Persist Current View / Screen to Prevent Navigation Reset on Reload
  useEffect(() => {
    let telaAtual = 'home';
    if (relatorioCheioVisivel) {
      telaAtual = 'relatorio_estoque';
    } else if (modalSupermercadoVisivel) {
      telaAtual = abaDonaApp === 'banco_dados' ? 'modal_banco_dados_master' : 'modal_supermercados';
    } else if (modalRelatorioVendasVisivel) {
      telaAtual = 'modal_relatorio_vendas';
    } else if (modalGraficosVendasVisivel) {
      telaAtual = 'modal_graficos_vendas';
    } else if (modalEtiquetasVisivel) {
      telaAtual = 'modal_etiquetas';
    } else if (modalCaixaVisivel) {
      telaAtual = 'modal_caixa';
    } else if (modalDevedoresVisivel) {
      telaAtual = 'modal_devedores';
    } else if (modalAlertasWhatsAppVisivel) {
      telaAtual = 'modal_alertas_whatsapp';
    } else if (modalNotificacoesVisivel) {
      telaAtual = `modal_notificacoes_${abaNotificacoesInicial}`;
    } else if (modalDespesasVisivel) {
      telaAtual = 'modal_despesas';
    } else if (modalOperadoresVisivel) {
      telaAtual = 'modal_operadores';
    } else if (modalCadastroVisivel) {
      telaAtual = modoCadastroItem === 'master' ? 'modal_cadastro_master' : 'modal_cadastro_estoque';
    }

    safeLocalStorageSet('tela_ativa_sistema', telaAtual);
    if (buscaRelatorio && !buscaRelatorio.toLowerCase().includes('rodrigo.souza') && buscaRelatorio.toLowerCase() !== 'rodrigo') {
      safeLocalStorageSet('busca_relatorio_salva', buscaRelatorio);
    } else {
      localStorage.removeItem('busca_relatorio_salva');
    }
  }, [
    relatorioCheioVisivel,
    modoRelatorioAtual,
    buscaRelatorio,
    modalSupermercadoVisivel,
    abaDonaApp,
    modalRelatorioVendasVisivel,
    modalGraficosVendasVisivel,
    modalEtiquetasVisivel,
    modalCaixaVisivel,
    modalDevedoresVisivel,
    modalAlertasWhatsAppVisivel,
    modalNotificacoesVisivel,
    modalDespesasVisivel,
    abaNotificacoesInicial,
    modalOperadoresVisivel,
    modalCadastroVisivel,
    modoCadastroItem,
  ]);

  // Sanitização estrita contra autofill indevido do navegador em campos de busca
  useEffect(() => {
    if (buscaMasterBd && (buscaMasterBd.toLowerCase().includes('rodrigo.souza') || buscaMasterBd.toLowerCase() === 'rodrigo')) {
      setBuscaMasterBd('');
    }
  }, [buscaMasterBd]);

  useEffect(() => {
    if (busca && (busca.toLowerCase().includes('rodrigo.souza') || busca.toLowerCase() === 'rodrigo')) {
      setBusca('');
    }
  }, [busca]);

  useEffect(() => {
    if (buscaRelatorio && (buscaRelatorio.toLowerCase().includes('rodrigo.souza') || buscaRelatorio.toLowerCase() === 'rodrigo')) {
      setBuscaRelatorio('');
      try {
        localStorage.removeItem('busca_relatorio_salva');
      } catch {}
    }
  }, [buscaRelatorio]);

  useEffect(() => {
    if (buscaLoja && (buscaLoja.toLowerCase().includes('rodrigo.souza') || buscaLoja.toLowerCase() === 'rodrigo')) {
      setBuscaLoja('');
    }
  }, [buscaLoja]);

  useEffect(() => {
    if (modalSupermercadoVisivel && abaDonaApp === 'banco_dados') {
      if (buscaMasterBd && (buscaMasterBd.toLowerCase().includes('rodrigo.souza') || buscaMasterBd.toLowerCase() === 'rodrigo')) {
        setBuscaMasterBd('');
      }
      if (!lojaInspecionadaMasterId) {
        const fallbackId = supermercadoAtual || listaSupermercados[0]?.id || '';
        if (fallbackId) setLojaInspecionadaMasterId(fallbackId);
      }
    }
  }, [modalSupermercadoVisivel, abaDonaApp, lojaInspecionadaMasterId, supermercadoAtual, listaSupermercados]);

  useEffect(() => {
    if (!modalSupermercadoVisivel || abaDonaApp !== 'banco_dados' || !lojaInspecionadaMasterId) return;
    if (lojaInspecionadaMasterId === supermercadoAtual) {
      setEstoqueLojaMaster(estoque);
      setCarregandoEstoqueLojaMaster(false);
      return;
    }
    let cancelado = false;
    setCarregandoEstoqueLojaMaster(true);
    buscarEstoqueLojaMasterFirestore(lojaInspecionadaMasterId)
      .then((itens) => {
        if (!cancelado) setEstoqueLojaMaster(itens);
      })
      .finally(() => {
        if (!cancelado) setCarregandoEstoqueLojaMaster(false);
      });
    return () => {
      cancelado = true;
    };
  }, [modalSupermercadoVisivel, abaDonaApp, lojaInspecionadaMasterId, supermercadoAtual, estoque]);

  useEffect(() => {
    setPaginaMasterBd(1);
  }, [buscaMasterBd, filtroMasterOrigem, lojaInspecionadaMasterId]);

  useEffect(() => {
    setLimiteRelatorioCatalogo(50);
  }, [buscaRelatorio]);

  // Reseta limite de exibição do PDV ao pesquisar, filtrar ou alternar de supermercado
  useEffect(() => {
    setLimiteVisivelPdv(60);
  }, [busca, filtroTipoProduto, supermercadoAtual]);

  // Observer de rolagem infinita do PDV (observa dentro do container rolável .coluna-produtos-principal)
  useEffect(() => {
    const sentinela = sentinelaScrollPdvRef.current;
    if (!sentinela) return;
    const containerRolagem = sentinela.closest('.coluna-produtos-principal');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLimiteVisivelPdv((prev) => prev + 60);
        }
      },
      { root: containerRolagem || null, rootMargin: '500px' }
    );
    observer.observe(sentinela);
    return () => observer.disconnect();
  }, [estoque.length, listaSupermercados.length, telaLoginVisivel, perfilAtivo, busca, filtroTipoProduto, supermercadoAtual, limiteVisivelPdv]);

  // Sync Cash Shift Session on Store or Operator Change
  useEffect(() => {
    try {
      const opId = operadorAtivoId || 'op_padrao';
      const salvo =
        localStorage.getItem(`sessao_caixa_${supermercadoAtual}_${opId}`) ||
        localStorage.getItem(`sessao_caixa_${supermercadoAtual}`);
      if (salvo) {
        setSessaoCaixaAtiva(JSON.parse(salvo));
      } else {
        setSessaoCaixaAtiva(null);
      }
    } catch {
      setSessaoCaixaAtiva(null);
    }
  }, [supermercadoAtual, operadorAtivoId]);

  // Keep Screen Awake (Tablet, Phone & Desktop Anti-Sleep Wake Lock)
  useEffect(() => {
    screenWakeLockManager.habilitar();
    const unsub = screenWakeLockManager.subscribe((ativo) => {
      setTelaSempreAtiva(ativo);
    });
    return () => {
      unsub();
    };
  }, []);

  // Monitoramento de Sessão Única por Aparelho (Desconecta automaticamente se a conta for aberta em outro dispositivo)
  useEffect(() => {
    if (!perfilAtivo || telaLoginVisivel) return;

    let cancelado = false;
    let unsub: (() => void) | null = null;

    const inicializarMonitoramento = async () => {
      let token = sessaoTokenAtivo || localStorage.getItem('sessao_ativa_token');
      const sessaoAtual: Partial<SessaoUsuario> = {
        tipo: perfilAtivo,
        lojaId: supermercadoAtual,
        operadorId: operadorAtivoId || undefined,
      };
      const userKey = obterUserKey(sessaoAtual);

      if (!token) {
        token = gerarSessaoToken();
        setSessaoTokenAtivo(token);
        safeLocalStorageSet('sessao_ativa_token', token);
        sessaoRegistradaFirestoreRef.current = await registrarSessaoAtivaNoFirestore(
          sessaoAtual as SessaoUsuario,
          token
        );
      }

      if (cancelado) return;

      unsub = monitorarSessaoUnicaDispositivo(
        userKey,
        token,
        (motivo) => {
          console.warn('Alerta de concorrência de sessão recebido:', motivo);
          setAvisoDesconectadoMultiAparelho(motivo);
          setPerfilAtivo(null as any);
          setOperadorAtivoId(null);
          localStorage.removeItem('usuario_autenticado');
          localStorage.removeItem('perfilAtivoTipo');
          localStorage.removeItem('operadorAtivoId');
          localStorage.removeItem('sessao_ativa_token');
          // Fechar quaisquer modais que estejam abertos
          setModalCarrinhoVisivel(false);
          setModalCaixaVisivel(false);
          setModalManualVisivel(false);
          setModalRelatorioVendasVisivel(false);
          setModalDevedoresVisivel(false);
          setModalEtiquetasVisivel(false);
          setModalGraficosVendasVisivel(false);
          setSessaoServidorVerificada(false);
          setTelaLoginVisivel(true);
        },
        { monitorarFirestore: sessaoRegistradaFirestoreRef.current }
      );
    };

    inicializarMonitoramento();

    return () => {
      cancelado = true;
      if (unsub) unsub();
    };
  }, [perfilAtivo, telaLoginVisivel, supermercadoAtual, operadorAtivoId, sessaoTokenAtivo, firebaseAuthUid]);

  // Heartbeat leve de presença para lojas logadas (permite ao Dono do App ver em tempo real quem está online agora)
  useEffect(() => {
    if (isModoCliente || telaLoginVisivel || !firebaseAuthUid || perfilAtivo === 'dona_app' || !sessaoTokenAtivo) {
      return;
    }
    const userKey = obterUserKey({
      tipo: perfilAtivo,
      lojaId: supermercadoAtual,
      operadorId: operadorAtivoId || undefined,
    });
    if (!userKey || userKey === 'user_anonimo') return;

    const enviarPulso = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void atualizarHeartbeatSessaoAtiva(userKey);
    };

    const timerInicial = window.setTimeout(enviarPulso, 2500);
    const intervalId = window.setInterval(enviarPulso, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') enviarPulso();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(timerInicial);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isModoCliente, telaLoginVisivel, firebaseAuthUid, perfilAtivo, supermercadoAtual, operadorAtivoId, sessaoTokenAtivo]);

  // Monitoramento em tempo real de lojas online (exclusivo para o Dono do App / Master)
  useEffect(() => {
    if (perfilAtivo !== 'dona_app' || telaLoginVisivel || firebaseAuthEhMaster !== true) {
      setSessoesAtivasMaster([]);
      setPopoverPresencaLojasVisivel(false);
      return;
    }
    setAgoraPresencaMs(Date.now());
    const unsub = monitorarTodasSessoesAtivas((lista) => {
      setSessoesAtivasMaster(lista);
      setAgoraPresencaMs(Date.now());
    });
    const tick = window.setInterval(() => {
      setAgoraPresencaMs(Date.now());
    }, 30000);

    return () => {
      unsub();
      window.clearInterval(tick);
    };
  }, [perfilAtivo, telaLoginVisivel, firebaseAuthEhMaster]);

  // Fecha o popover de lojas online ao clicar fora dele
  useEffect(() => {
    if (!popoverPresencaLojasVisivel) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (popoverPresencaRef.current && !popoverPresencaRef.current.contains(e.target as Node)) {
        setPopoverPresencaLojasVisivel(false);
      }
    };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [popoverPresencaLojasVisivel]);

  // Auditoria Handler
  const registrarLogAuditoria = (acao: string, detalhes: string) => {
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const novoLog: LogAuditoria = {
      id: 'log_' + Date.now(),
      lojaId: supermercadoAtual,
      operadorId: operadorAtivoId || 'admin',
      operadorNome: opAtivo ? opAtivo.nome : 'Administrador',
      acao,
      detalhes,
      dataHora: new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR'),
    };

    const novaLista = [novoLog, ...logsAuditoria];
    setLogsAuditoria(novaLista);
    safeLocalStorageSet(`logs_auditoria_${supermercadoAtual}`, JSON.stringify(novaLista));

    // Persiste no Firestore em coleção append-only imutável para auditoria e conformidade
    salvarLogAuditoriaFirestore(novoLog);
  };

  // Funções de Validação de Credenciais do Operador e Abertura de Caixa
  const validarCredenciaisOperador = async (
    usuarioInput: string,
    senhaInput: string
  ): Promise<{ valido: boolean; operador?: OperadorCaixa; mensagem?: string }> => {
    const loginLimpo = usuarioInput.trim().toLowerCase();
    const loginDigitos = usuarioInput.replace(/\D/g, '');
    const senhaLimpa = senhaInput.trim();

    if (!loginLimpo || !senhaLimpa) {
      return { valido: false, mensagem: 'Informe seu usuário/CPF e senha para autenticar.' };
    }

    // 1. Verificar na lista de operadores cadastrados
    for (const o of listaOperadores) {
      const opCpfDigitos = (o.cpfOuUsuario || '').replace(/\D/g, '');
      const loginBate =
        o.cpfOuUsuario.toLowerCase() === loginLimpo ||
        (loginDigitos.length >= 4 && opCpfDigitos.length >= 4 && (opCpfDigitos === loginDigitos || opCpfDigitos.endsWith(loginDigitos))) ||
        o.nome.toLowerCase().includes(loginLimpo) ||
        o.id.toLowerCase() === loginLimpo;

      if (loginBate) {
        if (!o.ativo) {
          return { valido: false, mensagem: 'Este operador de caixa está inativo no sistema.' };
        }

        const senhaValida =
          (await verificarSenhaComHash(senhaLimpa, o.senhaHash, o.senhaSalt, o.pinSenha)) ||
          Boolean(o.pinSenha && o.pinSenha === senhaLimpa);

        if (senhaValida) {
          return { valido: true, operador: o };
        }
      }
    }

    // 2. Verificar credenciais administrativas da Loja (Gerente / Admin da Loja via CNPJ, Nome ou 'admin')
    const lojaAtual = listaSupermercados.find((l) => l.id === supermercadoAtual);
    if (lojaAtual) {
      const lojaCnpjDigitos = (lojaAtual.cnpj || '').replace(/\D/g, '');
      const lojaNomeLower = (lojaAtual.nome || '').trim().toLowerCase();
      const lojaSlugLower = (lojaAtual.slug || '').trim().toLowerCase();

      const eLoginLoja =
        loginLimpo === 'admin' ||
        loginLimpo === 'gerente' ||
        loginLimpo === 'supervisor' ||
        loginLimpo === 'caixa' ||
        loginLimpo === lojaNomeLower ||
        (lojaSlugLower && loginLimpo === lojaSlugLower) ||
        loginLimpo === lojaAtual.id.toLowerCase() ||
        (loginDigitos.length >= 6 && lojaCnpjDigitos.length >= 6 && (loginDigitos === lojaCnpjDigitos || lojaCnpjDigitos.includes(loginDigitos)));

      if (eLoginLoja) {
        const senhaAdminValida =
          (await verificarSenhaComHash(
            senhaLimpa,
            lojaAtual.senhaHash,
            lojaAtual.senhaSalt,
            lojaAtual.senha || lojaAtual.senhaAdmin
          )) ||
          Boolean(lojaAtual.senha && senhaLimpa === lojaAtual.senha) ||
          Boolean(lojaAtual.senhaAdmin && senhaLimpa === lojaAtual.senhaAdmin);

        if (senhaAdminValida) {
          const opAdmin: OperadorCaixa = {
            id: 'op_admin_' + lojaAtual.id,
            lojaId: supermercadoAtual,
            nome: lojaAtual.nome ? `Gerente (${lojaAtual.nome})` : 'Administrador da Loja',
            cargo: 'Administrador',
            cpfOuUsuario: lojaAtual.cnpj || 'admin',
            pinSenha: '',
            permissoes: PERMISSOES_ADMIN_PADRAO,
            ativo: true,
            dataCadastro: new Date().toLocaleDateString('pt-BR'),
          };
          return { valido: true, operador: opAdmin };
        }
      }
    }

    // 3. Se estiver logado como Dono (Master), valida credenciais exclusivamente no servidor (/api/auth)
    if (perfilAtivo === 'dona_app') {
      const resMaster = await autenticarMasterServidor(usuarioInput.trim(), senhaLimpa);
      if (resMaster.autenticado) {
        const opDono: OperadorCaixa = {
          id: 'op_dono_' + Date.now(),
          lojaId: supermercadoAtual,
          nome: 'Dono do Sistema',
          cargo: 'Administrador',
          cpfOuUsuario: usuarioInput.trim(),
          pinSenha: '',
          permissoes: PERMISSOES_ADMIN_PADRAO,
          ativo: true,
          dataCadastro: new Date().toLocaleDateString('pt-BR'),
        };
        return { valido: true, operador: opDono };
      }
      if (resMaster.bloqueado) {
        return { valido: false, mensagem: resMaster.erro || 'Acesso bloqueado por segurança.' };
      }
    }

    return { valido: false, mensagem: 'Usuário (CPF/Login) ou Senha incorretos. Verifique os dados.' };
  };

  // Handlers para Gestão de Caixa (Abertura, Movimentação/Sangria, Fechamento)
  const handleAbrirCaixa = async (
    valorInicial: number,
    usuarioInput: string,
    senhaInput: string
  ): Promise<{ sucesso: boolean; mensagem?: string }> => {
    const validacao = await validarCredenciaisOperador(usuarioInput, senhaInput);

    if (!validacao.valido || !validacao.operador) {
      return { sucesso: false, mensagem: validacao.mensagem || 'Usuário ou senha incorretos!' };
    }

    const opAtivo = validacao.operador;
    setOperadorAtivoId(opAtivo.id);
    localStorage.setItem('operadorAtivoId', opAtivo.id);

    const agora = new Date();
    const novaSessao: SessaoCaixaTurno = {
      id: 'sessao_' + Date.now(),
      lojaId: supermercadoAtual,
      operadorId: opAtivo.id,
      operadorNome: opAtivo.nome,
      dataAbertura: agora.toLocaleDateString('pt-BR'),
      horaAbertura: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestampAbertura: agora.getTime(),
      status: 'aberto',
      valorInicialSuprimento: valorInicial,
    };

    setSessaoCaixaAtiva(novaSessao);
    safeLocalStorageSet(`sessao_caixa_${supermercadoAtual}_${opAtivo.id}`, JSON.stringify(novaSessao));
    registrarLogAuditoria('Abertura de Caixa', `Caixa ABERTO por ${opAtivo.nome} (${opAtivo.cargo}) com troco inicial de R$ ${valorInicial.toFixed(2)}`);
    
    tocarSomSucessoVenda();
    alert(`✅ Caixa ABERTO com sucesso!\n\nOperador: ${opAtivo.nome}\nTroco Inicial: R$ ${valorInicial.toFixed(2)}`);
    return { sucesso: true };
  };

  const handleRegistrarMovimentacaoCaixa = (tipo: 'sangria' | 'suprimento', valor: number, descricao: string) => {
    if (!sessaoCaixaAtiva) return;
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const opNome = opAtivo ? opAtivo.nome : 'Administrador';

    const novaMov: MovimentacaoCaixa = {
      id: 'mov_' + Date.now(),
      lojaId: supermercadoAtual,
      sessaoId: sessaoCaixaAtiva.id,
      tipo,
      valor,
      descricao,
      operadorId: operadorAtivoId || 'admin',
      operadorNome: opNome,
      dataHora: new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR'),
    };

    const novaLista = [novaMov, ...movimentacoesCaixa];
    setMovimentacoesCaixa(novaLista);
    safeLocalStorageSet(`movimentacoes_caixa_${supermercadoAtual}`, JSON.stringify(novaLista));

    registrarLogAuditoria(
      tipo === 'sangria' ? 'Sangria de Caixa' : 'Suprimento de Caixa',
      `${tipo.toUpperCase()}: R$ ${valor.toFixed(2)} - Motivo: ${descricao}`
    );

    tocarBeepCaixa();
    alert(`✅ ${tipo === 'sangria' ? 'Sangria' : 'Suprimento'} de R$ ${valor.toFixed(2)} registrado com sucesso!`);
  };

  const handleFecharCaixa = async (
    dinheiroInformado: number,
    cartaoInformado: number,
    pixInformado: number,
    obs: string,
    usuarioInput: string,
    senhaInput: string
  ): Promise<{ sucesso: boolean; mensagem?: string }> => {
    if (!sessaoCaixaAtiva) {
      return { sucesso: false, mensagem: 'Não há sessão de caixa aberta no momento.' };
    }

    const validacao = await validarCredenciaisOperador(usuarioInput, senhaInput);
    if (!validacao.valido || !validacao.operador) {
      return { sucesso: false, mensagem: validacao.mensagem || 'Usuário ou senha incorretos para confirmar fechamento!' };
    }

    const agora = new Date();

    // Suprimentos e Sangrias deste turno
    const suprimentosSessao = movimentacoesCaixa
      .filter((m) => m.sessaoId === sessaoCaixaAtiva.id && m.tipo === 'suprimento')
      .reduce((a, b) => a + b.valor, 0);

    const sangriasSessao = movimentacoesCaixa
      .filter((m) => m.sessaoId === sessaoCaixaAtiva.id && m.tipo === 'sangria')
      .reduce((a, b) => a + b.valor, 0);

    // Filtra todas as vendas concluídas do turno deste operador nesta loja
    const vendasTurnoSessao = vendas.filter((v) => {
      if (v.status !== 'concluida') return false;
      if (v.lojaId && v.lojaId !== supermercadoAtual) return false;
      if (v.operadorId && v.operadorId !== sessaoCaixaAtiva.operadorId) return false;
      if (sessaoCaixaAtiva.timestampAbertura && v.timestamp) {
        return v.timestamp >= sessaoCaixaAtiva.timestampAbertura;
      }
      const dataVendaBr = v.data && /^\d{4}-\d{2}-\d{2}$/.test(v.data)
        ? v.data.split('-').reverse().join('/')
        : v.data;
      return dataVendaBr === sessaoCaixaAtiva.dataAbertura;
    });

    // Vendas por modalidade de pagamento
    const vendasDinheiroSessao = vendasTurnoSessao
      .filter((v) => v.formaPagamento === 'dinheiro')
      .reduce((a, b) => a + (b.valorTotal || 0), 0);

    const vendasPixSessao = vendasTurnoSessao
      .filter((v) => v.formaPagamento === 'pix')
      .reduce((a, b) => a + (b.valorTotal || 0), 0);

    const vendasCartaoSessao = vendasTurnoSessao
      .filter((v) => v.formaPagamento === 'cartao_credito' || v.formaPagamento === 'cartao_debito')
      .reduce((a, b) => a + (b.valorTotal || 0), 0);

    const vendasFiadoSessao = vendasTurnoSessao
      .filter((v) => v.formaPagamento === 'fiado')
      .reduce((a, b) => a + (b.valorTotal || 0), 0);

    const valorTotalVendasTurno = vendasDinheiroSessao + vendasPixSessao + vendasCartaoSessao + vendasFiadoSessao;

    // Cálculo dos valores esperados por modalidade
    // 1. Dinheiro físico esperado na gaveta = Fundo inicial + Suprimentos + Vendas em Dinheiro - Sangrias
    const dinheiroEsperado = sessaoCaixaAtiva.valorInicialSuprimento + suprimentosSessao + vendasDinheiroSessao - sangriasSessao;
    const cartaoEsperado = vendasCartaoSessao;
    const pixEsperado = vendasPixSessao;

    // Total Geral Esperado (Dinheiro na gaveta + Cartão + Pix)
    const totalEsperadoGeral = dinheiroEsperado + cartaoEsperado + pixEsperado;
    const totalInformadoGeral = (dinheiroInformado || 0) + (cartaoInformado || 0) + (pixInformado || 0);

    // Diferenças
    const diferencaDinheiro = (dinheiroInformado || 0) - dinheiroEsperado;
    const diferencaCartao = (cartaoInformado || 0) - cartaoEsperado;
    const diferencaPix = (pixInformado || 0) - pixEsperado;
    const diferencaTotalGeral = totalInformadoGeral - totalEsperadoGeral;

    const sessaoFechada: SessaoCaixaTurno = {
      ...sessaoCaixaAtiva,
      status: 'fechado',
      dataFechamento: agora.toLocaleDateString('pt-BR'),
      horaFechamento: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestampFechamento: agora.getTime(),
      valorDinheiroInformado: dinheiroInformado,
      valorCartaoInformado: cartaoInformado,
      valorPixInformado: pixInformado,
      valorTotalInformado: totalInformadoGeral,
      valorDinheiroEsperado: dinheiroEsperado,
      valorCartaoEsperado: cartaoEsperado,
      valorPixEsperado: pixEsperado,
      valorFiadoEsperado: vendasFiadoSessao,
      valorTotalVendasTurno: valorTotalVendasTurno,
      valorTotalEsperadoGeral: totalEsperadoGeral,
      diferencaDinheiro: diferencaDinheiro,
      diferencaCartao: diferencaCartao,
      diferencaPix: diferencaPix,
      diferencaTotalGeral: diferencaTotalGeral,
      observacoesFechamento: obs,
    };

    setSessaoCaixaAtiva(sessaoFechada);
    safeLocalStorageSet(
      `sessao_caixa_${supermercadoAtual}_${sessaoCaixaAtiva.operadorId || operadorAtivoId || 'op_padrao'}`,
      JSON.stringify(sessaoFechada)
    );

    const formataDiff = (diff: number) => {
      if (Math.abs(diff) < 0.01) return 'SEM DIFERENÇA';
      return diff > 0 ? `SOBRA DE R$ ${diff.toFixed(2)}` : `FALTA DE R$ ${Math.abs(diff).toFixed(2)}`;
    };

    const statusDiffDinheiro = formataDiff(diferencaDinheiro);
    const statusDiffPix = formataDiff(diferencaPix);
    const statusDiffCartao = formataDiff(diferencaCartao);
    const statusDiffGeral = formataDiff(diferencaTotalGeral);

    registrarLogAuditoria(
      'Fechamento de Caixa',
      `Fechamento autorizado por ${validacao.operador.nome}. ` +
      `Total Esperado: R$ ${totalEsperadoGeral.toFixed(2)} (Dinheiro Gaveta: R$ ${dinheiroEsperado.toFixed(2)}, PIX: R$ ${pixEsperado.toFixed(2)}, Cartão: R$ ${cartaoEsperado.toFixed(2)}), ` +
      `Total Informado: R$ ${totalInformadoGeral.toFixed(2)} (${statusDiffGeral})`
    );

    tocarSomSucessoVenda();

    alert(
      `🔒 CAIXA FECHADO COM SUCESSO!\n` +
      `Operador Responsável: ${validacao.operador.nome}\n\n` +
      `💵 DINHEIRO NA GAVETA (Fundo R$ ${sessaoCaixaAtiva.valorInicialSuprimento.toFixed(2)} + Vendas R$ ${vendasDinheiroSessao.toFixed(2)}):\n` +
      `  • Esperado: R$ ${dinheiroEsperado.toFixed(2)}\n` +
      `  • Informado: R$ ${(dinheiroInformado || 0).toFixed(2)} (${statusDiffDinheiro})\n\n` +
      `⚡ VENDAS NO PIX:\n` +
      `  • Esperado: R$ ${pixEsperado.toFixed(2)}\n` +
      `  • Informado: R$ ${(pixInformado || 0).toFixed(2)} (${statusDiffPix})\n\n` +
      `💳 VENDAS NO CARTÃO:\n` +
      `  • Esperado: R$ ${cartaoEsperado.toFixed(2)}\n` +
      `  • Informado: R$ ${(cartaoInformado || 0).toFixed(2)} (${statusDiffCartao})\n\n` +
      `══════════════════════════════════\n` +
      `📊 BALANÇO GERAL DO TURNO (Fundo + Vendas):\n` +
      `  • Total Geral Esperado: R$ ${totalEsperadoGeral.toFixed(2)}\n` +
      `  • Total Geral Informado: R$ ${totalInformadoGeral.toFixed(2)}\n` +
      `  • Resultado Geral: ${statusDiffGeral}`
    );

    if (motivoCaixaObrigatorio) {
      setMotivoCaixaObrigatorio(null);
      setModalCaixaVisivel(false);
      setTelaLoginVisivel(true);
    }

    return { sucesso: true };
  };

  const notificarSincronizacao = () => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('estoque_sync_channel');
        channel.postMessage({ type: 'SYNC', storeId: supermercadoAtual, senderTabId: tabIdRef.current });
        channel.close();
      } catch (e) {
        console.log('Sync broadcast:', e);
      }
    }
  };

  const recarregarDadosLocais = () => {
    const storeId = isModoCliente && publicLojaSlugAtivo
      ? (supermercadoAtual || 'loja_matriz_01')
      : (localStorage.getItem('supermercadoAtualId') || supermercadoAtual || 'loja_matriz_01');
    const storeName = localStorage.getItem('supermercadoNome') || nomeSupermercadoAtivo || 'Supermercado Matriz';
    if (!isModoCliente || !publicLojaSlugAtivo) {
      setSupermercadoAtual(storeId);
      setNomeSupermercadoAtivo(storeName);
    }

    const estSalvo = localStorage.getItem(`estoque_${storeId}`);
    if (estSalvo) {
      try {
        const parsed = JSON.parse(estSalvo);
        setEstoque(Array.isArray(parsed) ? parsed.map(sanitizarItemEstoque) : []);
      } catch {
        setEstoque([]);
      }
    } else {
      setEstoque([]);
    }

    if (!isModoCliente) {
      const vendSalvo = localStorage.getItem(`vendas_${storeId}`);
      if (vendSalvo) {
        try {
          setVendas(JSON.parse(vendSalvo));
        } catch (e) {}
      }

      const pedSalvo = localStorage.getItem(`pedidos_delivery_${storeId}`);
      if (pedSalvo) {
        try {
          const parsed: PedidoDelivery[] = JSON.parse(pedSalvo);
          if (Array.isArray(parsed)) {
            let temNovoPedidoPendente = false;
            parsed.forEach((p) => {
              if (p.status === 'pendente' && !pedidosPendentesConhecidosRef.current.has(p.id)) {
                pedidosPendentesConhecidosRef.current.add(p.id);
                temNovoPedidoPendente = true;
              }
            });
            if (temNovoPedidoPendente) {
              tocarAlertaNovoPedidoDelivery(configDelivery.repeticoesAlerta ?? 3);
            }
            setPedidosDelivery(parsed);
          }
        } catch (e) {}
      }
    }

    const cfgSalva = localStorage.getItem(`config_delivery_${storeId}`);
    if (cfgSalva) {
      try {
        setConfigDelivery(JSON.parse(cfgSalva));
      } catch (e) {}
    }

    const catSalvo = localStorage.getItem('catalogoGlobalFirebase');
    if (catSalvo) setCatalogoGlobal(JSON.parse(catSalvo));

    const listaSalva = localStorage.getItem('lista_supermercados_app');
    if (listaSalva) {
      try {
        setListaSupermercados(JSON.parse(listaSalva));
      } catch (e) {}
    }

    const opId = localStorage.getItem('operadorAtivoId') || 'op_padrao';
    const sessSalva = localStorage.getItem(`sessao_caixa_${storeId}_${opId}`) || localStorage.getItem(`sessao_caixa_${storeId}`);
    if (sessSalva) {
      try {
        setSessaoCaixaAtiva(JSON.parse(sessSalva));
      } catch (e) {}
    }

    const movSalva = localStorage.getItem(`movimentacoes_caixa_${storeId}`);
    if (movSalva) {
      try {
        setMovimentacoesCaixa(JSON.parse(movSalva));
      } catch (e) {}
    }

    const devSalvo = localStorage.getItem(`clientes_devedores_${storeId}`);
    if (devSalvo) {
      try {
        setClientesDevedores(JSON.parse(devSalvo));
      } catch (e) {}
    }
  };

  // Helper to format date YYYY-MM-DD -> DD/MM/YYYY
  const formatarData = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length !== 3) return d;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  // Menu Drawer
  const abasComRetornoMenuRef = useRef<Set<string>>(new Set());
  const abrirMenu = () => setMenuAtivo(true);
  const fecharMenu = () => setMenuAtivo(false);
  const abrirTelaPeloMenu = (
    aba: AbaSecundariaSistema | 'cardapio_cliente',
    acaoAbrir: () => void
  ) => {
    abasComRetornoMenuRef.current.add(aba);
    acaoAbrir();
    fecharMenu();
  };

  // Supermarket Management Modal / Screen
  const abrirModalSupermercado = () => {
    fecharMenu();
    setLojaEditandoId(null);
    setRegLojaNome('');
    setRegLojaCnpj('');
    setRegLojaSenha('');
    setRegLojaConfirmarSenha('');
    setRegLojaLimiteCaixas(5);
    setRegLojaLimiteSupervisores(2);
    setRegLojaPermissoes(PERMISSOES_LOJA_PADRAO);
    setRegLojaSegmento('adega_bebidas');
    setSenhaVisivel(false);
    setMsgRegLoja('');
    setBuscaMasterBd('');
    setModalSupermercadoVisivel(true);
  };

  const alternarVisibilidadeSenha = () => {
    setSenhaVisivel((prev) => !prev);
  };

  const alternarPermissaoLoja = (chave: keyof PermissoesLoja) => {
    setRegLojaPermissoes((prev) => ({
      ...prev,
      [chave]: !prev[chave],
    }));
  };

  const marcarTodasPermissoesLoja = (status: boolean) => {
    setRegLojaPermissoes((prev) => ({
      caixa: status,
      gestao_caixa: status,
      estoque: status,
      usuarios: status,
      relatorios: status,
      estorno: status,
      graficos: status,
      devedores: status,
      inteligencia_estoque: status,
      ocr_ia: status,
      etiquetas: status,
      balanca: status,
      alertas: status,
      alertas_whatsapp: status,
      baixa_estoque: status,
      exportar_dados: status,
      catalogo_global: status,
      reimprimir_cupom: status,
      manual_ajuda: status,
      delivery: prev.delivery ?? false,
      editar_foto_produto_codigo_barras: prev.editar_foto_produto_codigo_barras ?? false,
      cadastro_livre_sem_codigo_barras: prev.cadastro_livre_sem_codigo_barras ?? false,
    }));
  };

  // Grava loja como Master e, se outra aba tiver sobrescrito o Firebase Auth com sessão de loja, tenta renovar o token Master uma vez antes de abortar
  const salvarSupermercadoComoMaster = async (
    lojaAtualizada: Supermercado
  ): Promise<{
    ok: boolean;
    permissaoNegada?: boolean;
    sessaoMasterValida?: boolean;
    codigo?: string;
    erro?: string;
  }> => {
    let res = await salvarSupermercadoFirestore(lojaAtualizada);
    let sessaoMasterValida = false;
    if (!res.ok && res.permissaoNegada && perfilAtivo === 'dona_app') {
      const renov = await renovarSessaoFirebaseServidor().catch(() => ({ autenticado: false }));
      if (renov.autenticado && auth?.currentUser) {
        const tokenRes = await auth.currentUser.getIdTokenResult(true).catch(() => null);
        const claims = (tokenRes?.claims || {}) as Record<string, unknown>;
        const ehMaster = tokenFirebasePertenceAoMaster(claims);
        sessaoMasterValida = ehMaster;
        setFirebaseAuthEhMaster(ehMaster);
        setFirebaseAuthRoleAtual(String(claims.role || ''));
        if (ehMaster) {
          res = await salvarSupermercadoFirestore(lojaAtualizada);
        }
      } else if (auth?.currentUser && !auth.currentUser.isAnonymous) {
        const tokenRes = await auth.currentUser.getIdTokenResult().catch(() => null);
        const claims = (tokenRes?.claims || {}) as Record<string, unknown>;
        sessaoMasterValida = tokenFirebasePertenceAoMaster(claims);
      }
    }
    return { ...res, sessaoMasterValida };
  };

  const renderizarErroSalvarLojaMaster = (resSave: {
    permissaoNegada?: boolean;
    sessaoMasterValida?: boolean;
    codigo?: string;
    erro?: string;
  }) => {
    if (resSave.permissaoNegada && resSave.sessaoMasterValida) {
      return (
        <span style={{ color: '#dc2626', fontWeight: 700 }}>
          ❌ O banco de dados recusou a gravação ({resSave.codigo || 'permission-denied'}) mesmo com sua sessão Master ativa. Recarregue a página e tente novamente.
        </span>
      );
    }
    if (resSave.permissaoNegada) {
      return (
        <span style={{ color: '#dc2626', fontWeight: 700, display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <span>
            ❌ Não foi possível salvar no banco de dados: sua sessão Master foi substituída por um login de loja em outra aba deste navegador (ou expirou). Use aba anônima para testar lojas.
          </span>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              background: '#dc2626',
              color: '#ffffff',
              border: '1px solid #b91c1c',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            🔐 Refazer Login Master
          </button>
        </span>
      );
    }
    return (
      <span style={{ color: '#dc2626', fontWeight: 700 }}>
        ❌ Erro ao salvar loja no Firestore: {resSave.erro || 'falha desconhecida'}
      </span>
    );
  };

  // Ativar / Desativar permissão da loja editar foto de produtos com código de barras já cadastrados (Exclusivo Dona do App)
  const alternarEdicaoFotoCodigoBarrasLoja = async (idLoja: string) => {
    const loja = listaSupermercados.find((l) => l.id === idLoja);
    if (!loja) return;
    const listaAnterior = [...listaSupermercados];
    const regPermAnterior = { ...regLojaPermissoes };
    const atualAtivo = lojaPodeEditarFotoCodigoBarras(loja);
    const novoStatusFoto = !atualAtivo;

    const novaLista = listaSupermercados.map((l) => {
      if (l.id === idLoja) {
        return {
          ...l,
          permissoesLoja: {
            ...PERMISSOES_LOJA_PADRAO,
            ...(l.permissoesLoja || {}),
            editar_foto_produto_codigo_barras: novoStatusFoto,
          },
        };
      }
      return l;
    });

    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));

    const lojaAtualizada = novaLista.find((l) => l.id === idLoja);
    if (lojaAtualizada) {
      localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAtualizada));
    }

    if (lojaEditandoId === idLoja) {
      setRegLojaPermissoes((prev) => ({
        ...prev,
        editar_foto_produto_codigo_barras: novoStatusFoto,
      }));
    }

    if (lojaAtualizada) {
      const resSave = await salvarSupermercadoComoMaster(lojaAtualizada);
      if (!resSave.ok) {
        setListaSupermercados(listaAnterior);
        localStorage.setItem('lista_supermercados_app', JSON.stringify(listaAnterior));
        const lojaAntiga = listaAnterior.find((l) => l.id === idLoja);
        if (lojaAntiga) {
          localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAntiga));
        }
        if (lojaEditandoId === idLoja) {
          setRegLojaPermissoes(regPermAnterior);
        }
        setMsgRegLoja(renderizarErroSalvarLojaMaster(resSave));
        setTimeout(() => setMsgRegLoja(''), 12000);
        return;
      }
    }

    setMsgRegLoja(
      <span style={{ color: novoStatusFoto ? '#059669' : '#d97706', fontWeight: 700 }}>
        {novoStatusFoto
          ? `📸 Edição de foto em produtos com código de barras LIBERADA para "${loja.nome}"!`
          : `🔒 Edição de foto em produtos com código de barras BLOQUEADA para "${loja.nome}"!`}
      </span>
    );
    setTimeout(() => setMsgRegLoja(''), 4000);
  };

  // Ativar / Desativar Modo Cadastro Livre (código de barras opcional + sem exigir validade, ideal p/ Utilidades do Lar)
  const alternarCadastroLivreLoja = async (idLoja: string) => {
    const loja = listaSupermercados.find((l) => l.id === idLoja);
    if (!loja) return;
    const listaAnterior = [...listaSupermercados];
    const regPermAnterior = { ...regLojaPermissoes };
    const regSegAnterior = regLojaSegmento;
    const atualAtivo = lojaUsaCadastroLivreSemEan(loja);
    const novoStatusLivre = !atualAtivo;
    const novoSegmento: SegmentoLoja = novoStatusLivre
      ? loja.segmentoLoja && loja.segmentoLoja !== 'adega_bebidas'
        ? loja.segmentoLoja
        : 'utilidades_lar'
      : loja.segmentoLoja === 'utilidades_lar'
      ? 'adega_bebidas'
      : obterSegmentoLoja(loja);

    const novaLista = listaSupermercados.map((l) => {
      if (l.id === idLoja) {
        return {
          ...l,
          segmentoLoja: novoSegmento,
          permissoesLoja: {
            ...PERMISSOES_LOJA_PADRAO,
            ...(l.permissoesLoja || {}),
            cadastro_livre_sem_codigo_barras: novoStatusLivre,
          },
        };
      }
      return l;
    });

    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));

    const lojaAtualizada = novaLista.find((l) => l.id === idLoja);
    if (lojaAtualizada) {
      localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAtualizada));
    }

    if (lojaEditandoId === idLoja) {
      setRegLojaSegmento(novoSegmento);
      setRegLojaPermissoes((prev) => ({
        ...prev,
        cadastro_livre_sem_codigo_barras: novoStatusLivre,
      }));
    }

    if (lojaAtualizada) {
      const resSave = await salvarSupermercadoComoMaster(lojaAtualizada);
      if (!resSave.ok) {
        setListaSupermercados(listaAnterior);
        localStorage.setItem('lista_supermercados_app', JSON.stringify(listaAnterior));
        const lojaAntiga = listaAnterior.find((l) => l.id === idLoja);
        if (lojaAntiga) {
          localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAntiga));
        }
        if (lojaEditandoId === idLoja) {
          setRegLojaPermissoes(regPermAnterior);
          setRegLojaSegmento(regSegAnterior);
        }
        setMsgRegLoja(renderizarErroSalvarLojaMaster(resSave));
        setTimeout(() => setMsgRegLoja(''), 12000);
        return;
      }
    }

    setMsgRegLoja(
      <span style={{ color: novoStatusLivre ? '#059669' : '#0284c7', fontWeight: 700 }}>
        {novoStatusLivre
          ? `🍽️ Modo Utilidades do Lar / Cadastro Livre ATIVADO para "${loja.nome}"!`
          : `🍺 Modo Padrão (Código de Barras EAN) ATIVADO para "${loja.nome}"!`}
      </span>
    );
    setTimeout(() => setMsgRegLoja(''), 4000);
  };

  // Ativar / Desativar Extensão Paga de Delivery diretamente na lista de lojas (Exclusivo Dona do App)
  const alternarExtensaoDeliveryLoja = async (idLoja: string) => {
    const loja = listaSupermercados.find((l) => l.id === idLoja);
    if (!loja) return;
    const listaAnterior = [...listaSupermercados];
    const regPermAnterior = { ...regLojaPermissoes };
    const atualAtivo = loja.permissoesLoja?.delivery !== false;
    const novoStatusDelivery = !atualAtivo;

    const novaLista = listaSupermercados.map((l) => {
      if (l.id === idLoja) {
        return {
          ...l,
          permissoesLoja: {
            ...PERMISSOES_LOJA_PADRAO,
            ...(l.permissoesLoja || {}),
            delivery: novoStatusDelivery,
          },
        };
      }
      return l;
    });

    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));

    const lojaAtualizada = novaLista.find((l) => l.id === idLoja);
    if (lojaAtualizada) {
      localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAtualizada));
    }

    if (lojaEditandoId === idLoja) {
      setRegLojaPermissoes((prev) => ({ ...prev, delivery: novoStatusDelivery }));
    }

    if (lojaAtualizada) {
      const resSave = await salvarSupermercadoComoMaster(lojaAtualizada);
      if (!resSave.ok) {
        setListaSupermercados(listaAnterior);
        localStorage.setItem('lista_supermercados_app', JSON.stringify(listaAnterior));
        const lojaAntiga = listaAnterior.find((l) => l.id === idLoja);
        if (lojaAntiga) {
          localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAntiga));
        }
        if (lojaEditandoId === idLoja) {
          setRegLojaPermissoes(regPermAnterior);
        }
        setMsgRegLoja(renderizarErroSalvarLojaMaster(resSave));
        setTimeout(() => setMsgRegLoja(''), 12000);
        return;
      }
    }

    // Sincroniza imediatamente no ConfigDelivery do Firestore (ID e slug) para bloquear/liberar PDV e Cardápio em tempo real
    try {
      const cfgSalva = localStorage.getItem(`config_delivery_${idLoja}`);
      const cfgBase = cfgSalva ? JSON.parse(cfgSalva) : { ...DEFAULT_CONFIG_DELIVERY };
      const novaCfg = { ...cfgBase, extensaoContratada: novoStatusDelivery };
      if (idLoja === supermercadoAtual) {
        setConfigDelivery(novaCfg);
      }
      safeLocalStorageSet(`config_delivery_${idLoja}`, JSON.stringify(novaCfg));
      await salvarConfigDeliveryFirestore(idLoja, novaCfg);
      if (loja.slug && loja.slug !== idLoja) {
        safeLocalStorageSet(`config_delivery_${loja.slug}`, JSON.stringify(novaCfg));
        await salvarConfigDeliveryFirestore(loja.slug, novaCfg, { espelharLoja: false });
      }
    } catch (e) {}

    notificarSincronizacao();
    setMsgRegLoja(
      <span style={{ color: novoStatusDelivery ? '#059669' : '#d97706', fontWeight: 700 }}>
        {novoStatusDelivery
          ? `🛵 Extensão Delivery ATIVADA no plano da loja "${loja.nome}"!`
          : `🔒 Extensão Delivery DESATIVADA no plano da loja "${loja.nome}"!`}
      </span>
    );
    setTimeout(() => setMsgRegLoja(''), 4000);
  };

  const salvarNovoSupermercado = async () => {
    const nome = regLojaNome.trim();
    const cnpj = regLojaCnpj.trim();
    const senha = regLojaSenha.trim();
    const confirmarSenha = regLojaConfirmarSenha.trim();

    const idLoja = lojaEditandoId || 'loja_' + cnpj.replace(/\D/g, '');
    const lojaExistente = listaSupermercados.find((l) => l.id === idLoja);

    if (!nome || !cnpj) {
      setMsgRegLoja(<span style={{ color: 'var(--erro)' }}>Preencha o Nome e o CNPJ da loja!</span>);
      return;
    }

    let senhaHashFinal = lojaExistente?.senhaHash;
    let senhaSaltFinal = lojaExistente?.senhaSalt;
    const alterouSenhaLoja = !lojaExistente || senha.length > 0 || confirmarSenha.length > 0;

    // Se for nova loja ou se digitou nova senha na edição, exige política obrigatória (mínimo 8 caracteres + confirmação dupla)
    if (alterouSenhaLoja) {
      const validacao = validarPoliticaSenha(senha, confirmarSenha);
      if (!validacao.valida) {
        setMsgRegLoja(<span style={{ color: 'var(--erro)', fontWeight: 700 }}>⚠️ {validacao.erro}</span>);
        return;
      }
      const gerado = await criarHashComSalt(senha);
      senhaHashFinal = gerado.senhaHash;
      senhaSaltFinal = gerado.senhaSalt;
    }

    const limCaixasNum = Math.max(0, Number(regLojaLimiteCaixas) || 0);
    const limSupNum = Math.max(0, Number(regLojaLimiteSupervisores) || 0);
    const slugCalculado = lojaExistente?.slug || normalizarSlugLoja(nome);

    const dadosLoja: Supermercado = garantirTokensLoja(
      {
        id: idLoja,
        nome,
        slug: slugCalculado,
        cnpj,
        senha: '', // Zero Plaintext: apenas o hash SHA-256 + Salt é armazenado
        senhaAdmin: '',
        senhaHash: senhaHashFinal,
        senhaSalt: senhaSaltFinal,
        senhaAlgo: alterouSenhaLoja ? 'sha256' : lojaExistente?.senhaAlgo,
        senhaHashPbkdf2: alterouSenhaLoja ? '' : lojaExistente?.senhaHashPbkdf2,
        senhaSaltPbkdf2: alterouSenhaLoja ? '' : lojaExistente?.senhaSaltPbkdf2,
        senhaPbkdf2RefSalt: alterouSenhaLoja ? '' : lojaExistente?.senhaPbkdf2RefSalt,
        senha_revogada: false,
        permissoesLoja: {
          ...PERMISSOES_LOJA_PADRAO,
          ...regLojaPermissoes,
          editar_foto_produto_codigo_barras: regLojaPermissoes.editar_foto_produto_codigo_barras === true,
          cadastro_livre_sem_codigo_barras: regLojaPermissoes.cadastro_livre_sem_codigo_barras === true,
        },
        segmentoLoja: regLojaSegmento,
        limiteCaixas: limCaixasNum,
        limiteSupervisores: limSupNum,
        status: lojaExistente?.status || 'ativo',
        motivoBloqueio: lojaExistente?.motivoBloqueio || '',
        dataCadastro: lojaExistente?.dataCadastro || new Date().toLocaleDateString('pt-BR'),
        token_admin: lojaExistente?.token_admin,
        token_garcom: lojaExistente?.token_garcom,
        token_cozinha: lojaExistente?.token_cozinha,
        token_caixa: lojaExistente?.token_caixa,
        chavePix: lojaExistente?.chavePix,
        permitirVendaSemEstoque: lojaExistente?.permitirVendaSemEstoque,
        botoesOcultosPdv: lojaExistente?.botoesOcultosPdv,
        acrescimoHorario: lojaExistente?.acrescimoHorario,
        configFiscal: lojaExistente?.configFiscal,
      },
      !lojaExistente
    );

    const resSave = await salvarSupermercadoComoMaster(dadosLoja);
    if (!resSave.ok) {
      setMsgRegLoja(renderizarErroSalvarLojaMaster(resSave));
      setTimeout(() => setMsgRegLoja(''), 12000);
      return;
    }

    let novaLista = [...listaSupermercados];
    const index = novaLista.findIndex((l) => l.id === idLoja);
    if (index !== -1) {
      novaLista[index] = dadosLoja;
    } else {
      novaLista.push(dadosLoja);
    }

    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));
    localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(dadosLoja));

    // Sincroniza status da Extensão Delivery no ConfigDelivery (ID e slug) para refletir no PDV e Link do Cliente imediatamente
    try {
      const deliveryAtivoPlano = dadosLoja.permissoesLoja?.delivery !== false;
      const cfgSalva = localStorage.getItem(`config_delivery_${idLoja}`);
      const cfgBase = cfgSalva ? JSON.parse(cfgSalva) : { ...DEFAULT_CONFIG_DELIVERY };
      const novaCfg = { ...cfgBase, extensaoContratada: deliveryAtivoPlano };
      setConfigDelivery(novaCfg);
      safeLocalStorageSet(`config_delivery_${idLoja}`, JSON.stringify(novaCfg));
      await salvarConfigDeliveryFirestore(idLoja, novaCfg);
      if (slugCalculado && slugCalculado !== idLoja) {
        safeLocalStorageSet(`config_delivery_${slugCalculado}`, JSON.stringify(novaCfg));
        await salvarConfigDeliveryFirestore(slugCalculado, novaCfg, { espelharLoja: false });
      }
    } catch (e) {}

    setSupermercadoAtual(idLoja);
    setNomeSupermercadoAtivo(nome);

    localStorage.setItem('supermercadoAtualId', idLoja);
    localStorage.setItem('supermercadoNome', nome);

    const estSalvo = localStorage.getItem(`estoque_${idLoja}`);
    if (estSalvo) {
      try {
        const parsed = JSON.parse(estSalvo);
        setEstoque(Array.isArray(parsed) ? parsed.map(sanitizarItemEstoque) : []);
      } catch {
        setEstoque([]);
      }
    } else {
      setEstoque([]);
    }

    setMsgRegLoja(<span style={{ color: 'var(--sucesso)' }}>✅ Supermercado salvo com suas permissões!</span>);
    notificarSincronizacao();

    setLojaEditandoId(null);
    setRegLojaNome('');
    setRegLojaCnpj('');
    setRegLojaSenha('');
    setRegLojaConfirmarSenha('');
    setRegLojaPermissoes(PERMISSOES_LOJA_PADRAO);
    setRegLojaSegmento('adega_bebidas');

    setTimeout(() => {
      setMsgRegLoja('');
    }, 2000);
  };

  // Bloquear / Desbloquear Supermercado (Exclusivo Dono do App)
  const alternarBloqueioSupermercado = (idLoja: string) => {
    const loja = listaSupermercados.find((l) => l.id === idLoja);
    if (!loja) return;

    const novoStatus: 'ativo' | 'bloqueado' = loja.status === 'bloqueado' ? 'ativo' : 'bloqueado';
    const confirmMsg =
      novoStatus === 'bloqueado'
        ? `[Dona do App] Deseja realmente BLOQUEAR o supermercado "${loja.nome}"?\n\nOs administradores e funcionários desta loja não conseguirão mais acessar ou operar o sistema.`
        : `[Dona do App] Deseja DESBLOQUEAR o supermercado "${loja.nome}"?\n\nO acesso para toda a equipe da loja será restabelecido imediatamente.`;

    if (confirm(confirmMsg)) {
      let motivo = loja.motivoBloqueio || '';
      if (novoStatus === 'bloqueado') {
        const motivoDigitado = prompt(
          'Motivo do bloqueio da loja (exibido para a equipe ao tentar entrar):',
          'Mensalidade pendente / Suspensão administrativa pelo Dono do App'
        );
        motivo = motivoDigitado ? motivoDigitado.trim() : 'Suspensão administrativa pelo Dono do App';
      }

      const novaLista = listaSupermercados.map((l) => {
        if (l.id === idLoja) {
          return {
            ...l,
            status: novoStatus,
            motivoBloqueio: novoStatus === 'bloqueado' ? motivo : '',
          };
        }
        return l;
      });

      setListaSupermercados(novaLista);
      localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));

      const lojaAtualizada = novaLista.find((l) => l.id === idLoja);
      if (lojaAtualizada) {
        salvarSupermercadoFirestore(lojaAtualizada);
        localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaAtualizada));
      }

      setMsgRegLoja(
        <span style={{ color: novoStatus === 'bloqueado' ? '#dc2626' : '#16a34a', fontWeight: 700 }}>
          {novoStatus === 'bloqueado'
            ? `🚫 Supermercado "${loja.nome}" BLOQUEADO com sucesso!`
            : `✅ Supermercado "${loja.nome}" DESBLOQUEADO com sucesso!`}
        </span>
      );
      setTimeout(() => setMsgRegLoja(''), 4000);
    }
  };

  const copiarLinkComFeedback = (chave: string, url: string) => {
    navigator.clipboard.writeText(url);
    setLinkCopiadoFeedback(chave);
    setTimeout(() => setLinkCopiadoFeedback(null), 2200);
  };

  const regenerarTokensExclusivosLoja = (idLoja: string) => {
    const loja = listaSupermercados.find((l) => l.id === idLoja);
    if (!loja) return;
    if (
      !confirm(
        `Deseja gerar um NOVO token secreto para o Link Oficial da loja "${loja.nome}"?\n\nO link antigo da loja deixará de funcionar imediatamente.`
      )
    ) {
      return;
    }

    const lojaComNovosTokens = garantirTokensLoja(loja, true);
    const novaLista = listaSupermercados.map((l) => (l.id === idLoja ? lojaComNovosTokens : l));
    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));
    localStorage.setItem(`config_supermercado_${idLoja}`, JSON.stringify(lojaComNovosTokens));
    salvarSupermercadoFirestore(lojaComNovosTokens);
    setMsgRegLoja(
      <span style={{ color: '#059669', fontWeight: 700 }}>
        🔐 Novos tokens exclusivos gerados com sucesso para "{loja.nome}"!
      </span>
    );
    setTimeout(() => setMsgRegLoja(''), 4000);
  };

  const revogarBloqueiosTentativasLogin = async () => {
    revogarLockoutLoja();
    listaSupermercados.forEach((l) => revogarLockoutLoja(l.id));
    const res = await revogarLockoutLojaServidor();
    if (res.revogado || res.fallbackLocal) {
      setMsgRegLoja(
        <span style={{ color: '#059669', fontWeight: 700 }}>
          🔓 Bloqueio temporário por tentativas falhas (15 min) revogado com sucesso no servidor!
        </span>
      );
    } else {
      setMsgRegLoja(
        <span style={{ color: '#dc2626', fontWeight: 700 }}>
          ⚠️ {res.erro || 'Não foi possível revogar o bloqueio no servidor.'}
        </span>
      );
    }
    setTimeout(() => setMsgRegLoja(''), 4500);
  };

  const handleAtualizarLojaGerenciarSenha = (lojaAtualizada: Supermercado, resumoAcao: string) => {
    const novaLista = listaSupermercados.map((l) => (l.id === lojaAtualizada.id ? lojaAtualizada : l));
    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));
    localStorage.setItem(`config_supermercado_${lojaAtualizada.id}`, JSON.stringify(lojaAtualizada));
    salvarSupermercadoFirestore(lojaAtualizada);
    setLojaGerenciandoSenha(lojaAtualizada);
    setMsgRegLoja(<span style={{ color: '#059669', fontWeight: 700 }}>{resumoAcao}</span>);
    setTimeout(() => setMsgRegLoja(''), 4500);
  };

  const handleRedefinirSenhaLojaRevogada = (
    lojaId: string,
    senhaHash: string,
    senhaSalt: string,
    jaPersistidoNoServidor = false
  ) => {
    const novaLista = listaSupermercados.map((l) => {
      if (l.id === lojaId) {
        return {
          ...l,
          senha: '',
          senhaAdmin: '',
          senhaHash,
          senhaSalt,
          ...(jaPersistidoNoServidor
            ? {}
            : {
                senhaAlgo: 'sha256',
                senhaHashPbkdf2: '',
                senhaSaltPbkdf2: '',
                senhaPbkdf2RefSalt: '',
              }),
          senha_revogada: false,
        };
      }
      return l;
    });
    setListaSupermercados(novaLista);
    localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));
    const lojaAtualizada = novaLista.find((l) => l.id === lojaId);
    if (lojaAtualizada) {
      localStorage.setItem(`config_supermercado_${lojaId}`, JSON.stringify(lojaAtualizada));
      if (!jaPersistidoNoServidor) {
        salvarSupermercadoFirestore(lojaAtualizada);
      }
    }
  };

  const prepararEdicaoLoja = (loja: Supermercado) => {
    setLojaEditandoId(loja.id);
    setRegLojaNome(loja.nome || '');
    setRegLojaCnpj(loja.cnpj || '');
    setRegLojaSenha('');
    setRegLojaConfirmarSenha('');
    setRegLojaLimiteCaixas(loja.limiteCaixas !== undefined && loja.limiteCaixas !== null ? loja.limiteCaixas : 5);
    setRegLojaLimiteSupervisores(loja.limiteSupervisores !== undefined && loja.limiteSupervisores !== null ? loja.limiteSupervisores : 2);
    setRegLojaSegmento(obterSegmentoLoja(loja));
    setRegLojaPermissoes({
      ...PERMISSOES_LOJA_PADRAO,
      ...(loja.permissoesLoja || {}),
      cadastro_livre_sem_codigo_barras: lojaUsaCadastroLivreSemEan(loja),
    });
    setSenhaVisivel(true);
    setMsgRegLoja(<span style={{ color: 'var(--primario)' }}>Editando: {loja.nome || ''}</span>);
  };

  const excluirSupermercado = async (idLoja: string) => {
    const lojaExcluir = listaSupermercados.find((l) => l.id === idLoja);
    if (!lojaExcluir) return;
    if (confirm(`Deseja realmente excluir o supermercado "${lojaExcluir.nome}" (${lojaExcluir.cnpj}) e todos os seus dados vinculados do banco de dados?`)) {
      const novaLista = listaSupermercados.filter((l) => l.id !== idLoja);
      setListaSupermercados(novaLista);
      localStorage.setItem('lista_supermercados_app', JSON.stringify(novaLista));

      // Limpeza de chaves locais da loja excluída
      localStorage.removeItem(`estoque_${idLoja}`);
      localStorage.removeItem(`vendas_${idLoja}`);
      localStorage.removeItem(`operadores_caixa_${idLoja}`);
      localStorage.removeItem(`clientes_devedores_${idLoja}`);
      localStorage.removeItem(`logs_auditoria_${idLoja}`);
      localStorage.removeItem(`sessao_caixa_${idLoja}`);
      localStorage.removeItem(`movimentacoes_caixa_${idLoja}`);
      localStorage.removeItem(`config_supermercado_${idLoja}`);

      // Exclusão definitiva no Firestore
      await excluirSupermercadoFirestore(idLoja);

      if (supermercadoAtual === idLoja) {
        if (novaLista.length > 0) {
          alternarLojaAtiva(novaLista[0]);
        } else {
          setSupermercadoAtual('');
          setNomeSupermercadoAtivo('');
          localStorage.removeItem('supermercadoAtualId');
          localStorage.removeItem('supermercadoNome');
        }
      }

      setMsgRegLoja(<span style={{ color: 'var(--sucesso)' }}>🗑️ Supermercado "{lojaExcluir.nome}" excluído do banco de dados!</span>);
      setTimeout(() => setMsgRegLoja(''), 3000);
    }
  };

  const limparTodasLojasDeTeste = async () => {
    if (confirm('⚠️ ATENÇÃO [Dona do App]: Deseja excluir TODAS as lojas cadastradas de teste do banco de dados para iniciar o sistema 100% limpo em produção?')) {
      for (const l of listaSupermercados) {
        localStorage.removeItem(`estoque_${l.id}`);
        localStorage.removeItem(`vendas_${l.id}`);
        localStorage.removeItem(`operadores_caixa_${l.id}`);
        localStorage.removeItem(`clientes_devedores_${l.id}`);
        localStorage.removeItem(`logs_auditoria_${l.id}`);
        localStorage.removeItem(`sessao_caixa_${l.id}`);
        localStorage.removeItem(`movimentacoes_caixa_${l.id}`);
        localStorage.removeItem(`config_supermercado_${l.id}`);
      }
      setListaSupermercados([]);
      localStorage.setItem('lista_supermercados_app', JSON.stringify([]));
      setSupermercadoAtual('');
      setNomeSupermercadoAtivo('');
      localStorage.removeItem('supermercadoAtualId');
      localStorage.removeItem('supermercadoNome');

      await limparTodasLojasDeTesteFirestore();
      setMsgRegLoja(<span style={{ color: 'var(--sucesso)' }}>🧹 Todas as lojas de teste foram removidas com sucesso! Você já pode cadastrar suas lojas reais de produção.</span>);
      setTimeout(() => setMsgRegLoja(''), 4500);
    }
  };

  const excluirProdutoCatalogoMaster = async (codigo: string) => {
    const prod = catalogoGlobal.find((c) => c.codigo === codigo);
    const nomeProd = prod ? prod.nome : codigo;
    if (confirm(`[Dona do App] Deseja excluir permanentemente o produto "${nomeProd}" (Cód: ${codigo}) do Catálogo Global e de todos os estoques da Adega/Loja?`)) {
      // 1. Remove do Catálogo Global
      const novoCat = catalogoGlobal.filter((c) => c.codigo !== codigo);
      setCatalogoGlobal(novoCat);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novoCat));
      await excluirProdutoCatalogoFirestore(codigo);
        setTotalProdutosCadastrados((prev) => {
          const n = Math.max(0, prev - 1);
          safeLocalStorageSet('total_produtos_catalogo_banco', String(n));
          return n;
        });

      // 2. Remove também de todo o estoque da loja atual e atualiza a tela
      const novoEstoque = estoque.filter((p) => p.codigo !== codigo);
      setEstoque(novoEstoque);
      safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
      await excluirTodosLotesProdutoEstoqueFirestore(codigo, supermercadoAtual);

      alert(`🗑️ Produto "${nomeProd}" excluído com sucesso do Catálogo e do Estoque!`);
    }
  };

  const excluirItemEstoqueMaster = async (codigo: string, validade: string, lote: string, lojaId: string) => {
    const lojaNome = listaSupermercados.find((l) => l.id === lojaId)?.nome || lojaId;
    if (confirm(`[Dona do App] Deseja excluir este item de estoque da loja "${lojaNome}"?`)) {
      if (lojaId === supermercadoAtual) {
        const novoEstoque = estoque.filter(
          (p) => !(p.codigo === codigo && p.validade === validade && p.lote === lote)
        );
        setEstoque(novoEstoque);
        safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
      }
      if (lojaId === lojaInspecionadaMasterId) {
        setEstoqueLojaMaster((prev) => {
          const filtrado = prev.filter(
            (p) => !(p.codigo === codigo && p.validade === validade && p.lote === lote)
          );
          safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify(filtrado));
          return filtrado;
        });
      }
      await excluirItemEstoqueFirestore(codigo, validade, lote, lojaId);
      alert('🗑️ Item removido do estoque da loja!');
    }
  };

  const abrirConversorSemCodigoBarras = async (item: ItemEstoque, lojaIdAlvo: string) => {
    const lojaId = String(lojaIdAlvo || supermercadoAtual || '').trim();
    if (!lojaId) return;
    const lojaNome = listaSupermercados.find((l) => l.id === lojaId)?.nome || lojaId;
    const baseEstoque =
      lojaId === supermercadoAtual
        ? estoque
        : estoqueLojaMaster.length > 0 && lojaId === lojaInspecionadaMasterId
        ? estoqueLojaMaster
        : await buscarEstoqueLojaMasterFirestore(lojaId);

    const codOrig = String(item.codigo || '').trim();
    const codigoSugerido = gerarCodigoInternoUnicoParaLoja(baseEstoque, 'BAL', codOrig);
    const analise = analisarConversaoParaSemCodigoBarras(baseEstoque, codOrig, codigoSugerido);
    const existeNoCatGlobal = catalogoGlobal.some((c) => String(c.codigo || '').trim() === codOrig);

    setModalConverterSemCodigo({
      lojaId,
      lojaNome,
      item: analise.lotesOrigem[0] || item,
      lotesCount: Math.max(1, analise.lotesOrigem.length),
      totalUnidades: analise.totalUnidades || Number(item.quantidade) || 0,
      codigoOrigem: codOrig,
      novoCodigo: codigoSugerido,
      prefixoSelecionado: 'BAL',
      estoqueIlimitado: Boolean(item.estoqueIlimitado),
      removerDoCatalogoGlobal: false,
      mesclarComExistenteCodigo: null,
      outrasLojasCount: null,
      existeNoCatalogoGlobal: existeNoCatGlobal,
      salvando: false,
      erro: '',
    });

    if (existeNoCatGlobal) {
      diagnosticarUsoCodigoOutrasLojasFirestore(codOrig, lojaId).then((diag) => {
        setModalConverterSemCodigo((prev) => {
          if (!prev || prev.codigoOrigem !== codOrig || prev.lojaId !== lojaId) return prev;
          return {
            ...prev,
            outrasLojasCount: diag.outrasLojasIds.length,
            removerDoCatalogoGlobal: diag.outrasLojasIds.length === 0,
          };
        });
      });
    } else {
      setModalConverterSemCodigo((prev) => (prev ? { ...prev, outrasLojasCount: 0 } : prev));
    }
  };

  const abrirConversorSemCodigoPorCatalogo = async (cat: ProdutoCatalogo) => {
    const cod = String(cat.codigo || '').trim();
    const lojaPref = lojaInspecionadaMasterId || supermercadoAtual || listaSupermercados[0]?.id || '';
    const basePref = lojaPref === supermercadoAtual ? estoque : estoqueLojaMaster;
    const itemLocal = basePref.find((p) => String(p.codigo || '').trim() === cod);
    if (itemLocal && lojaPref) {
      await abrirConversorSemCodigoBarras(itemLocal, lojaPref);
      return;
    }

    const diag = await diagnosticarUsoCodigoOutrasLojasFirestore(cod, '');
    const lojaEncontradaId = diag.todasLojasComCodigo[0];
    if (!lojaEncontradaId) {
      alert(
        `Nenhuma loja cadastrada possui o item "${cat.nome}" (${cod}) no estoque ativo no momento.\n\nSe ele foi cadastrado por engano sem código de barras e não está mais em nenhuma loja, você pode clicar em "Excluir" no Catálogo Global.`
      );
      return;
    }
    const estoqueDaLoja = await buscarEstoqueLojaMasterFirestore(lojaEncontradaId);
    const itemLoja = estoqueDaLoja.find((p) => String(p.codigo || '').trim() === cod);
    if (!itemLoja) {
      alert(`Não foi possível localizar o item "${cat.nome}" no estoque da loja ${lojaEncontradaId}.`);
      return;
    }
    setLojaInspecionadaMasterId(lojaEncontradaId);
    setEstoqueLojaMaster(estoqueDaLoja);
    await abrirConversorSemCodigoBarras(itemLoja, lojaEncontradaId);
  };

  const confirmarConversaoSemCodigoBarras = async () => {
    if (!modalConverterSemCodigo || modalConverterSemCodigo.salvando) return;
    const {
      lojaId,
      lojaNome,
      item,
      codigoOrigem,
      novoCodigo,
      mesclarComExistenteCodigo,
      estoqueIlimitado,
      removerDoCatalogoGlobal,
    } = modalConverterSemCodigo;

    const codigoDestinoFinal = (mesclarComExistenteCodigo || novoCodigo || '').trim();
    if (!codigoDestinoFinal) {
      setModalConverterSemCodigo((prev) => (prev ? { ...prev, erro: 'Informe um código interno válido.' } : prev));
      return;
    }

    setModalConverterSemCodigo((prev) => (prev ? { ...prev, salvando: true, erro: '' } : prev));
    try {
      const resultado = await converterProdutoLojaParaSemCodigoBarrasFirestore({
        lojaId,
        codigoOrigem,
        codigoDestino: codigoDestinoFinal,
        mesclarNoDestino: Boolean(mesclarComExistenteCodigo),
        estoqueIlimitado,
        categoria: item.categoria || '🍢 Balcão / Sem Código',
        marca: item.marca || 'Produção Própria / Balcão',
        nome: item.nome,
        removerDoCatalogoGlobalSeSemUso: removerDoCatalogoGlobal,
      });

      if (lojaId === supermercadoAtual) {
        setEstoque(resultado.estoqueAtualizado);
        safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(resultado.estoqueAtualizado));
      }
      if (lojaId === lojaInspecionadaMasterId) {
        setEstoqueLojaMaster(resultado.estoqueAtualizado);
      }
      if (resultado.removidoCatalogoGlobal) {
        setCatalogoGlobal((prev) => {
          const novo = prev.filter((c) => String(c.codigo || '').trim() !== codigoOrigem);
          safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novo));
          return novo;
        });
      }

      setModalConverterSemCodigo(null);
      setMsgConversaoMaster(
        `✅ "${item.nome}" na loja "${lojaNome}" foi convertido para Sem Código de Barras (${codigoDestinoFinal}) — ${resultado.qtdLotesConvertidos} lote(s) atualizados sem duplicar!` +
          (resultado.removidoCatalogoGlobal ? ' Código antigo removido do Catálogo Global.' : '')
      );
      setTimeout(() => setMsgConversaoMaster(''), 7000);
    } catch (err: any) {
      setModalConverterSemCodigo((prev) =>
        prev ? { ...prev, salvando: false, erro: err?.message || 'Erro ao converter produto.' } : prev
      );
    }
  };

  // --- OPERATOR / CASHIER MANAGEMENT HANDLERS ---
  const abrirModalOperadores = () => {
    fecharMenu();
    setOpEditandoId(null);
    setRegOpNome('');
    setRegOpCpf('');
    setRegOpSenha('');
    setRegOpCargo('Operador de Caixa');
    setRegOpPermissoes(PERMISSOES_CAIXA_PADRAO);
    setMsgRegOp('');

    // Load operators for current active store
    const salvo = localStorage.getItem(`operadores_caixa_${supermercadoAtual}`);
    if (salvo) {
      try {
        setListaOperadores(JSON.parse(salvo));
      } catch (e) {}
    }
    setModalOperadoresVisivel(true);
  };

  const fecharModalOperadores = () => {
    fecharAbaDefinitivo('equipe');
  };

  const alternarPermissaoOperador = (chave: keyof PermissoesOperador) => {
    setRegOpPermissoes((prev) => ({
      ...prev,
      [chave]: !prev[chave],
    }));
  };

  const marcarTodasPermissoesOperador = (status: boolean) => {
    setRegOpPermissoes({
      vender: status,
      gestao_caixa: status,
      dar_desconto: status,
      alterar_preco: status,
      estornar_venda: status,
      reimprimir_cupom: status,
      gerenciar_delivery: status && temPermissaoLoja('delivery'),
      cadastrar_produtos: status,
      excluir_produtos: status,
      baixa_estoque: status,
      catalogo_global: status,
      gerenciar_devedores: status,
      ver_relatorios: status,
      ver_graficos: status,
      inteligencia_estoque: status,
      gerenciar_equipe: status,
      imprimir_etiquetas: status,
      configurar_balanca: status,
      usar_ocr_ia: status,
      alertas_validade: status,
      alertas_whatsapp: status,
      exportar_relatorios: status,
      ver_manual_usuario: status,
    });
  };

  const aplicarPresetPermissoes = (preset: 'caixa' | 'repositor' | 'financeiro' | 'supervisor' | 'admin') => {
    if (preset === 'caixa') {
      setRegOpCargo('Operador de Caixa');
      setRegOpPermissoes({
        vender: true,
        gestao_caixa: true,
        dar_desconto: false,
        alterar_preco: false,
        estornar_venda: false,
        reimprimir_cupom: true,
        cadastrar_produtos: false,
        excluir_produtos: false,
        baixa_estoque: false,
        catalogo_global: true,
        gerenciar_devedores: true,
        ver_relatorios: false,
        ver_graficos: false,
        inteligencia_estoque: false,
        gerenciar_equipe: false,
        imprimir_etiquetas: true,
        configurar_balanca: false,
        usar_ocr_ia: true,
        alertas_validade: true,
        alertas_whatsapp: false,
        exportar_relatorios: false,
        ver_manual_usuario: true,
      });
    } else if (preset === 'repositor') {
      setRegOpCargo('Operador de Caixa');
      setRegOpPermissoes({
        vender: false,
        gestao_caixa: false,
        dar_desconto: false,
        alterar_preco: false,
        estornar_venda: false,
        reimprimir_cupom: false,
        cadastrar_produtos: true,
        excluir_produtos: false,
        baixa_estoque: true,
        catalogo_global: true,
        gerenciar_devedores: false,
        ver_relatorios: true,
        ver_graficos: false,
        inteligencia_estoque: true,
        gerenciar_equipe: false,
        imprimir_etiquetas: true,
        configurar_balanca: true,
        usar_ocr_ia: true,
        alertas_validade: true,
        alertas_whatsapp: true,
        exportar_relatorios: false,
        ver_manual_usuario: true,
      });
    } else if (preset === 'financeiro') {
      setRegOpCargo('Supervisor');
      setRegOpPermissoes({
        vender: true,
        gestao_caixa: true,
        dar_desconto: true,
        alterar_preco: false,
        estornar_venda: true,
        reimprimir_cupom: true,
        cadastrar_produtos: false,
        excluir_produtos: false,
        baixa_estoque: false,
        catalogo_global: true,
        gerenciar_devedores: true,
        ver_relatorios: true,
        ver_graficos: true,
        inteligencia_estoque: true,
        gerenciar_equipe: false,
        imprimir_etiquetas: true,
        configurar_balanca: false,
        usar_ocr_ia: true,
        alertas_validade: true,
        alertas_whatsapp: true,
        exportar_relatorios: true,
        ver_manual_usuario: true,
      });
    } else if (preset === 'supervisor') {
      setRegOpCargo('Supervisor');
      setRegOpPermissoes({
        vender: true,
        gestao_caixa: true,
        dar_desconto: true,
        alterar_preco: true,
        estornar_venda: true,
        reimprimir_cupom: true,
        cadastrar_produtos: true,
        excluir_produtos: true,
        baixa_estoque: true,
        catalogo_global: true,
        gerenciar_devedores: true,
        ver_relatorios: true,
        ver_graficos: true,
        inteligencia_estoque: true,
        gerenciar_equipe: false,
        imprimir_etiquetas: true,
        configurar_balanca: true,
        usar_ocr_ia: true,
        alertas_validade: true,
        alertas_whatsapp: true,
        exportar_relatorios: true,
        ver_manual_usuario: true,
      });
    } else {
      setRegOpCargo('Administrador');
      setRegOpPermissoes(PERMISSOES_ADMIN_PADRAO);
    }
  };

  const aplicarPermissoesPorCargo = (cargo: 'Operador de Caixa' | 'Supervisor' | 'Administrador') => {
    setRegOpCargo(cargo);
    if (cargo === 'Operador de Caixa') {
      setRegOpPermissoes(PERMISSOES_CAIXA_PADRAO);
    } else {
      setRegOpPermissoes(PERMISSOES_ADMIN_PADRAO);
    }
  };

  const salvarOperador = async () => {
    const nome = regOpNome.trim();
    const cpf = regOpCpf.trim();
    const pin = regOpSenha.trim();
    const confirmarPin = regOpConfirmarSenha.trim();

    if (!nome || !cpf) {
      setMsgRegOp(<span style={{ color: 'var(--erro)' }}>Preencha Nome e CPF/Usuário do funcionário!</span>);
      return;
    }

    const idOp = opEditandoId || 'op_' + Date.now();
    const opExistente = listaOperadores.find((o) => o.id === idOp);

    const normalizarLoginOp = (raw: string) => {
      const s = String(raw || '').trim().toLowerCase();
      const dig = s.replace(/\D/g, '');
      return dig.length >= 11 ? dig : s;
    };
    const cpfNormNovo = normalizarLoginOp(cpf);
    const duplicadoOp = listaOperadores.find(
      (o) => o.id !== idOp && normalizarLoginOp(o.cpfOuUsuario) === cpfNormNovo
    );
    if (duplicadoOp) {
      setMsgRegOp(
        <span style={{ color: 'var(--erro)', fontWeight: 700 }}>
          ⚠️ Já existe outro funcionário cadastrado com este CPF/Login ({duplicadoOp.nome}). Use um identificador único.
        </span>
      );
      return;
    }

    let senhaHashFinal = opExistente?.senhaHash;
    let senhaSaltFinal = opExistente?.senhaSalt;
    const alterouSenhaOp = !opExistente || pin.length > 0 || confirmarPin.length > 0;

    // Se for novo funcionário ou se digitou nova senha na edição, exige política obrigatória (mínimo 8 caracteres + confirmação dupla)
    if (alterouSenhaOp) {
      const validacao = validarPoliticaSenha(pin, confirmarPin);
      if (!validacao.valida) {
        setMsgRegOp(<span style={{ color: 'var(--erro)', fontWeight: 700 }}>⚠️ {validacao.erro}</span>);
        return;
      }
      const gerado = await criarHashComSalt(pin);
      senhaHashFinal = gerado.senhaHash;
      senhaSaltFinal = gerado.senhaSalt;
    }

    // Verificação de Limites de Cadastros configurados pela Dona do App
    const lojaAtual = listaSupermercados.find((l) => l.id === supermercadoAtual);
    const maxCaixas = lojaAtual?.limiteCaixas !== undefined ? lojaAtual.limiteCaixas : 5;
    const maxSupervisores = lojaAtual?.limiteSupervisores !== undefined ? lojaAtual.limiteSupervisores : 2;

    const caixasExistentes = listaOperadores.filter((o) => o.cargo === 'Operador de Caixa' && o.ativo && o.id !== idOp).length;
    const supervisoresExistentes = listaOperadores.filter((o) => (o.cargo === 'Supervisor' || o.cargo === 'Administrador') && o.ativo && o.id !== idOp).length;

    if (regOpCargo === 'Operador de Caixa' && maxCaixas > 0 && caixasExistentes >= maxCaixas) {
      setMsgRegOp(
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 12px', borderRadius: '8px', marginTop: '10px', fontSize: '0.88rem', fontWeight: 600 }}>
          🚫 Limite de Operadores de Caixa atingido ({caixasExistentes}/{maxCaixas})! A Dona do App definiu o limite máximo de {maxCaixas} caixa(s) para este supermercado. Entre em contato para alterar seu plano.
        </div>
      );
      return;
    }

    if ((regOpCargo === 'Supervisor' || regOpCargo === 'Administrador') && maxSupervisores > 0 && supervisoresExistentes >= maxSupervisores) {
      setMsgRegOp(
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 12px', borderRadius: '8px', marginTop: '10px', fontSize: '0.88rem', fontWeight: 600 }}>
          🚫 Limite de Supervisores atingido ({supervisoresExistentes}/{maxSupervisores})! A Dona do App definiu o limite máximo de {maxSupervisores} supervisor(es) para este supermercado. Entre em contato para alterar seu plano.
        </div>
      );
      return;
    }
    const novoOp: OperadorCaixa = {
      id: idOp,
      lojaId: supermercadoAtual,
      nome,
      cargo: regOpCargo,
      cpfOuUsuario: cpf,
      pinSenha: '', // Zero Plaintext: senha nunca fica em texto puro
      senhaHash: senhaHashFinal,
      senhaSalt: senhaSaltFinal,
      senhaAlgo: alterouSenhaOp ? 'sha256' : opExistente?.senhaAlgo,
      senhaHashPbkdf2: alterouSenhaOp ? '' : opExistente?.senhaHashPbkdf2,
      senhaSaltPbkdf2: alterouSenhaOp ? '' : opExistente?.senhaSaltPbkdf2,
      senhaPbkdf2RefSalt: alterouSenhaOp ? '' : opExistente?.senhaPbkdf2RefSalt,
      permissoes: regOpPermissoes,
      ativo: opExistente ? opExistente.ativo : true,
      dataCadastro: opExistente?.dataCadastro || new Date().toLocaleDateString('pt-BR'),
    };

    let novaLista = [...listaOperadores];
    const index = novaLista.findIndex((o) => o.id === idOp);
    if (index !== -1) {
      novaLista[index] = novoOp;
    } else {
      novaLista.push(novoOp);
    }

    setListaOperadores(novaLista);
    localStorage.setItem(`operadores_caixa_${supermercadoAtual}`, JSON.stringify(novaLista));
    salvarOperadorFirestore(novoOp);
    if (opEditandoId && alterouSenhaOp) {
      void invalidarSessaoPorSeguranca(
        `operador_${supermercadoAtual}_${idOp}`,
        'Sua senha de acesso foi alterada. Por segurança, sua sessão foi encerrada automaticamente. Faça login novamente com a nova senha.'
      );
    }

    setMsgRegOp(<span style={{ color: 'var(--sucesso)', fontWeight: 700 }}>✅ Funcionário salvo com senha criptografada (SHA-256 + Salt)!</span>);
    setOpEditandoId(null);
    setRegOpNome('');
    setRegOpCpf('');
    setRegOpSenha('');
    setRegOpConfirmarSenha('');
    setRegOpCargo('Operador de Caixa');
    setRegOpPermissoes(PERMISSOES_CAIXA_PADRAO);

    setTimeout(() => {
      setMsgRegOp('');
    }, 2500);
  };

  const salvarNovaSenhaRapidaOperador = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operadorAlterandoSenha) return;
    setErroSenhaOpModal('');

    const validacao = validarPoliticaSenha(novaSenhaOpModal, confirmarSenhaOpModal);
    if (!validacao.valida) {
      setErroSenhaOpModal(validacao.erro || 'Senha inválida.');
      return;
    }

    const { senhaHash, senhaSalt } = await criarHashComSalt(novaSenhaOpModal.trim());
    const opAtualizado: OperadorCaixa = {
      ...operadorAlterandoSenha,
      pinSenha: '',
      senhaHash,
      senhaSalt,
      senhaAlgo: 'sha256',
      senhaHashPbkdf2: '',
      senhaSaltPbkdf2: '',
      senhaPbkdf2RefSalt: '',
    };

    const novaLista = listaOperadores.map((o) => (o.id === opAtualizado.id ? opAtualizado : o));
    setListaOperadores(novaLista);
    localStorage.setItem(`operadores_caixa_${supermercadoAtual}`, JSON.stringify(novaLista));
    salvarOperadorFirestore(opAtualizado);
    void invalidarSessaoPorSeguranca(
      `operador_${supermercadoAtual}_${opAtualizado.id}`,
      'Sua senha de acesso foi alterada. Por segurança, sua sessão foi encerrada automaticamente. Faça login novamente com a nova senha.'
    );

    setOperadorAlterandoSenha(null);
    setNovaSenhaOpModal('');
    setConfirmarSenhaOpModal('');
    setMsgRegOp(
      <span style={{ color: 'var(--sucesso)', fontWeight: 700 }}>
        🔑 Nova senha criptografada definida com sucesso para "{opAtualizado.nome}"!
      </span>
    );
    setTimeout(() => setMsgRegOp(''), 3500);
  };

  const prepararEdicaoOperador = (op: OperadorCaixa) => {
    setOpEditandoId(op.id);
    setRegOpNome(op.nome || '');
    setRegOpCpf(op.cpfOuUsuario || '');
    setRegOpSenha('');
    setRegOpConfirmarSenha('');
    setRegOpCargo(op.cargo || 'Operador de Caixa');
    const basePadrao = op.cargo === 'Supervisor' || op.cargo === 'Administrador' ? PERMISSOES_ADMIN_PADRAO : PERMISSOES_CAIXA_PADRAO;
    setRegOpPermissoes({
      ...basePadrao,
      ...(op.permissoes || {}),
    });
    setMsgRegOp(<span style={{ color: 'var(--primario)' }}>Editando: {op.nome || ''}</span>);
  };

  const alternarStatusOperador = (idOp: string) => {
    const alvo = listaOperadores.find((o) => o.id === idOp);
    if (!alvo) return;

    if (!alvo.ativo) {
      const lojaAtual = listaSupermercados.find((l) => l.id === supermercadoAtual);
      const maxCaixas = lojaAtual?.limiteCaixas !== undefined ? lojaAtual.limiteCaixas : 5;
      const maxSupervisores = lojaAtual?.limiteSupervisores !== undefined ? lojaAtual.limiteSupervisores : 2;
      const caixasExistentes = listaOperadores.filter((o) => o.cargo === 'Operador de Caixa' && o.ativo && o.id !== idOp).length;
      const supervisoresExistentes = listaOperadores.filter((o) => (o.cargo === 'Supervisor' || o.cargo === 'Administrador') && o.ativo && o.id !== idOp).length;

      if (alvo.cargo === 'Operador de Caixa' && maxCaixas > 0 && caixasExistentes >= maxCaixas) {
        alert(`🚫 Limite de Operadores de Caixa atingido (${caixasExistentes}/${maxCaixas})! Não é possível reativar sem ajustar o plano da loja.`);
        return;
      }
      if ((alvo.cargo === 'Supervisor' || alvo.cargo === 'Administrador') && maxSupervisores > 0 && supervisoresExistentes >= maxSupervisores) {
        alert(`🚫 Limite de Supervisores atingido (${supervisoresExistentes}/${maxSupervisores})! Não é possível reativar sem ajustar o plano da loja.`);
        return;
      }
    }

    let opAtualizado: OperadorCaixa | null = null;
    const novaLista = listaOperadores.map((op) => {
      if (op.id === idOp) {
        opAtualizado = { ...op, ativo: !op.ativo };
        return opAtualizado;
      }
      return op;
    });
    setListaOperadores(novaLista);
    localStorage.setItem(`operadores_caixa_${supermercadoAtual}`, JSON.stringify(novaLista));
    if (opAtualizado) salvarOperadorFirestore(opAtualizado);
  };

  const excluirOperador = (idOp: string) => {
    if (confirm('Deseja excluir este operador de caixa/funcionário?')) {
      const novaLista = listaOperadores.filter((op) => op.id !== idOp);
      setListaOperadores(novaLista);
      localStorage.setItem(`operadores_caixa_${supermercadoAtual}`, JSON.stringify(novaLista));
      excluirOperadorFirestore(idOp);
    }
  };

  // Login & Session Management
  const handleLoginSucesso = async (sessaoInput: SessaoUsuario) => {
    const sessao = sanitizeUserForSession(sessaoInput);
    const opHidratado = sessaoInput.operadorDados
      ? sanitizeUserForSession(sessaoInput.operadorDados)
      : undefined;
    const novoToken = sessao.sessaoToken || gerarSessaoToken();
    setSessaoTokenAtivo(novoToken);
    safeLocalStorageSet('sessao_ativa_token', novoToken);
    safeLocalStorageSet('usuario_autenticado', 'true');
    setAvisoDesconectadoMultiAparelho(null);

    // Ao entrar com qualquer login/senha, fecha todos os modais e abre sempre na tela do PDV
    fecharTodosModaisSemRemoverAbas();
    setAbasAbertas([]);
    abasComRetornoMenuRef.current.clear();
    localStorage.removeItem('tela_ativa_sistema');

    setPerfilAtivo(sessao.tipo);
    safeLocalStorageSet('perfilAtivoTipo', sessao.tipo);
    if (sessao.tipo === 'dona_app') {
      safeLocalStorageSet('ultimo_acesso_autorizado_v1', '?portal=master');
    } else if (sessao.lojaId) {
      safeLocalStorageSet(
        'ultimo_acesso_autorizado_v1',
        `?loja=${encodeURIComponent(sessao.lojaId)}&painel=${encodeURIComponent(painelParamAtivo || 'admin')}`
      );
    }

    setModalSupermercadoVisivel(false);
    setModalCredenciaisDonoVisivel(false);
    setModalCardapioClienteVisivel(false);

    if (sessao.lojaId) {
      sessionStorage.setItem('sessao_loja_ativa', 'true');
      setModalDevedoresVisivel(false);
      safeLocalStorageSet('tela_ativa_sistema', '');
      setSupermercadoAtual(sessao.lojaId);
      setNomeSupermercadoAtivo(sessao.lojaNome || 'Supermercado');
      safeLocalStorageSet('supermercadoAtualId', sessao.lojaId);
      safeLocalStorageSet('supermercadoNome', sessao.lojaNome || 'Supermercado');

      const estSalvo = localStorage.getItem(`estoque_${sessao.lojaId}`);
      if (estSalvo) {
        try {
          const parsed = JSON.parse(estSalvo);
          setEstoque(Array.isArray(parsed) ? parsed.map(sanitizarItemEstoque) : []);
        } catch {
          setEstoque([]);
        }
      } else {
        setEstoque([]);
      }

      const opSalvo = localStorage.getItem(`operadores_caixa_${sessao.lojaId}`);
      let listaOps: OperadorCaixa[] = [];
      if (opSalvo) {
        try {
          const parsedOps = JSON.parse(opSalvo);
          if (Array.isArray(parsedOps)) listaOps = parsedOps;
        } catch (e) {}
      }
      if (opHidratado && opHidratado.id) {
        const idxOp = listaOps.findIndex((o) => o.id === opHidratado.id);
        if (idxOp !== -1) {
          listaOps[idxOp] = { ...listaOps[idxOp], ...opHidratado };
        } else {
          listaOps.push(opHidratado);
        }
        safeLocalStorageSet(`operadores_caixa_${sessao.lojaId}`, JSON.stringify(listaOps));
      }
      if (listaOps.length > 0) {
        setListaOperadores(listaOps);
      }
    }

    if (sessao.tipo === 'caixa' && sessao.operadorId) {
      setOperadorAtivoId(sessao.operadorId);
      safeLocalStorageSet('operadorAtivoId', sessao.operadorId);
    } else {
      setOperadorAtivoId(null);
      localStorage.removeItem('operadorAtivoId');
    }

    const erroAuthLogin = obterUltimoErroFirebaseAuth();
    if (erroAuthLogin) {
      setErroSyncRelatorios(
        `Falha ao autenticar sessão no Firebase: ${erroAuthLogin}. Verifique FIREBASE_SERVICE_ACCOUNT_JSON na Vercel.`
      );
    } else if (auth && !auth.currentUser) {
      setErroSyncRelatorios(
        'Login validado no painel, porém sem sessão ativa no Firebase Auth. Verifique FIREBASE_SERVICE_ACCOUNT_JSON na Vercel.'
      );
    }

    // Registra sessão ativa no Firestore - Isso invalida e desloga imediatamente qualquer outro aparelho que estava nesta mesma conta
    const registradaOk = await registrarSessaoAtivaNoFirestore(sessao, novoToken, {
      jaRegistradoNoServidor: Boolean(sessao.sessaoRegistradaNoServidor),
    });
    sessaoRegistradaFirestoreRef.current = registradaOk;

    try {
      localStorage.removeItem('credenciais_dono_app');
      localStorage.removeItem('senha_master_dono');
      localStorage.removeItem('usuario_master_dono');
    } catch {}
    setSessaoServidorVerificada(true);
    setTelaLoginVisivel(false);

    // Verificar se o Termo de Uso já foi aceito na primeira vez que o login conectou neste dispositivo
    const idContaLogin =
      sessao.tipo === 'dona_app'
        ? 'dona_master'
        : sessao.tipo === 'admin_loja'
        ? `loja_${sessao.lojaId || 'padrao'}`
        : `op_${sessao.operadorId || 'caixa'}_${sessao.lojaId || 'padrao'}`;

    const userChaveTermo = `termo_aceito_${idContaLogin}`;
    const chaveTermoDispositivoLogin = `termo_unico_dispositivo_${idContaLogin}`;
    const chaveTermoDispositivoGeral = 'termo_uso_aceito_dispositivo_v1';

    let termoAceito = Boolean(
      localStorage.getItem(userChaveTermo) ||
      localStorage.getItem(chaveTermoDispositivoLogin) ||
      localStorage.getItem(chaveTermoDispositivoGeral)
    );

    if (!termoAceito) {
      termoAceito = await verificarTermoAceitoFirestore(idContaLogin);
      if (termoAceito) {
        safeLocalStorageSet(userChaveTermo, JSON.stringify({ aceitou: true }));
        safeLocalStorageSet(chaveTermoDispositivoLogin, 'true');
        safeLocalStorageSet(chaveTermoDispositivoGeral, 'true');
      }
    }

    if (!termoAceito) {
      safeLocalStorageSet('ultima_chave_termo_pendente', userChaveTermo);
      safeLocalStorageSet('ultima_chave_termo_disp_pendente', chaveTermoDispositivoLogin);
      setTermoApenasLeitura(false);
      setModalTermoVisivel(true);
    }
  };

  const handleLogout = async () => {
    // Se for operador de caixa e o turno ainda estiver aberto, bloquear a saída e exigir o fechamento do caixa
    if (perfilAtivo === 'caixa' && sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto') {
      alert(
        '⚠️ ATENÇÃO: Seu turno de Caixa ainda está ABERTO!\n\n' +
        'Para manter a segurança financeira e evitar bagunça na gaveta e no relatório, você deve FECHAR O CAIXA (conferência de valores) antes de sair ou trocar de conta.'
      );
      setAbaCaixaInicial('fechamento');
      setMotivoCaixaObrigatorio('Você solicitou sair/trocar de conta. Faça a contagem dos valores e feche seu caixa para encerrar a sessão com segurança.');
      setModalCaixaVisivel(true);
      return;
    }

    const sessaoAtual: Partial<SessaoUsuario> = {
      tipo: perfilAtivo,
      lojaId: supermercadoAtual,
      operadorId: operadorAtivoId || undefined,
    };
    const userKey = obterUserKey(sessaoAtual);
    const token = sessaoTokenAtivo || localStorage.getItem('sessao_ativa_token') || '';
    if (userKey && token) {
      encerrarSessaoAtivaNoFirestore(userKey, token);
    }

    // Limpeza total de persistência de sessão e caches operacionais sensíveis (preservando filas offline pendentes)
    fecharTodosModaisSemRemoverAbas();
    setAbasAbertas([]);
    abasComRetornoMenuRef.current.clear();
    localStorage.removeItem('tela_ativa_sistema');
    localStorage.removeItem('usuario_autenticado');
    localStorage.removeItem('perfilAtivoTipo');
    localStorage.removeItem('operadorAtivoId');
    localStorage.removeItem('operadorNomeAtivo');
    localStorage.removeItem('sessao_ativa_token');
    try {
      const prefixosSensiveis = [
        'vendas_',
        'operadores_caixa_',
        'clientes_devedores_',
        'logs_auditoria_',
        'movimentacoes_caixa_',
        'comandas_locais_',
        'orcamentos_loja_',
        'pedidos_delivery_',
        'config_supermercado_',
        'sessao_caixa_',
      ];
      const chavesParaRemover = Object.keys(localStorage).filter(
        (k) =>
          prefixosSensiveis.some((pref) => k.startsWith(pref)) ||
          k === 'lista_supermercados_app' ||
          k === 'auditoria_tentativas_login_v1' ||
          k === 'credenciais_dono_app' ||
          k === 'senha_master_dono' ||
          k === 'usuario_master_dono'
      );
      chavesParaRemover.forEach((k) => localStorage.removeItem(k));
      if (perfilAtivo === 'dona_app') {
        localStorage.removeItem('supermercadoAtualId');
        localStorage.removeItem('supermercadoNome');
      }
    } catch {}
    try {
      sessionStorage.removeItem('sessao_loja_ativa');
    } catch {}
    limparUltimoErroFirebaseAuth();
    if (auth?.currentUser) {
      signOut(auth).catch(() => {});
    }
    encerrarSessaoServidor().catch(() => {});
    tentouRenovarAuthRef.current = false;
    setErroSyncRelatorios(null);
    setCarrinho([]);
    setSessaoCaixaAtiva(null);
    setOperadorAtivoId('');

    setListaSupermercados([]);
    setEstoque([]);
    if (perfilAtivo === 'dona_app') {
      setSupermercadoAtual('');
      setNomeSupermercadoAtivo('');
    }
    setVendas([]);
    setClientesDevedores([]);
    setLogsAuditoria([]);
    setListaOperadores([]);
    setPedidosDelivery([]);
    setComandasLocais([]);
    setOrcamentos([]);
    setOperadorAtivoId(null);
    setSessaoTokenAtivo('');
    setMotivoCaixaObrigatorio(null);
    setSessaoServidorVerificada(false);
    setTelaLoginVisivel(true);
  };

  // Active Store and Operator Resolution
  const lojaAtualObj = listaSupermercados.find((l) => l.id === supermercadoAtual);
  const chavePixEfetiva = String(lojaAtualObj?.chavePix || configDelivery?.chavePix || '').trim();
  const permitirVendaSemEstoque = resolverPermitirVendaSemEstoque(lojaAtualObj, configDelivery);

  useEffect(() => {
    return assinarEstadoDisplayUsb((conectado) => {
      setDisplayUsbConectado(conectado);
    });
  }, []);
  const isLojaBloqueadaPeloDono = lojaAtualObj?.status === 'bloqueado';
  const ehLojaUtilidadesLar = ehLojaSegmentoUtilidadesLar(lojaAtualObj);
  const ehLojaAgropecuaria = ehLojaSegmentoAgropecuaria(lojaAtualObj);
  const ehLojaNaoAdega = ehLojaUtilidadesLar || ehLojaAgropecuaria;
  const botoesOcultosPdv = resolverBotoesOcultosPdv(lojaAtualObj, configDelivery);
  const configAcrescimoHorario = resolverConfigAcrescimoHorario(lojaAtualObj, configDelivery);
  const acrescimoHorarioAtivoAgora = Boolean(
    !ehLojaNaoAdega &&
      configAcrescimoHorario?.ativo &&
      estaDentroDoHorarioAcrescimo(
        configAcrescimoHorario.horaInicio,
        configAcrescimoHorario.horaFim,
        new Date(agoraAcrescimoMs)
      )
  );
  const obterPrecoVendaEfetivo = (item: { codigo?: string; preco_venda?: number }) =>
    calcularPrecoComAcrescimoHorario(
      Number(item?.preco_venda) || 0,
      ehLojaNaoAdega ? undefined : configAcrescimoHorario,
      item?.codigo,
      new Date(agoraAcrescimoMs)
    );

  useEffect(() => {
    if (ehLojaNaoAdega || !configAcrescimoHorario?.ativo) return;
    setAgoraAcrescimoMs(Date.now());
    const id = window.setInterval(() => setAgoraAcrescimoMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [ehLojaNaoAdega, configAcrescimoHorario?.ativo]);
  const mostrarBotaoPdv = (id: BotaoTopoPdvId | 'menu') => botaoPdvVisivel(id, botoesOcultosPdv);
  const mostrarNaLateralSeOculto = (id: BotaoTopoPdvId) => exibirAtalhoNaLateralPdv(id, botoesOcultosPdv);
  const modoCadastroLivreAtivo = lojaUsaCadastroLivreSemEan(lojaAtualObj);
  const usaOrcamento = lojaUsaOrcamentoNoLugarDeComanda(lojaAtualObj);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (perfilAtivo && perfilAtivo !== 'dona_app' && lojaAtualObj) {
      document.documentElement.setAttribute('data-segmento', obterSegmentoLoja(lojaAtualObj));
    } else {
      document.documentElement.removeAttribute('data-segmento');
    }
    return () => {
      document.documentElement.removeAttribute('data-segmento');
    };
  }, [perfilAtivo, lojaAtualObj?.segmentoLoja, lojaAtualObj]);

  const resumoPresencaMaster = useMemo(
    () =>
      perfilAtivo === 'dona_app'
        ? resumirPresencaLojas(listaSupermercados, sessoesAtivasMaster, agoraPresencaMs)
        : null,
    [perfilAtivo, listaSupermercados, sessoesAtivasMaster, agoraPresencaMs]
  );
  const qtdAbertosComandasOuOrcamentos = usaOrcamento
    ? orcamentos.filter((o) => o.status === 'aberto').length
    : comandasLocais.filter((c) => c.status === 'aberta').length;
  const listaCategoriasSugeridasLoja = useMemo(
    () =>
      ehLojaAgropecuaria
        ? [...CATEGORIAS_AGROPECUARIA, ...LISTA_CATEGORIAS]
        : ehLojaUtilidadesLar
        ? [...CATEGORIAS_UTILIDADES_LAR, ...LISTA_CATEGORIAS]
        : LISTA_CATEGORIAS,
    [ehLojaAgropecuaria, ehLojaUtilidadesLar]
  );

  const existeBarcodeNoEstoqueAtual = useMemo(() => {
    if (tipoProdutoCadastro === 'interno') return false;
    const codLimpo = (cadCod || '').trim();
    if (codLimpo && ehCodigoGeradoInternoLoja(codLimpo)) return false;
    if (codigoEditando) return true;
    if (!codLimpo) return false;
    return estoque.some(
      (it) => !isItemSemCodigoBarras(it) && String(it.codigo || '').trim() === codLimpo
    );
  }, [tipoProdutoCadastro, codigoEditando, cadCod, estoque]);

  const analisePermissaoFotoCadastro = useMemo(
    () =>
      podeEditarFotoProdutoNoCadastro({
        perfilAtivo,
        modoCadastroItem,
        tipoProdutoCadastro,
        lojaAtual: lojaAtualObj,
        existeNoCatalogoGlobal: Boolean(itemCatalogoExistente),
        existeNoEstoqueLoja: existeBarcodeNoEstoqueAtual,
        codigoProduto: cadCod,
      }),
    [
      perfilAtivo,
      modoCadastroItem,
      tipoProdutoCadastro,
      lojaAtualObj,
      itemCatalogoExistente,
      existeBarcodeNoEstoqueAtual,
      cadCod,
    ]
  );
  const podeEditarFotoProduto = analisePermissaoFotoCadastro.podeEditar;

  useEffect(() => {
    if (!botaoPdvVisivel('filtros_tipo', botoesOcultosPdv) && filtroTipoProduto !== 'todos') {
      setFiltroTipoProduto('todos');
    }
  }, [botoesOcultosPdv, filtroTipoProduto]);

  const abrirModalConfigPix = () => {
    setChavePixInput(String(lojaAtualObj?.chavePix || configDelivery?.chavePix || '').trim());
    setModalConfigPixVisivel(true);
  };

  const salvarChavePixLoja = async () => {
    const chaveLimpa = chavePixInput.trim();
    const storeId = supermercadoAtual || 'loja_matriz_01';
    setSalvandoConfigPix(true);
    try {
      if (lojaAtualObj) {
        const lojaAtualizada: Supermercado = { ...lojaAtualObj, chavePix: chaveLimpa };
        const novaLista = listaSupermercados.map((l) => (l.id === lojaAtualObj.id ? lojaAtualizada : l));
        setListaSupermercados(novaLista);
        safeLocalStorageSet('listaSupermercados', JSON.stringify(novaLista));
        try {
          await salvarSupermercadoFirestore(lojaAtualizada);
        } catch (err) {
          console.warn('⚠️ Aviso ao atualizar espelho da loja no Firestore:', err);
        }
      }
      const novaCfgDelivery: ConfiguracaoDelivery = {
        ...configDelivery,
        chavePix: chaveLimpa,
      };
      setConfigDelivery(novaCfgDelivery);
      safeLocalStorageSet(`config_delivery_${storeId}`, JSON.stringify(novaCfgDelivery));
      await salvarConfigDeliveryFirestore(storeId, novaCfgDelivery);
      if (lojaAtualObj?.slug && lojaAtualObj.slug !== storeId) {
        await salvarConfigDeliveryFirestore(lojaAtualObj.slug, novaCfgDelivery, { espelharLoja: false });
      }
      setModalConfigPixVisivel(false);
    } finally {
      setSalvandoConfigPix(false);
    }
  };

  const abrirModalConfigEstoque = () => {
    setPermitirVendaSemEstoqueInput(permitirVendaSemEstoque);
    setBotoesOcultosPdvInput(botoesOcultosPdv);
    setAcrescimoHorarioInput(configAcrescimoHorario || DEFAULT_ACRESCIMO_HORARIO);
    setBuscaItemAcrescimoInput('');
    setFiltroSomenteConfiguradosAcrescimo(false);
    setModalAcrescimoPorItemVisivel(false);
    setCategoriaAcrescimoPorItem('todas');
    setModalConfigEstoqueVisivel(true);
  };

  const salvarConfigEstoqueLoja = async () => {
    const storeId = supermercadoAtual || 'loja_matriz_01';
    const botoesOcultosLimpos = sanitizarBotoesOcultosPdv(botoesOcultosPdvInput);
    const acrescimoLimpo = sanitizarConfigAcrescimoHorario(acrescimoHorarioInput);
    setSalvandoConfigEstoque(true);
    try {
      if (lojaAtualObj) {
        const lojaAtualizada: Supermercado = {
          ...lojaAtualObj,
          permitirVendaSemEstoque: permitirVendaSemEstoqueInput,
          botoesOcultosPdv: botoesOcultosLimpos,
          acrescimoHorario: acrescimoLimpo,
        };
        const novaLista = listaSupermercados.map((l) => (l.id === lojaAtualObj.id ? lojaAtualizada : l));
        setListaSupermercados(novaLista);
        safeLocalStorageSet('lista_supermercados_app', JSON.stringify(novaLista));
        safeLocalStorageSet(`config_supermercado_${lojaAtualizada.id}`, JSON.stringify(lojaAtualizada));
        try {
          await salvarSupermercadoFirestore(lojaAtualizada);
        } catch (err) {
          console.warn('⚠️ Aviso ao atualizar espelho da loja no Firestore:', err);
        }
      }
      const novaCfgDelivery: ConfiguracaoDelivery = {
        ...configDelivery,
        permitirVendaSemEstoque: permitirVendaSemEstoqueInput,
        botoesOcultosPdv: botoesOcultosLimpos,
        acrescimoHorario: acrescimoLimpo,
      };
      setConfigDelivery(novaCfgDelivery);
      safeLocalStorageSet(`config_delivery_${storeId}`, JSON.stringify(novaCfgDelivery));
      await salvarConfigDeliveryFirestore(storeId, novaCfgDelivery);
      if (lojaAtualObj?.slug && lojaAtualObj.slug !== storeId) {
        safeLocalStorageSet(`config_delivery_${lojaAtualObj.slug}`, JSON.stringify(novaCfgDelivery));
        await salvarConfigDeliveryFirestore(lojaAtualObj.slug, novaCfgDelivery, { espelharLoja: false });
      }
      registrarLogAuditoria(
        'Definições da Loja Atualizadas',
        `Venda/baixa com estoque zerado ${permitirVendaSemEstoqueInput ? 'ATIVADA' : 'DESATIVADA'} • Acréscimo 24h ${acrescimoLimpo.ativo ? `ATIVO (${acrescimoLimpo.horaInicio}-${acrescimoLimpo.horaFim})` : 'DESATIVADO'} • ${botoesOcultosLimpos.length} botão(ões) oculto(s) no PDV da loja ${lojaAtualObj?.nome || storeId}`
      );
      notificarSincronizacao();
      setModalConfigEstoqueVisivel(false);
    } finally {
      setSalvandoConfigEstoque(false);
    }
  };
  const opAtualLogado = perfilAtivo === 'caixa' ? listaOperadores.find((o) => o.id === operadorAtivoId) : null;

  const deliveryHabilitadoNaLoja = isDeliveryHabilitadoParaLoja(lojaAtualObj, configDelivery);

  // Helper 1: Verifica se a loja possui o módulo habilitado pela Dona do App
  const temPermissaoLoja = (modulo: keyof PermissoesLoja): boolean => {
    if (!lojaAtualObj || lojaAtualObj.status === 'bloqueado') return false;
    const perms = lojaAtualObj.permissoesLoja || PERMISSOES_LOJA_PADRAO;
    if (modulo === 'delivery') {
      return deliveryHabilitadoNaLoja;
    }
    if (perfilAtivo === 'dona_app') return true;
    return perms[modulo] !== false;
  };

  // Helper 2: Condição booleana rigorosa para renderizar botões e áreas na tela
  const temPermissaoOperador = (
    acao: keyof PermissoesOperador,
    moduloLoja?: keyof PermissoesLoja
  ): boolean => {
    // Se for a extensão de Delivery e ela estiver desativada no plano desta loja:
    if (moduloLoja === 'delivery' || acao === 'gerenciar_delivery') {
      if (!deliveryHabilitadoNaLoja) {
        return false;
      }
    }

    // Dona do aplicativo tem acesso irrestrito aos módulos ativos
    if (perfilAtivo === 'dona_app') return true;

    // Se o supermercado foi bloqueado pela Dona do App, ninguém na loja acessa
    if (!lojaAtualObj || lojaAtualObj.status === 'bloqueado') return false;

    // Se a Dona do App desabilitou este módulo para o supermercado, não aparece para ninguém na loja
    if (moduloLoja) {
      const permsLoja = lojaAtualObj.permissoesLoja || PERMISSOES_LOJA_PADRAO;
      if (permsLoja[moduloLoja] === false) return false;
    }

    // Administrador do supermercado tem acesso a todos os módulos autorizados para a loja
    if (perfilAtivo === 'admin_loja') return true;

    // Funcionário / Caixa: checa se está cadastrado, ativo e se a permissão individual foi concedida
    if (perfilAtivo === 'caixa') {
      const op = listaOperadores.find((o) => o.id === operadorAtivoId);
      if (!op) {
        return !!PERMISSOES_CAIXA_PADRAO[acao];
      }
      if (op.ativo === false) return false;

      const basePadrao = op.cargo === 'Supervisor' || op.cargo === 'Administrador' ? PERMISSOES_ADMIN_PADRAO : PERMISSOES_CAIXA_PADRAO;
      const permsOp = op.permissoes || basePadrao;
      if (permsOp[acao] !== undefined) {
        return !!permsOp[acao];
      }
      return !!basePadrao[acao];
    }

    return false;
  };

  // Switch Active User / Session (Super Admin, Store Owner, Cashier)
  const trocarPerfilAtivo = (tipo: 'dona_app' | 'admin_loja' | 'caixa', opId?: string) => {
    setPerfilAtivo(tipo);
    localStorage.setItem('perfilAtivoTipo', tipo);
    if (tipo === 'caixa' && opId) {
      setOperadorAtivoId(opId);
      localStorage.setItem('operadorAtivoId', opId);
    } else {
      setOperadorAtivoId(null);
      localStorage.removeItem('operadorAtivoId');
    }
  };

  // Helper to verify permissions before triggering restricted features
  const verificarPermissaoOuAvisar = (
    tipoModuloLoja: keyof PermissoesLoja,
    acaoOperador?: keyof PermissoesOperador,
    nomeAcaoFormatado?: string
  ): boolean => {
    if (tipoModuloLoja === 'delivery' && !deliveryHabilitadoNaLoja) {
      setAvisoRestrito(
        `🔒 Extensão Delivery desativada para a loja "${nomeSupermercadoAtivo}". Ative o módulo no painel do Dono do App para usar.`
      );
      return false;
    }

    // 1. Super Admin (Dona do App) has full access
    if (perfilAtivo === 'dona_app') return true;

    // 2. Check Store Status (Blocked by App Owner)
    if (isLojaBloqueadaPeloDono) {
      setAvisoRestrito(
        `🛑 ACESSO SUSPENSO: O supermercado "${nomeSupermercadoAtivo}" foi bloqueado pela Dona do Aplicativo. Motivo: ${
          lojaAtualObj?.motivoBloqueio || 'Entre em contato com a administração do aplicativo.'
        }`
      );
      return false;
    }

    // 3. Check Store Permissions (configured by Dona do App)
    const permLoja = lojaAtualObj?.permissoesLoja || PERMISSOES_LOJA_PADRAO;

    if (permLoja[tipoModuloLoja] === false) {
      setAvisoRestrito(
        `🔒 Acesso Bloqueado pela Dona do Aplicativo: O módulo "${nomeAcaoFormatado || tipoModuloLoja}" está desabilitado para o supermercado "${nomeSupermercadoAtivo}".`
      );
      return false;
    }

    // 4. Store Owner / Admin has full access to enabled store modules
    if (perfilAtivo === 'admin_loja') return true;

    // 5. Cashier / Staff Operator permissions check (configured by Store Owner)
    if (perfilAtivo === 'caixa' && acaoOperador) {
      const opAtual = listaOperadores.find((o) => o.id === operadorAtivoId);
      if (opAtual && opAtual.ativo === false) {
        setAvisoRestrito('🔒 Operador inativo ou bloqueado. Peça autorização ao Administrador do Supermercado.');
        return false;
      }
      const basePadrao = (opAtual?.cargo === 'Supervisor' || opAtual?.cargo === 'Administrador') ? PERMISSOES_ADMIN_PADRAO : PERMISSOES_CAIXA_PADRAO;
      const permOp = opAtual?.permissoes || basePadrao;
      const tem = permOp[acaoOperador] !== undefined ? !!permOp[acaoOperador] : !!basePadrao[acaoOperador];
      if (!tem) {
        setAvisoRestrito(
          `🔒 Acesso Restrito: O funcionário "${opAtual?.nome || 'Operador'}" (${opAtual?.cargo || 'Caixa'}) não tem permissão para "${nomeAcaoFormatado || acaoOperador}". Solicite a liberação no cadastro de funcionários.`
        );
        return false;
      }
    }

    return true;
  };

  // Fecha modais e abas de Delivery automaticamente se a extensão for desativada em tempo real para a loja ativa
  useEffect(() => {
    if (isModoCliente || deliveryHabilitadoNaLoja) return;
    setModalGestaoDeliveryVisivel(false);
    setModalCardapioClienteVisivel(false);
    setAbaPainelLateral((prev) => (prev === 'delivery' ? 'caixa' : prev));
  }, [isModoCliente, deliveryHabilitadoNaLoja]);

  const alternarLojaAtiva = (loja: Supermercado) => {
    setSupermercadoAtual(loja.id);
    setNomeSupermercadoAtivo(loja.nome);
    localStorage.setItem('supermercadoAtualId', loja.id);
    localStorage.setItem('supermercadoNome', loja.nome);

    const estSalvo = localStorage.getItem(`estoque_${loja.id}`);
    if (estSalvo) {
      try {
        const parsed = JSON.parse(estSalvo);
        setEstoque(Array.isArray(parsed) ? parsed.map(sanitizarItemEstoque) : []);
      } catch {
        setEstoque([]);
      }
    } else {
      setEstoque([]);
    }
    notificarSincronizacao();
  };

  const toggleVisibilidadeSenhaLoja = (idLoja: string) => {
    setSenhasVisiveisLista((prev) => ({
      ...prev,
      [idLoja]: !prev[idLoja],
    }));
  };

  // Barcode Scanner Camera Logic
  const abrirLeitorCarrinho = () => {
    destinoLeitorRef.current = 'carrinho';
    setDestinoLeitor('carrinho');
    setUltimoItemScaneadoInfo(null);
    iniciarLeitor();
  };

  const abrirLeitorGeral = () => {
    // Se o caixa estiver aberto ou estiver na tela principal/vendas, abre no modo carrinho contínuo
    if (sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto') {
      abrirLeitorCarrinho();
    } else {
      destinoLeitorRef.current = 'busca';
      setDestinoLeitor('busca');
      iniciarLeitor();
    }
  };

  const abrirLeitorCadastro = () => {
    destinoLeitorRef.current = 'cadastro';
    setDestinoLeitor('cadastro');
    iniciarLeitor();
  };

  const abrirLeitorLote = () => {
    destinoLeitorRef.current = 'lote';
    setDestinoLeitor('lote');
    iniciarLeitor();
  };

  const abrirLeitorRelatorio = () => {
    destinoLeitorRef.current = 'relatorio';
    setDestinoLeitor('relatorio');
    iniciarLeitor();
  };

  const toggleLanterna = async () => {
    const novoEstado = !lanternaAtiva;
    const sucesso = await alternarLanternaCamera(mediaStreamRef.current, novoEstado);
    if (sucesso) {
      setLanternaAtiva(novoEstado);
    } else {
      alert('Lanterna / Flash não disponível nesta câmera ou dispositivo.');
    }
  };

  const alternarZoom = async () => {
    const niveis = [1, 1.5, 2, 2.5];
    const idx = niveis.indexOf(zoomNivel);
    const proxNivel = niveis[(idx + 1) % niveis.length];
    setZoomNivel(proxNivel);
    await aplicarZoomCamera(mediaStreamRef.current, proxNivel);
  };

  // Hardware Barcode Scanner Handler (Leitor Físico USB / Bluetooth)
  const processarBipHardware = (
    codigoLido: string,
    targetId?: string | null,
    preValue?: string | null
  ) => {
    const codLimpo = codigoLido.trim();
    if (!codLimpo) return;

    // Se o modal de cadastro estiver aberto, preenche o código, limpa resíduos e busca imediatamente
    if (modalCadastroVisivel) {
      setModalPesquisaCatalogoVisivel(false);
      if (codigoEditando && codigoEditando.codigo === codLimpo) {
        tocarBeepCaixa();
        setMsgCad(
          <span style={{ color: '#0369a1', fontWeight: 700 }}>
            ⚡ Código {codLimpo} confirmado no produto em edição.
          </span>
        );
        return;
      }
      if (!codigoEditando && tipoProdutoCadastro === 'interno' && isCodigoBarrasNumerico(codLimpo)) {
        setTipoProdutoCadastro('padrao');
        setCadEstoqueIlimitado(false);
        if (cadQtd === '99999') setCadQtd('1');
        if (cadVal === '2099-12-31') setCadVal('');
        if (cadLote === 'PROD_INTERNA') setCadLote('');
      }
      if (!codigoEditando && cadCod.trim() && cadCod.trim() !== codLimpo) {
        setCadNome('');
        setCadMarca('');
        setCadCategoria('');
        setFotoTemp('');
        setCadCusto('');
        setCadPreco('');
        setCadMargemLucro('');
      }
      setCadCod(codLimpo);
      tocarBeepCaixa();
      setMsgCad(
        <span style={{ color: '#0369a1', fontWeight: 700 }}>
          ⚡ Código {codLimpo} capturado pelo leitor! Buscando produto...
        </span>
      );
      window.setTimeout(() => {
        const el = document.getElementById('cad-cod') as HTMLInputElement | null;
        el?.focus();
      }, 25);
      buscarProdutoPeloCodigo(codLimpo, {
        origemBip: true,
        sobrescreverCampos: !codigoEditando,
      });
      return;
    }

    if (modalDespesasVisivel) {
      tocarBeepCaixa();
      setUltimoBipDespesas({
        codigo: codLimpo,
        timestamp: Date.now(),
        targetId: targetId ?? null,
        preValue: preValue ?? null,
      });
      return;
    }

    const comandaAbertaAlvo =
      colunaDeliveryFixaVisivel &&
      temPermissaoOperador('vender', 'caixa') &&
      abaPainelLateral === 'comandas' &&
      comandaLateralAbertaNaTela
        ? comandasLocais.find((c) => c.id === comandaLateralSelecionadaId && c.status === 'aberta') || null
        : null;

    // 1. Verificação de Balança (EAN-13 começando com '2')
    const resBalanca = processarCodigoBarraBalanca(codLimpo, estoque);
    if (resBalanca.isBalanca && resBalanca.itemEncontrado) {
      const qtdBalanca = resBalanca.quantidadeCalculada || 1;
      if (comandaAbertaAlvo) {
        handleAdicionarProdutoNaComandaAtiva(resBalanca.itemEncontrado, qtdBalanca);
        tocarBeepCaixa();
        const msg = `🍽️ +${qtdBalanca} un/kg ${resBalanca.itemEncontrado.nome} → Comanda #${String(comandaAbertaAlvo.numeroComanda).padStart(2, '0')} (${comandaAbertaAlvo.nomeCliente})`;
        setUltimoItemBipadoToast(msg);
        setTimeout(() => setUltimoItemBipadoToast(''), 3500);
        return;
      }
      if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
        tocarSomAlerta();
        alert('⚠️ Caixa Fechado!\n\nAbra o turno de caixa antes de bipar etiquetas de balança.');
        setModalCaixaVisivel(true);
        return;
      }
      adicionarAoCarrinho(resBalanca.itemEncontrado, qtdBalanca);
      setColunaDeliveryFixaVisivel(true);
      setAbaPainelLateral('caixa');
      tocarBeepCaixa();
      const msg = `⚡ Leitor USB: +${qtdBalanca} un/kg ${resBalanca.itemEncontrado.nome} (R$ ${resBalanca.precoTotal?.toFixed(2)}) no caixa!`;
      setUltimoItemBipadoToast(msg);
      setTimeout(() => setUltimoItemBipadoToast(''), 3500);
      return;
    }

    // 2. Produto no Estoque
    const achou = localizarMelhorLoteEstoque(codLimpo, estoque);
    if (achou) {
      if (comandaAbertaAlvo) {
        handleAdicionarProdutoNaComandaAtiva(achou, 1);
        tocarBeepCaixa();
        const msg = `🍽️ +1 ${achou.nome} → Comanda #${String(comandaAbertaAlvo.numeroComanda).padStart(2, '0')} (${comandaAbertaAlvo.nomeCliente})`;
        setUltimoItemBipadoToast(msg);
        setTimeout(() => setUltimoItemBipadoToast(''), 3500);
        return;
      }
      if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
        tocarSomAlerta();
        alert('⚠️ Caixa Fechado!\n\nAbra o turno de caixa antes de realizar vendas.');
        setModalCaixaVisivel(true);
        return;
      }
      adicionarAoCarrinho(achou, 1);
      setColunaDeliveryFixaVisivel(true);
      setAbaPainelLateral('caixa');
      tocarBeepCaixa();
      const msg = `⚡ Leitor USB: +1 ${achou.nome} (R$ ${Number(achou.preco_venda || 0).toFixed(2)}) no caixa!`;
      setUltimoItemBipadoToast(msg);
      setTimeout(() => setUltimoItemBipadoToast(''), 3500);
    } else {
      tocarSomAlerta();
      const noCatalogo = catalogoGlobal.find((c) => c.codigo === codLimpo);
      const aviso = noCatalogo
        ? `⚠️ Leitor USB: "${noCatalogo.nome}" sem lote no estoque desta loja!`
        : `⚠️ Leitor USB: Código "${codLimpo}" não cadastrado no estoque!`;
      setUltimoItemBipadoToast(aviso);
      setTimeout(() => setUltimoItemBipadoToast(''), 4000);
    }
  };

  const processarBipHardwareRef = useRef(processarBipHardware);
  processarBipHardwareRef.current = processarBipHardware;

  const modalCadastroVisivelRef = useRef<boolean>(modalCadastroVisivel);
  modalCadastroVisivelRef.current = modalCadastroVisivel;

  const modalDespesasVisivelRef = useRef<boolean>(modalDespesasVisivel);
  modalDespesasVisivelRef.current = modalDespesasVisivel;

  const telaLoginVisivelRef = useRef<boolean>(telaLoginVisivel);
  telaLoginVisivelRef.current = telaLoginVisivel;

  const restaurarCampoPoluidoPeloBip = (
    targetId: string | null,
    preValue: string | null,
    codigoLido: string
  ) => {
    if (!targetId) return;
    if (targetId === 'cad-nome') setCadNome((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-marca') setCadMarca((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-categoria') setCadCategoria((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-qtd') setCadQtd((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-lote') setCadLote((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-val') setCadVal((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-custo') setCadCusto((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-margem') setCadMargemLucro((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-preco') setCadPreco((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'cad-variacao') setCadVariacaoDetalhe((v) => removerSufixoBipado(v, codigoLido, preValue));
    else if (targetId === 'busca' || targetId === 'busca-mobile') setBusca((v) => removerSufixoBipado(v, codigoLido, preValue));
  };

  // Fallback para quando o leitor USB/Bluetooth digita na barra de busca do PDV e envia Enter
  const submeterBuscaPdvPorEnter = (e: React.FormEvent) => {
    e.preventDefault();
    const codLimpo = busca.trim();
    if (!codLimpo) return;
    const resBalanca = processarCodigoBarraBalanca(codLimpo, estoque);
    const achou = resBalanca.isBalanca && resBalanca.itemEncontrado
      ? resBalanca.itemEncontrado
      : localizarMelhorLoteEstoque(codLimpo, estoque);
    if (achou || isCodigoBarrasNumerico(codLimpo)) {
      processarBipHardware(codLimpo, 'busca', '');
      setBusca('');
    }
  };

  const restaurarCampoPoluidoRef = useRef(restaurarCampoPoluidoPeloBip);
  restaurarCampoPoluidoRef.current = restaurarCampoPoluidoPeloBip;

  const processarAtalhoTecladoGlobal = (e: KeyboardEvent) => {
    if (telaLoginVisivel) return;
    if (e.key === 'F2') {
      e.preventDefault();
      setModalCarrinhoVisivel((prev) => !prev);
      return;
    }
    if (e.key === 'F3') {
      e.preventDefault();
      const campoBusca = document.querySelector<HTMLInputElement>('input[type="search"], .input-busca');
      if (campoBusca) {
        campoBusca.focus();
        campoBusca.select();
      }
      return;
    }
    if (e.key === 'F4') {
      e.preventDefault();
      if (!verificarPermissaoOuAvisar('caixa', 'gestao_caixa', 'Gestão do Caixa')) return;
      setModalCaixaVisivel((prev) => !prev);
      return;
    }
    if (e.key === 'F8') {
      e.preventDefault();
      if (!verificarPermissaoOuAvisar('delivery', 'gerenciar_delivery', 'Painel de Delivery')) return;
      setModalGestaoDeliveryVisivel((prev) => !prev);
      return;
    }
    if (e.key === 'F9') {
      e.preventDefault();
      abrirCentralRelatorios('faturamento');
      return;
    }
    if (e.key === 'Escape') {
      if (modalConfigEstoqueVisivel && !salvandoConfigEstoque) { setModalConfigEstoqueVisivel(false); return; }
      if (modalVendaVisivel) { setModalVendaVisivel(false); return; }
      if (modalCarrinhoVisivel) { setModalCarrinhoVisivel(false); return; }
      if (modalCaixaVisivel) { setModalCaixaVisivel(false); return; }
      if (modalCentralRelatoriosVisivel) { fecharAbaDefinitivo('relatorios'); return; }
      if (modalGestaoDeliveryVisivel) { fecharAbaDefinitivo('delivery'); return; }
    }
  };

  const atalhosTecladoRef = useRef(processarAtalhoTecladoGlobal);
  atalhosTecladoRef.current = processarAtalhoTecladoGlobal;

  // Foca automaticamente o campo de código de barras ao abrir o cadastro padrão
  useEffect(() => {
    if (!modalCadastroVisivel || tipoProdutoCadastro !== 'padrao' || codigoEditando) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById('cad-cod') as HTMLInputElement | null;
      el?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [modalCadastroVisivel, tipoProdutoCadastro, codigoEditando]);

  // Keyboard Wedge Listener for Barcode Scanners (USB/Bluetooth) em fase de captura
  useEffect(() => {
    const detector = criarDetectorBipHardware();

    const handleKeyDown = (e: KeyboardEvent) => {
      atalhosTecladoRef.current(e);
      if (e.defaultPrevented) return;
      if (telaLoginVisivelRef.current) return;

      const target = e.target as HTMLElement | null;
      const isInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      );
      const targetId = isInput && target ? (target.id || null) : null;
      const targetValue =
        isInput && target && 'value' in target
          ? String((target as HTMLInputElement).value ?? '')
          : null;

      const resultado = detector.processarTecla({
        key: e.key,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        now: Date.now(),
        targetId,
        targetValue,
        aceitarTab:
          modalCadastroVisivelRef.current ||
          modalDespesasVisivelRef.current ||
          targetId === 'busca' ||
          targetId === 'busca-mobile',
      });

      if (resultado.disparou) {
        e.preventDefault();
        e.stopPropagation();
        if (
          resultado.targetId &&
          resultado.targetId !== 'cad-cod' &&
          resultado.targetId !== 'desp-codigo-boleto'
        ) {
          restaurarCampoPoluidoRef.current(resultado.targetId, resultado.preValue, resultado.codigo);
        }
        processarBipHardwareRef.current(resultado.codigo, resultado.targetId, resultado.preValue);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const processarCodigoScaneado = (codigoLido: string) => {
    const codLimpo = codigoLido.trim();
    const destino = destinoLeitorRef.current;

    // NO MODO CARRINHO CONTÍNUO NÃO FECHAMOS A CÂMERA
    if (destino === 'carrinho') {
      const comandaAbertaCam =
        colunaDeliveryFixaVisivel &&
        temPermissaoOperador('vender', 'caixa') &&
        abaPainelLateral === 'comandas' &&
        comandaLateralAbertaNaTela
          ? comandasLocais.find((c) => c.id === comandaLateralSelecionadaId && c.status === 'aberta') || null
          : null;

      // 1. Verificação de Balança
      const resBalanca = processarCodigoBarraBalanca(codLimpo, estoque);
      if (resBalanca.isBalanca && resBalanca.itemEncontrado) {
        const qtdBal = resBalanca.quantidadeCalculada || 1;
        if (comandaAbertaCam) {
          handleAdicionarProdutoNaComandaAtiva(resBalanca.itemEncontrado, qtdBal);
          tocarBeepCaixa();
          if (navigator.vibrate) {
            try { navigator.vibrate([80, 40, 80]); } catch (e) {}
          }
          setUltimoItemScaneadoInfo({
            nome: resBalanca.itemEncontrado.nome,
            codigo: codLimpo,
            preco: resBalanca.precoTotal || resBalanca.itemEncontrado.preco_venda,
            quantidadeNoCarrinho: qtdBal,
            estoqueDisponivel: resBalanca.itemEncontrado.quantidade,
            status: 'sucesso',
            mensagem: `🍽️ Comanda #${String(comandaAbertaCam.numeroComanda).padStart(2, '0')} (${comandaAbertaCam.nomeCliente})`,
            timestamp: Date.now(),
          });
          setUltimoItemBipadoToast(`🍽️ +${qtdBal} un/kg ${resBalanca.itemEncontrado.nome} na comanda!`);
          return;
        }

        if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
          tocarSomAlerta();
          setUltimoItemScaneadoInfo({
            nome: resBalanca.itemEncontrado.nome,
            codigo: codLimpo,
            preco: resBalanca.precoTotal || resBalanca.itemEncontrado.preco_venda,
            quantidadeNoCarrinho: 0,
            estoqueDisponivel: resBalanca.itemEncontrado.quantidade,
            status: 'erro',
            mensagem: 'Caixa Fechado! Abra o turno do caixa.',
            timestamp: Date.now(),
          });
          return;
        }

        adicionarAoCarrinho(resBalanca.itemEncontrado, qtdBal);
        setColunaDeliveryFixaVisivel(true);
        setAbaPainelLateral('caixa');
        tocarBeepCaixa();
        if (navigator.vibrate) {
          try { navigator.vibrate([80, 40, 80]); } catch (e) {}
        }

        setUltimoItemScaneadoInfo({
          nome: resBalanca.itemEncontrado.nome,
          codigo: codLimpo,
          preco: resBalanca.precoTotal || resBalanca.itemEncontrado.preco_venda,
          quantidadeNoCarrinho: qtdBal,
          estoqueDisponivel: resBalanca.itemEncontrado.quantidade,
          status: 'sucesso',
          mensagem: `⚖️ Balança: ${qtdBal} un/kg (R$ ${resBalanca.precoTotal?.toFixed(2)})`,
          timestamp: Date.now(),
        });
        setUltimoItemBipadoToast(`+${qtdBal} un/kg ${resBalanca.itemEncontrado.nome} no caixa!`);
        return;
      }

      // 2. Produto Normal no Estoque
      const achou = localizarMelhorLoteEstoque(codLimpo, estoque);
      if (achou) {
        if (comandaAbertaCam) {
          handleAdicionarProdutoNaComandaAtiva(achou, 1);
          tocarBeepCaixa();
          if (navigator.vibrate) {
            try { navigator.vibrate([70, 30, 70]); } catch (e) {}
          }
          const qtdNaCmd = (comandaAbertaCam.itens.find((it) => it.codigo === achou.codigo)?.quantidade || 0) + 1;
          setUltimoItemScaneadoInfo({
            nome: achou.nome,
            codigo: codLimpo,
            preco: Number(achou.preco_venda || 0),
            quantidadeNoCarrinho: qtdNaCmd,
            estoqueDisponivel: achou.quantidade,
            status: 'sucesso',
            mensagem: `🍽️ Comanda #${String(comandaAbertaCam.numeroComanda).padStart(2, '0')} (${comandaAbertaCam.nomeCliente})`,
            timestamp: Date.now(),
          });
          setUltimoItemBipadoToast(`🍽️ +1 ${achou.nome} na comanda!`);
          return;
        }

        if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
          tocarSomAlerta();
          setUltimoItemScaneadoInfo({
            nome: achou.nome,
            codigo: codLimpo,
            preco: achou.preco_venda,
            quantidadeNoCarrinho: 0,
            estoqueDisponivel: achou.quantidade,
            status: 'erro',
            mensagem: 'Caixa Fechado! Abra o turno do caixa.',
            timestamp: Date.now(),
          });
          return;
        }

        adicionarAoCarrinho(achou, 1);
        setColunaDeliveryFixaVisivel(true);
        setAbaPainelLateral('caixa');
        tocarBeepCaixa();
        if (navigator.vibrate) {
          try { navigator.vibrate([70, 30, 70]); } catch (e) {}
        }

        const qtdAtualNoCarrinho = (carrinho.find((c) => c.codigo === achou.codigo)?.quantidade || 0) + 1;
        setUltimoItemScaneadoInfo({
          nome: achou.nome,
          codigo: codLimpo,
          preco: Number(achou.preco_venda || 0),
          quantidadeNoCarrinho: qtdAtualNoCarrinho,
          estoqueDisponivel: achou.quantidade,
          status: 'sucesso',
          mensagem: `Adicionado ao Carrinho! R$ ${Number(achou.preco_venda || 0).toFixed(2)}`,
          timestamp: Date.now(),
        });
        setUltimoItemBipadoToast(`+1 ${achou.nome} (R$ ${Number(achou.preco_venda || 0).toFixed(2)}) no carrinho!`);
      } else {
        tocarSomAlerta();
        const noCatalogo = catalogoGlobal.find((c) => c.codigo === codLimpo);
        setUltimoItemScaneadoInfo({
          nome: noCatalogo ? noCatalogo.nome : `Código ${codLimpo}`,
          codigo: codLimpo,
          preco: 0,
          quantidadeNoCarrinho: 0,
          estoqueDisponivel: 0,
          status: 'erro',
          mensagem: noCatalogo ? 'Sem lote no estoque desta loja!' : 'Código não cadastrado no estoque!',
          timestamp: Date.now(),
        });
      }
      return;
    }

    // MODOS UNITÁRIOS (FECHAM A CÂMERA)
    fecharLeitor();
    tocarBeepCaixa();

    if (navigator.vibrate) {
      try {
        navigator.vibrate(120);
      } catch (e) {}
    }

    if (destino === 'busca') {
      setBusca(codLimpo);

      const resBalanca = processarCodigoBarraBalanca(codLimpo, estoque);
      if (resBalanca.isBalanca && resBalanca.itemEncontrado) {
        if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
          alert('⚠️ O Caixa está FECHADO!\n\nPara realizar vendas e ler produtos no caixa/balança, é obrigatório abrir o turno de caixa primeiro.');
          setModalCaixaVisivel(true);
          return;
        }
        setProdAtual(resBalanca.itemEncontrado);
        setQtdBaixa(resBalanca.quantidadeCalculada || 1);
        setMsgVenda(
          <span style={{ color: 'var(--sucesso)', fontWeight: 'bold' }}>
            ⚖️ Etiqueta de Balança Lida! Peso/Qtd: {resBalanca.quantidadeCalculada} un/kg (R$ {resBalanca.precoTotal?.toFixed(2)})
          </span>
        );
        setModalVendaVisivel(true);
        return;
      }

      const achou = localizarMelhorLoteEstoque(codLimpo, estoque);
      if (achou) {
        abrirVenda(achou.codigo, achou.validade, achou.lote);
      }
    } else if (destino === 'cadastro') {
      setCadCod(codLimpo);
      buscarProdutoPeloCodigo(codLimpo);
    } else if (destino === 'lote') {
      setCadLote(codLimpo);
    } else if (destino === 'relatorio') {
      setBuscaRelatorio(codLimpo);
    }
  };

  const processarCodigoScaneadoRef = useRef(processarCodigoScaneado);
  processarCodigoScaneadoRef.current = processarCodigoScaneado;

  const iniciarLeitor = async () => {
    setLeitorAtivo(true);
    setLanternaAtiva(false);
    setZoomNivel(1);

    if (frameScanIntervalRef.current) {
      clearInterval(frameScanIntervalRef.current);
      frameScanIntervalRef.current = null;
    }

    try {
      const stream = await obterStreamCameraOtimizado();
      mediaStreamRef.current = stream;

      const videoEl = videoRef.current || (document.getElementById('video-webcam') as HTMLVideoElement);
      if (videoEl) {
        await prepararVideoElement(videoEl, stream);
      }

      let escaneou = false;
      let bufferConfirmacao = { codigo: '', vezes: 0, timestamp: 0 };

      const onDetect = (rawText: string) => {
        if (!rawText) return;
        const cod = rawText.trim();

        // 1. Validação estrita de integridade e checksum oficial (impede leitura de números aleatórios/ruídos)
        if (!validarCodigoBarrasConfiavel(cod)) {
          return;
        }

        const temChecksumValido =
          validarChecksumEAN13(cod) || validarChecksumEAN8(cod) || validarChecksumUPCA(cod);

        const agora = Date.now();

        // Para formatos sem checksum matemático obrigatório, exige confirmação em 2 quadros para evitar falsos positivos
        if (!temChecksumValido) {
          if (bufferConfirmacao.codigo === cod && agora - bufferConfirmacao.timestamp < 600) {
            bufferConfirmacao.vezes += 1;
          } else {
            bufferConfirmacao = { codigo: cod, vezes: 1, timestamp: agora };
            return;
          }
          if (bufferConfirmacao.vezes < 2) {
            return;
          }
        }

        const destinoAtual = destinoLeitorRef.current;

        if (destinoAtual === 'carrinho') {
          // Proteção anti-duplicidade: 1.4s no mesmo código, 650ms em código diferente
          if (
            ultimoCodigoLidoRef.current.codigo === cod &&
            agora - ultimoCodigoLidoRef.current.timestamp < 1400
          ) {
            return;
          }
          if (agora - ultimoCodigoLidoRef.current.timestamp < 650) {
            return;
          }
          ultimoCodigoLidoRef.current = { codigo: cod, timestamp: agora };
          processarCodigoScaneadoRef.current(cod);
        } else {
          if (escaneou) return;
          escaneou = true;
          processarCodigoScaneadoRef.current(cod);
        }
      };

      // 1. ZXing MultiFormat Reader com formatos comerciais seguros
      if (!codeReaderRef.current) {
        codeReaderRef.current = criarLeitorZXing();
      }

      if (videoRef.current) {
        try {
          const decodePromise = codeReaderRef.current.decodeFromVideoElementContinuously(
            videoRef.current,
            (result: any) => {
              if (result) {
                const txt = result.getText();
                if (txt) onDetect(txt);
              }
            }
          );
          if (decodePromise && typeof decodePromise.catch === 'function') {
            decodePromise.catch(() => {});
          }
        } catch {}
      }

      // 2. Loop Híbrido: Aceleração nativa por Hardware (BarcodeDetector) + Recorte Central com Rotação (iOS)
      frameScanIntervalRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          // 2.1 Tenta BarcodeDetector nativo da GPU do smartphone (ultra-rápido e preciso)
          const codNativo = await decodificarComDetectorNativo(videoRef.current);
          if (codNativo) {
            onDetect(codNativo);
            return;
          }

          // 2.2 Se o nativo ainda não pegou, analisa recorte central com alta nitidez
          const cropCanvas = capturarRecorteCentroVideo(videoRef.current);
          if (cropCanvas) {
            const codNativoCrop = await decodificarComDetectorNativo(cropCanvas);
            if (codNativoCrop) {
              onDetect(codNativoCrop);
              return;
            }

            const cod = decodificarCanvasComRotacao(cropCanvas);
            if (cod) {
              onDetect(cod);
            }
          }
        } catch {}
      }, 90);

    } catch (err: any) {
      alert('Erro ao acessar a câmera: ' + (err.message || 'Verifique as permissões de câmera no navegador'));
      fecharLeitor();
    }
  };

  const fecharLeitor = () => {
    setLeitorAtivo(false);
    setProcessandoOCR(false);
    setLanternaAtiva(false);
    setUltimoItemScaneadoInfo(null);
    if (frameScanIntervalRef.current) {
      clearInterval(frameScanIntervalRef.current);
      frameScanIntervalRef.current = null;
    }
    if (codeReaderRef.current) {
      try {
        codeReaderRef.current.reset();
      } catch (e) {}
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const capturarFotoManualEscanear = () => {
    if (!videoRef.current || videoRef.current.readyState < 2) {
      alert('Aguarde a câmera iniciar o vídeo...');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 1280;
      canvas.height = videoRef.current.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const cod = decodificarCanvasComRotacao(canvas);
        if (cod) {
          processarCodigoScaneado(cod);
          return;
        }
      }
    } catch {}
    alert('Não foi possível ler o código nesta foto. Tente afastar um pouco (15-20cm), usar o zoom ou ligar a lanterna.');
  };

  const processarArquivoFotoManual = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validacao = await validarArquivoImagemSeguro(file);
    if (!validacao.valido) {
      e.target.value = '';
      alert(validacao.erro || 'Arquivo de imagem bloqueado por segurança.');
      return;
    }
    const cod = await decodificarImagemArquivo(file);
    if (cod) {
      processarCodigoScaneado(cod);
    } else {
      try {
        const b64Segura = await comprimirImagemParaArmazenamento(file, 1280, 0.82);
        if (b64Segura) {
          await processarImagemOCR(b64Segura, true);
        }
      } catch (err: any) {
        e.target.value = '';
        alert(err?.message || 'Não foi possível processar esta imagem com segurança.');
      }
    }
  };

  // Process image for OCR - Auto fills Product Name, Category, Lot, Expiration & Barcode
  const processarImagemOCR = async (base64Image: string, usarGemini: boolean = true) => {
    setProcessandoOCR(true);

    if (usarGemini) {
      try {
        const res = await fetch('/api/ocr-lote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: base64Image }),
        });
        const data = await res.json();
        setProcessandoOCR(false);

        if (data.error) {
          // Fallback to local if Gemini API has issue
          console.warn('Erro Gemini API, tentando local:', data.error);
          return await processarImagemOCR(base64Image, false);
        }

        const nomeEncontrado = data.nomeProduto || '';
        const catEncontrada = data.categoria || '';
        const loteEncontrado = data.lote || '';
        const validadeEncontrada = data.validade || '';
        const codBarrasEncontrado = data.codigoBarras || '';

        if (nomeEncontrado) setCadNome(nomeEncontrado);
        if (catEncontrada) {
          const catMatch = LISTA_CATEGORIAS.find(
            (c) => c.toLowerCase().includes(catEncontrada.toLowerCase()) || catEncontrada.toLowerCase().includes(c.toLowerCase())
          );
          setCadCategoria(catMatch || catEncontrada);
        }
        if (loteEncontrado) setCadLote(loteEncontrado);
        if (validadeEncontrada) setCadVal(validadeEncontrada);
        if (codBarrasEncontrado && !cadCod) setCadCod(codBarrasEncontrado);

        let msgResumo = '🤖 Leitura do Produto Concluída!\n\n';
        if (nomeEncontrado) msgResumo += `• Produto: ${nomeEncontrado}\n`;
        if (catEncontrada) msgResumo += `• Categoria: ${catEncontrada}\n`;
        if (loteEncontrado) msgResumo += `• Lote: ${loteEncontrado || 'Não identificado'}\n`;
        if (validadeEncontrada) msgResumo += `• Validade: ${formatarData(validadeEncontrada) || 'Não identificada'}\n`;
        if (codBarrasEncontrado) msgResumo += `• Cód. Barras: ${codBarrasEncontrado}\n`;

        msgResumo += `\n🔒 A foto foi analisada e os campos foram preenchidos. A imagem foi descartada imediatamente da memória!`;

        alert(msgResumo);
        fecharLeitor();
        return;
      } catch (err) {
        console.warn('Falha no Gemini, tentando local...', err);
      }
    }

    // Local Tesseract OCR fallback with Canvas Preprocessing (Grayscale + Thresholding + Scaling)
    try {
      // Create high-contrast preprocessed canvas
      const img = new Image();
      img.src = base64Image;
      await new Promise((resolve) => (img.onload = resolve));

      const scale = 2.5; // Scale up for small printed text
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        // Binarize / High Contrast Grayscale
        for (let i = 0; i < d.length; i += 4) {
          const avg = (d[i] + d[i + 1] + d[i + 2]) / 3;
          const v = avg > 120 ? 255 : 0;
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const processedBase64 = canvas.toDataURL('image/png');

      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('por');
      const ret = await worker.recognize(processedBase64);
      const textoLido = ret.data.text || '';
      await worker.terminate();

      setProcessandoOCR(false);

      // Regex matching for Lot and Validity
      let loteEncontrado = '';
      let validadeEncontrada = '';

      // Pattern matching for Lot
      const matchLote = textoLido.match(/(?:LOTE|LOT|L|P|DF|FAB)\s*[:.-]?\s*([A-Z0-9]{3,12})/i);
      if (matchLote && matchLote[1]) {
        loteEncontrado = matchLote[1].trim();
      }

      // Pattern matching for Validade (DD/MM/YYYY or YYYY-MM-DD or DD/MM/YY)
      const matchValData = textoLido.match(/(?:VAL|VENC|EXP|VAL\.)?\s*[:.-]?\s*(\d{2})[./\s-]?(\d{2})[./\s-]?(\d{2,4})/i);
      if (matchValData) {
        const dia = matchValData[1];
        const mes = matchValData[2];
        let ano = matchValData[3];
        if (ano.length === 2) ano = '20' + ano;

        if (parseInt(mes, 10) <= 12 && parseInt(dia, 10) <= 31) {
          validadeEncontrada = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
        }
      }

      if (loteEncontrado) setCadLote(loteEncontrado);
      if (validadeEncontrada) setCadVal(validadeEncontrada);

      if (!loteEncontrado && !validadeEncontrada && textoLido.trim()) {
        const palavras = textoLido.replace(/[^A-Z0-9]/gi, ' ').trim().split(/\s+/);
        if (palavras.length > 0 && palavras[0].length >= 3) {
          setCadLote(palavras[0]);
          loteEncontrado = palavras[0];
        }
      }

      alert(
        `⚡ Leitura Local Concluída!\n\n` +
          `Lote: ${loteEncontrado || 'Não identificado (pode digitar manualmente)'}\n` +
          `Validade: ${validadeEncontrada ? formatarData(validadeEncontrada) : 'Não identificada'}\n\n` +
          `🔒 Imagem descartada imediatamente!`
      );
      fecharLeitor();
    } catch (err: any) {
      setProcessandoOCR(false);
      alert('Erro ao processar imagem: ' + err.message);
    }
  };

  const capturarFotoEProcessarOCR = async (usarGemini: boolean = true) => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    await processarImagemOCR(dataUrl, usarGemini);
  };

  const processarArquivoOCR = async (e: React.ChangeEvent<HTMLInputElement>, usarGemini: boolean = true) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validacao = await validarArquivoImagemSeguro(file);
    if (!validacao.valido) {
      e.target.value = '';
      alert(validacao.erro || 'Arquivo de imagem bloqueado por segurança.');
      return;
    }
    try {
      const dataUrlSegura = await comprimirImagemParaArmazenamento(file, 1280, 0.82);
      if (dataUrlSegura) {
        await processarImagemOCR(dataUrlSegura, usarGemini);
      }
    } catch (err: any) {
      e.target.value = '';
      alert(err?.message || 'Não foi possível processar esta imagem com segurança.');
    }
  };

  // Direct client-side lookup in Open Food Facts (Works 100% on static hosts like Vercel)
  const buscarProdutoEANClientSide = async (ean: string) => {
    const cleanEan = ean.trim().replace(/\D/g, '');
    if (!cleanEan) return null;

    const urls = [
      `https://br.openfoodfacts.org/api/v2/product/${cleanEan}.json`,
      `https://world.openfoodfacts.org/api/v2/product/${cleanEan}.json`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && data.status === 1 && data.product) {
            const prod = data.product;
            const nome = prod.product_name_pt || prod.product_name || '';
            const marca = prod.brands || '';
            const qtd = prod.quantity || '';
            const tipo = prod.generic_name_pt || prod.generic_name || '';
            const foto = prod.image_front_url || prod.image_url || prod.image_front_small_url || prod.image_small_url || '';

            let categoria = '';
            if (prod.categories_pt) {
              const cats = prod.categories_pt.split(',').map((s: string) => s.trim()).filter(Boolean);
              categoria = cats[cats.length - 1] || cats[0] || '';
            } else if (prod.categories) {
              const cats = prod.categories.split(',').map((s: string) => s.trim()).filter(Boolean);
              categoria = cats[cats.length - 1] || cats[0] || '';
            }
            if (!categoria && prod.categories_tags && Array.isArray(prod.categories_tags)) {
              const catsStr = prod.categories_tags.join(' ').toLowerCase();
              if (catsStr.includes('beverage') || catsStr.includes('drink') || catsStr.includes('bebida') || catsStr.includes('juice') || catsStr.includes('soda')) {
                categoria = 'Bebidas Não Alcoólicas';
              } else if (catsStr.includes('dairy') || catsStr.includes('milk') || catsStr.includes('leite') || catsStr.includes('cheese') || catsStr.includes('cream')) {
                categoria = 'Laticínios & Frios';
              } else if (catsStr.includes('snack') || catsStr.includes('biscuit') || catsStr.includes('cookie') || catsStr.includes('biscoito')) {
                categoria = 'Biscoitos & Snacks';
              } else if (catsStr.includes('cleaning') || catsStr.includes('detergent') || catsStr.includes('limpeza')) {
                categoria = 'Limpeza Doméstica';
              } else {
                categoria = 'Mercearia';
              }
            }

            // Build detailed supermarket title: Tipo + Marca + Nome + Quantidade
            let partes: string[] = [];
            if (tipo && !nome.toLowerCase().includes(tipo.toLowerCase())) {
              partes.push(tipo);
            }
            if (marca && !nome.toLowerCase().includes(marca.toLowerCase())) {
              partes.push(marca);
            }
            partes.push(nome);
            if (qtd && !nome.toLowerCase().includes(qtd.toLowerCase())) {
              partes.push(qtd);
            }

            let nomeCompleto = partes.filter(Boolean).join(' ').trim();
            if (!nomeCompleto) nomeCompleto = `${marca} ${nome} ${qtd}`.trim();

            return {
              nomeProduto: nomeCompleto || nome,
              marca,
              categoria: categoria || 'Mercearia',
              fotoUrl: foto,
              fonte: 'Open Food Facts (Direto)',
            };
          }
        }
      } catch (e) {
        console.warn('Erro ao consultar Open Food Facts client-side:', e);
      }
    }

    return null;
  };


  // Query API Oficial BomJawaKit (https://produtos.bomjawakit.com.br/api/v1) + Fallbacks (ConsultaProdutos, Cosmos Bluesoft, Open Food Facts)
  const consultarEANGemini = async (codigoOpcional?: string) => {
    if (consultandoEAN) return;
    const codParaConsultar = (codigoOpcional || cadCod).trim();
    if (!codParaConsultar) {
      alert('Por favor, informe ou escaneie o código de barras primeiro!');
      return;
    }

    setConsultandoEAN(true);
    let data: any = null;

    // 1. Prioridade Máxima: Fila de 4 Chaves em Cascata SI5 Global (100 consultas/dia por chave = 400 consultas/dia)
    try {
      const prodSI5 = await consultarSI5GlobalCascata(codParaConsultar);
      if (prodSI5 && prodSI5.nomeProduto) {
        data = prodSI5;
      }
    } catch (err) {
      console.warn('Aviso ao consultar API SI5 Global:', err);
    }

    // 2. Segunda Prioridade: API BomJawaKit
    if (!data || !data.nomeProduto) {
      try {
        const prodBomJawa = await consultarProdutoBomJawaKitPorCodigo(codParaConsultar);
        if (prodBomJawa && prodBomJawa.nomeProduto) {
          data = prodBomJawa;
        }
      } catch (err) {
        console.warn('Aviso ao consultar API BomJawaKit:', err);
      }
    }

    // 2. Fallback para endpoint do servidor local (se ainda não encontrou)
    if (!data || !data.nomeProduto) {
      try {
        const res = await fetch('/api/consultar-produto-codigo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ean: codParaConsultar }),
        });

        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          data = await res.json();
        }
      } catch (err) {
        console.warn('Endpoint do servidor indisponível, usando fallback client-side...', err);
      }
    }

    // 3. Fallback direto no Open Food Facts client-side
    if (!data || !data.nomeProduto) {
      const resultClient = await buscarProdutoEANClientSide(codParaConsultar);
      if (resultClient) {
        data = resultClient;
      }
    }

    setConsultandoEAN(false);

    if (data && data.nomeProduto) {
      setCadNome(data.nomeProduto);
      if (data.marca) setCadMarca(data.marca);
      if (data.categoria) {
        setCadCategoria(data.categoria.trim());
      }
      if (data.fotoUrl) {
        setFotoTemp(data.fotoUrl);
      }

      alert(
        `✨ Dados Localizados com Sucesso!\n\n` +
          `• Produto: ${data.nomeProduto}\n` +
          (data.marca ? `• Marca: ${data.marca}\n` : '') +
          `• Categoria: ${data.categoria || 'Geral'}\n` +
          (data.ncm ? `• NCM: ${data.ncm}\n` : '') +
          (data.fotoUrl ? `• Foto Oficial: Anexada 📸\n` : '') +
          `• Fonte: ${data.fonte || 'API BomJawaKit'}\n\n` +
          `Os campos foram preenchidos automaticamente!`
      );
    } else {
      alert(
        `⚠️ Código de barras lido (${codParaConsultar}), mas o produto não foi localizado na base de dados.\n\nVocê também pode usar o botão "Buscar por Nome ou Categoria na API" abaixo ou digitar manualmente.`
      );
    }
  };

  // Ao selecionar um produto na tela de Pesquisar Produto
  const handleSelecionarProdutoPesquisa = (prod: ProdutoPesquisaItem) => {
    if (!prod) return;
    setCadCod(prod.codigo || '');
    setCadNome(prod.nome || '');
    if (prod.marca) setCadMarca(prod.marca);
    if (prod.categoria) setCadCategoria(prod.categoria.trim());
    if (prod.foto) setFotoTemp(prod.foto);

    // Fecha o modal de pesquisa
    setModalPesquisaCatalogoVisivel(false);

    // Foca automaticamente no campo de quantidade ou preço para o lojista concluir rápido
    setTimeout(() => {
      const elQtd = document.getElementById('cad-qtd');
      const elPreco = document.getElementById('cad-preco');
      if (elQtd) {
        elQtd.focus();
      } else if (elPreco) {
        elPreco.focus();
      }
    }, 200);
  };

  const mapaCatalogoPorCodigo = useMemo(() => {
    const mapa = new Map<string, ProdutoCatalogo>();
    catalogoGlobal.forEach((c) => {
      if (c.codigo) mapa.set(String(c.codigo).trim(), c);
    });
    return mapa;
  }, [catalogoGlobal]);

  const mapaFotoEstoquePorCodigo = useMemo(() => {
    const mapa = new Map<string, string>();
    estoque.forEach((e) => {
      const cod = e.codigo ? String(e.codigo).trim() : '';
      if (cod && !mapa.has(cod) && e.foto && typeof e.foto === 'string' && e.foto.trim().length > 5) {
        mapa.set(cod, e.foto.trim());
      }
    });
    return mapa;
  }, [estoque]);

  // Obter nome do produto de forma centralizada, priorizando atualizações do Catálogo Master (O(1))
  const obterNomeProduto = (codigo?: string, nomeItem?: string): string => {
    if (!codigo) return nomeItem || '';
    const codLimpo = String(codigo).trim();

    const cat = mapaCatalogoPorCodigo.get(codLimpo);
    if (cat?.nome && cat.nome.trim()) {
      return cat.nome.trim();
    }

    if (nomeItem && nomeItem.trim()) {
      return nomeItem.trim();
    }

    return nomeItem || 'Produto sem nome';
  };

  // Obter foto do produto de forma centralizada, ultra-resiliente e em O(1)
  const obterFotoProduto = (codigo?: string, fotoItem?: string): string => {
    let fotoBruta = '';
    if (fotoItem && typeof fotoItem === 'string' && fotoItem.trim().length > 5) {
      fotoBruta = fotoItem.trim();
    } else if (codigo) {
      const codLimpo = String(codigo).trim();

      const fotoEst = mapaFotoEstoquePorCodigo.get(codLimpo);
      if (fotoEst) {
        fotoBruta = fotoEst;
      } else {
        const fotoCache = obterFotoCache(codLimpo);
        if (fotoCache && typeof fotoCache === 'string' && fotoCache.trim().length > 5) {
          fotoBruta = fotoCache.trim();
        } else {
          const cat = mapaCatalogoPorCodigo.get(codLimpo);
          if (cat?.imagem && cat.imagem.trim().length > 5) {
            fotoBruta = cat.imagem.trim();
          }
        }
      }
    }

    return otimizarUrlImagem(fotoBruta);
  };

  // Product Catalog Look Up (Ordem estrita: Estoque Local -> Cache Memória -> Banco de Dados Firestore)
  const [buscandoProdutoCodigo, setBuscandoProdutoCodigo] = useState<boolean>(false);
  const codigosNaoEncontradosFirestoreRef = useRef<Set<string>>(new Set());
  const buscaCodigoSeqRef = useRef<number>(0);

  const buscarProdutoPeloCodigo = async (
    codigoInformado?: string,
    opcoes?: { origemBip?: boolean; sobrescreverCampos?: boolean }
  ) => {
    if (buscandoProdutoCodigo && !opcoes?.origemBip) return;
    const codLimpo = String(codigoInformado !== undefined ? codigoInformado : cadCod).trim();
    if (!codLimpo) {
      alert('Por favor, informe ou escaneie o código de barras primeiro!');
      return;
    }

    // Se estiver editando um item existente e o código for o mesmo, preserva as edições do usuário
    if (codigoEditando && codigoEditando.codigo === codLimpo) return;

    const seqAtual = ++buscaCodigoSeqRef.current;
    setBuscandoProdutoCodigo(true);

    const podeSobrescreverPreco = Boolean(opcoes?.sobrescreverCampos) || !cadPreco;
    const podeSobrescreverCusto = Boolean(opcoes?.sobrescreverCampos) || !cadCusto;

    const aplicarProdutoEncontrado = (dados: {
      nome: string;
      marca?: string;
      categoria?: string;
      foto?: string;
      precoVenda?: number;
      precoCusto?: number;
    }) => {
      setCadNome(dados.nome);
      if (dados.marca) setCadMarca(dados.marca);
      if (dados.categoria) setCadCategoria(dados.categoria);
      if (dados.foto) setFotoTemp(dados.foto);

      const precoValido =
        typeof dados.precoVenda === 'number' && dados.precoVenda > 0
          ? String(dados.precoVenda)
          : '';
      const custoValido =
        typeof dados.precoCusto === 'number' && dados.precoCusto > 0
          ? String(dados.precoCusto)
          : '';

      if (precoValido && podeSobrescreverPreco) setCadPreco(precoValido);
      if (custoValido && podeSobrescreverCusto) setCadCusto(custoValido);

      if (opcoes?.origemBip) {
        setMsgCad(
          <span style={{ color: 'var(--sucesso)', fontWeight: 700 }}>
            ✅ Produto encontrado ({dados.nome})! Confira preço/quantidade e salve.
          </span>
        );
        const temPrecoFinal =
          Boolean(precoValido) || (!opcoes?.sobrescreverCampos && Boolean(cadPreco));
        window.setTimeout(() => {
          const alvoId = temPrecoFinal ? 'cad-qtd' : 'cad-preco';
          const el = document.getElementById(alvoId) as HTMLInputElement | null;
          el?.focus();
        }, 60);
      }
    };

    try {
      let jaPreenchidoLocalmente = false;
      let fotoLocalEncontrada = '';

      // 1. PRIMEIRO: Verifica se tem aquele produto salvo no estoque local da loja
      const itemEst = estoque.find((e) => String(e.codigo || '').trim() === codLimpo);
      if (itemEst && itemEst.nome) {
        fotoLocalEncontrada = obterFotoProduto(itemEst.codigo, itemEst.foto) || '';
        aplicarProdutoEncontrado({
          nome: itemEst.nome,
          marca: itemEst.marca,
          categoria: itemEst.categoria,
          foto: fotoLocalEncontrada,
          precoVenda: itemEst.preco_venda,
          precoCusto: itemEst.preco_custo,
        });
        jaPreenchidoLocalmente = true;
        if (fotoLocalEncontrada.trim().length > 5 || ehCodigoGeradoInternoLoja(codLimpo)) {
          return;
        }
      }

      // 2. SEGUNDO: Verifica no cache local de produtos em memória
      const itemCat = catalogoGlobal.find((c) => String(c.codigo || '').trim() === codLimpo);
      if (itemCat && itemCat.nome) {
        const fotoCatLocal = String(itemCat.imagem || itemCat.foto || itemCat.foto_url || '').trim();
        if (!jaPreenchidoLocalmente) {
          aplicarProdutoEncontrado({
            nome: itemCat.nome || '',
            marca: itemCat.marca,
            categoria: itemCat.categoria,
            foto: fotoCatLocal,
            precoVenda: itemCat.preco_venda,
            precoCusto: itemCat.preco_custo,
          });
          jaPreenchidoLocalmente = true;
        } else if (fotoCatLocal.length > 5 && !(codigoEditando && fotoTemp.trim().length > 5)) {
          setFotoTemp(fotoCatLocal);
        }
        // Só encerra sem consultar a nuvem se já tiver foto válida no cache; caso contrário, busca foto atualizada no Firestore
        if (fotoCatLocal.length > 5) {
          return;
        }
      }

      // 3. TERCEIRO: Se NÃO tiver no estoque/cache ou estiver sem foto, busca no banco de dados Firestore (apenas 1 documento)
      const jaFalhouNoFirestore = codigosNaoEncontradosFirestoreRef.current.has(codLimpo);
      const prodRemoto = jaFalhouNoFirestore ? null : await buscarProdutoCatalogoFirestore(codLimpo);
      if (buscaCodigoSeqRef.current !== seqAtual) return;
      if (prodRemoto && prodRemoto.nome) {
        const fotoRemota = String(prodRemoto.imagem || prodRemoto.foto || prodRemoto.foto_url || '').trim();
        if (!jaPreenchidoLocalmente) {
          aplicarProdutoEncontrado({
            nome: prodRemoto.nome,
            marca: prodRemoto.marca,
            categoria: prodRemoto.categoria,
            foto: fotoRemota,
            precoVenda: prodRemoto.preco_venda,
            precoCusto: prodRemoto.preco_custo,
          });
          jaPreenchidoLocalmente = true;
        } else if (fotoRemota.length > 5 && !(codigoEditando && fotoTemp.trim().length > 5)) {
          setFotoTemp(fotoRemota);
        }

        // Guarda ou atualiza foto em memória para futuras pesquisas sem custo de leitura
        setCatalogoGlobal((prev) => {
          const idxExist = prev.findIndex((p) => p.codigo === prodRemoto.codigo);
          if (idxExist >= 0) {
            if (!fotoRemota || prev[idxExist].imagem === fotoRemota) return prev;
            const novo = prev.map((p, i) => (i === idxExist ? { ...p, ...prodRemoto, imagem: fotoRemota } : p));
            safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novo));
            return novo;
          }
          const novo = [...prev, prodRemoto];
          safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novo));
          return novo;
        });
        if (fotoRemota.length > 5 || jaPreenchidoLocalmente) {
          return;
        }
      }

      // Se já tinha dados locais da loja/catálogo (apenas sem foto no Firestore), encerra sem sobrescrever com API externa
      if (jaPreenchidoLocalmente) {
        return;
      }

      // Se nem no catálogo master existir, verifica se existe no estoque remoto apenas da loja atual
      const itemRemotoEstoque = jaFalhouNoFirestore
        ? null
        : await buscarItemEstoquePorCodigoFirestore(codLimpo, supermercadoAtual);
      if (buscaCodigoSeqRef.current !== seqAtual) return;
      if (itemRemotoEstoque && itemRemotoEstoque.nome) {
        aplicarProdutoEncontrado({
          nome: itemRemotoEstoque.nome,
          marca: itemRemotoEstoque.marca,
          categoria: itemRemotoEstoque.categoria,
          foto: obterFotoProduto(itemRemotoEstoque.codigo, itemRemotoEstoque.foto) || '',
          precoVenda: itemRemotoEstoque.preco_venda,
          precoCusto: itemRemotoEstoque.preco_custo,
        });
        return;
      }

      if (!jaFalhouNoFirestore) {
        codigosNaoEncontradosFirestoreRef.current.add(codLimpo);
      }

      // 4. QUARTO: Se não encontrou no estoque, nem no cache, nem no banco Firestore,
      // consulta automaticamente as 4 chaves em cascata da API SI5 Global (100 consultas/dia por chave = 400 consultas/dia)
      try {
        const prodSI5 = await consultarSI5GlobalCascata(codLimpo);
        if (buscaCodigoSeqRef.current !== seqAtual) return;
        const prodEncontrado =
          prodSI5 && prodSI5.nomeProduto
            ? prodSI5
            : await consultarProdutoBomJawaKitPorCodigo(codLimpo).catch(() => null);
        if (buscaCodigoSeqRef.current !== seqAtual) return;

        if (prodEncontrado && prodEncontrado.nomeProduto) {
          aplicarProdutoEncontrado({
            nome: prodEncontrado.nomeProduto,
            marca: prodEncontrado.marca,
            categoria: prodEncontrado.categoria,
            foto: prodEncontrado.fotoUrl,
          });

          const fotoSalvaBanco = await materializarFotoProdutoParaBanco(prodEncontrado.fotoUrl, codLimpo);
          if (buscaCodigoSeqRef.current === seqAtual && fotoSalvaBanco && fotoSalvaBanco !== prodEncontrado.fotoUrl) {
            setFotoTemp(fotoSalvaBanco);
          }

          if (codLimpo && fotoSalvaBanco && fotoSalvaBanco.length > 10) {
            salvarImagemIndexedDB(codLimpo, fotoSalvaBanco).catch(() => {});
          }

          // Salva no cache local do dispositivo para que futuras buscas custem ZERO requisições
          const itemNovoCat: ProdutoCatalogo = {
            codigo: codLimpo,
            nome: prodEncontrado.nomeProduto,
            marca: prodEncontrado.marca,
            categoria: prodEncontrado.categoria,
            unidade_medida: 'un',
            imagem: fotoSalvaBanco,
            foto: fotoSalvaBanco,
            descricao: prodEncontrado.nomeProduto,
            ncm: prodEncontrado.ncm || undefined,
          };
          setCatalogoGlobal((prev) => {
            if (prev.some((p) => p.codigo === codLimpo)) return prev;
            const novo = [...prev, itemNovoCat];
            safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novo));
            return novo;
          });

          // Grava no banco master automaticamente em background para as próximas filiais
          salvarProdutoCatalogoFirestore(itemNovoCat).catch(() => {});
          return;
        }
      } catch (errApi) {
        console.warn('Aviso na consulta das APIs de produto em cascata:', errApi);
      }

      if (buscaCodigoSeqRef.current !== seqAtual) return;

      // Se não encontrou em nenhum lugar:
      if (opcoes?.origemBip) {
        setMsgCad(
          <span style={{ color: '#b45309', fontWeight: 700 }}>
            ℹ️ Código {codLimpo} lido! Produto novo — informe o nome e os dados para cadastrar.
          </span>
        );
        window.setTimeout(() => {
          const el = document.getElementById('cad-nome') as HTMLInputElement | null;
          el?.focus();
        }, 60);
      } else {
        alert(
          `ℹ️ Código "${codLimpo}" não encontrado no estoque, banco de dados ou na API.\n\nPreencha as informações do produto manualmente para salvá-lo.`
        );
      }
    } catch (err) {
      console.warn('Erro ao consultar produto no banco de dados:', err);
    } finally {
      if (buscaCodigoSeqRef.current === seqAtual) {
        setBuscandoProdutoCodigo(false);
      }
    }
  };

  // Sincroniza a contagem oficial exata do catálogo no Firestore com cache local estrito (Zero leituras ao recarregar a tela)
  useEffect(() => {
    if (perfilAtivo !== 'dona_app') return;
    const salvo = localStorage.getItem('total_produtos_catalogo_banco');
    if (salvo && Number(salvo) > 0) {
      setTotalProdutosCadastrados(Number(salvo));
      return;
    }
    obterQuantidadeTotalCatalogoFirestore().then((totalReal) => {
      if (typeof totalReal === 'number' && totalReal > 0) {
        setTotalProdutosCadastrados(totalReal);
        safeLocalStorageSet('total_produtos_catalogo_banco', String(totalReal));
      }
    });
  }, [perfilAtivo]);

  // Image Upload Handling with strict binary security validation & Canvas re-encoding
  const carregarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!podeEditarFotoProduto) {
      e.target.value = '';
      alert(
        analisePermissaoFotoCadastro.motivoBloqueio ||
          'Edição de foto bloqueada pelo Dono do App para produtos com código de barras já cadastrados.'
      );
      return;
    }
    const arq = e.target.files?.[0];
    if (!arq) return;
    try {
      const validacao = await validarArquivoImagemSeguro(arq);
      if (!validacao.valido) {
        e.target.value = '';
        alert(validacao.erro || 'Arquivo de imagem bloqueado por segurança.');
        return;
      }
      // Compresses to max 300px with ultra-compact WebP/JPEG (re-encodes pixels and strips metadata/payloads)
      const compressed = await comprimirImagemParaArmazenamento(arq, 300, 0.68);
      if (!compressed || !compressed.toLowerCase().startsWith('data:image/')) {
        e.target.value = '';
        alert('Não foi possível validar e converter esta imagem.');
        return;
      }
      setFotoTemp(compressed);
    } catch (err: any) {
      console.warn('Imagem rejeitada por segurança/compressão:', err);
      e.target.value = '';
      alert(err?.message || 'Arquivo inválido ou bloqueado por segurança. Envie uma foto JPG, PNG, WebP, GIF ou AVIF.');
    }
  };

  // Gerar código sequencial curto para produtos internos sem código de barras (ex: ESP-01, INT-01, ADG-01)
  const gerarCodigoInternoAutomatico = (prefixo: string = 'ESP'): string => {
    const limpoPrefixo = (prefixo || 'INT').toUpperCase().trim();
    let maxNum = 0;
    estoque.forEach((it) => {
      const cod = (it.codigo || '').toUpperCase();
      if (cod.startsWith(limpoPrefixo)) {
        const numPart = cod.replace(limpoPrefixo, '').replace(/[^0-9]/g, '');
        const n = parseInt(numPart, 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });
    const prox = String(maxNum + 1).padStart(2, '0');
    return `${limpoPrefixo}-${prox}`;
  };

  const resetarCamposCadastro = (tipo: 'padrao' | 'interno' = 'padrao') => {
    setTipoProdutoCadastro(tipo);
    setCadEstoqueIlimitado(tipo === 'interno' && !ehLojaNaoAdega);
    setCodigoEditando(null);
    setFotoTemp('');
    setCadVariacaoDetalhe('');
    setMostrarValidadeLoteOpcional(false);
    if (tipo === 'interno') {
      if (ehLojaNaoAdega) {
        setCadCod(gerarCodigoInternoUnicoParaLoja(estoque, ehLojaAgropecuaria ? 'AGR' : 'LAR'));
        setCadCategoria(
          ehLojaAgropecuaria ? '🐕 Rações & Nutrição Animal' : '🍽️ Louças, Pratos & Travessas'
        );
        setCadMarca('');
        setCadQtd('1');
        setCadVal('');
        setCadLote('');
      } else {
        setCadCod(gerarCodigoInternoAutomatico('ESP'));
        setCadCategoria('🍢 Espetinhos & Churrasco');
        setCadMarca('Produção Própria / Adega');
        setCadQtd('99999');
        setCadVal('');
        setCadLote('PROD_INTERNA');
      }
    } else {
      setCadCod('');
      setCadCategoria(
        ehLojaAgropecuaria && modoCadastroLivreAtivo
          ? '🐕 Rações & Nutrição Animal'
          : ehLojaUtilidadesLar && modoCadastroLivreAtivo
          ? '🍽️ Louças, Pratos & Travessas'
          : ''
      );
      setCadMarca('');
      setCadQtd('1');
      setCadLote('');
      setCadVal('');
    }
    setCadNome('');
    setCadCusto('');
    setCadPreco('');
  };

  type AbaNavegacaoSistema =
    | 'inicio'
    | 'cadastro'
    | 'caixa'
    | 'relatorios'
    | 'delivery'
    | 'devedores'
    | 'master'
    | 'estoque'
    | 'graficos'
    | 'historico_vendas'
    | 'equipe'
    | 'etiquetas'
    | 'xml'
    | 'manual'
    | 'notificacoes'
    | 'whatsapp'
    | 'catalogo'
    | 'comandas'
    | 'fiscal'
    | 'despesas';
  type AbaSecundariaSistema = Exclude<AbaNavegacaoSistema, 'inicio'>;

  // Registra automaticamente na barra compacta do canto inferior direito qualquer tela aberta
  useEffect(() => {
    const ativasAgora: AbaSecundariaSistema[] = [];
    if (modalCadastroVisivel) ativasAgora.push('cadastro');
    if (modalCaixaVisivel) ativasAgora.push('caixa');
    if (modalCentralRelatoriosVisivel) ativasAgora.push('relatorios');
    if (modalGestaoDeliveryVisivel) ativasAgora.push('delivery');
    if (modalDevedoresVisivel) ativasAgora.push('devedores');
    if (modalSupermercadoVisivel && perfilAtivo === 'dona_app') ativasAgora.push('master');
    if (relatorioCheioVisivel) ativasAgora.push('estoque');
    if (modalGraficosVendasVisivel) ativasAgora.push('graficos');
    if (modalRelatorioVendasVisivel) ativasAgora.push('historico_vendas');
    if (modalOperadoresVisivel) ativasAgora.push('equipe');
    if (modalEtiquetasVisivel) ativasAgora.push('etiquetas');
    if (modalEntradaNotaVisivel) ativasAgora.push('xml');
    if (modalManualVisivel) ativasAgora.push('manual');
    if (modalNotificacoesVisivel) ativasAgora.push('notificacoes');
    if (modalAlertasWhatsAppVisivel) ativasAgora.push('whatsapp');
    if (modalPesquisaCatalogoVisivel) ativasAgora.push('catalogo');
    if (modalComandasVisivel) ativasAgora.push('comandas');
    if (modalConfigFiscalVisivel) ativasAgora.push('fiscal');
    if (modalDespesasVisivel) ativasAgora.push('despesas');

    if (ativasAgora.length > 0) {
      setAbasAbertas((prev) => {
        const faltantes = ativasAgora.filter((a) => !prev.includes(a));
        return faltantes.length > 0 ? [...prev, ...faltantes] : prev;
      });
    }
  }, [
    modalCadastroVisivel,
    modalCaixaVisivel,
    modalCentralRelatoriosVisivel,
    modalGestaoDeliveryVisivel,
    modalDevedoresVisivel,
    modalSupermercadoVisivel,
    relatorioCheioVisivel,
    modalGraficosVendasVisivel,
    modalRelatorioVendasVisivel,
    modalOperadoresVisivel,
    modalEtiquetasVisivel,
    modalEntradaNotaVisivel,
    modalManualVisivel,
    modalNotificacoesVisivel,
    modalAlertasWhatsAppVisivel,
    modalPesquisaCatalogoVisivel,
    modalComandasVisivel,
    modalConfigFiscalVisivel,
    modalDespesasVisivel,
    perfilAtivo,
  ]);

  const fecharTodosModaisSemRemoverAbas = () => {
    fecharMenu();
    setModalCadastroVisivel(false);
    setModalCentralRelatoriosVisivel(false);
    setModalGestaoDeliveryVisivel(false);
    setModalCaixaVisivel(false);
    setModalDevedoresVisivel(false);
    setModalSupermercadoVisivel(false);
    setRelatorioCheioVisivel(false);
    setModalGraficosVendasVisivel(false);
    setModalRelatorioVendasVisivel(false);
    setModalOperadoresVisivel(false);
    setModalEtiquetasVisivel(false);
    setModalEntradaNotaVisivel(false);
    setModalManualVisivel(false);
    setModalNotificacoesVisivel(false);
    setModalAlertasWhatsAppVisivel(false);
    setModalPesquisaCatalogoVisivel(false);
    setModalComandasVisivel(false);
    setModalConfigFiscalVisivel(false);
    setModalDespesasVisivel(false);
  };

  const navegarParaAba = (aba: AbaNavegacaoSistema) => {
    fecharTodosModaisSemRemoverAbas();

    if (aba === 'cadastro') {
      if (abasAbertas.includes('cadastro')) {
        // Reabre preservando o que já estava sendo digitado no cadastro
        setModalCadastroVisivel(true);
      } else {
        abrirCadastro('estoque', 'padrao');
      }
    } else if (aba === 'caixa') {
      setModalCaixaVisivel(true);
    } else if (aba === 'relatorios') {
      setAbaRelatorioInicial('faturamento');
      setModalCentralRelatoriosVisivel(true);
    } else if (aba === 'delivery') {
      setModalGestaoDeliveryVisivel(true);
    } else if (aba === 'devedores') {
      setModalDevedoresVisivel(true);
    } else if (aba === 'master' && perfilAtivo === 'dona_app') {
      setModalSupermercadoVisivel(true);
    } else if (aba === 'estoque') {
      setRelatorioCheioVisivel(true);
    } else if (aba === 'graficos') {
      setModalGraficosVendasVisivel(true);
    } else if (aba === 'historico_vendas') {
      setModalRelatorioVendasVisivel(true);
    } else if (aba === 'equipe') {
      setModalOperadoresVisivel(true);
    } else if (aba === 'etiquetas') {
      setModalEtiquetasVisivel(true);
    } else if (aba === 'xml') {
      setModalEntradaNotaVisivel(true);
    } else if (aba === 'manual') {
      setModalManualVisivel(true);
    } else if (aba === 'notificacoes') {
      setModalNotificacoesVisivel(true);
    } else if (aba === 'whatsapp') {
      setModalAlertasWhatsAppVisivel(true);
    } else if (aba === 'catalogo') {
      setModalPesquisaCatalogoVisivel(true);
    } else if (aba === 'comandas') {
      setModalComandasVisivel(true);
    } else if (aba === 'fiscal') {
      if (perfilAtivo !== 'dona_app' && perfilAtivo !== 'admin_loja') {
        setAvisoRestrito('🔒 Acesso Restrito: Apenas Administrador da Loja ou Dona do App pode acessar a Configuração Fiscal.');
        return;
      }
      setModalConfigFiscalVisivel(true);
    } else if (aba === 'despesas') {
      if (!verificarPermissaoOuAvisar('gestao_caixa', 'gestao_caixa', 'Despesas & Boletos')) {
        return;
      }
      setModalDespesasVisivel(true);
    }
  };

  const fecharAbaDefinitivo = (
    aba: AbaSecundariaSistema,
    opcoes?: { reabrirMenu?: boolean }
  ) => {
    const deveReabrirMenu =
      opcoes?.reabrirMenu !== false && abasComRetornoMenuRef.current.has(aba);
    abasComRetornoMenuRef.current.delete(aba);
    setAbasAbertas((prev) => prev.filter((a) => a !== aba));
    if (aba === 'cadastro') {
      setCodigoEditando(null);
      setModalCadastroVisivel(false);
    } else if (aba === 'caixa') {
      setModalCaixaVisivel(false);
    } else if (aba === 'relatorios') {
      setModalCentralRelatoriosVisivel(false);
    } else if (aba === 'delivery') {
      setModalGestaoDeliveryVisivel(false);
    } else if (aba === 'devedores') {
      setModalDevedoresVisivel(false);
    } else if (aba === 'master') {
      setModalSupermercadoVisivel(false);
    } else if (aba === 'estoque') {
      setRelatorioCheioVisivel(false);
    } else if (aba === 'graficos') {
      setModalGraficosVendasVisivel(false);
    } else if (aba === 'historico_vendas') {
      setModalRelatorioVendasVisivel(false);
    } else if (aba === 'equipe') {
      setModalOperadoresVisivel(false);
    } else if (aba === 'etiquetas') {
      setModalEtiquetasVisivel(false);
    } else if (aba === 'xml') {
      setModalEntradaNotaVisivel(false);
    } else if (aba === 'manual') {
      setModalManualVisivel(false);
    } else if (aba === 'notificacoes') {
      setModalNotificacoesVisivel(false);
    } else if (aba === 'whatsapp') {
      setModalAlertasWhatsAppVisivel(false);
    } else if (aba === 'catalogo') {
      setModalPesquisaCatalogoVisivel(false);
    } else if (aba === 'comandas') {
      setModalComandasVisivel(false);
    } else if (aba === 'fiscal') {
      setModalConfigFiscalVisivel(false);
    } else if (aba === 'despesas') {
      setModalDespesasVisivel(false);
    }
    if (deveReabrirMenu) {
      setMenuAtivo(true);
    }
  };

  // Add / Edit Product Modal
  const abrirCadastro = (modo: 'estoque' | 'master' = 'estoque', tipo: 'padrao' | 'interno' = 'padrao') => {
    fecharMenu();
    setModoCadastroItem(perfilAtivo === 'dona_app' ? modo : 'estoque');
    resetarCamposCadastro(tipo);
    setMsgCad('');
    setModalCadastroVisivel(true);
  };

  const handleSincronizarAmbev = async () => {
    try {
      const res = await sincronizarCatalogoAmbevComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🍺 Catálogo Ambev Sincronizado no Novo Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarMixAdega = async () => {
    try {
      const res = await sincronizarCatalogoAdegaComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🥃 Mix de Adega Sincronizado no Novo Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarMixZeDelivery = async () => {
    try {
      const res = await sincronizarCatalogoZeDeliveryComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🛵 Mix Zé Delivery Sincronizado no Novo Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarChoppBrahma = async () => {
    try {
      const res = await sincronizarCatalogoChoppBrahmaComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🍻 Chopp Brahma Express Sincronizado no Novo Banco!\n\n• Novos barris/equipamentos gravados: ${res.totalNovos}\n• Produtos enriquecidos com fotos compactas: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarRissulBebidas = async () => {
    try {
      const res = await sincronizarCatalogoRissulComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🥤 Bebidas Rissul Sincronizadas no Novo Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos com fotos 260x260: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarCocaColaFemsa = async () => {
    try {
      const res = await sincronizarCatalogoCocaColaComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🔴 Portfólio Coca-Cola FEMSA Sincronizado no Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  const handleSincronizarSalgadinhosCosmos = async () => {
    try {
      const res = await sincronizarCatalogoSalgadinhosComFirestore(catalogoGlobal);
      setCatalogoGlobal(res.catalogoFinal);
      safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(res.catalogoFinal));
      alert(`🍟 Catálogo Salgadinhos (Cosmos Bluesoft) Sincronizado no Banco!\n\n• Novos produtos gravados: ${res.totalNovos}\n• Produtos enriquecidos: ${res.totalAtualizados}\n• Total no Catálogo Geral: ${res.catalogoFinal.length} produtos.\n\nBanco Conectado: adega-delivery-pdv`);
    } catch (err: any) {
      alert(`Aviso ao atualizar catálogo: ${err?.message || err}`);
    }
  };

  // Controle de Envio em Lotes de 1.000 em 1.000 do LocalStorage para o Banco de Dados (Firestore)
  const [codigosNovosJaEnviadosBanco, setCodigosNovosJaEnviadosBanco] = useState<string[]>(() => {
    try {
      const salvo = localStorage.getItem('codigos_novos_enviados_banco_v1');
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [enviandoLoteMilBanco, setEnviandoLoteMilBanco] = useState<boolean>(false);

  const produtosNovosPendentesEnvio = useMemo(() => {
    const setEnviados = new Set(codigosNovosJaEnviadosBanco);
    const todosNovos = [...catalogoCocaColaFemsaMix, ...catalogoSalgadinhosCosmosMix];
    const vistos = new Set<string>();
    const pendentes: ProdutoCatalogo[] = [];
    for (const item of todosNovos) {
      const cod = String(item.codigo || '').trim();
      if (cod && !vistos.has(cod) && !setEnviados.has(cod)) {
        vistos.add(cod);
        pendentes.push(item);
      }
    }
    return pendentes;
  }, [codigosNovosJaEnviadosBanco]);

  const handleEnviarLoteMilParaBanco = async () => {
    if (enviandoLoteMilBanco) return;
    if (produtosNovosPendentesEnvio.length === 0) {
      alert('🎉 Todos os novos produtos do LocalStorage (Coca-Cola FEMSA + Salgadinhos) já foram enviados para o seu Banco de Dados!');
      return;
    }

    const lote = produtosNovosPendentesEnvio.slice(0, 1000);
    setEnviandoLoteMilBanco(true);
    try {
      await salvarLoteProdutosCatalogoFirestore(lote);

      const novosEnviados = [...codigosNovosJaEnviadosBanco, ...lote.map((p) => String(p.codigo).trim())];
      setCodigosNovosJaEnviadosBanco(novosEnviados);
      safeLocalStorageSet('codigos_novos_enviados_banco_v1', JSON.stringify(novosEnviados));

      setTotalProdutosCadastrados((prev) => {
        const novoTotal = (prev || 14207) + lote.length;
        safeLocalStorageSet('total_produtos_catalogo_banco', String(novoTotal));
        return novoTotal;
      });

      const restam = Math.max(0, produtosNovosPendentesEnvio.length - lote.length);
      alert(
        `✅ Lote de ${lote.length} produtos enviado com sucesso para o Banco de Dados!\n\n` +
        `• Produtos gravados agora: +${lote.length}\n` +
        `• Restam no LocalStorage para enviar depois: ${restam} itens.`
      );
    } catch (err: any) {
      alert(`❌ Erro ao enviar lote para o Banco de Dados:\n${err?.message || err}`);
    } finally {
      setEnviandoLoteMilBanco(false);
    }
  };

  const abrirCadastroComProdutoCatalogo = (cat: ProdutoCatalogo) => {
    fecharMenu();
    setModoCadastroItem('estoque');
    setTipoProdutoCadastro('padrao');
    setCadEstoqueIlimitado(false);
    setCodigoEditando(null);
    setCadCod(cat.codigo || '');
    setCadNome(cat.nome || '');
    setCadMarca(cat.marca || '');
    setCadCategoria(cat.categoria || '');
    setFotoTemp(cat.imagem || '');
    setCadQtd('1');
    setCadLote('');
    setCadVal('');
    setCadCusto(cat.preco_custo !== undefined && cat.preco_custo !== null ? String(cat.preco_custo) : '');
    setCadPreco(cat.preco_venda !== undefined && cat.preco_venda !== null ? String(cat.preco_venda) : '');
    setMsgCad('');
    setModalCadastroVisivel(true);
  };

  const editarProduto = (cod: string, val: string = '', lote: string = '', modoForcado?: 'master' | 'estoque') => {
    const p = estoque.find((item) => item.codigo === cod && item.validade === val && item.lote === lote) || estoque.find((item) => item.codigo === cod);
    const cat = catalogoGlobal.find((c) => c.codigo === cod);

    if (modoForcado === 'master' || (!p && cat)) {
      setModoCadastroItem('master');
      setTipoProdutoCadastro('padrao');
      setCadEstoqueIlimitado(false);
      setCodigoEditando({ codigo: cod, validade: val, lote });
      setCadCod(cat?.codigo || cod);
      setCadNome(cat?.nome || p?.nome || '');
      setCadMarca(cat?.marca || p?.marca || '');
      setCadCategoria(cat?.categoria || p?.categoria || '');
      setFotoTemp(cat?.imagem || p?.foto || '');
      setCadQtd(String(p?.quantidade ?? 1));
      setCadLote(p?.lote || '');
      setCadVal(p?.validade || '');
      setCadCusto(p?.preco_custo !== undefined && p?.preco_custo !== null ? String(p.preco_custo) : '');
      setCadPreco(p?.preco_venda !== undefined && p?.preco_venda !== null ? String(p.preco_venda) : '');
      setMsgCad('');
      setModalCadastroVisivel(true);
      return;
    }

    if (!p) return;

    const isInterno = modoCadastroLivreAtivo
      ? p.tipoCadastro === 'interno'
      : p.tipoCadastro === 'interno' || p.exclusivoLoja === true;
    const ehIlimitadoEdit = ehProdutoEstoqueIlimitado(p);
    setModoCadastroItem('estoque');
    setTipoProdutoCadastro(isInterno ? 'interno' : 'padrao');
    setCadEstoqueIlimitado(ehIlimitadoEdit);
    setCodigoEditando({ codigo: cod, validade: val, lote });
    setCadCod(p.codigo || '');
    const nomeAtual = (!p.exclusivoLoja && cat?.nome && cat.nome.trim()) || p.nome || '';
    setCadNome(nomeAtual);
    setCadMarca((!p.exclusivoLoja && cat?.marca) || p.marca || '');
    setCadCategoria((!p.exclusivoLoja && cat?.categoria) || p.categoria || '');
    setCadVariacaoDetalhe(p.variacaoDetalhe || '');
    setMostrarValidadeLoteOpcional(
      Boolean(
        (p.validade && p.validade !== '2099-12-31') ||
          (p.lote && p.lote !== 'PROD_INTERNA')
      )
    );
    setCadQtd(ehIlimitadoEdit ? '1' : String(p.quantidade ?? 1));
    setCadLote(p.lote || '');
    setCadVal(p.validade || '');
    setCadCusto(p.preco_custo !== undefined && p.preco_custo !== null ? String(p.preco_custo) : '');
    setCadPreco(p.preco_venda !== undefined && p.preco_venda !== null ? String(p.preco_venda) : '');
    setFotoTemp(p.foto || cat?.imagem || '');
    setMsgCad('');
    setModalCadastroVisivel(true);
  };

  const excluirProduto = async (cod: string, val: string, lote: string) => {
    if (!verificarPermissaoOuAvisar('estoque', 'excluir_produtos', 'Excluir Produtos')) return;
    const codNorm = String(cod || '').trim();
    const valNorm = String(val || '').trim();
    const loteNorm = String(lote || '').trim();
    const item =
      estoque.find(
        (p) =>
          String(p.codigo || '').trim() === codNorm &&
          String(p.validade || '').trim() === valNorm &&
          String(p.lote || '').trim() === loteNorm
      ) || estoque.find((p) => String(p.codigo || '').trim() === codNorm);
    const nomeItem = item?.nome || cod;
    if (confirm(`Deseja realmente excluir o produto "${nomeItem}" (Cód: ${cod}) do estoque da loja/adega atual?`)) {
      const novoEstoque = estoque.filter(
        (p) =>
          !(
            String(p.codigo || '').trim() === codNorm &&
            String(p.validade || '').trim() === valNorm &&
            String(p.lote || '').trim() === loteNorm
          )
      );
      setEstoque(novoEstoque);
      safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
      await excluirItemEstoqueFirestore(cod, val, lote, supermercadoAtual);
      notificarSincronizacao();
      setModalCadastroVisivel(false);
      setModalVendaVisivel(false);
    }
  };

  const salvarProduto = async () => {
    const codigoDigitado = cadCod.trim();
    const nomeDigitado = cadNome.trim();
    const marcaDigitada = cadMarca.trim();
    const categoriaDigitada = cadCategoria.trim();

    // MODO BANCO MASTER PURO (Catálogo Global Dono/Admin)
    if (perfilAtivo === 'dona_app' && modoCadastroItem === 'master') {
      if (!codigoDigitado || !nomeDigitado) {
        setMsgCad(<span style={{ color: 'var(--erro)' }}>Preencha o Código de Barras e o Nome do Produto!</span>);
        return;
      }

      try {
        setMsgCad(<span style={{ color: 'var(--primario)' }}>⏳ Gravando diretamente no Banco de Dados Firestore...</span>);
        let fotoFinal = fotoTemp;
        if (fotoFinal) {
          fotoFinal = await materializarFotoProdutoParaBanco(fotoFinal, codigoDigitado);
        }

        // Atualiza Catálogo Global
        const codDigitado = codigoDigitado.trim();
        const codOriginal = codigoEditando?.codigo ? codigoEditando.codigo.trim() : null;

        // Se estava editando e alterou o código de barras, remove o item antigo da lista
        let novoCatalogo = catalogoGlobal.filter((c) => {
          const cCod = String(c.codigo || '').trim();
          if (codOriginal && codOriginal !== codDigitado && cCod === codOriginal) {
            return false;
          }
          return true;
        });

        const indexCat = novoCatalogo.findIndex((c) => String(c.codigo || '').trim() === codDigitado);
        const dadosGlobal: ProdutoCatalogo = {
          codigo: codDigitado,
          nome: nomeDigitado,
          marca: marcaDigitada,
          categoria: categoriaDigitada || 'Geral',
          unidade_medida: 'un',
          imagem: fotoFinal,
          descricao: nomeDigitado,
        };

        if (indexCat !== -1) {
          novoCatalogo[indexCat] = dadosGlobal;
        } else {
          novoCatalogo.push(dadosGlobal);
        }
        setCatalogoGlobal(novoCatalogo);
        safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novoCatalogo));
        if (codDigitado && fotoFinal && fotoFinal.length > 10) {
          salvarImagemIndexedDB(codDigitado, fotoFinal).catch(() => {});
        }
        
        // Se o código de barras mudou, exclui o documento do código antigo no Firestore
        if (codOriginal && codOriginal !== codDigitado) {
          excluirProdutoCatalogoFirestore(codOriginal).catch(console.warn);
        }

        // Salva no Firestore produtos_catalogo e catalogo_global (EXCLUSIVAMENTE no Banco Master, sem criar item no estoque da loja!)
        await salvarProdutoCatalogoFirestore(dadosGlobal);

        // Se o código mudou ou o nome mudou, atualiza nos lotes existentes do estoque da loja
        setEstoque((prevEstoque) => {
          const temCorrespondente = prevEstoque.some(
            (p) => String(p.codigo || '').trim() === codDigitado || (codOriginal && String(p.codigo || '').trim() === codOriginal)
          );
          if (!temCorrespondente) return prevEstoque;

          const atualizado = prevEstoque.map((p) => {
            const pCod = String(p.codigo || '').trim();
            if (pCod === codDigitado || (codOriginal && pCod === codOriginal)) {
              return {
                ...p,
                codigo: codDigitado,
                nome: nomeDigitado,
                marca: marcaDigitada || p.marca,
                categoria: categoriaDigitada || p.categoria,
                foto: fotoFinal,
              };
            }
            return p;
          });
          safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(atualizado));
          return atualizado;
        });

        const itensCorrespondentes = estoque.filter((p) => {
          const pCod = String(p.codigo || '').trim();
          return pCod === codDigitado || (codOriginal && pCod === codOriginal);
        });
        if (itensCorrespondentes.length > 0) {
          const promisesSalvar: Promise<any>[] = [];
          itensCorrespondentes.forEach((p) => {
            const pCodOriginal = String(p.codigo || '').trim();
            if (codOriginal && codOriginal !== codDigitado && pCodOriginal === codOriginal && supermercadoAtual) {
              promisesSalvar.push(excluirItemEstoqueFirestore(codOriginal, p.validade, p.lote, supermercadoAtual).catch(() => {}));
            }
            const itemAtualizado: ItemEstoque = {
              ...p,
              codigo: codDigitado,
              codigo_barras: codDigitado,
              nome: nomeDigitado,
              marca: marcaDigitada || p.marca,
              categoria: categoriaDigitada || p.categoria,
              foto: fotoFinal,
            };
            if (supermercadoAtual) {
              promisesSalvar.push(salvarItemEstoqueFirestore(itemAtualizado, supermercadoAtual));
            }
          });
          await Promise.all(promisesSalvar);
        }

        // Reconciliar caches locais de todos os outros supermercados/adegas
        try {
          listaSupermercados.forEach((loja) => {
            if (loja.id !== supermercadoAtual) {
              const salvoOutra = localStorage.getItem(`estoque_${loja.id}`);
              if (salvoOutra) {
                const itensOutra: ItemEstoque[] = JSON.parse(salvoOutra);
                let mudouOutra = false;
                const atualizadosOutra = itensOutra.map((it) => {
                  if (it.codigo?.trim() === codigoDigitado) {
                    mudouOutra = true;
                    return {
                      ...it,
                      nome: nomeDigitado,
                      marca: marcaDigitada || it.marca,
                      categoria: categoriaDigitada || it.categoria,
                      foto: fotoFinal,
                    };
                  }
                  return it;
                });
                if (mudouOutra) {
                  safeLocalStorageSet(`estoque_${loja.id}`, JSON.stringify(atualizadosOutra));
                }
              }
            }
          });
        } catch (e) {}

        setMsgCad(<span style={{ color: 'var(--sucesso)' }}>✅ Produto e foto atualizados com sucesso no Banco de Dados Master e propagados para todas as lojas!</span>);
        notificarSincronizacao();

        setTimeout(() => {
          if (continuarCadastrandoAposSalvar) {
            resetarCamposCadastro(tipoProdutoCadastro);
            setMsgCad(<span style={{ color: 'var(--sucesso)' }}>✅ Salvo! Pronto para cadastrar o próximo produto.</span>);
          } else {
            setCodigoEditando(null);
            setModalCadastroVisivel(false);
          }
        }, 700);
      } catch (err: any) {
        console.error('Erro ao salvar produto master:', err);
        setMsgCad(<span style={{ color: 'var(--erro)' }}>Erro ao salvar: {err?.message || 'Falha inesperada'}</span>);
      }
      return;
    }

    // MODO ESTOQUE DA LOJA / ADEGA / UTILIDADES DO LAR
    const isInterno = tipoProdutoCadastro === 'interno';
    const variacaoLimpa = cadVariacaoDetalhe.trim().slice(0, 160);
    let codigoFinal = codigoDigitado;
    if ((isInterno || modoCadastroLivreAtivo) && !codigoFinal) {
      const prefAuto =
        ehLojaUtilidadesLar || modoCadastroLivreAtivo
          ? inferirPrefixoPorCategoriaLar(categoriaDigitada)
          : 'ESP';
      codigoFinal = gerarCodigoInternoUnicoParaLoja(estoque, prefAuto);
    }

    const qtdDigitada =
      isInterno && cadEstoqueIlimitado
        ? 99999
        : Math.max(0, parseFloat(String(cadQtd).replace(',', '.').replace(/[^0-9.]/g, '')) || 0);
    const loteDigitado = cadLote.trim();
    const valDigitada = cadVal.trim();
    const custoDigitado = typeof cadCusto === 'string' ? (parseFloat(cadCusto.replace(',', '.')) || 0) : Number(cadCusto) || 0;
    const precoDigitado = typeof cadPreco === 'string' ? parseFloat(cadPreco.replace(',', '.')) : Number(cadPreco);

    const qtdInvalida = !cadEstoqueIlimitado && (permitirVendaSemEstoque ? qtdDigitada < 0 : qtdDigitada <= 0);
    if (!codigoFinal || !nomeDigitado || qtdInvalida || isNaN(precoDigitado) || precoDigitado <= 0) {
      setMsgCad(
        <span style={{ color: 'var(--erro)' }}>
          {qtdInvalida
            ? modoCadastroLivreAtivo
              ? 'Preencha Nome, Quantidade e Preço de Venda!'
              : 'Preencha todos os campos obrigatórios (Código, Nome, Quantidade e Preço de Venda)!'
            : modoCadastroLivreAtivo
            ? 'Preencha o Nome e o Preço de Venda do produto!'
            : 'Preencha todos os campos obrigatórios (Código, Nome e Preço de Venda)!'}
        </span>
      );
      return;
    }

    try {
      setMsgCad(<span style={{ color: 'var(--primario)' }}>⏳ Gravando diretamente no Banco de Dados Firestore...</span>);
      
      let fotoFinal = fotoTemp;
      if (fotoFinal) {
        fotoFinal = await materializarFotoProdutoParaBanco(fotoFinal, codigoFinal);
      }

      // 1. Grava no Catálogo Global de Produtos SOMENTE se for EAN comercial padrão (nunca envia códigos curtos ou EAN-13 internos 040...)
      const ehCodigoInternoOuProprio = isInterno || ehCodigoGeradoInternoLoja(codigoFinal);
      const ehCodigoComBarrasValido = Boolean(
        codigoFinal &&
          !ehCodigoInternoOuProprio &&
          !codigoFinal.startsWith('ESP') &&
          !codigoFinal.startsWith('BAL') &&
          !codigoFinal.startsWith('COK') &&
          codigoFinal.length >= 6
      );

      const existeNoEstoqueAntes =
        Boolean(codigoEditando) ||
        (!ehCodigoInternoOuProprio &&
          estoque.some(
            (e) => !isItemSemCodigoBarras(e) && String(e.codigo || '').trim() === codigoFinal
          ));

      const itemOriginalFoto =
        (codigoEditando
          ? estoque.find(
              (e) =>
                String(e.codigo || '').trim() === String(codigoEditando.codigo || '').trim() &&
                String(e.validade || '').trim() === String(codigoEditando.validade || '').trim() &&
                String(e.lote || '').trim() === String(codigoEditando.lote || '').trim()
            )
          : undefined) ||
        estoque.find(
          (e) => !isItemSemCodigoBarras(e) && String(e.codigo || '').trim() === codigoFinal
        );

      const indexCatExistente = ehCodigoComBarrasValido
        ? catalogoGlobal.findIndex((c) => c.codigo === codigoFinal)
        : -1;

      const permFotoSalvamento = podeEditarFotoProdutoNoCadastro({
        perfilAtivo,
        modoCadastroItem: 'estoque',
        tipoProdutoCadastro: isInterno ? 'interno' : 'padrao',
        lojaAtual: lojaAtualObj,
        existeNoCatalogoGlobal: indexCatExistente !== -1,
        existeNoEstoqueLoja: existeNoEstoqueAntes,
        codigoProduto: codigoFinal,
      }).podeEditar;

      let nomeFinal = nomeDigitado;
      let marcaFinal = marcaDigitada;
      let categoriaFinal = categoriaDigitada;

      if (ehCodigoComBarrasValido) {
        const novoCatalogo = [...catalogoGlobal];
        const indexCat = novoCatalogo.findIndex((c) => c.codigo === codigoFinal);

        if (indexCat !== -1) {
          // PRODUTO JÁ EXISTE NO CATÁLOGO MASTER:
          // Preserva o nome oficial, marca e categoria do Catálogo Global
          const catExistente = novoCatalogo[indexCat];
          nomeFinal = catExistente.nome || nomeFinal;
          marcaFinal = catExistente.marca || marcaFinal;
          categoriaFinal = catExistente.categoria || categoriaFinal;
          const fotoCat = String(catExistente.imagem || catExistente.foto || '').trim();

          if (permFotoSalvamento) {
            // A edição de foto na loja fica isolada ao estoque desta loja, sem alterar o Catálogo Global
            fotoFinal = resolverFotoFinalAoSalvarEstoque({
              isInterno,
              podeEditarFoto: true,
              fotoInformada: fotoFinal,
              fotoCatalogo: fotoCat,
              fotoEstoqueOriginal: itemOriginalFoto?.foto,
              ehUrlExternaTerceiro: ehUrlImagemExternaTerceiro,
            });
            if (codigoFinal && fotoFinal && fotoFinal.length > 10) {
              salvarImagemIndexedDB(codigoFinal, fotoFinal).catch(() => {});
            }
          } else {
            let fotoCatSegura = fotoCat;
            if (fotoCat && ehUrlImagemExternaTerceiro(fotoCat)) {
              const fotoMelhorada = await materializarFotoProdutoParaBanco(fotoCat, codigoFinal);
              fotoCatSegura = fotoMelhorada || fotoCat;
              if (fotoCatSegura && !ehUrlImagemExternaTerceiro(fotoCatSegura)) {
                novoCatalogo[indexCat] = {
                  ...catExistente,
                  imagem: fotoCatSegura,
                  foto: fotoCatSegura,
                };
                setCatalogoGlobal(novoCatalogo);
                safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novoCatalogo));
                if (codigoFinal) {
                  salvarImagemIndexedDB(codigoFinal, fotoCatSegura).catch(() => {});
                }
              }
            }
            fotoFinal = resolverFotoFinalAoSalvarEstoque({
              isInterno,
              podeEditarFoto: false,
              fotoInformada: fotoFinal,
              fotoCatalogo: fotoCatSegura,
              fotoEstoqueOriginal: itemOriginalFoto?.foto,
              ehUrlExternaTerceiro: ehUrlImagemExternaTerceiro,
            });
          }
        } else {
          if (!isInterno && !permFotoSalvamento) {
            fotoFinal = resolverFotoFinalAoSalvarEstoque({
              isInterno: false,
              podeEditarFoto: false,
              fotoInformada: fotoFinal,
              fotoEstoqueOriginal: itemOriginalFoto?.foto,
              ehUrlExternaTerceiro: ehUrlImagemExternaTerceiro,
            });
          }
          // Produto totalmente novo que ainda não existia no Catálogo Master: adiciona novo registro
          const dadosGlobal: ProdutoCatalogo = {
            codigo: codigoFinal,
            nome: nomeFinal,
            marca: marcaFinal,
            categoria: categoriaFinal || 'Geral',
            unidade_medida: 'un',
            imagem: fotoFinal,
            descricao: nomeFinal,
          };
          novoCatalogo.push(dadosGlobal);
          setCatalogoGlobal(novoCatalogo);
          safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(novoCatalogo));
          setTotalProdutosCadastrados((prev) => {
            const n = prev + 1;
            safeLocalStorageSet('total_produtos_catalogo_banco', String(n));
            return n;
          });
          if (codigoFinal && fotoFinal && fotoFinal.length > 10) {
            salvarImagemIndexedDB(codigoFinal, fotoFinal).catch(() => {});
          }
          await salvarProdutoCatalogoFirestore(dadosGlobal);
        }
      } else if (!isInterno && !permFotoSalvamento) {
        fotoFinal = resolverFotoFinalAoSalvarEstoque({
          isInterno: false,
          podeEditarFoto: false,
          fotoInformada: fotoFinal,
          fotoEstoqueOriginal: itemOriginalFoto?.foto,
          ehUrlExternaTerceiro: ehUrlImagemExternaTerceiro,
        });
      }

        // 2. Grava no Estoque da Loja Selecionada (atualização otimista imediata sem depender de closure antiga)
        const aplicarAtualizacaoEstoque = (baseEstoque: ItemEstoque[]): ItemEstoque[] => {
          let lista = [...baseEstoque];

          const codOriginalAlvo = codigoEditando?.codigo ? String(codigoEditando.codigo).trim() : null;
          const valOriginalAlvo = codigoEditando?.validade ? String(codigoEditando.validade).trim() : '';
          const loteOriginalAlvo = codigoEditando?.lote ? String(codigoEditando.lote).trim() : '';

          if (codigoEditando && codOriginalAlvo) {
            // Remove com segurança o item que estava sendo editado para impedir duplicação
            lista = lista.filter((p) => {
              const pCod = String(p.codigo || '').trim();
              if (pCod !== codOriginalAlvo) return true; // outro produto, mantém

              const pVal = String(p.validade || '').trim();
              const alvoVal = valOriginalAlvo;
              const pLote = String(p.lote || '').trim();
              const alvoLote = loteOriginalAlvo;

              // Se a validade e o lote batem exatamente, remove o item antigo
              if (pVal === alvoVal && pLote === alvoLote) return false;

              // Se não havia lote/validade especificados no registro de edição, remove pelo código
              if (!valOriginalAlvo && !loteOriginalAlvo) return false;

              return true;
            });
          }

          const idx = lista.findIndex((p) => {
            const pCod = String(p.codigo || '').trim();
            const pVal = String(p.validade || '').trim();
            const pLote = String(p.lote || '').trim();
            return pCod === codigoFinal && pVal === valDigitada && pLote === loteDigitado;
          });

          const itemBasePreservado = (idx !== -1 ? lista[idx] : null) || codigoEditando || null;
          const itemMontado: ItemEstoque = {
            ...(itemBasePreservado || {}),
            codigo_barras: isInterno
              ? undefined
              : /^\d{8,14}$/.test(codigoFinal)
              ? codigoFinal
              : undefined,
            codigo: codigoFinal,
            nome: nomeFinal,
            marca: marcaFinal || (isInterno && !ehLojaNaoAdega ? 'Produção Própria / Adega' : ''),
            categoria:
              categoriaFinal ||
              (ehLojaAgropecuaria
                ? '🐕 Rações & Nutrição Animal'
                : ehLojaUtilidadesLar
                ? '🍽️ Louças, Pratos & Travessas'
                : isInterno
                ? '🍢 Balcão / Adega'
                : 'Geral'),
            variacaoDetalhe: variacaoLimpa,
            quantidade:
              idx !== -1 && !codigoEditando
                ? isInterno && cadEstoqueIlimitado
                  ? 99999
                  : ehProdutoEstoqueIlimitado(lista[idx])
                  ? qtdDigitada
                  : lista[idx].quantidade + qtdDigitada
                : qtdDigitada,
            lote: loteDigitado,
            validade: valDigitada,
            preco_custo: custoDigitado,
            preco_venda: precoDigitado,
            foto: fotoFinal,
            tipoCadastro: isInterno ? 'interno' : 'padrao',
            estoqueIlimitado: isInterno ? cadEstoqueIlimitado : false,
            exclusivoLoja: ehCodigoInternoOuProprio,
          };

          if (idx !== -1) {
            lista[idx] = itemMontado;
          } else {
            lista.push(itemMontado);
          }

          // Propaga nome, marca, categoria, variação e foto para todos os lotes do mesmo código
          return lista.map((p) => {
            if (p.codigo === codigoFinal) {
              return {
                ...p,
                nome: nomeFinal,
                marca: marcaFinal || p.marca,
                categoria: categoriaFinal || p.categoria,
                variacaoDetalhe: variacaoLimpa,
                foto: fotoFinal,
                ...(isInterno ? { estoqueIlimitado: cadEstoqueIlimitado } : {}),
              };
            }
            return p;
          });
        };

        // Se estava editando e alterou chave primária (código, lote ou validade), remove o documento antigo do Firestore antes de salvar o novo
        const alterouChavePrimariaEdicao = Boolean(
          codigoEditando &&
          (String(codigoEditando.codigo || '').trim() !== codigoFinal ||
            String(codigoEditando.validade || '').trim() !== valDigitada ||
            String(codigoEditando.lote || '').trim() !== loteDigitado)
        );

        if (alterouChavePrimariaEdicao && codigoEditando) {
          await excluirItemEstoqueFirestore(
            codigoEditando.codigo,
            codigoEditando.validade,
            codigoEditando.lote,
            supermercadoAtual
          ).catch(console.warn);
        }

        const indexExistenteClosure = estoque.findIndex(
          (p) => p.codigo === codigoFinal && p.validade === valDigitada && p.lote === loteDigitado
        );

        const itemBaseClosure = indexExistenteClosure !== -1 ? estoque[indexExistenteClosure] : null;
        const dadosItemEstoque: ItemEstoque = {
          ...(itemBaseClosure || {}),
          lojaId: itemBaseClosure?.lojaId || supermercadoAtual,
          codigo_barras: isInterno
            ? undefined
            : /^\d{8,14}$/.test(codigoFinal)
            ? codigoFinal
            : undefined,
          codigo: codigoFinal,
          nome: nomeFinal,
          marca: marcaFinal || (isInterno && !ehLojaNaoAdega ? 'Produção Própria / Adega' : ''),
          categoria:
            categoriaFinal ||
            (ehLojaAgropecuaria
              ? '🐕 Rações & Nutrição Animal'
              : ehLojaUtilidadesLar
              ? '🍽️ Louças, Pratos & Travessas'
              : isInterno
              ? '🍢 Balcão / Adega'
              : 'Geral'),
          variacaoDetalhe: variacaoLimpa,
          quantidade:
            indexExistenteClosure !== -1 && !codigoEditando
              ? isInterno && cadEstoqueIlimitado
                ? 99999
                : ehProdutoEstoqueIlimitado(estoque[indexExistenteClosure])
                ? qtdDigitada
                : estoque[indexExistenteClosure].quantidade + qtdDigitada
              : qtdDigitada,
          lote: loteDigitado,
          validade: valDigitada,
          preco_custo: custoDigitado,
          preco_venda: precoDigitado,
          foto: fotoFinal,
          tipoCadastro: isInterno ? 'interno' : 'padrao',
          estoqueIlimitado: isInterno ? cadEstoqueIlimitado : false,
          exclusivoLoja: ehCodigoInternoOuProprio,
        };

        // Atualiza imediatamente o React State usando functional updater (garante que nenhum snapshot intermediário apague o item)
        setEstoque((prevEstoque) => {
          const atualizado = aplicarAtualizacaoEstoque(prevEstoque);
          safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(atualizado));
          return atualizado;
        });

        // Garante que filtros de busca ou abas não escondam o produto recém-cadastrado na tela
        if (busca && busca.trim() !== '') {
          const termo = busca.toLowerCase().trim();
          if (!nomeFinal.toLowerCase().includes(termo) && !codigoFinal.toLowerCase().includes(termo)) {
            setBusca('');
          }
        }
        if (filtroTipoProduto !== 'todos') {
          const tipoSalvo = isInterno ? 'interno' : 'padrao';
          if (filtroTipoProduto !== tipoSalvo) {
            setFiltroTipoProduto('todos');
          }
        }

        // Propaga para outros lotes do mesmo código no Firestore se existirem (pulando o lote antigo que acabou de ser substituído)
        estoque.forEach((p) => {
          const ehLoteAntigoEditado = Boolean(
            codigoEditando &&
            String(p.codigo || '').trim() === String(codigoEditando.codigo || '').trim() &&
            String(p.validade || '').trim() === String(codigoEditando.validade || '').trim() &&
            String(p.lote || '').trim() === String(codigoEditando.lote || '').trim()
          );
          if (ehLoteAntigoEditado) return;

          if (p.codigo === codigoFinal && (p.validade !== valDigitada || p.lote !== loteDigitado)) {
            salvarItemEstoqueFirestore(
              {
                ...p,
                nome: nomeFinal,
                marca: marcaFinal || p.marca,
                categoria: categoriaFinal || p.categoria,
                variacaoDetalhe: variacaoLimpa,
                foto: fotoFinal,
                ...(isInterno ? { estoqueIlimitado: cadEstoqueIlimitado } : {}),
              },
              supermercadoAtual
            ).catch(console.warn);
          }
        });

        await salvarItemEstoqueFirestore(dadosItemEstoque, supermercadoAtual);
        // Edições feitas no estoque da loja permanecem estritamente isoladas à loja atual (multi-tenant).

      setMsgCad(
        <span style={{ color: 'var(--sucesso)' }}>
          ✅ {isInterno
            ? `${ehLojaUtilidadesLar ? '🏠 Produto' : '🍢 Produto Interno'} salvo com sucesso e atualizado na Área de Vendas!`
            : (codigoEditando ? 'Produto, foto e nome atualizados com sucesso no Banco de Dados Firestore!' : `Produto (${codigoFinal}) salvo com sucesso no estoque de ${nomeSupermercadoAtivo}!`)}
        </span>
      );
      notificarSincronizacao();

      setTimeout(() => {
        if (continuarCadastrandoAposSalvar) {
          resetarCamposCadastro(tipoProdutoCadastro);
          setMsgCad(null);
          setTimeout(
            () =>
              document
                .getElementById(modoCadastroLivreAtivo ? 'cad-nome' : 'cad-cod')
                ?.focus(),
            100
          );
        } else {
          setCodigoEditando(null);
          setModalCadastroVisivel(false);
        }
      }, 700);
    } catch (err: any) {
      console.error('Erro ao salvar produto no estoque:', err);
      setMsgCad(<span style={{ color: 'var(--erro)' }}>Erro ao salvar: {err?.message || 'Falha inesperada'}</span>);
    }
  };

  // Stock Sale / Low Stock / Expiration Markdown
  const abrirVenda = (cod: string, val: string, lote: string) => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      alert(
        '⚠️ O Caixa está FECHADO!\n\nPara realizar vendas e baixar itens do estoque, é obrigatório abrir o turno do caixa primeiro (informando o troco inicial).'
      );
      setModalCaixaVisivel(true);
      return;
    }

    let item = estoque.find((p) => p.codigo === cod && p.validade === val && p.lote === lote);
    if (!item) {
      // If specific batch not found, prioritize an unexpired batch with positive stock
      item = estoque.find((p) => {
        if (!p.validade) return p.codigo === cod && p.quantidade > 0;
        const dt = new Date(p.validade + 'T00:00:00');
        return p.codigo === cod && dt.getTime() > hoje.getTime() && p.quantidade > 0;
      }) || estoque.find((p) => p.codigo === cod && p.quantidade > 0) || estoque.find((p) => p.codigo === cod);
    }
    if (!item) return;

    setProdAtual({
      ...item,
      nome: obterNomeProduto(item.codigo, item.nome),
      foto: obterFotoProduto(item.codigo, item.foto),
      preco_venda: obterPrecoVendaEfetivo(item).precoFinal,
    });
    setQtdBaixa(1);
    setMsgVenda('');
    setModalNotificacoesVisivel(false);
    setModalVendaVisivel(true);
  };

  // Dedicated Handler for Loss Write-off (Dar Baixa por Perda / Vencimento) from Notifications
  const handleDarBaixaPerda = (
    codigo: string,
    validade: string,
    lote: string,
    qtdPerda: number,
    motivoPerda: string = 'Produto Vencido'
  ) => {
    if (!verificarPermissaoOuAvisar('estoque', 'baixa_estoque', 'Dar Baixa por Perda')) return;
    const idxItem = estoque.findIndex((p) => p.codigo === codigo && p.validade === validade && p.lote === lote);
    if (idxItem === -1) return;
    const item = estoque[idxItem];

    const qtdReal =
      item.quantidade <= 0 && permitirVendaSemEstoque
        ? Math.max(1, qtdPerda)
        : Math.min(Math.max(1, qtdPerda), item.quantidade);

    const { novoEstoque, acao, itemAfetado } = calcularBaixaLoteEstoque(
      estoque,
      idxItem,
      qtdReal,
      permitirVendaSemEstoque
    );

    if (acao === 'excluir') {
      excluirItemEstoqueFirestore(codigo, validade, lote, supermercadoAtual).catch((err) => {
        console.warn('Aviso ao excluir item do Firestore:', err);
      });
    } else if (acao === 'atualizar' && itemAfetado) {
      salvarItemEstoqueFirestore(itemAfetado, supermercadoAtual).catch((err) => {
        console.warn('Aviso ao sincronizar perda no Firestore:', err);
      });
    }

    setEstoque(novoEstoque);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));

    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    registrarLogAuditoria(
      'Baixa por Perda / Vencimento',
      `Produto: ${item.nome} (${item.codigo}) | Qtd Baixada: ${qtdReal} un | Val: ${item.validade} | Lote: ${item.lote || 'N/D'} | Motivo: ${motivoPerda} | Operador: ${nomeOperador}`
    );
    notificarSincronizacao();
  };

  // Handler para Entrada de Estoque por Nota Fiscal Eletrônica (XML / NF-e)
  const handleConfirmarEntradaNotaFiscal = async (
    itensEntrada: {
      codigo: string;
      codigo_barras?: string;
      nome: string;
      quantidadeEntrada: number;
      precoCusto: number;
      precoVenda: number;
      ncm?: string;
      uCom?: string;
      lote?: string;
      validade?: string;
      marca?: string;
      categoria?: string;
      foto?: string;
      origemEnriquecimento?: 'catalogo_local' | 'catalogo_banco' | 'api';
      produtoExistente?: ItemEstoque;
    }[],
    dadosNF: {
      numeroNF: string;
      fornecedorNome: string;
      chaveAcesso: string;
      dataEmissao: string;
      valorTotal: number;
    }
  ) => {
    if (!supermercadoAtual) return false;

    const chaveLimpa = String(dadosNF.chaveAcesso || '').trim();
    if (chaveLimpa) {
      try {
        const salvoHist = localStorage.getItem(`historico_nfe_${supermercadoAtual}`);
        const hist = salvoHist ? JSON.parse(salvoHist) : [];
        if (
          Array.isArray(hist) &&
          hist.some((h: any) => String(h?.chaveAcesso || '').trim() === chaveLimpa)
        ) {
          alert('Esta Nota Fiscal já foi importada anteriormente para esta loja.');
          return false;
        }
      } catch {}
    }

    let estoqueAtualizado = [...estoque];
    const hojeIso = obterDataLocalISO();
    const lotePadraoNF = `NF-${dadosNF.numeroNF || 'ENTRADA'}`;

    const codigosExistentesCat = new Set<string>();
    catalogoGlobal.forEach((c) => {
      const cod = String(c?.codigo || '').trim();
      if (!cod) return;
      codigosExistentesCat.add(cod);
      const semZero = cod.replace(/^0+/, '');
      if (semZero) codigosExistentesCat.add(semZero);
    });
    const novosNoCatalogoLocal: ProdutoCatalogo[] = [];

    for (const item of itensEntrada) {
      const codItem = String(item.codigo || '').trim();
      const eanItem = String(item.codigo_barras || '').trim();
      const codExistente = String(item.produtoExistente?.codigo || '').trim();
      const loteEntrada = item.lote || lotePadraoNF;
      const validadeEntrada = item.validade || '';

      // Propaga atualização de custo/venda/NCM para os lotes válidos do produto existente (sem misturar estoque novo em lote vencido)
      const indicesMesmoProduto: number[] = [];
      let idxMesmoLote = -1;
      estoqueAtualizado.forEach((e, i) => {
        const bate =
          (codExistente !== '' && String(e.codigo || '').trim() === codExistente) ||
          (eanItem !== '' && String(e.codigo_barras || '').trim() === eanItem) ||
          (!eanItem && codItem.length >= 4 && String(e.codigo || '').trim() === codItem);
        if (bate) {
          indicesMesmoProduto.push(i);
          if (
            String(e.lote || '').trim() === loteEntrada &&
            (!e.validade || e.validade === validadeEntrada) &&
            (!e.validade || e.validade >= hojeIso)
          ) {
            idxMesmoLote = i;
          }
        }
      });

      const baseExistente = indicesMesmoProduto.length > 0 ? estoqueAtualizado[indicesMesmoProduto[0]] : null;
      const eanCatalogo = (eanItem || (/^\d{8,14}$/.test(codItem) ? codItem : '')).replace(/\D/g, '');
      const precisaMaterializarFotoNota = Boolean(
        item.foto &&
        (ehUrlImagemExternaTerceiro(item.foto) ||
          (item.foto.startsWith('data:') && item.foto.length > 500)) &&
        (!baseExistente?.foto || ehUrlImagemExternaTerceiro(baseExistente.foto))
      );
      const fotoItemMaterializada = item.foto
        ? precisaMaterializarFotoNota
          ? await materializarFotoProdutoParaBanco(item.foto, eanCatalogo || codItem)
          : item.foto
        : '';

      for (const idxProd of indicesMesmoProduto) {
        const ant = estoqueAtualizado[idxProd];
        const fotoAtualizadaExistente =
          (!ant.foto || ehUrlImagemExternaTerceiro(ant.foto)) &&
          fotoItemMaterializada &&
          !ehUrlImagemExternaTerceiro(fotoItemMaterializada)
            ? fotoItemMaterializada
            : ant.foto;
        estoqueAtualizado[idxProd] = {
          ...ant,
          foto: fotoAtualizadaExistente,
          preco_custo: item.precoCusto > 0 ? item.precoCusto : ant.preco_custo,
          preco_venda: item.precoVenda > 0 ? item.precoVenda : ant.preco_venda,
          ncm: item.ncm || ant.ncm,
          unidade_medida: item.uCom || ant.unidade_medida,
        };
        if (idxProd !== idxMesmoLote) {
          try {
            await salvarItemEstoqueFirestore(estoqueAtualizado[idxProd], supermercadoAtual);
          } catch {}
        }
      }

      if (idxMesmoLote >= 0) {
        const antigo = estoqueAtualizado[idxMesmoLote];
        estoqueAtualizado[idxMesmoLote] = {
          ...antigo,
          foto:
            (!antigo.foto || ehUrlImagemExternaTerceiro(antigo.foto)) &&
            fotoItemMaterializada &&
            !ehUrlImagemExternaTerceiro(fotoItemMaterializada)
              ? fotoItemMaterializada
              : antigo.foto,
          quantidade: Number(((antigo.quantidade || 0) + item.quantidadeEntrada).toFixed(3)),
        };
        try {
          await salvarItemEstoqueFirestore(estoqueAtualizado[idxMesmoLote], supermercadoAtual);
        } catch {}
      } else {
        const fotoLoteNovo =
          baseExistente?.foto && !ehUrlImagemExternaTerceiro(baseExistente.foto)
            ? baseExistente.foto
            : fotoItemMaterializada || baseExistente?.foto || undefined;
        const novoLote: ItemEstoque = {
          lojaId: supermercadoAtual,
          codigo: baseExistente?.codigo || item.codigo,
          codigo_barras: baseExistente?.codigo_barras || item.codigo_barras || (codItem.length >= 8 ? codItem : undefined),
          nome: baseExistente?.nome || item.nome,
          marca: baseExistente?.marca || item.marca || undefined,
          foto: fotoLoteNovo,
          quantidade: item.quantidadeEntrada,
          preco_custo: item.precoCusto,
          preco_venda: item.precoVenda > 0 ? item.precoVenda : baseExistente?.preco_venda || 0,
          validade: validadeEntrada,
          lote: loteEntrada,
          categoria: baseExistente?.categoria || item.categoria || 'Geral',
          tipoCadastro: baseExistente?.tipoCadastro || 'padrao',
          ncm: item.ncm || baseExistente?.ncm || undefined,
          unidade_medida: item.uCom || baseExistente?.unidade_medida || 'UN',
        };
        estoqueAtualizado.push(novoLote);
        try {
          await salvarItemEstoqueFirestore(novoLote, supermercadoAtual);
        } catch {}
      }

      const eanCatalogoSemZero = eanCatalogo.replace(/^0+/, '');
      if (
        !baseExistente &&
        /^\d{8,14}$/.test(eanCatalogo) &&
        !/^0+$/.test(eanCatalogo) &&
        !codigosExistentesCat.has(eanCatalogo) &&
        (!eanCatalogoSemZero || !codigosExistentesCat.has(eanCatalogoSemZero))
      ) {
        codigosExistentesCat.add(eanCatalogo);
        if (eanCatalogoSemZero) codigosExistentesCat.add(eanCatalogoSemZero);

        const dadosGlobal: ProdutoCatalogo = {
          codigo: eanCatalogo,
          nome: item.nome,
          marca: item.marca || undefined,
          categoria: item.categoria || 'Geral',
          unidade_medida: item.uCom || 'UN',
          imagem: fotoItemMaterializada || undefined,
          foto: fotoItemMaterializada || undefined,
          ncm: item.ncm || undefined,
          descricao: item.nome,
          origem: item.origemEnriquecimento || 'nfe',
        };
        novosNoCatalogoLocal.push(dadosGlobal);

        if (fotoItemMaterializada && fotoItemMaterializada.length > 10) {
          salvarImagemIndexedDB(eanCatalogo, fotoItemMaterializada).catch(() => {});
        }
        if (item.origemEnriquecimento !== 'catalogo_banco') {
          salvarProdutoCatalogoFirestore(dadosGlobal, false).catch(() => {});
        }
      }
    }

    setEstoque(estoqueAtualizado);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(estoqueAtualizado));

    if (novosNoCatalogoLocal.length > 0) {
      setCatalogoGlobal((prev) => {
        const atualizadoCat = [...prev, ...novosNoCatalogoLocal];
        safeLocalStorageSet('catalogoGlobalFirebase', JSON.stringify(atualizadoCat));
        return atualizadoCat;
      });
      setTotalProdutosCadastrados((prev) => {
        const totalNovo = prev + novosNoCatalogoLocal.length;
        safeLocalStorageSet('total_produtos_catalogo_banco', String(totalNovo));
        return totalNovo;
      });
    }

    // Salva histórico de notas fiscais importadas
    try {
      const chaveHist = `historico_nfe_${supermercadoAtual}`;
      const salvo = localStorage.getItem(chaveHist);
      const hist = salvo ? JSON.parse(salvo) : [];
      hist.unshift({
        ...dadosNF,
        timestamp: Date.now(),
        quantidadeItens: itensEntrada.length,
      });
      safeLocalStorageSet(chaveHist, JSON.stringify(hist.slice(0, 50)));
    } catch (e) {}

    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    registrarLogAuditoria(
      'Entrada de Nota Fiscal (XML)',
      `NF: #${dadosNF.numeroNF} | Fornecedor: ${dadosNF.fornecedorNome} | Total Itens: ${itensEntrada.length} | Operador: ${nomeOperador}`
    );
    notificarSincronizacao();
    return true;
  };

  // Handlers para Gestão de Clientes Devedores (Fiado)
  const handleSalvarClienteDevedor = (cliente: ClienteDevedor) => {
    let novosClientes = [...clientesDevedores];
    const index = novosClientes.findIndex((c) => c.id === cliente.id);
    if (index !== -1) {
      novosClientes[index] = cliente;
    } else {
      novosClientes.unshift(cliente);
    }
    setClientesDevedores(novosClientes);
    safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
    salvarClienteDevedorFirestore(cliente);
    notificarSincronizacao();
  };

  const handleExcluirClienteDevedor = (clienteId: string) => {
    const novosClientes = clientesDevedores.filter((c) => c.id !== clienteId);
    setClientesDevedores(novosClientes);
    safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
    excluirClienteDevedorFirestore(clienteId);
    notificarSincronizacao();
  };

  const handleRegistrarPagamentoFiado = (
    clienteId: string,
    valorPagamento: number,
    formaPagamento: 'dinheiro' | 'pix' | 'cartao_credito' | 'cartao_debito',
    observacao?: string
  ) => {
    const cliente = clientesDevedores.find((c) => c.id === clienteId);
    if (!cliente) return;

    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    const saldoAnterior = Number(cliente.saldoDevedorTotal || 0);
    const novoSaldo = Number(Math.max(0, saldoAnterior - valorPagamento).toFixed(2));

    // Abater valor do pagamento nas compras pendentes (da mais antiga para a mais recente)
    let valorRestanteParaAbater = Number(valorPagamento.toFixed(2));
    const comprasOrdenadas = [...(cliente.compras || [])].sort((a, b) => a.timestamp - b.timestamp);

    const comprasAtualizadas = comprasOrdenadas.map((compra) => {
      if (compra.status === 'quitada' || valorRestanteParaAbater <= 0) {
        return compra;
      }

      const pendenteNaCompra = Number(compra.saldoRestante || 0);
      if (valorRestanteParaAbater >= pendenteNaCompra - 0.001) {
        valorRestanteParaAbater = Number(Math.max(0, valorRestanteParaAbater - pendenteNaCompra).toFixed(2));
        return {
          ...compra,
          valorPago: Number(compra.valorTotal || 0),
          saldoRestante: 0,
          status: 'quitada' as const,
        };
      } else {
        const novoValorPago = Number((Number(compra.valorPago || 0) + valorRestanteParaAbater).toFixed(2));
        const novoSaldoRestante = Number(Math.max(0, Number(compra.valorTotal || 0) - novoValorPago).toFixed(2));
        valorRestanteParaAbater = 0;
        return {
          ...compra,
          valorPago: novoValorPago,
          saldoRestante: novoSaldoRestante,
          status: 'parcial' as const,
        };
      }
    });

    const novoPagamentoRecord: PagamentoFiado = {
      id: 'pag_' + Date.now(),
      data: new Date().toLocaleDateString('pt-BR'),
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now(),
      valorPago: valorPagamento,
      formaPagamento,
      saldoAnterior,
      saldoRestante: novoSaldo,
      operadorNome: nomeOperador,
      observacao,
    };

    const clienteAtualizado: ClienteDevedor = {
      ...cliente,
      saldoDevedorTotal: novoSaldo,
      compras: comprasAtualizadas,
      pagamentos: [novoPagamentoRecord, ...(cliente.pagamentos || [])],
    };

    handleSalvarClienteDevedor(clienteAtualizado);

    // Se o pagamento foi em dinheiro físico e há caixa aberto, registra a entrada na gaveta
    if (sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto' && formaPagamento === 'dinheiro') {
      const novaMov: MovimentacaoCaixa = {
        id: `mov_fiado_${Date.now()}`,
        lojaId: supermercadoAtual,
        sessaoId: sessaoCaixaAtiva.id,
        tipo: 'suprimento',
        valor: valorPagamento,
        descricao: `Recebimento Fiado: ${cliente.nome} (Dinheiro)`,
        operadorId: operadorAtivoId || 'admin',
        operadorNome: nomeOperador,
        dataHora: new Date().toISOString(),
      };
      const novasMovs = [...movimentacoesCaixa, novaMov];
      setMovimentacoesCaixa(novasMovs);
      safeLocalStorageSet(`movimentacoes_caixa_${supermercadoAtual}`, JSON.stringify(novasMovs));
    }

    registrarLogAuditoria(
      'Pagamento Fiado Recebido',
      `Cliente: ${cliente.nome} | Valor Recebido: R$ ${valorPagamento.toFixed(2)} (${formaPagamento.toUpperCase()}) | Novo Saldo Devedor: R$ ${novoSaldo.toFixed(2)} | Recebido por: ${nomeOperador}`
    );
  };

  const handleLancarCompraFiado = (clienteId: string, novaCompra: CompraFiado) => {
    const cliente = clientesDevedores.find((c) => c.id === clienteId);
    if (!cliente) return;

    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    // 1. Atualizar e abater itens do estoque
    let novoEstoque = [...estoque];
    const itensVendaParaRegistrar: VendaItem[] = [];

    if (novaCompra.itens && novaCompra.itens.length > 0) {
      for (const item of novaCompra.itens) {
        const lotesCandidatos = novoEstoque
          .map((e, index) => ({ item: e, index }))
          .filter(
            ({ item: e }) =>
              e.codigo === item.codigo || (e.codigo_barras && e.codigo_barras === item.codigo)
          )
          .sort((a, b) => String(a.item.validade || '9999-12-31').localeCompare(String(b.item.validade || '9999-12-31')));

        const precoUnit = item.preco_unitario || 0;
        const subtotal = item.subtotal || precoUnit * (item.quantidade || 1);

        if (lotesCandidatos.length > 0) {
          const primeiroLote = lotesCandidatos[0].item;
          itensVendaParaRegistrar.push({
            codigo: primeiroLote.codigo,
            nome: primeiroLote.nome || item.nome,
            quantidade: item.quantidade,
            preco_unitario: precoUnit,
            preco_custo: primeiroLote.preco_custo,
            subtotal: subtotal,
            lote: primeiroLote.lote,
            validade: primeiroLote.validade,
            foto: primeiroLote.foto,
          });

          const {
            novoEstoque: estoqueAposFiado,
            itensAtualizar,
            itensExcluir,
          } = aplicarBaixaFefoProduto(
            novoEstoque,
            { codigo: item.codigo, codigoBarrasFallback: true },
            Number(item.quantidade || 0),
            permitirVendaSemEstoque
          );
          novoEstoque = estoqueAposFiado;
          itensExcluir.forEach((itemRemovido) => {
            excluirItemEstoqueFirestore(
              itemRemovido.codigo,
              itemRemovido.validade,
              itemRemovido.lote,
              supermercadoAtual
            ).catch((err) => console.warn('Aviso ao excluir item no Firestore:', err));
          });
          itensAtualizar.forEach((itemAtualizado) => {
            salvarItemEstoqueFirestore(itemAtualizado, supermercadoAtual).catch((err) =>
              console.warn('Aviso ao atualizar estoque no Firestore:', err)
            );
          });
        } else {
          itensVendaParaRegistrar.push({
            codigo: item.codigo || 'MANUAL',
            nome: item.nome,
            quantidade: item.quantidade,
            preco_unitario: precoUnit,
            subtotal: subtotal,
          });
        }
      }

      setEstoque(novoEstoque);
      safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
    }

    // 2. Registrar Venda com forma fiado
    const novaVenda: Venda = {
      id: novaCompra.vendaId || `ven_fiado_${Date.now()}`,
      lojaId: supermercadoAtual,
      data: novaCompra.data || obterDataLocalISO(),
      hora: novaCompra.hora || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: novaCompra.timestamp || Date.now(),
      operadorId: operadorAtivoId || 'admin',
      operadorNome: nomeOperador,
      itens:
        itensVendaParaRegistrar.length > 0
          ? itensVendaParaRegistrar
          : [
              {
                codigo: 'MANUAL',
                nome: 'Compra Fiado Caderneta',
                quantidade: 1,
                preco_unitario: novaCompra.valorTotal,
                subtotal: novaCompra.valorTotal,
              },
            ],
      valorTotal: novaCompra.valorTotal,
      formaPagamento: 'fiado',
      status: 'concluida',
      clienteFiadoId: cliente.id,
      clienteFiadoNome: cliente.nome,
    };

    const novasVendas = [novaVenda, ...vendas];
    setVendas(novasVendas);
    safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(novasVendas));
    if (navigator.onLine) {
      salvarVendaFirestore(novaVenda).catch((e) => {
        console.warn('Erro ao salvar venda fiado, enfileirando offline:', e);
        adicionarVendaFilaOffline(novaVenda);
        setVendasPendentesCount(obterVendasPendentesOffline().length);
      });
    } else {
      adicionarVendaFilaOffline(novaVenda);
      setVendasPendentesCount(obterVendasPendentesOffline().length);
    }

    // 3. Atualizar cliente com a nova compra e novo saldo
    const novoSaldo = Number(((cliente.saldoDevedorTotal || 0) + novaCompra.valorTotal).toFixed(2));
    const comprasAtualizadas = [novaCompra, ...(cliente.compras || [])];

    const clienteAtualizado: ClienteDevedor = {
      ...cliente,
      saldoDevedorTotal: novoSaldo,
      compras: comprasAtualizadas,
    };

    handleSalvarClienteDevedor(clienteAtualizado);

    registrarLogAuditoria(
      'Compra Fiado Caderneta',
      `Cliente: ${cliente.nome} | Valor: R$ ${novaCompra.valorTotal.toFixed(2)} | Itens: ${novaCompra.itens?.length || 0} | Operador: ${nomeOperador}`
    );
  };

  const confirmarBaixa = () => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      setMsgVenda(
        <span style={{ color: 'var(--erro)', fontWeight: 700 }}>
          ⚠️ Caixa fechado! Abra o turno de caixa antes de concluir vendas.
        </span>
      );
      setModalCaixaVisivel(true);
      return;
    }

    const qtdNumerica =
      typeof qtdBaixa === 'number'
        ? qtdBaixa
        : parseFloat(String(qtdBaixa).replace(',', '.')) || 0;

    if (!prodAtual || isNaN(qtdNumerica) || qtdNumerica <= 0) {
      setMsgVenda(<span style={{ color: 'var(--erro)' }}>Digite uma quantidade válida!</span>);
      return;
    }

    const idxItemAlvo = estoque.findIndex(
      (p) => p.codigo === prodAtual.codigo && p.validade === prodAtual.validade && p.lote === prodAtual.lote
    );
    const itemEmEstoque = idxItemAlvo >= 0 ? estoque[idxItemAlvo] : undefined;

    const isItemIlimitado = ehProdutoEstoqueIlimitado(itemEmEstoque);
    if (
      !itemEmEstoque ||
      (!isItemIlimitado && !permitirVendaSemEstoque && qtdNumerica > itemEmEstoque.quantidade)
    ) {
      setMsgVenda(<span style={{ color: 'var(--erro)' }}>Estoque insuficiente!</span>);
      return;
    }

    // Se a forma de pagamento for FIADO, validar seleção e limite do cliente
    let clienteFiadoEncontrado: ClienteDevedor | undefined = undefined;
    if (formaPagamento === 'fiado') {
      if (!clienteFiadoSelecionadoId) {
        setMsgVenda(<span style={{ color: 'var(--erro)' }}>Selecione um cliente fiado cadastrado para continuar!</span>);
        return;
      }
      clienteFiadoEncontrado = clientesDevedores.find((c) => c.id === clienteFiadoSelecionadoId);
      if (!clienteFiadoEncontrado) {
        setMsgVenda(<span style={{ color: 'var(--erro)' }}>Cliente selecionado não foi encontrado.</span>);
        return;
      }

      const valorTotalCompra = Number(prodAtual.preco_venda || 0) * qtdNumerica;
      if (
        clienteFiadoEncontrado.limiteFiado &&
        clienteFiadoEncontrado.limiteFiado > 0 &&
        Number(clienteFiadoEncontrado.saldoDevedorTotal || 0) + valorTotalCompra > clienteFiadoEncontrado.limiteFiado
      ) {
        const confirmarExcesso = window.confirm(
          `⚠️ ATENÇÃO: O valor desta compra (R$ ${Number(valorTotalCompra || 0).toFixed(2)}) ultrapassa o limite de fiado do cliente ${clienteFiadoEncontrado.nome} (R$ ${Number(clienteFiadoEncontrado.limiteFiado || 0).toFixed(2)}).\n\nSaldo devedor atual: R$ ${Number(clienteFiadoEncontrado.saldoDevedorTotal || 0).toFixed(2)}\n\nDeseja autorizar a compra em fiado mesmo assim?`
        );
        if (!confirmarExcesso) return;
      }
    }

    const {
      novoEstoque,
      acao,
      itemAfetado,
    } = calcularBaixaLoteEstoque(estoque, idxItemAlvo, qtdNumerica, permitirVendaSemEstoque);

    if (acao === 'excluir' && itemAfetado) {
      excluirItemEstoqueFirestore(
        itemAfetado.codigo,
        itemAfetado.validade,
        itemAfetado.lote,
        supermercadoAtual
      ).catch((err) => {
        console.warn('Aviso ao excluir item do Firestore:', err);
      });
    } else if (acao === 'atualizar' && itemAfetado) {
      salvarItemEstoqueFirestore(itemAfetado, supermercadoAtual).catch((err) => {
        console.warn('Aviso ao atualizar item no Firestore:', err);
      });
    }

    // Determine cashier / seller name
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    // Create Sale Object
    const novaVenda: Venda = {
      id: 'ven_' + Date.now(),
      lojaId: supermercadoAtual,
      data: obterDataLocalISO(),
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now(),
      operadorId: operadorAtivoId || 'admin',
      operadorNome: nomeOperador,
      itens: [
        {
          codigo: prodAtual.codigo,
          nome: prodAtual.nome,
          quantidade: qtdNumerica,
          preco_unitario: prodAtual.preco_venda,
          preco_custo: prodAtual.preco_custo,
          subtotal: prodAtual.preco_venda * qtdNumerica,
          lote: prodAtual.lote,
          validade: prodAtual.validade,
          foto: prodAtual.foto,
          tipoCadastro: prodAtual.tipoCadastro,
          estoqueIlimitado: prodAtual.estoqueIlimitado,
        },
      ],
      valorTotal: prodAtual.preco_venda * qtdNumerica,
      formaPagamento: formaPagamento,
      status: 'concluida',
    };

    // Vincular cliente fiado e atualizar registro do devedor
    if (formaPagamento === 'fiado' && clienteFiadoEncontrado) {
      novaVenda.clienteFiadoId = clienteFiadoEncontrado.id;
      novaVenda.clienteFiadoNome = clienteFiadoEncontrado.nome;

      const valorTotalCompra = prodAtual.preco_venda * qtdNumerica;
      const novaCompraFiado: CompraFiado = {
        id: 'comp_' + Date.now(),
        vendaId: novaVenda.id,
        data: novaVenda.data,
        hora: novaVenda.hora,
        timestamp: novaVenda.timestamp,
        valorTotal: valorTotalCompra,
        valorPago: 0,
        saldoRestante: valorTotalCompra,
        itens: novaVenda.itens,
        operadorNome: nomeOperador,
        status: 'pendente',
      };

      const clienteAtualizado: ClienteDevedor = {
        ...clienteFiadoEncontrado,
        saldoDevedorTotal: Number(
          (Number(clienteFiadoEncontrado.saldoDevedorTotal || 0) + Number(valorTotalCompra || 0)).toFixed(2)
        ),
        compras: [novaCompraFiado, ...(clienteFiadoEncontrado.compras || [])],
      };

      const novosClientes = clientesDevedores.map((c) => (c.id === clienteAtualizado.id ? clienteAtualizado : c));
      setClientesDevedores(novosClientes);
      safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
      salvarClienteDevedorFirestore(clienteAtualizado);
      setFormaPagamento('pix');
      setClienteFiadoSelecionadoId('');
    }

    const novasVendas = [novaVenda, ...vendas];
    setVendas(novasVendas);
    safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(novasVendas));

    // Offline Queueing & Firestore Sync
    if (!navigator.onLine) {
      adicionarVendaFilaOffline(novaVenda);
      setVendasPendentesCount(obterVendasPendentesOffline().length);
    } else {
      salvarVendaFirestore(novaVenda).catch(() => {
        adicionarVendaFilaOffline(novaVenda);
        setVendasPendentesCount(obterVendasPendentesOffline().length);
      });
    }

    registrarLogAuditoria(
      'Venda Concluída',
      `Venda ${novaVenda.id} de R$ ${novaVenda.valorTotal.toFixed(2)} (${novaVenda.formaPagamento.toUpperCase()}) por ${nomeOperador}`
    );

    setEstoque(novoEstoque);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
    tocarSomSucessoVenda();
    setMsgVenda(
      <span style={{ color: 'var(--sucesso)' }}>
        ✅ Venda realizada com sucesso!
      </span>
    );
    notificarSincronizacao();

    setTimeout(() => {
      setModalVendaVisivel(false);
      setVendaCupomVer(novaVenda);
    }, 700);
  };

  // ==========================================
  // SHOPPING CART FUNCTIONS (CARRINHO DE COMPRAS)
  // ==========================================

  const salvarCarrinho = (novoCarrinho: ItemCarrinho[]) => {
    setCarrinho(novoCarrinho);
    safeLocalStorageSet(`carrinho_vendas_${supermercadoAtual}`, JSON.stringify(novoCarrinho));
  };

  const adicionarAoCarrinho = (item: ItemEstoque, quantidade: number = 1) => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      alert(
        '⚠️ O Caixa está FECHADO!\n\nPara realizar vendas e adicionar itens ao carrinho, é obrigatório abrir o turno do caixa primeiro (informando o troco inicial).'
      );
      setModalCaixaVisivel(true);
      return;
    }

    if (!quantidade || quantidade <= 0) return;

    // Se o item passado estiver com saldo zerado, busca automaticamente outro lote ativo com estoque
    let itemAlvo = item;
    const isIlimitadoOriginal = ehProdutoEstoqueIlimitado(item);
    if (!isIlimitadoOriginal && item.quantidade <= 0) {
      const melhorLote = localizarMelhorLoteEstoque(item.codigo, estoque);
      if (melhorLote && (melhorLote.quantidade > 0 || ehProdutoEstoqueIlimitado(melhorLote))) {
        itemAlvo = melhorLote;
      }
    }

    const isIlimitado = ehProdutoEstoqueIlimitado(itemAlvo);
    const itemId = `${itemAlvo.codigo}_${itemAlvo.validade}_${itemAlvo.lote}`;
    const itemExistenteIndex = carrinho.findIndex((c) => c.id === itemId);

    let novoCarrinho = [...carrinho];

    if (itemExistenteIndex >= 0) {
      const itemAtual = novoCarrinho[itemExistenteIndex];
      const novaQtd = parseFloat((itemAtual.quantidade + quantidade).toFixed(3));

      // Se a quantidade solicitada exceder o saldo deste lote individual
      if (!isIlimitado && novaQtd > itemAlvo.quantidade) {
        const estoqueTotalProduto = estoque
          .filter((e) => e.codigo === itemAlvo.codigo)
          .reduce((acc, e) => acc + e.quantidade, 0);

        const totalJaNoCarrinho = carrinho
          .filter((c) => c.codigo === itemAlvo.codigo)
          .reduce((acc, c) => acc + c.quantidade, 0);

        const outrosLotes = estoque
          .filter(
            (e) =>
              e.codigo === itemAlvo.codigo &&
              `${e.validade}_${e.lote}` !== `${itemAlvo.validade}_${itemAlvo.lote}` &&
              e.quantidade > 0
          )
          .sort((a, b) => (a.validade || '9999-12-31').localeCompare(b.validade || '9999-12-31'));

        if (outrosLotes.length > 0 && totalJaNoCarrinho + quantidade <= estoqueTotalProduto) {
          const qtdCabivelNeste = Math.max(0, itemAlvo.quantidade - itemAtual.quantidade);
          let qtdRestante = parseFloat((quantidade - qtdCabivelNeste).toFixed(3));

          if (qtdCabivelNeste > 0) {
            novoCarrinho[itemExistenteIndex] = {
              ...itemAtual,
              quantidade: itemAlvo.quantidade,
              subtotal: parseFloat((itemAlvo.quantidade * itemAtual.preco_unitario).toFixed(2)),
            };
          }

          for (const proxLote of outrosLotes) {
            if (qtdRestante <= 0) break;
            const proxItemId = `${proxLote.codigo}_${proxLote.validade}_${proxLote.lote}`;
            const proxIdx = novoCarrinho.findIndex((c) => c.id === proxItemId);
            const jaNoCarrinhoProx = proxIdx >= 0 ? novoCarrinho[proxIdx].quantidade : 0;
            const livreProx = Math.max(0, parseFloat((proxLote.quantidade - jaNoCarrinhoProx).toFixed(3)));
            if (livreProx <= 0) continue;

            const alocar = Math.min(livreProx, qtdRestante);
            qtdRestante = parseFloat((qtdRestante - alocar).toFixed(3));

            if (proxIdx >= 0) {
              const itemProx = novoCarrinho[proxIdx];
              const novaQtdProx = parseFloat((itemProx.quantidade + alocar).toFixed(3));
              novoCarrinho[proxIdx] = {
                ...itemProx,
                quantidade: novaQtdProx,
                subtotal: parseFloat((novaQtdProx * itemProx.preco_unitario).toFixed(2)),
              };
            } else {
              const catRel = catalogoGlobal.find((c) => c.codigo === proxLote.codigo);
              const precoProxEfetivo = obterPrecoVendaEfetivo(proxLote).precoFinal;
              novoCarrinho.push({
                id: proxItemId,
                codigo: proxLote.codigo,
                nome: obterNomeProduto(proxLote.codigo, proxLote.nome),
                marca: catRel?.marca || proxLote.marca,
                categoria: catRel?.categoria || proxLote.categoria,
                quantidade: alocar,
                preco_unitario: precoProxEfetivo,
                preco_custo: proxLote.preco_custo,
                subtotal: parseFloat((alocar * precoProxEfetivo).toFixed(2)),
                lote: proxLote.lote,
                validade: proxLote.validade,
                foto: obterFotoProduto(proxLote.codigo, proxLote.foto),
                estoqueDisponivel: proxLote.quantidade,
                tipoCadastro: proxLote.tipoCadastro,
                estoqueIlimitado: proxLote.estoqueIlimitado,
              });
            }
          }

          if (qtdRestante <= 0) {
            salvarCarrinho(novoCarrinho);
            tocarBeepCaixa();
            return;
          }
        }

        if (!permitirVendaSemEstoque) {
          alert(
            `⚠️ Quantidade limite atingida!\nO estoque disponível deste produto "${itemAlvo.nome}" é de ${estoqueTotalProduto} un. Você já colocou ${totalJaNoCarrinho} un no carrinho.`
          );
          return;
        }
      }

      novoCarrinho[itemExistenteIndex] = {
        ...itemAtual,
        quantidade: novaQtd,
        subtotal: parseFloat((novaQtd * itemAtual.preco_unitario).toFixed(2)),
        estoqueDisponivel: isIlimitado ? 99999 : itemAlvo.quantidade,
        tipoCadastro: itemAlvo.tipoCadastro,
        estoqueIlimitado: isIlimitado,
      };
    } else {
      if (!isIlimitado && !permitirVendaSemEstoque && quantidade > itemAlvo.quantidade) {
        alert(`⚠️ Quantidade solicitada (${quantidade}) é maior que o estoque disponível (${itemAlvo.quantidade} un).`);
        return;
      }

      const catRel = catalogoGlobal.find((c) => c.codigo === itemAlvo.codigo);
      const precoEfetivo = obterPrecoVendaEfetivo(itemAlvo).precoFinal;
      const novoItemCarrinho: ItemCarrinho = {
        id: itemId,
        codigo: itemAlvo.codigo,
        nome: obterNomeProduto(itemAlvo.codigo, itemAlvo.nome),
        marca: catRel?.marca || itemAlvo.marca,
        categoria: catRel?.categoria || itemAlvo.categoria,
        quantidade: quantidade,
        preco_unitario: precoEfetivo,
        preco_custo: itemAlvo.preco_custo,
        subtotal: parseFloat((quantidade * precoEfetivo).toFixed(2)),
        lote: itemAlvo.lote,
        validade: itemAlvo.validade,
        foto: obterFotoProduto(itemAlvo.codigo, itemAlvo.foto),
        estoqueDisponivel: isIlimitado ? 99999 : itemAlvo.quantidade,
        tipoCadastro: itemAlvo.tipoCadastro,
        estoqueIlimitado: isIlimitado,
      };
      novoCarrinho.push(novoItemCarrinho);
    }

    salvarCarrinho(novoCarrinho);
    tocarBeepCaixa();
  };

  const alterarQuantidadeCarrinho = (itemId: string, novaQtd: number) => {
    if (novaQtd <= 0) {
      removerItemCarrinho(itemId);
      return;
    }

    const novoCarrinho = carrinho.map((c) => {
      if (c.id === itemId) {
        const isIlimitado = ehProdutoEstoqueIlimitado(c);
        const qtdAjustada =
          isIlimitado || permitirVendaSemEstoque ? novaQtd : Math.min(novaQtd, c.estoqueDisponivel);
        return {
          ...c,
          quantidade: qtdAjustada,
          subtotal: Number((qtdAjustada * c.preco_unitario).toFixed(2)),
        };
      }
      return c;
    });

    salvarCarrinho(novoCarrinho);
  };

  const removerItemCarrinho = (itemId: string) => {
    const novoCarrinho = carrinho.filter((c) => c.id !== itemId);
    salvarCarrinho(novoCarrinho);
  };

  const adicionarItemAvulsoCarrinho = (
    descricao: string,
    precoUnitario: number,
    quantidade = 1
  ) => {
    const nomeLimpo = String(descricao || '').trim();
    const preco = Number(precoUnitario) || 0;
    const qtd = Math.max(0.01, Number(quantidade) || 1);
    if (!nomeLimpo || preco <= 0) return;

    const novoItem: ItemCarrinho = {
      id: `avulso_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      codigo: `AVULSO_${Date.now().toString().slice(-5)}`,
      nome: nomeLimpo,
      marca: 'Avulso',
      categoria: 'Sem Cadastro',
      quantidade: qtd,
      preco_unitario: Number(preco.toFixed(2)),
      preco_custo: 0,
      subtotal: Number((qtd * preco).toFixed(2)),
      lote: 'AVULSO',
      validade: 'INDETERMINADO',
      estoqueDisponivel: 99999,
      tipoCadastro: 'interno',
      estoqueIlimitado: true,
    };
    salvarCarrinho([...carrinho, novoItem]);
    tocarBeepCaixa();
  };

  const limparCarrinho = () => {
    salvarCarrinho([]);
  };

  const handleSalvarConfigFiscal = async (configFiscal: ConfigFiscalLoja, cnpjAtualizado?: string) => {
    const lojaAlvo = listaSupermercados.find((l) => l.id === supermercadoAtual);
    if (!lojaAlvo) return;

    const lojaAtualizada: Supermercado = {
      ...lojaAlvo,
      cnpj: cnpjAtualizado?.trim() ? cnpjAtualizado.trim() : lojaAlvo.cnpj,
      configFiscal,
    };

    const novaLista = listaSupermercados.map((l) => (l.id === lojaAtualizada.id ? lojaAtualizada : l));
    setListaSupermercados(novaLista);
    safeLocalStorageSet('lista_supermercados_app', JSON.stringify(novaLista));
    try {
      await salvarSupermercadoFirestore(lojaAtualizada);
    } catch (e: any) {
      console.warn('Erro ao salvar configFiscal no Firestore:', e);
      alert(
        `Configuração salva localmente, mas houve falha ao sincronizar na nuvem: ${e?.message || 'sem conexão/permissão'}.`
      );
    }
    registrarLogAuditoria(
      'Configuração Fiscal Atualizada',
      `NFC-e (${configFiscal.ambiente}) ${configFiscal.habilitado ? 'habilitada' : 'desativada'} na loja ${lojaAtualizada.nome}`
    );
  };

  const atualizarNfceNaVenda = (vendaAlvo: Venda, nfceRegistro: NfceRegistro, cpfNaNota?: string) => {
    const vendaAtualizada: Venda = {
      ...vendaAlvo,
      cpfNaNota: cpfNaNota ?? vendaAlvo.cpfNaNota,
      nfce: nfceRegistro,
    };

    setVendas((prev) => {
      const prox = prev.map((v) => (v.id === vendaAlvo.id ? vendaAtualizada : v));
      safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(prox));
      return prox;
    });
    setVendaCupomVer((prev) => (prev && prev.id === vendaAlvo.id ? vendaAtualizada : prev));

    if (navigator.onLine) {
      salvarVendaFirestore(vendaAtualizada).catch(() => {});
    }
    return vendaAtualizada;
  };

  const handleEmitirNfceParaVenda = async (vendaAlvo: Venda, cpfNaNota?: string) => {
    if (
      vendaAlvo.nfce?.status === 'autorizado' ||
      vendaAlvo.nfce?.status === 'processando_autorizacao'
    ) {
      return;
    }
    const lojaAlvo = listaSupermercados.find((l) => l.id === supermercadoAtual);
    if (!lojaAlvo) return;

    try {
      const res = await emitirNfceVenda(vendaAlvo, lojaAlvo, estoque, cpfNaNota);
      const nfceRegistro: NfceRegistro = {
        ref: res.ref || vendaAlvo.nfce?.ref || `pdv_${lojaAlvo.id}_${vendaAlvo.id}`,
        status: res.status || (res.sucesso ? 'processando_autorizacao' : 'erro_autorizacao'),
        ambiente: res.ambiente || lojaAlvo.configFiscal?.ambiente || 'homologacao',
        numero: res.numero,
        serie: res.serie,
        chave: res.chave,
        danfeUrl: res.danfeUrl,
        xmlUrl: res.xmlUrl,
        qrcodeUrl: res.qrcodeUrl,
        mensagemSefaz: res.mensagemSefaz || res.erro,
        emitidoEm: new Date().toISOString(),
      };

      atualizarNfceNaVenda(vendaAlvo, nfceRegistro, cpfNaNota);
    } catch (err: any) {
      atualizarNfceNaVenda(
        vendaAlvo,
        {
          ref: vendaAlvo.nfce?.ref || `pdv_${lojaAlvo.id}_${vendaAlvo.id}`,
          status: 'erro_autorizacao',
          ambiente: lojaAlvo.configFiscal?.ambiente || 'homologacao',
          mensagemSefaz: err?.message || 'Erro ao comunicar com /api/nfce.',
          emitidoEm: new Date().toISOString(),
        },
        cpfNaNota
      );
    }
  };

  const handleConsultarNfceParaVenda = async (vendaAlvo: Venda) => {
    const lojaAlvo = listaSupermercados.find((l) => l.id === supermercadoAtual);
    if (!lojaAlvo || !vendaAlvo.nfce?.ref) return;

    try {
      const res = await consultarNfceVenda(vendaAlvo.nfce.ref, lojaAlvo);
      const nfceAtualizado: NfceRegistro = {
        ...vendaAlvo.nfce,
        status: res.status || vendaAlvo.nfce.status,
        numero: res.numero || vendaAlvo.nfce.numero,
        serie: res.serie || vendaAlvo.nfce.serie,
        chave: res.chave || vendaAlvo.nfce.chave,
        danfeUrl: res.danfeUrl || vendaAlvo.nfce.danfeUrl,
        xmlUrl: res.xmlUrl || vendaAlvo.nfce.xmlUrl,
        qrcodeUrl: res.qrcodeUrl || vendaAlvo.nfce.qrcodeUrl,
        mensagemSefaz: res.mensagemSefaz || res.erro,
      };
      atualizarNfceNaVenda(vendaAlvo, nfceAtualizado);
    } catch (e) {
      console.warn('Erro ao consultar NFC-e:', e);
    }
  };

  const handleCancelarNfceParaVenda = async (vendaAlvo: Venda, justificativa: string) => {
    const lojaAlvo = listaSupermercados.find((l) => l.id === supermercadoAtual);
    if (!lojaAlvo || !vendaAlvo.nfce?.ref) return;

    const justFinal =
      justificativa.trim().length >= 15
        ? justificativa.trim()
        : `${justificativa.trim() || 'Estorno'} - Cancelamento de venda no PDV`.slice(0, 200);

    try {
      const res = await cancelarNfceVenda(vendaAlvo.nfce.ref, justFinal, lojaAlvo);
      if (res.sucesso || res.status === 'cancelado') {
        atualizarNfceNaVenda(vendaAlvo, {
          ...vendaAlvo.nfce,
          status: 'cancelado',
          mensagemSefaz: res.mensagemSefaz || 'NFC-e cancelada na SEFAZ.',
        });
      } else {
        atualizarNfceNaVenda(vendaAlvo, {
          ...vendaAlvo.nfce,
          mensagemSefaz: res.mensagemSefaz || res.erro || 'Não foi possível cancelar a NFC-e na SEFAZ.',
        });
      }
    } catch (e: any) {
      console.warn('Erro ao cancelar NFC-e:', e);
    }
  };

  // =========================================================================
  // COMANDAS / MESAS DE CONSUMO LOCAL
  // =========================================================================
  useEffect(() => {
    if (!supermercadoAtual) {
      setComandasLocais([]);
      return;
    }
    try {
      const salvo = localStorage.getItem(`comandas_locais_${supermercadoAtual}`);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) setComandasLocais(parsed);
      } else {
        setComandasLocais([]);
      }
    } catch {
      setComandasLocais([]);
    }
    if (isModoCliente || ((telaLoginVisivel || !sessaoServidorVerificada) && !painelFallbackLocal)) {
      return;
    }
    const unsub = subscribeComandasLocais(supermercadoAtual, (lista) => {
      setComandasLocais(lista);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [supermercadoAtual, isModoCliente, telaLoginVisivel, firebaseAuthUid, painelFallbackLocal, sessaoServidorVerificada]);

  const persistirComandas = (novaLista: ComandaLocal[], comandaAlterada?: ComandaLocal) => {
    setComandasLocais(novaLista);
    if (supermercadoAtual) {
      safeLocalStorageSet(`comandas_locais_${supermercadoAtual}`, JSON.stringify(novaLista));
    }
    if (comandaAlterada) {
      salvarComandaLocalFirestore(comandaAlterada).catch(() => {});
    }
  };

  const handleCriarComandaLocal = (dados: {
    nomeCliente: string;
    mesaOuReferencia?: string;
    telefone?: string;
  }): ComandaLocal => {
    const maiorNumero = comandasLocais.reduce((max, c) => Math.max(max, c.numeroComanda || 0), 0);
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nova: ComandaLocal = {
      id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      lojaId: supermercadoAtual,
      numeroComanda: maiorNumero + 1,
      nomeCliente: dados.nomeCliente,
      mesaOuReferencia: dados.mesaOuReferencia,
      telefone: dados.telefone,
      status: 'aberta',
      itens: [],
      pagamentos: [],
      qtdPessoasDivisao: 1,
      valorTotal: 0,
      valorPago: 0,
      abertaEm: new Date().toISOString(),
      operadorAbertura: opAtivo?.nome || 'Administrador',
    };
    persistirComandas([nova, ...comandasLocais], nova);
    return nova;
  };

  const handleEnviarCarrinhoParaComanda = () => {
    if (carrinho.length === 0) return;
    const nome = window.prompt('Nome do cliente para abrir a comanda com os itens do carrinho:');
    if (!nome || !nome.trim()) return;

    const maiorNumero = comandasLocais.reduce((max, c) => Math.max(max, c.numeroComanda || 0), 0);
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const itensComanda = carrinho.map((item) => ({
      id: `itcmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      codigo: item.codigo,
      nome: item.nome,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      preco_custo: item.preco_custo,
      subtotal: Number((item.preco_unitario * item.quantidade).toFixed(2)),
      lote: item.lote,
      validade: item.validade,
      tipoCadastro: item.tipoCadastro,
      estoqueIlimitado: item.estoqueIlimitado,
      adicionadoEm: agoraHora,
    }));
    const valorTotal = Number(itensComanda.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2));
    const nova: ComandaLocal = {
      id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      lojaId: supermercadoAtual,
      numeroComanda: maiorNumero + 1,
      nomeCliente: nome.trim(),
      status: 'aberta',
      itens: itensComanda,
      pagamentos: [],
      qtdPessoasDivisao: 1,
      valorTotal,
      valorPago: 0,
      abertaEm: new Date().toISOString(),
      operadorAbertura: opAtivo?.nome || 'Administrador',
    };
    persistirComandas([nova, ...comandasLocais], nova);
    limparCarrinho();
    setComandaLateralSelecionadaId(nova.id);
    setComandaLateralAbertaNaTela(true);
    setAbaPainelLateral('comandas');
  };

  // ==========================================
  // ORÇAMENTOS (substituem Comandas em lojas de Utilidades do Lar)
  // ==========================================
  useEffect(() => {
    if (!supermercadoAtual || !usaOrcamento) {
      setOrcamentos([]);
      return;
    }
    try {
      const salvo = localStorage.getItem(`orcamentos_loja_${supermercadoAtual}`);
      const parsed = salvo ? JSON.parse(salvo) : [];
      setOrcamentos(Array.isArray(parsed) ? parsed : []);
    } catch {
      setOrcamentos([]);
    }
    if (isModoCliente || ((telaLoginVisivel || !sessaoServidorVerificada) && !painelFallbackLocal)) {
      return;
    }
    const unsub = subscribeOrcamentos(supermercadoAtual, (lista) => {
      setOrcamentos(lista);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [supermercadoAtual, usaOrcamento, isModoCliente, telaLoginVisivel, firebaseAuthUid, painelFallbackLocal, sessaoServidorVerificada]);

  const persistirOrcamentos = (novaLista: Orcamento[], alterado?: Orcamento) => {
    setOrcamentos(novaLista);
    if (supermercadoAtual) {
      safeLocalStorageSet(`orcamentos_loja_${supermercadoAtual}`, JSON.stringify(novaLista));
    }
    if (alterado) {
      salvarOrcamentoFirestore(alterado).catch(() => {});
    }
  };

  const handleCriarOrcamentoDoCarrinho = (dados: DadosNovoOrcamento): Orcamento | null => {
    if (carrinho.length === 0) return null;
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const novo = montarOrcamentoDoCarrinho({
      carrinho,
      lojaId: supermercadoAtual,
      numero: proximoNumeroOrcamento(orcamentos),
      nomeCliente: dados.nomeCliente,
      telefone: dados.telefone,
      observacao: dados.observacao,
      descontoValor: dados.descontoValor,
      validadeDias: dados.validadeDias,
      operadorNome: opAtivo?.nome || 'Administrador',
      obterVariacaoDetalhe: (codigo) =>
        estoque.find((e) => e.codigo === codigo && e.variacaoDetalhe)?.variacaoDetalhe,
    });
    persistirOrcamentos([novo, ...orcamentos], novo);
    limparCarrinho();
    registrarLogAuditoria(
      'Orçamento Criado',
      `Orçamento #${novo.numero} (${novo.nomeCliente}) no valor de R$ ${novo.valorTotal.toFixed(2)}`
    );
    return novo;
  };

  const handleAtualizarStatusOrcamento = (orc: Orcamento, status: Orcamento['status']) => {
    const agora = Date.now();
    const atualizado: Orcamento = {
      ...orc,
      status,
      atualizadoEm: agora,
      ...(status === 'convertido' ? { convertidoEm: agora } : {}),
    };
    persistirOrcamentos(
      orcamentos.map((o) => (o.id === orc.id ? atualizado : o)),
      atualizado
    );
  };

  const handleCancelarOrcamento = (orc: Orcamento) => {
    handleAtualizarStatusOrcamento(orc, 'cancelado');
    registrarLogAuditoria('Orçamento Cancelado', `Orçamento #${orc.numero} (${orc.nomeCliente}) cancelado`);
  };

  const handleReabrirOrcamento = (orc: Orcamento) => {
    handleAtualizarStatusOrcamento(orc, 'aberto');
  };

  const handleLevarOrcamentoParaCaixa = (orc: Orcamento) => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      alert(
        '⚠️ O Caixa está FECHADO!\n\nPara levar o orçamento para a venda, abra o turno do caixa primeiro (informando o troco inicial).'
      );
      setModalComandasVisivel(false);
      setModalCaixaVisivel(true);
      return;
    }

    const { encontrados, naoEncontrados, quantidadeReduzida } = resolverItensOrcamentoNoEstoque(
      orc,
      estoque,
      permitirVendaSemEstoque
    );
    if (encontrados.length === 0) {
      alert('Nenhum item deste orçamento está disponível no estoque agora.');
      return;
    }

    const novoCarrinho = [...carrinho];
    encontrados.forEach(({ itemEstoque, quantidade, preco_unitario }) => {
      const ilimitado = ehProdutoEstoqueIlimitado(itemEstoque);
      const itemId = `${itemEstoque.codigo}_${itemEstoque.validade}_${itemEstoque.lote}`;
      const idx = novoCarrinho.findIndex((c) => c.id === itemId);
      if (idx >= 0) {
        const qtdNova = parseFloat((novoCarrinho[idx].quantidade + quantidade).toFixed(3));
        novoCarrinho[idx] = {
          ...novoCarrinho[idx],
          quantidade: qtdNova,
          preco_unitario,
          subtotal: parseFloat((qtdNova * preco_unitario).toFixed(2)),
        };
      } else {
        const catRel = catalogoGlobal.find((c) => c.codigo === itemEstoque.codigo);
        novoCarrinho.push({
          id: itemId,
          codigo: itemEstoque.codigo,
          nome: obterNomeProduto(itemEstoque.codigo, itemEstoque.nome),
          marca: catRel?.marca || itemEstoque.marca,
          categoria: catRel?.categoria || itemEstoque.categoria,
          quantidade,
          preco_unitario,
          preco_custo: itemEstoque.preco_custo,
          subtotal: parseFloat((quantidade * preco_unitario).toFixed(2)),
          lote: itemEstoque.lote,
          validade: itemEstoque.validade,
          foto: obterFotoProduto(itemEstoque.codigo, itemEstoque.foto),
          estoqueDisponivel: ilimitado ? 99999 : itemEstoque.quantidade,
          tipoCadastro: itemEstoque.tipoCadastro,
          estoqueIlimitado: ilimitado,
        });
      }
    });
    salvarCarrinho(novoCarrinho);
    handleAtualizarStatusOrcamento(orc, 'convertido');
    registrarLogAuditoria(
      'Orçamento Levado ao Caixa',
      `Orçamento #${orc.numero} (${orc.nomeCliente}) enviado ao carrinho do caixa`
    );
    fecharAbaDefinitivo('comandas');
    tocarBeepCaixa();

    const avisos: string[] = [];
    if (orc.desconto > 0) {
      avisos.push(`• O orçamento tinha desconto de R$ ${orc.desconto.toFixed(2)} — aplique-o no fechamento da venda.`);
    }
    naoEncontrados.forEach((nome) => avisos.push(`• "${nome}" não existe mais no estoque e ficou de fora.`));
    quantidadeReduzida.forEach((q) =>
      avisos.push(
        q.disponivel > 0
          ? `• "${q.nome}": pedido ${q.pedido} un, só há ${q.disponivel} un em estoque.`
          : `• "${q.nome}": sem estoque no momento e ficou de fora.`
      )
    );
    if (avisos.length > 0) {
      alert(`Orçamento levado para o caixa.\n\n${avisos.join('\n')}`);
    }
  };

  const comandaAtivaLateral =
    comandasLocais.find((c) => c.id === comandaLateralSelecionadaId && c.status === 'aberta') ||
    null;

  const modoComandaLateralAtivo =
    !usaOrcamento &&
    colunaDeliveryFixaVisivel &&
    temPermissaoOperador('vender', 'caixa') &&
    abaPainelLateral === 'comandas' &&
    comandaLateralAbertaNaTela &&
    Boolean(comandaAtivaLateral);

  const handleAdicionarProdutoNaComandaAtiva = (prod: ItemEstoque, qtd = 1) => {
    let alvo = comandaAtivaLateral;
    if (!alvo) {
      const nome = window.prompt('Nenhuma comanda aberta. Informe o nome do cliente para abrir a comanda:');
      if (!nome || !nome.trim()) return;
      alvo = handleCriarComandaLocal({ nomeCliente: nome.trim() });
      setComandaLateralSelecionadaId(alvo.id);
    }

    const isIlimitado = ehProdutoEstoqueIlimitado(prod);
    if (!isIlimitado && !permitirVendaSemEstoque) {
      const codAlvo = String(prod.codigo || '').trim();
      const estoqueTotalProd = estoque
        .filter((e) => String(e.codigo || '').trim() === codAlvo)
        .reduce((acc, e) => acc + Math.max(0, Number(e.quantidade) || 0), 0);
      const qtdJaNaComanda = alvo.itens
        .filter((it) => String(it.codigo || '').trim() === codAlvo)
        .reduce((acc, it) => acc + (Number(it.quantidade) || 0), 0);
      if (qtdJaNaComanda + qtd > estoqueTotalProd) {
        alert(
          `⚠️ Estoque insuficiente para "${prod.nome}"!\nDisponível: ${estoqueTotalProd} un | Já na comanda: ${qtdJaNaComanda} un.`
        );
        return;
      }
    }

    const agoraHora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const precoUnit = obterPrecoVendaEfetivo(prod).precoFinal;
    const jaExisteIdx = alvo.itens.findIndex(
      (it) => it.codigo === prod.codigo && Math.abs(it.preco_unitario - precoUnit) < 0.001
    );

    const novosItens =
      jaExisteIdx >= 0
        ? alvo.itens.map((it, idx) =>
            idx === jaExisteIdx
              ? {
                  ...it,
                  quantidade: Number((it.quantidade + qtd).toFixed(3)),
                  subtotal: Number(((it.quantidade + qtd) * it.preco_unitario).toFixed(2)),
                }
              : it
          )
        : [
            ...alvo.itens,
            {
              id: `itcmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              codigo: prod.codigo,
              nome: prod.nome,
              quantidade: qtd,
              preco_unitario: precoUnit,
              preco_custo: Number(prod.preco_custo || 0),
              subtotal: Number((precoUnit * qtd).toFixed(2)),
              lote: prod.lote,
              validade: prod.validade,
              tipoCadastro: prod.tipoCadastro,
              estoqueIlimitado: prod.estoqueIlimitado,
              adicionadoEm: agoraHora,
            },
          ];

    const subtotalItens = novosItens.reduce((acc, it) => acc + it.subtotal, 0);
    const descontoAplicado = Math.min(subtotalItens, Math.max(0, Number(alvo.desconto) || 0));
    const valorTotal = Number((subtotalItens - descontoAplicado).toFixed(2));
    handleAtualizarComandaLocal({
      ...alvo,
      itens: novosItens,
      desconto: descontoAplicado > 0 ? Number(descontoAplicado.toFixed(2)) : undefined,
      valorTotal,
    });
  };

  const handleLimparComandasFechadasLocal = (comandaId?: string) => {
    const alvos = comandaId
      ? comandasLocais.filter((c) => c.id === comandaId && c.status === 'fechada' && !c.arquivada)
      : comandasLocais.filter((c) => c.status === 'fechada' && !c.arquivada);
    if (alvos.length === 0) return;

    const idsAlvos = new Set(alvos.map((c) => c.id));
    const novaLista = comandasLocais.map((c) =>
      idsAlvos.has(c.id) ? { ...c, arquivada: true } : c
    );
    setComandasLocais(novaLista);
    if (supermercadoAtual) {
      safeLocalStorageSet(`comandas_locais_${supermercadoAtual}`, JSON.stringify(novaLista));
    }
    alvos.forEach((c) => {
      salvarComandaLocalFirestore({ ...c, arquivada: true }).catch(() => {});
    });
  };

  const handleAtualizarComandaLocal = (comandaAtualizada: ComandaLocal) => {
    const novaLista = comandasLocais.map((c) => (c.id === comandaAtualizada.id ? comandaAtualizada : c));
    persistirComandas(novaLista, comandaAtualizada);
  };

  const handleCancelarComandaLocal = (comandaId: string) => {
    const alvo = comandasLocais.find((c) => c.id === comandaId);
    if (!alvo) return;
    const cancelada: ComandaLocal = {
      ...alvo,
      status: 'cancelada',
      fechadaEm: new Date().toISOString(),
    };
    const novaLista = comandasLocais.map((c) => (c.id === comandaId ? cancelada : c));
    persistirComandas(novaLista, cancelada);
  };

  const handleFecharComandaComVenda = (
    comandaQuitada: ComandaLocal,
    formaPagamentoFinal: 'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'fiado',
    opcoesFiscais?: { emitirNfce?: boolean; cpfNaNota?: string; clienteFiadoId?: string }
  ) => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      alert('⚠️ Caixa fechado! Abra o turno de caixa antes de fechar a comanda.');
      setModalCaixaVisivel(true);
      return;
    }

    // Valida disponibilidade de estoque antes de fechar a comanda (exceto se venda sem estoque estiver ativada)
    if (!permitirVendaSemEstoque) {
      for (const itemCmd of comandaQuitada.itens) {
        if (ehProdutoEstoqueIlimitado(itemCmd)) continue;
        const codAlvo = String(itemCmd.codigo || '').trim();
        const lotesCod = estoque.filter((e) => String(e.codigo || '').trim() === codAlvo);
        const temIlimitado = lotesCod.some((e) => ehProdutoEstoqueIlimitado(e));
        if (temIlimitado) continue;
        const saldoTotal = lotesCod.reduce((acc, e) => acc + Math.max(0, Number(e.quantidade) || 0), 0);
        if (saldoTotal + 0.0001 < Number(itemCmd.quantidade || 0)) {
          alert(
            `⚠️ Estoque insuficiente para fechar a comanda!\n\nProduto: ${itemCmd.nome}\nSolicitado: ${itemCmd.quantidade} | Disponível: ${saldoTotal}`
          );
          return;
        }
      }
    }

    // Baixa FEFO multi-lote no estoque dos itens consumidos na comanda
    let novoEstoque = [...estoque];
    const itensAtualizarMap = new Map<string, ItemEstoque>();
    const itensExcluirMap = new Map<string, ItemEstoque>();
    const chaveLoteComanda = (e: Pick<ItemEstoque, 'codigo' | 'validade' | 'lote'>) =>
      `${String(e.codigo || '').trim()}_${String(e.validade || '').trim()}_${String(e.lote || '').trim()}`;

    for (const itemCmd of comandaQuitada.itens) {
      if (ehProdutoEstoqueIlimitado(itemCmd)) continue;
      const codAlvo = String(itemCmd.codigo || '').trim();
      const qtdRestante = Number(itemCmd.quantidade) || 0;
      if (qtdRestante <= 0) continue;

      const {
        novoEstoque: estoqueAposComanda,
        itensAtualizar,
        itensExcluir,
      } = aplicarBaixaFefoProduto(
        novoEstoque,
        { codigo: codAlvo, lotePreferencial: itemCmd.lote },
        qtdRestante,
        permitirVendaSemEstoque
      );
      novoEstoque = estoqueAposComanda;
      itensAtualizar.forEach((it) => {
        const k = chaveLoteComanda(it);
        itensExcluirMap.delete(k);
        itensAtualizarMap.set(k, it);
      });
      itensExcluir.forEach((it) => {
        const k = chaveLoteComanda(it);
        itensAtualizarMap.delete(k);
        itensExcluirMap.set(k, it);
      });
    }

    if (navigator.onLine) {
      itensExcluirMap.forEach((e) => {
        excluirItemEstoqueFirestore(e.codigo, e.validade, e.lote, supermercadoAtual).catch(() => {});
      });
      itensAtualizarMap.forEach((e) => {
        salvarItemEstoqueFirestore(e, supermercadoAtual).catch(() => {});
      });
    }

    const agora = new Date();
    const dataLocalAgora = obterDataLocalISO(agora);
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    const itensVendaCmd = comandaQuitada.itens.map((it) => ({
      codigo: it.codigo,
      nome: it.nome,
      quantidade: it.quantidade,
      preco_unitario: it.preco_unitario,
      preco_custo: it.preco_custo,
      subtotal: it.subtotal,
      lote: it.lote,
      validade: it.validade,
      tipoCadastro: it.tipoCadastro,
      estoqueIlimitado: it.estoqueIlimitado,
    }));

    const pagamentosComanda = Array.isArray(comandaQuitada.pagamentos) && comandaQuitada.pagamentos.length > 0
      ? comandaQuitada.pagamentos
      : null;
    const formasDistintas = pagamentosComanda
      ? new Set(pagamentosComanda.map((pg) => pg.formaPagamento))
      : null;

    const formaPrincipalMista =
      pagamentosComanda && pagamentosComanda.length > 0
        ? [...pagamentosComanda].sort((a, b) => (b.valor || 0) - (a.valor || 0))[0].formaPagamento
        : formaPagamentoFinal;

    const clienteFiadoCmd =
      opcoesFiscais?.clienteFiadoId
        ? clientesDevedores.find((c) => c.id === opcoesFiscais.clienteFiadoId)
        : undefined;

    const vendasGeradas: Venda[] = [];
    if (pagamentosComanda && formasDistintas && formasDistintas.size > 1) {
      const totaisPorForma = new Map<'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'fiado', number>();
      for (const pg of pagamentosComanda) {
        totaisPorForma.set(
          pg.formaPagamento,
          Number(((totaisPorForma.get(pg.formaPagamento) || 0) + Number(pg.valor || 0)).toFixed(2))
        );
      }
      let idxForma = 0;
      const baseTs = agora.getTime();
      for (const [forma, valorForma] of totaisPorForma.entries()) {
        if (valorForma <= 0) continue;
        vendasGeradas.push({
          id: `ven_${baseTs}_${idxForma}`,
          lojaId: supermercadoAtual,
          data: dataLocalAgora,
          hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          timestamp: baseTs + idxForma,
          operadorId: operadorAtivoId || 'admin',
          operadorNome: nomeOperador,
          itens: idxForma === 0 ? itensVendaCmd : [],
          valorTotal: valorForma,
          ...(idxForma === 0 && comandaQuitada.desconto && comandaQuitada.desconto > 0
            ? { desconto: comandaQuitada.desconto }
            : {}),
          formaPagamento: forma,
          ...(forma === 'fiado' && clienteFiadoCmd
            ? { clienteFiadoId: clienteFiadoCmd.id, clienteFiadoNome: clienteFiadoCmd.nome }
            : {}),
          status: 'concluida',
          origem: 'balcao',
          cpfNaNota: idxForma === 0 ? opcoesFiscais?.cpfNaNota : undefined,
        });
        idxForma += 1;
      }
    }

    if (vendasGeradas.length === 0) {
      vendasGeradas.push({
        id: 'ven_' + Date.now(),
        lojaId: supermercadoAtual,
        data: dataLocalAgora,
        hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        timestamp: agora.getTime(),
        operadorId: operadorAtivoId || 'admin',
        operadorNome: nomeOperador,
        itens: itensVendaCmd,
        valorTotal: comandaQuitada.valorTotal,
        ...(comandaQuitada.desconto && comandaQuitada.desconto > 0 ? { desconto: comandaQuitada.desconto } : {}),
        formaPagamento: formaPrincipalMista,
        ...(formaPrincipalMista === 'fiado' && clienteFiadoCmd
          ? { clienteFiadoId: clienteFiadoCmd.id, clienteFiadoNome: clienteFiadoCmd.nome }
          : {}),
        status: 'concluida',
        origem: 'balcao',
        cpfNaNota: opcoesFiscais?.cpfNaNota,
      });
    }

    const novaVenda = vendasGeradas[0];
    const novasVendas = [...vendasGeradas, ...vendas];
    setVendas(novasVendas);
    safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(novasVendas));

    // Se houver venda em FIADO na comanda, lança automaticamente na Caderneta (Devedores) do cliente
    const vendaFiadoGerada = vendasGeradas.find((vg) => vg.formaPagamento === 'fiado');
    if (vendaFiadoGerada && clienteFiadoCmd) {
      const novaCompraFiado: CompraFiado = {
        id: `comp_${Date.now()}`,
        vendaId: vendaFiadoGerada.id,
        data: vendaFiadoGerada.data,
        hora: vendaFiadoGerada.hora,
        timestamp: vendaFiadoGerada.timestamp,
        valorTotal: vendaFiadoGerada.valorTotal,
        valorPago: 0,
        saldoRestante: vendaFiadoGerada.valorTotal,
        itens: itensVendaCmd,
        operadorNome: nomeOperador,
        status: 'pendente',
      };
      const clienteAtualizado: ClienteDevedor = {
        ...clienteFiadoCmd,
        saldoDevedorTotal: Number(
          (Number(clienteFiadoCmd.saldoDevedorTotal || 0) + Number(vendaFiadoGerada.valorTotal || 0)).toFixed(2)
        ),
        compras: [novaCompraFiado, ...(clienteFiadoCmd.compras || [])],
      };
      const novosClientes = clientesDevedores.map((c) => (c.id === clienteAtualizado.id ? clienteAtualizado : c));
      setClientesDevedores(novosClientes);
      safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
      salvarClienteDevedorFirestore(clienteAtualizado);
    }
    for (const vGerada of vendasGeradas) {
      if (!navigator.onLine) {
        adicionarVendaFilaOffline(vGerada);
        setVendasPendentesCount(obterVendasPendentesOffline().length);
      } else {
        salvarVendaFirestore(vGerada).catch(() => {
          adicionarVendaFilaOffline(vGerada);
          setVendasPendentesCount(obterVendasPendentesOffline().length);
        });
      }
    }

    const comandaFechada: ComandaLocal = {
      ...comandaQuitada,
      status: 'fechada',
      fechadaEm: agora.toISOString(),
      vendaIdGerada: novaVenda.id,
    };
    const novaListaComandas = comandasLocais.map((c) => (c.id === comandaFechada.id ? comandaFechada : c));
    persistirComandas(novaListaComandas, comandaFechada);

    setEstoque(novoEstoque);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
    tocarSomSucessoVenda();
    notificarSincronizacao();

    registrarLogAuditoria(
      'Comanda Fechada',
      `Comanda #${comandaFechada.numeroComanda} (${comandaFechada.nomeCliente}) fechada no valor de R$ ${comandaFechada.valorTotal.toFixed(2)} por ${nomeOperador}`
    );

    setModalComandasVisivel(false);
    setVendaCupomVer(
      vendasGeradas.length > 1
        ? { ...novaVenda, valorTotal: comandaQuitada.valorTotal }
        : novaVenda
    );

    if (opcoesFiscais?.emitirNfce) {
      handleEmitirNfceParaVenda(novaVenda, opcoesFiscais.cpfNaNota);
    }
    return true;
  };

  // FINALIZAR VENDA COMPLETA DO CARRINHO (MÚLTIPLOS PRODUTOS DE UMA VEZ)
  const finalizarVendaCarrinho = (
    formaPagamentoVenda: 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado',
    clienteFiadoIdEscolhido?: string,
    opcoesFiscais?: {
      emitirNfce?: boolean;
      cpfNaNota?: string;
      valorRecebido?: number;
      troco?: number;
      desconto?: number;
    }
  ) => {
    if (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') {
      alert('⚠️ Caixa fechado! Abra o turno de caixa antes de concluir a venda.');
      setModalCaixaVisivel(true);
      return false;
    }

    if (carrinho.length === 0) {
      alert('⚠️ Carrinho vazio!');
      return false;
    }

    const subtotalCarrinho = Number(carrinho.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2));
    const descontoSolicitado = Number(opcoesFiscais?.desconto) || 0;
    if (descontoSolicitado < 0 || descontoSolicitado > subtotalCarrinho + 0.001) {
      alert(
        descontoSolicitado < 0
          ? '⚠️ O desconto não pode ser negativo.'
          : `⚠️ O desconto (R$ ${descontoSolicitado.toFixed(2).replace('.', ',')}) não pode ser maior que o valor da compra (R$ ${subtotalCarrinho.toFixed(2).replace('.', ',')}).`
      );
      return false;
    }
    if (descontoSolicitado > 0 && !temPermissaoOperador('dar_desconto', 'caixa')) {
      alert('⚠️ Seu perfil não possui permissão para conceder desconto na venda.');
      return false;
    }
    const descontoAplicado = Number(
      Math.min(subtotalCarrinho, Math.max(0, descontoSolicitado)).toFixed(2)
    );
    const valorTotalCarrinho = Number(Math.max(0, subtotalCarrinho - descontoAplicado).toFixed(2));

    const mesmaChaveLote = (
      a: { codigo?: string; validade?: string; lote?: string },
      b: { codigo?: string; validade?: string; lote?: string }
    ) =>
      String(a.codigo || '').trim() === String(b.codigo || '').trim() &&
      String(a.validade || '').trim() === String(b.validade || '').trim() &&
      String(a.lote || '').trim() === String(b.lote || '').trim();

    // 1. Validar estoques de todos os itens do carrinho antes de processar (exceto se venda sem estoque estiver ativada)
    if (!permitirVendaSemEstoque) {
      const reservadoPorLote = new Map<number, number>();
      for (const itemCar of carrinho) {
        if (ehProdutoEstoqueIlimitado(itemCar)) {
          continue; // Produto com estoque ilimitado/contínuo nunca trava por falta de estoque
        }
        const idxEst = estoque.findIndex((p) => mesmaChaveLote(p, itemCar));
        const itemEst = idxEst >= 0 ? estoque[idxEst] : undefined;
        if (itemEst && ehProdutoEstoqueIlimitado(itemEst)) {
          continue;
        }
        const jaReservado = idxEst >= 0 ? reservadoPorLote.get(idxEst) || 0 : 0;
        const qtdPedida = jaReservado + Number(itemCar.quantidade || 0);
        if (!itemEst || qtdPedida > Number(itemEst.quantidade || 0)) {
          alert(
            `⚠️ Estoque insuficiente para o produto "${itemCar.nome}"!\nDisponível: ${itemEst ? itemEst.quantidade : 0} un | No carrinho: ${qtdPedida} un.`
          );
          return false;
        }
        reservadoPorLote.set(idxEst, qtdPedida);
      }
    }

    // 2. Se for fiado, validar cliente
    let clienteFiadoEncontrado: ClienteDevedor | undefined = undefined;

    if (formaPagamentoVenda === 'fiado') {
      if (!clienteFiadoIdEscolhido) {
        alert('Selecione um cliente cadastrado para registrar a compra em fiado.');
        return false;
      }
      clienteFiadoEncontrado = clientesDevedores.find((c) => c.id === clienteFiadoIdEscolhido);
      if (!clienteFiadoEncontrado) {
        alert('Cliente fiado não encontrado!');
        return false;
      }
      if (clienteFiadoEncontrado.limiteFiado && clienteFiadoEncontrado.limiteFiado > 0) {
        const saldoAtualFiado = Number(clienteFiadoEncontrado.saldoDevedorTotal || 0);
        const novoSaldo = Number((saldoAtualFiado + valorTotalCarrinho).toFixed(2));
        if (novoSaldo > clienteFiadoEncontrado.limiteFiado) {
          const prosseguir = window.confirm(
            `⚠️ Limite de Fiado Excedido!\n\nCliente: ${clienteFiadoEncontrado.nome}\nSaldo Atual: R$ ${saldoAtualFiado.toFixed(2)}\nCompra: R$ ${valorTotalCarrinho.toFixed(2)}\nNovo Saldo: R$ ${novoSaldo.toFixed(2)}\nLimite: R$ ${Number(clienteFiadoEncontrado.limiteFiado).toFixed(2)}\n\nDeseja liberar esta venda mesmo assim?`
          );
          if (!prosseguir) return false;
        }
      }
    }

    // 3. Atualizar estoque de cada item vendido
    let novoEstoque = [...estoque];
    const itensAtualizarMap = new Map<string, ItemEstoque>();
    const itensExcluirMap = new Map<string, ItemEstoque>();
    const chaveLoteVenda = (e: Pick<ItemEstoque, 'codigo' | 'validade' | 'lote'>) =>
      `${String(e.codigo || '').trim()}_${String(e.validade || '').trim()}_${String(e.lote || '').trim()}`;

    for (const itemCar of carrinho) {
      if (ehProdutoEstoqueIlimitado(itemCar)) {
        continue;
      }
      const idx = novoEstoque.findIndex((p) => mesmaChaveLote(p, itemCar));
      if (idx >= 0) {
        const {
          novoEstoque: estoqueAposItem,
          acao,
          itemAfetado,
        } = calcularBaixaLoteEstoque(
          novoEstoque,
          idx,
          Number(itemCar.quantidade || 0),
          permitirVendaSemEstoque
        );
        novoEstoque = estoqueAposItem;
        if (acao === 'excluir' && itemAfetado) {
          const k = chaveLoteVenda(itemAfetado);
          itensAtualizarMap.delete(k);
          itensExcluirMap.set(k, itemAfetado);
        } else if (acao === 'atualizar' && itemAfetado) {
          const k = chaveLoteVenda(itemAfetado);
          itensExcluirMap.delete(k);
          itensAtualizarMap.set(k, itemAfetado);
        }
      }
    }

    itensExcluirMap.forEach((itemRemovido) => {
      excluirItemEstoqueFirestore(
        itemRemovido.codigo,
        itemRemovido.validade,
        itemRemovido.lote,
        supermercadoAtual
      ).catch((err) => console.warn('Aviso ao excluir item no Firestore:', err));
    });
    itensAtualizarMap.forEach((itemAtualizado) => {
      salvarItemEstoqueFirestore(itemAtualizado, supermercadoAtual).catch((err) =>
        console.warn('Aviso ao atualizar estoque no Firestore:', err)
      );
    });

    // 4. Determinar operador
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperador = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';

    // 5. Criar itens da Venda
    const itensVenda: VendaItem[] = carrinho.map((c) => ({
      codigo: c.codigo,
      nome: c.nome,
      quantidade: c.quantidade,
      preco_unitario: c.preco_unitario,
      preco_custo: c.preco_custo,
      subtotal: c.subtotal,
      lote: c.lote,
      validade: c.validade,
      foto: c.foto,
      tipoCadastro: c.tipoCadastro,
      estoqueIlimitado: c.estoqueIlimitado,
    }));

    const novaVenda: Venda = {
      id: 'ven_' + Date.now(),
      lojaId: supermercadoAtual,
      data: obterDataLocalISO(),
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now(),
      operadorId: operadorAtivoId || 'admin',
      operadorNome: nomeOperador,
      itens: itensVenda,
      subtotal: subtotalCarrinho,
      desconto: descontoAplicado > 0 ? descontoAplicado : undefined,
      valorTotal: valorTotalCarrinho,
      formaPagamento: formaPagamentoVenda,
      valorRecebido: opcoesFiscais?.valorRecebido,
      troco: opcoesFiscais?.troco,
      status: 'concluida',
      cpfNaNota: opcoesFiscais?.cpfNaNota,
    };

    // 6. Atualizar Caderneta de Fiado caso aplicável
    if (formaPagamentoVenda === 'fiado' && clienteFiadoEncontrado) {
      novaVenda.clienteFiadoId = clienteFiadoEncontrado.id;
      novaVenda.clienteFiadoNome = clienteFiadoEncontrado.nome;

      const novaCompraFiado: CompraFiado = {
        id: 'comp_' + Date.now(),
        vendaId: novaVenda.id,
        data: novaVenda.data,
        hora: novaVenda.hora,
        timestamp: novaVenda.timestamp,
        valorTotal: valorTotalCarrinho,
        valorPago: 0,
        saldoRestante: valorTotalCarrinho,
        itens: novaVenda.itens,
        operadorNome: nomeOperador,
        status: 'pendente',
      };

      const clienteAtualizado: ClienteDevedor = {
        ...clienteFiadoEncontrado,
        saldoDevedorTotal: Number(
          (Number(clienteFiadoEncontrado.saldoDevedorTotal || 0) + valorTotalCarrinho).toFixed(2)
        ),
        compras: [novaCompraFiado, ...(clienteFiadoEncontrado.compras || [])],
      };

      const novosClientes = clientesDevedores.map((c) => (c.id === clienteAtualizado.id ? clienteAtualizado : c));
      setClientesDevedores(novosClientes);
      safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
      salvarClienteDevedorFirestore(clienteAtualizado);
      setFormaPagamento('pix');
      setClienteFiadoSelecionadoId('');
    }

    // 7. Salvar Vendas
    const novasVendas = [novaVenda, ...vendas];
    setVendas(novasVendas);
    safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(novasVendas));

    // Offline / Firestore sync
    if (!navigator.onLine) {
      adicionarVendaFilaOffline(novaVenda);
      setVendasPendentesCount(obterVendasPendentesOffline().length);
    } else {
      salvarVendaFirestore(novaVenda).catch(() => {
        adicionarVendaFilaOffline(novaVenda);
        setVendasPendentesCount(obterVendasPendentesOffline().length);
      });
    }

    registrarLogAuditoria(
      'Venda com Carrinho Concluída',
      `Venda ${novaVenda.id} com ${novaVenda.itens.length} produto(s) no total de R$ ${novaVenda.valorTotal.toFixed(2)}${descontoAplicado > 0 ? ` | Desconto: R$ ${descontoAplicado.toFixed(2)}` : ''} (${novaVenda.formaPagamento.toUpperCase()}) por ${nomeOperador}`
    );

    // 8. Aplicar novo estoque, limpar carrinho e abrir cupom
    if (formaPagamentoVenda === 'pix' && (configDisplayPix?.ativo || displayUsbConectado)) {
      void publicarPagoNoDisplay({
        lojaId: supermercadoAtual || 'loja_matriz_01',
        valor: valorTotalCarrinho,
        nomeLoja: configDisplayPix?.nomeExibicao || nomeSupermercadoAtivo,
        usarNuvem: Boolean(configDisplayPix?.ativo && supermercadoAtual),
      });
    }
    setEstoque(novoEstoque);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));
    limparCarrinho();
    tocarSomSucessoVenda();
    notificarSincronizacao();

    setModalCarrinhoVisivel(false);
    setVendaCupomVer(novaVenda);

    if (opcoesFiscais?.emitirNfce) {
      handleEmitirNfceParaVenda(novaVenda, opcoesFiscais.cpfNaNota);
    }
    return true;
  };

  // Sales Reversal (Estorno) Handler
  const handleEstornarVenda = (vendaId: string, motivo: string, ignorarChecagemPermissao = false) => {
    if (!ignorarChecagemPermissao && !verificarPermissaoOuAvisar('caixa', 'estornar_venda', 'Estornar Venda')) return;
    const vendaIndex = vendas.findIndex((v) => v.id === vendaId);
    if (vendaIndex === -1) return;

    const venda = vendas[vendaIndex];
    if (venda.status === 'estornada') return;

    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    const nomeOperadorEstorno = opAtivo ? opAtivo.nome : 'Administrador do Supermercado';
    const dataHoraEstorno = `${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

    // 1. Mark sale as estornada
    const novasVendas = [...vendas];
    novasVendas[vendaIndex] = {
      ...venda,
      status: 'estornada',
      dataEstorno: dataHoraEstorno,
      operadorEstornoNome: nomeOperadorEstorno,
      motivoEstorno: motivo,
    };

    // 2. Return sold items back to inventory (pulando itens ilimitados/internos)
    const novoEstoque = [...estoque];
    const itensAtualizadosParaSync: ItemEstoque[] = [];
    venda.itens.forEach((itemVenda) => {
      if (ehProdutoEstoqueIlimitado(itemVenda)) return;
      const idxEst = novoEstoque.findIndex((p) => {
        if (String(p.codigo || '').trim() !== String(itemVenda.codigo || '').trim()) return false;
        if (itemVenda.lote && String(p.lote || '').trim() !== String(itemVenda.lote || '').trim()) return false;
        if (itemVenda.validade && String(p.validade || '').trim() !== String(itemVenda.validade || '').trim()) return false;
        return true;
      });

      if (idxEst !== -1) {
        if (ehProdutoEstoqueIlimitado(novoEstoque[idxEst])) {
          return;
        }
        novoEstoque[idxEst] = {
          ...novoEstoque[idxEst],
          quantidade: Number((Number(novoEstoque[idxEst].quantidade || 0) + Number(itemVenda.quantidade || 0)).toFixed(3)),
        };
        itensAtualizadosParaSync.push(novoEstoque[idxEst]);
      } else {
        const isInternoRestaurado = itemVenda.tipoCadastro === 'interno';
        const novoItem: ItemEstoque = {
          lojaId: supermercadoAtual,
          codigo: itemVenda.codigo,
          codigo_barras: isInternoRestaurado ? undefined : itemVenda.codigo,
          nome: itemVenda.nome,
          quantidade: itemVenda.quantidade,
          lote: itemVenda.lote || 'LOTE_ESTORNO',
          validade: itemVenda.validade || '',
          preco_custo: itemVenda.preco_custo || 0,
          preco_venda: itemVenda.preco_unitario,
          categoria: isInternoRestaurado ? '🍢 Balcão / Adega' : 'Geral',
          tipoCadastro: isInternoRestaurado ? 'interno' : 'padrao',
          estoqueIlimitado: itemVenda.estoqueIlimitado ?? false,
          exclusivoLoja: isInternoRestaurado,
          unidade_medida: 'UN',
          foto: itemVenda.foto,
        };
        novoEstoque.push(novoItem);
        itensAtualizadosParaSync.push(novoItem);
      }
    });

    // 3. Se a venda foi no Fiado, estorna também a compra na caderneta do cliente devedor
    if (venda.formaPagamento === 'fiado' && venda.clienteFiadoId) {
      const novosClientes = clientesDevedores.map((c) => {
        if (c.id !== venda.clienteFiadoId) return c;
        let removeuFallback = false;
        const comprasFiltradas = (c.compras || []).filter((comp) => {
          if (comp.vendaId) return comp.vendaId !== venda.id;
          if (
            !removeuFallback &&
            comp.data === venda.data &&
            comp.hora === venda.hora &&
            Math.abs((comp.valorTotal || 0) - (venda.valorTotal || 0)) < 0.01
          ) {
            removeuFallback = true;
            return false;
          }
          return true;
        });
        const novoSaldo = Number(
          comprasFiltradas.reduce((acc, comp) => acc + Math.max(0, (comp.valorTotal || 0) - (comp.valorPago || 0)), 0).toFixed(2)
        );
        const atualizado: ClienteDevedor = {
          ...c,
          compras: comprasFiltradas,
          saldoDevedorTotal: novoSaldo,
        };
        salvarClienteDevedorFirestore(atualizado);
        return atualizado;
      });
      setClientesDevedores(novosClientes);
      safeLocalStorageSet(`clientes_devedores_${supermercadoAtual}`, JSON.stringify(novosClientes));
    }

    setEstoque(novoEstoque);
    safeLocalStorageSet(`estoque_${supermercadoAtual}`, JSON.stringify(novoEstoque));

    setVendas(novasVendas);
    safeLocalStorageSet(`vendas_${supermercadoAtual}`, JSON.stringify(novasVendas));

    // Vendas marcadas como 'estornada' já são excluídas automaticamente dos cálculos do turno/caixa (status === 'concluida'),
    // portanto não geram sangria duplicada na gaveta de dinheiro.

    salvarVendaFirestore(novasVendas[vendaIndex]).catch(() => {
      adicionarVendaFilaOffline(novasVendas[vendaIndex]);
      setVendasPendentesCount(obterVendasPendentesOffline().length);
    });
    if (venda.nfce?.status === 'autorizado' && venda.nfce?.ref) {
      void handleCancelarNfceParaVenda(
        novasVendas[vendaIndex],
        motivo || 'Venda estornada no PDV (cancelamento fiscal)'
      );
    }
    itensAtualizadosParaSync.forEach((it) => {
      salvarItemEstoqueFirestore(it, supermercadoAtual);
    });

    notificarSincronizacao();
  };

  // Helper para fechar sobreposições de tela cheia antes de abrir uma nova aba
  const fecharPaineisTelaCheia = () => {
    setRelatorioCheioVisivel(false);
    setModalCentralRelatoriosVisivel(false);
    setModalRelatorioVendasVisivel(false);
    setModalGraficosVendasVisivel(false);
    setModalGestaoDeliveryVisivel(false);
    setModalCardapioClienteVisivel(false);
  };

  // Central Única de Relatórios & Desempenho
  const abrirCentralRelatorios = (aba: 'faturamento' | 'vendas' | 'estoque' | 'delivery' = 'faturamento') => {
    fecharMenu();
    if (!verificarPermissaoOuAvisar('relatorios', 'ver_relatorios', 'Ver Central de Relatórios')) return;
    fecharPaineisTelaCheia();
    setAbaRelatorioInicial(aba);
    setModalCentralRelatoriosVisivel(true);
  };

  const abrirRelatorioVendas = () => {
    fecharMenu();
    if (!verificarPermissaoOuAvisar('relatorios', 'ver_relatorios', 'Ver Histórico de Vendas & Cupons')) return;
    fecharPaineisTelaCheia();
    setModalRelatorioVendasVisivel(true);
  };

  const abrirGraficosVendas = () => {
    fecharMenu();
    if (!verificarPermissaoOuAvisar('graficos', 'ver_graficos', 'Ver Gráficos de Lucro & Faturamento')) return;
    fecharPaineisTelaCheia();
    setModalGraficosVendasVisivel(true);
  };

  // Funções do Delivery (Extensão Paga do PDV)
  const abrirGestaoDelivery = () => {
    if (!temPermissaoLoja('delivery')) {
      alert('🔒 Extensão Delivery não contratada para esta loja.\n\nO módulo de Delivery & Cardápio Digital é uma extensão adicional do PDV. Solicite a ativação com a administração do aplicativo.');
      return;
    }
    if (!temPermissaoOperador('gerenciar_delivery', 'delivery')) {
      alert('⚠️ Seu perfil de operador não possui permissão para acessar a Gestão de Delivery.');
      return;
    }
    fecharMenu();
    fecharPaineisTelaCheia();
    setModalGestaoDeliveryVisivel(true);
  };

  const abrirCardapioCliente = () => {
    if (!temPermissaoLoja('delivery')) {
      alert('🔒 Extensão Delivery não contratada para esta loja.');
      return;
    }
    fecharMenu();
    fecharPaineisTelaCheia();
    setModalCardapioClienteVisivel(true);
  };

  const handleSalvarConfigDelivery = (novaConfig: ConfiguracaoDelivery) => {
    const configFinal: ConfiguracaoDelivery = {
      ...novaConfig,
      permitirVendaSemEstoque: novaConfig.permitirVendaSemEstoque ?? configDelivery.permitirVendaSemEstoque,
      botoesOcultosPdv: novaConfig.botoesOcultosPdv ?? configDelivery.botoesOcultosPdv,
    };
    setConfigDelivery(configFinal);
    const storeId = supermercadoAtual || 'loja_matriz_01';
    safeLocalStorageSet(`config_delivery_${storeId}`, JSON.stringify(configFinal));
    salvarConfigDeliveryFirestore(storeId, configFinal);
    const lojaObj = listaSupermercados.find((l) => l.id === storeId);
    if (lojaObj?.slug && lojaObj.slug !== storeId) {
      safeLocalStorageSet(`config_delivery_${lojaObj.slug}`, JSON.stringify(configFinal));
      salvarConfigDeliveryFirestore(lojaObj.slug, configFinal, { espelharLoja: false });
    }

    // Espelha taxas_bairro e endereço da loja também no objeto da loja em memória/localStorage
    const endObj = configFinal.enderecoLoja;
    const enderecoFormatado =
      endObj && (endObj.rua || endObj.bairro || endObj.cidade)
        ? [[endObj.rua, endObj.numero].filter(Boolean).join(', '), endObj.bairro, endObj.cidade]
            .filter(Boolean)
            .join(' - ')
        : undefined;
    if (Array.isArray(configFinal.taxasBairro) || enderecoFormatado || endObj?.cidade) {
      setListaSupermercados((prev) => {
        const atualizada = prev.map((l) =>
          l.id === storeId || (lojaObj?.slug && l.slug === lojaObj.slug)
            ? {
                ...l,
                ...(Array.isArray(configFinal.taxasBairro) ? { taxas_bairro: configFinal.taxasBairro } : {}),
                ...(enderecoFormatado ? { endereco: enderecoFormatado } : {}),
                ...(endObj?.cidade ? { cidade: endObj.cidade } : {}),
                taxa_entrega: configFinal.taxaEntregaFixa,
                tempo_estimado_entrega: `${configFinal.tempoMinimoMinutos || 25}-${configFinal.tempoMaximoMinutos || 45} min`,
              }
            : l
        );
        safeLocalStorageSet('lista_supermercados_app', JSON.stringify(atualizada));
        return atualizada;
      });
    }
    notificarSincronizacao();
  };

  const gerarTokenMotoboySeguro = () => {
    try {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      return 'mto_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return 'mto_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
    }
  };

  const handleAtualizarStatusPedidoDelivery = (
    pedidoId: string,
    novoStatus: StatusPedidoDelivery,
    motivo?: string,
    pedidoOverride?: PedidoDelivery
  ) => {
    // Interrompe imediatamente o toque do sino assim que o pedido for aceito ou movimentado
    pararAlertaNovoPedidoDelivery();

    const pedidoAlvo =
      pedidoOverride ||
      pedidosDelivery.find((p) => p.id === pedidoId) ||
      (pedidoMotoboyRemoto?.id === pedidoId ? pedidoMotoboyRemoto : undefined);
    if (!pedidoAlvo) return;

    const storeId = pedidoAlvo.lojaId || supermercadoAtual || 'loja_matriz_01';

    // Se o pedido está sendo aceito (passando de pendente para em_separacao), valida se há estoque suficiente ANTES de aceitar e baixa em ordem FEFO
    if (pedidoAlvo.status === 'pendente' && novoStatus === 'em_separacao') {
      const hojeIso = obterDataLocalISO();
      const itensSemEstoque: string[] = [];
      (pedidoAlvo.itens || []).forEach((it) => {
        const itensParaValidar =
          Array.isArray(it.itensCombo) && it.itensCombo.length > 0
            ? it.itensCombo.map((ic) => ({
                codigo: ic.codigo,
                nome: ic.nome,
                quantidade: Math.max(1, Number(ic.quantidade) || 1) * Math.max(0, Number(it.quantidade) || 0),
              }))
            : [{ codigo: it.codigo, nome: it.nome, quantidade: Math.max(0, Number(it.quantidade) || 0) }];

        itensParaValidar.forEach((alvoItem) => {
          const codAlvo = String(alvoItem.codigo || '').trim();
          const nomeAlvo = String(alvoItem.nome || '').trim().toLowerCase();
          const qtdPedida = Math.max(0, Number(alvoItem.quantidade) || 0);
          if (qtdPedida <= 0) return;

          const lotesDoItem = estoque.filter((e) => {
            const bateIdentificador =
              (codAlvo && String(e.codigo || '').trim() === codAlvo) ||
              (!codAlvo && nomeAlvo && String(e.nome || '').trim().toLowerCase() === nomeAlvo);
            if (!bateIdentificador) return false;
            const isIlim = ehProdutoEstoqueIlimitado(e);
            if (!isIlim && e.validade && e.validade < hojeIso) return false;
            return true;
          });
          const isIlimitado = lotesDoItem.some((e) => ehProdutoEstoqueIlimitado(e));
          if (isIlimitado) return;

          const saldoDisponivel = lotesDoItem.reduce(
            (acc, e) => acc + Math.max(0, Number(e.quantidade) || 0),
            0
          );
          if (saldoDisponivel < qtdPedida) {
            itensSemEstoque.push(`• ${alvoItem.nome}: pedido solicita ${qtdPedida} un, mas há apenas ${saldoDisponivel} un válidos em estoque.`);
          }
        });
      });

      if (itensSemEstoque.length > 0) {
        alert(
          `🚫 BLOQUEADO: Não é possível aceitar o Pedido #${pedidoAlvo.numeroPedido} por falta de estoque!\n\n` +
          itensSemEstoque.join('\n') +
          `\n\nCancele este pedido ou faça a reposição no estoque antes de aceitar.`
        );
        return;
      }

      let novoEstoque = [...estoque];
      const loteRealPorItem = new Map<number, { lote?: string; validade?: string }>();
      const itensAtualizarMap = new Map<string, ItemEstoque>();
      const itensExcluirMap = new Map<string, ItemEstoque>();
      const chaveLoteDelivery = (e: Pick<ItemEstoque, 'codigo' | 'validade' | 'lote'>) =>
        `${String(e.codigo || '').trim()}_${String(e.validade || '').trim()}_${String(e.lote || '').trim()}`;

      pedidoAlvo.itens.forEach((it, itemIdx) => {
        const itensParaAbater =
          Array.isArray(it.itensCombo) && it.itensCombo.length > 0
            ? it.itensCombo.map((ic) => ({
                codigo: ic.codigo,
                nome: ic.nome,
                quantidade: Math.max(1, Number(ic.quantidade) || 1) * Math.max(0, Number(it.quantidade) || 0),
              }))
            : [{ codigo: it.codigo, nome: it.nome, quantidade: Math.max(0, Number(it.quantidade) || 0) }];

        itensParaAbater.forEach((alvoAbate) => {
          const codAlvo = String(alvoAbate.codigo || '').trim();
          const nomeAlvo = String(alvoAbate.nome || '').trim().toLowerCase();
          const qtdRestanteAbater = Number(alvoAbate.quantidade) || 0;
          if (qtdRestanteAbater <= 0) return;

          const {
            novoEstoque: estoqueAposDelivery,
            itensAtualizar,
            itensExcluir,
            primeiroLoteUsado,
          } = aplicarBaixaFefoProduto(
            novoEstoque,
            { codigo: codAlvo, nome: nomeAlvo, ignorarVencidos: true, hojeIso },
            qtdRestanteAbater,
            permitirVendaSemEstoque
          );
          novoEstoque = estoqueAposDelivery;
          if (primeiroLoteUsado && !loteRealPorItem.has(itemIdx)) {
            loteRealPorItem.set(itemIdx, primeiroLoteUsado);
          }
          itensAtualizar.forEach((itemAt) => {
            const k = chaveLoteDelivery(itemAt);
            itensExcluirMap.delete(k);
            itensAtualizarMap.set(k, itemAt);
          });
          itensExcluir.forEach((itemEx) => {
            const k = chaveLoteDelivery(itemEx);
            itensAtualizarMap.delete(k);
            itensExcluirMap.set(k, itemEx);
          });
        });
      });

      itensExcluirMap.forEach((e) => {
        excluirItemEstoqueFirestore(e.codigo, e.validade, e.lote, storeId).catch(() => {});
      });
      itensAtualizarMap.forEach((e) => {
        salvarItemEstoqueFirestore(e, storeId).catch(() => {});
      });

      setEstoque(novoEstoque);
      safeLocalStorageSet(`estoque_${storeId}`, JSON.stringify(novoEstoque));

      // Incrementa quantidadeVendida das promoções limitadas para encerrar automaticamente quando acabar
      const promosPedido = new Map<string, number>();
      (pedidoAlvo.itens || []).forEach((it) => {
        const pId =
          it.promoId ||
          (String(it.codigo || '').startsWith('COMBO_')
            ? String(it.codigo).slice('COMBO_'.length)
            : '');
        if (pId) {
          promosPedido.set(pId, (promosPedido.get(pId) || 0) + Math.max(1, Number(it.quantidade) || 1));
        }
      });
      if (promosPedido.size > 0 && Array.isArray(configDelivery.promocoesBanner) && configDelivery.promocoesBanner.length > 0) {
        let alterouPromo = false;
        const novasPromos = configDelivery.promocoesBanner.map((p) => {
          const qtdVendidaAgora = promosPedido.get(p.id);
          if (!qtdVendidaAgora) return p;
          alterouPromo = true;
          return {
            ...p,
            quantidadeVendida: Math.max(0, Number(p.quantidadeVendida) || 0) + qtdVendidaAgora,
          };
        });
        if (alterouPromo) {
          handleSalvarConfigDelivery({
            ...configDelivery,
            promocoesBanner: novasPromos,
          });
        }
      }

      // Registra a venda oficial no histórico e no caixa
      const agora = new Date();
      const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
      const opId = opAtivo?.id || operadorAtivoId || 'op_delivery';
      const opNome = opAtivo?.nome || 'Operador';

      const novaVenda: Venda = {
        id: `ven_${pedidoAlvo.id}`,
        lojaId: storeId,
        data: obterDataLocalISO(agora),
        hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        timestamp: agora.getTime(),
        operadorId: opId,
        operadorNome: `${opNome} (Delivery)`,
        itens: pedidoAlvo.itens.map((it, itemIdx) => {
          const loteReal = loteRealPorItem.get(itemIdx);
          return {
            codigo: it.codigo,
            nome: it.nome,
            quantidade: it.quantidade,
            preco_unitario: it.preco_unitario,
            preco_custo: it.preco_custo,
            subtotal: it.subtotal,
            lote: loteReal?.lote || it.lote,
            validade: loteReal?.validade || it.validade,
            foto: it.foto,
          };
        }),
        valorTotal: pedidoAlvo.valorTotal,
        formaPagamento: pedidoAlvo.formaPagamento === 'cartao_credito' ? 'cartao_credito' :
                        pedidoAlvo.formaPagamento === 'cartao_debito' ? 'cartao_debito' :
                        pedidoAlvo.formaPagamento === 'dinheiro' ? 'dinheiro' : 'pix',
        status: 'concluida',
        origem: 'delivery',
        taxaEntrega: pedidoAlvo.taxaEntrega,
        pedidoDeliveryId: pedidoAlvo.id,
      };

      const novasVendas = [novaVenda, ...vendas];
      setVendas(novasVendas);
      safeLocalStorageSet(`vendas_${storeId}`, JSON.stringify(novasVendas));
      salvarVendaFirestore(novaVenda).catch(() => {
        adicionarVendaFilaOffline(novaVenda);
        setVendasPendentesCount(obterVendasPendentesOffline().length);
      });

      // Emissão automática de NFC-e no Delivery (somente se a loja tiver habilitado o módulo fiscal)
      const lojaDeliveryObj = listaSupermercados.find((l) => l.id === storeId) || null;
      if (lojaDeliveryObj?.configFiscal?.habilitado && lojaDeliveryObj?.configFiscal?.emitirAutomaticoNoPdv) {
        handleEmitirNfceParaVenda(novaVenda).catch((err) => {
          console.warn('Falha na emissão automática de NFC-e para pedido Delivery:', err);
        });
      }

      // Se houver sessão de caixa aberta, registra a movimentação
      if (sessaoCaixaAtiva) {
        const novaMov: MovimentacaoCaixa = {
          id: `mov_del_${Date.now()}`,
          lojaId: storeId,
          sessaoId: sessaoCaixaAtiva.id,
          tipo: 'venda',
          valor: pedidoAlvo.valorTotal,
          descricao: `Pedido Delivery #${pedidoAlvo.numeroPedido} (${pedidoAlvo.cliente.nome})`,
          operadorId: opId,
          operadorNome: opNome,
          dataHora: agora.toISOString(),
        };
        const novasMovs = [...movimentacoesCaixa, novaMov];
        setMovimentacoesCaixa(novasMovs);
        safeLocalStorageSet(`movimentacoes_caixa_${storeId}`, JSON.stringify(novasMovs));
      }

      tocarSomSucessoVenda();
    }

    // Se o pedido foi cancelado após ter sido aceito, devolve ao estoque (sem duplicar caso já exista venda para estornar)
    if (novoStatus === 'cancelado' && (pedidoAlvo.status === 'em_separacao' || pedidoAlvo.status === 'pronto' || pedidoAlvo.status === 'saiu_para_entrega')) {
      const vendaCorrespondente = vendas.find(
        (v) =>
          v.pedidoDeliveryId === pedidoAlvo.id ||
          v.id === `ven_del_${storeId}_${pedidoAlvo.numeroPedido}` ||
          v.id === `ven_del_${pedidoAlvo.numeroPedido}`
      );
      if (vendaCorrespondente) {
        handleEstornarVenda(vendaCorrespondente.id, motivo || 'Cancelamento no painel de delivery', true);
      } else {
        const novoEstoque = [...estoque];
        pedidoAlvo.itens.forEach((it) => {
          const idx = novoEstoque.findIndex(
            (e) => e.codigo === it.codigo && (!it.lote || e.lote === it.lote)
          );
          if (idx !== -1) {
            if (!ehProdutoEstoqueIlimitado(novoEstoque[idx])) {
              novoEstoque[idx] = { ...novoEstoque[idx], quantidade: (Number(novoEstoque[idx].quantidade) || 0) + (Number(it.quantidade) || 0) };
              salvarItemEstoqueFirestore(novoEstoque[idx], storeId);
            }
          } else {
            const loteRestaurado: ItemEstoque = {
              codigo: it.codigo,
              nome: it.nome,
              quantidade: Number(it.quantidade) || 1,
              lote: it.lote || 'L-DEV',
              validade: it.validade || '2027-12-31',
              preco_custo: Number(it.preco_custo) || 0,
              preco_venda: Number(it.preco_unitario) || 0,
              foto: it.foto,
              tipoCadastro: 'padrao',
            };
            novoEstoque.push(loteRestaurado);
            salvarItemEstoqueFirestore(loteRestaurado, storeId);
          }
        });
        setEstoque(novoEstoque);
        safeLocalStorageSet(`estoque_${storeId}`, JSON.stringify(novoEstoque));
      }
    }

    const agoraTs = Date.now();
    if (novoStatus === 'entregue') {
      try {
        localStorage.setItem(`motoboy_entregue_ts_${pedidoAlvo.id}`, String(agoraTs));
      } catch {}
    }

    const tokenEmCache = (() => {
      try {
        const raw = localStorage.getItem(`motoboy_pedido_${pedidoAlvo.numeroPedido}`);
        if (raw) {
          const parsed = JSON.parse(raw) as PedidoDelivery;
          if (
            parsed?.motoboyToken &&
            (!parsed.motoboyTokenExpiraEm || parsed.motoboyTokenExpiraEm > Date.now())
          ) {
            return parsed;
          }
        }
      } catch {}
      return null;
    })();

    const motoboyTokenGerado =
      pedidoAlvo.motoboyToken ||
      tokenEmCache?.motoboyToken ||
      (novoStatus === 'saiu_para_entrega' ? gerarTokenMotoboySeguro() : undefined);
    const motoboyTokenExpiraEm =
      pedidoAlvo.motoboyTokenExpiraEm ||
      tokenEmCache?.motoboyTokenExpiraEm ||
      (novoStatus === 'saiu_para_entrega' ? Date.now() + 12 * 60 * 60 * 1000 : undefined);

    const pedidoAtualizadoParaSync: PedidoDelivery = {
      ...pedidoAlvo,
      lojaId: pedidoAlvo.lojaId || storeId,
      status: novoStatus,
      motivoCancelamento: motivo || pedidoAlvo.motivoCancelamento,
      ...(motoboyTokenGerado ? { motoboyToken: motoboyTokenGerado } : {}),
      ...(motoboyTokenExpiraEm ? { motoboyTokenExpiraEm } : {}),
      ...(novoStatus === 'entregue' ? { entregueEmTimestamp: agoraTs } : {}),
    };

    try {
      localStorage.setItem(`motoboy_pedido_${pedidoAlvo.numeroPedido}`, JSON.stringify(pedidoAtualizadoParaSync));
    } catch {}

    const jaExisteNaLista = pedidosDelivery.some((p) => p.id === pedidoId);
    const novosPedidos = jaExisteNaLista
      ? pedidosDelivery.map((p) => (p.id === pedidoId ? pedidoAtualizadoParaSync : p))
      : [pedidoAtualizadoParaSync, ...pedidosDelivery];

    setPedidosDelivery(novosPedidos);
    safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(novosPedidos));
    if (pedidoMotoboyRemoto?.id === pedidoId) {
      setPedidoMotoboyRemoto(pedidoAtualizadoParaSync);
    }
    salvarPedidoDeliveryFirestore(pedidoAtualizadoParaSync);
    void (async () => {
      for (let tentativa = 1; tentativa <= 3; tentativa++) {
        try {
          const resStatus = await atualizarStatusPedidoServidor(pedidoAtualizadoParaSync);
          if (resStatus?.ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 700 * tentativa));
      }
    })();
    if (motoboyTokenGerado) {
      const expiraToken = motoboyTokenExpiraEm || Date.now() + 12 * 60 * 60 * 1000;
      void (async () => {
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          try {
            const res = await registrarTokenMotoboyServidor(
              pedidoAtualizadoParaSync,
              motoboyTokenGerado,
              expiraToken
            );
            if (res?.ok) return;
          } catch {}
          await new Promise((r) => setTimeout(r, 700 * tentativa));
        }
      })();
    }
    notificarSincronizacao();
    if (novoStatus === 'entregue') {
      tocarSomEntregaFinalizadaMotoboy();
    }
  };
  handleAtualizarStatusPedidoDeliveryRef.current = handleAtualizarStatusPedidoDelivery;

  const handleAtualizarPedidoLocal = (pedidoAtualizado: PedidoDelivery) => {
    const storeId = pedidoAtualizado.lojaId || supermercadoAtual || 'loja_matriz_01';
    const lista = pedidosDelivery.some((p) => p.id === pedidoAtualizado.id)
      ? pedidosDelivery.map((p) => (p.id === pedidoAtualizado.id ? pedidoAtualizado : p))
      : [pedidoAtualizado, ...pedidosDelivery];
    setPedidosDelivery(lista);
    safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(lista));
    if (pedidoMotoboyRemoto?.id === pedidoAtualizado.id) {
      setPedidoMotoboyRemoto(pedidoAtualizado);
    }
    salvarPedidoDeliveryFirestore(pedidoAtualizado);
  };

  const handleRemoverItemPedidoDelivery = (
    pedidoId: string,
    indiceItem: number,
    motivo: string = 'Item indisponível no estoque físico'
  ) => {
    const pedidoAlvo = pedidosDelivery.find((p) => p.id === pedidoId);
    if (!pedidoAlvo) return;
    const storeId = pedidoAlvo.lojaId || supermercadoAtual || 'loja_matriz_01';

    const itensAtuais = [...(pedidoAlvo.itens || [])];
    if (indiceItem < 0 || indiceItem >= itensAtuais.length) return;

    const itemRemovido = itensAtuais[indiceItem];
    itensAtuais.splice(indiceItem, 1);

    // Se todos os itens foram removidos, cancela o pedido
    if (itensAtuais.length === 0) {
      handleAtualizarStatusPedidoDelivery(
        pedidoId,
        'cancelado',
        `Todos os itens estavam indisponíveis. Último removido: ${itemRemovido.nome}`
      );
      return;
    }

    const novoSubtotal = Number(itensAtuais.reduce((acc, cur) => acc + (Number(cur.subtotal) || 0), 0).toFixed(2));
    const novoValorTotal = Number((novoSubtotal + (Number(pedidoAlvo.taxaEntrega) || 0)).toFixed(2));

    // Se o pedido já havia sido aceito (estoque já abatido e venda criada), devolve item removido e ajusta venda
    if (pedidoAlvo.status === 'em_separacao' || pedidoAlvo.status === 'pronto' || pedidoAlvo.status === 'saiu_para_entrega') {
      const novoEstoque = [...estoque];
      const idxEst = novoEstoque.findIndex(
        (e) =>
          String(e.codigo || '').trim() === String(itemRemovido.codigo || '').trim() &&
          (!itemRemovido.lote || String(e.lote || '').trim() === String(itemRemovido.lote || '').trim())
      );
      if (idxEst !== -1) {
        if (!ehProdutoEstoqueIlimitado(novoEstoque[idxEst])) {
          novoEstoque[idxEst] = {
            ...novoEstoque[idxEst],
            quantidade: Number(((Number(novoEstoque[idxEst].quantidade) || 0) + (Number(itemRemovido.quantidade) || 0)).toFixed(3)),
          };
          salvarItemEstoqueFirestore(novoEstoque[idxEst], storeId);
        }
      } else {
        const loteRestaurado: ItemEstoque = {
          lojaId: storeId,
          codigo: itemRemovido.codigo,
          codigo_barras: itemRemovido.codigo,
          nome: itemRemovido.nome,
          quantidade: Number(itemRemovido.quantidade) || 1,
          lote: itemRemovido.lote || 'L-DEV',
          validade: itemRemovido.validade || '2027-12-31',
          preco_custo: Number(itemRemovido.preco_custo) || 0,
          preco_venda: Number(itemRemovido.preco_unitario) || 0,
          foto: itemRemovido.foto,
          tipoCadastro: 'padrao',
        };
        novoEstoque.push(loteRestaurado);
        salvarItemEstoqueFirestore(loteRestaurado, storeId);
      }
      setEstoque(novoEstoque);
      safeLocalStorageSet(`estoque_${storeId}`, JSON.stringify(novoEstoque));

      const vendaCorrespondente = vendas.find(
        (v) =>
          v.pedidoDeliveryId === pedidoAlvo.id ||
          v.id === `ven_del_${storeId}_${pedidoAlvo.numeroPedido}` ||
          v.id === `ven_del_${pedidoAlvo.numeroPedido}`
      );
      if (vendaCorrespondente) {
        const vendaAtualizada: Venda = {
          ...vendaCorrespondente,
          itens: itensAtuais.map((it) => ({
            codigo: it.codigo,
            nome: it.nome,
            quantidade: it.quantidade,
            preco_unitario: it.preco_unitario,
            preco_custo: it.preco_custo,
            subtotal: it.subtotal,
            lote: it.lote,
            validade: it.validade,
            foto: it.foto,
          })),
          valorTotal: novoValorTotal,
        };
        const novasVendas = vendas.map((v) => (v.id === vendaAtualizada.id ? vendaAtualizada : v));
        setVendas(novasVendas);
        safeLocalStorageSet(`vendas_${storeId}`, JSON.stringify(novasVendas));
        salvarVendaFirestore(vendaAtualizada).catch(() => {
          adicionarVendaFilaOffline(vendaAtualizada);
          setVendasPendentesCount(obterVendasPendentesOffline().length);
        });
      }
    }

    let pedidoAtualizado: PedidoDelivery | null = null;
    const novosPedidos = pedidosDelivery.map((p) => {
      if (p.id === pedidoId) {
        pedidoAtualizado = {
          ...p,
          itens: itensAtuais,
          subtotal: novoSubtotal,
          valorTotal: novoValorTotal,
          observacao: p.observacao
            ? `${p.observacao} | [Aviso Loja]: ${itemRemovido.nome} indisponível (${motivo}).`
            : `[Aviso Loja]: ${itemRemovido.nome} indisponível (${motivo}).`,
        };
        try {
          localStorage.setItem(`motoboy_pedido_${p.numeroPedido}`, JSON.stringify(pedidoAtualizado));
        } catch {}
        return pedidoAtualizado;
      }
      return p;
    });

    setPedidosDelivery(novosPedidos);
    safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(novosPedidos));
    if (pedidoAtualizado) {
      salvarPedidoDeliveryFirestore(pedidoAtualizado);
    }
    notificarSincronizacao();
  };

  const handleConfirmarEntregaPin = async (
    pedidoId: string,
    pinDigitado: string
  ): Promise<{ ok: boolean; erro?: string }> => {
    let pedidoAlvo: PedidoDelivery | undefined =
      (pedidoMotoboyRemoto?.id === pedidoId ? pedidoMotoboyRemoto : undefined) ||
      pedidosDelivery.find((p) => p.id === pedidoId);

    if (!pedidoAlvo && motoboyPedidoParam) {
      try {
        const salvo = localStorage.getItem(`motoboy_pedido_${motoboyPedidoParam}`);
        if (salvo) {
          const parsed = JSON.parse(salvo) as PedidoDelivery;
          if (parsed?.id === pedidoId) pedidoAlvo = parsed;
        }
      } catch {}
    }

    const tokenMotoboyEfetivo = motoboyTokenParam || pedidoAlvo?.motoboyToken || '';
    if (isMotoboyRoute && tokenMotoboyEfetivo) {
      const numeroRef = String(pedidoAlvo?.numeroPedido || motoboyPedidoParam || '');
      const resSrv = await confirmarPinEntregaMotoboyServidor(
        pedidoId,
        numeroRef,
        tokenMotoboyEfetivo,
        pinDigitado
      );
      if (!resSrv.fallbackLocal) {
        if (resSrv.sucesso) {
          const agoraTs = resSrv.pedido?.entregueEmTimestamp || Date.now();
          try {
            localStorage.setItem(`motoboy_entregue_ts_${pedidoId}`, String(agoraTs));
          } catch {}
          if (resSrv.pedido) {
            setPedidoMotoboyRemoto(resSrv.pedido);
            try {
              localStorage.setItem(
                `motoboy_pedido_${resSrv.pedido.numeroPedido}`,
                JSON.stringify(resSrv.pedido)
              );
              if (resSrv.pedido.motoboyToken) {
                localStorage.setItem(
                  `motoboy_token_sessao_${resSrv.pedido.numeroPedido}`,
                  resSrv.pedido.motoboyToken
                );
              }
            } catch {}
          }
          tocarSomEntregaFinalizadaMotoboy();
          return { ok: true };
        }
        if (pedidoAlvo && typeof resSrv.tentativasPinEntrega === 'number') {
          const atualizadoFalha: PedidoDelivery = {
            ...pedidoAlvo,
            tentativasPinEntrega: resSrv.tentativasPinEntrega,
            pinBloqueado: Boolean(resSrv.bloqueado),
          };
          setPedidoMotoboyRemoto(atualizadoFalha);
        }
        return { ok: false, erro: resSrv.erro || 'PIN incorreto!' };
      }
    }

    if (!pedidoAlvo) return { ok: false, erro: 'Pedido não encontrado.' };
    if (pedidoAlvo.status === 'cancelado') {
      return { ok: false, erro: 'Este pedido foi cancelado pela loja e não pode ser entregue.' };
    }
    if (pedidoAlvo.status === 'pendente') {
      return { ok: false, erro: 'Este pedido ainda aguarda aceite da loja.' };
    }
    if (pedidoAlvo.pinBloqueado || (pedidoAlvo.tentativasPinEntrega || 0) >= 5) {
      return { ok: false, erro: 'PIN bloqueado após 5 tentativas incorretas.' };
    }

    const storeId = pedidoAlvo.lojaId || supermercadoAtual || 'loja_matriz_01';

    // Confere o PIN (máx. 5 tentativas para impedir força bruta)
    if (String(pedidoAlvo.codigoEntregaPin || '').trim() !== pinDigitado.trim()) {
      const novasTentativas = (pedidoAlvo.tentativasPinEntrega || 0) + 1;
      const pinBloqueado = novasTentativas >= 5;
      const pedidoFalhaSync: PedidoDelivery = {
        ...pedidoAlvo,
        tentativasPinEntrega: novasTentativas,
        pinBloqueado,
      };
      const listaAtualizada = pedidosDelivery.some((p) => p.id === pedidoId)
        ? pedidosDelivery.map((p) => (p.id === pedidoId ? pedidoFalhaSync : p))
        : pedidosDelivery;
      setPedidosDelivery(listaAtualizada);
      safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(listaAtualizada));
      if (pedidoMotoboyRemoto?.id === pedidoId) {
        setPedidoMotoboyRemoto(pedidoFalhaSync);
      }
      try {
        localStorage.setItem(`motoboy_pedido_${pedidoFalhaSync.numeroPedido}`, JSON.stringify(pedidoFalhaSync));
      } catch {}
      salvarPedidoDeliveryFirestore(pedidoFalhaSync);
      return {
        ok: false,
        erro: pinBloqueado
          ? 'Limite de 5 tentativas excedido. PIN bloqueado.'
          : `PIN incorreto (${novasTentativas}/5).`,
      };
    }

    const agora = new Date();
    const agoraTs = agora.getTime();
    try {
      localStorage.setItem(`motoboy_entregue_ts_${pedidoAlvo.id}`, String(agoraTs));
    } catch {}

    const pedidoAtualizadoParaSync: PedidoDelivery = {
      ...pedidoAlvo,
      lojaId: pedidoAlvo.lojaId || storeId,
      status: 'entregue' as StatusPedidoDelivery,
      dataFinalizacao: obterDataLocalISO(agora),
      horaFinalizacao: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      entregueEmTimestamp: agoraTs,
    };

    try {
      localStorage.setItem(`motoboy_pedido_${pedidoAtualizadoParaSync.numeroPedido}`, JSON.stringify(pedidoAtualizadoParaSync));
    } catch {}

    const novosPedidos = pedidosDelivery.some((p) => p.id === pedidoId)
      ? pedidosDelivery.map((p) => (p.id === pedidoId ? pedidoAtualizadoParaSync : p))
      : pedidosDelivery;

    setPedidosDelivery(novosPedidos);
    safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(novosPedidos));
    if (pedidoMotoboyRemoto?.id === pedidoId) {
      setPedidoMotoboyRemoto(pedidoAtualizadoParaSync);
    }
    salvarPedidoDeliveryFirestore(pedidoAtualizadoParaSync);
    void (async () => {
      for (let tentativa = 1; tentativa <= 3; tentativa++) {
        try {
          const resStatus = await atualizarStatusPedidoServidor(pedidoAtualizadoParaSync);
          if (resStatus?.ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 700 * tentativa));
      }
    })();
    notificarSincronizacao();
    tocarSomEntregaFinalizadaMotoboy();
    return { ok: true };
  };

  const handleCriarPedidoCliente = (
    novoPedido: PedidoDelivery,
    opcoes?: { jaSalvoServidor?: boolean }
  ) => {
    const storeId = novoPedido.lojaId || supermercadoAtual || 'loja_matriz_01';
    const pedidoFinal: PedidoDelivery = {
      ...novoPedido,
      lojaId: storeId,
    };

    if (!opcoes?.jaSalvoServidor) {
      salvarPedidoDeliveryFirestore(pedidoFinal);
    }

    // No cardápio público (?loja=slug), nunca grava lista completa da loja nem dispara som de alerta/impressão
    if (isModoCliente) {
      return;
    }

    // Mescla com a lista mais recente do localStorage para não perder pedidos simultâneos
    let basePedidos = pedidosDelivery;
    try {
      const salvosNoStorage = localStorage.getItem(`pedidos_delivery_${storeId}`);
      if (salvosNoStorage) {
        const parsed = JSON.parse(salvosNoStorage);
        if (Array.isArray(parsed)) {
          basePedidos = parsed;
        }
      }
    } catch {}

    const semDuplicado = basePedidos.filter((p) => p.id !== pedidoFinal.id);
    const novos = [pedidoFinal, ...semDuplicado];

    pedidosPendentesConhecidosRef.current.add(pedidoFinal.id);
    setPedidosDelivery(novos);
    safeLocalStorageSet(`pedidos_delivery_${storeId}`, JSON.stringify(novos));
    notificarSincronizacao();

    // O toque de novo pedido, aceite automático e impressão são EXCLUSIVOS da tela do LOJISTA/CAIXA.
    tocarAlertaNovoPedidoDelivery(configDelivery.repeticoesAlerta ?? 3);
    if (configDelivery.aceitarAutomatico) {
      handleAtualizarStatusPedidoDelivery(pedidoFinal.id, 'em_separacao', undefined, pedidoFinal);
    }
    if (configDelivery.imprimirAutomatico) {
      const lojaAtualObj = listaSupermercados.find((l) => l.id === storeId) || null;
      try {
        imprimirComandaPedidoDelivery(pedidoFinal, lojaAtualObj, configDelivery.larguraImpressao || '80mm');
      } catch (e) {
        console.warn('Erro ao disparar impressão automática de comanda:', e);
      }
    }
  };

  // Low Stock & Reorder Threshold Handler
  const alterarLimiarEstoque = (novoValor: number) => {
    const val = Math.max(1, Math.floor(novoValor));
    setLimiarEstoqueMinimo(val);
    const currentStoreId = localStorage.getItem('supermercadoAtualId') || 'loja_matriz_01';
    safeLocalStorageSet(`limiar_estoque_minimo_${currentStoreId}`, String(val));
  };

  // Quick Reorder Helper (Pre-populates new stock batch modal from notification center)
  const abrirReposicaoProduto = (prod: {
    codigo: string;
    nome: string;
    preco_custo?: number;
    preco_venda?: number;
    foto?: string;
    marca?: string;
    categoria?: string;
  }) => {
    setModalNotificacoesVisivel(false);
    fecharMenu();
    setCodigoEditando(null);
    setCadCod(prod.codigo);
    setCadNome(prod.nome);
    const cat = catalogoGlobal.find((c) => c.codigo === prod.codigo);
    setCadMarca(prod.marca || cat?.marca || '');
    setCadCategoria(prod.categoria || cat?.categoria || '');
    setFotoTemp(prod.foto || cat?.imagem || '');
    setCadQtd('10');
    setCadLote('');
    setCadVal('');
    setCadCusto(prod.preco_custo ? String(prod.preco_custo) : '');
    setCadPreco(prod.preco_venda ? String(prod.preco_venda) : '');
    setMsgCad(
      <span style={{ color: 'var(--primario)', fontWeight: 600 }}>
        📦 Adicionando novo lote de reposição para: {prod.nome}
      </span>
    );
    setModalCadastroVisivel(true);
  };

  const nomeOperadorSessao = useMemo(() => {
    const opAtivo = listaOperadores.find((op) => op.id === operadorAtivoId);
    if (opAtivo?.nome) return opAtivo.nome;
    return perfilAtivo === 'dona_app' ? 'Dona do App' : 'Administrador';
  }, [listaOperadores, operadorAtivoId, perfilAtivo]);

  const handleSalvarDespesasLoja = async (itensSalvar: DespesaLoja[]) => {
    if (!itensSalvar || itensSalvar.length === 0) return;

    const listaAtualizada = [...despesasLoja];
    const ehAtualizacaoExistente =
      itensSalvar.length === 1 && listaAtualizada.some((d) => d.id === itensSalvar[0].id);

    itensSalvar.forEach((item) => {
      const idx = listaAtualizada.findIndex((d) => d.id === item.id);
      if (idx !== -1) {
        listaAtualizada[idx] = item;
      } else {
        listaAtualizada.unshift(item);
      }
    });

    setDespesasLoja(listaAtualizada);
    safeLocalStorageSet(`despesas_loja_${supermercadoAtual}`, serializarDespesasParaCacheLocal(listaAtualizada));
    notificarSincronizacao();

    await Promise.all(itensSalvar.map((item) => salvarDespesaLojaFirestore(item)));

    const primeiro = itensSalvar[0];
    registrarLogAuditoria(
      ehAtualizacaoExistente ? 'Atualização Despesa/Boleto' : 'Cadastro Despesa/Boleto',
      `${primeiro.tipo === 'boleto' ? 'Boleto' : 'Despesa'}: ${primeiro.descricao}` +
        (itensSalvar.length > 1
          ? ` (${itensSalvar.length}x parcelas | Total R$ ${itensSalvar
              .reduce((acc, i) => acc + (Number(i.valor) || 0), 0)
              .toFixed(2)})`
          : ` | Valor: R$ ${Number(primeiro.valor || 0).toFixed(2)} | Status: ${primeiro.status}`)
    );
  };

  const handleExcluirDespesaLoja = async (despesaId: string) => {
    const alvo = despesasLoja.find((d) => d.id === despesaId);
    const novaLista = despesasLoja.filter((d) => d.id !== despesaId);
    setDespesasLoja(novaLista);
    safeLocalStorageSet(`despesas_loja_${supermercadoAtual}`, serializarDespesasParaCacheLocal(novaLista));
    notificarSincronizacao();

    await excluirDespesaLojaFirestore(despesaId);

    if (alvo) {
      registrarLogAuditoria(
        'Exclusão Despesa/Boleto',
        `${alvo.tipo === 'boleto' ? 'Boleto' : 'Despesa'}: ${alvo.descricao} | Valor: R$ ${Number(alvo.valor || 0).toFixed(2)}`
      );
    }
  };

  const handleDarBaixaRapidaDespesa = async (despesa: DespesaLoja) => {
    const atualizado: DespesaLoja = {
      ...despesa,
      status: 'pago',
      dataPagamento: obterDataLocalISO(),
      formaPagamento: despesa.formaPagamento || 'pix',
      pagoPor: nomeOperadorSessao,
      atualizadoEm: Date.now(),
    };
    await handleSalvarDespesasLoja([atualizado]);
  };

  // Notifications Modal
  const abrirNotificacoes = (aba: 'estoque_baixo' | 'validade' | 'boletos' | 'resumo' = 'estoque_baixo') => {
    setAbaNotificacoesInicial(aba);
    setModalNotificacoesVisivel(true);
  };

  // Full Reports
  const abrirRelatorio = () => {
    fecharMenu();
    fecharPaineisTelaCheia();
    setModoRelatorioAtual('estoque');
    setBuscaRelatorio('');
    setRelatorioCheioVisivel(true);
  };


  const fecharRelatorio = () => {
    fecharAbaDefinitivo('estoque');
  };

  useVoltarHierarquico(menuAtivo, fecharMenu);
  useVoltarHierarquico(
    perfilAtivo === 'dona_app' && modalSupermercadoVisivel,
    () => fecharAbaDefinitivo('master')
  );
  useVoltarHierarquico(modalCredenciaisDonoVisivel, () => setModalCredenciaisDonoVisivel(false));
  useVoltarHierarquico(modalOperadoresVisivel, fecharModalOperadores);
  useVoltarHierarquico(relatorioCheioVisivel, fecharRelatorio);
  useVoltarHierarquico(modalCadastroVisivel, () => fecharAbaDefinitivo('cadastro'));
  useVoltarHierarquico(modalConfigEstoqueVisivel, () => {
    if (!salvandoConfigEstoque) setModalConfigEstoqueVisivel(false);
  });

  // Alertas unificados (exclui produtos internos/ilimitados e lotes sem saldo)
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const alertasEstoqueResumo = useMemo(
    () => calcularAlertasEstoque(estoque, limiarEstoqueMinimo, catalogoGlobal),
    [estoque, limiarEstoqueMinimo, catalogoGlobal]
  );

  const diaAtualKeyDespesas = obterDataLocalISO();
  const alertasDespesasResumo = useMemo(() => {
    const [ano, mes, dia] = diaAtualKeyDespesas.split('-').map(Number);
    const refData = ano && mes && dia ? new Date(ano, mes - 1, dia) : new Date();
    return calcularAlertasDespesas(despesasLoja, refData);
  }, [despesasLoja, diaAtualKeyDespesas]);

  const vencidosOuHoje = alertasEstoqueResumo.vencidosOuHoje.map((a) => a.item);
  const produtosEstoqueBaixoCount = alertasEstoqueResumo.produtosEstoqueBaixo.length;
  const totalNotificacoes = alertasEstoqueResumo.totalNotificacoes + alertasDespesasResumo.totalAlertas;

  // Filtered Inventory List for Main View
  const termoBusca = busca.trim().toLowerCase();
  const estoqueFiltrado = estoque.filter((p) => {
    const codLimpo = String(p.codigo || '').trim();
    const nomeResolvido = obterNomeProduto(p.codigo, p.nome);
    const catRel = codLimpo ? mapaCatalogoPorCodigo.get(codLimpo) : undefined;
    const matchBusca =
      !termoBusca ||
      correspondeBusca(
        termoBusca,
        p.codigo,
        p.codigo_barras,
        p.nome,
        nomeResolvido,
        p.marca,
        catRel?.marca,
        p.categoria,
        p.variacaoDetalhe
      );
    if (!matchBusca) return false;
    if (filtroTipoProduto === 'interno') {
      return ehLojaNaoAdega ? isItemSemCodigoBarras(p) : p.tipoCadastro === 'interno';
    }
    if (filtroTipoProduto === 'padrao') {
      return ehLojaNaoAdega ? !isItemSemCodigoBarras(p) : p.tipoCadastro !== 'interno';
    }
    return true;
  });

  if (termoBusca) {
    estoqueFiltrado.sort((a, b) => {
      const scoreA = pontuarRelevanciaBusca(termoBusca, obterNomeProduto(a.codigo, a.nome));
      const scoreB = pontuarRelevanciaBusca(termoBusca, obterNomeProduto(b.codigo, b.nome));
      return scoreB - scoreA;
    });
  }

  const countInternos = estoque.filter((p) =>
    ehLojaNaoAdega ? isItemSemCodigoBarras(p) : p.tipoCadastro === 'interno'
  ).length;
  const countPadrao = estoque.filter((p) =>
    ehLojaNaoAdega ? !isItemSemCodigoBarras(p) : p.tipoCadastro !== 'interno'
  ).length;

  // Group items by product barcode for clean main dashboard layout
  const agrupados: Record<
    string,
    {
      codigo: string;
      nome: string;
      foto?: string;
      preco_venda: number;
      qtdTotal: number;
      lotes: { validade: string; qtd: number; lote: string }[];
      tipoCadastro?: 'padrao' | 'interno';
      estoqueIlimitado?: boolean;
      categoria?: string;
    }
  > = {};

  estoqueFiltrado.forEach((p) => {
    const codLimpo = String(p.codigo || p.codigo_barras || '').trim() || p.codigo;
    const nomeFinal = obterNomeProduto(codLimpo, p.nome);
    const fotoFinal = obterFotoProduto(codLimpo, p.foto);
    const catRel = mapaCatalogoPorCodigo.get(codLimpo);
    const categoriaFinal = catRel?.categoria || p.categoria;

    if (!agrupados[codLimpo]) {
      agrupados[codLimpo] = {
        codigo: codLimpo,
        nome: nomeFinal,
        foto: fotoFinal,
        preco_venda: Number(p.preco_venda) || 0,
        qtdTotal: 0,
        lotes: [],
        tipoCadastro: p.tipoCadastro,
        estoqueIlimitado: ehProdutoEstoqueIlimitado(p),
        categoria: categoriaFinal,
      };
    } else {
      if (agrupados[codLimpo].nome !== nomeFinal && nomeFinal) {
        agrupados[codLimpo].nome = nomeFinal;
      }
      agrupados[codLimpo].estoqueIlimitado = Boolean(
        agrupados[codLimpo].estoqueIlimitado || ehProdutoEstoqueIlimitado(p)
      );
    }
    agrupados[codLimpo].qtdTotal += Number(p.quantidade) || 0;
    agrupados[codLimpo].lotes.push({ validade: p.validade, qtd: Number(p.quantidade) || 0, lote: p.lote });
  });

  const listaAgrupada = Object.values(agrupados).sort((a, b) => {
    const nomeA = (a.nome || '').trim().toLowerCase();
    const nomeB = (b.nome || '').trim().toLowerCase();
    return nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base', numeric: true });
  });

  // Carregamento progressivo (sob demanda na rolagem) dos produtos da grade do PDV
  const totalItensPdv = listaAgrupada.length;
  const itensPdvPaginados = listaAgrupada.slice(0, limiteVisivelPdv);

  // Helper check if item is expired for Venda Modal styling
  const isProdAtualVencido = prodAtual
    ? (calcularDiasParaVencer(prodAtual.validade) ?? 1) <= 0
    : false;

  // ============================================================================
  // FLUXOGRAMA DE ROTEAMENTO SEGURO & VALIDAÇÃO DUPLA DE TOKENS NA URL
  // ============================================================================

  // C. ROTA DO ENTREGADOR / MOTOBOY (?motoboy=1&pedido=1042&token=mto_...)
  if (isMotoboyRoute) {
    if (!motoboyPedidoParam) {
      return <UnrecognizedLinkView />;
    }

    if (buscandoPedidoMotoboy) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-sm font-semibold">
          Carregando dados da entrega...
        </div>
      );
    }

    if (motoboyErroServidor?.expirado || motoboyErroServidor?.cancelado) {
      return (
        <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col items-center justify-center p-4 text-center select-none font-sans">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-slate-200 shadow-xl space-y-3">
            <h2 className="text-lg font-black text-slate-900">
              {motoboyErroServidor.cancelado ? 'Pedido Cancelado' : 'Link Desativado'}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {motoboyErroServidor.erro || 'Este link de entrega não está mais ativo.'}
            </p>
          </div>
        </div>
      );
    }

    let pedidoMotoboy =
      pedidoMotoboyRemoto ||
      pedidosDelivery.find(
        (p) =>
          (mesmoNumeroPedido(p.numeroPedido, motoboyPedidoParam) ||
            Boolean(motoboyTokenParam && p.motoboyToken === motoboyTokenParam)) &&
          Boolean(p.motoboyToken) &&
          (!p.motoboyTokenExpiraEm || Date.now() <= p.motoboyTokenExpiraEm) &&
          (!motoboyLojaRefParam ||
            String(p.lojaId || '').toLowerCase() === motoboyLojaRefParam.toLowerCase() ||
            listaSupermercados.some(
              (l) =>
                l.id === p.lojaId &&
                (String(l.slug || '').toLowerCase() === motoboyLojaRefParam.toLowerCase() ||
                  String(l.id || '').toLowerCase() === motoboyLojaRefParam.toLowerCase())
            ))
      );

    if (!pedidoMotoboy && typeof window !== 'undefined') {
      try {
        const salvo =
          (chaveCachePedidoMotoboy ? localStorage.getItem(chaveCachePedidoMotoboy) : null) ||
          (!motoboyLojaRefParam ? localStorage.getItem(`motoboy_pedido_${motoboyPedidoParam}`) : null);
        if (salvo) {
          const parsed = JSON.parse(salvo) as PedidoDelivery;
          if (
            parsed &&
            Boolean(parsed.motoboyToken) &&
            (!parsed.motoboyTokenExpiraEm || Date.now() <= parsed.motoboyTokenExpiraEm)
          ) {
            pedidoMotoboy = parsed;
          } else if (chaveCachePedidoMotoboy) {
            localStorage.removeItem(chaveCachePedidoMotoboy);
          }
        }
      } catch {}
    }

    if (!pedidoMotoboy) {
      if (motoboyErroServidor) {
        return (
          <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col items-center justify-center p-4 text-center select-none font-sans">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-slate-200 shadow-xl space-y-4">
              <h2 className="text-lg font-black text-slate-900">
                Entrega não localizada
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {motoboyErroServidor.erro || 'Não foi possível carregar este link de entrega no momento.'}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs cursor-pointer"
              >
                🔄 Tentar Novamente
              </button>
            </div>
          </div>
        );
      }
      return <UnrecognizedLinkView />;
    }

    if (
      !pedidoMotoboy.motoboyToken ||
      (motoboyTokenParam && pedidoMotoboy.motoboyToken !== motoboyTokenParam)
    ) {
      return <UnrecognizedLinkView />;
    }
    if (pedidoMotoboy.motoboyTokenExpiraEm && Date.now() > pedidoMotoboy.motoboyTokenExpiraEm) {
      return (
        <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col items-center justify-center p-4 text-center select-none font-sans">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-slate-200 shadow-xl space-y-3">
            <h2 className="text-lg font-black text-slate-900">Link Desativado</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Este link de entrega expirou. Solicite um novo link ao estabelecimento.
            </p>
          </div>
        </div>
      );
    }

    const lojaMotoboy =
      lojaMotoboyRemota ||
      listaSupermercados.find((l) => l.id === pedidoMotoboy!.lojaId) ||
      null;

    return (
      <MotoboyDeliveryView
        pedido={pedidoMotoboy}
        loja={lojaMotoboy}
        onAtualizarStatus={handleAtualizarStatusPedidoDelivery}
        onChegueiAoEndereco={async (ped) => {
          const res = await registrarChegadaMotoboyServidor(
            ped.id,
            String(ped.numeroPedido),
            ped.motoboyToken || motoboyTokenParam || ''
          );
          if (res.fallbackLocal) {
            const atualizado: PedidoDelivery = {
              ...ped,
              chegouAoEndereco: true,
              chegouAoEnderecoTimestamp: Date.now(),
            };
            salvarPedidoDeliveryFirestore(atualizado);
          }
        }}
        onConfirmarEntregaPin={handleConfirmarEntregaPin}
      />
    );
  }

  // A. CARDÁPIO DIGITAL PÚBLICO DOS CLIENTES (Apenas ?loja=slug, sem painel e sem portal)
  if (isModoCliente && publicLojaSlugAtivo) {
    const slugAlvoCliente = publicLojaSlugAtivo.trim().toLowerCase();
    const lojasFiltradasCliente = listaSupermercados.filter(
      (l) =>
        l.id.toLowerCase() === slugAlvoCliente ||
        (l.slug && l.slug.toLowerCase() === slugAlvoCliente) ||
        normalizarSlugLoja(l.nome) === slugAlvoCliente
    );
    return (
      <CustomerDeliveryView
        lojaSlug={publicLojaSlugAtivo}
        lojas={lojasFiltradasCliente}
        estoque={estoque}
        configDelivery={configDelivery}
        onCriarPedido={handleCriarPedidoCliente}
        pedidos={[]}
        obterFotoProduto={obterFotoProduto}
        obterNomeProduto={obterNomeProduto}
        carregando={carregandoEstoqueInicial}
      />
    );
  }

  // RESOLUÇÃO E VALIDAÇÃO DO TOKEN DO LINK ÚNICO DA LOJA (?loja=slug&painel=admin&token=...) E PORTAL MASTER (?portal=master&token=...)
  const lojaAlvoUrlValidada: Supermercado | null = (() => {
    if (painelAutorizadoServidor?.loja) {
      const daLista = listaSupermercados.find((l) => l.id === painelAutorizadoServidor.loja.id);
      if (!daLista) return painelAutorizadoServidor.loja;
      return telaLoginVisivel
        ? { ...daLista, ...painelAutorizadoServidor.loja }
        : { ...painelAutorizadoServidor.loja, ...daLista };
    }
    if (!painelFallbackLocal) return null;
    if (!publicLojaSlugAtivo || !tokenParamAtivo) return null;
    const slugLimpo = publicLojaSlugAtivo.trim().toLowerCase();
    const encontrada = listaSupermercados.find(
      (l) =>
        l.id.toLowerCase() === slugLimpo ||
        (l.slug && l.slug.toLowerCase() === slugLimpo) ||
        normalizarSlugLoja(l.nome) === slugLimpo ||
        (slugLimpo === 'loja-centro' && l.id === 'loja_matriz_01')
    );
    if (!encontrada) return null;

    const comTokens = garantirTokensLoja(encontrada);
    const tokenValidoDaLoja =
      tokenParamAtivo === comTokens.token_admin ||
      tokenParamAtivo === comTokens.token_caixa ||
      tokenParamAtivo === comTokens.token_garcom ||
      tokenParamAtivo === comTokens.token_cozinha;

    if (!tokenValidoDaLoja) {
      return null;
    }

    return comTokens;
  })();

  const isRotaEquipeLojaValida = Boolean(lojaAlvoUrlValidada);

  // E. BLOQUEIO DE URL PURA OU TOKEN INCORRETO (Exibe tela cega UnrecognizedLinkView.tsx — Zero Information Leak)
  if (!isPortalMasterRoute && !isRotaEquipeLojaValida) {
    if (isTentativaPortalMaster && checandoMasterServidor) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-sm font-semibold">
          Validando acesso ao Portal Master...
        </div>
      );
    }
    if (isTentativaPainelLoja && checandoPainelServidor) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-sm font-semibold">
          Validando acesso ao painel da loja...
        </div>
      );
    }
    if ((isTentativaPortalMaster || isTentativaPainelLoja) && erroRedeRota) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 p-7 text-center space-y-4 shadow-2xl">
            <h1 className="text-lg font-black text-white">Sem conexão com o servidor</h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Não foi possível conectar ao servidor agora (internet desconectada ou inicializando). Assim que a conexão voltar, toque em tentar novamente.
            </p>
            <button
              type="button"
              onClick={() => setTentativaRevalidarRota((n) => n + 1)}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold cursor-pointer border-0"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      );
    }
    return <UnrecognizedLinkView />;
  }

  if (telaLoginVisivel) {
    return (
      <TelaLogin
        visivel={true}
        listaSupermercados={isPortalMasterRoute ? [] : listaSupermercados}
        onLoginSucesso={handleLoginSucesso}
        onAbrirCardapioCliente={() => setModalCardapioClienteVisivel(true)}
        modoPortal={isPortalMasterRoute ? 'master' : 'loja'}
        lojaAlvo={lojaAlvoUrlValidada}
        painelAlvo={painelAutorizadoServidor?.papelPermitido || painelParamAtivo}
        avisoSessaoEncerrada={avisoDesconectadoMultiAparelho}
        onLimparAvisoSessaoEncerrada={() => setAvisoDesconectadoMultiAparelho(null)}
        onRedefinirSenhaLojaRevogada={handleRedefinirSenhaLojaRevogada}
      />
    );
  }

  if (!sessaoServidorVerificada && !painelFallbackLocal) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-sm font-semibold">
        Validando sessão de segurança...
      </div>
    );
  }

  return (
    <>
      <div className="topo-fixo-sistema">
      {/* HEADER */}
      <header className="cabecalho">
        <div className="container-cabecalho">
          <button className="btn-menu" onClick={abrirMenu} title="Abrir Menu">
            <span></span>
            <span></span>
            <span></span>
          </button>

          <div className="barra-acoes">
            <form
              role="search"
              autoComplete="off"
              onSubmit={submeterBuscaPdvPorEnter}
              className="form-busca-desktop"
            >
              <input
                type="search"
                id="busca"
                name="q"
                role="searchbox"
                aria-autocomplete="none"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="search"
                enterKeyHint="search"
                data-form-type="other"
                data-lpignore="true"
                data-1p-ignore="true"
                className="input-busca input-busca-desktop"
                placeholder="Buscar no estoque..."
                value={busca.toLowerCase().includes('rodrigo.souza') ? '' : busca}
                onChange={(e) => {
                  const v = e.target.value;
                  setBusca(v.toLowerCase().includes('rodrigo.souza') ? '' : v);
                }}
              />
            </form>

            {temPermissaoOperador('cadastrar_produtos', 'estoque') && mostrarBotaoPdv('com_codigo') && (
              <button
                className="btn btn-com-codigo-header"
                style={{
                  background: '#15803d',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  height: '36px',
                  padding: '0 12px',
                  whiteSpace: 'nowrap',
                  gap: '6px',
                  borderRadius: '8px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  flexShrink: 0,
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  abrirCadastro('estoque', 'padrao');
                }}
                title={
                  modoCadastroLivreAtivo
                    ? 'Cadastrar Produto (Com ou Sem Código de Barras)'
                    : 'Cadastrar Produto com Código de Barras'
                }
              >
                <ScanBarcode size={16} strokeWidth={2.2} />
                <span className="texto-btn-header">
                  {modoCadastroLivreAtivo ? '+ Produto' : 'Com Código'}
                </span>
              </button>
            )}

            {temPermissaoOperador('cadastrar_produtos', 'estoque') &&
              mostrarBotaoPdv('balcao') &&
              !ehLojaNaoAdega && (
              <button
                className="btn btn-sem-codigo-header"
                style={{
                  background: '#ffffff',
                  color: '#0f172a',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  height: '36px',
                  padding: '0 12px',
                  whiteSpace: 'nowrap',
                  gap: '6px',
                  borderRadius: '8px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  flexShrink: 0,
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  abrirCadastro('estoque', 'interno');
                }}
                title="Cadastrar Produto sem Código de Barras (Balcão)"
              >
                <Plus size={16} strokeWidth={2.4} color="#0284c7" />
                <span className="texto-btn-header">Balcão</span>
              </button>
            )}

            {temPermissaoOperador('alertas_validade', 'alertas') && mostrarBotaoPdv('notificacoes') && (
              <button
                className="btn btn-notif"
                onClick={() =>
                  abrirNotificacoes(
                    produtosEstoqueBaixoCount > 0
                      ? 'estoque_baixo'
                      : alertasDespesasResumo.totalAlertas > 0 && vencidosOuHoje.length === 0
                        ? 'boletos'
                        : 'validade'
                  )
                }
                title={`Notificações & Alertas (${totalNotificacoes})`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  padding: 0,
                  borderRadius: '8px',
                  background: '#ffffff',
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                  color: '#d97706',
                  flexShrink: 0,
                }}
              >
                <Bell size={17} strokeWidth={2.2} />
                <span
                  className="badge-notif"
                  id="badgeNotif"
                  style={{
                    display: totalNotificacoes > 0 ? 'block' : 'none',
                    background: produtosEstoqueBaixoCount > 0 || alertasDespesasResumo.temUrgente ? '#ef4444' : '#f59e0b',
                  }}
                ></span>
              </button>
            )}

            {/* BOTÃO DO CARRINHO DE COMPRAS COM CONTADOR */}
            {temPermissaoOperador('vender', 'caixa') && mostrarBotaoPdv('carrinho') && (
              <button
                className="btn btn-carrinho-header"
                onClick={() => setModalCarrinhoVisivel(true)}
                title={`Ver Carrinho de Compras (${carrinho.reduce((a, b) => a + b.quantidade, 0)} itens)`}
                style={{
                  background: carrinho.length > 0 ? '#0f766e' : '#0f172a',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  height: '36px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: carrinho.length > 0 ? '1px solid #2dd4bf' : '1px solid rgba(255, 255, 255, 0.18)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  position: 'relative',
                  transition: 'all 0.2s ease',
                  flexShrink: 0,
                }}
              >
                <ShoppingCart size={16} strokeWidth={2.2} />
                <span className="texto-carrinho-header">
                  Carrinho
                </span>
                {carrinho.length > 0 && (
                  <span
                    style={{
                      background: '#ef4444',
                      color: '#ffffff',
                      fontSize: '0.72rem',
                      fontWeight: 900,
                      padding: '2px 6px',
                      borderRadius: '10px',
                      marginLeft: '2px',
                      border: '1px solid #ffffff',
                    }}
                  >
                    {carrinho.reduce((a, b) => a + b.quantidade, 0)}
                  </span>
                )}
              </button>
            )}

            {/* BOTÕES DA EXTENSÃO DE DELIVERY (EXIBIDOS SE A LOJA TIVER A EXTENSÃO ATIVA) */}
            {temPermissaoOperador('gerenciar_delivery', 'delivery') && mostrarBotaoPdv('delivery') && (() => {
              const pedidosDeliveryPendentesCount = pedidosDelivery.filter((p) => p.status === 'pendente').length;
              const temPendentes = pedidosDeliveryPendentesCount > 0;
              return (
                <button
                  className="btn btn-delivery-header"
                  onClick={abrirGestaoDelivery}
                  aria-label="Painel de Delivery"
                  title={`Painel de Delivery (${pedidosDeliveryPendentesCount} pedidos pendentes)`}
                  style={{
                    background: temPendentes ? '#d97706' : '#ea580c',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    width: temPendentes ? 'auto' : '36px',
                    minWidth: '36px',
                    height: '36px',
                    padding: temPendentes ? '0 8px' : '0',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: temPendentes ? '4px' : '0',
                    position: 'relative',
                    flexShrink: 0,
                    boxShadow: temPendentes ? '0 0 10px rgba(245, 158, 11, 0.5)' : '0 1px 3px rgba(0,0,0,0.16)',
                  }}
                >
                  <Bike size={17} strokeWidth={2.2} />
                  {temPendentes && (
                    <span
                      style={{
                        background: '#ef4444',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        fontWeight: 900,
                        padding: '2px 6px',
                        borderRadius: '10px',
                        border: '1px solid #ffffff',
                      }}
                    >
                      {pedidosDeliveryPendentesCount}
                    </span>
                  )}
                </button>
              );
            })()}

            {(perfilAtivo === 'dona_app' || temPermissaoLoja('delivery') || temPermissaoLoja('caixa')) && mostrarBotaoPdv('painel_lateral') && (
              <button
                className="btn btn-coluna-delivery"
                onClick={() => {
                  setColunaDeliveryFixaVisivel((prev) => {
                    const next = !prev;
                    localStorage.setItem('coluna_delivery_fixa_visivel', String(next));
                    return next;
                  });
                }}
                title="Fixar/Ocultar painel lateral (Caixa, Comandas e Delivery)"
                style={{
                  background: colunaDeliveryFixaVisivel ? '#4338ca' : '#334155',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  height: '36px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                }}
              >
                {colunaDeliveryFixaVisivel ? (
                  <PanelRightOpen size={16} strokeWidth={2.2} />
                ) : (
                  <PanelRightClose size={16} strokeWidth={2.2} />
                )}
                <span>{colunaDeliveryFixaVisivel ? 'Painel Aberto' : 'Painel Lateral'}</span>
              </button>
            )}

            {(perfilAtivo === 'dona_app' || temPermissaoLoja('ocr_ia') || temPermissaoLoja('caixa') || temPermissaoLoja('estoque')) && mostrarBotaoPdv('camera') && (
              <button
                className="btn btn-cam"
                onClick={abrirLeitorGeral}
                title="Escanear Código"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  padding: 0,
                  borderRadius: '8px',
                  background: '#ffffff',
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                  color: '#15803d',
                  flexShrink: 0,
                }}
              >
                <Camera size={17} strokeWidth={2.1} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* SELETOR DE PERFIL E SESSÃO SEGURA (DESKTOP) / BARRA DE PESQUISA (CELULAR) */}
      <div className="seletor-perfil-bar">
        {/* CONTEÚDO NO DESKTOP: Perfil Dona do App / Loja / Logout (RETIRADO NO CELULAR) */}
        <div className="perfil-conteudo-desktop">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {perfilAtivo === 'dona_app' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ background: '#f8fafc', color: '#0f172a', padding: '4px 10px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 700, border: '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Crown size={14} strokeWidth={2.2} color="#0284c7" />
                  Dona do App (Master)
                </span>
                <select
                  className="select-perfil-header"
                  value={supermercadoAtual}
                  onChange={(e) => {
                    const lojaSel = listaSupermercados.find((l) => l.id === e.target.value);
                    if (lojaSel) alternarLojaAtiva(lojaSel);
                  }}
                  style={{ fontSize: '0.82rem', padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff' }}
                  title="Alternar visualização de loja como Dono do App"
                >
                  {listaSupermercados.map((l) => {
                    const pres = resumoPresencaMaster?.porLoja.get(l.id);
                    const sufixoStatus =
                      l.status === 'bloqueado'
                        ? ' 🚫 [BLOQUEADA]'
                        : pres?.nivel === 'online'
                        ? ` 🟢 (${pres.qtdOnlineAgora} online)`
                        : pres?.nivel === 'sessao_ativa'
                        ? ' 🟡 (logada)'
                        : '';
                    return (
                      <option key={l.id} value={l.id}>
                        🏪 {l.nome}
                        {sufixoStatus}
                      </option>
                    );
                  })}
                </select>

                {/* INDICADOR EM TEMPO REAL DE LOJAS ONLINE (EXCLUSIVO DONO DO APP) */}
                <div ref={popoverPresencaRef} style={{ position: 'relative' }}>
                  {(() => {
                    const qtdOn = resumoPresencaMaster?.lojasOnline.length || 0;
                    const qtdAcessosOn = resumoPresencaMaster?.totalAcessosOnline || 0;
                    const qtdLogadas = resumoPresencaMaster?.lojasSomenteLogadas.length || 0;
                    const corFundo = qtdOn > 0 ? '#ecfdf5' : qtdLogadas > 0 ? '#fefce8' : '#f8fafc';
                    const corTexto = qtdOn > 0 ? '#166534' : qtdLogadas > 0 ? '#854d0e' : '#64748b';
                    const corBorda = qtdOn > 0 ? '#86efac' : qtdLogadas > 0 ? '#fde047' : '#cbd5e1';
                    const textoBotao =
                      qtdOn > 0
                        ? `🟢 ${qtdOn} ${qtdOn === 1 ? 'loja online' : 'lojas online'} (${qtdAcessosOn})`
                        : qtdLogadas > 0
                        ? `🟡 ${qtdLogadas} ${qtdLogadas === 1 ? 'logada' : 'logadas'}`
                        : '⚪ 0 lojas online';

                    return (
                      <button
                        type="button"
                        onClick={() => setPopoverPresencaLojasVisivel((v) => !v)}
                        title="Ver em tempo real quais lojas e usuários estão logados agora (visível apenas para o Dono do App)"
                        style={{
                          background: corFundo,
                          color: corTexto,
                          border: `1px solid ${corBorda}`,
                          borderRadius: '8px',
                          padding: '4px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span>{textoBotao}</span>
                        <span style={{ fontSize: '0.68rem', opacity: 0.8 }}>{popoverPresencaLojasVisivel ? '▲' : '▼'}</span>
                      </button>
                    );
                  })()}

                  {popoverPresencaLojasVisivel && resumoPresencaMaster && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        left: 0,
                        width: 'min(410px, 92vw)',
                        maxHeight: '420px',
                        overflowY: 'auto',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '12px',
                        boxShadow: '0 18px 36px rgba(15, 23, 42, 0.22)',
                        zIndex: 9500,
                        padding: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                        <div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                            📡 Lojas Conectadas em Tempo Real
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                            Exclusivo Dono do App • {resumoPresencaMaster.lojasOnline.length} online agora • {resumoPresencaMaster.lojasSomenteLogadas.length} logada(s)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPopoverPresencaLojasVisivel(false);
                            setModalAuditoriaLoginVisivel(true);
                          }}
                          style={{
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            border: '1px solid #bfdbfe',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          🛡️ Auditoria
                        </button>
                      </div>

                      {resumoPresencaMaster.lojasOnline.length === 0 && resumoPresencaMaster.lojasSomenteLogadas.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '16px 8px', fontSize: '0.8rem', color: '#64748b' }}>
                          Nenhuma loja com sessão aberta no momento.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {resumoPresencaMaster.lojasOnline.map((item) => {
                            const lojaObj = listaSupermercados.find((l) => l.id === item.lojaId);
                            return (
                              <div
                                key={item.lojaId}
                                style={{
                                  background: '#f0fdf4',
                                  border: '1px solid #bbf7d0',
                                  borderRadius: '10px',
                                  padding: '8px 10px',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#14532d' }}>
                                    🟢 {item.lojaNome}
                                  </div>
                                  {lojaObj && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        alternarLojaAtiva(lojaObj);
                                        setPopoverPresencaLojasVisivel(false);
                                      }}
                                      style={{
                                        background: '#16a34a',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '3px 8px',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      Acessar
                                    </button>
                                  )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '5px' }}>
                                  {item.sessoesOnline.map((s) => (
                                    <div key={s.userKey} style={{ fontSize: '0.72rem', color: '#166534', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                                      <span>
                                        • <b>{s.cargo || (s.tipo === 'admin_loja' ? 'Admin' : 'Operador')}</b> ({s.usuarioNome}) — {s.dispositivoInfo || 'Navegador'}
                                      </span>
                                      <span style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                                        {formatarTempoDesdeSinal(Date.parse(s.ultimaAtividade || s.dataLogin || ''), agoraPresencaMs)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}

                          {resumoPresencaMaster.lojasSomenteLogadas.map((item) => {
                            const lojaObj = listaSupermercados.find((l) => l.id === item.lojaId);
                            return (
                              <div
                                key={item.lojaId}
                                style={{
                                  background: '#fefce8',
                                  border: '1px solid #fde047',
                                  borderRadius: '10px',
                                  padding: '8px 10px',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#713f12' }}>
                                    🟡 {item.lojaNome} <span style={{ fontWeight: 600, fontSize: '0.7rem' }}>(sessão logada)</span>
                                  </div>
                                  {lojaObj && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        alternarLojaAtiva(lojaObj);
                                        setPopoverPresencaLojasVisivel(false);
                                      }}
                                      style={{
                                        background: '#ca8a04',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '3px 8px',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      Acessar
                                    </button>
                                  )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '5px' }}>
                                  {item.sessoesLogadas.map((s) => (
                                    <div key={s.userKey} style={{ fontSize: '0.72rem', color: '#854d0e', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                                      <span>
                                        • <b>{s.cargo || (s.tipo === 'admin_loja' ? 'Admin' : 'Operador')}</b> ({s.usuarioNome}) — {s.dispositivoInfo || 'Navegador'}
                                      </span>
                                      <span style={{ whiteSpace: 'nowrap' }}>
                                        {formatarTempoDesdeSinal(Date.parse(s.ultimaAtividade || s.dataLogin || ''), agoraPresencaMs)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {resumoPresencaMaster.lojasOffline.length > 0 && (
                        <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0', fontSize: '0.71rem', color: '#64748b' }}>
                          <b>⚪ Offline ({resumoPresencaMaster.lojasOffline.length}):</b>{' '}
                          {resumoPresencaMaster.lojasOffline.map((l) => l.nome).join(', ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {perfilAtivo === 'admin_loja' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ background: '#dcfce7', color: '#15803d', padding: '4px 10px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 800, border: '1px solid #86efac' }}>
                  🏢 Gerência / Dono: {nomeSupermercadoAtivo}
                </span>
              </div>
            )}

            {perfilAtivo === 'caixa' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 800, border: '1px solid #7dd3fc' }}>
                  🛒 {opAtualLogado ? `${opAtualLogado.nome} (${opAtualLogado.cargo})` : 'Operador de Caixa'} • {nomeSupermercadoAtivo}
                </span>
              </div>
            )}

            {mostrarBotaoPdv('trocar_sair') && (
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  background: '#f1f5f9',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
                title="Sair da sessão ou alternar usuário com login seguro"
              >
                <span>🚪</span>
                <span>Trocar / Sair</span>
              </button>
            )}
          </div>

          {!isModoCliente && !telaLoginVisivel && colunaDeliveryFixaVisivel && (temPermissaoOperador('vender', 'caixa') || temPermissaoOperador('gerenciar_delivery', 'delivery')) && (() => {
            const podeCaixaLateral = temPermissaoOperador('vender', 'caixa');
            const podeDeliveryLateral = temPermissaoOperador('gerenciar_delivery', 'delivery');
            const abaAtiva = !podeCaixaLateral && podeDeliveryLateral
              ? 'delivery'
              : !podeDeliveryLateral && podeCaixaLateral && abaPainelLateral === 'delivery'
                ? 'caixa'
                : usaOrcamento && abaPainelLateral === 'comandas' ? 'caixa' : abaPainelLateral;
            const qtdPendentesDelivery = pedidosDelivery.filter((p) => p.status === 'pendente').length;
            const qtdItensCarrinho = carrinho.reduce((acc, item) => acc + item.quantidade, 0);
            const qtdComandasAbertas = comandasLocais.filter((c) => c.status === 'aberta').length;
            const qtdAbasVisiveis = (podeCaixaLateral ? (usaOrcamento ? 1 : 2) : 0) + (podeDeliveryLateral ? 1 : 0);

            return (
              <div
                className="hidden lg:grid"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, qtdAbasVisiveis)}, minmax(0, 1fr))`,
                  width: 'clamp(355px, 30vw, 455px)',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px',
                  background: '#e2e8f0',
                  borderRadius: '10px',
                  flexShrink: 0,
                }}
              >
                {podeCaixaLateral && (
                  <button
                    type="button"
                    onClick={() => setAbaPainelLateral('caixa')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: abaAtiva === 'caixa' ? '#ffffff' : 'transparent',
                      color: abaAtiva === 'caixa' ? '#0f172a' : '#475569',
                      fontWeight: abaAtiva === 'caixa' ? 800 : 600,
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      whiteSpace: 'nowrap',
                      boxShadow: abaAtiva === 'caixa' ? '0 1px 4px rgba(15, 23, 42, 0.1)' : 'none',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <ShoppingCart size={14} strokeWidth={2.2} color={abaAtiva === 'caixa' ? '#0284c7' : '#64748b'} />
                      <span>Caixa / Venda</span>
                    </span>
                    {qtdItensCarrinho > 0 && (
                      <span
                        style={{
                          background: '#2563eb',
                          color: '#ffffff',
                          borderRadius: '999px',
                          padding: '1px 6px',
                          fontSize: '11px',
                          fontWeight: 800,
                        }}
                      >
                        {Number.isInteger(qtdItensCarrinho) ? qtdItensCarrinho : qtdItensCarrinho.toFixed(1)}
                      </span>
                    )}
                  </button>
                )}

                {podeCaixaLateral && !usaOrcamento && (
                  <button
                    type="button"
                    onClick={() => setAbaPainelLateral('comandas')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: abaAtiva === 'comandas' ? '#ffffff' : 'transparent',
                      color: abaAtiva === 'comandas' ? '#0f172a' : '#475569',
                      fontWeight: abaAtiva === 'comandas' ? 800 : 600,
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      whiteSpace: 'nowrap',
                      boxShadow: abaAtiva === 'comandas' ? '0 1px 4px rgba(15, 23, 42, 0.1)' : 'none',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <UtensilsCrossed size={14} strokeWidth={2.2} color={abaAtiva === 'comandas' ? '#0284c7' : '#64748b'} />
                      <span>Comandas</span>
                    </span>
                    {qtdComandasAbertas > 0 && (
                      <span
                        style={{
                          background: '#f59e0b',
                          color: '#ffffff',
                          borderRadius: '999px',
                          padding: '1px 6px',
                          fontSize: '11px',
                          fontWeight: 800,
                        }}
                      >
                        {qtdComandasAbertas}
                      </span>
                    )}
                  </button>
                )}

                {podeDeliveryLateral && (
                  <button
                    type="button"
                    onClick={() => setAbaPainelLateral('delivery')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: abaAtiva === 'delivery' ? '#ffffff' : 'transparent',
                      color: abaAtiva === 'delivery' ? '#0f172a' : '#475569',
                      fontWeight: abaAtiva === 'delivery' ? 800 : 600,
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      whiteSpace: 'nowrap',
                      boxShadow: abaAtiva === 'delivery' ? '0 1px 4px rgba(15, 23, 42, 0.1)' : 'none',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Bike size={14} strokeWidth={2.2} color={abaAtiva === 'delivery' ? '#0284c7' : '#64748b'} />
                      <span>Delivery</span>
                    </span>
                    {qtdPendentesDelivery > 0 && (
                      <span
                        style={{
                          background: '#ef4444',
                          color: '#ffffff',
                          borderRadius: '999px',
                          padding: '1px 6px',
                          fontSize: '11px',
                          fontWeight: 800,
                        }}
                      >
                        {qtdPendentesDelivery}
                      </span>
                    )}
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        {/* CONTEÚDO NO CELULAR: BARRA DE PESQUISA DEDICADA EM DESTAQUE NO LUGAR DO SELETOR DE PERFIL */}
        <div className="busca-container-mobile">
          <form
            role="search"
            autoComplete="off"
            onSubmit={submeterBuscaPdvPorEnter}
            className="campo-busca-mobile-wrapper"
          >
            <span className="icone-lupa-busca-mobile">🔍</span>
            <input
              type="search"
              id="busca-mobile"
              name="search_query_mobile"
              role="searchbox"
              aria-autocomplete="none"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="search"
              enterKeyHint="search"
              data-form-type="other"
              data-lpignore="true"
              data-1p-ignore="true"
              className="input-busca-mobile-destaque"
              placeholder="Buscar produto no estoque..."
              value={busca.toLowerCase().includes('rodrigo.souza') ? '' : busca}
              onChange={(e) => {
                const v = e.target.value;
                setBusca(v.toLowerCase().includes('rodrigo.souza') ? '' : v);
              }}
            />
            {busca && (
              <button
                type="button"
                className="btn-limpar-busca-mobile"
                onClick={() => setBusca('')}
                title="Limpar busca"
              >
                ✕
              </button>
            )}
          </form>
        </div>
      </div>
      </div>

      {/* SIDEBAR (MENU DE TRÊS TRAÇOS COM ISOLAMENTO DE ACESSO) */}
      <div
        className="sidebar-overlay"
        id="sidebarOverlay"
        style={{
          display: menuAtivo ? 'block' : 'none',
          opacity: menuAtivo ? 1 : 0,
        }}
        onClick={fecharMenu}
      ></div>
      <div className={`sidebar ${menuAtivo ? 'ativo' : ''}`} id="sidebarMenu">
        <div className="sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0,
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)',
              }}
            >
              <Store size={20} strokeWidth={2.2} />
            </div>
            <div style={{ minWidth: 0 }}>
              <span
                id="labelSupermercadoAtivo"
                style={{
                  display: 'block',
                  fontWeight: 800,
                  fontSize: '0.96rem',
                  color: '#ffffff',
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {nomeSupermercadoAtivo}
              </span>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: isOnline ? '#34d399' : '#f87171',
                  background: isOnline ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.16)',
                  border: isOnline ? '1px solid rgba(52, 211, 153, 0.25)' : '1px solid rgba(248, 113, 113, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  marginTop: '4px',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: isOnline ? '#10b981' : '#ef4444',
                    boxShadow: isOnline ? '0 0 6px #10b981' : '0 0 6px #ef4444',
                  }}
                />
                {isOnline ? 'Online • Sincronizado' : `Offline • Fila (${vendasPendentesCount})`}
              </span>
            </div>
          </div>
          <button className="sidebar-fechar" onClick={fecharMenu} title="Fechar menu">
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="sidebar-menu">
          {/* 1. CAIXA & VENDAS */}
          {(temPermissaoOperador('gestao_caixa', 'gestao_caixa') ||
            temPermissaoOperador('vender', 'caixa') ||
            temPermissaoOperador('gerenciar_devedores', 'devedores') ||
            temPermissaoOperador('ver_relatorios', 'relatorios')) && (
            <div
              style={{
                flexShrink: 0,
                border: grupoMenuAberto === 'caixa' ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#ffffff',
                boxShadow:
                  grupoMenuAberto === 'caixa'
                    ? '0 4px 14px -2px rgba(37, 99, 235, 0.08)'
                    : '0 1px 2px rgba(15, 23, 42, 0.03)',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                onClick={() => alternarGrupoMenu('caixa')}
                style={{
                  padding: '11px 12px',
                  background: grupoMenuAberto === 'caixa' ? '#eff6ff' : '#ffffff',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: grupoMenuAberto === 'caixa' ? '#2563eb' : '#eff6ff',
                      color: grupoMenuAberto === 'caixa' ? '#ffffff' : '#2563eb',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <Wallet size={17} strokeWidth={2.2} />
                  </div>
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      color: '#0f172a',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Caixa & Vendas
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                  {temPermissaoOperador('gestao_caixa', 'gestao_caixa') && (
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '9999px',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        background:
                          !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? '#fff1f2' : '#ecfdf5',
                        color:
                          !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? '#e11d48' : '#059669',
                        border:
                          !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado'
                            ? '1px solid #ffe4e6'
                            : '1px solid #d1fae5',
                      }}
                    >
                      <span
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          background:
                            !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? '#e11d48' : '#10b981',
                        }}
                      />
                      {!sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? 'Fechado' : 'Aberto'}
                    </span>
                  )}
                  {temPermissaoOperador('gerenciar_devedores', 'devedores') &&
                    clientesDevedores.filter((c) => c.saldoDevedorTotal > 0).length > 0 && (
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '9999px',
                          whiteSpace: 'nowrap',
                          background: '#fef2f2',
                          color: '#dc2626',
                          border: '1px solid #fecaca',
                        }}
                        title="Clientes com saldo devedor no fiado"
                      >
                        {clientesDevedores.filter((c) => c.saldoDevedorTotal > 0).length}
                      </span>
                    )}
                  <ChevronDown
                    size={16}
                    style={{
                      color: '#64748b',
                      transform: grupoMenuAberto === 'caixa' ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </div>
              </div>

              {grupoMenuAberto === 'caixa' && (
                <div
                  style={{
                    padding: '8px 10px 10px 10px',
                    background: '#f8fafc',
                    borderTop: '1px solid #dbeafe',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {temPermissaoOperador('gestao_caixa', 'gestao_caixa') && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('caixa', () => setModalCaixaVisivel(true))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <DollarSign size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                        <span>Gestão de Caixa & Turno</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          background:
                            !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? '#ffe4e6' : '#d1fae5',
                          color:
                            !sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? '#be123c' : '#047857',
                        }}
                      >
                        {!sessaoCaixaAtiva || sessaoCaixaAtiva.status === 'fechado' ? 'Fechado' : 'Aberto'}
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('vender', 'caixa') && mostrarNaLateralSeOculto('carrinho') && (
                    <div
                      className="sidebar-item"
                      onClick={() => {
                        fecharMenu();
                        setModalCarrinhoVisivel(true);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <ShoppingCart size={15} style={{ color: '#0f766e', flexShrink: 0 }} />
                        <span>Carrinho de Compras</span>
                      </span>
                      {carrinho.length > 0 && (
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '9999px',
                            whiteSpace: 'nowrap',
                            background: '#ccfbf1',
                            color: '#0f766e',
                          }}
                        >
                          {carrinho.reduce((a, b) => a + b.quantidade, 0)} itens
                        </span>
                      )}
                    </div>
                  )}

                  {(perfilAtivo === 'dona_app' || temPermissaoLoja('delivery') || temPermissaoLoja('caixa')) &&
                    mostrarNaLateralSeOculto('painel_lateral') && (
                    <div
                      className="sidebar-item"
                      onClick={() => {
                        setColunaDeliveryFixaVisivel((prev) => {
                          const next = !prev;
                          localStorage.setItem('coluna_delivery_fixa_visivel', String(next));
                          return next;
                        });
                        fecharMenu();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {colunaDeliveryFixaVisivel ? (
                          <PanelRightOpen size={15} style={{ color: '#4338ca', flexShrink: 0 }} />
                        ) : (
                          <PanelRightClose size={15} style={{ color: '#64748b', flexShrink: 0 }} />
                        )}
                        <span>Painel Lateral do PDV</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          background: colunaDeliveryFixaVisivel ? '#e0e7ff' : '#f1f5f9',
                          color: colunaDeliveryFixaVisivel ? '#3730a3' : '#475569',
                        }}
                      >
                        {colunaDeliveryFixaVisivel ? 'Aberto' : 'Oculto'}
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('vender', 'caixa') && (
                    <div
                      className="sidebar-item"
                      style={{ background: '#eff6ff', color: '#1e3a8a', border: '1px solid #bfdbfe' }}
                      onClick={() => abrirTelaPeloMenu('comandas', () => setModalComandasVisivel(true))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Receipt size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                        <span>{usaOrcamento ? 'Orçamentos' : 'Comandas / Mesas (Consumo Local)'}</span>
                      </span>
                      {qtdAbertosComandasOuOrcamentos > 0 && (
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '6px',
                            whiteSpace: 'nowrap',
                            background: '#dcfce7',
                            color: '#166534',
                          }}
                        >
                          {qtdAbertosComandasOuOrcamentos} {usaOrcamento ? 'em aberto' : 'abertas'}
                        </span>
                      )}
                    </div>
                  )}

                  {temPermissaoOperador('gerenciar_devedores', 'devedores') && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('devedores', () => setModalDevedoresVisivel(true))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CreditCard size={15} style={{ color: '#e11d48', flexShrink: 0 }} />
                        <span>Devedores / Fiado</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          background: '#fff1f2',
                          color: '#be123c',
                        }}
                      >
                        {clientesDevedores.filter((c) => c.saldoDevedorTotal > 0).length} ativos
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('gestao_caixa', 'gestao_caixa') && (
                    <div
                      className="sidebar-item"
                      onClick={() =>
                        abrirTelaPeloMenu('despesas', () => {
                          setFiltroInicialDespesas('todos');
                          setModalDespesasVisivel(true);
                        })
                      }
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FileText size={15} style={{ color: '#059669', flexShrink: 0 }} />
                        <span>Despesas & Boletos</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          background:
                            alertasDespesasResumo.totalAlertas > 0
                              ? alertasDespesasResumo.temUrgente
                                ? '#fef2f2'
                                : '#fffbeb'
                              : '#ecfdf5',
                          color:
                            alertasDespesasResumo.totalAlertas > 0
                              ? alertasDespesasResumo.temUrgente
                                ? '#b91c1c'
                                : '#b45309'
                              : '#047857',
                        }}
                      >
                        {alertasDespesasResumo.totalAlertas > 0
                          ? `${alertasDespesasResumo.totalAlertas} ${
                              alertasDespesasResumo.totalAlertas === 1 ? 'alerta' : 'alertas'
                            }`
                          : `${despesasLoja.filter((d) => d.status !== 'pago').length} abertos`}
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('ver_relatorios', 'relatorios') && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('historico_vendas', abrirRelatorioVendas)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Receipt size={15} style={{ color: '#64748b', flexShrink: 0 }} />
                        <span>Histórico de Vendas & Cupons</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. ESTOQUE & PRODUTOS */}
          {(temPermissaoOperador('cadastrar_produtos', 'estoque') ||
            temPermissaoOperador('ver_relatorios', 'relatorios') ||
            temPermissaoOperador('imprimir_etiquetas', 'etiquetas') ||
            temPermissaoOperador('catalogo_global', 'catalogo_global') ||
            (temPermissaoOperador('alertas_validade', 'alertas') && mostrarNaLateralSeOculto('notificacoes')) ||
            ((temPermissaoLoja('ocr_ia') || temPermissaoLoja('caixa') || temPermissaoLoja('estoque')) &&
              mostrarNaLateralSeOculto('camera')) ||
            perfilAtivo === 'dona_app') && (
            <div
              style={{
                flexShrink: 0,
                border: grupoMenuAberto === 'estoque' ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#ffffff',
                boxShadow:
                  grupoMenuAberto === 'estoque'
                    ? '0 4px 14px -2px rgba(16, 185, 129, 0.08)'
                    : '0 1px 2px rgba(15, 23, 42, 0.03)',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                onClick={() => alternarGrupoMenu('estoque')}
                style={{
                  padding: '11px 12px',
                  background: grupoMenuAberto === 'estoque' ? '#ecfdf5' : '#ffffff',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: grupoMenuAberto === 'estoque' ? '#059669' : '#ecfdf5',
                      color: grupoMenuAberto === 'estoque' ? '#ffffff' : '#059669',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <Package size={17} strokeWidth={2.2} />
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                    Estoque & Produtos
                  </span>
                </div>
                <ChevronDown
                  size={16}
                  style={{
                    color: '#64748b',
                    transform: grupoMenuAberto === 'estoque' ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </div>

              {grupoMenuAberto === 'estoque' && (
                <div
                  style={{
                    padding: '8px 10px 10px 10px',
                    background: '#f8fafc',
                    borderTop: '1px solid #a7f3d0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {temPermissaoOperador('cadastrar_produtos', 'estoque') && (
                    <div
                      className="sidebar-item"
                      style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0' }}
                      onClick={() => abrirTelaPeloMenu('cadastro', () => abrirCadastro('estoque'))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <PlusCircle size={15} style={{ color: '#059669', flexShrink: 0 }} />
                        <span>
                          {modoCadastroLivreAtivo
                            ? 'Cadastrar Produto (Com ou Sem Cód.)'
                            : 'Adicionar Item ao Estoque'}
                        </span>
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('cadastrar_produtos', 'estoque') &&
                    mostrarNaLateralSeOculto('balcao') &&
                    !ehLojaNaoAdega && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('cadastro', () => abrirCadastro('estoque', 'interno'))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Plus size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                        <span>Cadastrar Produto Balcão</span>
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('alertas_validade', 'alertas') && mostrarNaLateralSeOculto('notificacoes') && (
                    <div
                      className="sidebar-item"
                      onClick={() => {
                        fecharMenu();
                        abrirNotificacoes(produtosEstoqueBaixoCount > 0 ? 'estoque_baixo' : 'validade');
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Bell size={15} style={{ color: '#d97706', flexShrink: 0 }} />
                        <span>Notificações & Alertas</span>
                      </span>
                      {totalNotificacoes > 0 && (
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '9999px',
                            whiteSpace: 'nowrap',
                            background: produtosEstoqueBaixoCount > 0 ? '#fee2e2' : '#fef3c7',
                            color: produtosEstoqueBaixoCount > 0 ? '#dc2626' : '#b45309',
                          }}
                        >
                          {totalNotificacoes}
                        </span>
                      )}
                    </div>
                  )}

                  {(perfilAtivo === 'dona_app' ||
                    temPermissaoLoja('ocr_ia') ||
                    temPermissaoLoja('caixa') ||
                    temPermissaoLoja('estoque')) &&
                    mostrarNaLateralSeOculto('camera') && (
                    <div
                      className="sidebar-item"
                      onClick={() => {
                        fecharMenu();
                        abrirLeitorGeral();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Camera size={15} style={{ color: '#15803d', flexShrink: 0 }} />
                        <span>Escanear Código (Câmera)</span>
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('cadastrar_produtos', 'estoque') && (
                    <div
                      className="sidebar-item"
                      style={{ background: '#f5f3ff', color: '#5b21b6', border: '1px solid #ddd6fe' }}
                      onClick={() => abrirTelaPeloMenu('xml', () => setModalEntradaNotaVisivel(true))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FileCheck2 size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                        <span>Entrada de Nota (XML / NF-e)</span>
                      </span>
                    </div>
                  )}

                  {(temPermissaoOperador('ver_relatorios', 'relatorios') ||
                    temPermissaoOperador('cadastrar_produtos', 'estoque')) && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('estoque', () => abrirRelatorio())}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Layers size={15} style={{ color: '#059669', flexShrink: 0 }} />
                        <span>Posição de Estoque & Validades</span>
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('imprimir_etiquetas', 'etiquetas') && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('etiquetas', () => setModalEtiquetasVisivel(true))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Tag size={15} style={{ color: '#64748b', flexShrink: 0 }} />
                        <span>Etiquetas de Prateleira</span>
                      </span>
                    </div>
                  )}

                {perfilAtivo === 'dona_app' && (
                    <div
                      style={{
                        padding: '10px 14px',
                        margin: '4px 8px',
                        borderRadius: '10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                        title="Quantidade total de produtos cadastrados no banco de dados central"
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                          <Database size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                          <span>Produtos no Banco:</span>
                        </span>
                        <span
                          style={{
                            background: '#e0f2fe',
                            color: '#0369a1',
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 10px',
                            borderRadius: '12px',
                          }}
                        >
                          {totalProdutosCadastrados} itens
                        </span>
                      </div>
                    </div>
                  )}

                {perfilAtivo === 'dona_app' && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('cadastro', () => abrirCadastro('master'))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Crown size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                        <span>Cadastrar no Banco Master</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. DELIVERY (EXTENSÃO DO PDV) */}
          {temPermissaoOperador('gerenciar_delivery', 'delivery') && (
          <div
            style={{
              flexShrink: 0,
              border: grupoMenuAberto === 'delivery' ? '1px solid #fcd34d' : '1px solid #e2e8f0',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#ffffff',
              boxShadow:
                grupoMenuAberto === 'delivery'
                  ? '0 4px 14px -2px rgba(245, 158, 11, 0.1)'
                  : '0 1px 2px rgba(15, 23, 42, 0.03)',
              transition: 'all 0.2s ease',
            }}
          >
            <div
              onClick={() => alternarGrupoMenu('delivery')}
              style={{
                padding: '11px 12px',
                background: grupoMenuAberto === 'delivery' ? '#fffbeb' : '#ffffff',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    background: grupoMenuAberto === 'delivery' ? '#d97706' : '#fffbeb',
                    color: grupoMenuAberto === 'delivery' ? '#ffffff' : '#d97706',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <Bike size={17} strokeWidth={2.2} />
                </div>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  Delivery
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                {pedidosDelivery.filter((p) => p.status === 'pendente').length > 0 && (
                  <span
                    style={{
                      background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                      color: '#ffffff',
                      borderRadius: '9999px',
                      padding: '2px 8px',
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 6px rgba(239, 68, 68, 0.35)',
                    }}
                  >
                    {pedidosDelivery.filter((p) => p.status === 'pendente').length} NOVO
                  </span>
                )}
                <ChevronDown
                  size={16}
                  style={{
                    color: '#64748b',
                    transform: grupoMenuAberto === 'delivery' ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </div>
            </div>

            {grupoMenuAberto === 'delivery' && (
              <div
                style={{
                  padding: '8px 10px 10px 10px',
                  background: '#f8fafc',
                  borderTop: '1px solid #fde68a',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div
                  className="sidebar-item"
                  style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fcd34d' }}
                  onClick={() => abrirTelaPeloMenu('delivery', abrirGestaoDelivery)}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bike size={15} style={{ color: '#d97706', flexShrink: 0 }} />
                    <span>Painel de Pedidos</span>
                  </span>
                  {pedidosDelivery.filter((p) => p.status === 'pendente').length > 0 && (
                    <span
                      style={{
                        background: '#ef4444',
                        color: '#ffffff',
                        borderRadius: '9999px',
                        padding: '1px 7px',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {pedidosDelivery.filter((p) => p.status === 'pendente').length} NOVO
                    </span>
                  )}
                </div>

                <div
                  className="sidebar-item"
                  onClick={() => abrirTelaPeloMenu('cardapio_cliente', abrirCardapioCliente)}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShoppingBag size={15} style={{ color: '#d97706', flexShrink: 0 }} />
                    <span>Ver Cardápio do Cliente</span>
                  </span>
                </div>

                <div
                  className="sidebar-item"
                  style={
                    linkCardapioCopiadoMenu
                      ? { background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }
                      : undefined
                  }
                  onClick={() => {
                    const linksLoja = lojaAtualObj
                      ? obterLinksExclusivosLoja(lojaAtualObj, window.location.origin)
                      : null;
                    const slug = lojaAtualObj?.slug || lojaAtualObj?.id || supermercadoAtual || 'loja_matriz_01';
                    const url = linksLoja?.cardapio || `${window.location.origin}/?loja=${normalizarSlugLoja(slug)}`;
                    navigator.clipboard.writeText(url);
                    setLinkCardapioCopiadoMenu(true);
                    setTimeout(() => setLinkCardapioCopiadoMenu(false), 2500);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {linkCardapioCopiadoMenu ? (
                      <Check size={15} style={{ color: '#059669', flexShrink: 0 }} />
                    ) : (
                      <Link2 size={15} style={{ color: '#64748b', flexShrink: 0 }} />
                    )}
                    <span>{linkCardapioCopiadoMenu ? 'Link Copiado!' : 'Copiar Link do Cardápio'}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
          )}

          {/* 4. RELATÓRIOS */}
          {(temPermissaoOperador('ver_relatorios', 'relatorios') ||
            temPermissaoOperador('ver_graficos', 'graficos')) && (
            <div
              style={{
                flexShrink: 0,
                border: grupoMenuAberto === 'relatorios' ? '1px solid #bae6fd' : '1px solid #e2e8f0',
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#ffffff',
                boxShadow:
                  grupoMenuAberto === 'relatorios'
                    ? '0 4px 14px -2px rgba(2, 132, 199, 0.08)'
                    : '0 1px 2px rgba(15, 23, 42, 0.03)',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                onClick={() => alternarGrupoMenu('relatorios')}
                style={{
                  padding: '11px 12px',
                  background: grupoMenuAberto === 'relatorios' ? '#f5f3ff' : '#ffffff',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: grupoMenuAberto === 'relatorios' ? '#0284c7' : '#e0f2fe',
                      color: grupoMenuAberto === 'relatorios' ? '#ffffff' : '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <BarChart3 size={17} strokeWidth={2.2} />
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                    Relatórios
                  </span>
                </div>
                <ChevronDown
                  size={16}
                  style={{
                    color: '#64748b',
                    transform: grupoMenuAberto === 'relatorios' ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </div>

              {grupoMenuAberto === 'relatorios' && (
                <div
                  style={{
                    padding: '8px 10px 10px 10px',
                    background: '#f8fafc',
                    borderTop: '1px solid #bae6fd',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {temPermissaoOperador('ver_relatorios', 'relatorios') && (
                    <div
                      className="sidebar-item"
                      style={{ background: '#f5f3ff', color: '#5b21b6', border: '1px solid #ddd6fe' }}
                      onClick={() => abrirTelaPeloMenu('relatorios', () => abrirCentralRelatorios('faturamento'))}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <PieChart size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                        <span>Central de Relatórios & Lucro</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: '6px',
                          background: '#e0f2fe',
                          color: '#0369a1',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Hub
                      </span>
                    </div>
                  )}

                  {temPermissaoOperador('ver_graficos', 'graficos') && (
                    <div
                      className="sidebar-item"
                      onClick={() => abrirTelaPeloMenu('graficos', abrirGraficosVendas)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <TrendingUp size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                        <span>Gráficos de Faturamento</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5. CONFIGURAÇÕES & EQUIPE */}
          <div
            style={{
              flexShrink: 0,
              border: grupoMenuAberto === 'config' ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#ffffff',
              boxShadow:
                grupoMenuAberto === 'config'
                  ? '0 4px 14px -2px rgba(15, 23, 42, 0.06)'
                  : '0 1px 2px rgba(15, 23, 42, 0.03)',
              transition: 'all 0.2s ease',
            }}
          >
            <div
              onClick={() => alternarGrupoMenu('config')}
              style={{
                padding: '11px 12px',
                background: grupoMenuAberto === 'config' ? '#f1f5f9' : '#ffffff',
                color: '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    background: grupoMenuAberto === 'config' ? '#334155' : '#f1f5f9',
                    color: grupoMenuAberto === 'config' ? '#ffffff' : '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <Settings size={17} strokeWidth={2.2} />
                </div>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  Configurações & Equipe
                </span>
              </div>
              <ChevronDown
                size={16}
                style={{
                  color: '#64748b',
                  transform: grupoMenuAberto === 'config' ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </div>

            {grupoMenuAberto === 'config' && (
              <div
                style={{
                  padding: '8px 10px 10px 10px',
                  background: '#f8fafc',
                  borderTop: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                {temPermissaoOperador('gerenciar_equipe', 'usuarios') && (
                  <div
                    className="sidebar-item"
                    onClick={() => abrirTelaPeloMenu('equipe', abrirModalOperadores)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Users size={15} style={{ color: '#475569', flexShrink: 0 }} />
                      <span>Caixas & Permissões</span>
                    </span>
                  </div>
                )}

                {(perfilAtivo === 'dona_app' ||
                  perfilAtivo === 'admin_loja' ||
                  (perfilAtivo === 'caixa' &&
                    opAtualLogado?.ativo !== false &&
                    (opAtualLogado?.cargo === 'Administrador' ||
                      opAtualLogado?.cargo === 'Supervisor' ||
                      temPermissaoOperador('gerenciar_equipe')))) && (() => {
                  const qtdPagamentosFiscalAtivos = [
                    Boolean(lojaAtualObj?.configFiscal?.habilitado),
                    Boolean(chavePixEfetiva),
                    isPixOnlinePronto(configPixOnline),
                    Boolean(configDisplayPix?.ativo || displayUsbConectado),
                    isMaquininhaPronta(configMaquininha),
                  ].filter(Boolean).length;

                  return (
                    <div
                      className="sidebar-item"
                      onClick={() => {
                        setMenuAtivo(false);
                        setModalCentralPagamentosVisivel(true);
                      }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <Wallet size={15} style={{ color: '#059669', flexShrink: 0 }} />
                        <span>Pagamentos &amp; Fiscal</span>
                      </span>
                      {qtdPagamentosFiscalAtivos > 0 && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: '#dcfce7',
                            color: '#166534',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                          }}
                          title="Módulos de Pagamento e Fiscal configurados nesta loja"
                        >
                          {qtdPagamentosFiscalAtivos} {qtdPagamentosFiscalAtivos === 1 ? 'ativo' : 'ativos'}
                        </span>
                      )}
                    </div>
                  );
                })()}

                {(perfilAtivo === 'dona_app' ||
                  perfilAtivo === 'admin_loja' ||
                  (perfilAtivo === 'caixa' &&
                    opAtualLogado?.ativo !== false &&
                    (opAtualLogado?.cargo === 'Administrador' ||
                      opAtualLogado?.cargo === 'Supervisor' ||
                      temPermissaoOperador('gerenciar_equipe')))) && (
                  <div
                    className="sidebar-item"
                    onClick={() => {
                      setMenuAtivo(false);
                      abrirModalConfigEstoque();
                    }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <Settings size={15} style={{ color: '#ea580c', flexShrink: 0 }} />
                      <span>Definições</span>
                    </span>
                    {botoesOcultosPdv.length > 0 ? (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#e2e8f0',
                          color: '#334155',
                          flexShrink: 0,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {botoesOcultosPdv.length} {botoesOcultosPdv.length === 1 ? 'oculto' : 'ocultos'}
                      </span>
                    ) : permitirVendaSemEstoque ? (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#dcfce7',
                          color: '#15803d',
                          flexShrink: 0,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Ativo
                      </span>
                    ) : null}
                  </div>
                )}

                {perfilAtivo === 'dona_app' && (
                  <div
                    className="sidebar-item"
                    onClick={() => abrirTelaPeloMenu('master', abrirModalSupermercado)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Building2 size={15} style={{ color: '#475569', flexShrink: 0 }} />
                      <span>Gerenciar Lojas (Dona)</span>
                    </span>
                  </div>
                )}



                {temPermissaoOperador('alertas_whatsapp', 'alertas_whatsapp') && (
                  <div
                    className="sidebar-item"
                    onClick={() => abrirTelaPeloMenu('whatsapp', () => setModalAlertasWhatsAppVisivel(true))}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <BellRing size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                      <span>Alertas WhatsApp</span>
                    </span>
                  </div>
                )}

                {temPermissaoOperador('ver_manual_usuario', 'manual_ajuda') && (
                  <div
                    className="sidebar-item"
                    onClick={() => abrirTelaPeloMenu('manual', () => setModalManualVisivel(true))}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <BookOpen size={15} style={{ color: '#0284c7', flexShrink: 0 }} />
                      <span>Tutorial & Manual do Aplicativo</span>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RODAPÉ FIXO DO MENU LATERAL */}
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid #e2e8f0',
            background: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          {vendasPendentesCount > 0 && (
            <div
              className="sidebar-item"
              style={{
                fontWeight: 700,
                background: '#fffbeb',
                color: '#92400e',
                border: '1px solid #fde68a',
                borderRadius: '11px',
                justifyContent: 'center',
              }}
              onClick={async () => {
                const res = await sincronizarFilaOfflinePrioritaria();
                setFilaOfflineStats(obterEstatisticasFilaOffline());
                setVendasPendentesCount(obterEstatisticasFilaOffline().total);
                alert(`⚡ Sincronização Concluída!\n\n${res.sincronizados} registros prioritários gravados no Firestore.`);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={16} style={{ color: '#d97706' }} />
                <span>Sincronizar Fila ({vendasPendentesCount})</span>
              </span>
            </div>
          )}

          {filaOfflineStats.errosArquivados > 0 && (
            <button
              type="button"
              className="sidebar-item"
              style={{
                width: '100%',
                fontWeight: 700,
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                borderRadius: '11px',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              onClick={async () => {
                const res = await reenviarFilaOfflineErros();
                const statsAtual = obterEstatisticasFilaOffline();
                setFilaOfflineStats(statsAtual);
                setVendasPendentesCount(statsAtual.total);
                alert(
                  `🔁 Reenvio Concluído!\n\n` +
                    `${res.sincronizados} registro(s) sincronizado(s) com o Firestore.` +
                    (statsAtual.errosArquivados > 0
                      ? `\nAinda restam ${statsAtual.errosArquivados} registro(s) com falha.`
                      : '')
                );
              }}
            >
              <span>⚠️ Falhas de sincronização ({filaOfflineStats.errosArquivados}) — Reenviar</span>
            </button>
          )}

          <button
            type="button"
            disabled={atualizandoSistema}
            onClick={() => {
              setAtualizandoSistema(true);
              forcarAtualizacaoSistema().catch(() => setAtualizandoSistema(false));
            }}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '11px',
              border: novaVersaoDisponivel ? '1px solid #4f46e5' : '1px solid #cbd5e1',
              background: novaVersaoDisponivel ? '#eef2ff' : '#f8fafc',
              color: novaVersaoDisponivel ? '#3730a3' : '#334155',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: atualizandoSistema ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <span>
              {atualizandoSistema
                ? 'Atualizando...'
                : novaVersaoDisponivel
                  ? `🚀 Atualizar para ${novaVersaoDisponivel}`
                  : `🔄 Atualizar Sistema (${APP_VERSION})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              fecharMenu();
              handleLogout();
            }}
            style={{
              width: '100%',
              padding: '11px 14px',
              borderRadius: '12px',
              background: '#fff1f2',
              color: '#e11d48',
              border: '1px solid #ffe4e6',
              fontWeight: 700,
              fontSize: '0.84rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <LogOut size={16} strokeWidth={2.2} />
            <span>Sair da Conta / Trocar Usuário</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="espaco-topo">
        {isLojaBloqueadaPeloDono && perfilAtivo !== 'dona_app' ? (
          <div style={{ maxWidth: '600px', margin: '30px auto', padding: '16px' }}>
            <div
              style={{
                background: '#fef2f2',
                border: '2px solid #ef4444',
                borderRadius: '16px',
                padding: '32px 24px',
                textAlign: 'center',
                boxShadow: '0 10px 25px rgba(239, 68, 68, 0.15)',
              }}
            >
              <div style={{ fontSize: '3.5rem', marginBottom: '12px' }}>🛑</div>
              <h2 style={{ color: '#991b1b', fontSize: '1.35rem', fontWeight: 800, marginBottom: '8px' }}>
                Acesso do Supermercado Suspenso
              </h2>
              <p style={{ color: '#7f1d1d', fontSize: '0.95rem', lineHeight: 1.5, marginBottom: '14px' }}>
                O supermercado <b>{nomeSupermercadoAtivo}</b> está temporariamente bloqueado pela <b>Dona do Aplicativo</b>.
              </p>
              {lojaAtualObj?.motivoBloqueio && (
                <div
                  style={{
                    background: '#fff',
                    border: '1px dashed #f87171',
                    borderRadius: '8px',
                    padding: '12px',
                    color: '#b91c1c',
                    fontSize: '0.88rem',
                    marginBottom: '20px',
                    textAlign: 'left',
                  }}
                >
                  <b>Motivo informado pelo Dono do App:</b>
                  <div style={{ marginTop: '4px', color: '#7f1d1d' }}>{lojaAtualObj.motivoBloqueio}</div>
                </div>
              )}
              <p style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '22px' }}>
                Por segurança, os módulos e acessos de equipe foram pausados para este supermercado.
              </p>
              <button
                type="button"
                className="btn"
                style={{
                  background: '#dc2626',
                  color: '#fff',
                  padding: '12px 24px',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.92rem',
                }}
                onClick={handleLogout}
              >
                🚪 Sair / Trocar de Usuário
              </button>
            </div>
          </div>
        ) : perfilAtivo === 'caixa' && opAtualLogado && opAtualLogado.ativo === false ? (
          <div style={{ maxWidth: '600px', margin: '30px auto', padding: '16px' }}>
            <div
              style={{
                background: '#fef2f2',
                border: '2px solid #ef4444',
                borderRadius: '16px',
                padding: '32px 24px',
                textAlign: 'center',
                boxShadow: '0 10px 25px rgba(239, 68, 68, 0.15)',
              }}
            >
              <div style={{ fontSize: '3.5rem', marginBottom: '12px' }}>🚫</div>
              <h2 style={{ color: '#991b1b', fontSize: '1.35rem', fontWeight: 800, marginBottom: '8px' }}>
                Acesso de Funcionário Desativado
              </h2>
              <p style={{ color: '#7f1d1d', fontSize: '0.95rem', lineHeight: 1.5, marginBottom: '20px' }}>
                Seu cadastro de operador (<b>{opAtualLogado.nome}</b>) foi inativado ou bloqueado pelo Administrador do <b>{nomeSupermercadoAtivo}</b>.
              </p>
              <button
                type="button"
                className="btn"
                style={{
                  background: '#dc2626',
                  color: '#fff',
                  padding: '12px 24px',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.92rem',
                }}
                onClick={handleLogout}
              >
                🚪 Sair / Trocar de Usuário
              </button>
            </div>
          </div>
        ) : perfilAtivo !== 'dona_app' && !temPermissaoLoja('caixa') && !temPermissaoLoja('estoque') && !temPermissaoLoja('relatorios') && !temPermissaoLoja('usuarios') ? (
          <div style={{ maxWidth: '640px', margin: '40px auto', padding: '16px' }}>
            <div
              style={{
                background: '#ffffff',
                border: '1.5px solid #cbd5e1',
                borderRadius: '16px',
                padding: '36px 28px',
                textAlign: 'center',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.06)',
              }}
            >
              <div style={{ fontSize: '3.5rem', marginBottom: '14px' }}>📜</div>
              <h2 style={{ color: '#1e293b', fontSize: '1.4rem', fontWeight: 800, marginBottom: '8px' }}>
                Portal do Supermercado: {nomeSupermercadoAtivo}
              </h2>
              <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '18px' }}>
                Os módulos operacionais (PDV, Estoque, Caixas e Relatórios) estão desabilitados pela Dona do Aplicativo para este cadastro.
              </p>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '16px',
                  marginBottom: '24px',
                  textAlign: 'left',
                  fontSize: '0.88rem',
                  color: '#334155',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '6px', color: '#0f172a' }}>
                  ✅ Acesso Autorizado ao Termo de Sigilo & Concordância:
                </div>
                <div>Você pode consultar e verificar o termo de sigilo, confidencialidade e regras de segurança a qualquer momento.</div>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  style={{
                    background: '#0284c7',
                    color: '#fff',
                    padding: '12px 20px',
                    fontWeight: 700,
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.92rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  onClick={() => {
                    setTermoApenasLeitura(true);
                    setModalTermoVisivel(true);
                  }}
                >
                  <span>📜</span>
                  <span>Ver Termo de Sigilo & Concordância</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{
                    background: '#f1f5f9',
                    color: '#334155',
                    padding: '12px 20px',
                    fontWeight: 700,
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    cursor: 'pointer',
                    fontSize: '0.92rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  onClick={handleLogout}
                >
                  <span>🚪</span>
                  <span>Sair da Conta</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>

            {/* CONTAINER PRINCIPAL CAIXA PDV & COLUNA DELIVERY (ESTILO ATENDEJÁ) */}
            <div
              className="layout-caixa-delivery-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: (colunaDeliveryFixaVisivel && (temPermissaoOperador('vender', 'caixa') || temPermissaoOperador('gerenciar_delivery', 'delivery'))) ? 'minmax(0, 1fr) clamp(355px, 30vw, 455px)' : 'minmax(0, 1fr)',
                gap: '16px',
                alignItems: 'start',
              }}
            >
              <div
                className="coluna-produtos-principal"
                style={{ minWidth: 0 }}
                onScroll={(e) => {
                  if (limiteVisivelPdv >= totalItensPdv) return;
                  const el = e.currentTarget;
                  if (el.scrollHeight - el.scrollTop - el.clientHeight < 500) {
                    setLimiteVisivelPdv((prev) => Math.min(totalItensPdv, prev + 60));
                  }
                }}
              >
                {/* Quick Filter Pill Buttons */}
                {mostrarBotaoPdv('filtros_tipo') && (
                <div
                  className="barra-filtros-produtos-fixa"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '0 16px 10px 16px',
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    flexShrink: 0,
                  }}
                >
              <button
                type="button"
                onClick={() => setFiltroTipoProduto('todos')}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  border: filtroTipoProduto === 'todos' ? '1px solid #0284c7' : '1px solid #e2e8f0',
                  cursor: 'pointer',
                  background: filtroTipoProduto === 'todos' ? '#0284c7' : '#ffffff',
                  color: filtroTipoProduto === 'todos' ? '#ffffff' : '#475569',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: filtroTipoProduto === 'todos' ? '0 1px 3px rgba(2,132,199,0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <Package size={14} strokeWidth={2.2} />
                <span>Todos ({estoque.length})</span>
              </button>

              {acrescimoHorarioAtivoAgora && configAcrescimoHorario && (
                <span
                  title={`Acréscimo de horário 24h ativo das ${configAcrescimoHorario.horaInicio} às ${configAcrescimoHorario.horaFim}`}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '8px',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    background: '#eef2ff',
                    color: '#3730a3',
                    border: '1px solid #c7d2fe',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  🌙 24h ({configAcrescimoHorario.horaInicio}–{configAcrescimoHorario.horaFim}):{' '}
                  {configAcrescimoHorario.modo === 'todos'
                    ? `+${configAcrescimoHorario.percentualGeral}%`
                    : 'Por item'}
                </span>
              )}

              <button
                type="button"
                onClick={() => setFiltroTipoProduto('interno')}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  border: filtroTipoProduto === 'interno' ? '1px solid #0284c7' : '1px solid #e2e8f0',
                  cursor: 'pointer',
                  background: filtroTipoProduto === 'interno' ? '#0284c7' : '#ffffff',
                  color: filtroTipoProduto === 'interno' ? '#ffffff' : '#475569',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: filtroTipoProduto === 'interno' ? '0 1px 3px rgba(2,132,199,0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <Tag size={14} strokeWidth={2.2} />
                <span>
                  {ehLojaAgropecuaria
                    ? `Granel / Cód. Próprio (${countInternos})`
                    : ehLojaUtilidadesLar
                    ? `Código Próprio / Avulsos (${countInternos})`
                    : `Balcão & Adega (${countInternos})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroTipoProduto('padrao')}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  border: filtroTipoProduto === 'padrao' ? '1px solid #0284c7' : '1px solid #e2e8f0',
                  cursor: 'pointer',
                  background: filtroTipoProduto === 'padrao' ? '#0284c7' : '#ffffff',
                  color: filtroTipoProduto === 'padrao' ? '#ffffff' : '#475569',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: filtroTipoProduto === 'padrao' ? '0 1px 3px rgba(2,132,199,0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <ScanBarcode size={14} strokeWidth={2.2} />
                <span>
                  {ehLojaNaoAdega
                    ? `Com Cód. Fábrica (${countPadrao})`
                    : `Industrial / EAN (${countPadrao})`}
                </span>
              </button>

              {(vencidosOuHoje.length > 0 ||
                (alertasDespesasResumo.totalAlertas > 0 &&
                  (perfilAtivo === 'dona_app' ||
                    perfilAtivo === 'admin_loja' ||
                    temPermissaoOperador('gestao_caixa', 'gestao_caixa') ||
                    temPermissaoOperador('alertas_validade', 'alertas')))) && (
                <div
                  style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                  }}
                >
                  {vencidosOuHoje.length > 0 && (
                    <button
                      type="button"
                      onClick={() => abrirNotificacoes('validade')}
                      title="Ver produtos vencidos ou que vencem hoje"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        border: '1px solid #fecaca',
                        background: '#ffffff',
                        color: '#b91c1c',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '7px',
                        cursor: 'pointer',
                        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          background: '#ef4444',
                          flexShrink: 0,
                        }}
                      />
                      <span>
                        {vencidosOuHoje.length} {vencidosOuHoje.length === 1 ? 'item vencido / hoje' : 'itens vencidos / hoje'}
                      </span>
                      <span
                        style={{
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: '6px',
                        }}
                      >
                        Ver
                      </span>
                    </button>
                  )}

                  {alertasDespesasResumo.totalAlertas > 0 &&
                    (perfilAtivo === 'dona_app' ||
                      perfilAtivo === 'admin_loja' ||
                      temPermissaoOperador('gestao_caixa', 'gestao_caixa') ||
                      temPermissaoOperador('alertas_validade', 'alertas')) && (() => {
                      const urgente = alertasDespesasResumo.temUrgente;
                      const totalAl = alertasDespesasResumo.totalAlertas;
                      const qtdVenc = alertasDespesasResumo.vencidas.length;
                      const qtdHoje = alertasDespesasResumo.vencemHoje.length;
                      const qtdAmanha = alertasDespesasResumo.vencemAmanha.length;
                      const qtdAnt = alertasDespesasResumo.vencendoAntecipado.length;

                      let rotuloPilula = `${totalAl} ${totalAl === 1 ? 'boleto a vencer' : 'boletos a vencer'}`;
                      if (qtdVenc > 0 && qtdHoje === 0 && qtdAmanha === 0 && qtdAnt === 0) {
                        rotuloPilula = `${totalAl} ${totalAl === 1 ? 'boleto vencido' : 'boletos vencidos'}`;
                      } else if (qtdVenc > 0 && qtdHoje > 0) {
                        rotuloPilula = `${totalAl} boletos (vencido / hoje)`;
                      } else if (qtdVenc > 0) {
                        rotuloPilula = `${totalAl} boletos (vencido / a vencer)`;
                      } else if (qtdHoje > 0 && (qtdAmanha > 0 || qtdAnt > 0)) {
                        rotuloPilula = `${totalAl} boletos (hoje / amanhã)`;
                      } else if (qtdHoje > 0) {
                        rotuloPilula = `${totalAl} ${totalAl === 1 ? 'boleto vence hoje' : 'boletos vencem hoje'}`;
                      } else if (qtdAmanha > 0 && qtdAnt === 0) {
                        rotuloPilula = `${totalAl} ${totalAl === 1 ? 'boleto vence amanhã' : 'boletos vencem amanhã'}`;
                      }

                      return (
                        <button
                          type="button"
                          onClick={() => abrirNotificacoes('boletos')}
                          title="Ver boletos e despesas a vencer ou vencidos"
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            border: `1px solid ${urgente ? '#fecaca' : '#fde68a'}`,
                            background: '#ffffff',
                            color: urgente ? '#b91c1c' : '#b45309',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '7px',
                            cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              background: urgente ? '#ef4444' : '#f59e0b',
                              flexShrink: 0,
                            }}
                          />
                          <span>{rotuloPilula}</span>
                          <span
                            style={{
                              background: urgente ? '#fef2f2' : '#fffbeb',
                              color: urgente ? '#dc2626' : '#d97706',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            Ver
                          </span>
                        </button>
                      );
                    })()}
                </div>
              )}
            </div>
            )}

            <div className="grid-produtos" id="grid-produtos">
              {itensPdvPaginados.length === 0 ? (
                <div className="vazio">
                  {filtroTipoProduto === 'interno'
                    ? ehLojaNaoAdega
                      ? 'Nenhum produto avulso/código próprio cadastrado nesta loja. Toque em "+ Produto" para cadastrar itens sem código de barras.'
                      : 'Nenhum produto interno/balcão cadastrado nesta loja. Toque em "+ Balcão" para cadastrar espetinhos, doses ou itens sem código de barras.'
                    : 'Nenhum produto cadastrado no estoque desta loja.'}
                </div>
              ) : (
                itensPdvPaginados.map((p, pIdx) => {
                  const loteValido =
                    p.lotes.find((l) => {
                      const dt = new Date(l.validade + 'T00:00:00');
                      return dt.getTime() > hoje.getTime() && l.qtd > 0;
                    }) ||
                    p.lotes.find((l) => l.qtd > 0) ||
                    p.lotes[0];

                  const primeiraValidade = loteValido?.validade || p.lotes[0]?.validade || '';
                  const primeiroLote = loteValido?.lote || p.lotes[0]?.lote || '';
                  const fotoCard = obterFotoProduto(p.codigo, p.foto);
                  const itemCompleto = estoque.find(
                    (it) => it.codigo === p.codigo && it.validade === primeiraValidade && it.lote === primeiroLote
                  ) || estoque.find((it) => it.codigo === p.codigo);
                  const isInternoCard = p.tipoCadastro === 'interno' || itemCompleto?.tipoCadastro === 'interno';
                  const isIlimitadoCard =
                    ehProdutoEstoqueIlimitado(p) ||
                    (itemCompleto ? ehProdutoEstoqueIlimitado(itemCompleto) : false);
                  const qtdNoCarrinho = carrinho
                    .filter((c) => c.codigo === p.codigo)
                    .reduce((acc, c) => acc + c.quantidade, 0);
                  const qtdNaComanda =
                    modoComandaLateralAtivo && comandaAtivaLateral
                      ? comandaAtivaLateral.itens
                          .filter((it) => it.codigo === p.codigo)
                          .reduce((acc, it) => acc + it.quantidade, 0)
                      : 0;

                  return (
                    <div className="card-produto" key={`card_${p.codigo || pIdx}_${pIdx}`}>
                      <div
                        className="foto-produto"
                        onClick={() => {
                          if (modoComandaLateralAtivo && itemCompleto) {
                            handleAdicionarProdutoNaComandaAtiva(itemCompleto, 1);
                          } else if (typeof window !== 'undefined' && window.innerWidth >= 768 && itemCompleto) {
                            adicionarAoCarrinho(itemCompleto, 1);
                            setColunaDeliveryFixaVisivel(true);
                            setAbaPainelLateral('caixa');
                          } else {
                            abrirVenda(p.codigo, primeiraValidade, primeiroLote);
                          }
                        }}
                      >
                        {fotoCard ? (
                          <img
                            src={fotoCard}
                            alt={p.nome}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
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
                            {ehLojaAgropecuaria ? '🌾 Agro' : ehLojaUtilidadesLar ? '🏠 Loja' : '🍢 Adega'}
                          </div>
                        )}
                        {qtdNaComanda > 0 ? (
                          <div
                            style={{
                              position: 'absolute',
                              top: '6px',
                              right: '6px',
                              background: '#ea580c',
                              color: '#fff',
                              borderRadius: '12px',
                              padding: '2px 7px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                            }}
                          >
                            🍽️ {qtdNaComanda} na comanda
                          </div>
                        ) : qtdNoCarrinho > 0 && (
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
                            🛒 {qtdNoCarrinho} no carrinho
                          </div>
                        )}
                      </div>
                      <div className="info-card">
                        <div>
                          <div
                            className="nome-prod"
                            onClick={() => {
                              if (modoComandaLateralAtivo && itemCompleto) {
                                handleAdicionarProdutoNaComandaAtiva(itemCompleto, 1);
                              } else if (typeof window !== 'undefined' && window.innerWidth >= 768 && itemCompleto) {
                                adicionarAoCarrinho(itemCompleto, 1);
                                setColunaDeliveryFixaVisivel(true);
                                setAbaPainelLateral('caixa');
                              } else {
                                abrirVenda(p.codigo, primeiraValidade, primeiroLote);
                              }
                            }}
                          >
                            {p.nome}
                          </div>
                          <div className="detalhe" style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                            <span>Cód: {p.codigo}</span>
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
                                Interno
                              </span>
                            )}
                          </div>
                          {itemCompleto?.variacaoDetalhe && (
                            <div
                              style={{
                                marginTop: '2px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: '#0369a1',
                                background: '#f0f9ff',
                                border: '1px solid #bae6fd',
                                borderRadius: '5px',
                                padding: '1px 6px',
                                display: 'inline-block',
                                maxWidth: '100%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={itemCompleto.variacaoDetalhe}
                            >
                              {itemCompleto.variacaoDetalhe}
                            </div>
                          )}
                        </div>
                        <div style={{ marginTop: '4px' }}>
                          <div className="detalhe">
                            {isIlimitadoCard ? (
                              <span style={{ color: '#059669', fontWeight: 700 }}>
                                ♾️ Produção Contínua (Balcão)
                              </span>
                            ) : p.qtdTotal <= 0 ? (
                              <span style={{ color: '#dc2626', fontWeight: 700 }}>
                                Estoque Total: <b>0 un (Zerado)</b>
                              </span>
                            ) : (
                              <>
                                Estoque Total: <b>{p.qtdTotal} un</b>
                              </>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', gap: '4px' }}>
                            {(() => {
                              const resPreco = obterPrecoVendaEfetivo({
                                codigo: p.codigo,
                                preco_venda: p.preco_venda,
                              });
                              return (
                                <div className="detalhe preco-destaque" style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                  <span>R$ {resPreco.precoFinal.toFixed(2)}</span>
                                  {resPreco.acrescimoAtivo && (
                                    <span
                                      title={`Preço normal: R$ ${resPreco.precoBase.toFixed(2)} (+${resPreco.percentualAplicado}% no horário 24h)`}
                                      style={{
                                        fontSize: '0.64rem',
                                        fontWeight: 800,
                                        background: '#eef2ff',
                                        color: '#4338ca',
                                        border: '1px solid #c7d2fe',
                                        borderRadius: '999px',
                                        padding: '0 5px',
                                        lineHeight: 1.4,
                                      }}
                                    >
                                      🌙 +{resPreco.percentualAplicado}%
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {itemCompleto && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (modoComandaLateralAtivo) {
                                    handleAdicionarProdutoNaComandaAtiva(itemCompleto, 1);
                                  } else {
                                    adicionarAoCarrinho(itemCompleto, 1);
                                  }
                                }}
                                title={
                                  modoComandaLateralAtivo
                                    ? comandaAtivaLateral
                                      ? `Lançar 1 unidade na comanda de ${comandaAtivaLateral.nomeCliente}`
                                      : 'Abrir comanda e lançar 1 unidade'
                                    : 'Adicionar 1 unidade ao Carrinho de Vendas'
                                }
                                style={{
                                  background: modoComandaLateralAtivo ? '#fff7ed' : '#e0f2fe',
                                  color: modoComandaLateralAtivo ? '#c2410c' : '#0369a1',
                                  border: `1px solid ${modoComandaLateralAtivo ? '#fdba74' : '#7dd3fc'}`,
                                  borderRadius: '6px',
                                  padding: '4px 8px',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                }}
                              >
                                <span>{modoComandaLateralAtivo ? '🍽️' : '🛒'}</span>
                                <span>{modoComandaLateralAtivo ? '+ Comanda' : '+ Carrinho'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Sentinela de carregamento progressivo sob demanda na rolagem */}
              {limiteVisivelPdv < totalItensPdv && (
                <div
                  ref={sentinelaScrollPdvRef}
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '16px 10px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setLimiteVisivelPdv((prev) => Math.min(totalItensPdv, prev + 60))}
                    style={{
                      background: '#ffffff',
                      color: '#0284c7',
                      border: '1px solid #bae6fd',
                      borderRadius: '8px',
                      padding: '8px 16px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Mostrar mais produtos ({Math.min(limiteVisivelPdv, totalItensPdv)} de {totalItensPdv})
                  </button>
                </div>
              )}
              {limiteVisivelPdv >= totalItensPdv && totalItensPdv > 60 && (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    textAlign: 'center',
                    padding: '16px 10px',
                    color: '#94a3b8',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  ✓ Todos os {totalItensPdv} produtos foram carregados
                </div>
              )}
            </div>


              </div>

              {/* COLUNA FIXA LATERAL: ABAS CAIXA PDV, COMANDAS & DELIVERY - SOMENTE DESKTOP */}
              {colunaDeliveryFixaVisivel && (temPermissaoOperador('vender', 'caixa') || temPermissaoOperador('gerenciar_delivery', 'delivery')) && (() => {
                const podeCaixaLateral = temPermissaoOperador('vender', 'caixa');
                const podeDeliveryLateral = temPermissaoOperador('gerenciar_delivery', 'delivery');
                const abaAtiva = !podeCaixaLateral && podeDeliveryLateral
                  ? 'delivery'
                  : !podeDeliveryLateral && podeCaixaLateral && abaPainelLateral === 'delivery'
                    ? 'caixa'
                    : usaOrcamento && abaPainelLateral === 'comandas' ? 'caixa' : abaPainelLateral;

                return (
                  <div
                    className="coluna-delivery-fixa-lateral hidden lg:flex"
                    style={{ gap: '8px' }}
                  >
                    {/* CONTEÚDO DA ABA SELECIONADA */}
                    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                      {abaAtiva === 'caixa' ? (
                        <CaixaPdvLateralPanel
                          key={supermercadoAtual}
                          carrinho={carrinho}
                          onAlterarQuantidade={alterarQuantidadeCarrinho}
                          onRemoverItem={removerItemCarrinho}
                          onAdicionarItemAvulso={adicionarItemAvulsoCarrinho}
                          onLimparCarrinho={limparCarrinho}
                          onFinalizarVenda={finalizarVendaCarrinho}
                          clientesDevedores={clientesDevedores}
                          onAbrirCadastroCliente={() => setModalDevedoresVisivel(true)}
                          sessaoCaixaAberta={!!(sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto')}
                          onAbrirCaixaModal={() => setModalCaixaVisivel(true)}
                          obterFotoProduto={obterFotoProduto}
                          onAbrirLeitorCameraContinuo={abrirLeitorCarrinho}
                          ultimoItemBipadoToast={ultimoItemBipadoToast}
                          nfceHabilitada={Boolean(lojaAtualObj?.configFiscal?.habilitado)}
                          nfceAutoPadrao={Boolean(lojaAtualObj?.configFiscal?.emitirAutomaticoNoPdv)}
                          nfceAmbiente={lojaAtualObj?.configFiscal?.ambiente || 'homologacao'}
                          onEnviarParaComanda={
                            usaOrcamento
                              ? () => abrirTelaPeloMenu('comandas', () => setModalComandasVisivel(true))
                              : handleEnviarCarrinhoParaComanda
                          }
                          rotuloBotaoComanda={usaOrcamento ? '📋 Orçamento' : undefined}
                          tituloBotaoComanda={
                            usaOrcamento
                              ? 'Gerar um orçamento com os itens do carrinho (não baixa estoque)'
                              : undefined
                          }
                          chavePix={chavePixEfetiva}
                          nomeLoja={nomeSupermercadoAtivo}
                          cidadeLoja={lojaAtualObj?.cidade || ''}
                          podeDarDesconto={temPermissaoOperador('dar_desconto', 'caixa')}
                          lojaId={supermercadoAtual}
                          displayPixConfig={configDisplayPix}
                          displayUsbConectado={displayUsbConectado}
                          pausarDisplayPix={modalCarrinhoVisivel || modalComandasVisivel}
                          onAbrirConfigDisplayPix={() => setModalConfigDisplayPixVisivel(true)}
                          configMaquininha={configMaquininha}
                          onAbrirConfigMaquininha={() => setModalConfigMaquininhaVisivel(true)}
                          configPixOnline={configPixOnline}
                          onAbrirConfigPixOnline={() => setModalConfigPixOnlineVisivel(true)}
                        />
                      ) : abaAtiva === 'comandas' ? (
                        <ComandasPanel
                          comandas={comandasLocais}
                          estoque={estoque}
                          loja={lojaAtualObj}
                          sessaoCaixaAberta={!!(sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto')}
                          onAbrirCaixaModal={() => setModalCaixaVisivel(true)}
                          onCriarComanda={handleCriarComandaLocal}
                          onAtualizarComanda={handleAtualizarComandaLocal}
                          onFecharComandaComVenda={handleFecharComandaComVenda}
                          onCancelarComanda={handleCancelarComandaLocal}
                          onLimparComandasFechadas={handleLimparComandasFechadasLocal}
                          podeDarDesconto={temPermissaoOperador('dar_desconto', 'caixa')}
                          clientesDevedores={clientesDevedores}
                          onAbrirCadastroDevedor={() => setModalDevedoresVisivel(true)}
                          obterFotoProduto={obterFotoProduto}
                          chavePix={chavePixEfetiva}
                          modoLateral
                          onExpandir={() => setModalComandasVisivel(true)}
                          comandaSelecionadaId={comandaLateralSelecionadaId}
                          onSelectComandaId={setComandaLateralSelecionadaId}
                          visaoLateral={comandaLateralAbertaNaTela ? 'detalhe' : 'lista'}
                          onChangeVisaoLateral={(v) => setComandaLateralAbertaNaTela(v === 'detalhe')}
                          onAbrirLeitorCamera={abrirLeitorCarrinho}
                          permitirVendaSemEstoque={permitirVendaSemEstoque}
                          displayPixConfig={configDisplayPix}
                          displayUsbConectado={displayUsbConectado}
                          pausarDisplayPix={modalComandasVisivel || modalCarrinhoVisivel}
                          configMaquininha={configMaquininha}
                          onAbrirConfigMaquininha={() => setModalConfigMaquininhaVisivel(true)}
                          configPixOnline={configPixOnline}
                          onAbrirConfigPixOnline={() => setModalConfigPixOnlineVisivel(true)}
                        />
                      ) : (
                        <CaixaDeliveryPanel
                          pedidos={pedidosDelivery}
                          loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || listaSupermercados[0] || null}
                          configDelivery={configDelivery}
                          estoque={estoque}
                          onAtualizarStatus={handleAtualizarStatusPedidoDelivery}
                          onAtualizarPedido={handleAtualizarPedidoLocal}
                          onConfirmarEntregaPin={handleConfirmarEntregaPin}
                          onRemoverItemPedido={handleRemoverItemPedidoDelivery}
                          onAbrirPromocoes={() => setModalPromocoesDeliveryVisivel(true)}
                          onAbrirCardapioCliente={() => setModalCardapioClienteVisivel(true)}
                          onAbrirNfcePedido={(pedido) => {
                            const vendaReal = vendas.find(
                              (v) =>
                                v.pedidoDeliveryId === pedido.id ||
                                v.id === `ven_${pedido.id}` ||
                                v.id === `ven_del_${pedido.lojaId || supermercadoAtual}_${pedido.numeroPedido}` ||
                                v.id === `ven_del_${pedido.numeroPedido}`
                            );
                            if (vendaReal) {
                              setVendaCupomVer(vendaReal);
                              return;
                            }
                            alert(
                              `Aceite o Pedido #${pedido.numeroPedido} primeiro para gerar a venda e emitir a NFC-e com baixa de estoque.`
                            );
                          }}
                          onImprimirComanda={(pedido) => {
                            const vendaReal = vendas.find(
                              (v) =>
                                v.pedidoDeliveryId === pedido.id ||
                                v.id === `ven_${pedido.id}` ||
                                v.id === `ven_del_${pedido.lojaId || supermercadoAtual}_${pedido.numeroPedido}` ||
                                v.id === `ven_del_${pedido.numeroPedido}`
                            );
                            if (vendaReal) {
                              setVendaCupomVer(vendaReal);
                              return;
                            }
                            const novaVendaSimulada: Venda = {
                              id: `ven_${pedido.id}`,
                              pedidoDeliveryId: pedido.id,
                              numeroVenda: pedido.numeroPedido,
                              data: pedido.data,
                              hora: pedido.hora,
                              timestamp: pedido.timestamp,
                              itens: pedido.itens.map((it) => ({
                                codigo: it.codigo,
                                nome: it.nome,
                                quantidade: it.quantidade,
                                preco_unitario: it.preco_unitario,
                                preco_custo: it.preco_custo,
                                subtotal: it.subtotal,
                              })),
                              subtotal: pedido.subtotal,
                              desconto: 0,
                              taxaEntrega: pedido.taxaEntrega,
                              valorTotal: pedido.valorTotal,
                              total: pedido.valorTotal,
                              formaPagamento: pedido.formaPagamento === 'pix' ? 'pix' : pedido.formaPagamento === 'dinheiro' ? 'dinheiro' : pedido.formaPagamento === 'cartao_debito' ? 'cartao_debito' : 'cartao_credito',
                              valorRecebido: pedido.trocoPara || pedido.valorTotal,
                              troco: pedido.trocoPara ? Math.max(0, pedido.trocoPara - pedido.valorTotal) : 0,
                              status: 'concluida',
                              lojaId: pedido.lojaId,
                              operadorId: operadorAtivoId || 'caixa_delivery',
                              origem: 'delivery',
                            };
                            setVendaCupomVer(novaVendaSimulada);
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </>
        )}
      </main>

      {/* FULL REPORT SCREEN */}
      {relatorioCheioVisivel && (
      <div
        className="tela-relatorio-cheia"
        id="telaRelatorioCheia"
        style={{ display: 'flex' }}
      >
        <div className="cabecalho-relatorio">
          <h2 id="tituloRelatorioCheio">
            Relatório de Estoque ({nomeSupermercadoAtivo})
          </h2>
          <button className="btn-voltar-rel" onClick={fecharRelatorio}>
            Voltar
          </button>
        </div>
        <div className="corpo-relatorio-cheio">
          {modoRelatorioAtual === 'estoque' && (() => {
            const hojeIso = obterDataLocalISO();
            const estoqueFisico = estoque.filter((i) => !ehProdutoEstoqueIlimitado(i));
            const itensBalcao = estoque.filter((i) => ehProdutoEstoqueIlimitado(i));

            const totalItensQtd = estoqueFisico.reduce((acc, i) => acc + (Number(i.quantidade) || 0), 0);
            const totalValorVenda = estoqueFisico.reduce((acc, i) => acc + ((Number(i.quantidade) || 0) * (Number(i.preco_venda) || 0)), 0);
            const totalValorCusto = estoqueFisico.reduce((acc, i) => acc + ((Number(i.quantidade) || 0) * (Number(i.preco_custo) || (Number(i.preco_venda) || 0) * 0.7)), 0);
            const itensVencidos = estoqueFisico.filter((i) => i.validade && i.validade < hojeIso);
            const itensBaixo = estoqueFisico.filter((i) => (Number(i.quantidade) || 0) <= 5);

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
                {/* KPIS DE ESTOQUE */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                  <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total de Peças (Físico)</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
                      {totalItensQtd} <small style={{ fontSize: '0.75rem', fontWeight: 400 }}>unid.</small>
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Valor de Venda (Físico)</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#16a34a' }}>
                      R$ {totalValorVenda.toFixed(2).replace('.', ',')}
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Custo Estimado (Físico)</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0284c7' }}>
                      R$ {totalValorCusto.toFixed(2).replace('.', ',')}
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Balcão / Sob Demanda</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0284c7' }}>
                      {itensBalcao.length} <small style={{ fontSize: '0.75rem' }}>cadastrados</small>
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Alertas de Validade / Qtd</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: itensVencidos.length > 0 ? '#dc2626' : '#d97706' }}>
                      {itensVencidos.length} <small style={{ fontSize: '0.75rem' }}>vencidos</small> / {itensBaixo.length} <small style={{ fontSize: '0.75rem' }}>baixos</small>
                    </div>
                  </div>
                </div>

                {/* FILTROS E AÇÕES DE ESTOQUE */}
                <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <form
                      role="search"
                      autoComplete="off"
                      onSubmit={(e) => e.preventDefault()}
                      className="linha-input"
                      style={{ flex: 1, minWidth: '200px', marginBottom: 0 }}
                    >
                      <input
                        type="search"
                        id="buscaRelatorio"
                        name="search_query_relatorio_estoque"
                        role="searchbox"
                        aria-autocomplete="none"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        inputMode="search"
                        enterKeyHint="search"
                        data-form-type="other"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        className="input-modal"
                        style={{ marginBottom: 0 }}
                        placeholder="Pesquisar por nome ou código..."
                        value={buscaRelatorio.toLowerCase().includes('rodrigo.souza') ? '' : buscaRelatorio}
                        onChange={(e) => {
                          const v = e.target.value;
                          setBuscaRelatorio(v.toLowerCase().includes('rodrigo.souza') ? '' : v);
                        }}
                      />
                      <button type="button" className="btn-cam-pequeno" onClick={abrirLeitorRelatorio} title="Escanear Código no Relatório">
                        📷
                      </button>
                    </form>

                    <select
                      className="input-modal"
                      value={filtroStatusEstoque}
                      onChange={(e) => setFiltroStatusEstoque(e.target.value as any)}
                      style={{ width: 'auto', minWidth: '130px', marginBottom: 0 }}
                    >
                      <option value="todos">Status: Todos</option>
                      <option value="vencidos">🚨 Apenas Vencidos</option>
                      <option value="vencendo30">⚠️ Vencem em 30 dias</option>
                      <option value="baixo">📉 Estoque Baixo (≤5)</option>
                    </select>

                    <select
                      className="input-modal"
                      value={ordenacaoEstoque}
                      onChange={(e) => setOrdenacaoEstoque(e.target.value as any)}
                      style={{ width: 'auto', minWidth: '140px', marginBottom: 0 }}
                    >
                      <option value="nome">Ordenar: Nome (A-Z)</option>
                      <option value="validade">Ordenar: Validade Próxima</option>
                      <option value="maior_preco">Ordenar: Maior Preço</option>
                      <option value="menor_preco">Ordenar: Menor Preço</option>
                      <option value="maior_qtd">Ordenar: Maior Quantidade</option>
                      <option value="menor_qtd">Ordenar: Menor Quantidade</option>
                    </select>

                    {temPermissaoOperador('cadastrar_produtos', 'estoque') && (
                      <button
                        type="button"
                        className="btn"
                        style={{
                          flex: '0 0 auto',
                          width: 'auto',
                          background: '#0284c7',
                          color: '#fff',
                          padding: '8px 14px',
                          fontSize: '0.82rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          whiteSpace: 'nowrap',
                        }}
                        onClick={() => {
                          const termoBusca = buscaRelatorio.trim();
                          abrirCadastro('estoque', 'padrao');
                          if (/^\d{6,14}$/.test(termoBusca)) {
                            setCadCod(termoBusca);
                            buscarProdutoPeloCodigo(termoBusca);
                          }
                        }}
                        title="Cadastrar novo produto no estoque"
                      >
                        ➕ Cadastrar Produto
                      </button>
                    )}

                    <button
                      className="btn btn-salvar"
                      style={{ flex: '0 0 auto', width: 'auto', padding: '8px 14px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                      onClick={() => exportarEstoqueCSV(estoque, nomeSupermercadoAtivo)}
                    >
                      📥 Exportar CSV
                    </button>

                    <button
                      className="btn"
                      style={{ flex: '0 0 auto', width: 'auto', background: '#4f46e5', color: '#fff', padding: '8px 14px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                      onClick={() => setModalEtiquetasVisivel(true)}
                    >
                      🏷️ Imprimir Etiquetas
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="tabela-relatorio" id="listaRelatorioCheio">
            {
              (() => {
                const t = buscaRelatorio.trim().toLowerCase();
                const hojeStr = obterDataLocalISO();

                let lista = estoque.filter((p) => {
                  const matchBusca = correspondeBusca(
                    t,
                    p.codigo,
                    p.codigo_barras,
                    p.nome,
                    p.marca,
                    p.categoria,
                    p.variacaoDetalhe
                  );
                  if (!matchBusca) return false;

                  if (filtroStatusEstoque === 'vencidos') {
                    return p.validade && p.validade < hojeStr;
                  }
                  if (filtroStatusEstoque === 'vencendo30') {
                    if (!p.validade) return false;
                    const diffDays = Math.ceil(
                      (new Date(p.validade).getTime() - new Date(hojeStr).getTime()) / (1000 * 3600 * 24)
                    );
                    return diffDays >= 0 && diffDays <= 30;
                  }
                  if (filtroStatusEstoque === 'baixo') {
                    return p.quantidade <= 5;
                  }
                  return true;
                });

                // Ordenação
                lista.sort((a, b) => {
                  if (ordenacaoEstoque === 'nome') return a.nome.localeCompare(b.nome);
                  if (ordenacaoEstoque === 'validade') return (a.validade || '9999').localeCompare(b.validade || '9999');
                  if (ordenacaoEstoque === 'maior_preco') return b.preco_venda - a.preco_venda;
                  if (ordenacaoEstoque === 'menor_preco') return a.preco_venda - b.preco_venda;
                  if (ordenacaoEstoque === 'maior_qtd') return b.quantidade - a.quantidade;
                  if (ordenacaoEstoque === 'menor_qtd') return a.quantidade - b.quantidade;
                  return 0;
                });

                if (!lista.length) {
                  return (
                    <div style={{ textAlign: 'center', color: 'var(--texto-secundario)', padding: '30px' }}>
                      Nenhum produto encontrado com os filtros aplicados.
                    </div>
                  );
                }
                return lista.map((p, idx) => {
                  const fotoItem = obterFotoProduto(p.codigo, p.foto);
                  const qtdNum = Number(p.quantidade) || 0;
                  const precoVenda = Number(p.preco_venda || 0);
                  const precoCusto = Number(p.preco_custo || 0);
                  const totalLinha = qtdNum * precoVenda;
                  const vencido = Boolean(p.validade && p.validade < hojeStr);
                  const diffDias = p.validade
                    ? Math.ceil((new Date(p.validade).getTime() - new Date(hojeStr).getTime()) / (1000 * 3600 * 24))
                    : null;
                  const vencendoLogo = !vencido && diffDias !== null && diffDias >= 0 && diffDias <= 30;
                  const estoqueBaixo = qtdNum <= 5;

                  return (
                    <div
                      className="relatorio-linha-cheia"
                      key={`rel_est_${p.codigo}_${p.validade}_${p.lote}_${idx}`}
                      style={{
                        gap: '12px',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderLeft: vencido
                          ? '4px solid #dc2626'
                          : vencendoLogo || estoqueBaixo
                            ? '4px solid #f59e0b'
                            : '4px solid #e2e8f0',
                      }}
                    >
                      {fotoItem ? (
                        <img
                          src={fotoItem}
                          alt={p.nome}
                          style={{
                            width: '42px',
                            height: '42px',
                            objectFit: 'contain',
                            borderRadius: '8px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '8px',
                            background: '#f1f5f9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '18px',
                            flexShrink: 0,
                          }}
                        >
                          📦
                        </div>
                      )}

                      <div
                        style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                        onClick={() => {
                          fecharRelatorio();
                          abrirVenda(p.codigo, p.validade, p.lote || '');
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                            {obterNomeProduto(p.codigo, p.nome)}
                          </b>
                          {vencido && (
                            <span style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', fontSize: '0.7rem', fontWeight: 800, padding: '1px 7px', borderRadius: '999px' }}>
                              🚨 Vencido
                            </span>
                          )}
                          {vencendoLogo && (
                            <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', fontSize: '0.7rem', fontWeight: 800, padding: '1px 7px', borderRadius: '999px' }}>
                              ⚠️ Vence em {diffDias}d
                            </span>
                          )}
                          {qtdNum <= 0 && !ehProdutoEstoqueIlimitado(p) ? (
                            <span style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', fontSize: '0.7rem', fontWeight: 800, padding: '1px 7px', borderRadius: '999px' }}>
                              🚫 Zerado
                            </span>
                          ) : estoqueBaixo && (
                            <span style={{ background: '#ffedd5', color: '#c2410c', border: '1px solid #fed7aa', fontSize: '0.7rem', fontWeight: 800, padding: '1px 7px', borderRadius: '999px' }}>
                              📉 Baixo
                            </span>
                          )}
                        </div>
                        <small style={{ color: 'var(--texto-secundario)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', marginTop: '2px' }}>
                          Cód: {p.codigo} • Lote: {p.lote || 'N/D'} • Val: {formatarData(p.validade) || 'N/D'}
                          {precoCusto > 0 ? ` • Custo: R$ ${precoCusto.toFixed(2).replace('.', ',')}` : ''}
                        </small>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap' }}>
                        <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                          Qtd: <b style={{ color: estoqueBaixo ? '#c2410c' : '#0f172a' }}>{qtdNum} un</b>
                          {' • '}
                          Total: <b style={{ color: '#0f172a' }}>R$ {totalLinha.toFixed(2).replace('.', ',')}</b>
                        </div>
                        <span className="preco-destaque">R$ {precoVenda.toFixed(2).replace('.', ',')} / un</span>
                      </div>

                      <div className="acoes-relatorio" style={{ flexShrink: 0, marginTop: 0 }}>
                        <button
                          className="btn-acao-rel btn-editar-rel"
                          onClick={() => editarProduto(p.codigo, p.validade, p.lote || '')}
                        >
                          Editar
                        </button>
                        <button
                          className="btn-acao-rel btn-excluir-rel"
                          onClick={() => excluirProduto(p.codigo, p.validade, p.lote || '')}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  );
                });
              })()
            }
          </div>
        </div>
      </div>
      )}

      {/* MODAL CONVERTER PRODUTO DA LOJA PARA SEM CÓDIGO DE BARRAS (EXCLUSIVO DONA DO APP) */}
      {perfilAtivo === 'dona_app' && modalConverterSemCodigo && (() => {
        const estoqueBaseConv =
          modalConverterSemCodigo.lojaId === supermercadoAtual
            ? estoque
            : estoqueLojaMaster;
        const analiseAtual = analisarConversaoParaSemCodigoBarras(
          estoqueBaseConv,
          modalConverterSemCodigo.codigoOrigem,
          modalConverterSemCodigo.mesclarComExistenteCodigo || modalConverterSemCodigo.novoCodigo
        );
        const colisaoBloqueante =
          Boolean(analiseAtual.colisaoCodigo) && !modalConverterSemCodigo.mesclarComExistenteCodigo;

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(4px)',
              zIndex: 1000020,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                background: '#ffffff',
                width: '100%',
                maxWidth: '540px',
                maxHeight: '92vh',
                overflowY: 'auto',
                borderRadius: '16px',
                border: '1px solid #cbd5e1',
                boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  background: '#0f172a',
                  color: '#ffffff',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.98rem', fontWeight: 800 }}>
                    Converter Produto para Sem Código de Barras
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Conversão segura sem duplicar o item na loja nem no catálogo
                  </div>
                </div>
                <button
                  type="button"
                  disabled={modalConverterSemCodigo.salvando}
                  onClick={() => setModalConverterSemCodigo(null)}
                  style={{
                    background: 'rgba(255,255,255,0.15)',
                    border: 'none',
                    color: '#ffffff',
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    fontWeight: 800,
                  }}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem' }}>
                    {modalConverterSemCodigo.item.nome}
                  </div>
                  <div style={{ color: '#475569', marginTop: '4px' }}>
                    Loja: <b>{modalConverterSemCodigo.lojaNome}</b> • Código atual:{' '}
                    <code>{modalConverterSemCodigo.codigoOrigem}</code>
                  </div>
                  <div style={{ color: '#64748b', marginTop: '2px', fontSize: '0.75rem' }}>
                    {modalConverterSemCodigo.lotesCount} lote(s) encontrado(s) ({modalConverterSemCodigo.totalUnidades} un) — todos os lotes serão convertidos em uma única operação sem gerar cópias.
                  </div>
                </div>

                {analiseAtual.duplicatasNomeInterno.length > 0 && (
                  <div
                    style={{
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      fontSize: '0.78rem',
                      color: '#92400e',
                    }}
                  >
                    <div style={{ fontWeight: 800, marginBottom: '4px' }}>
                      Já existe produto Sem Código de Barras com nome igual nesta loja:
                    </div>
                    {analiseAtual.duplicatasNomeInterno.map((dup) => {
                      const selecionado = modalConverterSemCodigo.mesclarComExistenteCodigo === dup.codigo;
                      return (
                        <label
                          key={dup.codigo}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginTop: '6px',
                            cursor: 'pointer',
                            fontWeight: 700,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selecionado}
                            onChange={(e) =>
                              setModalConverterSemCodigo((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      mesclarComExistenteCodigo: e.target.checked ? dup.codigo : null,
                                      erro: '',
                                    }
                                  : prev
                              )
                            }
                          />
                          <span>
                            Mesclar no item existente <code>{dup.codigo}</code> ({dup.nome} • {dup.quantidade} un) para não duplicar na loja
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {!modalConverterSemCodigo.mesclarComExistenteCodigo && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      Novo Código Interno Único na Loja
                    </label>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      {['BAL', 'ESP', 'DOS', 'GEL', 'ASS', 'COK', 'INT'].map((pref) => {
                        const ativo = modalConverterSemCodigo.prefixoSelecionado === pref;
                        return (
                          <button
                            key={pref}
                            type="button"
                            onClick={() => {
                              const cod = gerarCodigoInternoUnicoParaLoja(
                                estoqueBaseConv,
                                pref,
                                modalConverterSemCodigo.codigoOrigem
                              );
                              setModalConverterSemCodigo((prev) =>
                                prev ? { ...prev, prefixoSelecionado: pref, novoCodigo: cod, erro: '' } : prev
                              );
                            }}
                            style={{
                              padding: '4px 9px',
                              borderRadius: '6px',
                              border: ativo ? '1px solid #d97706' : '1px solid #cbd5e1',
                              background: ativo ? '#d97706' : '#f8fafc',
                              color: ativo ? '#ffffff' : '#334155',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {pref}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() =>
                          setModalConverterSemCodigo((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  novoCodigo: prev.codigoOrigem,
                                  erro: '',
                                }
                              : prev
                          )
                        }
                        style={{
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border:
                            modalConverterSemCodigo.novoCodigo === modalConverterSemCodigo.codigoOrigem
                              ? '1px solid #0284c7'
                              : '1px solid #cbd5e1',
                          background:
                            modalConverterSemCodigo.novoCodigo === modalConverterSemCodigo.codigoOrigem
                              ? '#e0f2fe'
                              : '#ffffff',
                          color: '#0369a1',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Manter código ({modalConverterSemCodigo.codigoOrigem})
                      </button>
                    </div>
                    <input
                      type="text"
                      className="input-modal"
                      style={{ marginBottom: 0, fontWeight: 700 }}
                      value={modalConverterSemCodigo.novoCodigo}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalConverterSemCodigo((prev) => (prev ? { ...prev, novoCodigo: val, erro: '' } : prev));
                      }}
                      placeholder="Ex: BAL-01"
                    />
                    {colisaoBloqueante && analiseAtual.colisaoCodigo && (
                      <div style={{ marginTop: '6px', fontSize: '0.75rem', fontWeight: 700, color: '#dc2626' }}>
                        Este código já pertence a "{analiseAtual.colisaoCodigo.nome}" nesta loja. Gere outro código para evitar duplicidade.
                      </div>
                    )}
                  </div>
                )}

                {modalConverterSemCodigo.existeNoCatalogoGlobal && (
                  <div
                    style={{
                      background: '#f0f9ff',
                      border: '1px solid #bae6fd',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      fontSize: '0.77rem',
                      color: '#0c4a6e',
                    }}
                  >
                    {modalConverterSemCodigo.outrasLojasCount === null ? (
                      <span>Verificando se outras lojas utilizam este código no Catálogo Global...</span>
                    ) : modalConverterSemCodigo.outrasLojasCount === 0 ? (
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', fontWeight: 700 }}>
                        <input
                          type="checkbox"
                          checked={modalConverterSemCodigo.removerDoCatalogoGlobal}
                          onChange={(e) =>
                            setModalConverterSemCodigo((prev) =>
                              prev ? { ...prev, removerDoCatalogoGlobal: e.target.checked } : prev
                            )
                          }
                        />
                        <span>
                          Remover código antigo ({modalConverterSemCodigo.codigoOrigem}) do Catálogo Global Master (nenhuma outra loja usa)
                        </span>
                      </label>
                    ) : (
                      <span>
                        ℹ️ <b>{modalConverterSemCodigo.outrasLojasCount} outra(s) loja(s)</b> utilizam o código{' '}
                        <code>{modalConverterSemCodigo.codigoOrigem}</code>. O Catálogo Global será preservado para não afetar essas lojas.
                      </span>
                    )}
                  </div>
                )}

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={modalConverterSemCodigo.estoqueIlimitado}
                    onChange={(e) =>
                      setModalConverterSemCodigo((prev) =>
                        prev ? { ...prev, estoqueIlimitado: e.target.checked } : prev
                      )
                    }
                  />
                  <span>Marcar como Estoque Ilimitado (desmarque para manter a quantidade atual de {modalConverterSemCodigo.totalUnidades} un)</span>
                </label>

                {modalConverterSemCodigo.erro && (
                  <div
                    style={{
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                    }}
                  >
                    {modalConverterSemCodigo.erro}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    disabled={modalConverterSemCodigo.salvando}
                    onClick={() => setModalConverterSemCodigo(null)}
                    style={{
                      background: '#f1f5f9',
                      color: '#334155',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={modalConverterSemCodigo.salvando || colisaoBloqueante}
                    onClick={confirmarConversaoSemCodigoBarras}
                    style={{
                      background: colisaoBloqueante ? '#94a3b8' : '#d97706',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '8px 16px',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      cursor: modalConverterSemCodigo.salvando || colisaoBloqueante ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {modalConverterSemCodigo.salvando ? 'Convertendo...' : 'Confirmar Conversão'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CAMERA BARCODE SCANNER & AI VISION SCREEN */}
      <div
        className="leitor-tela"
        id="tela-leitor"
        style={{
          display: leitorAtivo ? 'flex' : 'none',
          position: 'fixed',
          inset: 0,
          zIndex: 9999999,
          overflowY: 'auto',
          background: '#000000',
        }}
      >
        {/* CABEÇALHO DO LEITOR */}
        <div style={{ textAlign: 'center', marginBottom: '10px', maxWidth: '420px', width: '100%' }}>
          {destinoLeitor === 'carrinho' ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.2rem' }}>⚡</span>
                <h3 style={{ color: '#38bdf8', fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>
                  Bipador Contínuo de Vendas (PDV)
                </h3>
              </div>
              <p style={{ fontSize: '0.78rem', color: '#cbd5e1', margin: '4px 0 0 0' }}>
                Bipe os produtos um atrás do outro. A câmera continua aberta e adiciona tudo ao carrinho!
              </p>
            </div>
          ) : destinoLeitor === 'cadastro' ? (
            <h3 style={{ color: '#38bdf8', fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>
              📷 Escanear Código para Cadastro
            </h3>
          ) : destinoLeitor === 'lote' ? (
            <h3 style={{ color: '#38bdf8', fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>
              🤖 Leitor Inteligente de Lote & Validade (IA)
            </h3>
          ) : (
            <h3 style={{ color: '#38bdf8', fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>
              🔍 Leitor Óptico de Código de Barras
            </h3>
          )}
        </div>

        {/* FEED DA CÂMERA COM MIRA */}
        <div id="video-container" style={{ position: 'relative', width: '100%', maxWidth: '400px', height: '280px', borderRadius: '14px', overflow: 'hidden', background: '#0f172a' }}>
          <video id="video-webcam" ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }}></video>
          <div className="mira-scanner">
            <div className="linha-laser"></div>
          </div>
        </div>

        {/* FEEDBACK VISUAL INSTANTÂNEO DE PRODUTO BIPADO */}
        {destinoLeitor === 'carrinho' && ultimoItemScaneadoInfo && (
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              marginTop: '10px',
              padding: '10px 14px',
              borderRadius: '10px',
              background: ultimoItemScaneadoInfo.status === 'sucesso' ? 'rgba(6, 95, 70, 0.92)' : 'rgba(153, 27, 27, 0.92)',
              border: ultimoItemScaneadoInfo.status === 'sucesso' ? '2px solid #34d399' : '2px solid #f87171',
              color: '#ffffff',
              boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
              textAlign: 'center',
              animation: 'fadeIn 0.2s ease',
            }}
          >
            {ultimoItemScaneadoInfo.status === 'sucesso' ? (
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 800 }}>
                  ✅ +1 {ultimoItemScaneadoInfo.nome}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#a7f3d0', marginTop: '2px' }}>
                  R$ {Number(ultimoItemScaneadoInfo.preco || 0).toFixed(2)} | No Carrinho: <b>{ultimoItemScaneadoInfo.quantidadeNoCarrinho} un</b>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                  ⚠️ {ultimoItemScaneadoInfo.nome}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#fecaca', marginTop: '2px' }}>
                  {ultimoItemScaneadoInfo.mensagem}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PAINEL RESUMO DO CARRINHO EM TEMPO REAL DENTRO DO SCANNER */}
        {destinoLeitor === 'carrinho' && (
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              marginTop: '10px',
              background: 'rgba(15, 23, 42, 0.9)',
              border: '1px solid #334155',
              borderRadius: '12px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: '#ffffff',
            }}
          >
            <div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
                🛒 Carrinho Atual
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#38bdf8' }}>
                {carrinho.reduce((a, b) => a + b.quantidade, 0)} itens | R$ {carrinho.reduce((a, b) => a + b.subtotal, 0).toFixed(2)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                fecharLeitor();
                setModalCarrinhoVisivel(true);
              }}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.85rem',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
              }}
            >
              Finalizar Venda ➔
            </button>
          </div>
        )}

        {destinoLeitor === 'lote' ? (
          <div style={{ textAlign: 'center', width: '100%', maxWidth: '380px', marginTop: '10px' }}>
            <p className="aviso-leitor" style={{ marginBottom: '8px' }}>
              Aponte para a área com Lote e Validade do produto.
            </p>
            <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '12px' }}>
              🔒 <b>Privacidade & Economia:</b> A foto NÃO é salva. Ela é descartada da memória imediatamente após a leitura!
            </p>
            {processandoOCR ? (
              <div style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '0.95rem', margin: '14px 0' }}>
                ⏳ Analisando foto e extraindo lote/validade... Aguarde...
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  className="btn btn-salvar"
                  onClick={() => capturarFotoEProcessarOCR(true)}
                  style={{ width: '100%', padding: '12px', fontSize: '0.92rem' }}
                >
                  🤖 Tirar Foto e Ler com IA Gemini (Alta Precisão)
                </button>
                <label
                  className="btn"
                  style={{
                    background: '#38bdf8',
                    color: '#0f172a',
                    padding: '10px',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'block',
                    textAlign: 'center',
                  }}
                >
                  📁 Escolher Foto da Galeria (IA)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    style={{ display: 'none' }}
                    onChange={(e) => processarArquivoOCR(e, true)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => capturarFotoEProcessarOCR(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid #475569',
                    color: '#cbd5e1',
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    marginTop: '4px',
                  }}
                >
                  ⚡ Usar Leitor Local Alternativo
                </button>
              </div>
            )}
          </div>
        ) : destinoLeitor !== 'carrinho' ? (
          <p className="aviso-leitor">Aponte a câmera para o código de barras.</p>
        ) : null}

        {/* DICA DE FOCO E LEITURA PARA IPHONE / CELULAR */}
        <div style={{ textAlign: 'center', width: '100%', maxWidth: '380px', marginTop: '6px' }}>
          <p style={{ fontSize: '0.74rem', color: '#94a3b8', margin: '2px 0' }}>
            📱 <b>Dica:</b> Mantenha a 15-20cm de distância. Se o código for pequeno, use o botão <b>Zoom 1.5x / 2x</b> abaixo!
          </p>
        </div>

        {/* BOTÕES DE CONTROLE E AÇÕES DO SCANNER */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px', width: '100%', maxWidth: '380px' }}>
          {/* BARRA DE AÇÕES RÁPIDAS (ZOOM, LANTERNA, DISPARO MANUAL) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '8px' }}>
            <button
              type="button"
              onClick={alternarZoom}
              style={{
                background: zoomNivel > 1 ? '#0284c7' : '#334155',
                color: '#ffffff',
                border: zoomNivel > 1 ? '1px solid #38bdf8' : 'none',
                borderRadius: '8px',
                padding: '9px 10px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
              title="Aumentar zoom da câmera para focar códigos pequenos"
            >
              <span>🔍</span>
              <span>{zoomNivel}x Zoom</span>
            </button>

            <button
              type="button"
              onClick={toggleLanterna}
              style={{
                background: lanternaAtiva ? '#f59e0b' : '#334155',
                color: '#ffffff',
                border: lanternaAtiva ? '1px solid #fbbf24' : 'none',
                borderRadius: '8px',
                padding: '9px 10px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
              }}
              title="Ligar ou desligar lanterna"
            >
              <span>{lanternaAtiva ? '💡' : '🔦'}</span>
              <span>{lanternaAtiva ? 'Luz Ligada' : 'Lanterna'}</span>
            </button>

            <button
              type="button"
              onClick={capturarFotoManualEscanear}
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 10px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                boxShadow: '0 2px 8px rgba(59, 130, 246, 0.4)',
              }}
              title="Tirar foto do código agora e forçar leitura"
            >
              <span>📸</span>
              <span>Ler Agora</span>
            </button>
          </div>

          {/* BOTÃO FECHAR */}
          <button
            className="btn-fechar"
            onClick={fecharLeitor}
            style={{
              margin: '2px 0 0 0',
              width: '100%',
              padding: '10px',
              fontSize: '0.9rem',
              borderRadius: '8px',
              fontWeight: 700,
            }}
          >
            Fechar Câmera
          </button>
        </div>
      </div>

      {/* SUPERMARKET REGISTRATION & MANAGEMENT FULL SCREEN */}
      {perfilAtivo === 'dona_app' && modalSupermercadoVisivel && (
      <div
        className="tela-relatorio-cheia"
        id="modalSupermercado"
        style={{ display: 'flex', background: '#f8fafc' }}
      >
        {/* CABEÇALHO NO PADRÃO DO PDV */}
        <div
          className="cabecalho-relatorio"
          style={{
            background: '#0284c7',
            padding: '12px 20px',
            borderBottom: '1px solid #0369a1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={20} strokeWidth={2.2} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.01em' }}>
                Painel Administrativo da Dona do Aplicativo
              </h2>
              <span style={{ fontSize: '0.75rem', color: '#e0f2fe', fontWeight: 500 }}>
                Gestão centralizada de lojas clientes, licenças, planos e catálogo global
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setModalCredenciaisDonoVisivel(true)}
              style={{
                background: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                padding: '7px 13px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Alterar seu usuário e senha Master da Dona do Aplicativo"
            >
              <KeyRound size={15} />
              <span>Meu Login & Senha</span>
            </button>

            <button
              type="button"
              className="btn-voltar-rel"
              style={{
                background: '#ffffff',
                color: '#0369a1',
                border: '1px solid #ffffff',
                padding: '7px 14px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
              onClick={() => fecharAbaDefinitivo('master')}
            >
              <ArrowLeft size={15} />
              <span>Voltar ao PDV</span>
            </button>
          </div>
        </div>

        <div className="corpo-relatorio-cheio" style={{ maxWidth: '1440px', margin: '0 auto', width: '100%', padding: '18px 20px 64px' }}>
          {/* BARRA DE ABAS E FERRAMENTAS MASTER */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginBottom: '18px',
              background: '#ffffff',
              padding: '8px 12px',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.83rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  border: abaDonaApp === 'supermercados' ? '1px solid #0284c7' : '1px solid transparent',
                  background: abaDonaApp === 'supermercados' ? '#0284c7' : '#f8fafc',
                  color: abaDonaApp === 'supermercados' ? '#ffffff' : '#475569',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => setAbaDonaApp('supermercados')}
              >
                <Building2 size={15} />
                <span>Lojas, Planos & Extensões</span>
              </button>
              <button
                type="button"
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.83rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  border: abaDonaApp === 'banco_dados' ? '1px solid #0284c7' : '1px solid transparent',
                  background: abaDonaApp === 'banco_dados' ? '#0284c7' : '#f8fafc',
                  color: abaDonaApp === 'banco_dados' ? '#ffffff' : '#475569',
                  transition: 'all 0.15s ease',
                }}
                onClick={() => {
                  setAbaDonaApp('banco_dados');
                  setBuscaMasterBd('');
                }}
              >
                <Database size={15} />
                <span>Catálogo Global Master</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => copiarLinkComFeedback('portal_master', obterLinkPortalMaster())}
                style={{
                  background: linkCopiadoFeedback === 'portal_master' ? '#e0f2fe' : '#ffffff',
                  color: linkCopiadoFeedback === 'portal_master' ? '#0369a1' : '#334155',
                  border: `1px solid ${linkCopiadoFeedback === 'portal_master' ? '#7dd3fc' : '#cbd5e1'}`,
                  padding: '6px 11px',
                  borderRadius: '8px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title={`Copiar seu Link Secreto Master: ${obterLinkPortalMaster()}`}
              >
                {linkCopiadoFeedback === 'portal_master' ? <Check size={14} /> : <Link2 size={14} style={{ color: '#0284c7' }} />}
                <span>{linkCopiadoFeedback === 'portal_master' ? 'Link Master Copiado' : 'Copiar Link Master'}</span>
              </button>
              <button
                type="button"
                onClick={revogarBloqueiosTentativasLogin}
                style={{
                  background: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title="Revogar bloqueio temporário por 5 tentativas falhas (Lockout)"
              >
                <Unlock size={14} style={{ color: '#64748b' }} />
                <span>Revogar Lockout</span>
              </button>
              <button
                type="button"
                onClick={() => setModalAuditoriaLoginVisivel(true)}
                style={{
                  background: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title="Abrir Central de Auditoria de Tentativas de Login"
              >
                <ShieldCheck size={14} style={{ color: '#0284c7' }} />
                <span>Auditoria de Login</span>
              </button>
            </div>
          </div>

          {abaDonaApp === 'supermercados' ? (
            <>
              {conflitoSessaoMasterComLoja && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1.5px solid #fca5a5',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ fontSize: '0.82rem', color: '#991b1b', lineHeight: 1.45, flex: '1 1 320px' }}>
                    <b>⚠️ Atenção — Sessão do navegador trocada para loja ({firebaseAuthRoleAtual || 'admin_loja'}):</b>{' '}
                    Outra aba deste mesmo navegador entrou em uma loja e substituiu a permissão Master do Firebase. Alterações nas permissões da loja podem ser bloqueadas até refazer o login Master (dica: abra a loja em <b>aba anônima</b> para testar sem conflito).
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    style={{
                      background: '#dc2626',
                      color: '#ffffff',
                      border: '1px solid #b91c1c',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    🔐 Refazer Login Master
                  </button>
                </div>
              )}

              {/* FAIXA DE RESUMO EXECUTIVO */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: '12px',
                  marginBottom: '18px',
                }}
              >
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Lojas Cadastradas</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{listaSupermercados.length}</div>
                  </div>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Store size={18} />
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Licenças Ativas</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>
                      {listaSupermercados.filter((l) => l.status !== 'bloqueado').length}
                    </div>
                  </div>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Check size={18} />
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Delivery Habilitado</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0284c7', marginTop: '2px' }}>
                      {listaSupermercados.filter((l) => l.permissoesLoja?.delivery !== false).length}
                    </div>
                  </div>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Bike size={18} />
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Catálogo Global</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                      {catalogoGlobal.length.toLocaleString('pt-BR')}
                    </div>
                  </div>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f1f5f9', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Database size={18} />
                  </div>
                </div>
              </div>

              {/* LAYOUT EM DUAS COLUNAS RESPONSIVAS: FORMULÁRIO COMPACTO À ESQUERDA + LOJAS À DIREITA */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'flex-start' }}>
                {/* COLUNA ESQUERDA: CADASTRO / EDIÇÃO DE LOJA */}
                <div
                  style={{
                    flex: '1 1 390px',
                    minWidth: 'min(100%, 340px)',
                    background: '#ffffff',
                    borderRadius: '14px',
                    padding: '20px',
                    border: lojaEditandoId ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid #f1f5f9',
                      paddingBottom: '12px',
                      marginBottom: '16px',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '9px',
                          background: '#e0f2fe',
                          color: '#0284c7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {lojaEditandoId ? <Pencil size={17} /> : <Plus size={18} />}
                      </div>
                      <div>
                        <h3 style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                          {lojaEditandoId ? 'Editar Loja & Plano' : 'Nova Loja Cliente'}
                        </h3>
                        <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '2px 0 0 0' }}>
                          Credenciais, limite de operadores e módulos liberados
                        </p>
                      </div>
                    </div>

                    {lojaEditandoId && (
                      <span
                        style={{
                          background: '#e0f2fe',
                          color: '#0369a1',
                          border: '1px solid #bae6fd',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}
                      >
                        Editando
                      </span>
                    )}
                  </div>

                  {/* CAMPOS DO CADASTRO */}
                  <form autoComplete="off" onSubmit={(e) => e.preventDefault()} style={{ display: 'flex', flexDirection: 'column', gap: '12px', margin: 0 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                      <div className="grupo-input" style={{ marginBottom: 0 }}>
                        <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
                          Nome da Loja / Adega
                        </label>
                        <input
                          type="text"
                          id="reg-loja-nome"
                          autoComplete="off"
                          className="input-modal"
                          style={{ borderRadius: '8px', padding: '9px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                          placeholder="Ex: Adega Boa Vista"
                          value={regLojaNome}
                          onChange={(e) => setRegLojaNome(e.target.value)}
                          required
                        />
                      </div>

                      <div className="grupo-input" style={{ marginBottom: 0 }}>
                        <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
                          CNPJ ou Identificador
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          id="reg-loja-cnpj"
                          autoComplete="off"
                          className="input-modal"
                          style={{ borderRadius: '8px', padding: '9px 11px', background: lojaEditandoId ? '#f1f5f9' : '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                          placeholder="00.000.000/0001-00"
                          value={regLojaCnpj}
                          onChange={(e) => setRegLojaCnpj(mascaraCnpj(e.target.value))}
                          maxLength={18}
                          disabled={!!lojaEditandoId}
                          required
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                      <div className="grupo-input" style={{ marginBottom: 0 }}>
                        <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
                          Senha da Loja (mín. {MIN_CARACTERES_SENHA})
                        </label>
                        <div className="linha-input" style={{ position: 'relative' }}>
                          <input
                            type={senhaVisivel ? 'text' : 'password'}
                            id="reg-loja-senha"
                            autoComplete="new-password"
                            className="input-modal"
                            style={{ borderRadius: '8px', padding: '9px 34px 9px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.84rem', width: '100%' }}
                            placeholder={lojaEditandoId ? 'Em branco p/ manter' : 'Mínimo 8 caracteres'}
                            value={regLojaSenha}
                            onChange={(e) => setRegLojaSenha(e.target.value)}
                            minLength={MIN_CARACTERES_SENHA}
                            required={!lojaEditandoId}
                          />
                          <button
                            type="button"
                            id="btnOlhoSenha"
                            onClick={() => setSenhaVisivel(!senhaVisivel)}
                            title="Mostrar/Ocultar Senha"
                            style={{
                              position: 'absolute',
                              right: '8px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'transparent',
                              border: 'none',
                              color: '#64748b',
                              cursor: 'pointer',
                              padding: '2px',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            {senhaVisivel ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </div>

                      <div className="grupo-input" style={{ marginBottom: 0 }}>
                        <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.78rem', marginBottom: '4px', display: 'block' }}>
                          Confirmar Senha
                        </label>
                        <input
                          type={senhaVisivel ? 'text' : 'password'}
                          autoComplete="new-password"
                          className="input-modal"
                          style={{ borderRadius: '8px', padding: '9px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                          placeholder="Repita a senha"
                          value={regLojaConfirmarSenha}
                          onChange={(e) => setRegLojaConfirmarSenha(e.target.value)}
                          minLength={MIN_CARACTERES_SENHA}
                          required={!lojaEditandoId}
                        />
                      </div>
                    </div>

                    {/* COTAS DE OPERADORES */}
                    <div
                      style={{
                        padding: '12px 14px',
                        background: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>Cota de Usuários da Loja</span>
                        <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Use 0 para ilimitado</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                            Máx. Caixas
                          </label>
                          <input
                            type="number"
                            min="0"
                            className="input-modal"
                            style={{ borderRadius: '8px', background: '#ffffff', border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700, marginBottom: 0 }}
                            value={regLojaLimiteCaixas ?? 0}
                            onChange={(e) => setRegLojaLimiteCaixas(parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 600, display: 'block', marginBottom: '3px' }}>
                            Máx. Supervisores
                          </label>
                          <input
                            type="number"
                            min="0"
                            className="input-modal"
                            style={{ borderRadius: '8px', background: '#ffffff', border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700, marginBottom: 0 }}
                            value={regLojaLimiteSupervisores ?? 0}
                            onChange={(e) => setRegLojaLimiteSupervisores(parseInt(e.target.value) || 0)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* SEGMENTO / RAMO DE ATUAÇÃO DA LOJA */}
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                          Segmento / Tipo de Loja
                        </div>
                        <div style={{ fontSize: '0.71rem', color: '#64748b' }}>
                          Adapta categorias, tela de cadastro e obrigatoriedade de código de barras/validade
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {OPCOES_SEGMENTO_LOJA.map((op) => {
                          const selecionado = regLojaSegmento === op.id;
                          return (
                            <div
                              key={op.id}
                              onClick={() => {
                                setRegLojaSegmento(op.id);
                                setRegLojaPermissoes((prev) => ({
                                  ...prev,
                                  cadastro_livre_sem_codigo_barras: op.id === 'utilidades_lar',
                                }));
                              }}
                              style={{
                                padding: '9px 11px',
                                borderRadius: '9px',
                                cursor: 'pointer',
                                userSelect: 'none',
                                background: selecionado
                                  ? op.id === 'utilidades_lar'
                                    ? '#fffbeb'
                                    : '#f0f9ff'
                                  : '#ffffff',
                                border: selecionado
                                  ? op.id === 'utilidades_lar'
                                    ? '1.5px solid #f59e0b'
                                    : '1.5px solid #0284c7'
                                  : '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '9px',
                              }}
                            >
                              <input
                                type="radio"
                                checked={selecionado}
                                onChange={() => {}}
                                style={{
                                  marginTop: '3px',
                                  accentColor: op.id === 'utilidades_lar' ? '#d97706' : '#0284c7',
                                  cursor: 'pointer',
                                }}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>
                                  {op.icone} {op.rotulo}
                                </div>
                                <div style={{ fontSize: '0.7rem', color: '#64748b', lineHeight: 1.35 }}>
                                  {op.resumo}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* EXTENSÃO DE DELIVERY */}
                    <div
                      onClick={() => alternarPermissaoLoja('delivery')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        userSelect: 'none',
                        background: regLojaPermissoes.delivery !== false ? '#f0f9ff' : '#f8fafc',
                        border: regLojaPermissoes.delivery !== false ? '1px solid #7dd3fc' : '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: regLojaPermissoes.delivery !== false ? '#0284c7' : '#e2e8f0',
                            color: regLojaPermissoes.delivery !== false ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Bike size={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                            Módulo Delivery & Cardápio Digital
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {regLojaPermissoes.delivery !== false ? 'Cardápio online, pedidos e link do motoboy ativos' : 'Desativado — apenas PDV e Estoque'}
                          </div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={regLojaPermissoes.delivery !== false}
                        onChange={() => {}}
                        style={{ width: '17px', height: '17px', accentColor: '#0284c7', cursor: 'pointer', flexShrink: 0 }}
                      />
                    </div>

                    {/* PERMISSÃO DA LOJA EDITAR FOTO DE PRODUTOS COM CÓDIGO DE BARRAS */}
                    <div
                      onClick={() => alternarPermissaoLoja('editar_foto_produto_codigo_barras')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        userSelect: 'none',
                        background: regLojaPermissoes.editar_foto_produto_codigo_barras === true ? '#f0fdf4' : '#f8fafc',
                        border: regLojaPermissoes.editar_foto_produto_codigo_barras === true ? '1px solid #86efac' : '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: regLojaPermissoes.editar_foto_produto_codigo_barras === true ? '#16a34a' : '#e2e8f0',
                            color: regLojaPermissoes.editar_foto_produto_codigo_barras === true ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Camera size={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                            Editar Foto de Produtos com Código de Barras
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {regLojaPermissoes.editar_foto_produto_codigo_barras === true
                              ? 'Liberado — a loja pode trocar a foto de produtos com código de barras já cadastrados'
                              : 'Bloqueado — loja não pode alterar foto de produtos com código de barras já cadastrados'}
                          </div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={regLojaPermissoes.editar_foto_produto_codigo_barras === true}
                        onChange={() => {}}
                        style={{ width: '17px', height: '17px', accentColor: '#16a34a', cursor: 'pointer', flexShrink: 0 }}
                      />
                    </div>

                    {/* PERMISSÃO DE CADASTRO LIVRE (SEM OBRIGAR CÓDIGO DE BARRAS E VALIDADE — UTILIDADES DO LAR) */}
                    <div
                      onClick={() => alternarPermissaoLoja('cadastro_livre_sem_codigo_barras')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        userSelect: 'none',
                        background: regLojaPermissoes.cadastro_livre_sem_codigo_barras === true ? '#fffbeb' : '#f8fafc',
                        border: regLojaPermissoes.cadastro_livre_sem_codigo_barras === true ? '1px solid #fcd34d' : '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: regLojaPermissoes.cadastro_livre_sem_codigo_barras === true ? '#d97706' : '#e2e8f0',
                            color: regLojaPermissoes.cadastro_livre_sem_codigo_barras === true ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Package size={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                            Cadastro Livre (Sem Obrigar Código de Barras & Validade)
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {regLojaPermissoes.cadastro_livre_sem_codigo_barras === true
                              ? 'Ativo — cadastra com ou sem código de barras, gera código/etiqueta e não exige validade'
                              : 'Padrão — exige código de barras EAN na tela principal de cadastro'}
                          </div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={regLojaPermissoes.cadastro_livre_sem_codigo_barras === true}
                        onChange={() => {}}
                        style={{ width: '17px', height: '17px', accentColor: '#d97706', cursor: 'pointer', flexShrink: 0 }}
                      />
                    </div>

                    {/* MÓDULOS DO PDV & ESTOQUE */}
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '10px 12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>Módulos do Sistema</span>
                          <span
                            style={{
                              background: '#e0f2fe',
                              color: '#0369a1',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '1px 8px',
                              borderRadius: '999px',
                            }}
                          >
                            {[
                              'caixa', 'gestao_caixa', 'estoque', 'usuarios', 'devedores', 'relatorios',
                              'estorno', 'reimprimir_cupom', 'graficos', 'inteligencia_estoque', 'ocr_ia',
                              'etiquetas', 'balanca', 'alertas', 'alertas_whatsapp', 'baixa_estoque',
                              'catalogo_global', 'exportar_dados', 'manual_ajuda'
                            ].filter((k) => regLojaPermissoes[k as keyof PermissoesLoja]).length}/19
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            style={{ background: '#ffffff', color: '#0284c7', border: '1px solid #cbd5e1', padding: '4px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => marcarTodasPermissoesLoja(true)}
                          >
                            Todos
                          </button>
                          <button
                            type="button"
                            style={{ background: '#ffffff', color: '#64748b', border: '1px solid #cbd5e1', padding: '4px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => marcarTodasPermissoesLoja(false)}
                          >
                            Limpar
                          </button>
                          <button
                            type="button"
                            style={{
                              background: modulosLojaExpandidos ? '#0284c7' : '#ffffff',
                              color: modulosLojaExpandidos ? '#ffffff' : '#334155',
                              border: `1px solid ${modulosLojaExpandidos ? '#0284c7' : '#cbd5e1'}`,
                              padding: '4px 9px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                            onClick={() => setModulosLojaExpandidos(!modulosLojaExpandidos)}
                          >
                            {modulosLojaExpandidos ? 'Ocultar' : 'Personalizar'}
                          </button>
                        </div>
                      </div>

                      {modulosLojaExpandidos && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '6px', marginTop: '10px' }}>
                          {[
                            { key: 'caixa', title: 'PDV / Frente de Caixa', desc: 'Vendas e saídas no caixa' },
                            { key: 'gestao_caixa', title: 'Gestão de Caixa', desc: 'Turno, sangria e fechamento' },
                            { key: 'estoque', title: 'Gestão de Estoque', desc: 'Produtos, preços e lotes' },
                            { key: 'usuarios', title: 'Equipe & Operadores', desc: 'Cadastro de funcionários' },
                            { key: 'devedores', title: 'Clientes / Fiado', desc: 'Contas a prazo e recebimentos' },
                            { key: 'relatorios', title: 'Relatórios de Vendas', desc: 'Histórico e faturamento' },
                            { key: 'estorno', title: 'Estorno de Vendas', desc: 'Cancelamento e retorno' },
                            { key: 'reimprimir_cupom', title: '2ª Via de Cupom', desc: 'Reimpressão de recibos' },
                            { key: 'graficos', title: 'Gráficos & Analytics', desc: 'Curva de vendas e mix' },
                            { key: 'inteligencia_estoque', title: 'Inteligência de Estoque', desc: 'Giro e sugestões' },
                            { key: 'ocr_ia', title: 'Scanner OCR / IA', desc: 'Leitura inteligente' },
                            { key: 'etiquetas', title: 'Etiquetas de Gôndola', desc: 'Impressão térmica' },
                            { key: 'balanca', title: 'Balança & Pesáveis', desc: 'Integração etiquetas EAN-13' },
                            { key: 'alertas', title: 'Alertas de Validade', desc: ' Controle de vencimentos' },
                            { key: 'alertas_whatsapp', title: 'Alertas WhatsApp', desc: 'Envio de avisos' },
                            { key: 'baixa_estoque', title: 'Baixa & Descarte', desc: 'Perdas e avarias' },
                            { key: 'catalogo_global', title: 'Catálogo Global', desc: 'Base compartilhada' },
                            { key: 'exportar_dados', title: 'Exportação CSV/PDF', desc: 'Download de relatórios' },
                            { key: 'manual_ajuda', title: 'Manual do Aplicativo', desc: 'Guia de uso integrado' },
                          ].map((item) => {
                            const marcado = !!regLojaPermissoes[item.key as keyof PermissoesLoja];
                            return (
                              <div
                                key={item.key}
                                onClick={() => alternarPermissaoLoja(item.key as keyof PermissoesLoja)}
                                style={{
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  gap: '8px',
                                  padding: '7px 9px',
                                  borderRadius: '8px',
                                  background: marcado ? '#f0f9ff' : '#ffffff',
                                  border: marcado ? '1px solid #7dd3fc' : '1px solid #e2e8f0',
                                  cursor: 'pointer',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={marcado}
                                  onChange={() => {}}
                                  style={{ marginTop: '2px', accentColor: '#0284c7', cursor: 'pointer' }}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>{item.title}</div>
                                  <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '1px', lineHeight: 1.2 }}>{item.desc}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <button
                        type="button"
                        className="btn btn-salvar"
                        style={{
                          flex: 1,
                          padding: '11px 14px',
                          borderRadius: '9px',
                          fontWeight: 700,
                          fontSize: '0.86rem',
                          background: '#0284c7',
                          color: '#ffffff',
                          border: '1px solid #0369a1',
                          cursor: 'pointer',
                        }}
                        onClick={salvarNovoSupermercado}
                      >
                        {lojaEditandoId ? 'Salvar Alterações da Loja' : 'Cadastrar Loja Cliente'}
                      </button>
                      {lojaEditandoId && (
                        <button
                          type="button"
                          className="btn btn-cancelar"
                          style={{
                            padding: '11px 14px',
                            borderRadius: '9px',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            background: '#f1f5f9',
                            color: '#475569',
                            border: '1px solid #cbd5e1',
                            cursor: 'pointer',
                          }}
                          onClick={() => {
                            setLojaEditandoId(null);
                            setRegLojaNome('');
                            setRegLojaCnpj('');
                            setRegLojaSenha('');
                            setRegLojaConfirmarSenha('');
                            setRegLojaLimiteCaixas(5);
                            setRegLojaLimiteSupervisores(2);
                            setRegLojaPermissoes(PERMISSOES_LOJA_PADRAO);
                            setRegLojaSegmento('adega_bebidas');
                            setSenhaVisivel(false);
                            setMsgRegLoja('');
                          }}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                    <div className="msg" id="msg-reg-loja">
                      {msgRegLoja}
                    </div>
                  </form>
                </div>

                {/* COLUNA DIREITA: LISTA DE LOJAS CADASTRADAS */}
                <div
                  style={{
                    flex: '1.65 1 540px',
                    minWidth: 'min(100%, 340px)',
                    background: '#ffffff',
                    borderRadius: '14px',
                    padding: '20px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid #f1f5f9',
                      paddingBottom: '12px',
                      marginBottom: '14px',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Lojas & Clientes Cadastrados ({listaSupermercados.length})
                      </h3>
                      <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '2px 0 0 0' }}>
                        Gerencie acessos, links exclusivos, senhas e módulos contratados
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <form
                        role="search"
                        autoComplete="off"
                        onSubmit={(e) => e.preventDefault()}
                        style={{ position: 'relative', display: 'flex', alignItems: 'center', margin: 0 }}
                      >
                        <Search size={14} style={{ position: 'absolute', left: '10px', color: '#94a3b8', pointerEvents: 'none' }} />
                        <input
                          type="search"
                          id="busca_loja_cnpj_nome_input"
                          name="search_query_loja_cnpj_nome"
                          role="searchbox"
                          aria-autocomplete="none"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          inputMode="search"
                          enterKeyHint="search"
                          data-form-type="other"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          className="input-modal"
                          style={{ width: '215px', padding: '7px 10px 7px 30px', fontSize: '0.8rem', borderRadius: '8px', marginBottom: 0, background: '#f8fafc', border: '1px solid #cbd5e1' }}
                          placeholder="Buscar loja ou CNPJ..."
                          value={buscaLoja.toLowerCase().includes('rodrigo.souza') ? '' : buscaLoja}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBuscaLoja(v.toLowerCase().includes('rodrigo.souza') ? '' : v);
                          }}
                        />
                      </form>

                      {listaSupermercados.length > 0 && (
                        <button
                          type="button"
                          style={{
                            background: '#ffffff',
                            color: '#dc2626',
                            border: '1px solid #fecaca',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            padding: '7px 10px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                          onClick={limparTodasLojasDeTeste}
                          title="Excluir todas as lojas cadastradas para zerar o banco para produção"
                        >
                          <Trash2 size={13} />
                          <span>Limpar Testes</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {(() => {
                      const termo = buscaLoja.trim().toLowerCase();
                      const filtradas = listaSupermercados.filter(
                        (l) => l.nome.toLowerCase().includes(termo) || l.cnpj.toLowerCase().includes(termo)
                      );

                      if (filtradas.length === 0) {
                        return (
                          <div style={{ textAlign: 'center', color: '#64748b', padding: '32px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1', fontSize: '0.85rem' }}>
                            Nenhuma loja encontrada com os critérios informados.
                          </div>
                        );
                      }

                      return filtradas.map((loja) => {
                        const isAtiva = loja.id === supermercadoAtual;
                        const temDelivery = loja.permissoesLoja?.delivery !== false;
                        const podeEditarFotoEan = lojaPodeEditarFotoCodigoBarras(loja);
                        const temCadastroLivre = lojaUsaCadastroLivreSemEan(loja);
                        const segLoja = obterSegmentoLoja(loja);
                        const linksExclusivos = obterLinksExclusivosLoja(loja);
                        const copiadoAdmin = linkCopiadoFeedback === `${loja.id}_admin`;
                        const copiadoCardapio = linkCopiadoFeedback === `${loja.id}_cardapio`;

                        return (
                          <div
                            key={loja.id}
                            style={{
                              background: '#ffffff',
                              border: isAtiva ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                              borderLeft: isAtiva ? '4px solid #0284c7' : '1px solid #e2e8f0',
                              borderRadius: '12px',
                              padding: '14px 16px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '12px',
                            }}
                          >
                            {/* LINHA 1: IDENTIFICAÇÃO + STATUS + BOTÃO ACESSAR */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                <div
                                  style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '9px',
                                    background: isAtiva ? '#0284c7' : '#f1f5f9',
                                    color: isAtiva ? '#ffffff' : '#475569',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  <Store size={18} />
                                </div>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0f172a' }}>{loja.nome}</span>
                                    {loja.status === 'bloqueado' ? (
                                      <span style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                                        Bloqueada
                                      </span>
                                    ) : (
                                      <span style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                                        Ativa
                                      </span>
                                    )}
                                    {(() => {
                                      const presLoja = resumoPresencaMaster?.porLoja.get(loja.id);
                                      if (!presLoja || presLoja.nivel === 'offline') return null;
                                      const ehOnlineAgora = presLoja.nivel === 'online';
                                      return (
                                        <span
                                          title={
                                            ehOnlineAgora
                                              ? `${presLoja.qtdOnlineAgora} acesso(s) online agora na loja`
                                              : `${presLoja.qtdSessoesLogadas} sessão(ões) logada(s) sem sinal recente`
                                          }
                                          style={{
                                            background: ehOnlineAgora ? '#dcfce7' : '#fef9c3',
                                            color: ehOnlineAgora ? '#166534' : '#854d0e',
                                            border: `1px solid ${ehOnlineAgora ? '#86efac' : '#fde047'}`,
                                            fontSize: '0.68rem',
                                            padding: '1px 8px',
                                            borderRadius: '999px',
                                            fontWeight: 800,
                                          }}
                                        >
                                          {ehOnlineAgora
                                            ? `🟢 Online (${presLoja.qtdOnlineAgora})`
                                            : `🟡 Logada (${presLoja.qtdSessoesLogadas})`}
                                        </span>
                                      );
                                    })()}
                                    <span
                                      style={{
                                        background: temDelivery ? '#e0f2fe' : '#f1f5f9',
                                        color: temDelivery ? '#0369a1' : '#64748b',
                                        border: `1px solid ${temDelivery ? '#bae6fd' : '#e2e8f0'}`,
                                        fontSize: '0.68rem',
                                        padding: '1px 8px',
                                        borderRadius: '999px',
                                        fontWeight: 700,
                                      }}
                                    >
                                      {temDelivery ? 'Delivery Ativo' : 'Sem Delivery'}
                                    </span>
                                    <span
                                      style={{
                                        background: podeEditarFotoEan ? '#ecfdf5' : '#f1f5f9',
                                        color: podeEditarFotoEan ? '#047857' : '#64748b',
                                        border: `1px solid ${podeEditarFotoEan ? '#a7f3d0' : '#e2e8f0'}`,
                                        fontSize: '0.68rem',
                                        padding: '1px 8px',
                                        borderRadius: '999px',
                                        fontWeight: 700,
                                      }}
                                    >
                                      {podeEditarFotoEan ? 'Foto EAN: Liberada' : 'Foto EAN: Bloqueada'}
                                    </span>
                                    <span
                                      style={{
                                        background: temCadastroLivre ? '#fffbeb' : '#f1f5f9',
                                        color: temCadastroLivre ? '#b45309' : '#64748b',
                                        border: `1px solid ${temCadastroLivre ? '#fde68a' : '#e2e8f0'}`,
                                        fontSize: '0.68rem',
                                        padding: '1px 8px',
                                        borderRadius: '999px',
                                        fontWeight: 700,
                                      }}
                                    >
                                      {segLoja === 'utilidades_lar'
                                        ? '🍽️ Utilidades do Lar'
                                        : segLoja === 'mercado_mercearia'
                                        ? '🛒 Minimercado'
                                        : '🍺 Adega'}
                                      {temCadastroLivre ? ' (Cód. Livre)' : ''}
                                    </span>
                                  </div>

                                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    <span>CNPJ: <b style={{ color: '#334155' }}>{loja.cnpj}</b></span>
                                    <span>•</span>
                                    <span>Caixas: <b style={{ color: '#334155' }}>{loja.limiteCaixas !== undefined ? (loja.limiteCaixas === 0 ? 'Ilimitado' : loja.limiteCaixas) : 5}</b></span>
                                    <span>•</span>
                                    <span>Supervisores: <b style={{ color: '#334155' }}>{loja.limiteSupervisores !== undefined ? (loja.limiteSupervisores === 0 ? 'Ilimitado' : loja.limiteSupervisores) : 2}</b></span>
                                    <span>•</span>
                                    <span style={{ color: loja.senha_revogada ? '#b45309' : '#64748b' }}>
                                      {loja.senha_revogada ? 'Senha revogada' : `Cadastro: ${loja.dataCadastro || 'N/A'}`}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {isAtiva ? (
                                <span
                                  style={{
                                    background: '#e0f2fe',
                                    color: '#0369a1',
                                    border: '1px solid #bae6fd',
                                    fontSize: '0.74rem',
                                    padding: '5px 11px',
                                    borderRadius: '8px',
                                    fontWeight: 700,
                                  }}
                                >
                                  Loja em Uso no PDV
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  style={{
                                    background: '#0284c7',
                                    color: '#ffffff',
                                    border: '1px solid #0369a1',
                                    fontWeight: 700,
                                    fontSize: '0.76rem',
                                    borderRadius: '8px',
                                    padding: '6px 12px',
                                    cursor: 'pointer',
                                  }}
                                  onClick={() => alternarLojaAtiva(loja)}
                                >
                                  Acessar Loja
                                </button>
                              )}
                            </div>

                            {loja.status === 'bloqueado' && loja.motivoBloqueio && (
                              <div style={{ fontSize: '0.75rem', color: '#b91c1c', background: '#fef2f2', padding: '6px 10px', borderRadius: '8px', border: '1px solid #fecaca' }}>
                                Motivo do bloqueio: <b>{loja.motivoBloqueio}</b>
                              </div>
                            )}

                            {/* LINHA 2: LINKS DE ACESSO E AÇÕES DE GESTÃO PADRONIZADAS */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '8px',
                                paddingTop: '10px',
                                borderTop: '1px solid #f1f5f9',
                              }}
                            >
                              {/* Grupo de Links */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => copiarLinkComFeedback(`${loja.id}_admin`, linksExclusivos.admin)}
                                  style={{
                                    background: copiadoAdmin ? '#0284c7' : '#f0f9ff',
                                    color: copiadoAdmin ? '#ffffff' : '#0369a1',
                                    border: `1px solid ${copiadoAdmin ? '#0284c7' : '#bae6fd'}`,
                                    padding: '5px 10px',
                                    borderRadius: '7px',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                  }}
                                  title={linksExclusivos.admin}
                                >
                                  {copiadoAdmin ? <Check size={13} /> : <Copy size={13} />}
                                  <span>{copiadoAdmin ? 'Copiado!' : 'Link da Loja'}</span>
                                </button>

                                {temDelivery && (
                                  <button
                                    type="button"
                                    onClick={() => copiarLinkComFeedback(`${loja.id}_cardapio`, linksExclusivos.cardapio)}
                                    style={{
                                      background: copiadoCardapio ? '#0284c7' : '#f8fafc',
                                      color: copiadoCardapio ? '#ffffff' : '#334155',
                                      border: `1px solid ${copiadoCardapio ? '#0284c7' : '#cbd5e1'}`,
                                      padding: '5px 10px',
                                      borderRadius: '7px',
                                      fontSize: '0.73rem',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                    }}
                                    title={linksExclusivos.cardapio}
                                  >
                                    {copiadoCardapio ? <Check size={13} /> : <ShoppingBag size={13} style={{ color: '#0284c7' }} />}
                                    <span>{copiadoCardapio ? 'Copiado!' : 'Cardápio'}</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => regenerarTokensExclusivosLoja(loja.id)}
                                  style={{
                                    background: '#ffffff',
                                    color: '#64748b',
                                    border: '1px solid #e2e8f0',
                                    padding: '5px 8px',
                                    borderRadius: '7px',
                                    fontSize: '0.71rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title={`Slug: ${loja.slug || loja.id} — Gerar novo token de acesso`}
                                >
                                  <RefreshCw size={12} />
                                  <span>Novo Token</span>
                                </button>
                              </div>

                              {/* Grupo de Ações Administrativas */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLojaInspecionadaMasterId(loja.id);
                                    setFiltroMasterOrigem('estoque');
                                    setBuscaMasterBd('');
                                    setAbaDonaApp('banco_dados');
                                  }}
                                  style={{
                                    background: '#fffbeb',
                                    color: '#b45309',
                                    border: '1px solid #fde68a',
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title="Ver produtos desta loja e converter itens sem código de barras"
                                >
                                  <Package size={13} />
                                  <span>Produtos / Sem Cód.</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => alternarExtensaoDeliveryLoja(loja.id)}
                                  style={{
                                    background: '#ffffff',
                                    color: temDelivery ? '#0369a1' : '#475569',
                                    border: `1px solid ${temDelivery ? '#bae6fd' : '#cbd5e1'}`,
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title="Ativar ou desativar o módulo de Delivery para esta loja"
                                >
                                  <Bike size={13} />
                                  <span>{temDelivery ? 'Desativar Delivery' : 'Ativar Delivery'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => alternarEdicaoFotoCodigoBarrasLoja(loja.id)}
                                  style={{
                                    background: podeEditarFotoEan ? '#ecfdf5' : '#ffffff',
                                    color: podeEditarFotoEan ? '#047857' : '#475569',
                                    border: `1px solid ${podeEditarFotoEan ? '#a7f3d0' : '#cbd5e1'}`,
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title="Ativar ou desativar edição de foto em produtos com código de barras já cadastrados para esta loja"
                                >
                                  <Camera size={13} />
                                  <span>{podeEditarFotoEan ? 'Bloquear Foto EAN' : 'Liberar Foto EAN'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => alternarCadastroLivreLoja(loja.id)}
                                  style={{
                                    background: temCadastroLivre ? '#fffbeb' : '#ffffff',
                                    color: temCadastroLivre ? '#b45309' : '#475569',
                                    border: `1px solid ${temCadastroLivre ? '#fde68a' : '#cbd5e1'}`,
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title="Ativar ou desativar o Modo Utilidades do Lar / Cadastro Livre (código de barras opcional, geração de código e sem exigir validade)"
                                >
                                  <Package size={13} />
                                  <span>{temCadastroLivre ? 'Desativar Cód. Livre' : 'Ativar Casa & Lar'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setLojaGerenciandoSenha(loja)}
                                  style={{
                                    background: '#ffffff',
                                    color: '#334155',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <KeyRound size={13} style={{ color: '#64748b' }} />
                                  <span>Senha</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => prepararEdicaoLoja(loja)}
                                  style={{
                                    background: '#ffffff',
                                    color: '#334155',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <Pencil size={13} style={{ color: '#0284c7' }} />
                                  <span>Editar</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => alternarBloqueioSupermercado(loja.id)}
                                  style={{
                                    background: '#ffffff',
                                    color: loja.status === 'bloqueado' ? '#15803d' : '#b45309',
                                    border: `1px solid ${loja.status === 'bloqueado' ? '#bbf7d0' : '#fde68a'}`,
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  {loja.status === 'bloqueado' ? <Unlock size={13} /> : <Ban size={13} />}
                                  <span>{loja.status === 'bloqueado' ? 'Desbloquear' : 'Bloquear'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => excluirSupermercado(loja.id)}
                                  style={{
                                    background: '#ffffff',
                                    color: '#dc2626',
                                    border: '1px solid #fecaca',
                                    borderRadius: '7px',
                                    padding: '5px 9px',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <Trash2 size={13} />
                                  <span>Excluir</span>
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
            </>
          ) : (
            /* SEÇÃO 2: BANCO DE DADOS MASTER - CATÁLOGO GLOBAL */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Database size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '0.96rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                        Gerenciador do Catálogo Global Master
                      </h3>
                      <p style={{ fontSize: '0.76rem', margin: '2px 0 0 0', color: '#64748b' }}>
                        Projeto conectado: <b style={{ color: '#334155' }}>adega-delivery-pdv</b> • <b style={{ color: '#0284c7' }}>{catalogoGlobal.length.toLocaleString('pt-BR')} produtos</b> disponíveis para todas as lojas
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      style={{
                        background: '#0284c7',
                        color: '#ffffff',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        border: '1px solid #0369a1',
                        cursor: migrandoBanco ? 'not-allowed' : 'pointer',
                      }}
                      onClick={handleMigrarParaNovoBanco}
                      disabled={migrandoBanco}
                    >
                      <UploadCloud size={15} />
                      <span>{migrandoBanco ? 'Sincronizando...' : 'Sincronizar / Migrar Cadastros'}</span>
                    </button>
                  </div>
                </div>
                {msgMigracao && (
                  <div
                    style={{
                      padding: '8px 12px',
                      background: '#f0f9ff',
                      color: '#0369a1',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      border: '1px solid #bae6fd',
                    }}
                  >
                    {msgMigracao}
                  </div>
                )}
              </div>

              {/* BUSCA + FILTRO + IMPORTAÇÃO PADRONIZADA */}
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '10px', flex: 1, minWidth: '260px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <form
                      role="search"
                      autoComplete="off"
                      onSubmit={(e) => e.preventDefault()}
                      style={{ position: 'relative', flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', margin: 0 }}
                    >
                      <Search size={15} style={{ position: 'absolute', left: '11px', color: '#94a3b8', pointerEvents: 'none' }} />
                      <input
                        type="search"
                        id="busca_banco_dados_mestre_input"
                        name="search_query_banco_dados_mestre"
                        role="searchbox"
                        aria-autocomplete="none"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        inputMode="search"
                        enterKeyHint="search"
                        data-form-type="other"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        className="input-modal"
                        style={{ marginBottom: 0, width: '100%', padding: '8px 34px 8px 32px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.83rem' }}
                        placeholder="Pesquisar por nome, código EAN, marca ou lote..."
                        value={buscaMasterBd.toLowerCase().includes('rodrigo.souza') ? '' : buscaMasterBd}
                        onChange={(e) => {
                          const v = e.target.value;
                          setBuscaMasterBd(v.toLowerCase().includes('rodrigo.souza') ? '' : v);
                        }}
                      />
                      {buscaMasterBd && (
                        <button
                          type="button"
                          onClick={() => setBuscaMasterBd('')}
                          style={{
                            position: 'absolute',
                            right: '8px',
                            background: '#e2e8f0',
                            border: 'none',
                            borderRadius: '50%',
                            width: '20px',
                            height: '20px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#475569',
                          }}
                          title="Limpar pesquisa"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </form>
                    <select
                      className="input-modal"
                      style={{ marginBottom: 0, width: 'auto', minWidth: '180px', padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.82rem', fontWeight: 600 }}
                      value={filtroMasterOrigem}
                      onChange={(e) => setFiltroMasterOrigem(e.target.value as any)}
                    >
                      <option value="todos">Origem: Todos os Itens</option>
                      <option value="catalogo">Catálogo Global ({catalogoGlobal.length})</option>
                      <option value="estoque">
                        Estoque da Loja ({(lojaInspecionadaMasterId === supermercadoAtual ? estoque : estoqueLojaMaster).length})
                      </option>
                    </select>
                    {listaSupermercados.length > 0 && filtroMasterOrigem !== 'catalogo' && (
                      <select
                        className="input-modal"
                        style={{ marginBottom: 0, width: 'auto', minWidth: '170px', padding: '8px 10px', borderRadius: '8px', background: '#f0f9ff', border: '1px solid #bae6fd', color: '#0369a1', fontSize: '0.82rem', fontWeight: 700 }}
                        value={lojaInspecionadaMasterId || supermercadoAtual || listaSupermercados[0]?.id || ''}
                        onChange={(e) => setLojaInspecionadaMasterId(e.target.value)}
                        title="Escolher qual loja inspecionar para gerenciar ou converter produtos sem código de barras"
                      >
                        {listaSupermercados.map((l) => (
                          <option key={l.id} value={l.id}>
                            🏪 {l.nome}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <button
                    type="button"
                    style={{
                      background: '#0284c7',
                      color: '#ffffff',
                      border: '1px solid #0369a1',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    onClick={() => abrirCadastro('master')}
                  >
                    <Plus size={15} />
                    <span>Cadastrar Novo Item</span>
                  </button>
                </div>

                {msgConversaoMaster && (
                  <div
                    style={{
                      padding: '9px 12px',
                      background: '#f0fdf4',
                      color: '#15803d',
                      border: '1px solid #bbf7d0',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    {msgConversaoMaster}
                  </div>
                )}

                {/* BARRA SÓBRIA DE IMPORTAÇÃO DE PACKS DE PRODUTOS */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b', marginRight: '4px' }}>Importar catálogo pronto:</span>
                  {[
                    { label: 'Ambev', qtd: '173', fn: handleSincronizarAmbev },
                    { label: 'Mix Adega', qtd: 'Essenciais', fn: handleSincronizarMixAdega },
                    { label: 'Zé Delivery', qtd: '80', fn: handleSincronizarMixZeDelivery },
                    { label: 'Chopp Brahma', qtd: '41', fn: handleSincronizarChoppBrahma },
                    { label: 'Bebidas Rissul', qtd: '465', fn: handleSincronizarRissulBebidas },
                    { label: 'Coca-Cola FEMSA', qtd: '255', fn: handleSincronizarCocaColaFemsa },
                    { label: 'Salgadinhos Cosmos', qtd: '1.059', fn: handleSincronizarSalgadinhosCosmos },
                  ].map((pack) => (
                    <button
                      key={pack.label}
                      type="button"
                      onClick={pack.fn}
                      style={{
                        background: '#f8fafc',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '7px',
                        padding: '5px 10px',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <span>{pack.label}</span>
                      <span style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.66rem', fontWeight: 700, padding: '0 6px', borderRadius: '999px' }}>
                        {pack.qtd}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* TABELA DE ITENS DO BANCO DE DADOS */}
              <div className="tabela-relatorio">
                {(() => {
                  const termo = buscaMasterBd.trim().toLowerCase();
                  const lojaExibidaId = lojaInspecionadaMasterId || supermercadoAtual || listaSupermercados[0]?.id || '';
                  const estoqueExibidoMaster = lojaExibidaId === supermercadoAtual ? estoque : estoqueLojaMaster;
                  const nomeLojaExibida =
                    listaSupermercados.find((l) => l.id === lojaExibidaId)?.nome || 'Loja Selecionada';

                  if (carregandoEstoqueLojaMaster && filtroMasterOrigem === 'estoque') {
                    return (
                      <div style={{ textAlign: 'center', padding: '32px', color: '#0369a1', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', fontWeight: 700 }}>
                        Carregando produtos da loja {nomeLojaExibida}...
                      </div>
                    );
                  }

                  const catalogoFiltrado = catalogoGlobal.filter((c) => {
                    if (filtroMasterOrigem === 'estoque') return false;
                    return correspondeBusca(termo, c.codigo, c.nome, c.marca, c.categoria);
                  });

                  const estoqueFiltrado = estoqueExibidoMaster.filter((p) => {
                    if (filtroMasterOrigem === 'catalogo') return false;
                    return correspondeBusca(termo, p.codigo, p.codigo_barras, p.nome, p.lote, p.marca, p.categoria);
                  });

                  let listaFinalMaster: (
                    | { tipo: 'catalogo'; item: ProdutoCatalogo }
                    | { tipo: 'estoque'; item: ItemEstoque }
                  )[] = [];

                  if (filtroMasterOrigem === 'catalogo') {
                    listaFinalMaster = catalogoFiltrado.map((item) => ({ tipo: 'catalogo', item }));
                  } else if (filtroMasterOrigem === 'estoque') {
                    listaFinalMaster = estoqueFiltrado.map((item) => ({ tipo: 'estoque', item }));
                  } else {
                    const codigosNoEstoque = new Set(estoqueFiltrado.map((e) => e.codigo.trim()));
                    const catalogoSemDuplicar = catalogoFiltrado.filter((c) => !codigosNoEstoque.has(c.codigo.trim()));
                    listaFinalMaster = [
                      ...estoqueFiltrado.map((item) => ({ tipo: 'estoque' as const, item })),
                      ...catalogoSemDuplicar.map((item) => ({ tipo: 'catalogo' as const, item })),
                    ];
                  }

                  const totalCount = listaFinalMaster.length;

                  if (totalCount === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '32px', color: '#64748b', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                        Nenhum item encontrado no banco de dados com os termos da busca.
                      </div>
                    );
                  }

                  const ITENS_POR_PAGINA = 30;
                  const totalPaginas = Math.max(1, Math.ceil(totalCount / ITENS_POR_PAGINA));
                  const paginaAtualClamped = Math.min(Math.max(1, paginaMasterBd), totalPaginas);

                  const itensPaginados = listaFinalMaster.slice(
                    (paginaAtualClamped - 1) * ITENS_POR_PAGINA,
                    paginaAtualClamped * ITENS_POR_PAGINA
                  );

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: '#ffffff',
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          fontSize: '0.78rem',
                          color: '#475569',
                        }}
                      >
                        <span>
                          Mostrando <b>{(paginaAtualClamped - 1) * ITENS_POR_PAGINA + 1}</b> a{' '}
                          <b>{Math.min(paginaAtualClamped * ITENS_POR_PAGINA, totalCount)}</b> de{' '}
                          <b>{totalCount.toLocaleString('pt-BR')}</b> produtos
                        </span>
                        <span>
                          Página <b>{paginaAtualClamped}</b> de <b>{totalPaginas}</b>
                        </span>
                      </div>

                      {itensPaginados.map((entry, idx) => {
                        if (entry.tipo === 'catalogo') {
                          const cat = entry.item;
                          const itemNaLojaInspecionada = estoqueExibidoMaster.find(
                            (e) => String(e.codigo || '').trim() === String(cat.codigo || '').trim()
                          );
                          return (
                            <div
                              key={`cat_cons_${cat.codigo}_${idx}`}
                              className="relatorio-linha-cheia"
                              style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderLeft: '3px solid #0284c7', borderRadius: '10px', padding: '10px 14px' }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                                <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#f1f5f9', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: '#94a3b8' }}>
                                  {(() => {
                                    const imgCat = cat.imagem || estoqueExibidoMaster.find((e) => e.codigo === cat.codigo && e.foto)?.foto || '';
                                    return imgCat ? (
                                      <img src={otimizarUrlImagem(imgCat)} alt={cat.nome} referrerPolicy="no-referrer" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <Package size={18} />
                                    );
                                  })()}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <b style={{ fontSize: '0.9rem', color: '#0f172a' }}>{cat.nome}</b>
                                    <span style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                                      Catálogo Global
                                    </span>
                                    {(isProdutoAmbev(cat.codigo) || isProdutoAmbev(cat.nome) || (cat.marca && isProdutoAmbev(cat.marca))) && (
                                      <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 600 }}>
                                        Ambev
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
                                    EAN: <b style={{ color: '#334155' }}>{cat.codigo}</b> • Categoria: <b>{cat.categoria || 'Geral'}</b> {cat.marca ? `• Marca: ${cat.marca}` : ''}
                                  </div>
                                </div>
                              </div>

                              <div className="acoes-relatorio" style={{ gap: '6px' }}>
                                <button
                                  type="button"
                                  style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', fontSize: '0.74rem', fontWeight: 700, padding: '6px 9px', borderRadius: '7px', cursor: 'pointer' }}
                                  onClick={() => abrirConversorSemCodigoPorCatalogo(cat)}
                                  title={
                                    itemNaLojaInspecionada
                                      ? `Converter "${cat.nome}" na loja ${nomeLojaExibida} para Sem Código de Barras sem duplicar`
                                      : 'Localizar loja que cadastrou este item e converter para Sem Código de Barras'
                                  }
                                >
                                  Sem Cód. na Loja
                                </button>
                                <button
                                  type="button"
                                  style={{ background: '#0284c7', color: '#ffffff', border: '1px solid #0369a1', fontSize: '0.75rem', fontWeight: 700, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                  onClick={() => abrirCadastroComProdutoCatalogo(cat)}
                                >
                                  + Estoque
                                </button>
                                <button
                                  type="button"
                                  style={{ background: '#ffffff', color: '#334155', border: '1px solid #cbd5e1', fontSize: '0.75rem', fontWeight: 600, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                  onClick={() => editarProduto(cat.codigo, '', '', 'master')}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  style={{ background: '#ffffff', color: '#dc2626', border: '1px solid #fecaca', fontSize: '0.75rem', fontWeight: 600, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                  onClick={() => excluirProdutoCatalogoMaster(cat.codigo)}
                                >
                                  Excluir
                                </button>
                              </div>
                            </div>
                          );
                        } else {
                          const p = entry.item;
                          const isSemCodigo = isItemSemCodigoBarras(p);
                          const nomeExibicao = obterNomeProduto(p.codigo, p.nome);
                          return (
                            <div
                              key={`est_cons_${p.codigo}_${p.validade}_${p.lote}_${idx}`}
                              className="relatorio-linha-cheia"
                              style={{
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderLeft: isSemCodigo ? '3px solid #d97706' : '3px solid #16a34a',
                                borderRadius: '10px',
                                padding: '10px 14px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                                <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#f1f5f9', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: '#94a3b8' }}>
                                  {(() => {
                                    const fotoLinha = obterFotoProduto(p.codigo, p.foto);
                                    return fotoLinha ? (
                                      <img src={fotoLinha} alt={nomeExibicao} referrerPolicy="no-referrer" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <ShoppingCart size={18} />
                                    );
                                  })()}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <b style={{ fontSize: '0.9rem', color: '#0f172a' }}>{nomeExibicao}</b>
                                    <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                                      Estoque ({nomeLojaExibida})
                                    </span>
                                    {isSemCodigo ? (
                                      <span style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                                        Sem Cód. Barras
                                      </span>
                                    ) : (
                                      <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '0.68rem', padding: '1px 8px', borderRadius: '999px', fontWeight: 600 }}>
                                        Com Cód. Barras
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
                                    Cód: <b>{p.codigo}</b> • Qtd: <b style={{ color: '#0f172a' }}>{p.quantidade} un</b> • Venda: <b style={{ color: '#15803d' }}>R$ {Number(p.preco_venda || 0).toFixed(2)}</b> • Validade: <b>{p.validade || 'N/A'}</b>
                                  </div>
                                </div>
                              </div>

                              <div className="acoes-relatorio" style={{ gap: '6px' }}>
                                {!isSemCodigo && (
                                  <button
                                    type="button"
                                    style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', fontSize: '0.75rem', fontWeight: 700, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                    onClick={() => abrirConversorSemCodigoBarras(p, lojaExibidaId)}
                                    title="Converter este produto da loja para Sem Código de Barras sem duplicar"
                                  >
                                    Mudar p/ Sem Cód.
                                  </button>
                                )}
                                {lojaExibidaId === supermercadoAtual && (
                                  <button
                                    type="button"
                                    style={{ background: '#ffffff', color: '#334155', border: '1px solid #cbd5e1', fontSize: '0.75rem', fontWeight: 600, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                    onClick={() => editarProduto(p.codigo, p.validade, p.lote || '')}
                                  >
                                    Editar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  style={{ background: '#ffffff', color: '#dc2626', border: '1px solid #fecaca', fontSize: '0.75rem', fontWeight: 600, padding: '6px 10px', borderRadius: '7px', cursor: 'pointer' }}
                                  onClick={() => excluirItemEstoqueMaster(p.codigo, p.validade, p.lote || '', lojaExibidaId)}
                                >
                                  Excluir
                                </button>
                              </div>
                            </div>
                          );
                        }
                      })}

                      {totalPaginas > 1 && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            padding: '14px 8px',
                            flexWrap: 'wrap',
                            marginTop: '6px',
                          }}
                        >
                          <button
                            type="button"
                            style={{ background: '#ffffff', color: '#334155', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => setPaginaMasterBd(1)}
                            disabled={paginaAtualClamped === 1}
                          >
                            Primeira
                          </button>
                          <button
                            type="button"
                            style={{ background: '#0284c7', color: '#ffffff', border: '1px solid #0369a1', padding: '6px 14px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                            onClick={() => setPaginaMasterBd((prev) => Math.max(1, prev - 1))}
                            disabled={paginaAtualClamped === 1}
                          >
                            Anterior
                          </button>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155', margin: '0 6px' }}>
                            Página {paginaAtualClamped} de {totalPaginas}
                          </span>
                          <button
                            type="button"
                            style={{ background: '#0284c7', color: '#ffffff', border: '1px solid #0369a1', padding: '6px 14px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                            onClick={() => setPaginaMasterBd((prev) => Math.min(totalPaginas, prev + 1))}
                            disabled={paginaAtualClamped === totalPaginas}
                          >
                            Próxima
                          </button>
                          <button
                            type="button"
                            style={{ background: '#ffffff', color: '#334155', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => setPaginaMasterBd(totalPaginas)}
                            disabled={paginaAtualClamped === totalPaginas}
                          >
                            Última
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* OPERATORS / CASHIERS & STAFF MANAGEMENT MODAL (FULL SCREEN) */}
      {modalOperadoresVisivel && (
      <div
        className="tela-relatorio-cheia"
        id="modalOperadores"
        style={{ display: 'flex', background: '#f8fafc' }}
      >
        {/* CABEÇALHO NO PADRÃO DO PDV */}
        <div
          className="cabecalho-relatorio"
          style={{
            background: '#0284c7',
            padding: '10px 20px',
            borderBottom: '1px solid #0369a1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              <Users size={19} strokeWidth={2.2} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.01em' }}>
                Gestão de Caixas, Operadores & Funcionários ({nomeSupermercadoAtivo})
              </h2>
              <span style={{ fontSize: '0.73rem', color: '#e0f2fe', fontWeight: 500 }}>
                Controle individual de acessos, senhas de operador e permissões por função
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-voltar-rel"
            style={{
              background: '#ffffff',
              color: '#0369a1',
              border: '1px solid #ffffff',
              padding: '6px 14px',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.8rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
            onClick={fecharModalOperadores}
          >
            <ArrowLeft size={15} />
            <span>Voltar ao PDV</span>
          </button>
        </div>

        <div className="corpo-relatorio-cheio" style={{ maxWidth: '1780px', margin: '0 auto', width: '100%', padding: '14px 18px 58px' }}>
          {/* BARRA SUPERIOR ENXUTA DO LINK OFICIAL DA LOJA */}
          {lojaAtualObj && (() => {
            const linksEquipeModal = obterLinksExclusivosLoja(lojaAtualObj, window.location.origin);
            const copiado = linkCopiadoFeedback === 'op_admin_unico';
            return (
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '14px',
                  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 320px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#e0f2fe',
                      color: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Link2 size={16} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0, flex: 1 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                      Link Oficial da Equipe ({lojaAtualObj.nome}):
                    </span>
                    <div
                      style={{
                        flex: '1 1 260px',
                        minWidth: 0,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '7px',
                        padding: '5px 10px',
                        fontSize: '0.73rem',
                        color: '#334155',
                        fontFamily: 'monospace',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={linksEquipeModal.admin}
                    >
                      {linksEquipeModal.admin}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => copiarLinkComFeedback('op_admin_unico', linksEquipeModal.admin)}
                  style={{
                    background: copiado ? '#16a34a' : '#0284c7',
                    color: '#ffffff',
                    border: `1px solid ${copiado ? '#15803d' : '#0369a1'}`,
                    borderRadius: '8px',
                    padding: '7px 14px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {copiado ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiado ? 'Link Copiado!' : 'Copiar Link da Loja'}</span>
                </button>
              </div>
            );
          })()}

          {/* LAYOUT EM 3 COLUNAS LADO A LADO: [1. CADASTRO] | [2. PERMISSÕES] | [3. EQUIPE CADASTRADA] */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-start' }}>
            {/* ==================== COLUNA 1 (ESQUERDA): CADASTRAR / EDITAR FUNCIONÁRIO ==================== */}
            <form
              autoComplete="off"
              onSubmit={(e) => e.preventDefault()}
              style={{
                flex: '0.95 1 300px',
                minWidth: 'min(100%, 285px)',
                background: '#ffffff',
                borderRadius: '14px',
                padding: '18px',
                border: opEditandoId ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                margin: 0,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: '10px',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#e0f2fe',
                      color: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {opEditandoId ? <Pencil size={16} /> : <UserPlus size={16} />}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {opEditandoId ? 'Editar Funcionário' : '1. Novo Funcionário'}
                    </h3>
                    <p style={{ fontSize: '0.72rem', color: '#64748b', margin: '1px 0 0 0' }}>
                      Dados de acesso e cargo
                    </p>
                  </div>
                </div>

                {opEditandoId && (
                  <span
                    style={{
                      background: '#e0f2fe',
                      color: '#0369a1',
                      border: '1px solid #bae6fd',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                    }}
                  >
                    Editando
                  </span>
                )}
              </div>

              <div className="grupo-input" style={{ marginBottom: 0 }}>
                <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.76rem', marginBottom: '4px', display: 'block' }}>
                  Nome do Funcionário
                </label>
                <input
                  type="text"
                  className="input-modal"
                  style={{ borderRadius: '8px', padding: '8px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.83rem', marginBottom: 0 }}
                  placeholder="Ex: Carlos Oliveira"
                  value={regOpNome}
                  onChange={(e) => setRegOpNome(e.target.value)}
                  required
                />
              </div>

              <div className="grupo-input" style={{ marginBottom: 0 }}>
                <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.76rem', marginBottom: '4px', display: 'block' }}>
                  CPF ou Login do Operador
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  className="input-modal"
                  style={{ borderRadius: '8px', padding: '8px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.83rem', marginBottom: 0 }}
                  placeholder="000.000.000-00 ou caixa01"
                  value={regOpCpf}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^[\d.\-]+$/.test(val)) {
                      setRegOpCpf(mascaraCpf(val));
                    } else {
                      setRegOpCpf(val);
                    }
                  }}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div className="grupo-input" style={{ marginBottom: 0 }}>
                  <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.75rem', marginBottom: '4px', display: 'block' }}>
                    Senha (mín. {MIN_CARACTERES_SENHA})
                  </label>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <input
                      type={mostrarSenhaCadOp ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="input-modal"
                      style={{ flex: 1, borderRadius: '8px', padding: '8px 10px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.82rem', marginBottom: 0 }}
                      placeholder={opEditandoId ? 'Manter atual' : 'Mín. 8 dígitos'}
                      value={regOpSenha}
                      onChange={(e) => setRegOpSenha(e.target.value)}
                      minLength={MIN_CARACTERES_SENHA}
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaCadOp((v) => !v)}
                      title={mostrarSenhaCadOp ? 'Ocultar senha' : 'Mostrar senha'}
                      style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f1f5f9', cursor: 'pointer' }}
                    >
                      {mostrarSenhaCadOp ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="grupo-input" style={{ marginBottom: 0 }}>
                  <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.75rem', marginBottom: '4px', display: 'block' }}>
                    Confirmar Senha
                  </label>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <input
                      type={mostrarSenhaCadOp ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="input-modal"
                      style={{ flex: 1, borderRadius: '8px', padding: '8px 10px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.82rem', marginBottom: 0 }}
                      placeholder="Repita a senha"
                      value={regOpConfirmarSenha}
                      onChange={(e) => setRegOpConfirmarSenha(e.target.value)}
                      minLength={MIN_CARACTERES_SENHA}
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaCadOp((v) => !v)}
                      title={mostrarSenhaCadOp ? 'Ocultar senha' : 'Mostrar senha'}
                      style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f1f5f9', cursor: 'pointer' }}
                    >
                      {mostrarSenhaCadOp ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grupo-input" style={{ marginBottom: 0 }}>
                <label className="rotulo-campo" style={{ fontWeight: 700, color: '#334155', fontSize: '0.76rem', marginBottom: '4px', display: 'block' }}>
                  Cargo / Nível Base
                </label>
                <select
                  className="input-modal"
                  style={{ borderRadius: '8px', padding: '8px 11px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '0.83rem', fontWeight: 700, color: '#0f172a', marginBottom: 0 }}
                  value={regOpCargo}
                  onChange={(e) => aplicarPermissoesPorCargo(e.target.value as any)}
                >
                  <option value="Operador de Caixa">Operador de Caixa</option>
                  <option value="Supervisor">Supervisor de Loja</option>
                  <option value="Administrador">Administrador Local</option>
                </select>
              </div>

              {/* MODELOS RÁPIDOS DE PERFIL */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: '#475569', marginBottom: '7px' }}>
                  Aplicar perfil rápido:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  {[
                    { label: 'Perfil Caixa', preset: 'caixa' as const },
                    { label: 'Estoquista', preset: 'repositor' as const },
                    { label: 'Supervisor', preset: 'supervisor' as const },
                    { label: 'Acesso Total', preset: 'admin' as const },
                  ].map((p) => (
                    <button
                      key={p.preset}
                      type="button"
                      onClick={() => aplicarPresetPermissoes(p.preset)}
                      style={{
                        background: '#ffffff',
                        color: '#0369a1',
                        border: '1px solid #bae6fd',
                        padding: '6px 8px',
                        borderRadius: '7px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* BOTÕES DE SALVAR / CANCELAR */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '2px' }}>
                <button
                  type="button"
                  className="btn btn-salvar"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '9px',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    background: '#0284c7',
                    color: '#ffffff',
                    border: '1px solid #0369a1',
                    cursor: 'pointer',
                  }}
                  onClick={salvarOperador}
                >
                  {opEditandoId ? 'Salvar Alterações do Operador' : 'Cadastrar Operador de Caixa'}
                </button>

                {opEditandoId && (
                  <button
                    type="button"
                    className="btn btn-cancelar"
                    style={{
                      width: '100%',
                      padding: '9px 14px',
                      borderRadius: '9px',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      background: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      setOpEditandoId(null);
                      setRegOpNome('');
                      setRegOpCpf('');
                      setRegOpSenha('');
                      setRegOpConfirmarSenha('');
                      setRegOpCargo('Operador de Caixa');
                      setRegOpPermissoes(PERMISSOES_CAIXA_PADRAO);
                      setMsgRegOp('');
                    }}
                  >
                    Cancelar Edição
                  </button>
                )}
              </div>

              {msgRegOp && <div className="msg" style={{ margin: 0 }}>{msgRegOp}</div>}
            </form>

            {/* ==================== COLUNA 2 (MEIO): ITENS & PERMISSÕES PARA ESCOLHER ==================== */}
            <div
              style={{
                flex: '1.55 1 460px',
                minWidth: 'min(100%, 360px)',
                background: '#ffffff',
                borderRadius: '14px',
                padding: '18px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: '10px',
                  marginBottom: '12px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#e0f2fe',
                      color: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      2. Permissões & Funções Liberadas
                    </h3>
                    <p style={{ fontSize: '0.72rem', color: '#64748b', margin: '1px 0 0 0' }}>
                      Marque o que este funcionário pode acessar no sistema
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      background: '#e0f2fe',
                      color: '#0369a1',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      border: '1px solid #bae6fd',
                    }}
                  >
                    {Object.values(regOpPermissoes).filter(Boolean).length}/23 ativas
                  </span>
                  <button
                    type="button"
                    onClick={() => marcarTodasPermissoesOperador(true)}
                    style={{
                      background: '#f8fafc',
                      color: '#334155',
                      border: '1px solid #cbd5e1',
                      padding: '4px 9px',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    onClick={() => marcarTodasPermissoesOperador(false)}
                    style={{
                      background: '#f8fafc',
                      color: '#64748b',
                      border: '1px solid #cbd5e1',
                      padding: '4px 9px',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Limpar
                  </button>
                </div>
              </div>

              {(() => {
                const lojaTemDelivery = temPermissaoLoja('delivery');
                const categoriasPermissoes: {
                  id: string;
                  titulo: string;
                  icone: React.ReactNode;
                  itens: { key: keyof PermissoesOperador; title: string; desc: string; isExtension?: boolean }[];
                }[] = [
                  {
                    id: 'pdv_caixa',
                    titulo: 'Frente de Caixa & Vendas',
                    icone: <Wallet size={14} />,
                    itens: [
                      { key: 'vender', title: 'Realizar Vendas', desc: 'Vender no PDV e finalizar compras' },
                      { key: 'gestao_caixa', title: 'Gestão de Caixa / Turno', desc: 'Abrir, fechar caixa e sangrias' },
                      { key: 'dar_desconto', title: 'Aplicar Desconto', desc: 'Conceder desconto na venda' },
                      { key: 'alterar_preco', title: 'Alterar Preço Unitário', desc: 'Mudar valor no carrinho' },
                      { key: 'estornar_venda', title: 'Estornar / Cancelar Venda', desc: 'Cancelar e devolver ao estoque' },
                      { key: 'reimprimir_cupom', title: 'Reimprimir Cupom (2ª Via)', desc: 'Segunda via de comprovantes' },
                    ],
                  },
                  {
                    id: 'estoque_catalogo',
                    titulo: 'Estoque & Produtos',
                    icone: <Package size={14} />,
                    itens: [
                      { key: 'cadastrar_produtos', title: 'Cadastrar & Editar Produtos', desc: 'Criar itens, preços e lotes' },
                      { key: 'excluir_produtos', title: 'Excluir Produtos', desc: 'Remover itens do estoque' },
                      { key: 'baixa_estoque', title: 'Baixa Manual / Descarte', desc: 'Perdas, avarias ou vencidos' },
                      { key: 'catalogo_global', title: 'Catálogo Global Master', desc: 'Usar base compartilhada' },
                      { key: 'imprimir_etiquetas', title: 'Imprimir Etiquetas', desc: 'Etiquetas térmicas de gôndola' },
                      { key: 'configurar_balanca', title: 'Configurar Balança', desc: 'Padrão de leitura EAN-13' },
                      { key: 'usar_ocr_ia', title: 'Leitor Inteligente (OCR)', desc: 'Ler rótulos pela câmera' },
                    ],
                  },
                  {
                    id: 'delivery_clientes',
                    titulo: 'Delivery, Fiado & Alertas',
                    icone: <Bike size={14} />,
                    itens: [
                      { key: 'gerenciar_delivery', title: 'Pedidos & Delivery', desc: 'Aceitar pedidos e motoboy', isExtension: true },
                      { key: 'gerenciar_devedores', title: 'Clientes & Fiado', desc: 'Vendas a prazo e cobranças' },
                      { key: 'alertas_validade', title: 'Alertas de Validade', desc: 'Ver produtos a vencer' },
                      { key: 'alertas_whatsapp', title: 'Disparo WhatsApp / E-mail', desc: 'Enviar resumos de validade' },
                    ],
                  },
                  {
                    id: 'relatorios_gestao',
                    titulo: 'Relatórios & Administração',
                    icone: <BarChart3 size={14} />,
                    itens: [
                      { key: 'ver_relatorios', title: 'Faturamento & Vendas', desc: 'Histórico e lucro das vendas' },
                      { key: 'ver_graficos', title: 'Gráficos & Analytics', desc: 'Indicadores e curva de vendas' },
                      { key: 'inteligencia_estoque', title: 'Inteligência de Estoque', desc: 'Sugestões e giro parado' },
                      { key: 'exportar_relatorios', title: 'Exportar CSV / PDF', desc: 'Baixar planilhas de vendas' },
                      { key: 'gerenciar_equipe', title: 'Gerenciar Equipe & Caixas', desc: 'Criar e editar operadores' },
                      { key: 'ver_manual_usuario', title: 'Manual do Aplicativo', desc: 'Consultar guia de uso' },
                    ],
                  },
                ];

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))', gap: '10px' }}>
                    {categoriasPermissoes.map((cat) => {
                      const qtdAtivaCat = cat.itens.filter((it) => {
                        const bloq = it.isExtension && !lojaTemDelivery;
                        return !bloq && !!regOpPermissoes[it.key];
                      }).length;

                      return (
                        <div
                          key={cat.id}
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '10px',
                            padding: '10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '5px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '5px', borderBottom: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', fontWeight: 800, fontSize: '0.78rem' }}>
                              <span style={{ color: '#0284c7', display: 'inline-flex' }}>{cat.icone}</span>
                              <span>{cat.titulo}</span>
                            </div>
                            <span style={{ fontSize: '0.66rem', fontWeight: 700, color: '#0369a1', background: '#e0f2fe', padding: '1px 6px', borderRadius: '999px' }}>
                              {qtdAtivaCat}/{cat.itens.length}
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            {cat.itens.map((item) => {
                              const bloqueadoPeloPlano = !!item.isExtension && !lojaTemDelivery;
                              const marcado = bloqueadoPeloPlano ? false : !!regOpPermissoes[item.key];

                              return (
                                <div
                                  key={item.key}
                                  onClick={() => {
                                    if (bloqueadoPeloPlano) {
                                      alert('A Extensão de Delivery não está ativa no plano desta loja.');
                                      return;
                                    }
                                    alternarPermissaoOperador(item.key);
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '7px',
                                    padding: '6px 8px',
                                    borderRadius: '7px',
                                    background: bloqueadoPeloPlano ? '#f1f5f9' : marcado ? '#f0f9ff' : '#ffffff',
                                    border: bloqueadoPeloPlano
                                      ? '1px dashed #cbd5e1'
                                      : marcado
                                      ? '1px solid #7dd3fc'
                                      : '1px solid #e2e8f0',
                                    opacity: bloqueadoPeloPlano ? 0.65 : 1,
                                    cursor: bloqueadoPeloPlano ? 'not-allowed' : 'pointer',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={marcado}
                                    disabled={bloqueadoPeloPlano}
                                    onChange={() => {}}
                                    style={{ marginTop: '2px', width: '14px', height: '14px', accentColor: '#0284c7', cursor: bloqueadoPeloPlano ? 'not-allowed' : 'pointer', flexShrink: 0 }}
                                  />
                                  <div style={{ minWidth: 0, flex: 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                                        {item.title}
                                      </span>
                                      {item.isExtension && (
                                        <span
                                          style={{
                                            fontSize: '0.58rem',
                                            background: bloqueadoPeloPlano ? '#cbd5e1' : '#0284c7',
                                            color: bloqueadoPeloPlano ? '#334155' : '#ffffff',
                                            padding: '0 5px',
                                            borderRadius: '999px',
                                            fontWeight: 700,
                                          }}
                                        >
                                          {bloqueadoPeloPlano ? 'Sem Extensão' : 'Extensão'}
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ fontSize: '0.67rem', color: '#64748b', marginTop: '1px', lineHeight: 1.2 }}>
                                      {item.desc}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* ==================== COLUNA 3 (DIREITA): FUNCIONÁRIOS & FUNÇÕES CADASTRADAS ==================== */}
            <div
              style={{
                flex: '1.1 1 335px',
                minWidth: 'min(100%, 305px)',
                background: '#ffffff',
                borderRadius: '14px',
                padding: '18px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: '10px',
                  marginBottom: '12px',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#e0f2fe',
                      color: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Users size={16} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      3. Equipe Cadastrada ({listaOperadores.length})
                    </h3>
                    <p style={{ fontSize: '0.72rem', color: '#64748b', margin: '1px 0 0 0' }}>
                      Funcionários e funções ativas em {nomeSupermercadoAtivo}
                    </p>
                  </div>
                </div>
              </div>

              {listaOperadores.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 14px', color: '#64748b', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1', fontSize: '0.82rem' }}>
                  Nenhum funcionário cadastrado ainda. Preencha os dados à esquerda, marque as permissões no centro e clique em <b>Cadastrar Operador</b>.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '72vh', overflowY: 'auto', paddingRight: '2px' }}>
                  {listaOperadores.map((op) => {
                    const editandoEste = opEditandoId === op.id;
                    const iniciais = (op.nome || 'OP')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || '')
                      .join('');

                    const etiquetasPermissao: string[] = [];
                    if (op.permissoes?.vender) etiquetasPermissao.push('Vendas');
                    if (op.permissoes?.gestao_caixa) etiquetasPermissao.push('Caixa');
                    if (op.permissoes?.gerenciar_delivery) etiquetasPermissao.push('Delivery');
                    if (op.permissoes?.gerenciar_devedores) etiquetasPermissao.push('Fiado');
                    if (op.permissoes?.dar_desconto) etiquetasPermissao.push('Desconto');
                    if (op.permissoes?.alterar_preco) etiquetasPermissao.push('Preço');
                    if (op.permissoes?.estornar_venda) etiquetasPermissao.push('Estorno');
                    if (op.permissoes?.cadastrar_produtos) etiquetasPermissao.push('Produtos');
                    if (op.permissoes?.excluir_produtos) etiquetasPermissao.push('Excluir');
                    if (op.permissoes?.baixa_estoque) etiquetasPermissao.push('Baixa');
                    if (op.permissoes?.ver_relatorios) etiquetasPermissao.push('Relatórios');
                    if (op.permissoes?.ver_graficos) etiquetasPermissao.push('Gráficos');
                    if (op.permissoes?.inteligencia_estoque) etiquetasPermissao.push('Inteligência');
                    if (op.permissoes?.gerenciar_equipe) etiquetasPermissao.push('Equipe');
                    if (op.permissoes?.imprimir_etiquetas) etiquetasPermissao.push('Etiquetas');

                    return (
                      <div
                        key={op.id}
                        style={{
                          background: editandoEste ? '#f0f9ff' : op.ativo ? '#ffffff' : '#f8fafc',
                          opacity: op.ativo ? 1 : 0.75,
                          border: editandoEste ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                          borderRadius: '11px',
                          padding: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '9px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                          <div
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '9px',
                              background: op.ativo ? '#e0f2fe' : '#e2e8f0',
                              color: op.ativo ? '#0369a1' : '#64748b',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: '0.78rem',
                              flexShrink: 0,
                            }}
                          >
                            {iniciais}
                          </div>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>{op.nome}</span>
                              <span
                                style={{
                                  background: op.ativo ? '#f0fdf4' : '#f1f5f9',
                                  color: op.ativo ? '#15803d' : '#64748b',
                                  border: `1px solid ${op.ativo ? '#bbf7d0' : '#cbd5e1'}`,
                                  fontSize: '0.65rem',
                                  padding: '0 7px',
                                  borderRadius: '999px',
                                  fontWeight: 700,
                                }}
                              >
                                {op.ativo ? 'Ativo' : 'Inativo'}
                              </span>
                              <span
                                style={{
                                  background: '#f1f5f9',
                                  color: '#334155',
                                  border: '1px solid #e2e8f0',
                                  fontSize: '0.65rem',
                                  padding: '0 7px',
                                  borderRadius: '999px',
                                  fontWeight: 700,
                                }}
                              >
                                {op.cargo}
                              </span>
                            </div>

                            <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '2px' }}>
                              Login: <b style={{ color: '#334155' }}>{op.cpfOuUsuario}</b>
                            </div>
                          </div>
                        </div>

                        {etiquetasPermissao.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {etiquetasPermissao.map((tag) => (
                              <span
                                key={tag}
                                style={{
                                  fontSize: '0.65rem',
                                  background: '#f8fafc',
                                  color: '#475569',
                                  border: '1px solid #e2e8f0',
                                  padding: '1px 6px',
                                  borderRadius: '5px',
                                  fontWeight: 600,
                                }}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* AÇÕES DO FUNCIONÁRIO */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', paddingTop: '7px', borderTop: '1px solid #f1f5f9' }}>
                          <button
                            type="button"
                            style={{
                              background: '#f0f9ff',
                              color: '#0369a1',
                              border: '1px solid #bae6fd',
                              borderRadius: '6px',
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            onClick={() => prepararEdicaoOperador(op)}
                          >
                            <Pencil size={12} />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            style={{
                              background: '#ffffff',
                              color: '#334155',
                              border: '1px solid #cbd5e1',
                              borderRadius: '6px',
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            onClick={() => {
                              setOperadorAlterandoSenha(op);
                              setNovaSenhaOpModal('');
                              setConfirmarSenhaOpModal('');
                              setErroSenhaOpModal('');
                            }}
                          >
                            <KeyRound size={12} style={{ color: '#64748b' }} />
                            <span>Senha</span>
                          </button>

                          <button
                            type="button"
                            style={{
                              background: '#ffffff',
                              color: op.ativo ? '#b45309' : '#15803d',
                              border: `1px solid ${op.ativo ? '#fde68a' : '#bbf7d0'}`,
                              borderRadius: '6px',
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                            onClick={() => alternarStatusOperador(op.id)}
                          >
                            {op.ativo ? 'Desativar' : 'Ativar'}
                          </button>

                          <button
                            type="button"
                            style={{
                              background: '#ffffff',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              marginLeft: 'auto',
                            }}
                            onClick={() => excluirOperador(op.id)}
                          >
                            <Trash2 size={12} />
                            <span>Excluir</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* PRODUCT REGISTRATION MODAL */}
      {modalCadastroVisivel && (
      <div className="modal" id="modalCadastro" style={{ display: 'flex', zIndex: 99999 }}>
        <div className="modal-conteudo modal-cadastro-conteudo">
          <div className="cab-modal modal-cadastro-cab" id="titulo-modal-cad">
            <span style={{ flex: 1, minWidth: 0 }}>
              {tipoProdutoCadastro === 'interno'
                ? ehLojaNaoAdega
                  ? codigoEditando
                    ? `✏️ Editar Produto Avulso (${nomeSupermercadoAtivo})`
                    : `${ehLojaAgropecuaria ? '🌾' : '🍽️'} Novo Produto Avulso / Sem Código (${nomeSupermercadoAtivo})`
                  : codigoEditando
                  ? `✏️ Editar Produto Próprio / Balcão (${nomeSupermercadoAtivo})`
                  : '🍢 Novo Produto Próprio / Balcão (Sem Código de Barras)'
                : perfilAtivo === 'dona_app' && modoCadastroItem === 'master'
                ? codigoEditando
                  ? '👑 Editar Item no Banco de Dados Master'
                  : '👑 Cadastrar Item no Banco Master'
                : modoCadastroLivreAtivo
                ? codigoEditando
                  ? `✏️ Editar Produto (${nomeSupermercadoAtivo})`
                  : ehLojaAgropecuaria
                  ? `🌾 Novo Produto — Agropecuária (${nomeSupermercadoAtivo})`
                  : ehLojaUtilidadesLar
                  ? `🍽️ Novo Produto — Casa & Lar (${nomeSupermercadoAtivo})`
                  : `➕ Novo Produto — Código Opcional (${nomeSupermercadoAtivo})`
                : codigoEditando
                ? `✏️ Editar Produto com Código de Barras (${nomeSupermercadoAtivo})`
                : `➕ Novo Produto com Código de Barras (${nomeSupermercadoAtivo})`}
            </span>
            <button
              type="button"
              className="modal-cadastro-btn-fechar-x"
              onClick={() => fecharAbaDefinitivo('cadastro')}
              title="Fechar"
              aria-label="Fechar"
            >
              ✕
            </button>
          </div>

          <div className="corpo-modal modal-cadastro-corpo">
            {/* FAIXA SUPERIOR: MODO DONA DO APP + LOJA SELECIONADA */}
            {tipoProdutoCadastro === 'padrao' && (
              <div className="modal-cadastro-topo">
                {perfilAtivo === 'dona_app' && !codigoEditando && (
                  <div className="modal-cadastro-modos">
                    <button
                      type="button"
                      style={{
                        flex: 1,
                        padding: '10px 8px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        borderRadius: '8px',
                        border: modoCadastroItem === 'estoque' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                        background: modoCadastroItem === 'estoque' ? '#dcfce7' : '#ffffff',
                        color: modoCadastroItem === 'estoque' ? '#15803d' : '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                      onClick={() => setModoCadastroItem('estoque')}
                    >
                      📦 Adicionar ao Estoque da Loja
                    </button>
                    <button
                      type="button"
                      style={{
                        flex: 1,
                        padding: '10px 8px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        borderRadius: '8px',
                        border: modoCadastroItem === 'master' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: modoCadastroItem === 'master' ? '#e0f2fe' : '#ffffff',
                        color: modoCadastroItem === 'master' ? '#0369a1' : '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                      onClick={() => setModoCadastroItem('master')}
                    >
                      👑 Banco Master (Catálogo)
                    </button>
                  </div>
                )}

                {(perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque') ? (
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primario)' }}>🏪 Loja Selecionada:</span>
                    <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--texto)' }}>{nomeSupermercadoAtivo}</span>
                  </div>
                ) : (
                  <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '8px 12px', fontSize: '0.8rem', color: '#0369a1' }}>
                    👑 <b>Modo Banco de Dados Master:</b> Disponível para todas as lojas na leitura de código de barras.
                  </div>
                )}
              </div>
            )}

            <div className="modal-cadastro-grid">
              {/* COLUNA ESQUERDA: IDENTIFICAÇÃO, CATEGORIA E ESTOQUE */}
              <div className="modal-cadastro-col">
                {tipoProdutoCadastro === 'interno' ? (
                  <>
                    <div className="grupo-input">
                      <label className="rotulo-campo">Código Interno do Produto</label>
                      <div className="linha-input" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="text"
                          id="cad-cod"
                          className="input-modal"
                          placeholder={
                            ehLojaAgropecuaria
                              ? 'Ex: RAC-01, VET-01, SEM-01'
                              : ehLojaUtilidadesLar
                              ? 'Ex: COP-01, LOU-01, TAL-01'
                              : 'Ex: ESP-01, DOS-01, GEL-01'
                          }
                          value={cadCod}
                          onChange={(e) => setCadCod(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="btn"
                          style={{
                            background: '#fef3c7',
                            color: '#92400e',
                            border: '1px solid #fde68a',
                            borderRadius: '6px',
                            padding: '0 12px',
                            height: '38px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          onClick={() =>
                            setCadCod(
                              gerarCodigoInternoUnicoParaLoja(
                                estoque,
                                cadCod.slice(0, 3) ||
                                  (ehLojaAgropecuaria ? 'AGR' : ehLojaUtilidadesLar ? 'LAR' : 'ESP')
                              )
                            )
                          }
                          title="Gerar próximo código sequencial"
                        >
                          🔄 Próximo
                        </button>
                      </div>
                      {/* Atalhos Rápidos de Prefixos por Segmento */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.74rem', color: '#64748b', marginRight: '4px' }}>Prefixos:</span>
                        {(ehLojaAgropecuaria
                          ? ATALHOS_PREFIXO_AGROPECUARIA
                          : ehLojaUtilidadesLar
                          ? ATALHOS_PREFIXO_UTILIDADES_LAR
                          : [
                              { pref: 'ESP', label: '🍢 Espetinho', cat: '🍢 Espetinhos & Churrasco' },
                              { pref: 'DOS', label: '🍺 Dose', cat: '🍺 Doses & Destilados' },
                              { pref: 'GEL', label: '🧊 Gelo/Carvão', cat: '🧊 Gelo & Carvão' },
                              { pref: 'BAL', label: '📌 Balcão', cat: '📌 Balcão & Doces' },
                              { pref: 'ASS', label: '🍗 Assados', cat: '🍗 Assados & Porções' },
                              { pref: 'COK', label: '🍹 Drinks', cat: '🍹 Coquetéis & Drinks' },
                            ]
                        ).map((btn) => (
                          <button
                            key={btn.pref}
                            type="button"
                            style={{
                              background: cadCod.startsWith(btn.pref) ? '#d97706' : '#f1f5f9',
                              color: cadCod.startsWith(btn.pref) ? '#ffffff' : '#334155',
                              border: 'none',
                              borderRadius: '4px',
                              padding: '4px 8px',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                            onClick={() => {
                              setCadCod(gerarCodigoInternoUnicoParaLoja(estoque, btn.pref));
                              setCadCategoria(btn.cat);
                            }}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grupo-input">
                      <label className="rotulo-campo">Nome do Produto</label>
                      <input
                        type="text"
                        id="cad-nome"
                        className="input-modal"
                        placeholder={
                          ehLojaUtilidadesLar
                            ? 'Ex: Colher de Sopa Inox Avulsa, Prato Fundo Vidro...'
                            : 'Ex: Espetinho de Carne Bovina, Dose de Gin Trop...'
                        }
                        value={cadNome}
                        onChange={(e) => setCadNome(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grupo-input">
                      <label className="rotulo-campo">Categoria</label>
                      <input
                        type="text"
                        id="cad-categoria"
                        className="input-modal"
                        placeholder={
                          ehLojaUtilidadesLar
                            ? 'Ex: 🍽️ Louças, Pratos & Travessas'
                            : 'Ex: 🍢 Espetinhos & Churrasco'
                        }
                        value={cadCategoria}
                        onChange={(e) => setCadCategoria(e.target.value)}
                      />
                    </div>

                    <div className="grupo-input">
                      <label className="rotulo-campo">Controle de Estoque (Balcão)</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setCadEstoqueIlimitado(true)}
                          style={{
                            flex: 1,
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: cadEstoqueIlimitado ? '2px solid #059669' : '1px solid #cbd5e1',
                            background: cadEstoqueIlimitado ? '#ecfdf5' : '#ffffff',
                            color: cadEstoqueIlimitado ? '#065f46' : '#475569',
                            fontWeight: cadEstoqueIlimitado ? 700 : 600,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          ♾️ Estoque Infinito
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCadEstoqueIlimitado(false);
                            if (!String(cadQtd || '').trim() || Number(cadQtd) >= 99000) {
                              setCadQtd('1');
                            }
                          }}
                          style={{
                            flex: 1,
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: !cadEstoqueIlimitado ? '2px solid #0284c7' : '1px solid #cbd5e1',
                            background: !cadEstoqueIlimitado ? '#f0f9ff' : '#ffffff',
                            color: !cadEstoqueIlimitado ? '#075985' : '#475569',
                            fontWeight: !cadEstoqueIlimitado ? 700 : 600,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          📦 Controlar Quantidade
                        </button>
                      </div>

                      {cadEstoqueIlimitado ? (
                        <div
                          style={{
                            marginTop: '6px',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            background: '#ecfdf5',
                            border: '1px solid #bbf7d0',
                            color: '#166534',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}
                        >
                          ♾️ Estoque infinito ativo — o produto não zera nas vendas.
                        </div>
                      ) : (
                        <div className="modal-cadastro-linha-2" style={{ marginTop: '8px' }}>
                          <div className="grupo-input">
                            <label className="rotulo-campo">Quantidade em Estoque</label>
                            <input
                              type="number"
                              id="cad-qtd"
                              className="input-modal"
                              placeholder="Qtd"
                              min="1"
                              value={cadQtd}
                              onChange={(e) => setCadQtd(e.target.value)}
                              required
                            />
                          </div>

                          <div className="grupo-input">
                            <label className="rotulo-campo">Data de Validade</label>
                            <input
                              type="date"
                              id="cad-val"
                              className="input-modal"
                              value={cadVal}
                              onChange={(e) => setCadVal(e.target.value)}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* FLUXO PADRÃO INDUSTRIAL OU HÍBRIDO LIVRE (COM OU SEM CÓDIGO DE BARRAS) */
                  (() => {
                    const ehCadastroLivreNoModal =
                      modoCadastroLivreAtivo && (perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque');
                    return (
                      <>
                        <div className="grupo-input">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                            <label className="rotulo-campo" style={{ marginBottom: 0 }}>
                              {ehCadastroLivreNoModal
                                ? 'Código de Barras ou Código Interno (Opcional)'
                                : 'Código de Barras (EAN / GTIN)'}
                            </label>
                            {ehCadastroLivreNoModal && (
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  color: '#b45309',
                                  background: '#fffbeb',
                                  border: '1px solid #fde68a',
                                  borderRadius: '999px',
                                  padding: '1px 8px',
                                }}
                              >
                                Se deixar vazio, gera código automático
                              </span>
                            )}
                          </div>
                          <div className="modal-cadastro-ean-acoes">
                            <div className="linha-input" style={{ display: 'flex', gap: '6px', alignItems: 'center', width: '100%', minWidth: 0 }}>
                              <input
                                type="text"
                                id="cad-cod"
                                className="input-modal"
                                style={{ flex: 1, minWidth: 0 }}
                                placeholder={
                                  ehCadastroLivreNoModal
                                    ? 'Bipe a caixa (se tiver) ou gere código / etiqueta abaixo'
                                    : 'Ex: 7891000379585'
                                }
                                value={cadCod}
                                onChange={(e) => setCadCod(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (cadCod.trim() && !ehCodigoGeradoInternoLoja(cadCod)) {
                                      buscarProdutoPeloCodigo(cadCod);
                                    }
                                  }
                                }}
                                required={!ehCadastroLivreNoModal}
                              />
                              <button
                                type="button"
                                className="btn-buscar-ean"
                                style={{
                                  padding: '0 12px',
                                  height: '42px',
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '4px',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  background: '#f0f9ff',
                                  color: '#0369a1',
                                  borderRadius: '8px',
                                  border: '1px solid #bae6fd',
                                  cursor: 'pointer',
                                  fontSize: '0.82rem',
                                }}
                                onClick={() => buscarProdutoPeloCodigo(cadCod)}
                                disabled={buscandoProdutoCodigo || !cadCod.trim() || ehCodigoGeradoInternoLoja(cadCod)}
                                title="Buscar produto pelo código de barras digitado"
                              >
                                {buscandoProdutoCodigo ? '⏳' : '🔍 Buscar'}
                              </button>
                              <button
                                type="button"
                                className="btn-cam-pequeno"
                                style={{ flexShrink: 0 }}
                                onClick={abrirLeitorCadastro}
                                title="Escanear Código de Barras com Câmera"
                              >
                                📷
                              </button>
                            </div>

                            {!ehCadastroLivreNoModal && (
                              <button
                                type="button"
                                className="modal-cadastro-btn-pesquisar"
                                onClick={() => setModalPesquisaCatalogoVisivel(true)}
                                title="Pesquisar produto pelo nome no catálogo oficial e APIs (ex: Picanha, Heineken, Nescau...) para preencher código, foto e dados"
                              >
                                🔍 Pesquisar Produto
                              </button>
                            )}
                          </div>

                          {ehCadastroLivreNoModal && (
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                                gap: '8px',
                                marginTop: '8px',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setCadCod(
                                    gerarCodigoInternoUnicoParaLoja(
                                      estoque,
                                      inferirPrefixoPorCategoriaLar(cadCategoria),
                                      codigoEditando?.codigo || ''
                                    )
                                  )
                                }
                                style={{
                                  minHeight: '36px',
                                  padding: '7px 10px',
                                  borderRadius: '8px',
                                  background: '#fffbeb',
                                  color: '#92400e',
                                  border: '1px solid #fcd34d',
                                  fontSize: '0.77rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '5px',
                                }}
                                title="Gera um código curto fácil de digitar no caixa (ex: COP-01, LOU-01)"
                              >
                                ⚡ Gerar Código Curto
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCadCod(
                                    gerarEan13InternoUnicoParaLoja(
                                      estoque,
                                      supermercadoAtual,
                                      codigoEditando?.codigo || ''
                                    )
                                  )
                                }
                                style={{
                                  minHeight: '36px',
                                  padding: '7px 10px',
                                  borderRadius: '8px',
                                  background: '#ecfdf5',
                                  color: '#065f46',
                                  border: '1px solid #a7f3d0',
                                  fontSize: '0.77rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '5px',
                                }}
                                title="Gera um código de barras EAN-13 próprio da loja para imprimir na aba Etiquetas e bipar com o leitor"
                              >
                                🏷️ Gerar Cód. Barras p/ Etiqueta
                              </button>
                            </div>
                          )}

                          {ehCadastroLivreNoModal && ehLojaNaoAdega && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, marginRight: '2px' }}>
                                Setor rápido:
                              </span>
                              {(ehLojaAgropecuaria
                                ? ATALHOS_PREFIXO_AGROPECUARIA
                                : ATALHOS_PREFIXO_UTILIDADES_LAR
                              ).map((btn) => {
                                const ativo = cadCategoria === btn.cat || cadCod.startsWith(`${btn.pref}-`);
                                return (
                                  <button
                                    key={btn.pref}
                                    type="button"
                                    onClick={() => {
                                      setCadCategoria(btn.cat);
                                      const codAtual = cadCod.trim();
                                      if (!codAtual || /^[A-Za-z]{2,6}-\d+$/.test(codAtual)) {
                                        setCadCod(
                                          gerarCodigoInternoUnicoParaLoja(
                                            estoque,
                                            btn.pref,
                                            codigoEditando?.codigo || ''
                                          )
                                        );
                                      }
                                    }}
                                    style={{
                                      background: ativo ? '#0284c7' : '#f1f5f9',
                                      color: ativo ? '#ffffff' : '#334155',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '4px 8px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {btn.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="grupo-input">
                          <label className="rotulo-campo">Nome Detalhado do Produto</label>
                          <input
                            type="text"
                            id="cad-nome"
                            className="input-modal"
                            placeholder={
                              ehLojaAgropecuaria
                                ? 'Ex: Ração Golden 15kg, Arame Farpado 500m, Adubo NPK...'
                                : ehLojaUtilidadesLar
                                ? 'Ex: Jogo 6 Copos Vidro 300ml, Prato Fundo Porcelana, Colher Inox...'
                                : 'Ex: Achocolatado em Pó Nestlé Nescau 2.0 Lata 370g'
                            }
                            value={cadNome}
                            disabled={isProdutoBloqueadoParaEdicaoMestre}
                            readOnly={isProdutoBloqueadoParaEdicaoMestre}
                            style={{
                              background: isProdutoBloqueadoParaEdicaoMestre ? '#f8fafc' : '#ffffff',
                              color: isProdutoBloqueadoParaEdicaoMestre ? '#334155' : 'inherit',
                              cursor: isProdutoBloqueadoParaEdicaoMestre ? 'not-allowed' : 'text',
                              borderColor: isProdutoBloqueadoParaEdicaoMestre ? '#cbd5e1' : undefined,
                            }}
                            onChange={(e) => setCadNome(e.target.value)}
                            required
                          />
                        </div>

                        <div className="modal-cadastro-linha-2">
                          <div className="grupo-input">
                            <label className="rotulo-campo">Marca</label>
                            <input
                              type="text"
                              id="cad-marca"
                              className="input-modal"
                              placeholder={
                                ehLojaAgropecuaria
                                  ? 'Ex: Premier, Golden, Ourofino, Tramontina, Vonder'
                                  : ehLojaUtilidadesLar
                                  ? 'Ex: Tramontina, Nadir, Plasútil, Marinex'
                                  : 'Ex: Nestlé, Coca-Cola, Piracanjuba'
                              }
                              value={cadMarca}
                              disabled={isProdutoBloqueadoParaEdicaoMestre}
                              readOnly={isProdutoBloqueadoParaEdicaoMestre}
                              style={{
                                background: isProdutoBloqueadoParaEdicaoMestre ? '#f8fafc' : '#ffffff',
                                color: isProdutoBloqueadoParaEdicaoMestre ? '#334155' : 'inherit',
                                cursor: isProdutoBloqueadoParaEdicaoMestre ? 'not-allowed' : 'text',
                                borderColor: isProdutoBloqueadoParaEdicaoMestre ? '#cbd5e1' : undefined,
                              }}
                              onChange={(e) => setCadMarca(e.target.value)}
                            />
                          </div>

                          <div className="grupo-input">
                            <label className="rotulo-campo">Categoria do Produto</label>
                            <div className="linha-input">
                              <input
                                type="text"
                                id="cad-categoria"
                                list="lista-categorias-sugestoes"
                                className="input-modal"
                                placeholder={
                                  ehLojaAgropecuaria
                                    ? 'Ex: Rações, Veterinária, Sementes, Ferramentas...'
                                    : ehLojaUtilidadesLar
                                    ? 'Ex: Louças, Copos, Talheres, Plásticos...'
                                    : 'Ex: Bebidas, Laticínios...'
                                }
                                value={cadCategoria}
                                disabled={isProdutoBloqueadoParaEdicaoMestre}
                                readOnly={isProdutoBloqueadoParaEdicaoMestre}
                                style={{
                                  marginBottom: 0,
                                  minWidth: 0,
                                  flex: 1,
                                  background: isProdutoBloqueadoParaEdicaoMestre ? '#f8fafc' : '#ffffff',
                                  color: isProdutoBloqueadoParaEdicaoMestre ? '#334155' : 'inherit',
                                  cursor: isProdutoBloqueadoParaEdicaoMestre ? 'not-allowed' : 'text',
                                  borderColor: isProdutoBloqueadoParaEdicaoMestre ? '#cbd5e1' : undefined,
                                }}
                                onChange={(e) => setCadCategoria(e.target.value)}
                              />
                              {!isProdutoBloqueadoParaEdicaoMestre && (
                                <select
                                  className="input-modal"
                                  style={{ width: '92px', flexShrink: 0, marginBottom: 0, fontSize: '0.76rem', background: '#f8fafc', padding: '7px 5px' }}
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value) setCadCategoria(e.target.value);
                                  }}
                                  title="Selecionar das categorias sugeridas"
                                >
                                  <option value="">📂 Lista</option>
                                  {listaCategoriasSugeridasLoja.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                            <datalist id="lista-categorias-sugestoes">
                              {agruparCategoriasUnicas([
                                ...listaCategoriasSugeridasLoja,
                                ...catalogoGlobal.map((c) => c.categoria),
                                ...estoque.map((e) => e.categoria),
                              ]).map((cat) => (
                                <option key={cat.chave} value={cat.label} />
                              ))}
                            </datalist>
                          </div>
                        </div>

                        {/* CAMPO OPCIONAL DE MATERIAL / COR / MEDIDA (IDEAL PARA UTILIDADES DO LAR E BAZAR) */}
                        {(perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque') &&
                          (ehLojaNaoAdega || ehCadastroLivreNoModal || Boolean(cadVariacaoDetalhe.trim())) && (
                            <div className="grupo-input">
                              <label className="rotulo-campo">
                                {ehLojaAgropecuaria
                                  ? 'Peso / Embalagem / Medida (opcional)'
                                  : 'Material / Cor / Medida (opcional)'}
                              </label>
                              <input
                                type="text"
                                id="cad-variacao"
                                maxLength={160}
                                className="input-modal"
                                placeholder={
                                  ehLojaAgropecuaria
                                    ? 'Ex: Saco 25kg • Granel / Kg • 1 Litro • Rolo 50m'
                                    : 'Ex: Inox • 300ml • Transparente • Jogo 6 pçs'
                                }
                                value={cadVariacaoDetalhe}
                                onChange={(e) => setCadVariacaoDetalhe(e.target.value)}
                              />
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '5px' }}>
                                {(ehLojaAgropecuaria
                                  ? SUGESTOES_VARIACAO_AGROPECUARIA
                                  : SUGESTOES_VARIACAO_LAR
                                ).map((termo) => {
                                  const marcado = cadVariacaoDetalhe
                                    .toLowerCase()
                                    .split('•')
                                    .map((p) => p.trim())
                                    .includes(termo.toLowerCase());
                                  return (
                                    <button
                                      key={termo}
                                      type="button"
                                      onClick={() =>
                                        setCadVariacaoDetalhe((atual) =>
                                          alternarTermoVariacaoDetalhe(atual, termo)
                                        )
                                      }
                                      style={{
                                        padding: '2px 7px',
                                        borderRadius: '999px',
                                        fontSize: '0.69rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        border: marcado ? '1px solid #0284c7' : '1px solid #cbd5e1',
                                        background: marcado ? '#e0f2fe' : '#f8fafc',
                                        color: marcado ? '#0369a1' : '#475569',
                                      }}
                                    >
                                      {marcado ? `✓ ${termo}` : `+ ${termo}`}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                        {/* CAMPOS DO ESTOQUE DA LOJA (Quantidade, e Lote/Validade recolhidos quando cadastro livre) */}
                        {(perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque') && (
                          ehCadastroLivreNoModal ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                                <div className="grupo-input" style={{ flex: '1 1 140px', marginBottom: 0 }}>
                                  <label className="rotulo-campo">Quantidade em Estoque</label>
                                  <input
                                    type="number"
                                    id="cad-qtd"
                                    className="input-modal"
                                    style={{ marginBottom: 0 }}
                                    placeholder="Qtd"
                                    min="1"
                                    value={cadQtd}
                                    onChange={(e) => setCadQtd(e.target.value)}
                                    required
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setMostrarValidadeLoteOpcional((v) => !v)}
                                  style={{
                                    height: '40px',
                                    padding: '0 12px',
                                    borderRadius: '8px',
                                    border: mostrarValidadeLoteOpcional ? '1px solid #0284c7' : '1px solid #cbd5e1',
                                    background: mostrarValidadeLoteOpcional ? '#f0f9ff' : '#f8fafc',
                                    color: mostrarValidadeLoteOpcional ? '#0369a1' : '#475569',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {mostrarValidadeLoteOpcional
                                    ? '▲ Ocultar Validade / Lote'
                                    : '📅 Tem Validade / Lote? (opcional)'}
                                </button>
                              </div>

                              {mostrarValidadeLoteOpcional && (
                                <div className="modal-cadastro-linha-2">
                                  <div className="grupo-input">
                                    <label className="rotulo-campo">Lote (opcional)</label>
                                    <div className="linha-input">
                                      <input
                                        type="text"
                                        id="cad-lote"
                                        className="input-modal"
                                        placeholder="Ex: LOTE-01"
                                        value={cadLote}
                                        onChange={(e) => setCadLote(e.target.value)}
                                      />
                                      <button type="button" className="btn-cam-pequeno" onClick={abrirLeitorLote} title="Fotografar Carimbo de Lote e Validade com IA">
                                        📷
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grupo-input">
                                    <label className="rotulo-campo">Data de Validade (opcional)</label>
                                    <input
                                      type="date"
                                      id="cad-val"
                                      className="input-modal"
                                      value={cadVal}
                                      onChange={(e) => setCadVal(e.target.value)}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="modal-cadastro-linha-3">
                              <div className="grupo-input">
                                <label className="rotulo-campo">Quantidade em Estoque</label>
                                <input
                                  type="number"
                                  id="cad-qtd"
                                  className="input-modal"
                                  placeholder="Qtd"
                                  min="1"
                                  value={cadQtd}
                                  onChange={(e) => setCadQtd(e.target.value)}
                                  required
                                />
                              </div>

                              <div className="grupo-input">
                                <label className="rotulo-campo">Lote do Produto</label>
                                <div className="linha-input">
                                  <input
                                    type="text"
                                    id="cad-lote"
                                    className="input-modal"
                                    placeholder="Ex: LOTE-104526 (opcional)"
                                    value={cadLote}
                                    onChange={(e) => setCadLote(e.target.value)}
                                  />
                                  <button type="button" className="btn-cam-pequeno" onClick={abrirLeitorLote} title="Fotografar Carimbo de Lote e Validade com IA">
                                    📷
                                  </button>
                                </div>
                              </div>

                              <div className="grupo-input">
                                <label className="rotulo-campo">Data de Validade</label>
                                <input
                                  type="date"
                                  id="cad-val"
                                  className="input-modal"
                                  value={cadVal}
                                  onChange={(e) => setCadVal(e.target.value)}
                                />
                              </div>
                            </div>
                          )
                        )}
                      </>
                    );
                  })()
                )}
              </div>

              {/* COLUNA DIREITA: PRECIFICAÇÃO E FOTO DO PRODUTO */}
              <div className="modal-cadastro-col">
                {(tipoProdutoCadastro === 'interno' || perfilAtivo !== 'dona_app' || modoCadastroItem === 'estoque') && (
                  renderBlocoPrecoMargem()
                )}

                <div className="grupo-input">
                  <label className="rotulo-campo">Foto do Produto (Packshot Fundo Branco)</label>
                  {podeEditarFotoProduto && (
                    <input
                      type="file"
                      id="cad-foto"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      style={{ width: '100%', fontSize: '0.82rem' }}
                      onChange={carregarFoto}
                    />
                  )}
                  <div
                    className="preview-foto modal-cadastro-preview-foto"
                    id="preview-foto"
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '8px',
                      position: 'relative',
                    }}
                  >
                    {fotoTemp ? (
                      <>
                        <img
                          src={fotoTemp}
                          alt="Preview Produto Fundo Branco"
                          referrerPolicy="no-referrer"
                        />
                        {podeEditarFotoProduto && (
                          <div
                            style={{
                              marginTop: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              width: '100%',
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              fontSize: '0.73rem',
                              color: '#166534',
                            }}
                          >
                            <span>
                              ⚡ <b>Otimizada:</b> ~{calcularTamanhoImagemKB(fotoTemp)} KB
                            </span>
                            <button
                              type="button"
                              onClick={() => setFotoTemp('')}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#dc2626',
                                cursor: 'pointer',
                                fontWeight: 700,
                                fontSize: '0.73rem',
                                padding: '2px 6px',
                              }}
                              title="Remover foto"
                            >
                              ✕ Remover
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '8px', color: '#94a3b8' }}>
                        <div style={{ fontSize: '0.8rem', marginBottom: '3px' }}>Sem foto vinculada</div>
                        {podeEditarFotoProduto && (
                          <div style={{ fontSize: '0.71rem', color: '#64748b' }}>
                            💡 Envie fotos em qualquer resolução: o sistema comprime automaticamente antes de salvar.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-cadastro-footer">
            {msgCad ? (
              <div className="msg" id="msg-cad" style={{ margin: 0 }}>
                {msgCad}
              </div>
            ) : (
              <div className="msg" id="msg-cad" style={{ display: 'none' }} />
            )}

            <div className="modal-cadastro-footer-linha">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: '#334155',
                  background: '#ffffff',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={continuarCadastrandoAposSalvar}
                  onChange={(e) => setContinuarCadastrandoAposSalvar(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#0284c7', cursor: 'pointer', flexShrink: 0 }}
                />
                <span>
                  Continuar nesta tela após salvar
                  <span className="modal-cadastro-so-mobile"> (para cadastrar mais produtos)</span>
                </span>
              </label>

              <div className="modal-cadastro-footer-acoes">
                {codigoEditando && (
                  <button
                    type="button"
                    className="btn modal-cadastro-btn-excluir"
                    onClick={() => {
                      excluirProduto(codigoEditando.codigo, codigoEditando.validade, codigoEditando.lote);
                    }}
                  >
                    🗑️ Excluir<span className="modal-cadastro-so-mobile"> Produto do Estoque</span>
                  </button>
                )}
                <div className="modal-cadastro-footer-primarios">
                  <button type="button" className="btn btn-salvar" onClick={salvarProduto}>
                    💾 Salvar Produto
                  </button>
                  <button type="button" className="btn btn-cancelar" onClick={() => fecharAbaDefinitivo('cadastro')}>
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* STOCK REDUCTION MODAL */}
      <div className="modal" id="modalVenda" style={{ display: modalVendaVisivel ? 'flex' : 'none' }}>
        <div className="modal-conteudo">
          <div
            className="cab-modal"
            id="titulo-modal-baixa"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span>🛒 Baixa de Estoque / Venda</span>
            <button
              type="button"
              title="Fechar (Esc)"
              onClick={() => setModalVendaVisivel(false)}
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                width: '30px',
                height: '30px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '0.95rem',
                fontWeight: 800,
              }}
            >
              ✕
            </button>
          </div>
          {prodAtual && (
            <div className="corpo-modal" id="corpo-venda">
              <div style={{ textAlign: 'center' }}>
                <div className="preview-foto" style={{ height: '120px', margin: '0 auto 8px auto', maxWidth: '160px' }}>
                  {(() => {
                    const fotoModal = obterFotoProduto(prodAtual.codigo, prodAtual.foto);
                    return fotoModal ? (
                      <img src={fotoModal} alt={prodAtual.nome} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
                    ) : (
                      'Sem imagem'
                    );
                  })()}
                </div>
                <h3 style={{ marginBottom: '2px', fontSize: '1rem' }}>{prodAtual.nome}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--texto-secundario)' }}>
                  {prodAtual.tipoCadastro === 'interno' ? (
                    <span style={{ color: '#d97706', fontWeight: 700 }}>
                      🍢 Produto Interno / Adega • Cód: {prodAtual.codigo}
                    </span>
                  ) : (
                    <>Cód: {prodAtual.codigo} | Lote: {prodAtual.lote || 'N/D'} | Val: {formatarData(prodAtual.validade) || 'N/D'}</>
                  )}
                </p>
                <p style={{ fontSize: '0.85rem', margin: '4px 0' }}>
                  Venda: <b>R$ {Number(prodAtual.preco_venda || 0).toFixed(2)}</b> | Estoque:{' '}
                  <b
                    style={{
                      color:
                        !ehProdutoEstoqueIlimitado(prodAtual) && (Number(prodAtual.quantidade) || 0) <= 0
                          ? '#dc2626'
                          : undefined,
                    }}
                  >
                    {ehProdutoEstoqueIlimitado(prodAtual)
                      ? '♾️ Ilimitado (Contínuo)'
                      : (Number(prodAtual.quantidade) || 0) <= 0
                      ? '0 un (Zerado)'
                      : `${prodAtual.quantidade} un`}
                  </b>
                </p>
                {isProdAtualVencido && !ehProdutoEstoqueIlimitado(prodAtual) && (
                  <div
                    style={{
                      background: '#fee2e2',
                      color: '#991b1b',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '4px 8px',
                      borderRadius: '6px',
                      marginTop: '4px',
                    }}
                  >
                    ⚠️ Atenção: Este lote específico está vencido ({prodAtual.validade}). Para descartar como perda, acesse a Central de Notificações.
                  </div>
                )}
              </div>

              {/* Se houver outros lotes em estoque deste mesmo produto, permitir selecionar o lote */}
              {(() => {
                const outrosLotes = estoque.filter((p) => p.codigo === prodAtual.codigo && p.quantidade > 0);
                if (outrosLotes.length > 1) {
                  return (
                    <div className="grupo-input" style={{ marginTop: '8px' }}>
                      <label className="rotulo-campo">Selecionar Lote / Validade:</label>
                      <select
                        className="input-modal"
                        value={`${prodAtual.validade}_${prodAtual.lote}`}
                        onChange={(e) => {
                          const idxSep = e.target.value.indexOf('_');
                          const val = idxSep >= 0 ? e.target.value.slice(0, idxSep) : e.target.value;
                          const lot = idxSep >= 0 ? e.target.value.slice(idxSep + 1) : '';
                          const itemEscolhido = estoque.find(
                            (it) => it.codigo === prodAtual.codigo && it.validade === val && it.lote === (lot || '')
                          );
                          if (itemEscolhido) {
                            setProdAtual(itemEscolhido);
                            setQtdBaixa(1);
                          }
                        }}
                      >
                        {outrosLotes.map((l, lIdx) => (
                          <option key={`${l.validade}_${l.lote}_${lIdx}`} value={`${l.validade}_${l.lote}`}>
                            Val: {formatarData(l.validade) || 'N/D'} | Lote: {l.lote || 'N/D'} ({l.quantidade} un disp.)
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }
                return null;
              })()}

              <div className="grupo-input" style={{ marginTop: '10px' }}>
                <label className="rotulo-campo">Forma de Pagamento</label>
                <select
                  className="input-modal"
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value as any)}
                >
                  <option value="pix">📱 PIX</option>
                  <option value="cartao_credito">💳 Cartão de Crédito</option>
                  <option value="cartao_debito">💳 Cartão de Débito</option>
                  <option value="dinheiro">💵 Dinheiro (Espécie)</option>
                  <option value="fiado">📝 Compra em Fiado (Caderneta de Cliente)</option>
                </select>
              </div>

              {formaPagamento === 'fiado' && (
                <div className="grupo-input" style={{ marginTop: '10px', background: '#fef2f2', padding: '12px', borderRadius: '8px', border: '1px solid #fca5a5' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="rotulo-campo" style={{ color: '#991b1b', margin: 0, fontWeight: 700 }}>
                      👤 Selecione o Cliente Cadastrado:
                    </label>
                    <button
                      type="button"
                      onClick={() => setModalDevedoresVisivel(true)}
                      style={{
                        background: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      ➕ Novo Cliente
                    </button>
                  </div>
                  <select
                    className="input-modal"
                    value={clienteFiadoSelecionadoId}
                    onChange={(e) => setClienteFiadoSelecionadoId(e.target.value)}
                    style={{ marginBottom: '4px' }}
                  >
                    <option value="">-- Selecione o Cliente Devedor --</option>
                    {clientesDevedores.map((c, cIdx) => (
                      <option key={`cli_dev_${c.id || cIdx}_${cIdx}`} value={c.id}>
                        {c.nome} {c.cpfOuCnpj ? `(${c.cpfOuCnpj})` : ''} - Saldo Dev: R$ {Number(c.saldoDevedorTotal || 0).toFixed(2)}
                      </option>
                    ))}
                  </select>
                  {clientesDevedores.length === 0 && (
                    <div style={{ fontSize: '0.78rem', color: '#b91c1c', marginTop: '4px' }}>
                      ⚠️ Nenhum cliente cadastrado ainda! Clique no botão <b>"+ Novo Cliente"</b> acima para cadastrar.
                    </div>
                  )}
                  {clienteFiadoSelecionadoId && (() => {
                    const cli = clientesDevedores.find((c) => c.id === clienteFiadoSelecionadoId);
                    if (!cli) return null;
                    return (
                      <div style={{ fontSize: '0.78rem', color: '#7f1d1d', marginTop: '6px', background: '#fff', padding: '6px 10px', borderRadius: '6px' }}>
                        <div><b>Telefone:</b> {cli.telefone || 'N/D'}</div>
                        <div><b>Saldo Devedor Atual:</b> R$ {Number(cli.saldoDevedorTotal || 0).toFixed(2)}</div>
                        <div><b>Limite de Fiado:</b> {cli.limiteFiado ? `R$ ${Number(cli.limiteFiado || 0).toFixed(2)}` : 'Sem limite'}</div>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="grupo-input" style={{ marginTop: '10px' }}>
                <label className="rotulo-campo">Quantidade para baixa / venda</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const atual = typeof qtdBaixa === 'number' ? qtdBaixa : parseInt(qtdBaixa, 10) || 1;
                      setQtdBaixa(Math.max(1, atual - 1));
                    }}
                    style={{
                      width: '44px',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontSize: '1.2rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                    aria-label="Diminuir quantidade"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    id="qtd-baixa"
                    className="input-modal"
                    style={{ textAlign: 'center', fontWeight: 700, fontSize: '1rem', margin: 0 }}
                    min="0.001"
                    step="any"
                    max={
                      ehProdutoEstoqueIlimitado(prodAtual) || permitirVendaSemEstoque
                        ? undefined
                        : prodAtual.quantidade
                    }
                    value={qtdBaixa === '' ? '' : qtdBaixa}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setQtdBaixa('');
                        return;
                      }
                      const num = parseFloat(val.replace(',', '.'));
                      setQtdBaixa(isNaN(num) ? '' : num);
                    }}
                    onBlur={() => {
                      if (qtdBaixa === '' || Number(qtdBaixa) <= 0) {
                        setQtdBaixa(1);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const atual = typeof qtdBaixa === 'number' ? qtdBaixa : parseFloat(String(qtdBaixa).replace(',', '.')) || 1;
                      const ilimitado = ehProdutoEstoqueIlimitado(prodAtual);
                      const maxQtd =
                        ilimitado || permitirVendaSemEstoque
                          ? 9999
                          : Math.max(1, Number(prodAtual.quantidade) || 1);
                      setQtdBaixa(Math.min(maxQtd, atual + 1));
                    }}
                    style={{
                      width: '44px',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontSize: '1.2rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                    aria-label="Aumentar quantidade"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="total-texto">
                Total: R${' '}
                <span id="total-v">
                  {(
                    Number(prodAtual.preco_venda || 0) *
                    (typeof qtdBaixa === 'number' ? qtdBaixa : parseInt(qtdBaixa, 10) || 0)
                  )
                    .toFixed(2)
                    .replace('.', ',')}
                </span>
              </div>

              {(!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') && (
                <div
                  style={{
                    background: '#fee2e2',
                    border: '1px solid #f87171',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    margin: '10px 0',
                    textAlign: 'center',
                    color: '#991b1b',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  <div>🔴 Caixa Fechado! Abra o turno de caixa para concluir vendas.</div>
                  <button
                    type="button"
                    className="btn btn-salvar"
                    style={{
                      background: '#dc2626',
                      marginTop: '6px',
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                    }}
                    onClick={() => {
                      setModalVendaVisivel(false);
                      setModalCaixaVisivel(true);
                    }}
                  >
                    💵 Abrir Turno de Caixa Agora →
                  </button>
                </div>
              )}

              <div className="grupo-botoes" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                  <button
                    type="button"
                    className="btn"
                    style={{
                      flex: 1,
                      background: '#0284c7',
                      color: '#ffffff',
                      fontWeight: 700,
                      padding: '10px',
                      borderRadius: '8px',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                    }}
                    onClick={() => {
                      const qtd = typeof qtdBaixa === 'number' ? qtdBaixa : parseFloat(String(qtdBaixa).replace(',', '.')) || 1;
                      adicionarAoCarrinho(prodAtual, qtd);
                      setModalVendaVisivel(false);
                      setModalCarrinhoVisivel(true);
                    }}
                  >
                    <span>🛒</span>
                    <span>Colocar no Carrinho</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-salvar"
                    style={{
                      flex: 1,
                      background: (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') ? '#94a3b8' : 'var(--sucesso)',
                      cursor: (!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto') ? 'not-allowed' : 'pointer',
                    }}
                    disabled={!sessaoCaixaAtiva || sessaoCaixaAtiva.status !== 'aberto'}
                    onClick={confirmarBaixa}
                  >
                    Vender
                  </button>
                </div>
              </div>
              <div className="msg" id="msg-venda">
                {msgVenda}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CENTRO DE NOTIFICAÇÕES & REPOSIÇÃO DE ESTOQUE MODAL */}
      <CentroNotificacoesModal
        visivel={modalNotificacoesVisivel}
        onFechar={() => fecharAbaDefinitivo('notificacoes')}
        estoque={estoque}
        catalogoGlobal={catalogoGlobal}
        supermercado={listaSupermercados.find((s) => s.id === supermercadoAtual) || null}
        nomeSupermercado={nomeSupermercadoAtivo}
        limiarEstoqueMinimo={limiarEstoqueMinimo}
        onAlterarLimiarEstoque={alterarLimiarEstoque}
        onAbrirReposicao={abrirReposicaoProduto}
        onAbrirVenda={(cod, val, lot) => {
          setModalNotificacoesVisivel(false);
          abrirVenda(cod, val, lot);
        }}
        onDarBaixaPerda={handleDarBaixaPerda}
        onAbrirAlertasWhatsApp={() => {
          setModalNotificacoesVisivel(false);
          if (verificarPermissaoOuAvisar('alertas_whatsapp', 'alertas_whatsapp', 'Alertas WhatsApp / E-mail')) {
            setModalAlertasWhatsAppVisivel(true);
          }
        }}
        despesas={despesasLoja}
        onDarBaixaDespesa={handleDarBaixaRapidaDespesa}
        onAbrirDespesasModal={(filtro) => {
          setModalNotificacoesVisivel(false);
          if (!verificarPermissaoOuAvisar('gestao_caixa', 'gestao_caixa', 'Despesas & Boletos')) return;
          setFiltroInicialDespesas(filtro || 'todos');
          setModalDespesasVisivel(true);
        }}
        abaInicial={abaNotificacoesInicial}
      />

      {/* MODAL DE DESPESAS & BOLETOS DA LOJA */}
      <DespesasBoletosModal
        visivel={modalDespesasVisivel}
        onFechar={() => fecharAbaDefinitivo('despesas')}
        despesas={despesasLoja}
        lojaId={supermercadoAtual}
        nomeLoja={nomeSupermercadoAtivo}
        operadorNome={nomeOperadorSessao}
        podeExcluir={
          perfilAtivo === 'dona_app' ||
          perfilAtivo === 'admin_loja' ||
          listaOperadores.find((op) => op.id === operadorAtivoId)?.cargo === 'Administrador' ||
          listaOperadores.find((op) => op.id === operadorAtivoId)?.cargo === 'Supervisor'
        }
        onSalvarDespesas={handleSalvarDespesasLoja}
        onExcluirDespesa={handleExcluirDespesaLoja}
        filtroInicial={filtroInicialDespesas}
        codigoBipadoExterno={ultimoBipDespesas}
      />

      {/* POPUP DE ALERTA DE ACESSO RESTRITO / PERMISSÃO NEGADA */}
      <div className="modal" style={{ display: avisoRestrito ? 'flex' : 'none', zIndex: 100950 }}>
        <div className="modal-conteudo" style={{ maxWidth: '420px', borderTop: '6px solid #ef4444' }}>
          <div className="cab-modal" style={{ background: '#fef2f2', color: '#991b1b', borderBottom: '1px solid #fee2e2' }}>
            🔒 Acesso Bloqueado / Restrição de Perfil
          </div>
          <div className="corpo-modal" style={{ textAlign: 'center', padding: '20px 16px' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>🛑</div>
            <p style={{ fontSize: '0.92rem', color: '#334155', lineHeight: 1.5, marginBottom: '20px' }}>
              {avisoRestrito}
            </p>
            <button
              className="btn"
              style={{ background: 'var(--primario)', color: '#fff', width: '100%', padding: '10px', fontSize: '0.9rem', fontWeight: 600 }}
              onClick={() => setAvisoRestrito(null)}
            >
              Entendido
            </button>
          </div>
        </div>
      </div>

      {/* POPUP DE SESSÃO ENCERRADA POR LOGIN EM OUTRO DISPOSITIVO */}
      <div className="modal" style={{ display: avisoDesconectadoMultiAparelho ? 'flex' : 'none', zIndex: 999999 }}>
        <div className="modal-conteudo" style={{ maxWidth: '440px', borderTop: '6px solid #f59e0b', borderRadius: '16px' }}>
          <div className="cab-modal" style={{ background: '#fffbeb', color: '#92400e', borderBottom: '1px solid #fef3c7' }}>
            📱 Desconectado por Login em Outro Aparelho
          </div>
          <div className="corpo-modal" style={{ textAlign: 'center', padding: '24px 20px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📲</div>
            <h3 style={{ fontSize: '1.15rem', color: '#0f172a', margin: '0 0 10px 0', fontWeight: 800 }}>
              Sessão Conectada em Outro Aparelho
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, marginBottom: '22px' }}>
              {avisoDesconectadoMultiAparelho}
            </p>
            <button
              className="btn"
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#fff',
                width: '100%',
                padding: '12px',
                fontSize: '0.95rem',
                fontWeight: 700,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
              }}
              onClick={() => {
                setAvisoDesconectadoMultiAparelho(null);
                setTelaLoginVisivel(true);
              }}
            >
              Fazer Login Novamente
            </button>
          </div>
        </div>
      </div>

      {/* MODAL DE CARRINHO DE COMPRAS / BAIXA MÚLTIPLA */}
      <CarrinhoVendaModal
        visivel={modalCarrinhoVisivel}
        onFechar={() => setModalCarrinhoVisivel(false)}
        carrinho={carrinho}
        estoqueDisponivel={estoque}
        onAlterarQuantidade={alterarQuantidadeCarrinho}
        onRemoverItem={removerItemCarrinho}
        onLimparCarrinho={limparCarrinho}
        onGerarOrcamento={
          usaOrcamento
            ? () => {
                setModalCarrinhoVisivel(false);
                abrirTelaPeloMenu('comandas', () => setModalComandasVisivel(true));
              }
            : undefined
        }
        onAdicionarOutroProduto={() => setModalCarrinhoVisivel(false)}
        onFinalizarVenda={finalizarVendaCarrinho}
        onAdicionarItemRapido={(item, qtd = 1) => adicionarAoCarrinho(item, qtd)}
        onAdicionarItemAvulso={adicionarItemAvulsoCarrinho}
        clientesDevedores={clientesDevedores}
        onAbrirCadastroCliente={() => {
          setModalCarrinhoVisivel(false);
          setModalDevedoresVisivel(true);
        }}
        sessaoCaixaAberta={!!(sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto')}
        onAbrirCaixaModal={() => {
          setModalCarrinhoVisivel(false);
          setModalCaixaVisivel(true);
        }}
        obterFotoProduto={obterFotoProduto}
        onAbrirLeitorCameraContinuo={abrirLeitorCarrinho}
        ultimoItemBipadoToast={ultimoItemBipadoToast}
        chavePix={chavePixEfetiva}
        nomeLoja={nomeSupermercadoAtivo}
        cidadeLoja={lojaAtualObj?.cidade || ''}
        podeDarDesconto={temPermissaoOperador('dar_desconto', 'caixa')}
        permitirVendaSemEstoque={permitirVendaSemEstoque}
        lojaId={supermercadoAtual}
        displayPixConfig={configDisplayPix}
        displayUsbConectado={displayUsbConectado}
        onAbrirConfigDisplayPix={() => {
          setModalCarrinhoVisivel(false);
          setModalConfigDisplayPixVisivel(true);
        }}
        configMaquininha={configMaquininha}
        onAbrirConfigMaquininha={() => {
          setModalCarrinhoVisivel(false);
          setModalConfigMaquininhaVisivel(true);
        }}
        configPixOnline={configPixOnline}
        onAbrirConfigPixOnline={() => {
          setModalCarrinhoVisivel(false);
          setModalConfigPixOnlineVisivel(true);
        }}
      />

      {/* CENTRAL ÚNICA DE RELATÓRIOS & DESEMPENHO (VENDAS, LUCRO REAL, ESTOQUE & DELIVERY) */}
      <CentralRelatoriosModal
        visivel={modalCentralRelatoriosVisivel}
        onFechar={() => fecharAbaDefinitivo('relatorios')}
        vendas={vendas}
        estoque={estoque}
        operadores={listaOperadores}
        nomeLoja={nomeSupermercadoAtivo}
        pedidosDelivery={pedidosDelivery}
        catalogoGlobal={catalogoGlobal}
        onEstornarVenda={handleEstornarVenda}
        onVerCupom={(venda) => setVendaCupomVer(venda)}
        abaInicial={abaRelatorioInicial}
        erroSync={erroSyncRelatorios}
        onRefazerLogin={handleLogout}
        deliveryHabilitado={deliveryHabilitadoNaLoja}
      />

      {/* MÓDULO DE GESTÃO DE DELIVERY (ESTILO ZÉ DELIVERY - PAINEL LOJISTA) */}
      <PromocoesComboModal
        visivel={modalPromocoesDeliveryVisivel}
        onFechar={() => setModalPromocoesDeliveryVisivel(false)}
        configDelivery={configDelivery}
        estoque={estoque}
        segmentoLoja={obterSegmentoLoja(lojaAtualObj)}
        onSalvarConfigDelivery={handleSalvarConfigDelivery}
      />

      <GestaoDeliveryModal
        visivel={modalGestaoDeliveryVisivel}
        onFechar={() => fecharAbaDefinitivo('delivery')}
        pedidos={pedidosDelivery}
        configDelivery={configDelivery}
        onSalvarConfig={handleSalvarConfigDelivery}
        onAtualizarStatusPedido={handleAtualizarStatusPedidoDelivery}
        onAtualizarPedido={handleAtualizarPedidoLocal}
        onRemoverItemPedido={handleRemoverItemPedidoDelivery}
        onConfirmarEntregaPin={handleConfirmarEntregaPin}
        onAbrirPromocoes={() => setModalPromocoesDeliveryVisivel(true)}
        onAbrirCardapioCliente={() => {
          setModalGestaoDeliveryVisivel(false);
          setModalCardapioClienteVisivel(true);
        }}
        onAbrirNfcePedido={(pedido) => {
          const vendaReal = vendas.find(
            (v) =>
              v.pedidoDeliveryId === pedido.id ||
              v.id === `ven_${pedido.id}` ||
              v.id === `ven_del_${pedido.lojaId || supermercadoAtual}_${pedido.numeroPedido}` ||
              v.id === `ven_del_${pedido.numeroPedido}`
          );
          if (vendaReal) {
            setVendaCupomVer(vendaReal);
            return;
          }
          alert(
            `Aceite o Pedido #${pedido.numeroPedido} primeiro para gerar a venda e emitir a NFC-e com baixa de estoque.`
          );
        }}
        estoque={estoque}
        lojaAtual={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
      />

      {/* CARDÁPIO ONLINE DO CLIENTE (MESMO PADRÃO DO PDV) */}
      <CardapioClienteDeliveryModal
        visivel={modalCardapioClienteVisivel}
        onFechar={() => {
          setModalCardapioClienteVisivel(false);
          if (abasComRetornoMenuRef.current.delete('cardapio_cliente')) {
            setMenuAtivo(true);
          }
        }}
        estoque={estoque}
        loja={
          listaSupermercados.find(
            (l) => l.id === supermercadoAtual || (l.slug && l.slug === supermercadoAtual)
          ) || listaSupermercados[0] || null
        }
        configDelivery={configDelivery}
        onCriarPedido={handleCriarPedidoCliente}
        onAtualizarPedidoCliente={handleAtualizarPedidoLocal}
        pedidosExistentes={pedidosDelivery}
        obterFotoProduto={obterFotoProduto}
        obterNomeProduto={obterNomeProduto}
        carregando={carregandoEstoqueInicial}
        onTrocarParaFuncionario={() => {
          setModalCardapioClienteVisivel(false);
          setTelaLoginVisivel(true);
        }}
      />

      {/* MODAIS DE RELATÓRIO DE VENDAS E GRÁFICOS */}
      <RelatorioVendasModal
        visivel={modalRelatorioVendasVisivel}
        onFechar={() => fecharAbaDefinitivo('historico_vendas')}
        vendas={vendas}
        onEstornarVenda={handleEstornarVenda}
        operadores={listaOperadores}
        nomeLoja={nomeSupermercadoAtivo}
        onVerCupom={(venda) => setVendaCupomVer(venda)}
        catalogoGlobal={catalogoGlobal}
        estoque={estoque}
        erroSync={erroSyncRelatorios}
        onRefazerLogin={handleLogout}
      />

      {/* MODAL DE PESQUISAR PRODUTO DIRETO NA API OFICIAL SI5 GLOBAL */}
      <ModalPesquisaCatalogo
        visivel={modalPesquisaCatalogoVisivel}
        onFechar={() => fecharAbaDefinitivo('catalogo')}
        termoInicial={cadNome || ''}
        onSelecionarProduto={handleSelecionarProdutoPesquisa}
      />

      <GraficosVendasModal
        visivel={modalGraficosVendasVisivel}
        onFechar={() => fecharAbaDefinitivo('graficos')}
        vendas={vendas}
        estoque={estoque}
        nomeLoja={nomeSupermercadoAtivo}
        catalogoGlobal={catalogoGlobal}
        erroSync={erroSyncRelatorios}
        onRefazerLogin={handleLogout}
      />

      {/* MODAL DE CUPOM DE VENDA / IMPRESSÃO */}
      <CupomVendaModal
        visivel={!!vendaCupomVer}
        onFechar={() => setVendaCupomVer(null)}
        venda={vendaCupomVer}
        loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
        onEmitirNfce={handleEmitirNfceParaVenda}
        onConsultarNfce={handleConsultarNfceParaVenda}
        onCancelarNfce={handleCancelarNfceParaVenda}
        chavePix={chavePixEfetiva}
        telefoneCliente={(() => {
          if (!vendaCupomVer) return undefined;
          if (vendaCupomVer.pedidoDeliveryId) {
            const ped = pedidosDelivery.find((p) => p.id === vendaCupomVer.pedidoDeliveryId);
            if (ped?.cliente?.telefone) return ped.cliente.telefone;
          }
          if (vendaCupomVer.clienteFiadoId) {
            const cli = clientesDevedores.find((c) => c.id === vendaCupomVer.clienteFiadoId);
            if (cli?.telefone) return cli.telefone;
          }
          return undefined;
        })()}
        nomeCliente={(() => {
          if (!vendaCupomVer) return undefined;
          if (vendaCupomVer.clienteFiadoNome) return vendaCupomVer.clienteFiadoNome;
          if (vendaCupomVer.pedidoDeliveryId) {
            const ped = pedidosDelivery.find((p) => p.id === vendaCupomVer.pedidoDeliveryId);
            if (ped?.cliente?.nome) return ped.cliente.nome;
          }
          return undefined;
        })()}
      />

      {/* MODAL DE CONFIGURAÇÃO FISCAL (NFC-E / FOCUS NFE) */}
      <ConfiguracaoFiscalModal
        visivel={modalConfigFiscalVisivel}
        onFechar={() => fecharAbaDefinitivo('fiscal')}
        loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
        onSalvarConfigFiscal={handleSalvarConfigFiscal}
      />

      {/* MODAL DE CHAVE PIX DA LOJA (INDEPENDENTE DE DELIVERY) */}
      {modalConfigPixVisivel && (
        <div
          className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !salvandoConfigPix && setModalConfigPixVisivel(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-emerald-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <QrCode size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Chave PIX da Loja</h3>
                  <p className="text-[11px] text-slate-600">Usada para gerar o QR Code no Cupom e no Delivery</p>
                </div>
              </div>
              <button
                type="button"
                disabled={salvandoConfigPix}
                onClick={() => setModalConfigPixVisivel(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Chave PIX (CPF, CNPJ, E-mail, Celular ou Aleatória):
                </label>
                <input
                  type="text"
                  value={chavePixInput}
                  onChange={(e) => setChavePixInput(e.target.value)}
                  placeholder="Ex: 00.000.000/0001-00 ou pix@minhaloja.com.br"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoFocus
                />
                <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                  Não depende do Delivery estar ativado. Ao salvar aqui, a chave passa a gerar o QR Code PIX no
                  Cupom de Venda e também é sincronizada com o Delivery.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModalConfigPixVisivel(false);
                    setModalConfigDisplayPixVisivel(true);
                  }}
                  className="mt-2.5 w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Monitor size={14} />
                  <span>Configurar Display PIX no Balcão (ESP32 CYD)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalConfigPixVisivel(false);
                    setModalConfigPixOnlineVisivel(true);
                  }}
                  className="mt-2 w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap size={14} />
                  <span>Configurar PIX Automático (Banco + Webhook desta Loja)</span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={salvandoConfigPix}
                  onClick={() => setModalConfigPixVisivel(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={salvandoConfigPix}
                  onClick={salvarChavePixLoja}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                >
                  {salvandoConfigPix ? 'Salvando...' : 'Salvar Chave PIX'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELA DE DEFINIÇÕES DA LOJA EM TELA CHEIA (ESTOQUE ZERADO E BOTÕES DO PDV) */}
      {modalConfigEstoqueVisivel && (() => {
        const totalBotoesTela = BOTOES_CONFIGURAVEIS_PDV.length + 1;
        const qtdBotoesVisiveis = totalBotoesTela - botoesOcultosPdvInput.length;
        const iconePorBotao: Record<BotaoTopoPdvId, React.ReactNode> = {
          com_codigo: <ScanBarcode size={15} className="text-emerald-700 shrink-0" />,
          balcao: <Plus size={15} className="text-sky-600 shrink-0" />,
          notificacoes: <Bell size={15} className="text-amber-600 shrink-0" />,
          carrinho: <ShoppingCart size={15} className="text-teal-700 shrink-0" />,
          delivery: <Bike size={15} className="text-orange-600 shrink-0" />,
          painel_lateral: <PanelRightOpen size={15} className="text-indigo-700 shrink-0" />,
          camera: <Camera size={15} className="text-emerald-600 shrink-0" />,
          filtros_tipo: <Layers size={15} className="text-slate-700 shrink-0" />,
          trocar_sair: <LogOut size={15} className="text-rose-600 shrink-0" />,
        };

        return (
          <div className="fixed inset-0 z-[10000] bg-slate-50 flex flex-col">
            {/* Cabeçalho fixo com ações */}
            <div className="shrink-0 bg-white border-b border-slate-200 px-4 md:px-6 py-2.5">
              <div className="max-w-[1440px] mx-auto w-full flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Settings size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-black text-slate-900 leading-tight">Definições</h2>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-800 border border-orange-200 truncate max-w-[240px]">
                        Loja: {nomeSupermercadoAtivo}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 hidden sm:block">
                      Controle estoque zerado no balcão e escolha quais botões aparecem na tela principal do PDV.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap ml-auto">
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {qtdBotoesVisiveis}/{totalBotoesTela} visíveis
                  </span>
                  {botoesOcultosPdvInput.length > 0 && (
                    <button
                      type="button"
                      disabled={salvandoConfigEstoque}
                      onClick={() => setBotoesOcultosPdvInput([])}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Mostrar todos
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={salvandoConfigEstoque}
                    onClick={() => setModalConfigEstoqueVisivel(false)}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={salvandoConfigEstoque}
                    onClick={salvarConfigEstoqueLoja}
                    className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    {salvandoConfigEstoque ? 'Salvando...' : 'Salvar Definições'}
                  </button>
                  <button
                    type="button"
                    disabled={salvandoConfigEstoque}
                    onClick={() => setModalConfigEstoqueVisivel(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                    aria-label="Fechar"
                    title="Fechar Definições"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            {/* Conteúdo principal organizado para visualização completa sem rolagem no desktop */}
            <div className="flex-1 overflow-y-auto px-4 md:px-6 py-3.5">
              <div className="max-w-[1440px] mx-auto w-full flex flex-col gap-3.5">
                {/* Faixa 1: Estoque & Vendas */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-7 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-white shadow-2xs">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 border border-orange-200 flex items-center justify-center shrink-0 mt-0.5">
                        <Package size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">
                          Permitir venda e baixa com estoque zerado
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {permitirVendaSemEstoqueInput
                            ? 'Ativado: PDV, carrinho, comandas e baixa manual aceitam saldo 0 un.'
                            : 'Desativado: vendas e baixas no PDV exigem saldo disponível em estoque.'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={permitirVendaSemEstoqueInput}
                      disabled={salvandoConfigEstoque}
                      onClick={() => setPermitirVendaSemEstoqueInput((prev) => !prev)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none ${
                        permitirVendaSemEstoqueInput ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                          permitirVendaSemEstoqueInput ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="lg:col-span-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-950 leading-snug flex items-center">
                    <div>
                      <b>Regra do Cardápio do Cliente (Delivery):</b> mesmo com venda zerada ativada no balcão/PDV, produtos com <b>0 un</b> continuam <b>sumindo automaticamente</b> no Delivery (exceto balcão ilimitado).
                    </div>
                  </div>
                </div>

                {/* Faixa 1.5: Acréscimo Automático por Horário (Atendimento 24h / Madrugada — exclusivo Adega/Mercado) */}
                {!ehLojaNaoAdega && (() => {
                  const ativoAgoraPreview =
                    acrescimoHorarioInput.ativo &&
                    estaDentroDoHorarioAcrescimo(
                      acrescimoHorarioInput.horaInicio,
                      acrescimoHorarioInput.horaFim,
                      new Date(agoraAcrescimoMs)
                    );
                  const mapaItens = acrescimoHorarioInput.percentuaisPorItem || {};
                  const qtdItensConfigurados = Object.keys(mapaItens).length;

                  const produtosUnicosPorCodigo = Array.from(
                    estoque
                      .reduce((acc, item) => {
                        const cod = String(item?.codigo || '').trim();
                        if (!cod || acc.has(cod)) return acc;
                        acc.set(cod, item);
                        return acc;
                      }, new Map<string, ItemEstoque>())
                      .values()
                  ).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

                  const termoAcrescimo = buscaItemAcrescimoInput.trim();
                  const itensFiltradosAcrescimo = produtosUnicosPorCodigo.filter((it) => {
                    const temPct = Number(mapaItens[it.codigo] || 0) > 0;
                    if (filtroSomenteConfiguradosAcrescimo && !temPct) return false;
                    return correspondeBusca(termoAcrescimo, it.nome, it.codigo, it.marca);
                  });

                  const exemploBase = 10;
                  const exemploPct = Math.max(0, Number(acrescimoHorarioInput.percentualGeral) || 0);
                  const exemploFinal = Number((exemploBase * (1 + exemploPct / 100)).toFixed(2));

                  return (
                    <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-2xs space-y-3">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900">
                              🌙 Acréscimo por Horário (Atendimento 24h / Madrugada)
                            </span>
                            {acrescimoHorarioInput.ativo ? (
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                  ativoAgoraPreview
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                }`}
                              >
                                {ativoAgoraPreview
                                  ? `🟢 Ativo agora (${acrescimoHorarioInput.horaInicio}–${acrescimoHorarioInput.horaFim})`
                                  : `🕒 Agendado (${acrescimoHorarioInput.horaInicio}–${acrescimoHorarioInput.horaFim})`}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                                Desativado
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                            Aumenta automaticamente o preço de venda durante o horário definido (ideal para atendimento 24h, madrugada ou plantão) sem alterar o preço cadastrado no estoque.
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={acrescimoHorarioInput.ativo}
                          disabled={salvandoConfigEstoque}
                          onClick={() =>
                            setAcrescimoHorarioInput((prev) => ({ ...prev, ativo: !prev.ativo }))
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none ${
                            acrescimoHorarioInput.ativo ? 'bg-indigo-600' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                              acrescimoHorarioInput.ativo ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {acrescimoHorarioInput.ativo && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          {/* Horário de início e fim + Delivery */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-700">
                              <span>⏰ Hora de Início</span>
                              <input
                                type="time"
                                value={acrescimoHorarioInput.horaInicio}
                                onChange={(e) =>
                                  setAcrescimoHorarioInput((prev) => ({
                                    ...prev,
                                    horaInicio: e.target.value || '22:00',
                                  }))
                                }
                                className="input-modal"
                                style={{ marginBottom: 0, height: '38px' }}
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-700">
                              <span>⏰ Hora de Fim</span>
                              <input
                                type="time"
                                value={acrescimoHorarioInput.horaFim}
                                onChange={(e) =>
                                  setAcrescimoHorarioInput((prev) => ({
                                    ...prev,
                                    horaFim: e.target.value || '06:00',
                                  }))
                                }
                                className="input-modal"
                                style={{ marginBottom: 0, height: '38px' }}
                              />
                            </label>
                            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer min-h-[38px]">
                              <input
                                type="checkbox"
                                checked={acrescimoHorarioInput.aplicarNoDelivery !== false}
                                onChange={(e) =>
                                  setAcrescimoHorarioInput((prev) => ({
                                    ...prev,
                                    aplicarNoDelivery: e.target.checked,
                                  }))
                                }
                                style={{ width: '16px', height: '16px', accentColor: '#4f46e5' }}
                              />
                              <span className="text-[11px] font-bold text-slate-700 leading-tight">
                                Aplicar também no Cardápio Digital (Delivery)
                              </span>
                            </label>
                          </div>

                          {/* Botão único para abrir a Tela Visual PDV (Todos os Produtos ou Por Item) */}
                          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900">
                                {acrescimoHorarioInput.modo === 'todos'
                                  ? `📦 Todos os produtos (+${Number(acrescimoHorarioInput.percentualGeral || 0)}%)`
                                  : qtdItensConfigurados > 0
                                    ? `🎯 ${qtdItensConfigurados} ${qtdItensConfigurados === 1 ? 'produto configurado' : 'produtos configurados'} individualmente`
                                    : '🎯 Nenhum produto configurado ainda'}
                              </div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                {acrescimoHorarioInput.modo === 'todos' ? (
                                  <>
                                    Exemplo: produto de <b>R$ 10,00</b> →{' '}
                                    <b className="text-indigo-700">
                                      R$ {exemploFinal.toFixed(2).replace('.', ',')}
                                    </b>
                                    . Abra a tela PDV para ajustar ou escolher por item.
                                  </>
                                ) : (
                                  'Abra a tela PDV para escolher se aplica em todos os produtos ou só em alguns itens.'
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setModalAcrescimoPorItemVisivel(true)}
                                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer shadow-2xs"
                              >
                                🖥️ Abrir Produtos (Tela PDV)
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Faixa 2: Botões visíveis na tela do PDV em grade */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                        Botões visíveis na tela do PDV
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Botões desativados saem da tela do PDV e passam a aparecer no menu lateral (☰).
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
                    {/* Card fixo obrigatório: Menu 3 traços */}
                    <div className="flex flex-col justify-between gap-2 p-3 rounded-xl border border-sky-200 bg-sky-50/80 shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Lock size={14} className="text-sky-700 shrink-0" />
                          <span className="text-xs font-extrabold text-slate-900 leading-tight">
                            Menu lateral (3 traços ☰)
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={true}
                          disabled={true}
                          title="O menu de 3 traços é fixo e não pode ser removido"
                          className="relative inline-flex h-5 w-9 shrink-0 cursor-not-allowed items-center rounded-full border-2 border-transparent bg-emerald-600/70 opacity-85"
                        >
                          <span className="pointer-events-none inline-block h-4 w-4 translate-x-4 transform rounded-full bg-white shadow" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-600 leading-snug">
                        Obrigatório — não pode ser ocultado.
                      </div>
                      <div className="pt-1">
                        <span className="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 border border-sky-200">
                          Fixo na barra
                        </span>
                      </div>
                    </div>

                    {BOTOES_CONFIGURAVEIS_PDV.filter((item) => !ehLojaNaoAdega || item.id !== 'balcao').map((item) => {
                      const visivel = !botoesOcultosPdvInput.includes(item.id);
                      const nomeExibido =
                        ehLojaNaoAdega && item.id === 'com_codigo'
                          ? '+ Produto'
                          : ehLojaNaoAdega && item.id === 'filtros_tipo'
                          ? 'Filtros Rápidos (Todos / Avulsos / Cód.)'
                          : item.nome;
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col justify-between gap-2 p-3 rounded-xl border transition-colors ${
                            visivel
                              ? 'border-slate-200 bg-white shadow-2xs'
                              : 'border-slate-200 bg-slate-100/90 opacity-90'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {iconePorBotao[item.id]}
                              <span className="text-xs font-extrabold text-slate-900 leading-tight">
                                {nomeExibido}
                              </span>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={visivel}
                              aria-label={`Exibir ${item.nome} na tela do PDV`}
                              disabled={salvandoConfigEstoque}
                              onClick={() =>
                                setBotoesOcultosPdvInput((prev) => alternarBotaoOcultoPdv(prev, item.id))
                              }
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none ${
                                visivel ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                  visivel ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-600 leading-snug">
                            {item.descricao}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-1 flex-wrap">
                            <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-100 leading-tight">
                              Lateral: {item.ondeNoMenuLateral}
                            </span>
                            {!visivel && (
                              <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                                Oculto
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TELA VISUAL ESTILO PDV PARA CONFIGURAR ACRÉSCIMO POR HORÁRIO */}
      {modalConfigEstoqueVisivel && modalAcrescimoPorItemVisivel && (() => {
        const mapaItens = acrescimoHorarioInput.percentuaisPorItem || {};
        const qtdConfigurados = Object.keys(mapaItens).length;
        const ehModoTodos = acrescimoHorarioInput.modo === 'todos';
        const pctGeralAtual = Math.max(0, Math.min(500, Number(acrescimoHorarioInput.percentualGeral || 0)));
        const produtosUnicos = Array.from(
          estoque
            .reduce((acc, item) => {
              const cod = String(item?.codigo || '').trim();
              if (!cod || acc.has(cod)) return acc;
              acc.set(cod, item);
              return acc;
            }, new Map<string, ItemEstoque>())
            .values()
        ).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

        const categoriasUnicas = agruparCategoriasUnicas(produtosUnicos.map((p) => p.categoria));
        const termo = buscaItemAcrescimoInput.trim();
        const filtrados = produtosUnicos.filter((it) => {
          if (!ehModoTodos && filtroSomenteConfiguradosAcrescimo && !(Number(mapaItens[it.codigo] || 0) > 0)) return false;
          if (
            categoriaAcrescimoPorItem !== 'todas' &&
            normalizarChaveCategoria(it.categoria) !== normalizarChaveCategoria(categoriaAcrescimoPorItem)
          ) {
            return false;
          }
          return correspondeBusca(termo, it.nome, it.codigo, it.marca);
        });

        const aplicarEmFiltrados = (pct: number) => {
          const valorLimpo = Math.max(0, Math.min(500, Number(pct) || 0));
          setAcrescimoHorarioInput((prev) => {
            const nextMap = { ...(prev.percentuaisPorItem || {}) };
            filtrados.forEach((it) => {
              if (valorLimpo > 0) nextMap[it.codigo] = valorLimpo;
              else delete nextMap[it.codigo];
            });
            return { ...prev, modo: 'por_item', percentuaisPorItem: nextMap };
          });
        };

        const parsePctInput = (raw: string) => {
          const norm = raw.replace(',', '.').replace(/[^0-9.]/g, '');
          if (!norm) return 0;
          return Math.max(0, Math.min(500, parseFloat(norm) || 0));
        };

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 100060,
              background: '#f1f5f9',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Cabeçalho */}
            <div style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #3730a3 100%)', color: '#ffffff', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexShrink: 0, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1rem', fontWeight: 900 }}>
                    🌙 Acréscimo por Horário (Tela Visual PDV)
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, background: 'rgba(255,255,255,0.18)', padding: '2px 9px', borderRadius: '999px' }}>
                    {acrescimoHorarioInput.horaInicio} até {acrescimoHorarioInput.horaFim}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#22c55e', color: '#ffffff', padding: '2px 9px', borderRadius: '999px' }}>
                    {ehModoTodos ? `Todos (+${pctGeralAtual}%)` : `${qtdConfigurados} item(ns)`}
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: '#c7d2fe', marginTop: '2px' }}>
                  Escolha aplicar em todos os produtos ou definir a % individual em cada item com prévia do valor final.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAcrescimoPorItemVisivel(false)}
                style={{
                  background: '#22c55e',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '8px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                ✅ Concluir e Voltar
              </button>
            </div>

            {/* Seletor de Modo: Todos os Produtos vs Por Item */}
            <div style={{ background: '#eef2ff', borderBottom: '1px solid #c7d2fe', padding: '10px 18px', display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setAcrescimoHorarioInput((prev) => ({ ...prev, modo: 'todos' }))}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '9px',
                    border: ehModoTodos ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: ehModoTodos ? '#4f46e5' : '#ffffff',
                    color: ehModoTodos ? '#ffffff' : '#334155',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  📦 Todos os Produtos (mesma %)
                </button>
                <button
                  type="button"
                  onClick={() => setAcrescimoHorarioInput((prev) => ({ ...prev, modo: 'por_item' }))}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '9px',
                    border: !ehModoTodos ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    background: !ehModoTodos ? '#4f46e5' : '#ffffff',
                    color: !ehModoTodos ? '#ffffff' : '#334155',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  🎯 Por Item (% individual)
                </button>

                {ehModoTodos && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginLeft: 'auto' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e1b4b' }}>Acréscimo geral:</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={pctGeralAtual > 0 ? String(pctGeralAtual) : ''}
                      placeholder="0"
                      onChange={(e) =>
                        setAcrescimoHorarioInput((prev) => ({
                          ...prev,
                          percentualGeral: parsePctInput(e.target.value),
                        }))
                      }
                      style={{
                        width: '70px',
                        height: '32px',
                        padding: '4px 8px',
                        borderRadius: '8px',
                        border: '1px solid #818cf8',
                        background: '#ffffff',
                        fontSize: '0.88rem',
                        fontWeight: 800,
                        textAlign: 'center',
                        outline: 'none',
                      }}
                    />
                    <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#312e81' }}>%</span>
                    {[5, 10, 15, 20, 25, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() =>
                          setAcrescimoHorarioInput((prev) => ({ ...prev, percentualGeral: pct }))
                        }
                        style={{
                          padding: '5px 9px',
                          borderRadius: '7px',
                          border: pctGeralAtual === pct ? '1px solid #4f46e5' : '1px solid #c7d2fe',
                          background: pctGeralAtual === pct ? '#4f46e5' : '#ffffff',
                          color: pctGeralAtual === pct ? '#ffffff' : '#3730a3',
                          fontSize: '0.73rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        +{pct}%
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Barra de busca, filtro e atalhos em lote */}
            <div style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '10px 18px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flexShrink: 0 }}>
              <input
                type="text"
                value={buscaItemAcrescimoInput}
                onChange={(e) => setBuscaItemAcrescimoInput(e.target.value)}
                placeholder="🔍 Buscar produto por nome, código ou marca..."
                className="input-modal"
                style={{ flex: '1 1 200px', marginBottom: 0, height: '36px', fontSize: '0.84rem' }}
              />
              <select
                value={categoriaAcrescimoPorItem}
                onChange={(e) => setCategoriaAcrescimoPorItem(e.target.value)}
                className="input-modal"
                style={{ width: 'auto', minWidth: '150px', maxWidth: '220px', marginBottom: 0, height: '36px', fontSize: '0.8rem' }}
              >
                <option value="todas">📂 Todas as categorias</option>
                {categoriasUnicas.map((cat) => (
                  <option key={cat.chave} value={cat.label}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {!ehModoTodos && (
                <>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={filtroSomenteConfiguradosAcrescimo}
                      onChange={(e) => setFiltroSomenteConfiguradosAcrescimo(e.target.checked)}
                      style={{ accentColor: '#4f46e5' }}
                    />
                    <span>Só configurados ({qtdConfigurados})</span>
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b' }}>Nos visíveis:</span>
                    {[10, 15, 20].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => aplicarEmFiltrados(pct)}
                        style={{
                          padding: '5px 9px',
                          borderRadius: '7px',
                          border: '1px solid #c7d2fe',
                          background: '#eef2ff',
                          color: '#3730a3',
                          fontSize: '0.73rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        +{pct}%
                      </button>
                    ))}
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '2px 4px' }}>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={percentualLoteAcrescimoInput}
                        onChange={(e) =>
                          setPercentualLoteAcrescimoInput(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))
                        }
                        placeholder="%"
                        aria-label="Porcentagem personalizada para itens visíveis"
                        style={{
                          width: '54px',
                          height: '26px',
                          padding: '2px 4px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          textAlign: 'center',
                          outline: 'none',
                        }}
                      />
                      <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#475569' }}>%</span>
                      <button
                        type="button"
                        onClick={() => aplicarEmFiltrados(parsePctInput(percentualLoteAcrescimoInput))}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: 'none',
                          background: '#4f46e5',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Aplicar
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => aplicarEmFiltrados(0)}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '7px',
                        border: '1px solid #fecaca',
                        background: '#fff1f2',
                        color: '#be123c',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Zerar
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Grade estilo PDV */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
              {filtrados.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b', fontSize: '0.9rem' }}>
                  Nenhum produto encontrado com esses filtros.
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                    gap: '12px',
                  }}
                >
                  {filtrados.map((it) => {
                    const fotoCard = obterFotoProduto(it.codigo, it.foto);
                    const pctItem = ehModoTodos ? pctGeralAtual : Number(mapaItens[it.codigo] || 0);
                    const baseItem = Number(it.preco_venda || 0);
                    const finalItem = Number((baseItem * (1 + pctItem / 100)).toFixed(2));
                    const ativoItem = pctItem > 0;

                    return (
                      <div
                        key={it.codigo}
                        style={{
                          background: ativoItem ? '#f5f3ff' : '#ffffff',
                          border: ativoItem ? '2px solid #6366f1' : '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '10px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '8px',
                          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              height: '105px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px solid #f1f5f9',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              overflow: 'hidden',
                              marginBottom: '8px',
                              position: 'relative',
                            }}
                          >
                            {fotoCard ? (
                              <img
                                src={fotoCard}
                                alt={it.nome}
                                loading="lazy"
                                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                              />
                            ) : (
                              <span style={{ fontSize: '1.8rem' }}>📦</span>
                            )}
                            {ativoItem && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: '5px',
                                  right: '5px',
                                  background: '#4f46e5',
                                  color: '#ffffff',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  padding: '2px 6px',
                                  borderRadius: '999px',
                                }}
                              >
                                🌙 +{pctItem}%
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {it.nome}
                          </div>
                          <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '2px' }}>
                            Cód: {it.codigo}
                          </div>
                        </div>

                        <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: '7px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                              Atual:{' '}
                              <b style={{ color: '#0f172a', textDecoration: ativoItem ? 'line-through' : 'none' }}>
                                R$ {baseItem.toFixed(2).replace('.', ',')}
                              </b>
                            </span>
                            {ativoItem && (
                              <span style={{ fontSize: '0.86rem', fontWeight: 900, color: '#4338ca' }}>
                                R$ {finalItem.toFixed(2).replace('.', ',')}
                              </span>
                            )}
                          </div>

                          {ehModoTodos ? (
                            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#4338ca', background: '#eef2ff', borderRadius: '6px', padding: '4px 6px', textAlign: 'center' }}>
                              Modo Todos: +{pctGeralAtual}% aplicado
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={pctItem > 0 ? String(pctItem) : ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const val = parsePctInput(e.target.value);
                                  setAcrescimoHorarioInput((prev) => {
                                    const nextMap = { ...(prev.percentuaisPorItem || {}) };
                                    if (val > 0) nextMap[it.codigo] = val;
                                    else delete nextMap[it.codigo];
                                    return { ...prev, percentuaisPorItem: nextMap };
                                  });
                                }}
                                style={{
                                  width: '60px',
                                  minWidth: '60px',
                                  height: '32px',
                                  padding: '4px 6px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  fontSize: '0.84rem',
                                  fontWeight: 800,
                                  textAlign: 'center',
                                  outline: 'none',
                                }}
                              />
                              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#475569' }}>%</span>
                              {[10, 15, 20].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() =>
                                    setAcrescimoHorarioInput((prev) => ({
                                      ...prev,
                                      percentuaisPorItem: { ...(prev.percentuaisPorItem || {}), [it.codigo]: pct },
                                    }))
                                  }
                                  style={{
                                    padding: '4px 6px',
                                    borderRadius: '6px',
                                    border: pctItem === pct ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                                    background: pctItem === pct ? '#4f46e5' : '#f8fafc',
                                    color: pctItem === pct ? '#ffffff' : '#475569',
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                >
                                  +{pct}
                                </button>
                              ))}
                            </div>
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
      })()}

      {/* CENTRAL UNIFICADA DE PAGAMENTOS & FISCAL */}
      <CentralPagamentosFiscalModal
        visivel={modalCentralPagamentosVisivel}
        onFechar={() => setModalCentralPagamentosVisivel(false)}
        loja={lojaAtualObj || null}
        chavePixLoja={chavePixEfetiva}
        configPixOnline={configPixOnline}
        configDisplayPix={configDisplayPix}
        displayUsbConectado={displayUsbConectado}
        configMaquininha={configMaquininha}
        onAbrirFiscal={() => setModalConfigFiscalVisivel(true)}
        onAbrirChavePix={() => abrirModalConfigPix()}
        onAbrirPixOnline={() => setModalConfigPixOnlineVisivel(true)}
        onAbrirDisplayPix={() => setModalConfigDisplayPixVisivel(true)}
        onAbrirMaquininha={() => setModalConfigMaquininhaVisivel(true)}
      />

      {/* MODAL DO DISPLAY PIX DE BALCÃO (ESP32 CHEAP YELLOW DISPLAY) */}
      <ConfigDisplayPixModal
        visivel={modalConfigDisplayPixVisivel}
        onFechar={() => setModalConfigDisplayPixVisivel(false)}
        loja={lojaAtualObj || null}
        chavePixLoja={chavePixEfetiva}
        onAbrirConfigChavePix={() => abrirModalConfigPix()}
        onConfigAtualizada={(novaCfg) => setConfigDisplayPix(novaCfg)}
      />

      {/* MODAL DE INTEGRAÇÃO COM MAQUININHA DE CARTÃO (MERCADO PAGO POINT / STONE CONNECT) */}
      <ConfigMaquininhaModal
        visivel={modalConfigMaquininhaVisivel}
        onFechar={() => setModalConfigMaquininhaVisivel(false)}
        loja={lojaAtualObj || null}
        onConfigAtualizada={(novaCfg) => setConfigMaquininha(novaCfg)}
      />

      {/* MODAL DE PIX AUTOMÁTICO MULTI-BANCO COM WEBHOOK POR LOJA */}
      <ConfigPixOnlineModal
        visivel={modalConfigPixOnlineVisivel}
        onFechar={() => setModalConfigPixOnlineVisivel(false)}
        loja={lojaAtualObj || null}
        onConfigAtualizada={(novaCfg) => setConfigPixOnline(novaCfg)}
      />

      {/* MODAL DE ORÇAMENTOS (UTILIDADES DO LAR) OU COMANDAS / MESAS (ADEGA/MERCADO) */}
      {usaOrcamento ? (
        <OrcamentosModal
          visivel={modalComandasVisivel}
          onFechar={() => fecharAbaDefinitivo('comandas')}
          orcamentos={orcamentos}
          carrinho={carrinho}
          loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
          onCriarDoCarrinho={handleCriarOrcamentoDoCarrinho}
          onLevarParaCaixa={handleLevarOrcamentoParaCaixa}
          onCancelar={handleCancelarOrcamento}
          onReabrir={handleReabrirOrcamento}
        />
      ) : (
        <ComandasModal
          visivel={modalComandasVisivel}
          onFechar={() => fecharAbaDefinitivo('comandas')}
          comandas={comandasLocais}
          estoque={estoque}
          loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
          sessaoCaixaAberta={!!(sessaoCaixaAtiva && sessaoCaixaAtiva.status === 'aberto')}
          onAbrirCaixaModal={() => {
            setModalComandasVisivel(false);
            setModalCaixaVisivel(true);
          }}
          onCriarComanda={handleCriarComandaLocal}
          onAtualizarComanda={handleAtualizarComandaLocal}
          onFecharComandaComVenda={handleFecharComandaComVenda}
          onCancelarComanda={handleCancelarComandaLocal}
          onLimparComandasFechadas={handleLimparComandasFechadasLocal}
          podeDarDesconto={temPermissaoOperador('dar_desconto', 'caixa')}
          clientesDevedores={clientesDevedores}
          onAbrirCadastroDevedor={() => {
            setModalComandasVisivel(false);
            setModalDevedoresVisivel(true);
          }}
          obterFotoProduto={obterFotoProduto}
          chavePix={chavePixEfetiva}
          permitirVendaSemEstoque={permitirVendaSemEstoque}
          displayPixConfig={configDisplayPix}
          displayUsbConectado={displayUsbConectado}
          configMaquininha={configMaquininha}
          onAbrirConfigMaquininha={() => {
            setModalComandasVisivel(false);
            setModalConfigMaquininhaVisivel(true);
          }}
          configPixOnline={configPixOnline}
          onAbrirConfigPixOnline={() => {
            setModalComandasVisivel(false);
            setModalConfigPixOnlineVisivel(true);
          }}
        />
      )}

      {/* MODAL DE IMPRESSÃO DE ETIQUETAS DE PRATELEIRA */}
      <EtiquetasModal
        visivel={modalEtiquetasVisivel}
        onFechar={() => fecharAbaDefinitivo('etiquetas')}
        estoque={estoque}
        loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
      />

      {/* MODAL DE GESTÃO DO TURNO DE CAIXA, SANGRIA E FECHAMENTO */}
      <GestaoCaixaModal
        visivel={modalCaixaVisivel}
        onFechar={() => {
          fecharAbaDefinitivo('caixa');
          setMotivoCaixaObrigatorio(null);
          setAbaCaixaInicial('status');
        }}
        sessaoAtiva={sessaoCaixaAtiva}
        vendasSessao={vendas.filter((v) => {
          if (!sessaoCaixaAtiva) return true;
          if (v.lojaId && v.lojaId !== supermercadoAtual) return false;
          if (v.operadorId && v.operadorId !== sessaoCaixaAtiva.operadorId) return false;
          if (sessaoCaixaAtiva.timestampAbertura && v.timestamp) {
            return v.timestamp >= sessaoCaixaAtiva.timestampAbertura;
          }
          return formatarDataIsoParaBr(v.data) === sessaoCaixaAtiva.dataAbertura;
        })}
        movimentacoes={movimentacoesCaixa.filter((m) => !sessaoCaixaAtiva || !m.sessaoId || m.sessaoId === sessaoCaixaAtiva.id)}
        onAbrirCaixa={handleAbrirCaixa}
        onRegistrarMovimentacao={handleRegistrarMovimentacaoCaixa}
        onFecharCaixa={handleFecharCaixa}
        operadorAtivo={listaOperadores.find((op) => op.id === operadorAtivoId) || null}
        loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
        listaOperadores={listaOperadores}
        abaInicial={abaCaixaInicial}
        motivoObrigatorio={motivoCaixaObrigatorio}
      />

      {/* MODAL DE ALERTAS DE VALIDADE NO WHATSAPP / E-MAIL */}
      <AlertasWhatsAppModal
        visivel={modalAlertasWhatsAppVisivel}
        onFechar={() => fecharAbaDefinitivo('whatsapp')}
        estoque={estoque}
        loja={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
      />

      {/* MODAL DE GESTÃO DE ÁREA DE DEVEDORES (CADERNETA FIADO) */}
      <GestaoDevedoresModal
        visivel={modalDevedoresVisivel}
        onFechar={() => fecharAbaDefinitivo('devedores')}
        clientes={clientesDevedores || []}
        lojaId={supermercadoAtual}
        nomeLoja={nomeSupermercadoAtivo}
        operadorAtualNome={listaOperadores.find((op) => op.id === operadorAtivoId)?.nome || 'Operador'}
        estoque={estoque}
        catalogoGlobal={catalogoGlobal}
        onSalvarCliente={handleSalvarClienteDevedor}
        onExcluirCliente={handleExcluirClienteDevedor}
        onRegistrarPagamento={handleRegistrarPagamentoFiado}
        onLancarCompraFiado={handleLancarCompraFiado}
      />

      {/* MODAL DE ENTRADA DE NOTA FISCAL (XML / NF-E) */}
      <EntradaNotaFiscalModal
        visivel={modalEntradaNotaVisivel}
        onFechar={() => fecharAbaDefinitivo('xml')}
        lojaAtual={listaSupermercados.find((l) => l.id === supermercadoAtual) || null}
        estoque={estoque}
        catalogoGlobal={catalogoGlobal}
        onConfirmarEntradaEstoque={handleConfirmarEntradaNotaFiscal}
      />

      {/* MODAL DO TERMO DE CONCORDÂNCIA E SIGILO DO USUÁRIO (APARECE APENAS 1 VEZ NO PRIMEIRO LOGIN DO DISPOSITIVO) */}
      <TermoConcordanciaModal
        visivel={modalTermoVisivel}
        onFechar={() => setModalTermoVisivel(false)}
        onAceitar={(registro) => {
          const idContaLogin =
            perfilAtivo === 'dona_app'
              ? 'dona_master'
              : perfilAtivo === 'admin_loja'
              ? `loja_${supermercadoAtual || 'padrao'}`
              : `op_${operadorAtivoId || 'caixa'}_${supermercadoAtual || 'padrao'}`;

          const userChaveTermo = `termo_aceito_${idContaLogin}`;
          const chaveTermoDispositivoLogin = `termo_unico_dispositivo_${idContaLogin}`;
          const chavePendente1 = localStorage.getItem('ultima_chave_termo_pendente');
          const chavePendente2 = localStorage.getItem('ultima_chave_termo_disp_pendente');

          const nomeUsuarioValido =
            registro?.usuarioNome ||
            (perfilAtivo === 'dona_app'
              ? 'Dono / Administrador Master do Aplicativo'
              : perfilAtivo === 'admin_loja'
              ? `Administrador da Loja (${nomeSupermercadoAtivo})`
              : opAtualLogado?.nome || 'Operador de Caixa');

          const perfilValido = registro?.perfil || perfilAtivo || 'caixa';
          const versaoValida = registro?.versaoTermo || '2026.2-PROD';
          const dataValida = registro?.dataAceite || new Date().toLocaleDateString('pt-BR');

          const valorSalvar = JSON.stringify(registro || { aceitou: true, dataAceite: dataValida });
          safeLocalStorageSet(userChaveTermo, valorSalvar);
          safeLocalStorageSet(chaveTermoDispositivoLogin, 'true');
          safeLocalStorageSet('termo_uso_aceito_dispositivo_v1', 'true');
          if (chavePendente1) safeLocalStorageSet(chavePendente1, valorSalvar);
          if (chavePendente2) safeLocalStorageSet(chavePendente2, 'true');

          salvarTermoAceitoFirestore(idContaLogin, {
            ...(registro || {}),
            usuarioNome: nomeUsuarioValido,
            perfil: perfilValido,
            versaoTermo: versaoValida,
            dataAceite: dataValida,
            aceitou: true,
          });

          setModalTermoVisivel(false);
          registrarLogAuditoria(
            'Termo de Concordância Aceito',
            `Usuário ${nomeUsuarioValido} (${perfilValido}) aceitou o termo versão ${versaoValida} em ${dataValida}`
          );
        }}
        onRecusar={() => {
          alert('Para utilizar o sistema do supermercado, é necessário concordar com os termos de segurança e uso.');
          setModalTermoVisivel(false);
          handleLogout();
        }}
        usuarioNome={
          perfilAtivo === 'dona_app'
            ? 'Dono / Administrador Master do Aplicativo'
            : perfilAtivo === 'admin_loja'
            ? `Administrador da Loja (${nomeSupermercadoAtivo})`
            : opAtualLogado?.nome || 'Operador de Caixa'
        }
        usuarioPerfil={perfilAtivo}
        perfilNome={
          perfilAtivo === 'dona_app'
            ? 'Proprietário(a) Master'
            : perfilAtivo === 'admin_loja'
            ? 'Administrador da Loja'
            : opAtualLogado?.cargo || 'Operador de Caixa'
        }
        lojaId={supermercadoAtual}
        lojaNome={nomeSupermercadoAtivo}
        apenasLeitura={termoApenasLeitura}
      />

      {/* MODAL DE ALTERAÇÃO DE LOGIN E SENHA DO DONO DO APP */}
      <AlterarCredenciaisDonoModal
        visivel={modalCredenciaisDonoVisivel}
        onFechar={() => setModalCredenciaisDonoVisivel(false)}
        onSalvarSucesso={(novasCredenciais) => {
          registrarLogAuditoria(
            'Credenciais Master Alteradas',
            `Dono do App alterou login/senha master com sucesso.`
          );
        }}
      />

      {/* MODAL DO MANUAL DO USUÁRIO ISOLADO POR PERMISSÃO */}
      <ManualUsuarioModal
        visivel={modalManualVisivel}
        onFechar={() => fecharAbaDefinitivo('manual')}
        perfilAtivo={perfilAtivo}
        permissoesOperador={opAtualLogado?.permissoes || PERMISSOES_CAIXA_PADRAO}
        permissoesLoja={lojaAtualObj?.permissoesLoja || PERMISSOES_LOJA_PADRAO}
        nomeLoja={nomeSupermercadoAtivo}
        nomeOperador={opAtualLogado?.nome}
      />

      {/* AVISO FLUTUANTE DE NOVA VERSÃO DISPONÍVEL */}
      {!telaLoginVisivel && novaVersaoDisponivel && !bannerAtualizacaoOculto && (
        <div
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 999990,
            background: '#1e1b4b',
            color: '#ffffff',
            borderRadius: '999px',
            padding: '8px 12px 8px 16px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            maxWidth: 'calc(100vw - 24px)',
            border: '1px solid #6366f1',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
            🚀 Nova versão ({novaVersaoDisponivel}) disponível!
          </span>
          <button
            type="button"
            disabled={atualizandoSistema}
            onClick={() => {
              setAtualizandoSistema(true);
              forcarAtualizacaoSistema().catch(() => setAtualizandoSistema(false));
            }}
            style={{
              background: '#22c55e',
              color: '#ffffff',
              border: 'none',
              borderRadius: '999px',
              padding: '5px 12px',
              fontSize: '0.74rem',
              fontWeight: 900,
              cursor: atualizandoSistema ? 'wait' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {atualizandoSistema ? 'Atualizando...' : '🔄 Atualizar Agora'}
          </button>
          <button
            type="button"
            onClick={() => setBannerAtualizacaoOculto(true)}
            aria-label="Fechar aviso de atualização"
            style={{
              background: 'transparent',
              color: '#c7d2fe',
              border: 'none',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
              padding: '2px 4px',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* 6. INTERCEPTAÇÃO DE LOJA SUSPENSA (CONGELA IMEDIATAMENTE SESSÕES ATIVAS DA EQUIPE DA LOJA) */}
      {!telaLoginVisivel && perfilAtivo !== 'dona_app' && isLojaBloqueadaPeloDono && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(9, 13, 22, 0.96)',
            zIndex: 999998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              maxWidth: '440px',
              width: '100%',
              borderRadius: '24px',
              padding: '28px 24px',
              textAlign: 'center',
              borderTop: '6px solid #dc2626',
              boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '10px' }}>🛑</div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#991b1b', margin: '0 0 8px 0' }}>
              Acesso Suspenso Temporariamente
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#334155', lineHeight: 1.5, marginBottom: '14px' }}>
              O estabelecimento <b>{nomeSupermercadoAtivo}</b> encontra-se com o acesso suspenso pela administração da plataforma.
            </p>
            {lojaAtualObj?.motivoBloqueio && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  marginBottom: '18px',
                }}
              >
                Motivo: {lojaAtualObj.motivoBloqueio}
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              style={{
                width: '100%',
                background: '#0f172a',
                color: '#ffffff',
                border: 'none',
                padding: '12px',
                borderRadius: '12px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              Encerrar Sessão
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE GERENCIAMENTO DE SENHA DA LOJA (SUPERADMIN - 3 OPÇÕES) */}
      <GerenciarSenhaLojaModal
        loja={lojaGerenciandoSenha}
        onFechar={() => setLojaGerenciandoSenha(null)}
        onAtualizarLoja={handleAtualizarLojaGerenciarSenha}
      />

      {/* MODAL RÁPIDO DE ALTERAR SENHA DE FUNCIONÁRIO (GERENTE DA LOJA) */}
      {operadorAlterandoSenha && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.82)',
            backdropFilter: 'blur(5px)',
            zIndex: 1000010,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              width: '100%',
              maxWidth: '440px',
              borderRadius: '18px',
              boxShadow: '0 25px 50px rgba(0,0,0,0.35)',
              border: '1px solid #cbd5e1',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)',
                padding: '16px 20px',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                  🔑 Alterar Senha — {operadorAlterandoSenha.nome}
                </h3>
                <span style={{ fontSize: '0.74rem', color: '#bfdbfe' }}>
                  Login: {operadorAlterandoSenha.cpfOuUsuario} • Mínimo {MIN_CARACTERES_SENHA} caracteres
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOperadorAlterandoSenha(null)}
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  border: 'none',
                  color: '#ffffff',
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={salvarNovaSenhaRapidaOperador} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {erroSenhaOpModal && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 700 }}>
                  ⚠️ {erroSenhaOpModal}
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Nova Senha (mín. {MIN_CARACTERES_SENHA} caracteres):
                </label>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <input
                    type={mostrarSenhaOpModal ? 'text' : 'password'}
                    placeholder="Digite a nova senha do funcionário"
                    value={novaSenhaOpModal}
                    onChange={(e) => setNovaSenhaOpModal(e.target.value)}
                    minLength={MIN_CARACTERES_SENHA}
                    required
                    style={{ flex: 1, padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenhaOpModal((v) => !v)}
                    title={mostrarSenhaOpModal ? 'Ocultar senha' : 'Mostrar senha'}
                    style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f1f5f9', cursor: 'pointer' }}
                  >
                    {mostrarSenhaOpModal ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Confirmar Nova Senha:
                </label>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <input
                    type={mostrarSenhaOpModal ? 'text' : 'password'}
                    placeholder="Repita a nova senha"
                    value={confirmarSenhaOpModal}
                    onChange={(e) => setConfirmarSenhaOpModal(e.target.value)}
                    minLength={MIN_CARACTERES_SENHA}
                    required
                    style={{ flex: 1, padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenhaOpModal((v) => !v)}
                    title={mostrarSenhaOpModal ? 'Ocultar senha' : 'Mostrar senha'}
                    style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f1f5f9', cursor: 'pointer' }}
                  >
                    {mostrarSenhaOpModal ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setOperadorAlterandoSenha(null)}
                  style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '9px 14px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ background: '#1d4ed8', color: '#ffffff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
                >
                  💾 Salvar Nova Senha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CENTRAL DE AUDITORIA DE TENTATIVAS DE LOGIN E SESSÕES ATIVAS (EXCLUSIVO DONO) */}
      <CentralAuditoriaModal
        visivel={modalAuditoriaLoginVisivel}
        onFechar={() => setModalAuditoriaLoginVisivel(false)}
        listaSupermercados={listaSupermercados}
      />

      {/* ABAS FLUTUANTES COMPACTAS NO CANTO INFERIOR DIREITO (MANTÉM TELAS ABERTAS ATÉ CLICAR NO X) */}
      {!telaLoginVisivel && !isModoCliente && !isMotoboyRoute && !modalCardapioClienteVisivel && !operadorAlterandoSenha && !lojaGerenciandoSenha && !modalCredenciaisDonoVisivel && !modalAuditoriaLoginVisivel && (() => {
        const abaAtualSistema: AbaNavegacaoSistema =
          modalSupermercadoVisivel && perfilAtivo === 'dona_app'
            ? 'master'
            : modalCadastroVisivel
              ? 'cadastro'
              : modalCaixaVisivel
                ? 'caixa'
                : modalCentralRelatoriosVisivel
                  ? 'relatorios'
                  : modalGestaoDeliveryVisivel
                    ? 'delivery'
                    : modalDevedoresVisivel
                      ? 'devedores'
                      : relatorioCheioVisivel
                        ? 'estoque'
                        : modalGraficosVendasVisivel
                          ? 'graficos'
                          : modalRelatorioVendasVisivel
                            ? 'historico_vendas'
                            : modalOperadoresVisivel
                              ? 'equipe'
                              : modalEtiquetasVisivel
                                ? 'etiquetas'
                                : modalEntradaNotaVisivel
                                  ? 'xml'
                                  : modalManualVisivel
                                    ? 'manual'
                                    : modalNotificacoesVisivel
                                      ? 'notificacoes'
                                      : modalAlertasWhatsAppVisivel
                                        ? 'whatsapp'
                                        : modalPesquisaCatalogoVisivel
                                          ? 'catalogo'
                                          : modalComandasVisivel
                                            ? 'comandas'
                                            : modalConfigFiscalVisivel
                                              ? 'fiscal'
                                              : modalDespesasVisivel
                                                ? 'despesas'
                                                : 'inicio';

        const metaAbas: Record<AbaSecundariaSistema, { label: string }> = {
          cadastro: { label: 'Cadastro' },
          caixa: { label: 'Caixa' },
          relatorios: { label: 'Relatórios' },
          delivery: { label: 'Delivery' },
          devedores: { label: 'Fiado' },
          master: { label: 'Master' },
          estoque: { label: 'Estoque' },
          graficos: { label: 'Gráficos' },
          historico_vendas: { label: 'Vendas' },
          equipe: { label: 'Equipe' },
          etiquetas: { label: 'Etiquetas' },
          xml: { label: 'XML' },
          manual: { label: 'Tutorial' },
          notificacoes: { label: 'Alertas' },
          whatsapp: { label: 'WhatsApp' },
          catalogo: { label: 'Catálogo' },
          comandas: { label: usaOrcamento ? 'Orçamentos' : 'Comandas' },
          fiscal: { label: 'Fiscal' },
          despesas: { label: 'Despesas' },
        };

        // Só exibe as abas abertas (ou enquanto houver pelo menos 1 aba aberta além do Início)
        if (abasAbertas.length === 0) return null;

        return (
          <nav
            aria-label="Abas abertas"
            style={{
              position: 'fixed',
              bottom: '8px',
              right: '12px',
              zIndex: 1000005,
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(8px)',
              border: '1px solid #cbd5e1',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              padding: '3px 6px',
              gap: '4px',
              maxWidth: 'calc(100vw - 24px)',
              overflowX: 'auto',
              boxShadow: '0 4px 16px rgba(15, 23, 42, 0.14)',
            }}
          >
            {/* Aba fixa de Início */}
            <button
              type="button"
              onClick={() => navegarParaAba('inicio')}
              title="Ir para a tela inicial (mantém as outras abas abertas)"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '999px',
                border: abaAtualSistema === 'inicio' ? '1px solid #0284c7' : '1px solid #e2e8f0',
                background: abaAtualSistema === 'inicio' ? '#0284c7' : '#f8fafc',
                color: abaAtualSistema === 'inicio' ? '#ffffff' : '#334155',
                cursor: 'pointer',
                fontSize: '0.72rem',
                lineHeight: 1.25,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            >
              <span>Início (PDV)</span>
            </button>

            {/* Abas abertas que ainda não foram fechadas no X */}
            {abasAbertas.map((abaId) => {
              const info = metaAbas[abaId];
              if (!info) return null;
              const ativa = abaAtualSistema === abaId;
              return (
                <div
                  key={abaId}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    borderRadius: '999px',
                    background: ativa ? '#0284c7' : '#f1f5f9',
                    border: ativa ? '1px solid #0284c7' : '1px solid #e2e8f0',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => navegarParaAba(abaId)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 6px 4px 10px',
                      border: 'none',
                      background: 'transparent',
                      color: ativa ? '#ffffff' : '#334155',
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      lineHeight: 1.25,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span>{info.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fecharAbaDefinitivo(abaId, { reabrirMenu: false });
                    }}
                    title={`Fechar aba ${info.label}`}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: ativa ? 'rgba(255,255,255,0.85)' : '#64748b',
                      cursor: 'pointer',
                      padding: '4px 8px 4px 4px',
                      fontSize: '0.85rem',
                      fontWeight: 800,
                      lineHeight: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </nav>
        );
      })()}

    </>
  );
}
