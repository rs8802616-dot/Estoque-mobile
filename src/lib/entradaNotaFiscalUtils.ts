import { ItemEstoque } from '../types';
import { localizarMelhorLoteEstoque } from './balancaUtils';

export interface MatchEstoqueNota {
  produtoExistente?: ItemEstoque;
  precoVendaExistente: number;
  saldoTotalEstoque: number;
}

export interface ParamsPrecificacaoInicial {
  custoUnitario: number;
  margemPadraoGlobal: number;
  produtoExistente?: ItemEstoque;
  precoVendaExistente?: number;
}

export interface ResultadoPrecificacaoInicial {
  margemLucroPorcentagem: number;
  precoVendaSugerido: number;
  precoVendaEstoqueOriginal?: number;
  precoMantidoDoEstoque: boolean;
}

function codigoBate(codEstoque: string, alvo: string): boolean {
  const a = String(codEstoque || '').trim();
  const b = String(alvo || '').trim();
  if (!a || !b) return false;
  if (a === b) return true;
  const aSemZero = a.replace(/^0+/, '');
  const bSemZero = b.replace(/^0+/, '');
  return Boolean(aSemZero && bSemZero && aSemZero === bSemZero);
}

/**
 * Localiza o melhor lote correspondente no estoque da loja, consolidando
 * o saldo total dos lotes do produto e o preço de venda vigente.
 */
export function localizarProdutoExistenteParaNota(
  estoque: ItemEstoque[],
  cEAN?: string,
  cProd?: string
): MatchEstoqueNota {
  if (!Array.isArray(estoque) || estoque.length === 0) {
    return {
      produtoExistente: undefined,
      precoVendaExistente: 0,
      saldoTotalEstoque: 0,
    };
  }

  const eanLimpo = String(cEAN || '').trim();
  const cProdLimpo = String(cProd || '').trim();

  let correspondentes: ItemEstoque[] = [];
  let produtoExistente: ItemEstoque | undefined;

  if (eanLimpo) {
    correspondentes = estoque.filter(
      (e) => e && (codigoBate(e.codigo || '', eanLimpo) || codigoBate(e.codigo_barras || '', eanLimpo))
    );
    produtoExistente = localizarMelhorLoteEstoque(eanLimpo, estoque) || correspondentes[0];
  } else if (cProdLimpo.length >= 4) {
    correspondentes = estoque.filter((e) => e && String(e.codigo || '').trim() === cProdLimpo);
    produtoExistente = localizarMelhorLoteEstoque(cProdLimpo, correspondentes) || correspondentes[0];
  }

  if (!produtoExistente) {
    return {
      produtoExistente: undefined,
      precoVendaExistente: 0,
      saldoTotalEstoque: 0,
    };
  }

  const setCorrespondentes = new Set(correspondentes);
  const codPrincipal = String(produtoExistente.codigo || '').trim();
  const lotesMesmoProduto = estoque.filter(
    (e) =>
      e &&
      (setCorrespondentes.has(e) || (codPrincipal !== '' && String(e.codigo || '').trim() === codPrincipal))
  );

  const saldoTotalEstoque = Number(
    lotesMesmoProduto
      .reduce((acc, p) => acc + Math.max(0, Number(p.quantidade) || 0), 0)
      .toFixed(3)
  );

  let precoRaw = Number(produtoExistente.preco_venda) || 0;
  if (precoRaw <= 0) {
    const outroLoteComPreco = lotesMesmoProduto.find((p) => Number(p.preco_venda) > 0);
    precoRaw = outroLoteComPreco ? Number(outroLoteComPreco.preco_venda) || 0 : 0;
  }

  const precoVendaExistente = precoRaw > 0 ? Number(precoRaw.toFixed(2)) : 0;

  return {
    produtoExistente,
    precoVendaExistente,
    saldoTotalEstoque,
  };
}

