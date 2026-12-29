/// <reference types="vite/client" />

export interface ProdutoCatalogo {
  codigo: string;
  nome: string;
  marca?: string;
  categoria?: string;
  unidade_medida?: string;
  imagem?: string;
  foto?: string;
  foto_url?: string;
  descricao?: string;
  ncm?: string;
  cfop?: string;
  csosn?: string;
  cest?: string;
  origem_fiscal?: string;
  preco?: number;
  preco_custo?: number;
  preco_venda?: number;
  origem?: string;
  buscaImagem?: string;
}

export type TipoFoodProduto = 'pizza' | 'burger' | 'acai' | 'simples';

export type RegraPrecoMeioAMeio = 'maior_valor' | 'media';

export type TagAlimentarFood =
  | 'vegetariano'
  | 'vegano'
  | 'sem_gluten'
  | 'sem_lactose'
  | 'picante'
  | 'artesanal'
  | 'serve_2'
  | 'serve_4';

export interface FoodSizeOption {
  id: string;
  nome: string;
  detalhe?: string;
  maxSabores?: number;
  fatias?: number;
  multiplicador: number;
}

export interface FoodExtraOption {
  nome: string;
  preco: number;
}

export interface FoodAddonGroup {
  id: string;
  nome: string;
  obrigatorio: boolean;
  minimo: number;
  maximo: number;
  opcoes: FoodExtraOption[];
}

export interface ItemEstoque {
  firestoreDocId?: string;
  lojaId?: string;
  codigo_barras?: string;
  codigo: string;
  nome: string;
  marca?: string;
  categoria?: string;
  descricao?: string;
  quantidade: number;
  lote: string;
  validade: string;
  preco_custo?: number;
  preco_venda: number;
  foto?: string;
  tipoCadastro?: 'padrao' | 'interno'; // 'interno' para produtos de adega/balcão sem código de barras (espetinhos, doses, etc)
  enviarParaCozinha?: boolean; // Controla explicitamente se o item vai para o KDS / impressora da cozinha
  estoqueIlimitado?: boolean; // Se true, não tem limite de quantidade, sempre permite vender/dar baixa
  exclusivoLoja?: boolean; // Se true, não vai para o catálogo global compartilhado, fica 100% restrito à loja
  variacaoDetalhe?: string; // Cor, Material, Tamanho ou Medida opcional (ex: "Inox • 300ml • Azul")
  isCustomizavel?: boolean;
  tipoFood?: TipoFoodProduto;
  descricaoFood?: string;
  tamanhosFood?: FoodSizeOption[];
  bordasFood?: FoodExtraOption[];
  saboresFood?: string[];
  adicionaisFood?: FoodExtraOption[];
  gruposAdicionaisFood?: FoodAddonGroup[];
  maxAdicionaisGratis?: number;
  regraPrecoMeioAMeio?: RegraPrecoMeioAMeio;
  ordemFood?: number;
  diasDisponiveisFood?: number[]; // 0 = Dom .. 6 = Sab
  horarioInicioFood?: string; // HH:mm
  horarioFimFood?: string; // HH:mm
  precoPorDiaSemanaFood?: Partial<Record<number, number>>;
  tagsAlimentaresFood?: TagAlimentarFood[];
  emPromocaoFood?: boolean;
  precoPromocionalFood?: number;
  promocaoFoodInicio?: string;
  promocaoFoodAte?: string;
  destaqueFood?: boolean;
  ativoFood?: boolean;
  massasFood?: string[];
  estoqueMinimoAlerta?: number;
  ncm?: string;
  cfop?: string;
  csosn?: string;
  cest?: string;
  unidade_medida?: string;
  origem_fiscal?: string;
}

export interface PermissoesLoja {
  caixa: boolean;             // 🛒 PDV & Registro de Vendas
  gestao_caixa: boolean;      // 💵 Turno de Caixa (Abertura, Sangria e Fechamento)
  estoque: boolean;           // 📦 Cadastro & Gestão de Estoque
  usuarios: boolean;          // 👥 Gestão de Operadores de Caixa & Equipe
  relatorios: boolean;        // 📊 Relatórios Financeiros & Vendas
  estorno: boolean;           // ↩️ Estorno & Cancelamento de Vendas
  graficos: boolean;          // 📈 Gráficos & Analytics de Desempenho
  devedores: boolean;         // 💳 Área de Devedores / Caderneta de Fiado
  inteligencia_estoque: boolean; // 💡 Inteligência de Compras & Giro
  ocr_ia: boolean;            // 🤖 Consulta Inteligente OCR / IA com Câmera
  etiquetas: boolean;         // 🏷️ Impressão de Etiquetas de Gôndola
  balanca: boolean;           // ⚖️ Integração & Configuração de Balança Toledo/Filizola
  alertas: boolean;           // 🔔 Alertas de Validade & Reposição
  alertas_whatsapp: boolean;  // 📱 Disparo de Alertas no WhatsApp / E-mail
  baixa_estoque: boolean;     // 🗑️ Baixa Manual & Descarte de Estoque
  exportar_dados: boolean;    // 📥 Exportação de Relatórios (Excel/PDF)
  catalogo_global: boolean;   // 🗂️ Acesso ao Catálogo Global de Produtos
  reimprimir_cupom: boolean;  // 🧾 Reemissão de 2ª Via de Cupom
  manual_ajuda: boolean;      // 📘 Manual de Instruções e Tutoriais
  delivery?: boolean;         // 🛵 Gestão de Pedidos e Delivery Online
  editar_foto_produto_codigo_barras?: boolean; // 🖼️ Permitir editar/trocar a foto de produtos com código de barras já cadastrados
  cadastro_livre_sem_codigo_barras?: boolean;  // 🏠 Permitir cadastro livre com código opcional, geração automática e validade opcional (Utilidades do Lar / Variedades)
}

