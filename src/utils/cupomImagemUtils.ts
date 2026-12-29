import { Supermercado, Venda } from '../types';

export interface DadosCupomImagem {
  venda: Venda;
  loja: Supermercado | null;
  nomeCliente?: string;
  larguraBobina?: '80mm' | '58mm';
  dataImpressao?: Date;
}

export type LinhaLayoutCupom =
  | { tipo: 'titulo'; texto: string; altura: number }
  | { tipo: 'subtitulo'; texto: string; bold?: boolean; altura: number }
  | { tipo: 'textoCentral'; texto: string; cor?: string; fontePx?: number; altura: number }
  | { tipo: 'divisor'; tracejado?: boolean; altura: number }
  | { tipo: 'linhaMeta'; rotulo: string; valor: string; altura: number }
  | { tipo: 'cabecalhoTabela'; altura: number }
  | {
      tipo: 'itemTabela';
      linhasNome: string[];
      codigo?: string;
      qtdTexto: string;
      unitTexto: string;
      totalTexto: string;
      altura: number;
    }
  | {
      tipo: 'linhaTotal';
      rotulo: string;
      valor: string;
      boldValor?: boolean;
      cor?: string;
      altura: number;
    }
  | { tipo: 'totalDestaque'; rotulo: string; valor: string; altura: number }
  | { tipo: 'alertaEstorno'; texto: string; altura: number }
  | { tipo: 'espaco'; altura: number };

export interface LayoutCupomImagem {
  larguraPx: number;
  alturaPx: number;
  larguraBobina: '80mm' | '58mm';
  margemExterna: number;
  paddingHorizontal: number;
  paddingVertical: number;
  nomeArquivo: string;
  titulo: string;
  legendaCurta: string;
  linhas: LinhaLayoutCupom[];
}

export function formatarFormaPagamentoCupom(forma: string): string {
  switch (forma) {
    case 'pix':
      return 'PIX ONLINE / INSTANTÂNEO';
    case 'cartao_credito':
      return 'CARTÃO DE CRÉDITO';
    case 'cartao_debito':
      return 'CARTÃO DE DÉBITO';
    case 'dinheiro':
      return 'DINHEIRO (ESPÉCIE)';
    case 'fiado':
      return 'CADERNETA / FIADO';
    default:
      return String(forma || '').toUpperCase();
  }
}

