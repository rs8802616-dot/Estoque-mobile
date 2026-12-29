import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Search, Sparkles, X } from 'lucide-react';
import type {
  FoodAddonGroup,
  FoodExtraOption,
  FoodSizeOption,
  ItemEstoque,
  PromocaoCategoriaFood,
  RegraPrecoMeioAMeio,
} from '../types';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from './FoodCatalogoAdminPanel';
import { calcularPrecoPizzaMeioAMeio } from '../utils/foodPromocoesAvancadasUtils';

const MASSAS_PADRAO_PIZZA = ['Tradicional', 'Fina Crocante', 'Pan (Grossa)', 'Integral'];

const ATALHOS_OBS_PIZZA = [
  'Sem cebola',
  'Bem assada',
  'Orégano extra',
  'Cortar em 8 fatias',
];

const ATALHOS_OBS_BURGER = [
  'Sem cebola',
  'Sem picles',
  'Sem tomate',
  'Carne ao ponto',
  'Carne bem passada',
  'Maionese à parte',
];

export interface ResultadoCustomizacaoFood {
  produto: ItemEstoque;
  quantidade: number;
  precoUnitario: number;
  nomeExibicao: string;
  detalheCustomizacao: string;
}

interface FoodCustomizerModalProps {
  visivel: boolean;
  produto: ItemEstoque | null;
  saboresCatalogo?: string[];
  produtosSaboresCatalogo?: ItemEstoque[];
  massasPadrao?: string[];
  regraPrecoMeioAMeioPadrao?: RegraPrecoMeioAMeio;
  promocoesCategoriaFood?: Record<string, PromocaoCategoriaFood>;
  onFechar: () => void;
  onConfirmar: (resultado: ResultadoCustomizacaoFood) => void;
}

