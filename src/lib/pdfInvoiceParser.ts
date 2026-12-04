import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';
import { obterDataLocalISO } from './dateUtils';

export const MAPA_UF_BRASIL: Record<string, string> = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA',
  '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP',
  '41': 'PR', '42': 'SC', '43': 'RS',
  '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
};

export interface InfoChaveNotaDecodificada {
  chave: string;
  uf: string;
  ano: string;
  mes: string;
  dataEstimada: string;
  cnpjRaw: string;
  cnpjFormatado: string;
  modelo: string;
  serie: string;
  numeroNF: string;
  tipoDocumento: 'nfe' | 'nfse';
}

export interface PdfTextItemSpatial {
  str: string;
  x: number;
  y: number;
}

export interface PdfPageSpatial {
  itens: PdfTextItemSpatial[];
}

export function decodificarChaveNotaFiscal(chaveLimpa: string): InfoChaveNotaDecodificada | null {
  const chave = chaveLimpa.replace(/\D/g, '');

  // 1. NFS-e Nacional de Serviços (50 dígitos)
  if (chave.length === 50) {
    const cUF = chave.substring(0, 2);
    const uf = MAPA_UF_BRASIL[cUF] || 'GO';
    const cnpjRaw = chave.substring(9, 23);
    const cnpjFormatado = cnpjRaw.length === 14
      ? `${cnpjRaw.slice(0, 2)}.${cnpjRaw.slice(2, 5)}.${cnpjRaw.slice(5, 8)}/${cnpjRaw.slice(8, 12)}-${cnpjRaw.slice(12, 14)}`
      : cnpjRaw;
    const nNF = parseInt(chave.substring(23, 36), 10).toString();
    const aamm = chave.substring(36, 40);
    const ano = `20${aamm.substring(0, 2)}`;
    const mes = aamm.substring(2, 4);

    return {
      chave,
      uf,
      ano,
      mes,
      dataEstimada: `${ano}-${mes}-01`,
      cnpjRaw,
      cnpjFormatado,
      modelo: 'NFS-e Nacional (50 dígitos)',
      serie: '1',
      numeroNF: nNF,
      tipoDocumento: 'nfse',
    };
  }

  // 2. NF-e / NFC-e de Mercadorias / Produtos (44 dígitos)
  if (chave.length === 44) {
    const cUF = chave.substring(0, 2);
    const uf = MAPA_UF_BRASIL[cUF] || 'BR';
    const aamm = chave.substring(2, 6);
    const ano = `20${aamm.substring(0, 2)}`;
    const mes = aamm.substring(2, 4);
    const cnpjRaw = chave.substring(6, 20);
    const cnpjFormatado = `${cnpjRaw.slice(0, 2)}.${cnpjRaw.slice(2, 5)}.${cnpjRaw.slice(5, 8)}/${cnpjRaw.slice(8, 12)}-${cnpjRaw.slice(12, 14)}`;
    const modelo = chave.substring(20, 22);
    const serie = parseInt(chave.substring(22, 25), 10).toString();
    const nNF = parseInt(chave.substring(25, 34), 10).toString();

    return {
      chave,
      uf,
      ano,
      mes,
      dataEstimada: `${ano}-${mes}-01`,
      cnpjRaw,
      cnpjFormatado,
      modelo: modelo === '55' ? 'NF-e (Modelo 55)' : modelo === '65' ? 'NFC-e (Modelo 65)' : `Modelo ${modelo}`,
      serie,
      numeroNF: nNF,
      tipoDocumento: 'nfe',
    };
  }

  return null;
}

export interface ItemNotaExtraido {
  cProd: string;
  cEAN: string;
  xProd: string;
  ncm: string;
  uCom: string;
  qCom: number;
  vUnCom: number;
  vProd: number;
}

export interface NotaFiscalExtraida {
  chaveAcesso: string;
  numeroNF: string;
  serie: string;
  dataEmissao: string;
  fornecedorNome: string;
  fornecedorCNPJ: string;
  fornecedorUF: string;
  valorTotalNF: number;
  tipoDocumento: 'nfe' | 'nfse';
  itens: ItemNotaExtraido[];
}

