import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  CategoriaDespesaLoja,
  DespesaLoja,
  FormaPagamentoDespesa,
  TipoDespesaLoja,
} from '../types';
import {
  CATEGORIAS_DESPESA,
  DIAS_AVISO_BOLETO_PADRAO,
  FORMAS_PAGAMENTO_DESPESA,
  calcularAlertasDespesas,
  calcularResumoFinanceiroDespesas,
  calcularStatusVencimentoDespesa,
  formatarDataBR,
  gerarParcelasDespesa,
  obterRotuloCategoriaDespesa,
  obterRotuloFormaPagamentoDespesa,
} from '../utils/despesasUtils';
import { correspondeBusca } from '../utils/buscaUtils';
import { obterDataLocalISO } from '../lib/dateUtils';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';

export type FiltroStatusDespesasModal = 'todos' | 'alertas' | 'pendentes' | 'pagos';

interface DespesasBoletosModalProps {
  visivel: boolean;
  onFechar: () => void;
  despesas: DespesaLoja[];
  lojaId: string;
  nomeLoja: string;
  operadorNome: string;
  podeExcluir?: boolean;
  onSalvarDespesas: (itens: DespesaLoja[]) => Promise<void> | void;
  onExcluirDespesa: (despesaId: string) => Promise<void> | void;
  filtroInicial?: FiltroStatusDespesasModal;
}

function formatarMoeda(valor: number): string {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseValorMonetario(entrada: string): number {
  const limpo = String(entrada || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:[,.]|$))/g, '')
    .replace(',', '.');
  const num = Number(limpo);
  return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
}