export type SegmentoLoja = 'adega_bebidas' | 'mercado_mercearia' | 'utilidades_lar' | 'agropecuaria' | 'food_service';

export interface PermissoesOperador {
  // Frente de Caixa & Vendas (PDV)
  vender: boolean;             // 🛒 Realizar Vendas no Caixa
  gestao_caixa: boolean;       // 💵 Abrir/Fechar Turno de Caixa, Suprimento e Sangria
  dar_desconto: boolean;       // 💲 Conceder Desconto na Venda
  alterar_preco: boolean;      // ✏️ Alterar Preço Unitário de Venda
  estornar_venda: boolean;     // ↩️ Estornar / Cancelar Venda com Devolução ao Estoque
  reimprimir_cupom: boolean;   // 🧾 Reemitir / Imprimir 2ª Via do Cupom de Venda
  gerenciar_delivery?: boolean;// 🛵 Aceitar e Despachar Pedidos de Delivery

  // Estoque, Produtos & Catálogo
  cadastrar_produtos: boolean; // 📦 Cadastrar & Editar Produtos e Lotes
  excluir_produtos: boolean;   // ❌ Excluir Produtos / Lotes do Estoque
  baixa_estoque: boolean;      // 🗑️ Dar Baixa Manual em Estoque (Perda / Quebra / Validade)
  catalogo_global: boolean;    // 🗂️ Consultar Catálogo Global Compartilhado

  // Crédito & Fiado
  gerenciar_devedores: boolean;// 💳 Caderneta de Fiado, Limites e Recebimento de Contas

  // Relatórios & Analytics
  ver_relatorios: boolean;     // 📊 Ver Relatórios de Vendas e Faturamento
  ver_graficos: boolean;       // 📈 Ver Gráficos de Desempenho e Horários de Pico
  inteligencia_estoque: boolean; // 💡 Ver Inteligência de Compras e Giro de Estoque
  exportar_relatorios: boolean;// 📥 Exportar / Baixar Relatórios em Excel/CSV/PDF

  // Equipe & Gestão
  gerenciar_equipe: boolean;   // 👥 Cadastrar e Gerenciar Outros Funcionários/Caixas

  // Etiquetas & Balança
  imprimir_etiquetas: boolean; // 🏷️ Gerar e Imprimir Etiquetas de Gôndola
  configurar_balanca: boolean; // ⚖️ Configurar Parâmetros de Balança Pesável EAN-13

  // IA, Scanner & Notificações
  usar_ocr_ia: boolean;        // 🤖 Usar Scanner OCR e Inteligência Artificial com Câmera
  alertas_validade: boolean;   // 🔔 Ver Centro de Alertas e Notificações de Validade
  alertas_whatsapp: boolean;   // 📱 Disparar Alertas de Validade no WhatsApp / E-mail

  // Ajuda & Suporte
  ver_manual_usuario: boolean; // 📘 Acessar Manual de Instruções e Tutoriais

  // Permissões granulares — Módulo Lanches (food_service)
  acessar_mesas?: boolean;
  acessar_cozinha_kds?: boolean;
  acessar_caixa_food?: boolean;
  acessar_admin_food?: boolean;
  configurar_mesas_food?: boolean;
  gerenciar_insumos_food?: boolean;
  gerenciar_promocoes_food?: boolean;
  gerenciar_aparencia_food?: boolean;
  gerenciar_despesas_xml?: boolean;
}

export interface OperadorCaixa {
  id: string;
  lojaId: string;
  nome: string;
  cargo: 'Operador de Caixa' | 'Supervisor' | 'Administrador' | 'Garçom' | 'Cozinha (KDS)';
  cpfOuUsuario: string;
  pinSenha: string;
  senhaHash?: string;
  senhaSalt?: string;
  senhaAlgo?: string;
  senhaHashPbkdf2?: string;
  senhaSaltPbkdf2?: string;
  senhaPbkdf2RefSalt?: string;
  permissoes: PermissoesOperador;
  ativo: boolean;
  dataCadastro?: string;
}

export interface TaxaBairro {
  id: string;
  bairro?: string;
  nome?: string;
  valor?: number;
  taxa?: number;
  tempoEstimado?: string;
  ativo?: boolean;
}

export interface EntregadorDelivery {
  id: string;
  nome: string;
  whatsapp: string;
  veiculo?: string;
  placa?: string;
  ativo?: boolean;
  diaria?: number;
  taxaPorEntrega?: number;
  centralNome?: string;
}

export interface ConfigFiscalLoja {
  habilitado: boolean;
  provedorFiscal?: 'focus_nfe' | 'nuvem_fiscal' | 'fiscal_contora';
  ambiente: 'homologacao' | 'producao';
  tokenFocusNfe?: string;
  nuvemFiscalClientId?: string;
  nuvemFiscalClientSecret?: string;
  fiscalContoraToken?: string;
  fiscalContoraEmpresaId?: string;
  fiscalContoraBaseUrl?: string;
  razaoSocial?: string;
  nomeFantasia?: string;
  inscricaoEstadual?: string;
  regimeTributario?: '1' | '2' | '3' | '4'; // 1=Simples Nacional, 2=Simples Excesso, 3=Regime Normal, 4=MEI
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  municipio?: string;
  codigoMunicipioIbge?: string;
  uf?: string;
  serieNfce?: number;
  proximoNumeroNfce?: number;
  idCsc?: string;
  codigoCsc?: string;
  emitirAutomaticoNoPdv?: boolean;
  ncmPadrao?: string;
  cfopPadrao?: string;
  csosnPadrao?: string;
  unidadePadrao?: string;
  certificadoA1ConfiguradoNaFocus?: boolean;
}

