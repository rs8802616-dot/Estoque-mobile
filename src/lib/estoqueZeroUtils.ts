import { ConfiguracaoDelivery, ItemEstoque, Supermercado } from '../types';
import { ehProdutoEstoqueIlimitado } from '../utils/relatoriosFinanceiros';

/**
 * Resolve se a loja permite vendas e baixas de estoque mesmo com saldo zerado (0 un).
 * Prioriza a propriedade explícita em `Supermercado` (atualizada pelo Admin/Dona),
 * usando `ConfiguracaoDelivery` como espelho em tempo real para operadores de caixa.
 */
export function resolverPermitirVendaSemEstoque(
  loja?: Pick<Supermercado, 'permitirVendaSemEstoque'> | null,
  configDelivery?: Pick<ConfiguracaoDelivery, 'permitirVendaSemEstoque'> | null
): boolean {
  if (typeof loja?.permitirVendaSemEstoque === 'boolean') {
    return loja.permitirVendaSemEstoque;
  }
  if (typeof configDelivery?.permitirVendaSemEstoque === 'boolean') {
    return configDelivery.permitirVendaSemEstoque;
  }
  return false;
}

/**
 * Verifica se é permitido vender/baixar a quantidade solicitada sem bloqueio por falta de estoque.
 */
export function podeVenderQuantidadeSemBloqueio(
  item: Pick<ItemEstoque, 'tipoCadastro' | 'estoqueIlimitado'> | null | undefined,
  qtdSolicitada: number,
  saldoDisponivel: number,
  permitirVendaSemEstoque: boolean
): boolean {
  const qtd = Number(qtdSolicitada);
  if (!Number.isFinite(qtd) || qtd <= 0) return false;
  if (item && ehProdutoEstoqueIlimitado(item)) return true;
  if (permitirVendaSemEstoque) return true;
  const saldo = Number(saldoDisponivel) || 0;
  return qtd <= saldo + 0.0001;
}

/**
 * Calcula a baixa de um lote específico do estoque respeitando `permitirVendaSemEstoque`:
 * - Produtos ilimitados nunca têm quantidade reduzida nem são excluídos.
 * - Com `permitirVendaSemEstoque === false`, remove o lote ao atingir <= 0.
 * - Com `permitirVendaSemEstoque === true`, se for o último lote do produto,
 *   mantém o item no estoque com `quantidade: 0` (nunca negativo) para continuar
 *   disponível no PDV; se houver outros lotes do mesmo código, remove o esgotado.
 */
export function calcularBaixaLoteEstoque(
  estoqueAtual: ItemEstoque[],
  indiceLoteAlvo: number,
  qtdBaixar: number,
  permitirVendaSemEstoque: boolean
): {
  novoEstoque: ItemEstoque[];
  acao: 'nenhuma' | 'atualizar' | 'excluir';
  itemAfetado?: ItemEstoque;
} {
  const novoEstoque = [...estoqueAtual];
  if (indiceLoteAlvo < 0 || indiceLoteAlvo >= novoEstoque.length) {
    return { novoEstoque, acao: 'nenhuma' };
  }

  const itemAlvo = novoEstoque[indiceLoteAlvo];
  if (!itemAlvo) {
    return { novoEstoque, acao: 'nenhuma' };
  }

  const qtd = Number(qtdBaixar) || 0;
  if (qtd <= 0) {
    return { novoEstoque, acao: 'nenhuma', itemAfetado: itemAlvo };
  }

  if (ehProdutoEstoqueIlimitado(itemAlvo)) {
    return { novoEstoque, acao: 'nenhuma', itemAfetado: itemAlvo };
  }

  const saldoAtual = Math.max(0, Number(itemAlvo.quantidade) || 0);
  const novaQtd = Number((saldoAtual - qtd).toFixed(3));

  if (novaQtd > 0) {
    const atualizado: ItemEstoque = { ...itemAlvo, quantidade: novaQtd };
    novoEstoque[indiceLoteAlvo] = atualizado;
    return { novoEstoque, acao: 'atualizar', itemAfetado: atualizado };
  }

  const codAlvo = String(itemAlvo.codigo || '').trim();
  const existeOutroLote = novoEstoque.some(
    (e, i) => i !== indiceLoteAlvo && String(e.codigo || '').trim() === codAlvo
  );

  if (permitirVendaSemEstoque && !existeOutroLote) {
    const mantidoZerado: ItemEstoque = { ...itemAlvo, quantidade: 0 };
    novoEstoque[indiceLoteAlvo] = mantidoZerado;
    return { novoEstoque, acao: 'atualizar', itemAfetado: mantidoZerado };
  }

  novoEstoque.splice(indiceLoteAlvo, 1);
  return { novoEstoque, acao: 'excluir', itemAfetado: itemAlvo };
}

function chaveUnicaLote(item: Pick<ItemEstoque, 'codigo' | 'validade' | 'lote'>): string {
  return `${String(item.codigo || '').trim()}_${String(item.validade || '').trim()}_${String(item.lote || '').trim()}`;
}

/**
 * Aplica baixa FEFO multi-lote em estoque para vendas via comanda, fiado ou delivery.
 * Preserva o último lote com `quantidade: 0` quando `permitirVendaSemEstoque === true`.
 */