export const DespesasBoletosModal: React.FC<DespesasBoletosModalProps> = ({
  visivel,
  onFechar,
  despesas,
  lojaId,
  nomeLoja,
  operadorNome,
  podeExcluir = true,
  onSalvarDespesas,
  onExcluirDespesa,
  filtroInicial = 'todos',
}) => {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusDespesasModal>(filtroInicial);
  const [filtroTipo, setFiltroTipo] = useState<'todos' | TipoDespesaLoja>('todos');
  const [filtroMes, setFiltroMes] = useState<string>('todos');

  const [formAberto, setFormAberto] = useState(false);
  const [editandoDespesa, setEditandoDespesa] = useState<DespesaLoja | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Campos do formulário
  const [tipo, setTipo] = useState<TipoDespesaLoja>('boleto');
  const [descricao, setDescricao] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [categoria, setCategoria] = useState<CategoriaDespesaLoja>('fornecedor_mercadoria');
  const [valorInput, setValorInput] = useState('');
  const [dataVencimento, setDataVencimento] = useState(() => obterDataLocalISO(new Date()));
  const [diasAvisoAntecipado, setDiasAvisoAntecipado] = useState<number>(DIAS_AVISO_BOLETO_PADRAO);
  const [quantidadeParcelas, setQuantidadeParcelas] = useState<number>(1);
  const [frequenciaParcelas, setFrequenciaParcelas] = useState<string>('mensal');
  const [modoValorParcela, setModoValorParcela] = useState<'dividir_total' | 'valor_por_parcela'>('dividir_total');
  const [codigoBoleto, setCodigoBoleto] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [observacao, setObservacao] = useState('');
  const [jaPago, setJaPago] = useState(false);
  const [formaPagamentoForm, setFormaPagamentoForm] = useState<FormaPagamentoDespesa>('boleto');

  // Baixa rápida (pagar item da lista)
  const [despesaBaixando, setDespesaBaixando] = useState<DespesaLoja | null>(null);
  const [formaBaixa, setFormaBaixa] = useState<FormaPagamentoDespesa>('pix');
  const [dataBaixa, setDataBaixa] = useState(() => obterDataLocalISO(new Date()));

  const [codigoCopiadoId, setCodigoCopiadoId] = useState<string | null>(null);

  useEffect(() => {
    if (visivel) {
      setFiltroStatus(filtroInicial);
      setDespesaBaixando(null);
      setErroForm(null);
    } else {
      setFormAberto(false);
      setEditandoDespesa(null);
    }
  }, [visivel, filtroInicial]);

  const handleFecharHierarquico = () => {
    if (despesaBaixando) {
      setDespesaBaixando(null);
      return;
    }
    if (formAberto) {
      setFormAberto(false);
      setEditandoDespesa(null);
      return;
    }
    onFechar();
  };

  useVoltarHierarquico(visivel, handleFecharHierarquico);

  const resumoAlertas = useMemo(() => calcularAlertasDespesas(despesas), [despesas]);
  const resumoFinanceiro = useMemo(() => calcularResumoFinanceiroDespesas(despesas), [despesas]);

  const mesesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    const mesAtual = obterDataLocalISO(new Date()).slice(0, 7);
    set.add(mesAtual);
    (despesas || []).forEach((d) => {
      const mes = String(d?.dataVencimento || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mes)) set.add(mes);
    });
    return Array.from(set).sort().reverse();
  }, [despesas]);

  const previewParcelas = useMemo(() => {
    if (editandoDespesa || quantidadeParcelas <= 1) return [];
    const valorNum = parseValorMonetario(valorInput);
    if (valorNum <= 0 || !dataVencimento) return [];
    const intervaloTipo = frequenciaParcelas === 'mensal' ? 'mensal' : 'dias';
    const intervaloDias = frequenciaParcelas === 'mensal' ? 30 : Number(frequenciaParcelas) || 30;
    return gerarParcelasDespesa({
      lojaId: lojaId || 'loja',
      tipo,
      descricao: descricao || 'Parcela',
      categoria,
      valorBase: valorNum,
      dataPrimeiroVencimento: dataVencimento,
      quantidadeParcelas,
      intervaloTipo,
      intervaloDias,
      modoValor: modoValorParcela,
      diasAvisoAntecipado,
    });
  }, [
    editandoDespesa,
    quantidadeParcelas,
    valorInput,
    dataVencimento,
    frequenciaParcelas,
    modoValorParcela,
    lojaId,
    tipo,
    descricao,
    categoria,
    diasAvisoAntecipado,
  ]);

  const despesasFiltradas = useMemo(() => {
    const lista = (despesas || [])
      .map((despesa) => ({
        despesa,
        aval: calcularStatusVencimentoDespesa(despesa),
      }))
      .filter(({ despesa, aval }) => {
        if (filtroTipo !== 'todos' && despesa.tipo !== filtroTipo) return false;
        if (filtroMes !== 'todos' && String(despesa.dataVencimento || '').slice(0, 7) !== filtroMes) {
          return false;
        }
        if (filtroStatus === 'alertas' && !aval.exigeAlerta) return false;
        if (filtroStatus === 'pendentes' && despesa.status !== 'pendente') return false;
        if (filtroStatus === 'pagos' && despesa.status !== 'pago') return false;
        if (busca.trim()) {
          const ok = correspondeBusca(
            busca,
            despesa.descricao,
            despesa.fornecedor,
            despesa.numeroDocumento,
            despesa.codigoBoleto,
            obterRotuloCategoriaDespesa(despesa.categoria)
          );
          if (!ok) return false;
        }
        return true;
      });

    lista.sort((a, b) => {
      const aPago = a.despesa.status === 'pago';
      const bPago = b.despesa.status === 'pago';
      if (aPago !== bPago) return aPago ? 1 : -1;
      if (!aPago) {
        const da = a.aval.diasParaVencer ?? 99999;
        const db = b.aval.diasParaVencer ?? 99999;
        if (da !== db) return da - db;
        return Number(b.despesa.valor || 0) - Number(a.despesa.valor || 0);
      }
      return String(b.despesa.dataPagamento || b.despesa.dataVencimento).localeCompare(
        String(a.despesa.dataPagamento || a.despesa.dataVencimento)
      );
    });

    return lista;
  }, [despesas, filtroTipo, filtroMes, filtroStatus, busca]);

  if (!visivel) return null;

  const abrirNovoFormulario = (tipoInicial: TipoDespesaLoja = 'boleto') => {
    setEditandoDespesa(null);
    setTipo(tipoInicial);
    setDescricao('');
    setFornecedor('');
    setCategoria(tipoInicial === 'boleto' ? 'fornecedor_mercadoria' : 'aluguel');
    setValorInput('');
    setDataVencimento(obterDataLocalISO(new Date()));
    setDiasAvisoAntecipado(DIAS_AVISO_BOLETO_PADRAO);
    setQuantidadeParcelas(1);
    setFrequenciaParcelas('mensal');
    setModoValorParcela('dividir_total');
    setCodigoBoleto('');
    setNumeroDocumento('');
    setObservacao('');
    setJaPago(false);
    setFormaPagamentoForm(tipoInicial === 'boleto' ? 'boleto' : 'pix');
    setErroForm(null);
    setFormAberto(true);
  };

  const abrirEdicaoFormulario = (despesa: DespesaLoja) => {
    setEditandoDespesa(despesa);
    setTipo(despesa.tipo);
    setDescricao(despesa.descricao);
    setFornecedor(despesa.fornecedor || '');
    setCategoria(despesa.categoria || 'outros');
    setValorInput(Number(despesa.valor || 0).toFixed(2).replace('.', ','));
    setDataVencimento(despesa.dataVencimento || obterDataLocalISO(new Date()));
    setDiasAvisoAntecipado(Number(despesa.diasAvisoAntecipado ?? DIAS_AVISO_BOLETO_PADRAO) || 1);
    setQuantidadeParcelas(1);
    setCodigoBoleto(despesa.codigoBoleto || '');
    setNumeroDocumento(despesa.numeroDocumento || '');
    setObservacao(despesa.observacao || '');
    setJaPago(despesa.status === 'pago');
    setFormaPagamentoForm(
      despesa.formaPagamento || (despesa.tipo === 'boleto' ? 'boleto' : 'pix')
    );
    setErroForm(null);
    setFormAberto(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const descLimpa = descricao.trim();
    const valorNum = parseValorMonetario(valorInput);

    if (!descLimpa) {
      setErroForm('Informe a descrição da despesa ou boleto.');
      return;
    }
    if (valorNum <= 0) {
      setErroForm('Informe um valor maior que R$ 0,00.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataVencimento)) {
      setErroForm('Informe uma data de vencimento válida.');
      return;
    }

    setSalvando(true);
    setErroForm(null);
    try {
      const agora = Date.now();
      if (editandoDespesa) {
        const atualizada: DespesaLoja = {
          ...editandoDespesa,
          lojaId: editandoDespesa.lojaId || lojaId,
          tipo,
          descricao: descLimpa.slice(0, 200),
          categoria,
          valor: valorNum,
          dataVencimento,
          status: jaPago ? 'pago' : 'pendente',
          diasAvisoAntecipado,
          atualizadoEm: agora,
          ...(fornecedor.trim() ? { fornecedor: fornecedor.trim().slice(0, 150) } : {}),
          ...(codigoBoleto.trim() ? { codigoBoleto: codigoBoleto.trim().slice(0, 120) } : {}),
          ...(numeroDocumento.trim() ? { numeroDocumento: numeroDocumento.trim().slice(0, 80) } : {}),
          ...(observacao.trim() ? { observacao: observacao.trim().slice(0, 500) } : {}),
          ...(jaPago
            ? {
                dataPagamento: editandoDespesa.dataPagamento || obterDataLocalISO(new Date()),
                formaPagamento: formaPagamentoForm,
                pagoPor: editandoDespesa.pagoPor || operadorNome || 'Operador',
              }
            : {}),
        };
        if (!fornecedor.trim()) delete atualizada.fornecedor;
        if (!codigoBoleto.trim()) delete atualizada.codigoBoleto;
        if (!numeroDocumento.trim()) delete atualizada.numeroDocumento;
        if (!observacao.trim()) delete atualizada.observacao;
        if (!jaPago) {
          delete atualizada.dataPagamento;
          delete atualizada.formaPagamento;
          delete atualizada.pagoPor;
        }
        await onSalvarDespesas([atualizada]);
      } else {
        const intervaloTipo = frequenciaParcelas === 'mensal' ? 'mensal' : 'dias';
        const intervaloDias = frequenciaParcelas === 'mensal' ? 30 : Number(frequenciaParcelas) || 30;
        const novas = gerarParcelasDespesa({
          lojaId,
          tipo,
          descricao: descLimpa,
          categoria,
          fornecedor,
          valorBase: valorNum,
          dataPrimeiroVencimento: dataVencimento,
          quantidadeParcelas,
          intervaloTipo,
          intervaloDias,
          modoValor: modoValorParcela,
          codigoBoleto,
          numeroDocumento,
          diasAvisoAntecipado,
          observacao,
          criadoPor: operadorNome || 'Operador',
          jaPago,
          formaPagamento: formaPagamentoForm,
          dataPagamento: obterDataLocalISO(new Date()),
          agoraMs: agora,
        });
        await onSalvarDespesas(novas);
      }

      setFormAberto(false);
      setEditandoDespesa(null);
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarBaixa = async () => {
    if (!despesaBaixando) return;
    const atualizada: DespesaLoja = {
      ...despesaBaixando,
      status: 'pago',
      dataPagamento: dataBaixa || obterDataLocalISO(new Date()),
      formaPagamento: formaBaixa,
      pagoPor: operadorNome || 'Operador',
      atualizadoEm: Date.now(),
    };
    setDespesaBaixando(null);
    await onSalvarDespesas([atualizada]);
  };

  const handleReabrirDespesa = async (despesa: DespesaLoja) => {
    const atualizada: DespesaLoja = {
      ...despesa,
      status: 'pendente',
      atualizadoEm: Date.now(),
    };
    delete atualizada.dataPagamento;
    delete atualizada.formaPagamento;
    delete atualizada.pagoPor;
    await onSalvarDespesas([atualizada]);
  };

  const handleCopiarCodigo = async (despesa: DespesaLoja) => {
    const texto = String(despesa.codigoBoleto || '').trim();
    if (!texto) return;
    try {
      await navigator.clipboard?.writeText(texto);
      setCodigoCopiadoId(despesa.id);
      setTimeout(() => setCodigoCopiadoId(null), 2200);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      style={{ zIndex: 10050 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleFecharHierarquico();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CABEÇALHO */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Despesas &amp; Boletos a Pagar
                </h3>
                {resumoAlertas.totalAlertas > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border inline-flex items-center gap-1 ${
                      resumoAlertas.temUrgente
                        ? 'bg-red-100 text-red-800 border-red-200'
                        : 'bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {resumoAlertas.totalAlertas}{' '}
                    {resumoAlertas.totalAlertas === 1 ? 'alerta ativo' : 'alertas ativos'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {nomeLoja} — avisos automáticos 1 dia antes, no vencimento e em atraso
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!formAberto && (
              <button
                type="button"
                onClick={() => abrirNovoFormulario('boleto')}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Lançar Boleto / Despesa</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleFecharHierarquico}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CORPO */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70">
          {/* FORMULÁRIO DE LANÇAMENTO / EDIÇÃO */}
          {formAberto ? (
            <form
              onSubmit={handleSubmitForm}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  {editandoDespesa ? (
                    <>
                      <Pencil className="w-4 h-4 text-sky-600" />
                      <span>Editar Lançamento</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>Novo Lançamento (Boleto ou Despesa)</span>
                    </>
                  )}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setFormAberto(false);
                    setEditandoDespesa(null);
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Voltar à lista
                </button>
              </div>

              {erroForm && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{erroForm}</span>
                </div>
              )}

              {/* Seletor Tipo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTipo('boleto');
                    if (!editandoDespesa) {
                      setCategoria('fornecedor_mercadoria');
                      setFormaPagamentoForm('boleto');
                    }
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    tipo === 'boleto'
                      ? 'border-amber-500 bg-amber-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-amber-600" />
                    <span>Boleto / Fornecedor (Compra a Prazo)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Boletos de distribuidoras, compras com prazo, parcelas e código de barras.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTipo('despesa');
                    if (!editandoDespesa) {
                      if (categoria === 'fornecedor_mercadoria') setCategoria('aluguel');
                      setFormaPagamentoForm('pix');
                    }
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    tipo === 'despesa'
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    <span>Despesa do Estabelecimento</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Aluguel, luz, água, internet, funcionários, impostos, manutenção e gastos gerais.
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Descrição *
                  </label>
                  <input
                    type="text"
                    maxLength={175}
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder={
                      tipo === 'boleto'
                        ? 'Ex: Pedido Ambev NF 4812 / Compra Bebidas a Prazo'
                        : 'Ex: Aluguel do Ponto / Conta de Energia'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fornecedor / Beneficiário
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={fornecedor}
                    onChange={(e) => setFornecedor(e.target.value)}
                    placeholder="Ex: Ambev, FEMSA, Enel, Proprietário..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Categoria *
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value as CategoriaDespesaLoja)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    {CATEGORIAS_DESPESA.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icone} {cat.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!editandoDespesa && quantidadeParcelas > 1 && modoValorParcela === 'dividir_total'
                      ? 'Valor Total a Dividir (R$) *'
                      : !editandoDespesa && quantidadeParcelas > 1
                      ? 'Valor de Cada Parcela (R$) *'
                      : 'Valor (R$) *'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={valorInput}
                    onChange={(e) => setValorInput(e.target.value)}
                    placeholder="Ex: 1250,00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!editandoDespesa && quantidadeParcelas > 1
                      ? 'Vencimento da 1ª Parcela *'
                      : 'Data de Vencimento *'}
                  </label>
                  <input
                    type="date"
                    value={dataVencimento}
                    onChange={(e) => setDataVencimento(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Alerta na Tela Antes do Vencimento
                  </label>
                  <select
                    value={diasAvisoAntecipado}
                    onChange={(e) => setDiasAvisoAntecipado(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    <option value={1}>1 dia antes e no dia (Padrão)</option>
                    <option value={2}>2 dias antes até vencer</option>
                    <option value={3}>3 dias antes até vencer</option>
                    <option value={5}>5 dias antes até vencer</option>
                    <option value={7}>7 dias antes até vencer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nº Documento / Nota Fiscal
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={numeroDocumento}
                    onChange={(e) => setNumeroDocumento(e.target.value)}
                    placeholder="Opcional (ex: NF 004512)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Linha Digitável / Código de Barras do Boleto (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={codigoBoleto}
                    onChange={(e) => setCodigoBoleto(e.target.value)}
                    placeholder="Cole os números do boleto para copiar fácil na hora de pagar"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              {/* Parcelamento para compras a prazo (somente ao cadastrar) */}
              {!editandoDespesa && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
                  <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-700" />
                    <span>Parcelamento / Compra com Prazo (opcional)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Parcelas:
                      </label>
                      <select
                        value={quantidadeParcelas}
                        onChange={(e) => {
                          const q = Number(e.target.value) || 1;
                          setQuantidadeParcelas(q);
                          if (q > 1) setJaPago(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                      >
                        <option value={1}>1x (Único)</option>
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 18, 24].map((n) => (
                          <option key={n} value={n}>
                            {n}x parcelas
                          </option>
                        ))}
                      </select>
                    </div>

                    {quantidadeParcelas > 1 && (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Intervalo:
                          </label>
                          <select
                            value={frequenciaParcelas}
                            onChange={(e) => setFrequenciaParcelas(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          >
                            <option value="mensal">Todo mês (mesmo dia)</option>
                            <option value="7">A cada 7 dias (semanal)</option>
                            <option value="14">A cada 14 dias (quinzenal)</option>
                            <option value="15">A cada 15 dias</option>
                            <option value="28">A cada 28 dias</option>
                            <option value="30">A cada 30 dias</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Valor informado é:
                          </label>
                          <select
                            value={modoValorParcela}
                            onChange={(e) =>
                              setModoValorParcela(
                                e.target.value as 'dividir_total' | 'valor_por_parcela'
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          >
                            <option value="dividir_total">Total (dividir em {quantidadeParcelas}x)</option>
                            <option value="valor_por_parcela">Valor de cada parcela</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>

                  {previewParcelas.length > 1 && (
                    <div className="bg-white rounded-xl border border-amber-200 p-2.5 space-y-1">
                      <div className="text-[11px] font-extrabold text-slate-700">
                        Prévia dos {previewParcelas.length} boletos/parcelas que serão criados:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {previewParcelas.slice(0, 6).map((p) => (
                          <span
                            key={p.id}
                            className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-900"
                          >
                            {p.parcelaAtual}/{p.totalParcelas}: {formatarDataBR(p.dataVencimento)} •{' '}
                            {formatarMoeda(p.valor)}
                          </span>
                        ))}
                        {previewParcelas.length > 6 && (
                          <span className="text-[10.5px] font-bold text-slate-500 self-center">
                            +{previewParcelas.length - 6} parcelas...
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Detalhes adicionais sobre o pagamento ou entrega..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                />
              </div>

              {(editandoDespesa || quantidadeParcelas === 1) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3 flex-wrap">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jaPago}
                      onChange={(e) => setJaPago(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>Já está pago (lançar como quitado)</span>
                  </label>
                  {jaPago && (
                    <select
                      value={formaPagamentoForm}
                      onChange={(e) => setFormaPagamentoForm(e.target.value as FormaPagamentoDespesa)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    >
                      {FORMAS_PAGAMENTO_DESPESA.map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.rotulo}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => {
                    setFormAberto(false);
                    setEditandoDespesa(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                >
                  {salvando
                    ? 'Salvando...'
                    : editandoDespesa
                    ? 'Salvar Alterações'
                    : quantidadeParcelas > 1
                    ? `Salvar ${quantidadeParcelas} Parcelas`
                    : 'Salvar Lançamento'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* 4 CARDS DE RESUMO CLICÁVEIS */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFiltroStatus(filtroStatus === 'alertas' ? 'todos' : 'alertas')}
                  className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                    resumoFinanceiro.qtdVencido > 0
                      ? 'bg-red-50 border-red-200 hover:border-red-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-red-700">
                    Vencidos ({resumoFinanceiro.qtdVencido})
                  </div>
                  <div className="text-base sm:text-lg font-black text-red-700 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalVencido)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('alertas')}
                  className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                    resumoFinanceiro.qtdVenceHojeOuAmanha > 0
                      ? 'bg-amber-50 border-amber-200 hover:border-amber-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-amber-800">
                    Hoje / Amanhã ({resumoFinanceiro.qtdVenceHojeOuAmanha})
                  </div>
                  <div className="text-base sm:text-lg font-black text-amber-800 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalVenceHojeOuAmanha)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('pendentes')}
                  className="text-left p-3 rounded-2xl border bg-white border-slate-200 hover:border-sky-300 transition cursor-pointer"
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-sky-700">
                    Em Aberto ({resumoFinanceiro.qtdPendente})
                  </div>
                  <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalPendente)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('pagos')}
                  className="text-left p-3 rounded-2xl border bg-emerald-50/70 border-emerald-200 hover:border-emerald-300 transition cursor-pointer"
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-emerald-700">
                    Pago no Mês ({resumoFinanceiro.qtdPagoMes})
                  </div>
                  <div className="text-base sm:text-lg font-black text-emerald-800 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalPagoMes)}
                  </div>
                </button>
              </div>

              {/* BARRA DE FILTROS */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Buscar despesa, fornecedor, NF ou boleto..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <select
                    value={filtroTipo}
                    onChange={(e) => setFiltroTipo(e.target.value as 'todos' | TipoDespesaLoja)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <option value="todos">Boletos e Despesas</option>
                    <option value="boleto">Somente Boletos</option>
                    <option value="despesa">Somente Despesas</option>
                  </select>

                  <select
                    value={filtroMes}
                    onChange={(e) => setFiltroMes(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <option value="todos">Todos os meses</option>
                    {mesesDisponiveis.map((m) => (
                      <option key={m} value={m}>
                        {m.split('-').reverse().join('/')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      {
                        id: 'alertas',
                        label: `Alertas (${resumoAlertas.totalAlertas})`,
                      },
                      { id: 'pendentes', label: `Pendentes (${resumoFinanceiro.qtdPendente})` },
                      { id: 'pagos', label: 'Pagos' },
                    ] as const
                  ).map((aba) => {
                    const ativa = filtroStatus === aba.id;
                    return (
                      <button
                        key={aba.id}
                        type="button"
                        onClick={() => setFiltroStatus(aba.id)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                          ativa
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {aba.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LISTA DE BOLETOS E DESPESAS */}
              {despesasFiltradas.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
                  <Wallet className="w-10 h-10 text-slate-300 mx-auto" />
                  <div className="text-sm font-black text-slate-800">
                    Nenhum boleto ou despesa encontrado neste filtro
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Cadastre seus boletos de mercadoria a prazo e despesas mensais aqui. Quando faltar 1 dia
                    ou no dia do vencimento, um aviso aparecerá na tela do PDV igual ao dos produtos vencidos.
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => abrirNovoFormulario('boleto')}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                    >
                      + Cadastrar Boleto a Prazo
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirNovoFormulario('despesa')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      + Cadastrar Despesa da Loja
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {despesasFiltradas.map(({ despesa, aval }) => {
                    const urgenteVermelho =
                      aval.statusVisual === 'vencido' || aval.statusVisual === 'vence_hoje';
                    const alertaAmarelo =
                      aval.statusVisual === 'vence_amanha' || aval.statusVisual === 'vencendo_em_breve';
                    const estaPago = despesa.status === 'pago';

                    const bordaCard = estaPago
                      ? 'border-emerald-200 bg-white/85'
                      : urgenteVermelho
                      ? 'border-red-300 bg-red-50/40'
                      : alertaAmarelo
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white';

                    const badgeStatusClass = estaPago
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : urgenteVermelho
                      ? 'bg-red-100 text-red-800 border-red-200'
                      : alertaAmarelo
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <div
                        key={despesa.id}
                        className={`rounded-2xl border p-3.5 shadow-2xs flex flex-col gap-2.5 ${bordaCard}`}
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                  despesa.tipo === 'boleto'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-sky-100 text-sky-900'
                                }`}
                              >
                                {despesa.tipo === 'boleto' ? 'Boleto' : 'Despesa'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                                {obterRotuloCategoriaDespesa(despesa.categoria)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeStatusClass}`}
                              >
                                {aval.rotulo}
                              </span>
                            </div>

                            <div className="text-sm font-black text-slate-900 break-words">
                              {despesa.descricao}
                            </div>

                            <div className="text-[11.5px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                              <span>
                                Vencimento: <b>{formatarDataBR(despesa.dataVencimento)}</b>
                              </span>
                              {despesa.fornecedor && (
                                <span>
                                  Fornecedor: <b>{despesa.fornecedor}</b>
                                </span>
                              )}
                              {despesa.numeroDocumento && (
                                <span>
                                  Doc/NF: <b>{despesa.numeroDocumento}</b>
                                </span>
                              )}
                              {estaPago && despesa.dataPagamento && (
                                <span className="text-emerald-700 font-bold">
                                  ✓ Pago em {formatarDataBR(despesa.dataPagamento)} •{' '}
                                  {obterRotuloFormaPagamentoDespesa(despesa.formaPagamento)}
                                </span>
                              )}
                            </div>

                            {despesa.observacao && (
                              <div className="text-[11px] text-slate-500 italic">
                                {despesa.observacao}
                              </div>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-base sm:text-lg font-black text-slate-900">
                              {formatarMoeda(despesa.valor)}
                            </div>
                          </div>
                        </div>

                        {despesa.codigoBoleto && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-700 truncate">
                              {despesa.codigoBoleto}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopiarCodigo(despesa)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10.5px] font-extrabold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {codigoCopiadoId === despesa.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{codigoCopiadoId === despesa.id ? 'Copiado!' : 'Copiar Boleto'}</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-1.5 flex-wrap pt-1 border-t border-slate-100">
                          {!estaPago ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDespesaBaixando(despesa);
                                setFormaBaixa(
                                  despesa.formaPagamento ||
                                    (despesa.tipo === 'boleto' ? 'boleto' : 'pix')
                                );
                                setDataBaixa(obterDataLocalISO(new Date()));
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Dar Baixa (Pago)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleReabrirDespesa(despesa)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reabrir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => abrirEdicaoFormulario(despesa)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Editar</span>
                          </button>

                          {podeExcluir && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Excluir "${despesa.descricao}" (${formatarMoeda(despesa.valor)})?`
                                  )
                                ) {
                                  void onExcluirDespesa(despesa.id);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Excluir</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* SUBMODAL DE CONFIRMAÇÃO DE PAGAMENTO / BAIXA */}
        {despesaBaixando && (
          <div
            className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-3"
            style={{ zIndex: 10060 }}
            onClick={() => setDespesaBaixando(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Confirmar Pagamento</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setDespesaBaixando(null)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-black text-slate-900">{despesaBaixando.descricao}</div>
                <div className="text-slate-600">
                  Valor: <b className="text-slate-900">{formatarMoeda(despesaBaixando.valor)}</b> •
                  Venc.: <b>{formatarDataBR(despesaBaixando.dataVencimento)}</b>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Forma de Pagamento:
                  </label>
                  <select
                    value={formaBaixa}
                    onChange={(e) => setFormaBaixa(e.target.value as FormaPagamentoDespesa)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    {FORMAS_PAGAMENTO_DESPESA.map((fp) => (
                      <option key={fp.id} value={fp.id}>
                        {fp.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Data do Pagamento:
                  </label>
                  <input
                    type="date"
                    value={dataBaixa}
                    onChange={(e) => setDataBaixa(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDespesaBaixando(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmarBaixa()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                >
                  Confirmar Pagamento
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