export interface NfceRegistro {
  ref: string;
  status: 'processando_autorizacao' | 'autorizado' | 'erro_autorizacao' | 'cancelado';
  ambiente: 'homologacao' | 'producao';
  numero?: string;
  serie?: string;
  chave?: string;
  danfeUrl?: string;
  xmlUrl?: string;
  qrcodeUrl?: string;
  mensagemSefaz?: string;
  emitidoEm?: string;
}

export interface Supermercado {
  id: string;
  nome: string;
  slug?: string;
  marca?: string;
  logo_url?: string;
  cnpj: string;
  senha: string;
  senhaAdmin?: string;
  senhaHash?: string;
  senhaSalt?: string;
  senhaAlgo?: string;
  senhaHashPbkdf2?: string;
  senhaSaltPbkdf2?: string;
  senhaPbkdf2RefSalt?: string;
  senha_revogada?: boolean;
  endereco?: string;
  cidade?: string;
  telefone?: string;
  status?: 'ativo' | 'bloqueado'; // Bloqueio pelo Dono do App
  motivoBloqueio?: string;
  dataCadastro?: string;
  permissoesLoja?: PermissoesLoja;
  limiteCaixas?: number;       // Limite máximo de Operadores de Caixa (ex: 5)
  limiteSupervisores?: number; // Limite máximo de Supervisores/Admins (ex: 2)
  taxa_entrega?: number;
  tempo_estimado_entrega?: string;
  taxas_bairro?: TaxaBairro[];
  token_admin?: string;        // Token secreto exclusivo do Gerente/Admin da loja
  token_garcom?: string;       // Token secreto exclusivo do Garçom no salão
  token_cozinha?: string;      // Token secreto exclusivo da Cozinha (KDS)
  token_caixa?: string;        // Token secreto exclusivo da Operação do Caixa e Fechamento
  chavePix?: string;           // Chave PIX da loja para QR Code no PDV e Cupom
  permitirVendaSemEstoque?: boolean; // Permite vender e dar baixa no PDV mesmo com estoque zerado (0 un)
  botoesOcultosPdv?: BotaoTopoPdvId[]; // Botões da tela principal do PDV ocultos pelo Admin (mantém menu 3 traços fixo)
  acrescimoHorario?: ConfigAcrescimoHorario; // Acréscimo automático por horário (lojas 24h / madrugada)
  segmentoLoja?: SegmentoLoja; // Segmento da loja definido pelo Dono do App (padrão 'adega_bebidas')
  configFiscal?: ConfigFiscalLoja;
}

export interface ConfigAcrescimoHorario {
  ativo: boolean;
  horaInicio: string; // HH:mm (ex: '22:00')
  horaFim: string;    // HH:mm (ex: '06:00')
  modo: 'todos' | 'por_item';
  percentualGeral: number;
  percentuaisPorItem?: Record<string, number>;
  aplicarNoDelivery?: boolean;
}

export type BotaoTopoPdvId =
  | 'com_codigo'
  | 'balcao'
  | 'notificacoes'
  | 'carrinho'
  | 'delivery'
  | 'painel_lateral'
  | 'camera'
  | 'filtros_tipo'
  | 'trocar_sair';

export interface TemaLoginCampanha {
  ativo: boolean;
  tituloCampanha: string;
  imagemUrl: string;
  corGradienteInicio: string;
  corGradienteFim: string;
  corBotao: string;
  corFundoPagina: string;
  estiloExibicao: 'lado_a_lado' | 'fundo_cheio';
  posicaoCard?: 'centro' | 'esquerda' | 'direita';
  atualizadoEm?: string;
}

