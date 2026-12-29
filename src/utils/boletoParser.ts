import type { CategoriaDespesaLoja, TipoDespesaLoja } from '../types';

export const MAPA_BANCOS_BRASIL: Record<string, string> = {
  '001': 'Banco do Brasil',
  '004': 'Banco do Nordeste',
  '033': 'Santander',
  '041': 'Banrisul',
  '070': 'BRB',
  '077': 'Banco Inter',
  '104': 'Caixa Econômica Federal',
  '197': 'Stone Pagamentos',
  '208': 'BTG Pactual',
  '212': 'Banco Original',
  '237': 'Bradesco',
  '260': 'Nubank',
  '290': 'PagBank / PagSeguro',
  '318': 'Banco BMG',
  '323': 'Mercado Pago',
  '336': 'C6 Bank',
  '341': 'Itaú Unibanco',
  '380': 'PicPay Bank',
  '403': 'Cora',
  '422': 'Banco Safra',
  '623': 'Banco Pan',
  '637': 'Banco Sofisa',
  '655': 'Neon / Votorantim',
  '707': 'Banco Daycoval',
  '745': 'Citibank',
  '748': 'Sicredi',
  '756': 'Sicoob',
};

const MAPA_UF_NOTA: Record<string, string> = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA',
  '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP',
  '41': 'PR', '42': 'SC', '43': 'RS',
  '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
};

const MAPA_SEGMENTOS_ARRECADACAO: Record<
  string,
  { nome: string; categoria: CategoriaDespesaLoja }
> = {
  '1': { nome: 'Prefeitura / Tributos Municipais', categoria: 'impostos_taxas' },
  '2': { nome: 'Saneamento / Água', categoria: 'energia_agua_internet' },
  '3': { nome: 'Energia Elétrica e Gás', categoria: 'energia_agua_internet' },
  '4': { nome: 'Telecomunicações / Internet', categoria: 'energia_agua_internet' },
  '5': { nome: 'Órgãos Governamentais / Tributos', categoria: 'impostos_taxas' },
  '6': { nome: 'Demais Empresas / Carnês', categoria: 'outros' },
  '7': { nome: 'Multas de Trânsito', categoria: 'impostos_taxas' },
  '9': { nome: 'Uso Exclusivo Bancário', categoria: 'outros' },
};

export interface ResultadoBoletoBancario {
  especie: 'boleto_bancario';
  codigoBarras: string;
  linhaDigitavelFormatada: string;
  codigoBanco: string;
  nomeBanco: string;
  fatorVencimento: number;
  dataVencimento: string | null;
  valor: number;
  tipoSugerido: TipoDespesaLoja;
  descricaoSugerida: string;
}

export interface ResultadoArrecadacao {
  especie: 'arrecadacao';
  codigoBarras: string;
  linhaDigitavelFormatada: string;
  segmentoCodigo: string;
  segmentoNome: string;
  valor: number;
  tipoSugerido: TipoDespesaLoja;
  categoriaSugerida: CategoriaDespesaLoja;
  descricaoSugerida: string;
}

export interface ResultadoChaveNota {
  especie: 'nfe' | 'nfse';
  chaveAcesso: string;
  uf: string;
  ano: string;
  mes: string;
  dataEstimada: string;
  cnpjRaw: string;
  cnpjFormatado: string;
  modelo: string;
  serie: string;
  numeroNF: string;
  tipoSugerido: TipoDespesaLoja;
  categoriaSugerida: CategoriaDespesaLoja;
  descricaoSugerida: string;
}

export type ResultadoCodigoFinanceiro =
  | ResultadoBoletoBancario
  | ResultadoArrecadacao
  | ResultadoChaveNota;

export interface DadosFinanceirosXmlNfe {
  fornecedorNome: string;
  fornecedorCnpj: string;
  numeroNF: string;
  valorTotalNF: number;
  dataEmissaoIso?: string;
  duplicatas: {
    numero: string;
    dataVencimento: string;
    valor: number;
  }[];
}

