import { BarcodeFormat, EncodeHintType, QRCodeWriter } from '@zxing/library';

function formatarCampoEmv(id: string, valor: string): string {
  const tam = String(valor.length).padStart(2, '0');
  return `${id}${tam}${valor}`;
}

function normalizarTextoPix(texto: string, maxLen: number): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

/**
 * Calcula CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF) exigido pelo padrão BR Code / PIX do Banco Central.
 */
export function calcularCrc16Pix(payloadSemCrc: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadSemCrc.length; i++) {
    crc ^= payloadSemCrc.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface DadosPixPayload {
  chavePix: string;
  nomeRecebedor?: string;
  cidadeRecebedor?: string;
  valor?: number;
  txid?: string;
}

/**
 * Gera string BR Code (PIX Copia e Cola) válida para qualquer banco brasileiro.
 */
export function gerarPayloadPix({
  chavePix,
  nomeRecebedor = 'LOJA',
  cidadeRecebedor = 'SAO PAULO',
  valor = 0,
  txid = '***',
}: DadosPixPayload): string {
  const chaveLimpa = String(chavePix || '').trim();
  if (!chaveLimpa) return '';

  const nome = normalizarTextoPix(nomeRecebedor, 25) || 'LOJA';
  const cidade = normalizarTextoPix(cidadeRecebedor, 15) || 'SAO PAULO';
  const tx = String(txid || '***')
    .replace(/[^a-zA-Z0-9*]/g, '')
    .slice(0, 25) || '***';

  const merchantAccountInfo =
    formatarCampoEmv('00', 'BR.GOV.BCB.PIX') + formatarCampoEmv('01', chaveLimpa);

  const valorNum = Number(valor || 0);
  const campoValor = valorNum > 0 ? formatarCampoEmv('54', valorNum.toFixed(2)) : '';

  const additionalData = formatarCampoEmv('05', tx);

  const semCrc =
    formatarCampoEmv('00', '01') +
    formatarCampoEmv('26', merchantAccountInfo) +
    formatarCampoEmv('52', '0000') +
    formatarCampoEmv('53', '986') +
    campoValor +
    formatarCampoEmv('58', 'BR') +
    formatarCampoEmv('59', nome) +
    formatarCampoEmv('60', cidade) +
    formatarCampoEmv('62', additionalData) +
    '6304';

  const crc = calcularCrc16Pix(semCrc);
  return `${semCrc}${crc}`;
}

/**
 * Gera Data URL SVG de QR Code 100% offline via @zxing/library.
 */
export function gerarQrCodeSvgDataUrl(texto: string, tamanho = 180): string {
  const conteudo = String(texto || '').trim();
  if (!conteudo) return '';

  const writer = new QRCodeWriter();
  const hints = new Map<EncodeHintType, unknown>();
  hints.set(EncodeHintType.MARGIN, 1);

  const matrix = writer.encode(conteudo, BarcodeFormat.QR_CODE, 0, 0, hints);
  const w = matrix.getWidth();
  const h = matrix.getHeight();

  const rects: string[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (matrix.get(x, y)) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="#0f172a"/>`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${tamanho}" height="${tamanho}" shape-rendering="crispEdges"><rect width="${w}" height="${h}" fill="#ffffff"/>${rects.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
