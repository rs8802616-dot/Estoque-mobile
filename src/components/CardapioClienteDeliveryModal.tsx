import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ItemEstoque,
  Supermercado,
  ConfiguracaoDelivery,
  PedidoDelivery,
  ItemPedidoDelivery,
  TaxaBairro,
} from '../types';
import {
  DEFAULT_CONFIG_DELIVERY,
  verificarStatusFuncionamentoDelivery,
} from '../utils/deliveryHorarios';
import { mascaraTelefone } from '../lib/mascaras';
import { obterDataLocalISO } from '../lib/dateUtils';
import {
  calcularProximoNumeroPedidoCiclico,
  formatarNumeroPedido,
} from '../utils/formatters';
import {
  cancelarMeuPedidoClienteServidor,
  ComprovantePedidoCliente,
  consultarMeusPedidosClienteServidor,
  criarPedidoClienteServidor,
  excluirMeusDadosClienteServidor,
} from '../lib/authClient';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import { PixIcon } from './PixIcon';
import {
  X,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  MapPin,
  Clock,
  ShieldCheck,
  ChevronRight,
  CheckCircle2,
  Bike,
  Sparkles,
  KeyRound,
  ArrowLeft,
  Copy,
  Check,
  Phone,
  Store,
  Send,
  Lock,
  AlertTriangle,
  FileText,
  Trash2,
} from 'lucide-react';

interface CardapioClienteDeliveryModalProps {
  visivel: boolean;
  onFechar: () => void;
  estoque: ItemEstoque[];
  loja: Supermercado | null;
  configDelivery: ConfiguracaoDelivery;
  onCriarPedido: (novoPedido: PedidoDelivery, opcoes?: { jaSalvoServidor?: boolean }) => void;
  onAtualizarPedidoCliente?: (pedidoAtualizado: PedidoDelivery) => void;
  pedidosExistentes?: PedidoDelivery[];
  onTrocarParaFuncionario?: () => void;
  modoTelaCheia?: boolean;
  obterFotoProduto?: (codigo: string, fotoFallback?: string) => string;
  obterNomeProduto?: (codigo: string, nomeFallback?: string) => string;
  carregando?: boolean;
}

interface ItemCarrinhoCliente {
  item: ItemEstoque;
  qtd: number;
}

const BAIRROS_PADRAO: TaxaBairro[] = [
  { id: 'b1', nome: 'Centro', bairro: 'Centro', taxa: 5.00, valor: 5.00 },
  { id: 'b2', nome: 'Jardim América', bairro: 'Jardim América', taxa: 7.00, valor: 7.00 },
  { id: 'b3', nome: 'Vila Nova', bairro: 'Vila Nova', taxa: 6.00, valor: 6.00 },
  { id: 'b4', nome: 'Bela Vista', bairro: 'Bela Vista', taxa: 6.50, valor: 6.50 },
  { id: 'b5', nome: 'Consolação', bairro: 'Consolação', taxa: 6.50, valor: 6.50 },
  { id: 'b6', nome: 'Pinheiros', bairro: 'Pinheiros', taxa: 8.00, valor: 8.00 },
  { id: 'b7', nome: 'Outro Bairro (Taxa Padrão)', bairro: 'Outro Bairro (Taxa Padrão)', taxa: 8.00, valor: 8.00 },
];