export interface GestorRedeLojas {
  id: string;
  nome: string;
  usuario: string;
  lojasPermitidas: string[];
  tokenAcesso: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

export interface SessaoUsuario {
  tipo: 'dona_app' | 'admin_loja' | 'caixa';
  lojaId?: string;
  lojaNome?: string;
  operadorId?: string;
  operadorNome?: string;
  operadorCargo?: string;
  operadorDados?: OperadorCaixa;
  sessaoToken?: string;
  userKey?: string;
  sessaoRegistradaNoServidor?: boolean;
  gestorRedeId?: string;
  gestorRedeNome?: string;
  lojasPermitidas?: string[];
  lojasRedeResumo?: Supermercado[];
}

export interface SessaoAtivaDoc {
  userKey: string;
  sessaoToken: string;
  tipo: 'dona_app' | 'admin_loja' | 'caixa';
  usuarioNome: string;
  lojaId?: string;
  lojaNome?: string;
  operadorId?: string;
  cargo?: string;
  dataLogin: string;
  ultimaAtividade?: string;
  dispositivoInfo?: string;
  revogada?: boolean;
  motivoInvalidacao?: string;
}

export interface ItemCarrinho {
  id: string; // Ex: `${codigo}_${validade}_${lote}`
  codigo: string;
  nome: string;
  marca?: string;
  categoria?: string;
  quantidade: number;
  preco_unitario: number;
  preco_custo?: number;
  subtotal: number;
  lote: string;
  validade: string;
  foto?: string;
  estoqueDisponivel: number;
  tipoCadastro?: 'padrao' | 'interno';
  vaiParaCozinha?: boolean;
  estoqueIlimitado?: boolean;
  detalheCustomizacao?: string;
}

export interface VendaItem {
  codigo: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  preco_custo?: number;
  subtotal: number;
  lote?: string;
  validade?: string;
  foto?: string;
  tipoCadastro?: 'padrao' | 'interno';
  vaiParaCozinha?: boolean;
  estoqueIlimitado?: boolean;
  detalheCustomizacao?: string;
  itensCombo?: ItemComboPromocao[];
  promoId?: string;
}

export interface Venda {
  id: string;
  comandaGrupoId?: string;
  numeroVenda?: number | string;
  lojaId: string;
  data: string; // ISO YYYY-MM-DD
  hora: string; // HH:mm
  timestamp: number;
  operadorId: string;
  operadorNome?: string;
  itens: VendaItem[];
  valorTotal: number;
  total?: number;
  subtotal?: number;
  desconto?: number;
  acrescimo?: number;
  formaPagamento: 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado' | 'outros';
  valorRecebido?: number;
  troco?: number;
  status: 'concluida' | 'estornada';
  dataEstorno?: string;
  operadorEstornoNome?: string;
  motivoEstorno?: string;
  clienteFiadoId?: string;
  clienteFiadoNome?: string;
  origem?: 'balcao' | 'delivery';
  taxaEntrega?: number;
  pedidoDeliveryId?: string;
  cpfNaNota?: string;
  nfce?: NfceRegistro;
}

export interface ItemComanda {
  id: string;
  codigo: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  preco_custo?: number;
  subtotal: number;
  lote?: string;
  validade?: string;
  tipoCadastro?: 'padrao' | 'interno';
  vaiParaCozinha?: boolean;
  estoqueIlimitado?: boolean;
  detalheCustomizacao?: string;
  adicionadoEm: string;
  pedidoLoteId?: string;
  statusCozinhaItem?: 'novo' | 'em_preparo' | 'pronto' | 'entregue' | 'cancelado';
  observacaoItem?: string;
  cancelado?: boolean;
  motivoCancelamento?: string;
  canceladoPor?: string;
  canceladoEm?: string;
}

export interface PagamentoComanda {
  id: string;
  pagador?: string;
  valor: number;
  formaPagamento: 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado';
  clienteFiadoId?: string;
  data: string;
  hora: string;
}

export interface ComandaLocal {
  id: string;
  lojaId: string;
  numeroComanda: number;
  nomeCliente: string;
  mesaOuReferencia?: string;
  telefone?: string;
  status: 'aberta' | 'fechada' | 'cancelada';
  itens: ItemComanda[];
  pagamentos: PagamentoComanda[];
  qtdPessoasDivisao?: number;
  desconto?: number;
  motivoDesconto?: string;
  taxaServico?: number;
  aplicarTaxaServico?: boolean;
  arquivada?: boolean;
  valorTotal: number;
  valorPago: number;
  abertaEm: string;
  fechadaEm?: string;
  operadorAbertura?: string;
  garcomNome?: string;
  vendaIdGerada?: string;
  statusCozinha?: 'novo' | 'em_preparo' | 'pronto' | 'entregue';
  pedindoConta?: boolean;
  observacaoCozinha?: string;
}

export interface ItemOrcamento {
  codigo: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  preco_custo?: number;
  variacaoDetalhe?: string;
  tipoCadastro?: 'padrao' | 'interno';
  vaiParaCozinha?: boolean;
  estoqueIlimitado?: boolean;
  detalheCustomizacao?: string;
}

export type StatusOrcamento = 'aberto' | 'convertido' | 'cancelado';

export interface Orcamento {
  id: string;
  lojaId: string;
  numero: number;
  nomeCliente: string;
  telefone?: string;
  observacao?: string;
  status: StatusOrcamento;
  itens: ItemOrcamento[];
  subtotal: number;
  desconto: number;
  valorTotal: number;
  criadoEm: number; // epoch ms
  atualizadoEm: number; // epoch ms
  validoAte?: string; // YYYY-MM-DD
  operadorNome?: string;
  vendaIdGerada?: string;
  convertidoEm?: number;
}

export interface CompraFiadoItem {
  codigo: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
}

export interface CompraFiado {
  id: string; // ID único da compra
  vendaId: string;
  data: string; // YYYY-MM-DD
  hora: string; // HH:mm
  timestamp: number;
  valorTotal: number;
  valorPago: number; // Abatimentos aplicados
  saldoRestante: number;
  itens: CompraFiadoItem[];
  operadorNome: string;
  status: 'pendente' | 'parcial' | 'quitada';
}

export interface PagamentoFiado {
  id: string;
  data: string; // YYYY-MM-DD
  hora: string; // HH:mm
  timestamp: number;
  valorPago: number;
  formaPagamento: 'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito';
  operadorNome: string;
  saldoAnterior: number;
  saldoRestante: number;
  observacao?: string;
}

export interface ClienteDevedor {
  id: string;
  lojaId: string;
  nome: string;
  cpfOuCnpj?: string;
  telefone?: string;
  endereco?: string;
  observacoes?: string;
  limiteFiado?: number; // Ex: 500.00 (0 ou undefined = sem limite)
  dataCadastro: string; // YYYY-MM-DD
  saldoDevedorTotal: number; // Valor acumulado que ainda deve
  compras: CompraFiado[];
  pagamentos: PagamentoFiado[];
  ativo: boolean;
}

export interface MovimentacaoCaixa {
  id: string;
  lojaId: string;
  sessaoId: string;
  tipo: 'suprimento' | 'sangria' | 'venda' | 'estorno';
  formaPagamento?: 'dinheiro' | 'pix' | 'cartao_credito' | 'cartao_debito';
  valor: number;
  descricao: string;
  operadorId: string;
  operadorNome: string;
  dataHora: string;
}

export interface SessaoCaixaTurno {
  id: string;
  lojaId: string;
  operadorId: string;
  operadorNome: string;
  dataAbertura: string;
  horaAbertura: string;
  timestampAbertura?: number;
  status: 'aberto' | 'fechado';
  valorInicialSuprimento: number;
  dataFechamento?: string;
  horaFechamento?: string;
  timestampFechamento?: number;
  // Valores informados pelo operador na conferência cega
  valorDinheiroInformado?: number;
  valorCartaoInformado?: number;
  valorPixInformado?: number;
  valorTotalInformado?: number;
  // Valores calculados pelo sistema
  valorDinheiroEsperado?: number;
  valorCartaoEsperado?: number;
  valorPixEsperado?: number;
  valorFiadoEsperado?: number;
  valorTotalVendasTurno?: number;
  valorTotalEsperadoGeral?: number; // Fundo + Suprimentos - Sangrias + Todas as Vendas (Dinheiro + Cartão + Pix)
  // Balanço e divergências
  diferencaDinheiro?: number; // positivo = sobra, negativo = falta
  diferencaCartao?: number;
  diferencaPix?: number;
  diferencaTotalGeral?: number;
  observacoesFechamento?: string;
}

export interface CredenciaisDonoApp {
  usuario: string;
  senha: string;
  senhaHash?: string;
  senhaSalt?: string;
  nomeExibicao?: string;
  dataAtualizacao?: string;
}

export interface TermoConcordanciaRegistro {
  id: string;
  usuarioId: string;
  usuarioNome: string;
  perfil: string;
  lojaId?: string;
  lojaNome?: string;
  dataAceite: string;
  horaAceite: string;
  timestamp: number;
  versaoTermo: string;
  aceitou: boolean;
}

export interface LogAuditoria {
  id: string;
  lojaId: string;
  operadorId: string;
  operadorNome: string;
  acao: string;
  detalhes: string;
  dataHora: string;
}

export const PERMISSOES_LOJA_PADRAO: PermissoesLoja = {
  caixa: true,
  gestao_caixa: true,
  estoque: true,
  usuarios: true,
  relatorios: true,
  estorno: true,
  graficos: true,
  devedores: true,
  inteligencia_estoque: true,
  ocr_ia: true,
  etiquetas: true,
  balanca: true,
  alertas: true,
  alertas_whatsapp: true,
  baixa_estoque: true,
  exportar_dados: true,
  catalogo_global: true,
  reimprimir_cupom: true,
  manual_ajuda: true,
  delivery: true,
  editar_foto_produto_codigo_barras: false,
};

export const PERMISSOES_CAIXA_PADRAO: PermissoesOperador = {
  vender: true,
  gestao_caixa: true,
  dar_desconto: false,
  alterar_preco: false,
  estornar_venda: false,
  reimprimir_cupom: true,
  gerenciar_delivery: true,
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
  acessar_mesas: true,
  acessar_cozinha_kds: true,
  acessar_caixa_food: true,
  acessar_admin_food: false,
  configurar_mesas_food: false,
  gerenciar_insumos_food: false,
  gerenciar_promocoes_food: false,
  gerenciar_aparencia_food: false,
  gerenciar_despesas_xml: false,
};

export const PERMISSOES_ADMIN_PADRAO: PermissoesOperador = {
  vender: true,
  gestao_caixa: true,
  dar_desconto: true,
  alterar_preco: true,
  estornar_venda: true,
  reimprimir_cupom: true,
  gerenciar_delivery: true,
  cadastrar_produtos: true,
  excluir_produtos: true,
  baixa_estoque: true,
  catalogo_global: true,
  gerenciar_devedores: true,
  ver_relatorios: true,
  ver_graficos: true,
  inteligencia_estoque: true,
  gerenciar_equipe: true,
  imprimir_etiquetas: true,
  configurar_balanca: true,
  usar_ocr_ia: true,
  alertas_validade: true,
  alertas_whatsapp: true,
  exportar_relatorios: true,
  ver_manual_usuario: true,
  acessar_mesas: true,
  acessar_cozinha_kds: true,
  acessar_caixa_food: true,
  acessar_admin_food: true,
  configurar_mesas_food: true,
  gerenciar_insumos_food: true,
  gerenciar_promocoes_food: true,
  gerenciar_aparencia_food: true,
  gerenciar_despesas_xml: true,
};

// ==========================================
// ESTRUTURA DO DELIVERY ONLINE
// ==========================================

export type CorBannerPromoId =
  | 'verde'
  | 'vermelho'
  | 'azul'
  | 'roxo'
  | 'laranja'
  | 'preto'
  | 'dourado';

export interface ItemComboPromocao {
  codigo: string;
  nome: string;
  quantidade: number;
}

export interface PromocaoBannerDelivery {
  id: string;
  ativo: boolean;
  selo?: string;
  titulo: string;
  subtitulo?: string;
  precoPromocional: number;
  precoOriginal?: number;
  imagemUrl?: string;
  corFundo?: CorBannerPromoId;
  exibicao?: 'banner' | 'carrossel';
  codigoProdutoVinculado?: string;
  itensCombo?: ItemComboPromocao[];
  quantidadeDisponivel?: number;
  quantidadeVendida?: number;
  dataInicio?: string;
  dataFim?: string;
}

export interface FoodMesaConfig {
  numero: number;
  capacidade: number;
  localizacao: string;
  reservada?: boolean;
  reservaNome?: string;
  reservaHorario?: string;
}

export interface IngredienteFood {
  id: string;
  nome: string;
  codigo?: string;
  categoria: string;
  quantidade: number;
  unidade: string;
  estoqueMinimo: number;
  custoUnitario?: number;
  localArmazenamento?: string;
  observacoes?: string;
  atualizadoEm: string;
}

export interface CancelamentoAuditFood {
  id: string;
  dataHora: string;
  mesaOuPedido: string;
  nomeItem: string;
  valorEstornado: number;
  motivo: string;
  operador: string;
}

export interface HorarioDiaSemanaDelivery {
  aberto: boolean;
  abertura: string; // HH:mm
  fechamento: string; // HH:mm
  pausaInicio?: string; // HH:mm
  pausaFim?: string; // HH:mm
}

export interface CupomDescontoDelivery {
  id: string;
  codigo: string;
  descricao?: string;
  ativo: boolean;
  tipo: 'percentual' | 'valor_fixo' | 'frete_gratis';
  valor: number;
  valorMinimoPedido?: number;
  apenasPrimeiroPedido?: boolean;
  limiteUsoPorCliente?: number;
  limiteUsoTotal?: number;
  usosAtuais?: number;
  dataInicio?: string;
  dataFim?: string;
  diasSemana?: number[]; // 0 = Dom .. 6 = Sab
}

export interface ConfigCashbackDelivery {
  ativo: boolean;
  percentual: number;
  valorMinimoPedido?: number;
  percentualMaximoUsoPedido?: number;
}

export interface SaldoCashbackCliente {
  saldo: number;
  atualizadoEm: string;
  nome?: string;
  totalPedidos?: number;
}

export interface RegraCompreGanheDelivery {
  id: string;
  ativo: boolean;
  titulo: string;
  tipo: 'desconto_progressivo' | 'brinde_acima_valor';
  valorMinimo: number;
  descontoPercentual?: number;
  brindeNome?: string;
}

export interface FaixaTaxaKmDelivery {
  id: string;
  ateKm: number;
  taxa: number;
  tempoEstimado?: string;
}

export interface PromocaoCategoriaFood {
  ativo: boolean;
  textoFaixa?: string;
  descontoPercentual?: number;
}

export interface ChamadoGarcomMesa {
  id: string;
  mesaNumero: number;
  tipo: 'garcom' | 'conta';
  clienteNome?: string;
  observacao?: string;
  criadoEm: string;
  timestamp: number;
  status: 'pendente' | 'atendido';
}

export interface AvaliacaoPedidoDelivery {
  id: string;
  pedidoId: string;
  numeroPedido: number;
  clienteNome: string;
  clienteTelefone?: string;
  nota: number; // 1..5
  comentario?: string;
  criadoEm: string;
  timestamp: number;
}

export interface ConfiguracaoDelivery {
  ativo: boolean;
  extensaoContratada?: boolean; // Controlado pela Dona do App (Extensão Paga do PDV) // Loja aberta para delivery
  raioMaximoKm: number; // Raio em km atendido (ex: 7)
  taxaEntregaFixa: number; // Taxa padrão em R$ (ex: 6.90)
  taxaPorKm?: number; // Opcional adicional por km
  tempoMinimoMinutos: number; // Ex: 25
  tempoMaximoMinutos: number; // Ex: 45
  valorMinimoPedido: number; // Ex: 20.00
  pedidoMinimo?: number; // Alias para compatibilidade
  tempoMedioMinutos?: number; // Alias para compatibilidade
  aceitaPix?: boolean;
  aceitaCartaoEntrega?: boolean;
  aceitaDinheiro?: boolean;
  horarioAbertura?: string;
  horarioFechamento?: string;
  diasFuncionamentoTexto?: string;
  instagramLoja?: string;
  descricaoSobreLoja?: string;
  aberturaForcadaAte?: number;
  mensagemBoasVindas?: string;
  chavePix?: string; // Chave PIX da loja para pagamento
  telefoneContatoLoja?: string;
  promocoesBanner?: PromocaoBannerDelivery[];
  repeticoesAlerta?: number; // Quantidade de repetições do toque do sino (1 a 10, ou 99 para contínuo)
  aceitarAutomatico?: boolean; // Aceita o pedido automaticamente movendo para 'em_separacao' e abatendo estoque
  imprimirAutomatico?: boolean; // Imprime cupom/comanda automaticamente na impressora térmica ao chegar novo pedido
  larguraImpressao?: '80mm' | '58mm';
  qtdMesasFood?: number;
  tamanhosFoodPadrao?: FoodSizeOption[];
  bordasFoodPadrao?: FoodExtraOption[];
  massasFoodPadrao?: string[];
  adicionaisFoodPadrao?: FoodExtraOption[];
  mesasFoodConfig?: FoodMesaConfig[];
  logoCardapioUrl?: string;
  capaCardapioUrl?: string;
  tipoCapaCardapio?: 'cor' | 'imagem';
  corCapaCardapio?: string;
  corBannerPromocoes?: string;
  ingredientesFood?: IngredienteFood[];
  cancelamentosAuditFood?: CancelamentoAuditFood[];
  rankingMaisPedidos?: Array<{
    codigo: string;
    nome: string;
    quantidade: number;
  }>;
  tokenGarcomFood?: string;
  tokenCozinhaFood?: string;
  tokenCaixaFood?: string;
  enderecoLoja?: {
    rua: string;
    numero: string;
    bairro: string;
    cidade: string;
    cep?: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  taxasBairro?: TaxaBairro[];
  entregadores?: EntregadorDelivery[];
  codigosOcultosCardapio?: string[];
  permitirVendaSemEstoque?: boolean; // Espelho operacional por loja para sincronização em tempo real com operadores de caixa
  botoesOcultosPdv?: BotaoTopoPdvId[]; // Espelho operacional dos botões ocultos no PDV
  acrescimoHorario?: ConfigAcrescimoHorario; // Espelho operacional do acréscimo por horário (24h / madrugada)
  horariosPorDia?: Partial<Record<number, HorarioDiaSemanaDelivery>>;
  cuponsDesconto?: CupomDescontoDelivery[];
  cashbackConfig?: ConfigCashbackDelivery;
  saldosCashbackClientes?: Record<string, SaldoCashbackCliente>;
  regrasCompreGanhe?: RegraCompreGanheDelivery[];
  faixasTaxaKm?: FaixaTaxaKmDelivery[];
  ordemCategoriasFood?: string[];
  categoriasPersonalizadasFood?: string[];
  promocoesCategoriaFood?: Record<string, PromocaoCategoriaFood>;
  chamadosGarcomFood?: ChamadoGarcomMesa[];
  avaliacoesDeliveryFood?: AvaliacaoPedidoDelivery[];
  tempoAlertaSemAceiteMinutos?: number;
  cancelarAutoSemAceiteMinutos?: number;
  permitirConsumoLocalCardapio?: boolean;
  permitirAgendamentoPedido?: boolean;
  regraPrecoMeioAMeioPadrao?: RegraPrecoMeioAMeio;
}

export interface ItemPedidoDelivery {
  codigo: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  preco_custo?: number;
  subtotal: number;
  foto?: string;
  gelado?: boolean; // Tag característica de bebida trincando de gelada
  lote?: string;
  validade?: string;
  itensCombo?: ItemComboPromocao[];
  promoId?: string;
}

export type StatusPedidoDelivery =
  | 'pendente'          // Novo pedido aguardando a loja aceitar
  | 'em_separacao'      // Loja aceitou, separando produtos
  | 'pronto'            // Pronto para retirada ou envio
  | 'saiu_para_entrega' // Com o entregador/motoboy a caminho
  | 'entregue'          // Finalizado com validação de PIN / Retirado
  | 'cancelado';        // Recusado ou cancelado

export interface PedidoDelivery {
  id: string; // Ex: del_1042
  numeroPedido: number; // Ex: 1042
  lojaId: string;
  data: string; // YYYY-MM-DD
  hora: string; // HH:mm
  timestamp: number;
  cliente: {
    nome: string;
    telefone: string; // WhatsApp
    cpf?: string;
    maior18AnosConfirmado: boolean;
  };
  enderecoEntrega: {
    logradouro: string;
    numero: string;
    complemento?: string;
    bairro: string;
    cidade: string;
    referencia?: string;
    cep?: string;
    latitude?: number;
    longitude?: number;
    precisao?: number;
  };
  itens: ItemPedidoDelivery[];
  subtotal: number;
  taxaEntrega: number;
  valorTotal: number;
  formaPagamento: 'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro';
  pagamentoConfirmado?: boolean; // true quando o lojista confirma que o PIX já foi pago (motoboy não deve cobrar)
  trocoPara?: number;
  status: StatusPedidoDelivery;
  tipo_pedido?: 'delivery' | 'retirada' | 'mesa';
  mesaNumero?: string;
  atendenteNome?: string;
  observacao?: string;
  codigoEntregaPin: string; // Ex: '491208' (PIN de 6 dígitos para confirmação de entrega segura)
  pinTamanho?: number;
  tentativasPinEntrega?: number;
  pinBloqueado?: boolean;
  motivoCancelamento?: string;
  dataFinalizacao?: string;
  horaFinalizacao?: string;
  entregadorNome?: string;
  motoboyToken?: string;
  motoboyTokenExpiraEm?: number;
  chegouAoEndereco?: boolean;
  chegouAoEnderecoTimestamp?: number;
  entregueEmTimestamp?: number;
}

export type TipoDespesaLoja = 'boleto' | 'despesa';

export type CategoriaDespesaLoja =
  | 'fornecedor_mercadoria'
  | 'aluguel'
  | 'energia_agua_internet'
  | 'salarios_equipe'
  | 'impostos_taxas'
  | 'manutencao_equipamentos'
  | 'frete_entregas'
  | 'outros';

export type StatusDespesaLoja = 'pendente' | 'pago';

export type FormaPagamentoDespesa =
  | 'pix'
  | 'boleto'
  | 'dinheiro'
  | 'cartao'
  | 'transferencia';

export interface DespesaLoja {
  id: string;
  lojaId: string;
  tipo: TipoDespesaLoja;
  descricao: string;
  categoria: CategoriaDespesaLoja;
  fornecedor?: string;
  valor: number;
  dataVencimento: string; // YYYY-MM-DD
  status: StatusDespesaLoja;
  dataPagamento?: string; // YYYY-MM-DD
  formaPagamento?: FormaPagamentoDespesa;
  codigoBoleto?: string;
  numeroDocumento?: string;
  parcelaAtual?: number;
  totalParcelas?: number;
  grupoParcelamentoId?: string;
  diasAvisoAntecipado?: number; // Padrão 1 (avisa 1 dia antes e no dia do vencimento)
  fotoBoleto?: string;
  fotoBoletoNome?: string;
  observacao?: string;
  criadoEm: number;
  atualizadoEm: number;
  criadoPor?: string;
  pagoPor?: string;
}

// ============================================================================
// CONSTANTES E HELPERS DE LINKS EXCLUSIVOS & TOKENS DE SEGURANÇA
// ============================================================================

const CHAVE_MASTER_TOKEN_LOCAL = 'master_portal_token_ativo_v2';

export function gerarTokenAleatorioSeguro(bytes = 12): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint8Array(bytes);
    window.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let out = '';
  for (let i = 0; i < bytes * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

export function obterMasterPortalToken(): string {
  if (typeof window !== 'undefined') {
    try {
      const salvo = localStorage.getItem(CHAVE_MASTER_TOKEN_LOCAL);
      if (salvo && salvo.startsWith('mst_') && salvo.length >= 20) {
        return salvo;
      }
      const novo = `mst_${gerarTokenAleatorioSeguro(16)}`;
      localStorage.setItem(CHAVE_MASTER_TOKEN_LOCAL, novo);
      return novo;
    } catch {}
  }
  return `mst_${gerarTokenAleatorioSeguro(16)}`;
}

export function rotacionarMasterPortalToken(): string {
  const novo = `mst_${gerarTokenAleatorioSeguro(16)}`;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CHAVE_MASTER_TOKEN_LOCAL, novo);
    } catch {}
  }
  return novo;
}

