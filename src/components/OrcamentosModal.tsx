import React, { useMemo, useState } from 'react';
import { ItemCarrinho, Orcamento, Supermercado } from '../types';
import { correspondeBusca } from '../utils/buscaUtils';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import { mascaraTelefone } from '../lib/mascaras';
import { imprimirOrcamentoTermico } from '../utils/impressaoTermica';
import {
  DIAS_VALIDADE_ORCAMENTO_PADRAO,
  calcularTotaisOrcamento,
  formatarDataIsoBr,
  formatarNumeroOrcamento,
  montarLinkWhatsApp,
  montarMensagemWhatsAppOrcamento,
  orcamentoEstaVencido,
  somarSubtotalItensOrcamento,
} from '../utils/orcamentoUtils';

export interface DadosNovoOrcamento {
  nomeCliente: string;
  telefone?: string;
  observacao?: string;
  descontoValor: number;
  validadeDias: number;
}

interface OrcamentosModalProps {
  visivel: boolean;
  onFechar: () => void;
  orcamentos: Orcamento[];
  carrinho: ItemCarrinho[];
  loja: Supermercado | null;
  onCriarDoCarrinho: (dados: DadosNovoOrcamento) => Orcamento | null;
  onLevarParaCaixa: (orcamento: Orcamento) => void;
  onCancelar: (orcamento: Orcamento) => void;
  onReabrir: (orcamento: Orcamento) => void;
}

type FiltroOrcamento = 'aberto' | 'convertido' | 'cancelado';

const moeda = (v: number) => `R$ ${(Number(v) || 0).toFixed(2).replace('.', ',')}`;
const qtd = (n: number) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3))).replace('.', ',');
};

const OPCOES_VALIDADE = [3, 7, 15, 30];