export const FoodCustomizerModal: React.FC<FoodCustomizerModalProps> = ({
  visivel,
  produto,
  saboresCatalogo = [],
  produtosSaboresCatalogo = [],
  massasPadrao,
  regraPrecoMeioAMeioPadrao = 'maior_valor',
  promocoesCategoriaFood,
  onFechar,
  onConfirmar,
}) => {
  const tamanhos = useMemo<FoodSizeOption[]>(
    () => (Array.isArray(produto?.tamanhosFood) ? produto!.tamanhosFood : []),
    [produto]
  );
  const bordas = useMemo<FoodExtraOption[]>(
    () => (Array.isArray(produto?.bordasFood) ? produto!.bordasFood : []),
    [produto]
  );
  const adicionais = useMemo<FoodExtraOption[]>(
    () => (Array.isArray(produto?.adicionaisFood) ? produto!.adicionaisFood : []),
    [produto]
  );
  const gruposAdicionais = useMemo<FoodAddonGroup[]>(
    () =>
      Array.isArray(produto?.gruposAdicionaisFood)
        ? produto!.gruposAdicionaisFood.filter(
            (g) => g && g.nome && Array.isArray(g.opcoes) && g.opcoes.length > 0
          )
        : [],
    [produto]
  );
  const saboresDisponiveis = useMemo<string[]>(() => {
    const proprios = Array.isArray(produto?.saboresFood) ? produto!.saboresFood : [];
    const base = proprios.length > 0 ? proprios : saboresCatalogo;
    const unicos = Array.from(new Set(base.map((s) => String(s || '').trim()).filter(Boolean)));
    if (produto?.nome && !unicos.includes(produto.nome)) {
      unicos.unshift(produto.nome);
    }
    return unicos;
  }, [produto, saboresCatalogo]);

  const maxGratis = Math.max(0, Number(produto?.maxAdicionaisGratis) || 0);
  const ehPizza = produto?.tipoFood === 'pizza';
  const massasDisponiveis = useMemo<string[]>(() => {
    const proprias = Array.isArray(produto?.massasFood) ? produto!.massasFood : [];
    if (proprias.length > 0) return proprias;
    if (ehPizza) {
      return Array.isArray(massasPadrao) && massasPadrao.length > 0
        ? massasPadrao
        : MASSAS_PADRAO_PIZZA;
    }
    return [];
  }, [produto, ehPizza, massasPadrao]);

  const [tamanhoSel, setTamanhoSel] = useState<FoodSizeOption | null>(null);
  const [primeiroSabor, setPrimeiroSabor] = useState<string>('');
  const [meioAMeio, setMeioAMeio] = useState<boolean>(false);
  const [segundoSabor, setSegundoSabor] = useState<string>('');
  const [buscaSegundoSabor, setBuscaSegundoSabor] = useState<string>('');
  const [bordaSel, setBordaSel] = useState<FoodExtraOption | null>(null);
  const [massaSel, setMassaSel] = useState<string>('');
  const [adicionaisQtd, setAdicionaisQtd] = useState<Record<string, number>>({});
  const [selecoesGrupos, setSelecoesGrupos] = useState<Record<string, Record<string, number>>>({});
  const [observacao, setObservacao] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);

  const lastInitKeyRef = useRef<string>('');
  useEffect(() => {
    if (!visivel || !produto) {
      lastInitKeyRef.current = '';
      return;
    }
    const initKey = String(produto.codigo || produto.nome || '');
    if (lastInitKeyRef.current === initKey) {
      return;
    }
    lastInitKeyRef.current = initKey;
    setTamanhoSel(tamanhos[0] || null);
    setPrimeiroSabor(produto.nome);
    setMeioAMeio(false);
    setSegundoSabor(
      saboresDisponiveis.find((s) => s.toLowerCase() !== produto.nome.toLowerCase()) ||
        saboresDisponiveis[0] ||
        ''
    );
    setBuscaSegundoSabor('');
    setBordaSel(bordas[0] || null);
    setMassaSel(massasDisponiveis[0] || '');
    setAdicionaisQtd({});
    setSelecoesGrupos({});
    setObservacao('');
    setQuantidade(1);
  }, [visivel, produto, tamanhos, bordas, saboresDisponiveis, massasDisponiveis]);

  if (!visivel || !produto) return null;

  const normalizarNomeSabor = (s: string) =>
    String(s || '').replace(/^pizza\s+/i, '').trim().toLowerCase();

  const encontrarProdutoSabor = (nomeSabor: string): ItemEstoque | undefined =>
    produtosSaboresCatalogo.find(
      (p) =>
        p.nome.toLowerCase() === nomeSabor.toLowerCase() ||
        normalizarNomeSabor(p.nome) === normalizarNomeSabor(nomeSabor)
    );

  const primeiroSaborEfetivo = (ehPizza && primeiroSabor ? primeiroSabor : produto.nome).trim();
  const prodPrimeiroSabor = ehPizza ? encontrarProdutoSabor(primeiroSaborEfetivo) || produto : produto;
  const prodSegundoSabor =
    ehPizza && (tamanhoSel?.maxSabores || 1) > 1 && meioAMeio && segundoSabor
      ? encontrarProdutoSabor(segundoSabor)
      : undefined;

  const obterPrecoSaborEfetivo = (itemSabor: ItemEstoque): number => {
    const agora = new Date();
    const base = obterPrecoEfetivoFood(itemSabor, agora);
    if (
      produto &&
      itemSabor.codigo === produto.codigo &&
      !isPromocaoFoodAtiva(itemSabor, agora.getTime()) &&
      Number(produto.preco_venda || 0) > 0 &&
      Number(produto.preco_venda || 0) < base
    ) {
      return Number(produto.preco_venda);
    }
    const precoDia = Number(itemSabor.precoPorDiaSemanaFood?.[agora.getDay()] || 0);
    if (isPromocaoFoodAtiva(itemSabor, agora.getTime()) || (Number.isFinite(precoDia) && precoDia > 0)) {
      return base;
    }
    const catSabor = String(itemSabor.categoria || '').trim();
    const promoCat = catSabor ? promocoesCategoriaFood?.[catSabor] : undefined;
    const pctDesc =
      promoCat?.ativo && Number(promoCat.descontoPercentual || 0) > 0
        ? Math.min(90, Math.max(0, Number(promoCat.descontoPercentual)))
        : 0;
    if (pctDesc > 0 && base > 0) {
      return Number((base * (1 - pctDesc / 100)).toFixed(2));
    }
    return base;
  };

  const regraMeioAMeioEfetiva: RegraPrecoMeioAMeio =
    produto.regraPrecoMeioAMeio || regraPrecoMeioAMeioPadrao || 'maior_valor';
  const precoBasePrimeiro = obterPrecoSaborEfetivo(prodPrimeiroSabor);
  const precoBaseSegundo = prodSegundoSabor ? obterPrecoSaborEfetivo(prodSegundoSabor) : precoBasePrimeiro;
  const basePreco = prodSegundoSabor
    ? regraMeioAMeioEfetiva === 'media'
      ? (precoBasePrimeiro + precoBaseSegundo) / 2
      : Math.max(precoBasePrimeiro, precoBaseSegundo)
    : precoBasePrimeiro;
  const promoAtiva = isPromocaoFoodAtiva(produto);
  const mult = tamanhoSel ? Number(tamanhoSel.multiplicador) || 1 : 1;
  const custoTamanho = prodSegundoSabor
    ? calcularPrecoPizzaMeioAMeio(precoBasePrimeiro, precoBaseSegundo, mult, regraMeioAMeioEfetiva)
    : basePreco * mult;
  const custoBorda = bordaSel ? Number(bordaSel.preco) || 0 : 0;

  let gratisRestantes = maxGratis;
  const custoAdicionais = adicionais.reduce((acc, ad) => {
    const qtdAd = Math.max(0, Number(adicionaisQtd[ad.nome] || 0));
    if (qtdAd <= 0) return acc;
    const p = Number(ad.preco) || 0;
    if (p === 0) return acc;
    let totalItem = 0;
    for (let i = 0; i < qtdAd; i++) {
      if (gratisRestantes > 0) {
        gratisRestantes -= 1;
      } else {
        totalItem += p;
      }
    }
    return acc + totalItem;
  }, 0);

  const custoGrupos = gruposAdicionais.reduce((acc, grp) => {
    const selMap = selecoesGrupos[grp.id] || {};
    return (
      acc +
      grp.opcoes.reduce((sub, op) => {
        const q = Math.max(0, Number(selMap[op.nome] || 0));
        return sub + q * Math.max(0, Number(op.preco) || 0);
      }, 0)
    );
  }, 0);

  const totalSelecionadoGrupo = (grupoId: string): number => {
    const selMap = selecoesGrupos[grupoId] || {};
    return Object.values(selMap).reduce((sum, q) => sum + Math.max(0, Number(q || 0)), 0);
  };

  const gruposInvalidos = gruposAdicionais.filter((grp) => {
    const minExigido = grp.obrigatorio ? Math.max(1, Number(grp.minimo) || 1) : Math.max(0, Number(grp.minimo) || 0);
    return totalSelecionadoGrupo(grp.id) < minExigido;
  });

  const alterarOpcaoGrupo = (grp: FoodAddonGroup, op: FoodExtraOption, delta: number) => {
    const maxGrp = Math.max(1, Number(grp.maximo) || 1);
    setSelecoesGrupos((prev) => {
      const atualMap = { ...(prev[grp.id] || {}) };
      if (maxGrp === 1) {
        if (delta > 0) {
          return { ...prev, [grp.id]: { [op.nome]: 1 } };
        }
        delete atualMap[op.nome];
        return { ...prev, [grp.id]: atualMap };
      }
      const totalAtual = Object.values(atualMap).reduce((s, q) => s + Math.max(0, Number(q || 0)), 0);
      const qAtual = Math.max(0, Number(atualMap[op.nome] || 0));
      if (delta > 0 && totalAtual >= maxGrp) return prev;
      const prox = Math.max(0, qAtual + delta);
      if (prox === 0) delete atualMap[op.nome];
      else atualMap[op.nome] = prox;
      return { ...prev, [grp.id]: atualMap };
    });
  };

  const precoUnitarioFinal = Math.max(
    0,
    Math.round((custoTamanho + custoBorda + custoAdicionais + custoGrupos) * 100) / 100
  );
  const precoTotalFinal = Math.round(precoUnitarioFinal * quantidade * 100) / 100;

  const alterarQtdAdicional = (op: FoodExtraOption, delta: number) => {
    setAdicionaisQtd((prev) => {
      const atual = Math.max(0, Number(prev[op.nome] || 0));
      const proximo = Math.max(0, Math.min(5, atual + delta));
      if (proximo === 0) {
        const copia = { ...prev };
        delete copia[op.nome];
        return copia;
      }
      return { ...prev, [op.nome]: proximo };
    });
  };

  const toggleAdicionalSimples = (op: FoodExtraOption) => {
    setAdicionaisQtd((prev) => {
      const atual = Math.max(0, Number(prev[op.nome] || 0));
      if (atual > 0) {
        const copia = { ...prev };
        delete copia[op.nome];
        return copia;
      }
      return { ...prev, [op.nome]: 1 };
    });
  };

  const adicionarAtalhoObs = (textoAtalho: string) => {
    setObservacao((prev) => {
      const atual = prev.trim();
      if (!atual) return textoAtalho;
      if (atual.toLowerCase().includes(textoAtalho.toLowerCase())) return atual;
      return `${atual}, ${textoAtalho}`;
    });
  };

  const podeMeioAMeio = ehPizza && (tamanhoSel?.maxSabores || 1) > 1 && saboresDisponiveis.length > 1;
  const outrosSaboresMeio = saboresDisponiveis.filter(
    (s) => s.toLowerCase() !== primeiroSaborEfetivo.toLowerCase()
  );
  const baseSaboresMeio = outrosSaboresMeio.length > 0 ? outrosSaboresMeio : saboresDisponiveis;
  const saboresFiltradosMeio = baseSaboresMeio.filter((sab) => {
    if (!buscaSegundoSabor.trim()) return true;
    return sab.toLowerCase().includes(buscaSegundoSabor.trim().toLowerCase());
  });
  const atalhosObs = ehPizza ? ATALHOS_OBS_PIZZA : produto.tipoFood === 'burger' ? ATALHOS_OBS_BURGER : [];

  const handleConfirmar = () => {
    if (gruposInvalidos.length > 0) return;
    const partes: string[] = [];
    if (tamanhoSel) {
      partes.push(tamanhoSel.detalhe ? `${tamanhoSel.nome} (${tamanhoSel.detalhe})` : tamanhoSel.nome);
    }
    if (podeMeioAMeio && meioAMeio && segundoSabor) {
      partes.push(`1/2 ${primeiroSaborEfetivo} + 1/2 ${segundoSabor}`);
    } else if (ehPizza && primeiroSaborEfetivo !== produto.nome) {
      partes.push(`Sabor: ${primeiroSaborEfetivo}`);
    }
    if (bordaSel && bordaSel.nome.toLowerCase() !== 'sem borda') {
      partes.push(
        bordaSel.preco > 0
          ? `Borda ${bordaSel.nome} (+R$ ${bordaSel.preco.toFixed(2).replace('.', ',')})`
          : `Borda ${bordaSel.nome}`
      );
    }
    if (massaSel) {
      partes.push(`Massa: ${massaSel}`);
    }
    for (const grp of gruposAdicionais) {
      const selMap = selecoesGrupos[grp.id] || {};
      const escolhas = grp.opcoes
        .filter((op) => (selMap[op.nome] || 0) > 0)
        .map((op) => {
          const q = selMap[op.nome] || 1;
          return q > 1 ? `${q}x ${op.nome}` : op.nome;
        });
      if (escolhas.length > 0) {
        partes.push(`${grp.nome}: ${escolhas.join(', ')}`);
      }
    }
    const listaAdicsTexto = adicionais
      .filter((a) => (adicionaisQtd[a.nome] || 0) > 0)
      .map((a) => {
        const q = adicionaisQtd[a.nome] || 1;
        return q > 1 ? `${q}x ${a.nome}` : a.nome;
      });
    if (listaAdicsTexto.length > 0) {
      partes.push(`Adic: ${listaAdicsTexto.join(', ')}`);
    }
    if (observacao.trim()) {
      partes.push(`Obs: ${observacao.trim()}`);
    }

    const nomeExibicao =
      podeMeioAMeio && meioAMeio && segundoSabor
        ? `1/2 ${primeiroSaborEfetivo} + 1/2 ${segundoSabor}`
        : primeiroSaborEfetivo;

    onConfirmar({
      produto,
      quantidade,
      precoUnitario: precoUnitarioFinal,
      nomeExibicao,
      detalheCustomizacao: partes.join(' • '),
    });
  };

  const temColunaEsquerda = tamanhos.length > 0 || podeMeioAMeio;
  const resumoSelecaoDesktop = [
    tamanhoSel?.nome,
    podeMeioAMeio && meioAMeio && segundoSabor
      ? `1/2 ${primeiroSaborEfetivo} + 1/2 ${segundoSabor}`
      : primeiroSaborEfetivo,
    bordaSel && bordaSel.nome.toLowerCase() !== 'sem borda' ? `Borda ${bordaSel.nome}` : null,
    massaSel ? `Massa ${massaSel}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div
      className="fixed inset-0 z-[100120] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        className={`bg-white w-full ${
          temColunaEsquerda ? 'sm:max-w-lg lg:max-w-4xl xl:max-w-5xl' : 'sm:max-w-lg lg:max-w-2xl'
        } max-h-[92dvh] lg:max-h-[88dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden`}
      >
        {/* Header compacto estilo app de delivery */}
        <div className="bg-stone-900 text-white px-3.5 sm:px-4 lg:px-6 py-2.5 lg:py-3.5 shrink-0 border-b border-stone-800">
          <div className="w-9 h-1 bg-white/25 rounded-full mx-auto mb-1.5 sm:hidden" />
          <div className="flex items-center justify-between gap-2.5 lg:gap-4">
            <div className="flex items-center gap-2.5 lg:gap-3.5 min-w-0 flex-1">
              {produto.foto && (
                <img
                  src={produto.foto}
                  alt={produto.nome}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl object-cover shrink-0 border border-white/15 bg-stone-800"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-red-400 leading-none">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>{ehPizza ? 'Monte sua Pizza' : 'Personalize'}</span>
                </div>
                <h3 className="text-sm sm:text-base lg:text-lg font-black leading-tight m-0 mt-0.5 flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{produto.nome}</span>
                  {promoAtiva && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black uppercase shrink-0 leading-none">
                      Promo
                    </span>
                  )}
                </h3>
                {produto.descricaoFood && (
                  <p className="hidden lg:block text-xs text-stone-300 mt-0.5 line-clamp-2 m-0 leading-snug">
                    {produto.descricaoFood}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden lg:flex flex-col items-end pr-2 shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Unitário
                </span>
                <span className="text-base font-black font-mono text-amber-300 leading-tight">
                  R$ {precoUnitarioFinal.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <button
                type="button"
                onClick={onFechar}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Corpo com scroll (2 colunas independentes no computador, 1 coluna no celular) */}
        <div
          className={
            temColunaEsquerda
              ? 'flex-1 overflow-y-auto lg:overflow-hidden lg:grid lg:grid-cols-12'
              : 'flex-1 overflow-y-auto p-3.5 sm:p-4 lg:p-5 space-y-3.5 divide-y divide-stone-100'
          }
        >
          <div
            className={
              temColunaEsquerda
                ? 'p-3.5 sm:p-4 lg:p-5 lg:col-span-6 lg:overflow-y-auto lg:border-r lg:border-stone-200 space-y-3.5 lg:space-y-4 divide-y divide-stone-100 lg:divide-y-0'
                : 'contents'
            }
          >
          {produto.descricaoFood && (
            <p className="lg:hidden text-[11px] text-stone-500 m-0 pb-2 leading-snug">
              {produto.descricaoFood}
            </p>
          )}
          {/* 1. Tamanhos */}
          {tamanhos.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                    {ehPizza ? '1. Escolha o Tamanho' : '1. Escolha a Opção / Tamanho'}
                  </span>
                  <span className="text-[11px] text-stone-500">Escolha 1 opção</span>
                </div>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-stone-900 text-white uppercase">
                  Obrigatório
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 lg:gap-2">
                {tamanhos.map((tam) => {
                  const ativo = tamanhoSel?.id === tam.id;
                  const precoTam = Math.round(basePreco * (Number(tam.multiplicador) || 1) * 100) / 100;
                  return (
                    <button
                      key={tam.id}
                      type="button"
                      onClick={() => {
                        setTamanhoSel(tam);
                        if ((tam.maxSabores || 1) <= 1) setMeioAMeio(false);
                      }}
                      className={`w-full p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                        ativo
                          ? 'border-red-600 bg-red-50/70 text-stone-900'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            ativo ? 'border-red-600' : 'border-stone-300'
                          }`}
                        >
                          {ativo && <span className="w-2 h-2 rounded-full bg-red-600" />}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold leading-tight">{tam.nome}</div>
                          {(tam.detalhe || (ehPizza && (tam.maxSabores || 1) > 1)) && (
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              {tam.detalhe || ''}
                              {ehPizza && (tam.maxSabores || 1) > 1
                                ? `${tam.detalhe ? ' • ' : ''}Até ${tam.maxSabores} sabores`
                                : ''}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-black text-stone-900 shrink-0">
                        R$ {precoTam.toFixed(2).replace('.', ',')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Escolha 1 ou 2 Sabores (Pizza) */}
          {podeMeioAMeio && (
            <div className="pt-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                    2. Quantos Sabores?
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {regraMeioAMeioEfetiva === 'media'
                      ? 'Cobrança: média dos 2 sabores escolhidos'
                      : 'Cobrança: prevalece o maior valor entre os sabores'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMeioAMeio(false)}
                  className={`p-2 sm:p-2.5 rounded-xl border text-[11px] sm:text-xs font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                    !meioAMeio
                      ? 'border-red-600 bg-red-600 text-white shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <span>🍕 1 Sabor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMeioAMeio(true)}
                  className={`p-2 sm:p-2.5 rounded-xl border text-[11px] sm:text-xs font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                    meioAMeio
                      ? 'border-red-600 bg-red-600 text-white shadow-xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <span>🍕🍕 2 Sabores (1/2)</span>
                </button>
              </div>

              {meioAMeio && (
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-stone-500 font-bold block">1º Sabor (1/2):</label>
                    <select
                      value={primeiroSaborEfetivo}
                      onChange={(e) => {
                        const novo1 = e.target.value;
                        setPrimeiroSabor(novo1);
                        if (segundoSabor.toLowerCase() === novo1.toLowerCase()) {
                          const alt = saboresDisponiveis.find((s) => s.toLowerCase() !== novo1.toLowerCase());
                          if (alt) setSegundoSabor(alt);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-black text-stone-900 outline-none focus:border-red-500"
                    >
                      {saboresDisponiveis.map((sab) => (
                        <option key={sab} value={sab}>
                          {sab}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={buscaSegundoSabor}
                      onChange={(e) => setBuscaSegundoSabor(e.target.value)}
                      placeholder="Buscar 2º sabor..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 bg-white text-xs text-stone-900 focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div className="lg:max-h-72 lg:overflow-y-auto space-y-1.5 pr-0.5">
                    {saboresFiltradosMeio.map((sab) => {
                      const ativo = segundoSabor === sab;
                      const prodSab = encontrarProdutoSabor(sab);
                      const precoSab = prodSab
                        ? Math.round(obterPrecoSaborEfetivo(prodSab) * mult * 100) / 100
                        : null;
                      return (
                        <button
                          key={sab}
                          type="button"
                          onClick={() => setSegundoSabor(sab)}
                          className={`w-full p-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2.5 ${
                            ativo
                              ? 'border-red-600 bg-red-50 text-stone-900'
                              : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {prodSab?.foto ? (
                              <img
                                src={prodSab.foto}
                                alt={sab}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover shrink-0 bg-stone-100"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center text-base shrink-0">
                                🍕
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold truncate">{sab}</div>
                              {prodSab?.descricaoFood && (
                                <div className="text-[10px] text-stone-500 truncate">
                                  {prodSab.descricaoFood}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {precoSab !== null && (
                              <span className="text-[11px] font-mono font-bold text-stone-700">
                                R$ {precoSab.toFixed(2).replace('.', ',')}
                              </span>
                            )}
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                                ativo
                                  ? 'bg-red-600 text-white'
                                  : 'bg-stone-100 text-stone-500 border border-stone-200'
                              }`}
                            >
                              {ativo ? <Check className="w-3 h-3" /> : '+'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          </div>

          <div
            className={
              temColunaEsquerda
                ? 'px-3.5 pb-4 pt-3.5 sm:px-4 sm:pb-4 lg:p-5 lg:col-span-6 lg:overflow-y-auto lg:bg-stone-50/40 border-t border-stone-100 lg:border-t-0 space-y-3.5 lg:space-y-4 divide-y divide-stone-100 lg:divide-y-0'
                : 'contents'
            }
          >
          {/* 3. Borda Recheada */}
          {bordas.length > 0 && (
            <div className={temColunaEsquerda ? 'space-y-2' : 'pt-3.5 space-y-2'}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                  Borda Recheada
                </span>
                <span className="text-[10px] font-bold text-stone-500">Escolha 1 opção</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 lg:gap-2">
                {bordas.map((b) => {
                  const ativo = bordaSel?.nome === b.nome;
                  return (
                    <button
                      key={b.nome}
                      type="button"
                      onClick={() => setBordaSel(b)}
                      className={`w-full p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        ativo
                          ? 'border-red-600 bg-red-50/70 text-stone-900 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            ativo ? 'border-red-600' : 'border-stone-300'
                          }`}
                        >
                          {ativo && <span className="w-2 h-2 rounded-full bg-red-600" />}
                        </span>
                        <span className="text-xs font-bold truncate">{b.nome}</span>
                      </div>
                      <span className="text-[11px] font-mono font-extrabold shrink-0">
                        {b.preco > 0 ? `+R$ ${b.preco.toFixed(2).replace('.', ',')}` : 'Grátis'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3.5. Tipo de Massa */}
          {massasDisponiveis.length > 0 && (
            <div className="pt-3.5 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                Tipo de Massa
              </span>
              <div className="grid grid-cols-2 gap-2">
                {massasDisponiveis.map((m) => {
                  const ativo = massaSel === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMassaSel(m)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        ativo
                          ? 'border-red-600 bg-red-50/70 text-stone-900 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <span className="text-xs font-bold truncate">{m}</span>
                      {ativo && <Check className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3.8. Grupos de Adicionais (Obrigatório / Opcional com Mínimo e Máximo) */}
          {gruposAdicionais.map((grp) => {
            const totalSel = totalSelecionadoGrupo(grp.id);
            const maxGrp = Math.max(1, Number(grp.maximo) || 1);
            const minGrp = grp.obrigatorio
              ? Math.max(1, Number(grp.minimo) || 1)
              : Math.max(0, Number(grp.minimo) || 0);
            const pendente = totalSel < minGrp;
            const selMap = selecoesGrupos[grp.id] || {};
            return (
              <div key={grp.id} className="pt-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                      {grp.nome}
                    </span>
                    <span className="text-[11px] text-stone-500">
                      {minGrp > 0
                        ? `Escolha de ${minGrp} a ${maxGrp} opção(ões)`
                        : `Escolha até ${maxGrp} opção(ões)`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono font-bold text-stone-500">
                      {totalSel}/{maxGrp}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                        grp.obrigatorio
                          ? pendente
                            ? 'bg-stone-900 text-white'
                            : 'bg-emerald-600 text-white'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {grp.obrigatorio ? (pendente ? 'Obrigatório' : 'Ok') : 'Opcional'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 lg:gap-2">
                  {grp.opcoes.map((op) => {
                    const qOp = Math.max(0, Number(selMap[op.nome] || 0));
                    const ativo = qOp > 0;
                    const bloqueadoMais = maxGrp > 1 && totalSel >= maxGrp;
                    return (
                      <div
                        key={`${grp.id}_${op.nome}`}
                        onClick={
                          maxGrp === 1
                            ? () => alterarOpcaoGrupo(grp, op, ativo && !grp.obrigatorio ? -1 : 1)
                            : () => alterarOpcaoGrupo(grp, op, ativo ? -1 : 1)
                        }
                        className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                          ativo
                            ? 'border-red-600 bg-red-50/60 text-stone-900'
                            : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 ${
                              maxGrp === 1 ? 'rounded-full' : 'rounded-md'
                            } border-2 flex items-center justify-center shrink-0 ${
                              ativo ? 'border-red-600 bg-red-600 text-white' : 'border-stone-300 bg-white'
                            }`}
                          >
                            {ativo && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span className="text-xs font-bold truncate">{op.nome}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-mono font-bold text-stone-700">
                            {Number(op.preco) > 0
                              ? `+R$ ${Number(op.preco).toFixed(2).replace('.', ',')}`
                              : 'Grátis'}
                          </span>
                          {maxGrp > 1 && ativo && (
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => alterarOpcaoGrupo(grp, op, -1)}
                                className="w-8 h-8 sm:w-6 sm:h-6 rounded-md bg-white border border-stone-300 flex items-center justify-center text-stone-800 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-4 text-center font-mono text-[11px] font-black">{qOp}</span>
                              <button
                                type="button"
                                disabled={bloqueadoMais}
                                onClick={() => alterarOpcaoGrupo(grp, op, 1)}
                                className="w-8 h-8 sm:w-6 sm:h-6 rounded-md bg-red-600 text-white disabled:opacity-40 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* 4. Adicionais / Acompanhamentos */}
          {adicionais.length > 0 && (
            <div className="pt-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-stone-900 block">
                    Adicionais &amp; Complementos
                  </span>
                  <span className="text-[11px] text-stone-500">
                    Escolha quantos desejar para turbinar seu pedido
                  </span>
                </div>
                {maxGratis > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {maxGratis} grátis
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 lg:gap-2">
                {adicionais.map((ad) => {
                  const qtdAd = Math.max(0, Number(adicionaisQtd[ad.nome] || 0));
                  const ativo = qtdAd > 0;
                  const ehGratis = Number(ad.preco) <= 0;
                  return (
                    <div
                      key={ad.nome}
                      onClick={ehGratis ? () => toggleAdicionalSimples(ad) : undefined}
                      className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 ${
                        ehGratis ? 'cursor-pointer' : ''
                      } ${
                        ativo
                          ? 'border-emerald-600 bg-emerald-50/70 text-stone-900'
                          : 'border-stone-200 bg-white text-stone-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{ad.nome}</div>
                        <div className="text-[11px] font-mono font-bold text-emerald-700">
                          {ad.preco > 0 ? `+R$ ${ad.preco.toFixed(2).replace('.', ',')}` : 'Grátis'}
                        </div>
                      </div>
                      {ehGratis ? (
                        <span
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                            ativo
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-stone-300 bg-white text-stone-400'
                          }`}
                        >
                          {ativo ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {qtdAd > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => alterarQtdAdicional(ad, -1)}
                                className="w-7 h-7 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 flex items-center justify-center text-stone-800 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-4 text-center font-mono text-xs font-black">
                                {qtdAd}
                              </span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => alterarQtdAdicional(ad, 1)}
                            className="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Observação com atalhos rápidos */}
          <div className="pt-3.5 space-y-2">
            <label className="block text-xs font-black uppercase tracking-wider text-stone-900">
              Observação para a Cozinha (opcional)
            </label>
            {atalhosObs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {atalhosObs.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => adicionarAtalhoObs(tag)}
                    className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer transition"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            )}
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Sem cebola, carne ao ponto, caprichar no leite em pó..."
              className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-red-500"
            />
          </div>
          </div>
        </div>

        {/* Footer fixo */}
        <div className="px-3 sm:px-5 lg:px-6 py-3 sm:py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-2xl p-1 shrink-0">
            <button
              type="button"
              onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
              className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-800 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center text-sm font-black font-mono text-stone-900">
              {quantidade}
            </span>
            <button
              type="button"
              onClick={() => setQuantidade((q) => q + 1)}
              className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden lg:flex flex-col min-w-0 flex-1 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Resumo da seleção
            </span>
            <span className="text-xs font-bold text-stone-800 truncate">
              {resumoSelecaoDesktop}
            </span>
          </div>

          <button
            type="button"
            disabled={gruposInvalidos.length > 0}
            onClick={handleConfirmar}
            className={`flex-1 lg:flex-none lg:min-w-[250px] py-3 px-3 sm:px-4 lg:px-5 rounded-2xl text-white text-xs sm:text-sm font-black flex items-center justify-between gap-2 shadow-sm transition ${
              gruposInvalidos.length > 0
                ? 'bg-stone-400 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700 active:bg-red-800 cursor-pointer'
            }`}
          >
            <span className="truncate">
              {gruposInvalidos.length > 0
                ? `Complete: ${gruposInvalidos[0].nome}`
                : 'Adicionar'}
            </span>
            <span className="font-mono font-extrabold text-amber-200 shrink-0">
              R$ {precoTotalFinal.toFixed(2).replace('.', ',')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
