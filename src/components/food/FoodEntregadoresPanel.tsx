import React, { useMemo, useState } from 'react';
import {
  Bike,
  Calculator,
  Copy,
  Edit2,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  ConfiguracaoDelivery,
  EntregadorDelivery,
  PedidoDelivery,
} from '../../types';
import { obterDataLocalISO } from '../../lib/dateUtils';
import { calcularResumoAcertoMotoboys } from '../../utils/foodPromocoesAvancadasUtils';

function formatarBRL(valor: number): string {
  return `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
}

function escapeHtml(texto: string): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface FoodEntregadoresPanelProps {
  configDelivery: ConfiguracaoDelivery;
  pedidosDelivery: PedidoDelivery[];
  nomeLoja: string;
  onSalvarConfigDelivery: (nova: ConfiguracaoDelivery) => void;
}

export const FoodEntregadoresPanel: React.FC<FoodEntregadoresPanelProps> = ({
  configDelivery,
  pedidosDelivery,
  nomeLoja,
  onSalvarConfigDelivery,
}) => {
  const [aba, setAba] = useState<'equipe' | 'acerto'>('equipe');
  const entregadores = configDelivery.entregadores || [];

  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [veiculo, setVeiculo] = useState('Moto');
  const [placa, setPlaca] = useState('');
  const [centralNome, setCentralNome] = useState('');
  const [diaria, setDiaria] = useState('0');
  const [taxaPorEntrega, setTaxaPorEntrega] = useState('0');
  const [feedback, setFeedback] = useState<string | null>(null);

  const hojeIso = obterDataLocalISO(new Date());
  const [dataInicio, setDataInicio] = useState(hojeIso);
  const [dataFim, setDataFim] = useState(hojeIso);

  const limparForm = () => {
    setEditId(null);
    setNome('');
    setWhatsapp('');
    setVeiculo('Moto');
    setPlaca('');
    setCentralNome('');
    setDiaria('0');
    setTaxaPorEntrega('0');
  };

  const notificar = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    const registro: EntregadorDelivery = {
      id: editId || `ent_${Date.now()}`,
      nome: nome.trim(),
      whatsapp: whatsapp.replace(/\D/g, ''),
      veiculo: veiculo.trim() || 'Moto',
      placa: placa.trim().toUpperCase() || undefined,
      centralNome: centralNome.trim() || undefined,
      diaria: Math.max(0, Number(String(diaria).replace(',', '.')) || 0),
      taxaPorEntrega: Math.max(0, Number(String(taxaPorEntrega).replace(',', '.')) || 0),
      ativo: true,
    };
    const atualizada = editId
      ? entregadores.map((x) => (x.id === editId ? { ...x, ...registro } : x))
      : [...entregadores, registro];
    onSalvarConfigDelivery({
      ...configDelivery,
      entregadores: atualizada,
    });
    limparForm();
    notificar(editId ? 'Entregador atualizado!' : 'Entregador cadastrado!');
  };

  const acerto = useMemo(
    () => calcularResumoAcertoMotoboys(pedidosDelivery, entregadores, dataInicio, dataFim),
    [pedidosDelivery, entregadores, dataInicio, dataFim]
  );

  const totais = useMemo(
    () =>
      acerto.reduce(
        (acc, r) => ({
          entregas: acc.entregas + r.qtdEntregas,
          dinheiro: acc.dinheiro + r.totalDinheiro,
          cartao: acc.cartao + r.totalCartao,
          pagar: acc.pagar + r.valorPagarMotoboy,
        }),
        { entregas: 0, dinheiro: 0, cartao: 0, pagar: 0 }
      ),
    [acerto]
  );

  const aplicarPeriodoRapido = (dias: number) => {
    const fim = new Date();
    const ini = new Date();
    ini.setDate(fim.getDate() - dias);
    setDataInicio(obterDataLocalISO(ini));
    setDataFim(obterDataLocalISO(fim));
  };

  const handleCopiarAcertoWhatsapp = async () => {
    const linhas = [
      `*ACERTO DE ENTREGADORES - ${nomeLoja}*`,
      `Período: ${dataInicio} a ${dataFim}`,
      '----------------------------',
      ...acerto.map(
        (r) =>
          `• ${r.nome}: ${r.qtdEntregas} ent. | Dinheiro rua: ${formatarBRL(r.totalDinheiro)} | Cartão: ${formatarBRL(r.totalCartao)} | A pagar: ${formatarBRL(r.valorPagarMotoboy)} | Devolver ao caixa: ${formatarBRL(r.valorRepassarCaixa)}`
      ),
      '----------------------------',
      `Total Entregas: ${totais.entregas} | Total a Pagar: ${formatarBRL(totais.pagar)}`,
    ];
    try {
      await navigator.clipboard.writeText(linhas.join('\n'));
      notificar('Resumo copiado para enviar no WhatsApp!');
    } catch {
      notificar('Não foi possível copiar automaticamente.');
    }
  };

  const handleImprimirAcerto = () => {
    const w = window.open('', '_blank', 'width=800,height=600');
    if (!w) return;
    const rows = acerto
      .map(
        (r) => `<tr>
          <td>${escapeHtml(r.nome)}</td>
          <td style="text-align:center">${r.qtdEntregas}</td>
          <td style="text-align:right">${formatarBRL(r.totalDinheiro)}</td>
          <td style="text-align:right">${formatarBRL(r.totalCartao)}</td>
          <td style="text-align:right">${formatarBRL(r.totalPix)}</td>
          <td style="text-align:right">${formatarBRL(r.diaria)}</td>
          <td style="text-align:right"><b>${formatarBRL(r.valorPagarMotoboy)}</b></td>
          <td style="text-align:right">${formatarBRL(r.valorRepassarCaixa)}</td>
        </tr>`
      )
      .join('');
    w.document.write(`<!doctype html><html><head><title>Acerto de Entregadores</title>
      <style>body{font-family:Arial,sans-serif;padding:20px;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:6px 8px}th{background:#f3f4f6}</style>
      </head><body><h2>Acerto de Entregadores — ${escapeHtml(nomeLoja)}</h2><p>Período: ${escapeHtml(dataInicio)} até ${escapeHtml(dataFim)}</p>
      <table><thead><tr><th>Entregador</th><th>Entregas</th><th>Dinheiro Rua</th><th>Cartão</th><th>PIX</th><th>Diária</th><th>Pagar Motoboy</th><th>Devolver Caixa</th></tr></thead><tbody>${rows}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div>
          <h2 className="text-sm font-black uppercase text-stone-900 m-0">
            Entregadores &amp; Fechamento de Motoboys
          </h2>
          <p className="text-xs text-stone-500 m-0 mt-0.5">
            Cadastre sua equipe de entrega, centrais, diárias e faça o acerto de dinheiro e cartão na rua.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setAba('equipe')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              aba === 'equipe' ? 'bg-red-700 text-white' : 'text-stone-700 hover:bg-white'
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            <span>Equipe ({entregadores.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAba('acerto')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              aba === 'acerto' ? 'bg-red-700 text-white' : 'text-stone-700 hover:bg-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Acerto / Relatório</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {feedback}
        </div>
      )}

      {aba === 'equipe' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSalvar}
            className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs"
          >
            <h3 className="text-xs font-black uppercase text-stone-900 m-0">
              {editId ? 'Editar Entregador' : 'Cadastrar Novo Entregador'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block font-bold text-stone-600 mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Carlos Silva"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Veículo</label>
                <select
                  value={veiculo}
                  onChange={(e) => setVeiculo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold"
                >
                  <option value="Moto">Moto</option>
                  <option value="Bicicleta">Bicicleta</option>
                  <option value="Carro">Carro</option>
                  <option value="A pé">A pé</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Placa</label>
                <input
                  type="text"
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                  placeholder="ABC-1D23"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Central / Frota</label>
                <input
                  type="text"
                  value={centralNome}
                  onChange={(e) => setCentralNome(e.target.value)}
                  placeholder="Ex: Próprio / Central Centro"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Diária fixa (R$)</label>
                <input
                  type="text"
                  value={diaria}
                  onChange={(e) => setDiaria(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Taxa/entrega (0 = taxa do pedido)</label>
                <input
                  type="text"
                  value={taxaPorEntrega}
                  onChange={(e) => setTaxaPorEntrega(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editId ? 'Salvar' : 'Adicionar'}</span>
                </button>
                {editId && (
                  <button
                    type="button"
                    onClick={limparForm}
                    className="py-2 px-3 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {entregadores.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3 bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
                Nenhum entregador cadastrado ainda. Os motoboys aqui aparecem automaticamente no botão de link de entrega.
              </div>
            ) : (
              entregadores.map((ent) => (
                <div
                  key={ent.id}
                  className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-black text-stone-900">{ent.nome}</div>
                      <div className="text-[11px] text-stone-500 font-mono">
                        {ent.whatsapp || 'Sem WhatsApp'}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-[10px] font-bold text-stone-700">
                      {ent.veiculo || 'Moto'}
                      {ent.placa ? ` • ${ent.placa}` : ''}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-600 flex flex-wrap gap-x-3 gap-y-1">
                    {ent.centralNome && <span>Central: <strong>{ent.centralNome}</strong></span>}
                    <span>Diária: <strong>{formatarBRL(ent.diaria || 0)}</strong></span>
                    <span>
                      Por entrega:{' '}
                      <strong>
                        {ent.taxaPorEntrega ? formatarBRL(ent.taxaPorEntrega) : 'Taxa do pedido'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditId(ent.id);
                        setNome(ent.nome);
                        setWhatsapp(ent.whatsapp || '');
                        setVeiculo(ent.veiculo || 'Moto');
                        setPlaca(ent.placa || '');
                        setCentralNome(ent.centralNome || '');
                        setDiaria(String(ent.diaria || 0));
                        setTaxaPorEntrega(String(ent.taxaPorEntrega || 0));
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSalvarConfigDelivery({
                          ...configDelivery,
                          entregadores: entregadores.filter((x) => x.id !== ent.id),
                        })
                      }
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {aba === 'acerto' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-end justify-between gap-3 shadow-2xs text-xs">
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block font-bold text-stone-600 mb-1">De</label>
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-600 mb-1">Até</label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-stone-300"
                />
              </div>
              <button type="button" onClick={() => aplicarPeriodoRapido(0)} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold cursor-pointer">Hoje</button>
              <button type="button" onClick={() => aplicarPeriodoRapido(6)} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold cursor-pointer">7 dias</button>
              <button type="button" onClick={() => aplicarPeriodoRapido(29)} className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold cursor-pointer">30 dias</button>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => void handleCopiarAcertoWhatsapp()}
                className="flex-1 sm:flex-none justify-center px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar p/ WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={handleImprimirAcerto}
                className="flex-1 sm:flex-none justify-center px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Entregas', val: String(totais.entregas), cls: 'text-stone-900' },
              { label: 'Dinheiro na Rua', val: formatarBRL(totais.dinheiro), cls: 'text-amber-700' },
              { label: 'Cartão na Entrega', val: formatarBRL(totais.cartao), cls: 'text-sky-700' },
              { label: 'Pagar aos Motoboys', val: formatarBRL(totais.pagar), cls: 'text-emerald-700' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-stone-200 p-3 sm:p-4 shadow-2xs min-w-0">
                <div className="text-[10px] font-bold uppercase text-stone-500 truncate">{k.label}</div>
                <div className={`text-base sm:text-xl font-black font-mono tabular-nums mt-1 leading-tight ${k.cls}`}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="md:hidden space-y-2.5">
            {acerto.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-xs text-stone-500">
                Nenhuma entrega concluída ou em rota neste período.
              </div>
            ) : (
              acerto.map((r) => (
                <div key={`mob-${r.nome}`} className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-black text-stone-900 truncate">{r.nome}</div>
                      {r.centralNome && (
                        <div className="text-[10px] text-stone-400 truncate">{r.centralNome}</div>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-mono font-bold text-[11px] shrink-0">
                      {r.qtdEntregas} entr.
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-stone-50 rounded-xl p-2">
                    <div><span className="text-stone-500">Dinheiro:</span> <strong className="font-mono">{formatarBRL(r.totalDinheiro)}</strong></div>
                    <div><span className="text-stone-500">Cartão:</span> <strong className="font-mono">{formatarBRL(r.totalCartao)}</strong></div>
                    <div><span className="text-stone-500">PIX:</span> <strong className="font-mono">{formatarBRL(r.totalPix)}</strong></div>
                    <div><span className="text-stone-500">Diária:</span> <strong className="font-mono">{formatarBRL(r.diaria)}</strong></div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-100">
                    <div>
                      <span className="text-[10px] text-stone-500 block">Pagar Motoboy</span>
                      <span className="font-mono font-black text-emerald-700">{formatarBRL(r.valorPagarMotoboy)}</span>
                    </div>
                    {r.valorRepassarCaixa >= 0 ? (
                      <span className="px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-mono font-black">
                        Devolve {formatarBRL(r.valorRepassarCaixa)}
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-mono font-black">
                        Loja paga {formatarBRL(Math.abs(r.valorRepassarCaixa))}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 text-[10px] uppercase border-b border-stone-200">
                  <tr>
                    <th className="p-3">Entregador</th>
                    <th className="p-3 text-center">Entregas</th>
                    <th className="p-3 text-right">Dinheiro Rua</th>
                    <th className="p-3 text-right">Cartão</th>
                    <th className="p-3 text-right">PIX</th>
                    <th className="p-3 text-right">Diária</th>
                    <th className="p-3 text-right">Pagar Motoboy</th>
                    <th className="p-3 text-right">Devolver ao Caixa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {acerto.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-stone-500">
                        Nenhuma entrega concluída ou em rota neste período.
                      </td>
                    </tr>
                  ) : (
                    acerto.map((r) => (
                      <tr key={r.nome}>
                        <td className="p-3 font-bold text-stone-900">
                          {r.nome}
                          {r.centralNome && (
                            <span className="block text-[10px] text-stone-400 font-normal">
                              {r.centralNome}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold">{r.qtdEntregas}</td>
                        <td className="p-3 text-right font-mono">{formatarBRL(r.totalDinheiro)}</td>
                        <td className="p-3 text-right font-mono">{formatarBRL(r.totalCartao)}</td>
                        <td className="p-3 text-right font-mono">{formatarBRL(r.totalPix)}</td>
                        <td className="p-3 text-right font-mono">{formatarBRL(r.diaria)}</td>
                        <td className="p-3 text-right font-mono font-black text-emerald-700">
                          {formatarBRL(r.valorPagarMotoboy)}
                        </td>
                        <td className="p-3 text-right font-mono font-black">
                          {r.valorRepassarCaixa >= 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] whitespace-nowrap">
                              Devolve {formatarBRL(r.valorRepassarCaixa)}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] whitespace-nowrap">
                              Loja paga {formatarBRL(Math.abs(r.valorRepassarCaixa))}
                            </span>
                          )}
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
    </div>
  );
};
