import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Flashlight,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ScanBarcode,
  Search,
  Trash2,
  Wallet,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from '@zxing/library';
import {
  CategoriaDespesaLoja,
  DespesaLoja,
  FormaPagamentoDespesa,
  TipoDespesaLoja,
} from '../types';
import {
  CATEGORIAS_DESPESA,
  DIAS_AVISO_BOLETO_PADRAO,
  FORMAS_PAGAMENTO_DESPESA,
  calcularAlertasDespesas,
  calcularResumoFinanceiroDespesas,
  calcularStatusVencimentoDespesa,
  formatarDataBR,
  gerarParcelasDespesa,
  obterRotuloCategoriaDespesa,
  obterRotuloFormaPagamentoDespesa,
} from '../utils/despesasUtils';
import {
  decodificarCodigoFinanceiro,
  ehFotoBoletoSegura,
  extrairDadosFinanceirosXmlNfe,
} from '../utils/boletoParser';
import { removerSufixoBipado } from '../utils/barcodeScanner';
import { correspondeBusca } from '../utils/buscaUtils';
import { obterDataLocalISO } from '../lib/dateUtils';
import {
  calcularTamanhoImagemKB,
  comprimirImagemParaArmazenamento,
} from '../lib/imageCompressor';
import {
  alternarLanternaCamera,
  obterStreamCameraOtimizado,
  prepararVideoElement,
} from '../lib/barcodeScanner';
import { tocarBeepCaixa } from '../lib/soundUtils';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';

export type FiltroStatusDespesasModal = 'todos' | 'alertas' | 'pendentes' | 'pagos';

export interface CodigoBipadoDespesas {
  codigo: string;
  timestamp: number;
  targetId?: string | null;
  preValue?: string | null;
}

interface DespesasBoletosModalProps {
  visivel: boolean;
  onFechar: () => void;
  despesas: DespesaLoja[];
  lojaId: string;
  nomeLoja: string;
  operadorNome: string;
  podeExcluir?: boolean;
  onSalvarDespesas: (itens: DespesaLoja[]) => Promise<void> | void;
  onExcluirDespesa: (despesaId: string) => Promise<void> | void;
  filtroInicial?: FiltroStatusDespesasModal;
  codigoBipadoExterno?: CodigoBipadoDespesas | null;
}

