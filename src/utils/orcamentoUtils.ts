import type { ItemCarrinho, ItemEstoque, ItemOrcamento, Orcamento, Supermercado } from '../types';
import { ehLojaSegmentoAgropecuaria, ehLojaSegmentoUtilidadesLar } from './segmentoLojaUtils';
import { ehProdutoEstoqueIlimitado } from './relatoriosFinanceiros';
import { localizarMelhorLoteEstoque } from '../lib/balancaUtils';

export const DIAS_VALIDADE_ORCAMENTO_PADRAO = 7;

/**
 * Lojas de Utilidades do Lar / Bazar e Agropecuárias não têm mesa nem consumo no local:
 * a aba "Comandas" é substituída por "Orçamentos".
 */
export function lojaUsaOrcamentoNoLugarDeComanda(
  loja?: Pick<Supermercado, 'segmentoLoja'> | null
): boolean {
  return ehLojaSegmentoUtilidadesLar(loja) || ehLojaSegmentoAgropecuaria(loja);
}

function arredondar(valor: number): number {
  return Number((Number(valor) || 0).toFixed(2));
}

export function somarSubtotalItensOrcamento(itens: Pick<ItemOrcamento, 'subtotal'>[]): number {
  return arredondar((itens || []).reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0));
}

/**
 * Soma o subtotal, aplica o desconto (limitado ao subtotal) e devolve o total final.
 */
export function calcularTotaisOrcamento(
  itens: Pick<ItemOrcamento, 'subtotal'>[],
  desconto: number
): { subtotal: number; desconto: number; valorTotal: number } {
  const subtotal = somarSubtotalItensOrcamento(itens);
  const descontoSeguro = Math.min(Math.max(arredondar(desconto), 0), subtotal);
  return {
    subtotal,
    desconto: descontoSeguro,
    valorTotal: arredondar(subtotal - descontoSeguro),
  };
}

export function proximoNumeroOrcamento(lista: Pick<Orcamento, 'numero'>[]): number {
  return (lista || []).reduce((max, o) => Math.max(max, Number(o.numero) || 0), 0) + 1;
}

function dataIsoLocal(data: Date): string {
  const y = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calcularValidoAte(agora: Date, dias: number): string {
  const base = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  base.setDate(base.getDate() + Math.max(0, Math.floor(Number(dias) || 0)));
  return dataIsoLocal(base);
}

/** Orçamento em aberto cuja data de validade já passou. */
export function orcamentoEstaVencido(
  orc: Pick<Orcamento, 'status' | 'validoAte'>,
  agora: Date = new Date()
): boolean {
  if (orc.status !== 'aberto' || !orc.validoAte) return false;
  return orc.validoAte < dataIsoLocal(agora);
}

export interface ParamsMontarOrcamento {
  carrinho: ItemCarrinho[];
  lojaId: string;
  numero: number;
  nomeCliente: string;
  telefone?: string;
  observacao?: string;
  descontoValor?: number;
  validadeDias?: number;
  operadorNome?: string;
  agora?: Date;
  obterVariacaoDetalhe?: (codigo: string) => string | undefined;
}

export function montarOrcamentoDoCarrinho(params: ParamsMontarOrcamento): Orcamento {
  const agora = params.agora || new Date();
  const itens: ItemOrcamento[] = params.carrinho.map((item) => {
    const variacao = params.obterVariacaoDetalhe?.(item.codigo)?.trim();
    const quantidade = Number(item.quantidade) || 0;
    const preco = Number(item.preco_unitario) || 0;
    return {
      codigo: item.codigo,
      nome: item.nome,
      quantidade,
      preco_unitario: preco,
      subtotal: arredondar(quantidade * preco),
      ...(item.preco_custo !== undefined ? { preco_custo: item.preco_custo } : {}),
      ...(variacao ? { variacaoDetalhe: variacao.slice(0, 160) } : {}),
      ...(item.tipoCadastro ? { tipoCadastro: item.tipoCadastro } : {}),
      ...(item.estoqueIlimitado !== undefined ? { estoqueIlimitado: item.estoqueIlimitado } : {}),
    };
  });
  const totais = calcularTotaisOrcamento(itens, params.descontoValor || 0);
  const ts = agora.getTime();
  const telefone = String(params.telefone || '').trim();
  const observacao = String(params.observacao || '').trim();
  const operadorNome = String(params.operadorNome || '').trim();
  return {
    id: `orc_${ts}_${Math.random().toString(36).slice(2, 6)}`,
    lojaId: params.lojaId,
    numero: params.numero,
    nomeCliente: params.nomeCliente.trim().slice(0, 150),
    ...(telefone ? { telefone: telefone.slice(0, 40) } : {}),
    ...(observacao ? { observacao: observacao.slice(0, 500) } : {}),
    status: 'aberto',
    itens,
    subtotal: totais.subtotal,
    desconto: totais.desconto,
    valorTotal: totais.valorTotal,
    criadoEm: ts,
    atualizadoEm: ts,
    validoAte: calcularValidoAte(agora, params.validadeDias ?? DIAS_VALIDADE_ORCAMENTO_PADRAO),
    ...(operadorNome ? { operadorNome: operadorNome.slice(0, 150) } : {}),
  };
}

function formatarReais(valor: number): string {
  return `R$ ${(Number(valor) || 0).toFixed(2).replace('.', ',')}`;
}

function formatarQuantidade(qtd: number): string {
  const n = Number(qtd) || 0;
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3))).replace('.', ',');
}