export function validarMasterPortalToken(tokenRecebido: string | null | undefined): boolean {
  if (!tokenRecebido || typeof tokenRecebido !== 'string') return false;
  const esperado = obterMasterPortalToken();
  return tokenRecebido.trim() === esperado;
}

export const MASTER_PORTAL_TOKEN = obterMasterPortalToken();

export function normalizarSlugLoja(nomeOuId: string): string {
  const limpo = (nomeOuId || 'loja-centro')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return limpo || 'loja-centro';
}

export function obterSlugCanonicoLoja(
  loja: Pick<Supermercado, 'id' | 'nome' | 'slug'> | null | undefined,
  fallbackId?: string
): string {
  if (loja?.nome?.trim()) {
    return normalizarSlugLoja(loja.nome.trim());
  }
  if (loja?.slug?.trim()) {
    return normalizarSlugLoja(loja.slug.trim());
  }
  if (loja?.id?.trim()) {
    return normalizarSlugLoja(loja.id.trim());
  }
  if (fallbackId?.trim()) {
    return normalizarSlugLoja(fallbackId.trim());
  }
  return 'loja-centro';
}

export function obterPrefixoIdentificadorLoja(
  loja: Pick<Supermercado, 'id' | 'nome' | 'slug'>
): string {
  const slugBase = obterSlugCanonicoLoja(loja);
  const partes = slugBase.split('-').filter((p) => p && p !== 'loja' && p !== 'supermercado');
  return (partes[0] || slugBase.split('-')[0] || 'centro').slice(0, 10);
}

