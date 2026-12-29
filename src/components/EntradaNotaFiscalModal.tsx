import React, { useState, useRef, useEffect } from 'react';
import { correspondeBusca } from '../utils/buscaUtils';
import { ItemEstoque, ProdutoCatalogo, Supermercado } from '../types';
import { BrowserMultiFormatReader } from '@zxing/library';
import {
  obterStreamCameraOtimizado,
  prepararVideoElement,
  criarLeitorZXing,
  capturarRecorteCentroVideo,
  decodificarCanvasComRotacao,
  alternarLanternaCamera,
} from '../lib/barcodeScanner';
import { tocarBeepCaixa } from '../lib/soundUtils';
import { obterDataLocalISO } from '../lib/dateUtils';
import {
  decodificarChaveNotaFiscal,
  extrairTextoDePDFArrayBuffer,
  parseTextoNotaFiscal,
  MAPA_UF_BRASIL,
} from '../lib/pdfInvoiceParser';
import {
  buscarProdutoCatalogoFirestore,
} from '../lib/firestoreSync';
import {
  consultarSI5GlobalCascata,
  consultarProdutoBomJawaKitPorCodigo,
} from '../lib/bomJawaKitApi';
import {
  localizarProdutoExistenteParaNota,
  calcularPrecificacaoInicialItemNota,
  sanitizarEntradaDecimal,
  parseEntradaDecimal,
  formatarValorNumericoCampo,
  OrigemEnriquecimentoNota,
  isEanConsultavelNota,
  buscarOpenFoodFactsPorEAN,
  enriquecerListaEansNota,
  aplicarEnriquecimentoEmItemNota,
} from '../lib/entradaNotaFiscalUtils';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';

export interface ItemNotaProcessado {
  id: string;
  nItem: number;
  cProd: string;
  cEAN: string;
  xProd: string;
  nomeOriginalNota?: string;
  ncm: string;
  uCom: string;
  qCom: number;
  vUnCom: number;
  vProd: number;
  marca?: string;
  categoria?: string;
  foto?: string;
  origemEnriquecimento?: OrigemEnriquecimentoNota;
  fonteEnriquecimento?: string;
  buscandoDadosExternos?: boolean;
  produtoExistente?: ItemEstoque;
  saldoEstoqueAtual?: number;
  precoVendaEstoqueOriginal?: number;
  precoMantidoDoEstoque?: boolean;
  selecionado: boolean;
  quantidadeEntrada: number;
  precoCustoFinal: number;
  margemLucroPorcentagem: number;
  precoVendaSugerido: number;
}

const MiniaturaProdutoNota: React.FC<{ src?: string; alt: string }> = ({ src, alt }) => {
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
  }, [src]);

  if (!src || falhou) return null;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFalhou(true)}
      style={{
        width: '34px',
        height: '34px',
        borderRadius: '6px',
        objectFit: 'contain',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        flexShrink: 0,
      }}
    />
  );
};