export const OrcamentosModal: React.FC<OrcamentosModalProps> = ({
  visivel,
  onFechar,
  orcamentos,
  carrinho,
  loja,
  onCriarDoCarrinho,
  onLevarParaCaixa,
  onCancelar,
  onReabrir,
}) => {
  const [filtro, setFiltro] = useState<FiltroOrcamento>('aberto');
  const [busca, setBusca] = useState('');
  const [expandidoId, setExpandidoId] = useState<string | null>(null);

  const [nomeCliente, setNomeCliente] = useState('');
  const [telefone, setTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [descontoStr, setDescontoStr] = useState('');
  const [validadeDias, setValidadeDias] = useState<number>(DIAS_VALIDADE_ORCAMENTO_PADRAO);
  const [larguraBobina, setLarguraBobina] = useState<'80mm' | '58mm'>('80mm');

  useVoltarHierarquico(visivel, onFechar);

  const subtotalCarrinho = useMemo(
    () =>
      somarSubtotalItensOrcamento(
        carrinho.map((c) => ({ subtotal: Number((c.quantidade * c.preco_unitario).toFixed(2)) }))
      ),
    [carrinho]
  );
  const descontoNumero = parseFloat(descontoStr.replace(',', '.')) || 0;
  const totaisPreview = calcularTotaisOrcamento([{ subtotal: subtotalCarrinho }], descontoNumero);

  const filtrados = useMemo(() => {
    const termo = busca.trim();
    return orcamentos
      .filter((o) => o.status === filtro)
      .filter((o) => !termo || correspondeBusca(termo, o.nomeCliente, o.telefone, o.numero));
  }, [orcamentos, filtro, busca]);

  const contagem = useMemo(
    () => ({
      aberto: orcamentos.filter((o) => o.status === 'aberto').length,
      convertido: orcamentos.filter((o) => o.status === 'convertido').length,
      cancelado: orcamentos.filter((o) => o.status === 'cancelado').length,
    }),
    [orcamentos]
  );

  if (!visivel) return null;

  const nomeLoja = loja?.nome || '';

  const handleGerar = (e: React.FormEvent) => {
    e.preventDefault();
    if (carrinho.length === 0) return;
    if (!nomeCliente.trim()) {
      alert('Informe o nome do cliente para gerar o orçamento.');
      return;
    }
    const criado = onCriarDoCarrinho({
      nomeCliente: nomeCliente.trim(),
      telefone: telefone.trim() || undefined,
      observacao: observacao.trim() || undefined,
      descontoValor: descontoNumero,
      validadeDias,
    });
    if (criado) {
      setNomeCliente('');
      setTelefone('');
      setObservacao('');
      setDescontoStr('');
      setFiltro('aberto');
      setExpandidoId(criado.id);
    }
  };

  const enviarWhatsApp = (orc: Orcamento) => {
    const msg = montarMensagemWhatsAppOrcamento(orc, nomeLoja);
    window.open(montarLinkWhatsApp(orc.telefone, msg), '_blank', 'noopener,noreferrer');
  };

  const btnBase: React.CSSProperties = {
    padding: '7px 11px',
    borderRadius: '8px',
    fontSize: '0.78rem',
    fontWeight: 700,
    cursor: 'pointer',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#334155',
  };

  const abas: { id: FiltroOrcamento; label: string }[] = [
    { id: 'aberto', label: `Em aberto (${contagem.aberto})` },
    { id: 'convertido', label: `No caixa (${contagem.convertido})` },
    { id: 'cancelado', label: `Cancelados (${contagem.cancelado})` },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 100050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '10px 10px 44px 10px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '980px',
          height: 'calc(100dvh - 54px)',
          backgroundColor: '#f8fafc',
          borderRadius: '16px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 24px 48px rgba(15, 23, 42, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #0f766e 100%)',
            color: '#ffffff',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>📋</span>
              <span>Orçamentos</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#22c55e', padding: '2px 8px', borderRadius: '999px' }}>
                {contagem.aberto} em aberto
              </span>
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: '#cbd5e1' }}>
              Monte o orçamento no caixa, envie no WhatsApp ou imprima. Não baixa estoque nem entra no caixa até virar venda.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.25)',
              background: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '1rem',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* NOVO ORÇAMENTO A PARTIR DO CARRINHO */}
          <form
            onSubmit={handleGerar}
            style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px' }}
          >
            <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', marginBottom: '6px' }}>
              ➕ Novo orçamento com os itens do carrinho
            </div>
            {carrinho.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.45 }}>
                O carrinho está vazio. Feche esta tela, adicione os produtos no caixa (bipando ou tocando em <b>+ Carrinho</b>) e
                toque em <b>📋 Orçamento</b> — ou volte aqui depois.
              </p>
            ) : (
              <>
                <div style={{ fontSize: '0.8rem', color: '#334155', marginBottom: '8px' }}>
                  {carrinho.length} {carrinho.length === 1 ? 'item' : 'itens'} no carrinho • subtotal <b>{moeda(subtotalCarrinho)}</b>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                    Nome do cliente *
                    <input
                      className="input-modal"
                      value={nomeCliente}
                      onChange={(e) => setNomeCliente(e.target.value)}
                      placeholder="Ex: Maria Souza"
                      maxLength={150}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                    WhatsApp (opcional)
                    <input
                      className="input-modal"
                      value={telefone}
                      onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                      placeholder="(11) 99999-9999"
                      inputMode="tel"
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                    Validade
                    <select className="input-modal" value={validadeDias} onChange={(e) => setValidadeDias(Number(e.target.value))}>
                      {OPCOES_VALIDADE.map((d) => (
                        <option key={d} value={d}>
                          {d} dias
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                    Desconto (R$)
                    <input
                      className="input-modal"
                      value={descontoStr}
                      onChange={(e) => setDescontoStr(e.target.value)}
                      placeholder="0,00"
                      inputMode="decimal"
                    />
                  </label>
                </div>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginTop: '8px' }}>
                  Observação (opcional)
                  <input
                    className="input-modal"
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Ex: entrega combinada para sábado"
                    maxLength={500}
                  />
                </label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f766e' }}>
                    Total do orçamento: {moeda(totaisPreview.valorTotal)}
                    {totaisPreview.desconto > 0 && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b' }}> (desconto {moeda(totaisPreview.desconto)})</span>
                    )}
                  </div>
                  <button
                    type="submit"
                    style={{ ...btnBase, background: '#0f766e', border: '1px solid #0f766e', color: '#ffffff', padding: '9px 16px' }}
                  >
                    📋 Gerar orçamento
                  </button>
                </div>
              </>
            )}
          </form>

          {/* LISTA */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setFiltro(a.id)}
                style={{
                  ...btnBase,
                  background: filtro === a.id ? '#0f172a' : '#ffffff',
                  color: filtro === a.id ? '#ffffff' : '#334155',
                  border: filtro === a.id ? '1px solid #0f172a' : '1px solid #cbd5e1',
                }}
              >
                {a.label}
              </button>
            ))}
            <input
              className="input-modal"
              style={{ flex: '1 1 180px', minWidth: '150px', maxWidth: '320px', marginLeft: 'auto' }}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="🔍 Buscar cliente, telefone ou nº"
            />
            <select
              className="input-modal"
              style={{ width: 'auto' }}
              value={larguraBobina}
              onChange={(e) => setLarguraBobina(e.target.value as '80mm' | '58mm')}
              title="Largura da bobina para impressão"
            >
              <option value="80mm">Bobina 80mm</option>
              <option value="58mm">Bobina 58mm</option>
            </select>
          </div>

          {filtrados.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#64748b', fontSize: '0.85rem', padding: '28px 10px' }}>
              Nenhum orçamento {filtro === 'aberto' ? 'em aberto' : filtro === 'convertido' ? 'levado ao caixa' : 'cancelado'}.
            </div>
          ) : (
            filtrados.map((orc) => {
              const vencido = orcamentoEstaVencido(orc);
              const aberto = expandidoId === orc.id;
              return (
                <div
                  key={orc.id}
                  style={{
                    background: '#ffffff',
                    border: vencido ? '1.5px solid #fca5a5' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '10px 12px',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'pointer', flexWrap: 'wrap' }}
                    onClick={() => setExpandidoId(aberto ? null : orc.id)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
                        #{formatarNumeroOrcamento(orc.numero)} • {orc.nomeCliente}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                        {new Date(orc.criadoEm).toLocaleDateString('pt-BR')} • {orc.itens.length}{' '}
                        {orc.itens.length === 1 ? 'item' : 'itens'}
                        {orc.validoAte && <> • válido até {formatarDataIsoBr(orc.validoAte)}</>}
                        {vencido && (
                          <span style={{ marginLeft: '6px', background: '#fee2e2', color: '#b91c1c', fontWeight: 800, padding: '1px 7px', borderRadius: '999px' }}>
                            Vencido
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ fontWeight: 900, fontSize: '1rem', color: '#0f766e' }}>{moeda(orc.valorTotal)}</div>
                  </div>

                  {aberto && (
                    <div style={{ marginTop: '10px', borderTop: '1px dashed #e2e8f0', paddingTop: '8px' }}>
                      {orc.itens.map((it, idx) => (
                        <div key={`${it.codigo}_${idx}`} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '0.8rem', padding: '2px 0' }}>
                          <span style={{ color: '#334155' }}>
                            {qtd(it.quantidade)}x {it.nome}
                            {it.variacaoDetalhe && <span style={{ color: '#64748b' }}> ({it.variacaoDetalhe})</span>}
                          </span>
                          <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{moeda(it.subtotal)}</span>
                        </div>
                      ))}
                      {orc.desconto > 0 && (
                        <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
                          Subtotal {moeda(orc.subtotal)} • desconto -{moeda(orc.desconto)}
                        </div>
                      )}
                      {orc.telefone && <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '4px' }}>📱 {orc.telefone}</div>}
                      {orc.observacao && <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>📝 {orc.observacao}</div>}

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
                        <button type="button" style={{ ...btnBase, background: '#dcfce7', border: '1px solid #86efac', color: '#166534' }} onClick={() => enviarWhatsApp(orc)}>
                          📲 Enviar no WhatsApp
                        </button>
                        <button type="button" style={btnBase} onClick={() => imprimirOrcamentoTermico(orc, loja, larguraBobina)}>
                          🖨️ Imprimir
                        </button>
                        {orc.status === 'aberto' && (
                          <>
                            <button
                              type="button"
                              style={{ ...btnBase, background: '#0f766e', border: '1px solid #0f766e', color: '#ffffff' }}
                              onClick={() => onLevarParaCaixa(orc)}
                            >
                              🛒 Levar para o Caixa
                            </button>
                            <button
                              type="button"
                              style={{ ...btnBase, background: '#fff1f2', border: '1px solid #fecaca', color: '#be123c' }}
                              onClick={() => {
                                if (window.confirm(`Cancelar o orçamento #${formatarNumeroOrcamento(orc.numero)} de ${orc.nomeCliente}?`)) {
                                  onCancelar(orc);
                                }
                              }}
                            >
                              ✖ Cancelar
                            </button>
                          </>
                        )}
                        {orc.status !== 'aberto' && (
                          <button type="button" style={btnBase} onClick={() => onReabrir(orc)}>
                            ↩️ Reabrir
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
