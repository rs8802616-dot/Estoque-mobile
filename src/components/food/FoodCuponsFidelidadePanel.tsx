import React, { useEffect, useMemo, useState } from 'react';
import {
  Gift,
  Plus,
  Search,
  Tag,
  Ticket,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  ConfigCashbackDelivery,
  ConfiguracaoDelivery,
  CupomDescontoDelivery,
  RegraCompreGanheDelivery,
} from '../../types';
import { DIAS_SEMANA_CURTO } from '../../utils/deliveryHorarios';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

export interface FoodCuponsFidelidadePanelProps {
  configDelivery: ConfiguracaoDelivery;
  onSalvarConfigDelivery: (nova: ConfiguracaoDelivery) => void;
}

export const FoodCuponsFidelidadePanel: React.FC<FoodCuponsFidelidadePanelProps> = ({
  configDelivery,
  onSalvarConfigDelivery,
}) => {
  const [aba, setAba] = useState<'cupons' | 'cashback' | 'compre_ganhe'>('cupons');
  const [feedback, setFeedback] = useState<string | null>(null);

  const notificar = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3200);
  };

  // --- CUPONS ---
  const cupons = configDelivery.cuponsDesconto || [];
  const [cupomCodigo, setCupomCodigo] = useState('');
  const [cupomDesc, setCupomDesc] = useState('');
  const [cupomTipo, setCupomTipo] = useState<'percentual' | 'valor_fixo' | 'frete_gratis'>('percentual');
  const [cupomValor, setCupomValor] = useState('10');
  const [cupomMinPedido, setCupomMinPedido] = useState('0');
  const [cupomPrimeiroPedido, setCupomPrimeiroPedido] = useState(false);
  const [cupomLimiteCliente, setCupomLimiteCliente] = useState('1');
  const [cupomLimiteTotal, setCupomLimiteTotal] = useState('0');
  const [cupomInicio, setCupomInicio] = useState('');
  const [cupomFim, setCupomFim] = useState('');
  const [cupomDias, setCupomDias] = useState<number[]>([]);

  const handleAdicionarCupom = (e: React.FormEvent) => {
    e.preventDefault();
    const cod = cupomCodigo.trim().toUpperCase().replace(/\s+/g, '');
    if (!cod) return;
    if (cupons.some((c) => c.codigo.trim().toUpperCase() === cod)) {
      notificar(`Já existe um cupom com o código "${cod}".`);
      return;
    }
    const valorNum = cupomTipo === 'frete_gratis' ? 0 : Math.max(0, Number(String(cupomValor).replace(',', '.')) || 0);
    const novo: CupomDescontoDelivery = {
      id: `cup_${Date.now()}`,
      codigo: cod,
      descricao: cupomDesc.trim() || undefined,
      ativo: true,
      tipo: cupomTipo,
      valor: valorNum,
      valorMinimoPedido: Math.max(0, Number(String(cupomMinPedido).replace(',', '.')) || 0) || undefined,
      apenasPrimeiroPedido: cupomPrimeiroPedido || undefined,
      limiteUsoPorCliente: Math.max(0, Number(cupomLimiteCliente) || 0) || undefined,
      limiteUsoTotal: Math.max(0, Number(cupomLimiteTotal) || 0) || undefined,
      usosAtuais: 0,
      dataInicio: cupomInicio || undefined,
      dataFim: cupomFim || undefined,
      diasSemana: cupomDias.length > 0 ? cupomDias : undefined,
    };
    onSalvarConfigDelivery({
      ...configDelivery,
      cuponsDesconto: [novo, ...cupons],
    });
    setCupomCodigo('');
    setCupomDesc('');
    setCupomValor('10');
    setCupomMinPedido('0');
    setCupomPrimeiroPedido(false);
    setCupomDias([]);
    notificar(`Cupom "${cod}" criado com sucesso!`);
  };

  // --- CASHBACK ---
  const cashCfgAtual: ConfigCashbackDelivery = configDelivery.cashbackConfig || {
    ativo: false,
    percentual: 5,
    valorMinimoPedido: 20,
    percentualMaximoUsoPedido: 50,
  };
  const [cashAtivo, setCashAtivo] = useState(Boolean(cashCfgAtual.ativo));
  const [cashPct, setCashPct] = useState(String(cashCfgAtual.percentual ?? 5));
  const [cashMin, setCashMin] = useState(String(cashCfgAtual.valorMinimoPedido ?? 20));
  const [cashMaxUso, setCashMaxUso] = useState(String(cashCfgAtual.percentualMaximoUsoPedido ?? 50));
  const [buscaSaldo, setBuscaSaldo] = useState('');

  useEffect(() => {
    const cfg = configDelivery.cashbackConfig;
    setCashAtivo(Boolean(cfg?.ativo));
    setCashPct(String(cfg?.percentual ?? 5));
    setCashMin(String(cfg?.valorMinimoPedido ?? 20));
    setCashMaxUso(String(cfg?.percentualMaximoUsoPedido ?? 50));
  }, [
    configDelivery.cashbackConfig?.ativo,
    configDelivery.cashbackConfig?.percentual,
    configDelivery.cashbackConfig?.valorMinimoPedido,
    configDelivery.cashbackConfig?.percentualMaximoUsoPedido,
  ]);

  const saldosLista = useMemo(() => {
    const mapa = configDelivery.saldosCashbackClientes || {};
    const q = buscaSaldo.trim().toLowerCase();
    return Object.entries(mapa)
      .map(([tel, dados]) => ({ tel, ...dados }))
      .filter((x) => {
        if (!q) return true;
        return x.tel.includes(q) || String(x.nome || '').toLowerCase().includes(q);
      })
      .sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0));
  }, [configDelivery.saldosCashbackClientes, buscaSaldo]);

  const handleSalvarCashback = () => {
    onSalvarConfigDelivery({
      ...configDelivery,
      cashbackConfig: {
        ativo: cashAtivo,
        percentual: Math.min(50, Math.max(0.5, Number(String(cashPct).replace(',', '.')) || 5)),
        valorMinimoPedido: Math.max(0, Number(String(cashMin).replace(',', '.')) || 0),
        percentualMaximoUsoPedido: Math.min(100, Math.max(5, Number(cashMaxUso) || 50)),
      },
    });
    notificar('Configurações de Cashback salvas!');
  };

  const handleZerarSaldo = (tel: string) => {
    const copia = { ...(configDelivery.saldosCashbackClientes || {}) };
    if (copia[tel]) {
      copia[tel] = { ...copia[tel], saldo: 0, atualizadoEm: new Date().toISOString() };
      onSalvarConfigDelivery({ ...configDelivery, saldosCashbackClientes: copia });
      notificar('Saldo zerado com sucesso.');
    }
  };

  // --- COMPRE MAIS, GANHE MAIS ---
  const regrasCG = configDelivery.regrasCompreGanhe || [];
  const [cgTitulo, setCgTitulo] = useState('');
  const [cgTipo, setCgTipo] = useState<'desconto_progressivo' | 'brinde_acima_valor'>('brinde_acima_valor');
  const [cgMinimo, setCgMinimo] = useState('80');
  const [cgPct, setCgPct] = useState('10');
  const [cgBrinde, setCgBrinde] = useState('Refrigerante Lata 350ml');

  const handleAdicionarRegraCG = (e: React.FormEvent) => {
    e.preventDefault();
    const min = Math.max(1, Number(String(cgMinimo).replace(',', '.')) || 0);
    const nova: RegraCompreGanheDelivery = {
      id: `cg_${Date.now()}`,
      ativo: true,
      titulo:
        cgTitulo.trim() ||
        (cgTipo === 'brinde_acima_valor'
          ? `Acima de ${formatarBRL(min)} ganhe ${cgBrinde.trim()}`
          : `${cgPct}% OFF acima de ${formatarBRL(min)}`),
      tipo: cgTipo,
      valorMinimo: min,
      descontoPercentual: cgTipo === 'desconto_progressivo' ? Math.max(1, Math.min(90, Number(cgPct) || 5)) : undefined,
      brindeNome: cgTipo === 'brinde_acima_valor' ? cgBrinde.trim() || 'Brinde surpresa' : undefined,
    };
    onSalvarConfigDelivery({
      ...configDelivery,
      regrasCompreGanhe: [nova, ...regrasCG],
    });
    setCgTitulo('');
    notificar('Regra "Compre mais, ganhe mais" adicionada!');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div>
          <h2 className="text-sm font-black uppercase text-stone-900 m-0">
            Cupons, Cashback &amp; Fidelidade
          </h2>
          <p className="text-xs text-stone-500 m-0 mt-0.5">
            Aumente o ticket médio e traga clientes de volta com cupons, saldo de cashback e brindes progressivos.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200 max-w-full">
          {[
            { id: 'cupons', label: `Cupons (${cupons.length})`, icon: Ticket },
            { id: 'cashback', label: 'Cashback', icon: Wallet },
            { id: 'compre_ganhe', label: `Compre+ Ganhe+ (${regrasCG.length})`, icon: Gift },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setAba(t.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  aba === t.id
                    ? 'bg-red-700 text-white shadow-2xs'
                    : 'text-stone-700 hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {feedback}
        </div>
      )}

      {aba === 'cupons' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAdicionarCupom}
            className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black uppercase text-stone-900">
                <Tag className="w-4 h-4 text-red-700" />
                <span>Criar Novo Cupom de Desconto</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCupomCodigo('BEMVINDO10');
                    setCupomTipo('percentual');
                    setCupomValor('10');
                    setCupomDesc('10% OFF no seu primeiro pedido');
                    setCupomPrimeiroPedido(true);
                    setCupomLimiteCliente('1');
                  }}
                  className="px-2.5 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-[10px] font-bold text-red-800 cursor-pointer"
                >
                  + 10% 1º Pedido
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCupomCodigo('FRETEGRATIS');
                    setCupomTipo('frete_gratis');
                    setCupomValor('0');
                    setCupomMinPedido('40');
                    setCupomDesc('Frete grátis em pedidos acima de R$ 40');
                    setCupomPrimeiroPedido(false);
                  }}
                  className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-800 cursor-pointer"
                >
                  + Frete Grátis
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCupomCodigo('MENOS10');
                    setCupomTipo('valor_fixo');
                    setCupomValor('10');
                    setCupomMinPedido('50');
                    setCupomDesc('R$ 10 de desconto acima de R$ 50');
                    setCupomPrimeiroPedido(false);
                  }}
                  className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-800 cursor-pointer"
                >
                  + R$ 10 OFF
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block font-bold text-stone-600 mb-1">Código *</label>
                <input
                  type="text"
                  required
                  value={cupomCodigo}
                  onChange={(e) => setCupomCodigo(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="EX: BEMVINDO10"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-black uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Tipo</label>
                <select
                  value={cupomTipo}
                  onChange={(e) => setCupomTipo(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold"
                >
                  <option value="percentual">Desconto em %</option>
                  <option value="valor_fixo">Desconto fixo (R$)</option>
                  <option value="frete_gratis">Frete Grátis</option>
                </select>
              </div>
              {cupomTipo !== 'frete_gratis' && (
                <div>
                  <label className="block font-bold text-stone-600 mb-1">
                    {cupomTipo === 'percentual' ? 'Percentual (%)' : 'Valor (R$)'}
                  </label>
                  <input
                    type="text"
                    value={cupomValor}
                    onChange={(e) => setCupomValor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold"
                  />
                </div>
              )}
              <div>
                <label className="block font-bold text-stone-600 mb-1">Pedido Mínimo (R$)</label>
                <input
                  type="text"
                  value={cupomMinPedido}
                  onChange={(e) => setCupomMinPedido(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-stone-600 mb-1">Descrição</label>
                <input
                  type="text"
                  value={cupomDesc}
                  onChange={(e) => setCupomDesc(e.target.value)}
                  placeholder="Ex: 10% OFF no primeiro pedido"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Limite/cliente (0 = livre)</label>
                <input
                  type="number"
                  min={0}
                  value={cupomLimiteCliente}
                  onChange={(e) => setCupomLimiteCliente(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Limite total (0 = livre)</label>
                <input
                  type="number"
                  min={0}
                  value={cupomLimiteTotal}
                  onChange={(e) => setCupomLimiteTotal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Início</label>
                <input
                  type="date"
                  value={cupomInicio}
                  onChange={(e) => setCupomInicio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Validade até</label>
                <input
                  type="date"
                  value={cupomFim}
                  onChange={(e) => setCupomFim(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5 pt-4">
                {DIAS_SEMANA_CURTO.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setCupomDias((prev) =>
                        prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]
                      )
                    }
                    className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${
                      cupomDias.includes(i)
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-600 border-stone-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
                <label className="flex items-center gap-1.5 text-xs font-bold text-stone-700 ml-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cupomPrimeiroPedido}
                    onChange={(e) => setCupomPrimeiroPedido(e.target.checked)}
                    className="accent-red-700"
                  />
                  <span>Só 1º pedido</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Salvar Cupom</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {cupons.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 p-8 text-center bg-white rounded-2xl border border-stone-200 text-xs text-stone-500">
                Nenhum cupom cadastrado ainda. Crie acima para divulgar no Instagram e WhatsApp.
              </div>
            ) : (
              cupons.map((c) => (
                <div
                  key={c.id}
                  className={`bg-white rounded-2xl border p-4 space-y-2 shadow-2xs ${
                    c.ativo ? 'border-stone-200' : 'border-stone-200 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-800 font-mono font-black text-xs">
                      {c.codigo}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSalvarConfigDelivery({
                          ...configDelivery,
                          cuponsDesconto: cupons.map((x) =>
                            x.id === c.id ? { ...x, ativo: !x.ativo } : x
                          ),
                        })
                      }
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase cursor-pointer ${
                        c.ativo
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {c.ativo ? 'Ativo' : 'Pausado'}
                    </button>
                  </div>
                  <div className="text-sm font-black text-stone-900">
                    {c.tipo === 'frete_gratis'
                      ? 'Frete Grátis'
                      : c.tipo === 'percentual'
                      ? `${c.valor}% de desconto`
                      : `${formatarBRL(c.valor)} de desconto`}
                  </div>
                  {c.descricao && <p className="text-[11px] text-stone-500 m-0">{c.descricao}</p>}
                  <div className="text-[10px] text-stone-500 flex flex-wrap gap-x-3 gap-y-1">
                    {c.valorMinimoPedido ? <span>Mín: {formatarBRL(c.valorMinimoPedido)}</span> : null}
                    <span>Usos: {c.usosAtuais || 0}{c.limiteUsoTotal ? `/${c.limiteUsoTotal}` : ''}</span>
                    {c.apenasPrimeiroPedido && <span className="font-bold text-indigo-700">1º Pedido</span>}
                    {c.dataFim && <span>Até {c.dataFim}</span>}
                  </div>
                  <div className="flex justify-end pt-1 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() =>
                        onSalvarConfigDelivery({
                          ...configDelivery,
                          cuponsDesconto: cupons.filter((x) => x.id !== c.id),
                        })
                      }
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {aba === 'cashback' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs">
            <h3 className="text-xs font-black uppercase text-stone-900 m-0">
              Regras de Cashback
            </h3>
            <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={cashAtivo}
                onChange={(e) => setCashAtivo(e.target.checked)}
                className="accent-emerald-600 w-4 h-4"
              />
              <span>Ativar Cashback automático no cardápio</span>
            </label>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold text-stone-600 mb-1">% devolvido por pedido</label>
                <input
                  type="text"
                  value={cashPct}
                  onChange={(e) => setCashPct(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Pedido mínimo p/ gerar (R$)</label>
                <input
                  type="text"
                  value={cashMin}
                  onChange={(e) => setCashMin(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">
                  Limite de uso por pedido (% do subtotal)
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={cashMaxUso}
                  onChange={(e) => setCashMaxUso(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleSalvarCashback}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
            >
              Salvar Cashback
            </button>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase text-stone-900 m-0">
                Saldos dos Clientes ({saldosLista.length})
              </h3>
              <div className="relative w-full sm:w-auto">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={buscaSaldo}
                  onChange={(e) => setBuscaSaldo(e.target.value)}
                  placeholder="Buscar nome ou telefone..."
                  className="w-full sm:w-56 pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs"
                />
              </div>
            </div>
            {saldosLista.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                Nenhum cliente acumulou saldo ainda. O saldo é creditado automaticamente pelo telefone ao finalizar pedidos.
              </div>
            ) : (
              <>
                <div className="md:hidden space-y-2">
                  {saldosLista.map((s) => (
                    <div key={`mob-${s.tel}`} className="border border-stone-200 rounded-xl p-3 flex items-center justify-between gap-2 bg-stone-50/50">
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 text-xs truncate">{s.nome || 'Cliente'}</div>
                        <div className="text-[11px] font-mono text-stone-600">{s.tel} • {s.totalPedidos || 0} pedido(s)</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-black text-emerald-700 text-xs">{formatarBRL(s.saldo)}</span>
                        <button
                          type="button"
                          onClick={() => handleZerarSaldo(s.tel)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-[11px] font-bold text-rose-600 cursor-pointer"
                        >
                          Zerar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-stone-500 text-[10px] uppercase border-b border-stone-200">
                    <tr>
                      <th className="p-2.5">Cliente</th>
                      <th className="p-2.5">Telefone</th>
                      <th className="p-2.5">Pedidos</th>
                      <th className="p-2.5 text-right">Saldo</th>
                      <th className="p-2.5 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {saldosLista.map((s) => (
                      <tr key={s.tel}>
                        <td className="p-2.5 font-bold text-stone-900">{s.nome || 'Cliente'}</td>
                        <td className="p-2.5 font-mono text-stone-600">{s.tel}</td>
                        <td className="p-2.5 text-stone-600">{s.totalPedidos || 0}</td>
                        <td className="p-2.5 text-right font-mono font-black text-emerald-700">
                          {formatarBRL(s.saldo)}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleZerarSaldo(s.tel)}
                            className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Zerar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {aba === 'compre_ganhe' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAdicionarRegraCG}
            className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs"
          >
            <h3 className="text-xs font-black uppercase text-stone-900 m-0">
              Nova Regra &quot;Compre Mais, Ganhe Mais&quot;
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block font-bold text-stone-600 mb-1">Tipo</label>
                <select
                  value={cgTipo}
                  onChange={(e) => setCgTipo(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold"
                >
                  <option value="brinde_acima_valor">Brinde acima de R$</option>
                  <option value="desconto_progressivo">Desconto % progressivo</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Valor mínimo (R$)</label>
                <input
                  type="text"
                  value={cgMinimo}
                  onChange={(e) => setCgMinimo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold"
                />
              </div>
              {cgTipo === 'brinde_acima_valor' ? (
                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-600 mb-1">Nome do Brinde</label>
                  <input
                    type="text"
                    value={cgBrinde}
                    onChange={(e) => setCgBrinde(e.target.value)}
                    placeholder="Ex: Refrigerante Lata 350ml"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-stone-600 mb-1">% de desconto</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={cgPct}
                    onChange={(e) => setCgPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold"
                  />
                </div>
              )}
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block font-bold text-stone-600 mb-1">Título exibido (opcional)</label>
                <input
                  type="text"
                  value={cgTitulo}
                  onChange={(e) => setCgTitulo(e.target.value)}
                  placeholder="Deixe em branco para gerar automaticamente"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black cursor-pointer"
              >
                + Adicionar Regra
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {regrasCG.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-black text-stone-900 truncate">{r.titulo}</div>
                  <div className="text-[11px] text-stone-500">
                    Mínimo: <strong>{formatarBRL(r.valorMinimo)}</strong> •{' '}
                    {r.tipo === 'brinde_acima_valor'
                      ? `Brinde: ${r.brindeNome}`
                      : `${r.descontoPercentual}% OFF`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onSalvarConfigDelivery({
                        ...configDelivery,
                        regrasCompreGanhe: regrasCG.map((x) =>
                          x.id === r.id ? { ...x, ativo: !x.ativo } : x
                        ),
                      })
                    }
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer ${
                      r.ativo ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {r.ativo ? 'Ativa' : 'Pausada'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSalvarConfigDelivery({
                        ...configDelivery,
                        regrasCompreGanhe: regrasCG.filter((x) => x.id !== r.id),
                      })
                    }
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