export function aplicarBaixaFefoProduto(
  estoqueAtual: ItemEstoque[],
  criterio: {
    codigo?: string;
    codigoBarrasFallback?: boolean;
    nome?: string;
    lotePreferencial?: string;
    ignorarVencidos?: boolean;
    hojeIso?: string;
  },
  qtdBaixar: number,
  permitirVendaSemEstoque: boolean
): {
  novoEstoque: ItemEstoque[];
  itensAtualizar: ItemEstoque[];
  itensExcluir: ItemEstoque[];
  primeiroLoteUsado?: { lote?: string; validade?: string };
} {
  let novoEstoque = [...estoqueAtual];
  const itensAtualizarMap = new Map<string, ItemEstoque>();
  const itensExcluirMap = new Map<string, ItemEstoque>();

  const codAlvo = String(criterio.codigo || '').trim();
  const nomeAlvo = String(criterio.nome || '').trim().toLowerCase();
  const lotePref = String(criterio.lotePreferencial || '').trim();

  const correspondeLote = (e: ItemEstoque): boolean => {
    const codE = String(e.codigo || '').trim();
    const codBarrasE = String(e.codigo_barras || '').trim();
    const bateIdentificador =
      (codAlvo !== '' &&
        (codE === codAlvo || (Boolean(criterio.codigoBarrasFallback) && codBarrasE === codAlvo))) ||
      (codAlvo === '' && nomeAlvo !== '' && String(e.nome || '').trim().toLowerCase() === nomeAlvo);
    if (!bateIdentificador) return false;
    if (
      criterio.ignorarVencidos &&
      !ehProdutoEstoqueIlimitado(e) &&
      e.validade &&
      criterio.hojeIso &&
      e.validade < criterio.hojeIso
    ) {
      return false;
    }
    return true;
  };

  const candidatosOrdenados = novoEstoque
    .filter(correspondeLote)
    .sort((a, b) => {
      if (lotePref) {
        const aMatch = String(a.lote || '').trim() === lotePref ? 0 : 1;
        const bMatch = String(b.lote || '').trim() === lotePref ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      return String(a.validade || '9999-12-31').localeCompare(String(b.validade || '9999-12-31'));
    });

  if (candidatosOrdenados.length === 0) {
    return { novoEstoque, itensAtualizar: [], itensExcluir: [] };
  }

  let primeiroLoteUsado: { lote?: string; validade?: string } | undefined;
  const itemIlimitado = candidatosOrdenados.find((e) => ehProdutoEstoqueIlimitado(e));
  if (itemIlimitado) {
    return {
      novoEstoque,
      itensAtualizar: [],
      itensExcluir: [],
      primeiroLoteUsado: { lote: itemIlimitado.lote, validade: itemIlimitado.validade },
    };
  }

  let qtdRestante = Number(qtdBaixar) || 0;

  for (const loteCand of candidatosOrdenados) {
    if (qtdRestante <= 0) break;

    const chaveCand = chaveUnicaLote(loteCand);
    const idxAtual = novoEstoque.findIndex((e) => chaveUnicaLote(e) === chaveCand);
    if (idxAtual === -1) continue;

    const loteAtual = novoEstoque[idxAtual];
    const disponivel = Math.max(0, Number(loteAtual.quantidade) || 0);
    if (disponivel <= 0) {
      if (!primeiroLoteUsado) {
        primeiroLoteUsado = { lote: loteAtual.lote, validade: loteAtual.validade };
      }
      continue;
    }

    if (!primeiroLoteUsado) {
      primeiroLoteUsado = { lote: loteAtual.lote, validade: loteAtual.validade };
    }

    const abater = Math.min(disponivel, qtdRestante);
    const resultado = calcularBaixaLoteEstoque(novoEstoque, idxAtual, abater, permitirVendaSemEstoque);
    novoEstoque = resultado.novoEstoque;

    if (resultado.acao === 'atualizar' && resultado.itemAfetado) {
      const k = chaveUnicaLote(resultado.itemAfetado);
      itensExcluirMap.delete(k);
      itensAtualizarMap.set(k, resultado.itemAfetado);
    } else if (resultado.acao === 'excluir' && resultado.itemAfetado) {
      const k = chaveUnicaLote(resultado.itemAfetado);
      itensAtualizarMap.delete(k);
      itensExcluirMap.set(k, resultado.itemAfetado);
    }

    qtdRestante = Number((qtdRestante - abater).toFixed(3));
  }

  if (!primeiroLoteUsado && candidatosOrdenados.length > 0) {
    primeiroLoteUsado = {
      lote: candidatosOrdenados[0].lote,
      validade: candidatosOrdenados[0].validade,
    };
  }

  return {
    novoEstoque,
    itensAtualizar: Array.from(itensAtualizarMap.values()),
    itensExcluir: Array.from(itensExcluirMap.values()),
    primeiroLoteUsado,
  };
}

/**
 * Regra absoluta do Cardápio do Cliente (Delivery):
 * Produtos controlados com estoque zerado (<= 0) SEMPRE desaparecem para o cliente,
 * independentemente da loja permitir vendas com estoque zerado no PDV.
 */
export function filtrarProdutosVisiveisCardapioCliente<
  T extends Pick<ItemEstoque, 'tipoCadastro' | 'estoqueIlimitado' | 'quantidade'>
>(itensAgrupados: T[]): T[] {
  return itensAgrupados.filter(
    (item) => ehProdutoEstoqueIlimitado(item) || (Number(item.quantidade) || 0) > 0
  );
}