export function quebrarTextoPorCaracteres(texto: string, maxChars: number): string[] {
  const lim = Math.max(6, Math.floor(maxChars));
  const bruto = String(texto || '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!bruto) return [];

  const resultado: string[] = [];
  const paragrafos = bruto.split('\n');

  for (const paragrafo of paragrafos) {
    const palavras = paragrafo.trim().split(/\s+/).filter(Boolean);
    if (palavras.length === 0) continue;

    let linhaAtual = '';
    for (const palavra of palavras) {
      if (palavra.length > lim) {
        if (linhaAtual) {
          resultado.push(linhaAtual);
          linhaAtual = '';
        }
        for (let i = 0; i < palavra.length; i += lim) {
          const pedaco = palavra.slice(i, i + lim);
          if (i + lim < palavra.length) {
            resultado.push(pedaco);
          } else {
            linhaAtual = pedaco;
          }
        }
        continue;
      }

      const candidata = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
      if (candidata.length <= lim) {
        linhaAtual = candidata;
      } else {
        resultado.push(linhaAtual);
        linhaAtual = palavra;
      }
    }

    if (linhaAtual) {
      resultado.push(linhaAtual);
    }
  }

  return resultado;
}

function formatarNumeroBr(valor: unknown): string {
  const num = Number(valor || 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toFixed(2);
}

export function montarLayoutCupomImagem(dados: DadosCupomImagem): LayoutCupomImagem {
  const { venda, loja, nomeCliente } = dados;
  const larguraBobina = dados.larguraBobina === '58mm' ? '58mm' : '80mm';
  const larguraPx = larguraBobina === '58mm' ? 560 : 680;
  const margemExterna = 18;
  const paddingHorizontal = 26;
  const paddingVertical = 24;
  const maxCharsLinha = larguraBobina === '58mm' ? 38 : 48;
  const maxCharsItem = larguraBobina === '58mm' ? 20 : 26;

  const isNfceAutorizada = venda.nfce?.status === 'autorizado';
  const isEstornada = venda.status === 'estornada';
  const vendaCodigo = String(venda.id || '').slice(-8).toUpperCase() || '00000000';
  const nomeLoja = String(loja?.nome || 'SUPERMERCADO').trim() || 'SUPERMERCADO';
  const totalUnidades = (venda.itens || []).reduce(
    (acc, it) => acc + (Number(it.quantidade) || 0),
    0
  );
  const formaTexto = formatarFormaPagamentoCupom(venda.formaPagamento);

  const linhas: LinhaLayoutCupom[] = [];

  // Cabeçalho da loja
  for (const linhaNome of quebrarTextoPorCaracteres(nomeLoja, maxCharsLinha - 6)) {
    linhas.push({ tipo: 'titulo', texto: linhaNome, altura: 30 });
  }
  linhas.push({
    tipo: 'textoCentral',
    texto: `CNPJ: ${loja?.cnpj || '00.000.000/0001-00'}`,
    cor: '#1e293b',
    fontePx: 16,
    altura: 22,
  });
  if (loja?.endereco) {
    for (const lEnd of quebrarTextoPorCaracteres(loja.endereco, maxCharsLinha)) {
      linhas.push({
        tipo: 'textoCentral',
        texto: lEnd,
        cor: '#334155',
        fontePx: 15,
        altura: 20,
      });
    }
  }
  if (loja?.telefone) {
    linhas.push({
      tipo: 'textoCentral',
      texto: `Tel: ${loja.telefone}`,
      cor: '#334155',
      fontePx: 15,
      altura: 20,
    });
  }

  linhas.push({ tipo: 'espaco', altura: 6 });

  if (isNfceAutorizada) {
    linhas.push({ tipo: 'subtitulo', texto: 'DANFE NFC-e', bold: true, altura: 22 });
    for (const lDanfe of quebrarTextoPorCaracteres(
      'Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica',
      maxCharsLinha + 2
    )) {
      linhas.push({
        tipo: 'textoCentral',
        texto: lDanfe,
        cor: '#1e293b',
        fontePx: 14,
        altura: 19,
      });
    }
  } else {
    linhas.push({
      tipo: 'subtitulo',
      texto: 'CUPOM NÃO FISCAL DE VENDA',
      bold: true,
      altura: 22,
    });
  }

  linhas.push({ tipo: 'divisor', tracejado: true, altura: 16 });

  // Metadados da venda
  linhas.push({ tipo: 'linhaMeta', rotulo: 'Nº VENDA:', valor: `#${vendaCodigo}`, altura: 22 });
  linhas.push({
    tipo: 'linhaMeta',
    rotulo: 'DATA/HORA:',
    valor: `${venda.data} ${venda.hora}`.trim(),
    altura: 22,
  });
  for (const lOp of quebrarTextoPorCaracteres(
    `OPERADOR: ${venda.operadorNome || 'Operador'}`,
    maxCharsLinha
  )) {
    const isFirst = lOp.startsWith('OPERADOR:');
    linhas.push({
      tipo: 'linhaMeta',
      rotulo: isFirst ? 'OPERADOR:' : '',
      valor: isFirst ? lOp.replace(/^OPERADOR:\s*/, '') : lOp,
      altura: 21,
    });
  }

  const clienteExibir = String(nomeCliente || venda.clienteFiadoNome || '').trim();
  if (clienteExibir) {
    for (const lCli of quebrarTextoPorCaracteres(`CLIENTE: ${clienteExibir}`, maxCharsLinha)) {
      const isFirst = lCli.startsWith('CLIENTE:');
      linhas.push({
        tipo: 'linhaMeta',
        rotulo: isFirst ? 'CLIENTE:' : '',
        valor: isFirst ? lCli.replace(/^CLIENTE:\s*/, '') : lCli,
        altura: 21,
      });
    }
  }
  if (venda.origem === 'delivery') {
    linhas.push({
      tipo: 'linhaMeta',
      rotulo: 'MODALIDADE:',
      valor: 'ENTREGA / DELIVERY',
      altura: 21,
    });
  }

  linhas.push({ tipo: 'divisor', tracejado: true, altura: 16 });

  // Tabela de itens
  linhas.push({ tipo: 'cabecalhoTabela', altura: 26 });

  for (const item of venda.itens || []) {
    const linhasNome = quebrarTextoPorCaracteres(item.nome || 'Produto', maxCharsItem);
    const qtdLinhasTexto = Math.max(1, linhasNome.length);
    const temCodigo = Boolean(item.codigo && String(item.codigo).trim());
    const alturaItem = qtdLinhasTexto * 20 + (temCodigo ? 18 : 0) + 8;

    linhas.push({
      tipo: 'itemTabela',
      linhasNome: linhasNome.length > 0 ? linhasNome : ['Produto'],
      codigo: temCodigo ? String(item.codigo).trim() : undefined,
      qtdTexto: String(Number(Number(item.quantidade || 0).toFixed(3))),
      unitTexto: formatarNumeroBr(item.preco_unitario),
      totalTexto: formatarNumeroBr(item.subtotal),
      altura: alturaItem,
    });
  }

  linhas.push({ tipo: 'divisor', tracejado: true, altura: 16 });

  // Totais e pagamento
  linhas.push({
    tipo: 'linhaTotal',
    rotulo: 'QTD TOTAL DE ITENS:',
    valor: `${Number(Number(totalUnidades || 0).toFixed(3))} un`,
    boldValor: true,
    altura: 23,
  });

  if (venda.taxaEntrega && venda.taxaEntrega > 0) {
    linhas.push({
      tipo: 'linhaTotal',
      rotulo: 'TAXA DE ENTREGA:',
      valor: `R$ ${formatarNumeroBr(venda.taxaEntrega)}`,
      altura: 23,
    });
  }

  if (venda.desconto && venda.desconto > 0) {
    linhas.push({
      tipo: 'linhaTotal',
      rotulo: 'DESCONTO:',
      valor: `- R$ ${formatarNumeroBr(venda.desconto)}`,
      cor: '#15803d',
      boldValor: true,
      altura: 23,
    });
  }

  linhas.push({
    tipo: 'linhaTotal',
    rotulo: 'FORMA DE PGTO:',
    valor: formaTexto,
    boldValor: true,
    altura: 23,
  });

  if (venda.valorRecebido && venda.valorRecebido > 0) {
    linhas.push({
      tipo: 'linhaTotal',
      rotulo: 'VALOR RECEBIDO:',
      valor: `R$ ${formatarNumeroBr(venda.valorRecebido)}`,
      altura: 23,
    });
  }

  if (venda.troco && venda.troco > 0) {
    linhas.push({
      tipo: 'linhaTotal',
      rotulo: 'TROCO:',
      valor: `R$ ${formatarNumeroBr(venda.troco)}`,
      altura: 23,
    });
  }

  linhas.push({ tipo: 'divisor', tracejado: true, altura: 14 });
  linhas.push({
    tipo: 'totalDestaque',
    rotulo: 'VALOR TOTAL:',
    valor: `R$ ${formatarNumeroBr(venda.valorTotal)}`,
    altura: 32,
  });

  if (isEstornada) {
    linhas.push({ tipo: 'espaco', altura: 6 });
    linhas.push({
      tipo: 'alertaEstorno',
      texto: 'VENDA CANCELADA / ESTORNADA',
      altura: 34,
    });
  }

  // Dados fiscais quando NFC-e autorizada
  if (isNfceAutorizada && venda.nfce) {
    linhas.push({ tipo: 'divisor', tracejado: true, altura: 16 });
    linhas.push({
      tipo: 'subtitulo',
      texto: `NFC-e Nº ${venda.nfce.numero || '—'} • Série ${venda.nfce.serie || '1'}`,
      bold: true,
      altura: 21,
    });
    if (venda.cpfNaNota) {
      linhas.push({
        tipo: 'textoCentral',
        texto: `Consumidor CPF/CNPJ: ${venda.cpfNaNota}`,
        cor: '#1e293b',
        fontePx: 14,
        altura: 19,
      });
    }
    if (venda.nfce.mensagemSefaz) {
      for (const lSefaz of quebrarTextoPorCaracteres(
        `SEFAZ: ${venda.nfce.mensagemSefaz}`,
        maxCharsLinha
      )) {
        linhas.push({
          tipo: 'textoCentral',
          texto: lSefaz,
          cor: '#334155',
          fontePx: 14,
          altura: 19,
        });
      }
    }
    if (venda.nfce.chave) {
      linhas.push({
        tipo: 'subtitulo',
        texto: 'Chave de Acesso:',
        bold: true,
        altura: 20,
      });
      for (const lChave of quebrarTextoPorCaracteres(venda.nfce.chave, maxCharsLinha)) {
        linhas.push({
          tipo: 'textoCentral',
          texto: lChave,
          cor: '#0f172a',
          fontePx: 13,
          altura: 18,
        });
      }
    }
  }

  linhas.push({ tipo: 'divisor', tracejado: true, altura: 16 });

  const dataImp = dados.dataImpressao || new Date();
  const dataBr = dataImp.toLocaleDateString('pt-BR');
  const horaBr = dataImp.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  linhas.push({
    tipo: 'textoCentral',
    texto: 'Obrigado pela preferência!',
    cor: '#0f172a',
    fontePx: 16,
    altura: 22,
  });
  linhas.push({
    tipo: 'textoCentral',
    texto: 'Sistema Integrado de Gestão de Supermercados',
    cor: '#475569',
    fontePx: 13,
    altura: 18,
  });
  linhas.push({
    tipo: 'textoCentral',
    texto: `Emitido em ${dataBr} às ${horaBr}`,
    cor: '#64748b',
    fontePx: 12,
    altura: 17,
  });

  const alturaConteudo = linhas.reduce((acc, l) => acc + l.altura, 0);
  const alturaPx = margemExterna * 2 + paddingVertical * 2 + alturaConteudo;

  const nomeArquivo = isNfceAutorizada
    ? `Nota_Fiscal_${vendaCodigo}.png`
    : `Cupom_Venda_${vendaCodigo}.png`;

  const titulo = isNfceAutorizada
    ? `Nota Fiscal (DANFE NFC-e) #${vendaCodigo}`
    : `Cupom de Venda #${vendaCodigo}`;

  const danfeExtra =
    isNfceAutorizada && venda.nfce?.danfeUrl ? `\nDANFE: ${venda.nfce.danfeUrl}` : '';
  const legendaCurta = `🧾 ${isNfceAutorizada ? 'Nota Fiscal' : 'Cupom de Venda'} #${vendaCodigo} — ${nomeLoja} • Total: R$ ${formatarNumeroBr(venda.valorTotal).replace('.', ',')}${danfeExtra}`;

  return {
    larguraPx,
    alturaPx,
    larguraBobina,
    margemExterna,
    paddingHorizontal,
    paddingVertical,
    nomeArquivo,
    titulo,
    legendaCurta,
    linhas,
  };
}

export async function gerarImagemCupomPng(dados: DadosCupomImagem): Promise<{
  blob: Blob;
  file: File;
  nomeArquivo: string;
  titulo: string;
  legendaCurta: string;
}> {
  if (typeof document === 'undefined') {
    throw new Error('Geração de imagem PNG disponível apenas no navegador.');
  }

  const layout = montarLayoutCupomImagem(dados);
  const escala = 2;

  const canvas = document.createElement('canvas');
  canvas.width = layout.larguraPx * escala;
  canvas.height = layout.alturaPx * escala;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto 2D indisponível para desenhar o cupom.');
  }

  ctx.scale(escala, escala);
  ctx.textBaseline = 'middle';

  // Moldura externa cinza clara
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, layout.larguraPx, layout.alturaPx);

  // Folha branca do cupom
  const papelX = layout.margemExterna;
  const papelY = layout.margemExterna;
  const papelW = layout.larguraPx - layout.margemExterna * 2;
  const papelH = layout.alturaPx - layout.margemExterna * 2;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(papelX, papelY, papelW, papelH);

  // Borda tracejada do cupom térmico
  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(papelX + 0.5, papelY + 0.5, papelW - 1, papelH - 1);
  ctx.restore();

  const xIni = papelX + layout.paddingHorizontal;
  const xFim = papelX + papelW - layout.paddingHorizontal;
  const xCentro = papelX + papelW / 2;
  const fontFamily = "'Courier New', Courier, monospace";

  // Colunas numéricas da tabela (alinhamento à direita)
  const colTotalRight = xFim;
  const colUnitRight = xFim - (layout.larguraBobina === '58mm' ? 84 : 96);
  const colQtdCenter = xFim - (layout.larguraBobina === '58mm' ? 168 : 196);

  let y = papelY + layout.paddingVertical;

  for (const linha of layout.linhas) {
    const cy = y + linha.altura / 2;

    switch (linha.tipo) {
      case 'titulo': {
        ctx.fillStyle = '#000000';
        ctx.font = `700 22px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(linha.texto, xCentro, cy);
        break;
      }

      case 'subtitulo': {
        ctx.fillStyle = '#000000';
        ctx.font = `${linha.bold ? '700' : '400'} 16px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(linha.texto, xCentro, cy);
        break;
      }

      case 'textoCentral': {
        ctx.fillStyle = linha.cor || '#0f172a';
        ctx.font = `500 ${linha.fontePx || 15}px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(linha.texto, xCentro, cy);
        break;
      }

      case 'divisor': {
        ctx.save();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        if (linha.tracejado !== false) {
          ctx.setLineDash([5, 4]);
        }
        ctx.beginPath();
        ctx.moveTo(xIni, cy);
        ctx.lineTo(xFim, cy);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'linhaMeta': {
        ctx.textAlign = 'left';
        let cursorX = xIni;
        if (linha.rotulo) {
          ctx.fillStyle = '#000000';
          ctx.font = `700 15px ${fontFamily}`;
          ctx.fillText(linha.rotulo, cursorX, cy);
          cursorX += ctx.measureText(linha.rotulo + ' ').width;
        }
        ctx.fillStyle = '#0f172a';
        ctx.font = `500 15px ${fontFamily}`;
        ctx.fillText(linha.valor, cursorX, cy);
        break;
      }

      case 'cabecalhoTabela': {
        ctx.fillStyle = '#000000';
        ctx.font = `700 15px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText('ITEM', xIni, cy - 2);
        ctx.textAlign = 'center';
        ctx.fillText('QTD', colQtdCenter, cy - 2);
        ctx.textAlign = 'right';
        ctx.fillText('UN(R$)', colUnitRight, cy - 2);
        ctx.fillText('TOTAL', colTotalRight, cy - 2);

        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(xIni, y + linha.altura - 3);
        ctx.lineTo(xFim, y + linha.altura - 3);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'itemTabela': {
        const yPrimeira = y + 12;
        ctx.fillStyle = '#000000';
        ctx.font = `600 15px ${fontFamily}`;
        ctx.textAlign = 'left';

        linha.linhasNome.forEach((txtNome, idx) => {
          ctx.fillText(txtNome, xIni, yPrimeira + idx * 20);
        });

        ctx.font = `500 15px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(linha.qtdTexto, colQtdCenter, yPrimeira);
        ctx.textAlign = 'right';
        ctx.fillText(linha.unitTexto, colUnitRight, yPrimeira);
        ctx.font = `700 15px ${fontFamily}`;
        ctx.fillText(linha.totalTexto, colTotalRight, yPrimeira);

        if (linha.codigo) {
          const yCod = yPrimeira + linha.linhasNome.length * 20 - 1;
          ctx.fillStyle = '#475569';
          ctx.font = `500 13px ${fontFamily}`;
          ctx.textAlign = 'left';
          ctx.fillText(`[${linha.codigo}]`, xIni, yCod);
        }

        ctx.save();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(xIni, y + linha.altura - 2);
        ctx.lineTo(xFim, y + linha.altura - 2);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'linhaTotal': {
        ctx.fillStyle = linha.cor || '#0f172a';
        ctx.font = `500 16px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(linha.rotulo, xIni, cy);
        ctx.font = `${linha.boldValor ? '700' : '500'} 16px ${fontFamily}`;
        ctx.textAlign = 'right';
        ctx.fillText(linha.valor, xFim, cy);
        break;
      }

      case 'totalDestaque': {
        ctx.fillStyle = '#000000';
        ctx.font = `700 20px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(linha.rotulo, xIni, cy);
        ctx.textAlign = 'right';
        ctx.fillText(linha.valor, xFim, cy);
        break;
      }

      case 'alertaEstorno': {
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(xIni, y + 3, xFim - xIni, linha.altura - 6);
        ctx.fillStyle = '#dc2626';
        ctx.font = `700 15px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(linha.texto, xCentro, cy);
        ctx.restore();
        break;
      }

      case 'espaco':
      default:
        break;
    }

    y += linha.altura;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Falha ao converter o cupom para imagem PNG.'));
      },
      'image/png',
      1
    );
  });

  const file = new File([blob], layout.nomeArquivo, { type: 'image/png' });
  return {
    blob,
    file,
    nomeArquivo: layout.nomeArquivo,
    titulo: layout.titulo,
    legendaCurta: layout.legendaCurta,
  };
}

