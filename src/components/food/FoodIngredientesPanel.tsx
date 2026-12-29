import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  Layers,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { IngredienteFood } from '../../types';

const UNIDADES_INGREDIENTE = [
  'un',
  'kg',
  'g',
  'L',
  'pacotes',
  'latas',
  'bisnagas',
  'garrafas',
  'maços',
  'sacos',
  'potes',
  'barris',
];

const CATEGORIAS_INGREDIENTE = [
  'Carnes & Frios',
  'Queijos & Laticínios',
  'Massas & Farinhas',
  'Molhos & Condimentos',
  'Hortifruti',
  'Bebidas & Insumos',
  'Embalagens',
  'Sobremesas & Açaí',
  'Outros',
];

interface FoodIngredientesPanelProps {
  ingredientes: IngredienteFood[];
  onSalvarIngredientes: (novos: IngredienteFood[]) => Promise<void> | void;
}

export const FoodIngredientesPanel: React.FC<FoodIngredientesPanelProps> = ({
  ingredientes,
  onSalvarIngredientes,
}) => {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'critico' | 'zerado' | 'adequado'>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas');
  const [ordenacao, setOrdenacao] = useState<'menor_estoque' | 'maior_estoque' | 'nome' | 'categoria'>('menor_estoque');
  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyVal, setEditingQtyVal] = useState<string>('');
  const [copiadoOk, setCopiadoOk] = useState(false);

  // Modal Cadastro/Edição
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoIng, setEditandoIng] = useState<IngredienteFood | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formCodigo, setFormCodigo] = useState('');
  const [formCategoria, setFormCategoria] = useState(CATEGORIAS_INGREDIENTE[0]);
  const [formQuantidade, setFormQuantidade] = useState('0');
  const [formUnidade, setFormUnidade] = useState('un');
  const [formMinimo, setFormMinimo] = useState('10');
  const [formCusto, setFormCusto] = useState('');
  const [formLocal, setFormLocal] = useState('');
  const [formObs, setFormObs] = useState('');

  // Modal Reposição em Lote
  const [modalLoteAberto, setModalLoteAberto] = useState(false);
  const [qtdLote, setQtdLote] = useState<string>('10');

  const parseNumeroBr = (raw: string): number => {
    const s = String(raw || '').trim();
    if (!s) return NaN;
    if (s.includes(',')) {
      return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    }
    return parseFloat(s);
  };

  const isCritico = (ing: IngredienteFood) =>
    Number(ing.quantidade || 0) <= Math.max(0, Number(ing.estoqueMinimo || 0));

  const ingredientesCriticos = useMemo(
    () => ingredientes.filter((ing) => isCritico(ing)),
    [ingredientes]
  );

  const kpis = useMemo(() => {
    const total = ingredientes.length;
    const baixos = ingredientes.filter((i) => i.quantidade > 0 && isCritico(i)).length;
    const zerados = ingredientes.filter((i) => Number(i.quantidade || 0) <= 0).length;
    const valorTotal = ingredientes.reduce(
      (acc, i) => acc + Math.max(0, Number(i.quantidade || 0)) * Math.max(0, Number(i.custoUnitario || 0)),
      0
    );
    return { total, baixos, zerados, valorTotal };
  }, [ingredientes]);

  const categoriasDisponiveis = useMemo(() => {
    const set = new Set(ingredientes.map((i) => i.categoria).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [ingredientes]);

  const listaFiltrada = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const list = ingredientes.filter((ing) => {
      if (filtroStatus === 'zerado' && Number(ing.quantidade || 0) > 0) return false;
      if (filtroStatus === 'critico' && !isCritico(ing)) return false;
      if (filtroStatus === 'adequado' && isCritico(ing)) return false;
      if (filtroCategoria !== 'todas' && ing.categoria !== filtroCategoria) return false;
      if (q) {
        const match =
          String(ing.nome || '').toLowerCase().includes(q) ||
          String(ing.codigo || '').toLowerCase().includes(q) ||
          String(ing.localArmazenamento || '').toLowerCase().includes(q) ||
          String(ing.categoria || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (ordenacao === 'menor_estoque') return Number(a.quantidade || 0) - Number(b.quantidade || 0);
      if (ordenacao === 'maior_estoque') return Number(b.quantidade || 0) - Number(a.quantidade || 0);
      if (ordenacao === 'categoria')
        return String(a.categoria || '').localeCompare(String(b.categoria || ''), 'pt-BR');
      return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
    });
  }, [ingredientes, busca, filtroStatus, filtroCategoria, ordenacao]);

  const handleQuickAdjust = async (id: string, delta: number) => {
    const agora = new Date().toISOString();
    const atualizados = ingredientes.map((ing) =>
      ing.id === id
        ? {
            ...ing,
            quantidade: Math.max(0, Math.round((Number(ing.quantidade || 0) + delta) * 100) / 100),
            atualizadoEm: agora,
          }
        : ing
    );
    await onSalvarIngredientes(atualizados);
  };

  const handleSaveInlineQty = async (id: string) => {
    const val = parseNumeroBr(editingQtyVal);
    if (!Number.isNaN(val) && val >= 0) {
      const agora = new Date().toISOString();
      const atualizados = ingredientes.map((ing) =>
        ing.id === id ? { ...ing, quantidade: Math.round(val * 100) / 100, atualizadoEm: agora } : ing
      );
      await onSalvarIngredientes(atualizados);
    }
    setEditingQtyId(null);
  };

  const handleCopyShoppingList = async () => {
    const itens = ingredientesCriticos.length > 0 ? ingredientesCriticos : ingredientes;
    const linhas = [
      `LISTA DE COMPRAS / INSUMOS (${new Date().toLocaleDateString('pt-BR')})`,
      ...itens.map(
        (i) =>
          `- ${i.nome} (${i.categoria}): atual ${i.quantidade} ${i.unidade} | mín. ${i.estoqueMinimo} ${i.unidade}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(linhas.join('\n'));
      setCopiadoOk(true);
      setTimeout(() => setCopiadoOk(false), 2500);
    } catch {
      alert(linhas.join('\n'));
    }
  };

  const abrirModalNovo = () => {
    setEditandoIng(null);
    setFormNome('');
    setFormCodigo('');
    setFormCategoria(CATEGORIAS_INGREDIENTE[0]);
    setFormQuantidade('0');
    setFormUnidade('un');
    setFormMinimo('10');
    setFormCusto('');
    setFormLocal('');
    setFormObs('');
    setModalAberto(true);
  };

  const abrirModalEditar = (ing: IngredienteFood) => {
    setEditandoIng(ing);
    setFormNome(ing.nome);
    setFormCodigo(ing.codigo || '');
    setFormCategoria(ing.categoria || CATEGORIAS_INGREDIENTE[0]);
    setFormQuantidade(String(ing.quantidade));
    setFormUnidade(ing.unidade || 'un');
    setFormMinimo(String(ing.estoqueMinimo ?? 10));
    setFormCusto(ing.custoUnitario ? String(ing.custoUnitario).replace('.', ',') : '');
    setFormLocal(ing.localArmazenamento || '');
    setFormObs(ing.observacoes || '');
    setModalAberto(true);
  };

  const handleSalvarModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNome.trim()) return;
    const qtd = Math.max(0, parseNumeroBr(formQuantidade) || 0);
    const min = Math.max(0, parseNumeroBr(formMinimo) || 0);
    const custo = Math.max(0, parseNumeroBr(formCusto) || 0);
    const agora = new Date().toISOString();

    const novo: IngredienteFood = {
      id: editandoIng?.id || `ing_${Date.now()}`,
      nome: formNome.trim(),
      codigo: formCodigo.trim() || undefined,
      categoria: formCategoria,
      quantidade: qtd,
      unidade: formUnidade,
      estoqueMinimo: min,
      custoUnitario: custo > 0 ? custo : undefined,
      localArmazenamento: formLocal.trim() || undefined,
      observacoes: formObs.trim() || undefined,
      atualizadoEm: agora,
    };

    const lista = editandoIng
      ? ingredientes.map((i) => (i.id === editandoIng.id ? novo : i))
      : [novo, ...ingredientes];
    await onSalvarIngredientes(lista);
    setModalAberto(false);
  };

  const handleExcluir = async (id: string) => {
    if (!confirm('Deseja realmente excluir este ingrediente?')) return;
    await onSalvarIngredientes(ingredientes.filter((i) => i.id !== id));
  };

  const handleBatchRestockCritical = async () => {
    const add = Math.max(1, parseNumeroBr(qtdLote) || 10);
    const agora = new Date().toISOString();
    const atualizados = ingredientes.map((ing) =>
      isCritico(ing)
        ? { ...ing, quantidade: Math.round((Number(ing.quantidade || 0) + add) * 100) / 100, atualizadoEm: agora }
        : ing
    );
    await onSalvarIngredientes(atualizados);
    setModalLoteAberto(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-stone-900 m-0 flex items-center gap-2">
            <Package className="w-5 h-5 text-red-700" />
            <span>Controle de Insumos &amp; Ingredientes</span>
          </h3>
          <p className="text-xs text-stone-500 m-0">
            Gerencie matérias-primas, embalagens, alertas críticos e custo imobilizado na cozinha.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShoppingList}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700 cursor-pointer flex items-center gap-1.5"
          >
            {copiadoOk ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiadoOk ? 'Lista Copiada!' : 'Copiar Lista'}</span>
          </button>
          {ingredientesCriticos.length > 0 && (
            <button
              type="button"
              onClick={() => setModalLoteAberto(true)}
              className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-black text-amber-800 cursor-pointer flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Repor Críticos em Lote ({ingredientesCriticos.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={abrirModalNovo}
            className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Ingrediente</span>
          </button>
        </div>
      </div>

      {/* Banner de Alerta Crítico */}
      {ingredientesCriticos.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 font-black text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {ingredientesCriticos.length} ingrediente(s) abaixo do mínimo ou com menos de 10 unidades!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFiltroStatus(filtroStatus === 'critico' ? 'todos' : 'critico')}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
            >
              {filtroStatus === 'critico' ? 'Mostrar Todos' : 'Filtrar Críticos'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ingredientesCriticos.slice(0, 8).map((ing) => (
              <button
                key={ing.id}
                type="button"
                onClick={() => handleQuickAdjust(ing.id, 10)}
                title="Clique para repor +10 rapidamente"
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 hover:border-amber-400 text-[11px] font-bold text-stone-800 cursor-pointer flex items-center gap-1.5"
              >
                <span>{ing.nome}</span>
                <span className="text-red-600 font-black">
                  ({ing.quantidade} {ing.unidade})
                </span>
                <span className="text-emerald-700 font-black">+10</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-stone-500">Total Cadastrados</div>
          <div className="text-xl font-black text-stone-900 mt-0.5">{kpis.total}</div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-amber-700">Estoque Baixo</div>
          <div className="text-xl font-black text-amber-900 mt-0.5">{kpis.baixos}</div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-red-700">Zerados / Ruptura</div>
          <div className="text-xl font-black text-red-900 mt-0.5">{kpis.zerados}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 min-w-0">
          <div className="text-[11px] font-bold text-emerald-700 truncate">Custo em Estoque</div>
          <div className="text-base sm:text-xl font-black text-emerald-900 mt-0.5 tabular-nums leading-tight truncate">
            R$ {kpis.valorTotal.toFixed(2).replace('.', ',')}
          </div>
        </div>
      </div>

      {/* Filtros e Ordenação */}
      <div className="flex flex-wrap items-center gap-2 bg-stone-50 border border-stone-200 rounded-2xl p-2.5">
        <div className="relative flex-1 min-w-[200px] w-full sm:w-auto">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar ingrediente, código, local..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs text-stone-900 outline-none focus:border-red-600"
          />
        </div>
        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value as any)}
          className="w-full sm:w-auto min-w-0 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700"
        >
          <option value="todos">Status: Todos</option>
          <option value="critico">Críticos / Baixo</option>
          <option value="zerado">Zerados</option>
          <option value="adequado">Adequados</option>
        </select>
        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="w-full sm:w-auto min-w-0 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700"
        >
          <option value="todas">Categoria: Todas</option>
          {categoriasDisponiveis.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={ordenacao}
          onChange={(e) => setOrdenacao(e.target.value as any)}
          className="w-full sm:w-auto min-w-0 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-700"
        >
          <option value="menor_estoque">Menor Estoque</option>
          <option value="maior_estoque">Maior Estoque</option>
          <option value="nome">Ordem Alfabética</option>
          <option value="categoria">Por Categoria</option>
        </select>
      </div>

      {/* Tabela */}
      {listaFiltrada.length === 0 ? (
        <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-8 text-center">
          <p className="text-sm font-bold text-stone-600 m-0">Nenhum ingrediente encontrado.</p>
          <p className="text-xs text-stone-400 mt-1 mb-3">
            Cadastre seus insumos (queijos, farinhas, carnes, embalagens) para controlar o estoque da cozinha.
          </p>
          <button
            type="button"
            onClick={abrirModalNovo}
            className="px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-black cursor-pointer"
          >
            + Cadastrar Primeiro Ingrediente
          </button>
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-2.5">
            {listaFiltrada.map((ing) => {
              const zerado = Number(ing.quantidade || 0) <= 0;
              const crit = isCritico(ing);
              return (
                <div
                  key={`mob-${ing.id}`}
                  className={`rounded-2xl border p-3 space-y-2.5 ${
                    zerado
                      ? 'bg-red-50/50 border-red-200'
                      : crit
                      ? 'bg-amber-50/40 border-amber-200'
                      : 'bg-white border-stone-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-black text-stone-900 text-sm flex items-center gap-1.5 flex-wrap">
                        <span className="break-words">{ing.nome}</span>
                        {ing.codigo && (
                          <span className="text-[10px] font-mono bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded">
                            {ing.codigo}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 mt-0.5">
                        <span className="font-bold text-stone-700">{ing.categoria}</span>
                        {' • '}
                        {ing.localArmazenamento ? `Local: ${ing.localArmazenamento}` : 'Sem local'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => abrirModalEditar(ing)}
                        className="min-h-9 min-w-9 p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer flex items-center justify-center"
                        title="Editar"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExcluir(ing.id)}
                        className="min-h-9 min-w-9 p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer flex items-center justify-center"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-100">
                    <div>
                      {editingQtyId === ing.id ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={editingQtyVal}
                            onChange={(e) => setEditingQtyVal(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveInlineQty(ing.id)}
                            autoFocus
                            className="w-20 px-2 py-1 border border-red-500 rounded-lg text-center font-black text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineQty(ing.id)}
                            className="min-h-9 min-w-9 p-2 rounded-lg bg-emerald-600 text-white cursor-pointer flex items-center justify-center"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQtyId(ing.id);
                            setEditingQtyVal(String(ing.quantidade));
                          }}
                          className={`px-2.5 py-1.5 rounded-lg font-black text-xs cursor-pointer ${
                            zerado
                              ? 'bg-red-100 text-red-800'
                              : crit
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {ing.quantidade} {ing.unidade}
                        </button>
                      )}
                      <span className="text-[10px] text-stone-400 ml-2">
                        Mín: {ing.estoqueMinimo} {ing.unidade}
                      </span>
                    </div>
                    <div className="text-xs font-mono font-bold text-stone-700">
                      {Number(ing.custoUnitario || 0) > 0
                        ? `R$ ${Number(ing.custoUnitario || 0).toFixed(2).replace('.', ',')}`
                        : '—'}
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {[-5, -1, 1, 5, 10].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleQuickAdjust(ing.id, d)}
                        className={`min-h-9 py-1.5 rounded-xl font-black text-xs cursor-pointer ${
                          d < 0
                            ? 'bg-red-50 text-red-700 hover:bg-red-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto bg-white border border-stone-200 rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-[11px] font-black text-stone-600 uppercase">
                <th className="py-2.5 px-3">Ingrediente / Local</th>
                <th className="py-2.5 px-3">Categoria</th>
                <th className="py-2.5 px-3 text-center">Quantidade</th>
                <th className="py-2.5 px-3 text-center">Ajuste Rápido</th>
                <th className="py-2.5 px-3 text-right">Custo Unit.</th>
                <th className="py-2.5 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {listaFiltrada.map((ing) => {
                const zerado = Number(ing.quantidade || 0) <= 0;
                const crit = isCritico(ing);
                return (
                  <tr key={ing.id} className={zerado ? 'bg-red-50/40' : crit ? 'bg-amber-50/30' : 'hover:bg-stone-50'}>
                    <td className="py-2.5 px-3">
                      <div className="font-black text-stone-900 flex items-center gap-1.5">
                        <span>{ing.nome}</span>
                        {ing.codigo && (
                          <span className="text-[10px] font-mono bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded">
                            {ing.codigo}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {ing.localArmazenamento ? `Local: ${ing.localArmazenamento}` : 'Sem local'}
                        {ing.observacoes ? ` • ${ing.observacoes}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-bold text-[11px]">
                        {ing.categoria}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {editingQtyId === ing.id ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={editingQtyVal}
                            onChange={(e) => setEditingQtyVal(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveInlineQty(ing.id)}
                            autoFocus
                            className="w-16 px-1.5 py-1 border border-red-500 rounded text-center font-black text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineQty(ing.id)}
                            className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQtyId(ing.id);
                            setEditingQtyVal(String(ing.quantidade));
                          }}
                          className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                            zerado
                              ? 'bg-red-100 text-red-800'
                              : crit
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                          title="Clique para editar quantidade diretamente"
                        >
                          {ing.quantidade} {ing.unidade}
                        </button>
                      )}
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        Mín: {ing.estoqueMinimo} {ing.unidade}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-center gap-1">
                        {[-5, -1, 1, 5, 10].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleQuickAdjust(ing.id, d)}
                            className={`px-1.5 py-1 rounded font-black text-[10px] cursor-pointer ${
                              d < 0
                                ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {d > 0 ? `+${d}` : d}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-stone-700">
                      {Number(ing.custoUnitario || 0) > 0
                        ? `R$ ${Number(ing.custoUnitario || 0).toFixed(2).replace('.', ',')}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => abrirModalEditar(ing)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          title="Editar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExcluir(ing.id)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}

      {/* Modal Cadastro / Edição */}
      {modalAberto && (
        <div className="fixed inset-0 z-[100060] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSalvarModal}
            className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            <div className="bg-stone-900 text-white px-5 py-3.5 flex items-center justify-between">
              <span className="font-black text-sm">
                {editandoIng ? 'Editar Ingrediente / Insumo' : 'Novo Ingrediente / Insumo'}
              </span>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="font-bold text-stone-700 block mb-1">Nome do Ingrediente *</label>
                  <input
                    required
                    value={formNome}
                    onChange={(e) => setFormNome(e.target.value)}
                    placeholder="Ex: Mussarela Ralada"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Código Interno</label>
                  <input
                    value={formCodigo}
                    onChange={(e) => setFormCodigo(e.target.value)}
                    placeholder="Ex: INS-001"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Categoria</label>
                  <select
                    value={formCategoria}
                    onChange={(e) => setFormCategoria(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white outline-none focus:border-red-600"
                  >
                    {CATEGORIAS_INGREDIENTE.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Local de Armazenamento</label>
                  <input
                    value={formLocal}
                    onChange={(e) => setFormLocal(e.target.value)}
                    placeholder="Ex: Câmara Fria 1 / Prateleira B"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Qtd Atual</label>
                  <input
                    value={formQuantidade}
                    onChange={(e) => setFormQuantidade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Unidade</label>
                  <select
                    value={formUnidade}
                    onChange={(e) => setFormUnidade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white outline-none focus:border-red-600"
                  >
                    {UNIDADES_INGREDIENTE.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Estoque Mín.</label>
                  <input
                    value={formMinimo}
                    onChange={(e) => setFormMinimo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Custo Unit (R$)</label>
                  <input
                    value={formCusto}
                    onChange={(e) => setFormCusto(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">Observações / Fornecedor</label>
                <textarea
                  rows={2}
                  value={formObs}
                  onChange={(e) => setFormObs(e.target.value)}
                  placeholder="Ex: Fornecedor Laticínios Sul • Compra toda terça-feira"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-red-600"
                />
              </div>
            </div>
            <div className="p-4 border-t border-stone-200 flex justify-end gap-2 bg-stone-50">
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white font-black text-xs cursor-pointer"
              >
                Salvar Ingrediente
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Reposição em Lote */}
      {modalLoteAberto && (
        <div className="fixed inset-0 z-[100060] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="bg-amber-600 text-white px-5 py-3.5 flex items-center justify-between">
              <span className="font-black text-sm">Reposição em Lote (Críticos)</span>
              <button
                type="button"
                onClick={() => setModalLoteAberto(false)}
                className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-stone-600 m-0">
                Adicionar quantidade em massa aos <strong>{ingredientesCriticos.length}</strong> ingredientes em estado
                crítico:
              </p>
              <div className="grid grid-cols-4 gap-2">
                {['5', '10', '20', '50'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setQtdLote(v)}
                    className={`py-2 rounded-xl font-black border cursor-pointer ${
                      qtdLote === v
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-stone-50 text-stone-800 border-stone-200'
                    }`}
                  >
                    +{v}
                  </button>
                ))}
              </div>
              <div>
                <label className="font-bold text-stone-700 block mb-1">Ou informe a quantidade:</label>
                <input
                  type="number"
                  min={1}
                  value={qtdLote}
                  onChange={(e) => setQtdLote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-black text-center"
                />
              </div>
            </div>
            <div className="p-4 border-t border-stone-200 flex justify-end gap-2 bg-stone-50">
              <button
                type="button"
                onClick={() => setModalLoteAberto(false)}
                className="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleBatchRestockCritical}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs cursor-pointer"
              >
                Confirmar Reposição
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