export function validarCnpjNumerico(cnpj: string): boolean {
  const d = String(cnpj || '').replace(/\D/g, '');
  if (d.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(d)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let soma1 = 0;
  for (let i = 0; i < 12; i += 1) {
    soma1 += Number(d[i]) * pesos1[i];
  }
  const resto1 = soma1 % 11;
  const dv1 = resto1 < 2 ? 0 : 11 - resto1;
  if (dv1 !== Number(d[12])) return false;

  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let soma2 = 0;
  for (let i = 0; i < 13; i += 1) {
    soma2 += Number(d[i]) * pesos2[i];
  }
  const resto2 = soma2 % 11;
  const dv2 = resto2 < 2 ? 0 : 11 - resto2;
  return dv2 === Number(d[13]);
}

export function calcularModulo10Febraban(bloco: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = bloco.length - 1; i >= 0; i -= 1) {
    const digito = Number(bloco[i]);
    if (!Number.isFinite(digito)) continue;
    let prod = digito * peso;
    if (prod > 9) {
      prod = Math.floor(prod / 10) + (prod % 10);
    }
    soma += prod;
    peso = peso === 2 ? 1 : 2;
  }
  const resto = soma % 10;
  return resto === 0 ? 0 : 10 - resto;
}

export function calcularModulo11BoletoBancario(base43: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = base43.length - 1; i >= 0; i -= 1) {
    const digito = Number(base43[i]);
    if (!Number.isFinite(digito)) continue;
    soma += digito * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  const res = 11 - resto;
  if (res === 0 || res === 1 || res === 10 || res === 11) {
    return 1;
  }
  return res;
}

export function calcularModulo11ChaveNfe(base43: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = base43.length - 1; i >= 0; i -= 1) {
    const digito = Number(base43[i]);
    if (!Number.isFinite(digito)) continue;
    soma += digito * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  if (resto === 0 || resto === 1) return 0;
  return 11 - resto;
}

export function calcularModulo11Arrecadacao(bloco: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = bloco.length - 1; i >= 0; i -= 1) {
    const digito = Number(bloco[i]);
    if (!Number.isFinite(digito)) continue;
    soma += digito * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  if (resto === 0 || resto === 1) return 0;
  if (resto === 10) return 1;
  return 11 - resto;
}

export function calcularDataFatorVencimento(
  fator: number,
  referencia: Date = new Date()
): string | null {
  if (!Number.isFinite(fator) || fator <= 0 || fator > 9999) return null;

  const fatorInt = Math.trunc(fator);
  const DIA_MS = 86_400_000;
  const msCiclo1 = Date.UTC(1997, 9, 7) + fatorInt * DIA_MS;

  if (fatorInt < 1000) {
    return new Date(msCiclo1).toISOString().slice(0, 10);
  }

  // Ciclo 2 oficial FEBRABAN (reset do fator para 1000 em 22/02/2025)
  const msCiclo2 = Date.UTC(2025, 1, 22) + (fatorInt - 1000) * DIA_MS;
  const refUtc = Date.UTC(
    referencia.getFullYear(),
    referencia.getMonth(),
    referencia.getDate()
  );

  const dist1 = Math.abs(msCiclo1 - refUtc);
  const dist2 = Math.abs(msCiclo2 - refUtc);
  const escolhido = dist2 <= dist1 ? msCiclo2 : msCiclo1;

  return new Date(escolhido).toISOString().slice(0, 10);
}

export function codigoBarrasBoletoParaLinhaDigitavel(bar44: string): string {
  const d = String(bar44 || '').replace(/\D/g, '');
  if (d.length !== 44) return d;

  const c1Base = d.slice(0, 4) + d.slice(19, 24);
  const c1 = c1Base + String(calcularModulo10Febraban(c1Base));

  const c2Base = d.slice(24, 34);
  const c2 = c2Base + String(calcularModulo10Febraban(c2Base));

  const c3Base = d.slice(34, 44);
  const c3 = c3Base + String(calcularModulo10Febraban(c3Base));

  const c4 = d[4];
  const c5 = d.slice(5, 19);

  return `${c1.slice(0, 5)}.${c1.slice(5)} ${c2.slice(0, 5)}.${c2.slice(5)} ${c3.slice(0, 5)}.${c3.slice(5)} ${c4} ${c5}`;
}

