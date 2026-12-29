import React, { useEffect, useMemo, useRef, useState } from 'react';
import { correspondeBusca } from '../utils/buscaUtils';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';
import { mascaraTelefone, mascaraCpfCnpj } from '../lib/mascaras';
import { sanitizarEntradaDecimal } from '../lib/entradaNotaFiscalUtils';
import { ClienteDevedor, ComandaLocal, ConfiguracaoDelivery, ItemComanda, ItemEstoque, PagamentoComanda, Supermercado } from '../types';
import { imprimirCupomTermico } from '../utils/impressaoTermica';
import { obterDataLocalISO } from '../lib/dateUtils';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import { PixQrCodeBox } from './PixQrCodeBox';
import { gerarPayloadPix } from '../utils/pixUtils';
import {
  ConfigDisplayPix,
  limparDisplayPix,
  publicarPagoNoDisplay,
  publicarPixNoDisplay,
} from '../lib/displayPixClient';
import { ConfigMaquininha } from '../lib/maquininhaClient';
import { CobrancaMaquininhaBox } from './CobrancaMaquininhaBox';
import { ConfigPixOnline, isPixOnlinePronto } from '../lib/pixOnlineClient';
import { CobrancaPixOnlineBox } from './CobrancaPixOnlineBox';
import { calcularPrecoComAcrescimoHorario, resolverConfigAcrescimoHorario } from '../utils/acrescimoHorarioUtils';
import {
  TipoDescontoVenda,
  LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL,
  parseValorDescontoEntrada,
  validarDescontoVenda,
} from '../lib/descontoVendaUtils';

type FormaPagamentoComanda = 'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'fiado';

export interface ComandasPanelProps {
  comandas: ComandaLocal[];
  estoque: ItemEstoque[];
  loja: Supermercado | null;
  sessaoCaixaAberta: boolean;
  onAbrirCaixaModal: () => void;
  onCriarComanda: (dados: { nomeCliente: string; mesaOuReferencia?: string; telefone?: string }) => ComandaLocal;
  onAtualizarComanda: (comanda: ComandaLocal) => void;
  onFecharComandaComVenda: (
    comanda: ComandaLocal,
    formaPagamento: FormaPagamentoComanda,
    opcoesFiscais?: { emitirNfce?: boolean; cpfNaNota?: string; clienteFiadoId?: string }
  ) => void;
  onCancelarComanda: (comandaId: string) => void;
  onLimparComandasFechadas?: (comandaId?: string) => void;
  podeDarDesconto?: boolean;
  clientesDevedores?: ClienteDevedor[];
  onAbrirCadastroDevedor?: () => void;
  obterFotoProduto?: (codigo: string) => string | undefined;
  modoLateral?: boolean;
  onExpandir?: () => void;
  comandaSelecionadaId?: string | null;
  onSelectComandaId?: (id: string | null) => void;
  visaoLateral?: 'lista' | 'detalhe';
  onChangeVisaoLateral?: (visao: 'lista' | 'detalhe') => void;
  onAbrirLeitorCamera?: () => void;
  voltarInternoRef?: React.MutableRefObject<(() => boolean) | null>;
  chavePix?: string;
  permitirVendaSemEstoque?: boolean;
  displayPixConfig?: ConfigDisplayPix | null;
  displayUsbConectado?: boolean;
  pausarDisplayPix?: boolean;
  configMaquininha?: ConfigMaquininha | null;
  onAbrirConfigMaquininha?: () => void;
  configPixOnline?: ConfigPixOnline | null;
  onAbrirConfigPixOnline?: () => void;
  configDelivery?: ConfiguracaoDelivery | null;
}

interface ComandasModalProps extends Omit<ComandasPanelProps, 'modoLateral' | 'onExpandir'> {
  visivel: boolean;
  onFechar: () => void;
}

const FORMAS_PAGAMENTO: { id: FormaPagamentoComanda; label: string; icon: string }[] = [
  { id: 'pix', label: 'PIX', icon: '📱' },
  { id: 'dinheiro', label: 'Dinheiro', icon: '💵' },
  { id: 'cartao_credito', label: 'Crédito', icon: '💳' },
  { id: 'cartao_debito', label: 'Débito', icon: '🏧' },
  { id: 'fiado', label: 'Fiado', icon: '📒' },
];