export function baixarImagemCupomPng(blob: Blob, nomeArquivo: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {}
    URL.revokeObjectURL(url);
  }, 1500);
}

function isDispositivoMovelOuTablet(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
  if (
    typeof window !== 'undefined' &&
    navigator.maxTouchPoints > 1 &&
    window.innerWidth <= 1280
  ) {
    return true;
  }
  return false;
}

async function tentarCopiarImagemPngClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    const item = new ClipboardItem({ 'image/png': blob });
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    return false;
  }
}

export async function compartilharImagemCupom(params: {
  blob: Blob;
  file: File;
  nomeArquivo: string;
  titulo: string;
  legendaCurta: string;
  telefoneCliente?: string;
}): Promise<{
  modo: 'share' | 'clipboard' | 'download' | 'cancelado';
  mensagem: string;
}> {
  const { blob, file, nomeArquivo, titulo, legendaCurta, telefoneCliente } = params;
  const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
  const podeWebShareArquivo = Boolean(
    nav &&
      typeof nav.share === 'function' &&
      (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }))
  );

  // 1. No Tablet / Celular: abre o compartilhamento nativo do Android/iOS com o arquivo PNG
  if (isDispositivoMovelOuTablet() && podeWebShareArquivo) {
    try {
      await nav.share({
        files: [file],
        title: titulo,
        text: legendaCurta,
      });
      return {
        modo: 'share',
        mensagem: 'Imagem do cupom compartilhada!',
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { modo: 'cancelado', mensagem: '' };
      }
      // Alguns dispositivos Android rejeitam files + text juntos — tenta só files + title
      try {
        await nav.share({
          files: [file],
          title: titulo,
        });
        return {
          modo: 'share',
          mensagem: 'Imagem do cupom compartilhada!',
        };
      } catch (err2: any) {
        if (err2?.name === 'AbortError') {
          return { modo: 'cancelado', mensagem: '' };
        }
      }
    }
  }

  // 2. No Computador (ou fallback Android sem Web Share): copia a imagem PNG para colar direto no WhatsApp
  const copiouImg = await tentarCopiarImagemPngClipboard(blob);
  if (copiouImg) {
    const foneLimpo = String(telefoneCliente || '').replace(/\D/g, '');
    if (foneLimpo.length >= 10 && typeof window !== 'undefined') {
      const foneComDdi = foneLimpo.length >= 12 && foneLimpo.startsWith('55') ? foneLimpo : `55${foneLimpo}`;
      window.open(
        `https://api.whatsapp.com/send?phone=${encodeURIComponent(foneComDdi)}`,
        '_blank',
        'noopener,noreferrer'
      );
    }
    return {
      modo: 'clipboard',
      mensagem:
        'Imagem do cupom copiada! Aperte Ctrl+V (Colar) na conversa do WhatsApp do cliente para enviar.',
    };
  }

  // 3. Fallback no PC caso clipboard falhe: tenta Web Share de arquivo se disponível
  if (podeWebShareArquivo) {
    try {
      await nav.share({ files: [file], title: titulo });
      return { modo: 'share', mensagem: 'Imagem do cupom compartilhada!' };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { modo: 'cancelado', mensagem: '' };
      }
    }
  }

  // 4. Fallback universal garantido: baixa o PNG
  baixarImagemCupomPng(blob, nomeArquivo);
  return {
    modo: 'download',
    mensagem: `Imagem salva (${nomeArquivo})! Anexe a imagem no WhatsApp do cliente para enviar.`,
  };
}