export function tokenPertenceAoNomeAtualLoja(
  loja: Pick<Supermercado, 'id' | 'nome' | 'slug' | 'token_admin'> | null | undefined
): boolean {
  if (!loja?.token_admin || typeof loja.token_admin !== 'string') return false;
  const prefixoEsperado = `adm_${obterPrefixoIdentificadorLoja(loja)}_`;
  return loja.token_admin.trim().startsWith(prefixoEsperado);
}

export function garantirTokensLoja(loja: Supermercado, forcarNovoRandom = false): Supermercado {
  const slugCanonico = obterSlugCanonicoLoja(loja);
  const identificadorCurto = obterPrefixoIdentificadorLoja(loja);

  const gerarSufixo = () => gerarTokenAleatorioSeguro(10);

  return {
    ...loja,
    slug: forcarNovoRandom
      ? slugCanonico
      : loja.slug
        ? normalizarSlugLoja(loja.slug)
        : slugCanonico,
    token_admin:
      !forcarNovoRandom && loja.token_admin
        ? loja.token_admin
        : `adm_${identificadorCurto}_${gerarSufixo()}`,
    token_garcom:
      !forcarNovoRandom && loja.token_garcom
        ? loja.token_garcom
        : `gar_${identificadorCurto}_${gerarSufixo()}`,
    token_cozinha:
      !forcarNovoRandom && loja.token_cozinha
        ? loja.token_cozinha
        : `coz_${identificadorCurto}_${gerarSufixo()}`,
    token_caixa:
      !forcarNovoRandom && loja.token_caixa
        ? loja.token_caixa
        : `cx_${identificadorCurto}_${gerarSufixo()}`,
  };
}