export const ComandasPanel: React.FC<ComandasPanelProps> = ({
  comandas,
  estoque,
  loja,
  sessaoCaixaAberta,
  onAbrirCaixaModal,
  onCriarComanda,
  onAtualizarComanda,
  onFecharComandaComVenda,
  onCancelarComanda,
  onLimparComandasFechadas,
  podeDarDesconto = true,
  clientesDevedores = [],
  onAbrirCadastroDevedor,
  obterFotoProduto,
  chavePix,
  permitirVendaSemEstoque,
  modoLateral = false,
  onExpandir,
  comandaSelecionadaId: comandaSelecionadaIdProp,
  onSelectComandaId,
  visaoLateral: visaoLateralProp,
  onChangeVisaoLateral,
  onAbrirLeitorCamera,
  voltarInternoRef,
  displayPixConfig,
  displayUsbConectado = false,
  pausarDisplayPix = false,
  configMaquininha,
  onAbrirConfigMaquininha,
  configPixOnline,
  onAbrirConfigPixOnline,
  configDelivery,
}) => {
  const [filtroStatus, setFiltroStatus] = useState<'aberta' | 'fechada'>('aberta');
  const [buscaComanda, setBuscaComanda] = useState<string>('');
  const [comandaSelecionadaLocalId, setComandaSelecionadaLocalId] = useState<string | null>(null);
  const comandaSelecionadaId = comandaSelecionadaIdProp !== undefined ? comandaSelecionadaIdProp : comandaSelecionadaLocalId;
  const setComandaSelecionadaId = (id: string | null) => {
    setComandaSelecionadaLocalId(id);
    onSelectComandaId?.(id);
  };
  const [visaoLateralLocal, setVisaoLateralLocal] = useState<'lista' | 'detalhe'>('lista');
  const visaoLateral = visaoLateralProp !== undefined ? visaoLateralProp : visaoLateralLocal;
  const setVisaoLateral = (v: 'lista' | 'detalhe') => {
    setVisaoLateralLocal(v);
    onChangeVisaoLateral?.(v);
  };

  // Nova comanda
  const [formNovaAberto, setFormNovaAberto] = useState<boolean>(false);
  const [novoNomeCliente, setNovoNomeCliente] = useState<string>('');
  const [novaMesa, setNovaMesa] = useState<string>('');
  const [novoTelefone, setNovoTelefone] = useState<string>('');

  // Busca de produtos para lançar na comanda
  const [buscaProduto, setBuscaProduto] = useState<string>('');

  // Pagamento / Baixa
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamentoComanda>('pix');
  const [valorPagamentoStr, setValorPagamentoStr] = useState<string>('');
  const [nomePagador, setNomePagador] = useState<string>('');
  const [emitirNfce, setEmitirNfce] = useState<boolean>(Boolean(loja?.configFiscal?.emitirAutomaticoNoPdv));
  const [cpfNaNota, setCpfNaNota] = useState<string>('');

  // Impressão térmica
  const [larguraBobina] = useState<'80mm' | '58mm'>('80mm');
  const comandaPrintRef = useRef<HTMLDivElement | null>(null);
  const fechandoComandaRef = useRef<boolean>(false);
  const [mostrarPagParcial, setMostrarPagParcial] = useState<boolean>(false);
  const [descontoAberto, setDescontoAberto] = useState<boolean>(false);
  const [tipoDesconto, setTipoDesconto] = useState<TipoDescontoVenda>('valor');
  const [descontoInput, setDescontoInput] = useState<string>('');
  const [clienteFiadoId, setClienteFiadoId] = useState<string>('');
  const permiteSemEstoque = Boolean(permitirVendaSemEstoque ?? loja?.permitirVendaSemEstoque);

  if (voltarInternoRef) {
    voltarInternoRef.current = () => {
      if (formNovaAberto) {
        setFormNovaAberto(false);
        return true;
      }
      if (mostrarPagParcial) {
        setMostrarPagParcial(false);
        return true;
      }
      if (modoLateral && visaoLateral === 'detalhe') {
        setVisaoLateral('lista');
        return true;
      }
      return false;
    };
  }

  const comandasFiltradas = useMemo(() => {
    const termo = buscaComanda.trim().toLowerCase();
    return comandas
      .filter((c) => c.status === filtroStatus && !(c.status === 'fechada' && c.arquivada))
      .filter((c) => correspondeBusca(termo, c.nomeCliente, c.mesaOuReferencia, c.numeroComanda));
  }, [comandas, filtroStatus, buscaComanda]);

  const comandaAtiva = useMemo(() => {
    const encontrada = comandas.find((c) => c.id === comandaSelecionadaId);
    if (encontrada) return encontrada;
    return comandasFiltradas[0] || null;
  }, [comandas, comandaSelecionadaId, comandasFiltradas]);

  const produtosFiltrados = useMemo(() => {
    const termo = buscaProduto.trim().toLowerCase();
    const disponiveis = estoque.filter(
      (p) => ehProdutoEstoqueIlimitado(p) || permiteSemEstoque || (p.quantidade || 0) > 0
    );
    if (!termo) return disponiveis.slice(0, 12);
    return disponiveis
      .filter((p) => correspondeBusca(termo, p.nome, p.codigo, p.codigo_barras, p.marca))
      .slice(0, 20);
  }, [estoque, buscaProduto, permiteSemEstoque]);

  const totalAbertas = comandas.filter((c) => c.status === 'aberta').length;
  const totalFechadas = comandas.filter((c) => c.status === 'fechada' && !c.arquivada).length;

  useEffect(() => {
    setDescontoAberto(false);
    setDescontoInput('');
    setClienteFiadoId('');
  }, [comandaAtiva?.id]);

  const handleCriarNovaComanda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNomeCliente.trim()) {
      alert('Informe o nome do cliente para abrir a comanda.');
      return;
    }
    const criada = onCriarComanda({
      nomeCliente: novoNomeCliente.trim(),
      mesaOuReferencia: novaMesa.trim() || undefined,
      telefone: novoTelefone.trim() || undefined,
    });
    setComandaSelecionadaId(criada.id);
    setVisaoLateral('detalhe');
    setFiltroStatus('aberta');
    setFormNovaAberto(false);
    setNovoNomeCliente('');
    setNovaMesa('');
    setNovoTelefone('');
  };

  const recalcularComanda = (cmd: ComandaLocal, novosItens: ItemComanda[], novoDesconto?: number): ComandaLocal => {
    const subtotalItens = Number(
      novosItens.reduce((acc, it) => acc + it.preco_unitario * it.quantidade, 0).toFixed(2)
    );
    const descontoAplicado = Math.min(subtotalItens, Math.max(0, Number(novoDesconto ?? cmd.desconto ?? 0) || 0));
    const valorTotal = Number((subtotalItens - descontoAplicado).toFixed(2));
    return {
      ...cmd,
      itens: novosItens,
      desconto: descontoAplicado > 0 ? Number(descontoAplicado.toFixed(2)) : undefined,
      valorTotal,
    };
  };

  const handleAdicionarProdutoNaComanda = (prod: ItemEstoque) => {
    if (!comandaAtiva || comandaAtiva.status !== 'aberta') return;
    const jaExisteIdx = comandaAtiva.itens.findIndex(
      (it) => it.codigo === prod.codigo && (it.lote || '') === (prod.lote || '')
    );

    const totalDisponivelItem = estoque
      .filter((p) => p.codigo === prod.codigo)
      .reduce((acc, p) => acc + Number(p.quantidade || 0), 0);
    const ilimitadoProd = ehProdutoEstoqueIlimitado(prod);

    const novosItens = [...comandaAtiva.itens];
    if (jaExisteIdx >= 0) {
      const atual = novosItens[jaExisteIdx];
      const novaQtd = atual.quantidade + 1;
      if (!ilimitadoProd && !permiteSemEstoque && novaQtd > totalDisponivelItem) {
        alert(`Estoque disponível insuficiente para "${prod.nome}" (Máx: ${totalDisponivelItem}).`);
        return;
      }
      novosItens[jaExisteIdx] = {
        ...atual,
        quantidade: novaQtd,
        subtotal: Number((novaQtd * atual.preco_unitario).toFixed(2)),
      };
    } else {
      if (!ilimitadoProd && !permiteSemEstoque && totalDisponivelItem < 1) {
        alert(`Estoque disponível insuficiente para "${prod.nome}" (Disponível: ${totalDisponivelItem}).`);
        return;
      }
      const precoComandaEfetivo = calcularPrecoComAcrescimoHorario(
        prod.preco_venda || 0,
        resolverConfigAcrescimoHorario(loja, configDelivery),
        prod.codigo
      ).precoFinal;
      novosItens.push({
        id: `itcmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        codigo: prod.codigo,
        nome: prod.nome,
        quantidade: 1,
        preco_unitario: precoComandaEfetivo,
        preco_custo: prod.preco_custo,
        subtotal: Number(precoComandaEfetivo.toFixed(2)),
        lote: prod.lote,
        validade: prod.validade,
        tipoCadastro: prod.tipoCadastro,
        estoqueIlimitado: prod.estoqueIlimitado,
        adicionadoEm: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      });
    }

    onAtualizarComanda(recalcularComanda(comandaAtiva, novosItens));
  };

  const handleAlterarQtdItem = (itemId: string, delta: number) => {
    if (!comandaAtiva || comandaAtiva.status !== 'aberta') return;
    const alvo = comandaAtiva.itens.find((i) => i.id === itemId);
    if (!alvo) return;

    const novaQtd = Number((alvo.quantidade + delta).toFixed(3));
    if (novaQtd <= 0) {
      const filtrados = comandaAtiva.itens.filter((i) => i.id !== itemId);
      const subtotalFiltrado = Number(filtrados.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2));
      const descontoFiltrado = Math.min(subtotalFiltrado, Math.max(0, Number(comandaAtiva.desconto || 0)));
      const novoTotal = Number((subtotalFiltrado - descontoFiltrado).toFixed(2));
      if ((comandaAtiva.valorPago || 0) > novoTotal + 0.009) {
        alert(
          `Não é possível remover este item porque já existem R$ ${(comandaAtiva.valorPago || 0).toFixed(2)} pagos na comanda (ficaria maior que o novo total de R$ ${novoTotal.toFixed(2)}).`
        );
        return;
      }
      onAtualizarComanda(recalcularComanda(comandaAtiva, filtrados));
      return;
    }

    const lotesAlvo = estoque.filter((p) => p.codigo === alvo.codigo);
    const temIlimitado = lotesAlvo.some((p) => ehProdutoEstoqueIlimitado(p));
    const totalDisponivelAlvo = lotesAlvo.reduce((acc, p) => acc + Number(p.quantidade || 0), 0);
    if (lotesAlvo.length > 0 && !temIlimitado && !permiteSemEstoque && novaQtd > totalDisponivelAlvo) {
      alert(`Estoque disponível máximo para "${alvo.nome}": ${totalDisponivelAlvo}`);
      return;
    }

    const atualizados = comandaAtiva.itens.map((i) =>
      i.id === itemId
        ? { ...i, quantidade: novaQtd, subtotal: Number((novaQtd * i.preco_unitario).toFixed(2)) }
        : i
    );
    const subtotalAtualizado = Number(atualizados.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2));
    const descontoAtualizado = Math.min(subtotalAtualizado, Math.max(0, Number(comandaAtiva.desconto || 0)));
    const novoTotal = Number((subtotalAtualizado - descontoAtualizado).toFixed(2));
    if ((comandaAtiva.valorPago || 0) > novoTotal + 0.009) {
      alert(
        `Não é possível reduzir este item porque já existem R$ ${(comandaAtiva.valorPago || 0).toFixed(2)} pagos na comanda.`
      );
      return;
    }
    onAtualizarComanda(recalcularComanda(comandaAtiva, atualizados));
  };

  const handleAlterarDivisaoPessoas = (qtd: number) => {
    if (!comandaAtiva) return;
    const clamped = Math.max(1, Math.min(50, Math.round(qtd || 1)));
    onAtualizarComanda({
      ...comandaAtiva,
      qtdPessoasDivisao: clamped,
    });
  };

  const handleImprimirComanda = () => {
    if (!comandaAtiva) return;
    imprimirCupomTermico(
      comandaPrintRef.current || 'area-impressao-comanda',
      larguraBobina,
      `Comanda_${comandaAtiva.numeroComanda}_${comandaAtiva.nomeCliente.replace(/\s+/g, '_')}`
    );
  };

  const subtotalComandaBruto = comandaAtiva
    ? Number(comandaAtiva.itens.reduce((acc, it) => acc + it.preco_unitario * it.quantidade, 0).toFixed(2))
    : 0;
  const valorEntradaDesconto =
    podeDarDesconto && descontoAberto ? parseValorDescontoEntrada(descontoInput) : 0;
  const validacaoDescontoComanda = useMemo(
    () => validarDescontoVenda(subtotalComandaBruto, tipoDesconto, valorEntradaDesconto),
    [subtotalComandaBruto, tipoDesconto, valorEntradaDesconto]
  );

  const handleAplicarDescontoComanda = () => {
    if (!comandaAtiva || comandaAtiva.status !== 'aberta') return;
    if (!validacaoDescontoComanda.valido) {
      alert(`⚠️ ${validacaoDescontoComanda.erro || 'Desconto inválido.'}`);
      return;
    }
    const descAplicado = validacaoDescontoComanda.calculo.descontoAplicado;
    const novoTotal = Number(Math.max(0, subtotalComandaBruto - descAplicado).toFixed(2));
    if ((comandaAtiva.valorPago || 0) > novoTotal) {
      alert(
        `Não é possível aplicar este desconto porque já existem R$ ${(comandaAtiva.valorPago || 0).toFixed(2)} pagos na comanda.`
      );
      return;
    }
    if (validacaoDescontoComanda.exigeConfirmacao && validacaoDescontoComanda.mensagemConfirmacao) {
      if (!window.confirm(validacaoDescontoComanda.mensagemConfirmacao)) {
        return;
      }
    }
    onAtualizarComanda(recalcularComanda(comandaAtiva, comandaAtiva.itens, descAplicado));
    setDescontoAberto(false);
    setDescontoInput('');
  };

  const handleRemoverDescontoComanda = () => {
    if (!comandaAtiva || comandaAtiva.status !== 'aberta') return;
    onAtualizarComanda(recalcularComanda(comandaAtiva, comandaAtiva.itens, 0));
    setDescontoInput('');
    setDescontoAberto(false);
  };

  const saldoRestante = comandaAtiva
    ? Math.max(0, Number((comandaAtiva.valorTotal - (comandaAtiva.valorPago || 0)).toFixed(2)))
    : 0;
  const pessoasDivisao = Math.max(1, comandaAtiva?.qtdPessoasDivisao || 1);
  const valorPorPessoaTotal = comandaAtiva ? comandaAtiva.valorTotal / pessoasDivisao : 0;
  const valorPorPessoaRestante = saldoRestante / pessoasDivisao;

  const displayHabilitado = Boolean(displayPixConfig?.ativo || displayUsbConectado);
  const usarNuvemDisplay = Boolean(displayPixConfig?.ativo && loja?.id);
  const nomeDisplay = String(displayPixConfig?.nomeExibicao || loja?.marca || loja?.nome || 'Loja').trim();
  const pixOnlineConfigurado = Boolean(configPixOnline?.ativo && loja?.id);
  const pixOnlinePronto = Boolean(isPixOnlinePronto(configPixOnline) && loja?.id);
  const valorDigitadoComandaNum = parseFloat(valorPagamentoStr.replace(',', '.'));
  const valorPixCobrarDisplay =
    !isNaN(valorDigitadoComandaNum) && valorDigitadoComandaNum > 0
      ? Math.min(valorDigitadoComandaNum, saldoRestante)
      : saldoRestante;
  const exibindoPagamentoComanda = Boolean(
    comandaAtiva &&
      comandaAtiva.status === 'aberta' &&
      comandaAtiva.itens.length > 0 &&
      (!modoLateral || visaoLateral === 'detalhe')
  );

  useEffect(() => {
    if (!displayHabilitado || pausarDisplayPix) return;
    const storeScope = loja?.id || 'loja_matriz_01';

    if (
      exibindoPagamentoComanda &&
      formaPagamento === 'pix' &&
      valorPixCobrarDisplay > 0 &&
      !pixOnlinePronto &&
      chavePix &&
      chavePix.trim()
    ) {
      const txidCmd = `CMD${comandaAtiva?.numeroComanda || ''}`.slice(0, 20) || 'COMANDA';
      const timer = window.setTimeout(() => {
        const payload = gerarPayloadPix({
          chavePix: chavePix.trim(),
          nomeRecebedor: nomeDisplay,
          cidadeRecebedor: loja?.cidade || 'SAO PAULO',
          valor: valorPixCobrarDisplay,
          txid: txidCmd,
        });
        if (payload) {
          void publicarPixNoDisplay({
            lojaId: storeScope,
            valor: valorPixCobrarDisplay,
            payloadPix: payload,
            nomeLoja: nomeDisplay,
            txid: txidCmd,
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
    exibindoPagamentoComanda,
    formaPagamento,
    pixOnlinePronto,
    valorPixCobrarDisplay,
    chavePix,
    nomeDisplay,
    loja?.id,
    loja?.cidade,
    usarNuvemDisplay,
    comandaAtiva?.numeroComanda,
  ]);

  const handleRegistrarPagamento = () => {
    if (fechandoComandaRef.current) return;
    if (!comandaAtiva || comandaAtiva.status !== 'aberta') return;
    if (comandaAtiva.itens.length === 0) {
      alert('Adicione pelo menos 1 produto na comanda antes de fechar.');
      return;
    }
    if (!sessaoCaixaAberta) {
      alert('⚠️ Caixa fechado! Abra o turno de caixa para dar baixa na comanda.');
      onAbrirCaixaModal();
      return;
    }

    // Se já está quitada (ex.: 100% desconto ou saldo zerado após reduzir item), permite fechar diretamente
    if (saldoRestante <= 0.009) {
      fechandoComandaRef.current = true;
      try {
        const fiadoPrevio = (comandaAtiva.pagamentos || []).find(
          (p) => p.formaPagamento === 'fiado' && p.clienteFiadoId
        )?.clienteFiadoId;
        onFecharComandaComVenda(
          comandaAtiva,
          formaPagamento,
          {
            ...(loja?.configFiscal?.habilitado ? { emitirNfce, cpfNaNota: cpfNaNota.trim() || undefined } : {}),
            ...(fiadoPrevio ? { clienteFiadoId: fiadoPrevio } : {}),
          }
        );
        setCpfNaNota('');
        if (modoLateral) {
          setVisaoLateral('lista');
        }
      } finally {
        window.setTimeout(() => {
          fechandoComandaRef.current = false;
        }, 400);
      }
      return;
    }

    const valorDigitado = parseFloat(valorPagamentoStr.replace(',', '.'));
    const valorAReceber = !isNaN(valorDigitado) && valorDigitado > 0 ? Math.min(valorDigitado, saldoRestante) : saldoRestante;

    if (valorAReceber <= 0) {
      alert('Informe um valor válido para receber.');
      return;
    }

    if (formaPagamento === 'fiado') {
      if (!clienteFiadoId) {
        alert('📒 Selecione o cliente da Caderneta (Fiado) para lançar esta comanda.');
        return;
      }
      const clienteSel = clientesDevedores.find((c) => c.id === clienteFiadoId);
      if (!clienteSel) {
        alert('Cliente selecionado na Caderneta não encontrado.');
        return;
      }
      if (
        clienteSel.limiteFiado &&
        clienteSel.limiteFiado > 0 &&
        Number(clienteSel.saldoDevedorTotal || 0) + valorAReceber > clienteSel.limiteFiado
      ) {
        const confirmarExcesso = window.confirm(
          `⚠️ ATENÇÃO: O valor desta comanda (R$ ${valorAReceber.toFixed(2)}) ultrapassa o limite de fiado de ${clienteSel.nome} (R$ ${Number(clienteSel.limiteFiado || 0).toFixed(2)}).\n\nSaldo devedor atual: R$ ${Number(clienteSel.saldoDevedorTotal || 0).toFixed(2)}\n\nDeseja lançar na caderneta mesmo assim?`
        );
        if (!confirmarExcesso) return;
      }
    }

    const agora = new Date();
    const novoPag: PagamentoComanda = {
      id: `pagcmd_${Date.now()}`,
      pagador: nomePagador.trim() || undefined,
      valor: Number(valorAReceber.toFixed(2)),
      formaPagamento,
      ...(formaPagamento === 'fiado' && clienteFiadoId ? { clienteFiadoId } : {}),
      data: obterDataLocalISO(agora),
      hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    const novoValorPago = Number(((comandaAtiva.valorPago || 0) + valorAReceber).toFixed(2));
    const quitouTudo = novoValorPago >= Number((comandaAtiva.valorTotal - 0.001).toFixed(2));

    const comandaAtualizada: ComandaLocal = {
      ...comandaAtiva,
      pagamentos: [...(comandaAtiva.pagamentos || []), novoPag],
      valorPago: novoValorPago,
    };

    setValorPagamentoStr('');
    setNomePagador('');

    if (formaPagamento === 'pix' && displayHabilitado) {
      void publicarPagoNoDisplay({
        lojaId: loja?.id || 'loja_matriz_01',
        valor: Number(valorAReceber.toFixed(2)),
        nomeLoja: nomeDisplay,
        usarNuvem: usarNuvemDisplay,
      });
    }

    if (quitouTudo) {
      fechandoComandaRef.current = true;
      try {
        const fiadoQualquerId =
          comandaAtualizada.pagamentos.find((p) => p.formaPagamento === 'fiado' && p.clienteFiadoId)?.clienteFiadoId ||
          (formaPagamento === 'fiado' && clienteFiadoId ? clienteFiadoId : undefined);
        onFecharComandaComVenda(
          comandaAtualizada,
          formaPagamento,
          {
            ...(loja?.configFiscal?.habilitado ? { emitirNfce, cpfNaNota: cpfNaNota.trim() || undefined } : {}),
            ...(fiadoQualquerId ? { clienteFiadoId: fiadoQualquerId } : {}),
          }
        );
        setCpfNaNota('');
        if (formaPagamento === 'fiado') {
          setFormaPagamento('pix');
          setClienteFiadoId('');
        }
        if (modoLateral) {
          setVisaoLateral('lista');
        }
      } finally {
        window.setTimeout(() => {
          fechandoComandaRef.current = false;
        }, 400);
      }
    } else {
      onAtualizarComanda(comandaAtualizada);
    }
  };
  const handleRegistrarPagamentoRef = useRef<() => void>(() => {});
  handleRegistrarPagamentoRef.current = handleRegistrarPagamento;

  return (
    <div
      style={{
        flex: 1,
        height: modoLateral ? '100%' : undefined,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: modoLateral ? '1fr' : 'repeat(auto-fit, minmax(300px, 1fr))',
        overflow: 'hidden',
        backgroundColor: modoLateral ? '#ffffff' : 'transparent',
        borderRadius: modoLateral ? '14px' : undefined,
        border: modoLateral ? '1px solid #cbd5e1' : undefined,
        boxShadow: modoLateral ? '0 4px 16px rgba(15, 23, 42, 0.06)' : undefined,
      }}
    >
      {/* COLUNA ESQUERDA: LISTA DE COMANDAS */}
      {(!modoLateral || visaoLateral === 'lista') && (
      <div
        style={{
          borderRight: modoLateral ? 'none' : '1px solid #e2e8f0',
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {modoLateral && (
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>🍽️ Comandas / Mesas</span>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  background: '#dcfce7',
                  color: '#166534',
                  padding: '2px 7px',
                  borderRadius: '999px',
                }}
              >
                {totalAbertas} abertas
              </span>
            </div>
            {onExpandir && (
              <button
                type="button"
                onClick={onExpandir}
                title="Abrir em tela cheia"
                style={{
                  padding: '4px 8px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ⛶ Expandir
              </button>
            )}
          </div>
        )}
            <div style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setFormNovaAberto((v) => !v)}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  {formNovaAberto ? '✕ Fechar Formulário' : '➕ Abrir Nova Comanda'}
                </button>
              </div>

              {formNovaAberto && (
                <form
                  onSubmit={handleCriarNovaComanda}
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #86efac',
                    borderRadius: '10px',
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                  }}
                >
                  <input
                    type="text"
                    name="comanda_nome_cliente"
                    autoComplete="off"
                    data-form-type="other"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    value={novoNomeCliente}
                    onChange={(e) => setNovoNomeCliente(e.target.value)}
                    placeholder="Nome do cliente * (ex: João)"
                    autoFocus
                    style={{
                      padding: '8px 10px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      name="comanda_mesa_ref"
                      autoComplete="off"
                      data-form-type="other"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      value={novaMesa}
                      onChange={(e) => setNovaMesa(e.target.value)}
                      placeholder="Mesa / Local (ex: Mesa 03)"
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                      }}
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      value={novoTelefone}
                      onChange={(e) => setNovoTelefone(mascaraTelefone(e.target.value))}
                      placeholder="(00) 90000-0000 (opcional)"
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    style={{
                      padding: '8px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#15803d',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    ✓ Confirmar Abertura
                  </button>
                </form>
              )}

              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setFiltroStatus('aberta')}
                  style={{
                    flex: 1,
                    padding: '6px',
                    borderRadius: '8px',
                    border: filtroStatus === 'aberta' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                    background: filtroStatus === 'aberta' ? '#eff6ff' : '#f8fafc',
                    color: filtroStatus === 'aberta' ? '#1d4ed8' : '#64748b',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  🟢 Abertas ({comandas.filter((c) => c.status === 'aberta').length})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroStatus('fechada')}
                  style={{
                    flex: 1,
                    padding: '6px',
                    borderRadius: '8px',
                    border: filtroStatus === 'fechada' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                    background: filtroStatus === 'fechada' ? '#eff6ff' : '#f8fafc',
                    color: filtroStatus === 'fechada' ? '#1d4ed8' : '#64748b',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  ✅ Fechadas ({totalFechadas})
                </button>
              </div>

              {filtroStatus === 'fechada' && totalFechadas > 0 && onLimparComandasFechadas && (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Limpar ${totalFechadas} comanda(s) fechada(s) desta lista?\n\nAs vendas já finalizadas continuam salvas normalmente no Histórico de Vendas.`
                      )
                    ) {
                      onLimparComandasFechadas();
                      setComandaSelecionadaId(null);
                      setVisaoLateral('lista');
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#b91c1c',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  🧹 Limpar Comandas Fechadas ({totalFechadas})
                </button>
              )}

              <form
                role="search"
                autoComplete="off"
                onSubmit={(e) => e.preventDefault()}
                style={{ margin: 0, display: 'flex', width: '100%' }}
              >
                <input
                  type="search"
                  name="filtro_comanda_pesquisa"
                  role="searchbox"
                  aria-autocomplete="none"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="search"
                  enterKeyHint="search"
                  data-form-type="other"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  value={buscaComanda}
                  onChange={(e) => setBuscaComanda(e.target.value)}
                  placeholder="🔍 Buscar comanda por nome ou mesa..."
                  style={{
                    flex: 1,
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    background: '#f8fafc',
                  }}
                />
              </form>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {comandasFiltradas.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 14px', color: '#94a3b8', fontSize: '0.84rem' }}>
                  {filtroStatus === 'aberta'
                    ? 'Nenhuma comanda aberta no momento. Clique em "➕ Abrir Nova Comanda".'
                    : 'Nenhuma comanda fechada registrada.'}
                </div>
              ) : (
                comandasFiltradas.map((cmd) => {
                  const selecionada = comandaAtiva?.id === cmd.id;
                  const falta = Math.max(0, cmd.valorTotal - (cmd.valorPago || 0));
                  return (
                    <div
                      key={cmd.id}
                      onClick={() => {
                        setComandaSelecionadaId(cmd.id);
                        setVisaoLateral('detalhe');
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '11px',
                        border: selecionada ? '2px solid #2563eb' : '1px solid #e2e8f0',
                        background: selecionada ? '#eff6ff' : '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>
                          #{String(cmd.numeroComanda).padStart(2, '0')} • {cmd.nomeCliente}
                        </span>
                        <span style={{ fontWeight: 900, fontSize: '0.9rem', color: '#15803d' }}>
                          R$ {cmd.valorTotal.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem', color: '#64748b' }}>
                        <span>
                          {cmd.mesaOuReferencia ? `${cmd.mesaOuReferencia} • ` : ''}
                          {cmd.itens.reduce((a, b) => a + b.quantidade, 0)} un
                          {(cmd.qtdPessoasDivisao || 1) > 1 ? ` • ÷ ${cmd.qtdPessoasDivisao} pessoas` : ''}
                        </span>
                        {cmd.status === 'aberta' && (cmd.valorPago || 0) > 0 && (
                          <span style={{ color: '#b45309', fontWeight: 700 }}>
                            Falta R$ {falta.toFixed(2).replace('.', ',')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
      )}

          {/* COLUNA DIREITA: DETALHES DA COMANDA ATIVA */}
      {(!modoLateral || visaoLateral === 'detalhe') && (
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflowY: 'auto', padding: '12px', gap: '12px', background: '#f8fafc' }}>
            {modoLateral && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => setVisaoLateral('lista')}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ← Lista de Comandas
                </button>
                {onExpandir && (
                  <button
                    type="button"
                    onClick={onExpandir}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ⛶ Expandir
                  </button>
                )}
              </div>
            )}
            {!comandaAtiva ? (
              <div style={{ textAlign: 'center', padding: '48px 20px', color: '#64748b' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '8px' }}>🧾</div>
                <p style={{ fontWeight: 700, margin: 0 }}>Selecione uma comanda ou abra uma nova para começar.</p>
              </div>
            ) : (
              <>
                {/* CABEÇALHO COMPACTO DA COMANDA */}
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      #{String(comandaAtiva.numeroComanda).padStart(2, '0')} • {comandaAtiva.nomeCliente}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {comandaAtiva.mesaOuReferencia ? `${comandaAtiva.mesaOuReferencia} • ` : ''}
                      {new Date(comandaAtiva.abertaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {comandaAtiva.status === 'aberta' && onAbrirLeitorCamera && (
                      <button
                        type="button"
                        onClick={onAbrirLeitorCamera}
                        title="Bipar produto com a câmera para esta comanda"
                        style={{
                          padding: '6px 9px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#0f172a',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                        }}
                      >
                        📷 Bipar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleImprimirComanda}
                      title="Imprimir conferência da comanda"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#0284c7',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                    >
                      🖨️ Imprimir
                    </button>
                    {comandaAtiva.status === 'aberta' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Cancelar a comanda de ${comandaAtiva.nomeCliente}?`)) {
                            onCancelarComanda(comandaAtiva.id);
                            if (modoLateral) {
                              setVisaoLateral('lista');
                            }
                          }
                        }}
                        title="Cancelar comanda"
                        style={{
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        🗑️
                      </button>
                    )}
                    {comandaAtiva.status === 'fechada' && (
                      <>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            background: '#dcfce7',
                            color: '#166534',
                            border: '1px solid #86efac',
                            padding: '4px 8px',
                            borderRadius: '999px',
                          }}
                        >
                          ✅ Finalizada
                        </span>
                        {onLimparComandasFechadas && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remover a comanda fechada #${comandaAtiva.numeroComanda} (${comandaAtiva.nomeCliente}) da lista?\n\nA venda registrada no Histórico de Vendas não será apagada.`
                                )
                              ) {
                                onLimparComandasFechadas(comandaAtiva.id);
                                setComandaSelecionadaId(null);
                                if (modoLateral) setVisaoLateral('lista');
                              }
                            }}
                            title="Remover comanda fechada da lista"
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              fontWeight: 700,
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                            }}
                          >
                            🗑️
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* BUSCA LIMPA PARA ADICIONAR PRODUTO (MOSTRA RESULTADOS SÓ AO DIGITAR) */}
                {comandaAtiva.status === 'aberta' && (
                  <div style={{ position: 'relative' }}>
                    <form
                      role="search"
                      autoComplete="off"
                      onSubmit={(e) => e.preventDefault()}
                      style={{ display: 'flex', gap: '6px', alignItems: 'center', margin: 0 }}
                    >
                      <input
                        type="search"
                        name="filtro_produto_comanda_pesquisa"
                        role="searchbox"
                        aria-autocomplete="none"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        inputMode="search"
                        enterKeyHint="search"
                        data-form-type="other"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        value={buscaProduto}
                        onChange={(e) => setBuscaProduto(e.target.value)}
                        placeholder="🔍 Adicionar produto (nome ou código)..."
                        style={{
                          flex: 1,
                          padding: '9px 12px',
                          borderRadius: '10px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: '0.84rem',
                          boxSizing: 'border-box',
                        }}
                      />
                      {buscaProduto.trim() && (
                        <button
                          type="button"
                          onClick={() => setBuscaProduto('')}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#64748b',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </form>

                    {buscaProduto.trim().length > 0 && (
                      <div
                        style={{
                          marginTop: '6px',
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          borderRadius: '10px',
                          maxHeight: '190px',
                          overflowY: 'auto',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        {produtosFiltrados.length === 0 ? (
                          <div style={{ padding: '10px 12px', fontSize: '0.8rem', color: '#94a3b8' }}>
                            Nenhum produto encontrado.
                          </div>
                        ) : (
                          produtosFiltrados.slice(0, 8).map((prod) => (
                            <button
                              key={`${prod.codigo}_${prod.lote || ''}`}
                              type="button"
                              onClick={() => {
                                handleAdicionarProdutoNaComanda(prod);
                                setBuscaProduto('');
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                padding: '8px 12px',
                                border: 'none',
                                borderBottom: '1px solid #f1f5f9',
                                background: '#ffffff',
                                cursor: 'pointer',
                                textAlign: 'left',
                              }}
                            >
                              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {prod.nome}
                              </span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#15803d' }}>
                                  R$ {calcularPrecoComAcrescimoHorario(
                                    prod.preco_venda || 0,
                                    resolverConfigAcrescimoHorario(loja, configDelivery),
                                    prod.codigo
                                  ).precoFinal.toFixed(2).replace('.', ',')}
                                </span>
                                <span style={{ fontSize: '0.9rem', fontWeight: 900, color: '#2563eb' }}>+</span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ITENS CONSUMIDOS */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Itens ({comandaAtiva.itens.length})
                  </div>
                  {comandaAtiva.itens.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8', padding: '8px 0' }}>
                      Use a busca acima para lançar produtos nesta comanda.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {comandaAtiva.itens.map((it) => {
                        const horaLimpa = it.adicionadoEm?.includes('T')
                          ? new Date(it.adicionadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                          : it.adicionadoEm;
                        return (
                          <div
                            key={it.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              padding: '6px 0',
                              borderBottom: '1px solid #f1f5f9',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>{it.nome}</div>
                              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                R$ {Number(it.preco_unitario || 0).toFixed(2).replace('.', ',')} un{horaLimpa ? ` • ${horaLimpa}` : ''}
                              </div>
                            </div>
                            {comandaAtiva.status === 'aberta' ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <button
                                  type="button"
                                  onClick={() => handleAlterarQtdItem(it.id, -1)}
                                  style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
                                >
                                  -
                                </button>
                                <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 800, fontSize: '0.82rem' }}>{it.quantidade}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAlterarQtdItem(it.id, 1)}
                                  style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>{it.quantidade}x</span>
                            )}
                            <div style={{ minWidth: '68px', textAlign: 'right', fontWeight: 800, fontSize: '0.84rem', color: '#0f172a' }}>
                              R$ {Number(it.subtotal || 0).toFixed(2).replace('.', ',')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* PAGAMENTOS JÁ REGISTRADOS (SÓ QUANDO HOUVER) */}
                {comandaAtiva.pagamentos && comandaAtiva.pagamentos.length > 0 && (
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '8px 12px', fontSize: '0.75rem' }}>
                    <div style={{ fontWeight: 800, color: '#166534', marginBottom: '4px' }}>Pagamentos parciais</div>
                    {comandaAtiva.pagamentos.map((p) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#14532d' }}>
                        <span>
                          {p.pagador ? `${p.pagador} • ` : ''}
                          {p.formaPagamento.toUpperCase()} ({p.hora})
                        </span>
                        <b>R$ {Number(p.valor || 0).toFixed(2).replace('.', ',')}</b>
                      </div>
                    ))}
                  </div>
                )}

                {/* RESUMO, DIVISÃO POR PESSOAS & FECHAMENTO UNIFICADO */}
                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* TOTAL + DESCONTO + DIVISÃO COMPACTA */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>
                        {(comandaAtiva.valorPago || 0) > 0
                          ? `Total R$ ${Number(comandaAtiva.valorTotal || 0).toFixed(2).replace('.', ',')} • Pago R$ ${Number(comandaAtiva.valorPago || 0).toFixed(2).replace('.', ',')}`
                          : 'Total da Comanda'}
                      </div>
                      {(comandaAtiva.desconto || 0) > 0 && (
                        <div style={{ fontSize: '0.72rem', color: '#15803d', fontWeight: 700 }}>
                          Subtotal R$ {subtotalComandaBruto.toFixed(2).replace('.', ',')} • Desconto -R$ {(comandaAtiva.desconto || 0).toFixed(2).replace('.', ',')}
                        </div>
                      )}
                      <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                        R$ {saldoRestante.toFixed(2).replace('.', ',')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {comandaAtiva.status === 'aberta' && podeDarDesconto && comandaAtiva.itens.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setDescontoAberto((v) => !v)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '7px',
                              border: (comandaAtiva.desconto || 0) > 0 || descontoAberto ? '1.5px solid #16a34a' : '1px solid #cbd5e1',
                              background: (comandaAtiva.desconto || 0) > 0 || descontoAberto ? '#ecfdf5' : '#f8fafc',
                              color: (comandaAtiva.desconto || 0) > 0 || descontoAberto ? '#15803d' : '#334155',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                            title="Aplicar desconto na comanda"
                          >
                            🏷️ Desconto
                          </button>
                        )}
                        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>👥 Dividir:</span>
                        <button
                          type="button"
                          onClick={() => handleAlterarDivisaoPessoas(Math.max(1, pessoasDivisao - 1))}
                          style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
                        >
                          -
                        </button>
                        <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 800, fontSize: '0.84rem', color: '#1d4ed8' }}>
                          {pessoasDivisao}x
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAlterarDivisaoPessoas(pessoasDivisao + 1)}
                          style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 800, cursor: 'pointer' }}
                        >
                          +
                        </button>
                      </div>
                      {pessoasDivisao > 1 && (
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1d4ed8' }}>
                          R$ {valorPorPessoaTotal.toFixed(2).replace('.', ',')} / pessoa
                        </div>
                      )}
                    </div>
                  </div>

                  {comandaAtiva.status === 'aberta' && podeDarDesconto && descontoAberto && (
                    <div
                      style={{
                        background: !validacaoDescontoComanda.valido ? '#fef2f2' : '#f0fdf4',
                        border: `1px solid ${!validacaoDescontoComanda.valido ? '#fecaca' : '#bbf7d0'}`,
                        borderRadius: '9px',
                        padding: '9px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0f172a' }}>
                          🏷️ Desconto na Comanda
                        </span>
                        <div style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: '6px', padding: '2px' }}>
                          <button
                            type="button"
                            onClick={() => setTipoDesconto('valor')}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '5px',
                              border: 'none',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: tipoDesconto === 'valor' ? '#0f172a' : 'transparent',
                              color: tipoDesconto === 'valor' ? '#ffffff' : '#475569',
                            }}
                          >
                            R$
                          </button>
                          <button
                            type="button"
                            onClick={() => setTipoDesconto('percentual')}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '5px',
                              border: 'none',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: tipoDesconto === 'percentual' ? '#0f172a' : 'transparent',
                              color: tipoDesconto === 'percentual' ? '#ffffff' : '#475569',
                            }}
                          >
                            %
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={tipoDesconto === 'percentual' ? 'Ex: 10%' : 'Ex: 5,00'}
                          value={descontoInput}
                          onChange={(e) => setDescontoInput(sanitizarEntradaDecimal(e.target.value, false))}
                          style={{
                            flex: 1,
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: `1px solid ${!validacaoDescontoComanda.valido ? '#ef4444' : '#cbd5e1'}`,
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            background: '#ffffff',
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleAplicarDescontoComanda}
                          disabled={!validacaoDescontoComanda.valido}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '7px',
                            border: 'none',
                            background: validacaoDescontoComanda.valido ? '#16a34a' : '#94a3b8',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.75rem',
                            cursor: validacaoDescontoComanda.valido ? 'pointer' : 'not-allowed',
                          }}
                        >
                          Aplicar
                        </button>
                        {(comandaAtiva.desconto || 0) > 0 && (
                          <button
                            type="button"
                            onClick={handleRemoverDescontoComanda}
                            style={{
                              padding: '6px 9px',
                              borderRadius: '7px',
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              fontWeight: 700,
                              fontSize: '0.74rem',
                              cursor: 'pointer',
                            }}
                          >
                            Remover
                          </button>
                        )}
                      </div>

                      {!validacaoDescontoComanda.valido && validacaoDescontoComanda.erro ? (
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#dc2626' }}>
                          🚫 {validacaoDescontoComanda.erro}
                        </div>
                      ) : validacaoDescontoComanda.calculo.descontoAplicado > 0 ? (
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#15803d' }}>
                          Desconto: -R$ {validacaoDescontoComanda.calculo.descontoAplicado.toFixed(2).replace('.', ',')} • Total final: R$ {validacaoDescontoComanda.calculo.valorFinal.toFixed(2).replace('.', ',')}
                          {validacaoDescontoComanda.exigeConfirmacao
                            ? ` (acima de ${LIMITE_CONFIRMACAO_DESCONTO_PERCENTUAL}% — pedirá confirmação)`
                            : ''}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {comandaAtiva.status === 'aberta' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '4px' }}>
                        {FORMAS_PAGAMENTO.map((fp) => (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() => setFormaPagamento(fp.id)}
                            style={{
                              padding: '7px 3px',
                              borderRadius: '8px',
                              border: formaPagamento === fp.id ? '2px solid #16a34a' : '1px solid #cbd5e1',
                              background: formaPagamento === fp.id ? '#dcfce7' : '#f8fafc',
                              color: formaPagamento === fp.id ? '#166534' : '#334155',
                              fontWeight: 700,
                              fontSize: '0.7rem',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {fp.icon} {fp.label}
                          </button>
                        ))}
                      </div>

                      {formaPagamento === 'fiado' && (
                        <div
                          style={{
                            background: '#fffbeb',
                            border: '1px solid #fde68a',
                            borderRadius: '9px',
                            padding: '9px 10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#92400e' }}>
                              📒 Lançar na Caderneta (Fiado)
                            </span>
                            {onAbrirCadastroDevedor && (
                              <button
                                type="button"
                                onClick={onAbrirCadastroDevedor}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#0284c7',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  padding: 0,
                                  textDecoration: 'underline',
                                }}
                              >
                                + Gerenciar Caderneta
                              </button>
                            )}
                          </div>
                          <select
                            value={clienteFiadoId}
                            onChange={(e) => setClienteFiadoId(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '7px 9px',
                              borderRadius: '8px',
                              border: '1px solid #fcd34d',
                              background: '#ffffff',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              color: '#0f172a',
                            }}
                          >
                            <option value="">-- Selecione o cliente na Caderneta --</option>
                            {clientesDevedores.map((cli) => (
                              <option key={cli.id} value={cli.id}>
                                {cli.nome} (Saldo atual: R$ {Number(cli.saldoDevedorTotal || 0).toFixed(2).replace('.', ',')})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {mostrarPagParcial && (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <input
                            type="text"
                            value={nomePagador}
                            onChange={(e) => setNomePagador(e.target.value)}
                            placeholder="Nome de quem paga (opcional)"
                            style={{ flex: '1 1 130px', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.78rem' }}
                          />
                          <input
                            type="text"
                            value={valorPagamentoStr}
                            onChange={(e) => setValorPagamentoStr(e.target.value)}
                            placeholder={`Valor (padrão ${saldoRestante.toFixed(2).replace('.', ',')})`}
                            style={{ flex: '1 1 110px', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.78rem', fontWeight: 700 }}
                          />
                        </div>
                      )}

                      {formaPagamento === 'pix' && (
                        <>
                          {pixOnlineConfigurado && valorPixCobrarDisplay > 0 && (
                            <CobrancaPixOnlineBox
                              lojaId={loja?.id}
                              configPixOnline={configPixOnline}
                              valor={valorPixCobrarDisplay}
                              descricao={`Comanda #${comandaAtiva.numeroComanda} - ${comandaAtiva.nomeCliente}`}
                              origem="comanda"
                              bloqueado={!sessaoCaixaAberta}
                              compacto={modoLateral}
                              displayHabilitado={displayHabilitado}
                              usarNuvemDisplay={usarNuvemDisplay}
                              nomeDisplay={nomeDisplay}
                              onAbrirConfigPixOnline={onAbrirConfigPixOnline}
                              onPagamentoAprovado={() => {
                                handleRegistrarPagamentoRef.current();
                              }}
                            />
                          )}
                          {!pixOnlinePronto && (
                            <PixQrCodeBox
                              chavePix={chavePix}
                              nomeLoja={loja?.nome}
                              cidadeLoja={loja?.cidade}
                              valor={saldoRestante}
                              compacto
                            />
                          )}
                        </>
                      )}

                      {loja?.configFiscal?.habilitado && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', background: '#eff6ff', padding: '6px 10px', borderRadius: '8px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, color: '#1e3a8a', cursor: 'pointer' }}>
                            <input type="checkbox" checked={emitirNfce} onChange={(e) => setEmitirNfce(e.target.checked)} />
                            <span>🧾 Emitir NFC-e ao quitar</span>
                          </label>
                          {emitirNfce && (
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={18}
                              value={cpfNaNota}
                              onChange={(e) => setCpfNaNota(mascaraCpfCnpj(e.target.value))}
                              placeholder="CPF/CNPJ na nota (opcional)"
                              style={{ flex: 1, minWidth: '140px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #bfdbfe', fontSize: '0.75rem' }}
                            />
                          )}
                        </div>
                      )}

                      {valorPixCobrarDisplay > 0 && (
                        <CobrancaMaquininhaBox
                          lojaId={loja?.id}
                          configMaquininha={configMaquininha}
                          formaPagamento={formaPagamento}
                          valor={valorPixCobrarDisplay}
                          descricao={`Comanda #${comandaAtiva.numeroComanda} - ${comandaAtiva.nomeCliente}`}
                          nomeExibicao={nomeDisplay}
                          bloqueado={!sessaoCaixaAberta}
                          compacto={modoLateral}
                          onAbrirConfigMaquininha={onAbrirConfigMaquininha}
                          onPagamentoAprovado={() => {
                            handleRegistrarPagamentoRef.current();
                          }}
                        />
                      )}

                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        {pessoasDivisao > 1 && (() => {
                          const valorUmaParte = Number(Math.min(saldoRestante, valorPorPessoaTotal).toFixed(2));
                          return (
                          <button
                            type="button"
                            onClick={() => {
                              setValorPagamentoStr(valorUmaParte.toFixed(2).replace('.', ','));
                              setMostrarPagParcial(true);
                            }}
                            style={{
                              padding: '10px 10px',
                              borderRadius: '9px',
                              border: '1px solid #93c5fd',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              fontWeight: 800,
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            1 Parte (R$ {valorUmaParte.toFixed(2).replace('.', ',')})
                          </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={handleRegistrarPagamento}
                          style={{
                            flex: 1,
                            padding: '10px 12px',
                            borderRadius: '9px',
                            border: 'none',
                            background: '#16a34a',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                          }}
                        >
                          ✅ {valorPagamentoStr.trim() ? 'Receber Valor' : `Fechar Comanda (R$ ${saldoRestante.toFixed(2).replace('.', ',')})`}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setMostrarPagParcial((v) => !v)}
                        style={{
                          alignSelf: 'center',
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0,
                          textDecoration: 'underline',
                        }}
                      >
                        {mostrarPagParcial ? 'Ocultar pagamento parcial' : 'Informar pagamento parcial / nome do pagador'}
                      </button>
                    </>
                  )}
                </div>

                {/* ÁREA OCULTA PARA IMPRESSÃO TÉRMICA DA COMANDA */}
                <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
                  <div ref={comandaPrintRef} style={{ width: larguraBobina === '58mm' ? '260px' : '320px', fontFamily: 'monospace', fontSize: '12px', color: '#000' }}>
                    <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '14px' }}>{loja?.nome || 'ESTABELECIMENTO'}</div>
                    <div style={{ textAlign: 'center', marginBottom: '6px' }}>CONFERÊNCIA DE COMANDA</div>
                    <hr />
                    <div><b>COMANDA:</b> #{String(comandaAtiva.numeroComanda).padStart(2, '0')}</div>
                    <div><b>CLIENTE:</b> {comandaAtiva.nomeCliente}</div>
                    {comandaAtiva.mesaOuReferencia && <div><b>MESA/REF:</b> {comandaAtiva.mesaOuReferencia}</div>}
                    <div><b>ABERTURA:</b> {new Date(comandaAtiva.abertaEm).toLocaleString('pt-BR')}</div>
                    <hr />
                    {comandaAtiva.itens.map((it) => (
                      <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span>{it.quantidade}x {it.nome}</span>
                        <span>R$ {Number(it.subtotal || 0).toFixed(2)}</span>
                      </div>
                    ))}
                    <hr />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '14px' }}>
                      <span>TOTAL:</span>
                      <span>R$ {Number(comandaAtiva.valorTotal || 0).toFixed(2)}</span>
                    </div>
                    {(comandaAtiva.valorPago || 0) > 0 && (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>JÁ PAGO:</span>
                          <span>R$ {(comandaAtiva.valorPago || 0).toFixed(2)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                          <span>RESTANTE:</span>
                          <span>R$ {saldoRestante.toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    {pessoasDivisao > 1 && (
                      <div style={{ marginTop: '6px', fontWeight: 'bold', textAlign: 'center' }}>
                        DIVISÃO P/ {pessoasDivisao} PESSOAS: R$ {valorPorPessoaTotal.toFixed(2)} / pessoa
                      </div>
                    )}
                    <hr />
                    <div style={{ textAlign: 'center', fontSize: '10px' }}>Documento sem valor fiscal</div>
                  </div>
                </div>
              </>
            )}
          </div>
      )}
    </div>
  );
};

export const ComandasModal: React.FC<ComandasModalProps> = ({
  visivel,
  onFechar,
  ...panelProps
}) => {
  const voltarInternoRef = useRef<(() => boolean) | null>(null);
  const handleVoltarOuFechar = () => {
    if (voltarInternoRef.current?.()) return;
    onFechar();
  };

  useVoltarHierarquico(visivel, handleVoltarOuFechar);

  if (!visivel) return null;

  const totalAbertas = panelProps.comandas.filter((c) => c.status === 'aberta').length;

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
        if (e.target === e.currentTarget) handleVoltarOuFechar();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1120px',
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
            background: 'linear-gradient(135deg, #0f172a 0%, #1e40af 100%)',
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
              <span>🧾</span>
              <span>Comandas & Mesas (Consumo Local)</span>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  background: '#22c55e',
                  color: '#ffffff',
                  padding: '2px 8px',
                  borderRadius: '999px',
                }}
              >
                {totalAbertas} abertas
              </span>
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: '#cbd5e1' }}>
              Lance produtos no nome do cliente, divida a conta por pessoas, imprima a comanda e dê baixa ao fechar.
            </p>
          </div>
          <button
            type="button"
            onClick={handleVoltarOuFechar}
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

        <ComandasPanel {...panelProps} modoLateral={false} voltarInternoRef={voltarInternoRef} />
      </div>
    </div>
  );
};