export function formatarDataIsoBr(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatarNumeroOrcamento(numero: number): string {
  return String(Math.max(0, Math.floor(Number(numero) || 0))).padStart(4, '0');
}

/** Mensagem pronta para WhatsApp (usa *negrito* do próprio WhatsApp). */
export function montarMensagemWhatsAppOrcamento(orc: Orcamento, nomeLoja: string): string {
  const linhas: string[] = [];
  linhas.push(`*${nomeLoja || 'Orçamento'}*`);
  linhas.push(`📋 *Orçamento nº ${formatarNumeroOrcamento(orc.numero)}*`);
  linhas.push(`Olá, ${orc.nomeCliente}! Segue o orçamento solicitado:`);
  linhas.push('');
  orc.itens.forEach((it) => {
    const detalhe = it.variacaoDetalhe ? ` (${it.variacaoDetalhe})` : '';
    linhas.push(
      `• ${formatarQuantidade(it.quantidade)}x ${it.nome}${detalhe} — ${formatarReais(it.subtotal)}`
    );
  });
  linhas.push('');
  if (orc.desconto > 0) {
    linhas.push(`Subtotal: ${formatarReais(orc.subtotal)}`);
    linhas.push(`Desconto: -${formatarReais(orc.desconto)}`);
  }
  linhas.push(`💰 *Total: ${formatarReais(orc.valorTotal)}*`);
  if (orc.validoAte) {
    linhas.push(`🗓️ Válido até ${formatarDataIsoBr(orc.validoAte)}`);
  }
  if (orc.observacao) {
    linhas.push('');
    linhas.push(`Obs.: ${orc.observacao}`);
  }
  linhas.push('');
  linhas.push('Qualquer dúvida, é só responder esta mensagem. Obrigado!');
  return linhas.join('\n');
}

/** Gera o link wa.me; sem telefone válido abre o WhatsApp para escolher o contato. */
export function montarLinkWhatsApp(telefone: string | undefined, mensagem: string): string {
  let digitos = String(telefone || '').replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) digitos = `55${digitos}`;
  const texto = encodeURIComponent(mensagem);
  return digitos.length >= 12
    ? `https://wa.me/${digitos}?text=${texto}`
    : `https://wa.me/?text=${texto}`;
}

export interface ItemOrcamentoResolvido {
  itemEstoque: ItemEstoque;
  quantidade: number;
  preco_unitario: number;
}

export interface ResultadoResolverOrcamento {
  encontrados: ItemOrcamentoResolvido[];
  naoEncontrados: string[];
  quantidadeReduzida: { nome: string; pedido: number; disponivel: number }[];
}

/**
 * Casa os itens do orçamento com o estoque atual para levar ao caixa.
 * Mantém o PREÇO do orçamento; limita a quantidade ao saldo (exceto estoque ilimitado
 * ou venda sem estoque liberada).
 */
export function resolverItensOrcamentoNoEstoque(
  orc: Pick<Orcamento, 'itens'>,
  estoque: ItemEstoque[],
  permitirVendaSemEstoque: boolean
): ResultadoResolverOrcamento {
  const encontrados: ItemOrcamentoResolvido[] = [];
  const naoEncontrados: string[] = [];
  const quantidadeReduzida: ResultadoResolverOrcamento['quantidadeReduzida'] = [];

  for (const it of orc.itens) {
    const lote = localizarMelhorLoteEstoque(it.codigo, estoque);
    if (!lote) {
      naoEncontrados.push(it.nome);
      continue;
    }
    const lotesDoProduto = estoque
      .filter((e) => e.codigo === lote.codigo)
      .sort((a, b) => {
        const valA = a.validade || '9999-12-31';
        const valB = b.validade || '9999-12-31';
        return valA.localeCompare(valB);
      });
    const totalDisponivel = lotesDoProduto.reduce((acc, e) => acc + Math.max(0, Number(e.quantidade) || 0), 0);
    const ilimitado = ehProdutoEstoqueIlimitado(lote);
    let quantidadeRestante = Number(it.quantidade) || 0;
    if (!ilimitado && !permitirVendaSemEstoque && quantidadeRestante > totalDisponivel) {
      if (totalDisponivel <= 0) {
        quantidadeReduzida.push({ nome: it.nome, pedido: quantidadeRestante, disponivel: 0 });
        continue;
      }
      quantidadeReduzida.push({ nome: it.nome, pedido: quantidadeRestante, disponivel: totalDisponivel });
      quantidadeRestante = totalDisponivel;
    }

    if (ilimitado || permitirVendaSemEstoque) {
      encontrados.push({ itemEstoque: lote, quantidade: quantidadeRestante, preco_unitario: it.preco_unitario });
      continue;
    }

    // Distribui em ordem FEFO entre os lotes disponíveis para não bloquear checkout multi-lote
    for (const l of lotesDoProduto) {
      if (quantidadeRestante <= 0.0001) break;
      const dispLote = Math.max(0, Number(l.quantidade) || 0);
      if (dispLote <= 0) continue;
      const alocada = Number(Math.min(quantidadeRestante, dispLote).toFixed(3));
      encontrados.push({ itemEstoque: l, quantidade: alocada, preco_unitario: it.preco_unitario });
      quantidadeRestante = Number((quantidadeRestante - alocada).toFixed(3));
    }
  }

  return { encontrados, naoEncontrados, quantidadeReduzida };
}