export const CardapioClienteDeliveryModal: React.FC<CardapioClienteDeliveryModalProps> = ({
  visivel,
  onFechar,
  estoque = [],
  loja,
  configDelivery: configDeliveryProp,
  onCriarPedido,
  onAtualizarPedidoCliente,
  pedidosExistentes = [],
  onTrocarParaFuncionario,
  modoTelaCheia = false,
  obterFotoProduto,
  obterNomeProduto,
  carregando = false,
}) => {
  const configDelivery = configDeliveryProp ?? DEFAULT_CONFIG_DELIVERY;
  const lojaScopeId = String(loja?.id || 'loja_matriz_01').trim();
  const chaveComprovantes = `delivery_meus_comprovantes_${lojaScopeId}`;
  const chaveMeusPedidosLocal = `delivery_meus_pedidos_${lojaScopeId}`;
  const chaveNomeCliente = `delivery_cliente_nome_${lojaScopeId}`;
  const chaveTelefoneCliente = `delivery_cliente_telefone_${lojaScopeId}`;
  const chaveEnderecoCliente = `delivery_cliente_endereco_${lojaScopeId}`;
  const chaveBairroCliente = `delivery_bairro_selecionado_${lojaScopeId}`;
  const chaveUltimoPedidoId = `delivery_ultimo_pedido_id_${lojaScopeId}`;

  // Etapa atual: 'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos'
  const [etapa, setEtapa] = useState<'vitrine' | 'carrinho' | 'checkout' | 'rastreio' | 'meus_pedidos'>('vitrine');

  // Tipo de Pedido: 'delivery' ou 'retirada' (estilo AtendeJá)
  const [tipoPedido, setTipoPedido] = useState<'delivery' | 'retirada'>('delivery');

  // Comprovantes exclusivos deste aparelho para esta loja (id + PIN) — impede qualquer acesso a pedidos de outros clientes ou de outras lojas
  const [meusComprovantes, setMeusComprovantes] = useState<ComprovantePedidoCliente[]>(() => {
    try {
      const raw = localStorage.getItem(chaveComprovantes);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((c) => c && typeof c.pedidoId === 'string' && typeof c.codigoEntregaPin === 'string')
        : [];
    } catch {
      return [];
    }
  });

  // Pedido ativo em acompanhamento e pedidos exclusivos deste cliente nesta loja
  const [pedidoAtivoRastreio, setPedidoAtivoRastreio] = useState<PedidoDelivery | null>(null);
  const [pedidosLocaisSync, setPedidosLocaisSync] = useState<PedidoDelivery[]>(() => {
    try {
      const raw = localStorage.getItem(chaveMeusPedidosLocal);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Controles de envio, cancelamento (padrão Zé Delivery) e Política/LGPD
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [pedidoParaCancelarCliente, setPedidoParaCancelarCliente] = useState<PedidoDelivery | null>(null);
  const [motivoCancelamentoCliente, setMotivoCancelamentoCliente] = useState('');
  const [cancelandoPedidoCliente, setCancelandoPedidoCliente] = useState(false);
  const [modalPrivacidadeVisivel, setModalPrivacidadeVisivel] = useState(false);
  const [confirmandoExclusaoDados, setConfirmandoExclusaoDados] = useState(false);
  const [excluindoDadosCliente, setExcluindoDadosCliente] = useState(false);
  const [avisoPrivacidadeResultado, setAvisoPrivacidadeResultado] = useState<string | null>(null);

  const atualizarPedidosPropriosLocal = (lista: PedidoDelivery[]) => {
    const mapaComprovantes = new Map<string, string>();
    meusComprovantes.forEach((c) => mapaComprovantes.set(c.pedidoId, c.codigoEntregaPin));
    const filtrados = (lista || []).filter((p) => {
      if (!p || !p.id || String(p.lojaId || '') !== lojaScopeId) return false;
      const pinComp = mapaComprovantes.get(p.id);
      return Boolean(pinComp && pinComp === String(p.codigoEntregaPin || ''));
    });
    setPedidosLocaisSync(filtrados);
    try {
      localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(filtrados));
    } catch {}
    setPedidoAtivoRastreio((prev) => {
      if (!prev) return prev;
      const atualizado = filtrados.find((p) => p.id === prev.id);
      return atualizado || prev;
    });
  };

  // Recarrega os dados isolados quando trocar de loja
  useEffect(() => {
    try {
      const rawComp = localStorage.getItem(chaveComprovantes);
      const compParsed = rawComp ? JSON.parse(rawComp) : [];
      setMeusComprovantes(
        Array.isArray(compParsed)
          ? compParsed.filter((c) => c && typeof c.pedidoId === 'string' && typeof c.codigoEntregaPin === 'string')
          : []
      );
    } catch {
      setMeusComprovantes([]);
    }
    try {
      const rawPed = localStorage.getItem(chaveMeusPedidosLocal);
      const pedParsed = rawPed ? JSON.parse(rawPed) : [];
      setPedidosLocaisSync(Array.isArray(pedParsed) ? pedParsed : []);
    } catch {
      setPedidosLocaisSync([]);
    }
    setPedidoAtivoRastreio(null);
  }, [lojaScopeId]);

  // Sincroniza EXCLUSIVAMENTE os pedidos do próprio cliente via /api/cliente-delivery (exige lojaId + pedidoId + PIN)
  useEffect(() => {
    if (!visivel || !lojaScopeId || meusComprovantes.length === 0) return;
    let ativo = true;
    const buscarProprios = async () => {
      const res = await consultarMeusPedidosClienteServidor(lojaScopeId, meusComprovantes);
      if (!ativo || !res.sucesso || res.fallbackLocal) return;
      atualizarPedidosPropriosLocal(res.pedidos);
    };
    void buscarProprios();
    const deveMonitorarTempoReal = etapa === 'rastreio' || etapa === 'meus_pedidos';
    const interval = deveMonitorarTempoReal ? window.setInterval(buscarProprios, 8000) : null;
    return () => {
      ativo = false;
      if (interval) window.clearInterval(interval);
    };
  }, [visivel, lojaScopeId, etapa, meusComprovantes]);

  // Busca e categoria
  const [busca, setBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string>('todos');

  // Lista de bairros/rotas disponíveis para cálculo de taxa (prioriza rotas configuradas na loja)
  const rotasConfiguradas = useMemo(() => {
    if (Array.isArray(configDelivery?.taxasBairro) && configDelivery.taxasBairro.length > 0) {
      return configDelivery.taxasBairro.filter((r) => r && r.ativo !== false);
    }
    if (Array.isArray(loja?.taxas_bairro) && loja.taxas_bairro.length > 0) {
      return loja.taxas_bairro.filter((r) => r && r.ativo !== false);
    }
    return [];
  }, [configDelivery?.taxasBairro, loja?.taxas_bairro]);

  const temTaxasPorBairro = rotasConfiguradas.length > 0;
  const listaBairros = useMemo(() => {
    if (temTaxasPorBairro) {
      return rotasConfiguradas;
    }
    return BAIRROS_PADRAO;
  }, [temTaxasPorBairro, rotasConfiguradas]);

  // Bairro Selecionado (ID ou Nome) — isolado por loja
  const [bairroSelecionadoId, setBairroSelecionadoId] = useState<string>(() => {
    return localStorage.getItem(chaveBairroCliente) || localStorage.getItem('delivery_bairro_selecionado') || '';
  });

  // Endereço de entrega do cliente com persistência isolada por loja
  const [endereco, setEndereco] = useState(() => {
    try {
      const salvo = localStorage.getItem(chaveEnderecoCliente) || localStorage.getItem('delivery_cliente_endereco');
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (parsed && typeof parsed === 'object') {
          return {
            logradouro: parsed.logradouro || '',
            numero: parsed.numero || '',
            complemento: parsed.complemento || '',
            bairro: parsed.bairro || '',
            cidade: parsed.cidade || loja?.cidade || 'São Paulo',
            referencia: parsed.referencia || '',
          };
        }
      }
    } catch {}
    return {
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: loja?.cidade || 'São Paulo',
      referencia: '',
    };
  });

  // Dados do cliente (isolados por loja — nunca preenche com pedido de outro cliente)
  const [nomeCliente, setNomeCliente] = useState(() => {
    try {
      return localStorage.getItem(chaveNomeCliente) || localStorage.getItem('delivery_cliente_nome') || '';
    } catch {
      return '';
    }
  });

  const [telefoneCliente, setTelefoneCliente] = useState(() => {
    try {
      return localStorage.getItem(chaveTelefoneCliente) || localStorage.getItem('delivery_cliente_telefone') || '';
    } catch {
      return '';
    }
  });

  const [observacaoGeral, setObservacaoGeral] = useState('');
  const [extrasCheckoutAbertos, setExtrasCheckoutAbertos] = useState(false);

  // Carrinho do cliente
  const [carrinho, setCarrinho] = useState<Record<string, ItemCarrinhoCliente>>({});

  // Forma de pagamento
  const [formaPagamento, setFormaPagamento] = useState<'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro'>('pix');
  const [trocoPara, setTrocoPara] = useState<string>('');
  const [pixCopiado, setPixCopiado] = useState(false);

  // Calcula a taxa de entrega baseada no bairro selecionado e tipo de pedido
  const taxaEntregaCalculada = useMemo(() => {
    if (tipoPedido === 'retirada') return 0;
    if (!temTaxasPorBairro) {
      return Number(configDelivery?.taxaEntregaFixa ?? loja?.taxa_entrega ?? 5.0) || 0;
    }
    const porId = listaBairros.find((b) => b.id === bairroSelecionadoId);
    if (porId) return Number(porId.taxa ?? porId.valor) || 0;
    const porNome = listaBairros.find(
      (b) => (b.nome || b.bairro || '').trim().toLowerCase() === (endereco.bairro || '').trim().toLowerCase()
    );
    if (porNome) return Number(porNome.taxa ?? porNome.valor) || 0;
    return Number(configDelivery?.taxaEntregaFixa ?? loja?.taxa_entrega ?? 6.0) || 0;
  }, [tipoPedido, temTaxasPorBairro, listaBairros, bairroSelecionadoId, endereco.bairro, configDelivery, loja]);

  // Se o endereço já tiver bairro salvo, sincroniza o dropdown com o ID correto sem sobrescrever "Outro Bairro"
  useEffect(() => {
    if (!temTaxasPorBairro) return;
    const selecionadoObj = listaBairros.find((b) => b.id === bairroSelecionadoId);
    const selecionadoEhOutro = Boolean(
      (selecionadoObj?.nome || selecionadoObj?.bairro || '').toLowerCase().includes('outro')
    );
    if (selecionadoEhOutro) return;

    if (endereco.bairro && listaBairros.length > 0) {
      const match = listaBairros.find(
        (b) =>
          (b.nome || b.bairro || '').trim().toLowerCase() ===
          (endereco.bairro || '').trim().toLowerCase()
      );
      if (match && match.id && match.id !== bairroSelecionadoId) {
        setBairroSelecionadoId(match.id);
      }
    } else if (!bairroSelecionadoId && listaBairros.length > 0) {
      const primeiroBairro = listaBairros[0];
      setBairroSelecionadoId(primeiroBairro.id || 'b1');
      const nomePrimeiro = primeiroBairro.nome || primeiroBairro.bairro || '';
      if (nomePrimeiro && !nomePrimeiro.toLowerCase().includes('outro')) {
        setEndereco((prev: any) => (prev.bairro ? prev : { ...prev, bairro: nomePrimeiro }));
      }
    }
  }, [temTaxasPorBairro, endereco.bairro, listaBairros, bairroSelecionadoId]);

  // Altera o bairro selecionado e atualiza o endereço com segurança
  const handleAlterarBairro = (novoId: string) => {
    setBairroSelecionadoId(novoId);
    try {
      localStorage.setItem(chaveBairroCliente, novoId);
    } catch {}
    const bairroObj = listaBairros.find((b) => b.id === novoId);
    const nomeBairro = bairroObj?.nome || bairroObj?.bairro || '';
    if (nomeBairro.toLowerCase().includes('outro')) {
      setEndereco((prev: any) => {
        const atualizado = { ...prev, bairro: '' };
        try {
          localStorage.setItem(chaveEnderecoCliente, JSON.stringify(atualizado));
        } catch {}
        return atualizado;
      });
    } else if (nomeBairro) {
      setEndereco((prev: any) => {
        const atualizado = { ...prev, bairro: nomeBairro };
        try {
          localStorage.setItem(chaveEnderecoCliente, JSON.stringify(atualizado));
        } catch {}
        return atualizado;
      });
    }
  };

  // AUTO-SALVAMENTO EM TEMPO REAL (isolado por loja)
  useEffect(() => {
    if (nomeCliente && nomeCliente.trim()) {
      try {
        localStorage.setItem(chaveNomeCliente, nomeCliente);
      } catch {}
    }
  }, [nomeCliente, chaveNomeCliente]);

  useEffect(() => {
    if (telefoneCliente && telefoneCliente.trim()) {
      try {
        localStorage.setItem(chaveTelefoneCliente, telefoneCliente);
      } catch {}
    }
  }, [telefoneCliente, chaveTelefoneCliente]);

  useEffect(() => {
    if (
      endereco &&
      (endereco.logradouro || endereco.numero || endereco.bairro || endereco.complemento || endereco.referencia)
    ) {
      try {
        localStorage.setItem(chaveEnderecoCliente, JSON.stringify(endereco));
      } catch {}
    }
  }, [endereco, chaveEnderecoCliente]);

  useEffect(() => {
    if (bairroSelecionadoId) {
      try {
        localStorage.setItem(chaveBairroCliente, bairroSelecionadoId);
      } catch {}
    }
  }, [bairroSelecionadoId, chaveBairroCliente]);

  // Restaura dados APENAS de pedidos pertencentes ao próprio aparelho (comprovante id + PIN)
  useEffect(() => {
    try {
      const ultimoPedidoId = localStorage.getItem(chaveUltimoPedidoId);
      if (meusComprovantes.length === 0 || pedidosLocaisSync.length === 0) return;
      const compMap = new Map(meusComprovantes.map((c) => [c.pedidoId, c.codigoEntregaPin]));
      const pedidosProprios = pedidosLocaisSync.filter(
        (p) => p && String(p.lojaId || '') === lojaScopeId && compMap.get(p.id) === String(p.codigoEntregaPin || '')
      );
      if (pedidosProprios.length === 0) return;

      const pedidoAnterior =
        pedidosProprios.find((p) => ultimoPedidoId && p.id === ultimoPedidoId) || pedidosProprios[0];

      if (pedidoAnterior && pedidoAnterior.cliente) {
        if (!nomeCliente && pedidoAnterior.cliente.nome) {
          setNomeCliente(pedidoAnterior.cliente.nome);
        }
        if (!telefoneCliente && pedidoAnterior.cliente.telefone) {
          setTelefoneCliente(pedidoAnterior.cliente.telefone);
        }
        if (
          (!endereco.logradouro || !endereco.numero) &&
          pedidoAnterior.enderecoEntrega &&
          pedidoAnterior.tipo_pedido !== 'retirada' &&
          pedidoAnterior.enderecoEntrega.logradouro !== 'Retirada no Balcão da Loja'
        ) {
          const endAnt = pedidoAnterior.enderecoEntrega;
          setEndereco((prev: any) => ({
            logradouro: prev.logradouro || endAnt.logradouro || '',
            numero: prev.numero || endAnt.numero || '',
            complemento: prev.complemento || endAnt.complemento || '',
            bairro: prev.bairro || endAnt.bairro || '',
            cidade: prev.cidade || endAnt.cidade || loja?.cidade || 'São Paulo',
            referencia: prev.referencia || endAnt.referencia || '',
          }));
        }
      }
    } catch (e) {
      console.warn('Erro ao restaurar histórico próprio:', e);
    }
  }, [pedidosLocaisSync, meusComprovantes, lojaScopeId]);

  // Agrupa produtos por código de barras e nome normalizado (nunca duplica por lote diferente),
  // desconta quantidades já reservadas em pedidos pendentes e oculta esgotados
  const estoqueAgrupado = useMemo(() => {
    const mapaPorCodigo = new Map<string, ItemEstoque>();
    const mapaNomeParaChave = new Map<string, string>();
    const hojeIso = obterDataLocalISO();

    // Soma quantidades já reservadas em pedidos pendentes (aguardando aceite do caixa) para impedir venda dupla da última unidade
    const reservadoPendentePorCodigo = new Map<string, number>();
    const reservadoPendentePorNome = new Map<string, number>();

    const listaPedidosParaReserva: PedidoDelivery[] = (() => {
      const mapaPed = new Map<string, PedidoDelivery>();
      (pedidosExistentes || []).forEach((p) => {
        if (p && p.id) mapaPed.set(p.id, p);
      });
      if (typeof window !== 'undefined' && loja?.id) {
        try {
          const salvos = localStorage.getItem(`pedidos_delivery_${loja.id}`);
          if (salvos) {
            const parsed = JSON.parse(salvos);
            if (Array.isArray(parsed)) {
              const limiteRecenteMs = Date.now() - 2 * 60 * 60 * 1000;
              parsed.forEach((p: PedidoDelivery) => {
                // Só considera reservas locais recentes (últimas 2h) para evitar estoque preso de pedidos antigos
                if (p && p.id && !mapaPed.has(p.id) && (p.timestamp || 0) >= limiteRecenteMs) {
                  mapaPed.set(p.id, p);
                }
              });
            }
          }
        } catch {}
      }
      return Array.from(mapaPed.values());
    })();

    listaPedidosParaReserva.forEach((ped) => {
      if (!ped || ped.status !== 'pendente') return;
      (ped.itens || []).forEach((it) => {
        const qtdPed = Math.max(0, Number(it.quantidade) || 0);
        if (qtdPed <= 0) return;
        const cod = String(it.codigo || '').trim();
        const nome = String(it.nome || '').trim().toLowerCase();
        if (cod) {
          reservadoPendentePorCodigo.set(cod, (reservadoPendentePorCodigo.get(cod) || 0) + qtdPed);
        } else if (nome) {
          reservadoPendentePorNome.set(nome, (reservadoPendentePorNome.get(nome) || 0) + qtdPed);
        }
      });
    });

    estoque.forEach((p) => {
      if (!p) return;
      const codLimpo = String(p.codigo || p.codigo_barras || '').trim();
      const nomeResolvido = (obterNomeProduto ? obterNomeProduto(codLimpo, p.nome) : p.nome || '').trim();
      const fotoResolvida = (obterFotoProduto ? obterFotoProduto(codLimpo, p.foto) : p.foto || '').trim();
      const nomeChave = nomeResolvido.toLowerCase();

      const isIlimitado = Boolean(p.estoqueIlimitado || p.tipoCadastro === 'interno');
      // Se o lote estiver vencido (e não for produção contínua/ilimitado), não soma como saldo disponível para o cliente
      const loteVencido = !isIlimitado && p.validade && p.validade < hojeIso;
      const qtdValidaLote = loteVencido ? 0 : Math.max(0, Number(p.quantidade) || 0);

      // Determina chave única (une lotes de mesmo código ou de mesmo nome exato)
      let chave = codLimpo || nomeChave;
      if (!chave) return;
      if (!mapaPorCodigo.has(chave) && nomeChave && mapaNomeParaChave.has(nomeChave)) {
        chave = mapaNomeParaChave.get(nomeChave)!;
      }

      const existente = mapaPorCodigo.get(chave);
      if (!existente) {
        mapaPorCodigo.set(chave, {
          ...p,
          codigo: codLimpo || p.codigo,
          nome: nomeResolvido || p.nome,
          foto: fotoResolvida || p.foto,
          preco_venda: Number(p.preco_venda) || 0,
          preco_custo: Number(p.preco_custo) || 0,
          quantidade: isIlimitado ? 99999 : qtdValidaLote,
          estoqueIlimitado: isIlimitado,
        });
        if (nomeChave) {
          mapaNomeParaChave.set(nomeChave, chave);
        }
      } else {
        const ilimitadoCombinado = Boolean(existente.estoqueIlimitado || isIlimitado);
        mapaPorCodigo.set(chave, {
          ...existente,
          nome: existente.nome || nomeResolvido,
          foto: existente.foto || fotoResolvida,
          preco_venda: Number(existente.preco_venda) > 0 ? Number(existente.preco_venda) : (Number(p.preco_venda) || 0),
          quantidade: ilimitadoCombinado
            ? 99999
            : (Number(existente.quantidade) || 0) + qtdValidaLote,
          estoqueIlimitado: ilimitadoCombinado,
          tipoCadastro: ilimitadoCombinado ? 'interno' : existente.tipoCadastro,
        });
      }
    });

    // Subtrai reservas de pedidos pendentes e filtra produtos esgotados (saldo <= 0)
    return Array.from(mapaPorCodigo.values())
      .map((item) => {
        const isIlimitado = Boolean(item.estoqueIlimitado || item.tipoCadastro === 'interno');
        if (isIlimitado) return item;
        const cod = String(item.codigo || '').trim();
        const nome = String(item.nome || '').trim().toLowerCase();
        const reservado = (cod ? reservadoPendentePorCodigo.get(cod) : 0) || (nome ? reservadoPendentePorNome.get(nome) : 0) || 0;
        const saldoLiquido = Math.max(0, (Number(item.quantidade) || 0) - reservado);
        return {
          ...item,
          quantidade: saldoLiquido,
        };
      })
      .filter((item) => {
        const isIlimitado = Boolean(item.estoqueIlimitado || item.tipoCadastro === 'interno');
        return isIlimitado || (Number(item.quantidade) || 0) > 0;
      })
      .sort((a, b) =>
        (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base', numeric: true })
      );
  }, [estoque, pedidosExistentes, loja?.id, obterFotoProduto, obterNomeProduto]);

  // Categorias únicas baseadas no estoque real
  const categoriasDisponiveis = useMemo(() => {
    const setCat = new Set<string>();
    estoqueAgrupado.forEach((p) => {
      if (p.categoria && p.categoria.trim()) {
        setCat.add(p.categoria.trim());
      }
    });
    return Array.from(setCat).sort();
  }, [estoqueAgrupado]);

  // Contadores por tipo no estilo do PDV
  const countInternos = useMemo(() => {
    return estoqueAgrupado.filter((p) => p.tipoCadastro === 'interno' || p.estoqueIlimitado).length;
  }, [estoqueAgrupado]);

  const countPadrao = useMemo(() => {
    return estoqueAgrupado.filter((p) => p.tipoCadastro !== 'interno' && !p.estoqueIlimitado).length;
  }, [estoqueAgrupado]);

  // Filtragem de produtos idêntica ao PDV
  const produtosDisponiveis = useMemo(() => {
    return estoqueAgrupado.filter((p) => {
      // Busca
      if (busca.trim()) {
        const b = busca.toLowerCase().trim();
        const bNormalized = b.replace(/[.\-_]/g, ' ');
        const nome = (p.nome || '').toLowerCase();
        const nomeNormalized = nome.replace(/[.\-_]/g, ' ');
        const marca = (p.marca || '').toLowerCase();
        const cod = (p.codigo || '').toLowerCase();
        if (!nome.includes(b) && !nomeNormalized.includes(bNormalized) && !marca.includes(b) && !cod.includes(b)) {
          return false;
        }
      }

      // Filtro de Categoria / Tipo (Igual ao PDV)
      if (categoriaSelecionada === 'todos') return true;
      if (categoriaSelecionada === 'interno') {
        return p.tipoCadastro === 'interno' || p.estoqueIlimitado;
      }
      if (categoriaSelecionada === 'padrao') {
        return p.tipoCadastro !== 'interno' && !p.estoqueIlimitado;
      }
      return p.categoria === categoriaSelecionada;
    });
  }, [estoqueAgrupado, busca, categoriaSelecionada]);

  // Carregamento progressivo sob demanda na rolagem (Lazy Load na vitrine do cliente)
  const [limiteVisivelCliente, setLimiteVisivelCliente] = useState<number>(48);
  const sentinelaScrollClienteRef = useRef<HTMLDivElement | null>(null);

  // Reseta para 48 itens ao pesquisar ou trocar de categoria
  useEffect(() => {
    setLimiteVisivelCliente(48);
  }, [busca, categoriaSelecionada]);

  // Observer para carregar mais itens conforme o cliente rola para baixo
  useEffect(() => {
    const sentinela = sentinelaScrollClienteRef.current;
    if (!sentinela || limiteVisivelCliente >= produtosDisponiveis.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLimiteVisivelCliente((prev) =>
            prev < produtosDisponiveis.length ? Math.min(prev + 48, produtosDisponiveis.length) : prev
          );
        }
      },
      { rootMargin: '600px', threshold: 0 }
    );
    observer.observe(sentinela);
    return () => observer.disconnect();
  }, [produtosDisponiveis.length, limiteVisivelCliente]);

  const totalItensCliente = produtosDisponiveis.length;

  const produtosExibicao = useMemo(() => {
    return produtosDisponiveis.slice(0, limiteVisivelCliente);
  }, [produtosDisponiveis, limiteVisivelCliente]);

  // Chave única no carrinho (evita colisão quando produto interno não possui código)
  const obterChaveItemCarrinho = (item: Pick<ItemEstoque, 'codigo' | 'nome'>): string =>
    String(item.codigo || '').trim() || `nome:${String(item.nome || '').trim().toLowerCase()}`;

  // Adicionar ao carrinho respeitando o estoque disponível somado dos lotes
  const adicionarAoCarrinho = (item: ItemEstoque) => {
    const isIlimitado = Boolean(item.estoqueIlimitado || item.tipoCadastro === 'interno');
    const maxDisponivel = isIlimitado ? 99999 : (Number(item.quantidade) || 0);
    if (maxDisponivel <= 0) return;

    const chave = obterChaveItemCarrinho(item);
    setCarrinho((prev) => {
      const atual = prev[chave]?.qtd || 0;
      if (!isIlimitado && atual >= maxDisponivel) {
        alert(`⚠️ Quantidade máxima disponível em estoque atingida (${maxDisponivel} un).`);
        return prev;
      }
      return {
        ...prev,
        [chave]: { item, qtd: atual + 1 },
      };
    });
  };

  // Remover do carrinho
  const removerDoCarrinho = (chaveOuCodigo: string) => {
    setCarrinho((prev) => {
      const chave = prev[chaveOuCodigo] ? chaveOuCodigo : obterChaveItemCarrinho({ codigo: chaveOuCodigo, nome: '' });
      const atual = prev[chave]?.qtd || 0;
      if (atual <= 1) {
        const copia = { ...prev };
        delete copia[chave];
        return copia;
      }
      return {
        ...prev,
        [chave]: { ...prev[chave], qtd: atual - 1 },
      };
    });
  };

  // Cálculos do carrinho
  const itensCarrinho: ItemCarrinhoCliente[] = Object.values(carrinho);
  const totalItensQtd: number = itensCarrinho.reduce((acc, cur) => acc + (Number(cur.qtd) || 0), 0);
  const subtotalCarrinho: number = itensCarrinho.reduce((acc, cur) => acc + ((Number(cur.item.preco_venda) || 0) * (Number(cur.qtd) || 0)), 0);
  const valorTotalFinal: number = subtotalCarrinho + (totalItensQtd > 0 ? (Number(taxaEntregaCalculada) || 0) : 0);

  // Copiar chave PIX
  const handleCopiarPix = (chave: string) => {
    navigator.clipboard.writeText(chave);
    setPixCopiado(true);
    setTimeout(() => setPixCopiado(false), 2500);
  };

  // Status de funcionamento do delivery (reavaliado periodicamente a cada 30s)
  const [tickHorario, setTickHorario] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTickHorario((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const statusLoja = useMemo(() => {
    return verificarStatusFuncionamentoDelivery(configDelivery);
  }, [configDelivery, tickHorario]);

  // Garante que a forma de pagamento selecionada esteja habilitada nas configurações da loja
  useEffect(() => {
    const aceitaPix = configDelivery.aceitaPix !== false;
    const aceitaCartao = configDelivery.aceitaCartaoEntrega !== false;
    const aceitaDinheiro = configDelivery.aceitaDinheiro !== false;

    const atualValida =
      (formaPagamento === 'pix' && aceitaPix) ||
      ((formaPagamento === 'cartao_credito' || formaPagamento === 'cartao_debito') && aceitaCartao) ||
      (formaPagamento === 'dinheiro' && aceitaDinheiro);

    if (!atualValida) {
      if (aceitaPix) setFormaPagamento('pix');
      else if (aceitaCartao) setFormaPagamento('cartao_credito');
      else if (aceitaDinheiro) setFormaPagamento('dinheiro');
    }
  }, [configDelivery.aceitaPix, configDelivery.aceitaCartaoEntrega, configDelivery.aceitaDinheiro, formaPagamento]);

  // Finalizar Pedido (com numeração sequencial cíclica 0001..1000 por loja no servidor)
  const handleFinalizarPedido = async () => {
    if (enviandoPedido) return;
    const statusAgora = verificarStatusFuncionamentoDelivery(configDelivery);
    if (!statusAgora.aberta) {
      alert(statusAgora.motivo || 'A loja está fechada para delivery no momento!');
      return;
    }
    if (itensCarrinho.length === 0 || totalItensQtd <= 0) {
      alert('Sua sacola está vazia. Adicione ao menos 1 produto antes de finalizar.');
      setEtapa('vitrine');
      return;
    }
    if (!nomeCliente.trim() || !telefoneCliente.trim()) {
      alert('Por favor, informe seu nome e WhatsApp para contato.');
      return;
    }
    if (tipoPedido === 'delivery' && (!endereco.logradouro.trim() || !endereco.numero.trim() || !endereco.bairro.trim())) {
      alert('Por favor, preencha o endereço completo de entrega (Rua, Número e Bairro).');
      return;
    }
    if (subtotalCarrinho < (configDelivery.valorMinimoPedido || 0)) {
      alert(`O pedido mínimo desta loja é de R$ ${(configDelivery.valorMinimoPedido || 0).toFixed(2)}.`);
      return;
    }
    if (formaPagamento === 'dinheiro' && trocoPara.trim()) {
      const trocoNum = Number(trocoPara.replace(',', '.'));
      if (!Number.isFinite(trocoNum) || trocoNum < valorTotalFinal) {
        alert(`O valor para troco deve ser maior ou igual ao total do pedido (R$ ${valorTotalFinal.toFixed(2)}).`);
        return;
      }
    }

    // Validação estrita de estoque em tempo real no momento exato do envio (impede compra dupla da última unidade)
    for (const c of itensCarrinho) {
      const isIlimitado = Boolean(c.item.estoqueIlimitado || c.item.tipoCadastro === 'interno');
      if (isIlimitado) continue;

      const codItem = String(c.item.codigo || '').trim();
      const nomeItem = String(c.item.nome || '').trim().toLowerCase();
      const prodAtualizado = estoqueAgrupado.find(
        (p) =>
          (codItem && String(p.codigo || '').trim() === codItem) ||
          (nomeItem && String(p.nome || '').trim().toLowerCase() === nomeItem)
      );
      const saldoDisponivelAgora = prodAtualizado ? Math.max(0, Number(prodAtualizado.quantidade) || 0) : 0;

      if (c.qtd > saldoDisponivelAgora) {
        alert(
          saldoDisponivelAgora <= 0
            ? `⚠️ Ops! O produto "${c.item.nome}" acabou de esgotar (ou sua última unidade já foi reservada em outro pedido simultâneo).\n\nEle foi removido da sua sacola automaticamente.`
            : `⚠️ Estoque atualizado! Restam apenas ${saldoDisponivelAgora} un. disponíveis do produto "${c.item.nome}".\n\nAjustamos a quantidade na sua sacola.`
        );
        setCarrinho((prev) => {
          const copia = { ...prev };
          const chaveItem = obterChaveItemCarrinho(c.item);
          if (saldoDisponivelAgora <= 0) {
            delete copia[chaveItem];
          } else if (copia[chaveItem]) {
            copia[chaveItem] = { ...copia[chaveItem], qtd: saldoDisponivelAgora };
          }
          return copia;
        });
        setEtapa('carrinho');
        return;
      }
    }

    try {
      localStorage.setItem(chaveNomeCliente, nomeCliente);
      localStorage.setItem(chaveTelefoneCliente, telefoneCliente);
      localStorage.setItem(chaveEnderecoCliente, JSON.stringify(endereco));
      localStorage.setItem(chaveBairroCliente, bairroSelecionadoId);
    } catch {}

    const pinGerado = (() => {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return String(100000 + (arr[0] % 900000));
      }
      return String(Math.floor(100000 + Math.random() * 900000));
    })();

    const maiorNumeroLocal = Math.max(
      0,
      ...[...(pedidosExistentes || []), ...(pedidosLocaisSync || [])]
        .filter((p) => String(p?.lojaId || '') === lojaScopeId)
        .map((p) => {
          const n = Number(p?.numeroPedido || 0);
          return Number.isFinite(n) && n >= 1 && n <= 1000 ? n : 0;
        })
    );
    const numeroFallbackCiclico = calcularProximoNumeroPedidoCiclico(maiorNumeroLocal);
    const agora = new Date();

    const itensPedido: ItemPedidoDelivery[] = itensCarrinho.map((c) => ({
      codigo: c.item.codigo,
      nome: c.item.nome,
      quantidade: c.qtd,
      preco_unitario: c.item.preco_venda,
      preco_custo: c.item.preco_custo || 0,
      subtotal: c.item.preco_venda * c.qtd,
      foto: c.item.foto,
      lote: c.item.lote,
      validade: c.item.validade,
    }));

    const idGerado = `del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const rascunhoPedido: PedidoDelivery = {
      id: idGerado,
      numeroPedido: numeroFallbackCiclico,
      lojaId: lojaScopeId,
      data: obterDataLocalISO(agora),
      hora: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      timestamp: agora.getTime(),
      cliente: {
        nome: nomeCliente,
        telefone: telefoneCliente,
        maior18AnosConfirmado: true,
      },
      enderecoEntrega: tipoPedido === 'retirada' ? {
        logradouro: 'Retirada no Balcão da Loja',
        numero: 'S/N',
        bairro: 'Loja Física',
        cidade: loja?.nome || 'Balcão',
        referencia: 'Cliente irá retirar pessoalmente',
      } : endereco,
      itens: itensPedido,
      subtotal: subtotalCarrinho,
      taxaEntrega: taxaEntregaCalculada,
      valorTotal: valorTotalFinal,
      formaPagamento,
      trocoPara: formaPagamento === 'dinheiro' && trocoPara ? Number(trocoPara) : undefined,
      status: 'pendente',
      tipo_pedido: tipoPedido,
      observacao: observacaoGeral,
      codigoEntregaPin: pinGerado,
    };

    setEnviandoPedido(true);
    let pedidoFinal = rascunhoPedido;
    let jaSalvoServidor = false;

    try {
      const resSrv = await criarPedidoClienteServidor(lojaScopeId, rascunhoPedido);
      if (resSrv.sucesso && resSrv.pedido) {
        pedidoFinal = {
          ...resSrv.pedido,
          codigoEntregaPin: resSrv.pedido.codigoEntregaPin || pinGerado,
        };
        jaSalvoServidor = true;
      } else if (!resSrv.fallbackLocal && resSrv.erro) {
        alert(resSrv.erro);
        setEnviandoPedido(false);
        return;
      }
    } finally {
      setEnviandoPedido(false);
    }

    const novoComprovante: ComprovantePedidoCliente = {
      pedidoId: pedidoFinal.id,
      codigoEntregaPin: pedidoFinal.codigoEntregaPin,
    };
    const proximosComprovantes = [
      novoComprovante,
      ...meusComprovantes.filter((c) => c.pedidoId !== pedidoFinal.id),
    ].slice(0, 30);
    setMeusComprovantes(proximosComprovantes);
    const proximosPedidosProprios = [
      pedidoFinal,
      ...pedidosLocaisSync.filter((p) => p.id !== pedidoFinal.id),
    ].slice(0, 30);
    setPedidosLocaisSync(proximosPedidosProprios);

    try {
      localStorage.setItem(chaveComprovantes, JSON.stringify(proximosComprovantes));
      localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(proximosPedidosProprios));
      localStorage.setItem(chaveUltimoPedidoId, pedidoFinal.id);
    } catch {}

    onCriarPedido(pedidoFinal, { jaSalvoServidor });
    setPedidoAtivoRastreio(pedidoFinal);
    setCarrinho({});
    setEtapa('rastreio');
  };

  // Enviar pedido no WhatsApp da loja
  const handleEnviarPedidoWhatsAppLoja = (pedido: PedidoDelivery) => {
    const end = pedido.enderecoEntrega;
    const enderecoCompleto = pedido.tipo_pedido === 'retirada' 
      ? '🛍️ *RETIRADA NO BALCÃO DA LOJA*'
      : `${end.logradouro}, ${end.numero}${end.complemento ? ' - ' + end.complemento : ''}, ${end.bairro}`;

    const listaItens = (pedido.itens || [])
      .map((it) => `• ${it.quantidade}x ${it.nome} - R$ ${it.subtotal.toFixed(2)}`)
      .join('\n');

    const numFmt = formatarNumeroPedido(pedido.numeroPedido);
    const texto = `🛵 *NOVO PEDIDO DELIVERY #${numFmt}*\n\n` +
      `🏪 *Estabelecimento:* ${loja?.marca || loja?.nome || 'Supermercado'}\n` +
      `👤 *Cliente:* ${pedido.cliente.nome}\n` +
      `📱 *WhatsApp:* ${pedido.cliente.telefone}\n` +
      `📍 *Endereço:* ${enderecoCompleto}\n` +
      (end.referencia ? `🏷️ *Ref:* ${end.referencia}\n` : '') +
      (pedido.observacao ? `📝 *Obs:* ${pedido.observacao}\n` : '') +
      `\n📦 *Itens do Pedido:*\n${listaItens}\n\n` +
      `🛵 *Taxa de Entrega:* R$ ${pedido.taxaEntrega.toFixed(2)}\n` +
      `💰 *VALOR TOTAL:* R$ ${pedido.valorTotal.toFixed(2)}\n` +
      `💳 *Forma de Pagamento:* ${pedido.formaPagamento.toUpperCase()}\n` +
      (pedido.trocoPara ? `💵 *Troco para:* R$ ${pedido.trocoPara.toFixed(2)}\n` : '') +
      `\n🔐 *PIN de Segurança da Entrega:* ${pedido.codigoEntregaPin}\n` +
      `Aguardando confirmação e preparo!`;

    const foneBruto = String(configDelivery?.telefoneContatoLoja || loja?.telefone || '').replace(/\D/g, '');
    const foneLoja =
      foneBruto.length >= 10 && foneBruto.length <= 11 && !foneBruto.startsWith('55')
        ? `55${foneBruto}`
        : foneBruto;
    const url = foneLoja
      ? `https://api.whatsapp.com/send?phone=${foneLoja}&text=${encodeURIComponent(texto)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Cancelamento na área do cliente seguindo padrão Zé Delivery:
  // Só permite auto-cancelamento enquanto "pendente" (antes de a loja aceitar). Após aceito, orienta falar com a loja.
  const handleConfirmarCancelamentoCliente = async () => {
    if (!pedidoParaCancelarCliente || cancelandoPedidoCliente) return;
    if (pedidoParaCancelarCliente.status !== 'pendente') {
      alert('Este pedido já foi aceito pela loja e está em preparo/entrega. Fale com a loja pelo WhatsApp para solicitar o cancelamento.');
      setPedidoParaCancelarCliente(null);
      return;
    }
    const motivoLimpo = motivoCancelamentoCliente.trim() || 'Desisti da compra';
    setCancelandoPedidoCliente(true);
    try {
      const res = await cancelarMeuPedidoClienteServidor(
        lojaScopeId,
        pedidoParaCancelarCliente.id,
        pedidoParaCancelarCliente.codigoEntregaPin,
        motivoLimpo
      );

      if (!res.fallbackLocal && !res.sucesso) {
        if (res.bloqueadoRegra) {
          alert(res.erro || 'O pedido já foi aceito pela loja. Solicite o cancelamento pelo WhatsApp da loja.');
        } else {
          alert(res.erro || 'Não foi possível cancelar este pedido agora.');
        }
        setPedidoParaCancelarCliente(null);
        return;
      }

      const agora = new Date();
      const pedidoCanceladoLocal: PedidoDelivery = res.pedido
        ? { ...pedidoParaCancelarCliente, ...res.pedido }
        : {
            ...pedidoParaCancelarCliente,
            status: 'cancelado',
            motivoCancelamento: `Cancelado pelo cliente: ${motivoLimpo}`,
            dataFinalizacao: obterDataLocalISO(agora),
            horaFinalizacao: agora.toTimeString().slice(0, 5),
          };

      const proximos = pedidosLocaisSync.map((p) =>
        p.id === pedidoCanceladoLocal.id ? pedidoCanceladoLocal : p
      );
      setPedidosLocaisSync(proximos);
      try {
        localStorage.setItem(chaveMeusPedidosLocal, JSON.stringify(proximos));
      } catch {}
      if (pedidoAtivoRastreio?.id === pedidoCanceladoLocal.id) {
        setPedidoAtivoRastreio(pedidoCanceladoLocal);
      }
      onAtualizarPedidoCliente?.(pedidoCanceladoLocal);
      setPedidoParaCancelarCliente(null);
      setMotivoCancelamentoCliente('');
    } finally {
      setCancelandoPedidoCliente(false);
    }
  };

  const handleSolicitarCancelamentoWhatsApp = (pedido: PedidoDelivery) => {
    const numFmt = formatarNumeroPedido(pedido.numeroPedido);
    const msg =
      `Olá *${loja?.marca || loja?.nome || 'Loja'}*!\n` +
      `Gostaria de solicitar o *cancelamento* do meu *Pedido #${numFmt}* (${pedido.cliente?.nome || nomeCliente || 'Cliente'}).\n` +
      `PIN do pedido: *${pedido.codigoEntregaPin}*`;
    const foneBruto = String(configDelivery?.telefoneContatoLoja || loja?.telefone || '').replace(/\D/g, '');
    const foneLoja =
      foneBruto.length >= 10 && foneBruto.length <= 11 && !foneBruto.startsWith('55')
        ? `55${foneBruto}`
        : foneBruto;
    const url = foneLoja
      ? `https://api.whatsapp.com/send?phone=${foneLoja}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Exclusão / Anonimização de dados pessoais pelo cliente (LGPD Art. 18)
  const handleExcluirDadosClienteLgpd = async () => {
    if (excluindoDadosCliente) return;
    setExcluindoDadosCliente(true);
    setAvisoPrivacidadeResultado(null);
    try {
      const possuiAtivoEmRotaLocal = pedidosDoCliente.some(
        (p) => p.status === 'em_separacao' || p.status === 'pronto' || p.status === 'saiu_para_entrega'
      );
      if (possuiAtivoEmRotaLocal) {
        setAvisoPrivacidadeResultado(
          'Você possui pedido em preparo ou em rota de entrega. Aguarde concluir a entrega (ou solicite o cancelamento à loja) antes de excluir os dados.'
        );
        setConfirmandoExclusaoDados(false);
        return;
      }

      if (meusComprovantes.length > 0) {
        const res = await excluirMeusDadosClienteServidor(lojaScopeId, meusComprovantes);
        if (!res.fallbackLocal && !res.sucesso) {
          setAvisoPrivacidadeResultado(
            res.erro || 'Não foi possível excluir os dados no servidor agora. Tente novamente em instantes.'
          );
          setConfirmandoExclusaoDados(false);
          return;
        }
      }

      try {
        [
          chaveComprovantes,
          chaveMeusPedidosLocal,
          chaveNomeCliente,
          chaveTelefoneCliente,
          chaveEnderecoCliente,
          chaveBairroCliente,
          chaveUltimoPedidoId,
          'delivery_cliente_nome',
          'delivery_cliente_telefone',
          'delivery_cliente_endereco',
          'delivery_bairro_selecionado',
          'delivery_ultimo_pedido_id',
        ].forEach((k) => localStorage.removeItem(k));
      } catch {}

      setNomeCliente('');
      setTelefoneCliente('');
      setEndereco({
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: loja?.cidade || 'São Paulo',
        referencia: '',
      });
      setObservacaoGeral('');
      setMeusComprovantes([]);
      setPedidosLocaisSync([]);
      setPedidoAtivoRastreio(null);
      setConfirmandoExclusaoDados(false);
      setEtapa('vitrine');
      setAvisoPrivacidadeResultado(
        'Seus dados pessoais foram excluídos deste aparelho e anonimizados nos pedidos concluídos/cancelados.'
      );
    } finally {
      setExcluindoDadosCliente(false);
    }
  };

  // Pedidos exclusivos deste cliente nesta loja — validados estritamente por (id + PIN + lojaId) dos comprovantes do próprio aparelho
  const pedidosDoCliente = useMemo(() => {
    const mapaComprovantes = new Map<string, string>();
    for (const c of meusComprovantes) {
      mapaComprovantes.set(c.pedidoId, c.codigoEntregaPin);
    }
    if (mapaComprovantes.size === 0) return [];

    const mapa = new Map<string, PedidoDelivery>();
    for (const p of pedidosExistentes) {
      if (p && String(p.lojaId || '') === lojaScopeId && mapaComprovantes.get(p.id) === String(p.codigoEntregaPin || '')) {
        mapa.set(p.id, p);
      }
    }
    for (const p of pedidosLocaisSync) {
      if (p && String(p.lojaId || '') === lojaScopeId && mapaComprovantes.get(p.id) === String(p.codigoEntregaPin || '')) {
        mapa.set(p.id, p);
      }
    }
    return Array.from(mapa.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [pedidosExistentes, pedidosLocaisSync, meusComprovantes, lojaScopeId]);

  useVoltarHierarquico(visivel, onFechar);

  if (!visivel) return null;

  // Bloqueio imediato do Link do Cliente caso a loja esteja bloqueada ou NÃO tenha a Extensão de Delivery contratada
  const extensaoDeliveryDesativada =
    loja?.status === 'bloqueado' ||
    loja?.permissoesLoja?.delivery === false;

  if (extensaoDeliveryDesativada) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center bg-slate-900/95 p-4"
        style={{ zIndex: 10000000 }}
      >
        <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-7 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center text-3xl mx-auto shadow-xs">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-900">
            Cardápio Digital Indisponível
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            O módulo de <b>Cardápio Online & Delivery</b> não está habilitado para{' '}
            <b className="text-slate-900">{loja?.marca || loja?.nome || 'este estabelecimento'}</b> no momento.
          </p>
          {!modoTelaCheia && (
            <button
              type="button"
              onClick={onFechar}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition cursor-pointer"
            >
              Voltar ao Sistema
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        modoTelaCheia
          ? 'fixed inset-0 flex flex-col bg-[#f1f5f9] overflow-hidden'
          : 'fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200'
      }
      style={{ zIndex: 10000000 }}
    >
      <div
        className={
          modoTelaCheia
            ? 'bg-[#f1f5f9] w-full h-full flex flex-col overflow-hidden text-stone-900'
            : 'bg-[#f1f5f9] border border-stone-200 rounded-3xl max-w-7xl w-full h-[94vh] max-h-[940px] flex flex-col shadow-2xl overflow-hidden text-stone-900'
        }
      >
        
        {/* HEADER MODERNO ESTILO PDV (OTIMIZADO PARA CELULAR E DESKTOP) */}
        <div className="bg-white border-b border-stone-200 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {loja?.logo_url ? (
              <img
                src={loja.logo_url}
                alt={loja.nome}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl object-cover border border-stone-200 shadow-2xs shrink-0"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-black text-base sm:text-lg shrink-0">
                🛵
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-black text-sm sm:text-base text-stone-900 truncate leading-tight">
                  {loja?.marca || loja?.nome || 'Cardápio Digital'}
                </h1>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-black uppercase px-2 py-0.5 rounded-full border items-center gap-1 shrink-0 ${
                    statusLoja.aberta
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-rose-100 text-rose-800 border-rose-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      statusLoja.aberta ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`}
                  />
                  {statusLoja.aberta ? 'Aberto' : 'Fechado'}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-stone-500 leading-tight mt-0.5">
                <span
                  className={`inline-flex sm:hidden items-center gap-1 text-[10px] font-extrabold whitespace-nowrap ${
                    statusLoja.aberta ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      statusLoja.aberta ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`}
                  />
                  {statusLoja.aberta ? 'Aberto' : 'Fechado'}
                </span>
                <span className="sm:hidden text-stone-300">•</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-3 h-3 text-stone-400 shrink-0" />
                  <span>{loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25}-${configDelivery.tempoMaximoMinutos || 45} min`}</span>
                </span>
                <span className="text-stone-300">•</span>
                <span className="whitespace-nowrap font-medium text-stone-600">
                  Taxa: R$ {taxaEntregaCalculada.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Política de Privacidade, Uso e Exclusão de Dados (LGPD) */}
            <button
              type="button"
              onClick={() => {
                setAvisoPrivacidadeResultado(null);
                setConfirmandoExclusaoDados(false);
                setModalPrivacidadeVisivel(true);
              }}
              title="Política de Privacidade, Termos de Uso e Exclusão de Dados (LGPD)"
              className="h-9 px-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="hidden md:inline">Privacidade</span>
            </button>

            {/* Meus Pedidos */}
            <button
              type="button"
              onClick={() => setEtapa('meus_pedidos')}
              title="Meus Pedidos"
              className={`h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                etapa === 'meus_pedidos'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Meus Pedidos</span>
              {pedidosDoCliente.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">
                  {pedidosDoCliente.length}
                </span>
              )}
            </button>

            {/* Sacola / Carrinho */}
            <button
              type="button"
              onClick={() => setEtapa(etapa === 'carrinho' ? 'vitrine' : 'carrinho')}
              title="Sacola de Compras"
              className={`h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                totalItensQtd > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                  : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Sacola</span>
              {totalItensQtd > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white text-emerald-800 text-[10px] font-black">
                  {totalItensQtd}
                </span>
              )}
            </button>

            {/* Fechar (Exibido apenas quando aberto como modal dentro do PDV) */}
            {!modoTelaCheia && (
              <button
                type="button"
                onClick={onFechar}
                className="w-9 h-9 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs transition flex items-center justify-center cursor-pointer"
                title="Fechar Cardápio"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* CORPO EXPANSIVO DO CARDÁPIO */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">

          {/* ======================================================== */}
          {/* ETAPA 1: VITRINE DE PRODUTOS NO FORMATO DO PDV           */}
          {/* ======================================================== */}
          {etapa === 'vitrine' && (
            <div className="space-y-3.5">

              {/* AVISO DE LOJA FECHADA / FORA DO HORÁRIO */}
              {!statusLoja.aberta && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-3.5 text-rose-900 flex items-start gap-3 shadow-xs animate-fadeIn">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-rose-900">🔴 Loja Fechada no Momento</span>
                      <span className="text-[10px] font-bold bg-rose-200 text-rose-800 px-2 py-0.5 rounded-full uppercase">
                        Fora do Horário
                      </span>
                    </div>
                    <p className="text-xs text-rose-800 mt-1 leading-snug">
                      {statusLoja.motivo}
                    </p>
                    <p className="text-[11px] text-rose-700 font-medium mt-1">
                      Você pode navegar pelo catálogo, mas o envio de novos pedidos está pausado até o início do atendimento.
                    </p>
                  </div>
                </div>
              )}

              {/* BARRA DE PESQUISA RÁPIDA (SEM AUTOFILL INDESEJADO) */}
              <div className="relative w-full">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none text-stone-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="search"
                  name="cardapio_pesquisa_cliente_input"
                  id="cardapio_pesquisa_cliente_input"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  readOnly
                  onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar produto por nome, marca ou código..."
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-stone-200 rounded-2xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-2xs transition"
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* PILLS DE FILTROS IDÊNTICAS AO PDV */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCategoriaSelecionada('todos')}
                  className={`px-3 py-1.5 rounded-2xl transition whitespace-nowrap cursor-pointer shrink-0 ${
                    categoriaSelecionada === 'todos'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  📦 Todos ({estoqueAgrupado.length})
                </button>

                {countInternos > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoriaSelecionada('interno')}
                    className={`px-3 py-1.5 rounded-2xl transition whitespace-nowrap cursor-pointer shrink-0 ${
                      categoriaSelecionada === 'interno'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    🍢 Balcão & Adega ({countInternos})
                  </button>
                )}

                {countPadrao > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoriaSelecionada('padrao')}
                    className={`px-3 py-1.5 rounded-2xl transition whitespace-nowrap cursor-pointer shrink-0 ${
                      categoriaSelecionada === 'padrao'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100'
                    }`}
                  >
                    🏷️ Industrial / EAN ({countPadrao})
                  </button>
                )}

                {categoriasDisponiveis.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaSelecionada(cat)}
                    className={`px-3 py-1.5 rounded-2xl transition whitespace-nowrap cursor-pointer shrink-0 ${
                      categoriaSelecionada === cat
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* GRID DE PRODUTOS IDÊNTICO AO FORMATO DO PDV (.grid-produtos / .card-produto) */}
              <div className="grid-produtos">
                {carregando && produtosDisponiveis.length === 0 ? (
                  <div
                    style={{
                      gridColumn: '1 / -1',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '60px 20px',
                      textAlign: 'center',
                      color: '#57534e',
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        border: '4px solid #e7e5e4',
                        borderTopColor: '#059669',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite',
                        marginBottom: '16px',
                      }}
                    />
                    <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1c1917' }}>
                      Carregando cardápio da loja...
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#78716c', marginTop: '4px' }}>
                      Sincronizando produtos e fotos em tempo real
                    </div>
                  </div>
                ) : produtosExibicao.length === 0 ? (
                  <div className="vazio">
                    Nenhum produto encontrado nesta categoria. Tente buscar por outro termo ou selecione Todos.
                  </div>
                ) : (
                  produtosExibicao.map((prod, pIdx) => {
                    const qtdNoCarrinho = carrinho[obterChaveItemCarrinho(prod)]?.qtd || 0;
                    const isInternoCard = prod.tipoCadastro === 'interno' || prod.estoqueIlimitado;
                    const esgotado = !isInternoCard && (prod.quantidade || 0) <= 0;

                    return (
                      <div
                        key={`cli_card_${prod.codigo}_${pIdx}`}
                        className="card-produto"
                      >
                        <div
                          className="foto-produto"
                          onClick={() => {
                            if (!esgotado) adicionarAoCarrinho(prod);
                          }}
                        >
                          {prod.foto ? (
                            <img
                              src={prod.foto}
                              alt={prod.nome}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            'Sem imagem'
                          )}

                          {isInternoCard && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '6px',
                                left: '6px',
                                background: '#d97706',
                                color: '#fff',
                                borderRadius: '6px',
                                padding: '2px 6px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                              }}
                            >
                              🍢 Adega
                            </div>
                          )}

                          {qtdNoCarrinho > 0 && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '6px',
                                right: '6px',
                                background: '#16a34a',
                                color: '#fff',
                                borderRadius: '12px',
                                padding: '2px 7px',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                              }}
                            >
                              🛒 {qtdNoCarrinho} na sacola
                            </div>
                          )}
                        </div>

                        <div className="info-card">
                          <div>
                            <div
                              className="nome-prod"
                              onClick={() => {
                                if (!esgotado) adicionarAoCarrinho(prod);
                              }}
                            >
                              {prod.nome}
                            </div>
                            <div className="detalhe" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span>{prod.categoria || prod.marca || `Cód: ${prod.codigo}`}</span>
                              {isInternoCard && (
                                <span
                                  style={{
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    borderRadius: '4px',
                                    padding: '1px 4px',
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  Balcão
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ marginTop: '4px' }}>
                            <div className="detalhe">
                              {isInternoCard ? (
                                <span style={{ color: '#059669', fontWeight: 700 }}>
                                  ♾️ Disponível (Balcão)
                                </span>
                              ) : esgotado ? (
                                <span style={{ color: '#dc2626', fontWeight: 700 }}>
                                  Indisponível no momento
                                </span>
                              ) : (
                                <>
                                  Disponível: <b>{prod.quantidade} un</b>
                                </>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', gap: '4px', flexWrap: 'wrap' }}>
                              <div className="detalhe preco-destaque" style={{ whiteSpace: 'nowrap' }}>R$ {Number(prod.preco_venda).toFixed(2)}</div>

                              {esgotado ? (
                                <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700 }}>Esgotado</span>
                              ) : qtdNoCarrinho > 0 ? (
                                <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-0.5 font-black shadow-2xs shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => removerDoCarrinho(obterChaveItemCarrinho(prod))}
                                    className="w-6 h-6 rounded-lg bg-white hover:bg-emerald-100 flex items-center justify-center text-emerald-800 transition cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs px-1 font-mono">{qtdNoCarrinho}</span>
                                  <button
                                    type="button"
                                    onClick={() => adicionarAoCarrinho(prod)}
                                    className="w-6 h-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => adicionarAoCarrinho(prod)}
                                  style={{
                                    background: '#e0f2fe',
                                    color: '#0369a1',
                                    border: '1px solid #7dd3fc',
                                    borderRadius: '6px',
                                    padding: '4px 7px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title="Adicionar produto à sacola"
                                >
                                  <span>🛒</span>
                                  <span>+ Sacola</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Sentinela + botões manuais de carregamento para nunca travar no scroll */}
                {limiteVisivelCliente < totalItensCliente && (
                  <div
                    ref={sentinelaScrollClienteRef}
                    className="col-span-full py-4 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs font-bold text-stone-600"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLimiteVisivelCliente((prev) => Math.min(prev + 48, totalItensCliente))
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer transition"
                    >
                      Carregar mais produtos ({Math.min(limiteVisivelCliente, totalItensCliente)} de {totalItensCliente})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLimiteVisivelCliente(totalItensCliente)}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 font-bold text-xs cursor-pointer transition"
                    >
                      Mostrar todos ({totalItensCliente})
                    </button>
                  </div>
                )}
                {limiteVisivelCliente >= totalItensCliente && totalItensCliente > 48 && (
                  <div className="col-span-full py-3 text-center text-xs font-semibold text-stone-400">
                    ✓ Todos os {totalItensCliente} produtos foram carregados
                  </div>
                )}
              </div>



              {/* BARRA FLUTUANTE DE FINALIZAÇÃO NO RODAPÉ */}
              {totalItensQtd > 0 && (
                <div className="sticky bottom-0 z-20 pt-2">
                  <div className="p-3.5 rounded-2xl bg-emerald-700 text-white shadow-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white text-emerald-800 font-black text-sm flex items-center justify-center shadow-xs">
                        {totalItensQtd}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-emerald-100 block leading-tight">
                          Total ({tipoPedido === 'retirada' ? 'Retirada' : 'com Entrega'}):
                        </span>
                        <span className="text-lg font-black font-mono leading-none">
                          R$ {valorTotalFinal.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEtapa('carrinho')}
                      className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer"
                    >
                      <span>Ver Carrinho</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 2: CARRINHO / SACOLA DO CLIENTE                    */}
          {/* ======================================================== */}
          {etapa === 'carrinho' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-600" />
                  <span>Sua Sacola ({totalItensQtd} itens)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setEtapa('vitrine')}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  + Continuar Comprando
                </button>
              </div>

              {itensCarrinho.length > 0 ? (
                <div className="space-y-2.5">
                  {itensCarrinho.map(({ item, qtd }) => (
                    <div
                      key={item.codigo}
                      className="p-3 bg-white border border-stone-200 rounded-2xl flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.foto ? (
                          <img
                            src={item.foto}
                            alt=""
                            className="w-12 h-12 object-contain p-1 bg-stone-50 rounded-xl border border-stone-100 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center text-xs font-bold text-stone-400 shrink-0">
                            Sem foto
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-stone-900 truncate">{item.nome}</h4>
                          <span className="text-xs text-emerald-700 font-black font-mono">
                            R$ {((Number(item.preco_venda) || 0) * (Number(qtd) || 0)).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-stone-100 px-2 py-1 rounded-xl shrink-0">
                        <button
                          type="button"
                          onClick={() => removerDoCarrinho(obterChaveItemCarrinho(item))}
                          className="w-6 h-6 rounded-lg bg-white hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer shadow-2xs"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold font-mono w-4 text-center">{qtd}</span>
                        <button
                          type="button"
                          onClick={() => adicionarAoCarrinho(item)}
                          className="w-6 h-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Resumo Financeiro */}
                  <div className="p-4 bg-white border border-stone-200 rounded-2xl space-y-2 text-xs shadow-2xs">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal Itens:</span>
                      <span className="font-mono font-bold">R$ {subtotalCarrinho.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>Taxa de Entrega:</span>
                      <span className={`font-mono font-bold ${tipoPedido === 'retirada' ? 'text-emerald-700' : 'text-stone-800'}`}>
                        {tipoPedido === 'retirada' ? 'Grátis (Retirada)' : `+ R$ ${taxaEntregaCalculada.toFixed(2)}`}
                      </span>
                    </div>
                    <div className="flex justify-between font-black text-base text-stone-900 pt-2 border-t border-stone-100">
                      <span>Total do Pedido:</span>
                      <span className="text-emerald-700 font-mono">R$ {valorTotalFinal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEtapa('checkout')}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    <span>Ir para o Endereço & Pagamento</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="p-12 text-center text-stone-400 space-y-3 bg-white rounded-3xl border border-stone-200">
                  <ShoppingCart className="w-12 h-12 mx-auto text-stone-300" />
                  <p className="font-bold text-stone-700 text-sm">Sua sacola está vazia.</p>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Escolher Produtos
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 3: CHECKOUT COMPACTO MOBILE (ENDEREÇO & PAGAMENTO) */}
          {/* ======================================================== */}
          {etapa === 'checkout' && (
            <div className="space-y-2.5 max-w-xl mx-auto pb-1">
              <div className="flex items-center justify-between pb-1.5 border-b border-stone-200">
                <h2 className="text-sm sm:text-base font-black text-stone-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{tipoPedido === 'delivery' ? 'Dados para Entrega' : 'Dados para Retirada'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setEtapa('carrinho')}
                  className="text-xs font-bold text-stone-500 hover:underline cursor-pointer"
                >
                  Voltar ao Carrinho
                </button>
              </div>

              {/* Card 1: Identificação, Modalidade e Endereço Compacto */}
              <div className="p-3 bg-white border border-stone-200 rounded-2xl space-y-2.5 text-xs shadow-2xs">
                {/* Nome + WhatsApp lado a lado (inclusive no celular) */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7">
                    <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Seu Nome:</label>
                    <input
                      type="text"
                      value={nomeCliente}
                      onChange={(e) => setNomeCliente(e.target.value)}
                      placeholder="Ex: Carlos Silva"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="col-span-5">
                    <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">WhatsApp:</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={telefoneCliente}
                      onChange={(e) => setTelefoneCliente(mascaraTelefone(e.target.value))}
                      placeholder="(00) 90000-0000"
                      maxLength={15}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Modalidade: Entrega vs Retirada */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTipoPedido('delivery')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                      tipoPedido === 'delivery'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    🛵 Entrega (Delivery)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoPedido('retirada')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                      tipoPedido === 'retirada'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    🏪 Retirar na Loja (Grátis)
                  </button>
                </div>

                {/* Endereço compacto para Entrega */}
                {tipoPedido === 'delivery' ? (
                  <>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-9">
                        <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Rua / Avenida:</label>
                        <input
                          type="text"
                          value={endereco.logradouro}
                          onChange={(e) => setEndereco({ ...endereco, logradouro: e.target.value })}
                          placeholder="Ex: Rua das Flores"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Número:</label>
                        <input
                          type="text"
                          value={endereco.numero}
                          onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })}
                          placeholder="123"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">
                          Bairro/Rota (R$ {taxaEntregaCalculada.toFixed(2)}):
                        </label>
                        {temTaxasPorBairro ? (
                          <>
                            <select
                              value={bairroSelecionadoId}
                              onChange={(e) => handleAlterarBairro(e.target.value)}
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2 py-2 text-xs text-stone-900 font-bold focus:outline-none focus:border-emerald-500"
                            >
                              {listaBairros.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.nome || b.bairro} (R$ {Number(b.taxa ?? b.valor ?? 0).toFixed(2)})
                                </option>
                              ))}
                            </select>
                            {((listaBairros.find((b) => b.id === bairroSelecionadoId)?.nome ||
                              listaBairros.find((b) => b.id === bairroSelecionadoId)?.bairro ||
                              '').toLowerCase().includes('outro')) && (
                              <input
                                type="text"
                                value={endereco.bairro}
                                onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })}
                                placeholder="Nome do seu bairro"
                                className="mt-1.5 w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                              />
                            )}
                          </>
                        ) : (
                          <input
                            type="text"
                            value={endereco.bairro}
                            onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })}
                            placeholder="Nome do seu bairro"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                          />
                        )}
                      </div>

                      <div>
                        <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Complemento / Apto:</label>
                        <input
                          type="text"
                          value={endereco.complemento}
                          onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })}
                          placeholder="Apto / Casa / Bloco"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] flex items-center gap-2">
                    <Store className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong>Retirar na Loja</strong> ({loja?.nome || 'Loja Física'}
                      {configDelivery.enderecoLoja?.rua
                        ? ` — ${configDelivery.enderecoLoja.rua}, ${configDelivery.enderecoLoja.numero || 'S/N'}`
                        : loja?.endereco
                          ? ` — ${loja.endereco}`
                          : ''}
                      ). Pronto em ~15-20 min!
                    </span>
                  </div>
                )}

                {/* Campos opcionais recolhíveis para evitar rolagem excessiva no celular */}
                {!(extrasCheckoutAbertos || endereco.referencia || observacaoGeral) ? (
                  <button
                    type="button"
                    onClick={() => setExtrasCheckoutAbertos(true)}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-dashed border-stone-300 text-[11px] font-bold text-stone-600 flex items-center justify-center gap-1 cursor-pointer transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {tipoPedido === 'delivery'
                        ? 'Adicionar ponto de referência ou observações (opcional)'
                        : 'Adicionar observações do pedido (opcional)'}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                    {tipoPedido === 'delivery' && (
                      <div>
                        <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Ponto de Referência:</label>
                        <input
                          type="text"
                          value={endereco.referencia}
                          onChange={(e) => setEndereco({ ...endereco, referencia: e.target.value })}
                          placeholder="Próximo à padaria, portão branco..."
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}
                    <div className={tipoPedido === 'delivery' ? '' : 'sm:col-span-2'}>
                      <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Observações do Pedido:</label>
                      <input
                        type="text"
                        value={observacaoGeral}
                        onChange={(e) => setObservacaoGeral(e.target.value)}
                        placeholder="Ex: Não tocar campainha, ligar ao chegar..."
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Card 2: Formas de Pagamento Compactas */}
              <div className="p-3 bg-white border border-stone-200 rounded-2xl space-y-2 text-xs shadow-2xs">
                <span className="font-bold text-xs text-stone-900 block">Forma de Pagamento:</span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {configDelivery.aceitaPix !== false && (
                    <button
                      type="button"
                      onClick={() => setFormaPagamento('pix')}
                      className={`p-2 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                        formaPagamento === 'pix'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <PixIcon className="w-5 h-5 shrink-0" />
                      <div className="leading-tight min-w-0">
                        <div className="text-xs font-black">PIX</div>
                        <span className="text-[10px] font-normal text-stone-500 block truncate">Chave na tela</span>
                      </div>
                    </button>
                  )}

                  {configDelivery.aceitaCartaoEntrega !== false && (
                    <>
                      <button
                        type="button"
                        onClick={() => setFormaPagamento('cartao_credito')}
                        className={`p-2 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                          formaPagamento === 'cartao_credito'
                            ? 'bg-sky-50 border-sky-500 text-sky-800 shadow-xs'
                            : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        <span className="text-base shrink-0">💳</span>
                        <div className="leading-tight min-w-0">
                          <div className="text-xs font-black">Crédito</div>
                          <span className="text-[10px] font-normal text-stone-500 block truncate">Maquininha</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormaPagamento('cartao_debito')}
                        className={`p-2 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                          formaPagamento === 'cartao_debito'
                            ? 'bg-sky-50 border-sky-500 text-sky-800 shadow-xs'
                            : 'bg-stone-50 border-stone-200 text-stone-700'
                        }`}
                      >
                        <span className="text-base shrink-0">💳</span>
                        <div className="leading-tight min-w-0">
                          <div className="text-xs font-black">Débito</div>
                          <span className="text-[10px] font-normal text-stone-500 block truncate">Maquininha</span>
                        </div>
                      </button>
                    </>
                  )}

                  {configDelivery.aceitaDinheiro !== false && (
                    <button
                      type="button"
                      onClick={() => setFormaPagamento('dinheiro')}
                      className={`p-2 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                        formaPagamento === 'dinheiro'
                          ? 'bg-amber-50 border-amber-500 text-amber-800 shadow-xs'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      <span className="text-base shrink-0">💵</span>
                      <div className="leading-tight min-w-0">
                        <div className="text-xs font-black">Dinheiro</div>
                        <span className="text-[10px] font-normal text-stone-500 block truncate">Na entrega</span>
                      </div>
                    </button>
                  )}
                </div>

                {formaPagamento === 'dinheiro' && (
                  <div className="pt-1">
                    <label className="text-stone-600 block mb-0.5 font-bold text-[11px]">Troco para quanto? (R$):</label>
                    <input
                      type="number"
                      value={trocoPara}
                      onChange={(e) => setTrocoPara(e.target.value)}
                      placeholder="Ex: 50.00 (deixe vazio se não precisar)"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                {formaPagamento === 'pix' && configDelivery.chavePix && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <PixIcon className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] text-emerald-700 uppercase font-black">Chave PIX da Loja:</div>
                        <span className="font-mono font-bold truncate block">{configDelivery.chavePix}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopiarPix(configDelivery.chavePix || '')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {pixCopiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{pixCopiado ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Aviso compacto de Cancelamento + Privacidade (LGPD) */}
              <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="leading-snug">
                  Cancelamento direto até a loja aceitar. Ao confirmar, você concorda com os{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAvisoPrivacidadeResultado(null);
                      setConfirmandoExclusaoDados(false);
                      setModalPrivacidadeVisivel(true);
                    }}
                    className="text-emerald-700 font-bold underline cursor-pointer"
                  >
                    Termos e Privacidade (LGPD)
                  </button>
                  .
                </span>
              </div>

              {/* Barra Fixa de Confirmação no Celular (evita ter que rolar até o fim) */}
              <div className="sticky bottom-0 z-20 pt-1 pb-1 bg-stone-50/95 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={handleFinalizarPedido}
                  disabled={!statusLoja.aberta || enviandoPedido}
                  className={`w-full py-3.5 text-white font-black text-sm sm:text-base rounded-2xl shadow-lg transition transform active:scale-98 ${
                    statusLoja.aberta && !enviandoPedido
                      ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer'
                      : 'bg-rose-600 opacity-90 cursor-not-allowed'
                  }`}
                >
                  {enviandoPedido
                    ? 'ENVIANDO PEDIDO...'
                    : statusLoja.aberta
                    ? `CONFIRMAR PEDIDO (R$ ${valorTotalFinal.toFixed(2)})`
                    : `🚫 LOJA FECHADA (${statusLoja.horarioFormatado})`}
                </button>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 4: RASTREIO DO PEDIDO AO VIVO (COM CÓDIGO PIN)     */}
          {/* ======================================================== */}
          {etapa === 'rastreio' && pedidoAtivoRastreio && (
            <div className="space-y-4 max-w-lg mx-auto text-center py-2">
              {pedidoAtivoRastreio.status === 'cancelado' ? (
                <>
                  <div className="w-16 h-16 rounded-3xl bg-red-100 text-red-600 flex items-center justify-center mx-auto border border-red-200">
                    <X className="w-10 h-10 stroke-[2.5]" />
                  </div>
                  <div>
                    <span className="text-xs uppercase font-extrabold tracking-widest text-red-600">
                      Pedido Cancelado
                    </span>
                    <h2 className="text-2xl font-black text-stone-900 mt-1 font-mono">
                      Pedido #{formatarNumeroPedido(pedidoAtivoRastreio.numeroPedido)}
                    </h2>
                    {pedidoAtivoRastreio.motivoCancelamento && (
                      <div className="mt-3 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                        Motivo: {pedidoAtivoRastreio.motivoCancelamento}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>

                  <div>
                    <span className="text-xs uppercase font-extrabold tracking-widest text-emerald-700">
                      Pedido Recebido com Sucesso!
                    </span>
                    <h2 className="text-2xl font-black text-stone-900 mt-1 font-mono">
                      Pedido #{formatarNumeroPedido(pedidoAtivoRastreio.numeroPedido)}
                    </h2>
                    <p className="text-xs text-stone-500 mt-1">
                      Tempo estimado: <strong>{loja?.tempo_estimado_entrega || `${configDelivery.tempoMinimoMinutos || 25} a ${configDelivery.tempoMaximoMinutos || 45} min`}</strong>
                    </p>
                  </div>

                  {/* CARD DE DESTAQUE DO PIN DE ENTREGA (ESTILO ATENDEJÁ) */}
                  <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-5 rounded-3xl text-white shadow-xl space-y-2">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-100">
                      <KeyRound className="w-4 h-4" />
                      <span>Código de Segurança (PIN de Entrega)</span>
                    </div>
                    <div className="text-4xl font-mono font-black tracking-widest py-1">
                      {pedidoAtivoRastreio.codigoEntregaPin}
                    </div>
                    <p className="text-xs text-emerald-100 font-medium">
                      Informe este código de {String(pedidoAtivoRastreio.codigoEntregaPin || '').length || 6} dígitos para o entregador para confirmar o recebimento!
                    </p>
                  </div>
                </>
              )}

              {/* BOTÃO ENVIAR PEDIDO NO WHATSAPP DA LOJA */}
              <button
                type="button"
                onClick={() => handleEnviarPedidoWhatsAppLoja(pedidoAtivoRastreio)}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Enviar Confirmação no WhatsApp da Loja</span>
              </button>

              {/* LINHA DO TEMPO DO STATUS AO VIVO */}
              <div className="bg-white border border-stone-200 p-4 rounded-2xl text-left space-y-3 shadow-2xs">
                <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                  Status do Pedido:
                </h4>

                {pedidoAtivoRastreio.status === 'cancelado' ? (
                  <div className="flex items-center gap-3 text-red-600 font-bold text-xs">
                    <div className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shrink-0">✕</div>
                    <span>Pedido cancelado ({pedidoAtivoRastreio.motivoCancelamento || 'Cancelado pelo estabelecimento'})</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center gap-3 text-emerald-700 font-bold">
                      <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">✓</div>
                      <span>1. Pedido Recebido na Loja</span>
                    </div>

                    <div className={`flex items-center gap-3 ${pedidoAtivoRastreio.status !== 'pendente' ? 'text-amber-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${pedidoAtivoRastreio.status !== 'pendente' ? 'bg-amber-500 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        2
                      </div>
                      <span>2. Em Preparo e Separação</span>
                    </div>

                    <div className={`flex items-center gap-3 ${pedidoAtivoRastreio.status === 'saiu_para_entrega' || pedidoAtivoRastreio.status === 'entregue' ? 'text-purple-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${pedidoAtivoRastreio.status === 'saiu_para_entrega' || pedidoAtivoRastreio.status === 'entregue' ? 'bg-purple-600 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        3
                      </div>
                      <span>3. Motoboy a Caminho do Endereço</span>
                    </div>

                    <div className={`flex items-center gap-3 ${pedidoAtivoRastreio.status === 'entregue' ? 'text-emerald-700 font-bold' : 'text-stone-400'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${pedidoAtivoRastreio.status === 'entregue' ? 'bg-emerald-600 text-white font-bold' : 'bg-stone-200 text-stone-500'}`}>
                        4
                      </div>
                      <span>4. Entregue com Sucesso via PIN</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Resumo dos Itens */}
              <div className="p-4 bg-white border border-stone-200 rounded-2xl text-left space-y-2 text-xs shadow-2xs">
                <span className="font-bold text-stone-900 block">Itens do Pedido:</span>
                {pedidoAtivoRastreio.itens.map((it, i) => (
                  <div key={i} className="flex justify-between text-stone-700">
                    <span>{it.quantidade}x {it.nome}</span>
                    <span className="font-mono font-bold text-stone-900">R$ {Number(it.subtotal || 0).toFixed(2)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-stone-900 pt-2 border-t border-stone-100">
                  <span>Total ({pedidoAtivoRastreio.tipo_pedido === 'retirada' ? 'Retirada' : 'com taxa'}):</span>
                  <span className="text-emerald-700 text-sm font-black font-mono">
                    R$ {Number(pedidoAtivoRastreio.valorTotal || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Regra de Cancelamento padrão Zé Delivery dentro do Rastreio */}
              {pedidoAtivoRastreio.status === 'pendente' && (
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-left space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Aguardando aceite da loja</strong>
                      <span className="text-[11px] text-amber-800">
                        Você pode cancelar grátis diretamente aqui antes da loja iniciar o preparo (regra Zé Delivery).
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMotivoCancelamentoCliente('');
                      setPedidoParaCancelarCliente(pedidoAtivoRastreio);
                    }}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold text-xs transition cursor-pointer"
                  >
                    ✕ Cancelar Pedido Agora
                  </button>
                </div>
              )}

              {(pedidoAtivoRastreio.status === 'em_separacao' ||
                pedidoAtivoRastreio.status === 'pronto' ||
                pedidoAtivoRastreio.status === 'saiu_para_entrega') && (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-left space-y-2">
                  <div className="text-[11px] text-slate-700 leading-relaxed">
                    <strong>Regra de Cancelamento (padrão Zé Delivery):</strong> seu pedido já foi aceito e está em preparo ou rota de entrega. Para cancelar ou ajustar, fale direto com a loja:
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSolicitarCancelamentoWhatsApp(pedidoAtivoRastreio)}
                    className="w-full py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs transition cursor-pointer"
                  >
                    💬 Solicitar Cancelamento no WhatsApp da Loja
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEtapa('vitrine')}
                className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Voltar ao Cardápio
              </button>

            </div>
          )}

          {/* ======================================================== */}
          {/* ETAPA 5: MEUS PEDIDOS ANTERIORES                          */}
          {/* ======================================================== */}
          {etapa === 'meus_pedidos' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-stone-200 flex-wrap gap-2">
                <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-600" />
                  <span>Meus Pedidos Nesta Loja</span>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAvisoPrivacidadeResultado(null);
                      setConfirmandoExclusaoDados(false);
                      setModalPrivacidadeVisivel(true);
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Privacidade / Excluir Dados</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEtapa('vitrine')}
                    className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Voltar ao Cardápio
                  </button>
                </div>
              </div>

              {pedidosDoCliente.length === 0 ? (
                <div className="p-10 text-center text-stone-500 space-y-2 bg-white rounded-3xl border border-stone-200">
                  <Bike className="w-8 h-8 mx-auto opacity-40 text-emerald-600" />
                  <p className="font-bold text-stone-800 text-sm">Nenhum pedido recente encontrado.</p>
                  <p className="text-xs text-stone-400">
                    Por segurança e privacidade (LGPD), apenas os pedidos realizados neste aparelho aparecem aqui.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pedidosDoCliente.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 bg-white border border-stone-200 rounded-2xl space-y-2 text-xs shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-black text-sm text-stone-900">
                          #{formatarNumeroPedido(p.numeroPedido)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase ${
                          p.status === 'cancelado'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : p.status === 'pendente'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : p.status === 'em_separacao'
                            ? 'bg-amber-100 text-amber-700 border border-amber-200'
                            : p.status === 'pronto'
                            ? 'bg-teal-100 text-teal-700 border border-teal-200'
                            : p.status === 'saiu_para_entrega'
                            ? 'bg-purple-100 text-purple-700 border border-purple-200'
                            : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                        }`}>
                          {p.status === 'cancelado'
                            ? '✕ Cancelado'
                            : p.status === 'pendente'
                            ? '● Em Análise'
                            : p.status === 'em_separacao'
                            ? '🔥 Em Preparo'
                            : p.status === 'pronto'
                            ? '📦 Pronto'
                            : p.status === 'saiu_para_entrega'
                            ? '🛵 A Caminho'
                            : '✓ Entregue'}
                        </span>
                      </div>

                      {p.status === 'cancelado' && p.motivoCancelamento && (
                        <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                          Motivo: {p.motivoCancelamento}
                        </div>
                      )}

                      <div className="flex items-center justify-between bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200">
                        <span className="text-emerald-900 font-bold">PIN de Entrega:</span>
                        <span className="font-mono font-black text-lg text-emerald-800 tracking-wider">
                          {p.codigoEntregaPin}
                        </span>
                      </div>

                      <div className="text-stone-500 text-[11px] font-mono">
                        Data: {p.data} às {p.hora} • Total: <strong className="text-stone-900">R$ {Number(p.valorTotal || 0).toFixed(2)}</strong>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPedidoAtivoRastreio(p);
                            setEtapa('rastreio');
                          }}
                          className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-emerald-800 font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Ver Rastreio
                        </button>
                        {p.status === 'pendente' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setMotivoCancelamentoCliente('');
                              setPedidoParaCancelarCliente(p);
                            }}
                            className="py-2 px-3 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold text-xs rounded-xl transition cursor-pointer"
                          >
                            Cancelar
                          </button>
                        ) : p.status === 'em_separacao' || p.status === 'pronto' || p.status === 'saiu_para_entrega' ? (
                          <button
                            type="button"
                            onClick={() => handleSolicitarCancelamentoWhatsApp(p)}
                            className="py-2 px-3 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 font-bold text-xs rounded-xl transition cursor-pointer"
                            title="Pedido já aceito: solicite cancelamento direto com a loja"
                          >
                            Ajuda / Cancelar
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* RODAPÉ DISCRETO COM POLÍTICA DE PRIVACIDADE, TERMOS DE USO E EXCLUSÃO LGPD */}
        <footer className="bg-white border-t border-stone-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 shrink-0">
          <span className="truncate">
            🔒 Dados protegidos e isolados por loja • {loja?.marca || loja?.nome || 'Estabelecimento'}
          </span>
          <button
            type="button"
            onClick={() => {
              setAvisoPrivacidadeResultado(null);
              setConfirmandoExclusaoDados(false);
              setModalPrivacidadeVisivel(true);
            }}
            className="text-emerald-700 hover:underline font-bold cursor-pointer inline-flex items-center gap-1"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Privacidade, Termos &amp; Excluir Dados</span>
          </button>
        </footer>

        {/* MODAL DE CANCELAMENTO PELO CLIENTE (REGRA PADRÃO ZÉ DELIVERY) */}
        {pedidoParaCancelarCliente && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
            style={{ zIndex: 10000010 }}
          >
            <div className="bg-white rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-stone-200">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div>
                  <h3 className="font-black text-sm text-stone-900">
                    Cancelar Pedido #{formatarNumeroPedido(pedidoParaCancelarCliente.numeroPedido)}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Regra Zé Delivery: cancelamento imediato antes do preparo pela loja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPedidoParaCancelarCliente(null)}
                  className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-stone-700 block">
                  Por que você deseja cancelar?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Demora na confirmação da loja',
                    'Pedi item ou quantidade errada',
                    'Endereço de entrega incorreto',
                    'Forma de pagamento incorreta',
                    'Desisti da compra',
                  ].map((motivoSug) => (
                    <button
                      key={motivoSug}
                      type="button"
                      onClick={() => setMotivoCancelamentoCliente(motivoSug)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        motivoCancelamentoCliente === motivoSug
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-red-50'
                      }`}
                    >
                      {motivoSug}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={motivoCancelamentoCliente}
                  onChange={(e) => setMotivoCancelamentoCliente(e.target.value)}
                  placeholder="Ou descreva outro motivo (opcional)..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs text-stone-900 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPedidoParaCancelarCliente(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 cursor-pointer"
                >
                  Manter Pedido
                </button>
                <button
                  type="button"
                  onClick={handleConfirmarCancelamentoCliente}
                  disabled={cancelandoPedidoCliente}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {cancelandoPedidoCliente ? 'Cancelando...' : 'Confirmar Cancelamento'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL DE POLÍTICA DE PRIVACIDADE, TERMOS DE USO & EXCLUSÃO DE DADOS (LGPD) */}
        {modalPrivacidadeVisivel && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
            style={{ zIndex: 10000010 }}
          >
            <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <h3 className="text-sm sm:text-base font-black text-stone-900">
                    Política de Privacidade, Uso &amp; LGPD
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalPrivacidadeVisivel(false)}
                  className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs text-stone-700 leading-relaxed">
                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">1. Termos de Uso do Cardápio Online</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Os pedidos são atendidos exclusivamente pelo estabelecimento{' '}
                      <strong>{loja?.marca || loja?.nome || 'selecionado'}</strong> dentro do seu horário de funcionamento.
                    </li>
                    <li>
                      Bebidas alcoólicas e itens restritos são destinados apenas a maiores de <strong>18 anos</strong>.
                    </li>
                    <li>
                      Para sua segurança contra fraudes, cada pedido gera um <strong>PIN exclusivo</strong> que deve ser informado apenas ao entregador no recebimento.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">2. Regra de Cancelamento (Padrão Zé Delivery)</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      <strong>Antes do aceite da loja (Em Análise):</strong> o cliente pode cancelar diretamente pelo botão <em>Cancelar</em> sem custos.
                    </li>
                    <li>
                      <strong>Após o aceite (Em Preparo ou A Caminho):</strong> como os produtos já foram separados/despachados, o cancelamento deve ser solicitado diretamente pelo WhatsApp da loja.
                    </li>
                  </ul>
                </section>

                <section className="space-y-1.5">
                  <h4 className="font-black text-stone-900 text-sm">3. Política de Privacidade &amp; Isolamento (LGPD)</h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Coletamos apenas <strong>nome, telefone/WhatsApp e endereço de entrega</strong> para preparar e entregar o seu pedido.
                    </li>
                    <li>
                      <strong>Isolamento estrito:</strong> seus dados e pedidos ficam vinculados exclusivamente a esta loja e validados pelo código PIN do seu dispositivo. <strong>Nenhum outro cliente ou outra loja tem acesso aos seus pedidos.</strong>
                    </li>
                    <li>
                      O link temporário enviado ao motoboy é desativado automaticamente <strong>5 minutos após a entrega</strong>.
                    </li>
                  </ul>
                </section>

                <section className="p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <Trash2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-black text-red-900 text-xs">
                        4. Excluir / Anonimizar Meus Dados (LGPD Art. 18)
                      </h4>
                      <p className="text-[11px] text-red-800 mt-0.5">
                        Você pode apagar seu nome, telefone e endereço salvos neste aparelho e anonimizar seus dados pessoais nos pedidos já concluídos ou cancelados nesta loja.
                      </p>
                    </div>
                  </div>

                  {avisoPrivacidadeResultado && (
                    <div className="p-2.5 rounded-xl bg-white border border-red-200 text-stone-800 text-[11px] font-semibold">
                      {avisoPrivacidadeResultado}
                    </div>
                  )}

                  {!confirmandoExclusaoDados ? (
                    <button
                      type="button"
                      onClick={() => setConfirmandoExclusaoDados(true)}
                      className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-red-100 text-red-700 border border-red-300 font-bold text-xs transition cursor-pointer"
                    >
                      🗑️ Quero Excluir Meus Dados
                    </button>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-bold text-red-900">
                        Confirma a exclusão dos seus dados pessoais deste aparelho e a anonimização dos seus pedidos nesta loja?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmandoExclusaoDados(false)}
                          className="flex-1 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 font-bold text-xs cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleExcluirDadosClienteLgpd}
                          disabled={excluindoDadosCliente}
                          className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {excluindoDadosCliente ? 'Excluindo...' : 'Confirmar Exclusão'}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <div className="px-5 py-3 border-t border-stone-200 bg-stone-50 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setModalPrivacidadeVisivel(false)}
                  className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