type ColunaDanfeTipo = 'cod' | 'ean' | 'desc' | 'ncm' | 'cst' | 'cfop' | 'un' | 'qtd' | 'vUnit' | 'vTotal';

interface ColunaDanfeDefinida {
  tipo: ColunaDanfeTipo;
  xHeader: number;
  minX: number;
  maxX: number;
}

const REGEX_NUMERO_BR = /^\d+(?:\.\d{3})*,\d{2,4}$/;
const REGEX_FIM_TABELA_DANFE =
  /^(?:DADOS\s+ADICIONAIS|INFORMA[ÇC][ÕO]ES\s+COMPLEMENTARES|C[ÁA]LCULO\s+DO\s+ISSQN|RESERVADO\s+AO\s+FISCO|DANFE\s+[—–-]\s+NF-?e)/i;

function classificarCabecalhoColunaDanfe(texto: string): ColunaDanfeTipo | null {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (!limpo) return null;
  if (/ean|gtin|barras/i.test(limpo)) return 'ean';
  if (/^c[óo]d(\.|igo)?(?:\s+prod)?$/i.test(limpo)) return 'cod';
  if (/descri[çc][ãa]o|produto/i.test(limpo) && !/dados\s+dos\s+produtos/i.test(limpo)) return 'desc';
  if (/ncm/i.test(limpo)) return 'ncm';
  if (/cst|csosn/i.test(limpo)) return 'cst';
  if (/cfop/i.test(limpo)) return 'cfop';
  if (/^un(\.|id\.?)?$/i.test(limpo)) return 'un';
  if (/^(qtde|qtd|quant)\.?$/i.test(limpo)) return 'qtd';
  if (/v\.?\s*unit|vl\.?\s*unit|^unit\.?$/i.test(limpo)) return 'vUnit';
  if (/v\.?\s*total|vl\.?\s*total|valor\s+total/i.test(limpo)) return 'vTotal';
  return null;
}