export function obterLinksExclusivosLoja(lojaInput: Supermercado, originOverride?: string) {
  const loja = garantirTokensLoja(lojaInput);
  const origin =
    originOverride ||
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://seusite.com/');
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin;
  const slug = encodeURIComponent(obterSlugCanonicoLoja(loja));

  return {
    cardapio: `${base}/?loja=${slug}`,
    admin: `${base}/?loja=${slug}&painel=admin&token=${encodeURIComponent(loja.token_admin!)}`,
    garcom: `${base}/?loja=${slug}&painel=garcom&token=${encodeURIComponent(loja.token_garcom!)}`,
    cozinha: `${base}/?loja=${slug}&painel=cozinha&token=${encodeURIComponent(loja.token_cozinha!)}`,
    caixa: `${base}/?loja=${slug}&painel=caixa&token=${encodeURIComponent(loja.token_caixa!)}`,
    tokens: {
      token_admin: loja.token_admin!,
      token_garcom: loja.token_garcom!,
      token_cozinha: loja.token_cozinha!,
      token_caixa: loja.token_caixa!,
    },
  };
}

export function obterLinkPortalMaster(originOverride?: string): string {
  const origin =
    originOverride ||
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://seusite.com/');
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin;
  return `${base}/?portal=master&token=${encodeURIComponent(obterMasterPortalToken())}`;
}