function formatarMoeda(valor: number): string {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseValorMonetario(entrada: string): number {
  const limpo = String(entrada || '')
    .replace(/R\$/gi, '')
    .replace(/[^\d.,-]/g, '')
    .trim()
    .replace(/\.(?=\d{3}(?:[,.]|$))/g, '')
    .replace(',', '.');
  const num = Number(limpo);
  return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
}

export const DespesasBoletosModal: React.FC<DespesasBoletosModalProps> = ({
  visivel,
  onFechar,
  despesas,
  lojaId,
  nomeLoja,
  operadorNome,
  podeExcluir = true,
  onSalvarDespesas,
  onExcluirDespesa,
  filtroInicial = 'todos',
  codigoBipadoExterno = null,
}) => {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusDespesasModal>(filtroInicial);
  const [filtroTipo, setFiltroTipo] = useState<'todos' | TipoDespesaLoja>('todos');
  const [filtroMes, setFiltroMes] = useState<string>('todos');

  const [formAberto, setFormAberto] = useState(false);
  const [editandoDespesa, setEditandoDespesa] = useState<DespesaLoja | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Campos do formulário
  const [tipo, setTipo] = useState<TipoDespesaLoja>('boleto');
  const [descricao, setDescricao] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [categoria, setCategoria] = useState<CategoriaDespesaLoja>('fornecedor_mercadoria');
  const [valorInput, setValorInput] = useState('');
  const [dataVencimento, setDataVencimento] = useState(() => obterDataLocalISO(new Date()));
  const [diasAvisoAntecipado, setDiasAvisoAntecipado] = useState<number>(DIAS_AVISO_BOLETO_PADRAO);
  const [quantidadeParcelas, setQuantidadeParcelas] = useState<number>(1);
  const [frequenciaParcelas, setFrequenciaParcelas] = useState<string>('mensal');
  const [modoValorParcela, setModoValorParcela] = useState<'dividir_total' | 'valor_por_parcela'>('dividir_total');
  const [codigoBoleto, setCodigoBoleto] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [observacao, setObservacao] = useState('');
  const [fotoBoleto, setFotoBoleto] = useState('');
  const [fotoBoletoNome, setFotoBoletoNome] = useState('');
  const [processandoFoto, setProcessandoFoto] = useState(false);
  const [jaPago, setJaPago] = useState(false);
  const [formaPagamentoForm, setFormaPagamentoForm] = useState<FormaPagamentoDespesa>('boleto');

  // Leitura inteligente (máquina leitora / colar / câmera) e consultas assíncronas
  const [feedbackLeitura, setFeedbackLeitura] = useState<{
    tipo: 'sucesso' | 'info' | 'erro';
    texto: string;
  } | null>(null);
  const [consultandoCodigo, setConsultandoCodigo] = useState(false);
  const [cameraScannerAberta, setCameraScannerAberta] = useState(false);
  const [erroCameraScanner, setErroCameraScanner] = useState<string | null>(null);
  const [lanternaScannerAtiva, setLanternaScannerAtiva] = useState(false);

  // Baixa rápida (pagar item da lista) e visualizador de foto
  const [despesaBaixando, setDespesaBaixando] = useState<DespesaLoja | null>(null);
  const [formaBaixa, setFormaBaixa] = useState<FormaPagamentoDespesa>('pix');
  const [dataBaixa, setDataBaixa] = useState(() => obterDataLocalISO(new Date()));
  const [fotoAmpliadaDespesa, setFotoAmpliadaDespesa] = useState<DespesaLoja | null>(null);

  const [codigoCopiadoId, setCodigoCopiadoId] = useState<string | null>(null);

  // Refs para evitar race conditions em leituras assíncronas e câmera
  const consultaSeqRef = useRef(0);
  const ultimoCodigoProcessadoRef = useRef('');
  const ultimoTimestampBipRef = useRef(0);
  const descricaoRef = useRef(descricao);
  descricaoRef.current = descricao;
  const fornecedorRef = useRef(fornecedor);
  fornecedorRef.current = fornecedor;
  const codigoBoletoRef = useRef(codigoBoleto);
  codigoBoletoRef.current = codigoBoleto;
  const videoScannerRef = useRef<HTMLVideoElement | null>(null);
  const streamScannerRef = useRef<MediaStream | null>(null);

  const encerrarStreamScanner = () => {
    const stream = streamScannerRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamScannerRef.current = null;
    }
    if (videoScannerRef.current) {
      try {
        videoScannerRef.current.srcObject = null;
      } catch {}
    }
    setLanternaScannerAtiva(false);
  };

  const processarCodigoFinanceiro = async (
    codigoBruto: string,
    origem: 'maquina' | 'colado' | 'camera' | 'manual'
  ) => {
    const entrada = String(codigoBruto || '').trim();
    if (!entrada) return;

    const seq = ++consultaSeqRef.current;
    setErroForm(null);
    ultimoCodigoProcessadoRef.current = entrada;

    const res = decodificarCodigoFinanceiro(entrada);
    if (!res) {
      setCodigoBoleto(entrada.slice(0, 120));
      codigoBoletoRef.current = entrada.slice(0, 120);
      if (origem === 'maquina' || origem === 'manual') {
        setFeedbackLeitura({
          tipo: 'info',
          texto:
            'Código inserido, mas não reconhecido como boleto bancário, conta de concessionária ou chave NF-e válida.',
        });
      }
      return;
    }

    if (res.especie === 'boleto_bancario') {
      setTipo('boleto');
      if (categoria === 'aluguel' || categoria === 'energia_agua_internet') {
        setCategoria('fornecedor_mercadoria');
      }
      setFormaPagamentoForm('boleto');
      setCodigoBoleto(res.linhaDigitavelFormatada);
      codigoBoletoRef.current = res.linhaDigitavelFormatada;

      if (res.valor > 0) {
        setValorInput(res.valor.toFixed(2).replace('.', ','));
      }
      if (res.dataVencimento) {
        setDataVencimento(res.dataVencimento);
      }
      if (!descricaoRef.current.trim()) {
        setDescricao(res.descricaoSugerida);
        descricaoRef.current = res.descricaoSugerida;
      }

      const detalhes: string[] = [res.nomeBanco];
      if (res.valor > 0) detalhes.push(`Valor ${formatarMoeda(res.valor)}`);
      if (res.dataVencimento) detalhes.push(`Vencimento ${formatarDataBR(res.dataVencimento)}`);
      setFeedbackLeitura({
        tipo: 'sucesso',
        texto: `Boleto reconhecido (${detalhes.join(' • ')}). O nome do fornecedor não vem gravado no código do boleto — informe se desejar ou bipe a chave da NF-e.`,
      });
      return;
    }

    if (res.especie === 'arrecadacao') {
      setTipo('despesa');
      setCategoria(res.categoriaSugerida);
      setFormaPagamentoForm('pix');
      setCodigoBoleto(res.linhaDigitavelFormatada);
      codigoBoletoRef.current = res.linhaDigitavelFormatada;

      if (res.valor > 0) {
        setValorInput(res.valor.toFixed(2).replace('.', ','));
      }
      if (!descricaoRef.current.trim()) {
        setDescricao(res.descricaoSugerida);
        descricaoRef.current = res.descricaoSugerida;
      }

      setFeedbackLeitura({
        tipo: 'sucesso',
        texto: `Conta de concessionária / arrecadação lida (${res.segmentoNome}${
          res.valor > 0 ? ` • ${formatarMoeda(res.valor)}` : ''
        }).`,
      });
      return;
    }

    // NF-e / NFC-e / CT-e / NFS-e ("código da nota")
    setTipo('boleto');
    setCategoria('fornecedor_mercadoria');
    setFormaPagamentoForm('boleto');
    setNumeroDocumento(`NF ${res.numeroNF}`);

    // Não deixa a chave da NF-e poluir o campo de linha digitável do boleto
    const atualDigitosCodigo = codigoBoletoRef.current.replace(/\D/g, '');
    if (atualDigitosCodigo === res.chaveAcesso || atualDigitosCodigo === entrada.replace(/\D/g, '')) {
      setCodigoBoleto('');
      codigoBoletoRef.current = '';
    }

    const fornPlaceholder = `Fornecedor CNPJ ${res.cnpjFormatado}`;
    const descPlaceholder = res.descricaoSugerida;
    if (!fornecedorRef.current.trim()) {
      setFornecedor(fornPlaceholder);
      fornecedorRef.current = fornPlaceholder;
    }
    if (!descricaoRef.current.trim()) {
      setDescricao(descPlaceholder);
      descricaoRef.current = descPlaceholder;
    }

    setConsultandoCodigo(true);
    setFeedbackLeitura({
      tipo: 'info',
      texto: `Chave ${res.modelo} Nº ${res.numeroNF} lida! Buscando fornecedor e valor da nota...`,
    });

    let nomeFornecedorEncontrado = '';
    let valorNotaEncontrado = 0;
    let vencimentoEncontrado = '';
    let origemDados = '';

    try {
      if (res.especie === 'nfe') {
        const ctrlXml = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timerXml = ctrlXml ? window.setTimeout(() => ctrlXml.abort(), 5000) : null;
        try {
          const respXml = await fetch(`https://ws.meudanfe.com.br/api/v1/get/nfe/xml/${res.chaveAcesso}`, {
            method: 'GET',
            headers: { Accept: 'application/xml, text/xml, */*' },
            signal: ctrlXml ? ctrlXml.signal : undefined,
          });
          if (respXml.ok) {
            const xmlTexto = await respXml.text();
            const dadosXml = extrairDadosFinanceirosXmlNfe(xmlTexto);
            if (dadosXml) {
              if (dadosXml.fornecedorNome) {
                nomeFornecedorEncontrado = dadosXml.fornecedorNome;
              }
              if (dadosXml.duplicatas.length > 0) {
                if (dadosXml.duplicatas[0].valor > 0) {
                  valorNotaEncontrado = dadosXml.duplicatas[0].valor;
                }
                if (/^\d{4}-\d{2}-\d{2}$/.test(dadosXml.duplicatas[0].dataVencimento)) {
                  vencimentoEncontrado = dadosXml.duplicatas[0].dataVencimento;
                }
              }
              if (valorNotaEncontrado <= 0 && dadosXml.valorTotalNF > 0) {
                valorNotaEncontrado = dadosXml.valorTotalNF;
              }
              origemDados = 'XML NF-e';
            }
          }
        } catch {
          // Falha silenciosa — segue para fallback CNPJ na BrasilAPI
        } finally {
          if (timerXml) window.clearTimeout(timerXml);
        }
      }

      if (consultaSeqRef.current !== seq) return;

      if (!nomeFornecedorEncontrado && res.cnpjRaw.length === 14) {
        const ctrlCnpj = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timerCnpj = ctrlCnpj ? window.setTimeout(() => ctrlCnpj.abort(), 5000) : null;
        try {
          const respCnpj = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${res.cnpjRaw}`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: ctrlCnpj ? ctrlCnpj.signal : undefined,
          });
          if (respCnpj.ok) {
            const json = await respCnpj.json().catch(() => null);
            const nomeApi =
              (typeof json?.nome_fantasia === 'string' && json.nome_fantasia.trim()) ||
              (typeof json?.razao_social === 'string' && json.razao_social.trim()) ||
              '';
            if (nomeApi) {
              nomeFornecedorEncontrado = nomeApi.slice(0, 150);
              if (!origemDados) origemDados = 'Receita/CNPJ';
            }
          }
        } catch {
          // Segue com CNPJ formatado caso offline ou timeout
        } finally {
          if (timerCnpj) window.clearTimeout(timerCnpj);
        }
      }

      if (consultaSeqRef.current !== seq) return;

      if (nomeFornecedorEncontrado) {
        const fornAtual = fornecedorRef.current.trim();
        if (!fornAtual || fornAtual === fornPlaceholder) {
          setFornecedor(nomeFornecedorEncontrado);
          fornecedorRef.current = nomeFornecedorEncontrado;
        }
        const descAtual = descricaoRef.current.trim();
        if (!descAtual || descAtual === descPlaceholder) {
          const novaDesc = `Compra NF ${res.numeroNF} - ${nomeFornecedorEncontrado}`.slice(0, 175);
          setDescricao(novaDesc);
          descricaoRef.current = novaDesc;
        }
      }

      if (valorNotaEncontrado > 0) {
        setValorInput(valorNotaEncontrado.toFixed(2).replace('.', ','));
      }
      if (vencimentoEncontrado && /^\d{4}-\d{2}-\d{2}$/.test(vencimentoEncontrado)) {
        setDataVencimento(vencimentoEncontrado);
      }

      const resumoNota: string[] = [`NF ${res.numeroNF}`];
      if (nomeFornecedorEncontrado) resumoNota.push(nomeFornecedorEncontrado);
      else resumoNota.push(`CNPJ ${res.cnpjFormatado}`);
      if (valorNotaEncontrado > 0) resumoNota.push(`Valor ${formatarMoeda(valorNotaEncontrado)}`);
      if (vencimentoEncontrado) resumoNota.push(`Venc. ${formatarDataBR(vencimentoEncontrado)}`);

      setFeedbackLeitura({
        tipo: 'sucesso',
        texto: `${origemDados ? `[${origemDados}] ` : ''}Chave da nota aplicada (${resumoNota.join(' • ')}). Agora você pode bipar o boleto para preencher valor/vencimento ou anexar a foto.`,
      });
    } finally {
      if (consultaSeqRef.current === seq) {
        setConsultandoCodigo(false);
      }
    }
  };

  useEffect(() => {
    if (visivel) {
      setFiltroStatus(filtroInicial);
      setDespesaBaixando(null);
      setFotoAmpliadaDespesa(null);
      setErroForm(null);
    } else {
      consultaSeqRef.current += 1;
      setConsultandoCodigo(false);
      setCameraScannerAberta(false);
      encerrarStreamScanner();
      setFotoAmpliadaDespesa(null);
      setFormAberto(false);
      setEditandoDespesa(null);
    }
  }, [visivel, filtroInicial]);

  useEffect(() => {
    if (!visivel || !codigoBipadoExterno || !codigoBipadoExterno.codigo) return;
    if (codigoBipadoExterno.timestamp === ultimoTimestampBipRef.current) return;
    ultimoTimestampBipRef.current = codigoBipadoExterno.timestamp;

    if (!formAberto) {
      setEditandoDespesa(null);
      setTipo('boleto');
      setDescricao('');
      descricaoRef.current = '';
      setFornecedor('');
      fornecedorRef.current = '';
      setCategoria('fornecedor_mercadoria');
      setValorInput('');
      setDataVencimento(obterDataLocalISO(new Date()));
      setDiasAvisoAntecipado(DIAS_AVISO_BOLETO_PADRAO);
      setQuantidadeParcelas(1);
      setFrequenciaParcelas('mensal');
      setModoValorParcela('dividir_total');
      setCodigoBoleto('');
      codigoBoletoRef.current = '';
      setNumeroDocumento('');
      setObservacao('');
      setFotoBoleto('');
      setFotoBoletoNome('');
      setJaPago(false);
      setFormaPagamentoForm('boleto');
      setErroForm(null);
      setFormAberto(true);
    } else if (codigoBipadoExterno.targetId && codigoBipadoExterno.targetId !== 'desp-codigo-boleto') {
      const { targetId, preValue, codigo } = codigoBipadoExterno;
      if (targetId === 'desp-descricao') {
        setDescricao((v) => {
          const limpo = removerSufixoBipado(v, codigo, preValue);
          descricaoRef.current = limpo;
          return limpo;
        });
      } else if (targetId === 'desp-fornecedor') {
        setFornecedor((v) => {
          const limpo = removerSufixoBipado(v, codigo, preValue);
          fornecedorRef.current = limpo;
          return limpo;
        });
      } else if (targetId === 'desp-valor') {
        setValorInput((v) => removerSufixoBipado(v, codigo, preValue));
      } else if (targetId === 'desp-doc') {
        setNumeroDocumento((v) => removerSufixoBipado(v, codigo, preValue));
      } else if (targetId === 'desp-obs') {
        setObservacao((v) => removerSufixoBipado(v, codigo, preValue));
      }
    }

    void processarCodigoFinanceiro(codigoBipadoExterno.codigo, 'maquina');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, codigoBipadoExterno]);

  useEffect(() => {
    if (!visivel || !cameraScannerAberta) {
      encerrarStreamScanner();
      return;
    }

    let ativo = true;
    let intervalo: number | null = null;
    let decodificando = false;

    const iniciarCamera = async () => {
      setErroCameraScanner(null);
      try {
        const stream = await obterStreamCameraOtimizado('environment');
        if (!ativo) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {}
          });
          return;
        }
        streamScannerRef.current = stream;
        const videoEl = videoScannerRef.current;
        if (!videoEl) return;
        await prepararVideoElement(videoEl, stream);
        if (!ativo) return;

        const hints = new Map<DecodeHintType, unknown>();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.ITF,
          BarcodeFormat.CODE_128,
          BarcodeFormat.QR_CODE,
        ]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const zxingReader = new MultiFormatReader();
        zxingReader.setHints(hints);

        let nativeDetector: { detect: (el: HTMLVideoElement) => Promise<{ rawValue?: string }[]> } | null = null;
        if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
          try {
            nativeDetector = new (window as unknown as {
              BarcodeDetector: new (opts: { formats: string[] }) => {
                detect: (el: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
              };
            }).BarcodeDetector({ formats: ['itf', 'code_128', 'qr_code'] });
          } catch {
            nativeDetector = null;
          }
        }

        const canvas0 = document.createElement('canvas');
        const canvas90 = document.createElement('canvas');

        const tentarZxingNoCanvas = (canvas: HTMLCanvasElement): string | null => {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return null;
          const w = canvas.width;
          const h = canvas.height;
          if (w <= 0 || h <= 0) return null;
          const imgData = ctx.getImageData(0, 0, w, h);
          const rgba = imgData.data;
          const luminances = new Uint8ClampedArray(w * h);
          for (let i = 0; i < luminances.length; i += 1) {
            const o = i * 4;
            luminances[i] = (rgba[o] * 306 + rgba[o + 1] * 601 + rgba[o + 2] * 117) >> 10;
          }
          try {
            const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminances, w, h)));
            const decoded = zxingReader.decode(bitmap);
            const txt = decoded?.getText()?.trim();
            if (txt && decodificarCodigoFinanceiro(txt)) {
              return txt;
            }
          } catch {}
          return null;
        };

        intervalo = window.setInterval(async () => {
          if (!ativo || decodificando) return;
          const vid = videoScannerRef.current;
          if (!vid || vid.readyState < 2 || vid.videoWidth <= 0 || vid.videoHeight <= 0) return;

          decodificando = true;
          try {
            if (nativeDetector) {
              try {
                const found = await nativeDetector.detect(vid);
                for (const item of found || []) {
                  const val = String(item?.rawValue || '').trim();
                  if (val && decodificarCodigoFinanceiro(val)) {
                    ativo = false;
                    tocarBeepCaixa();
                    setCameraScannerAberta(false);
                    encerrarStreamScanner();
                    void processarCodigoFinanceiro(val, 'camera');
                    return;
                  }
                }
              } catch {}
            }

            const maxW = 1100;
            const scale = Math.min(1, maxW / vid.videoWidth);
            const cw = Math.max(1, Math.round(vid.videoWidth * scale));
            const ch = Math.max(1, Math.round(vid.videoHeight * scale));
            canvas0.width = cw;
            canvas0.height = ch;
            const ctx0 = canvas0.getContext('2d', { willReadFrequently: true });
            if (ctx0) {
              ctx0.drawImage(vid, 0, 0, cw, ch);
              const lido0 = tentarZxingNoCanvas(canvas0);
              if (lido0) {
                ativo = false;
                tocarBeepCaixa();
                setCameraScannerAberta(false);
                encerrarStreamScanner();
                void processarCodigoFinanceiro(lido0, 'camera');
                return;
              }

              // Rotaciona 90° para boletos lidos na vertical pelo celular
              canvas90.width = ch;
              canvas90.height = cw;
              const ctx90 = canvas90.getContext('2d', { willReadFrequently: true });
              if (ctx90) {
                ctx90.save();
                ctx90.translate(ch / 2, cw / 2);
                ctx90.rotate(Math.PI / 2);
                ctx90.drawImage(canvas0, -cw / 2, -ch / 2);
                ctx90.restore();
                const lido90 = tentarZxingNoCanvas(canvas90);
                if (lido90) {
                  ativo = false;
                  tocarBeepCaixa();
                  setCameraScannerAberta(false);
                  encerrarStreamScanner();
                  void processarCodigoFinanceiro(lido90, 'camera');
                  return;
                }
              }
            }
          } finally {
            decodificando = false;
          }
        }, 220);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Não foi possível acessar a câmera.';
        if (ativo) setErroCameraScanner(msg);
      }
    };

    void iniciarCamera();

    return () => {
      ativo = false;
      if (intervalo !== null) window.clearInterval(intervalo);
      encerrarStreamScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, cameraScannerAberta]);

  const handleFecharHierarquico = () => {
    if (cameraScannerAberta) {
      setCameraScannerAberta(false);
      encerrarStreamScanner();
      return;
    }
    if (fotoAmpliadaDespesa) {
      setFotoAmpliadaDespesa(null);
      return;
    }
    if (despesaBaixando) {
      setDespesaBaixando(null);
      return;
    }
    if (formAberto) {
      setFormAberto(false);
      setEditandoDespesa(null);
      return;
    }
    onFechar();
  };

  useVoltarHierarquico(visivel, handleFecharHierarquico);

  const resumoAlertas = useMemo(() => calcularAlertasDespesas(despesas), [despesas]);
  const resumoFinanceiro = useMemo(() => calcularResumoFinanceiroDespesas(despesas), [despesas]);

  const mesesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    const mesAtual = obterDataLocalISO(new Date()).slice(0, 7);
    set.add(mesAtual);
    (despesas || []).forEach((d) => {
      const mes = String(d?.dataVencimento || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(mes)) set.add(mes);
    });
    return Array.from(set).sort().reverse();
  }, [despesas]);

  const previewParcelas = useMemo(() => {
    if (editandoDespesa || quantidadeParcelas <= 1) return [];
    const valorNum = parseValorMonetario(valorInput);
    if (valorNum <= 0 || !dataVencimento) return [];
    const intervaloTipo = frequenciaParcelas === 'mensal' ? 'mensal' : 'dias';
    const intervaloDias = frequenciaParcelas === 'mensal' ? 30 : Number(frequenciaParcelas) || 30;
    return gerarParcelasDespesa({
      lojaId: lojaId || 'loja',
      tipo,
      descricao: descricao || 'Parcela',
      categoria,
      valorBase: valorNum,
      dataPrimeiroVencimento: dataVencimento,
      quantidadeParcelas,
      intervaloTipo,
      intervaloDias,
      modoValor: modoValorParcela,
      diasAvisoAntecipado,
    });
  }, [
    editandoDespesa,
    quantidadeParcelas,
    valorInput,
    dataVencimento,
    frequenciaParcelas,
    modoValorParcela,
    lojaId,
    tipo,
    descricao,
    categoria,
    diasAvisoAntecipado,
  ]);

  const despesasFiltradas = useMemo(() => {
    const lista = (despesas || [])
      .map((despesa) => ({
        despesa,
        aval: calcularStatusVencimentoDespesa(despesa),
      }))
      .filter(({ despesa, aval }) => {
        if (filtroTipo !== 'todos' && despesa.tipo !== filtroTipo) return false;
        if (filtroMes !== 'todos' && String(despesa.dataVencimento || '').slice(0, 7) !== filtroMes) {
          return false;
        }
        if (filtroStatus === 'alertas' && !aval.exigeAlerta) return false;
        if (filtroStatus === 'pendentes' && despesa.status !== 'pendente') return false;
        if (filtroStatus === 'pagos' && despesa.status !== 'pago') return false;
        if (busca.trim()) {
          const ok = correspondeBusca(
            busca,
            despesa.descricao,
            despesa.fornecedor,
            despesa.numeroDocumento,
            despesa.codigoBoleto,
            obterRotuloCategoriaDespesa(despesa.categoria)
          );
          if (!ok) return false;
        }
        return true;
      });

    lista.sort((a, b) => {
      const aPago = a.despesa.status === 'pago';
      const bPago = b.despesa.status === 'pago';
      if (aPago !== bPago) return aPago ? 1 : -1;
      if (!aPago) {
        const da = a.aval.diasParaVencer ?? 99999;
        const db = b.aval.diasParaVencer ?? 99999;
        if (da !== db) return da - db;
        return Number(b.despesa.valor || 0) - Number(a.despesa.valor || 0);
      }
      return String(b.despesa.dataPagamento || b.despesa.dataVencimento).localeCompare(
        String(a.despesa.dataPagamento || a.despesa.dataVencimento)
      );
    });

    return lista;
  }, [despesas, filtroTipo, filtroMes, filtroStatus, busca]);

  if (!visivel) return null;

  const handleSelecionarFotoBoleto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessandoFoto(true);
    setErroForm(null);
    try {
      const tentativas: [number, number][] = [
        [1080, 0.72],
        [800, 0.62],
        [640, 0.52],
        [480, 0.45],
      ];
      let resultadoFinal = '';
      for (const [dim, qual] of tentativas) {
        const comprimida = await comprimirImagemParaArmazenamento(file, dim, qual);
        if (comprimida && comprimida.length <= 500_000 && ehFotoBoletoSegura(comprimida)) {
          resultadoFinal = comprimida;
          break;
        }
      }

      if (!resultadoFinal) {
        setErroForm('A foto ficou muito pesada ou em formato inválido. Tente outra foto mais nítida do boleto.');
        return;
      }

      setFotoBoleto(resultadoFinal);
      setFotoBoletoNome(file.name ? file.name.slice(0, 120) : 'boleto.webp');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao processar a foto do boleto.';
      setErroForm(msg);
    } finally {
      setProcessandoFoto(false);
      e.target.value = '';
    }
  };

  const abrirNovoFormulario = (tipoInicial: TipoDespesaLoja = 'boleto') => {
    consultaSeqRef.current += 1;
    setConsultandoCodigo(false);
    setFeedbackLeitura(null);
    ultimoCodigoProcessadoRef.current = '';
    setEditandoDespesa(null);
    setTipo(tipoInicial);
    setDescricao('');
    setFornecedor('');
    setCategoria(tipoInicial === 'boleto' ? 'fornecedor_mercadoria' : 'aluguel');
    setValorInput('');
    setDataVencimento(obterDataLocalISO(new Date()));
    setDiasAvisoAntecipado(DIAS_AVISO_BOLETO_PADRAO);
    setQuantidadeParcelas(1);
    setFrequenciaParcelas('mensal');
    setModoValorParcela('dividir_total');
    setCodigoBoleto('');
    setNumeroDocumento('');
    setObservacao('');
    setFotoBoleto('');
    setFotoBoletoNome('');
    setJaPago(false);
    setFormaPagamentoForm(tipoInicial === 'boleto' ? 'boleto' : 'pix');
    setErroForm(null);
    setFormAberto(true);
  };

  const abrirEdicaoFormulario = (despesa: DespesaLoja) => {
    consultaSeqRef.current += 1;
    setConsultandoCodigo(false);
    setFeedbackLeitura(null);
    ultimoCodigoProcessadoRef.current = '';
    setEditandoDespesa(despesa);
    setTipo(despesa.tipo);
    setDescricao(despesa.descricao);
    setFornecedor(despesa.fornecedor || '');
    setCategoria(despesa.categoria || 'outros');
    setValorInput(Number(despesa.valor || 0).toFixed(2).replace('.', ','));
    setDataVencimento(despesa.dataVencimento || obterDataLocalISO(new Date()));
    setDiasAvisoAntecipado(Number(despesa.diasAvisoAntecipado ?? DIAS_AVISO_BOLETO_PADRAO) || 1);
    setQuantidadeParcelas(1);
    setCodigoBoleto(despesa.codigoBoleto || '');
    setNumeroDocumento(despesa.numeroDocumento || '');
    setObservacao(despesa.observacao || '');
    setFotoBoleto(ehFotoBoletoSegura(despesa.fotoBoleto) ? String(despesa.fotoBoleto) : '');
    setFotoBoletoNome(despesa.fotoBoletoNome || '');
    setJaPago(despesa.status === 'pago');
    setFormaPagamentoForm(
      despesa.formaPagamento || (despesa.tipo === 'boleto' ? 'boleto' : 'pix')
    );
    setErroForm(null);
    setFormAberto(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const descLimpa = descricao.trim();
    const valorNum = parseValorMonetario(valorInput);

    if (!descLimpa) {
      setErroForm('Informe a descrição da despesa ou boleto.');
      return;
    }
    if (valorNum <= 0) {
      setErroForm('Informe um valor maior que R$ 0,00.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataVencimento)) {
      setErroForm('Informe uma data de vencimento válida.');
      return;
    }

    setSalvando(true);
    setErroForm(null);
    try {
      const agora = Date.now();
      if (editandoDespesa) {
        const atualizada: DespesaLoja = {
          ...editandoDespesa,
          lojaId: editandoDespesa.lojaId || lojaId,
          tipo,
          descricao: descLimpa.slice(0, 200),
          categoria,
          valor: valorNum,
          dataVencimento,
          status: jaPago ? 'pago' : 'pendente',
          diasAvisoAntecipado,
          atualizadoEm: agora,
          ...(fornecedor.trim() ? { fornecedor: fornecedor.trim().slice(0, 150) } : {}),
          ...(codigoBoleto.trim() ? { codigoBoleto: codigoBoleto.trim().slice(0, 120) } : {}),
          ...(numeroDocumento.trim() ? { numeroDocumento: numeroDocumento.trim().slice(0, 80) } : {}),
          ...(ehFotoBoletoSegura(fotoBoleto)
            ? {
                fotoBoleto: fotoBoleto.trim(),
                ...(fotoBoletoNome.trim() ? { fotoBoletoNome: fotoBoletoNome.trim().slice(0, 120) } : {}),
              }
            : {}),
          ...(observacao.trim() ? { observacao: observacao.trim().slice(0, 500) } : {}),
          ...(jaPago
            ? {
                dataPagamento: editandoDespesa.dataPagamento || obterDataLocalISO(new Date()),
                formaPagamento: formaPagamentoForm,
                pagoPor: editandoDespesa.pagoPor || operadorNome || 'Operador',
              }
            : {}),
        };
        if (!fornecedor.trim()) delete atualizada.fornecedor;
        if (!codigoBoleto.trim()) delete atualizada.codigoBoleto;
        if (!numeroDocumento.trim()) delete atualizada.numeroDocumento;
        if (!ehFotoBoletoSegura(fotoBoleto)) {
          delete atualizada.fotoBoleto;
          delete atualizada.fotoBoletoNome;
        } else if (!fotoBoletoNome.trim()) {
          delete atualizada.fotoBoletoNome;
        }
        if (!observacao.trim()) delete atualizada.observacao;
        if (!jaPago) {
          delete atualizada.dataPagamento;
          delete atualizada.formaPagamento;
          delete atualizada.pagoPor;
        }
        await onSalvarDespesas([atualizada]);
      } else {
        const intervaloTipo = frequenciaParcelas === 'mensal' ? 'mensal' : 'dias';
        const intervaloDias = frequenciaParcelas === 'mensal' ? 30 : Number(frequenciaParcelas) || 30;
        const novas = gerarParcelasDespesa({
          lojaId,
          tipo,
          descricao: descLimpa,
          categoria,
          fornecedor,
          valorBase: valorNum,
          dataPrimeiroVencimento: dataVencimento,
          quantidadeParcelas,
          intervaloTipo,
          intervaloDias,
          modoValor: modoValorParcela,
          codigoBoleto,
          numeroDocumento,
          diasAvisoAntecipado,
          fotoBoleto,
          fotoBoletoNome,
          observacao,
          criadoPor: operadorNome || 'Operador',
          jaPago,
          formaPagamento: formaPagamentoForm,
          dataPagamento: obterDataLocalISO(new Date()),
          agoraMs: agora,
        });
        await onSalvarDespesas(novas);
      }

      setFormAberto(false);
      setEditandoDespesa(null);
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarBaixa = async () => {
    if (!despesaBaixando || salvando) return;
    setSalvando(true);
    try {
      const atualizada: DespesaLoja = {
        ...despesaBaixando,
        status: 'pago',
        dataPagamento: dataBaixa || obterDataLocalISO(new Date()),
        formaPagamento: formaBaixa,
        pagoPor: operadorNome || 'Operador',
        atualizadoEm: Date.now(),
      };
      await onSalvarDespesas([atualizada]);
      setDespesaBaixando(null);
    } catch (err: any) {
      alert(err?.message || 'Não foi possível dar baixa na despesa. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  const handleReabrirDespesa = async (despesa: DespesaLoja) => {
    if (salvando) return;
    setSalvando(true);
    try {
      const atualizada: DespesaLoja = {
        ...despesa,
        status: 'pendente',
        atualizadoEm: Date.now(),
      };
      delete atualizada.dataPagamento;
      delete atualizada.formaPagamento;
      delete atualizada.pagoPor;
      await onSalvarDespesas([atualizada]);
    } catch (err: any) {
      alert(err?.message || 'Não foi possível reabrir a despesa. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  const handleCopiarCodigo = async (despesa: DespesaLoja) => {
    const texto = String(despesa.codigoBoleto || '').trim();
    if (!texto) return;
    try {
      await navigator.clipboard?.writeText(texto);
      setCodigoCopiadoId(despesa.id);
      setTimeout(() => setCodigoCopiadoId(null), 2200);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      style={{ zIndex: 10050 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleFecharHierarquico();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CABEÇALHO */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  Despesas &amp; Boletos a Pagar
                </h3>
                {resumoAlertas.totalAlertas > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border inline-flex items-center gap-1 ${
                      resumoAlertas.temUrgente
                        ? 'bg-red-100 text-red-800 border-red-200'
                        : 'bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {resumoAlertas.totalAlertas}{' '}
                    {resumoAlertas.totalAlertas === 1 ? 'alerta ativo' : 'alertas ativos'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {nomeLoja} — avisos automáticos 1 dia antes, no vencimento e em atraso
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!formAberto && (
              <button
                type="button"
                onClick={() => abrirNovoFormulario('boleto')}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Lançar Boleto / Despesa</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleFecharHierarquico}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CORPO */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70">
          {/* FORMULÁRIO DE LANÇAMENTO / EDIÇÃO */}
          {formAberto ? (
            <form
              onSubmit={handleSubmitForm}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  {editandoDespesa ? (
                    <>
                      <Pencil className="w-4 h-4 text-sky-600" />
                      <span>Editar Lançamento</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>Novo Lançamento (Boleto ou Despesa)</span>
                    </>
                  )}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setFormAberto(false);
                    setEditandoDespesa(null);
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Voltar à lista
                </button>
              </div>

              {erroForm && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{erroForm}</span>
                </div>
              )}

              {/* Seletor Tipo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTipo('boleto');
                    if (!editandoDespesa) {
                      setCategoria('fornecedor_mercadoria');
                      setFormaPagamentoForm('boleto');
                    }
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    tipo === 'boleto'
                      ? 'border-amber-500 bg-amber-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-amber-600" />
                    <span>Boleto / Fornecedor (Compra a Prazo)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Boletos de distribuidoras, compras com prazo, parcelas e código de barras.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTipo('despesa');
                    if (!editandoDespesa) {
                      if (categoria === 'fornecedor_mercadoria') setCategoria('aluguel');
                      setFormaPagamentoForm('pix');
                    }
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    tipo === 'despesa'
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    <span>Despesa do Estabelecimento</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Aluguel, luz, água, internet, funcionários, impostos, manutenção e gastos gerais.
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Descrição *
                  </label>
                  <input
                    id="desp-descricao"
                    type="text"
                    maxLength={175}
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder={
                      tipo === 'boleto'
                        ? 'Ex: Pedido Ambev NF 4812 / Compra Bebidas a Prazo'
                        : 'Ex: Aluguel do Ponto / Conta de Energia'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fornecedor / Beneficiário
                  </label>
                  <input
                    id="desp-fornecedor"
                    type="text"
                    maxLength={150}
                    value={fornecedor}
                    onChange={(e) => setFornecedor(e.target.value)}
                    placeholder="Ex: Ambev, FEMSA, Enel, Proprietário..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Categoria *
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value as CategoriaDespesaLoja)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    {CATEGORIAS_DESPESA.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icone} {cat.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!editandoDespesa && quantidadeParcelas > 1 && modoValorParcela === 'dividir_total'
                      ? 'Valor Total a Dividir (R$) *'
                      : !editandoDespesa && quantidadeParcelas > 1
                      ? 'Valor de Cada Parcela (R$) *'
                      : 'Valor (R$) *'}
                  </label>
                  <input
                    id="desp-valor"
                    type="text"
                    inputMode="decimal"
                    value={valorInput}
                    onChange={(e) => setValorInput(e.target.value)}
                    placeholder="Ex: 1250,00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!editandoDespesa && quantidadeParcelas > 1
                      ? 'Vencimento da 1ª Parcela *'
                      : 'Data de Vencimento *'}
                  </label>
                  <input
                    type="date"
                    value={dataVencimento}
                    onChange={(e) => setDataVencimento(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Alerta na Tela Antes do Vencimento
                  </label>
                  <select
                    value={diasAvisoAntecipado}
                    onChange={(e) => setDiasAvisoAntecipado(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  >
                    <option value={1}>1 dia antes e no dia (Padrão)</option>
                    <option value={2}>2 dias antes até vencer</option>
                    <option value={3}>3 dias antes até vencer</option>
                    <option value={5}>5 dias antes até vencer</option>
                    <option value={7}>7 dias antes até vencer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nº Documento / Nota Fiscal
                  </label>
                  <input
                    id="desp-doc"
                    type="text"
                    maxLength={80}
                    value={numeroDocumento}
                    onChange={(e) => setNumeroDocumento(e.target.value)}
                    placeholder="Opcional (ex: NF 004512)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label
                      htmlFor="desp-codigo-boleto"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Linha Digitável / Código do Boleto ou Chave da Nota (opcional)
                    </label>
                    <span className="text-[10.5px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <ScanBarcode className="w-3 h-3" />
                      <span>Bipe com a máquina USB, use a câmera ou cole</span>
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="desp-codigo-boleto"
                      type="text"
                      maxLength={120}
                      value={codigoBoleto}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCodigoBoleto(val);
                        codigoBoletoRef.current = val;
                        const somenteDigitos = val.replace(/\D/g, '');
                        if (
                          somenteDigitos.length >= 44 &&
                          val.trim() !== ultimoCodigoProcessadoRef.current
                        ) {
                          void processarCodigoFinanceiro(val, 'colado');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (codigoBoleto.trim()) {
                            void processarCodigoFinanceiro(codigoBoleto, 'manual');
                          }
                        }
                      }}
                      placeholder="Bipe o código de barras do boleto, da conta ou a chave da NF-e para preencher"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                      {codigoBoleto.replace(/\D/g, '').length >= 20 && (
                        <button
                          type="button"
                          disabled={consultandoCodigo}
                          onClick={() => void processarCodigoFinanceiro(codigoBoleto, 'manual')}
                          className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {consultandoCodigo ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ScanBarcode className="w-3.5 h-3.5" />
                          )}
                          <span>Ler Código</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setCameraScannerAberta(true)}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        title="Ler código de barras ou QR da nota pela câmera"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Câmera</span>
                      </button>
                    </div>
                  </div>

                  {(consultandoCodigo || feedbackLeitura) && (
                    <div
                      className={`px-3 py-2 rounded-xl border text-[11.5px] font-bold flex items-start gap-2 ${
                        feedbackLeitura?.tipo === 'sucesso'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedbackLeitura?.tipo === 'erro'
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : 'bg-sky-50 border-sky-200 text-sky-900'
                      }`}
                    >
                      {consultandoCodigo ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin text-sky-700 mt-0.5" />
                      ) : feedbackLeitura?.tipo === 'sucesso' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 text-sky-700 mt-0.5" />
                      )}
                      <span className="leading-snug">{feedbackLeitura?.texto}</span>
                    </div>
                  )}
                </div>

                {/* ANEXO DA FOTO DO BOLETO / COMPROVANTE */}
                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <ImagePlus className="w-4 h-4 text-emerald-600" />
                        <span>Foto do Boleto / Comprovante (opcional)</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Anexe a foto do boleto físico ou print para conferir fácil direto no alerta da tela.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Tirar Foto</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          disabled={processandoFoto}
                          onChange={(e) => void handleSelecionarFotoBoleto(e)}
                        />
                      </label>

                      <label className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
                        <span>Escolher Imagem</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={processandoFoto}
                          onChange={(e) => void handleSelecionarFotoBoleto(e)}
                        />
                      </label>
                    </div>
                  </div>

                  {processandoFoto && (
                    <div className="text-xs font-bold text-slate-600 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                      <span>Otimizando e comprimindo imagem do boleto...</span>
                    </div>
                  )}

                  {ehFotoBoletoSegura(fotoBoleto) && (
                    <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-3 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          setFotoAmpliadaDespesa({
                            id: editandoDespesa?.id || 'preview_form',
                            lojaId,
                            tipo,
                            descricao: descricao.trim() || 'Foto do Boleto Anexada',
                            categoria,
                            fornecedor: fornecedor.trim() || undefined,
                            valor: parseValorMonetario(valorInput),
                            dataVencimento,
                            status: jaPago ? 'pago' : 'pendente',
                            codigoBoleto: codigoBoleto.trim() || undefined,
                            fotoBoleto,
                            fotoBoletoNome: fotoBoletoNome || 'boleto.webp',
                            criadoEm: Date.now(),
                            atualizadoEm: Date.now(),
                          })
                        }
                        className="relative group rounded-lg overflow-hidden border border-slate-200 w-20 h-20 bg-slate-100 shrink-0 cursor-pointer"
                        title="Clique para ampliar a foto do boleto"
                      >
                        <img
                          src={fotoBoleto}
                          alt="Prévia do boleto"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                          <ZoomIn className="w-5 h-5" />
                        </span>
                      </button>

                      <div className="flex-1 min-w-[160px] space-y-1">
                        <div className="text-xs font-black text-slate-800 truncate">
                          {fotoBoletoNome || 'Foto do boleto anexada'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Tamanho otimizado: <b>{calcularTamanhoImagemKB(fotoBoleto)} KB</b>
                        </div>
                        {!editandoDespesa && quantidadeParcelas > 1 && (
                          <div className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                            Em parcelamentos, esta foto fica na 1ª parcela. Depois você pode editar cada parcela para anexar sua folha.
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setFotoAmpliadaDespesa({
                              id: editandoDespesa?.id || 'preview_form',
                              lojaId,
                              tipo,
                              descricao: descricao.trim() || 'Foto do Boleto Anexada',
                              categoria,
                              fornecedor: fornecedor.trim() || undefined,
                              valor: parseValorMonetario(valorInput),
                              dataVencimento,
                              status: jaPago ? 'pago' : 'pendente',
                              codigoBoleto: codigoBoleto.trim() || undefined,
                              fotoBoleto,
                              fotoBoletoNome: fotoBoletoNome || 'boleto.webp',
                              criadoEm: Date.now(),
                              atualizadoEm: Date.now(),
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Ampliar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFotoBoleto('');
                            setFotoBoletoNome('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Parcelamento para compras a prazo (somente ao cadastrar) */}
              {!editandoDespesa && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
                  <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-700" />
                    <span>Parcelamento / Compra com Prazo (opcional)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Parcelas:
                      </label>
                      <select
                        value={quantidadeParcelas}
                        onChange={(e) => {
                          const q = Number(e.target.value) || 1;
                          setQuantidadeParcelas(q);
                          if (q > 1) setJaPago(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                      >
                        <option value={1}>1x (Único)</option>
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 18, 24].map((n) => (
                          <option key={n} value={n}>
                            {n}x parcelas
                          </option>
                        ))}
                      </select>
                    </div>

                    {quantidadeParcelas > 1 && (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Intervalo:
                          </label>
                          <select
                            value={frequenciaParcelas}
                            onChange={(e) => setFrequenciaParcelas(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          >
                            <option value="mensal">Todo mês (mesmo dia)</option>
                            <option value="7">A cada 7 dias (semanal)</option>
                            <option value="14">A cada 14 dias (quinzenal)</option>
                            <option value="15">A cada 15 dias</option>
                            <option value="28">A cada 28 dias</option>
                            <option value="30">A cada 30 dias</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Valor informado é:
                          </label>
                          <select
                            value={modoValorParcela}
                            onChange={(e) =>
                              setModoValorParcela(
                                e.target.value as 'dividir_total' | 'valor_por_parcela'
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          >
                            <option value="dividir_total">Total (dividir em {quantidadeParcelas}x)</option>
                            <option value="valor_por_parcela">Valor de cada parcela</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>

                  {previewParcelas.length > 1 && (
                    <div className="bg-white rounded-xl border border-amber-200 p-2.5 space-y-1">
                      <div className="text-[11px] font-extrabold text-slate-700">
                        Prévia dos {previewParcelas.length} boletos/parcelas que serão criados:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {previewParcelas.slice(0, 6).map((p) => (
                          <span
                            key={p.id}
                            className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-900"
                          >
                            {p.parcelaAtual}/{p.totalParcelas}: {formatarDataBR(p.dataVencimento)} •{' '}
                            {formatarMoeda(p.valor)}
                          </span>
                        ))}
                        {previewParcelas.length > 6 && (
                          <span className="text-[10.5px] font-bold text-slate-500 self-center">
                            +{previewParcelas.length - 6} parcelas...
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
                <textarea
                  id="desp-obs"
                  rows={2}
                  maxLength={500}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Detalhes adicionais sobre o pagamento ou entrega..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
                />
              </div>

              {(editandoDespesa || quantidadeParcelas === 1) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3 flex-wrap">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jaPago}
                      onChange={(e) => setJaPago(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>Já está pago (lançar como quitado)</span>
                  </label>
                  {jaPago && (
                    <select
                      value={formaPagamentoForm}
                      onChange={(e) => setFormaPagamentoForm(e.target.value as FormaPagamentoDespesa)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    >
                      {FORMAS_PAGAMENTO_DESPESA.map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.rotulo}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => {
                    setFormAberto(false);
                    setEditandoDespesa(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                >
                  {salvando
                    ? 'Salvando...'
                    : editandoDespesa
                    ? 'Salvar Alterações'
                    : quantidadeParcelas > 1
                    ? `Salvar ${quantidadeParcelas} Parcelas`
                    : 'Salvar Lançamento'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* 4 CARDS DE RESUMO CLICÁVEIS */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFiltroStatus(filtroStatus === 'alertas' ? 'todos' : 'alertas')}
                  className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                    resumoFinanceiro.qtdVencido > 0
                      ? 'bg-red-50 border-red-200 hover:border-red-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-red-700">
                    Vencidos ({resumoFinanceiro.qtdVencido})
                  </div>
                  <div className="text-base sm:text-lg font-black text-red-700 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalVencido)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('alertas')}
                  className={`text-left p-3 rounded-2xl border transition cursor-pointer ${
                    resumoFinanceiro.qtdVenceHojeOuAmanha > 0
                      ? 'bg-amber-50 border-amber-200 hover:border-amber-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-amber-800">
                    Hoje / Amanhã ({resumoFinanceiro.qtdVenceHojeOuAmanha})
                  </div>
                  <div className="text-base sm:text-lg font-black text-amber-800 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalVenceHojeOuAmanha)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('pendentes')}
                  className="text-left p-3 rounded-2xl border bg-white border-slate-200 hover:border-sky-300 transition cursor-pointer"
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-sky-700">
                    Em Aberto ({resumoFinanceiro.qtdPendente})
                  </div>
                  <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalPendente)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroStatus('pagos')}
                  className="text-left p-3 rounded-2xl border bg-emerald-50/70 border-emerald-200 hover:border-emerald-300 transition cursor-pointer"
                >
                  <div className="text-[10.5px] font-extrabold uppercase text-emerald-700">
                    Pago no Mês ({resumoFinanceiro.qtdPagoMes})
                  </div>
                  <div className="text-base sm:text-lg font-black text-emerald-800 mt-0.5">
                    {formatarMoeda(resumoFinanceiro.totalPagoMes)}
                  </div>
                </button>
              </div>

              {/* BARRA DE FILTROS */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Buscar despesa, fornecedor, NF ou boleto..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <select
                    value={filtroTipo}
                    onChange={(e) => setFiltroTipo(e.target.value as 'todos' | TipoDespesaLoja)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <option value="todos">Boletos e Despesas</option>
                    <option value="boleto">Somente Boletos</option>
                    <option value="despesa">Somente Despesas</option>
                  </select>

                  <select
                    value={filtroMes}
                    onChange={(e) => setFiltroMes(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <option value="todos">Todos os meses</option>
                    {mesesDisponiveis.map((m) => (
                      <option key={m} value={m}>
                        {m.split('-').reverse().join('/')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      {
                        id: 'alertas',
                        label: `Alertas (${resumoAlertas.totalAlertas})`,
                      },
                      { id: 'pendentes', label: `Pendentes (${resumoFinanceiro.qtdPendente})` },
                      { id: 'pagos', label: 'Pagos' },
                    ] as const
                  ).map((aba) => {
                    const ativa = filtroStatus === aba.id;
                    return (
                      <button
                        key={aba.id}
                        type="button"
                        onClick={() => setFiltroStatus(aba.id)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold transition cursor-pointer ${
                          ativa
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {aba.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LISTA DE BOLETOS E DESPESAS */}
              {despesasFiltradas.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
                  <Wallet className="w-10 h-10 text-slate-300 mx-auto" />
                  <div className="text-sm font-black text-slate-800">
                    Nenhum boleto ou despesa encontrado neste filtro
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Cadastre seus boletos de mercadoria a prazo e despesas mensais aqui. Quando faltar 1 dia
                    ou no dia do vencimento, um aviso aparecerá na tela do PDV igual ao dos produtos vencidos.
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => abrirNovoFormulario('boleto')}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                    >
                      + Cadastrar Boleto a Prazo
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirNovoFormulario('despesa')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      + Cadastrar Despesa da Loja
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {despesasFiltradas.map(({ despesa, aval }) => {
                    const urgenteVermelho =
                      aval.statusVisual === 'vencido' || aval.statusVisual === 'vence_hoje';
                    const alertaAmarelo =
                      aval.statusVisual === 'vence_amanha' || aval.statusVisual === 'vencendo_em_breve';
                    const estaPago = despesa.status === 'pago';

                    const bordaCard = estaPago
                      ? 'border-emerald-200 bg-white/85'
                      : urgenteVermelho
                      ? 'border-red-300 bg-red-50/40'
                      : alertaAmarelo
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white';

                    const badgeStatusClass = estaPago
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : urgenteVermelho
                      ? 'bg-red-100 text-red-800 border-red-200'
                      : alertaAmarelo
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <div
                        key={despesa.id}
                        className={`rounded-2xl border p-3.5 shadow-2xs flex flex-col gap-2.5 ${bordaCard}`}
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                  despesa.tipo === 'boleto'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-sky-100 text-sky-900'
                                }`}
                              >
                                {despesa.tipo === 'boleto' ? 'Boleto' : 'Despesa'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                                {obterRotuloCategoriaDespesa(despesa.categoria)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeStatusClass}`}
                              >
                                {aval.rotulo}
                              </span>
                            </div>

                            <div className="text-sm font-black text-slate-900 break-words">
                              {despesa.descricao}
                            </div>

                            <div className="text-[11.5px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                              <span>
                                Vencimento: <b>{formatarDataBR(despesa.dataVencimento)}</b>
                              </span>
                              {despesa.fornecedor && (
                                <span>
                                  Fornecedor: <b>{despesa.fornecedor}</b>
                                </span>
                              )}
                              {despesa.numeroDocumento && (
                                <span>
                                  Doc/NF: <b>{despesa.numeroDocumento}</b>
                                </span>
                              )}
                              {estaPago && despesa.dataPagamento && (
                                <span className="text-emerald-700 font-bold">
                                  ✓ Pago em {formatarDataBR(despesa.dataPagamento)} •{' '}
                                  {obterRotuloFormaPagamentoDespesa(despesa.formaPagamento)}
                                </span>
                              )}
                            </div>

                            {despesa.observacao && (
                              <div className="text-[11px] text-slate-500 italic">
                                {despesa.observacao}
                              </div>
                            )}
                          </div>

                          <div className="flex items-start gap-2.5 shrink-0">
                            {ehFotoBoletoSegura(despesa.fotoBoleto) && (
                              <button
                                type="button"
                                onClick={() => setFotoAmpliadaDespesa(despesa)}
                                className="relative group w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                                title="Clique para ver a foto do boleto ampliada"
                              >
                                <img
                                  src={despesa.fotoBoleto}
                                  alt={`Boleto ${despesa.descricao}`}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-slate-900/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                                  <ZoomIn className="w-4 h-4" />
                                </span>
                              </button>
                            )}

                            <div className="text-right">
                              <div className="text-base sm:text-lg font-black text-slate-900">
                                {formatarMoeda(despesa.valor)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {despesa.codigoBoleto && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-700 truncate">
                              {despesa.codigoBoleto}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopiarCodigo(despesa)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10.5px] font-extrabold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {codigoCopiadoId === despesa.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{codigoCopiadoId === despesa.id ? 'Copiado!' : 'Copiar Boleto'}</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-1.5 flex-wrap pt-1 border-t border-slate-100">
                          {ehFotoBoletoSegura(despesa.fotoBoleto) && (
                            <button
                              type="button"
                              onClick={() => setFotoAmpliadaDespesa(despesa)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>Ver Foto</span>
                            </button>
                          )}
                          {!estaPago ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDespesaBaixando(despesa);
                                setFormaBaixa(
                                  despesa.formaPagamento ||
                                    (despesa.tipo === 'boleto' ? 'boleto' : 'pix')
                                );
                                setDataBaixa(obterDataLocalISO(new Date()));
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Dar Baixa (Pago)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleReabrirDespesa(despesa)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reabrir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => abrirEdicaoFormulario(despesa)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Editar</span>
                          </button>

                          {podeExcluir && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Excluir "${despesa.descricao}" (${formatarMoeda(despesa.valor)})?`
                                  )
                                ) {
                                  void onExcluirDespesa(despesa.id);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Excluir</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* SUBMODAL DE CONFIRMAÇÃO DE PAGAMENTO / BAIXA */}
        {despesaBaixando && (
          <div
            className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-3"
            style={{ zIndex: 10060 }}
            onClick={() => setDespesaBaixando(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Confirmar Pagamento</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setDespesaBaixando(null)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-black text-slate-900">{despesaBaixando.descricao}</div>
                <div className="text-slate-600">
                  Valor: <b className="text-slate-900">{formatarMoeda(despesaBaixando.valor)}</b> •
                  Venc.: <b>{formatarDataBR(despesaBaixando.dataVencimento)}</b>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Forma de Pagamento:
                  </label>
                  <select
                    value={formaBaixa}
                    onChange={(e) => setFormaBaixa(e.target.value as FormaPagamentoDespesa)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    {FORMAS_PAGAMENTO_DESPESA.map((fp) => (
                      <option key={fp.id} value={fp.id}>
                        {fp.rotulo}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Data do Pagamento:
                  </label>
                  <input
                    type="date"
                    value={dataBaixa}
                    onChange={(e) => setDataBaixa(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDespesaBaixando(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmarBaixa()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                >
                  Confirmar Pagamento
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL LIGHTBOX: FOTO DO BOLETO AMPLIADA */}
        {fotoAmpliadaDespesa && ehFotoBoletoSegura(fotoAmpliadaDespesa.fotoBoleto) && (
          <div
            className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4"
            style={{ zIndex: 10070 }}
            onClick={() => setFotoAmpliadaDespesa(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 truncate">
                    {fotoAmpliadaDespesa.descricao}
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-x-3">
                    {fotoAmpliadaDespesa.fornecedor && (
                      <span>
                        Fornecedor: <b>{fotoAmpliadaDespesa.fornecedor}</b>
                      </span>
                    )}
                    {fotoAmpliadaDespesa.valor > 0 && (
                      <span>
                        Valor: <b>{formatarMoeda(fotoAmpliadaDespesa.valor)}</b>
                      </span>
                    )}
                    {fotoAmpliadaDespesa.dataVencimento && (
                      <span>
                        Vencimento: <b>{formatarDataBR(fotoAmpliadaDespesa.dataVencimento)}</b>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFotoAmpliadaDespesa(null)}
                  className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer shrink-0"
                  aria-label="Fechar imagem"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-auto bg-slate-900/95 p-3 flex items-center justify-center">
                <img
                  src={fotoAmpliadaDespesa.fotoBoleto}
                  alt={`Foto ${fotoAmpliadaDespesa.descricao}`}
                  className="max-w-full max-h-[68vh] object-contain rounded-lg shadow-lg bg-white"
                />
              </div>

              <div className="px-4 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-2 flex-wrap">
                <div className="text-[11px] text-slate-500 truncate max-w-xs">
                  {fotoAmpliadaDespesa.fotoBoletoNome || 'Imagem do boleto'}
                </div>
                <div className="flex items-center gap-2">
                  {fotoAmpliadaDespesa.codigoBoleto && (
                    <button
                      type="button"
                      onClick={() => void handleCopiarCodigo(fotoAmpliadaDespesa)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {codigoCopiadoId === fotoAmpliadaDespesa.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {codigoCopiadoId === fotoAmpliadaDespesa.id
                          ? 'Código Copiado!'
                          : 'Copiar Código'}
                      </span>
                    </button>
                  )}

                  <a
                    href={fotoAmpliadaDespesa.fotoBoleto}
                    download={fotoAmpliadaDespesa.fotoBoletoNome || 'boleto.webp'}
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Foto</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL DE CÂMERA: LEITOR DE CÓDIGO DE BARRAS DE BOLETO / CHAVE NF-E */}
        {cameraScannerAberta && (
          <div
            className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4"
            style={{ zIndex: 10075 }}
            onClick={() => {
              setCameraScannerAberta(false);
              encerrarStreamScanner();
            }}
          >
            <div
              className="bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-2xl w-full max-w-lg overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ScanBarcode className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h4 className="text-sm font-black">Leitor de Boleto / Nota Fiscal</h4>
                    <p className="text-[11px] text-slate-400">
                      Aponte para o código de barras do boleto, da conta ou QR/código da NF-e
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCameraScannerAberta(false);
                    encerrarStreamScanner();
                  }}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  aria-label="Fechar câmera"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden">
                <video
                  ref={videoScannerRef}
                  muted
                  playsInline
                  autoPlay
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 h-24 rounded-xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] flex items-center justify-center">
                  <div className="w-full h-0.5 bg-red-500/80" />
                </div>
              </div>

              {erroCameraScanner && (
                <div className="px-4 py-2.5 bg-red-950/90 border-t border-red-800 text-xs font-bold text-red-200">
                  ⚠️ {erroCameraScanner}
                </div>
              )}

              <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const novoEstado = !lanternaScannerAtiva;
                    const ok = await alternarLanternaCamera(streamScannerRef.current, novoEstado);
                    if (ok) setLanternaScannerAtiva(novoEstado);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    lanternaScannerAtiva
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  <span>{lanternaScannerAtiva ? 'Lanterna Ligada' : 'Lanterna'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCameraScannerAberta(false);
                    encerrarStreamScanner();
                  }}
                  className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
