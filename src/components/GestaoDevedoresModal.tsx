import React, { useState, useEffect, useRef, useMemo } from 'react';
import { BrowserMultiFormatReader } from '@zxing/library';
import {
  obterStreamCameraOtimizado,
  prepararVideoElement,
  criarLeitorZXing,
  capturarRecorteCentroVideo,
  decodificarCanvasComRotacao,
  alternarLanternaCamera,
} from '../lib/barcodeScanner';
import { tocarBeepCaixa } from '../lib/soundUtils';
import { obterDataLocalISO } from '../lib/dateUtils';
import { processarCodigoBarraBalanca } from '../lib/balancaUtils';
import { correspondeBusca } from '../utils/buscaUtils';
import {
  ClienteDevedor,
  CompraFiado,
  CompraFiadoItem,
  PagamentoFiado,
  ItemEstoque,
  ProdutoCatalogo,
} from '../types';
import { mascaraTelefone, mascaraCpfCnpj } from '../lib/mascaras';
import { imprimirCupomTermico } from '../utils/impressaoTermica';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import {
  Search,
  Users,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  DollarSign,
  Pencil,
  Trash2,
  Phone,
  MessageCircle,
  LayoutGrid,
  List,
  Plus,
  X,
  ArrowUpDown,
  ArrowLeft,
} from 'lucide-react';

interface GestaoDevedoresModalProps {
  visivel: boolean;
  onFechar: () => void;
  clientes: ClienteDevedor[];
  lojaId: string;
  nomeLoja: string;
  operadorAtualNome: string;
  estoque?: ItemEstoque[];
  catalogoGlobal?: ProdutoCatalogo[];
  onSalvarCliente: (cliente: ClienteDevedor) => void;
  onExcluirCliente: (clienteId: string) => void;
  onRegistrarPagamento: (
    clienteId: string,
    valor: number,
    formaPagamento: 'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito',
    observacao?: string
  ) => void;
  onLancarCompraFiado?: (
    clienteId: string,
    novaCompra: CompraFiado
  ) => void;
}

