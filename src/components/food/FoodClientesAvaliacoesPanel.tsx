import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  Search,
  Star,
  Users,
} from 'lucide-react';
import type {
  ConfiguracaoDelivery,
  PedidoDelivery,
  Venda,
} from '../../types';
import {
  consolidarBaseClientesFood,
  gerarMensagemWhatsappCrm,
} from '../../utils/foodPromocoesAvancadasUtils';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

export interface FoodClientesAvaliacoesPanelProps {
  pedidosDelivery: PedidoDelivery[];
  vendas: Venda[];
  configDelivery: ConfiguracaoDelivery;
  nomeLoja: string;
  linkCardapio: string;
}

export const FoodClientesAvaliacoesPanel: React.FC<FoodClientesAvaliacoesPanelProps> = ({
  pedidosDelivery,
  vendas,
  configDelivery,
  nomeLoja,
  linkCardapio,
}) => {
  const [aba, setAba] = useState<'crm' | 'avaliacoes'>('crm');
  const [busca, setBusca] = useState('');
  const [filtroTag, setFiltroTag] = useState<'todos' | 'VIP' | 'Recorrente' | 'Sumido' | 'Novo'>('todos');
  const [templateMsg, setTemplateMsg] = useState(
    'Olá {nome}! Aqui é da {loja}. Sentimos sua falta! Peça hoje pelo nosso cardápio: {link}'
  );
  const [filtroEstrela, setFiltroEstrela] = useState<number>(0);

  const clientes = useMemo(
    () => consolidarBaseClientesFood(pedidosDelivery, vendas),
    [pedidosDelivery, vendas]
  );

  const clientesFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return clientes.filter((c) => {
      if (filtroTag !== 'todos' && c.tag !== filtroTag) return false;
      if (!q) return true;
      return c.nome.toLowerCase().includes(q) || c.telefone.includes(q);
    });
  }, [clientes, busca, filtroTag]);

  const resumoCrm = useMemo(() => {
    const total = clientes.length;
    const vips = clientes.filter((c) => c.tag === 'VIP' || c.tag === 'Recorrente').length;
    const sumidos = clientes.filter((c) => c.tag === 'Sumido').length;
    const ticketMedio =
      total > 0 ? clientes.reduce((acc, c) => acc + c.ticketMedio, 0) / total : 0;
    return { total, vips, sumidos, ticketMedio };
  }, [clientes]);

  const avaliacoes = useMemo(
    () =>
      [...(configDelivery.avaliacoesDeliveryFood || [])].sort(
        (a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0)
      ),
    [configDelivery.avaliacoesDeliveryFood]
  );

  const avaliacoesFiltradas = useMemo(
    () => (filtroEstrela > 0 ? avaliacoes.filter((a) => a.nota === filtroEstrela) : avaliacoes),
    [avaliacoes, filtroEstrela]
  );

  const mediaAvaliacoes = useMemo(() => {
    if (avaliacoes.length === 0) return 0;
    return avaliacoes.reduce((acc, a) => acc + Number(a.nota || 0), 0) / avaliacoes.length;
  }, [avaliacoes]);

  const abrirWhatsappCliente = (nome: string, telefone: string) => {
    const digitos = telefone.replace(/\D/g, '');
    if (!digitos) return;
    const fone55 = digitos.length >= 12 && digitos.startsWith('55') ? digitos : `55${digitos}`;
    const msg = gerarMensagemWhatsappCrm(templateMsg, {
      nome,
      loja: nomeLoja,
      link: linkCardapio,
    });
    window.open(`https://wa.me/${fone55}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div>
          <h2 className="text-sm font-black uppercase text-stone-900 m-0">
            Base de Clientes (CRM) &amp; Avaliações
          </h2>
          <p className="text-xs text-stone-500 m-0 mt-0.5">
            Acompanhe clientes VIP, recupere clientes sumidos no WhatsApp e veja as notas dos pedidos entregues.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setAba('crm')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              aba === 'crm' ? 'bg-red-700 text-white' : 'text-stone-700 hover:bg-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Clientes ({clientes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAba('avaliacoes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              aba === 'avaliacoes' ? 'bg-red-700 text-white' : 'text-stone-700 hover:bg-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Avaliações ({avaliacoes.length})</span>
          </button>
        </div>
      </div>

      {aba === 'crm' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total de Clientes', val: String(resumoCrm.total), cls: 'text-stone-900' },
              { label: 'VIPs / Recorrentes', val: String(resumoCrm.vips), cls: 'text-emerald-700' },
              { label: 'Sumidos (15+ dias)', val: String(resumoCrm.sumidos), cls: 'text-amber-700' },
              { label: 'Ticket Médio', val: formatarBRL(resumoCrm.ticketMedio), cls: 'text-sky-700' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-stone-200 p-3 sm:p-4 shadow-2xs min-w-0">
                <div className="text-[10px] font-bold uppercase text-stone-500 truncate">{k.label}</div>
                <div className={`text-base sm:text-xl font-black font-mono tabular-nums mt-1 leading-tight ${k.cls}`}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2 shadow-2xs text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-black uppercase text-stone-900">
                Mensagem padrão para WhatsApp (1 clique)
              </label>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setTemplateMsg(
                      'Olá {nome}! Aqui é da {loja}. Sentimos sua falta! Peça hoje pelo nosso cardápio: {link}'
                    )
                  }
                  className="px-2 py-0.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-700 cursor-pointer"
                >
                  Recuperar sumido
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTemplateMsg(
                      'Oi {nome}! Hoje tem promoção especial na {loja}. Confira agora e garanta o seu: {link}'
                    )
                  }
                  className="px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-800 cursor-pointer"
                >
                  Avisar promoção
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTemplateMsg(
                      'Oi {nome}! Obrigado por ser cliente VIP da {loja}! Faça seu próximo pedido aqui: {link}'
                    )
                  }
                  className="px-2 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold text-emerald-800 cursor-pointer"
                >
                  Agradecer VIP
                </button>
                {['{nome}', '{loja}', '{link}'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTemplateMsg((prev) => `${prev} ${v}`.trim())}
                    className="px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 font-mono text-[10px] font-bold text-stone-700 cursor-pointer"
                  >
                    + {v}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={templateMsg}
              onChange={(e) => setTemplateMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
            />
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['todos', 'VIP', 'Recorrente', 'Sumido', 'Novo'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFiltroTag(t)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                      filtroTag === t
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200'
                    }`}
                  >
                    {t === 'todos' ? 'Todos' : t === 'Sumido' ? 'Sumido 15+d' : t}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar cliente..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 text-xs"
                />
              </div>
            </div>

            <div className="md:hidden space-y-2.5">
              {clientesFiltrados.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-500">Nenhum cliente encontrado.</div>
              ) : (
                clientesFiltrados.map((c) => (
                  <div key={`mob-${c.chave}`} className="border border-stone-200 rounded-xl p-3 space-y-2 text-xs bg-stone-50/40">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 truncate">{c.nome}</div>
                        <div className="text-[11px] text-stone-500 font-mono">{c.telefone || 'Sem telefone'}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                          c.tag === 'VIP'
                            ? 'bg-amber-100 text-amber-800'
                            : c.tag === 'Recorrente'
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.tag === 'Sumido'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {c.tag}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-600">
                      <span>{c.totalPedidos} ped. • Ticket {formatarBRL(c.ticketMedio)}</span>
                      <span className="font-mono font-black text-stone-900">{formatarBRL(c.totalGasto)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-100">
                      <span className="text-[11px] text-stone-500">
                        {c.diasSemPedir === 0 ? 'Hoje' : `Há ${c.diasSemPedir} dia(s)`}
                      </span>
                      <button
                        type="button"
                        disabled={!c.telefone}
                        onClick={() => abrirWhatsappCliente(c.nome, c.telefone)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 text-[10px] uppercase border-b border-stone-200">
                  <tr>
                    <th className="p-2.5">Cliente</th>
                    <th className="p-2.5">Tag</th>
                    <th className="p-2.5 text-center">Pedidos</th>
                    <th className="p-2.5 text-right">Total Gasto</th>
                    <th className="p-2.5 text-right">Ticket Médio</th>
                    <th className="p-2.5">Último Pedido</th>
                    <th className="p-2.5 text-right">Contato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {clientesFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-stone-500">
                        Nenhum cliente encontrado.
                      </td>
                    </tr>
                  ) : (
                    clientesFiltrados.map((c) => (
                      <tr key={c.chave}>
                        <td className="p-2.5">
                          <div className="font-bold text-stone-900">{c.nome}</div>
                          <div className="text-[10px] text-stone-500 font-mono">
                            {c.telefone || 'Sem telefone'}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              c.tag === 'VIP'
                                ? 'bg-amber-100 text-amber-800'
                                : c.tag === 'Recorrente'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.tag === 'Sumido'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {c.tag}
                          </span>
                        </td>
                        <td className="p-2.5 text-center font-mono font-bold">{c.totalPedidos}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-stone-900">
                          {formatarBRL(c.totalGasto)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-stone-600">
                          {formatarBRL(c.ticketMedio)}
                        </td>
                        <td className="p-2.5 text-[11px] text-stone-600">
                          {c.diasSemPedir === 0 ? 'Hoje' : `Há ${c.diasSemPedir} dia(s)`}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            disabled={!c.telefone}
                            onClick={() => abrirWhatsappCliente(c.nome, c.telefone)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {aba === 'avaliacoes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col items-center justify-center shadow-2xs">
              <div className="text-4xl font-black text-stone-900 font-mono">
                {avaliacoes.length > 0 ? mediaAvaliacoes.toFixed(1) : '-'}
              </div>
              <div className="flex items-center gap-0.5 mt-1 text-amber-500">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(mediaAvaliacoes) ? 'fill-amber-400 text-amber-400' : 'text-stone-300'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs text-stone-500 mt-1">
                {avaliacoes.length} avaliação(ões) recebida(s)
              </div>
            </div>
            <div className="md:col-span-2 bg-white rounded-2xl border border-stone-200 p-4 space-y-2 shadow-2xs">
              {[5, 4, 3, 2, 1].map((n) => {
                const qtd = avaliacoes.filter((a) => a.nota === n).length;
                const pct = avaliacoes.length > 0 ? (qtd / avaliacoes.length) * 100 : 0;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFiltroEstrela((cur) => (cur === n ? 0 : n))}
                    className={`w-full flex items-center gap-2 text-xs cursor-pointer rounded-lg px-2 py-1 ${
                      filtroEstrela === n ? 'bg-amber-50 ring-1 ring-amber-300' : 'hover:bg-stone-50'
                    }`}
                  >
                    <span className="w-8 font-bold text-stone-700">{n} ★</span>
                    <div className="flex-1 h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right font-mono text-stone-500">{qtd}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            {avaliacoesFiltradas.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
                Nenhuma avaliação recebida{filtroEstrela > 0 ? ` com ${filtroEstrela} estrela(s)` : ''}.
              </div>
            ) : (
              avaliacoesFiltradas.map((a) => (
                <div key={a.id} className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                      <span className="text-xs font-black text-stone-900 truncate">{a.clienteNome}</span>
                      <span className="text-[10px] font-mono text-stone-400 shrink-0">
                        Pedido #{String(a.numeroPedido || 0).padStart(4, '0')}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${n <= a.nota ? 'fill-amber-400 text-amber-400' : 'text-stone-200'}`}
                        />
                      ))}
                    </div>
                  </div>
                  {a.comentario && <p className="text-xs text-stone-700 m-0">{a.comentario}</p>}
                  <div className="text-[10px] text-stone-400">
                    {new Date(a.timestamp || Date.now()).toLocaleString('pt-BR')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