export function linhaDigitavelBoletoParaCodigoBarras(linha47: string): string {
  const d = String(linha47 || '').replace(/\D/g, '');
  if (d.length !== 47) return d;
  return (
    d.slice(0, 4) +
    d[32] +
    d.slice(33, 47) +
    d.slice(4, 9) +
    d.slice(10, 20) +
    d.slice(21, 31)
  );
}

export function codigoBarrasArrecadacaoParaLinhaDigitavel(bar44: string): string {
  const d = String(bar44 || '').replace(/\D/g, '');
  if (d.length !== 44) return d;

  const usarMod11 = d[2] === '8' || d[2] === '9';
  const calcDv = (blk: string) =>
    usarMod11 ? calcularModulo11Arrecadacao(blk) : calcularModulo10Febraban(blk);

  const blocos = [
    d.slice(0, 11),
    d.slice(11, 22),
    d.slice(22, 33),
    d.slice(33, 44),
  ];

  return blocos.map((b) => `${b}-${calcDv(b)}`).join(' ');
}

export function linhaDigitavelArrecadacaoParaCodigoBarras(linha48: string): string {
  const d = String(linha48 || '').replace(/\D/g, '');
  if (d.length !== 48) return d;
  return (
    d.slice(0, 11) +
    d.slice(12, 23) +
    d.slice(24, 35) +
    d.slice(36, 47)
  );
}

function formatarCnpj(cnpjRaw: string): string {
  if (cnpjRaw.length !== 14) return cnpjRaw;
  return `${cnpjRaw.slice(0, 2)}.${cnpjRaw.slice(2, 5)}.${cnpjRaw.slice(5, 8)}/${cnpjRaw.slice(8, 12)}-${cnpjRaw.slice(12, 14)}`;
}

function extrairDigitosCandidatos(entrada: string): string {
  const texto = String(entrada || '').trim();
  if (!texto) return '';

  // QR Code de NFC-e costuma conter URL com sequência contínua de 44 dígitos
  const matchQr = texto.match(/(?:^|[^0-9])(\d{44}|\d{50})(?:[^0-9]|$)/);
  if (matchQr && (texto.includes('http') || texto.includes('?') || texto.includes('|'))) {
    return matchQr[1];
  }

  return texto.replace(/\D/g, '');
}