export const GestaoDevedoresModal: React.FC<GestaoDevedoresModalProps> = ({
  visivel,
  onFechar,
  clientes = [],
  lojaId = '',
  nomeLoja = '',
  operadorAtualNome = '',
  estoque = [],
  catalogoGlobal = [],
  onSalvarCliente,
  onExcluirCliente,
  onRegistrarPagamento,
  onLancarCompraFiado,
}) => {
  const listaClientes = clientes || [];

  // Estados principais
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'pendentes' | 'acima_limite' | 'quitados'>('pendentes');
  const [ordenacaoClientes, setOrdenacaoClientes] = useState<'nome' | 'maior_divida' | 'menor_divida' | 'limite'>('nome');
  const [modoVisualizacao, setModoVisualizacao] = useState<'cards' | 'lista'>('cards');
  const [clienteSelecionado, setClienteSelecionado] = useState<ClienteDevedor | null>(null);
  const reciboPrintRef = useRef<HTMLDivElement | null>(null);

  // Mantém cliente selecionado em sincronia automática com a lista atualizada
  useEffect(() => {
    if (clienteSelecionado) {
      const atual = clientes.find((c) => c.id === clienteSelecionado.id);
      if (atual) {
        setClienteSelecionado(atual);
      }
    }
  }, [clientes]);

  // Modal de cadastro/edição de cliente
  const [modalNovoCliente, setModalNovoCliente] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<ClienteDevedor | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formTelefone, setFormTelefone] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formEndereco, setFormEndereco] = useState('');
  const [formLimite, setFormLimite] = useState('');
  const [formObservacoes, setFormObservacoes] = useState('');
  const [erroForm, setErroForm] = useState('');

  // Modal de abate de dívida (pagamento)
  const [modalPagamento, setModalPagamento] = useState(false);
  const [valorAbatimento, setValorAbatimento] = useState('');
  const [formaPagamento, setFormaPagamento] = useState<'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito'>('dinheiro');
  const [obsPagamento, setObsPagamento] = useState('');
  const [erroPagamento, setErroPagamento] = useState('');

  // Modal de lançamento de compra avulsa / manual na retaguarda / caderneta
  const [modalNovaCompra, setModalNovaCompra] = useState(false);
  const [valorNovaCompra, setValorNovaCompra] = useState('');
  const [descricaoNovaCompra, setDescricaoNovaCompra] = useState('');
  const [dataNovaCompra, setDataNovaCompra] = useState(obterDataLocalISO());
  const [obsNovaCompra, setObsNovaCompra] = useState('');
  const [erroNovaCompra, setErroNovaCompra] = useState('');

  // Itens da compra avulsa / caderneta (Lista de Produtos & Bipagem Contínua)
  const [itensNovaCompra, setItensNovaCompra] = useState<CompraFiadoItem[]>([]);
  const [buscaProdutoCompra, setBuscaProdutoCompra] = useState('');
  const [cameraScannerAtiva, setCameraScannerAtiva] = useState(false);
  const [cameraCarregando, setCameraCarregando] = useState(false);
  const [erroCamera, setErroCamera] = useState('');
  const [lanternaAtiva, setLanternaAtiva] = useState(false);
  const [modoCamera, setModoCamera] = useState<'environment' | 'user'>('environment');

  // Edição / exclusão de compra fiado já lançada
  const [compraEditando, setCompraEditando] = useState<CompraFiado | null>(null);
  const [itensEditandoCompra, setItensEditandoCompra] = useState<CompraFiadoItem[]>([]);
  const [buscaProdutoEdicao, setBuscaProdutoEdicao] = useState('');
  const [indiceItemTroca, setIndiceItemTroca] = useState<number | null>(null);
  const [novoItemDescEdicao, setNovoItemDescEdicao] = useState('');
  const [novoItemValorEdicao, setNovoItemValorEdicao] = useState('');
  const [novoItemQtdEdicao, setNovoItemQtdEdicao] = useState('1');

  const abrirEdicaoCompraFiado = (compra: CompraFiado) => {
    setCompraEditando(compra);
    const itensBase: CompraFiadoItem[] =
      compra.itens && compra.itens.length > 0
        ? compra.itens.map((it) => ({ ...it }))
        : [
            {
              codigo: 'AVULSO',
              nome: 'Compra no Fiado',
              quantidade: 1,
              preco_unitario: Number(compra.valorTotal || 0),
              subtotal: Number(compra.valorTotal || 0),
            },
          ];
    setItensEditandoCompra(itensBase);
    setBuscaProdutoEdicao('');
    setIndiceItemTroca(null);
    setNovoItemDescEdicao('');
    setNovoItemValorEdicao('');
    setNovoItemQtdEdicao('1');
  };

  const salvarEdicaoCompraFiado = () => {
    if (!clienteSelecionado || !compraEditando) return;
    const itensValidos = itensEditandoCompra
      .filter((it) => it.nome.trim() && Number(it.quantidade) > 0 && Number(it.preco_unitario) >= 0)
      .map((it) => {
        const qtd = Number(it.quantidade) || 1;
        const unit = Number(it.preco_unitario) || 0;
        return {
          ...it,
          nome: it.nome.trim(),
          quantidade: qtd,
          preco_unitario: unit,
          subtotal: Number((qtd * unit).toFixed(2)),
        };
      });

    if (itensValidos.length === 0) {
      alert('Deixe pelo menos 1 item válido na compra ou use o botão Excluir no card para apagar a venda inteira.');
      return;
    }

    const novoTotal = Number(itensValidos.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2));
    const valorPagoAtual = Number(compraEditando.valorPago || 0);
    const valorPagoAjustado = Number(Math.min(valorPagoAtual, novoTotal).toFixed(2));
    const novoSaldoRestante = Number(Math.max(0, novoTotal - valorPagoAjustado).toFixed(2));
    const novoStatus: CompraFiado['status'] =
      novoSaldoRestante <= 0.009 ? 'quitada' : valorPagoAjustado > 0 ? 'parcial' : 'pendente';

    const novasCompras = (clienteSelecionado.compras || []).map((c) =>
      c.id === compraEditando.id
        ? {
            ...c,
            itens: itensValidos,
            valorTotal: novoTotal,
            valorPago: valorPagoAjustado,
            saldoRestante: novoSaldoRestante,
            status: novoStatus,
          }
        : c
    );

    const novoSaldoDevedorTotal = Number(
      novasCompras.reduce((acc, c) => acc + Math.max(0, Number(c.saldoRestante || 0)), 0).toFixed(2)
    );

    const clienteAtualizado: ClienteDevedor = {
      ...clienteSelecionado,
      compras: novasCompras,
      saldoDevedorTotal: novoSaldoDevedorTotal,
    };

    onSalvarCliente(clienteAtualizado);
    setClienteSelecionado(clienteAtualizado);
    setCompraEditando(null);
  };

  const excluirCompraFiado = (compra: CompraFiado) => {
    if (!clienteSelecionado) return;
    if (
      !window.confirm(
        `Deseja remover a Compra #${compra.id.slice(-6)} (R$ ${Number(compra.valorTotal || 0)
          .toFixed(2)
          .replace('.', ',')}) da conta de ${clienteSelecionado.nome}?`
      )
    ) {
      return;
    }
    const novasCompras = (clienteSelecionado.compras || []).filter((c) => c.id !== compra.id);
    const novoSaldoDevedorTotal = Number(
      novasCompras.reduce((acc, c) => acc + Math.max(0, Number(c.saldoRestante || 0)), 0).toFixed(2)
    );
    const clienteAtualizado: ClienteDevedor = {
      ...clienteSelecionado,
      compras: novasCompras,
      saldoDevedorTotal: novoSaldoDevedorTotal,
    };
    onSalvarCliente(clienteAtualizado);
    setClienteSelecionado(clienteAtualizado);
  };
  const [ultimoItemBipado, setUltimoItemBipado] = useState<{
    nome: string;
    preco: number;
    quantidade: number;
  } | null>(null);

  // Modal para adicionar item do estoque ou balcão/pesável
  const [modalItemManual, setModalItemManual] = useState(false);
  const [manualNome, setManualNome] = useState('');
  const [manualQtd, setManualQtd] = useState('1');
  const [manualPreco, setManualPreco] = useState('');
  const [buscaEstoqueModal, setBuscaEstoqueModal] = useState('');
  const [itemManualSelecionadoEstoque, setItemManualSelecionadoEstoque] = useState<ItemEstoque | null>(null);

  // Filtro de produtos do estoque para o modal de Item Balcão
  const produtosEstoqueModal = useMemo(() => {
    const lista = estoque || [];
    if (!buscaEstoqueModal.trim()) {
      return lista.slice(0, 10);
    }
    const termo = buscaEstoqueModal.toLowerCase().trim();
    return lista.filter((e) => correspondeBusca(termo, e.nome, e.codigo, e.codigo_barras, e.marca)).slice(0, 20);
  }, [buscaEstoqueModal, estoque]);

  // Refs de Câmera e Barcode Scanner
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const frameScanIntervalRef = useRef<any>(null);
  const ultimoCodigoLidoRef = useRef<{ codigo: string; timestamp: number }>({ codigo: '', timestamp: 0 });

  // Compra expandida no extrato
  const [compraExpandidaId, setCompraExpandidaId] = useState<string | null>(null);

  // Recibo/Comprovante de Pagamento para visualização/impressão
  const [reciboVisualizar, setReciboVisualizar] = useState<{ cliente: ClienteDevedor; pagamento: PagamentoFiado } | null>(null);

  // Aba ativa na ficha do cliente
  const [abaFicha, setAbaFicha] = useState<'compras' | 'pagamentos'>('compras');

  // Helpers de formatação e ações compartilhadas da lista de fiado
  const formatarMoedaBr = (valor: number): string =>
    `R$ ${Number(valor || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const obterIniciaisCliente = (nome: string): string => {
    const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'CL';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  };

  const handleAbrirAbatimentoRapido = (cliente: ClienteDevedor) => {
    setClienteSelecionado(cliente);
    setValorAbatimento('');
    setObsPagamento('');
    setErroPagamento('');
    setModalPagamento(true);
  };

  const handleConfirmarExclusaoCliente = (cliente: ClienteDevedor) => {
    if ((cliente.saldoDevedorTotal || 0) > 0) {
      alert(
        `Não é possível excluir o cliente ${cliente.nome} pois ele possui saldo devedor pendente de ${formatarMoedaBr(cliente.saldoDevedorTotal || 0)}.`
      );
      return;
    }
    if (confirm(`Deseja realmente excluir o cliente ${cliente.nome}?`)) {
      onExcluirCliente(cliente.id);
    }
  };

  const obterDadosVisuaisCliente = (cliente: ClienteDevedor) => {
    const saldo = Number(cliente.saldoDevedorTotal || 0);
    const limite = Number(cliente.limiteFiado || 0);
    const emDebito = saldo > 0;
    const acimaLimite = emDebito && limite > 0 && saldo > limite;
    const usoPct = limite > 0 ? Math.round((saldo / limite) * 100) : 0;
    const barraUsoPct = Math.min(100, Math.max(emDebito ? 6 : 0, usoPct));
    const telefoneBr = cliente.telefone ? mascaraTelefone(cliente.telefone) || cliente.telefone : '';

    if (acimaLimite) {
      return {
        saldo,
        limite,
        emDebito,
        acimaLimite,
        usoPct,
        barraUsoPct,
        iniciais: obterIniciaisCliente(cliente.nome),
        telefoneBr,
        corAccent: '#dc2626',
        corValor: '#dc2626',
        corAvatarBg: '#fee2e2',
        corAvatarText: '#991b1b',
        badgeBg: '#fee2e2',
        badgeText: '#991b1b',
        badgeBorder: '#fca5a5',
        labelStatus: 'Acima do limite',
        corBarra: '#dc2626',
        trilhoBarra: '#fee2e2',
      };
    }

    if (emDebito) {
      const pertoLimite = limite > 0 && usoPct >= 80;
      return {
        saldo,
        limite,
        emDebito,
        acimaLimite,
        usoPct,
        barraUsoPct,
        iniciais: obterIniciaisCliente(cliente.nome),
        telefoneBr,
        corAccent: pertoLimite ? '#d97706' : '#f97316',
        corValor: '#dc2626',
        corAvatarBg: '#ffedd5',
        corAvatarText: '#9a3412',
        badgeBg: '#fff7ed',
        badgeText: '#c2410c',
        badgeBorder: '#fed7aa',
        labelStatus: 'Em débito',
        corBarra: pertoLimite ? '#f59e0b' : '#10b981',
        trilhoBarra: '#e2e8f0',
      };
    }

    return {
      saldo,
      limite,
      emDebito,
      acimaLimite,
      usoPct,
      barraUsoPct,
      iniciais: obterIniciaisCliente(cliente.nome),
      telefoneBr,
      corAccent: '#10b981',
      corValor: '#16a34a',
      corAvatarBg: '#dcfce7',
      corAvatarText: '#166534',
      badgeBg: '#dcfce7',
      badgeText: '#166534',
      badgeBorder: '#86efac',
      labelStatus: 'Quitado',
      corBarra: '#10b981',
      trilhoBarra: '#dcfce7',
    };
  };

  // KPI Calculations
  const totalDevedoresComDebito = listaClientes.filter((c) => (c.saldoDevedorTotal || 0) > 0).length;
  const totalQuitados = listaClientes.filter((c) => (c.saldoDevedorTotal || 0) <= 0).length;
  const totalAcimaLimite = listaClientes.filter(
    (c) => (c.limiteFiado || 0) > 0 && (c.saldoDevedorTotal || 0) > (c.limiteFiado || 0)
  ).length;
  const totalDividasAberto = listaClientes.reduce((acc, c) => acc + (c.saldoDevedorTotal || 0), 0);
  const ticketMedioDebito =
    totalDevedoresComDebito > 0 ? totalDividasAberto / totalDevedoresComDebito : 0;

  // Filtragem e ordenação de clientes
  const clientesFiltrados = listaClientes
    .filter((c) => {
      const termo = busca.toLowerCase().trim();
      const termoDigitos = termo.replace(/\D/g, '');
      const bateBusca =
        !termo ||
        c.nome.toLowerCase().includes(termo) ||
        (c.telefone &&
          (c.telefone.includes(termo) ||
            (termoDigitos.length > 0 && c.telefone.replace(/\D/g, '').includes(termoDigitos)))) ||
        (c.cpfOuCnpj &&
          (c.cpfOuCnpj.includes(termo) ||
            (termoDigitos.length > 0 && c.cpfOuCnpj.replace(/\D/g, '').includes(termoDigitos))));

      if (!bateBusca) return false;

      if (filtroStatus === 'pendentes') return (c.saldoDevedorTotal || 0) > 0;
      if (filtroStatus === 'acima_limite') {
        return (c.limiteFiado || 0) > 0 && (c.saldoDevedorTotal || 0) > (c.limiteFiado || 0);
      }
      if (filtroStatus === 'quitados') return (c.saldoDevedorTotal || 0) <= 0;
      return true;
    })
    .sort((a, b) => {
      const sa = Number(a.saldoDevedorTotal || 0);
      const sb = Number(b.saldoDevedorTotal || 0);
      if (ordenacaoClientes === 'maior_divida' && sb !== sa) {
        return sb - sa;
      }
      if (ordenacaoClientes === 'menor_divida' && sa !== sb) {
        return sa - sb;
      }
      if (ordenacaoClientes === 'limite') {
        const la = Number(a.limiteFiado || 0);
        const lb = Number(b.limiteFiado || 0);
        const ra = la > 0 ? sa / la : -1;
        const rb = lb > 0 ? sb / lb : -1;
        if (rb !== ra) return rb - ra;
        if (sb !== sa) return sb - sa;
      }
      return (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' });
    });

  // Abrir modal de novo cliente ou editar
  const handleAbrirModalCadastro = (cliente?: ClienteDevedor) => {
    if (cliente) {
      setClienteEditando(cliente);
      setFormNome(cliente.nome);
      setFormTelefone(cliente.telefone || '');
      setFormCpf(cliente.cpfOuCnpj || '');
      setFormEndereco(cliente.endereco || '');
      setFormLimite(cliente.limiteFiado ? cliente.limiteFiado.toString() : '');
      setFormObservacoes(cliente.observacoes || '');
    } else {
      setClienteEditando(null);
      setFormNome('');
      setFormTelefone('');
      setFormCpf('');
      setFormEndereco('');
      setFormLimite('');
      setFormObservacoes('');
    }
    setErroForm('');
    setModalNovoCliente(true);
  };

  // Salvar Cliente
  const handleSalvarClienteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNome.trim()) {
      setErroForm('Por favor, informe o nome do cliente.');
      return;
    }

    const hoje = obterDataLocalISO();
    const limiteNum = formLimite ? parseFloat(formLimite.replace(',', '.')) || 0 : 0;

    const clienteNovoOuEditado: ClienteDevedor = {
      id: clienteEditando ? clienteEditando.id : `cli_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      lojaId,
      nome: formNome.trim(),
      telefone: formTelefone.trim() || undefined,
      cpfOuCnpj: formCpf.trim() || undefined,
      endereco: formEndereco.trim() || undefined,
      limiteFiado: limiteNum > 0 ? limiteNum : undefined,
      observacoes: formObservacoes.trim() || undefined,
      dataCadastro: clienteEditando ? clienteEditando.dataCadastro : hoje,
      saldoDevedorTotal: clienteEditando ? clienteEditando.saldoDevedorTotal : 0,
      compras: clienteEditando ? clienteEditando.compras : [],
      pagamentos: clienteEditando ? clienteEditando.pagamentos : [],
      ativo: true,
    };

    onSalvarCliente(clienteNovoOuEditado);
    if (clienteSelecionado && clienteSelecionado.id === clienteNovoOuEditado.id) {
      setClienteSelecionado(clienteNovoOuEditado);
    }
    setModalNovoCliente(false);
  };

  // Confirmar Abatimento de Dívida
  const handleConfirmarPagamento = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteSelecionado) return;

    const valor = parseFloat(valorAbatimento.replace(',', '.'));
    if (isNaN(valor) || valor <= 0) {
      setErroPagamento('Informe um valor válido maior que R$ 0,00');
      return;
    }

    if (valor > clienteSelecionado.saldoDevedorTotal + 0.01) {
      setErroPagamento(`O valor informado (R$ ${valor.toFixed(2)}) é maior que o saldo devedor atual (R$ ${clienteSelecionado.saldoDevedorTotal.toFixed(2)}).`);
      return;
    }

    const novoSaldo = Math.max(0, Number(((clienteSelecionado.saldoDevedorTotal || 0) - valor).toFixed(2)));
    setClienteSelecionado({
      ...clienteSelecionado,
      saldoDevedorTotal: novoSaldo,
    });

    onRegistrarPagamento(clienteSelecionado.id, valor, formaPagamento, obsPagamento);

    setModalPagamento(false);
    setValorAbatimento('');
    setObsPagamento('');
    setErroPagamento('');
  };

  // ================= CONTROLE DE CÂMERA & LEITOR DE CÓDIGO DE BARRAS =================
  const pararCamera = () => {
    if (frameScanIntervalRef.current) {
      clearInterval(frameScanIntervalRef.current);
      frameScanIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {}
      });
      mediaStreamRef.current = null;
    }
    if (codeReaderRef.current) {
      try {
        codeReaderRef.current.reset();
      } catch (e) {}
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch (e) {}
    }
    setLanternaAtiva(false);
    setCameraCarregando(false);
  };

  const iniciarCamera = async () => {
    setCameraCarregando(true);
    setErroCamera('');

    pararCamera();

    try {
      const stream = await obterStreamCameraOtimizado(modoCamera);
      mediaStreamRef.current = stream;

      if (videoRef.current) {
        await prepararVideoElement(videoRef.current, stream);
      }
      setCameraCarregando(false);

      const onDetect = (rawText: string) => {
        if (!rawText) return;
        const cod = rawText.trim();
        const agora = Date.now();

        // Evita ler o mesmo produto repetidamente em menos de 1.3s
        if (
          ultimoCodigoLidoRef.current.codigo === cod &&
          agora - ultimoCodigoLidoRef.current.timestamp < 1300
        ) {
          return;
        }
        if (agora - ultimoCodigoLidoRef.current.timestamp < 500) {
          return;
        }
        ultimoCodigoLidoRef.current = { codigo: cod, timestamp: agora };
        adicionarProdutoPorCodigoOuBip(cod);
      };

      if (!codeReaderRef.current) {
        codeReaderRef.current = criarLeitorZXing();
      }

      if (videoRef.current) {
        try {
          const decodePromise = codeReaderRef.current.decodeFromVideoElementContinuously(
            videoRef.current,
            (result: any) => {
              if (result) {
                const txt = result.getText();
                if (txt) onDetect(txt);
              }
            }
          );
          if (decodePromise && typeof decodePromise.catch === 'function') {
            decodePromise.catch(() => {});
          }
        } catch (e) {}
      }

      // Loop em Canvas com rotação para leitura em múltiplos ângulos
      frameScanIntervalRef.current = setInterval(() => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const cropCanvas = capturarRecorteCentroVideo(videoRef.current);
          if (cropCanvas) {
            const cod = decodificarCanvasComRotacao(cropCanvas);
            if (cod) onDetect(cod);
          }
        } catch (e) {}
      }, 140);

    } catch (err: any) {
      console.error('Erro ao acessar a câmera no módulo devedores:', err);
      setCameraCarregando(false);
      setErroCamera('Não foi possível acessar a câmera do aparelho. Verifique as permissões de vídeo.');
    }
  };

  const alternarLanterna = async () => {
    if (!mediaStreamRef.current) return;
    const novoStatus = !lanternaAtiva;
    const ok = await alternarLanternaCamera(mediaStreamRef.current, novoStatus);
    if (ok) setLanternaAtiva(novoStatus);
  };

  // Ciclo de vida da câmera do scanner
  useEffect(() => {
    if (modalNovaCompra && cameraScannerAtiva) {
      iniciarCamera();
    } else {
      pararCamera();
    }
    return () => {
      pararCamera();
    };
  }, [modalNovaCompra, cameraScannerAtiva, modoCamera]);

  // Adicionar produto pelo código de barras ou bip da câmera
  const adicionarProdutoPorCodigoOuBip = (codigoRaw: string) => {
    const cod = String(codigoRaw || '').trim();
    if (!cod) return;

    tocarBeepCaixa();

    // 1. Procura no estoque local da loja
    const balancaRes = processarCodigoBarraBalanca(cod, estoque || []);
    const pEstoque = balancaRes.isBalanca && balancaRes.itemEncontrado
      ? balancaRes.itemEncontrado
      : (estoque || []).find((e) => {
      const c1 = String(e.codigo || '').trim();
      const c2 = String(e.codigo_barras || '').trim();
      return c1 === cod || c2 === cod;
    });

    // 2. Procura no catálogo global
    const pCat = (catalogoGlobal || []).find((c) => String(c.codigo || '').trim() === cod);

    const codFinal = balancaRes.isBalanca && balancaRes.itemEncontrado ? balancaRes.itemEncontrado.codigo : cod;
    const qtdAdd = balancaRes.isBalanca && (balancaRes.quantidadeCalculada || 0) > 0 ? Number(balancaRes.quantidadeCalculada) : 1;
    const nome = pEstoque?.nome || pCat?.nome || `Produto Cód. ${cod}`;
    const precoUnitario = pEstoque?.preco_venda || pCat?.preco_venda || pCat?.preco || 0;

    setItensNovaCompra((prev) => {
      const idx = prev.findIndex((it) => it.codigo === codFinal);
      if (idx >= 0) {
        const novo = [...prev];
        const novaQtd = Number(((novo[idx].quantidade || 1) + qtdAdd).toFixed(3));
        novo[idx] = {
          ...novo[idx],
          quantidade: novaQtd,
          subtotal: Number((novaQtd * novo[idx].preco_unitario).toFixed(2)),
        };
        setUltimoItemBipado({
          nome: novo[idx].nome,
          preco: novo[idx].preco_unitario,
          quantidade: novaQtd,
        });
        return novo;
      } else {
        const novoItem: CompraFiadoItem = {
          codigo: codFinal,
          nome,
          quantidade: qtdAdd,
          preco_unitario: precoUnitario,
          subtotal: Number((qtdAdd * precoUnitario).toFixed(2)),
        };
        setUltimoItemBipado({
          nome,
          preco: precoUnitario,
          quantidade: qtdAdd,
        });
        return [...prev, novoItem];
      }
    });

    setTimeout(() => {
      setUltimoItemBipado(null);
    }, 2500);
  };

  // Sugestões de produtos do estoque ao digitar
  const sugestoesProdutos = useMemo(() => {
    if (!buscaProdutoCompra.trim() || buscaProdutoCompra.trim().length < 2) return [];
    const termo = buscaProdutoCompra.toLowerCase().trim();
    return (estoque || []).filter((e) => {
      return (
        e.nome.toLowerCase().includes(termo) ||
        e.codigo.toLowerCase().includes(termo) ||
        (e.codigo_barras && e.codigo_barras.toLowerCase().includes(termo)) ||
        (e.marca && e.marca.toLowerCase().includes(termo))
      );
    }).slice(0, 8);
  }, [buscaProdutoCompra, estoque]);

  // Manipulação de itens da compra
  const alterarQtdItem = (index: number, delta: number) => {
    setItensNovaCompra((prev) => {
      const novo = [...prev];
      const item = novo[index];
      if (!item) return prev;
      const novaQtd = item.quantidade + delta;
      if (novaQtd <= 0) {
        novo.splice(index, 1);
      } else {
        novo[index] = {
          ...item,
          quantidade: novaQtd,
          subtotal: Number((novaQtd * item.preco_unitario).toFixed(2)),
        };
      }
      return novo;
    });
  };

  const alterarPrecoItem = (index: number, novoPrecoStr: string) => {
    const precoBruto = parseFloat(novoPrecoStr.replace(',', '.'));
    const preco = Number.isFinite(precoBruto) && precoBruto >= 0 ? precoBruto : 0;
    setItensNovaCompra((prev) => {
      const novo = [...prev];
      if (!novo[index]) return prev;
      novo[index] = {
        ...novo[index],
        preco_unitario: preco,
        subtotal: Number((novo[index].quantidade * preco).toFixed(2)),
      };
      return novo;
    });
  };

  const removerItem = (index: number) => {
    setItensNovaCompra((prev) => prev.filter((_, i) => i !== index));
  };

  // Sincroniza automaticamente o total e a descrição da compra conforme itens são adicionados/alterados
  useEffect(() => {
    if (itensNovaCompra.length > 0) {
      const soma = itensNovaCompra.reduce((acc, it) => acc + (it.subtotal || 0), 0);
      setValorNovaCompra(soma.toFixed(2));
      const resumo = itensNovaCompra.map((it) => `${it.quantidade}x ${it.nome}`).join(', ');
      setDescricaoNovaCompra(resumo);
    }
  }, [itensNovaCompra]);

  // Adicionar item do estoque / balcão à lista de compras
  const handleAdicionarItemManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualNome.trim()) return;
    const qtd = parseFloat(manualQtd.replace(',', '.')) || 1;
    const preco = parseFloat(manualPreco.replace(',', '.')) || 0;
    const sub = Number((qtd * preco).toFixed(2));

    const codigoFinal = itemManualSelecionadoEstoque
      ? itemManualSelecionadoEstoque.codigo
      : `AVULSO_${Date.now()}`;

    const novoItem: CompraFiadoItem = {
      codigo: codigoFinal,
      nome: manualNome.trim(),
      quantidade: qtd,
      preco_unitario: preco,
      subtotal: sub,
    };

    tocarBeepCaixa();
    setItensNovaCompra((prev) => {
      const idx = prev.findIndex((i) => i.codigo === novoItem.codigo && i.nome === novoItem.nome);
      if (idx !== -1) {
        const atual = prev[idx];
        const novaQtd = Number(atual.quantidade) + Number(novoItem.quantidade);
        const novo = [...prev];
        novo[idx] = {
          ...atual,
          quantidade: novaQtd,
          subtotal: Number((novaQtd * atual.preco_unitario).toFixed(2)),
        };
        return novo;
      }
      return [...prev, novoItem];
    });

    setManualNome('');
    setManualQtd('1');
    setManualPreco('');
    setItemManualSelecionadoEstoque(null);
    setBuscaEstoqueModal('');
    setModalItemManual(false);
  };

  const selecionarProdutoEstoqueDireto = (prod: ItemEstoque) => {
    setItemManualSelecionadoEstoque(prod);
    setManualNome(prod.nome);
    setManualPreco(Number(prod.preco_venda || 0).toFixed(2));
  };

  // Abrir Modal de Nova Compra resetando estados
  const handleAbrirNovaCompra = (cliente: ClienteDevedor) => {
    setClienteSelecionado(cliente);
    setItensNovaCompra([]);
    setBuscaProdutoCompra('');
    setCameraScannerAtiva(false);
    setValorNovaCompra('');
    setDescricaoNovaCompra('');
    setObsNovaCompra('');
    setDataNovaCompra(obterDataLocalISO());
    setErroNovaCompra('');
    setModalNovaCompra(true);
  };

  // Confirmar Lançamento de Compra Avulsa / Manual na Retaguarda
  const handleConfirmarNovaCompraManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteSelecionado) return;

    const valor = parseFloat(valorNovaCompra.replace(',', '.'));
    if (isNaN(valor) || valor <= 0) {
      setErroNovaCompra('Informe um valor de compra válido maior que R$ 0,00 ou bipe produtos na lista.');
      return;
    }

    if (
      clienteSelecionado.limiteFiado &&
      clienteSelecionado.limiteFiado > 0 &&
      Number(clienteSelecionado.saldoDevedorTotal || 0) + valor > clienteSelecionado.limiteFiado
    ) {
      const confirmarExcesso = window.confirm(
        `⚠️ ATENÇÃO: Esta compra (R$ ${valor.toFixed(2)}) ultrapassa o limite de fiado de ${clienteSelecionado.nome} (R$ ${Number(clienteSelecionado.limiteFiado).toFixed(2)}).\n\nDeseja autorizar mesmo assim?`
      );
      if (!confirmarExcesso) return;
    }

    const agora = new Date();
    const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dataEscolhida = dataNovaCompra || obterDataLocalISO(agora);

    // Se tiver itens bipados, sincroniza valorTotal com a soma exata dos itens
    const somaItensNovaCompra =
      itensNovaCompra.length > 0
        ? Number(
            itensNovaCompra
              .reduce((acc, it) => acc + Number(it.subtotal ?? Number(it.quantidade || 0) * Number(it.preco_unitario || 0)), 0)
              .toFixed(2)
          )
        : valor;
    const valorFinalCompra = somaItensNovaCompra > 0 ? somaItensNovaCompra : valor;
    const itensFinal: CompraFiadoItem[] =
      itensNovaCompra.length > 0
        ? itensNovaCompra
        : [
            {
              codigo: 'MANUAL_RETAGUARDA',
              nome: descricaoNovaCompra.trim() || 'Compras diversas / Itens da caderneta',
              quantidade: 1,
              preco_unitario: valorFinalCompra,
              subtotal: valorFinalCompra,
            },
          ];

    const novaCompra: CompraFiado = {
      id: `comp_man_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      vendaId: `venda_man_${Date.now()}`,
      data: dataEscolhida,
      hora: horaAtual,
      timestamp: Date.now(),
      valorTotal: valorFinalCompra,
      valorPago: 0,
      saldoRestante: valorFinalCompra,
      operadorNome: operadorAtualNome || 'Administrador do Supermercado',
      status: 'pendente',
      itens: itensFinal,
      ...(obsNovaCompra.trim() ? { observacao: obsNovaCompra.trim() } : {}),
    };

    const novoSaldo = Number(((clienteSelecionado.saldoDevedorTotal || 0) + valorFinalCompra).toFixed(2));
    const comprasAtualizadas = [novaCompra, ...(clienteSelecionado.compras || [])];

    const clienteAtualizado: ClienteDevedor = {
      ...clienteSelecionado,
      saldoDevedorTotal: novoSaldo,
      compras: comprasAtualizadas,
    };

    if (onLancarCompraFiado) {
      onLancarCompraFiado(clienteSelecionado.id, novaCompra);
    } else {
      onSalvarCliente(clienteAtualizado);
    }
    setClienteSelecionado(clienteAtualizado);

    pararCamera();
    setModalNovaCompra(false);
    setItensNovaCompra([]);
    setBuscaProdutoCompra('');
    setCameraScannerAtiva(false);
    setValorNovaCompra('');
    setDescricaoNovaCompra('');
    setObsNovaCompra('');
    setErroNovaCompra('');
  };

  // Gerar mensagem formatada para WhatsApp de cobrança
  const handleEnviarWhatsApp = (cliente: ClienteDevedor) => {
    if (!cliente.telefone) {
      alert('Este cliente não possui telefone/WhatsApp cadastrado.');
      return;
    }

    const numLimpo = cliente.telefone.replace(/\D/g, '');
    const numComDDI = numLimpo.length >= 12 && numLimpo.startsWith('55') ? numLimpo : `55${numLimpo}`;

    const texto = `Olá *${cliente.nome}*! 👋\n\nPassando para informar o resumo da sua caderneta na loja *${nomeLoja}*:\n\n💰 *Saldo Devedor Atual:* R$ ${Number(cliente.saldoDevedorTotal || 0).toFixed(2).replace('.', ',')}\n\nQualquer dúvida sobre os itens ou se desejar realizar o pagamento via PIX, estamos à disposição! Obrigado! 🙏`;

    window.open(`https://wa.me/${numComDDI}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
  };

  const handleVoltarOuFechar = () => {
    if (compraEditando) {
      setCompraEditando(null);
      return;
    }
    if (reciboVisualizar) {
      setReciboVisualizar(null);
      return;
    }
    if (modalItemManual) {
      setModalItemManual(false);
      return;
    }
    if (modalNovaCompra) {
      pararCamera();
      setModalNovaCompra(false);
      return;
    }
    if (modalPagamento) {
      setModalPagamento(false);
      return;
    }
    if (modalNovoCliente) {
      setModalNovoCliente(false);
      return;
    }
    if (clienteSelecionado) {
      setClienteSelecionado(null);
      return;
    }
    onFechar();
  };

  useVoltarHierarquico(visivel, handleVoltarOuFechar);

  if (!visivel) return null;

  const renderBotoesAcaoCliente = (
    cliente: ClienteDevedor,
    emDebito: boolean,
    compacto = false
  ) => {
    const altura = compacto ? '30px' : '32px';
    const tamIcone = compacto ? 13 : 14;
    const tamIconeAcao = compacto ? 30 : 32;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: compacto ? 'flex-end' : 'flex-start',
          gap: '6px',
        }}
      >
        <button
          type="button"
          onClick={() => setClienteSelecionado(cliente)}
          style={{
            flex: compacto ? undefined : 1,
            width: compacto ? '96px' : undefined,
            flexShrink: compacto ? 0 : undefined,
            height: altura,
            padding: compacto ? 0 : '0 10px',
            background: '#0284c7',
            color: '#ffffff',
            border: 'none',
            borderRadius: '7px',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            whiteSpace: 'nowrap',
          }}
        >
          <BookOpen size={tamIcone} strokeWidth={2.2} />
          Caderneta
        </button>

        {emDebito ? (
          <button
            type="button"
            onClick={() => handleAbrirAbatimentoRapido(cliente)}
            style={{
              flex: compacto ? undefined : 1,
              width: compacto ? '80px' : undefined,
              flexShrink: compacto ? 0 : undefined,
              height: altura,
              padding: compacto ? 0 : '0 10px',
              background: '#16a34a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '7px',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
            }}
          >
            <DollarSign size={tamIcone} strokeWidth={2.4} />
            Abater
          </button>
        ) : (
          compacto && (
            <span
              aria-hidden="true"
              style={{ width: '80px', height: altura, flexShrink: 0 }}
            />
          )
        )}

        {emDebito && cliente.telefone ? (
          <button
            type="button"
            onClick={() => handleEnviarWhatsApp(cliente)}
            title="Cobrar no WhatsApp"
            style={{
              width: `${tamIconeAcao}px`,
              height: altura,
              flexShrink: 0,
              background: '#f0fdf4',
              color: '#15803d',
              border: '1px solid #86efac',
              borderRadius: '7px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MessageCircle size={tamIcone} strokeWidth={2.2} />
          </button>
        ) : (
          compacto && (
            <span
              aria-hidden="true"
              style={{ width: `${tamIconeAcao}px`, height: altura, flexShrink: 0 }}
            />
          )
        )}

        <button
          type="button"
          onClick={() => handleAbrirModalCadastro(cliente)}
          title="Editar Dados do Cliente"
          style={{
            width: `${tamIconeAcao}px`,
            height: altura,
            flexShrink: 0,
            background: '#f8fafc',
            color: '#334155',
            border: '1px solid #cbd5e1',
            borderRadius: '7px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Pencil size={tamIcone} strokeWidth={2.1} />
        </button>

        <button
          type="button"
          onClick={() => handleConfirmarExclusaoCliente(cliente)}
          title="Excluir Cliente"
          style={{
            width: `${tamIconeAcao}px`,
            height: altura,
            flexShrink: 0,
            background: '#fef2f2',
            color: '#dc2626',
            border: '1px solid #fecaca',
            borderRadius: '7px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trash2 size={tamIcone} strokeWidth={2.1} />
        </button>
      </div>
    );
  };

  return (
    <div className="tela-relatorio-cheia" style={{ display: 'flex', zIndex: 10050 }}>
      {/* CABEÇALHO */}
      <div
        className="cabecalho-relatorio"
        style={{
          padding: '8px 14px',
          height: 'auto',
          minHeight: '48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
          <Wallet size={17} strokeWidth={2.2} style={{ flexShrink: 0 }} />
          <h2 style={{ fontSize: '0.94rem', fontWeight: 800, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {clienteSelecionado ? `Caderneta • ${clienteSelecionado.nome}` : 'Devedores / Caderneta'}
          </h2>
          <span
            style={{
              fontSize: '0.7rem',
              color: '#334155',
              background: '#ffffff',
              padding: '2px 8px',
              borderRadius: '999px',
              whiteSpace: 'nowrap',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {nomeLoja}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
          <button
            type="button"
            style={{
              background: '#16a34a',
              color: '#ffffff',
              border: 'none',
              padding: '7px 12px',
              borderRadius: '7px',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              whiteSpace: 'nowrap',
              boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
            }}
            onClick={() => handleAbrirModalCadastro()}
          >
            <Plus size={15} strokeWidth={2.5} />
            Cadastrar Cliente
          </button>

          <button
            type="button"
            className="btn-voltar-rel"
            style={{
              padding: '7px 12px',
              fontSize: '0.8rem',
              fontWeight: 700,
              background: 'rgba(255,255,255,0.16)',
              borderRadius: '7px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
            onClick={handleVoltarOuFechar}
          >
            {clienteSelecionado ? (
              <>
                <ArrowLeft size={15} strokeWidth={2.4} />
                Voltar
              </>
            ) : (
              <>
                <X size={15} strokeWidth={2.4} />
                Fechar
              </>
            )}
          </button>
        </div>
      </div>

      {/* CORPO PRINCIPAL */}
      <div className="corpo-relatorio-cheio" style={{ gap: '12px', padding: '12px 14px', display: 'flex', flexDirection: 'column' }}>
        {/* CARDS KPIS DE DEVEDORES */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 175px), 1fr))',
            gap: '10px',
          }}
        >
          {/* KPI 1: FIADO EM ABERTO */}
          <div
            style={{
              background: '#fffdfd',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid #fecaca',
              boxShadow: '0 1px 3px rgba(220, 38, 38, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.69rem', color: '#991b1b', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Fiado em Aberto
              </span>
              <span style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#fee2e2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Wallet size={13} strokeWidth={2.2} />
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#dc2626', marginTop: '4px', fontFamily: 'monospace' }}>
              {formatarMoedaBr(totalDividasAberto)}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#7f1d1d', marginTop: '2px', fontWeight: 600 }}>
              Ticket médio {formatarMoedaBr(ticketMedioDebito)}
            </div>
          </div>

          {/* KPI 2: COM DÉBITO */}
          <button
            type="button"
            onClick={() => setFiltroStatus('pendentes')}
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              background: '#ffffff',
              padding: '10px 12px',
              borderRadius: '10px',
              border: filtroStatus === 'pendentes' ? '1.5px solid #f97316' : '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', width: '100%' }}>
              <span style={{ fontSize: '0.69rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Com Débito
              </span>
              <span style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#ffedd5', color: '#c2410c', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Users size={13} strokeWidth={2.2} />
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', marginTop: '4px', fontFamily: 'monospace' }}>
              {totalDevedoresComDebito} <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', fontFamily: 'sans-serif' }}>clientes</span>
            </div>
            <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px', fontWeight: 600 }}>
              {listaClientes.length > 0 ? Math.round((totalDevedoresComDebito / listaClientes.length) * 100) : 0}% da carteira
            </div>
          </button>

          {/* KPI 3: ACIMA DO LIMITE */}
          <button
            type="button"
            onClick={() => setFiltroStatus('acima_limite')}
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              background: totalAcimaLimite > 0 ? '#fffbeb' : '#ffffff',
              padding: '10px 12px',
              borderRadius: '10px',
              border:
                filtroStatus === 'acima_limite'
                  ? '1.5px solid #dc2626'
                  : totalAcimaLimite > 0
                  ? '1px solid #fde68a'
                  : '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', width: '100%' }}>
              <span style={{ fontSize: '0.69rem', color: totalAcimaLimite > 0 ? '#92400e' : '#475569', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Acima do Limite
              </span>
              <span
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '6px',
                  background: totalAcimaLimite > 0 ? '#fee2e2' : '#dcfce7',
                  color: totalAcimaLimite > 0 ? '#dc2626' : '#16a34a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle size={13} strokeWidth={2.2} />
              </span>
            </div>
            <div
              style={{
                fontSize: '1.15rem',
                fontWeight: 900,
                color: totalAcimaLimite > 0 ? '#b45309' : '#16a34a',
                marginTop: '4px',
                fontFamily: 'monospace',
              }}
            >
              {totalAcimaLimite}
            </div>
            <div style={{ fontSize: '0.7rem', color: totalAcimaLimite > 0 ? '#92400e' : '#64748b', marginTop: '2px', fontWeight: 600 }}>
              {totalAcimaLimite > 0 ? 'Ultrapassaram o limite' : 'Todos dentro do limite'}
            </div>
          </button>

          {/* KPI 4: CADASTRADOS */}
          <button
            type="button"
            onClick={() => setFiltroStatus('todos')}
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              background: '#ffffff',
              padding: '10px 12px',
              borderRadius: '10px',
              border: filtroStatus === 'todos' ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', width: '100%' }}>
              <span style={{ fontSize: '0.69rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Cadastrados
              </span>
              <span style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#dcfce7', color: '#16a34a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CheckCircle2 size={13} strokeWidth={2.2} />
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', marginTop: '4px', fontFamily: 'monospace' }}>
              {listaClientes.length} <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', fontFamily: 'sans-serif' }}>total</span>
            </div>
            <div style={{ fontSize: '0.7rem', color: '#15803d', marginTop: '2px', fontWeight: 600 }}>
              {totalQuitados} quitados
            </div>
          </button>
        </div>

        {/* MODO FICHA DO CLIENTE OU LISTA DE CLIENTES */}
        {clienteSelecionado ? (
          /* ================= DETALHES DO CLIENTE / CADERNETA ================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* BARRA SUPERIOR DE AÇÕES DO CLIENTE */}
            <div
              style={{
                background: '#ffffff',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div>
                <button
                  style={{
                    background: '#f1f5f9',
                    color: '#0f172a',
                    border: '1px solid #cbd5e1',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    marginBottom: '4px',
                  }}
                  onClick={() => setClienteSelecionado(null)}
                >
                  ⬅️ Voltar para Lista
                </button>
                <h3 style={{ margin: 0, fontSize: '1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  👤 {clienteSelecionado.nome}
                  {(clienteSelecionado.saldoDevedorTotal || 0) > 0 ? (
                    <span style={{ background: '#fee2e2', color: '#991b1b', fontSize: '0.68rem', padding: '1px 6px', borderRadius: '8px' }}>
                      🔴 Em Débito
                    </span>
                  ) : (
                    <span style={{ background: '#dcfce7', color: '#166534', fontSize: '0.68rem', padding: '1px 6px', borderRadius: '8px' }}>
                      🟢 Quitado
                    </span>
                  )}
                </h3>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '1px' }}>
                  📞 {clienteSelecionado.telefone || 'Sem tel'} | CPF/CNPJ: {clienteSelecionado.cpfOuCnpj || 'Não informado'}
                </div>
              </div>

              {/* BOTOES DE ACAO DO CLIENTE */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  style={{
                    background: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  onClick={() => handleAbrirNovaCompra(clienteSelecionado)}
                  title="Lançar compra / bipar produtos anotados na caderneta"
                >
                  <span>📝</span>
                  <span>Lançar Compra / Retaguarda</span>
                </button>

                {(clienteSelecionado.saldoDevedorTotal || 0) > 0 && (
                  <>
                    <button
                      style={{
                        background: '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setValorAbatimento('');
                        setObsPagamento('');
                        setErroPagamento('');
                        setModalPagamento(true);
                      }}
                    >
                      💲 Abater Dívida
                    </button>

                    <button
                      style={{
                        background: '#25d366',
                        color: '#ffffff',
                        border: 'none',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      onClick={() => handleEnviarWhatsApp(clienteSelecionado)}
                    >
                      📱 Cobrar WhatsApp
                    </button>
                  </>
                )}

                <button
                  style={{
                    background: '#f8fafc',
                    color: '#334155',
                    border: '1px solid #cbd5e1',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontWeight: 600,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                  onClick={() => handleAbrirModalCadastro(clienteSelecionado)}
                >
                  ✏️ Editar Dados
                </button>
              </div>
            </div>

            {/* PAINEL DE RESUMO DE CONTA */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>Saldo Devedor</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: (clienteSelecionado.saldoDevedorTotal || 0) > 0 ? '#dc2626' : '#16a34a' }}>
                  R$ {(clienteSelecionado.saldoDevedorTotal || 0).toFixed(2).replace('.', ',')}
                </div>
              </div>

              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>Limite Fiado</div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginTop: '1px' }}>
                  {clienteSelecionado.limiteFiado && clienteSelecionado.limiteFiado > 0
                    ? `R$ ${clienteSelecionado.limiteFiado.toFixed(2).replace('.', ',')}`
                    : 'Sem limite'}
                </div>
              </div>

              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>Total Comprado</div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0284c7', marginTop: '1px' }}>
                  R$ {(clienteSelecionado.compras || []).reduce((a, c) => a + c.valorTotal, 0).toFixed(2).replace('.', ',')}
                </div>
              </div>

              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>Total Pagamentos</div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#16a34a', marginTop: '1px' }}>
                  R$ {(clienteSelecionado.pagamentos || []).reduce((a, p) => a + p.valorPago, 0).toFixed(2).replace('.', ',')}
                </div>
              </div>
            </div>

            {/* ABAS DA FICHA (COMPRAS VS PAGAMENTOS) */}
            <div style={{ display: 'flex', gap: '8px', borderBottom: '2px solid #e2e8f0', paddingBottom: '2px' }}>
              <button
                style={{
                  padding: '8px 16px',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  borderBottom: abaFicha === 'compras' ? '3px solid #0284c7' : 'none',
                  color: abaFicha === 'compras' ? '#0284c7' : '#64748b',
                }}
                onClick={() => setAbaFicha('compras')}
              >
                🛒 Compras Fiado ({(clienteSelecionado.compras || []).length})
              </button>
              <button
                style={{
                  padding: '8px 16px',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  borderBottom: abaFicha === 'pagamentos' ? '3px solid #16a34a' : 'none',
                  color: abaFicha === 'pagamentos' ? '#16a34a' : '#64748b',
                }}
                onClick={() => setAbaFicha('pagamentos')}
              >
                🧾 Histórico de Pagamentos Recebidos ({(clienteSelecionado.pagamentos || []).length})
              </button>
            </div>

            {/* CONTEÚDO DAS ABAS DA FICHA */}
            {abaFicha === 'compras' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                  gap: '10px',
                  alignItems: 'start',
                }}
              >
                {clienteSelecionado.compras.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '30px', background: '#ffffff', borderRadius: '10px', color: '#64748b' }}>
                    Nenhuma compra fiado registrada para este cliente.
                  </div>
                ) : (
                  clienteSelecionado.compras
                    .slice()
                    .reverse()
                    .map((compra) => {
                      const isExpandida = compraExpandidaId === compra.id;
                      const itensCompra = compra.itens || [];
                      const mostrarResumo = !isExpandida && itensCompra.length > 3;
                      const itensVisiveis = mostrarResumo ? itensCompra.slice(0, 3) : itensCompra;

                      return (
                        <div
                          key={compra.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            padding: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <b style={{ fontSize: '0.86rem', color: '#0f172a' }}>#{compra.id.slice(-6)}</b>
                                {compra.status === 'quitada' && (
                                  <span style={{ background: '#dcfce7', color: '#166534', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                    🟢 Quitada
                                  </span>
                                )}
                                {compra.status === 'parcial' && (
                                  <span style={{ background: '#fef3c7', color: '#b45309', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                    🟡 Parcial
                                  </span>
                                )}
                                {compra.status === 'pendente' && (
                                  <span style={{ background: '#fee2e2', color: '#991b1b', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                    🔴 Pendente
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                                📅 {compra.data} às {compra.hora} • 👤 {compra.operadorNome}
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                                R$ {Number(compra.valorTotal || 0).toFixed(2).replace('.', ',')}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: compra.saldoRestante > 0 ? '#dc2626' : '#16a34a', fontWeight: 700 }}>
                                Resta: R$ {Number(compra.saldoRestante || 0).toFixed(2).replace('.', ',')}
                              </div>
                            </div>
                          </div>

                          {/* Lista compacta de itens dentro do card */}
                          <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '8px 10px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {itensCompra.length === 0 ? (
                              <div style={{ fontSize: '0.74rem', color: '#64748b', textAlign: 'center' }}>
                                Itens não especificados nesta venda antiga.
                              </div>
                            ) : (
                              itensVisiveis.map((it, idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: '#334155', borderBottom: idx < itensVisiveis.length - 1 ? '1px dashed #e2e8f0' : 'none', paddingBottom: idx < itensVisiveis.length - 1 ? '3px' : 0 }}>
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                    <b>{it.quantidade}x</b> {it.nome}
                                  </span>
                                  <span style={{ fontWeight: 700, color: '#0f172a', flexShrink: 0 }}>
                                    R$ {Number(it.subtotal || 0).toFixed(2).replace('.', ',')}
                                  </span>
                                </div>
                              ))
                            )}
                            {itensCompra.length > 3 && (
                              <button
                                type="button"
                                onClick={() => setCompraExpandidaId(isExpandida ? null : compra.id)}
                                style={{
                                  marginTop: '2px',
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#0284c7',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  padding: 0,
                                }}
                              >
                                {isExpandida ? '▲ Mostrar menos' : `▼ Ver todos os ${itensCompra.length} itens`}
                              </button>
                            )}
                          </div>

                          {/* Ações do Card: Editar e Excluir */}
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', borderTop: '1px solid #f1f5f9', paddingTop: '6px' }}>
                            <button
                              type="button"
                              onClick={() => abrirEdicaoCompraFiado(compra)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe',
                                padding: '4px 9px',
                                borderRadius: '7px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Pencil size={12} />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => excluirCompraFiado(compra)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: '#fff1f2',
                                color: '#be123c',
                                border: '1px solid #fecdd3',
                                padding: '4px 9px',
                                borderRadius: '7px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Trash2 size={12} />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            ) : (
              /* ABA DE HISTÓRICO DE PAGAMENTOS */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {clienteSelecionado.pagamentos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px', background: '#ffffff', borderRadius: '10px', color: '#64748b' }}>
                    Nenhum pagamento registrado até o momento.
                  </div>
                ) : (
                  clienteSelecionado.pagamentos
                    .slice()
                    .reverse()
                    .map((pag) => (
                      <div
                        key={pag.id}
                        style={{
                          background: '#ffffff',
                          padding: '12px 14px',
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#16a34a' }}>
                              💵 Abatimento de R$ {pag.valorPago.toFixed(2).replace('.', ',')}
                            </span>
                            <span style={{ fontSize: '0.75rem', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '10px', fontWeight: 600 }}>
                              {pag.formaPagamento.toUpperCase()}
                            </span>
                            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                              📅 {pag.data} às {pag.hora}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '4px' }}>
                            👤 Recebido por: <b>{pag.operadorNome}</b>
                            {pag.observacao && <span> | Obs: <i>{pag.observacao}</i></span>}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                            Saldo Antes: R$ {pag.saldoAnterior.toFixed(2)} ➔ <b>Restou Devendo: R$ {pag.saldoRestante.toFixed(2)}</b>
                          </div>
                        </div>

                        <button
                          style={{
                            background: '#f1f5f9',
                            color: '#0f172a',
                            border: '1px solid #cbd5e1',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                          onClick={() => setReciboVisualizar({ cliente: clienteSelecionado, pagamento: pag })}
                        >
                          🧾 Recibo
                        </button>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        ) : (
          /* ================= LISTA DE CLIENTES E BUSCA ================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* TOOLBAR DE BUSCA, FILTROS, ORDENAÇÃO E VISUALIZAÇÃO */}
            <div
              style={{
                background: '#ffffff',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              {/* CAMPO DE BUSCA SEM AUTOFILL DE SENHA */}
              <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#64748b',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="search"
                  name="busca_fiado_clientes"
                  autoComplete="off"
                  data-lpignore="true"
                  placeholder="Buscar por nome, telefone ou CPF..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '7px 30px 7px 32px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.82rem',
                    color: '#0f172a',
                    background: '#f8fafc',
                    outline: 'none',
                  }}
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    title="Limpar busca"
                    style={{
                      position: 'absolute',
                      right: '6px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      border: 'none',
                      background: '#e2e8f0',
                      color: '#475569',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0,
                    }}
                  >
                    <X size={12} strokeWidth={2.5} />
                  </button>
                )}
              </div>

              {/* FILTROS, ORDENAÇÃO E MODO DE VISUALIZAÇÃO */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                  {[
                    {
                      id: 'pendentes' as const,
                      label: `Débito (${totalDevedoresComDebito})`,
                      dot: '#ef4444',
                      bgAtivo: '#fee2e2',
                      corAtivo: '#991b1b',
                      bordaAtiva: '#fca5a5',
                    },
                    {
                      id: 'acima_limite' as const,
                      label: `Acima Limite (${totalAcimaLimite})`,
                      dot: '#d97706',
                      bgAtivo: '#fef3c7',
                      corAtivo: '#92400e',
                      bordaAtiva: '#fcd34d',
                    },
                    {
                      id: 'quitados' as const,
                      label: `Quitados (${totalQuitados})`,
                      dot: '#16a34a',
                      bgAtivo: '#dcfce7',
                      corAtivo: '#166534',
                      bordaAtiva: '#86efac',
                    },
                    {
                      id: 'todos' as const,
                      label: `Todos (${listaClientes.length})`,
                      dot: '#0284c7',
                      bgAtivo: '#0284c7',
                      corAtivo: '#ffffff',
                      bordaAtiva: '#0284c7',
                    },
                  ].map((f) => {
                    const ativo = filtroStatus === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFiltroStatus(f.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '999px',
                          border: `1px solid ${ativo ? f.bordaAtiva : '#cbd5e1'}`,
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          background: ativo ? f.bgAtivo : '#ffffff',
                          color: ativo ? f.corAtivo : '#475569',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: ativo && f.id === 'todos' ? '#ffffff' : f.dot,
                            flexShrink: 0,
                          }}
                        />
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {/* ORDENAÇÃO */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '4px 8px',
                  }}
                >
                  <ArrowUpDown size={13} color="#475569" style={{ flexShrink: 0 }} />
                  <select
                    aria-label="Ordenar clientes"
                    value={ordenacaoClientes}
                    onChange={(e) => setOrdenacaoClientes(e.target.value as any)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      cursor: 'pointer',
                      outline: 'none',
                    }}
                  >
                    <option value="nome">Ordem A–Z</option>
                    <option value="maior_divida">Maior Dívida</option>
                    <option value="menor_divida">Menor Dívida</option>
                    <option value="limite">Limite Estourado</option>
                  </select>
                </div>

                {/* TOGGLE CARDS / LISTA */}
                <div
                  style={{
                    display: 'inline-flex',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    background: '#ffffff',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModoVisualizacao('cards')}
                    style={{
                      padding: '5px 10px',
                      border: 'none',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: modoVisualizacao === 'cards' ? '#0f172a' : '#ffffff',
                      color: modoVisualizacao === 'cards' ? '#ffffff' : '#475569',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <LayoutGrid size={13} />
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoVisualizacao('lista')}
                    style={{
                      padding: '5px 10px',
                      border: 'none',
                      borderLeft: '1px solid #cbd5e1',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: modoVisualizacao === 'lista' ? '#0f172a' : '#ffffff',
                      color: modoVisualizacao === 'lista' ? '#ffffff' : '#475569',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <List size={13} />
                    Lista
                  </button>
                </div>
              </div>
            </div>

            {/* ESTADO VAZIO OU LISTAGEM (CARDS / LISTA) */}
            {clientesFiltrados.length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  background: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  color: '#64748b',
                  fontSize: '0.86rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <span>Nenhum cliente fiado encontrado para os filtros selecionados.</span>
                {(filtroStatus !== 'todos' || busca.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setBusca('');
                      setFiltroStatus('todos');
                    }}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Limpar filtros e mostrar todos
                  </button>
                )}
              </div>
            ) : modoVisualizacao === 'cards' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
                  gap: '12px',
                }}
              >
                {clientesFiltrados.map((cliente) => {
                  const v = obterDadosVisuaisCliente(cliente);
                  return (
                    <div
                      key={cliente.id}
                      style={{
                        background: '#ffffff',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        borderLeft: `4px solid ${v.corAccent}`,
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                        minWidth: 0,
                      }}
                    >
                      {/* TOPO UNIFORME */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '50%',
                              background: v.corAvatarBg,
                              color: v.corAvatarText,
                              fontWeight: 800,
                              fontSize: '0.78rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {v.iniciais}
                          </div>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h4
                              title={cliente.nome}
                              style={{
                                margin: 0,
                                fontSize: '0.88rem',
                                color: '#0f172a',
                                fontWeight: 800,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                lineHeight: 1.25,
                              }}
                            >
                              {cliente.nome}
                            </h4>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.73rem',
                                color: '#64748b',
                                marginTop: '2px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <Phone size={11} style={{ flexShrink: 0 }} />
                              <span>{v.telefoneBr || 'Sem telefone'}</span>
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            background: v.badgeBg,
                            color: v.badgeText,
                            border: `1px solid ${v.badgeBorder}`,
                            fontSize: '0.67rem',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {v.labelStatus}
                        </span>
                      </div>

                      {/* BLOCO FINANCEIRO + BARRA DE LIMITE */}
                      <div
                        style={{
                          background: v.emDebito ? '#fffafa' : '#f0fdf4',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: v.emDebito ? '1px solid #fecaca' : '1px solid #bbf7d0',
                          minHeight: '58px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '0.64rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                              Saldo Devedor
                            </div>
                            <div style={{ fontSize: '1.12rem', fontWeight: 900, color: v.corValor, fontFamily: 'monospace', lineHeight: 1.15 }}>
                              {formatarMoedaBr(v.saldo)}
                            </div>
                          </div>

                          {v.limite > 0 ? (
                            <div style={{ textAlign: 'right', fontSize: '0.7rem', color: '#475569', lineHeight: 1.25 }}>
                              <div>
                                Limite{' '}
                                <b style={{ color: '#0f172a', fontFamily: 'monospace' }}>
                                  {formatarMoedaBr(v.limite)}
                                </b>
                              </div>
                              <div
                                style={{
                                  fontWeight: 800,
                                  color: v.acimaLimite ? '#dc2626' : '#64748b',
                                  fontFamily: 'monospace',
                                }}
                              >
                                {v.usoPct}% usado
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>
                              Sem limite definido
                            </span>
                          )}
                        </div>

                        {v.limite > 0 && (
                          <div
                            style={{
                              width: '100%',
                              height: '5px',
                              borderRadius: '999px',
                              background: v.trilhoBarra,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${v.barraUsoPct}%`,
                                height: '100%',
                                background: v.corBarra,
                                borderRadius: '999px',
                                transition: 'width 0.2s ease',
                              }}
                            />
                          </div>
                        )}
                      </div>

                      {/* RODAPÉ DE AÇÕES EM 1 ÚNICA LINHA */}
                      <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: '9px' }}>
                        {renderBotoesAcaoCliente(cliente, v.emDebito, false)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* MODO LISTA COMPACTA */
              (() => {
                const GRID_COLUNAS_LISTA = 'minmax(210px, 1.35fr) minmax(175px, 1fr) 128px 294px';
                return (
                  <div
                    style={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                      overflowX: 'auto',
                    }}
                  >
                    <div style={{ minWidth: '880px' }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: GRID_COLUNAS_LISTA,
                          gap: '12px',
                          alignItems: 'center',
                          padding: '9px 14px',
                          background: '#f8fafc',
                          borderBottom: '1px solid #e2e8f0',
                          borderLeft: '4px solid transparent',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          color: '#475569',
                          textTransform: 'uppercase',
                          letterSpacing: '0.4px',
                        }}
                      >
                        <span>Cliente</span>
                        <span>Status &amp; Limite</span>
                        <span style={{ textAlign: 'right' }}>Saldo Devedor</span>
                        <span style={{ textAlign: 'right' }}>Ações</span>
                      </div>

                      {clientesFiltrados.map((cliente, idx) => {
                        const v = obterDadosVisuaisCliente(cliente);
                        return (
                          <div
                            key={cliente.id}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: GRID_COLUNAS_LISTA,
                              gap: '12px',
                              alignItems: 'center',
                              padding: '9px 14px',
                              borderBottom: idx === clientesFiltrados.length - 1 ? 'none' : '1px solid #f1f5f9',
                              borderLeft: `4px solid ${v.corAccent}`,
                              background: idx % 2 === 0 ? '#ffffff' : '#fafbfc',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '50%',
                                  background: v.corAvatarBg,
                                  color: v.corAvatarText,
                                  fontWeight: 800,
                                  fontSize: '0.72rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {v.iniciais}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div
                                  title={cliente.nome}
                                  style={{
                                    fontSize: '0.84rem',
                                    fontWeight: 800,
                                    color: '#0f172a',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {cliente.nome}
                                </div>
                                <div style={{ fontSize: '0.71rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Phone size={10} />
                                  <span>{v.telefoneBr || 'Sem telefone'}</span>
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    background: v.badgeBg,
                                    color: v.badgeText,
                                    border: `1px solid ${v.badgeBorder}`,
                                    fontSize: '0.66rem',
                                    padding: '1px 7px',
                                    borderRadius: '999px',
                                    fontWeight: 800,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {v.labelStatus}
                                </span>
                                {v.limite > 0 && (
                                  <span style={{ fontSize: '0.69rem', color: '#64748b', fontFamily: 'monospace' }}>
                                    {formatarMoedaBr(v.limite)} ({v.usoPct}%)
                                  </span>
                                )}
                              </div>
                              {v.limite > 0 && (
                                <div
                                  style={{
                                    width: '100%',
                                    maxWidth: '160px',
                                    height: '4px',
                                    borderRadius: '999px',
                                    background: v.trilhoBarra,
                                    overflow: 'hidden',
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${v.barraUsoPct}%`,
                                      height: '100%',
                                      background: v.corBarra,
                                      borderRadius: '999px',
                                    }}
                                  />
                                </div>
                              )}
                            </div>

                            <div
                              style={{
                                textAlign: 'right',
                                fontFamily: 'monospace',
                                fontWeight: 900,
                                fontSize: '0.94rem',
                                color: v.corValor,
                              }}
                            >
                              {formatarMoedaBr(v.saldo)}
                            </div>

                            <div style={{ width: '294px', justifySelf: 'end' }}>
                              {renderBotoesAcaoCliente(cliente, v.emDebito, true)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}
      </div>

      {/* ================= MODAL DE FORMULÁRIO DE CADASTRO/EDIÇÃO DE CLIENTE ================= */}
      {modalNovoCliente && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-container" style={{ maxWidth: '480px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0 }}>
                {clienteEditando ? '✏️ Editar Cliente Fiado' : '➕ Novo Cliente Fiado'}
              </h3>
              <button className="btn-fechar-modal" onClick={() => setModalNovoCliente(false)}>&times;</button>
            </div>

            <form onSubmit={handleSalvarClienteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {erroForm && (
                <div style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚠️ {erroForm}
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Nome Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: João da Silva"
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Telefone / WhatsApp</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="(00) 90000-0000"
                    value={formTelefone}
                    onChange={(e) => setFormTelefone(mascaraTelefone(e.target.value))}
                    maxLength={15}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>CPF / CNPJ (Opcional)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    value={formCpf}
                    onChange={(e) => setFormCpf(mascaraCpfCnpj(e.target.value))}
                    maxLength={18}
                    style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Limite Autorizado de Fiado (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Ex: 500.00 (Deixe em branco para sem limite)"
                  value={formLimite}
                  onChange={(e) => setFormLimite(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Endereço (Opcional)</label>
                <input
                  type="text"
                  placeholder="Rua, Número, Bairro"
                  value={formEndereco}
                  onChange={(e) => setFormEndereco(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Observações / Anotações</label>
                <textarea
                  rows={2}
                  placeholder="Anotações internas..."
                  value={formObservacoes}
                  onChange={(e) => setFormObservacoes(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', marginTop: '4px' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                <button
                  type="button"
                  style={{ flex: 1, padding: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 600 }}
                  onClick={() => setModalNovoCliente(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: '10px', background: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 700 }}
                >
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DE LANÇAR COMPRA AVULSA / RETAGUARDA (CADERNETA) ================= */}
      {modalNovaCompra && clienteSelecionado && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-container" style={{ maxWidth: '640px', width: '95vw', maxHeight: '92vh', overflowY: 'auto', padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, color: '#0284c7', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '1.1rem' }}>
                <span>📝</span>
                <span>Lançar Compra / Caderneta</span>
              </h3>
              <button
                className="btn-fechar-modal"
                onClick={() => {
                  pararCamera();
                  setModalNovaCompra(false);
                }}
              >
                &times;
              </button>
            </div>

            {/* CARD RESUMO DO CLIENTE */}
            <div style={{ background: '#f0f9ff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #bae6fd', marginBottom: '12px' }}>
              <div style={{ fontSize: '0.88rem', color: '#0369a1' }}>
                Cliente: <b>{clienteSelecionado.nome}</b>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '3px' }}>
                Saldo Devedor Atual: <b>R$ {(clienteSelecionado.saldoDevedorTotal || 0).toFixed(2).replace('.', ',')}</b>
                {clienteSelecionado.limiteFiado && clienteSelecionado.limiteFiado > 0 ? (
                  <span> | Limite: R$ {clienteSelecionado.limiteFiado.toFixed(2)}</span>
                ) : null}
              </div>
            </div>

            <form onSubmit={handleConfirmarNovaCompraManual} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {erroNovaCompra && (
                <div style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚠️ {erroNovaCompra}
                </div>
              )}

              {/* SEÇÃO 1: BIPAGEM / BUSCA DE PRODUTO COM CÂMERA INTEGRADA */}
              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>📷</span>
                    <span>Bipar Produtos da Compra:</span>
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setCameraScannerAtiva((prev) => !prev)}
                      style={{
                        background: cameraScannerAtiva ? '#dc2626' : 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      }}
                    >
                      {cameraScannerAtiva ? '✕ Fechar Câmera' : '📷 Abrir Câmera'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalItemManual(true)}
                      style={{
                        background: '#ffffff',
                        color: '#0369a1',
                        border: '1px solid #7dd3fc',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                      title="Adicionar item sem código (balcão/pesável)"
                    >
                      ➕ Item Balcão
                    </button>
                  </div>
                </div>

                {/* VISUALIZADOR DA CÂMERA COM SCANNER EM TEMPO REAL */}
                {cameraScannerAtiva && (
                  <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', border: '2px solid #059669', background: '#000000', position: 'relative' }}>
                    <div style={{ position: 'relative', width: '100%', height: '220px', background: '#000000' }}>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />

                      {/* Mira e Laser */}
                      {!cameraCarregando && !erroCamera && (
                        <div className="mira-scanner">
                          <div className="linha-laser" />
                        </div>
                      )}

                      {/* Controles da Câmera (Lanterna e Alternar) */}
                      <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', gap: '6px', zIndex: 10 }}>
                        <button
                          type="button"
                          onClick={alternarLanterna}
                          style={{
                            background: lanternaAtiva ? '#f59e0b' : 'rgba(0,0,0,0.6)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '20px',
                            padding: '4px 8px',
                            fontSize: '0.72rem',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          🔦 {lanternaAtiva ? 'Lanterna ON' : 'Lanterna'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModoCamera((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                          style={{
                            background: 'rgba(0,0,0,0.6)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '20px',
                            padding: '4px 8px',
                            fontSize: '0.72rem',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          🔄 Girar
                        </button>
                      </div>

                      {/* Spinner ou Mensagem de Erro da Câmera */}
                      {cameraCarregando && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.7)', color: '#ffffff', fontSize: '0.85rem' }}>
                          🔄 Iniciando câmera com foco contínuo...
                        </div>
                      )}
                      {erroCamera && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', background: 'rgba(0,0,0,0.85)', color: '#fca5a5', fontSize: '0.82rem', textAlign: 'center' }}>
                          ⚠️ {erroCamera}
                        </div>
                      )}

                      {/* Toast de Confirmação do Item Bipado sobre a Câmera */}
                      {ultimoItemBipado && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '8px',
                            left: '8px',
                            right: '8px',
                            background: 'rgba(5, 150, 105, 0.95)',
                            color: '#ffffff',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            zIndex: 15,
                            border: '1px solid #34d399',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                          }}
                        >
                          <span>✅ +1 {ultimoItemBipado.nome}</span>
                          <span>(R$ {ultimoItemBipado.preco.toFixed(2)}) • Total: {ultimoItemBipado.quantidade} un</span>
                        </div>
                      )}
                    </div>
                    <div style={{ background: '#047857', color: '#ffffff', padding: '4px 8px', fontSize: '0.72rem', textAlign: 'center', fontWeight: 600 }}>
                      Leitor ativo: aponte para os produtos sucessivamente para somar à lista!
                    </div>
                  </div>
                )}

                {/* BARRA DE DIGITAÇÃO / BUSCA DE PRODUTO */}
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder="Bipar ou digitar código de barras / nome..."
                      value={buscaProdutoCompra}
                      onChange={(e) => setBuscaProdutoCompra(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (buscaProdutoCompra.trim()) {
                            adicionarProdutoPorCodigoOuBip(buscaProdutoCompra);
                            setBuscaProdutoCompra('');
                          }
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '0.88rem',
                        outline: 'none',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (buscaProdutoCompra.trim()) {
                          adicionarProdutoPorCodigoOuBip(buscaProdutoCompra);
                          setBuscaProdutoCompra('');
                        }
                      }}
                      style={{
                        background: '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        padding: '0 14px',
                        borderRadius: '6px',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                      }}
                    >
                      Inserir
                    </button>
                  </div>

                  {/* SUGESTÕES DE PRODUTOS ENCONTRADOS AO DIGITAR */}
                  {sugestoesProdutos.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        background: '#ffffff',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        zIndex: 200,
                        maxHeight: '180px',
                        overflowY: 'auto',
                        marginTop: '3px',
                      }}
                    >
                      {sugestoesProdutos.map((prod, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            adicionarProdutoPorCodigoOuBip(prod.codigo);
                            setBuscaProdutoCompra('');
                          }}
                          style={{
                            padding: '8px 10px',
                            borderBottom: '1px solid #f1f5f9',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.82rem',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f0fdf4')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                        >
                          <div>
                            <span style={{ fontWeight: 600 }}>{prod.nome}</span>
                            <span style={{ display: 'block', fontSize: '0.7rem', color: '#64748b' }}>
                              Cód: {prod.codigo} {prod.codigo_barras ? `• Barras: ${prod.codigo_barras}` : ''}
                            </span>
                          </div>
                          <span style={{ fontWeight: 700, color: '#16a34a' }}>
                            R$ {(prod.preco_venda || 0).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* SEÇÃO 2: LISTA DE PRODUTOS LANÇADOS NESTA COMPRA */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                    📋 Itens Desta Compra ({itensNovaCompra.reduce((acc, it) => acc + (it.quantidade || 0), 0)} un):
                  </label>
                  {itensNovaCompra.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setItensNovaCompra([])}
                      style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '0.74rem', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Limpar Lista
                    </button>
                  )}
                </div>

                {itensNovaCompra.length === 0 ? (
                  <div
                    style={{
                      padding: '16px',
                      textAlign: 'center',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px dashed #cbd5e1',
                      color: '#64748b',
                      fontSize: '0.82rem',
                    }}
                  >
                    📦 Nenhum produto bipado ainda. Use a câmera 📷 ou digite acima para adicionar itens à caderneta.
                  </div>
                ) : (
                  <div
                    style={{
                      maxHeight: '190px',
                      overflowY: 'auto',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      background: '#ffffff',
                    }}
                  >
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                      <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '6px 8px' }}>Produto</th>
                          <th style={{ textAlign: 'center', padding: '6px 4px', width: '90px' }}>Qtd</th>
                          <th style={{ textAlign: 'right', padding: '6px 4px', width: '75px' }}>Unit (R$)</th>
                          <th style={{ textAlign: 'right', padding: '6px 4px', width: '80px' }}>Total (R$)</th>
                          <th style={{ textAlign: 'center', padding: '6px 4px', width: '32px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {itensNovaCompra.map((item, index) => (
                          <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 8px', wordBreak: 'break-word' }}>
                              <span style={{ fontWeight: 600 }}>{item.nome}</span>
                              <span style={{ display: 'block', fontSize: '0.68rem', color: '#64748b' }}>
                                Cód: {item.codigo}
                              </span>
                            </td>
                            <td style={{ padding: '4px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                                <button
                                  type="button"
                                  onClick={() => alterarQtdItem(index, -1)}
                                  style={{
                                    width: '22px',
                                    height: '22px',
                                    borderRadius: '4px',
                                    border: '1px solid #cbd5e1',
                                    background: '#f1f5f9',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  -
                                </button>
                                <span style={{ fontWeight: 700, minWidth: '22px', textAlign: 'center' }}>
                                  {item.quantidade}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => alterarQtdItem(index, 1)}
                                  style={{
                                    width: '22px',
                                    height: '22px',
                                    borderRadius: '4px',
                                    border: '1px solid #cbd5e1',
                                    background: '#f1f5f9',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td style={{ padding: '4px', textAlign: 'right' }}>
                              <input
                                type="number"
                                step="0.01"
                                value={item.preco_unitario}
                                onChange={(e) => alterarPrecoItem(index, e.target.value)}
                                style={{
                                  width: '65px',
                                  padding: '3px',
                                  fontSize: '0.78rem',
                                  borderRadius: '4px',
                                  border: '1px solid #cbd5e1',
                                  textAlign: 'right',
                                }}
                              />
                            </td>
                            <td style={{ padding: '6px 4px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                              R$ {item.subtotal.toFixed(2)}
                            </td>
                            <td style={{ padding: '4px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() => removerItem(index)}
                                style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '0.85rem' }}
                                title="Remover item"
                              >
                                🗑️
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* VALOR DA COMPRA E DESCRIÇÃO SINCORNIZADOS */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                    Valor Total (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0,00"
                    value={valorNovaCompra}
                    onChange={(e) => setValorNovaCompra(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '8px',
                      border: '2px solid #0284c7',
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      marginTop: '4px',
                      color: '#0369a1',
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                    Descrição Resumida dos Itens
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 2x Cerveja, 1x Picanha..."
                    value={descricaoNovaCompra}
                    onChange={(e) => setDescricaoNovaCompra(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.88rem',
                      marginTop: '4px',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Data do Lançamento</label>
                  <input
                    type="date"
                    value={dataNovaCompra}
                    onChange={(e) => setDataNovaCompra(e.target.value)}
                    style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', marginTop: '4px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Registrado por</label>
                  <input
                    type="text"
                    disabled
                    value={operadorAtualNome || 'Administrador'}
                    style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '0.85rem', marginTop: '4px', color: '#64748b' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Observações (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ex: Anotado na caderneta / balcão de frios"
                  value={obsNovaCompra}
                  onChange={(e) => setObsNovaCompra(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', marginTop: '4px' }}
                />
              </div>

              {/* SIMULAÇÃO DO NOVO SALDO */}
              {valorNovaCompra && !isNaN(parseFloat(valorNovaCompra.replace(',', '.'))) && (
                <div style={{ background: '#fef2f2', padding: '10px', borderRadius: '6px', border: '1px solid #fecaca', fontSize: '0.82rem', color: '#991b1b' }}>
                  Novo Saldo Devedor: <b>R$ {((clienteSelecionado.saldoDevedorTotal || 0) + parseFloat(valorNovaCompra.replace(',', '.'))).toFixed(2).replace('.', ',')}</b>
                  {clienteSelecionado.limiteFiado && clienteSelecionado.limiteFiado > 0 && ((clienteSelecionado.saldoDevedorTotal || 0) + parseFloat(valorNovaCompra.replace(',', '.')) > clienteSelecionado.limiteFiado) ? (
                    <div style={{ marginTop: '4px', fontWeight: 700, color: '#dc2626' }}>
                      ⚠️ Atenção: Ultrapassará o limite estipulado de R$ {Number(clienteSelecionado.limiteFiado).toFixed(2)}.
                    </div>
                  ) : null}
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  style={{ flex: 1, padding: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 600 }}
                  onClick={() => {
                    pararCamera();
                    setModalNovaCompra(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ flex: 1.5, padding: '10px', background: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 700 }}
                >
                  Confirmar Lançamento {valorNovaCompra && !isNaN(parseFloat(valorNovaCompra.replace(',', '.'))) ? `(R$ ${parseFloat(valorNovaCompra.replace(',', '.')).toFixed(2)})` : ''}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE BUSCA NO ESTOQUE & ITEM BALCÃO / PESÁVEL */}
      {modalItemManual && (
        <div className="modal-overlay" style={{ zIndex: 10005 }}>
          <div
            className="modal-container"
            style={{
              maxWidth: '520px',
              width: '95%',
              padding: '20px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
              borderRadius: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
                <span style={{ fontSize: '1.25rem' }}>📦</span>
                <span>Buscar no Estoque / Item Balcão</span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  setModalItemManual(false);
                  setItemManualSelecionadoEstoque(null);
                  setBuscaEstoqueModal('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: '4px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ✕
              </button>
            </div>

            {/* BARRA DE PESQUISA DO ESTOQUE */}
            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                🔍 Digite para pesquisar produtos no estoque:
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Nome do produto, marca ou código de barras..."
                  value={buscaEstoqueModal}
                  onChange={(e) => setBuscaEstoqueModal(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '2px solid #0284c7',
                    fontSize: '0.92rem',
                    outline: 'none',
                    boxShadow: '0 0 0 3px rgba(2, 132, 199, 0.15)',
                    background: '#ffffff',
                  }}
                />
                {buscaEstoqueModal && (
                  <button
                    type="button"
                    onClick={() => setBuscaEstoqueModal('')}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: '#e2e8f0',
                      border: 'none',
                      borderRadius: '50%',
                      width: '20px',
                      height: '20px',
                      fontSize: '0.7rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#475569',
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* LISTA DE PRODUTOS DO ESTOQUE */}
            <div
              style={{
                flex: '1 1 auto',
                maxHeight: '200px',
                overflowY: 'auto',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '6px',
                background: '#f8fafc',
                marginBottom: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              {produtosEstoqueModal.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: '0.84rem', color: '#64748b' }}>
                  Nenhum produto encontrado com "{buscaEstoqueModal}".<br />
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    Você pode preencher o formulário abaixo para lançar como item avulso!
                  </span>
                </div>
              ) : (
                produtosEstoqueModal.map((prod) => {
                  const isSelecionado = itemManualSelecionadoEstoque?.codigo === prod.codigo;
                  return (
                    <div
                      key={prod.codigo + (prod.lote || '')}
                      onClick={() => selecionarProdutoEstoqueDireto(prod)}
                      style={{
                        padding: '8px 12px',
                        background: isSelecionado ? '#eff6ff' : '#ffffff',
                        border: isSelecionado ? '2px solid #2563eb' : '1px solid #e2e8f0',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        transition: 'all 0.15s ease',
                        boxShadow: isSelecionado ? '0 2px 8px rgba(37, 99, 235, 0.15)' : 'none',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        {prod.foto ? (
                          <img
                            src={prod.foto}
                            alt={prod.nome}
                            style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '6px',
                              background: '#f1f5f9',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.1rem',
                              flexShrink: 0,
                            }}
                          >
                            📦
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {prod.nome}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {prod.marca ? `${prod.marca} • ` : ''}Estoque: <b style={{ color: '#0f172a' }}>{prod.quantidade} un</b>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                        <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#047857' }}>
                          R$ {Number(prod.preco_venda || 0).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selecionarProdutoEstoqueDireto(prod);
                          }}
                          style={{
                            background: isSelecionado ? '#2563eb' : '#059669',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          {isSelecionado ? '✓ Escolhido' : '+ Selecionar'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* FORMULÁRIO DE CONFIRMAÇÃO DO ITEM */}
            <form onSubmit={handleAdicionarItemManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                  {itemManualSelecionadoEstoque ? '✅ Produto do Estoque Selecionado:' : 'Nome do Item (ou Avulso / Balcão):'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: 1kg Queijo Minas, Gelo, Whisky..."
                  value={manualNome}
                  onChange={(e) => {
                    setManualNome(e.target.value);
                    if (itemManualSelecionadoEstoque && e.target.value !== itemManualSelecionadoEstoque.nome) {
                      setItemManualSelecionadoEstoque(null);
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: itemManualSelecionadoEstoque ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                    fontSize: '0.86rem',
                    marginTop: '3px',
                    background: itemManualSelecionadoEstoque ? '#eff6ff' : '#ffffff',
                    fontWeight: itemManualSelecionadoEstoque ? 700 : 500,
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155' }}>Quantidade *</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    min="0.001"
                    placeholder="1"
                    value={manualQtd}
                    onChange={(e) => setManualQtd(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.88rem', marginTop: '3px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155' }}>Preço Unitário (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0.01"
                    placeholder="0,00"
                    value={manualPreco}
                    onChange={(e) => setManualPreco(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.88rem', marginTop: '3px' }}
                  />
                </div>
              </div>

              {/* SUBTOTAL PREVIEW */}
              <div
                style={{
                  background: '#f1f5f9',
                  borderRadius: '8px',
                  padding: '9px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.84rem',
                  border: '1px solid #e2e8f0',
                }}
              >
                <span style={{ color: '#475569', fontWeight: 600 }}>Total deste Item:</span>
                <span style={{ fontWeight: 800, color: '#047857', fontSize: '1rem' }}>
                  R$ {((parseFloat(manualQtd.replace(',', '.')) || 0) * (parseFloat(manualPreco.replace(',', '.')) || 0)).toFixed(2)}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setModalItemManual(false);
                    setItemManualSelecionadoEstoque(null);
                    setBuscaEstoqueModal('');
                  }}
                  style={{
                    flex: 1,
                    padding: '11px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1.4,
                    padding: '11px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#0284c7',
                    color: '#ffffff',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 10px rgba(2, 132, 199, 0.25)',
                    fontSize: '0.85rem',
                  }}
                >
                  ✓ Adicionar à Compra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DE ABATER DÍVIDA / REGISTRAR PAGAMENTO ================= */}
      {modalPagamento && clienteSelecionado && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-container" style={{ maxWidth: '440px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, color: '#16a34a' }}>
                💲 Registrar Abatimento / Pagamento
              </h3>
              <button className="btn-fechar-modal" onClick={() => setModalPagamento(false)}>&times;</button>
            </div>

            <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Cliente: <b>{clienteSelecionado.nome}</b></div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#dc2626', marginTop: '2px' }}>
                Dívida Atual: R$ {clienteSelecionado.saldoDevedorTotal.toFixed(2).replace('.', ',')}
              </div>
            </div>

            <form onSubmit={handleConfirmarPagamento} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {erroPagamento && (
                <div style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚠️ {erroPagamento}
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>Valor Entregue pelo Cliente (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0,00"
                  value={valorAbatimento}
                  onChange={(e) => setValorAbatimento(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '2px solid #16a34a', fontSize: '1.3rem', fontWeight: 800, marginTop: '4px' }}
                />
                {/* BOTÕES RÁPIDOS DE VALOR */}
                <div style={{ display: 'flex', gap: '4px', marginTop: '6px' }}>
                  <button
                    type="button"
                    style={{ flex: 1, padding: '4px', background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                    onClick={() => setValorAbatimento(clienteSelecionado.saldoDevedorTotal.toFixed(2))}
                  >
                    Quitar Tudo (R$ {clienteSelecionado.saldoDevedorTotal.toFixed(2)})
                  </button>
                  {clienteSelecionado.saldoDevedorTotal > 10 && (
                    <button
                      type="button"
                      style={{ padding: '4px 8px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                      onClick={() => setValorAbatimento((clienteSelecionado.saldoDevedorTotal / 2).toFixed(2))}
                    >
                      50% (R$ {(clienteSelecionado.saldoDevedorTotal / 2).toFixed(2)})
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Forma de Recebimento</label>
                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value as any)}
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', marginTop: '4px' }}
                >
                  <option value="dinheiro">💵 Dinheiro</option>
                  <option value="pix">📱 PIX</option>
                  <option value="cartao_debito">💳 Cartão de Débito</option>
                  <option value="cartao_credito">💳 Cartão de Crédito</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>Observação (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ex: Abatimento parcial da compra do mês"
                  value={obsPagamento}
                  onChange={(e) => setObsPagamento(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', marginTop: '4px' }}
                />
              </div>

              {/* CALCULO DE RESULTADO */}
              {valorAbatimento && !isNaN(parseFloat(valorAbatimento)) && (
                <div style={{ background: '#f0fdf4', padding: '10px', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '0.82rem', color: '#166534' }}>
                  Saldo Restante após Pagamento: <b>R$ {Math.max(0, clienteSelecionado.saldoDevedorTotal - parseFloat(valorAbatimento)).toFixed(2).replace('.', ',')}</b>
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                <button
                  type="button"
                  style={{ flex: 1, padding: '10px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 600 }}
                  onClick={() => setModalPagamento(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: '10px', background: '#16a34a', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 700 }}
                >
                  Confirmar Pagamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DE RECIBO / COMPROVANTE DE PAGAMENTO ================= */}
      {reciboVisualizar && (
        <div className="modal-overlay" style={{ zIndex: 10001 }}>
          <div className="modal-container" style={{ maxWidth: '380px', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🧾</span>
                <span>Recibo de Abatimento</span>
              </h3>
              <button className="btn-fechar-modal" onClick={() => setReciboVisualizar(null)}>&times;</button>
            </div>

            <div ref={reciboPrintRef} className="cupom-termico-box">
              <div className="cupom-header" style={{ textAlign: 'center' }}>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '1rem', fontWeight: 800 }}>{nomeLoja}</h4>
                <p style={{ margin: '2px 0', fontSize: '0.74rem' }}>RECIBO DE PAGAMENTO DE CADERNETA / FIADO</p>
                <div className="cupom-divisor" style={{ borderBottom: '1px dashed #000', margin: '6px 0' }} />
                <div style={{ textAlign: 'left', fontSize: '0.74rem' }}>
                  <p style={{ margin: '1px 0' }}><strong>CLIENTE:</strong> {reciboVisualizar.cliente.nome}</p>
                  <p style={{ margin: '1px 0' }}><strong>DATA/HORA:</strong> {reciboVisualizar.pagamento.data} {reciboVisualizar.pagamento.hora}</p>
                  <p style={{ margin: '1px 0' }}><strong>RECEBIDO POR:</strong> {reciboVisualizar.pagamento.operadorNome}</p>
                  <p style={{ margin: '1px 0' }}><strong>FORMA PGTO:</strong> {reciboVisualizar.pagamento.formaPagamento.toUpperCase()}</p>
                  {reciboVisualizar.pagamento.observacao && (
                    <p style={{ margin: '1px 0' }}><strong>OBS:</strong> {reciboVisualizar.pagamento.observacao}</p>
                  )}
                </div>
                <div className="cupom-divisor" style={{ borderBottom: '1px dashed #000', margin: '6px 0' }} />
              </div>

              <div className="cupom-totais" style={{ fontSize: '0.78rem' }}>
                <div className="cupom-linha-total" style={{ display: 'flex', justifyContent: 'space-between', margin: '2px 0' }}>
                  <span>DÍVIDA ANTERIOR:</span>
                  <span>R$ {reciboVisualizar.pagamento.saldoAnterior.toFixed(2)}</span>
                </div>
                <div
                  className="cupom-linha-total highlight-total"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: '#16a34a',
                    borderTop: '1px dashed #000',
                    paddingTop: '6px',
                    margin: '4px 0',
                    fontSize: '0.94rem',
                  }}
                >
                  <span>VALOR PAGO:</span>
                  <span><strong>R$ {reciboVisualizar.pagamento.valorPago.toFixed(2)}</strong></span>
                </div>
                <div className="cupom-linha-total" style={{ display: 'flex', justifyContent: 'space-between', margin: '2px 0' }}>
                  <span>SALDO RESTANTE:</span>
                  <span><strong>R$ {reciboVisualizar.pagamento.saldoRestante.toFixed(2)}</strong></span>
                </div>
              </div>

              <div className="cupom-divisor" style={{ borderBottom: '1px dashed #000', margin: '6px 0' }} />
              <div className="cupom-footer" style={{ textAlign: 'center', marginTop: '6px' }}>
                <p style={{ fontSize: '0.72rem', margin: '2px 0' }}>Comprovante emitido com sucesso.</p>
                <p style={{ fontSize: '0.62rem', color: '#64748b', margin: '1px 0' }}>
                  Impresso em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }} className="no-print">
              <button
                style={{ flex: 1, padding: '10px', background: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => {
                  imprimirCupomTermico(
                    reciboPrintRef.current || 'area-impressao-termica',
                    '80mm',
                    `Comprovante_Fiado_${reciboVisualizar.cliente.nome.replace(/\s+/g, '_')}`
                  );
                }}
              >
                🖨️ Imprimir Térmica
              </button>
              <button
                style={{ flex: 1, padding: '10px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 600, cursor: 'pointer' }}
                onClick={() => setReciboVisualizar(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL DE EDIÇÃO DA COMPRA NO FIADO */}
      {compraEditando && (() => {
        const totalEditando = itensEditandoCompra.reduce(
          (acc, it) => acc + (Number(it.quantidade) || 0) * (Number(it.preco_unitario) || 0),
          0
        );
        const restanteEditando = Math.max(0, totalEditando - Number(compraEditando.valorPago || 0));
        const produtosEstoqueFiltrados = buscaProdutoEdicao.trim()
          ? estoque
              .filter((p) => correspondeBusca(buscaProdutoEdicao.trim(), p.nome, p.codigo, p.marca))
              .slice(0, 8)
          : [];

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.72)',
              zIndex: 10050,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                width: '100%',
                maxWidth: '580px',
                maxHeight: '90vh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
              }}
            >
              <div style={{ padding: '14px 18px', background: '#1e293b', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800 }}>
                    ✏️ Editar Compra #{compraEditando.id.slice(-6)}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                    {clienteSelecionado?.nome} • {compraEditando.data} às {compraEditando.hora}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCompraEditando(null)}
                  style={{ background: 'transparent', border: 'none', color: '#ffffff', fontSize: '1.1rem', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: '14px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {itensEditandoCompra.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={it.nome}
                        onChange={(e) => {
                          const val = e.target.value;
                          setItensEditandoCompra((prev) =>
                            prev.map((row, rIdx) => (rIdx === idx ? { ...row, nome: val } : row))
                          );
                        }}
                        placeholder="Descrição do produto"
                        style={{
                          flex: '1 1 180px',
                          padding: '6px 8px',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIndiceItemTroca(indiceItemTroca === idx ? null : idx);
                          setBuscaProdutoEdicao('');
                        }}
                        style={{
                          padding: '6px 8px',
                          borderRadius: '7px',
                          border: '1px solid #bfdbfe',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Trocar por outro produto do estoque"
                      >
                        🔄 Trocar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItensEditandoCompra((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                        }
                        style={{
                          padding: '6px 8px',
                          borderRadius: '7px',
                          border: '1px solid #fecdd3',
                          background: '#fff1f2',
                          color: '#be123c',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title="Remover este item"
                      >
                        🗑️
                      </button>
                    </div>

                    {indiceItemTroca === idx && (
                      <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <input
                          type="text"
                          value={buscaProdutoEdicao}
                          onChange={(e) => setBuscaProdutoEdicao(e.target.value)}
                          placeholder="🔍 Digite o nome ou código do produto correto..."
                          style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.78rem' }}
                        />
                        {produtosEstoqueFiltrados.length > 0 && (
                          <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {produtosEstoqueFiltrados.map((prod, pIdx) => (
                              <button
                                key={`${prod.codigo}_${pIdx}`}
                                type="button"
                                onClick={() => {
                                  setItensEditandoCompra((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx
                                        ? {
                                            ...row,
                                            codigo: prod.codigo,
                                            nome: prod.nome,
                                            preco_unitario: Number(prod.preco_venda || 0),
                                            subtotal: Number(
                                              ((Number(row.quantidade) || 1) * Number(prod.preco_venda || 0)).toFixed(2)
                                            ),
                                          }
                                        : row
                                    )
                                  );
                                  setIndiceItemTroca(null);
                                  setBuscaProdutoEdicao('');
                                }}
                                style={{
                                  textAlign: 'left',
                                  padding: '6px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #e2e8f0',
                                  background: '#f8fafc',
                                  fontSize: '0.76rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <span style={{ fontWeight: 700 }}>{prod.nome}</span>
                                <span style={{ color: '#0369a1', fontWeight: 800 }}>
                                  R$ {Number(prod.preco_venda || 0).toFixed(2).replace('.', ',')}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}>
                        <span>Qtd:</span>
                        <input
                          type="number"
                          min="0.01"
                          step="1"
                          value={it.quantidade}
                          onChange={(e) => {
                            const qtd = Math.max(0, parseFloat(e.target.value) || 0);
                            setItensEditandoCompra((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx
                                  ? {
                                      ...row,
                                      quantidade: qtd,
                                      subtotal: Number((qtd * (Number(row.preco_unitario) || 0)).toFixed(2)),
                                    }
                                  : row
                              )
                            );
                          }}
                          style={{ width: '68px', padding: '5px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 700, textAlign: 'center' }}
                        />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}>
                        <span>Unit. (R$):</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={it.preco_unitario}
                          onChange={(e) => {
                            const unit = Math.max(0, parseFloat(e.target.value) || 0);
                            setItensEditandoCompra((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx
                                  ? {
                                      ...row,
                                      preco_unitario: unit,
                                      subtotal: Number(((Number(row.quantidade) || 0) * unit).toFixed(2)),
                                    }
                                  : row
                              )
                            );
                          }}
                          style={{ width: '84px', padding: '5px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 700, textAlign: 'right' }}
                        />
                      </label>
                      <span style={{ marginLeft: 'auto', fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                        Subtotal: R$ {((Number(it.quantidade) || 0) * (Number(it.preco_unitario) || 0)).toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Adicionar novo item na compra */}
                <div style={{ background: '#f0fdf4', border: '1px dashed #86efac', borderRadius: '10px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#166534' }}>
                    ➕ Adicionar item nesta compra
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={novoItemDescEdicao}
                      onChange={(e) => setNovoItemDescEdicao(e.target.value)}
                      placeholder="Descrição do produto"
                      style={{ flex: '1 1 160px', padding: '6px 8px', borderRadius: '7px', border: '1px solid #bbf7d0', fontSize: '0.78rem' }}
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={novoItemValorEdicao}
                      onChange={(e) => setNovoItemValorEdicao(e.target.value)}
                      placeholder="Valor R$"
                      style={{ width: '80px', padding: '6px 8px', borderRadius: '7px', border: '1px solid #bbf7d0', fontSize: '0.78rem' }}
                    />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={novoItemQtdEdicao}
                      onChange={(e) => setNovoItemQtdEdicao(e.target.value)}
                      placeholder="Qtd"
                      style={{ width: '58px', padding: '6px 6px', borderRadius: '7px', border: '1px solid #bbf7d0', fontSize: '0.78rem', textAlign: 'center' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const desc = novoItemDescEdicao.trim();
                        const val = parseFloat(novoItemValorEdicao.replace(',', '.')) || 0;
                        const qtd = Math.max(1, parseFloat(novoItemQtdEdicao) || 1);
                        if (!desc || val <= 0) return;
                        setItensEditandoCompra((prev) => [
                          ...prev,
                          {
                            codigo: 'AVULSO_' + Date.now().toString().slice(-5),
                            nome: desc,
                            quantidade: qtd,
                            preco_unitario: val,
                            subtotal: Number((qtd * val).toFixed(2)),
                          },
                        ]);
                        setNovoItemDescEdicao('');
                        setNovoItemValorEdicao('');
                        setNovoItemQtdEdicao('1');
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '7px',
                        border: 'none',
                        background: '#16a34a',
                        color: '#ffffff',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      + Incluir
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ padding: '12px 18px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                    Novo Total: R$ {totalEditando.toFixed(2).replace('.', ',')}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#dc2626', fontWeight: 700 }}>
                    Resta pagar: R$ {restanteEditando.toFixed(2).replace('.', ',')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setCompraEditando(null)}
                    style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={salvarEdicaoCompraFiado}
                    style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#ffffff', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer' }}
                  >
                    💾 Salvar Alterações
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