interface CampoNumericoEditavelProps {
  valor: number;
  onAlterar: (novoValor: number) => void;
  casasDecimais?: number;
  permitirNegativo?: boolean;
  placeholder?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

const CampoNumericoEditavel: React.FC<CampoNumericoEditavelProps> = ({
  valor,
  onAlterar,
  casasDecimais,
  permitirNegativo = false,
  placeholder,
  style,
  ariaLabel,
}) => {
  const [focado, setFocado] = useState(false);
  const [texto, setTexto] = useState(() => formatarValorNumericoCampo(valor, casasDecimais));

  useEffect(() => {
    if (!focado) {
      setTexto(formatarValorNumericoCampo(valor, casasDecimais));
    }
  }, [valor, casasDecimais, focado]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={texto}
      onFocus={() => {
        setFocado(true);
        if (valor === 0) {
          setTexto('');
        }
      }}
      onChange={(e) => {
        const sanitizado = sanitizarEntradaDecimal(e.target.value, permitirNegativo);
        setTexto(sanitizado);
        const parsed = parseEntradaDecimal(sanitizado, permitirNegativo);
        onAlterar(parsed ?? 0);
      }}
      onBlur={() => {
        setFocado(false);
        const parsed = parseEntradaDecimal(texto, permitirNegativo);
        const finalVal = parsed ?? 0;
        if (parsed === null || Math.abs(finalVal - valor) > 1e-9) {
          onAlterar(finalVal);
        }
        setTexto(formatarValorNumericoCampo(finalVal, casasDecimais));
      }}
      style={style}
    />
  );
};

export interface DadosNotaFiscal {
  numeroNF: string;
  serie: string;
  dataEmissao: string;
  chaveAcesso: string;
  fornecedorNome: string;
  fornecedorCNPJ: string;
  fornecedorUF: string;
  valorTotalNF: number;
  valorProdutos: number;
  origem: 'xml_upload' | 'xml_colado' | 'chave_acesso' | 'manual';
  itens: ItemNotaProcessado[];
}

interface EntradaNotaFiscalModalProps {
  visivel: boolean;
  onFechar: () => void;
  lojaAtual: Supermercado | null;
  estoque: ItemEstoque[];
  catalogoGlobal?: ProdutoCatalogo[];
  onConfirmarEntradaEstoque: (
    itensEntrada: {
      codigo: string;
      codigo_barras?: string;
      nome: string;
      quantidadeEntrada: number;
      precoCusto: number;
      precoVenda: number;
      ncm?: string;
      uCom?: string;
      lote?: string;
      validade?: string;
      marca?: string;
      categoria?: string;
      foto?: string;
      origemEnriquecimento?: OrigemEnriquecimentoNota;
      produtoExistente?: ItemEstoque;
    }[],
    dadosNF: {
      numeroNF: string;
      fornecedorNome: string;
      chaveAcesso: string;
      dataEmissao: string;
      valorTotal: number;
    }
  ) => Promise<boolean | void> | boolean | void;
}

export function decodificarChaveAcessoNFe(chaveLimpa: string) {
  return decodificarChaveNotaFiscal(chaveLimpa);
}

export const EntradaNotaFiscalModal: React.FC<EntradaNotaFiscalModalProps> = ({
  visivel,
  onFechar,
  lojaAtual,
  estoque = [],
  catalogoGlobal = [],
  onConfirmarEntradaEstoque,
}) => {
  // Abas de entrada
  const [abaAtiva, setAbaAtiva] = useState<'chave' | 'arquivo' | 'colar'>('chave');
  const [etapa, setEtapa] = useState<'upload' | 'revisao' | 'sucesso'>('upload');

  // Estados de entrada
  const [chaveDigitada, setChaveDigitada] = useState<string>('');
  const [xmlTextoColado, setXmlTextoColado] = useState<string>('');
  const [carregando, setCarregando] = useState(false);
  const [erroMsg, setErroMsg] = useState<string | null>(null);
  const [statusConsultaChave, setStatusConsultaChave] = useState<string | null>(null);

  // Câmera para leitura da Chave da Nota Fiscal
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [cameraCarregando, setCameraCarregando] = useState(false);
  const [lanternaAtiva, setLanternaAtiva] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const frameScanIntervalRef = useRef<any>(null);

  // Dados da nota processada
  const [dadosNota, setDadosNota] = useState<DadosNotaFiscal | null>(null);
  const [margemPadraoGlobal, setMargemPadraoGlobal] = useState<number>(35);
  const [resumoSucesso, setResumoSucesso] = useState<{ atualizados: number; novos: number; totalItens: number } | null>(null);

  // Enriquecimento assíncrono de produtos novos via Catálogo Global / Banco / APIs
  const [enriquecendoProgresso, setEnriquecendoProgresso] = useState<{ atual: number; total: number } | null>(null);
  const enriquecimentoRunIdRef = useRef(0);
  const montadoRef = useRef(true);
  const processarChaveAcessoRef = useRef<(chaveRaw: string) => Promise<void> | void>(() => {});

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  // Adicionar produto avulso à nota em revisão
  const [buscaProdAvulso, setBuscaProdAvulso] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cancelarEnriquecimento = () => {
    enriquecimentoRunIdRef.current += 1;
    setEnriquecendoProgresso(null);
  };

  const iniciarEnriquecimentoItensNovos = async (itens: ItemNotaProcessado[]) => {
    const eansUnicos = Array.from(
      new Set(
        itens
          .filter((it) => !it.produtoExistente && isEanConsultavelNota(it.cEAN))
          .map((it) => it.cEAN.trim().replace(/\D/g, ''))
      )
    );

    if (eansUnicos.length === 0) {
      cancelarEnriquecimento();
      return;
    }

    const runId = ++enriquecimentoRunIdRef.current;
    setEnriquecendoProgresso({ atual: 0, total: eansUnicos.length });

    const buscarApisExternas = async (ean: string) => {
      try {
        const resSI5 = await consultarSI5GlobalCascata(ean);
        if (resSI5 && (resSI5.nomeProduto || resSI5.fotoUrl || resSI5.marca || resSI5.categoria)) {
          return resSI5;
        }
      } catch {}

      try {
        const resBomJawa = await consultarProdutoBomJawaKitPorCodigo(ean);
        if (
          resBomJawa &&
          (resBomJawa.nomeProduto || resBomJawa.fotoUrl || resBomJawa.marca || resBomJawa.categoria)
        ) {
          return resBomJawa;
        }
      } catch {}

      try {
        const resOff = await buscarOpenFoodFactsPorEAN(ean);
        if (resOff && (resOff.nomeProduto || resOff.fotoUrl || resOff.marca || resOff.categoria)) {
          return resOff;
        }
      } catch {}

      return null;
    };

    try {
      await enriquecerListaEansNota(
        eansUnicos,
        {
          catalogoLocal: catalogoGlobal,
          buscarCatalogoBanco: buscarProdutoCatalogoFirestore,
          buscarApisExternas,
        },
        {
          concorrencia: 3,
          deveCancelar: () => enriquecimentoRunIdRef.current !== runId,
          onProgresso: (eanResolvido, dados, concluidos, total) => {
            if (enriquecimentoRunIdRef.current !== runId) return;
            setEnriquecendoProgresso(concluidos < total ? { atual: concluidos, total } : null);
            setDadosNota((prev) => {
              if (!prev) return prev;
              let alterou = false;
              const novosItens = prev.itens.map((it) => {
                const eanItem = String(it.cEAN || '').trim().replace(/\D/g, '');
                if (eanItem !== eanResolvido) return it;
                alterou = true;
                return aplicarEnriquecimentoEmItemNota(it, dados);
              });
              return alterou ? { ...prev, itens: novosItens } : prev;
            });
          },
        }
      );
    } finally {
      if (enriquecimentoRunIdRef.current === runId) {
        setEnriquecendoProgresso(null);
      }
    }
  };

  // Formatação visual da chave a cada 4 dígitos (até 50 dígitos)
  const formatarChaveVisual = (str: string) => {
    const limpo = str.replace(/\D/g, '').slice(0, 50);
    return limpo.replace(/(\d{4})/g, '$1 ').trim();
  };

  // Ciclo da câmera
  const pararCamera = () => {
    if (frameScanIntervalRef.current) {
      clearInterval(frameScanIntervalRef.current);
      frameScanIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {}
      });
      mediaStreamRef.current = null;
    }
    if (codeReaderRef.current) {
      try {
        codeReaderRef.current.reset();
      } catch (e) {}
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch (e) {}
    }
    setLanternaAtiva(false);
    setCameraCarregando(false);
    setCameraAtiva(false);
  };

  const iniciarCameraLeituraDanfe = async () => {
    setCameraAtiva(true);
    setCameraCarregando(true);
    setErroMsg(null);

    try {
      const stream = await obterStreamCameraOtimizado('environment');
      mediaStreamRef.current = stream;

      if (videoRef.current) {
        await prepararVideoElement(videoRef.current, stream);
      }
      setCameraCarregando(false);

      const onDetect = (rawText: string) => {
        if (!rawText) return;
        const limpo = rawText.replace(/\D/g, '');
        if (limpo.length === 44 || limpo.length === 50) {
          tocarBeepCaixa();
          setChaveDigitada(limpo);
          pararCamera();
          void processarChaveAcessoRef.current(limpo);
        }
      };

      if (!codeReaderRef.current) {
        codeReaderRef.current = criarLeitorZXing();
      }

      if (videoRef.current) {
        try {
          const decodePromise = codeReaderRef.current.decodeFromVideoElementContinuously(
            videoRef.current,
            (result: any) => {
              if (result) {
                const txt = result.getText();
                if (txt) onDetect(txt);
              }
            }
          );
          if (decodePromise && typeof decodePromise.catch === 'function') {
            decodePromise.catch(() => {});
          }
        } catch (e) {}
      }

      frameScanIntervalRef.current = setInterval(() => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const cropCanvas = capturarRecorteCentroVideo(videoRef.current);
          if (cropCanvas) {
            const cod = decodificarCanvasComRotacao(cropCanvas);
            if (cod) onDetect(cod);
          }
        } catch (e) {}
      }, 140);
    } catch (err) {
      setCameraCarregando(false);
      setCameraAtiva(false);
      setErroMsg('Não foi possível abrir a câmera. Digite a chave de 44 dígitos no campo abaixo.');
    }
  };

  const alternarLanterna = async () => {
    if (!mediaStreamRef.current) return;
    const novoStatus = !lanternaAtiva;
    const ok = await alternarLanternaCamera(mediaStreamRef.current, novoStatus);
    if (ok) setLanternaAtiva(novoStatus);
  };

  useEffect(() => {
    if (!visivel) {
      cancelarEnriquecimento();
    }
  }, [visivel]);

  useEffect(() => {
    return () => {
      enriquecimentoRunIdRef.current += 1;
      pararCamera();
    };
  }, []);

  // Parser robusto de XML de NF-e da SEFAZ
  const processarTextoXML = (conteudoXML: string, origem: 'xml_upload' | 'xml_colado' | 'chave_acesso' = 'xml_upload') => {
    try {
      setCarregando(true);
      setErroMsg(null);

      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(conteudoXML, 'application/xml');

      const parseError = xmlDoc.getElementsByTagName('parsererror');
      if (parseError.length > 0) {
        throw new Error('O texto fornecido não é um XML válido ou está corrompido.');
      }

      const getElementsLocal = (parent: Document | Element, tagName: string): Element[] => {
        const ns = Array.from(parent.getElementsByTagNameNS('*', tagName));
        return ns.length > 0 ? ns : Array.from(parent.getElementsByTagName(tagName));
      };

      const ide = getElementsLocal(xmlDoc, 'ide')[0];
      const emit = getElementsLocal(xmlDoc, 'emit')[0];
      const total = getElementsLocal(xmlDoc, 'total')[0];
      const infNFe = getElementsLocal(xmlDoc, 'infNFe')[0];

      if (!ide || !emit) {
        throw new Error('Este arquivo XML não possui a estrutura padrão de NF-e (Nota Fiscal Eletrônica).');
      }

      const getTagTexto = (parent: Element | null, tagName: string): string => {
        if (!parent) return '';
        const el = getElementsLocal(parent, tagName)[0];
        return el ? el.textContent?.trim() || '' : '';
      };

      const numeroNF = getTagTexto(ide, 'nNF');
      const serie = getTagTexto(ide, 'serie');
      const dhEmiRaw = getTagTexto(ide, 'dhEmi') || getTagTexto(ide, 'dEmi');
      const dataEmissao = dhEmiRaw ? dhEmiRaw.slice(0, 10) : obterDataLocalISO();
      const chaveAcesso = (infNFe?.getAttribute('Id') || getTagTexto(xmlDoc.documentElement, 'chNFe') || '').replace(/\D/g, '');

      const fornecedorNome = getTagTexto(emit, 'xNome') || getTagTexto(emit, 'xFant') || 'Fornecedor Desconhecido';
      const fornecedorCNPJ = getTagTexto(emit, 'CNPJ') || getTagTexto(emit, 'CPF');
      const fornecedorUF = getTagTexto(emit, 'UF');

      const valorTotalNF = parseFloat(getTagTexto(total, 'vNF')) || 0;
      const valorProdutos = parseFloat(getTagTexto(total, 'vProd')) || 0;

      const detList = getElementsLocal(xmlDoc, 'det');
      if (detList.length === 0) {
        throw new Error('Nenhum produto foi encontrado no corpo deste XML.');
      }

      const itensProcessados: ItemNotaProcessado[] = detList.map((det, index) => {
        const prod = getElementsLocal(det, 'prod')[0];
        const cProd = getTagTexto(prod, 'cProd');
        const cEANRaw = getTagTexto(prod, 'cEAN');
        const cEANTribRaw = getTagTexto(prod, 'cEANTrib');
        const xProd = getTagTexto(prod, 'xProd');
        const ncm = getTagTexto(prod, 'NCM');
        const uCom = getTagTexto(prod, 'uCom') || 'UN';
        const qCom = parseFloat(getTagTexto(prod, 'qCom')) || 1;
        const vUnCom = parseFloat(getTagTexto(prod, 'vUnCom')) || 0;
        const vProd = parseFloat(getTagTexto(prod, 'vProd')) || (qCom * vUnCom);
        const vDesc = parseFloat(getTagTexto(prod, 'vDesc')) || 0;
        const vFrete = parseFloat(getTagTexto(prod, 'vFrete')) || 0;
        const vSeg = parseFloat(getTagTexto(prod, 'vSeg')) || 0;
        const vOutro = parseFloat(getTagTexto(prod, 'vOutro')) || 0;
        const imposto = getElementsLocal(det, 'imposto')[0];
        const vIPI = parseFloat(getTagTexto(imposto, 'vIPI')) || 0;
        const vICMSST = parseFloat(getTagTexto(imposto, 'vICMSST')) || 0;
        const vFCPST = parseFloat(getTagTexto(imposto, 'vFCPST')) || 0;
        const custoTotalLiquido = Math.max(0, vProd - vDesc + vFrete + vSeg + vOutro + vIPI + vICMSST + vFCPST);
        const custoUnitarioReal = qCom > 0 ? Number((custoTotalLiquido / qCom).toFixed(4)) : vUnCom;

        const rastro = getElementsLocal(prod, 'rastro')[0];
        const loteXml = getTagTexto(rastro, 'nLote');
        const validadeXml = getTagTexto(rastro, 'dVal').slice(0, 10);

        const limparGtin = (raw: string) =>
          raw && raw !== 'SEM GTIN' && raw !== 'SEM_GTIN' && /^\d+$/.test(raw) ? raw : '';
        const cEANLimpo = limparGtin(cEANRaw) || limparGtin(cEANTribRaw);

        const { produtoExistente, precoVendaExistente, saldoTotalEstoque } =
          localizarProdutoExistenteParaNota(estoque, cEANLimpo, cProd);

        const {
          margemLucroPorcentagem: margem,
          precoVendaSugerido,
          precoVendaEstoqueOriginal,
          precoMantidoDoEstoque,
        } = calcularPrecificacaoInicialItemNota({
          custoUnitario: custoUnitarioReal,
          margemPadraoGlobal,
          produtoExistente,
          precoVendaExistente,
        });

        return {
          id: `item_nfe_${index}_${cProd}`,
          nItem: index + 1,
          cProd,
          cEAN: cEANLimpo,
          xProd,
          ncm,
          uCom,
          qCom,
          vUnCom,
          vProd,
          loteXml: loteXml || undefined,
          validadeXml: /^\d{4}-\d{2}-\d{2}$/.test(validadeXml) ? validadeXml : undefined,
          buscandoDadosExternos: !produtoExistente && isEanConsultavelNota(cEANLimpo),
          produtoExistente,
          saldoEstoqueAtual: produtoExistente ? saldoTotalEstoque : undefined,
          precoVendaEstoqueOriginal,
          precoMantidoDoEstoque,
          selecionado: true,
          quantidadeEntrada: qCom,
          precoCustoFinal: custoUnitarioReal,
          margemLucroPorcentagem: margem,
          precoVendaSugerido,
        };
      });

      setDadosNota({
        numeroNF,
        serie,
        dataEmissao,
        chaveAcesso,
        fornecedorNome,
        fornecedorCNPJ,
        fornecedorUF,
        valorTotalNF,
        valorProdutos,
        origem,
        itens: itensProcessados,
      });

      setEtapa('revisao');
      void iniciarEnriquecimentoItensNovos(itensProcessados);
    } catch (err: any) {
      setErroMsg(err?.message || 'Falha ao processar o XML da nota fiscal.');
    } finally {
      setCarregando(false);
    }
  };

  // Processar chave de acesso de 44 (NF-e) ou 50 dígitos (NFS-e Nacional)
  const processarChaveAcesso = async (chaveRaw: string) => {
    const chaveLimpa = chaveRaw.replace(/\D/g, '');
    if (chaveLimpa.length !== 44 && chaveLimpa.length !== 50) {
      setErroMsg('A Chave de Acesso deve conter 44 dígitos (NF-e de produtos) ou 50 dígitos (NFS-e Nacional de serviços).');
      return;
    }

    const info = decodificarChaveNotaFiscal(chaveLimpa);
    if (!info) {
      setErroMsg('Chave de Acesso com formato inválido.');
      return;
    }

    setCarregando(true);
    setErroMsg(null);

    // Se for NFS-e Nacional de Serviços (50 dígitos)
    if (info.tipoDocumento === 'nfse') {
      setStatusConsultaChave(`Chave NFS-e Nacional decodificada: NF nº ${info.numeroNF} • CNPJ ${info.cnpjFormatado} (${info.uf}). Carregando nota...`);
      setCarregando(false);
      setStatusConsultaChave(null);

      const notaInicial: DadosNotaFiscal = {
        numeroNF: info.numeroNF,
        serie: info.serie,
        dataEmissao: info.dataEstimada,
        chaveAcesso: info.chave,
        fornecedorNome: `Prestador / Fornecedor CNPJ ${info.cnpjFormatado}`,
        fornecedorCNPJ: info.cnpjFormatado,
        fornecedorUF: info.uf,
        valorTotalNF: 0,
        valorProdutos: 0,
        origem: 'chave_acesso',
        itens: [],
      };

      setDadosNota(notaInicial);
      setEtapa('revisao');
      return;
    }

    // Se for NF-e de Produtos (44 dígitos), tenta buscar XML online
    setStatusConsultaChave(`Chave NF-e decodificada: NF nº ${info.numeroNF} • Série ${info.serie} • CNPJ ${info.cnpjFormatado} (${info.uf}). Consultando XML...`);
    try {
      const resp = await fetch(`https://ws.meudanfe.com.br/api/v1/get/nfe/xml/${info.chave}`, {
        method: 'GET',
        headers: { Accept: 'application/xml, text/xml, */*' },
      });

      if (resp.ok) {
        const xmlTexto = await resp.text();
        if (!montadoRef.current) return;
        if (xmlTexto && xmlTexto.includes('<infNFe')) {
          setStatusConsultaChave('XML completo encontrado! Carregando produtos...');
          processarTextoXML(xmlTexto, 'chave_acesso');
          return;
        }
      }
    } catch (e) {
      // Falha na API pública de consulta online direta
    }

    if (!montadoRef.current) return;
    setCarregando(false);
    setStatusConsultaChave(null);
    setErroMsg(
      'Não foi possível baixar o XML completo automaticamente pela chave. Importe o arquivo XML da nota ou adicione os itens manualmente abaixo.'
    );

    const notaInicial: DadosNotaFiscal = {
      numeroNF: info.numeroNF,
      serie: info.serie,
      dataEmissao: info.dataEstimada,
      chaveAcesso: info.chave,
      fornecedorNome: `Fornecedor CNPJ ${info.cnpjFormatado}`,
      fornecedorCNPJ: info.cnpjFormatado,
      fornecedorUF: info.uf,
      valorTotalNF: 0,
      valorProdutos: 0,
      origem: 'chave_acesso',
      itens: [],
    };

    setDadosNota(notaInicial);
    setEtapa('revisao');
  };
  processarChaveAcessoRef.current = processarChaveAcesso;

  // Upload via arquivo .xml ou .pdf (DANFE / NFS-e)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const nomeMin = file.name.toLowerCase();
    if (!nomeMin.endsWith('.xml') && !nomeMin.endsWith('.pdf')) {
      setErroMsg('Por favor, selecione um arquivo no formato XML (.xml) ou PDF (.pdf) da Nota Fiscal.');
      return;
    }

    setCarregando(true);
    setErroMsg(null);

    // Se for arquivo PDF da nota (DANFE ou DANFSe)
    if (nomeMin.endsWith('.pdf')) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const textoPDF = await extrairTextoDePDFArrayBuffer(arrayBuffer);
        const notaExtraida = parseTextoNotaFiscal(textoPDF);

      if (!notaExtraida.numeroNF && !notaExtraida.chaveAcesso) {
        throw new Error('Não foi possível identificar os dados desta nota fiscal no arquivo PDF.');
      }
      if (notaExtraida.itens.length === 0) {
        setErroMsg(
          'Cabeçalho da nota identificado, mas este PDF não possui tabela de itens legível. Para importar todos os produtos automaticamente, prefira o arquivo XML da NF-e.'
        );
      }

        const itensProcessados: ItemNotaProcessado[] = notaExtraida.itens.map((it, idx) => {
          const { produtoExistente, precoVendaExistente, saldoTotalEstoque } =
            localizarProdutoExistenteParaNota(estoque, it.cEAN, it.cProd);

          const custoItem = it.vUnCom || 0;
          const {
            margemLucroPorcentagem: margem,
            precoVendaSugerido,
            precoVendaEstoqueOriginal,
            precoMantidoDoEstoque,
          } = calcularPrecificacaoInicialItemNota({
            custoUnitario: custoItem,
            margemPadraoGlobal,
            produtoExistente,
            precoVendaExistente,
          });

          return {
            id: `item_pdf_${idx}_${Date.now()}`,
            nItem: idx + 1,
            cProd: it.cProd || `ITEM_${idx + 1}`,
            cEAN: it.cEAN || '',
            xProd: it.xProd,
            ncm: it.ncm || '',
            uCom: it.uCom || 'UN',
            qCom: it.qCom || 1,
            vUnCom: custoItem,
            vProd: it.vProd || 0,
            buscandoDadosExternos: !produtoExistente && isEanConsultavelNota(it.cEAN),
            produtoExistente,
            saldoEstoqueAtual: produtoExistente ? saldoTotalEstoque : undefined,
            precoVendaEstoqueOriginal,
            precoMantidoDoEstoque,
            selecionado: true,
            quantidadeEntrada: it.qCom || 1,
            precoCustoFinal: custoItem,
            margemLucroPorcentagem: margem,
            precoVendaSugerido,
          };
        });

        tocarBeepCaixa();

        setDadosNota({
          numeroNF: notaExtraida.numeroNF,
          serie: notaExtraida.serie,
          dataEmissao: notaExtraida.dataEmissao,
          chaveAcesso: notaExtraida.chaveAcesso,
          fornecedorNome: notaExtraida.fornecedorNome,
          fornecedorCNPJ: notaExtraida.fornecedorCNPJ,
          fornecedorUF: notaExtraida.fornecedorUF,
          valorTotalNF: notaExtraida.valorTotalNF,
          valorProdutos: notaExtraida.valorTotalNF,
          origem: 'manual',
          itens: itensProcessados,
        });

        setEtapa('revisao');
        void iniciarEnriquecimentoItensNovos(itensProcessados);
      } catch (err: any) {
        setErroMsg(err?.message || 'Falha ao processar o arquivo PDF da nota fiscal.');
      } finally {
        setCarregando(false);
        e.target.value = '';
      }
      return;
    }

    // Se for arquivo XML
    const inputEl = e.target;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCarregando(false);
      inputEl.value = '';
      if (text) processarTextoXML(text, 'xml_upload');
    };
    reader.onerror = () => {
      setCarregando(false);
      inputEl.value = '';
      setErroMsg('Erro ao ler o arquivo XML selecionado. Tente novamente.');
    };
    reader.readAsText(file, 'UTF-8');
  };

  // Adicionar produto avulso à nota manualmente na revisão
  const handleAdicionarProdutoNaNota = (prod: ItemEstoque) => {
    if (!dadosNota) return;

    const custo = prod.preco_custo || 0;
    const { precoVendaExistente, saldoTotalEstoque } = localizarProdutoExistenteParaNota(
      estoque,
      prod.codigo_barras || prod.codigo,
      prod.codigo
    );
    const precoBase = precoVendaExistente || Number(prod.preco_venda) || 0;
    const {
      margemLucroPorcentagem: margem,
      precoVendaSugerido: precoVenda,
      precoVendaEstoqueOriginal,
      precoMantidoDoEstoque,
    } = calcularPrecificacaoInicialItemNota({
      custoUnitario: custo,
      margemPadraoGlobal,
      produtoExistente: prod,
      precoVendaExistente: precoBase,
    });

    const novoItemNota: ItemNotaProcessado = {
      id: `manual_${Date.now()}_${prod.codigo}`,
      nItem: dadosNota.itens.length + 1,
      cProd: prod.codigo,
      cEAN: prod.codigo_barras || prod.codigo,
      xProd: prod.nome,
      ncm: '',
      uCom: 'UN',
      qCom: 1,
      vUnCom: custo,
      vProd: custo,
      produtoExistente: prod,
      saldoEstoqueAtual: saldoTotalEstoque || Number(prod.quantidade) || 0,
      precoVendaEstoqueOriginal,
      precoMantidoDoEstoque,
      selecionado: true,
      quantidadeEntrada: 1,
      precoCustoFinal: custo,
      margemLucroPorcentagem: margem,
      precoVendaSugerido: precoVenda,
    };

    tocarBeepCaixa();
    setDadosNota({
      ...dadosNota,
      itens: [...dadosNota.itens, novoItemNota],
    });
    setBuscaProdAvulso('');
  };

  // Alterar seleção individual de item (imutável e com validação não-negativa)
  const alternarSelecaoItem = (index: number) => {
    if (!dadosNota) return;
    setDadosNota({
      ...dadosNota,
      itens: dadosNota.itens.map((it, idx) =>
        idx === index ? { ...it, selecionado: !it.selecionado } : it
      ),
    });
  };

  const alterarQtdEntrada = (index: number, val: number) => {
    if (!dadosNota) return;
    const qtd = Number.isFinite(val) ? Math.max(0, val) : 0;
    setDadosNota({
      ...dadosNota,
      itens: dadosNota.itens.map((it, idx) =>
        idx === index ? { ...it, quantidadeEntrada: qtd } : it
      ),
    });
  };

  const alterarCustoItem = (index: number, novoCustoRaw: number) => {
    if (!dadosNota) return;
    const novoCusto = Number.isFinite(novoCustoRaw) ? Math.max(0, novoCustoRaw) : 0;
    setDadosNota({
      ...dadosNota,
      itens: dadosNota.itens.map((it, idx) => {
        if (idx !== index) return it;
        if (it.precoMantidoDoEstoque && it.precoVendaSugerido > 0) {
          const novaMargem =
            novoCusto > 0
              ? Number((((it.precoVendaSugerido - novoCusto) / novoCusto) * 100).toFixed(1))
              : 0;
          return {
            ...it,
            precoCustoFinal: novoCusto,
            margemLucroPorcentagem: novaMargem,
          };
        }
        return {
          ...it,
          precoCustoFinal: novoCusto,
          precoVendaSugerido: Number(
            (novoCusto * (1 + it.margemLucroPorcentagem / 100)).toFixed(2)
          ),
        };
      }),
    });
  };

  const alterarMargemItem = (index: number, novaMargemRaw: number) => {
    if (!dadosNota) return;
    const novaMargem = Number.isFinite(novaMargemRaw) ? Math.max(-99.9, novaMargemRaw) : 0;
    setDadosNota({
      ...dadosNota,
      itens: dadosNota.itens.map((it, idx) =>
        idx === index
          ? {
              ...it,
              margemLucroPorcentagem: novaMargem,
              precoVendaSugerido: Math.max(
                0,
                Number((it.precoCustoFinal * (1 + novaMargem / 100)).toFixed(2))
              ),
              precoMantidoDoEstoque: false,
            }
          : it
      ),
    });
  };

  const alterarPrecoVendaItem = (index: number, novoPrecoRaw: number) => {
    if (!dadosNota) return;
    const novoPreco = Number.isFinite(novoPrecoRaw) ? Math.max(0, novoPrecoRaw) : 0;
    setDadosNota({
      ...dadosNota,
      itens: dadosNota.itens.map((it, idx) => {
        if (idx !== index) return it;
        const margem =
          it.precoCustoFinal > 0 && novoPreco > 0
            ? Number((((novoPreco - it.precoCustoFinal) / it.precoCustoFinal) * 100).toFixed(1))
            : 0;
        const mantevePrecoOriginal = Boolean(
          it.precoVendaEstoqueOriginal && Math.abs(novoPreco - it.precoVendaEstoqueOriginal) < 0.005
        );
        return {
          ...it,
          precoVendaSugerido: novoPreco,
          margemLucroPorcentagem: margem,
          precoMantidoDoEstoque: mantevePrecoOriginal,
        };
      }),
    });
  };

  const aplicarMargemGlobal = (margem: number, apenasNovos = false) => {
    if (!dadosNota) return;
    const novos = dadosNota.itens.map((it) => {
      if (apenasNovos && it.precoMantidoDoEstoque) return it;
      const precoVendaSugerido = Math.max(
        0,
        Number((it.precoCustoFinal * (1 + margem / 100)).toFixed(2))
      );
      return {
        ...it,
        margemLucroPorcentagem: margem,
        precoVendaSugerido,
        precoMantidoDoEstoque: false,
      };
    });
    setDadosNota({ ...dadosNota, itens: novos });
  };

  // Confirmar entrada no estoque (protegido contra duplo clique)
  const [confirmandoEntrada, setConfirmandoEntrada] = useState(false);
  const handleConfirmar = async () => {
    if (!dadosNota || confirmandoEntrada) return;

    const itensParaEntrada = dadosNota.itens
      .filter((it) => it.selecionado && it.quantidadeEntrada > 0)
      .map((it) => {
        const codigoFinal = it.cEAN || it.cProd;
        const itAny = it as unknown as Record<string, unknown>;
        return {
          codigo: codigoFinal,
          codigo_barras: it.cEAN || undefined,
          nome: it.xProd,
          quantidadeEntrada: it.quantidadeEntrada,
          precoCusto: it.precoCustoFinal,
          precoVenda: it.precoVendaSugerido,
          ncm: it.ncm,
          uCom: it.uCom,
          lote: (itAny.loteXml as string) || undefined,
          validade: (itAny.validadeXml as string) || undefined,
          marca: it.marca || undefined,
          categoria: it.categoria || undefined,
          foto: it.foto || undefined,
          origemEnriquecimento: it.origemEnriquecimento,
          produtoExistente: it.produtoExistente,
        };
      });

    if (itensParaEntrada.length === 0) {
      alert('Nenhum item marcado para dar entrada. Marque ao menos um produto da lista.');
      return;
    }

    let atualizados = 0;
    let novos = 0;

    itensParaEntrada.forEach((it) => {
      if (it.produtoExistente) atualizados++;
      else novos++;
    });

    setConfirmandoEntrada(true);
    try {
      const valorTotalCalculado =
        Number(dadosNota.valorTotalNF || 0) > 0
          ? Number(dadosNota.valorTotalNF)
          : Number(
              itensParaEntrada
                .reduce((acc, it) => acc + Number(it.precoCusto || 0) * Number(it.quantidadeEntrada || 0), 0)
                .toFixed(2)
            );
      const resultado = await onConfirmarEntradaEstoque(itensParaEntrada, {
        numeroNF: dadosNota.numeroNF,
        fornecedorNome: dadosNota.fornecedorNome,
        chaveAcesso: dadosNota.chaveAcesso,
        dataEmissao: dadosNota.dataEmissao,
        valorTotal: valorTotalCalculado,
      });

      if (resultado === false) {
        return;
      }

      setResumoSucesso({
        atualizados,
        novos,
        totalItens: itensParaEntrada.length,
      });
      setEtapa('sucesso');
    } finally {
      setConfirmandoEntrada(false);
    }
  };

  const resetarModal = () => {
    cancelarEnriquecimento();
    pararCamera();
    setDadosNota(null);
    setErroMsg(null);
    setChaveDigitada('');
    setXmlTextoColado('');
    setEtapa('upload');
    setResumoSucesso(null);
    onFechar();
  };

  const handleVoltarOuFechar = () => {
    if (cameraAtiva) {
      pararCamera();
      return;
    }
    if (etapa === 'revisao') {
      cancelarEnriquecimento();
      setEtapa('upload');
      return;
    }
    resetarModal();
  };

  useVoltarHierarquico(visivel, handleVoltarOuFechar);

  if (!visivel) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 100100 }}>
      <div
        className="modal-container"
        style={{
          maxWidth: etapa === 'revisao' ? '1060px' : '720px',
          width: '96vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          borderRadius: '20px',
          overflow: 'hidden',
          background: '#e8edf5',
          border: '1px solid #cbd5e1',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.42)',
        }}
      >
        {/* CABEÇALHO DO MODAL */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '16px 22px',
          }}
        >
          <div>
            <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>📥</span>
              <span>Entrada de Nota Fiscal (NF-e / XML / PDF)</span>
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
              Loja: <b style={{ color: '#ffffff' }}>{lojaAtual?.nome || 'Loja Principal'}</b> • Importação rápida de estoque e custos
            </span>
          </div>
          <button
            type="button"
            onClick={handleVoltarOuFechar}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.25)',
              background: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '1.1rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>

        {/* ETAPA 1: ESCOLHA DA FORMA DE ENTRADA */}
        {etapa === 'upload' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* ABAS SUPERIORES DE ENTRADA */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', background: '#f1f5f9', padding: '4px', borderRadius: '8px' }}>
              <button
                type="button"
                onClick={() => { setAbaAtiva('chave'); pararCamera(); setErroMsg(null); }}
                style={{
                  padding: '8px 4px',
                  borderRadius: '6px',
                  border: 'none',
                  background: abaAtiva === 'chave' ? '#0284c7' : 'transparent',
                  color: abaAtiva === 'chave' ? '#ffffff' : '#475569',
                  fontWeight: abaAtiva === 'chave' ? 700 : 500,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <span>🔑</span>
                <span>Digitar Chave (44/50)</span>
              </button>

              <button
                type="button"
                onClick={() => { setAbaAtiva('arquivo'); pararCamera(); setErroMsg(null); }}
                style={{
                  padding: '8px 4px',
                  borderRadius: '6px',
                  border: 'none',
                  background: abaAtiva === 'arquivo' ? '#0284c7' : 'transparent',
                  color: abaAtiva === 'arquivo' ? '#ffffff' : '#475569',
                  fontWeight: abaAtiva === 'arquivo' ? 700 : 500,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <span>📁</span>
                <span>Arquivo XML / PDF</span>
              </button>

              <button
                type="button"
                onClick={() => { setAbaAtiva('colar'); pararCamera(); setErroMsg(null); }}
                style={{
                  padding: '8px 4px',
                  borderRadius: '6px',
                  border: 'none',
                  background: abaAtiva === 'colar' ? '#0284c7' : 'transparent',
                  color: abaAtiva === 'colar' ? '#ffffff' : '#475569',
                  fontWeight: abaAtiva === 'colar' ? 700 : 500,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <span>📋</span>
                <span>Colar XML</span>
              </button>
            </div>

            {/* MENSAGENS DE STATUS OU ERRO */}
            {carregando && (
              <div style={{ textAlign: 'center', color: '#0284c7', fontWeight: 600, fontSize: '0.88rem', background: '#f0f9ff', padding: '10px', borderRadius: '8px' }}>
                ⏳ {statusConsultaChave || 'Processando dados da nota...'}
              </div>
            )}

            {erroMsg && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 600 }}>
                ⚠️ {erroMsg}
              </div>
            )}

            {/* ABA 1: DIGITAR OU BIPAR CHAVE DE ACESSO */}
            {abaAtiva === 'chave' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
                      Chave de Acesso (44 números NF-e ou 50 números NFS-e):
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (cameraAtiva) pararCamera();
                        else iniciarCameraLeituraDanfe();
                      }}
                      style={{
                        background: cameraAtiva ? '#dc2626' : '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        padding: '5px 10px',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      {cameraAtiva ? '✕ Fechar Câmera' : '📷 Bipar Código da Nota'}
                    </button>
                  </div>

                  {/* VISOR DA CÂMERA PARA LER CÓDIGO DE BARRAS DA NOTA */}
                  {cameraAtiva && (
                    <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', border: '2px solid #16a34a', background: '#000000', position: 'relative' }}>
                      <div style={{ position: 'relative', width: '100%', height: '200px' }}>
                        <video ref={videoRef} playsInline muted autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <div className="mira-scanner"><div className="linha-laser" /></div>
                        <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={alternarLanterna}
                            style={{ background: lanternaAtiva ? '#f59e0b' : 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '14px', padding: '3px 8px', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            🔦 Lanterna
                          </button>
                        </div>
                      </div>
                      <div style={{ background: '#15803d', color: '#fff', padding: '4px', fontSize: '0.72rem', textAlign: 'center', fontWeight: 600 }}>
                        Aponte a câmera para o código de barras no topo do DANFE da nota fiscal
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 00"
                    value={formatarChaveVisual(chaveDigitada)}
                    onChange={(e) => {
                      const num = e.target.value.replace(/\D/g, '').slice(0, 50);
                      setChaveDigitada(num);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        processarChaveAcesso(chaveDigitada);
                      }
                    }}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '13px 14px',
                      borderRadius: '10px',
                      border: '2px solid #0284c7',
                      backgroundColor: '#f8fafc',
                      fontSize: '1.02rem',
                      fontWeight: 700,
                      letterSpacing: '1px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                    <span>Aceita NF-e de produtos (44 números) ou NFS-e Nacional (50 números)</span>
                    <span>
                      <b>{chaveDigitada.replace(/\D/g, '').length}</b> / {chaveDigitada.replace(/\D/g, '').length > 44 ? 50 : 44} dígitos
                      {(chaveDigitada.replace(/\D/g, '').length === 44 || chaveDigitada.replace(/\D/g, '').length === 50) ? ' ✓' : ''}
                    </span>
                  </div>
                </div>

                {/* BOTÃO PARA CONSULTAR E PUXAR AS INFORMAÇÕES */}
                {(() => {
                  const len = chaveDigitada.replace(/\D/g, '').length;
                  const chaveValida = len === 44 || len === 50;
                  return (
                    <button
                      type="button"
                      disabled={carregando || !chaveValida}
                      onClick={() => processarChaveAcesso(chaveDigitada)}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        border: 'none',
                        background: chaveValida ? '#0284c7' : '#94a3b8',
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: '0.95rem',
                        cursor: chaveValida ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      }}
                    >
                      <span>🔍</span>
                      <span>Consultar e Puxar Dados da Nota</span>
                    </button>
                  );
                })()}
              </div>
            )}

            {/* ABA 2: ARQUIVO XML / PDF */}
            {abaAtiva === 'arquivo' && (
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: '2px dashed #0284c7',
                  borderRadius: '12px',
                  padding: '34px 20px',
                  textAlign: 'center',
                  background: '#f0f9ff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '2.6rem', marginBottom: '8px' }}>📑</div>
                <h4 style={{ margin: '0 0 4px 0', color: '#0369a1', fontSize: '1.02rem', fontWeight: 800 }}>
                  Clique aqui para selecionar o arquivo XML ou PDF da Nota Fiscal
                </h4>
                <p style={{ margin: 0, color: '#64748b', fontSize: '0.82rem' }}>
                  Suporta arquivos <b>.xml</b> e <b>.pdf</b> (DANFE de produtos ou NFS-e de serviços)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xml, .pdf, application/pdf, text/xml"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
              </div>
            )}

            {/* ABA 3: COLAR CONTEÚDO XML */}
            {abaAtiva === 'colar' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155' }}>
                  Cole o código do arquivo XML aqui (Ctrl+V):
                </label>
                <textarea
                  rows={6}
                  placeholder="Cole aqui o texto do XML que você copiou do WhatsApp ou e-mail..."
                  value={xmlTextoColado}
                  onChange={(e) => setXmlTextoColado(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.78rem',
                    fontFamily: 'monospace',
                  }}
                />
                <button
                  type="button"
                  disabled={!xmlTextoColado.trim()}
                  onClick={() => processarTextoXML(xmlTextoColado, 'xml_colado')}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: xmlTextoColado.trim() ? '#0284c7' : '#94a3b8',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: xmlTextoColado.trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  Processar XML Colado
                </button>
              </div>
            )}

            {/* BOX EDUCATIVO */}
            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.8rem', color: '#475569', lineHeight: 1.5 }}>
              <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                💡 Como funciona a entrada automática:
              </div>
              <div>• <b>Chave (44 ou 50 dígitos):</b> Extrai número da nota, data e CNPJ do fornecedor na hora.</div>
              <div>• <b>Arquivo XML ou PDF:</b> Lê a nota fiscal digital ou documento DANFE / NFS-e com 1 clique.</div>
              <div>• <b>Atualização de Estoque:</b> Soma as unidades e ajusta seus preços de venda com margem de lucro.</div>
            </div>
          </div>
        )}

        {/* ETAPA 2: REVISÃO DE ITENS, DE-PARA E DEFINIÇÃO DE MARGENS */}
        {etapa === 'revisao' && dadosNota && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, overflow: 'hidden' }}>
            {erroMsg && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 600 }}>
                ⚠️ {erroMsg}
              </div>
            )}
            {enriquecendoProgresso && (
              <div style={{ background: '#eff6ff', color: '#1d4ed8', padding: '7px 12px', borderRadius: '8px', border: '1px solid #bfdbfe', fontSize: '0.78rem', fontWeight: 600 }}>
                🔍 Consultando banco de dados e APIs para {enriquecendoProgresso.total} produto(s) novo(s)... ({enriquecendoProgresso.atual}/{enriquecendoProgresso.total})
              </div>
            )}
            {/* CABEÇALHO RESUMO DA NOTA */}
            <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px', fontSize: '0.8rem' }}>
              <div>
                <span style={{ color: '#64748b' }}>Fornecedor:</span>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>{dadosNota.fornecedorNome}</div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>CNPJ: {dadosNota.fornecedorCNPJ} ({dadosNota.fornecedorUF})</div>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Nota Fiscal:</span>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>Nº {dadosNota.numeroNF} • Série {dadosNota.serie}</div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Emissão: {dadosNota.dataEmissao}</div>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Total da Nota:</span>
                <div style={{ fontWeight: 800, color: '#16a34a', fontSize: '1.05rem' }}>
                  {dadosNota.valorTotalNF > 0 ? `R$ ${dadosNota.valorTotalNF.toFixed(2)}` : 'Conferência de Carga'}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{dadosNota.itens.length} produtos listados</div>
              </div>
            </div>

            {/* SEÇÃO PARA ADICIONAR PRODUTO AVULSO / BIPAR COM A CÂMERA */}
            <div style={{ background: '#f0fdf4', padding: '8px 12px', borderRadius: '8px', border: '1px solid #bbf7d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: '220px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534' }}>
                  ➕ Adicionar Produto do Estoque à Nota:
                </span>
                <input
                  type="text"
                  placeholder="Buscar produto por nome ou código..."
                  value={buscaProdAvulso}
                  onChange={(e) => setBuscaProdAvulso(e.target.value)}
                  style={{ flex: 1, padding: '4px 8px', borderRadius: '4px', border: '1px solid #86efac', fontSize: '0.8rem' }}
                />
              </div>

              {/* APLICAÇÃO DE MARGEM GLOBAL */}
              {(() => {
                const temMantidosDoEstoque = dadosNota.itens.some((it) => it.precoMantidoDoEstoque);
                const temSemPrecoEstoque = dadosNota.itens.some((it) => !it.precoMantidoDoEstoque);
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 600 }}>Margem Padrão:</span>
                    <CampoNumericoEditavel
                      valor={margemPadraoGlobal}
                      casasDecimais={1}
                      onAlterar={(v) => setMargemPadraoGlobal(Math.max(0, v))}
                      ariaLabel="Margem padrão global"
                      style={{ width: '55px', padding: '3px 4px', borderRadius: '4px', border: '1px solid #86efac', fontWeight: 700, textAlign: 'center', fontSize: '0.82rem' }}
                    />
                    <span style={{ fontWeight: 700, color: '#166534', fontSize: '0.82rem' }}>%</span>
                    {temMantidosDoEstoque && temSemPrecoEstoque ? (
                      <>
                        <button
                          type="button"
                          onClick={() => aplicarMargemGlobal(margemPadraoGlobal, true)}
                          style={{ background: '#16a34a', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Aplicar nos Novos
                        </button>
                        <button
                          type="button"
                          onClick={() => aplicarMargemGlobal(margemPadraoGlobal, false)}
                          title="Aplicar também nos produtos que já tinham preço no estoque"
                          style={{ background: '#ffffff', color: '#166534', border: '1px solid #86efac', padding: '4px 8px', borderRadius: '4px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Todos
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => aplicarMargemGlobal(margemPadraoGlobal, false)}
                        style={{ background: '#16a34a', color: '#ffffff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Aplicar em Todos
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* RESULTADOS DA BUSCA AVULSA DE PRODUTO */}
            {buscaProdAvulso.trim().length >= 2 && (
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', maxHeight: '120px', overflowY: 'auto', padding: '4px' }}>
                {estoque
                  .filter((p) => correspondeBusca(buscaProdAvulso, p.nome, p.codigo, p.codigo_barras))
                  .slice(0, 5)
                  .map((p, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleAdicionarProdutoNaNota(p)}
                      style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}
                    >
                      <span><b>{p.nome}</b> (Cód: {p.codigo})</span>
                      <span style={{ color: '#16a34a', fontWeight: 700 }}>+ Incluir na Nota</span>
                    </div>
                  ))}
              </div>
            )}

            {/* TABELA DE ITENS DA NOTA */}
            <div style={{ flex: 1, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff' }}>
              {dadosNota.itens.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                  📦 Nenhum item adicionado ainda nesta nota.<br />
                  Utilize o campo acima para buscar ou bipe produtos para adicioná-los à conferência desta carga!
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '30px', padding: '6px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={dadosNota.itens.length > 0 && dadosNota.itens.every((it) => it.selecionado)}
                          onChange={(e) => {
                            const marcar = e.target.checked;
                            setDadosNota({
                              ...dadosNota,
                              itens: dadosNota.itens.map((it) => ({ ...it, selecionado: marcar })),
                            });
                          }}
                        />
                      </th>
                      <th style={{ textAlign: 'left', padding: '6px 8px' }}>Produto / Código</th>
                      <th style={{ textAlign: 'center', padding: '6px', width: '90px' }}>Status</th>
                      <th style={{ textAlign: 'center', padding: '6px', width: '80px' }}>Qtd Entrada</th>
                      <th style={{ textAlign: 'right', padding: '6px', width: '80px' }}>Custo (R$)</th>
                      <th style={{ textAlign: 'center', padding: '6px', width: '80px' }}>Margem (%)</th>
                      <th style={{ textAlign: 'right', padding: '6px', width: '85px' }}>Preço Venda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dadosNota.itens.map((item, index) => {
                      const isExistente = !!item.produtoExistente;
                      return (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: !item.selecionado ? '#f8fafc' : isExistente ? '#ffffff' : '#f0fdf4',
                            opacity: item.selecionado ? 1 : 0.5,
                          }}
                        >
                          <td style={{ textAlign: 'center', padding: '6px' }}>
                            <input
                              type="checkbox"
                              checked={item.selecionado}
                              onChange={() => alternarSelecaoItem(index)}
                            />
                          </td>
                          <td style={{ padding: '6px 8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <MiniaturaProdutoNota
                                src={item.foto || item.produtoExistente?.foto}
                                alt={item.xProd}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.xProd}</div>
                                <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                                  {item.cEAN ? `EAN: ${item.cEAN}` : `Cód: ${item.cProd}`} • Un: {item.uCom}
                                </div>
                                {(item.marca || item.categoria) && (
                                  <div style={{ fontSize: '0.66rem', color: '#0369a1', fontWeight: 600 }}>
                                    {[item.marca, item.categoria].filter(Boolean).join(' • ')}
                                  </div>
                                )}
                                {item.nomeOriginalNota && item.nomeOriginalNota !== item.xProd && (
                                  <div style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                                    Nota: {item.nomeOriginalNota}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', padding: '6px' }}>
                            {isExistente ? (
                              <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 6px', borderRadius: '10px', fontSize: '0.68rem', fontWeight: 700 }}>
                                Estoque: {item.saldoEstoqueAtual ?? item.produtoExistente?.quantidade ?? 0}
                              </span>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 6px', borderRadius: '10px', fontSize: '0.68rem', fontWeight: 700 }}>
                                  🆕 Novo
                                </span>
                                {item.buscandoDadosExternos ? (
                                  <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '1px 5px', borderRadius: '8px', fontSize: '0.62rem', fontWeight: 600 }}>
                                    🔍 Buscando...
                                  </span>
                                ) : (item.origemEnriquecimento === 'catalogo_local' || item.origemEnriquecimento === 'catalogo_banco') ? (
                                  <span
                                    title={item.fonteEnriquecimento}
                                    style={{ background: '#f1f5f9', color: '#334155', padding: '1px 5px', borderRadius: '8px', fontSize: '0.62rem', fontWeight: 700 }}
                                  >
                                    📚 Banco
                                  </span>
                                ) : item.origemEnriquecimento === 'api' ? (
                                  <span
                                    title={item.fonteEnriquecimento}
                                    style={{ background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '8px', fontSize: '0.62rem', fontWeight: 700 }}
                                  >
                                    🌐 API
                                  </span>
                                ) : null}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', padding: '4px' }}>
                            <CampoNumericoEditavel
                              valor={item.quantidadeEntrada}
                              onAlterar={(v) => alterarQtdEntrada(index, v)}
                              ariaLabel={`Quantidade de entrada de ${item.xProd}`}
                              style={{ width: '55px', padding: '3px', textAlign: 'center', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.78rem' }}
                            />
                          </td>
                          <td style={{ textAlign: 'right', padding: '4px 6px' }}>
                            <CampoNumericoEditavel
                              valor={item.precoCustoFinal}
                              casasDecimais={2}
                              onAlterar={(v) => alterarCustoItem(index, v)}
                              ariaLabel={`Custo de ${item.xProd}`}
                              style={{ width: '65px', padding: '3px', textAlign: 'right', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.78rem', fontWeight: 600 }}
                            />
                          </td>
                          <td style={{ textAlign: 'center', padding: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px' }}>
                              <CampoNumericoEditavel
                                valor={item.margemLucroPorcentagem}
                                casasDecimais={1}
                                permitirNegativo
                                onAlterar={(v) => alterarMargemItem(index, v)}
                                ariaLabel={`Margem de ${item.xProd}`}
                                style={{
                                  width: '52px',
                                  padding: '3px',
                                  textAlign: 'center',
                                  borderRadius: '4px',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  color: item.margemLucroPorcentagem < 0 ? '#dc2626' : '#0f172a',
                                }}
                              />
                              <span>%</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', padding: '4px 6px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                              <CampoNumericoEditavel
                                valor={item.precoVendaSugerido}
                                casasDecimais={2}
                                onAlterar={(v) => alterarPrecoVendaItem(index, v)}
                                ariaLabel={`Preço de venda de ${item.xProd}`}
                                style={{ width: '68px', padding: '3px', textAlign: 'right', borderRadius: '4px', border: '1.5px solid #16a34a', fontWeight: 700, color: '#166534', fontSize: '0.78rem' }}
                              />
                              {item.precoMantidoDoEstoque ? (
                                <span style={{ fontSize: '0.64rem', color: '#15803d', fontWeight: 600 }}>
                                  Do estoque
                                </span>
                              ) : item.precoVendaEstoqueOriginal && item.precoVendaEstoqueOriginal > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => alterarPrecoVendaItem(index, item.precoVendaEstoqueOriginal!)}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    padding: 0,
                                    color: '#0284c7',
                                    fontSize: '0.64rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    textDecoration: 'underline',
                                  }}
                                >
                                  Usar R$ {formatarValorNumericoCampo(item.precoVendaEstoqueOriginal, 2)}
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* BOTÕES DE AÇÃO INFERIORES */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  cancelarEnriquecimento();
                  setEtapa('upload');
                }}
                style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f1f5f9', color: '#475569', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}
              >
                ← Voltar
              </button>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={resetarModal}
                  style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={confirmandoEntrada || dadosNota.itens.filter((i) => i.selecionado).length === 0}
                  onClick={handleConfirmar}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '6px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: dadosNota.itens.filter((i) => i.selecionado).length > 0 ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>✅</span>
                  <span>Confirmar Entrada no Estoque ({dadosNota.itens.filter((i) => i.selecionado).length} itens)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ETAPA 3: CONFIRMAÇÃO DE SUCESSO */}
        {etapa === 'sucesso' && resumoSucesso && (
          <div style={{ textAlign: 'center', padding: '16px 10px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
            <div style={{ fontSize: '3rem' }}>🎉</div>
            <h3 style={{ margin: 0, color: '#166534', fontSize: '1.2rem' }}>
              Entrada de Estoque Realizada com Sucesso!
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.85rem' }}>
              Os produtos foram integrados ao estoque da loja <b>{lojaAtual?.nome}</b>.
            </p>

            <div style={{ background: '#f8fafc', padding: '12px 18px', borderRadius: '8px', border: '1px solid #e2e8f0', width: '100%', maxWidth: '340px', textAlign: 'left', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                <span>Itens com estoque somado:</span>
                <b>{resumoSucesso.atualizados} produtos</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#16a34a' }}>
                <span>Novos produtos cadastrados:</span>
                <b>+{resumoSucesso.novos} novos</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderTop: '1px solid #e2e8f0', marginTop: '4px', fontWeight: 700 }}>
                <span>Total de itens processados:</span>
                <span>{resumoSucesso.totalItens} itens</span>
              </div>
            </div>

            <button
              type="button"
              onClick={resetarModal}
              style={{
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                padding: '9px 22px',
                borderRadius: '8px',
                fontSize: '0.9rem',
                fontWeight: 700,
                cursor: 'pointer',
                marginTop: '8px',
              }}
            >
              Concluir e Fechar
            </button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