function extrairLinhasTabelaDanfePagina(itensRaw: PdfTextItemSpatial[]): string[] {
  const linhasAgrupadas = new Map<number, PdfTextItemSpatial[]>();
  for (const it of itensRaw) {
    if (!it.str || !it.str.trim()) continue;
    const yBucket = Math.round(it.y / 3) * 3;
    if (!linhasAgrupadas.has(yBucket)) linhasAgrupadas.set(yBucket, []);
    linhasAgrupadas.get(yBucket)!.push(it);
  }

  const ysOrdenados = Array.from(linhasAgrupadas.keys()).sort((a, b) => b - a);
  let headerCenterY: number | null = null;

  for (const y of ysOrdenados) {
    const rowItems = linhasAgrupadas.get(y)!;
    const tiposEncontrados = new Set<ColunaDanfeTipo>();
    for (const item of rowItems) {
      const tipo = classificarCabecalhoColunaDanfe(item.str);
      if (tipo) tiposEncontrados.add(tipo);
    }
    if (
      tiposEncontrados.size >= 3 &&
      (tiposEncontrados.has('ncm') || tiposEncontrados.has('cfop') || tiposEncontrados.has('desc'))
    ) {
      headerCenterY = y;
      break;
    }
  }

  if (headerCenterY === null) return [];

  const itensCabecalho = itensRaw.filter(
    (it) => it.str && it.str.trim() && Math.abs(it.y - headerCenterY!) <= 10
  );
  const mapaColunas = new Map<ColunaDanfeTipo, number>();

  for (const it of itensCabecalho) {
    const tipo = classificarCabecalhoColunaDanfe(it.str);
    if (!tipo) continue;
    if (!mapaColunas.has(tipo) || (tipo === 'vUnit' && /unit/i.test(it.str))) {
      mapaColunas.set(tipo, it.x);
    }
  }

  if (mapaColunas.size < 4 || !mapaColunas.has('qtd') || !mapaColunas.has('vTotal')) {
    return [];
  }

  const colunasOrdenadasRaw = Array.from(mapaColunas.entries())
    .map(([tipo, xHeader]) => ({ tipo, xHeader }))
    .sort((a, b) => a.xHeader - b.xHeader);

  const colunas: ColunaDanfeDefinida[] = colunasOrdenadasRaw.map((col, idx) => {
    const prev = idx > 0 ? colunasOrdenadasRaw[idx - 1] : null;
    const next = idx < colunasOrdenadasRaw.length - 1 ? colunasOrdenadasRaw[idx + 1] : null;
    const minX = prev ? (prev.xHeader + col.xHeader) / 2 : -Infinity;
    const maxX = next ? (col.xHeader + next.xHeader) / 2 : Infinity;
    return { tipo: col.tipo, xHeader: col.xHeader, minX, maxX };
  });

  const minHeaderY = Math.min(...itensCabecalho.map((it) => it.y));
  let tabelaFimY = -Infinity;
  for (const y of ysOrdenados) {
    if (y >= minHeaderY - 4) continue;
    const textoLinha = (linhasAgrupadas.get(y) || [])
      .slice()
      .sort((a, b) => a.x - b.x)
      .map((it) => it.str.trim())
      .join(' ');
    if (REGEX_FIM_TABELA_DANFE.test(textoLinha)) {
      tabelaFimY = Math.max(tabelaFimY, y + 4);
      break;
    }
  }

  const itensTabela = itensRaw.filter(
    (it) => it.str && it.str.trim() && it.y < minHeaderY - 4 && it.y > tabelaFimY
  );
  if (itensTabela.length === 0) return [];

  // Identifica linhas âncora de cada produto (linhas que possuem >= 2 valores decimais nas colunas numéricas)
  const colQtd = colunas.find((c) => c.tipo === 'qtd');
  const minXNumerico = colQtd ? colQtd.minX : 350;
  const bucketsTabela = new Map<number, PdfTextItemSpatial[]>();
  for (const it of itensTabela) {
    const yb = Math.round(it.y / 3) * 3;
    if (!bucketsTabela.has(yb)) bucketsTabela.set(yb, []);
    bucketsTabela.get(yb)!.push(it);
  }

  const anchorsY: number[] = [];
  for (const yb of Array.from(bucketsTabela.keys()).sort((a, b) => b - a)) {
    const row = bucketsTabela.get(yb)!;
    const numCount = row.filter(
      (it) => it.x >= minXNumerico && REGEX_NUMERO_BR.test(it.str.trim())
    ).length;
    if (numCount >= 2) {
      anchorsY.push(yb);
    }
  }

  if (anchorsY.length === 0) return [];

  const grupos: PdfTextItemSpatial[][] = anchorsY.map(() => []);
  for (const it of itensTabela) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < anchorsY.length; i += 1) {
      const dist = Math.abs(it.y - anchorsY[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1 && bestDist <= 18) {
      grupos[bestIdx].push(it);
    }
  }

  const linhasFormatadas: string[] = [];
  for (const grupo of grupos) {
    if (grupo.length === 0) continue;
    const porColuna = new Map<ColunaDanfeTipo, PdfTextItemSpatial[]>();
    for (const it of grupo) {
      let alvo = colunas[0];
      for (const col of colunas) {
        if (it.x >= col.minX && it.x < col.maxX) {
          alvo = col;
          break;
        }
      }
      if (!porColuna.has(alvo.tipo)) porColuna.set(alvo.tipo, []);
      porColuna.get(alvo.tipo)!.push(it);
    }

    const juntarColuna = (tipo: ColunaDanfeTipo, semEspacoSeDigitos = false): string => {
      const arr = porColuna.get(tipo);
      if (!arr || arr.length === 0) return '';
      const ordenados = arr
        .slice()
        .sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x))
        .map((x) => x.str.trim())
        .filter(Boolean);
      if (semEspacoSeDigitos && ordenados.every((s) => /^\d+$/.test(s))) {
        return ordenados.join('');
      }
      return ordenados.join(' ').replace(/\s+/g, ' ').trim();
    };

    const cod = juntarColuna('cod').replace(/\|/g, '');
    const ean = juntarColuna('ean', true).replace(/\D/g, '');
    const desc = juntarColuna('desc').replace(/\|/g, '');
    const ncm = juntarColuna('ncm', true).replace(/\D/g, '');
    const un = juntarColuna('un').replace(/\|/g, '') || 'UN';
    const qtd = juntarColuna('qtd');
    const vUnit = juntarColuna('vUnit');
    const vTotal = juntarColuna('vTotal');

    if (desc && (qtd || vTotal || vUnit)) {
      linhasFormatadas.push(`@@ITEM_DANFE@@|${cod}|${ean}|${desc}|${ncm}|${un}|${qtd}|${vUnit}|${vTotal}`);
    }
  }

  return linhasFormatadas;
}

