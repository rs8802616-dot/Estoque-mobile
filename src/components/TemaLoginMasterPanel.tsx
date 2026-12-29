import React, { useEffect, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { TemaLoginCampanha } from '../types';
import {
  obterTemaLoginServidor,
  salvarTemaLoginServidor,
} from '../lib/authClient';
import { comprimirImagemParaArmazenamento } from '../lib/imageCompressor';
import { validarArquivoImagemSeguro } from '../lib/imageSecurity';
import {
  calcularCorTextoContraste,
  extrairPaletaCoresDeImagem,
  LIMITE_DATAURL_TEMA_SEM_COMPRESSAO,
  normalizarTemaLogin,
  PRESETS_CAMPANHAS_MES,
  TEMA_LOGIN_PADRAO,
} from '../utils/temaLoginUtils';

function lerArquivoComoDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) {
        reject(new Error('Não foi possível ler o arquivo de imagem.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

export const TemaLoginMasterPanel: React.FC = () => {
  const [tema, setTema] = useState<TemaLoginCampanha>(TEMA_LOGIN_PADRAO);
  const [urlInput, setUrlInput] = useState(TEMA_LOGIN_PADRAO.imagemUrl);
  const [carregando, setCarregando] = useState(true);
  const [processandoImg, setProcessandoImg] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    obterTemaLoginServidor()
      .then((res) => {
        if (!ativo) return;
        const norm = normalizarTemaLogin(res.tema);
        setTema(norm);
        setUrlInput(norm.imagemUrl.startsWith('data:') ? '' : norm.imagemUrl);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const aplicarPaletaAutomatica = async (src: string, avisarSucesso = true) => {
    if (!src) return;
    const paleta = await extrairPaletaCoresDeImagem(src);
    if (!paleta) {
      if (avisarSucesso) {
        setErro(
          'Não foi possível extrair cores desta imagem (ex.: bloqueio CORS de link externo). Ajuste as cores manualmente ou envie o arquivo.'
        );
      }
      return;
    }
    setTema((prev) => ({
      ...prev,
      ...paleta,
    }));
    if (avisarSucesso) {
      setFeedback('Paleta de cores extraída automaticamente da imagem!');
    }
  };

  const handleUploadImagem = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErro(null);
    setFeedback(null);
    setProcessandoImg(true);
    try {
      const val = await validarArquivoImagemSeguro(file, {
        maxBytes: 12 * 1024 * 1024,
      });
      if (!val.valido) {
        setErro(val.erro || 'Arquivo de imagem inválido ou não permitido.');
        return;
      }
      const originalDataUrl = await lerArquivoComoDataUrl(file);
      let dataUrl = originalDataUrl;
      let manteveOriginal = true;

      // Mantém 100% da imagem original (zero re-encode / zero perda) até ~2.85 MB
      if (originalDataUrl.length > LIMITE_DATAURL_TEMA_SEM_COMPRESSAO) {
        manteveOriginal = false;
        dataUrl = await comprimirImagemParaArmazenamento(file, 2560, 0.95);
        if (dataUrl.length > LIMITE_DATAURL_TEMA_SEM_COMPRESSAO) {
          dataUrl = await comprimirImagemParaArmazenamento(file, 2048, 0.92);
        }
        if (dataUrl.length > LIMITE_DATAURL_TEMA_SEM_COMPRESSAO) {
          dataUrl = await comprimirImagemParaArmazenamento(file, 1920, 0.88);
        }
      }

      setTema((prev) => ({ ...prev, imagemUrl: dataUrl, ativo: true }));
      setUrlInput('');
      await aplicarPaletaAutomatica(dataUrl, false);
      setFeedback(
        manteveOriginal
          ? 'Imagem carregada em qualidade original (sem perda) e paleta extraída automaticamente!'
          : 'Imagem muito pesada (> 2,85 MB): otimizada em alta definição (HD) e paleta extraída automaticamente!'
      );
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Não foi possível processar a imagem selecionada.'
      );
    } finally {
      setProcessandoImg(false);
    }
  };

  const handleAplicarUrl = async () => {
    setErro(null);
    setFeedback(null);
    const limpa = urlInput.trim();
    if (!limpa) {
      setTema((prev) => ({ ...prev, imagemUrl: '' }));
      return;
    }
    const norm = normalizarTemaLogin({ ...tema, imagemUrl: limpa, ativo: true });
    if (norm.imagemUrl !== limpa) {
      setErro('Informe um link HTTPS válido ou um caminho interno iniciando com /.');
      return;
    }
    setTema(norm);
    await aplicarPaletaAutomatica(limpa, false);
    setFeedback('Imagem aplicada! Confira a prévia abaixo.');
  };

  const handleRestaurarPadrao = () => {
    setErro(null);
    setTema(TEMA_LOGIN_PADRAO);
    setUrlInput(TEMA_LOGIN_PADRAO.imagemUrl);
    setFeedback('Restaurado para Dezembro Vermelho & Laranja. Clique em "Salvar Tema" para publicar.');
  };

  const handleSalvar = async () => {
    setErro(null);
    setFeedback(null);
    setSalvando(true);
    const res = await salvarTemaLoginServidor(tema);
    setSalvando(false);
    if (!res.ok || !res.tema) {
      setErro(res.erro || 'Não foi possível salvar o tema no servidor.');
      return;
    }
    setTema(res.tema);
    setUrlInput(res.tema.imagemUrl.startsWith('data:') ? '' : res.tema.imagemUrl);
    setFeedback('Tema da tela de login salvo e publicado para todas as lojas!');
  };

  const corTextoPreview = calcularCorTextoContraste(tema.corGradienteInicio);
  const corTextoBotaoPreview = calcularCorTextoContraste(tema.corBotao);
  const temImgPreview = Boolean(tema.ativo && tema.imagemUrl);
  const ehFundoCheioPreview = temImgPreview && tema.estiloExibicao !== 'lado_a_lado';
  const cardGradientPreview = ehFundoCheioPreview
    ? `linear-gradient(135deg, ${tema.corGradienteInicio}e8 0%, ${tema.corGradienteFim}e8 100%)`
    : `linear-gradient(135deg, ${tema.corGradienteInicio} 0%, ${tema.corGradienteFim} 100%)`;
  const alinhamentoPreview =
    tema.posicaoCard === 'esquerda'
      ? 'justify-start md:pl-8'
      : tema.posicaoCard === 'direita'
      ? 'justify-end md:pr-8'
      : 'justify-center';

  if (carregando) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Carregando configuração do tema de login...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 border border-rose-300 flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 m-0">
              Tema da Tela de Login — Campanhas Mensais
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Troque todo mês a imagem de conscientização (Outubro Rosa, Novembro Azul, Dezembro Vermelho &amp; Laranja...). Ao enviar uma imagem, o sistema extrai a paleta de cores automaticamente para o card de login.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleRestaurarPadrao}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar Dezembro</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSalvar()}
            disabled={salvando || processandoImg}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Check className="w-4 h-4" />
            <span>{salvando ? 'Publicando...' : 'Salvar Tema'}</span>
          </button>
        </div>
      </div>

      {erro && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold">
          {erro}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
          {feedback}
        </div>
      )}

      {/* Pré-Visualização Ao Vivo */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
            Pré-Visualização Ao Vivo da Tela de Login
          </span>
          <span className="text-[10px] font-bold text-slate-400">
            {tema.estiloExibicao === 'fundo_cheio' ? 'Fundo Tela Cheia' : 'Imagem ao Lado + Card'}
          </span>
        </div>
        <div
          className={`rounded-2xl overflow-hidden p-5 sm:p-7 relative flex flex-col md:flex-row items-center gap-5 min-h-[260px] ${
            tema.estiloExibicao === 'lado_a_lado' ? 'justify-center' : alinhamentoPreview
          }`}
          style={{ background: tema.corFundoPagina }}
        >
          {ehFundoCheioPreview ? (
            <>
              <div
                className="absolute inset-0 bg-cover bg-center pointer-events-none"
                style={{ backgroundImage: `url(${tema.imagemUrl})` }}
              />
              <div className="absolute inset-0 bg-black/15 pointer-events-none" />
            </>
          ) : (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 20% 30%, ${tema.corGradienteInicio}55 0%, transparent 55%), radial-gradient(circle at 80% 70%, ${tema.corGradienteFim}44 0%, transparent 52%)`,
              }}
            />
          )}

          {temImgPreview && tema.estiloExibicao === 'lado_a_lado' && (
            <div className="relative z-10 w-full md:flex-1 max-w-[380px] rounded-2xl overflow-hidden shadow-xl border border-white/15">
              <img
                src={tema.imagemUrl}
                alt={tema.tituloCampanha || 'Prévia'}
                className="w-full h-auto block object-cover"
              />
            </div>
          )}

          <div
            className="relative z-10 w-full max-w-[235px] shrink-0 rounded-[26px] p-5 space-y-2.5 border border-white/25 shadow-2xl"
            style={{
              background: cardGradientPreview,
              ...(ehFundoCheioPreview
                ? { backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }
                : {}),
            }}
          >
            <div className="text-center">
              <div
                className="text-lg font-semibold leading-tight"
                style={{ color: corTextoPreview }}
              >
                Login
              </div>
              <div
                className="text-[10px] opacity-80 font-semibold mt-0.5 truncate"
                style={{ color: corTextoPreview }}
              >
                {tema.tituloCampanha || 'Acesso ao Sistema'}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[9px] font-semibold pl-2 opacity-90" style={{ color: corTextoPreview }}>
                Usuário
              </div>
              <div className="h-7 rounded-full bg-slate-100/95 px-3 flex items-center text-[10px] text-slate-400">
                admin
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[9px] font-semibold pl-2 opacity-90" style={{ color: corTextoPreview }}>
                Senha
              </div>
              <div className="h-7 rounded-full bg-slate-100/95 px-3 flex items-center text-[10px] text-slate-400">
                ••••••
              </div>
            </div>
            <div
              className="h-8 rounded-full flex items-center justify-center text-xs font-extrabold shadow-md mt-2"
              style={{ background: tema.corBotao, color: corTextoBotaoPreview }}
            >
              Login
            </div>
          </div>
        </div>
      </div>

      {/* Controles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Coluna Esquerda: Imagem & Exibição */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-sky-600" />
              <span>Imagem da Campanha do Mês</span>
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tema.ativo}
                onChange={(e) => setTema((prev) => ({ ...prev, ativo: e.target.checked }))}
                className="accent-emerald-600"
              />
              <span>Exibir imagem</span>
            </label>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1">
              Título / Mês da Campanha
            </label>
            <input
              type="text"
              value={tema.tituloCampanha}
              onChange={(e) => setTema((prev) => ({ ...prev, tituloCampanha: e.target.value }))}
              placeholder="Ex: Dezembro Vermelho & Laranja"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="flex-1 min-w-[180px] px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
              <Upload className="w-4 h-4" />
              <span>{processandoImg ? 'Processando...' : 'Enviar Imagem do Mês'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(e) => void handleUploadImagem(e)}
                className="hidden"
                disabled={processandoImg}
              />
            </label>
            <button
              type="button"
              onClick={() => void aplicarPaletaAutomatica(tema.imagemUrl, true)}
              disabled={!tema.imagemUrl || processandoImg}
              className="px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Re-extrair Paleta</span>
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 uppercase block">
              Ou cole link HTTPS / caminho da imagem
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="/login-campanha-padrao.jpg ou https://..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono text-slate-800 bg-slate-50"
              />
              <button
                type="button"
                onClick={() => void handleAplicarUrl()}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Aplicar
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 uppercase block">
              Modo de Exibição
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'fundo_cheio', label: 'Imagem em Tela Cheia (padrão)' },
                { id: 'lado_a_lado', label: 'Imagem ao Lado + Card' },
              ] as const).map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setTema((prev) => ({ ...prev, estiloExibicao: op.id }))}
                  className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                    tema.estiloExibicao === op.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>
          </div>

          {tema.estiloExibicao !== 'lado_a_lado' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase block">
                Posição do Card de Login
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'esquerda', label: 'Esquerda' },
                  { id: 'centro', label: 'Centro' },
                  { id: 'direita', label: 'Direita' },
                ] as const).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setTema((prev) => ({ ...prev, posicaoCard: pos.id }))}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                      (tema.posicaoCard || 'centro') === pos.id
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Coluna Direita: Cores & 12 Presets Mensais */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <span className="text-xs font-black text-slate-800 uppercase tracking-wider inline-flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4 text-rose-600" />
            <span>Paleta do Card de Login</span>
          </span>

          <div className="grid grid-cols-2 gap-3">
            {([
              { key: 'corGradienteInicio', label: 'Cor 1 do Card' },
              { key: 'corGradienteFim', label: 'Cor 2 do Card' },
              { key: 'corBotao', label: 'Cor do Botão' },
              { key: 'corFundoPagina', label: 'Cor do Fundo' },
            ] as const).map((campo) => (
              <div key={campo.key} className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">{campo.label}</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={tema[campo.key]}
                    onChange={(e) =>
                      setTema((prev) => ({ ...prev, [campo.key]: e.target.value.toLowerCase() }))
                    }
                    className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer bg-white shrink-0"
                  />
                  <input
                    type="text"
                    value={tema[campo.key]}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                        setTema((prev) => ({ ...prev, [campo.key]: val.toLowerCase() }));
                      }
                    }}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-800"
                    maxLength={7}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="text-[11px] font-bold text-slate-600 uppercase block">
              12 Presets de Campanhas Mensais (1 clique)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {PRESETS_CAMPANHAS_MES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTema((prev) => ({
                      ...prev,
                      tituloCampanha: p.tituloCampanha,
                      corGradienteInicio: p.corGradienteInicio,
                      corGradienteFim: p.corGradienteFim,
                      corBotao: p.corBotao,
                      corFundoPagina: p.corFundoPagina,
                    }));
                    setFeedback(`Preset "${p.tituloCampanha}" aplicado na prévia.`);
                  }}
                  className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white text-left cursor-pointer transition flex items-center gap-2"
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 border border-black/15"
                    style={{
                      background: `linear-gradient(135deg, ${p.corGradienteInicio}, ${p.corGradienteFim})`,
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block text-[10px] font-black text-slate-900 truncate">
                      {p.mes}
                    </span>
                    <span className="block text-[9px] text-slate-500 truncate">
                      {p.tituloCampanha}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
