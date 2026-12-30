import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Camera,
  Check,
  CheckSquare,
  Clock,
  Edit3,
  Flame,
  ImageOff,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ConfiguracaoDelivery,
  FoodAddonGroup,
  FoodExtraOption,
  FoodSizeOption,
  ItemEstoque,
  PromocaoCategoriaFood,
  RegraPrecoMeioAMeio,
  TagAlimentarFood,
  TipoFoodProduto,
} from '../types';
import { comprimirImagemParaArmazenamento } from '../lib/imageCompressor';
import {
  consultarProdutoBomJawaKitPorCodigo,
  consultarSI5GlobalCascata,
} from '../lib/bomJawaKitApi';
import { materializarFotoProdutoParaBanco } from '../lib/produtoFotoBanco';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';
import {
  ehProdutoBebidaFood,
  produtoVaiParaCozinha,
} from '../utils/foodCozinhaUtils';
import { DIAS_SEMANA_CURTO } from '../utils/deliveryHorarios';
import { TAGS_ALIMENTARES_CATALOGO } from '../utils/foodPromocoesAvancadasUtils';

const PRESETS_GRUPOS_ADICIONAIS: FoodAddonGroup[] = [
  {
    id: 'grp_ponto_carne',
    nome: 'Ponto da Carne',
    obrigatorio: true,
    minimo: 1,
    maximo: 1,
    opcoes: [
      { nome: 'Mal passada', preco: 0 },
      { nome: 'Ao ponto', preco: 0 },
      { nome: 'Bem passada', preco: 0 },
    ],
  },
  {
    id: 'grp_molhos',
    nome: 'Escolha o Molho',
    obrigatorio: false,
    minimo: 0,
    maximo: 2,
    opcoes: [
      { nome: 'Maionese da casa', preco: 0 },
      { nome: 'Barbecue', preco: 0 },
      { nome: 'Cheddar cremoso', preco: 3.5 },
      { nome: 'Alho especial', preco: 2.0 },
    ],
  },
  {
    id: 'grp_acai_frutas',
    nome: 'Frutas (Grátis até 3)',
    obrigatorio: false,
    minimo: 0,
    maximo: 3,
    opcoes: [
      { nome: 'Banana', preco: 0 },
      { nome: 'Morango', preco: 0 },
      { nome: 'Kiwi', preco: 0 },
      { nome: 'Uva', preco: 0 },
    ],
  },
  {
    id: 'grp_bebida_combo',
    nome: 'Bebida do Combo',
    obrigatorio: true,
    minimo: 1,
    maximo: 1,
    opcoes: [
      { nome: 'Coca-Cola Lata', preco: 0 },
      { nome: 'Guaraná Lata', preco: 0 },
      { nome: 'Água sem Gás', preco: 0 },
      { nome: 'Suco Natural 300ml', preco: 3.0 },
    ],
  },
];

function paraInputDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatarDataHoraCurtaPtBr(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isPromocaoFoodAgendada(item: ItemEstoque, agoraMs = Date.now()): boolean {
  if (!item.emPromocaoFood) return false;
  const precoPromo = Number(item.precoPromocionalFood || 0);
  if (!Number.isFinite(precoPromo) || precoPromo <= 0) return false;
  if (!item.promocaoFoodInicio) return false;
  const inicioMs = new Date(item.promocaoFoodInicio).getTime();
  if (!Number.isFinite(inicioMs) || inicioMs <= agoraMs) return false;
  if (item.promocaoFoodAte) {
    const expMs = new Date(item.promocaoFoodAte).getTime();
    if (Number.isFinite(expMs) && expMs <= inicioMs) return false;
  }
  return true;
}

export function isPromocaoFoodAtiva(item: ItemEstoque, agoraMs = Date.now()): boolean {
  if (!item.emPromocaoFood) return false;
  const precoPromo = Number(item.precoPromocionalFood || 0);
  if (!Number.isFinite(precoPromo) || precoPromo <= 0) return false;
  if (item.promocaoFoodInicio) {
    const inicioMs = new Date(item.promocaoFoodInicio).getTime();
    if (Number.isFinite(inicioMs) && agoraMs < inicioMs) return false;
  }
  if (!item.promocaoFoodAte) return true;
  const exp = new Date(item.promocaoFoodAte).getTime();
  return Number.isFinite(exp) ? exp > agoraMs : true;
}

export function obterPrecoEfetivoFood(item: ItemEstoque, agora: Date = new Date()): number {
  if (isPromocaoFoodAtiva(item, agora.getTime())) {
    return Number(item.precoPromocionalFood || item.preco_venda || 0);
  }
  const precoDiaRaw = item.precoPorDiaSemanaFood?.[agora.getDay()];
  const precoDia = Number(precoDiaRaw);
  if (Number.isFinite(precoDia) && precoDia > 0) {
    return precoDia;
  }
  return Number(item.preco_venda || 0);
}

function formatarTempoRestantePromo(ateIso?: string): string {
  if (!ateIso) return 'Ativa';
  const diffMs = new Date(ateIso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Expirada';
  const totalMin = Math.floor(diffMs / 60000);
  if (totalMin < 60) return `${Math.max(1, totalMin)}m restantes`;
  const horas = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (horas >= 24) {
    const dias = Math.floor(horas / 24);
    const remH = horas % 24;
    return remH > 0 ? `${dias}d ${remH}h restantes` : `${dias}d restantes`;
  }
  return mins > 0 ? `${horas}h ${mins}m restantes` : `${horas}h restantes`;
}

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

const TAMANHOS_PADRAO_PIZZA: FoodSizeOption[] = [
  { id: 'P', nome: 'Broto (4f)', detalhe: '4 fatias', maxSabores: 1, multiplicador: 0.7 },
  { id: 'M', nome: 'Média (6f)', detalhe: '6 fatias', maxSabores: 2, multiplicador: 0.85 },
  { id: 'G', nome: 'Grande (8f)', detalhe: '8 fatias', maxSabores: 2, multiplicador: 1 },
  { id: 'GG', nome: 'Gigante (12f)', detalhe: '12 fatias', maxSabores: 3, multiplicador: 1.35 },
];

const TAMANHOS_PADRAO_ACAI: FoodSizeOption[] = [
  { id: '300', nome: 'Copo 300ml', detalhe: 'Individual', maxSabores: 1, multiplicador: 1 },
  { id: '500', nome: 'Copo 500ml', detalhe: 'Médio', maxSabores: 1, multiplicador: 1.35 },
  { id: '700', nome: 'Copo 700ml', detalhe: 'Grande', maxSabores: 1, multiplicador: 1.7 },
  { id: '1L', nome: 'Barca 1 Litro', detalhe: 'Para dividir', maxSabores: 1, multiplicador: 2.3 },
];

const TAMANHOS_PADRAO_BURGER: FoodSizeOption[] = [
  { id: 'S', nome: 'Simples (1 carne)', detalhe: 'Padrão', maxSabores: 1, multiplicador: 1 },
  { id: 'D', nome: 'Duplo (2 carnes)', detalhe: '+1 carne', maxSabores: 1, multiplicador: 1.35 },
  { id: 'C', nome: 'Combo (+Batata/Refri)', detalhe: 'Completo', maxSabores: 1, multiplicador: 1.5 },
];

const BORDAS_PADRAO: FoodExtraOption[] = [
  { nome: 'Sem borda', preco: 0 },
  { nome: 'Borda Catupiry', preco: 8 },
  { nome: 'Borda Cheddar', preco: 8 },
  { nome: 'Borda Chocolate', preco: 10 },
  { nome: 'Borda Vulcão Catupiry', preco: 14 },
];

const ADICIONAIS_PADRAO_SALGADO: FoodExtraOption[] = [
  { nome: 'Bacon extra', preco: 5 },
  { nome: 'Cheddar cremoso', preco: 4 },
  { nome: 'Catupiry extra', preco: 5 },
  { nome: 'Mussarela extra', preco: 6 },
  { nome: 'Ovo', preco: 2.5 },
  { nome: 'Azeitona', preco: 3 },
];

const ADICIONAIS_PADRAO_ACAI: FoodExtraOption[] = [
  { nome: 'Leite em pó (Ninho)', preco: 0 },
  { nome: 'Granola', preco: 0 },
  { nome: 'Paçoca', preco: 0 },
  { nome: 'Banana', preco: 0 },
  { nome: 'Morango', preco: 4 },
  { nome: 'Nutella', preco: 6 },
  { nome: 'Leite Condensado', preco: 2 },
  { nome: 'Creme de Ninho', preco: 4 },
];

const MASSAS_PADRAO: string[] = [
  'Tradicional',
  'Fina Crocante',
  'Pan (Grossa)',
  'Integral',
];

const CATEGORIAS_FOOD = [
  'Pizzas',
  'Hambúrgueres & Lanches',
  'Açaí & Sobremesas',
  'Porções & Petiscos',
  'Bebidas',
  'Cafés',
];

export interface FoodCatalogoAdminPanelProps {
  estoque: ItemEstoque[];
  somenteModal?: boolean;
  modalAbertoExterno?: boolean;
  tamanhosLoja?: FoodSizeOption[];
  bordasLoja?: FoodExtraOption[];
  massasLoja?: string[];
  adicionaisLoja?: FoodExtraOption[];
  ordemCategoriasFood?: string[];
  categoriasPersonalizadasFood?: string[];
  promocoesCategoriaFood?: Record<string, PromocaoCategoriaFood>;
  regraPrecoMeioAMeioPadrao?: RegraPrecoMeioAMeio;
  onAtualizarConfigCatalogoFood?: (patch: Partial<ConfiguracaoDelivery>) => void;
  onFecharModalExterno?: () => void;
  onAbrirModalExterno?: () => void;
  onSalvarProdutoFood: (item: ItemEstoque, editandoCodigo?: string) => Promise<void> | void;
  onExcluirProdutoFood: (item: ItemEstoque, pularConfirmacao?: boolean) => Promise<void> | void;
}

export const FoodCatalogoAdminPanel: React.FC<FoodCatalogoAdminPanelProps> = ({
  estoque,
  somenteModal = false,
  modalAbertoExterno,
  tamanhosLoja,
  bordasLoja,
  massasLoja,
  adicionaisLoja,
  ordemCategoriasFood,
  categoriasPersonalizadasFood,
  promocoesCategoriaFood,
  regraPrecoMeioAMeioPadrao,
  onAtualizarConfigCatalogoFood,
  onFecharModalExterno,
  onAbrirModalExterno,
  onSalvarProdutoFood,
  onExcluirProdutoFood,
}) => {
  const [modalInternoAberto, setModalInternoAberto] = useState(false);
  const modalAberto = modalAbertoExterno !== undefined ? modalAbertoExterno : modalInternoAberto;

  const abrirModal = () => {
    if (onAbrirModalExterno) onAbrirModalExterno();
    else setModalInternoAberto(true);
  };

  const fecharModal = () => {
    if (onFecharModalExterno) onFecharModalExterno();
    else setModalInternoAberto(false);
  };

  const [editandoItem, setEditandoItem] = useState<ItemEstoque | null>(null);
  const [prodNome, setProdNome] = useState('');
  const [prodCategoria, setProdCategoria] = useState('Pizzas');
  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState('');
  const [categoriasCriadasSessao, setCategoriasCriadasSessao] = useState<string[]>([]);
  const [prodPreco, setProdPreco] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImagem, setProdImagem] = useState('');

  const [permitirTamanhos, setPermitirTamanhos] = useState(true);
  const [tamanhosSel, setTamanhosSel] = useState<string[]>(['P', 'M', 'G', 'GG']);
  const [permitirBordas, setPermitirBordas] = useState(true);
  const [bordasSel, setBordasSel] = useState<string[]>(BORDAS_PADRAO.map((b) => b.nome));
  const [permitirMassas, setPermitirMassas] = useState(true);
  const [massasSel, setMassasSel] = useState<string[]>(MASSAS_PADRAO);
  const [permitirAdicionais, setPermitirAdicionais] = useState(false);
  const [adicionaisSel, setAdicionaisSel] = useState<string[]>([]);
  const [maxAdicionaisGratisForm, setMaxAdicionaisGratisForm] = useState('0');
  const [permitirMeioAMeio, setPermitirMeioAMeio] = useState(true);
  const [regraMeioAMeioForm, setRegraMeioAMeioForm] = useState<'padrao' | RegraPrecoMeioAMeio>('padrao');
  const [gruposAdicionaisForm, setGruposAdicionaisForm] = useState<FoodAddonGroup[]>([]);
  const [diasDisponiveisForm, setDiasDisponiveisForm] = useState<number[]>([]);
  const [horarioInicioForm, setHorarioInicioForm] = useState('');
  const [horarioFimForm, setHorarioFimForm] = useState('');
  const [precosPorDiaForm, setPrecosPorDiaForm] = useState<Partial<Record<number, string>>>({});
  const [mostrarPrecosDia, setMostrarPrecosDia] = useState(false);
  const [tagsAlimentaresForm, setTagsAlimentaresForm] = useState<TagAlimentarFood[]>([]);
  const [abaModalProd, setAbaModalProd] = useState<'basico' | 'montagem' | 'horarios' | 'estoque'>('basico');
  const [imprimeCozinha, setImprimeCozinha] = useState(true);

  // Filtros, edição em massa e ordenação do catálogo
  const [filtroSemFoto, setFiltroSemFoto] = useState(false);
  const [filtroCategoriaTabela, setFiltroCategoriaTabela] = useState('todas');
  const [selecionadosLote, setSelecionadosLote] = useState<string[]>([]);
  const [executandoLote, setExecutandoLote] = useState(false);
  const [ajustePrecoLotePct, setAjustePrecoLotePct] = useState('10');
  const [msgLote, setMsgLote] = useState<string | null>(null);
  const [painelCategoriasAberto, setPainelCategoriasAberto] = useState(false);
  const [catArrastando, setCatArrastando] = useState<string | null>(null);
  const [catPromoEdit, setCatPromoEdit] = useState<{
    categoria: string;
    ativo: boolean;
    textoFaixa: string;
    descontoPercentual: string;
  } | null>(null);
  const [destaqueFood, setDestaqueFood] = useState(false);
  const [emPromocaoForm, setEmPromocaoForm] = useState(false);
  const [precoPromocionalForm, setPrecoPromocionalForm] = useState('');
  const [controlarEstoque, setControlarEstoque] = useState(false);
  const [qtdEstoque, setQtdEstoque] = useState('20');
  const [estoqueMinAlerta, setEstoqueMinAlerta] = useState('5');
  const [ncm, setNcm] = useState('');
  const [cest, setCest] = useState('');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [cfop, setCfop] = useState('5102');
  const [csosn, setCsosn] = useState('102');
  const [origemFiscal, setOrigemFiscal] = useState('0');
  const [salvando, setSalvando] = useState(false);
  const [erroFormProduto, setErroFormProduto] = useState<string | null>(null);
  const [buscandoEanApi, setBuscandoEanApi] = useState(false);
  const [statusBuscaEan, setStatusBuscaEan] = useState<{
    tipo: 'ok' | 'aviso' | 'erro';
    texto: string;
  } | null>(null);

  // Estado do Modal de Promoção Rápida
  const [quickPromoProduto, setQuickPromoProduto] = useState<ItemEstoque | null>(null);
  const [quickPromoPreco, setQuickPromoPreco] = useState('');
  const [quickPromoTipo, setQuickPromoTipo] = useState<'horas' | 'dias' | 'periodo' | 'indeterminada'>('horas');
  const [quickPromoValor, setQuickPromoValor] = useState('4');
  const [quickPromoInicio, setQuickPromoInicio] = useState('');
  const [quickPromoFim, setQuickPromoFim] = useState('');
  const [salvandoPromo, setSalvandoPromo] = useState(false);

  const abrirPromoRapida = (item: ItemEstoque) => {
    setQuickPromoProduto(item);
    const ativo = isPromocaoFoodAtiva(item);
    const agendada = isPromocaoFoodAgendada(item);
    const sugerido = ativo || agendada
      ? Number(item.precoPromocionalFood || 0)
      : Math.max(0.01, Number(((Number(item.preco_venda || 0)) * 0.85).toFixed(2)));
    setQuickPromoPreco(sugerido > 0 ? sugerido.toFixed(2).replace('.', ',') : '');
    const agoraIso = new Date().toISOString();
    const amanhaIso = new Date(Date.now() + 24 * 3600000).toISOString();
    setQuickPromoInicio(paraInputDatetimeLocal(item.promocaoFoodInicio || agoraIso));
    setQuickPromoFim(paraInputDatetimeLocal(item.promocaoFoodAte || amanhaIso));
    if (item.promocaoFoodInicio) {
      setQuickPromoTipo('periodo');
    } else if (item.promocaoFoodAte) {
      const diffHoras = Math.max(
        1,
        Math.round((new Date(item.promocaoFoodAte).getTime() - Date.now()) / 3600000)
      );
      if (diffHoras >= 24 && diffHoras % 24 === 0) {
        setQuickPromoTipo('dias');
        setQuickPromoValor(String(Math.round(diffHoras / 24)));
        return;
      }
      setQuickPromoTipo('horas');
      setQuickPromoValor(String(diffHoras));
      return;
    } else if (ativo) {
      setQuickPromoTipo('indeterminada');
    } else {
      setQuickPromoTipo('horas');
    }
    setQuickPromoValor('4');
  };

  const encerrarPromoRapida = async (item: ItemEstoque) => {
    await onSalvarProdutoFood(
      {
        ...item,
        emPromocaoFood: false,
        precoPromocionalFood: 0,
        promocaoFoodInicio: '',
        promocaoFoodAte: '',
      },
      item.codigo
    );
  };

  const salvarPromoRapida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPromoProduto) return;
    const precoNum = Number(String(quickPromoPreco || '').replace(',', '.'));
    if (!Number.isFinite(precoNum) || precoNum <= 0) {
      alert('Informe um preço promocional válido.');
      return;
    }
    let promocaoFoodInicio = '';
    let promocaoFoodAte = '';
    if (quickPromoTipo === 'horas') {
      const h = Math.max(1, Number(quickPromoValor) || 1);
      promocaoFoodAte = new Date(Date.now() + h * 3600000).toISOString();
    } else if (quickPromoTipo === 'dias') {
      const d = Math.max(1, Number(quickPromoValor) || 1);
      promocaoFoodAte = new Date(Date.now() + d * 86400000).toISOString();
    } else if (quickPromoTipo === 'periodo') {
      if (!quickPromoFim) {
        alert('Informe a data e hora de fim da promoção.');
        return;
      }
      const fimMs = new Date(quickPromoFim).getTime();
      if (!Number.isFinite(fimMs) || fimMs <= Date.now()) {
        alert('A data/hora de fim da promoção deve ser no futuro.');
        return;
      }
      if (quickPromoInicio) {
        const inicioMs = new Date(quickPromoInicio).getTime();
        if (!Number.isFinite(inicioMs)) {
          alert('Informe uma data/hora de início válida.');
          return;
        }
        if (fimMs <= inicioMs) {
          alert('A data/hora de fim deve ser maior que a data/hora de início.');
          return;
        }
        promocaoFoodInicio = new Date(inicioMs).toISOString();
      }
      promocaoFoodAte = new Date(fimMs).toISOString();
    }
    setSalvandoPromo(true);
    try {
      await onSalvarProdutoFood(
        {
          ...quickPromoProduto,
          emPromocaoFood: true,
          precoPromocionalFood: Number(precoNum.toFixed(2)),
          promocaoFoodInicio,
          promocaoFoodAte,
        },
        quickPromoProduto.codigo
      );
      setQuickPromoProduto(null);
    } finally {
      setSalvandoPromo(false);
    }
  };

  const ehCategoriaAcai = prodCategoria.toLowerCase().includes('aça') || prodCategoria.toLowerCase().includes('acai');
  const ehCategoriaBurger = prodCategoria.toLowerCase().includes('hamb') || prodCategoria.toLowerCase().includes('lanche');
  const ehCategoriaBebida = prodCategoria.toLowerCase().includes('bebid') || prodCategoria.toLowerCase().includes('caf');

  const listaTamanhosBase = ehCategoriaAcai
    ? TAMANHOS_PADRAO_ACAI
    : ehCategoriaBurger
    ? TAMANHOS_PADRAO_BURGER
    : tamanhosLoja && tamanhosLoja.length > 0
    ? tamanhosLoja
    : TAMANHOS_PADRAO_PIZZA;

  const listaBordasBase = bordasLoja && bordasLoja.length > 0 ? bordasLoja : BORDAS_PADRAO;
  const listaMassasBase = massasLoja && massasLoja.length > 0 ? massasLoja : MASSAS_PADRAO;

  const listaAdicionaisBase = ehCategoriaAcai
    ? ADICIONAIS_PADRAO_ACAI
    : ehCategoriaBurger
    ? Array.from(
        new Map(
          [...(adicionaisLoja || []), ...ADICIONAIS_PADRAO_SALGADO].map((a) => [
            a.nome.trim().toLowerCase(),
            a,
          ])
        ).values()
      )
    : adicionaisLoja && adicionaisLoja.length > 0
    ? adicionaisLoja
    : ADICIONAIS_PADRAO_SALGADO;

  const resetarFormularioNovoProduto = () => {
    setEditandoItem(null);
    setProdNome('');
    setProdCategoria('Pizzas');
    setCriandoCategoria(false);
    setNovaCategoriaNome('');
    setProdPreco('');
    setProdDesc('');
    setProdImagem('');
    setPermitirTamanhos(true);
    setTamanhosSel((tamanhosLoja && tamanhosLoja.length > 0 ? tamanhosLoja : TAMANHOS_PADRAO_PIZZA).map((t) => t.id));
    setPermitirBordas(true);
    setBordasSel(listaBordasBase.map((b) => b.nome));
    setPermitirMassas(true);
    setMassasSel(listaMassasBase);
    setPermitirAdicionais(false);
    setAdicionaisSel([]);
    setMaxAdicionaisGratisForm('0');
    setPermitirMeioAMeio(true);
    setRegraMeioAMeioForm('padrao');
    setGruposAdicionaisForm([]);
    setDiasDisponiveisForm([]);
    setHorarioInicioForm('');
    setHorarioFimForm('');
    setPrecosPorDiaForm({});
    setMostrarPrecosDia(false);
    setTagsAlimentaresForm([]);
    setAbaModalProd('basico');
    setImprimeCozinha(true);
    setDestaqueFood(false);
    setEmPromocaoForm(false);
    setPrecoPromocionalForm('');
    setControlarEstoque(false);
    setQtdEstoque('20');
    setEstoqueMinAlerta('5');
    setNcm('1905.90.90');
    setCest('');
    setCodigoBarras('');
    setCfop('5102');
    setCsosn('102');
    setOrigemFiscal('0');
    setStatusBuscaEan(null);
    setErroFormProduto(null);
  };

  const iniciarNovoProduto = () => {
    resetarFormularioNovoProduto();
    abrirModal();
  };

  useEffect(() => {
    if (modalAbertoExterno) {
      if (!editandoItem) {
        resetarFormularioNovoProduto();
      }
    } else {
      setEditandoItem(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalAbertoExterno]);

  const iniciarEdicao = (item: ItemEstoque) => {
    setEditandoItem(item);
    setProdNome(item.nome || '');
    setProdCategoria(item.categoria || 'Pizzas');
    setCriandoCategoria(false);
    setNovaCategoriaNome('');
    setProdPreco(String(item.preco_venda ?? '').replace('.', ','));
    setProdDesc(item.descricaoFood || item.descricao || '');
    setProdImagem(item.foto || '');

    const tams = Array.isArray(item.tamanhosFood) ? item.tamanhosFood : [];
    setPermitirTamanhos(tams.length > 0);
    setTamanhosSel(tams.map((t) => t.id));

    const bords = Array.isArray(item.bordasFood) ? item.bordasFood : [];
    setPermitirBordas(bords.length > 0);
    setBordasSel(bords.map((b) => b.nome));

    const masses = Array.isArray(item.massasFood) ? item.massasFood : [];
    setPermitirMassas(masses.length > 0);
    setMassasSel(masses);

    const adics = Array.isArray(item.adicionaisFood) ? item.adicionaisFood : [];
    setPermitirAdicionais(adics.length > 0);
    setAdicionaisSel(adics.map((a) => a.nome));
    setMaxAdicionaisGratisForm(
      String(
        typeof item.maxAdicionaisGratis === 'number'
          ? item.maxAdicionaisGratis
          : String(item.categoria || '').toLowerCase().includes('aça') ||
            String(item.categoria || '').toLowerCase().includes('acai')
          ? 3
          : 0
      )
    );

    setPermitirMeioAMeio(item.tipoFood === 'pizza' && tams.some((t) => (t.maxSabores || 1) > 1));
    setRegraMeioAMeioForm(item.regraPrecoMeioAMeio || 'padrao');
    setGruposAdicionaisForm(
      Array.isArray(item.gruposAdicionaisFood)
        ? item.gruposAdicionaisFood.map((g) => ({
            ...g,
            opcoes: Array.isArray(g.opcoes) ? g.opcoes.map((o) => ({ ...o })) : [],
          }))
        : []
    );
    setDiasDisponiveisForm(
      Array.isArray(item.diasDisponiveisFood) ? [...item.diasDisponiveisFood] : []
    );
    setHorarioInicioForm(item.horarioInicioFood || '');
    setHorarioFimForm(item.horarioFimFood || '');
    const mapPrecosDia: Partial<Record<number, string>> = {};
    if (item.precoPorDiaSemanaFood) {
      for (const [d, val] of Object.entries(item.precoPorDiaSemanaFood)) {
        if (typeof val === 'number' && val > 0) {
          mapPrecosDia[Number(d)] = String(val).replace('.', ',');
        }
      }
    }
    setPrecosPorDiaForm(mapPrecosDia);
    setMostrarPrecosDia(Object.keys(mapPrecosDia).length > 0);
    setTagsAlimentaresForm(
      Array.isArray(item.tagsAlimentaresFood) ? [...item.tagsAlimentaresFood] : []
    );
    setAbaModalProd('basico');
    setImprimeCozinha(produtoVaiParaCozinha(item));
    setStatusBuscaEan(null);
    setDestaqueFood(Boolean(item.destaqueFood));
    const promoAtivaEdicao = isPromocaoFoodAtiva(item);
    setEmPromocaoForm(promoAtivaEdicao);
    setPrecoPromocionalForm(
      promoAtivaEdicao && item.precoPromocionalFood
        ? String(item.precoPromocionalFood).replace('.', ',')
        : ''
    );

    const ilimitado = ehProdutoEstoqueIlimitado(item);
    setControlarEstoque(!ilimitado);
    setQtdEstoque(ilimitado ? '20' : String(item.quantidade || 0));
    setEstoqueMinAlerta(String(item.estoqueMinimoAlerta ?? 5));
    setNcm(item.ncm || '');
    setCest(item.cest || '');
    setCodigoBarras(item.codigo_barras || '');
    setCfop(item.cfop || '5102');
    setCsosn(item.csosn || '102');
    setOrigemFiscal(item.origem_fiscal || '0');
    setErroFormProduto(null);
    abrirModal();
  };

  const listaCategoriasFormulario = useMemo(() => {
    const vistas = new Set<string>();
    const resultado: string[] = [];
    const adicionar = (nome: unknown) => {
      const limpo = String(nome || '').trim();
      if (!limpo) return;
      const chave = limpo.toLocaleLowerCase('pt-BR');
      if (vistas.has(chave)) return;
      vistas.add(chave);
      resultado.push(limpo);
    };
    CATEGORIAS_FOOD.forEach(adicionar);
    (Array.isArray(categoriasPersonalizadasFood) ? categoriasPersonalizadasFood : []).forEach(adicionar);
    categoriasCriadasSessao.forEach(adicionar);
    estoque.forEach((p) => adicionar(p.categoria));
    return resultado;
  }, [categoriasPersonalizadasFood, categoriasCriadasSessao, estoque]);

  const cancelarNovaCategoria = () => {
    setCriandoCategoria(false);
    setNovaCategoriaNome('');
  };

  const confirmarNovaCategoria = () => {
    const nome = novaCategoriaNome.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!nome) {
      setErroFormProduto('Digite o nome da nova categoria.');
      return;
    }
    const existente = listaCategoriasFormulario.find(
      (c) => c.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR')
    );
    const nomeFinal = existente || nome;
    if (!existente) {
      setCategoriasCriadasSessao((prev) => [...prev, nomeFinal]);
      if (onAtualizarConfigCatalogoFood) {
        const atuais = Array.isArray(categoriasPersonalizadasFood) ? categoriasPersonalizadasFood : [];
        onAtualizarConfigCatalogoFood({ categoriasPersonalizadasFood: [...atuais, nomeFinal] });
      }
    }
    setErroFormProduto(null);
    handleCategoriaChange(nomeFinal);
    cancelarNovaCategoria();
  };

  const handleCategoriaChange = (novaCat: string) => {
    setProdCategoria(novaCat);
    if (editandoItem) return;
    const catLower = novaCat.toLowerCase();
    if (catLower.includes('pizza')) {
      setPermitirTamanhos(true);
      setTamanhosSel((tamanhosLoja && tamanhosLoja.length > 0 ? tamanhosLoja : TAMANHOS_PADRAO_PIZZA).map((t) => t.id));
      setPermitirBordas(true);
      setBordasSel(listaBordasBase.map((b) => b.nome));
      setPermitirMassas(true);
      setMassasSel(listaMassasBase);
      setPermitirMeioAMeio(true);
      setPermitirAdicionais(false);
      setImprimeCozinha(true);
      setControlarEstoque(false);
      setNcm('1905.90.90');
    } else if (catLower.includes('aça') || catLower.includes('acai')) {
      setPermitirTamanhos(true);
      setTamanhosSel(['300', '500', '700', '1L']);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMassas(false);
      setMassasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(true);
      setAdicionaisSel(ADICIONAIS_PADRAO_ACAI.map((a) => a.nome));
      setMaxAdicionaisGratisForm('3');
      setImprimeCozinha(true);
      setControlarEstoque(false);
      setNcm('2106.90.90');
    } else if (catLower.includes('hamb') || catLower.includes('lanche')) {
      setPermitirTamanhos(true);
      setTamanhosSel(TAMANHOS_PADRAO_BURGER.map((t) => t.id));
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMassas(false);
      setMassasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(true);
      const baseSalg = Array.from(
        new Map(
          [...(adicionaisLoja || []), ...ADICIONAIS_PADRAO_SALGADO].map((a) => [
            a.nome.trim().toLowerCase(),
            a,
          ])
        ).values()
      );
      setAdicionaisSel(baseSalg.slice(0, 5).map((a) => a.nome));
      setMaxAdicionaisGratisForm('0');
      setImprimeCozinha(true);
      setControlarEstoque(false);
      setNcm('2106.90.90');
    } else if (catLower.includes('bebid') || catLower.includes('caf')) {
      setPermitirTamanhos(false);
      setTamanhosSel([]);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMassas(false);
      setMassasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(false);
      setAdicionaisSel([]);
      setImprimeCozinha(false);
      setControlarEstoque(true);
      setNcm('2202.10.00');
      setCest('03.010.00');
      setCfop('5405');
      setCsosn('500');
    } else if (catLower.includes('porç') || catLower.includes('porc') || catLower.includes('petisc')) {
      setPermitirTamanhos(false);
      setTamanhosSel([]);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMassas(false);
      setMassasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(false);
      setAdicionaisSel([]);
      setImprimeCozinha(true);
      setControlarEstoque(false);
      setCest('');
      setCfop('5102');
      setCsosn('102');
    } else {
      setPermitirTamanhos(false);
      setTamanhosSel([]);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMassas(false);
      setMassasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(false);
      setAdicionaisSel([]);
      setImprimeCozinha(true);
      setControlarEstoque(false);
      setCest('');
      setCfop('5102');
      setCsosn('102');
    }
  };

  const buscarProdutoPorCodigoBarrasApi = async (eanInformado?: string) => {
    const eanLimpo = String(eanInformado ?? codigoBarras).replace(/\D/g, '');
    if (eanLimpo.length < 8) {
      setStatusBuscaEan({
        tipo: 'erro',
        texto: 'Digite ou bipe um código de barras (EAN) válido com pelo menos 8 dígitos.',
      });
      return;
    }

    setCodigoBarras(eanLimpo);
    setBuscandoEanApi(true);
    setStatusBuscaEan(null);

    try {
      let nomeAchado = '';
      let categoriaAchada = '';
      let ncmAchado = '';
      let fotoBruta = '';
      const fontes: string[] = [];

      // 1. SI5 Global (proxy /api/si5)
      try {
        const si5 = await consultarSI5GlobalCascata(eanLimpo);
        if (si5) {
          if (si5.nomeProduto) nomeAchado = si5.nomeProduto;
          if (si5.categoria) categoriaAchada = si5.categoria;
          if (si5.ncm) ncmAchado = si5.ncm;
          if (si5.fotoUrl) fotoBruta = si5.fotoUrl;
          fontes.push(si5.fonte || 'SI5');
        }
      } catch {}

      // 2. Bluesoft Cosmos -> BomJawaKit -> /api/consultar-produto-codigo
      if (!nomeAchado || !fotoBruta) {
        try {
          const bk = await consultarProdutoBomJawaKitPorCodigo(eanLimpo);
          if (bk) {
            if (!nomeAchado && bk.nomeProduto) nomeAchado = bk.nomeProduto;
            if (!categoriaAchada && bk.categoria) categoriaAchada = bk.categoria;
            if (!ncmAchado && bk.ncm) ncmAchado = bk.ncm;
            if (!fotoBruta && bk.fotoUrl) fotoBruta = bk.fotoUrl;
            fontes.push(bk.fonte || 'Cosmos/BomJawaKit');
          }
        } catch {}
      }

      // 3. Fallback Open Food Facts Brasil
      if (!nomeAchado || !fotoBruta) {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 5000) : null;
        try {
          const res = await fetch(
            `https://br.openfoodfacts.org/api/v2/product/${encodeURIComponent(eanLimpo)}.json`,
            { signal: ctrl ? ctrl.signal : undefined }
          );
          if (res.ok) {
            const json = await res.json().catch(() => null);
            const pOff = json?.product;
            if (pOff) {
              if (!nomeAchado) {
                nomeAchado = String(
                  pOff.product_name_pt || pOff.product_name || ''
                ).trim();
              }
              if (!categoriaAchada) {
                categoriaAchada = String(pOff.categories || '').trim();
              }
              if (!fotoBruta) {
                fotoBruta = String(
                  pOff.image_front_url || pOff.image_url || ''
                ).trim();
              }
              fontes.push('OpenFoodFacts');
            }
          }
        } catch {} finally {
          if (timer) window.clearTimeout(timer);
        }
      }

      // Materializa/baixa a imagem ou busca por EAN no backend se vazia
      let fotoFinal = '';
      try {
        fotoFinal = await materializarFotoProdutoParaBanco(fotoBruta, eanLimpo, {
          buscarPorEanSeVazio: true,
        });
      } catch {
        fotoFinal = fotoBruta;
      }

      if (!nomeAchado && !fotoFinal) {
        setStatusBuscaEan({
          tipo: 'aviso',
          texto: `Código ${eanLimpo} não encontrado nas APIs. Preencha nome e foto manualmente.`,
        });
        return;
      }

      if (nomeAchado && (!editandoItem || !prodNome.trim())) {
        setProdNome(nomeAchado);
      }
      if (fotoFinal) {
        setProdImagem(fotoFinal);
      }
      if (ncmAchado && (!editandoItem || !ncm.trim())) {
        setNcm(ncmAchado);
      }

      if (
        !editandoItem &&
        ehProdutoBebidaFood({
          nome: nomeAchado,
          categoria: categoriaAchada,
          tipoFood: 'simples',
        })
      ) {
        setProdCategoria('Bebidas');
        setPermitirTamanhos(false);
        setTamanhosSel([]);
        setPermitirBordas(false);
        setBordasSel([]);
        setPermitirMassas(false);
        setMassasSel([]);
        setPermitirMeioAMeio(false);
        setPermitirAdicionais(false);
        setAdicionaisSel([]);
        setImprimeCozinha(false);
        setControlarEstoque(true);
        if (!ncmAchado) setNcm('2202.10.00');
        setCest('03.010.00');
        setCfop('5405');
        setCsosn('500');
      }

      const fonteTxt = fontes.length > 0 ? ` (${fontes[0]})` : '';
      if (nomeAchado && fotoFinal) {
        setStatusBuscaEan({
          tipo: 'ok',
          texto: `Encontrado${fonteTxt}: ${nomeAchado} • Foto carregada!`,
        });
      } else if (fotoFinal) {
        setStatusBuscaEan({
          tipo: 'ok',
          texto: `Foto carregada automaticamente pelo EAN ${eanLimpo}${fonteTxt}!`,
        });
      } else {
        setStatusBuscaEan({
          tipo: 'aviso',
          texto: `Encontrado${fonteTxt}: ${nomeAchado} (sem imagem disponível — você pode anexar uma foto).`,
        });
      }
    } finally {
      setBuscandoEanApi(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroFormProduto(null);
    const nomeLimpo = prodNome.trim();
    const precoNum = Number(String(prodPreco || '').replace(',', '.'));
    if (!nomeLimpo) {
      setErroFormProduto('Informe o Nome do Produto na aba "1. Produto" antes de salvar.');
      setAbaModalProd('basico');
      return;
    }
    if (!Number.isFinite(precoNum) || precoNum <= 0) {
      setErroFormProduto('Informe um Preço Base válido maior que R$ 0,00 na aba "1. Produto".');
      setAbaModalProd('basico');
      return;
    }

    const eNovaCatDigitada = criandoCategoria ? novaCategoriaNome.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    const categoriaAnterior = prodCategoria;
    let categoriaEfetiva = prodCategoria;
    if (eNovaCatDigitada) {
      const existente = listaCategoriasFormulario.find(
        (c) => c.toLocaleLowerCase('pt-BR') === eNovaCatDigitada.toLocaleLowerCase('pt-BR')
      );
      categoriaEfetiva = existente || eNovaCatDigitada;
      if (!existente) {
        setCategoriasCriadasSessao((prev) => [...prev, categoriaEfetiva]);
        if (onAtualizarConfigCatalogoFood) {
          const atuais = Array.isArray(categoriasPersonalizadasFood) ? categoriasPersonalizadasFood : [];
          onAtualizarConfigCatalogoFood({ categoriasPersonalizadasFood: [...atuais, categoriaEfetiva] });
        }
      }
      setProdCategoria(categoriaEfetiva);
      setCriandoCategoria(false);
      setNovaCategoriaNome('');
    }

    const catEfetivaLower = categoriaEfetiva.toLowerCase();
    const catEfetivaAcai = catEfetivaLower.includes('aça') || catEfetivaLower.includes('acai');
    const catEfetivaBurger = catEfetivaLower.includes('hamb') || catEfetivaLower.includes('lanche');
    const catEfetivaBebida = catEfetivaLower.includes('bebid') || catEfetivaLower.includes('caf');
    const ignorarPadraoPizzaNaoTocado =
      Boolean(eNovaCatDigitada) &&
      !editandoItem &&
      categoriaAnterior === 'Pizzas' &&
      !catEfetivaLower.includes('pizza') &&
      !catEfetivaAcai &&
      !catEfetivaBurger;
    const permitirMeioAMeioEfetivo = ignorarPadraoPizzaNaoTocado ? false : permitirMeioAMeio;
    const permitirTamanhosEfetivo = ignorarPadraoPizzaNaoTocado ? false : permitirTamanhos;
    const permitirBordasEfetivo = ignorarPadraoPizzaNaoTocado ? false : permitirBordas;
    const permitirMassasEfetivo = ignorarPadraoPizzaNaoTocado ? false : permitirMassas;
    const prefixoLimpoCustom = categoriaEfetiva
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 3);

    const prefixo = catEfetivaAcai
      ? 'ACA'
      : catEfetivaBurger
      ? 'LAN'
      : catEfetivaBebida
      ? 'BEB'
      : catEfetivaLower.includes('porç') || catEfetivaLower.includes('porc')
      ? 'POR'
      : catEfetivaLower.includes('pizza')
      ? 'PIZ'
      : prefixoLimpoCustom.length >= 2
      ? prefixoLimpoCustom
      : 'PRD';

    const codigosExistentes = new Set(
      estoque.map((p) => String(p.codigo || '').trim().toUpperCase()).filter(Boolean)
    );
    let seq = 1;
    let codigoSugerido = `${prefixo}-${String(seq).padStart(2, '0')}`;
    while (codigosExistentes.has(codigoSugerido)) {
      seq += 1;
      codigoSugerido = `${prefixo}-${String(seq).padStart(2, '0')}`;
    }
    const eanLimpoSubmit = codigoBarras.replace(/\D/g, '');
    const usarEanComoCodigo =
      !editandoItem &&
      !imprimeCozinha &&
      controlarEstoque &&
      /^\d{8,14}$/.test(eanLimpoSubmit) &&
      !codigosExistentes.has(eanLimpoSubmit);
    const codigoFinal = editandoItem?.codigo || (usarEanComoCodigo ? eanLimpoSubmit : codigoSugerido);

    const tipoFood: TipoFoodProduto = catEfetivaAcai
      ? 'acai'
      : catEfetivaBurger
      ? 'burger'
      : catEfetivaLower.includes('pizza') || permitirMeioAMeioEfetivo
      ? 'pizza'
      : 'simples';

    const tamanhosSelecionados = permitirTamanhosEfetivo
      ? listaTamanhosBase
          .filter((t) => tamanhosSel.includes(t.id))
          .map((t) => ({
            ...t,
            maxSabores: permitirMeioAMeioEfetivo ? Math.max(1, Number(t.maxSabores) || 1) : 1,
          }))
      : [];

    const bordasSelecionadas = permitirBordasEfetivo
      ? listaBordasBase.filter((b) => bordasSel.includes(b.nome))
      : [];

    const massasSelecionadas = permitirMassasEfetivo
      ? listaMassasBase.filter((m) => massasSel.includes(m))
      : [];

    const adicionaisSelecionados = permitirAdicionais
      ? listaAdicionaisBase.filter((a) => adicionaisSel.includes(a.nome))
      : [];

    const precoPromoNum = Number(String(precoPromocionalForm || '').replace(',', '.'));
    const ativarPromoForm = emPromocaoForm && Number.isFinite(precoPromoNum) && precoPromoNum > 0;
    const promoEstavaExpirada = Boolean(
      editandoItem &&
        editandoItem.promocaoFoodAte &&
        !Number.isNaN(new Date(editandoItem.promocaoFoodAte).getTime()) &&
        new Date(editandoItem.promocaoFoodAte).getTime() <= Date.now()
    );
    const manterJanelaPromo = ativarPromoForm && !promoEstavaExpirada;

    const itemFinal: ItemEstoque = {
      ...(editandoItem || {}),
      codigo: codigoFinal,
      nome: nomeLimpo,
      categoria: categoriaEfetiva,
      descricaoFood: prodDesc.trim() || undefined,
      descricao: prodDesc.trim() || undefined,
      preco_venda: Number(precoNum.toFixed(2)),
      preco_custo: editandoItem?.preco_custo || 0,
      foto: prodImagem.trim() || undefined,
      tipoCadastro: imprimeCozinha ? 'interno' : 'padrao',
      enviarParaCozinha: imprimeCozinha,
      estoqueIlimitado: !controlarEstoque,
      quantidade: controlarEstoque ? Math.max(0, Number(qtdEstoque) || 0) : 99999,
      estoqueMinimoAlerta: controlarEstoque ? Math.max(1, Number(estoqueMinAlerta) || 5) : 5,
      lote: editandoItem?.lote || (controlarEstoque ? 'UNICO' : 'PROD_INTERNA'),
      validade: editandoItem?.validade || '2099-12-31',
      exclusivoLoja: true,
      destaqueFood,
      ativoFood: editandoItem ? editandoItem.ativoFood !== false : true,
      emPromocaoFood: ativarPromoForm,
      precoPromocionalFood: ativarPromoForm ? Number(precoPromoNum.toFixed(2)) : 0,
      promocaoFoodInicio: manterJanelaPromo ? editandoItem?.promocaoFoodInicio || '' : '',
      promocaoFoodAte: manterJanelaPromo ? editandoItem?.promocaoFoodAte || '' : '',
      isCustomizavel:
        tamanhosSelecionados.length > 0 ||
        bordasSelecionadas.length > 0 ||
        massasSelecionadas.length > 0 ||
        adicionaisSelecionados.length > 0 ||
        gruposAdicionaisForm.some((g) => g.nome.trim() && g.opcoes.length > 0) ||
        permitirMeioAMeio,
      tipoFood,
      tamanhosFood: tamanhosSelecionados,
      bordasFood: bordasSelecionadas,
      massasFood: massasSelecionadas,
      adicionaisFood: adicionaisSelecionados,
      gruposAdicionaisFood: gruposAdicionaisForm
        .map((g) => ({
          ...g,
          nome: g.nome.trim(),
          minimo: Math.max(0, Number(g.minimo) || 0),
          maximo: Math.max(1, Number(g.maximo) || 1),
          opcoes: g.opcoes
            .filter((op) => op.nome.trim())
            .map((op) => ({ nome: op.nome.trim(), preco: Math.max(0, Number(op.preco) || 0) })),
        }))
        .filter((g) => g.nome && g.opcoes.length > 0),
      regraPrecoMeioAMeio:
        tipoFood === 'pizza' && regraMeioAMeioForm !== 'padrao' ? regraMeioAMeioForm : undefined,
      diasDisponiveisFood: diasDisponiveisForm.length > 0 ? diasDisponiveisForm : undefined,
      horarioInicioFood: horarioInicioForm.trim() || undefined,
      horarioFimFood: horarioFimForm.trim() || undefined,
      precoPorDiaSemanaFood: (() => {
        const obj: Partial<Record<number, number>> = {};
        for (const [d, raw] of Object.entries(precosPorDiaForm)) {
          const n = Number(String(raw || '').replace(',', '.'));
          if (Number.isFinite(n) && n > 0) obj[Number(d)] = Number(n.toFixed(2));
        }
        return Object.keys(obj).length > 0 ? obj : undefined;
      })(),
      tagsAlimentaresFood: tagsAlimentaresForm.length > 0 ? tagsAlimentaresForm : undefined,
      maxAdicionaisGratis: Math.max(0, parseInt(maxAdicionaisGratisForm, 10) || 0),
      ncm: ncm.trim() || undefined,
      cest: cest.trim() || undefined,
      codigo_barras: codigoBarras.trim() || undefined,
      cfop: cfop.trim() || undefined,
      csosn: csosn.trim() || undefined,
      origem_fiscal: origemFiscal.trim() || undefined,
    };

    setSalvando(true);
    try {
      await onSalvarProdutoFood(itemFinal, editandoItem?.codigo);
      fecharModal();
    } finally {
      setSalvando(false);
    }
  };

  const categoriasUnicasCatalogo = useMemo(() => {
    const presentes = Array.from(
      new Set(estoque.map((p) => String(p.categoria || 'Geral').trim()).filter(Boolean))
    );
    const ordemBase = Array.isArray(ordemCategoriasFood) ? ordemCategoriasFood : [];
    return presentes.sort((a, b) => {
      const ia = ordemBase.indexOf(a);
      const ib = ordemBase.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'pt-BR');
    });
  }, [estoque, ordemCategoriasFood]);

  const estoqueOrdenadoEFiltrado = useMemo(() => {
    return [...estoque]
      .sort((a, b) => {
        const oa = typeof a.ordemFood === 'number' ? a.ordemFood : 999999;
        const ob = typeof b.ordemFood === 'number' ? b.ordemFood : 999999;
        if (oa !== ob) return oa - ob;
        return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
      })
      .filter((p) => {
        if (filtroSemFoto && p.foto && p.foto.trim()) return false;
        if (filtroCategoriaTabela !== 'todas' && String(p.categoria || 'Geral').trim() !== filtroCategoriaTabela) {
          return false;
        }
        return true;
      });
  }, [estoque, filtroSemFoto, filtroCategoriaTabela]);

  const qtdSemFoto = useMemo(
    () => estoque.filter((p) => !p.foto || !p.foto.trim()).length,
    [estoque]
  );

  const moverCategoriaOrdem = (categoria: string, direcao: -1 | 1) => {
    if (!onAtualizarConfigCatalogoFood) return;
    const lista = [...categoriasUnicasCatalogo];
    const idx = lista.indexOf(categoria);
    const dest = idx + direcao;
    if (idx === -1 || dest < 0 || dest >= lista.length) return;
    [lista[idx], lista[dest]] = [lista[dest], lista[idx]];
    onAtualizarConfigCatalogoFood({ ordemCategoriasFood: lista });
  };

  const reordenarCategoriaDrag = (origem: string, destino: string) => {
    if (!onAtualizarConfigCatalogoFood || origem === destino) return;
    const lista = [...categoriasUnicasCatalogo];
    const iOri = lista.indexOf(origem);
    const iDst = lista.indexOf(destino);
    if (iOri === -1 || iDst === -1) return;
    const [movida] = lista.splice(iOri, 1);
    lista.splice(iDst, 0, movida);
    onAtualizarConfigCatalogoFood({ ordemCategoriasFood: lista });
  };

  const filtroTabelaAtivo = filtroSemFoto || filtroCategoriaTabela !== 'todas';

  useEffect(() => {
    setSelecionadosLote([]);
  }, [filtroSemFoto, filtroCategoriaTabela]);

  const moverItemOrdem = async (item: ItemEstoque, direcao: -1 | 1) => {
    if (filtroTabelaAtivo) return;
    const lista = [...estoqueOrdenadoEFiltrado];
    const idx = lista.findIndex((x) => x.codigo === item.codigo);
    const dest = idx + direcao;
    if (idx === -1 || dest < 0 || dest >= lista.length) return;
    [lista[idx], lista[dest]] = [lista[dest], lista[idx]];
    await onSalvarProdutoFood({ ...lista[idx], ordemFood: idx }, lista[idx].codigo);
    await onSalvarProdutoFood({ ...lista[dest], ordemFood: dest }, lista[dest].codigo);
  };

  const executarAcaoLote = async (
    acao: 'pausar' | 'ativar' | 'esgotar' | 'ilimitado' | 'preco_pct' | 'excluir'
  ) => {
    const codigosVisiveis = new Set(estoqueOrdenadoEFiltrado.map((p) => p.codigo));
    const itensAlvo = estoqueOrdenadoEFiltrado.filter(
      (p) => codigosVisiveis.has(p.codigo) && selecionadosLote.includes(p.codigo)
    );
    if (itensAlvo.length === 0) return;
    if (acao === 'excluir' && !window.confirm(`Excluir ${itensAlvo.length} produto(s) selecionado(s)?`)) {
      return;
    }
    const pct = Number(String(ajustePrecoLotePct || '0').replace(',', '.'));
    if (acao === 'preco_pct' && (!Number.isFinite(pct) || pct === 0)) {
      setMsgLote('Informe um percentual diferente de zero (ex: 10 ou -10).');
      return;
    }
    setExecutandoLote(true);
    setMsgLote(null);
    try {
      for (const it of itensAlvo) {
        if (acao === 'pausar') {
          await onSalvarProdutoFood({ ...it, ativoFood: false }, it.codigo);
        } else if (acao === 'ativar') {
          await onSalvarProdutoFood({ ...it, ativoFood: true }, it.codigo);
        } else if (acao === 'esgotar') {
          await onSalvarProdutoFood({ ...it, estoqueIlimitado: false, quantidade: 0 }, it.codigo);
        } else if (acao === 'ilimitado') {
          await onSalvarProdutoFood({ ...it, estoqueIlimitado: true, quantidade: 99999 }, it.codigo);
        } else if (acao === 'preco_pct') {
          const novoPreco = Math.max(0.01, Number((Number(it.preco_venda || 0) * (1 + pct / 100)).toFixed(2)));
          await onSalvarProdutoFood({ ...it, preco_venda: novoPreco }, it.codigo);
        } else if (acao === 'excluir') {
          await onExcluirProdutoFood(it, true);
        }
      }
      setMsgLote(`Ação em lote aplicada em ${itensAlvo.length} produto(s).`);
      setSelecionadosLote([]);
      setTimeout(() => setMsgLote(null), 4000);
    } finally {
      setExecutandoLote(false);
    }
  };

  const toggleSelecionadoLote = (codigo: string) => {
    setSelecionadosLote((prev) =>
      prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]
    );
  };

  const adicionarGrupoAdicional = (preset?: FoodAddonGroup) => {
    const novo: FoodAddonGroup = preset
      ? {
          ...preset,
          id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          opcoes: preset.opcoes.map((o) => ({ ...o })),
        }
      : {
          id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          nome: '',
          obrigatorio: false,
          minimo: 0,
          maximo: 1,
          opcoes: [{ nome: '', preco: 0 }],
        };
    setGruposAdicionaisForm((prev) => [...prev, novo]);
  };

  return (
    <div className={somenteModal ? '' : 'space-y-3'}>
      {!somenteModal && (
        <>
          {/* CABEÇALHO CATÁLOGO & CARDÁPIO DIGITAL */}
      <div className="bg-white rounded-2xl border border-stone-200 px-4 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-black text-stone-900 uppercase tracking-tight m-0">
            CATÁLOGO &amp; CARDÁPIO DIGITAL
          </h2>
          <p className="text-xs text-stone-500 m-0 mt-0.5">
            Gerencie produtos, fotos, grupos de adicionais, disponibilidade, ordem e promoções em lote.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onAtualizarConfigCatalogoFood && categoriasUnicasCatalogo.length > 0 && (
            <button
              type="button"
              onClick={() => setPainelCategoriasAberto((v) => !v)}
              className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border border-stone-200 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Categorias &amp; Faixas</span>
            </button>
          )}
          <button
            type="button"
            onClick={iniciarNovoProduto}
            className="px-4 py-2.5 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Novo Produto</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS + SEM FOTO + EDIÇÃO EM MASSA */}
      <div className="bg-white rounded-2xl border border-stone-200 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setFiltroCategoriaTabela('todas')}
            className={`px-2.5 py-1 rounded-full font-bold cursor-pointer border ${
              filtroCategoriaTabela === 'todas'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            Todas ({estoque.length})
          </button>
          {categoriasUnicasCatalogo.map((cat) => {
            const promoCat = promocoesCategoriaFood?.[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFiltroCategoriaTabela(cat)}
                className={`px-2.5 py-1 rounded-full font-bold cursor-pointer border inline-flex items-center gap-1 ${
                  filtroCategoriaTabela === cat
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <span>{cat}</span>
                {promoCat?.ativo && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Faixa promocional ativa" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFiltroSemFoto((v) => !v)}
            className={`px-2.5 py-1 rounded-full font-bold cursor-pointer border inline-flex items-center gap-1 ${
              filtroSemFoto
                ? 'bg-amber-500 text-stone-950 border-amber-500'
                : qtdSemFoto > 0
                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                : 'bg-stone-50 text-stone-400 border-stone-200'
            }`}
          >
            <ImageOff className="w-3 h-3" />
            <span>Sem Foto ({qtdSemFoto})</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            const todosSelecionados =
              estoqueOrdenadoEFiltrado.length > 0 &&
              estoqueOrdenadoEFiltrado.every((p) => selecionadosLote.includes(p.codigo));
            if (todosSelecionados) {
              setSelecionadosLote([]);
            } else {
              setSelecionadosLote(estoqueOrdenadoEFiltrado.map((p) => p.codigo));
            }
          }}
          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>
            {estoqueOrdenadoEFiltrado.length > 0 &&
            estoqueOrdenadoEFiltrado.every((p) => selecionadosLote.includes(p.codigo))
              ? 'Limpar seleção'
              : 'Selecionar visíveis'}
          </span>
        </button>
      </div>

      {/* PAINEL DE REORDENAÇÃO E PROMOÇÃO POR CATEGORIA */}
      {painelCategoriasAberto && onAtualizarConfigCatalogoFood && (
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black uppercase text-stone-900 m-0">
                Ordem das Categorias (arraste ou use as setas) &amp; Faixa Promocional
              </h3>
              <p className="text-[11px] text-stone-500 m-0">
                Essa ordem é refletida diretamente no cardápio do cliente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPainelCategoriasAberto(false)}
              className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {categoriasUnicasCatalogo.map((cat, i) => {
              const promoCat = promocoesCategoriaFood?.[cat];
              return (
                <div
                  key={cat}
                  draggable
                  onDragStart={() => setCatArrastando(cat)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (catArrastando) reordenarCategoriaDrag(catArrastando, cat);
                    setCatArrastando(null);
                  }}
                  className="p-2.5 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-between gap-2 cursor-move"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-stone-900 truncate">
                      {i + 1}. {cat}
                    </div>
                    {promoCat?.ativo && (
                      <div className="text-[10px] font-bold text-amber-700 truncate">
                        Faixa: {promoCat.textoFaixa || `${promoCat.descontoPercentual || 0}% OFF`}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => moverCategoriaOrdem(cat, -1)}
                      className="p-1 rounded bg-white border border-stone-200 disabled:opacity-30 cursor-pointer"
                      title="Subir categoria"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={i === categoriasUnicasCatalogo.length - 1}
                      onClick={() => moverCategoriaOrdem(cat, 1)}
                      className="p-1 rounded bg-white border border-stone-200 disabled:opacity-30 cursor-pointer"
                      title="Descer categoria"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCatPromoEdit({
                          categoria: cat,
                          ativo: Boolean(promoCat?.ativo),
                          textoFaixa: promoCat?.textoFaixa || '',
                          descontoPercentual: promoCat?.descontoPercentual
                            ? String(promoCat.descontoPercentual)
                            : '',
                        })
                      }
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                        promoCat?.ativo
                          ? 'bg-amber-500 text-stone-950 border-amber-500'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      Promo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {catPromoEdit && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-end gap-2.5">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                  Faixa promocional de &quot;{catPromoEdit.categoria}&quot;
                </label>
                <input
                  type="text"
                  value={catPromoEdit.textoFaixa}
                  onChange={(e) =>
                    setCatPromoEdit({ ...catPromoEdit, textoFaixa: e.target.value })
                  }
                  placeholder="Ex: Terça da Pizza com 15% OFF!"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-stone-900"
                />
              </div>
              <div className="w-24">
                <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                  % Desconto
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={catPromoEdit.descontoPercentual}
                  onChange={(e) =>
                    setCatPromoEdit({ ...catPromoEdit, descontoPercentual: e.target.value })
                  }
                  placeholder="0"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono"
                />
              </div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-amber-950 pb-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catPromoEdit.ativo}
                  onChange={(e) =>
                    setCatPromoEdit({ ...catPromoEdit, ativo: e.target.checked })
                  }
                  className="accent-amber-600"
                />
                <span>Ativa</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const pctNum = Number(catPromoEdit.descontoPercentual || 0);
                  const atualizado: Record<string, PromocaoCategoriaFood> = {
                    ...(promocoesCategoriaFood || {}),
                    [catPromoEdit.categoria]: {
                      ativo: catPromoEdit.ativo,
                      textoFaixa: catPromoEdit.textoFaixa.trim() || undefined,
                      descontoPercentual: pctNum > 0 ? pctNum : undefined,
                    },
                  };
                  onAtualizarConfigCatalogoFood({ promocoesCategoriaFood: atualizado });
                  setCatPromoEdit(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
              >
                Salvar Faixa
              </button>
              <button
                type="button"
                onClick={() => setCatPromoEdit(null)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-bold text-stone-700 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      )}

      {/* BARRA DE EDIÇÃO EM MASSA */}
      {(selecionadosLote.length > 0 || msgLote) && (
        <div className="p-3 rounded-2xl bg-stone-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs shadow-md">
          <div className="font-bold">
            {msgLote ? (
              <span className="text-emerald-300">{msgLote}</span>
            ) : (
              <span>{selecionadosLote.length} produto(s) selecionado(s) para ação em lote:</span>
            )}
          </div>
          {selecionadosLote.length > 0 && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                disabled={executandoLote}
                onClick={() => void executarAcaoLote('ativar')}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Ativar
              </button>
              <button
                type="button"
                disabled={executandoLote}
                onClick={() => void executarAcaoLote('pausar')}
                className="px-2.5 py-1 rounded-lg bg-stone-700 hover:bg-stone-600 text-white font-bold cursor-pointer"
              >
                Pausar
              </button>
              <button
                type="button"
                disabled={executandoLote}
                onClick={() => void executarAcaoLote('esgotar')}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
              >
                Marcar Esgotado
              </button>
              <button
                type="button"
                disabled={executandoLote}
                onClick={() => void executarAcaoLote('ilimitado')}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
              >
                Liberar Ilimitado
              </button>
              <div className="inline-flex items-center gap-1 bg-stone-800 px-1.5 py-0.5 rounded-lg border border-stone-700">
                <input
                  type="text"
                  value={ajustePrecoLotePct}
                  onChange={(e) => setAjustePrecoLotePct(e.target.value)}
                  className="w-10 bg-transparent text-center font-mono text-xs text-white outline-none"
                  title="Use valor positivo para aumento ou negativo para desconto (ex: -10)"
                />
                <span className="text-stone-400 text-[10px]">%</span>
                <button
                  type="button"
                  disabled={executandoLote}
                  onClick={() => void executarAcaoLote('preco_pct')}
                  className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
                >
                  Reajustar
                </button>
              </div>
              <button
                type="button"
                disabled={executandoLote}
                onClick={() => void executarAcaoLote('excluir')}
                className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-bold cursor-pointer"
              >
                Excluir
              </button>
            </div>
          )}
        </div>
      )}

      {/* BANNERS DE ALERTA DE ESTOQUE ZERADO / BAIXO */}
      {(() => {
        const zerados = estoque.filter(
          (p) => !ehProdutoEstoqueIlimitado(p) && Number(p.quantidade || 0) <= 0
        );
        const baixos = estoque.filter(
          (p) =>
            !ehProdutoEstoqueIlimitado(p) &&
            Number(p.quantidade || 0) > 0 &&
            Number(p.quantidade || 0) <= Number(p.estoqueMinimoAlerta ?? 5)
        );
        return (
          <>
            {zerados.length > 0 && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-red-900 text-xs shadow-2xs">
                <div className="flex items-center gap-2.5 font-bold">
                  <div className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <span>
                    {zerados.length === 1
                      ? `Atenção: 1 item com estoque zerado (${zerados[0].nome})!`
                      : `Atenção: ${zerados.length} itens com estoque zerado no momento!`}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-red-700 bg-red-100/80 px-2.5 py-1 rounded-lg">
                  Consta como ESGOTADO para os clientes
                </span>
              </div>
            )}
            {baixos.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-amber-900 text-xs shadow-2xs">
                <div className="flex items-center gap-2.5 font-bold">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                  <span>
                    {baixos.length === 1
                      ? `Estoque Baixo: ${baixos[0].nome} (${baixos[0].quantidade} un restantes)!`
                      : `Estoque Baixo: ${baixos.length} produtos/bebidas atingiram o limite de alerta!`}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-amber-800">Programe a reposição</span>
              </div>
            )}
          </>
        );
      })()}

      {/* TABELA DO CATÁLOGO */}
      <div className="md:hidden space-y-2.5">
        {estoqueOrdenadoEFiltrado.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-xs text-stone-500">
            {filtroSemFoto || filtroCategoriaTabela !== 'todas'
              ? 'Nenhum produto corresponde ao filtro selecionado.'
              : 'Nenhum produto cadastrado no cardápio desta loja. Clique em + Novo Produto para começar.'}
          </div>
        ) : (
          estoqueOrdenadoEFiltrado.map((p, idx) => {
            const ilimitado = ehProdutoEstoqueIlimitado(p);
            const vaiCozinha = produtoVaiParaCozinha(p);
            const promoAtiva = isPromocaoFoodAtiva(p);
            const marcadoLote = selecionadosLote.includes(p.codigo);
            return (
              <div
                key={`mob-${p.codigo}_${idx}`}
                className={`rounded-2xl border p-3 space-y-2.5 text-xs ${
                  marcadoLote ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-stone-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={marcadoLote}
                    onChange={() => toggleSelecionadoLote(p.codigo)}
                    className="accent-red-700 w-4 h-4 mt-1 shrink-0 cursor-pointer"
                    aria-label={`Selecionar ${p.nome}`}
                  />
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                    {p.foto ? (
                      <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-stone-400 text-sm">🍕</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-stone-900 text-sm leading-snug break-words">
                      {p.nome}
                    </div>
                    <div className="text-[11px] text-stone-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                      <span>{p.categoria || 'Geral'}</span>
                      <span>•</span>
                      <span className="font-mono">{p.codigo}</span>
                      {p.destaqueFood && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                          🔥 Destaque
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSalvarProdutoFood(
                        { ...p, ativoFood: p.ativoFood === false },
                        p.codigo
                      )
                    }
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 cursor-pointer ${
                      p.ativoFood !== false
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-stone-200 text-stone-700 border border-stone-400'
                    }`}
                  >
                    {p.ativoFood !== false ? 'ATIVO' : 'PAUSADO'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-stone-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-sm text-stone-900">
                      {promoAtiva ? (
                        <>
                          <span className="text-emerald-700">{formatarBRL(Number(p.precoPromocionalFood || 0))}</span>
                          <span className="text-[10px] text-stone-400 line-through font-normal ml-1.5">
                            {formatarBRL(Number(p.preco_venda || 0))}
                          </span>
                        </>
                      ) : (
                        formatarBRL(Number(p.preco_venda || 0))
                      )}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                      {ilimitado ? 'Estoque ∞' : `Est: ${Number(p.quantidade || 0)}`}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        vaiCozinha ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {vaiCozinha ? 'COZINHA' : 'BALCÃO'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => abrirPromoRapida(p)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      promoAtiva
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <Flame className="w-3 h-3" />
                    <span>{promoAtiva ? 'Promo Ativa' : 'Promoção'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={filtroTabelaAtivo || idx === 0}
                      onClick={() => void moverItemOrdem(p, -1)}
                      className="min-h-9 min-w-9 p-2 rounded-lg bg-stone-100 text-stone-600 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      title="Subir"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={filtroTabelaAtivo || idx === estoqueOrdenadoEFiltrado.length - 1}
                      onClick={() => void moverItemOrdem(p, 1)}
                      className="min-h-9 min-w-9 p-2 rounded-lg bg-stone-100 text-stone-600 disabled:opacity-30 cursor-pointer flex items-center justify-center"
                      title="Descer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => iniciarEdicao(p)}
                      className="min-h-9 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExcluirProdutoFood(p)}
                      className="min-h-9 min-w-9 p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer flex items-center justify-center"
                      title="Excluir produto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden md:block bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 text-stone-500 border-b border-stone-200 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={
                      estoqueOrdenadoEFiltrado.length > 0 &&
                      estoqueOrdenadoEFiltrado.every((p) => selecionadosLote.includes(p.codigo))
                    }
                    onChange={() => {
                      if (
                        estoqueOrdenadoEFiltrado.length > 0 &&
                        estoqueOrdenadoEFiltrado.every((p) => selecionadosLote.includes(p.codigo))
                      ) {
                        setSelecionadosLote([]);
                      } else {
                        setSelecionadosLote(estoqueOrdenadoEFiltrado.map((p) => p.codigo));
                      }
                    }}
                    className="accent-red-700 w-3.5 h-3.5 cursor-pointer"
                    title="Selecionar todos visíveis"
                    aria-label="Selecionar todos visíveis"
                  />
                </th>
                <th className="p-3.5">Código</th>
                <th className="p-3.5">Foto</th>
                <th className="p-3.5">Produto</th>
                <th className="p-3.5">Categoria</th>
                <th className="p-3.5">Preço</th>
                <th className="p-3.5">Promoção</th>
                <th className="p-3.5">Estoque</th>
                <th className="p-3.5">Impressão</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {estoqueOrdenadoEFiltrado.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-stone-500 space-y-3">
                    <div>
                      {filtroSemFoto || filtroCategoriaTabela !== 'todas'
                        ? 'Nenhum produto corresponde ao filtro selecionado.'
                        : 'Nenhum produto cadastrado no cardápio desta loja. Clique em + Novo Produto para começar.'}
                    </div>
                  </td>
                </tr>
              ) : (
                estoqueOrdenadoEFiltrado.map((p, idx) => {
                  const ilimitado = ehProdutoEstoqueIlimitado(p);
                  const vaiCozinha = produtoVaiParaCozinha(p);
                  const promoAtiva = isPromocaoFoodAtiva(p);
                  const marcadoLote = selecionadosLote.includes(p.codigo);
                  return (
                    <tr
                      key={`${p.codigo}_${idx}`}
                      className={`transition ${marcadoLote ? 'bg-amber-50/70' : 'hover:bg-stone-50/80'}`}
                    >
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={marcadoLote}
                          onChange={() => toggleSelecionadoLote(p.codigo)}
                          className="accent-red-700 w-3.5 h-3.5 cursor-pointer"
                          aria-label={`Selecionar ${p.nome}`}
                        />
                      </td>
                      <td className="p-3.5 font-mono text-stone-600 font-bold whitespace-nowrap">
                        {p.codigo}
                      </td>
                      <td className="p-3.5">
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                          {p.foto ? (
                            <img src={p.foto} alt={p.nome} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-stone-400 text-xs">🍕</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 min-w-[180px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-stone-900">{p.nome}</span>
                          {p.destaqueFood && (
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
                              title="Destaque nos Mais Pedidos"
                            >
                              🔥 Destaque
                            </span>
                          )}
                        </div>
                        {(p.descricaoFood || p.descricao) && (
                          <span className="text-[11px] text-stone-500 line-clamp-1 block">
                            {p.descricaoFood || p.descricao}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-medium text-stone-600 whitespace-nowrap">
                        {p.categoria || 'Geral'}
                      </td>
                      <td className="p-3.5 font-bold text-stone-900 font-mono whitespace-nowrap">
                        {promoAtiva ? (
                          <div>
                            <span className="text-emerald-700 block">
                              {formatarBRL(Number(p.precoPromocionalFood || 0))}
                            </span>
                            <span className="text-[10px] text-stone-400 line-through font-normal">
                              {formatarBRL(Number(p.preco_venda || 0))}
                            </span>
                          </div>
                        ) : (
                          formatarBRL(Number(p.preco_venda || 0))
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        {promoAtiva ? (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => abrirPromoRapida(p)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white shadow-xs flex items-center gap-1 cursor-pointer transition"
                              title="Editar ou desativar promoção rápida"
                            >
                              <Flame className="w-3 h-3 animate-pulse text-amber-200" />
                              <span>{formatarBRL(Number(p.precoPromocionalFood || 0))}</span>
                            </button>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-stone-500 font-mono">
                                {formatarTempoRestantePromo(p.promocaoFoodAte)}
                              </span>
                              <button
                                type="button"
                                onClick={() => encerrarPromoRapida(p)}
                                className="text-[9px] text-red-500 hover:underline font-bold cursor-pointer"
                                title="Encerrar promoção agora"
                              >
                                (encerrar)
                              </button>
                            </div>
                          </div>
                        ) : isPromocaoFoodAgendada(p) ? (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => abrirPromoRapida(p)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white shadow-xs flex items-center gap-1 cursor-pointer transition"
                              title="Editar ou cancelar promoção agendada"
                            >
                              <Calendar className="w-3 h-3 text-indigo-200" />
                              <span>Agendada · {formatarBRL(Number(p.precoPromocionalFood || 0))}</span>
                            </button>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-indigo-600 font-mono font-semibold">
                                Inicia {formatarDataHoraCurtaPtBr(p.promocaoFoodInicio)}
                              </span>
                              <button
                                type="button"
                                onClick={() => encerrarPromoRapida(p)}
                                className="text-[9px] text-red-500 hover:underline font-bold cursor-pointer"
                                title="Cancelar agendamento"
                              >
                                (cancelar)
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => abrirPromoRapida(p)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-amber-500 hover:text-white text-stone-600 transition flex items-center gap-1 cursor-pointer border border-stone-200 hover:border-amber-500 group"
                            title="Criar promoção rápida com desconto e tempo"
                          >
                            <Tag className="w-3 h-3 text-stone-400 group-hover:text-white" />
                            <span>+ Promoção</span>
                          </button>
                        )}
                      </td>
                      <td className="p-3.5 font-semibold text-stone-600 whitespace-nowrap">
                        {ilimitado ? (
                          <span className="text-[11px] text-stone-400 font-medium">Ilimitado</span>
                        ) : (
                          <div className="space-y-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                                Number(p.quantidade || 0) <= 0
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : Number(p.quantidade || 0) <= Number(p.estoqueMinimoAlerta ?? 5)
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              <Package className="w-3 h-3" />
                              <span>
                                {Number(p.quantidade || 0) <= 0
                                  ? 'Esgotado (0 un)'
                                  : Number(p.quantidade || 0) <= Number(p.estoqueMinimoAlerta ?? 5)
                                  ? `Baixo (${p.quantidade} un)`
                                  : `${p.quantidade} un`}
                              </span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarProdutoFood(
                                    { ...p, quantidade: Math.max(0, Number(p.quantidade || 0) - 1) },
                                    p.codigo
                                  )
                                }
                                title="Diminuir 1 un do estoque"
                                className="w-5 h-5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer border border-stone-200"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSalvarProdutoFood(
                                    { ...p, quantidade: Number(p.quantidade || 0) + 1 },
                                    p.codigo
                                  )
                                }
                                title="Adicionar 1 un ao estoque"
                                className="w-5 h-5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer border border-stone-200"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                            vaiCozinha
                              ? 'bg-amber-50 text-amber-800 border border-amber-200/70'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {vaiCozinha ? 'COZINHA / KDS' : 'BALCÃO / DIRETO'}
                        </span>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onSalvarProdutoFood(
                              { ...p, ativoFood: p.ativoFood === false },
                              p.codigo
                            )
                          }
                          title={
                            p.ativoFood !== false
                              ? 'Clique para pausar este produto no cardápio'
                              : 'Clique para reativar este produto no cardápio'
                          }
                          className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase transition inline-flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                            p.ativoFood !== false
                              ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300'
                              : 'bg-stone-200 hover:bg-stone-300 text-stone-700 border border-stone-400'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              p.ativoFood !== false ? 'bg-emerald-600 animate-pulse' : 'bg-stone-500'
                            }`}
                          />
                          <span>{p.ativoFood !== false ? 'ATIVO' : 'PAUSADO'}</span>
                        </button>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={filtroTabelaAtivo || idx === 0}
                            onClick={() => void moverItemOrdem(p, -1)}
                            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 disabled:opacity-30 cursor-pointer"
                            title={
                              filtroTabelaAtivo
                                ? 'Limpe os filtros para reordenar o cardápio'
                                : 'Subir na ordem do cardápio'
                            }
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={filtroTabelaAtivo || idx === estoqueOrdenadoEFiltrado.length - 1}
                            onClick={() => void moverItemOrdem(p, 1)}
                            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 disabled:opacity-30 cursor-pointer"
                            title={
                              filtroTabelaAtivo
                                ? 'Limpe os filtros para reordenar o cardápio'
                                : 'Descer na ordem do cardápio'
                            }
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(p)}
                            className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Editar produto"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onExcluirProdutoFood(p)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                            title="Excluir produto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* MODAL CADASTRAR NOVO PRODUTO */}
      {modalAberto && (
        <div
          className="fixed inset-0 z-[100050] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharModal();
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[92dvh] border border-stone-200 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-100 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-stone-900 m-0">
                {editandoItem ? 'Editar Produto' : 'Cadastrar Novo Produto'}
              </h3>
              <button
                type="button"
                onClick={fecharModal}
                className="w-7 h-7 rounded-full hover:bg-stone-100 text-stone-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4 abas visuais do cadastro de produto */}
            <div className="px-4 py-2 bg-stone-50 border-b border-stone-200 grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
              {[
                { id: 'basico', label: '1. Produto' },
                {
                  id: 'montagem',
                  label: `2. Montagem${gruposAdicionaisForm.length > 0 ? ` (${gruposAdicionaisForm.length})` : ''}`,
                },
                {
                  id: 'horarios',
                  label: `3. Horários & Tags${
                    diasDisponiveisForm.length > 0 || horarioInicioForm || tagsAlimentaresForm.length > 0
                      ? ' •'
                      : ''
                  }`,
                },
                { id: 'estoque', label: '4. Estoque & Fiscal' },
              ].map((aba) => (
                <button
                  key={aba.id}
                  type="button"
                  onClick={() => setAbaModalProd(aba.id as any)}
                  className={`px-2.5 py-2 rounded-xl text-[11px] font-black transition cursor-pointer border ${
                    abaModalProd === aba.id
                      ? 'bg-red-700 text-white border-red-700 shadow-2xs'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {aba.label}
                </button>
              ))}
            </div>

            <form id="form-prod-food" onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3">
              {erroFormProduto && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold"
                >
                  {erroFormProduto}
                </div>
              )}
              <div className={abaModalProd === 'basico' ? 'space-y-3' : 'hidden'}>
              {/* BUSCA RÁPIDA POR CÓDIGO DE BARRAS (EAN) NAS APIS */}
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2">
                <label className="text-[11px] font-black uppercase text-amber-950 flex items-center gap-1.5">
                  <ScanBarcode className="w-3.5 h-3.5 text-amber-700" />
                  <span>Buscar Produto &amp; Foto por Código de Barras (EAN)</span>
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={codigoBarras}
                    onChange={(e) => setCodigoBarras(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void buscarProdutoPorCodigoBarrasApi();
                      }
                    }}
                    placeholder="Bipe ou digite o EAN (ex: 7894900011517)"
                    className="flex-1 min-w-0 px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs font-mono font-bold text-stone-900 focus:outline-hidden focus:border-amber-600"
                  />
                  <button
                    type="button"
                    disabled={buscandoEanApi}
                    onClick={() => void buscarProdutoPorCodigoBarrasApi()}
                    className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{buscandoEanApi ? 'Buscando...' : 'Buscar na API'}</span>
                  </button>
                </div>
                {statusBuscaEan && (
                  <p
                    className={`text-[11px] font-semibold m-0 ${
                      statusBuscaEan.tipo === 'ok'
                        ? 'text-emerald-700'
                        : statusBuscaEan.tipo === 'erro'
                        ? 'text-red-600'
                        : 'text-amber-800'
                    }`}
                  >
                    {statusBuscaEan.texto}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nome do Produto:
                </label>
                <input
                  type="text"
                  value={prodNome}
                  onChange={(e) => {
                    setProdNome(e.target.value);
                    if (erroFormProduto) setErroFormProduto(null);
                  }}
                  placeholder="Ex: Pizza Quatro Estações"
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Categoria:
                  </label>
                  {criandoCategoria ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={novaCategoriaNome}
                        onChange={(e) => setNovaCategoriaNome(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            confirmarNovaCategoria();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelarNovaCategoria();
                          }
                        }}
                        maxLength={40}
                        autoFocus
                        placeholder="Ex: Pastéis, Esfihas, Combos..."
                        className="flex-1 min-w-0 px-3.5 py-2.5 bg-white border border-emerald-400 rounded-xl text-xs font-semibold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 transition"
                      />
                      <button
                        type="button"
                        onClick={confirmarNovaCategoria}
                        className="shrink-0 w-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer transition"
                        title="Salvar nova categoria"
                        aria-label="Salvar nova categoria"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelarNovaCategoria}
                        className="shrink-0 w-10 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer transition"
                        title="Cancelar"
                        aria-label="Cancelar nova categoria"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <select
                        value={prodCategoria}
                        onChange={(e) => handleCategoriaChange(e.target.value)}
                        className="flex-1 min-w-0 px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900 focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                      >
                        {prodCategoria && !listaCategoriasFormulario.includes(prodCategoria) && (
                          <option value={prodCategoria}>{prodCategoria}</option>
                        )}
                        {listaCategoriasFormulario.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setNovaCategoriaNome('');
                          setCriandoCategoria(true);
                        }}
                        className="shrink-0 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center gap-1 cursor-pointer transition"
                        title="Cadastrar nova categoria"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Nova</span>
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Preço Base (R$):
                  </label>
                  <input
                    type="text"
                    value={prodPreco}
                    onChange={(e) => {
                      setProdPreco(e.target.value);
                      if (erroFormProduto) setErroFormProduto(null);
                    }}
                    placeholder="Ex: 58,00"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-900 font-mono focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Descrição / Ingredientes:
                </label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Ex: Molho caseiro, mussarela especial, orégano..."
                  className="w-full p-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                />
              </div>

              {/* FOTO DO PRODUTO */}
              <div className="space-y-2 p-3 bg-stone-50 border border-stone-200 rounded-xl">
                <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-red-600" />
                  <span>Foto do Produto (Cardápio do Cliente):</span>
                </label>

                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 relative flex items-center justify-center">
                    {prodImagem ? (
                      <img src={prodImagem} alt="Prévia" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] text-stone-400 font-bold text-center p-1 leading-tight">
                        Sem Foto
                      </span>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5 min-w-0">
                    <input
                      type="text"
                      value={prodImagem.startsWith('data:') ? '' : prodImagem}
                      onChange={(e) => setProdImagem(e.target.value)}
                      placeholder={
                        prodImagem.startsWith('data:')
                          ? 'Foto anexada (ou cole URL https://...)'
                          : 'URL da imagem (http://... ou https://...)'
                      }
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-hidden focus:border-red-500 font-mono"
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="px-2.5 py-1 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-md text-[11px] font-bold cursor-pointer transition flex items-center gap-1">
                        <Upload className="w-3 h-3 text-stone-700" />
                        <span>Carregar do Aparelho / Foto</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const comp = await comprimirImagemParaArmazenamento(file, 600, 0.78);
                              setProdImagem(comp);
                            } catch {}
                          }}
                        />
                      </label>
                      {prodImagem && (
                        <button
                          type="button"
                          onClick={() => setProdImagem('')}
                          className="text-[11px] text-red-600 hover:underline font-bold cursor-pointer"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              </div>

              {/* ABA 2: OPÇÕES DE PERSONALIZAÇÃO ESPECÍFICAS DO PRODUTO */}
              <div className={abaModalProd === 'montagem' ? 'space-y-2.5' : 'hidden'}>
                <span className="block text-xs font-bold text-stone-800 uppercase tracking-wider">
                  Opções de Personalização Específicas do Produto:
                </span>

                {/* 1. Tamanhos */}
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-stone-800 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={permitirTamanhos}
                        onChange={(e) => setPermitirTamanhos(e.target.checked)}
                        className="accent-red-700"
                      />
                      <span>Permitir Seleção de Tamanhos</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({tamanhosSel.length} selecionados)
                    </span>
                  </label>
                  {permitirTamanhos && (
                    <div className="pl-3 sm:pl-5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
                      {listaTamanhosBase.map((sz) => {
                        const checked = tamanhosSel.includes(sz.id);
                        return (
                          <label key={sz.id} className="flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setTamanhosSel((prev) =>
                                  prev.includes(sz.id) ? prev.filter((id) => id !== sz.id) : [...prev, sz.id]
                                )
                              }
                              className="accent-red-600 w-3.5 h-3.5"
                            />
                            <span>
                              {sz.nome}
                              {typeof sz.maxSabores === 'number' && !ehCategoriaAcai && !ehCategoriaBurger && (
                                <span className="ml-1 text-[10px] text-stone-400">
                                  ({sz.maxSabores <= 1 ? '1 sabor' : `até ${sz.maxSabores} sabores`})
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Bordas Recheadas */}
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-stone-800 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={permitirBordas}
                        onChange={(e) => setPermitirBordas(e.target.checked)}
                        className="accent-red-700"
                      />
                      <span>Permitir Bordas Recheadas</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({bordasSel.length} selecionadas)
                    </span>
                  </label>
                  {permitirBordas && (
                    <div className="pl-3 sm:pl-5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
                      {listaBordasBase.map((b) => {
                        const checked = bordasSel.includes(b.nome);
                        return (
                          <label key={b.nome} className="flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setBordasSel((prev) =>
                                  prev.includes(b.nome) ? prev.filter((n) => n !== b.nome) : [...prev, b.nome]
                                )
                              }
                              className="accent-red-600 w-3.5 h-3.5"
                            />
                            <span>{b.nome}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2.5. Tipos de Massa */}
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-stone-800 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={permitirMassas}
                        onChange={(e) => setPermitirMassas(e.target.checked)}
                        className="accent-red-700"
                      />
                      <span>Permitir Tipos de Massa</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({massasSel.length} selecionadas)
                    </span>
                  </label>
                  {permitirMassas && (
                    <div className="pl-3 sm:pl-5 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
                      {listaMassasBase.map((m) => {
                        const checked = massasSel.includes(m);
                        return (
                          <label key={m} className="flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setMassasSel((prev) =>
                                  prev.includes(m) ? prev.filter((n) => n !== m) : [...prev, m]
                                )
                              }
                              className="accent-red-600 w-3.5 h-3.5"
                            />
                            <span>{m}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Adicionais / Acompanhamentos */}
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-stone-800 cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={permitirAdicionais}
                        onChange={(e) => setPermitirAdicionais(e.target.checked)}
                        className="accent-red-700"
                      />
                      <span>Permitir Adicionais / Complementos</span>
                    </span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({adicionaisSel.length} selecionados)
                    </span>
                  </label>
                  {permitirAdicionais && (
                    <div className="pl-5 pt-1.5 border-t border-stone-200/60 mt-1 space-y-2">
                      <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-stone-200">
                        <span className="text-[11px] font-bold text-stone-700">
                          Qtd. de adicionais grátis inclusos:
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={maxAdicionaisGratisForm}
                          onChange={(e) => setMaxAdicionaisGratisForm(e.target.value)}
                          className="w-16 bg-stone-50 border border-stone-300 rounded px-2 py-0.5 text-xs font-bold text-stone-900 text-center outline-none focus:border-red-600"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {listaAdicionaisBase.map((ad) => {
                          const checked = adicionaisSel.includes(ad.nome);
                          return (
                            <label key={ad.nome} className="flex items-center gap-1.5 text-[11px] text-stone-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setAdicionaisSel((prev) =>
                                    prev.includes(ad.nome) ? prev.filter((n) => n !== ad.nome) : [...prev, ad.nome]
                                  )
                                }
                                className="accent-red-600 w-3.5 h-3.5"
                              />
                              <span>{ad.nome}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Meio a Meio & KDS */}
                <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={permitirMeioAMeio}
                    onChange={(e) => setPermitirMeioAMeio(e.target.checked)}
                    className="accent-red-700"
                  />
                  <span>Permitir Seleção de Sabores / Meio a Meio (Pizza)</span>
                </label>

                {permitirMeioAMeio && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-amber-950">Regra de preço 2 sabores:</span>
                    <select
                      value={regraMeioAMeioForm}
                      onChange={(e) =>
                        setRegraMeioAMeioForm(e.target.value as 'padrao' | RegraPrecoMeioAMeio)
                      }
                      className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-stone-900"
                    >
                      <option value="padrao">
                        Padrão da loja ({regraPrecoMeioAMeioPadrao === 'media' ? 'Média' : 'Maior valor'})
                      </option>
                      <option value="maior_valor">Sempre cobrar o maior valor</option>
                      <option value="media">Cobrar a média dos 2 sabores</option>
                    </select>
                  </div>
                )}

                {/* 4.2. Grupos de Adicionais (Obrigatório / Opcional, Mínimo e Máximo) */}
                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black text-stone-900 block">
                        Grupos de Adicionais ({gruposAdicionaisForm.length})
                      </span>
                      <span className="text-[10px] text-stone-500">
                        Ex: Ponto da carne (obrig. 1), Molhos (opc. até 2), Frutas do açaí
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => adicionarGrupoAdicional()}
                      className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      + Novo Grupo
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESETS_GRUPOS_ADICIONAIS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => adicionarGrupoAdicional(preset)}
                        className="px-2 py-0.5 rounded-full bg-white hover:bg-red-50 border border-stone-200 hover:border-red-300 text-[10px] font-bold text-stone-700 cursor-pointer"
                      >
                        + {preset.nome}
                      </button>
                    ))}
                  </div>
                  {gruposAdicionaisForm.map((grp, gIdx) => (
                    <div key={grp.id} className="p-2.5 rounded-xl bg-white border border-stone-200 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={grp.nome}
                          onChange={(e) => {
                            const copia = [...gruposAdicionaisForm];
                            copia[gIdx] = { ...grp, nome: e.target.value };
                            setGruposAdicionaisForm(copia);
                          }}
                          placeholder="Nome do grupo (ex: Ponto da Carne)"
                          className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg border border-stone-300 text-xs font-bold"
                        />
                        <label className="flex items-center gap-1 text-[11px] font-bold text-stone-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={grp.obrigatorio}
                            onChange={(e) => {
                              const copia = [...gruposAdicionaisForm];
                              copia[gIdx] = {
                                ...grp,
                                obrigatorio: e.target.checked,
                                minimo: e.target.checked ? Math.max(1, grp.minimo) : 0,
                              };
                              setGruposAdicionaisForm(copia);
                            }}
                            className="accent-red-700"
                          />
                          <span>Obrig.</span>
                        </label>
                        <label className="flex items-center gap-1 text-[10px] font-bold text-stone-600">
                          <span>Mín:</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={grp.minimo}
                            onChange={(e) => {
                              const copia = [...gruposAdicionaisForm];
                              copia[gIdx] = { ...grp, minimo: Math.max(0, Number(e.target.value) || 0) };
                              setGruposAdicionaisForm(copia);
                            }}
                            className="w-12 px-1.5 py-1 rounded-lg border border-stone-300 text-[11px] text-center font-mono text-stone-900"
                          />
                        </label>
                        <label className="flex items-center gap-1 text-[10px] font-bold text-stone-600">
                          <span>Máx:</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={grp.maximo}
                            onChange={(e) => {
                              const copia = [...gruposAdicionaisForm];
                              copia[gIdx] = { ...grp, maximo: Math.max(1, Number(e.target.value) || 1) };
                              setGruposAdicionaisForm(copia);
                            }}
                            className="w-12 px-1.5 py-1 rounded-lg border border-stone-300 text-[11px] text-center font-mono text-stone-900"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setGruposAdicionaisForm((prev) => prev.filter((_, i) => i !== gIdx))
                          }
                          className="p-1 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Remover grupo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1 pl-2 border-l-2 border-stone-200">
                        {grp.opcoes.map((op, oIdx) => (
                          <div key={oIdx} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                            <input
                              type="text"
                              value={op.nome}
                              onChange={(e) => {
                                const copia = [...gruposAdicionaisForm];
                                const ops = [...grp.opcoes];
                                ops[oIdx] = { ...op, nome: e.target.value };
                                copia[gIdx] = { ...grp, opcoes: ops };
                                setGruposAdicionaisForm(copia);
                              }}
                              placeholder="Opção (ex: Bacon extra)"
                              className="flex-1 min-w-[140px] px-2 py-1 rounded border border-stone-200 text-[11px]"
                            />
                            <label className="flex items-center gap-1 text-[10px] font-bold text-stone-500">
                              <span>+ R$</span>
                              <input
                                type="number"
                                min={0}
                                step="0.50"
                                value={op.preco}
                                onChange={(e) => {
                                  const copia = [...gruposAdicionaisForm];
                                  const ops = [...grp.opcoes];
                                  ops[oIdx] = { ...op, preco: Math.max(0, Number(e.target.value) || 0) };
                                  copia[gIdx] = { ...grp, opcoes: ops };
                                  setGruposAdicionaisForm(copia);
                                }}
                                placeholder="0"
                                className="w-16 px-2 py-1 rounded border border-stone-200 text-[11px] font-mono text-right text-stone-900"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const copia = [...gruposAdicionaisForm];
                                copia[gIdx] = { ...grp, opcoes: grp.opcoes.filter((_, i) => i !== oIdx) };
                                setGruposAdicionaisForm(copia);
                              }}
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const copia = [...gruposAdicionaisForm];
                            copia[gIdx] = { ...grp, opcoes: [...grp.opcoes, { nome: '', preco: 0 }] };
                            setGruposAdicionaisForm(copia);
                          }}
                          className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                        >
                          + Adicionar opção
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ABA 3: HORÁRIOS, PREÇO POR DIA & TAGS */}
              <div className={abaModalProd === 'horarios' ? 'space-y-3' : 'hidden'}>
                {/* 4.3. Disponibilidade por Dia/Horário & Preço Especial por Dia da Semana */}
                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-stone-900">
                      Disponibilidade &amp; Preço por Dia
                    </span>
                    <button
                      type="button"
                      onClick={() => setMostrarPrecosDia((v) => !v)}
                      className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                    >
                      {mostrarPrecosDia ? 'Ocultar preços por dia' : '+ Preço por dia da semana'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {DIAS_SEMANA_CURTO.map((diaNome, diaIdx) => {
                      const ativo = diasDisponiveisForm.includes(diaIdx);
                      return (
                        <button
                          key={diaNome}
                          type="button"
                          onClick={() =>
                            setDiasDisponiveisForm((prev) =>
                              prev.includes(diaIdx)
                                ? prev.filter((d) => d !== diaIdx)
                                : [...prev, diaIdx]
                            )
                          }
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                            ativo
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-600 border-stone-200'
                          }`}
                        >
                          {diaNome}
                        </button>
                      );
                    })}
                    <span className="text-[10px] text-stone-400 self-center ml-1">
                      (vazio = todos os dias)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Das:</label>
                      <input
                        type="time"
                        value={horarioInicioForm}
                        onChange={(e) => setHorarioInicioForm(e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-stone-600 mb-0.5">Até:</label>
                      <input
                        type="time"
                        value={horarioFimForm}
                        onChange={(e) => setHorarioFimForm(e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-mono"
                      />
                    </div>
                  </div>
                  {mostrarPrecosDia && (
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 pt-1 border-t border-stone-200">
                      {DIAS_SEMANA_CURTO.map((diaNome, diaIdx) => (
                        <div key={diaNome} className="space-y-0.5">
                          <span className="text-[10px] font-bold text-stone-600 block text-center">
                            {diaNome}
                          </span>
                          <input
                            type="text"
                            value={precosPorDiaForm[diaIdx] || ''}
                            onChange={(e) =>
                              setPrecosPorDiaForm((prev) => ({ ...prev, [diaIdx]: e.target.value }))
                            }
                            placeholder="-"
                            className="w-full px-1.5 py-1 rounded border border-stone-200 bg-white text-[11px] font-mono text-center"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4.4. Tags Alimentares */}
                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <span className="text-xs font-black text-stone-900 block">
                    Tags Alimentares / Porção
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TAGS_ALIMENTARES_CATALOGO.map((tag) => {
                      const ativa = tagsAlimentaresForm.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() =>
                            setTagsAlimentaresForm((prev) =>
                              prev.includes(tag.id)
                                ? prev.filter((x) => x !== tag.id)
                                : [...prev, tag.id]
                            )
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                            ativa
                              ? `${tag.corClasse} ring-1 ring-current`
                              : 'bg-white text-stone-500 border-stone-200'
                          }`}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* OPCÇÕES DE DESTAQUE / COZINHA / PROMOÇÃO (ABA 1: PRODUTO) */}
              <div className={abaModalProd === 'basico' ? 'space-y-2.5 pt-2 border-t border-stone-100' : 'hidden'}>
                <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={imprimeCozinha}
                    onChange={(e) => setImprimeCozinha(e.target.checked)}
                    className="accent-red-700"
                  />
                  <span>Enviar para tela e impressora da cozinha (KDS)</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={destaqueFood}
                    onChange={(e) => setDestaqueFood(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>🔥 Produto em Destaque (topo do cardápio)</span>
                </label>

                <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-rose-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emPromocaoForm}
                      onChange={(e) => setEmPromocaoForm(e.target.checked)}
                      className="accent-red-600"
                    />
                    <span>🏷️ Ativar Promoção neste Produto</span>
                  </label>
                  {emPromocaoForm && (
                    <div className="flex items-center gap-2 pl-5">
                      <span className="text-[11px] font-bold text-rose-900">Preço Promocional (R$):</span>
                      <input
                        type="text"
                        value={precoPromocionalForm}
                        onChange={(e) => setPrecoPromocionalForm(e.target.value)}
                        placeholder="Ex: 39,90"
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white text-xs font-mono font-bold text-stone-900"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* ABA 4: ESTOQUE & FISCAL */}
              <div className={abaModalProd === 'estoque' ? 'space-y-3' : 'hidden'}>
                {/* Controlar Estoque */}
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-black text-amber-950 uppercase cursor-pointer">
                    <input
                      type="checkbox"
                      checked={controlarEstoque}
                      onChange={(e) => setControlarEstoque(e.target.checked)}
                      className="accent-amber-600"
                    />
                    <span>🧺 Controlar estoque deste produto (Ex: Bebidas)</span>
                  </label>
                  {controlarEstoque && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-amber-200/60">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                          Quantidade Atual em Estoque: *
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={qtdEstoque}
                          onChange={(e) => setQtdEstoque(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono font-bold text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                          Estoque Mínimo para Alerta:
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={estoqueMinAlerta}
                          onChange={(e) => setEstoqueMinAlerta(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono font-bold text-stone-900"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Dados Fiscais Completos */}
                <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-sky-900 uppercase">
                      📄 Dados Fiscais (NFC-e / Tributação)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                      Opcional / SEFAZ
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        NCM (8 dígitos):
                      </label>
                      <input
                        type="text"
                        value={ncm}
                        onChange={(e) => setNcm(e.target.value)}
                        placeholder="Ex: 1905.90.90"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-mono font-bold"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        <button
                          type="button"
                          onClick={() => setNcm('1905.90.90')}
                          className="text-[9px] px-1.5 py-0.5 bg-white border border-sky-200 rounded text-sky-700 hover:bg-sky-50 cursor-pointer"
                        >
                          🍕 Pizza (1905.90.90)
                        </button>
                        <button
                          type="button"
                          onClick={() => setNcm('2106.90.90')}
                          className="text-[9px] px-1.5 py-0.5 bg-white border border-sky-200 rounded text-sky-700 hover:bg-sky-50 cursor-pointer"
                        >
                          🍔 Lanches (2106.90.90)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNcm('2202.10.00');
                            setCest('03.010.00');
                            setCfop('5405');
                            setCsosn('500');
                          }}
                          className="text-[9px] px-1.5 py-0.5 bg-white border border-sky-200 rounded text-sky-700 hover:bg-sky-50 cursor-pointer"
                        >
                          🥤 Refri (2202.10.00)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        CEST (Substituição Tributária):
                      </label>
                      <input
                        type="text"
                        value={cest}
                        onChange={(e) => setCest(e.target.value)}
                        placeholder="Ex: 03.010.00"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Código de Barras / GTIN:
                      </label>
                      <input
                        type="text"
                        value={codigoBarras}
                        onChange={(e) => setCodigoBarras(e.target.value)}
                        placeholder="EAN ou 'SEM GTIN'"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">CFOP:</label>
                      <select
                        value={cfop}
                        onChange={(e) => setCfop(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-mono font-semibold"
                      >
                        <option value="5102">5102 - Venda mercadoria adquirida</option>
                        <option value="5101">5101 - Venda produção própria</option>
                        <option value="5405">5405 - Mercadoria com ICMS-ST</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">CSOSN:</label>
                      <select
                        value={csosn}
                        onChange={(e) => setCsosn(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-mono font-semibold"
                      >
                        <option value="102">102 - Simples s/ permissão crédito</option>
                        <option value="500">500 - ICMS cobrado por ST</option>
                        <option value="101">101 - Simples c/ permissão crédito</option>
                        <option value="900">900 - Outros</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">Origem:</label>
                      <select
                        value={origemFiscal}
                        onChange={(e) => setOrigemFiscal(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs font-semibold"
                      >
                        <option value="0">0 - Nacional</option>
                        <option value="1">1 - Estrangeira (Importação direta)</option>
                        <option value="2">2 - Estrangeira (Mercado interno)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 pb-1 sticky bottom-0 bg-white border-t border-stone-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={fecharModal}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-xs"
                >
                  {salvando ? 'Salvando...' : editandoItem ? 'Salvar Alterações' : 'Cadastrar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE PROMOÇÃO RÁPIDA */}
      {quickPromoProduto && (
        <div
          className="fixed inset-0 z-[100080] flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickPromoProduto(null);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5 border border-stone-200">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/30">
                  <Flame className="w-6 h-6 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
                    Promoção Rápida
                  </span>
                  <h3 className="text-base font-black text-stone-900 leading-tight mt-0.5 m-0 break-words">
                    {quickPromoProduto.nome}
                  </h3>
                  <span className="text-xs text-stone-400">
                    Preço normal:{' '}
                    <strong className="text-stone-700 font-mono">
                      {formatarBRL(Number(quickPromoProduto.preco_venda || 0))}
                    </strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickPromoProduto(null)}
                className="p-1.5 rounded-xl hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={salvarPromoRapida} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-800 mb-1">
                  💰 Preço com Desconto Promocional (R$):
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-stone-400 text-xs">
                    R$
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={quickPromoPreco}
                    onChange={(e) => setQuickPromoPreco(e.target.value)}
                    placeholder="Ex: 39,90"
                    className="w-full pl-9 pr-4 py-3 bg-stone-50 border-2 border-stone-200 rounded-2xl text-base font-black font-mono text-stone-900 focus:outline-hidden focus:border-amber-500 focus:bg-white transition"
                  />
                </div>
                {(() => {
                  const precoNormal = Number(quickPromoProduto.preco_venda || 0);
                  const precoNovo = parseFloat(quickPromoPreco.replace(',', '.'));
                  if (!quickPromoPreco || Number.isNaN(precoNovo) || precoNormal <= 0) return null;
                  const economia = Math.max(0, precoNormal - precoNovo);
                  const pctOff = precoNovo < precoNormal ? Math.round((1 - precoNovo / precoNormal) * 100) : 0;
                  return (
                    <div className="mt-1.5 flex items-center justify-between text-xs px-1">
                      <span className="text-stone-500">
                        Economia do cliente:{' '}
                        <strong className="text-emerald-700 font-mono">{formatarBRL(economia)}</strong>
                      </span>
                      {pctOff > 0 && (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded-md text-[10px]">
                          {pctOff}% OFF
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="space-y-2 pt-1 border-t border-stone-100">
                <label className="block text-xs font-bold text-stone-800">
                  ⏱️ Tempo de Duração da Promoção:
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickPromoTipo('horas');
                      if (quickPromoTipo !== 'horas') setQuickPromoValor('4');
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                      quickPromoTipo === 'horas'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Por Horas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickPromoTipo('dias');
                      if (quickPromoTipo !== 'dias') setQuickPromoValor('1');
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                      quickPromoTipo === 'dias'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Por Dias</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickPromoTipo('periodo');
                      if (!quickPromoInicio) {
                        setQuickPromoInicio(paraInputDatetimeLocal(new Date().toISOString()));
                      }
                      if (!quickPromoFim) {
                        setQuickPromoFim(paraInputDatetimeLocal(new Date(Date.now() + 24 * 3600000).toISOString()));
                      }
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                      quickPromoTipo === 'periodo'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Início e Fim</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPromoTipo('indeterminada')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                      quickPromoTipo === 'indeterminada'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <span>Até pausar</span>
                  </button>
                </div>

                {quickPromoTipo === 'horas' && (
                  <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-200/70 space-y-2">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-amber-900">Quantas horas dura?</span>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={quickPromoValor}
                        onChange={(e) => setQuickPromoValor(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded-lg bg-white border border-amber-300 text-center font-mono font-bold text-amber-900 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {[1, 2, 4, 6, 8, 12].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setQuickPromoValor(h.toString())}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold font-mono transition cursor-pointer ${
                            quickPromoValor === h.toString()
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-white text-stone-700 hover:bg-amber-100 border border-stone-200'
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {quickPromoTipo === 'dias' && (
                  <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-200/70 space-y-2">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-amber-900">Quantos dias dura?</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={quickPromoValor}
                        onChange={(e) => setQuickPromoValor(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded-lg bg-white border border-amber-300 text-center font-mono font-bold text-amber-900 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 7, 15].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setQuickPromoValor(d.toString())}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold font-mono transition cursor-pointer ${
                            quickPromoValor === d.toString()
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-white text-stone-700 hover:bg-amber-100 border border-stone-200'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {quickPromoTipo === 'periodo' && (
                  <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200/80 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-amber-900 mb-1">
                          Início da Promoção
                        </label>
                        <input
                          type="datetime-local"
                          value={quickPromoInicio}
                          onChange={(e) => setQuickPromoInicio(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-stone-900 focus:outline-hidden focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-amber-900 mb-1">
                          Fim da Promoção *
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={quickPromoFim}
                          onChange={(e) => setQuickPromoFim(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-stone-900 focus:outline-hidden focus:border-amber-500"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-800/90 m-0 leading-snug">
                      Se escolher uma data/hora futura no início, a promoção fica agendada e entra no cardápio automaticamente no horário definido.
                    </p>
                  </div>
                )}

                {quickPromoTipo === 'indeterminada' && (
                  <p className="text-[11px] text-stone-500 p-2.5 bg-stone-50 rounded-xl border border-stone-200 m-0">
                    A promoção ficará ativa por tempo indeterminado até você clicar no botão de encerrar na tabela.
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setQuickPromoProduto(null)}
                  className="flex-1 py-3 px-4 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition cursor-pointer text-center"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoPromo}
                  className="flex-1 py-3 px-4 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 disabled:opacity-60 active:scale-95 text-stone-950 transition cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                >
                  <Flame className="w-4 h-4 fill-stone-950 text-stone-950" />
                  <span>{salvandoPromo ? 'Ativando...' : 'Ativar Promoção'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