export function decodificarCodigoFinanceiro(
  entrada: string,
  referencia: Date = new Date()
): ResultadoCodigoFinanceiro | null {
  const digitos = extrairDigitosCandidatos(entrada);
  if (!digitos) return null;

  // 1. Concessionária / Arrecadação FEBRABAN (sempre começa com '8' — 44 ou 48 dígitos)
  if (digitos[0] === '8' && (digitos.length === 44 || digitos.length === 48)) {
    const bar44 =
      digitos.length === 48
        ? linhaDigitavelArrecadacaoParaCodigoBarras(digitos)
        : digitos;

    const moeda = bar44[2];
    const usarMod11 = moeda === '8' || moeda === '9';
    const baseDvGeral = bar44.slice(0, 3) + bar44.slice(4);
    const dvEsperado = usarMod11
      ? calcularModulo11Arrecadacao(baseDvGeral)
      : calcularModulo10Febraban(baseDvGeral);

    if (dvEsperado !== Number(bar44[3])) {
      return null;
    }

    const segmentoCodigo = bar44[1];
    const infoSeg = MAPA_SEGMENTOS_ARRECADACAO[segmentoCodigo] || {
      nome: 'Conta / Concessionária',
      categoria: 'outros' as CategoriaDespesaLoja,
    };

    const valorCentavos =
      moeda === '6' || moeda === '8' ? parseInt(bar44.slice(4, 15), 10) : 0;
    const valor = Number.isFinite(valorCentavos) && valorCentavos > 0
      ? Number((valorCentavos / 100).toFixed(2))
      : 0;

    return {
      especie: 'arrecadacao',
      codigoBarras: bar44,
      linhaDigitavelFormatada: codigoBarrasArrecadacaoParaLinhaDigitavel(bar44),
      segmentoCodigo,
      segmentoNome: infoSeg.nome,
      valor,
      tipoSugerido: 'despesa',
      categoriaSugerida: infoSeg.categoria,
      descricaoSugerida: `Conta - ${infoSeg.nome}`,
    };
  }

  // 2. Chave NF-e / NFC-e / CT-e (44 dígitos)
  if (digitos.length === 44) {
    const cUF = digitos.slice(0, 2);
    const uf = MAPA_UF_NOTA[cUF];
    const aa = Number(digitos.slice(2, 4));
    const mm = Number(digitos.slice(4, 6));
    const cnpjRaw = digitos.slice(6, 20);
    const modeloCode = digitos.slice(20, 22);
    const dvNfe = Number(digitos[43]);

    if (
      uf &&
      Number.isFinite(aa) &&
      mm >= 1 &&
      mm <= 12 &&
      ['55', '65', '57'].includes(modeloCode) &&
      validarCnpjNumerico(cnpjRaw) &&
      calcularModulo11ChaveNfe(digitos.slice(0, 43)) === dvNfe
    ) {
      const ano = `20${digitos.slice(2, 4)}`;
      const mes = digitos.slice(4, 6);
      const serie = String(parseInt(digitos.slice(22, 25), 10) || 1);
      const numeroNF = String(parseInt(digitos.slice(25, 34), 10) || digitos.slice(25, 34));
      const modeloNome =
        modeloCode === '55'
          ? 'NF-e (Modelo 55)'
          : modeloCode === '65'
          ? 'NFC-e (Modelo 65)'
          : 'CT-e (Modelo 57)';

      return {
        especie: 'nfe',
        chaveAcesso: digitos,
        uf,
        ano,
        mes,
        dataEstimada: `${ano}-${mes}-01`,
        cnpjRaw,
        cnpjFormatado: formatarCnpj(cnpjRaw),
        modelo: modeloNome,
        serie,
        numeroNF,
        tipoSugerido: 'boleto',
        categoriaSugerida: 'fornecedor_mercadoria',
        descricaoSugerida: `Compra NF ${numeroNF}`,
      };
    }
  }

  // 2b. NFS-e Nacional (50 dígitos)
  if (digitos.length === 50) {
    const cUF = digitos.slice(0, 2);
    const uf = MAPA_UF_NOTA[cUF];
    const cnpjRaw = digitos.slice(9, 23);
    const mm = Number(digitos.slice(38, 40));

    if (uf && validarCnpjNumerico(cnpjRaw) && mm >= 1 && mm <= 12) {
      const ano = `20${digitos.slice(36, 38)}`;
      const mes = digitos.slice(38, 40);
      const numeroNF = String(parseInt(digitos.slice(23, 36), 10) || digitos.slice(23, 36));
      return {
        especie: 'nfse',
        chaveAcesso: digitos,
        uf,
        ano,
        mes,
        dataEstimada: `${ano}-${mes}-01`,
        cnpjRaw,
        cnpjFormatado: formatarCnpj(cnpjRaw),
        modelo: 'NFS-e Nacional',
        serie: '1',
        numeroNF,
        tipoSugerido: 'boleto',
        categoriaSugerida: 'fornecedor_mercadoria',
        descricaoSugerida: `Compra NFS-e ${numeroNF}`,
      };
    }
  }

  // 3. Boleto Bancário FEBRABAN (44 ou 47 dígitos)
  if ((digitos.length === 44 || digitos.length === 47) && digitos[3] === '9') {
    const bar44 =
      digitos.length === 47
        ? linhaDigitavelBoletoParaCodigoBarras(digitos)
        : digitos;

    const dvGeral = Number(bar44[4]);
    const dvCalc = calcularModulo11BoletoBancario(bar44.slice(0, 4) + bar44.slice(5));
    if (dvCalc !== dvGeral) {
      return null;
    }

    const codigoBanco = bar44.slice(0, 3);
    const nomeBanco = MAPA_BANCOS_BRASIL[codigoBanco] || `Banco ${codigoBanco}`;
    const fatorVencimento = parseInt(bar44.slice(5, 9), 10) || 0;
    const dataVencimento = calcularDataFatorVencimento(fatorVencimento, referencia);
    const valorCentavos = parseInt(bar44.slice(9, 19), 10) || 0;
    const valor = Number((valorCentavos / 100).toFixed(2));
    const linhaDigitavelFormatada = codigoBarrasBoletoParaLinhaDigitavel(bar44);

    return {
      especie: 'boleto_bancario',
      codigoBarras: bar44,
      linhaDigitavelFormatada,
      codigoBanco,
      nomeBanco,
      fatorVencimento,
      dataVencimento,
      valor,
      tipoSugerido: 'boleto',
      descricaoSugerida: `Boleto ${nomeBanco}`,
    };
  }

  return null;
}

