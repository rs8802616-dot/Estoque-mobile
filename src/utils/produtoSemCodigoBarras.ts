import { ItemEstoque } from '../types';
import { normalizarTextoBusca } from './buscaUtils';

export interface AnaliseConversaoSemCodigo {
  lotesOrigem: ItemEstoque[];
  totalUnidades: number;
  colisaoCodigo: ItemEstoque | null;
  duplicatasNomeInterno: ItemEstoque[];
  codigosInternosExistentes: string[];
}

export interface ParamsMontagemConversaoSemCodigo {
  codigoOrigem: string;
  codigoDestino: string;
  mesclarNoDestino?: boolean;
  estoqueIlimitado?: boolean;
  categoria?: string;
  marca?: string;
  nome?: string;
  lojaId?: string;
}

export interface ResultadoMontagemConversaoSemCodigo {
  estoqueAtualizado: ItemEstoque[];
  lotesOriginaisRemovidos: ItemEstoque[];
  lotesConvertidosSalvos: ItemEstoque[];
}

function chaveUnicaLote(codigo: string, validade?: string, lote?: string): string {
  const cod = String(codigo || '').trim().toLowerCase();
  const val = String(validade || '2099-12-31').trim() || '2099-12-31';
  const lot = String(lote || '').trim();
  return `${cod}||${val}||${lot}`;
}

export function isItemSemCodigoBarras(item?: Partial<ItemEstoque> | null): boolean {
  if (!item) return false;
  return item.tipoCadastro === 'interno' || item.exclusivoLoja === true;
}

/**
 * Gera um código interno curto (ex.: BAL-01, ESP-01) garantindo ausência
 * absoluta de colisão com qualquer código ou código de barras já existente na loja.
 */
export function gerarCodigoInternoUnicoParaLoja(
  estoqueLoja: ItemEstoque[],
  prefixo: string = 'BAL',
  codigoIgnorar: string = ''
): string {
  const limpoPrefixo =
    String(prefixo || 'BAL')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'BAL';
  const ignorarNorm = String(codigoIgnorar || '').trim().toLowerCase();

  const usados = new Set<string>();
  let maxNum = 0;

  for (const item of estoqueLoja) {
    if (!item) continue;
    const cod = String(item.codigo || '').trim();
    const codBarras = String(item.codigo_barras || '').trim();
    for (const c of [cod, codBarras]) {
      if (!c) continue;
      const cLower = c.toLowerCase();
      if (ignorarNorm && cLower === ignorarNorm) continue;
      usados.add(cLower);
      const upper = c.toUpperCase();
      if (upper.startsWith(limpoPrefixo)) {
        const numPart = upper.slice(limpoPrefixo.length).replace(/[^0-9]/g, '');
        if (numPart) {
          const parsed = parseInt(numPart, 10);
          if (Number.isFinite(parsed) && parsed > maxNum) {
            maxNum = parsed;
          }
        }
      }
    }
  }

  let seq = maxNum + 1;
  while (seq < 999999) {
    const candidato = `${limpoPrefixo}-${String(seq).padStart(2, '0')}`;
    if (!usados.has(candidato.toLowerCase())) {
      return candidato;
    }
    seq += 1;
  }

  return `${limpoPrefixo}-${Date.now().toString().slice(-4)}`;
}

/**
 * Analisa lotes de origem, possíveis colisões de código e eventuais produtos
 * "Sem Código de Barras" já existentes na loja com nome equivalente.
 */
export function analisarConversaoParaSemCodigoBarras(
  estoqueLoja: ItemEstoque[],
  codigoOrigem: string,
  codigoDestino: string
): AnaliseConversaoSemCodigo {
  const origTrim = String(codigoOrigem || '').trim();
  const destTrim = String(codigoDestino || '').trim();
  const destLower = destTrim.toLowerCase();

  const lotesOrigem = estoqueLoja.filter((it) => String(it?.codigo || '').trim() === origTrim);
  const totalUnidades = lotesOrigem.reduce((acc, it) => acc + (Number(it.quantidade) || 0), 0);

  let colisaoCodigo: ItemEstoque | null = null;
  if (destTrim && destTrim !== origTrim) {
    colisaoCodigo =
      estoqueLoja.find((it) => {
        const c = String(it?.codigo || '').trim();
        const cb = String(it?.codigo_barras || '').trim();
        return c !== origTrim && (c.toLowerCase() === destLower || (cb && cb.toLowerCase() === destLower));
      }) || null;
  }

  const nomeRefNorm = normalizarTextoBusca(lotesOrigem[0]?.nome || '');
  const internosPorCodigo = new Map<string, ItemEstoque>();

  for (const it of estoqueLoja) {
    const c = String(it?.codigo || '').trim();
    if (!c || c === origTrim) continue;
    if (!isItemSemCodigoBarras(it)) continue;
    if (!internosPorCodigo.has(c) && nomeRefNorm && normalizarTextoBusca(it.nome) === nomeRefNorm) {
      internosPorCodigo.set(c, it);
    }
  }

  const codigosInternosExistentes = Array.from(
    new Set(
      estoqueLoja
        .filter((it) => isItemSemCodigoBarras(it) && String(it?.codigo || '').trim())
        .map((it) => String(it.codigo).trim())
    )
  );

  return {
    lotesOrigem,
    totalUnidades,
    colisaoCodigo,
    duplicatasNomeInterno: Array.from(internosPorCodigo.values()),
    codigosInternosExistentes,
  };
}

