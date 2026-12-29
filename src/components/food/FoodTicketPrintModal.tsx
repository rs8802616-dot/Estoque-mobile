import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BrowserQRCodeSvgWriter } from '@zxing/library';
import { Printer, X } from 'lucide-react';
import type { ComandaLocal, PedidoDelivery, Supermercado } from '../../types';
import { imprimirCupomTermico } from '../../utils/impressaoTermica';
import { gerarPayloadPix } from '../../utils/pixUtils';

export interface FoodTicketPrintModalProps {
  visivel: boolean;
  modo: 'cozinha' | 'conta';
  autoPrint?: boolean;
  loja: Supermercado | null;
  chavePix?: string;
  comanda?: ComandaLocal | null;
  pedidoDelivery?: PedidoDelivery | null;
  onFechar: () => void;
}

function fmtBRL(v: number): string {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

function fmtFormaPgto(raw?: string): string {
  const l = String(raw || '').toLowerCase();
  if (l.includes('pix')) return 'PIX';
  if (l.includes('dinheiro')) return 'DINHEIRO';
  if (l.includes('debito') || l.includes('débito')) return 'CARTÃO DE DÉBITO';
  if (l.includes('credito') || l.includes('crédito')) return 'CARTÃO DE CRÉDITO';
  if (l.includes('fiado')) return 'FIADO / CADERNETA';
  if (l.includes('pagar') || l.includes('retirada')) return 'A PAGAR NA RETIRADA';
  return raw ? raw.toUpperCase() : 'NÃO INFORMADO';
}

export const FoodTicketPrintModal: React.FC<FoodTicketPrintModalProps> = ({
  visivel,
  modo,
  autoPrint = false,
  loja,
  chavePix,
  comanda,
  pedidoDelivery,
  onFechar,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const autoPrintedRef = useRef(false);
  const [paperSize, setPaperSize] = useState<'80mm' | '58mm'>(() => {
    try {
      const saved = localStorage.getItem('food_paper_size');
      return saved === '58mm' ? '58mm' : '80mm';
    } catch {
      return '80mm';
    }
  });

  // Valores financeiros para pré-conta e QR Code PIX BR Code válido
  const itensAtivosComanda = comanda ? comanda.itens.filter((it) => !it.cancelado) : [];
  const subtotalComanda = comanda
    ? itensAtivosComanda.reduce((acc, it) => acc + Number(it.subtotal || it.preco_unitario * it.quantidade), 0)
    : 0;
  const taxaServicoComanda = comanda?.aplicarTaxaServico
    ? Number((comanda.taxaServico || subtotalComanda * 0.1).toFixed(2))
    : 0;
  const descontoComanda = comanda ? Math.max(0, Number(comanda.desconto || 0)) : 0;
  const totalComanda = comanda
    ? typeof comanda.valorTotal === 'number' && Number.isFinite(comanda.valorTotal)
      ? comanda.valorTotal
      : Math.max(0, subtotalComanda + taxaServicoComanda - descontoComanda)
    : 0;
  const pagamentosComanda = comanda && Array.isArray(comanda.pagamentos) ? comanda.pagamentos : [];
  const totalPagoComanda = pagamentosComanda.reduce((acc, p) => acc + Number(p.valor || 0), 0);
  const saldoRestanteComanda = Math.max(0, Number((totalComanda - totalPagoComanda).toFixed(2)));

  const subtotalPedido = pedidoDelivery
    ? pedidoDelivery.itens.reduce((acc, it) => acc + Number(it.subtotal || it.preco_unitario * it.quantidade), 0)
    : 0;
  const taxaPedido = pedidoDelivery ? Number(pedidoDelivery.taxaEntrega || 0) : 0;
  const totalPedido = pedidoDelivery
    ? typeof pedidoDelivery.valorTotal === 'number' && Number.isFinite(pedidoDelivery.valorTotal)
      ? pedidoDelivery.valorTotal
      : subtotalPedido + taxaPedido
    : 0;
  const descontoPedido = pedidoDelivery
    ? Math.max(0, Number((subtotalPedido + taxaPedido - totalPedido).toFixed(2)))
    : 0;
  const valorQrPix = pedidoDelivery
    ? totalPedido
    : saldoRestanteComanda > 0
    ? saldoRestanteComanda
    : totalComanda;

  const qrSvgHtml = useMemo(() => {
    if (!chavePix || modo !== 'conta') return '';
    try {
      const payloadPix = gerarPayloadPix({
        chavePix: String(chavePix).trim(),
        nomeRecebedor: loja?.marca || loja?.nome || 'LOJA',
        cidadeRecebedor: loja?.cidade || 'SAO PAULO',
        valor: valorQrPix,
        txid: pedidoDelivery
          ? `PED${pedidoDelivery.numeroPedido || ''}`
          : comanda
          ? `CMD${comanda.numeroComanda || ''}`
          : '***',
      });
      const writer = new BrowserQRCodeSvgWriter();
      const svgEl = writer.write(payloadPix || String(chavePix).trim(), 120, 120);
      return svgEl.outerHTML;
    } catch {
      return '';
    }
  }, [chavePix, modo, loja?.marca, loja?.nome, loja?.cidade, valorQrPix, pedidoDelivery, comanda]);

  useEffect(() => {
    if (!visivel) {
      autoPrintedRef.current = false;
      return;
    }
    if (autoPrint && !autoPrintedRef.current) {
      autoPrintedRef.current = true;
      const t = setTimeout(() => {
        if (containerRef.current) {
          const tit = pedidoDelivery
            ? `${modo === 'cozinha' ? 'Comanda' : 'Conta'}_Pedido_${pedidoDelivery.numeroPedido || pedidoDelivery.id}`
            : `${modo === 'cozinha' ? 'Comanda' : 'Conta'}_${comanda?.mesaOuReferencia || comanda?.numeroComanda}`;
          imprimirCupomTermico(containerRef.current, paperSize, tit);
        }
      }, 350);
      return () => clearTimeout(t);
    }
  }, [visivel, autoPrint, modo, paperSize, comanda, pedidoDelivery]);

  if (!visivel || (!comanda && !pedidoDelivery)) return null;

  const trocarBobina = (tam: '80mm' | '58mm') => {
    setPaperSize(tam);
    try {
      localStorage.setItem('food_paper_size', tam);
    } catch {}
  };

  const marcaLoja = loja?.marca || loja?.nome || 'ESTABELECIMENTO';
  const ehRetirada = Boolean(
    pedidoDelivery &&
      (pedidoDelivery.tipo_pedido === 'retirada' ||
        String(pedidoDelivery.enderecoEntrega?.logradouro || '').toLowerCase().includes('retirada'))
  );
  const ehMesaQr = Boolean(
    pedidoDelivery &&
      (pedidoDelivery.tipo_pedido === 'mesa' ||
        (pedidoDelivery.mesaNumero && String(pedidoDelivery.mesaNumero).trim()))
  );
  const ehDelivery = Boolean(pedidoDelivery && !ehRetirada && !ehMesaQr);

  const tituloImpressao = pedidoDelivery
    ? `${modo === 'cozinha' ? 'Comanda' : 'Conta'}_Pedido_${pedidoDelivery.numeroPedido || pedidoDelivery.id}`
    : `${modo === 'cozinha' ? 'Comanda' : 'Conta'}_${comanda?.mesaOuReferencia || comanda?.numeroComanda}`;

  const handleImprimir = () => {
    if (containerRef.current) {
      imprimirCupomTermico(containerRef.current, paperSize, tituloImpressao);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100140] flex items-center justify-center p-2 sm:p-4 bg-stone-950/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-stone-200 flex flex-col max-h-[92dvh]">
        {/* Cabeçalho do Modal */}
        <div className="px-4 sm:px-5 py-3.5 bg-stone-900 text-white border-b border-stone-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Printer className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm tracking-tight m-0 truncate">
                {modo === 'cozinha' ? 'Comanda de Produção (Cozinha)' : 'Conferência de Conta'}
              </h3>
              <p className="text-[10px] text-stone-400 m-0">
                Impressão térmica isolada ({paperSize})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Seletor 80mm / 58mm */}
        <div className="px-4 py-2.5 bg-stone-100 border-b border-stone-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-bold text-stone-600">Largura da bobina:</span>
          <div className="flex bg-white p-0.5 rounded-lg border border-stone-300 text-xs font-bold">
            <button
              type="button"
              onClick={() => trocarBobina('80mm')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                paperSize === '80mm' ? 'bg-stone-900 text-white' : 'text-stone-600'
              }`}
            >
              80mm
            </button>
            <button
              type="button"
              onClick={() => trocarBobina('58mm')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                paperSize === '58mm' ? 'bg-stone-900 text-white' : 'text-stone-600'
              }`}
            >
              58mm
            </button>
          </div>
        </div>

        {/* Prévia Térmica */}
        <div className="flex-1 overflow-auto p-2.5 sm:p-4 bg-stone-200/70">
          <div
            ref={containerRef}
            className="mx-auto shrink-0"
            style={{
              width: paperSize === '58mm' ? '220px' : '305px',
              background: '#ffffff',
              color: '#000000',
              fontFamily: "'JetBrains Mono', 'Courier New', Courier, monospace",
              padding: '12px',
              border: '1px solid #d6d3d1',
              borderRadius: '6px',
              fontSize: paperSize === '58mm' ? '10px' : '11.5px',
              lineHeight: 1.35,
              overflowWrap: 'anywhere',
            }}
          >
            {/* Topo */}
            <div style={{ textAlign: 'center', borderBottom: '2px dashed #000', paddingBottom: '8px', marginBottom: '8px' }}>
              <div style={{ fontSize: '14px', fontWeight: 900, textTransform: 'uppercase' }}>{marcaLoja}</div>
              {loja?.nome && loja.nome !== marcaLoja && (
                <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>{loja.nome}</div>
              )}
              {loja?.cnpj && (
                <div style={{ fontSize: '9.5px' }}>CNPJ: {loja.cnpj}</div>
              )}
              <div style={{ fontWeight: 800, fontSize: '11px', marginTop: '6px' }}>
                {modo === 'cozinha' ? '*** COMANDA DE PRODUÇÃO ***' : '*** CONFERÊNCIA DE CONTA ***'}
              </div>

              {pedidoDelivery ? (
                <>
                  <div
                    style={{
                      display: 'inline-block',
                      border: '2px solid #000',
                      padding: '3px 10px',
                      margin: '6px 0',
                      fontWeight: 900,
                      fontSize: '14px',
                    }}
                  >
                    PEDIDO #{String(pedidoDelivery.numeroPedido || pedidoDelivery.id.slice(-4)).padStart(4, '0')}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      border: '1.5px solid #000',
                      padding: '6px',
                      textAlign: 'left',
                      fontSize: '10.5px',
                    }}
                  >
                    <div style={{ fontWeight: 900, textAlign: 'center', borderBottom: '1px solid #000', paddingBottom: '3px', marginBottom: '4px' }}>
                      {ehMesaQr
                        ? `CONSUMO NO LOCAL — MESA ${String(
                            pedidoDelivery.mesaNumero || pedidoDelivery.enderecoEntrega?.numero || ''
                          ).padStart(2, '0')}`
                        : ehRetirada
                        ? 'RETIRADA NO BALCÃO'
                        : 'ENTREGA DELIVERY'}
                    </div>
                    <div><strong>CLIENTE:</strong> {pedidoDelivery.cliente?.nome || 'Cliente'}</div>
                    {pedidoDelivery.cliente?.telefone && (
                      <div><strong>TEL:</strong> {pedidoDelivery.cliente.telefone}</div>
                    )}
                    {ehDelivery && pedidoDelivery.enderecoEntrega?.logradouro && (
                      <div style={{ marginTop: '2px' }}>
                        <strong>END:</strong> {pedidoDelivery.enderecoEntrega.logradouro}, {pedidoDelivery.enderecoEntrega.numero}
                        {pedidoDelivery.enderecoEntrega.complemento ? ` (${pedidoDelivery.enderecoEntrega.complemento})` : ''}
                        {pedidoDelivery.enderecoEntrega.bairro ? ` - ${pedidoDelivery.enderecoEntrega.bairro}` : ''}
                      </div>
                    )}
                    <div><strong>DATA/HORA:</strong> {pedidoDelivery.data} {pedidoDelivery.hora}</div>
                  </div>
                </>
              ) : comanda ? (
                <>
                  <div
                    style={{
                      display: 'inline-block',
                      border: '2px solid #000',
                      padding: '3px 10px',
                      margin: '6px 0',
                      fontWeight: 900,
                      fontSize: '13px',
                    }}
                  >
                    {comanda.mesaOuReferencia || 'SALÃO'} | #{String(comanda.numeroComanda).padStart(4, '0')}
                  </div>
                  <div style={{ textAlign: 'left', fontSize: '10.5px', marginTop: '4px' }}>
                    <div><strong>CLIENTE:</strong> {comanda.nomeCliente}</div>
                    {(comanda.garcomNome || comanda.operadorAbertura) && (
                      <div><strong>ATENDENTE:</strong> {comanda.garcomNome || comanda.operadorAbertura}</div>
                    )}
                    {comanda.telefone && <div><strong>TEL:</strong> {comanda.telefone}</div>}
                    <div>
                      <strong>ABERTA:</strong>{' '}
                      {new Date(comanda.abertaEm).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Itens */}
            <div style={{ borderBottom: '2px dashed #000', paddingBottom: '8px', marginBottom: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, borderBottom: '1px solid #000', paddingBottom: '3px', marginBottom: '5px', fontSize: '10.5px' }}>
                <span>QTD ITEM</span>
                {modo === 'conta' && <span>SUBTOTAL</span>}
              </div>

              {pedidoDelivery
                ? pedidoDelivery.itens.map((it, idx) => (
                    <div key={idx} style={{ marginBottom: '5px', paddingBottom: '4px', borderBottom: '1px dotted #ccc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', fontWeight: 800 }}>
                        <span>[{it.quantidade}x] {it.nome.toUpperCase()}</span>
                        {modo === 'conta' && (
                          <span style={{ whiteSpace: 'nowrap' }}>
                            {fmtBRL(it.subtotal || it.preco_unitario * it.quantidade)}
                          </span>
                        )}
                      </div>
                      {((it as any).detalheCustomizacao || (it as any).variacaoDetalhe) && (
                        <div style={{ fontSize: '10px', paddingLeft: '10px' }}>
                          • {(it as any).detalheCustomizacao || (it as any).variacaoDetalhe}
                        </div>
                      )}
                      {(it as any).observacaoItem && (
                        <div style={{ fontSize: '10px', paddingLeft: '10px', fontWeight: 700 }}>
                          Obs: {(it as any).observacaoItem}
                        </div>
                      )}
                    </div>
                  ))
                : itensAtivosComanda.map((it) => (
                    <div key={it.id} style={{ marginBottom: '5px', paddingBottom: '4px', borderBottom: '1px dotted #ccc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', fontWeight: 800 }}>
                        <span>[{it.quantidade}x] {it.nome.toUpperCase()}</span>
                        {modo === 'conta' && (
                          <span style={{ whiteSpace: 'nowrap' }}>{fmtBRL(it.subtotal)}</span>
                        )}
                      </div>
                      {it.detalheCustomizacao && (
                        <div style={{ fontSize: '10px', paddingLeft: '10px' }}>
                          • {it.detalheCustomizacao}
                        </div>
                      )}
                    </div>
                  ))}

              {pedidoDelivery?.observacao && (
                <div style={{ marginTop: '6px', border: '1.5px solid #000', padding: '4px 6px', fontWeight: 800, fontSize: '10.5px' }}>
                  OBS PEDIDO: {pedidoDelivery.observacao.toUpperCase()}
                </div>
              )}
              {comanda?.observacaoCozinha && (
                <div style={{ marginTop: '6px', border: '1.5px solid #000', padding: '4px 6px', fontWeight: 800, fontSize: '10.5px' }}>
                  OBS COZINHA: {comanda.observacaoCozinha.toUpperCase()}
                </div>
              )}
            </div>

            {/* Totais (somente no modo conta) */}
            {modo === 'conta' && (
            <div style={{ fontSize: '11px', marginBottom: '8px' }}>
              {pedidoDelivery ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal:</span>
                    <span>{fmtBRL(subtotalPedido)}</span>
                  </div>
                  {taxaPedido > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Taxa de Entrega:</span>
                      <span>+ {fmtBRL(taxaPedido)}</span>
                    </div>
                  )}
                  {descontoPedido > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>Desconto:</span>
                      <span>- {fmtBRL(descontoPedido)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '13px', borderTop: '2px solid #000', marginTop: '4px', paddingTop: '4px' }}>
                    <span>TOTAL:</span>
                    <span>{fmtBRL(totalPedido)}</span>
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '10.5px' }}>
                    <strong>PAGAMENTO:</strong> {fmtFormaPgto(pedidoDelivery.formaPagamento)}
                    {pedidoDelivery.pagamentoConfirmado ? ' (PAGO)' : ''}
                    {pedidoDelivery.trocoPara ? ` | Troco p/ ${fmtBRL(pedidoDelivery.trocoPara)}` : ''}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal:</span>
                    <span>{fmtBRL(subtotalComanda)}</span>
                  </div>
                  {taxaServicoComanda > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Taxa de Serviço (10%):</span>
                      <span>+ {fmtBRL(taxaServicoComanda)}</span>
                    </div>
                  )}
                  {descontoComanda > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>Desconto:</span>
                      <span>- {fmtBRL(descontoComanda)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '13px', borderTop: '2px solid #000', marginTop: '4px', paddingTop: '4px' }}>
                    <span>TOTAL:</span>
                    <span>{fmtBRL(totalComanda)}</span>
                  </div>
                  <div style={{ borderTop: '1px dashed #000', marginTop: '6px', paddingTop: '6px', fontSize: '10.5px' }}>
                    <div style={{ fontWeight: 800, marginBottom: '2px' }}>Pagamentos Registrados:</div>
                    {pagamentosComanda.length === 0 ? (
                      <div style={{ fontStyle: 'italic' }}>Aguardando recebimento no caixa</div>
                    ) : (
                      pagamentosComanda.map((pg, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>
                            • {fmtFormaPgto(pg.formaPagamento)}
                            {pg.pagador ? ` (${pg.pagador})` : ''}
                          </span>
                          <span>{fmtBRL(pg.valor)}</span>
                        </div>
                      ))
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, marginTop: '4px', borderTop: '1px solid #000', paddingTop: '3px' }}>
                      <span>{saldoRestanteComanda > 0 ? 'SALDO A PAGAR:' : 'STATUS:'}</span>
                      <span>{saldoRestanteComanda > 0 ? fmtBRL(saldoRestanteComanda) : 'CONTA QUITADA'}</span>
                    </div>
                    {saldoRestanteComanda > 0 && chavePix && (
                      <div style={{ textAlign: 'center', marginTop: '8px', padding: '6px', border: '1px solid #000', fontSize: '10px' }}>
                        <div style={{ fontWeight: 900, marginBottom: '4px' }}>PAGUE COM PIX NA MESA</div>
                        {qrSvgHtml && (
                          <div
                            style={{ display: 'flex', justifyContent: 'center', marginBottom: '4px' }}
                            dangerouslySetInnerHTML={{ __html: qrSvgHtml }}
                          />
                        )}
                        <div>Chave: {chavePix}</div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            )}

            <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: '6px', fontSize: '9.5px' }}>
              <div>Obrigado pela preferência!</div>
              <div>*** NÃO É DOCUMENTO FISCAL ***</div>
            </div>
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3.5 bg-white border-t border-stone-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onFechar}
            className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={handleImprimir}
            className="flex-1 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Imprimir Agora</span>
          </button>
        </div>
      </div>
    </div>
  );
};
