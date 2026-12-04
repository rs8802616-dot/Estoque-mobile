import { ItemEstoque, ProdutoCatalogo } from '../types';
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

export type OrigemEnriquecimentoNota = 'catalogo_local' | 'catalogo_banco' | 'api';

export interface DadosEnriquecimentoProdutoNota {
  nome?: string;
  marca?: string;
  categoria?: string;
  foto?: string;
  ncm?: string;
  origem: OrigemEnriquecimentoNota;
  fonteLabel: string;
}

export interface ResultadoApiExternaNota {
  nomeProduto?: string;
  marca?: string;
  categoria?: string;
  fotoUrl?: string;
  ncm?: string;
  fonte?: string;
}

export interface FontesEnriquecimentoNota {
  catalogoLocal: ProdutoCatalogo[];
  buscarCatalogoBanco: (ean: string) => Promise<ProdutoCatalogo | null>;
  buscarApisExternas: (ean: string) => Promise<ResultadoApiExternaNota | null>;
}

/**
 * Valida se o código de barras possui formato GTIN/EAN consultável (8 a 14 dígitos não zerados).
 */
export function isEanConsultavelNota(cEAN?: string): boolean {
  const digits = String(cEAN || '').trim().replace(/\D/g, '');
  return /^\d{8,14}$/.test(digits) && !/^0+$/.test(digits);
}

function limparNomeValido(raw?: string): string | undefined {
  const nome = String(raw || '').trim();
  if (!nome) return undefined;
  const norm = nome.toLowerCase();
  if (norm === 'produto sem título' || norm === 'produto sem titulo' || norm === 'produto cadastrado') {
    return undefined;
  }
  return nome;
}

function extrairFotoCatalogo(p: ProdutoCatalogo): string | undefined {
  const foto = String(p.foto || p.foto_url || p.imagem || '').trim();
  return foto || undefined;
}

function montarDeCatalogo(
  prod: ProdutoCatalogo | null | undefined,
  origem: 'catalogo_local' | 'catalogo_banco',
  fonteLabel: string
): DadosEnriquecimentoProdutoNota | null {
  if (!prod) return null;
  const nome = limparNomeValido(prod.nome);
  const marca = String(prod.marca || '').trim() || undefined;
  const categoria = String(prod.categoria || '').trim() || undefined;
  const foto = extrairFotoCatalogo(prod);
  const ncm = String(prod.ncm || '').trim() || undefined;
  if (!nome && !foto && !marca && !categoria) return null;
  return { nome, marca, categoria, foto, ncm, origem, fonteLabel };
}

function montarDeApiExterna(res: ResultadoApiExternaNota | null | undefined): DadosEnriquecimentoProdutoNota | null {
  if (!res) return null;
  const nome = limparNomeValido(res.nomeProduto);
  const marca = String(res.marca || '').trim() || undefined;
  const categoria = String(res.categoria || '').trim() || undefined;
  const foto = String(res.fotoUrl || '').trim() || undefined;
  const ncm = String(res.ncm || '').trim() || undefined;
  if (!nome && !foto && !marca && !categoria) return null;
  return {
    nome,
    marca,
    categoria,
    foto,
    ncm,
    origem: 'api',
    fonteLabel: String(res.fonte || '').trim() || 'API Externa',
  };
}

/**
 * Consulta direta ao Open Food Facts (Brasil e Global) com timeout de 5s.
 */