/**
 * Converte todos os lotes de um produto da loja para Sem Código de Barras (`interno`),
 * garantindo deduplicação estrita por `(codigo, validade, lote)` e remoção de `codigo_barras`.
 */
export function montarEstoqueConvertidoSemCodigoBarras(
  estoqueLoja: ItemEstoque[],
  params: ParamsMontagemConversaoSemCodigo
): ResultadoMontagemConversaoSemCodigo {
  const origTrim = String(params.codigoOrigem || '').trim();
  const destTrim = String(params.codigoDestino || '').trim();

  if (!origTrim) {
    throw new Error('Código de origem inválido para conversão.');
  }
  if (!destTrim) {
    throw new Error('Informe um código interno de destino válido.');
  }

  const analise = analisarConversaoParaSemCodigoBarras(estoqueLoja, origTrim, destTrim);
  if (analise.lotesOrigem.length === 0) {
    throw new Error(`Produto "${origTrim}" não encontrado no estoque desta loja.`);
  }

  if (analise.colisaoCodigo && !params.mesclarNoDestino) {
    throw new Error(
      `O código "${destTrim}" já pertence a "${analise.colisaoCodigo.nome}" nesta loja. Escolha outro código único ou selecione a opção de mesclar.`
    );
  }

  const lotesOriginaisRemovidos: ItemEstoque[] = [];
  const mapaFinal = new Map<string, ItemEstoque>();
  const chavesConvertidas = new Set<string>();

  for (const item of estoqueLoja) {
    if (!item) continue;
    const codAtual = String(item.codigo || '').trim();
    if (codAtual === origTrim) {
      lotesOriginaisRemovidos.push(item);
      continue;
    }
    const chave = chaveUnicaLote(codAtual, item.validade, item.lote);
    if (!mapaFinal.has(chave)) {
      mapaFinal.set(chave, item);
    }
  }

  for (const loteOrig of lotesOriginaisRemovidos) {
    const valLimpa = String(loteOrig.validade || '2099-12-31').trim() || '2099-12-31';
    const loteLimpo = String(loteOrig.lote || '').trim();
    const chaveDest = chaveUnicaLote(destTrim, valLimpa, loteLimpo);
    const existenteNoDestino = mapaFinal.get(chaveDest);

    const ilimitado =
      params.estoqueIlimitado !== undefined
        ? Boolean(params.estoqueIlimitado)
        : Boolean(existenteNoDestino?.estoqueIlimitado || loteOrig.estoqueIlimitado);

    const baseSemBarras: ItemEstoque = {
      ...(existenteNoDestino || loteOrig),
      lojaId: params.lojaId || existenteNoDestino?.lojaId || loteOrig.lojaId,
      codigo: destTrim,
      nome: String(params.nome || existenteNoDestino?.nome || loteOrig.nome || 'Produto').trim(),
      marca:
        params.marca !== undefined
          ? params.marca
          : (existenteNoDestino?.marca || loteOrig.marca || 'Produção Própria / Balcão'),
      categoria:
        params.categoria !== undefined
          ? params.categoria
          : (existenteNoDestino?.categoria || loteOrig.categoria || '🍢 Balcão / Sem Código'),
      quantidade: ilimitado
        ? Math.max(Number(existenteNoDestino?.quantidade) || 0, Number(loteOrig.quantidade) || 0, 99999)
        : (Number(existenteNoDestino?.quantidade) || 0) + (Number(loteOrig.quantidade) || 0),
      validade: valLimpa,
      lote: loteLimpo,
      tipoCadastro: 'interno',
      exclusivoLoja: true,
      estoqueIlimitado: ilimitado,
    };

    delete baseSemBarras.codigo_barras;
    delete baseSemBarras.firestoreDocId;

    mapaFinal.set(chaveDest, baseSemBarras);
    chavesConvertidas.add(chaveDest);
  }

  const lotesConvertidosSalvos: ItemEstoque[] = [];
  chavesConvertidas.forEach((chave) => {
    const item = mapaFinal.get(chave);
    if (item) lotesConvertidosSalvos.push(item);
  });

  return {
    estoqueAtualizado: Array.from(mapaFinal.values()),
    lotesOriginaisRemovidos,
    lotesConvertidosSalvos,
  };
}

/**
 * Atualiza a lista de itens ocultos do cardápio ao trocar o código do produto,
 * mantendo a configuração da loja sem criar entradas duplicadas.
 */
export function atualizarCodigosOcultosCardapio(
  codigosOcultos: string[] | undefined,
  codigoOrigem: string,
  codigoDestino: string
): { atualizado: string[]; alterou: boolean } {
  const atual = Array.isArray(codigosOcultos) ? codigosOcultos : [];
  const origTrim = String(codigoOrigem || '').trim();
  const destTrim = String(codigoDestino || '').trim();
  if (!origTrim || !destTrim || origTrim === destTrim || atual.length === 0) {
    return { atualizado: atual, alterou: false };
  }

  let alterou = false;
  const resultado: string[] = [];
  const vistos = new Set<string>();

  for (const cod of atual) {
    const cTrim = String(cod || '').trim();
    if (!cTrim) continue;
    const finalCod = cTrim === origTrim ? destTrim : cTrim;
    if (cTrim === origTrim) alterou = true;
    if (!vistos.has(finalCod)) {
      vistos.add(finalCod);
      resultado.push(finalCod);
    }
  }

  return { atualizado: resultado, alterou };
}
