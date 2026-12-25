import React, { useEffect, useState } from 'react';
import { Camera, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import type { FoodExtraOption, FoodSizeOption, ItemEstoque, TipoFoodProduto } from '../types';
import { comprimirImagemParaArmazenamento } from '../lib/imageCompressor';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';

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
  onFecharModalExterno?: () => void;
  onAbrirModalExterno?: () => void;
  onSalvarProdutoFood: (item: ItemEstoque, editandoCodigo?: string) => Promise<void> | void;
  onExcluirProdutoFood: (item: ItemEstoque) => Promise<void> | void;
}

export const FoodCatalogoAdminPanel: React.FC<FoodCatalogoAdminPanelProps> = ({
  estoque,
  somenteModal = false,
  modalAbertoExterno,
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
  const [prodPreco, setProdPreco] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImagem, setProdImagem] = useState('');

  const [permitirTamanhos, setPermitirTamanhos] = useState(true);
  const [tamanhosSel, setTamanhosSel] = useState<string[]>(['P', 'M', 'G', 'GG']);
  const [permitirBordas, setPermitirBordas] = useState(true);
  const [bordasSel, setBordasSel] = useState<string[]>(BORDAS_PADRAO.map((b) => b.nome));
  const [permitirAdicionais, setPermitirAdicionais] = useState(false);
  const [adicionaisSel, setAdicionaisSel] = useState<string[]>([]);
  const [permitirMeioAMeio, setPermitirMeioAMeio] = useState(true);
  const [imprimeCozinha, setImprimeCozinha] = useState(true);
  const [controlarEstoque, setControlarEstoque] = useState(false);
  const [qtdEstoque, setQtdEstoque] = useState('20');
  const [ncm, setNcm] = useState('');
  const [cest, setCest] = useState('');
  const [salvando, setSalvando] = useState(false);

  const ehCategoriaAcai = prodCategoria.toLowerCase().includes('aça') || prodCategoria.toLowerCase().includes('acai');
  const ehCategoriaBurger = prodCategoria.toLowerCase().includes('hamb') || prodCategoria.toLowerCase().includes('lanche');
  const ehCategoriaBebida = prodCategoria.toLowerCase().includes('bebid') || prodCategoria.toLowerCase().includes('caf');

  const listaTamanhosBase = ehCategoriaAcai
    ? TAMANHOS_PADRAO_ACAI
    : ehCategoriaBurger
    ? TAMANHOS_PADRAO_BURGER
    : TAMANHOS_PADRAO_PIZZA;

  const listaAdicionaisBase = ehCategoriaAcai ? ADICIONAIS_PADRAO_ACAI : ADICIONAIS_PADRAO_SALGADO;

  const iniciarNovoProduto = () => {
    setEditandoItem(null);
    setProdNome('');
    setProdCategoria('Pizzas');
    setProdPreco('');
    setProdDesc('');
    setProdImagem('');
    setPermitirTamanhos(true);
    setTamanhosSel(['P', 'M', 'G', 'GG']);
    setPermitirBordas(true);
    setBordasSel(BORDAS_PADRAO.map((b) => b.nome));
    setPermitirAdicionais(false);
    setAdicionaisSel([]);
    setPermitirMeioAMeio(true);
    setImprimeCozinha(true);
    setControlarEstoque(false);
    setQtdEstoque('20');
    setNcm('');
    setCest('');
    abrirModal();
  };

  useEffect(() => {
    if (modalAbertoExterno && !editandoItem) {
      // mantém estado pronto quando aberto externamente
    }
  }, [modalAbertoExterno, editandoItem]);

  const iniciarEdicao = (item: ItemEstoque) => {
    setEditandoItem(item);
    setProdNome(item.nome || '');
    setProdCategoria(item.categoria || 'Pizzas');
    setProdPreco(String(item.preco_venda ?? '').replace('.', ','));
    setProdDesc(item.descricaoFood || item.descricao || '');
    setProdImagem(item.foto || '');

    const tams = Array.isArray(item.tamanhosFood) ? item.tamanhosFood : [];
    setPermitirTamanhos(tams.length > 0);
    setTamanhosSel(tams.map((t) => t.id));

    const bords = Array.isArray(item.bordasFood) ? item.bordasFood : [];
    setPermitirBordas(bords.length > 0);
    setBordasSel(bords.map((b) => b.nome));

    const adics = Array.isArray(item.adicionaisFood) ? item.adicionaisFood : [];
    setPermitirAdicionais(adics.length > 0);
    setAdicionaisSel(adics.map((a) => a.nome));

    setPermitirMeioAMeio(item.tipoFood === 'pizza' && tams.some((t) => (t.maxSabores || 1) > 1));
    setImprimeCozinha(item.tipoCadastro === 'interno' || item.isCustomizavel === true);

    const ilimitado = ehProdutoEstoqueIlimitado(item);
    setControlarEstoque(!ilimitado);
    setQtdEstoque(ilimitado ? '20' : String(item.quantidade || 0));
    setNcm(item.ncm || '');
    setCest(item.cest || '');
    abrirModal();
  };

  const handleCategoriaChange = (novaCat: string) => {
    setProdCategoria(novaCat);
    if (editandoItem) return;
    const catLower = novaCat.toLowerCase();
    if (catLower.includes('pizza')) {
      setPermitirTamanhos(true);
      setTamanhosSel(['P', 'M', 'G', 'GG']);
      setPermitirBordas(true);
      setBordasSel(BORDAS_PADRAO.map((b) => b.nome));
      setPermitirMeioAMeio(true);
      setPermitirAdicionais(false);
      setImprimeCozinha(true);
      setControlarEstoque(false);
    } else if (catLower.includes('aça') || catLower.includes('acai')) {
      setPermitirTamanhos(true);
      setTamanhosSel(['300', '500', '700', '1L']);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(true);
      setAdicionaisSel(ADICIONAIS_PADRAO_ACAI.map((a) => a.nome));
      setImprimeCozinha(true);
      setControlarEstoque(false);
    } else if (catLower.includes('hamb') || catLower.includes('lanche')) {
      setPermitirTamanhos(true);
      setTamanhosSel(['S', 'D', 'C']);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(true);
      setAdicionaisSel(ADICIONAIS_PADRAO_SALGADO.slice(0, 4).map((a) => a.nome));
      setImprimeCozinha(true);
      setControlarEstoque(false);
    } else if (catLower.includes('bebid') || catLower.includes('caf')) {
      setPermitirTamanhos(false);
      setTamanhosSel([]);
      setPermitirBordas(false);
      setBordasSel([]);
      setPermitirMeioAMeio(false);
      setPermitirAdicionais(false);
      setAdicionaisSel([]);
      setImprimeCozinha(false);
      setControlarEstoque(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = prodNome.trim();
    const precoNum = Number(String(prodPreco || '').replace(',', '.'));
    if (!nomeLimpo) return;
    if (!Number.isFinite(precoNum) || precoNum <= 0) {
      alert('Informe um Preço Base válido.');
      return;
    }

    const prefixo = ehCategoriaAcai
      ? 'ACA'
      : ehCategoriaBurger
      ? 'LAN'
      : ehCategoriaBebida
      ? 'BEB'
      : prodCategoria.toLowerCase().includes('porç')
      ? 'POR'
      : 'PIZ';

    const codigoFinal =
      editandoItem?.codigo ||
      `${prefixo}-${String(estoque.length + 1).padStart(2, '0')}`;

    const tipoFood: TipoFoodProduto = ehCategoriaAcai
      ? 'acai'
      : ehCategoriaBurger
      ? 'burger'
      : prodCategoria.toLowerCase().includes('pizza') || permitirMeioAMeio
      ? 'pizza'
      : 'simples';

    const tamanhosSelecionados = permitirTamanhos
      ? listaTamanhosBase
          .filter((t) => tamanhosSel.includes(t.id))
          .map((t) => ({
            ...t,
            maxSabores: permitirMeioAMeio ? Math.max(t.maxSabores || 1, 2) : 1,
          }))
      : [];

    const bordasSelecionadas = permitirBordas
      ? BORDAS_PADRAO.filter((b) => bordasSel.includes(b.nome))
      : [];

    const adicionaisSelecionados = permitirAdicionais
      ? listaAdicionaisBase.filter((a) => adicionaisSel.includes(a.nome))
      : [];

    const itemFinal: ItemEstoque = {
      ...(editandoItem || {}),
      codigo: codigoFinal,
      nome: nomeLimpo,
      categoria: prodCategoria,
      descricaoFood: prodDesc.trim() || undefined,
      descricao: prodDesc.trim() || undefined,
      preco_venda: Number(precoNum.toFixed(2)),
      preco_custo: editandoItem?.preco_custo || 0,
      foto: prodImagem.trim() || undefined,
      tipoCadastro: imprimeCozinha ? 'interno' : 'padrao',
      estoqueIlimitado: !controlarEstoque,
      quantidade: controlarEstoque ? Math.max(0, Number(qtdEstoque) || 0) : 99999,
      lote: editandoItem?.lote || (controlarEstoque ? 'UNICO' : 'PROD_INTERNA'),
      validade: editandoItem?.validade || '2099-12-31',
      exclusivoLoja: true,
      isCustomizavel:
        tamanhosSelecionados.length > 0 ||
        bordasSelecionadas.length > 0 ||
        adicionaisSelecionados.length > 0 ||
        permitirMeioAMeio,
      tipoFood,
      tamanhosFood: tamanhosSelecionados,
      bordasFood: bordasSelecionadas,
      adicionaisFood: adicionaisSelecionados,
      maxAdicionaisGratis: ehCategoriaAcai ? 3 : 0,
      ncm: ncm.trim() || undefined,
      cest: cest.trim() || undefined,
    };

    setSalvando(true);
    try {
      await onSalvarProdutoFood(itemFinal, editandoItem?.codigo);
      fecharModal();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className={somenteModal ? '' : 'space-y-3'}>
      {!somenteModal && (
        <>
          {/* CABEÇALHO CATÁLOGO & CARDÁPIO DIGITAL (FOTO 1 ATENDEJÁ) */}
      <div className="bg-white rounded-2xl border border-stone-200 px-4 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-black text-stone-900 uppercase tracking-tight m-0">
            CATÁLOGO &amp; CARDÁPIO DIGITAL
          </h2>
          <p className="text-xs text-stone-500 m-0 mt-0.5">
            Gerencie produtos, fotos, preços, receitas e direcionamento de impressão.
          </p>
        </div>
        <button
          type="button"
          onClick={iniciarNovoProduto}
          className="px-4 py-2.5 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>+ Novo Produto</span>
        </button>
      </div>

      {/* TABELA ESTILO ATENDEJÁ (FOTO 1) */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 text-stone-500 border-b border-stone-200 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="p-3.5">Código</th>
                <th className="p-3.5">Foto</th>
                <th className="p-3.5">Produto</th>
                <th className="p-3.5">Categoria</th>
                <th className="p-3.5">Preço</th>
                <th className="p-3.5">Estoque</th>
                <th className="p-3.5">Impressão</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {estoque.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-stone-500">
                    Nenhum produto cadastrado no cardápio desta loja. Clique em{' '}
                    <strong className="text-red-700">+ Novo Produto</strong> para começar.
                  </td>
                </tr>
              ) : (
                estoque.map((p, idx) => {
                  const ilimitado = ehProdutoEstoqueIlimitado(p);
                  const vaiCozinha = p.tipoCadastro === 'interno' || p.isCustomizavel;
                  return (
                    <tr key={`${p.codigo}_${idx}`} className="hover:bg-stone-50/80 transition">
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
                        <span className="font-semibold text-stone-900 block">{p.nome}</span>
                        {(p.descricaoFood || p.descricao) && (
                          <span className="text-[11px] text-stone-500 line-clamp-1">
                            {p.descricaoFood || p.descricao}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-medium text-stone-600 whitespace-nowrap">
                        {p.categoria || 'Geral'}
                      </td>
                      <td className="p-3.5 font-bold text-stone-900 font-mono whitespace-nowrap">
                        R$ {Number(p.preco_venda || 0).toFixed(2).replace('.', ',')}
                      </td>
                      <td className="p-3.5 font-semibold text-stone-600 whitespace-nowrap">
                        {ilimitado ? 'Ilimitado' : `${p.quantidade} un`}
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
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                          ● ATIVO
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(p)}
                            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                            title="Editar produto"
                          >
                            <Edit3 className="w-4 h-4" />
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

      {/* MODAL CADASTRAR NOVO PRODUTO EXATAMENTE COMO FOTO 2 DO ATENDEJÁ */}
      {modalAberto && (
        <div
          className="fixed inset-0 z-[100050] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharModal();
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[92vh] border border-stone-200 flex flex-col overflow-hidden">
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

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nome do Produto:
                </label>
                <input
                  type="text"
                  required
                  value={prodNome}
                  onChange={(e) => setProdNome(e.target.value)}
                  placeholder="Ex: Pizza Quatro Estações"
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Categoria:
                  </label>
                  <select
                    value={prodCategoria}
                    onChange={(e) => handleCategoriaChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-900 focus:outline-hidden focus:border-stone-400 focus:bg-white transition"
                  >
                    {CATEGORIAS_FOOD.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Preço Base (R$):
                  </label>
                  <input
                    type="text"
                    required
                    value={prodPreco}
                    onChange={(e) => setProdPreco(e.target.value)}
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

              {/* OPÇÕES DE PERSONALIZAÇÃO ESPECÍFICAS DO PRODUTO */}
              <div className="space-y-2.5 pt-2 border-t border-stone-100">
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
                    <div className="pl-5 pt-1 grid grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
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
                            <span>{sz.nome}</span>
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
                    <div className="pl-5 pt-1 grid grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
                      {BORDAS_PADRAO.map((b) => {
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
                    <div className="pl-5 pt-1 grid grid-cols-2 gap-1 border-t border-stone-200/60 mt-1">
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

                <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={imprimeCozinha}
                    onChange={(e) => setImprimeCozinha(e.target.checked)}
                    className="accent-red-700"
                  />
                  <span>Enviar para tela e impressora da cozinha (KDS)</span>
                </label>

                {/* Controlar Estoque */}
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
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
                    <div className="flex items-center gap-2 pl-5">
                      <span className="text-[11px] font-bold text-amber-900">Quantidade em estoque:</span>
                      <input
                        type="number"
                        min="0"
                        value={qtdEstoque}
                        onChange={(e) => setQtdEstoque(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-stone-900"
                      />
                    </div>
                  )}
                </div>

                {/* Dados Fiscais */}
                <div className="p-2.5 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-sky-900 uppercase">
                      📄 Dados Fiscais (NFC-e / Tributação)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                      Opcional
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={ncm}
                      onChange={(e) => setNcm(e.target.value)}
                      placeholder="NCM (8 dígitos)"
                      className="px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={cest}
                      onChange={(e) => setCest(e.target.value)}
                      placeholder="CEST (opcional)"
                      className="px-2.5 py-1.5 rounded-lg border border-sky-200 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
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
    </div>
  );
};
