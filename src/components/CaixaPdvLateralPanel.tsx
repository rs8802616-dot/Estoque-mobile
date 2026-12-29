import React, { useState, useMemo, useRef, useEffect } from 'react';
import { mascaraCpfCnpj } from '../lib/mascaras';
import { sanitizarEntradaDecimal } from '../lib/entradaNotaFiscalUtils';
import {
  TipoDescontoVenda,
  LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL,
  MIN_PESSOAS_DIVISAO,
  MAX_PESSOAS_DIVISAO,
  parseValorDescontoEntrada,
  validarDescontoVenda,
  calcularDivisaoConta,
  sanitizarQuantidadePessoasInput,
  permiteDivisaoContaPorFormaPagamento,
} from '../lib/descontoVendaUtils';
import { gerarPayloadPix } from '../utils/pixUtils';
import {
  ConfigDisplayPix,
  consultarCobrancaPixMercadoPagoServidor,
  criarCobrancaPixMercadoPagoServidor,
  limparDisplayPix,
  publicarPagoNoDisplay,
  publicarPixNoDisplay,
} from '../lib/displayPixClient';
import { ConfigMaquininha } from '../lib/maquininhaClient';
import { CobrancaMaquininhaBox } from './CobrancaMaquininhaBox';
import { ConfigPixOnline, isPixOnlinePronto } from '../lib/pixOnlineClient';
import { CobrancaPixOnlineBox } from './CobrancaPixOnlineBox';
import { tocarSomSucessoVenda } from '../lib/soundUtils';
import { ItemCarrinho, ClienteDevedor } from '../types';

type FormaPagamentoPdv = 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'pix' | 'fiado';

interface CaixaPdvLateralPanelProps {
  carrinho: ItemCarrinho[];
  onAlterarQuantidade: (itemId: string, novaQtd: number) => void;
  onRemoverItem: (itemId: string) => void;
  onAdicionarItemAvulso?: (descricao: string, precoUnitario: number, quantidade?: number) => void;
  onLimparCarrinho: () => void;
  onFinalizarVenda: (
    formaPagamento: FormaPagamentoPdv,
    clienteFiadoId?: string,
    opcoesFiscais?: {
      emitirNfce?: boolean;
      cpfNaNota?: string;
      valorRecebido?: number;
      troco?: number;
      desconto?: number;
    }
  ) => Promise<boolean | void> | boolean | void;
  clientesDevedores: ClienteDevedor[];
  onAbrirCadastroCliente: () => void;
  sessaoCaixaAberta: boolean;
  onAbrirCaixaModal: () => void;
  obterFotoProduto?: (codigo: string) => string | undefined;
  onAbrirLeitorCameraContinuo?: () => void;
  ultimoItemBipadoToast?: string | null;
  nfceHabilitada?: boolean;
  nfceAutoPadrao?: boolean;
  nfceAmbiente?: 'homologacao' | 'producao';
  onEnviarParaComanda?: () => void;
  rotuloBotaoComanda?: string;
  tituloBotaoComanda?: string;
  chavePix?: string;
  nomeLoja?: string;
  cidadeLoja?: string;
  podeDarDesconto?: boolean;
  lojaId?: string;
  displayPixConfig?: ConfigDisplayPix | null;
  displayUsbConectado?: boolean;
  pausarDisplayPix?: boolean;
  onAbrirConfigDisplayPix?: () => void;
  configMaquininha?: ConfigMaquininha | null;
  onAbrirConfigMaquininha?: () => void;
  configPixOnline?: ConfigPixOnline | null;
  onAbrirConfigPixOnline?: () => void;
}

const FORMAS_PAGAMENTO: { id: FormaPagamentoPdv; label: string; icon: string }[] = [
  { id: 'pix', label: 'PIX', icon: '📱' },
  { id: 'dinheiro', label: 'Dinheiro', icon: '💵' },
  { id: 'cartao_credito', label: 'Crédito', icon: '💳' },
  { id: 'cartao_debito', label: 'Débito', icon: '🏧' },
  { id: 'fiado', label: 'Fiado', icon: '📒' },
];

