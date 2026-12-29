import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Check, Copy, Search, TrendingUp } from 'lucide-react';
import type { ItemEstoque, Venda } from '../../types';

const CORES_GRAFICO = ['#b91c1c', '#d97706', '#059669', '#0284c7', '#7c3aed', '#db2777'];

interface FoodGraficosBiPanelProps {
  vendas: Venda[];
  estoque: ItemEstoque[];
}

const obterTotalVenda = (v: Venda): number => Number(v.valorTotal ?? v.total ?? 0);

const parseDataVenda = (v: Venda): Date => {
  if (v.timestamp && typeof v.timestamp === 'number') return new Date(v.timestamp);
  const raw = String(v.data || '');
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split('/').map(Number);
    const [hh, mm] = String(v.hora || '12:00').split(':').map(Number);
    return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 12, Number.isFinite(mm) ? mm : 0);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    const [hh, mm] = String(v.hora || '12:00').split(':').map(Number);
    return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 12, Number.isFinite(mm) ? mm : 0);
  }
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? new Date() : dt;
};

export const FoodGraficosBiPanel: React.FC<FoodGraficosBiPanelProps> = ({ vendas, estoque }) => {
  const [periodo, setPeriodo] = useState<'hoje' | '7dias' | '30dias' | 'ano'>('7dias');
  const [tipoCurva, setTipoCurva] = useState<'area' | 'bar' | 'line'>('area');
  const [modoTopProdutos, setModoTopProdutos] = useState<'faturamento' | 'quantidade'>('faturamento');
  const [filtroCatTop, setFiltroCatTop] = useState<string>('todas');
  const [buscaTabela, setBuscaTabela] = useState('');
  const [copiadoOk, setCopiadoOk] = useState(false);

  const mapaCategoriaPorCodigo = useMemo(() => {
    const m = new Map<string, string>();
    estoque.forEach((p) => {
      if (p.codigo) m.set(String(p.codigo).toLowerCase(), p.categoria || 'Outros');
      if (p.nome) m.set(p.nome.toLowerCase(), p.categoria || 'Outros');
    });
    return m;
  }, [estoque]);

  const vendasFiltradas = useMemo(() => {
    const agora = new Date();
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
    const limiteMs =
      periodo === 'hoje'
        ? inicioHoje
        : periodo === '7dias'
        ? agora.getTime() - 7 * 86400000
        : periodo === '30dias'
        ? agora.getTime() - 30 * 86400000
        : agora.getTime() - 365 * 86400000;

    return vendas.filter((v) => {
      if (v.status === 'estornada') return false;
      const dt = parseDataVenda(v).getTime();
      return dt >= limiteMs;
    });
  }, [vendas, periodo]);

  const kpis = useMemo(() => {
    const faturamento = vendasFiltradas.reduce((acc, v) => acc + obterTotalVenda(v), 0);
    const qtdPedidos = vendasFiltradas.length;
    const ticketMedio = qtdPedidos > 0 ? faturamento / qtdPedidos : 0;

    const mapaProd = new Map<string, number>();
    vendasFiltradas.forEach((v) => {
      (v.itens || []).forEach((it) => {
        mapaProd.set(it.nome, (mapaProd.get(it.nome) || 0) + Number(it.quantidade || 1));
      });
    });
    let topNome = '—';
    let topQtd = 0;
    mapaProd.forEach((q, nome) => {
      if (q > topQtd) {
        topQtd = q;
        topNome = nome;
      }
    });
    return { faturamento, qtdPedidos, ticketMedio, topNome, topQtd };
  }, [vendasFiltradas]);

  const serieCurva = useMemo(() => {
    const mapa = new Map<string, { label: string; faturamento: number; pedidos: number; sortKey: number }>();
    vendasFiltradas.forEach((v) => {
      const dt = parseDataVenda(v);
      const label =
        periodo === 'hoje'
          ? `${String(dt.getHours()).padStart(2, '0')}h`
          : periodo === 'ano'
          ? `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getFullYear()).slice(-2)}`
          : `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const bucketKey =
        periodo === 'hoje'
          ? label
          : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const sortKey =
        periodo === 'hoje'
          ? dt.getHours()
          : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
      const atual = mapa.get(bucketKey) || { label, faturamento: 0, pedidos: 0, sortKey };
      atual.faturamento = Math.round((atual.faturamento + obterTotalVenda(v)) * 100) / 100;
      atual.pedidos += 1;
      mapa.set(bucketKey, atual);
    });
    return Array.from(mapa.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [vendasFiltradas, periodo]);

  const produtosPerformance = useMemo(() => {
    const mapa = new Map<
      string,
      { nome: string; categoria: string; qtd: number; faturamento: number }
    >();
    vendasFiltradas.forEach((v) => {
      (v.itens || []).forEach((it) => {
        const cat =
          mapaCategoriaPorCodigo.get(String(it.codigo || '').toLowerCase()) ||
          mapaCategoriaPorCodigo.get(String(it.nome || '').toLowerCase()) ||
          'Cardápio';
        const atual = mapa.get(it.nome) || { nome: it.nome, categoria: cat, qtd: 0, faturamento: 0 };
        atual.qtd += Number(it.quantidade || 1);
        atual.faturamento = Math.round((atual.faturamento + Number(it.subtotal || 0)) * 100) / 100;
        mapa.set(it.nome, atual);
      });
    });
    return Array.from(mapa.values());
  }, [vendasFiltradas, mapaCategoriaPorCodigo]);

  const categoriasDisponiveis = useMemo(() => {
    return Array.from(new Set(produtosPerformance.map((p) => p.categoria))).sort((a, b) =>
      a.localeCompare(b, 'pt-BR')
    );
  }, [produtosPerformance]);

  const topProdutosGrafico = useMemo(() => {
    return produtosPerformance
      .filter((p) => filtroCatTop === 'todas' || p.categoria === filtroCatTop)
      .sort((a, b) =>
        modoTopProdutos === 'faturamento' ? b.faturamento - a.faturamento : b.qtd - a.qtd
      )
      .slice(0, 8)
      .map((p) => ({
        ...p,
        nomeCurto: p.nome.length > 18 ? `${p.nome.slice(0, 17)}…` : p.nome,
      }));
  }, [produtosPerformance, filtroCatTop, modoTopProdutos]);

  const dadosCategorias = useMemo(() => {
    const mapa = new Map<string, number>();
    produtosPerformance.forEach((p) => {
      mapa.set(p.categoria, Math.round(((mapa.get(p.categoria) || 0) + p.faturamento) * 100) / 100);
    });
    return Array.from(mapa.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [produtosPerformance]);

  const dadosHorariosPico = useMemo(() => {
    const buckets: Record<string, number> = {
      '11h-14h': 0,
      '14h-18h': 0,
      '18h-20h': 0,
      '20h-22h': 0,
      '22h-00h': 0,
      'Madrug.': 0,
    };
    vendasFiltradas.forEach((v) => {
      const h = parseDataVenda(v).getHours();
      if (h >= 11 && h < 14) buckets['11h-14h'] += 1;
      else if (h >= 14 && h < 18) buckets['14h-18h'] += 1;
      else if (h >= 18 && h < 20) buckets['18h-20h'] += 1;
      else if (h >= 20 && h < 22) buckets['20h-22h'] += 1;
      else if (h >= 22) buckets['22h-00h'] += 1;
      else buckets['Madrug.'] += 1;
    });
    return Object.entries(buckets).map(([faixa, pedidos]) => ({ faixa, pedidos }));
  }, [vendasFiltradas]);

  const dadosPagamentos = useMemo(() => {
    const mapa = new Map<string, number>();
    vendasFiltradas.forEach((v) => {
      const fp = String(v.formaPagamento || 'outros').toLowerCase();
      const rotulo = fp.includes('pix')
        ? 'PIX'
        : fp.includes('cred')
        ? 'Crédito'
        : fp.includes('deb')
        ? 'Débito'
        : fp.includes('din')
        ? 'Dinheiro'
        : fp.includes('fiado')
        ? 'Fiado'
        : 'Outros';
      mapa.set(rotulo, Math.round(((mapa.get(rotulo) || 0) + obterTotalVenda(v)) * 100) / 100);
    });
    const total = Math.max(1, kpis.faturamento);
    return Array.from(mapa.entries())
      .map(([nome, valor]) => ({ nome, valor, pct: Math.round((valor / total) * 1000) / 10 }))
      .sort((a, b) => b.valor - a.valor);
  }, [vendasFiltradas, kpis.faturamento]);

  const tabelaPerformance = useMemo(() => {
    const q = buscaTabela.trim().toLowerCase();
    const totalFat = Math.max(0.01, kpis.faturamento);
    return produtosPerformance
      .filter((p) => !q || p.nome.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q))
      .sort((a, b) => b.faturamento - a.faturamento)
      .map((p, idx) => ({
        rank: idx + 1,
        ...p,
        precoMedio: p.qtd > 0 ? p.faturamento / p.qtd : 0,
        pctTotal: Math.round((p.faturamento / totalFat) * 1000) / 10,
      }));
  }, [produtosPerformance, buscaTabela, kpis.faturamento]);

  const handleCopyReport = async () => {
    const texto = [
      `RESUMO BI FOOD SERVICE (${periodo.toUpperCase()})`,
      `Faturamento: R$ ${kpis.faturamento.toFixed(2).replace('.', ',')}`,
      `Pedidos: ${kpis.qtdPedidos} | Ticket Médio: R$ ${kpis.ticketMedio.toFixed(2).replace('.', ',')}`,
      `Mais vendido: ${kpis.topNome} (${kpis.topQtd} un)`,
      ...dadosPagamentos.map(
        (p) => `- ${p.nome}: R$ ${p.valor.toFixed(2).replace('.', ',')} (${p.pct}%)`
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoOk(true);
      setTimeout(() => setCopiadoOk(false), 2500);
    } catch {
      alert(texto);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-stone-900 m-0 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-red-700" />
            <span>Gráficos de Vendas &amp; Inteligência (BI)</span>
          </h3>
          <p className="text-xs text-stone-500 m-0">
            Curva de faturamento, horários de pico da cozinha, top produtos e meios de pagamento.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-stone-100 p-1 rounded-xl">
            {(
              [
                ['hoje', 'Hoje'],
                ['7dias', '7 Dias'],
                ['30dias', '30 Dias'],
                ['ano', 'Ano'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriodo(k)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  periodo === k ? 'bg-red-700 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopyReport}
            className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700 cursor-pointer flex items-center gap-1.5"
          >
            {copiadoOk ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiadoOk ? 'Resumo Copiado' : 'Copiar Resumo'}</span>
          </button>
        </div>
      </div>

      {/* 4 KPIs Executivos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-3 min-w-0">
          <div className="text-[11px] font-bold text-stone-500 truncate">Faturamento Total</div>
          <div className="text-base sm:text-xl font-black text-emerald-700 mt-0.5 tabular-nums truncate">
            R$ {kpis.faturamento.toFixed(2).replace('.', ',')}
          </div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3 min-w-0">
          <div className="text-[11px] font-bold text-stone-500 truncate">Volume de Pedidos</div>
          <div className="text-base sm:text-xl font-black text-stone-900 mt-0.5 tabular-nums">{kpis.qtdPedidos}</div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3 min-w-0">
          <div className="text-[11px] font-bold text-stone-500 truncate">Ticket Médio</div>
          <div className="text-base sm:text-xl font-black text-sky-700 mt-0.5 tabular-nums truncate">
            R$ {kpis.ticketMedio.toFixed(2).replace('.', ',')}
          </div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-3 min-w-0">
          <div className="text-[11px] font-bold text-stone-500 truncate">Produto Mais Vendido</div>
          <div className="text-sm font-black text-stone-900 mt-0.5 truncate" title={kpis.topNome}>
            {kpis.topNome}
          </div>
          <div className="text-[10px] font-bold text-amber-700">{kpis.topQtd} un vendidas</div>
        </div>
      </div>

      {/* Curva de Vendas */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-red-700" />
            Curva de Vendas por Período
          </span>
          <div className="inline-flex bg-stone-100 p-0.5 rounded-lg text-[11px]">
            {(['area', 'bar', 'line'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipoCurva(t)}
                className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                  tipoCurva === t ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                }`}
              >
                {t === 'area' ? 'Área' : t === 'bar' ? 'Barras' : 'Linha'}
              </button>
            ))}
          </div>
        </div>
        <div className="h-56 w-full">
          {serieCurva.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-stone-400">
              Sem vendas registradas neste período.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {tipoCurva === 'area' ? (
                <AreaChart data={serieCurva} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                  <YAxis width={42} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val: any) => `R$ ${Number(val).toFixed(2)}`} />
                  <Area type="monotone" dataKey="faturamento" stroke="#b91c1c" fill="#fecaca" strokeWidth={2} />
                </AreaChart>
              ) : tipoCurva === 'bar' ? (
                <BarChart data={serieCurva} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                  <YAxis width={42} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val: any) => `R$ ${Number(val).toFixed(2)}`} />
                  <Bar dataKey="faturamento" fill="#b91c1c" radius={[6, 6, 0, 0]} />
                </BarChart>
              ) : (
                <LineChart data={serieCurva} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                  <YAxis width={42} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val: any) => `R$ ${Number(val).toFixed(2)}`} />
                  <Line type="monotone" dataKey="faturamento" stroke="#b91c1c" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Grid: Top Produtos + Categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-stone-800">
              Top Produtos Mais Vendidos
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={filtroCatTop}
                onChange={(e) => setFiltroCatTop(e.target.value)}
                className="px-2 py-1 rounded-lg border border-stone-200 text-[11px] font-bold max-w-[170px] sm:max-w-none min-w-0"
              >
                <option value="todas">Todas Cat.</option>
                {categoriasDisponiveis.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  setModoTopProdutos((m) => (m === 'faturamento' ? 'quantidade' : 'faturamento'))
                }
                className="px-2 py-1 rounded-lg bg-stone-100 text-[11px] font-bold text-stone-700 cursor-pointer"
              >
                {modoTopProdutos === 'faturamento' ? 'R$' : 'Qtd'}
              </button>
            </div>
          </div>
          <div className="h-56 w-full">
            {topProdutosGrafico.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">Sem dados</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProdutosGrafico} layout="vertical" margin={{ left: 0, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="nomeCurto" width={88} tick={{ fontSize: 10 }} />
                  <Tooltip
                    formatter={(val: any) =>
                      modoTopProdutos === 'faturamento'
                        ? `R$ ${Number(val).toFixed(2)}`
                        : `${Number(val)} un`
                    }
                  />
                  <Bar
                    dataKey={modoTopProdutos === 'faturamento' ? 'faturamento' : 'qtd'}
                    fill="#d97706"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
          <span className="text-xs font-black uppercase tracking-wider text-stone-800 block">
            Vendas por Categoria
          </span>
          <div className="h-56 w-full flex items-center">
            {dadosCategorias.length === 0 ? (
              <div className="w-full text-center text-xs text-stone-400">Sem dados</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dadosCategorias}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {dadosCategorias.map((_, i) => (
                      <Cell key={i} fill={CORES_GRAFICO[i % CORES_GRAFICO.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => `R$ ${Number(val).toFixed(2)}`} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Grid: Horários de Pico + Pagamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
          <span className="text-xs font-black uppercase tracking-wider text-stone-800 block">
            Horários de Pico da Cozinha &amp; Salão
          </span>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dadosHorariosPico} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="faixa" tick={{ fontSize: 9 }} interval={0} />
                <YAxis width={32} tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="pedidos" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
          <span className="text-xs font-black uppercase tracking-wider text-stone-800 block">
            Vendas por Forma de Pagamento
          </span>
          <div className="space-y-2.5">
            {dadosPagamentos.length === 0 ? (
              <p className="text-xs text-stone-400">Nenhum pagamento no período.</p>
            ) : (
              dadosPagamentos.map((fp) => (
                <div key={fp.nome} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-stone-800">{fp.nome}</span>
                    <span className="text-stone-700 font-mono">
                      R$ {fp.valor.toFixed(2).replace('.', ',')} ({fp.pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-red-700 rounded-full" style={{ width: `${Math.min(100, fp.pct)}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Tabela Analítica */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-stone-800">
            Performance Analítica do Cardápio
          </span>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscaTabela}
              onChange={(e) => setBuscaTabela(e.target.value)}
              placeholder="Filtrar produto..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-stone-200 text-xs outline-none focus:border-red-600"
            />
          </div>
        </div>
        <div className="md:hidden space-y-2">
          {tabelaPerformance.slice(0, 25).map((row) => (
            <div key={`mob-${row.nome}`} className="border border-stone-200 rounded-xl p-3 space-y-1.5 bg-stone-50/40">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-stone-900 truncate">
                    <span className="text-stone-400 mr-1.5">{row.rank}º</span>
                    {row.nome}
                  </div>
                  <div className="text-[11px] text-stone-500">{row.categoria}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-black shrink-0">
                  {row.pctTotal}%
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-100">
                <span className="text-stone-600 font-semibold">
                  {row.qtd} un • Médio R$ {row.precoMedio.toFixed(2).replace('.', ',')}
                </span>
                <span className="font-mono font-black text-emerald-700">
                  R$ {row.faturamento.toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-[11px] font-black text-stone-600 uppercase">
                <th className="py-2 px-2">#</th>
                <th className="py-2 px-2">Produto / Sabor</th>
                <th className="py-2 px-2">Categoria</th>
                <th className="py-2 px-2 text-right">Preço Médio</th>
                <th className="py-2 px-2 text-right">Qtd</th>
                <th className="py-2 px-2 text-right">Faturamento</th>
                <th className="py-2 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {tabelaPerformance.slice(0, 25).map((row) => (
                <tr key={row.nome} className="hover:bg-stone-50">
                  <td className="py-2 px-2 font-black text-stone-400">{row.rank}º</td>
                  <td className="py-2 px-2 font-bold text-stone-900">{row.nome}</td>
                  <td className="py-2 px-2 text-stone-600">{row.categoria}</td>
                  <td className="py-2 px-2 text-right font-mono">
                    R$ {row.precoMedio.toFixed(2).replace('.', ',')}
                  </td>
                  <td className="py-2 px-2 text-right font-bold">{row.qtd}</td>
                  <td className="py-2 px-2 text-right font-mono font-black text-emerald-700">
                    R$ {row.faturamento.toFixed(2).replace('.', ',')}
                  </td>
                  <td className="py-2 px-2 text-right font-bold text-stone-500">{row.pctTotal}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
