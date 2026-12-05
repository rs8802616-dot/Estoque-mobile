import {
  ALLOWED_IMAGE_MIMES,
  FORBIDDEN_CONTENT_TYPES,
  LIMITE_PADRAO_BYTES_UPLOAD,
  LIMITE_PADRAO_LARGURA_UPLOAD,
  LIMITE_PADRAO_ALTURA_UPLOAD,
  LIMITE_PADRAO_PIXELS_UPLOAD,
  detectarMimeImagemPorBytes,
  extrairDimensoesImagemPorBytes,
  validarImagemBinariaSegura,
} from '../../api/_imagemSeguranca.js';

export {
  ALLOWED_IMAGE_MIMES,
  FORBIDDEN_CONTENT_TYPES,
  LIMITE_PADRAO_BYTES_UPLOAD,
  LIMITE_PADRAO_LARGURA_UPLOAD,
  LIMITE_PADRAO_ALTURA_UPLOAD,
  LIMITE_PADRAO_PIXELS_UPLOAD,
  detectarMimeImagemPorBytes,
  extrairDimensoesImagemPorBytes,
  validarImagemBinariaSegura,
};

export interface OpcoesValidacaoImagem {
  minBytes?: number;
  maxBytes?: number;
  maxLargura?: number;
  maxAltura?: number;
  maxPixels?: number;
}

export interface ResultadoValidacaoImagem {
  valido: boolean;
  motivo?: string;
  erro?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  bytes?: number;
}

/**
 * Valida um arquivo (`File`/`Blob`) enviado pelo usuário antes de decodificá-lo:
 * checa tamanho no disco, bloqueia MIME proibido (SVG/HTML/script) e inspeciona
 * assinatura binária + dimensões no cabeçalho para barrar bombas de descompressão.
 */
export async function validarArquivoImagemSeguro(
  file: File | Blob | null | undefined,
  opcoes?: OpcoesValidacaoImagem
): Promise<ResultadoValidacaoImagem> {
  if (!file || typeof file.arrayBuffer !== 'function') {
    return {
      valido: false,
      motivo: 'arquivo_invalido',
      erro: 'Nenhum arquivo de imagem válido foi selecionado.',
    };
  }

  const minBytes = opcoes?.minBytes ?? 16;
  const maxBytes = opcoes?.maxBytes ?? LIMITE_PADRAO_BYTES_UPLOAD;

  if (file.size < minBytes) {
    return {
      valido: false,
      motivo: 'tamanho_invalido',
      erro: 'Arquivo vazio ou pequeno demais para ser uma imagem válida.',
    };
  }
  if (file.size > maxBytes) {
    return {
      valido: false,
      motivo: 'tamanho_excedido',
      erro: `Imagem muito grande (${(file.size / (1024 * 1024)).toFixed(1)} MB). O máximo permitido é ${(maxBytes / (1024 * 1024)).toFixed(0)} MB.`,
    };
  }

  const mimeInformado = String((file as File).type || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (
    mimeInformado &&
    (FORBIDDEN_CONTENT_TYPES.includes(mimeInformado) || !ALLOWED_IMAGE_MIMES.includes(mimeInformado))
  ) {
    return {
      valido: false,
      motivo: 'mime_invalido',
      erro: 'Tipo de arquivo não permitido. Selecione uma foto JPG, PNG, WebP, GIF ou AVIF.',
    };
  }

  const arrBuf = await file.arrayBuffer();
  const bytes = new Uint8Array(arrBuf);
  return validarImagemBinariaSegura(bytes, opcoes) as ResultadoValidacaoImagem;
}

/**
 * Valida uma `data:image/...;base64,...` URL antes de entregá-la ao `<img>`/`<canvas>`:
 * exige formato raster permitido, verifica limite de bytes e inspeciona cabeçalho binário.
 */
export function validarDataUrlImagemSegura(
  dataUrl: string,
  opcoes?: OpcoesValidacaoImagem
): ResultadoValidacaoImagem {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return {
      valido: false,
      motivo: 'data_url_invalida',
      erro: 'Imagem inválida ou vazia.',
    };
  }

  const limpa = dataUrl.trim();
  const match = limpa.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return {
      valido: false,
      motivo: 'mime_invalido',
      erro: 'Formato de Data URL não permitido. Apenas JPEG, PNG, WebP, GIF e AVIF em base64 são aceitos.',
    };
  }

  const maxBytes = opcoes?.maxBytes ?? LIMITE_PADRAO_BYTES_UPLOAD;
  const b64 = match[2].replace(/\s+/g, '');
  const bytesEstimados = (b64.length * 3) / 4;
  if (bytesEstimados > maxBytes + 64) {
    return {
      valido: false,
      motivo: 'tamanho_excedido',
      erro: `Imagem base64 excede o limite de ${(maxBytes / (1024 * 1024)).toFixed(0)} MB.`,
    };
  }

  let bytes: Uint8Array;
  try {
    if (typeof atob === 'function') {
      const binStr = atob(b64);
      bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
    } else if (typeof Buffer !== 'undefined') {
      bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    } else {
      return {
        valido: false,
        motivo: 'decode_indisponivel',
        erro: 'Decodificador base64 indisponível neste ambiente.',
      };
    }
  } catch {
    return {
      valido: false,
      motivo: 'base64_invalido',
      erro: 'Conteúdo base64 corrompido ou inválido.',
    };
  }

  return validarImagemBinariaSegura(bytes, opcoes) as ResultadoValidacaoImagem;
}