/**
 * Define preço de venda e margem iniciais na conferência da nota:
 * - Para item já existente com preço de venda > 0 no estoque, preserva o preço atual e calcula a margem real.
 * - Para item novo (ou sem preço definido), aplica a margem padrão sobre o custo da nota.
 */
export function calcularPrecificacaoInicialItemNota(
  params: ParamsPrecificacaoInicial
): ResultadoPrecificacaoInicial {
  const custo =
    Number.isFinite(params.custoUnitario) && params.custoUnitario > 0 ? params.custoUnitario : 0;
  const margemPadrao = Number.isFinite(params.margemPadraoGlobal)
    ? Math.max(0, params.margemPadraoGlobal)
    : 35;

  const precoRaw =
    params.precoVendaExistente !== undefined &&
    Number.isFinite(params.precoVendaExistente) &&
    params.precoVendaExistente > 0
      ? params.precoVendaExistente
      : Number(params.produtoExistente?.preco_venda) || 0;
  const precoEstoque = precoRaw > 0 ? Number(precoRaw.toFixed(2)) : 0;

  if (params.produtoExistente && precoEstoque > 0) {
    let margemLucroPorcentagem = 0;
    if (custo > 0) {
      margemLucroPorcentagem = Number((((precoEstoque - custo) / custo) * 100).toFixed(1));
    } else if (Number(params.produtoExistente.preco_custo) > 0) {
      const custoAnterior = Number(params.produtoExistente.preco_custo);
      margemLucroPorcentagem = Number((((precoEstoque - custoAnterior) / custoAnterior) * 100).toFixed(1));
    }

    return {
      margemLucroPorcentagem,
      precoVendaSugerido: precoEstoque,
      precoVendaEstoqueOriginal: precoEstoque,
      precoMantidoDoEstoque: true,
    };
  }

  const precoVendaSugerido = Number((custo * (1 + margemPadrao / 100)).toFixed(2));
  return {
    margemLucroPorcentagem: margemPadrao,
    precoVendaSugerido,
    precoVendaEstoqueOriginal: undefined,
    precoMantidoDoEstoque: false,
  };
}

/**
 * Sanitiza texto digitado em campos decimais sem travar zeros à esquerda
 * nem forçar "0" antes do separador durante a digitação.
 */
export function sanitizarEntradaDecimal(raw: string, permitirNegativo = false): string {
  let s = String(raw ?? '').replace(/\s+/g, '');
  const negativo = permitirNegativo && s.startsWith('-');
  s = s.replace(/[^0-9.,]/g, '');

  const idxSep = s.search(/[.,]/);
  let parteInteira = idxSep >= 0 ? s.slice(0, idxSep) : s;
  const separador = idxSep >= 0 ? s[idxSep] : '';
  const parteDecimal = idxSep >= 0 ? s.slice(idxSep + 1).replace(/[.,]/g, '') : '';

  parteInteira = parteInteira.replace(/^0+(?=\d)/, '');

  return (negativo ? '-' : '') + parteInteira + separador + parteDecimal;
}

export function parseEntradaDecimal(texto: string, permitirNegativo = false): number | null {
  const norm = sanitizarEntradaDecimal(texto, permitirNegativo).replace(',', '.');
  if (!norm || norm === '-' || norm === '.' || norm === '-.') return null;
  const num = Number(norm);
  if (!Number.isFinite(num)) return null;
  const ajustado = permitirNegativo ? num : Math.max(0, num);
  return ajustado === 0 ? 0 : ajustado;
}

export function formatarValorNumericoCampo(valor: number, casasDecimais?: number): string {
  if (!Number.isFinite(valor)) return '';
  const valLimpo = Math.abs(valor) < 1e-12 ? 0 : valor;
  if (casasDecimais === undefined) {
    if (Number.isInteger(valLimpo)) return String(valLimpo);
    return String(Number(valLimpo.toFixed(3))).replace('.', ',');
  }
  if (casasDecimais === 1 && Number.isInteger(valLimpo)) {
    return String(valLimpo);
  }
  return valLimpo.toFixed(casasDecimais).replace('.', ',');
}