export async function buscarOpenFoodFactsPorEAN(
  ean: string,
  fetchImpl: typeof fetch = fetch
): Promise<ResultadoApiExternaNota | null> {
  const cleanEan = String(ean || '').trim().replace(/\D/g, '');
  if (!isEanConsultavelNota(cleanEan)) return null;

  const urls = [
    `https://br.openfoodfacts.org/api/v2/product/${cleanEan}.json`,
    `https://world.openfoodfacts.org/api/v2/product/${cleanEan}.json`,
  ];

  for (const url of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetchImpl(url, { signal: controller.signal });
      if (!res.ok) continue;
      const data: any = await res.json();
      if (data?.status === 1 && data?.product) {
        const prod = data.product;
        const nomeBase = String(prod.product_name_pt || prod.product_name || '').trim();
        const marca = String(prod.brands || '').trim();
        const qtd = String(prod.quantity || '').trim();

        let categoria = '';
        if (typeof prod.categories_pt === 'string' && prod.categories_pt.trim()) {
          const cats = prod.categories_pt.split(',').map((s: string) => s.trim()).filter(Boolean);
          categoria = cats[cats.length - 1] || cats[0] || '';
        } else if (typeof prod.categories === 'string' && prod.categories.trim()) {
          const cats = prod.categories.split(',').map((s: string) => s.trim()).filter(Boolean);
          categoria = cats[cats.length - 1] || cats[0] || '';
        }
        if (!categoria && Array.isArray(prod.categories_tags)) {
          const catsStr = prod.categories_tags.join(' ').toLowerCase();
          if (
            catsStr.includes('beverage') ||
            catsStr.includes('drink') ||
            catsStr.includes('bebida') ||
            catsStr.includes('juice') ||
            catsStr.includes('soda')
          ) {
            categoria = 'Bebidas Não Alcoólicas';
          } else if (
            catsStr.includes('dairy') ||
            catsStr.includes('milk') ||
            catsStr.includes('leite') ||
            catsStr.includes('cheese') ||
            catsStr.includes('cream')
          ) {
            categoria = 'Laticínios & Frios';
          } else if (
            catsStr.includes('snack') ||
            catsStr.includes('biscuit') ||
            catsStr.includes('cookie') ||
            catsStr.includes('biscoito')
          ) {
            categoria = 'Biscoitos & Snacks';
          } else if (
            catsStr.includes('cleaning') ||
            catsStr.includes('detergent') ||
            catsStr.includes('limpeza')
          ) {
            categoria = 'Limpeza Doméstica';
          } else {
            categoria = 'Mercearia';
          }
        }

        const partes: string[] = [];
        if (marca && nomeBase && !nomeBase.toLowerCase().includes(marca.toLowerCase())) {
          partes.push(marca);
        }
        if (nomeBase) partes.push(nomeBase);
        if (qtd && nomeBase && !nomeBase.toLowerCase().includes(qtd.toLowerCase())) {
          partes.push(qtd);
        }

        const nomeProduto = partes.join(' ').trim() || nomeBase;
        const fotoUrl = String(
          prod.image_front_url ||
            prod.image_url ||
            prod.image_front_small_url ||
            prod.image_small_url ||
            ''
        ).trim();

        if (!nomeProduto && !fotoUrl && !marca) continue;

        return {
          nomeProduto: nomeProduto || undefined,
          marca: marca || undefined,
          categoria: categoria || (nomeProduto ? 'Mercearia' : undefined),
          fotoUrl: fotoUrl || undefined,
          fonte: 'Open Food Facts',
        };
      }
    } catch {
      // Ignora erro/timeout de uma base e tenta a próxima
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

/**
 * Busca enriquecimento em cascata para um EAN de produto novo na NF-e:
 * 1º Catálogo Global local -> 2º Banco de Dados Firestore -> 3º APIs externas.
 */
export async function enriquecerItemNotaPorEAN(
  cEAN: string,
  fontes: FontesEnriquecimentoNota
): Promise<DadosEnriquecimentoProdutoNota | null> {
  const ean = String(cEAN || '').trim().replace(/\D/g, '');
  if (!isEanConsultavelNota(ean)) return null;

  const eanSemZeros = ean.replace(/^0+/, '');
  const tentarSemZeros = Boolean(eanSemZeros && eanSemZeros !== ean && eanSemZeros.length >= 8);

  // 1. Catálogo Global em memória
  if (Array.isArray(fontes.catalogoLocal) && fontes.catalogoLocal.length > 0) {
    const prodLocal = fontes.catalogoLocal.find((c) => c && codigoBate(c.codigo || '', ean));
    const dadosLocal = montarDeCatalogo(prodLocal, 'catalogo_local', 'Catálogo Global');
    if (dadosLocal) return dadosLocal;
  }

  // 2. Banco de Dados (Firestore catalogo_global)
  try {
    const prodBanco = await fontes.buscarCatalogoBanco(ean);
    const dadosBanco = montarDeCatalogo(prodBanco, 'catalogo_banco', 'Banco de Dados');
    if (dadosBanco) return dadosBanco;

    if (tentarSemZeros) {
      const prodBancoSemZero = await fontes.buscarCatalogoBanco(eanSemZeros);
      const dadosBancoSemZero = montarDeCatalogo(prodBancoSemZero, 'catalogo_banco', 'Banco de Dados');
      if (dadosBancoSemZero) return dadosBancoSemZero;
    }
  } catch {
    // Segue para APIs externas caso o banco falhe ou esteja offline
  }

  // 3. APIs Externas (SI5 Global -> Cosmos/BomJawaKit/EAN Images -> Open Food Facts)
  try {
    const resApi = await fontes.buscarApisExternas(ean);
    const dadosApi = montarDeApiExterna(resApi);
    if (dadosApi) return dadosApi;

    if (tentarSemZeros) {
      const resApiSemZero = await fontes.buscarApisExternas(eanSemZeros);
      const dadosApiSemZero = montarDeApiExterna(resApiSemZero);
      if (dadosApiSemZero) return dadosApiSemZero;
    }
  } catch {
    // Não interrompe importação se APIs externas estiverem indisponíveis
  }

  return null;
}

/**
 * Executa o enriquecimento de uma lista de EANs únicos com limite de concorrência e cancelamento.
 */
export async function enriquecerListaEansNota(
  eans: string[],
  fontes: FontesEnriquecimentoNota,
  opcoes?: {
    concorrencia?: number;
    onProgresso?: (
      ean: string,
      dados: DadosEnriquecimentoProdutoNota | null,
      concluidos: number,
      total: number
    ) => void;
    deveCancelar?: () => boolean;
  }
): Promise<Map<string, DadosEnriquecimentoProdutoNota | null>> {
  const resultado = new Map<string, DadosEnriquecimentoProdutoNota | null>();
  const vistos = new Set<string>();
  const lista: string[] = [];

  for (const raw of eans) {
    const clean = String(raw || '').trim().replace(/\D/g, '');
    if (isEanConsultavelNota(clean) && !vistos.has(clean)) {
      vistos.add(clean);
      lista.push(clean);
    }
  }

  const total = lista.length;
  if (total === 0) return resultado;

  const numWorkers = Math.min(total, Math.max(1, opcoes?.concorrencia ?? 3));
  let proximoIndice = 0;
  let concluidos = 0;

  const worker = async () => {
    while (true) {
      if (opcoes?.deveCancelar?.()) return;
      const idx = proximoIndice++;
      if (idx >= total) return;

      const ean = lista[idx];
      const dados = await enriquecerItemNotaPorEAN(ean, fontes);
      if (opcoes?.deveCancelar?.()) return;

      resultado.set(ean, dados);
      concluidos++;
      opcoes?.onProgresso?.(ean, dados, concluidos, total);
    }
  };

  await Promise.all(Array.from({ length: numWorkers }, () => worker()));
  return resultado;
}

export interface ItemNotaEnriquecivel {
  xProd: string;
  ncm: string;
  nomeOriginalNota?: string;
  marca?: string;
  categoria?: string;
  foto?: string;
  origemEnriquecimento?: OrigemEnriquecimentoNota;
  fonteEnriquecimento?: string;
  buscandoDadosExternos?: boolean;
}

/**
 * Aplica os metadados obtidos (foto, marca, categoria e nome comercial) mantendo
 * o NCM original da NF-e como prioridade fiscal.
 */
export function aplicarEnriquecimentoEmItemNota<T extends ItemNotaEnriquecivel>(
  item: T,
  dados: DadosEnriquecimentoProdutoNota | null
): T {
  if (!dados) {
    return {
      ...item,
      buscandoDadosExternos: false,
    };
  }

  return {
    ...item,
    nomeOriginalNota:
      dados.nome && dados.nome !== item.xProd
        ? item.nomeOriginalNota || item.xProd
        : item.nomeOriginalNota,
    xProd: dados.nome || item.xProd,
    marca: dados.marca || item.marca,
    categoria: dados.categoria || item.categoria,
    foto: dados.foto || item.foto,
    ncm: item.ncm || dados.ncm || '',
    origemEnriquecimento: dados.origem,
    fonteEnriquecimento: dados.fonteLabel,
    buscandoDadosExternos: false,
  };
}
