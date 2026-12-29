import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Edit3, Package, Plus, Search, Trash2, X } from 'lucide-react';
import {
  ConfiguracaoDelivery,
  ItemComboPromocao,
  ItemEstoque,
  PromocaoBannerDelivery,
  SegmentoLoja,
} from '../types';
import { comprimirImagemParaArmazenamento } from '../lib/imageCompressor';
import { obterDataLocalISO } from '../lib/dateUtils';
import {
  calcularCombosDisponiveis,
  obterRestantePromocao,
  promocaoBannerEstaVigente,
} from '../utils/promocoesBannerUtils';
import { correspondeBusca } from '../utils/buscaUtils';

interface PromocoesComboModalProps {
  visivel: boolean;
  onFechar: () => void;
  configDelivery: ConfiguracaoDelivery;
  estoque: ItemEstoque[];
  segmentoLoja?: SegmentoLoja;
  onSalvarConfigDelivery: (novaConfig: ConfiguracaoDelivery) => void;
}

export const PromocoesComboModal: React.FC<PromocoesComboModalProps> = ({
  visivel,
  onFechar,
  configDelivery,
  estoque,
  segmentoLoja,
  onSalvarConfigDelivery,
}) => {
  const seloPadraoSegmento =
    segmentoLoja === 'agropecuaria'
      ? 'OFERTA AGRO'
      : segmentoLoja === 'utilidades_lar'
      ? 'OFERTA DO LAR'
      : 'COMBO DA ADEGA';
  const [promocoes, setPromocoes] = useState<PromocaoBannerDelivery[]>(
    configDelivery.promocoesBanner || []
  );
  const [abaAtiva, setAbaAtiva] = useState<'banner' | 'carrossel'>('banner');
  const [promoEditando, setPromoEditando] = useState<PromocaoBannerDelivery | null>(null);
  const [seletorPdvAberto, setSeletorPdvAberto] = useState<boolean>(false);
  const [seletorProdutoCarrosselAberto, setSeletorProdutoCarrosselAberto] = useState<boolean>(false);
  const [rascunhoCarrossel, setRascunhoCarrossel] = useState<
    Record<string, { selecionado: boolean; precoPromo: string; pctDesconto: string }>
  >({});
  const [validadeLoteCarrossel, setValidadeLoteCarrossel] = useState<string>('');
  const [buscaPdv, setBuscaPdv] = useState<string>('');
  const [categoriaPdv, setCategoriaPdv] = useState<string>('todas');

  const prevVisivelRef = useRef<boolean>(false);
  const hojeIso = obterDataLocalISO();

  useEffect(() => {
    const abriuAgora = visivel && !prevVisivelRef.current;
    prevVisivelRef.current = visivel;
    if (abriuAgora) {
      setPromocoes(configDelivery.promocoesBanner || []);
      setPromoEditando(null);
      setSeletorPdvAberto(false);
      setSeletorProdutoCarrosselAberto(false);
    } else if (visivel && !promoEditando && !seletorPdvAberto && !seletorProdutoCarrosselAberto) {
      setPromocoes(configDelivery.promocoesBanner || []);
    }
  }, [visivel, configDelivery.promocoesBanner, promoEditando, seletorPdvAberto, seletorProdutoCarrosselAberto]);

  const produtosUnicosEstoque = useMemo(() => {
    const mapa = new Map<
      string,
      { codigo: string; nome: string; categoria: string; marca?: string; preco: number; foto?: string; saldo: number }
    >();
    (estoque || []).forEach((it) => {
      const cod = String(it.codigo || it.codigo_barras || '').trim();
      const nome = String(it.nome || '').trim();
      if (!cod || !nome) return;
      const atual = mapa.get(cod);
      const saldoItem = it.estoqueIlimitado ? 999999 : Math.max(0, Number(it.quantidade) || 0);
      if (atual) {
        atual.saldo = Math.min(999999, atual.saldo + saldoItem);
        if (!atual.foto && it.foto) atual.foto = it.foto;
      } else {
        mapa.set(cod, {
          codigo: cod,
          nome,
          categoria: String(it.categoria || 'Geral').trim() || 'Geral',
          marca: it.marca,
          preco: Number(it.preco_venda) || 0,
          foto: it.foto,
          saldo: saldoItem,
        });
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [estoque]);

  const categoriasPdv = useMemo(() => {
    const set = new Set<string>();
    produtosUnicosEstoque.forEach((p) => {
      if (p.categoria) set.add(p.categoria);
    });
    return ['todas', ...Array.from(set)];
  }, [produtosUnicosEstoque]);

  const produtosPdvFiltrados = useMemo(() => {
    const q = buscaPdv.trim().toLowerCase();
    return produtosUnicosEstoque.filter((p) => {
      if (categoriaPdv !== 'todas' && p.categoria !== categoriaPdv) return false;
      if (!q) return true;
      return correspondeBusca(q, p.nome, p.codigo, p.marca, p.categoria);
    });
  }, [produtosUnicosEstoque, buscaPdv, categoriaPdv]);

  if (!visivel) return null;

  const persistirListaPromocoes = (novaLista: PromocaoBannerDelivery[]) => {
    setPromocoes(novaLista);
    onSalvarConfigDelivery({
      ...configDelivery,
      promocoesBanner: novaLista,
    });
  };

  const handleAbrirNovaPromo = () => {
    setPromoEditando({
      id: `promo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ativo: true,
      exibicao: 'banner',
      selo: seloPadraoSegmento,
      titulo: '',
      precoPromocional: 0,
      precoOriginal: 0,
      imagemUrl: '',
      itensCombo: [],
      quantidadeDisponivel: undefined,
      quantidadeVendida: 0,
      dataInicio: '',
      dataFim: '',
    });
  };

  const handleSelecionarProdutoCarrossel = (prod: {
    codigo: string;
    nome: string;
    preco: number;
    foto?: string;
  }) => {
    setSeletorProdutoCarrosselAberto(false);
    setPromoEditando({
      id: `promo_item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ativo: true,
      exibicao: 'carrossel',
      selo: 'OFERTA',
      titulo: prod.nome,
      codigoProdutoVinculado: prod.codigo,
      precoPromocional: 0,
      precoOriginal: prod.preco,
      imagemUrl: prod.foto || '',
      itensCombo: [],
      quantidadeDisponivel: undefined,
      quantidadeVendida: 0,
      dataInicio: '',
      dataFim: '',
    });
  };

  const handleAlterarQtdItemComboPdv = (
    prod: { codigo: string; nome: string; preco: number; foto?: string },
    delta: number
  ) => {
    if (!promoEditando) return;
    const atuais = [...(promoEditando.itensCombo || [])];
    const idx = atuais.findIndex((i) => i.codigo === prod.codigo);
    if (idx >= 0) {
      const novaQtd = atuais[idx].quantidade + delta;
      if (novaQtd <= 0) {
        atuais.splice(idx, 1);
      } else {
        atuais[idx] = { ...atuais[idx], quantidade: novaQtd };
      }
    } else if (delta > 0) {
      atuais.push({ codigo: prod.codigo, nome: prod.nome, quantidade: delta });
    }

    const somaOriginal = atuais.reduce((acc, ic) => {
      const info = produtosUnicosEstoque.find((x) => x.codigo === ic.codigo);
      return acc + (info?.preco || 0) * ic.quantidade;
    }, 0);

    setPromoEditando((prev) =>
      prev
        ? {
            ...prev,
            itensCombo: atuais,
            precoOriginal: somaOriginal > 0 ? Number(somaOriginal.toFixed(2)) : undefined,
          }
        : null
    );
  };

  const handleSalvarPromoEditando = () => {
    if (!promoEditando) return;
    if (!promoEditando.titulo.trim()) {
      alert('Informe o Título da promoção ou combo!');
      return;
    }
    if ((Number(promoEditando.precoPromocional) || 0) <= 0) {
      alert('Informe um Preço Promocional maior que zero!');
      return;
    }
    if (promoEditando.dataInicio && promoEditando.dataFim && promoEditando.dataInicio > promoEditando.dataFim) {
      alert('A data de início não pode ser posterior à data de fim da promoção!');
      return;
    }

    const limpa: PromocaoBannerDelivery = {
      ...promoEditando,
      titulo: promoEditando.titulo.trim(),
      selo: promoEditando.selo?.trim() || 'PROMOÇÃO',
      subtitulo: undefined,
      corFundo: undefined,
      precoPromocional: Number(promoEditando.precoPromocional) || 0,
      precoOriginal:
        promoEditando.precoOriginal && Number(promoEditando.precoOriginal) > 0
          ? Number(promoEditando.precoOriginal)
          : undefined,
      quantidadeDisponivel:
        promoEditando.quantidadeDisponivel && Number(promoEditando.quantidadeDisponivel) > 0
          ? Math.round(Number(promoEditando.quantidadeDisponivel))
          : undefined,
      quantidadeVendida: Math.max(0, Number(promoEditando.quantidadeVendida) || 0),
    };

    const existe = promocoes.some((p) => p.id === limpa.id);
    const novaLista = existe
      ? promocoes.map((p) => (p.id === limpa.id ? limpa : p))
      : [limpa, ...promocoes];

    persistirListaPromocoes(novaLista);
    setPromoEditando(null);
  };

  const combosPossiveisEditando =
    promoEditando && (promoEditando.itensCombo || []).length > 0
      ? calcularCombosDisponiveis(promoEditando.itensCombo, estoque, hojeIso)
      : null;

  return (
    <div
      className="fixed inset-0 z-[100060] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !seletorPdvAberto && !seletorProdutoCarrosselAberto) onFechar();
      }}
    >
      <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {promoEditando && (
              <button
                type="button"
                onClick={() => setPromoEditando(null)}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                title="Voltar para lista de cards"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black m-0 truncate">
                {promoEditando ? '✏️ Configurar Promoção / Combo' : '🎯 Promoções & Combos do Cardápio'}
              </h3>
              <p className="text-xs text-slate-300 m-0 mt-0.5 truncate">
                {promoEditando
                  ? 'Monte o combo escolhendo os produtos com foto, defina preço, quantidade máxima e prazo.'
                  : 'As cores do banner são escolhidas automaticamente pelo sistema. Sem promoção ativa, o banner não aparece.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODO 1: LISTA COMPACTA EM CARDS */}
        {!promoEditando ? (
          <>
            <div className="px-4 sm:px-6 pt-2.5 bg-slate-100 border-b border-slate-200 flex items-center gap-2 shrink-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setAbaAtiva('banner')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-black border-b-2 transition cursor-pointer whitespace-nowrap ${
                  abaAtiva === 'banner'
                    ? 'bg-white text-emerald-700 border-emerald-600 shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                🎯 Banners &amp; Combos ({promocoes.filter((p) => p.exibicao !== 'carrossel').length})
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('carrossel')}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-black border-b-2 transition cursor-pointer whitespace-nowrap ${
                  abaAtiva === 'carrossel'
                    ? 'bg-white text-amber-700 border-amber-500 shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                🏷️ Produtos em Promoção ({promocoes.filter((p) => p.exibicao === 'carrossel').length})
              </button>
            </div>

            <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
              {(() => {
                const listaAba = promocoes.filter((p) =>
                  abaAtiva === 'carrossel' ? p.exibicao === 'carrossel' : p.exibicao !== 'carrossel'
                );
                return (
                  <span className="text-xs font-bold text-slate-600">
                    {listaAba.length}{' '}
                    {abaAtiva === 'carrossel' ? 'produto(s) em promoção' : 'banner(s)/combo(s)'} •{' '}
                    <strong className="text-emerald-700">
                      {listaAba.filter((p) => promocaoBannerEstaVigente(p)).length} ativa(s) no cardápio agora
                    </strong>
                  </span>
                );
              })()}
              {abaAtiva === 'carrossel' ? (
                <button
                  type="button"
                  onClick={() => {
                    const inicial: Record<string, { selecionado: boolean; precoPromo: string; pctDesconto: string }> = {};
                    promocoes
                      .filter((p) => p.exibicao === 'carrossel' && p.codigoProdutoVinculado)
                      .forEach((p) => {
                        const cod = String(p.codigoProdutoVinculado || '').trim();
                        const prodEst = produtosUnicosEstoque.find((x) => x.codigo === cod);
                        const base = Number(p.precoOriginal || prodEst?.preco || 0);
                        const promoVal = Number(p.precoPromocional || 0);
                        const pct =
                          base > 0 && promoVal > 0 && promoVal < base
                            ? Math.round(((base - promoVal) / base) * 100)
                            : 0;
                        inicial[cod] = {
                          selecionado: true,
                          precoPromo: promoVal > 0 ? String(promoVal) : '',
                          pctDesconto: pct > 0 ? String(pct) : '',
                        };
                      });
                    setRascunhoCarrossel(inicial);
                    setValidadeLoteCarrossel('');
                    setBuscaPdv('');
                    setCategoriaPdv('todas');
                    setSeletorProdutoCarrosselAberto(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Colocar Produto em Promoção</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAbrirNovaPromo}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nova Promoção / Combo</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {(() => {
                const listaAba = promocoes.filter((p) =>
                  abaAtiva === 'carrossel' ? p.exibicao === 'carrossel' : p.exibicao !== 'carrossel'
                );
                if (listaAba.length === 0) {
                  return (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                      <div className="text-2xl">{abaAtiva === 'carrossel' ? '🏷️' : '🎯'}</div>
                      <p className="text-sm font-bold text-slate-700">
                        {abaAtiva === 'carrossel'
                          ? 'Nenhum produto avulso em promoção no carrossel.'
                          : 'Nenhuma promoção ou combo cadastrado no banner.'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {abaAtiva === 'carrossel'
                          ? 'Clique em "+ Colocar Produto em Promoção" para escolher um item do cardápio (como Coca-Cola) sem precisar colocar no banner.'
                          : 'Clique em "+ Nova Promoção / Combo" para criar seu primeiro card promocional.'}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {listaAba.map((promo) => {
                    const vigente = promocaoBannerEstaVigente(promo);
                    const restanteQtd = obterRestantePromocao(promo);
                    const temCombo = (promo.itensCombo || []).length > 0;
                    const combosEst = temCombo ? calcularCombosDisponiveis(promo.itensCombo, estoque, hojeIso) : null;

                    return (
                      <div
                        key={promo.id}
                        className={`rounded-2xl border p-3.5 bg-white shadow-2xs flex flex-col justify-between gap-3 ${
                          vigente ? 'border-emerald-300' : 'border-slate-200 opacity-85'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {promo.imagemUrl ? (
                              <img
                                src={promo.imagemUrl}
                                alt={promo.titulo}
                                className="w-full h-full object-contain p-0.5"
                              />
                            ) : (
                              <Package className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                {promo.selo || 'PROMOÇÃO'}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                  vigente
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : !promo.ativo
                                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                                    : restanteQtd !== null && restanteQtd <= 0
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {vigente
                                  ? '✅ Visível'
                                  : !promo.ativo
                                  ? '⏸️ Pausada'
                                  : restanteQtd !== null && restanteQtd <= 0
                                  ? '🏁 Esgotada'
                                  : '⏰ Fora do prazo'}
                              </span>
                            </div>

                            <h4 className="text-sm font-black text-slate-900 leading-tight line-clamp-2 m-0">
                              {promo.titulo || 'Sem título'}
                            </h4>

                            <div className="flex items-baseline gap-2">
                              <span className="text-sm font-black text-emerald-700">
                                R$ {Number(promo.precoPromocional || 0).toFixed(2).replace('.', ',')}
                              </span>
                              {promo.precoOriginal && promo.precoOriginal > promo.precoPromocional && (
                                <span className="text-xs text-slate-400 line-through">
                                  R$ {promo.precoOriginal.toFixed(2).replace('.', ',')}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-500">
                              {restanteQtd !== null && (
                                <span className="bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded border border-sky-200">
                                  Restam {restanteQtd} de {promo.quantidadeDisponivel} un
                                </span>
                              )}
                              {temCombo && combosEst !== null && (
                                <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                  Estoque: {combosEst} combo(s)
                                </span>
                              )}
                              {promo.dataFim && (
                                <span>
                                  Até{' '}
                                  {/^\d{4}-\d{2}-\d{2}$/.test(promo.dataFim)
                                    ? promo.dataFim.split('-').reverse().join('/')
                                    : new Date(promo.dataFim).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={promo.ativo}
                              onChange={(e) => {
                                const atualizada = promocoes.map((p) =>
                                  p.id === promo.id ? { ...p, ativo: e.target.checked } : p
                                );
                                persistirListaPromocoes(atualizada);
                              }}
                              className="w-4 h-4 accent-emerald-600 cursor-pointer"
                            />
                            <span>{promo.ativo ? 'Ativa' : 'Pausada'}</span>
                          </label>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPromoEditando(promo)}
                              className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Excluir a promoção "${promo.titulo}"?`)) {
                                  persistirListaPromocoes(promocoes.filter((p) => p.id !== promo.id));
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
                              title="Excluir promoção"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                );
              })()}
            </div>
          </>
        ) : (
          /* MODO 2: FORMULÁRIO LIMPO DE UMA PROMOÇÃO / COMBO */
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Selo (Etiqueta)</label>
                  <input
                    type="text"
                    value={promoEditando.selo || ''}
                    onChange={(e) => setPromoEditando({ ...promoEditando, selo: e.target.value })}
                    placeholder={`Ex: ${seloPadraoSegmento}`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Título da Promoção / Combo *</label>
                  <input
                    type="text"
                    value={promoEditando.titulo}
                    onChange={(e) => setPromoEditando({ ...promoEditando, titulo: e.target.value })}
                    placeholder="Ex: COMBO WHISKY + 2 ENERGÉTICOS + 3 GELOS"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Preço Promocional (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={promoEditando.precoPromocional || ''}
                    onChange={(e) =>
                      setPromoEditando({ ...promoEditando, precoPromocional: Number(e.target.value) || 0 })
                    }
                    placeholder="Ex: 129.90"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Preço Antigo Riscado (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={promoEditando.precoOriginal || ''}
                    onChange={(e) =>
                      setPromoEditando({ ...promoEditando, precoOriginal: Number(e.target.value) || 0 })
                    }
                    placeholder="Ex: 159.90"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  {(promoEditando.itensCombo || []).length > 0 && (
                    <span className="block text-[10px] font-bold text-sky-700 mt-1">
                      Soma dos itens fora do combo: R${' '}
                      {(promoEditando.itensCombo || [])
                        .reduce((acc, ic) => {
                          const info = produtosUnicosEstoque.find((x) => x.codigo === ic.codigo);
                          return acc + (info?.preco || 0) * ic.quantidade;
                        }, 0)
                        .toFixed(2)
                        .replace('.', ',')}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Quantidade de Combos / Ofertas
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={promoEditando.quantidadeDisponivel ?? ''}
                    onChange={(e) =>
                      setPromoEditando({
                        ...promoEditando,
                        quantidadeDisponivel: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
                      })
                    }
                    placeholder="Ex: 10 (vazio = sem limite)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-sky-700"
                  />
                </div>
              </div>

              {/* Bloco Combo PDV com Fotos (oculto para promoções avulsas do carrossel) */}
              {promoEditando.exibicao !== 'carrossel' && (
                <div className="bg-sky-50/70 rounded-xl border border-sky-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="text-xs font-extrabold text-sky-950 block">
                      🧺 Itens do Combo (Baixa Automática no Estoque)
                    </span>
                    <span className="text-[11px] text-sky-800">
                      Escolha os produtos vendo a foto e o estoque para não errar o item.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSeletorPdvAberto(true)}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                  >
                    🖥️ Selecionar Produtos (Tela PDV)
                  </button>
                </div>

                {combosPossiveisEditando !== null && (
                  <div className="text-xs font-extrabold text-emerald-800 bg-emerald-100/80 border border-emerald-200 rounded-lg px-3 py-1.5 inline-block">
                    📦 Estoque atual permite montar: {combosPossiveisEditando} combo(s)
                  </div>
                )}

                {(promoEditando.itensCombo || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(promoEditando.itensCombo || []).map((ic: ItemComboPromocao) => {
                      const prod = produtosUnicosEstoque.find((x) => x.codigo === ic.codigo);
                      const saldo = prod?.saldo ?? 0;
                      const poss = saldo >= 999999 ? '∞' : Math.floor(saldo / ic.quantidade);
                      return (
                        <span
                          key={ic.codigo}
                          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-xs font-bold text-slate-800"
                        >
                          {prod?.foto && (
                            <img src={prod.foto} alt="" className="w-5 h-5 rounded object-contain" />
                          )}
                          <span>
                            {ic.quantidade}x {ic.nome} <span className="text-sky-700">(dá {poss}x)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const novosItens = (promoEditando.itensCombo || []).filter(
                                (x) => x.codigo !== ic.codigo
                              );
                              const novaSoma = novosItens.reduce((acc, itemCombo) => {
                                const info = produtosUnicosEstoque.find((x) => x.codigo === itemCombo.codigo);
                                return acc + (info?.preco || 0) * itemCombo.quantidade;
                              }, 0);
                              setPromoEditando({
                                ...promoEditando,
                                itensCombo: novosItens,
                                precoOriginal: novaSoma > 0 ? Number(novaSoma.toFixed(2)) : undefined,
                              });
                            }}
                            className="text-red-500 hover:text-red-700 font-black cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
                </div>
              )}

              {/* Foto + Datas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Foto da Promoção / Combo</label>
                  <div className="flex items-center gap-2.5">
                    {promoEditando.imagemUrl ? (
                      <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center shadow-2xs">
                        <img
                          src={promoEditando.imagemUrl}
                          alt="Pré-visualização da promoção"
                          className="w-full h-full object-contain p-1"
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400 text-center px-1">
                        Sem foto
                      </div>
                    )}
                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <label className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold cursor-pointer shrink-0">
                          {promoEditando.imagemUrl ? '📷 Trocar Foto' : '📷 Escolher Foto'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const arq = e.target.files?.[0];
                              if (!arq) return;
                              try {
                                const comp = await comprimirImagemParaArmazenamento(arq, 480, 0.8);
                                setPromoEditando((prev) => (prev ? { ...prev, imagemUrl: comp } : null));
                              } catch {}
                            }}
                          />
                        </label>
                        {promoEditando.imagemUrl && (
                          <button
                            type="button"
                            onClick={() => setPromoEditando((prev) => (prev ? { ...prev, imagemUrl: '' } : null))}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={promoEditando.imagemUrl?.startsWith('data:') ? '' : promoEditando.imagemUrl || ''}
                        onChange={(e) => setPromoEditando({ ...promoEditando, imagemUrl: e.target.value })}
                        placeholder={
                          promoEditando.imagemUrl?.startsWith('data:')
                            ? 'Foto anexada (ou cole URL https://...)'
                            : 'Ou cole URL https://...'
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Início (opcional)</label>
                  <input
                    type="datetime-local"
                    value={promoEditando.dataInicio || ''}
                    onChange={(e) => setPromoEditando({ ...promoEditando, dataInicio: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Prazo Final / Validade</label>
                  <input
                    type="datetime-local"
                    value={promoEditando.dataFim || ''}
                    onChange={(e) => setPromoEditando({ ...promoEditando, dataFim: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPromoEditando(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ← Voltar
              </button>
              <button
                type="button"
                onClick={handleSalvarPromoEditando}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Check className="w-4 h-4" />
                <span>Salvar Card da Promoção</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* TELA ESTILO PDV COM FOTOS PARA SELECIONAR OS ITENS DO COMBO */}
      {seletorPdvAberto && promoEditando && (
        <div className="fixed inset-0 z-[100080] bg-slate-900/80 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-slate-50 w-full max-w-5xl h-[92vh] rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h4 className="text-sm sm:text-base font-black m-0">
                  🖥️ Selecionar Produtos para o Combo (Tela PDV)
                </h4>
                <p className="text-[11px] text-slate-300 m-0">
                  Use + e - nos produtos abaixo para montar o combo vendo a foto e o estoque real.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeletorPdvAberto(false)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
              >
                ✓ Concluir ({(promoEditando.itensCombo || []).length} itens)
              </button>
            </div>

            <div className="p-3 bg-white border-b border-slate-200 space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={buscaPdv}
                  onChange={(e) => setBuscaPdv(e.target.value)}
                  placeholder="Buscar produto por nome, marca ou código de barras..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categoriasPdv.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaPdv(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                      categoriaPdv === cat
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'todas' ? 'Todas' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {produtosPdvFiltrados.map((prod) => {
                  const itemNoCombo = (promoEditando.itensCombo || []).find((i) => i.codigo === prod.codigo);
                  const qtdNoCombo = itemNoCombo?.quantidade || 0;
                  return (
                    <div
                      key={prod.codigo}
                      className={`rounded-2xl border p-2.5 bg-white flex flex-col justify-between gap-2 transition ${
                        qtdNoCombo > 0 ? 'border-sky-500 ring-2 ring-sky-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center">
                        {prod.foto ? (
                          <img src={prod.foto} alt={prod.nome} className="w-full h-full object-contain p-1" />
                        ) : (
                          <Package className="w-7 h-7 text-slate-300" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                          {prod.nome}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">Cód: {prod.codigo}</div>
                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="font-extrabold text-emerald-700">
                            R$ {prod.preco.toFixed(2).replace('.', ',')}
                          </span>
                          <span className="font-bold text-slate-600">
                            Est: {prod.saldo >= 999999 ? '∞' : `${prod.saldo} un`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleAlterarQtdItemComboPdv(prod, -1)}
                          disabled={qtdNoCombo <= 0}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-black text-slate-800 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="text-sm font-black text-sky-700">
                          {qtdNoCombo}x
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAlterarQtdItemComboPdv(prod, 1)}
                          className="w-8 h-8 rounded-lg bg-sky-600 hover:bg-sky-700 font-black text-white cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELA ESTILO PDV PARA DEFINIR VALOR OU % INDIVIDUAL DOS PRODUTOS NO CARROSSEL */}
      {seletorProdutoCarrosselAberto && (() => {
        const qtdSelecionados = Object.values(rascunhoCarrossel).filter(
          (r) => r.selecionado && Number(String(r.precoPromo || '').replace(',', '.')) > 0
        ).length;

        const handleSalvarLoteCarrossel = () => {
          const selecionadosEntries = Object.entries(rascunhoCarrossel).filter(
            ([, r]) => r.selecionado
          );

          for (const [cod, r] of selecionadosEntries) {
            const valNum = Number(String(r.precoPromo || '').replace(',', '.'));
            if (!Number.isFinite(valNum) || valNum <= 0) {
              const prodNome = produtosUnicosEstoque.find((x) => x.codigo === cod)?.nome || cod;
              alert(`Informe um valor promocional maior que zero para "${prodNome}" (ou desmarque o item).`);
              return;
            }
          }

          const bannersExistentes = promocoes.filter((p) => p.exibicao !== 'carrossel');
          const codsEstoqueSet = new Set(produtosUnicosEstoque.map((x) => x.codigo));
          const carrosselNaoVinculadosOuForaEstoque = promocoes.filter(
            (p) =>
              p.exibicao === 'carrossel' &&
              (!p.codigoProdutoVinculado || !codsEstoqueSet.has(String(p.codigoProdutoVinculado).trim()))
          );
          const carrosselAtualPorCod = new Map(
            promocoes
              .filter((p) => p.exibicao === 'carrossel' && p.codigoProdutoVinculado)
              .map((p) => [String(p.codigoProdutoVinculado || '').trim(), p])
          );

          const novosCarrossel: PromocaoBannerDelivery[] = [];
          selecionadosEntries.forEach(([cod, r]) => {
            const prod = produtosUnicosEstoque.find((x) => x.codigo === cod);
            if (!prod) return;
            const existente = carrosselAtualPorCod.get(cod);
            const precoPromoNum = Number(Number(String(r.precoPromo || '').replace(',', '.')).toFixed(2));
            novosCarrossel.push({
              id: existente?.id || `promo_item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              ativo: existente ? existente.ativo : true,
              exibicao: 'carrossel',
              selo: existente?.selo || 'OFERTA',
              titulo: existente?.titulo || prod.nome,
              codigoProdutoVinculado: prod.codigo,
              precoPromocional: precoPromoNum,
              precoOriginal: prod.preco,
              imagemUrl: existente?.imagemUrl || prod.foto || '',
              itensCombo: [],
              quantidadeDisponivel: existente?.quantidadeDisponivel,
              quantidadeVendida: existente?.quantidadeVendida || 0,
              dataInicio: existente?.dataInicio || '',
              dataFim: validadeLoteCarrossel ? validadeLoteCarrossel : (existente?.dataFim || ''),
            });
          });

          persistirListaPromocoes([...novosCarrossel, ...carrosselNaoVinculadosOuForaEstoque, ...bannersExistentes]);
          setSeletorProdutoCarrosselAberto(false);
        };

        return (
          <div className="fixed inset-0 z-[100080] bg-slate-900/80 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-slate-50 w-full max-w-5xl h-[92vh] rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
              <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 flex-wrap shrink-0">
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-base font-black m-0">
                    🏷️ Definir Promoção Individual por Produto (Carrossel)
                  </h4>
                  <p className="text-[11px] text-slate-300 m-0">
                    Digite a <strong>% de desconto</strong> ou o <strong>novo valor (R$)</strong> direto em cada item e veja quanto de desconto ele terá.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSeletorProdutoCarrosselAberto(false)}
                    className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSalvarLoteCarrossel}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer shadow-xs"
                  >
                    ✓ Salvar no Carrossel ({qtdSelecionados})
                  </button>
                </div>
              </div>

              <div className="p-3 bg-white border-b border-slate-200 space-y-2 shrink-0">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={buscaPdv}
                      onChange={(e) => setBuscaPdv(e.target.value)}
                      placeholder="Buscar produto por nome, marca ou código de barras..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">Validade (opcional):</span>
                    <input
                      type="datetime-local"
                      value={validadeLoteCarrossel}
                      onChange={(e) => setValidadeLoteCarrossel(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {categoriasPdv.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoriaPdv(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                        categoriaPdv === cat
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'todas' ? 'Todas' : cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 sm:p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {produtosPdvFiltrados.map((prod) => {
                    const rascunho = rascunhoCarrossel[prod.codigo] || {
                      selecionado: false,
                      precoPromo: '',
                      pctDesconto: '',
                    };
                    const novoValNum = Number(String(rascunho.precoPromo || '').replace(',', '.'));
                    const temDescontoValido =
                      rascunho.selecionado && Number.isFinite(novoValNum) && novoValNum > 0 && novoValNum < prod.preco;
                    const economiaReais = temDescontoValido ? prod.preco - novoValNum : 0;
                    const economiaPct = temDescontoValido
                      ? Math.round((economiaReais / prod.preco) * 100)
                      : 0;

                    const atualizarRascunho = (
                      patch: Partial<{ selecionado: boolean; precoPromo: string; pctDesconto: string }>
                    ) => {
                      setRascunhoCarrossel((prev) => ({
                        ...prev,
                        [prod.codigo]: {
                          ...(prev[prod.codigo] || { selecionado: false, precoPromo: '', pctDesconto: '' }),
                          ...patch,
                        },
                      }));
                    };

                    return (
                      <div
                        key={prod.codigo}
                        className={`rounded-2xl border p-3 bg-white flex flex-col justify-between gap-2.5 transition ${
                          rascunho.selecionado
                            ? 'border-amber-400 ring-2 ring-amber-200 bg-amber-50/20'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                            {prod.foto ? (
                              <img src={prod.foto} alt={prod.nome} className="w-full h-full object-contain p-1" />
                            ) : (
                              <Package className="w-6 h-6 text-slate-300" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                                {prod.nome}
                              </div>
                              <input
                                type="checkbox"
                                checked={rascunho.selecionado}
                                onChange={(e) => {
                                  const marcou = e.target.checked;
                                  atualizarRascunho({ selecionado: marcou });
                                }}
                                title="Incluir este produto no carrossel de promoções"
                                className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0 mt-0.5"
                              />
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">Cód: {prod.codigo}</div>
                            <div className="flex items-center justify-between text-[11px] pt-0.5">
                              <span className="font-extrabold text-slate-700">
                                Atual: R$ {prod.preco.toFixed(2).replace('.', ',')}
                              </span>
                              <span className="font-bold text-slate-500">
                                Est: {prod.saldo >= 999999 ? '∞' : `${prod.saldo} un`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Inputs Individuais: % Desconto OU Novo Valor */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              % Desconto
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min="0"
                                max="99"
                                step="1"
                                value={rascunho.pctDesconto}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const pctNum = Math.min(99, Math.max(0, Number(raw) || 0));
                                  if (!raw) {
                                    atualizarRascunho({ pctDesconto: '', precoPromo: '', selecionado: false });
                                    return;
                                  }
                                  const calcPreco = Number((prod.preco * (1 - pctNum / 100)).toFixed(2));
                                  atualizarRascunho({
                                    pctDesconto: raw,
                                    precoPromo: calcPreco > 0 ? String(calcPreco) : '',
                                    selecionado: calcPreco > 0,
                                  });
                                }}
                                placeholder="Ex: 15"
                                className="w-full pl-2.5 pr-6 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-amber-700"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400">
                                %
                              </span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Novo Valor (R$)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={rascunho.precoPromo}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const valNum = Number(String(raw).replace(',', '.'));
                                if (!raw || !Number.isFinite(valNum) || valNum <= 0) {
                                  atualizarRascunho({ precoPromo: raw, pctDesconto: '', selecionado: false });
                                  return;
                                }
                                const pctCalc =
                                  prod.preco > 0 && valNum < prod.preco
                                    ? Math.round(((prod.preco - valNum) / prod.preco) * 100)
                                    : 0;
                                atualizarRascunho({
                                  precoPromo: raw,
                                  pctDesconto: pctCalc > 0 ? String(pctCalc) : '',
                                  selecionado: true,
                                });
                              }}
                              placeholder={prod.preco.toFixed(2)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-emerald-700"
                            />
                          </div>
                        </div>

                        {temDescontoValido ? (
                          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                            <span className="text-slate-600 font-semibold">
                              <span className="line-through text-slate-400 mr-1">
                                R$ {prod.preco.toFixed(2).replace('.', ',')}
                              </span>
                              <strong className="text-emerald-700">
                                R$ {novoValNum.toFixed(2).replace('.', ',')}
                              </strong>
                            </span>
                            <span className="font-black text-rose-600">
                              -{economiaPct}% (-R$ {economiaReais.toFixed(2).replace('.', ',')})
                            </span>
                          </div>
                        ) : rascunho.selecionado && novoValNum > 0 ? (
                          <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            Valor promocional: R$ {novoValNum.toFixed(2).replace('.', ',')}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
