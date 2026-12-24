import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  ConfiguracaoDelivery,
  ItemComboPromocao,
  ItemEstoque,
  PromocaoBannerDelivery,
} from '../types';
import { comprimirImagemParaArmazenamento } from '../lib/imageCompressor';
import {
  CORES_BANNER_PROMO,
  calcularCombosDisponiveis,
  promocaoBannerEstaVigente,
} from '../utils/promocoesBannerUtils';

interface PromocoesComboModalProps {
  visivel: boolean;
  onFechar: () => void;
  configDelivery: ConfiguracaoDelivery;
  estoque: ItemEstoque[];
  onSalvarConfigDelivery: (novaConfig: ConfiguracaoDelivery) => void;
}

export const PromocoesComboModal: React.FC<PromocoesComboModalProps> = ({
  visivel,
  onFechar,
  configDelivery,
  estoque,
  onSalvarConfigDelivery,
}) => {
  const [promocoes, setPromocoes] = useState<PromocaoBannerDelivery[]>(
    configDelivery.promocoesBanner || []
  );
  const [comboProdutoPickPorBanner, setComboProdutoPickPorBanner] = useState<Record<string, string>>({});
  const [comboQtdPickPorBanner, setComboQtdPickPorBanner] = useState<Record<string, number>>({});

  useEffect(() => {
    if (visivel) {
      setPromocoes(configDelivery.promocoesBanner || []);
    }
  }, [visivel, configDelivery.promocoesBanner]);

  const produtosUnicosEstoque = useMemo(() => {
    const mapa = new Map<string, { codigo: string; nome: string; preco: number; foto?: string; saldo: number }>();
    (estoque || []).forEach((it) => {
      const cod = String(it.codigo || it.codigo_barras || '').trim();
      const nome = String(it.nome || '').trim();
      if (!cod || !nome) return;
      const atual = mapa.get(cod);
      const saldoItem = it.estoqueIlimitado ? 999999 : Math.max(0, Number(it.quantidade) || 0);
      if (atual) {
        atual.saldo = Math.min(999999, atual.saldo + saldoItem);
      } else {
        mapa.set(cod, {
          codigo: cod,
          nome,
          preco: Number(it.preco_venda) || 0,
          foto: it.foto,
          saldo: saldoItem,
        });
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [estoque]);

  if (!visivel) return null;

  const atualizarPromo = (id: string, patch: Partial<PromocaoBannerDelivery>) => {
    setPromocoes((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleAdicionarNovaPromo = () => {
    const nova: PromocaoBannerDelivery = {
      id: `promo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ativo: true,
      selo: 'COMBO DA ADEGA',
      titulo: '',
      subtitulo: '',
      precoPromocional: 0,
      precoOriginal: 0,
      imagemUrl: '',
      corFundo: 'verde',
      codigoProdutoVinculado: '',
      itensCombo: [],
      dataInicio: '',
      dataFim: '',
    };
    setPromocoes((prev) => [nova, ...prev]);
  };

  const handleAdicionarItemAoCombo = (promo: PromocaoBannerDelivery) => {
    const codSel = comboProdutoPickPorBanner[promo.id] || '';
    const qtdSel = Math.max(1, Number(comboQtdPickPorBanner[promo.id]) || 1);
    const prod = produtosUnicosEstoque.find((p) => p.codigo === codSel);
    if (!prod) return;

    const atuais = [...(promo.itensCombo || [])];
    const idxExist = atuais.findIndex((i) => i.codigo === prod.codigo);
    if (idxExist >= 0) {
      atuais[idxExist] = {
        ...atuais[idxExist],
        quantidade: atuais[idxExist].quantidade + qtdSel,
      };
    } else {
      atuais.push({
        codigo: prod.codigo,
        nome: prod.nome,
        quantidade: qtdSel,
      });
    }

    const subtituloAuto = atuais.map((i) => `${i.quantidade}x ${i.nome}`).join(' + ');
    const precoSomaOriginal = atuais.reduce((acc, ic) => {
      const pInfo = produtosUnicosEstoque.find((x) => x.codigo === ic.codigo);
      return acc + (pInfo?.preco || 0) * ic.quantidade;
    }, 0);

    atualizarPromo(promo.id, {
      itensCombo: atuais,
      ...(!promo.subtitulo ? { subtitulo: subtituloAuto.slice(0, 120) } : {}),
      ...(!promo.precoOriginal && precoSomaOriginal > 0
        ? { precoOriginal: Number(precoSomaOriginal.toFixed(2)) }
        : {}),
    });
    setComboProdutoPickPorBanner((prev) => ({ ...prev, [promo.id]: '' }));
    setComboQtdPickPorBanner((prev) => ({ ...prev, [promo.id]: 1 }));
  };

  const handleRemoverItemCombo = (promo: PromocaoBannerDelivery, codigoItem: string) => {
    const novos = (promo.itensCombo || []).filter((i) => i.codigo !== codigoItem);
    atualizarPromo(promo.id, { itensCombo: novos });
  };

  const handleSalvar = () => {
    onSalvarConfigDelivery({
      ...configDelivery,
      promocoesBanner: promocoes,
    });
    onFechar();
  };

  return (
    <div
      className="fixed inset-0 z-[10060] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-black m-0 flex items-center gap-2">
              <span>🎯 Promoções &amp; Combos do Cardápio</span>
            </h3>
            <p className="text-xs text-slate-300 m-0 mt-0.5">
              Crie combos com itens do estoque (baixa automática), escolha a cor do banner, foto e prazo. Sem promoção ativa, o banner fica oculto.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de ação rápida */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <span className="text-xs font-bold text-slate-600">
            {promocoes.length} promoção(ões) cadastrada(s) •{' '}
            <strong className="text-emerald-700">
              {promocoes.filter((p) => promocaoBannerEstaVigente(p)).length} ativa(s) no cardápio agora
            </strong>
          </span>
          <button
            type="button"
            onClick={handleAdicionarNovaPromo}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Promoção / Combo</span>
          </button>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {promocoes.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
              <div className="text-2xl">🎯</div>
              <p className="text-sm font-bold text-slate-700">Nenhuma promoção ou combo cadastrado ainda.</p>
              <p className="text-xs text-slate-500">
                Clique em <strong>+ Nova Promoção / Combo</strong> acima para montar um combo com itens do estoque ou destacar uma oferta com prazo.
              </p>
            </div>
          ) : (
            promocoes.map((promo, idxPromo) => {
              const vigente = promocaoBannerEstaVigente(promo);
              const temCombo = (promo.itensCombo || []).length > 0;
              const combosPossiveis = temCombo
                ? calcularCombosDisponiveis(promo.itensCombo, estoque)
                : null;

              return (
                <div
                  key={promo.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    vigente ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {/* Topo do card */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-900">Banner #{idxPromo + 1}</span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                          vigente
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : !promo.ativo
                            ? 'bg-slate-200 text-slate-700 border-slate-300'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}
                      >
                        {vigente ? '✅ Visível no cardápio' : !promo.ativo ? '⏸️ Pausada' : '⏰ Fora do prazo'}
                      </span>
                      {temCombo && combosPossiveis !== null && (
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                            combosPossiveis > 0
                              ? 'bg-sky-100 text-sky-800 border-sky-300'
                              : 'bg-red-100 text-red-700 border-red-300'
                          }`}
                        >
                          📦 Estoque dá para: {combosPossiveis} combo(s)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={promo.ativo}
                          onChange={(e) => atualizarPromo(promo.id, { ativo: e.target.checked })}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        <span>Ativa</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setPromocoes((prev) => prev.filter((p) => p.id !== promo.id))}
                        className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>

                  {/* Seletor de Cor do Banner */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-600">Cor do Banner:</span>
                    {CORES_BANNER_PROMO.map((cor) => {
                      const selecionada = (promo.corFundo || 'verde') === cor.id;
                      return (
                        <button
                          key={cor.id}
                          type="button"
                          onClick={() => atualizarPromo(promo.id, { corFundo: cor.id })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition ${
                            selecionada
                              ? 'border-slate-900 bg-white text-slate-900 shadow-xs ring-2 ring-slate-900/15'
                              : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-white'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: cor.previewHex }}
                          />
                          <span>{cor.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selo, Título, Subtítulo, Preços */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Selo</label>
                      <input
                        type="text"
                        value={promo.selo || ''}
                        onChange={(e) => atualizarPromo(promo.id, { selo: e.target.value })}
                        placeholder="Ex: COMBO DA ADEGA"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Título *</label>
                      <input
                        type="text"
                        value={promo.titulo}
                        onChange={(e) => atualizarPromo(promo.id, { titulo: e.target.value })}
                        placeholder="Ex: COMBO WHISKY + 2 ENERGÉTICOS + 3 GELOS"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Subtítulo / Descrição</label>
                      <input
                        type="text"
                        value={promo.subtitulo || ''}
                        onChange={(e) => atualizarPromo(promo.id, { subtitulo: e.target.value })}
                        placeholder="Ex: + GELO DE COCO E 2 RED BULL"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Preço Promocional (R$) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={promo.precoPromocional || ''}
                        onChange={(e) => atualizarPromo(promo.id, { precoPromocional: Number(e.target.value) || 0 })}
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
                        value={promo.precoOriginal || ''}
                        onChange={(e) => atualizarPromo(promo.id, { precoOriginal: Number(e.target.value) || 0 })}
                        placeholder="Ex: 159.90"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>

                  {/* Montador de Combo com Baixa no Estoque */}
                  <div className="bg-white rounded-xl border border-sky-200 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-sky-900">
                        🧺 Itens do Combo (Baixa Automática no Estoque)
                      </span>
                      {temCombo && combosPossiveis !== null && (
                        <span className="text-[11px] font-extrabold text-sky-700">
                          Disponível para montar: {combosPossiveis} combo(s)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={comboProdutoPickPorBanner[promo.id] || ''}
                        onChange={(e) =>
                          setComboProdutoPickPorBanner((prev) => ({ ...prev, [promo.id]: e.target.value }))
                        }
                        className="flex-1 min-w-[200px] px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800"
                      >
                        <option value="">-- Selecione um item do estoque para o combo --</option>
                        {produtosUnicosEstoque.map((it) => (
                          <option key={it.codigo} value={it.codigo}>
                            {it.nome} (Estoque: {it.saldo >= 999999 ? '∞' : `${it.saldo} un`})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={comboQtdPickPorBanner[promo.id] ?? 1}
                        onChange={(e) =>
                          setComboQtdPickPorBanner((prev) => ({
                            ...prev,
                            [promo.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-16 px-2 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-center"
                        title="Quantidade deste item em cada combo"
                      />
                      <button
                        type="button"
                        onClick={() => handleAdicionarItemAoCombo(promo)}
                        disabled={!comboProdutoPickPorBanner[promo.id]}
                        className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                      >
                        + Incluir no Combo
                      </button>
                    </div>

                    {temCombo && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(promo.itensCombo || []).map((ic: ItemComboPromocao) => {
                          const estItem = produtosUnicosEstoque.find((x) => x.codigo === ic.codigo);
                          const saldoItem = estItem?.saldo ?? 0;
                          const combosDesseItem = saldoItem >= 999999 ? 999 : Math.floor(saldoItem / ic.quantidade);
                          return (
                            <span
                              key={ic.codigo}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                combosDesseItem > 0
                                  ? 'bg-sky-50 border-sky-200 text-sky-900'
                                  : 'bg-red-50 border-red-200 text-red-700'
                              }`}
                            >
                              <span>
                                {ic.quantidade}x {ic.nome} (dá {combosDesseItem >= 999 ? '∞' : combosDesseItem}x)
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoverItemCombo(promo, ic.codigo)}
                                className="text-red-500 hover:text-red-700 font-black cursor-pointer"
                                title="Remover do combo"
                              >
                                ✕
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Foto + Prazo */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Foto do Combo / Oferta</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={promo.imagemUrl || ''}
                          onChange={(e) => atualizarPromo(promo.id, { imagemUrl: e.target.value })}
                          placeholder="URL ou envie foto"
                          className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                        <label className="px-2.5 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold cursor-pointer shrink-0">
                          📷 Foto
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const arq = e.target.files?.[0];
                              if (!arq) return;
                              try {
                                const comp = await comprimirImagemParaArmazenamento(arq, 420, 0.78);
                                atualizarPromo(promo.id, { imagemUrl: comp });
                              } catch {}
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Início (opcional)</label>
                      <input
                        type="datetime-local"
                        value={promo.dataInicio || ''}
                        onChange={(e) => atualizarPromo(promo.id, { dataInicio: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Prazo Final / Validade</label>
                      <input
                        type="datetime-local"
                        value={promo.dataFim || ''}
                        onChange={(e) => atualizarPromo(promo.id, { dataFim: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onFechar}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSalvar}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>Salvar Promoções</span>
          </button>
        </div>
      </div>
    </div>
  );
};