function extrairBlocoXml(xml: string, tag: string): string {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tag}>`, 'i');
  const m = xml.match(regex);
  return m ? m[1] : '';
}

function decodificarEntidadesXml(texto: string): string {
  return String(texto || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function extrairTagXml(xml: string, tag: string): string {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tag}>`, 'i');
  const m = xml.match(regex);
  return m ? decodificarEntidadesXml(m[1].trim()) : '';
}

export function extrairDadosFinanceirosXmlNfe(xmlTexto: string): DadosFinanceirosXmlNfe | null {
  const xml = String(xmlTexto || '').trim();
  if (!xml || !/<(?:[\w-]+:)?infNFe\b/i.test(xml)) return null;

  const blocoIde = extrairBlocoXml(xml, 'ide');
  const blocoEmit = extrairBlocoXml(xml, 'emit');
  const blocoTotal = extrairBlocoXml(xml, 'ICMSTot') || extrairBlocoXml(xml, 'total');
  const blocoCobr = extrairBlocoXml(xml, 'cobr');

  const fornecedorNome =
    extrairTagXml(blocoEmit, 'xFant') || extrairTagXml(blocoEmit, 'xNome');
  const fornecedorCnpj = extrairTagXml(blocoEmit, 'CNPJ') || extrairTagXml(blocoEmit, 'CPF');
  const numeroNF = extrairTagXml(blocoIde, 'nNF');
  const dhEmi = extrairTagXml(blocoIde, 'dhEmi') || extrairTagXml(blocoIde, 'dEmi');
  const dataEmissaoIso = /^\d{4}-\d{2}-\d{2}/.test(dhEmi) ? dhEmi.slice(0, 10) : undefined;
  const valorTotalNF = Number(parseFloat(extrairTagXml(blocoTotal, 'vNF') || '0').toFixed(2)) || 0;

  const duplicatas: DadosFinanceirosXmlNfe['duplicatas'] = [];
  if (blocoCobr) {
    const regexDup = /<(?:[\w-]+:)?dup\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?dup>/gi;
    let match: RegExpExecArray | null;
    while ((match = regexDup.exec(blocoCobr)) !== null) {
      const inner = match[1];
      const numero = extrairTagXml(inner, 'nDup') || String(duplicatas.length + 1);
      const dVenc = extrairTagXml(inner, 'dVenc');
      const vDup = Number(parseFloat(extrairTagXml(inner, 'vDup') || '0').toFixed(2)) || 0;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dVenc) || vDup > 0) {
        duplicatas.push({ numero, dataVencimento: dVenc, valor: vDup });
      }
    }
  }

  return {
    fornecedorNome,
    fornecedorCnpj,
    numeroNF,
    valorTotalNF,
    ...(dataEmissaoIso ? { dataEmissaoIso } : {}),
    duplicatas,
  };
}

export function ehFotoBoletoSegura(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const limpa = url.trim();
  if (!limpa || limpa.length > 550_000) return false;

  if (/^data:image\/(webp|jpeg|jpg|png|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(limpa)) {
    return true;
  }

  if (/^https:\/\/[^\s"'<>]+$/i.test(limpa)) {
    return true;
  }

  return false;
}