/**
 * Reconstrói linhas legíveis a partir das coordenadas (x, y) extraídas pelo PDF.js
 * e normaliza linhas de tabela DANFE mesmo quando EAN, NCM ou descrição quebram em várias linhas.
 */
export function reconstruirTextoDanfeDeItensPDF(paginas: PdfPageSpatial[]): string {
  const blocosPaginas: string[] = [];

  for (const pag of paginas) {
    const itens = Array.isArray(pag?.itens) ? pag.itens : [];
    const linhas = new Map<number, PdfTextItemSpatial[]>();

    for (const it of itens) {
      if (!it.str || !it.str.trim()) continue;
      const yBucket = Math.round(it.y / 3) * 3;
      if (!linhas.has(yBucket)) linhas.set(yBucket, []);
      linhas.get(yBucket)!.push(it);
    }

    const ys = Array.from(linhas.keys()).sort((a, b) => b - a);
    const linhasTexto = ys.map((y) =>
      linhas
        .get(y)!
        .slice()
        .sort((a, b) => a.x - b.x)
        .map((it) => it.str.trim())
        .join(' ')
    );

    const itensDanfe = extrairLinhasTabelaDanfePagina(itens);
    if (itensDanfe.length > 0) {
      linhasTexto.push(...itensDanfe);
    }

    blocosPaginas.push(linhasTexto.join('\n'));
  }

  return blocosPaginas.join('\n');
}

function extrairFornecedorDanfeNFe(texto: string): string {
  // 1. Canhoto padrão da DANFE ("RECEBEMOS DE <EMITENTE> OS PRODUTOS...")
  const canhotoMatch = texto.match(/RECEBEMOS\s+DE\s+([^\n\r]+?)\s+OS\s+PRODUTOS/i);
  if (canhotoMatch && canhotoMatch[1].trim().length > 2) {
    return canhotoMatch[1].trim();
  }

  // 2. Bloco antes de DESTINATÁRIO / REMETENTE (evita pegar o nome da própria loja compradora)
  const antesDest = texto.split(/DESTINAT[ÁA]RIO\s*\/\s*REMETENTE/i)[0] || texto;
  const blocoEmitenteMatch = antesDest.match(
    /(?:IDENTIFICA[ÇC][ÃA]O\s+DO\s+EMITENTE|CONTROLE\s+DO\s+FISCO)([\s\S]{1,320}?)(?=CHAVE\s+DE\s+ACESSO|PROTOCOLO|INSCRI[ÇC][ÃA]O\s+ESTADUAL|NATUREZA\s+DA\s+OPERA)/i
  );
  if (blocoEmitenteMatch) {
    const linhasCandidatas = blocoEmitenteMatch[1]
      .split(/\n+/)
      .map((l) => l.replace(/\bDANFE\b|Documento Auxiliar da|Nota Fiscal Eletr[ôo]nica|CONTROLE DO FISCO/gi, '').trim())
      .filter(
        (l) =>
          l.length > 2 &&
          !/^(?:AVENIDA|RUA|ROD\.?|CEP|FONE|TEL|0\s*-\s*ENTRADA|1\s*-\s*SA[ÍI]DA|S[ÉE]RIE|N[°º]\s*\d|FOLHA)/i.test(l)
      );
    if (linhasCandidatas.length > 0) {
      return linhasCandidatas.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
    }
  }

  return '';
}

