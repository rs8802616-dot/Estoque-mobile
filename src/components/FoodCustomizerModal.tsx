import React, { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Plus, Sparkles, X } from 'lucide-react';
import type { FoodExtraOption, FoodSizeOption, ItemEstoque } from '../types';
import { isPromocaoFoodAtiva, obterPrecoEfetivoFood } from './FoodCatalogoAdminPanel';

const MASSAS_PADRAO_PIZZA = ['Tradicional', 'Fina Crocante', 'Pan (Grossa)', 'Integral'];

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
  onFechar: () => void;
  onConfirmar: (resultado: ResultadoCustomizacaoFood) => void;
}

export const FoodCustomizerModal: React.FC<FoodCustomizerModalProps> = ({
  visivel,
  produto,
  saboresCatalogo = [],
  produtosSaboresCatalogo = [],
  massasPadrao,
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
  const [meioAMeio, setMeioAMeio] = useState<boolean>(false);
  const [segundoSabor, setSegundoSabor] = useState<string>('');
  const [bordaSel, setBordaSel] = useState<FoodExtraOption | null>(null);
  const [massaSel, setMassaSel] = useState<string>('');
  const [adicionaisSel, setAdicionaisSel] = useState<FoodExtraOption[]>([]);
  const [observacao, setObservacao] = useState<string>('');
  const [quantidade, setQuantidade] = useState<number>(1);

  useEffect(() => {
    if (!visivel || !produto) return;
    setTamanhoSel(tamanhos[0] || null);
    setMeioAMeio(false);
    setSegundoSabor(saboresDisponiveis.find((s) => s !== produto.nome) || saboresDisponiveis[0] || '');
    setBordaSel(bordas[0] || null);
    setMassaSel(massasDisponiveis[0] || '');
    setAdicionaisSel([]);
    setObservacao('');
    setQuantidade(1);
  }, [visivel, produto, tamanhos, bordas, saboresDisponiveis, massasDisponiveis]);

  if (!visivel || !produto) return null;

  const normalizarNomeSabor = (s: string) =>
    String(s || '').replace(/^pizza\s+/i, '').trim().toLowerCase();

  const prodSegundoSabor =
    meioAMeio && segundoSabor
      ? produtosSaboresCatalogo.find(
          (p) =>
            p.nome.toLowerCase() === segundoSabor.toLowerCase() ||
            normalizarNomeSabor(p.nome) === normalizarNomeSabor(segundoSabor)
        )
      : undefined;

  const precoBasePrimeiro = obterPrecoEfetivoFood(produto);
  const basePreco = prodSegundoSabor
    ? Math.max(precoBasePrimeiro, obterPrecoEfetivoFood(prodSegundoSabor))
    : precoBasePrimeiro;
  const promoAtiva = isPromocaoFoodAtiva(produto);
  const mult = tamanhoSel ? Number(tamanhoSel.multiplicador) || 1 : 1;
  const custoTamanho = basePreco * mult;
  const custoBorda = bordaSel ? Number(bordaSel.preco) || 0 : 0;

  let gratisRestantes = maxGratis;
  const custoAdicionais = adicionaisSel.reduce((acc, ad) => {
    const p = Number(ad.preco) || 0;
    if (p === 0) return acc;
    if (gratisRestantes > 0) {
      gratisRestantes -= 1;
      return acc;
    }
    return acc + p;
  }, 0);

  const precoUnitarioFinal = Math.max(0, Math.round((custoTamanho + custoBorda + custoAdicionais) * 100) / 100);
  const precoTotalFinal = Math.round(precoUnitarioFinal * quantidade * 100) / 100;

  const toggleAdicional = (op: FoodExtraOption) => {
    setAdicionaisSel((prev) => {
      const existe = prev.some((x) => x.nome === op.nome);
      if (existe) return prev.filter((x) => x.nome !== op.nome);
      return [...prev, op];
    });
  };

  const podeMeioAMeio = ehPizza && (tamanhoSel?.maxSabores || 1) > 1 && saboresDisponiveis.length > 1;

  const handleConfirmar = () => {
    const partes: string[] = [];
    if (tamanhoSel) {
      partes.push(tamanhoSel.detalhe ? `${tamanhoSel.nome} (${tamanhoSel.detalhe})` : tamanhoSel.nome);
    }
    if (podeMeioAMeio && meioAMeio && segundoSabor) {
      partes.push(`1/2 ${produto.nome} + 1/2 ${segundoSabor}`);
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
    if (adicionaisSel.length > 0) {
      partes.push(`Adic: ${adicionaisSel.map((a) => a.nome).join(', ')}`);
    }
    if (observacao.trim()) {
      partes.push(`Obs: ${observacao.trim()}`);
    }

    const nomeExibicao =
      podeMeioAMeio && meioAMeio && segundoSabor
        ? `1/2 ${produto.nome} + 1/2 ${segundoSabor}`
        : produto.nome;

    onConfirmar({
      produto,
      quantidade,
      precoUnitario: precoUnitarioFinal,
      nomeExibicao,
      detalheCustomizacao: partes.join(' • '),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100120] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="bg-white w-full sm:max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header estilo AtendeJá */}
        <div className="bg-gradient-to-r from-red-800 via-red-700 to-amber-700 text-white px-5 pt-3 pb-4 shrink-0">
          <div className="w-10 h-1 bg-white/30 rounded-full mx-auto mb-2.5 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Personalizar Produto</span>
              </div>
              <h3 className="text-lg font-black leading-tight m-0 mt-0.5 truncate flex items-center gap-2">
                <span className="truncate">{produto.nome}</span>
                {promoAtiva && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black uppercase shrink-0">
                    Promoção
                  </span>
                )}
              </h3>
              {produto.descricaoFood && (
                <p className="text-xs text-white/85 m-0 mt-0.5 line-clamp-2">{produto.descricaoFood}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onFechar}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer shrink-0"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo com scroll */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 divide-y divide-stone-100">
          {/* 1. Tamanhos */}
          {tamanhos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-stone-800">
                  1. Escolha o Tamanho
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                  Obrigatório
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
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
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        ativo
                          ? 'border-red-600 bg-red-50 text-red-800 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold leading-tight">{tam.nome}</div>
                      <div className="flex items-center justify-between mt-1 text-[11px]">
                        <span className={ativo ? 'text-red-700' : 'text-stone-500'}>
                          {tam.detalhe || ''}
                        </span>
                        <span className="font-mono font-black">
                          R$ {precoTam.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Meio a Meio (Pizza) */}
          {podeMeioAMeio && (
            <div className="pt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-stone-800">
                  🍕 Deseja Meio a Meio?
                </span>
                <button
                  type="button"
                  onClick={() => setMeioAMeio((v) => !v)}
                  className={`px-3 py-1 rounded-full text-xs font-black transition cursor-pointer ${
                    meioAMeio
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {meioAMeio ? '✓ Pizza Meio a Meio' : '1 Sabor (Inteira)'}
                </button>
              </div>
              {meioAMeio && (
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <div className="text-xs font-bold text-amber-900">
                    1º Sabor: <span className="font-black">{produto.nome}</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-900 mb-1">
                      Escolha o 2º Sabor:
                    </label>
                    <select
                      value={segundoSabor}
                      onChange={(e) => setSegundoSabor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-bold text-stone-900"
                    >
                      {saboresDisponiveis.map((sab) => (
                        <option key={sab} value={sab}>
                          {sab}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Borda Recheada */}
          {bordas.length > 0 && (
            <div className="pt-3 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-stone-800 block">
                Borda Recheada
              </span>
              <div className="grid grid-cols-2 gap-2">
                {bordas.map((b) => {
                  const ativo = bordaSel?.nome === b.nome;
                  return (
                    <button
                      key={b.nome}
                      type="button"
                      onClick={() => setBordaSel(b)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        ativo
                          ? 'border-red-600 bg-red-50 text-red-800 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <span className="text-xs font-bold truncate">{b.nome}</span>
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
            <div className="pt-3 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-stone-800 block">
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
                          ? 'border-amber-600 bg-amber-50 text-amber-950 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <span className="text-xs font-bold truncate">{m}</span>
                      {ativo && <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Adicionais / Acompanhamentos */}
          {adicionais.length > 0 && (
            <div className="pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-stone-800">
                  Adicionais &amp; Complementos
                </span>
                {maxGratis > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {maxGratis} grátis
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {adicionais.map((ad) => {
                  const ativo = adicionaisSel.some((x) => x.nome === ad.nome);
                  return (
                    <button
                      key={ad.nome}
                      type="button"
                      onClick={() => toggleAdicional(ad)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-1.5 ${
                        ativo
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            ativo
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-stone-300 bg-white'
                          }`}
                        >
                          {ativo && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs truncate">{ad.nome}</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold shrink-0">
                        {ad.preco > 0 ? `+R$ ${ad.preco.toFixed(2).replace('.', ',')}` : 'Grátis'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Observação */}
          <div className="pt-3 space-y-1.5">
            <label className="block text-xs font-black uppercase tracking-wider text-stone-800">
              Observação para a Cozinha (opcional)
            </label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex: Sem cebola, carne ao ponto, caprichar no leite em pó..."
              className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {/* Footer fixo estilo AtendeJá */}
        <div className="px-4 sm:px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-2xl p-1">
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

          <button
            type="button"
            onClick={handleConfirmar}
            className="flex-1 py-3 px-4 rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs sm:text-sm font-black flex items-center justify-between gap-2 shadow-sm cursor-pointer transition"
          >
            <span>Confirmar e Adicionar</span>
            <span className="font-mono font-extrabold text-amber-200">
              R$ {precoTotalFinal.toFixed(2).replace('.', ',')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