export const CaixaPdvLateralPanel: React.FC<CaixaPdvLateralPanelProps> = ({
  carrinho,
  onAlterarQuantidade,
  onRemoverItem,
  onAdicionarItemAvulso,
  onLimparCarrinho,
  onFinalizarVenda,
  clientesDevedores,
  onAbrirCadastroCliente,
  sessaoCaixaAberta,
  onAbrirCaixaModal,
  obterFotoProduto,
  ultimoItemBipadoToast,
  nfceHabilitada = false,
  nfceAutoPadrao = false,
  nfceAmbiente = 'homologacao',
  onEnviarParaComanda,
  rotuloBotaoComanda,
  tituloBotaoComanda,
  chavePix,
  nomeLoja,
  cidadeLoja,
  podeDarDesconto = true,
  lojaId,
  displayPixConfig,
  displayUsbConectado = false,
  pausarDisplayPix = false,
  onAbrirConfigDisplayPix,
  configMaquininha,
  onAbrirConfigMaquininha,
  configPixOnline,
  onAbrirConfigPixOnline,
}) => {
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamentoPdv>('pix');
  const [clienteFiadoId, setClienteFiadoId] = useState<string>('');
  const [buscaClienteFiado, setBuscaClienteFiado] = useState<string>('');
  const [listaFiadoAberta, setListaFiadoAberta] = useState<boolean>(false);
  const [valorRecebidoDinheiro, setValorRecebidoDinheiro] = useState<string>('');
  const [descontoAberto, setDescontoAberto] = useState<boolean>(false);
  const [tipoDesconto, setTipoDesconto] = useState<TipoDescontoVenda>('valor');
  const [descontoInput, setDescontoInput] = useState<string>('');
  const descontoInputRef = useRef<HTMLInputElement | null>(null);
  const [avulsoAberto, setAvulsoAberto] = useState<boolean>(false);
  const [avulsoDescricao, setAvulsoDescricao] = useState<string>('');
  const [avulsoValor, setAvulsoValor] = useState<string>('');
  const [avulsoQtd, setAvulsoQtd] = useState<string>('1');
  const [emitirNfce, setEmitirNfce] = useState<boolean>(nfceAutoPadrao);
  const [cpfNaNota, setCpfNaNota] = useState<string>('');
  const [divisaoAberta, setDivisaoAberta] = useState<boolean>(false);
  const [pessoasDivisaoInput, setPessoasDivisaoInput] = useState<string>('2');
  const permiteDividirConta = permiteDivisaoContaPorFormaPagamento(formaPagamento);

  React.useEffect(() => {
    setEmitirNfce(nfceAutoPadrao);
  }, [nfceAutoPadrao]);

  React.useEffect(() => {
    if (!permiteDividirConta) {
      setDivisaoAberta(false);
      setPessoasDivisaoInput('2');
    }
  }, [permiteDividirConta]);

  React.useEffect(() => {
    if (carrinho.length === 0) {
      setDescontoInput('');
      setDescontoAberto(false);
      setDivisaoAberta(false);
      setPessoasDivisaoInput('2');
    }
  }, [carrinho.length]);

  const clienteFiadoSelecionado = useMemo(
    () => clientesDevedores.find((c) => c.id === clienteFiadoId) || null,
    [clientesDevedores, clienteFiadoId]
  );

  const clientesFiadoFiltrados = useMemo(() => {
    const termo = buscaClienteFiado.trim().toLowerCase();
    const base = !termo
      ? [...clientesDevedores]
      : clientesDevedores.filter((c) => {
          const nome = (c.nome || '').toLowerCase();
          const tel = (c.telefone || '').toLowerCase();
          return nome.includes(termo) || tel.includes(termo);
        });
    return base.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
  }, [clientesDevedores, buscaClienteFiado]);

  const subtotalVenda = useMemo(
    () =>
      Number(
        carrinho
          .reduce((acc, item) => acc + (item.subtotal || item.preco_unitario * item.quantidade), 0)
          .toFixed(2)
      ),
    [carrinho]
  );

  const [cobrancaMp, setCobrancaMp] = useState<{
    id: string;
    valor: number;
    payloadPix: string;
    pago: boolean;
  } | null>(null);
  const [gerandoMp, setGerandoMp] = useState(false);
  const [erroMp, setErroMp] = useState<string | null>(null);
  const cobrancaAutoFinalizadaRef = useRef<string>('');
  const handleFinalizarRef = useRef<() => Promise<void>>(async () => {});
  const finalizandoRef = useRef<boolean>(false);
  const [finalizando, setFinalizando] = useState<boolean>(false);

  const valorEntradaDesconto =
    podeDarDesconto && descontoAberto ? parseValorDescontoEntrada(descontoInput) : 0;

  const validacaoDesconto = useMemo(
    () => validarDescontoVenda(subtotalVenda, tipoDesconto, valorEntradaDesconto),
    [subtotalVenda, tipoDesconto, valorEntradaDesconto]
  );

  const descontoAplicado =
    podeDarDesconto && descontoAberto && validacaoDesconto.valido
      ? validacaoDesconto.calculo.descontoAplicado
      : 0;
  const totalVenda =
    podeDarDesconto && descontoAberto && validacaoDesconto.valido
      ? validacaoDesconto.calculo.valorFinal
      : subtotalVenda;

  const totalUnidades = useMemo(
    () => carrinho.reduce((acc, item) => acc + item.quantidade, 0),
    [carrinho]
  );

  const pessoasDivisaoNum = Math.max(
    MIN_PESSOAS_DIVISAO,
    Math.min(MAX_PESSOAS_DIVISAO, parseInt(pessoasDivisaoInput, 10) || MIN_PESSOAS_DIVISAO)
  );
  const divisaoConta = useMemo(
    () => calcularDivisaoConta(totalVenda, pessoasDivisaoNum),
    [totalVenda, pessoasDivisaoNum]
  );

  const valorRecebidoNum = parseFloat(valorRecebidoDinheiro.replace(',', '.'));
  const trocoCalculado =
    formaPagamento === 'dinheiro' && !isNaN(valorRecebidoNum) && valorRecebidoNum > totalVenda
      ? valorRecebidoNum - totalVenda
      : 0;

  const podeFinalizar =
    sessaoCaixaAberta &&
    carrinho.length > 0 &&
    validacaoDesconto.valido &&
    (formaPagamento !== 'fiado' || Boolean(clienteFiadoId));

  const handleFinalizar = async () => {
    if (finalizandoRef.current) return;
    if (!sessaoCaixaAberta) {
      onAbrirCaixaModal();
      return;
    }
    if (!validacaoDesconto.valido) {
      alert(`⚠️ ${validacaoDesconto.erro || 'Desconto inválido.'}`);
      return;
    }
    if (!podeFinalizar) return;
    if (formaPagamento === 'dinheiro' && valorRecebidoDinheiro.trim() !== '') {
      if (isNaN(valorRecebidoNum) || valorRecebidoNum < totalVenda - 0.009) {
        alert(`⚠️ Valor recebido em dinheiro (R$ ${(isNaN(valorRecebidoNum) ? 0 : valorRecebidoNum).toFixed(2).replace('.', ',')}) é menor que o total da venda (R$ ${totalVenda.toFixed(2).replace('.', ',')}).`);
        return;
      }
    }
    if (validacaoDesconto.exigeConfirmacao && validacaoDesconto.mensagemConfirmacao) {
      if (!window.confirm(validacaoDesconto.mensagemConfirmacao)) {
        return;
      }
    }
    const valorRecebidoFinal =
      formaPagamento === 'dinheiro' && !isNaN(valorRecebidoNum) && valorRecebidoNum > 0
        ? Number(valorRecebidoNum.toFixed(2))
        : undefined;
    const trocoFinal =
      formaPagamento === 'dinheiro' && trocoCalculado > 0
        ? Number(trocoCalculado.toFixed(2))
        : 0;
    finalizandoRef.current = true;
    setFinalizando(true);
    try {
      const resultado = await onFinalizarVenda(
        formaPagamento,
        formaPagamento === 'fiado' ? clienteFiadoId : undefined,
        {
          ...(nfceHabilitada ? { emitirNfce, cpfNaNota: cpfNaNota.trim() || undefined } : {}),
          ...(valorRecebidoFinal !== undefined ? { valorRecebido: valorRecebidoFinal, troco: trocoFinal } : {}),
          ...(descontoAplicado > 0 ? { desconto: descontoAplicado } : {}),
        }
      );
      if (resultado !== false) {
        if (formaPagamento === 'fiado') {
          setFormaPagamento('pix');
          setClienteFiadoId('');
          setBuscaClienteFiado('');
        }
        setValorRecebidoDinheiro('');
        setDescontoInput('');
        setDescontoAberto(false);
        setDivisaoAberta(false);
        setPessoasDivisaoInput('2');
        setCpfNaNota('');
        setCobrancaMp(null);
        setErroMp(null);
      }
    } finally {
      finalizandoRef.current = false;
      setFinalizando(false);
    }
  };
  handleFinalizarRef.current = handleFinalizar;

  const displayHabilitado = Boolean(displayPixConfig?.ativo || displayUsbConectado);
  const usarNuvemDisplay = Boolean(displayPixConfig?.ativo && lojaId);
  const nomeDisplay = String(displayPixConfig?.nomeExibicao || nomeLoja || 'Loja').trim();
  const modoMercadoPagoAtivo = Boolean(
    displayPixConfig?.ativo &&
      displayPixConfig?.modoConfirmacao === 'mercadopago' &&
      displayPixConfig?.mercadopagoConfigurado &&
      lojaId
  );
  const pixOnlineConfigurado = Boolean(configPixOnline?.ativo && lojaId);
  const pixOnlinePronto = Boolean(isPixOnlinePronto(configPixOnline) && lojaId);

  // Limpa cobrança do Mercado Pago se valor/carrinho/pagamento mudar
  useEffect(() => {
    if (!cobrancaMp) return;
    if (
      formaPagamento !== 'pix' ||
      carrinho.length === 0 ||
      Math.abs(cobrancaMp.valor - totalVenda) > 0.009
    ) {
      setCobrancaMp(null);
      setErroMp(null);
    }
  }, [cobrancaMp, formaPagamento, carrinho.length, totalVenda]);

  // Envia ou limpa QR Code PIX automaticamente no Display CYD conforme forma de pagamento/carrinho
  useEffect(() => {
    if (!displayHabilitado || pausarDisplayPix) return;
    const storeScope = lojaId || 'loja_matriz_01';

    if (formaPagamento === 'pix' && carrinho.length > 0 && totalVenda > 0) {
      if (modoMercadoPagoAtivo || pixOnlinePronto) return;
      const chaveLimpa = String(chavePix || '').trim();
      if (!chaveLimpa) return;

      const timer = window.setTimeout(() => {
        const payload = gerarPayloadPix({
          chavePix: chaveLimpa,
          nomeRecebedor: nomeDisplay,
          cidadeRecebedor: cidadeLoja || 'SAO PAULO',
          valor: totalVenda,
          txid: 'PDVCAIXA',
        });
        if (payload) {
          void publicarPixNoDisplay({
            lojaId: storeScope,
            valor: totalVenda,
            payloadPix: payload,
            nomeLoja: nomeDisplay,
            txid: 'PDVCAIXA',
            usarNuvem: usarNuvemDisplay,
          });
        }
      }, 400);
      return () => window.clearTimeout(timer);
    }

    const timerLimpar = window.setTimeout(() => {
      void limparDisplayPix({
        lojaId: storeScope,
        nomeLoja: nomeDisplay,
        usarNuvem: usarNuvemDisplay,
      });
    }, 300);
    return () => window.clearTimeout(timerLimpar);
  }, [
    displayHabilitado,
    pausarDisplayPix,
    modoMercadoPagoAtivo,
    pixOnlinePronto,
    formaPagamento,
    carrinho.length,
    totalVenda,
    chavePix,
    nomeDisplay,
    cidadeLoja,
    lojaId,
    usarNuvemDisplay,
  ]);

  const verificarCobrancaMpAgora = async (alvo: { id: string; valor: number }) => {
    if (!lojaId) return;
    const res = await consultarCobrancaPixMercadoPagoServidor(lojaId, alvo.id);
    if (!res.sucesso || !res.pago) return;
    setCobrancaMp((prev) => (prev && prev.id === alvo.id ? { ...prev, pago: true } : prev));
    tocarSomSucessoVenda();
    void publicarPagoNoDisplay({
      lojaId,
      valor: alvo.valor,
      nomeLoja: nomeDisplay,
      usarNuvem: usarNuvemDisplay,
    });
    if (
      displayPixConfig?.finalizarAutoMercadoPago !== false &&
      cobrancaAutoFinalizadaRef.current !== alvo.id
    ) {
      cobrancaAutoFinalizadaRef.current = alvo.id;
      window.setTimeout(() => {
        void handleFinalizarRef.current();
      }, 120);
    }
  };
  const verificarCobrancaMpAgoraRef = useRef(verificarCobrancaMpAgora);
  verificarCobrancaMpAgoraRef.current = verificarCobrancaMpAgora;

  // Polling de aprovação automática Mercado Pago quando houver cobrança ativa
  useEffect(() => {
    if (!cobrancaMp || cobrancaMp.pago || !lojaId) return;
    const alvo = { id: cobrancaMp.id, valor: cobrancaMp.valor };
    const interval = window.setInterval(() => {
      void verificarCobrancaMpAgoraRef.current(alvo);
    }, 2500);
    return () => {
      window.clearInterval(interval);
    };
  }, [cobrancaMp, lojaId]);

  const handleGerarPixMercadoPago = async () => {
    if (!lojaId || totalVenda <= 0 || gerandoMp) return;
    setGerandoMp(true);
    setErroMp(null);
    try {
      const res = await criarCobrancaPixMercadoPagoServidor(lojaId, {
        valor: totalVenda,
        nomeLoja: nomeDisplay,
      });
      if (!res.sucesso || !res.payloadPix || !res.cobrancaId) {
        setErroMp(res.erro || 'Não foi possível gerar o PIX no Mercado Pago.');
        return;
      }
      setCobrancaMp({
        id: res.cobrancaId,
        valor: totalVenda,
        payloadPix: res.payloadPix,
        pago: false,
      });
      // Também envia imediatamente via USB caso conectado no PC
      void publicarPixNoDisplay({
        lojaId,
        valor: totalVenda,
        payloadPix: res.payloadPix,
        nomeLoja: nomeDisplay,
        txid: res.cobrancaId.slice(0, 25),
        usarNuvem: false,
        forcar: true,
      });
    } finally {
      setGerandoMp(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #cbd5e1',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
        overflow: 'hidden',
      }}
    >
      {/* CABEÇALHO DO CAIXA PDV */}
      <div
        style={{
          padding: '10px 12px',
          borderBottom: '1px solid #e2e8f0',
          background: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={onAbrirCaixaModal}
          title={sessaoCaixaAberta ? 'Caixa Aberto — clique para gerenciar' : 'Caixa Fechado — clique para abrir'}
          aria-label={sessaoCaixaAberta ? 'Caixa Aberto' : 'Caixa Fechado'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 9px',
            borderRadius: '999px',
            border: `1px solid ${sessaoCaixaAberta ? '#86efac' : '#fca5a5'}`,
            background: sessaoCaixaAberta ? '#dcfce7' : '#fee2e2',
            color: sessaoCaixaAberta ? '#166534' : '#991b1b',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <span>{sessaoCaixaAberta ? '🟢 Aberto' : '🔴 Fechado'}</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {onAdicionarItemAvulso && (
            <button
              type="button"
              onClick={() => setAvulsoAberto((prev) => !prev)}
              title="Vender produto sem cadastro (descrição e valor na hora)"
              style={{
                padding: '5px 8px',
                borderRadius: '8px',
                border: `1px solid ${avulsoAberto ? '#4f46e5' : '#c7d2fe'}`,
                background: avulsoAberto ? '#4f46e5' : '#eef2ff',
                color: avulsoAberto ? '#ffffff' : '#3730a3',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              📝 Avulso
            </button>
          )}
          {podeDarDesconto && (
            <button
              type="button"
              onClick={() => {
                if (descontoAberto) {
                  setDescontoAberto(false);
                  setDescontoInput('');
                } else {
                  setDescontoAberto(true);
                  setTimeout(() => descontoInputRef.current?.focus(), 0);
                }
              }}
              title={descontoAberto ? 'Ocultar e limpar desconto' : 'Aplicar desconto nesta venda'}
              style={{
                padding: '5px 8px',
                borderRadius: '8px',
                border: `1px solid ${descontoAberto ? '#16a34a' : '#cbd5e1'}`,
                background: descontoAberto ? '#ecfdf5' : '#ffffff',
                color: descontoAberto ? '#15803d' : '#0f172a',
                fontSize: '12px',
                fontWeight: descontoAberto ? 700 : 600,
                cursor: 'pointer',
              }}
            >
              🏷️ Desconto
            </button>
          )}
          {carrinho.length > 0 && onEnviarParaComanda && (
            <button
              type="button"
              onClick={onEnviarParaComanda}
              title={tituloBotaoComanda || 'Salvar itens do carrinho em uma comanda de cliente'}
              style={{
                padding: '5px 8px',
                borderRadius: '8px',
                border: '1px solid #fdba74',
                background: '#fff7ed',
                color: '#c2410c',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {rotuloBotaoComanda || '🍽️ Comanda'}
            </button>
          )}
          {carrinho.length > 0 && (
            <button
              type="button"
              onClick={onLimparCarrinho}
              title="Limpar todos os itens do carrinho"
              aria-label="Limpar todos os itens do carrinho"
              style={{
                padding: '5px 8px',
                borderRadius: '8px',
                border: '1px solid #fecaca',
                background: '#fff1f2',
                color: '#be123c',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🗑️
            </button>
          )}
        </div>
      </div>

      {/* TOAST DE ÚLTIMO ITEM BIPADO */}
      {ultimoItemBipadoToast && (
        <div
          style={{
            padding: '6px 12px',
            background: '#ecfdf5',
            borderBottom: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: '12px',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          ✅ {ultimoItemBipadoToast}
        </div>
      )}

      {/* FORMULÁRIO INLINE PARA VENDA DE ITEM SEM CADASTRO (AVULSO) */}
      {onAdicionarItemAvulso && avulsoAberto && (
        <div
          style={{
            padding: '8px 10px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            flexShrink: 0,
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const desc = avulsoDescricao.trim();
              const val = parseFloat(avulsoValor.replace(',', '.')) || 0;
              const qtd = Math.max(0.01, parseFloat(avulsoQtd.replace(',', '.')) || 1);
              if (!desc || val <= 0) return;
              onAdicionarItemAvulso(desc, val, qtd);
              setAvulsoDescricao('');
              setAvulsoValor('');
              setAvulsoQtd('1');
              setAvulsoAberto(false);
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#3730a3' }}>
                📝 Item Sem Cadastro
              </span>
              <button
                type="button"
                onClick={() => setAvulsoAberto(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              value={avulsoDescricao}
              onChange={(e) => setAvulsoDescricao(e.target.value)}
              placeholder="Descrição do produto (ex: Gelo, Dose...)"
              autoFocus
              style={{
                width: '100%',
                padding: '6px 8px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                fontSize: '12px',
                background: '#ffffff',
              }}
            />
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="text"
                inputMode="decimal"
                value={avulsoValor}
                onChange={(e) => setAvulsoValor(sanitizarEntradaDecimal(e.target.value))}
                placeholder="Valor R$"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '6px 8px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  fontWeight: 700,
                  background: '#ffffff',
                }}
              />
              <input
                type="text"
                inputMode="decimal"
                value={avulsoQtd}
                onChange={(e) => setAvulsoQtd(sanitizarEntradaDecimal(e.target.value))}
                placeholder="Qtd"
                style={{
                  width: '54px',
                  padding: '6px 6px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  fontWeight: 700,
                  textAlign: 'center',
                  background: '#ffffff',
                }}
              />
              <button
                type="submit"
                style={{
                  padding: '6px 12px',
                  borderRadius: '7px',
                  border: 'none',
                  background: '#4f46e5',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                + Incluir
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LISTA DE ITENS DA VENDA */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          backgroundColor: '#f8fafc',
        }}
      >
        {carrinho.length === 0 ? (
          <div
            style={{
              margin: 'auto',
              textAlign: 'center',
              padding: '28px 16px',
              color: '#64748b',
            }}
          >
            <div style={{ fontSize: '36px', marginBottom: '8px' }}>🛒</div>
            <div style={{ fontWeight: 700, fontSize: '14px', color: '#334155', marginBottom: '4px' }}>
              Caixa Livre
            </div>
            <div style={{ fontSize: '12px', lineHeight: 1.45 }}>
              Clique em <strong>+ Carrinho</strong> nos produtos ao lado ou bipe o código de barras para iniciar a venda.
            </div>
          </div>
        ) : (
          carrinho.map((item) => {
            const foto = obterFotoProduto?.(item.codigo) || item.foto;
            const subtotal = item.subtotal || item.preco_unitario * item.quantidade;
            return (
              <div
                key={item.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                {foto ? (
                  <img
                    src={foto}
                    alt={item.nome}
                    style={{
                      width: '38px',
                      height: '38px',
                      objectFit: 'contain',
                      borderRadius: '6px',
                      background: '#f8fafc',
                      border: '1px solid #f1f5f9',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '6px',
                      background: '#f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '16px',
                      flexShrink: 0,
                    }}
                  >
                    📦
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '12.5px',
                      fontWeight: 700,
                      color: '#0f172a',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={item.nome}
                  >
                    {item.nome}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    R$ {Number(item.preco_unitario || 0).toFixed(2).replace('.', ',')} un
                  </div>
                </div>

                {/* CONTROLES DE QUANTIDADE */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => onAlterarQuantidade(item.id, Number((item.quantidade - 1).toFixed(3)))}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontWeight: 700,
                      fontSize: '14px',
                      cursor: 'pointer',
                      lineHeight: 1,
                    }}
                    title="Diminuir quantidade"
                  >
                    −
                  </button>
                  <span
                    style={{
                      minWidth: '24px',
                      textAlign: 'center',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      color: '#0f172a',
                    }}
                  >
                    {Number.isInteger(Number(item.quantidade || 0)) ? Number(item.quantidade || 0) : Number(item.quantidade || 0).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAlterarQuantidade(item.id, Number((item.quantidade + 1).toFixed(3)))}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontWeight: 700,
                      fontSize: '14px',
                      cursor: 'pointer',
                      lineHeight: 1,
                    }}
                    title="Aumentar quantidade"
                  >
                    +
                  </button>
                </div>

                {/* SUBTOTAL + REMOVER */}
                <div style={{ textAlign: 'right', minWidth: '64px', flexShrink: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                    R$ {subtotal.toFixed(2).replace('.', ',')}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoverItem(item.id)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#ef4444',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                      marginTop: '1px',
                    }}
                  >
                    Remover
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* RODAPÉ: FORMA DE PAGAMENTO + TOTAL + FINALIZAR */}
      <div
        style={{
          padding: '10px 12px 26px 12px',
          borderTop: '1px solid #cbd5e1',
          background: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        {/* SELETOR RÁPIDO DE FORMA DE PAGAMENTO */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '6px',
            }}
          >
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Forma de Pagamento
            </span>
            {carrinho.length > 0 && totalVenda > 0 && permiteDividirConta && (
              <button
                type="button"
                onClick={() => {
                  if (!divisaoAberta) {
                    const parsed = parseInt(pessoasDivisaoInput, 10);
                    if (!parsed || parsed < MIN_PESSOAS_DIVISAO) {
                      setPessoasDivisaoInput(String(MIN_PESSOAS_DIVISAO));
                    }
                  }
                  setDivisaoAberta((prev) => !prev);
                }}
                title={divisaoAberta ? 'Ocultar divisão por pessoas' : 'Dividir valor por quantidade de pessoas'}
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  border: `1px solid ${divisaoAberta ? '#93c5fd' : '#cbd5e1'}`,
                  background: divisaoAberta ? '#eff6ff' : '#f8fafc',
                  color: divisaoAberta ? '#1d4ed8' : '#475569',
                  fontSize: '11px',
                  fontWeight: 700,
                  lineHeight: 1.4,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {divisaoAberta ? `👥 ${pessoasDivisaoNum}x` : '👥 Dividir'}
              </button>
            )}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              gap: '5px',
            }}
          >
            {FORMAS_PAGAMENTO.map((fp) => {
              const ativo = formaPagamento === fp.id;
              return (
                <button
                  key={fp.id}
                  type="button"
                  onClick={() => setFormaPagamento(fp.id)}
                  style={{
                    padding: '6px 4px',
                    borderRadius: '8px',
                    border: `1.5px solid ${ativo ? '#2563eb' : '#e2e8f0'}`,
                    background: ativo ? '#eff6ff' : '#f8fafc',
                    color: ativo ? '#1d4ed8' : '#334155',
                    fontSize: '11px',
                    fontWeight: ativo ? 800 : 600,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span style={{ fontSize: '14px', lineHeight: 1 }}>{fp.icon}</span>
                  <span>{fp.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* DESCONTO NA VENDA (TODAS AS FORMAS DE PAGAMENTO) */}
        {carrinho.length > 0 && podeDarDesconto && descontoAberto && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              padding: '6px 10px',
              background: !validacaoDesconto.valido
                ? '#fef2f2'
                : descontoAplicado > 0
                ? '#ecfdf5'
                : '#f8fafc',
              borderRadius: '8px',
              border: `1px solid ${
                !validacaoDesconto.valido
                  ? '#f87171'
                  : descontoAplicado > 0
                  ? '#86efac'
                  : '#e2e8f0'
              }`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                🏷️ Desconto
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: 'auto' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setTipoDesconto('valor')}
                    style={{
                      padding: '3px 7px',
                      border: 'none',
                      background: tipoDesconto === 'valor' ? '#0f172a' : 'transparent',
                      color: tipoDesconto === 'valor' ? '#ffffff' : '#475569',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoDesconto('percentual')}
                    style={{
                      padding: '3px 7px',
                      border: 'none',
                      background: tipoDesconto === 'percentual' ? '#0f172a' : 'transparent',
                      color: tipoDesconto === 'percentual' ? '#ffffff' : '#475569',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    %
                  </button>
                </div>
                <input
                  ref={descontoInputRef}
                  type="text"
                  inputMode="decimal"
                  aria-label="Valor do desconto"
                  placeholder={tipoDesconto === 'percentual' ? '0%' : '0,00'}
                  value={descontoInput}
                  onChange={(e) => setDescontoInput(sanitizarEntradaDecimal(e.target.value, false))}
                  style={{
                    width: '70px',
                    padding: '4px 7px',
                    borderRadius: '6px',
                    border: `1px solid ${!validacaoDesconto.valido ? '#ef4444' : '#cbd5e1'}`,
                    fontSize: '12.5px',
                    fontWeight: 700,
                    textAlign: 'right',
                    background: '#ffffff',
                  }}
                />
                {descontoAplicado > 0 && (
                  <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#15803d', whiteSpace: 'nowrap' }}>
                    -R$ {descontoAplicado.toFixed(2).replace('.', ',')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (descontoInput) {
                      setDescontoInput('');
                    } else {
                      setDescontoAberto(false);
                    }
                  }}
                  title={descontoInput ? 'Limpar desconto' : 'Fechar campo de desconto'}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748b',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer',
                    padding: '0 2px',
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
            {!validacaoDesconto.valido && validacaoDesconto.erro ? (
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                🚫 {validacaoDesconto.erro}
              </div>
            ) : validacaoDesconto.exigeConfirmacao ? (
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#b45309' }}>
                ⚠️ Desconto acima de {LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL}% — será pedida confirmação ao finalizar.
              </div>
            ) : null}
          </div>
        )}

        {/* TROCO OPCIONAL QUANDO DINHEIRO */}
        {formaPagamento === 'dinheiro' && carrinho.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '6px 10px',
              background: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
            }}
          >
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
              Recebido (R$):
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder={totalVenda.toFixed(2).replace('.', ',')}
              value={valorRecebidoDinheiro}
              onChange={(e) => setValorRecebidoDinheiro(e.target.value)}
              style={{
                width: '90px',
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                fontWeight: 700,
                textAlign: 'right',
              }}
            />
            <span style={{ fontSize: '12px', fontWeight: 700, color: trocoCalculado > 0 ? '#15803d' : '#64748b' }}>
              Troco: R$ {trocoCalculado.toFixed(2).replace('.', ',')}
            </span>
          </div>
        )}

        {/* SELETOR COM PESQUISA DE CLIENTE QUANDO FIADO */}
        {formaPagamento === 'fiado' && (
          <div style={{ position: 'relative' }}>
            {listaFiadoAberta && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 'calc(100% + 6px)',
                  left: 0,
                  right: 0,
                  maxHeight: '200px',
                  overflowY: 'auto',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  boxShadow: '0 -8px 24px rgba(15, 23, 42, 0.14)',
                  zIndex: 30,
                  padding: '4px',
                }}
              >
                {clientesFiadoFiltrados.length === 0 ? (
                  <div style={{ padding: '10px', fontSize: '12px', color: '#64748b', textAlign: 'center' }}>
                    Nenhum cliente encontrado para "{buscaClienteFiado}"
                  </div>
                ) : (
                  clientesFiadoFiltrados.map((c) => {
                    const selecionado = c.id === clienteFiadoId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setClienteFiadoId(c.id);
                          setBuscaClienteFiado('');
                          setListaFiadoAberta(false);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '7px 10px',
                          border: 'none',
                          borderRadius: '7px',
                          background: selecionado ? '#eff6ff' : 'transparent',
                          color: selecionado ? '#1d4ed8' : '#0f172a',
                          fontSize: '12.5px',
                          fontWeight: selecionado ? 700 : 500,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.nome}
                        </span>
                        {c.telefone && (
                          <span style={{ fontSize: '11px', color: '#64748b', flexShrink: 0 }}>
                            {c.telefone}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              {clienteFiadoSelecionado && !listaFiadoAberta ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1.5px solid #2563eb',
                    background: '#eff6ff',
                    color: '#1e3a8a',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    minWidth: 0,
                  }}
                >
                  <span
                    onClick={() => setListaFiadoAberta(true)}
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flex: 1,
                    }}
                    title="Clique para trocar o cliente"
                  >
                    👤 {clienteFiadoSelecionado.nome}
                    {clienteFiadoSelecionado.telefone ? ` (${clienteFiadoSelecionado.telefone})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClienteFiadoId('');
                      setBuscaClienteFiado('');
                      setListaFiadoAberta(true);
                    }}
                    title="Limpar e pesquisar outro cliente"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#1d4ed8',
                      fontWeight: 800,
                      fontSize: '13px',
                      cursor: 'pointer',
                      padding: '0 2px',
                      flexShrink: 0,
                    }}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  value={buscaClienteFiado}
                  onFocus={() => setListaFiadoAberta(true)}
                  onBlur={() => setTimeout(() => setListaFiadoAberta(false), 150)}
                  onChange={(e) => {
                    setBuscaClienteFiado(e.target.value);
                    setListaFiadoAberta(true);
                  }}
                  placeholder="🔍 Pesquisar cliente (nome ou telefone)..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '7px 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12.5px',
                    background: '#ffffff',
                  }}
                />
              )}

              <button
                type="button"
                onClick={onAbrirCadastroCliente}
                style={{
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                + Cliente
              </button>
            </div>
          </div>
        )}

        {/* OPÇÃO DE EMISSÃO FISCAL (NFC-E FOCUS NFE) */}
        {nfceHabilitada && carrinho.length > 0 && (
          <div
            style={{
              background: emitirNfce ? '#eff6ff' : '#f8fafc',
              border: `1px solid ${emitirNfce ? '#93c5fd' : '#e2e8f0'}`,
              borderRadius: '10px',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer', fontSize: '12px', fontWeight: 700, color: '#1e3a8a' }}>
                <input
                  type="checkbox"
                  checked={emitirNfce}
                  onChange={(e) => setEmitirNfce(e.target.checked)}
                  style={{ width: '15px', height: '15px', accentColor: '#2563eb' }}
                />
                <span>🧾 Emitir Cupom Fiscal (NFC-e)</span>
              </label>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  padding: '2px 6px',
                  borderRadius: '999px',
                  background: nfceAmbiente === 'producao' ? '#dcfce7' : '#fef3c7',
                  color: nfceAmbiente === 'producao' ? '#166534' : '#92400e',
                }}
              >
                {nfceAmbiente === 'producao' ? 'PROD' : 'HOMOLOG'}
              </span>
            </div>
            {emitirNfce && (
              <input
                type="text"
                inputMode="numeric"
                maxLength={18}
                value={cpfNaNota}
                onChange={(e) => setCpfNaNota(mascaraCpfCnpj(e.target.value))}
                placeholder="CPF ou CNPJ na nota (opcional)"
                style={{
                  width: '100%',
                  padding: '6px 9px',
                  borderRadius: '7px',
                  border: '1px solid #bfdbfe',
                  background: '#ffffff',
                  fontSize: '11.5px',
                  color: '#0f172a',
                  boxSizing: 'border-box',
                }}
              />
            )}
          </div>
        )}

        {/* RESUMO DO TOTAL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingTop: '2px' }}>
          {descontoAplicado > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#15803d' }}>
              <span>Subtotal: R$ {subtotalVenda.toFixed(2).replace('.', ',')}</span>
              <span>
                Desconto: -R$ {descontoAplicado.toFixed(2).replace('.', ',')} ({validacaoDesconto.calculo.percentualEfetivo.toFixed(1).replace('.', ',')}%)
              </span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#475569' }}>
              Total ({Number.isInteger(totalUnidades) ? totalUnidades : totalUnidades.toFixed(2)} {totalUnidades === 1 ? 'item' : 'itens'})
            </span>
            <span style={{ fontSize: '22px', fontWeight: 900, color: '#0f172a' }}>
              R$ {totalVenda.toFixed(2).replace('.', ',')}
            </span>
          </div>

          {divisaoAberta && permiteDividirConta && carrinho.length > 0 && totalVenda > 0 && (
            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '6px 9px',
                marginTop: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  disabled={pessoasDivisaoNum <= MIN_PESSOAS_DIVISAO}
                  onClick={() => setPessoasDivisaoInput(String(Math.max(MIN_PESSOAS_DIVISAO, pessoasDivisaoNum - 1)))}
                  aria-label="Diminuir quantidade de pessoas"
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: pessoasDivisaoNum <= MIN_PESSOAS_DIVISAO ? '#e2e8f0' : '#ffffff',
                    color: '#334155',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: pessoasDivisaoNum <= MIN_PESSOAS_DIVISAO ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Quantidade de pessoas para dividir a conta"
                  value={pessoasDivisaoInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setPessoasDivisaoInput(sanitizarQuantidadePessoasInput(e.target.value))}
                  onBlur={() => setPessoasDivisaoInput(String(pessoasDivisaoNum))}
                  style={{
                    width: '34px',
                    height: '24px',
                    textAlign: 'center',
                    fontWeight: 800,
                    fontSize: '12px',
                    color: '#1e3a8a',
                    background: '#ffffff',
                    border: '1px solid #93c5fd',
                    borderRadius: '6px',
                    boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  disabled={pessoasDivisaoNum >= MAX_PESSOAS_DIVISAO}
                  onClick={() => setPessoasDivisaoInput(String(Math.min(MAX_PESSOAS_DIVISAO, pessoasDivisaoNum + 1)))}
                  aria-label="Aumentar quantidade de pessoas"
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: pessoasDivisaoNum >= MAX_PESSOAS_DIVISAO ? '#e2e8f0' : '#ffffff',
                    color: '#334155',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: pessoasDivisaoNum >= MAX_PESSOAS_DIVISAO ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  +
                </button>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>
                  pessoas
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#1d4ed8', whiteSpace: 'nowrap' }}>
                  R$ {divisaoConta.valorPorPessoa.toFixed(2).replace('.', ',')} / pessoa
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDivisaoAberta(false);
                    setPessoasDivisaoInput('2');
                  }}
                  title="Fechar divisão de conta"
                  aria-label="Fechar divisão de conta"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748b',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer',
                    padding: '0 2px',
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>

        {/* PIX AUTOMÁTICO MULTI-BANCO COM CONFIRMAÇÃO VIA WEBHOOK */}
        {pixOnlineConfigurado && formaPagamento === 'pix' && carrinho.length > 0 && totalVenda > 0 && (
          <CobrancaPixOnlineBox
            lojaId={lojaId}
            configPixOnline={configPixOnline}
            valor={totalVenda}
            descricao={`Venda Caixa - ${nomeDisplay}`}
            origem="pdv"
            bloqueado={!sessaoCaixaAberta || !validacaoDesconto.valido}
            compacto
            displayHabilitado={displayHabilitado}
            usarNuvemDisplay={usarNuvemDisplay}
            nomeDisplay={nomeDisplay}
            onAbrirConfigPixOnline={onAbrirConfigPixOnline}
            onPagamentoAprovado={() => {
              void handleFinalizarRef.current();
            }}
          />
        )}

        {/* CONTROLE COMPACTO DO DISPLAY PIX CYD QUANDO ATIVO (QUANDO PIX AUTOMÁTICO NÃO ESTIVER PRONTO) */}
        {displayHabilitado && !pixOnlinePronto && formaPagamento === 'pix' && carrinho.length > 0 && totalVenda > 0 && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #86efac',
              borderRadius: '8px',
              padding: '6px 9px',
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
            }}
          >
            {modoMercadoPagoAtivo ? (
              <>
                {cobrancaMp ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: cobrancaMp.pago ? '#15803d' : '#0369a1' }}>
                      {cobrancaMp.pago
                        ? '✅ PIX pago no Mercado Pago!'
                        : `⏳ QR PIX no Display (R$ ${cobrancaMp.valor.toFixed(2).replace('.', ',')})`}
                    </span>
                    {!cobrancaMp.pago && (
                      <button
                        type="button"
                        onClick={() => void verificarCobrancaMpAgora({ id: cobrancaMp.id, valor: cobrancaMp.valor })}
                        style={{
                          border: '1px solid #38bdf8',
                          background: '#ffffff',
                          color: '#0369a1',
                          borderRadius: '6px',
                          padding: '2px 7px',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Verificar Pago
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={gerandoMp}
                    onClick={() => void handleGerarPixMercadoPago()}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#0284c7',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: gerandoMp ? 'wait' : 'pointer',
                    }}
                  >
                    {gerandoMp ? 'Gerando QR PIX Mercado Pago...' : 'Enviar QR PIX Automático p/ Display'}
                  </button>
                )}
                {erroMp && (
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#dc2626' }}>
                    ⚠️ {erroMp}
                  </span>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#166534' }}>
                  📟 {chavePix && chavePix.trim()
                    ? `QR PIX ativo no Display (${displayUsbConectado ? 'USB' : 'Wi-Fi'})`
                    : '⚠️ Cadastre a Chave PIX da Loja'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {chavePix && chavePix.trim() ? (
                    <button
                      type="button"
                      onClick={() => {
                        const payload = gerarPayloadPix({
                          chavePix: chavePix.trim(),
                          nomeRecebedor: nomeDisplay,
                          cidadeRecebedor: cidadeLoja || 'SAO PAULO',
                          valor: totalVenda,
                          txid: 'PDVCAIXA',
                        });
                        if (payload) {
                          void publicarPixNoDisplay({
                            lojaId: lojaId || 'loja_matriz_01',
                            valor: totalVenda,
                            payloadPix: payload,
                            nomeLoja: nomeDisplay,
                            txid: 'PDVCAIXA',
                            usarNuvem: usarNuvemDisplay,
                            forcar: true,
                          });
                        }
                      }}
                      style={{
                        border: '1px solid #86efac',
                        background: '#ffffff',
                        color: '#15803d',
                        borderRadius: '5px',
                        padding: '2px 6px',
                        fontSize: '10px',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Reenviar
                    </button>
                  ) : (
                    onAbrirConfigDisplayPix && (
                      <button
                        type="button"
                        onClick={onAbrirConfigDisplayPix}
                        style={{
                          border: '1px solid #f59e0b',
                          background: '#ffffff',
                          color: '#b45309',
                          borderRadius: '5px',
                          padding: '2px 6px',
                          fontSize: '10px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Configurar
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* COBRANÇA INTEGRADA NA MAQUININHA DE CARTÃO (POINT / STONE) */}
        {carrinho.length > 0 && totalVenda > 0 && (
          <CobrancaMaquininhaBox
            lojaId={lojaId}
            configMaquininha={configMaquininha}
            formaPagamento={formaPagamento}
            valor={totalVenda}
            descricao={`Venda Caixa - ${nomeDisplay}`}
            nomeExibicao={nomeDisplay}
            bloqueado={!sessaoCaixaAberta || !validacaoDesconto.valido}
            compacto
            onAbrirConfigMaquininha={onAbrirConfigMaquininha}
            onPagamentoAprovado={() => {
              if (formaPagamento === 'pix' && displayHabilitado && lojaId) {
                void publicarPagoNoDisplay({
                  lojaId,
                  valor: totalVenda,
                  nomeLoja: nomeDisplay,
                  usarNuvem: usarNuvemDisplay,
                });
              }
              void handleFinalizarRef.current();
            }}
          />
        )}

        {/* BOTÃO PRINCIPAL FINALIZAR / ABRIR CAIXA */}
        {!sessaoCaixaAberta ? (
          <button
            type="button"
            onClick={onAbrirCaixaModal}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '10px',
              border: 'none',
              background: '#f59e0b',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            🔓 Abrir Caixa para Vender
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinalizar}
            disabled={!podeFinalizar || finalizando}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '10px',
              border: 'none',
              background: podeFinalizar && !finalizando ? '#16a34a' : '#cbd5e1',
              color: podeFinalizar && !finalizando ? '#ffffff' : '#64748b',
              fontSize: '14.5px',
              fontWeight: 800,
              cursor: podeFinalizar && !finalizando ? 'pointer' : 'not-allowed',
              boxShadow: podeFinalizar && !finalizando ? '0 4px 12px rgba(22, 163, 74, 0.25)' : 'none',
            }}
          >
            {finalizando ? '⏳ Finalizando...' : '✅ Finalizar Venda'}
          </button>
        )}
      </div>
    </div>
  );
};