function parseNumeroBr(s: string): number {
  const limpo = String(s || '').trim();
  if (!limpo) return 0;
  if (limpo.includes(',')) {
    return parseFloat(limpo.replace(/\./g, '').replace(',', '.')) || 0;
  }
  return parseFloat(limpo) || 0;
}

export function parseTextoNotaFiscal(textoCompleto: string): NotaFiscalExtraida {
  const texto = textoCompleto.replace(/\r\n/g, '\n');

  // 1. Chave de acesso (50 dígitos para NFS-e ou 44 dígitos para NF-e, com ou sem espaços / quebra de linha)
  const chave50Match = texto.match(/(\d{50})/);
  const chave44EspacadaMatch = texto.match(/((?:\d{4}[\s.-]*){11})/);
  const chave44Limpa = chave44EspacadaMatch
    ? chave44EspacadaMatch[1].replace(/\D/g, '')
    : '';
  const chave44Match = texto.match(/(?:CHAVE DE ACESSO(?: DA NFS-e)?\s*[:\s]*)?(\d{44})/i) || texto.match(/(\d{44})/);
  let chave44Quebrada = '';
  const blocoChaveMatch = texto.match(/CHAVE DE ACESSO([\s\S]{0,260})/i);
  if (blocoChaveMatch) {
    const gruposConsecutivos = blocoChaveMatch[1].match(/\d{4}(?:[\s.-]+\d{4})+/g) || [];
    const blocos4 = gruposConsecutivos.flatMap((g) => g.match(/\d{4}/g) || []);
    if (blocos4.length >= 11) {
      chave44Quebrada = blocos4.slice(0, 11).join('');
    }
  }
  const chaveAcesso = chave50Match
    ? chave50Match[1]
    : chave44Match
    ? chave44Match[1]
    : chave44Limpa.length === 44
    ? chave44Limpa
    : chave44Quebrada.length === 44
    ? chave44Quebrada
    : '';

  const infoDecodificada = chaveAcesso ? decodificarChaveNotaFiscal(chaveAcesso) : null;
  const ehNfse = chaveAcesso.length === 50 || /N[ÚU]MERO DA NFS-e|DANFSe/i.test(texto);

  // 2. Número da Nota (sem fallback '1' para não validar PDF aleatório)
  const numNFSMatch =
    texto.match(/N[ÚU]MERO DA NFS-e[^\n]*\n(\d+)/i) ||
    texto.match(/N[ÚU]MERO DA NFS-e\s*[:\s]*(\d+)/i) ||
    texto.match(/N[°º]\s*NFS-e\s*[\/:]\s*(\d+)/i);
  const numNFEMatch = texto.match(/N[º°]\s*([\d\.]{2,})/i);
  const numeroNF = numNFSMatch
    ? numNFSMatch[1]
    : infoDecodificada?.numeroNF || (numNFEMatch ? String(parseInt(numNFEMatch[1].replace(/\D/g, ''), 10) || numNFEMatch[1].replace(/\D/g, '')) : '');

  // 3. Série
  const serieMatch =
    texto.match(/S[ÉE]RIE(?: DA DPS)?\s*[:\s]*(\d+)/i) ||
    texto.match(/S[ÉE]RIE DA DPS[^\n]*\n\d+\s+(\d+)/i);
  const serie = serieMatch ? serieMatch[1] : (infoDecodificada?.serie || '1');

  // 4. Data de emissão
  const dataMatch = texto.match(/DATA E HORA DA EMISS[ÃA]O(?: DA NFS-e)?\s*[:\s]*(?:\n[^\n]*?)?(\d{2}\/\d{2}\/\d{4})/i) ||
                    texto.match(/DATA DA EMISS[ÃA]O\s*[:\s]*(?:\n[^\n]*?)?(\d{2}\/\d{2}\/\d{4})/i) ||
                    texto.match(/COMPET[ÊE]NCIA DA NFS-e\s*[:\s]*(?:\n[^\n]*?)?(\d{2}\/\d{2}\/\d{4})/i) ||
                    texto.match(/(\d{2}\/\d{2}\/\d{4})/);
  let dataEmissao = obterDataLocalISO();
  if (dataMatch) {
    const [dia, mes, ano] = dataMatch[1].split('/');
    dataEmissao = `${ano}-${mes}-${dia}`;
  } else if (infoDecodificada?.dataEstimada) {
    dataEmissao = infoDecodificada.dataEstimada;
  }

  // 5. CNPJ do fornecedor (sempre antes do Destinatário/Tomador quando presente)
  const blocoPrincipalEmitente = texto.split(/DESTINAT[ÁA]RIO|TOMADOR\s*\/\s*ADQUIRENTE/i)[0] || texto;
  const cnpjMatch = blocoPrincipalEmitente.match(/(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/) || texto.match(/(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/);
  const fornecedorCNPJ = cnpjMatch ? cnpjMatch[1] : (infoDecodificada?.cnpjFormatado || '');

  // 6. Nome / Razão social do fornecedor (emitente/prestador, nunca destinatário)
  let fornecedorNome = '';
  if (!ehNfse) {
    fornecedorNome = extrairFornecedorDanfeNFe(texto);
  }
  if (!fornecedorNome) {
    const blocoPrestador = texto.split(/TOMADOR\s*\/\s*ADQUIRENTE|DESTINAT[ÁA]RIO/i)[0] || texto;
    const nomeEmpLinhaMatch = blocoPrestador.match(
      /Nome\s*\/\s*Nome Empresarial[^\n]*\n([^\n\r]+?)(?=\s+[A-Z][a-zà-ú]+(?:\s+(?:de|da|do|dos|das)\s+[A-Z][a-zà-ú]+)?\s*\/\s*[A-Z]{2}\b|\s+\d{2}\.\d{3}\d|\n|$)/
    );
    const nomeEmpInlineMatch = blocoPrestador.match(
      /Nome\s*(?:\/\s*Nome Empresarial)?\s*[:\s]*([^\n\r]+?)(?=\s+Munic[íi]pio|\s+Sigla|\s+C[óo]digo|\s+Endere[çc]o|$)/i
    );
    const razaoSocialMatch = blocoPrestador.match(
      /(?:NOME\s*\/\s*)?RAZ[ÃA]O SOCIAL\s*[:\s]*([^\n\r]+?)(?=\s+CNPJ|\s+ENDERE[ÇC]O|$)/i
    );
    const emitenteMatch = blocoPrestador.match(/EMITENTE\s*[:\s]*([^\n\r]+?)(?=\s+CNPJ|$)/i);

    if (nomeEmpLinhaMatch && nomeEmpLinhaMatch[1].trim().length > 2) {
      fornecedorNome = nomeEmpLinhaMatch[1].trim();
    } else if (
      nomeEmpInlineMatch &&
      nomeEmpInlineMatch[1].trim().length > 2 &&
      !/^\/\s*Nome/i.test(nomeEmpInlineMatch[1].trim())
    ) {
      fornecedorNome = nomeEmpInlineMatch[1].trim();
    } else if (razaoSocialMatch && razaoSocialMatch[1].trim().length > 2) {
      fornecedorNome = razaoSocialMatch[1].trim();
    } else if (emitenteMatch && emitenteMatch[1].trim().length > 2) {
      fornecedorNome = emitenteMatch[1].trim();
    } else if (fornecedorCNPJ) {
      fornecedorNome = `Fornecedor CNPJ ${fornecedorCNPJ}`;
    } else {
      fornecedorNome = 'Fornecedor da Nota';
    }
  }

  // 7. UF
  const ufMatch =
    blocoPrincipalEmitente.match(/Munic[íi]pio\s*\/\s*Sigla UF[^\n]*\n[^\n]*?\/\s*([A-Z]{2})\b/i) ||
    texto.match(/Munic[íi]pio\s*\/\s*Sigla UF\s*[:\s]*[^\/]+\/\s*([A-Z]{2})/i) ||
    blocoPrincipalEmitente.match(/\/\s*([A-Z]{2})\s*[—-]\s*CEP/i) ||
    texto.match(/UF\s*[:\s]*([A-Z]{2})/i);
  const fornecedorUF = ufMatch ? ufMatch[1] : (infoDecodificada?.uf || 'BR');

  // 8. Valor Total da Nota (aceita valores na mesma linha, na linha seguinte ou em célula quebrada)
  let valorTotalNF = 0;
  const valorDiretoMatch =
    texto.match(/VALOR DA OPERA[ÇC][ÃA]O\s*(?:\/\s*SERVI[ÇC]O)?[^\n]*\n(?:R\$\s*)?([\d\.]+,\d{2})/i) ||
    texto.match(/VALOR DA OPERA[ÇC][ÃA]O\s*(?:\/\s*SERVI[ÇC]O)?\s*[:\s]*(?:R\$\s*)?([\d\.]+,\d{2})/i) ||
    texto.match(/VALOR L[ÍI]QUIDO DA NFS-e\s*[:\s]*(?:R\$\s*)?([\d\.]+,\d{2})/i) ||
    texto.match(/VALOR TOTAL DA NOTA\s*[:\s]*(?:R\$\s*)?([\d\.]+,\d{2})/i) ||
    texto.match(/VALOR TOTAL DOS PRODUTOS\s*[:\s]*(?:R\$\s*)?([\d\.]+,\d{2})/i);
  if (valorDiretoMatch) {
    valorTotalNF = parseNumeroBr(valorDiretoMatch[1]);
  } else {
    const blocoTotalNota = texto.match(
      /VALOR TOTAL DA[\s\S]{0,60}?NOTA([\s\S]{0,120}?)(?=TRANSPORTADOR|DADOS DOS PRODUTOS|$)/i
    );
    if (blocoTotalNota) {
      const nums = blocoTotalNota[1].match(/\d+(?:\.\d{3})*,\d{2}/g) || [];
      const ultimoPositivo = nums.map(parseNumeroBr).filter((n) => n > 0).pop();
      if (ultimoPositivo) valorTotalNF = ultimoPositivo;
    }
    if (valorTotalNF <= 0) {
      const dupMatch = texto.match(/VALOR DA DUPLICATA[^\n]*\n[^\n]*?(?:R\$\s*)([\d\.]+,\d{2})/i);
      if (dupMatch) valorTotalNF = parseNumeroBr(dupMatch[1]);
    }
  }

  // 9. Extração de Itens / Produtos / Serviços
  const itens: ItemNotaExtraido[] = [];

  // 9A. Itens reconstruídos com fidelidade por coordenadas da tabela DANFE
  const linhasEstruturadas = texto
    .split('\n')
    .filter((l) => l.startsWith('@@ITEM_DANFE@@|'));

  if (linhasEstruturadas.length > 0) {
    for (const linha of linhasEstruturadas) {
      const [, cProdRaw, cEanRaw, xProdRaw, ncmRaw, uComRaw, qtdRaw, vUnitRaw, vTotalRaw] =
        linha.split('|');
      const qCom = parseNumeroBr(qtdRaw) || 1;
      const vUnCom = parseNumeroBr(vUnitRaw);
      const vProd = parseNumeroBr(vTotalRaw) || Number((qCom * vUnCom).toFixed(2));
      const cProd = (cProdRaw || '').trim();
      const cEAN = /^\d{8,14}$/.test((cEanRaw || '').trim())
        ? cEanRaw.trim()
        : /^\d{8,14}$/.test(cProd)
        ? cProd
        : '';
      const xProd = (xProdRaw || '').trim();
      if (xProd && (vProd > 0 || vUnCom > 0)) {
        itens.push({
          cProd: cProd || cEAN || `ITEM_${itens.length + 1}`,
          cEAN,
          xProd,
          ncm: (ncmRaw || '').trim(),
          uCom: (uComRaw || 'UN').trim(),
          qCom,
          vUnCom: vUnCom > 0 ? vUnCom : qCom > 0 ? Number((vProd / qCom).toFixed(4)) : 0,
          vProd,
        });
      }
    }
  }

  // 9B. Se ainda não extraiu itens e for NFS-e: busca o serviço descrito
  if (itens.length === 0) {
    const servMatch = texto.match(
      /Descri[çc][ãa]o do Servi[çc]o[\s:\n]+([^\n\r]+?)(?=\s+TRIBUTA[ÇC][ÃA]O|\s+VALOR|\s+Total|\n|$)/i
    );
    if (servMatch && servMatch[1].trim()) {
      const descServ = servMatch[1].trim();
      itens.push({
        cProd: 'SERV_001',
        cEAN: '',
        xProd: descServ,
        ncm: '',
        uCom: 'UN',
        qCom: 1,
        vUnCom: valorTotalNF > 0 ? valorTotalNF : 0,
        vProd: valorTotalNF > 0 ? valorTotalNF : 0,
      });
    } else {
      // 9C. Fallback textual para linhas tabulares planas de DANFE NF-e
      const textoSemMarcadores = texto.replace(/^@@ITEM_DANFE@@\|.*$/gm, '');
      const regexLinhaDanfe =
        /([A-Za-z0-9\-_.]{1,20})\s+(?:(\d{8,14})\s+)?([A-Za-z0-9À-ú\s\-\/\.\(\),]{4,80}?)\s+(\d{8})\s+(?:\d{3,4}\s+)?(?:\d{4}\s+)?([A-Z]{2,4})\s+([\d\.]+,\d{2,4})\s+([\d\.]+,\d{2,4})\s+([\d\.]+,\d{2})/g;
      let m: RegExpExecArray | null;
      while ((m = regexLinhaDanfe.exec(textoSemMarcadores)) !== null) {
        const qCom = parseNumeroBr(m[6]) || 1;
        const vUnCom = parseNumeroBr(m[7]);
        const vProd = parseNumeroBr(m[8]) || Number((qCom * vUnCom).toFixed(2));
        const cProd = m[1].trim();
        const eanCol = (m[2] || '').trim();
        const xProd = m[3].trim();
        if (xProd && vProd > 0) {
          itens.push({
            cProd,
            cEAN: /^\d{8,14}$/.test(eanCol) ? eanCol : /^\d{8,14}$/.test(cProd) ? cProd : '',
            xProd,
            ncm: m[4],
            uCom: m[5],
            qCom,
            vUnCom,
            vProd,
          });
        }
      }
    }
  }

  if (valorTotalNF <= 0 && itens.length > 0) {
    valorTotalNF = Number(itens.reduce((acc, it) => acc + (Number(it.vProd) || 0), 0).toFixed(2));
  }

  return {
    chaveAcesso,
    numeroNF,
    serie,
    dataEmissao,
    fornecedorNome,
    fornecedorCNPJ,
    fornecedorUF,
    valorTotalNF,
    tipoDocumento: ehNfse ? 'nfse' : 'nfe',
    itens,
  };
}

if (typeof window !== 'undefined') {
  try {
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
    }
  } catch (e) {}
}

export async function extrairTextoDePDFArrayBuffer(arrayBuffer: ArrayBuffer): Promise<string> {
  const data = new Uint8Array(arrayBuffer);

  // Garante que o workerSrc do PDF.js esteja configurado
  if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
    }
  }

  let doc;
  try {
    const loadingTask = pdfjsLib.getDocument({
      data,
      cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
      cMapPacked: true,
    });
    doc = await loadingTask.promise;
  } catch (err: any) {
    // Fallback: caso haja restrição de carregamento de worker local pelo navegador
    if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    const loadingTaskFallback = pdfjsLib.getDocument({ data });
    doc = await loadingTaskFallback.promise;
  }

  const paginas: PdfPageSpatial[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const itens: PdfTextItemSpatial[] = (content.items || [])
      .filter((it: any) => it && typeof it.str === 'string' && it.str.trim() !== '')
      .map((it: any) => ({
        str: String(it.str),
        x: Number(it.transform?.[4] || 0),
        y: Number(it.transform?.[5] || 0),
      }));
    paginas.push({ itens });
  }

  return reconstruirTextoDanfeDeItensPDF(paginas);
}
