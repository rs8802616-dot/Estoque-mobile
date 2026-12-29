import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { GestorRedeLojas, SegmentoLoja, Supermercado } from '../types';
import {
  excluirGestorRedeServidor,
  listarGestoresRedeServidor,
  salvarGestorRedeServidor,
} from '../lib/authClient';

interface GestoresRedePanelProps {
  lojas: Supermercado[];
}

function obterMetaSegmento(seg?: SegmentoLoja): { label: string; badgeClass: string } {
  switch (seg) {
    case 'food_service':
      return {
        label: 'Lanches / Pizzaria',
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
      };
    case 'adega_bebidas':
      return {
        label: 'Adega / Bebidas',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'agropecuaria':
      return {
        label: 'Agropecuária',
        badgeClass: 'bg-lime-50 text-lime-800 border-lime-200',
      };
    case 'utilidades_lar':
      return {
        label: 'Lar & Utilidades',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'mercado_mercearia':
      return {
        label: 'Mercado / Mercearia',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    default:
      return {
        label: 'Adega / Bebidas',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
  }
}

function gerarSenhaForte(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      out += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 10; i += 1) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return out;
}

export const GestoresRedePanel: React.FC<GestoresRedePanelProps> = ({ lojas }) => {
  const [gestores, setGestores] = useState<GestorRedeLojas[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  // Form state
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [ativo, setAtivo] = useState(true);
  const [lojasSelecionadas, setLojasSelecionadas] = useState<string[]>([]);
  const [buscaLojaForm, setBuscaLojaForm] = useState('');

  const lojasFiltradasForm = useMemo(() => {
    const q = buscaLojaForm.trim().toLowerCase();
    if (!q) return lojas;
    return lojas.filter(
      (l) =>
        String(l.nome || '').toLowerCase().includes(q) ||
        String(l.cidade || '').toLowerCase().includes(q) ||
        obterMetaSegmento(l.segmentoLoja).label.toLowerCase().includes(q)
    );
  }, [lojas, buscaLojaForm]);

  const carregarGestores = async () => {
    setCarregando(true);
    setErro(null);
    const res = await listarGestoresRedeServidor();
    if (res.ok) {
      setGestores(res.gestores);
    } else {
      setErro(res.erro || 'Não foi possível carregar os acessos multi-lojas.');
    }
    setCarregando(false);
  };

  useEffect(() => {
    void carregarGestores();
  }, []);

  const limparFormulario = () => {
    setEditandoId(null);
    setNome('');
    setUsuario('');
    setSenha('');
    setMostrarSenha(false);
    setAtivo(true);
    setLojasSelecionadas([]);
    setBuscaLojaForm('');
    setErro(null);
  };

  const iniciarEdicao = (g: GestorRedeLojas) => {
    setEditandoId(g.id);
    setNome(g.nome);
    setUsuario(g.usuario);
    setSenha('');
    setMostrarSenha(false);
    setAtivo(g.ativo !== false);
    setLojasSelecionadas(Array.isArray(g.lojasPermitidas) ? [...g.lojasPermitidas] : []);
    setErro(null);
    setFeedback(null);
  };

  const alternarLoja = (lojaId: string) => {
    setLojasSelecionadas((prev) =>
      prev.includes(lojaId) ? prev.filter((id) => id !== lojaId) : [...prev, lojaId]
    );
  };

  const obterLinkPortal = (tokenAcesso: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?rede=${encodeURIComponent(tokenAcesso)}`;
  };

  const copiarLink = async (gestor: GestorRedeLojas) => {
    const url = obterLinkPortal(gestor.tokenAcesso);
    try {
      await navigator.clipboard.writeText(url);
      setCopiadoId(gestor.id);
      setTimeout(() => setCopiadoId((prev) => (prev === gestor.id ? null : prev)), 2500);
    } catch {
      window.prompt('Copie o link exclusivo do Portal Multi-Lojas:', url);
    }
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setFeedback(null);
    if (!nome.trim() || !usuario.trim()) {
      setErro('Informe o nome e o usuário de login.');
      return;
    }
    if (!editandoId && senha.trim().length < 6) {
      setErro('Defina uma senha com pelo menos 6 caracteres.');
      return;
    }
    if (editandoId && senha.trim().length > 0 && senha.trim().length < 6) {
      setErro('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (lojasSelecionadas.length === 0) {
      setErro('Selecione pelo menos uma loja para liberar acesso.');
      return;
    }

    setSalvando(true);
    const res = await salvarGestorRedeServidor({
      ...(editandoId ? { id: editandoId } : {}),
      nome: nome.trim(),
      usuario: usuario.trim().toLowerCase(),
      ...(senha.trim() ? { senha: senha.trim() } : {}),
      lojasPermitidas: lojasSelecionadas,
      ativo,
    });
    setSalvando(false);

    if (!res.ok || !res.gestor) {
      setErro(res.erro || 'Erro ao salvar acesso multi-lojas.');
      return;
    }

    const salvo = res.gestor;
    setGestores((prev) => {
      const idx = prev.findIndex((item) => item.id === salvo.id);
      if (idx === -1) return [...prev, salvo].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      const copia = [...prev];
      copia[idx] = salvo;
      return copia.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    });
    setFeedback(
      editandoId
        ? `Acesso "${salvo.nome}" atualizado com sucesso.`
        : `Acesso "${salvo.nome}" criado! Copie o link exclusivo abaixo e envie ao cliente.`
    );
    limparFormulario();
  };

  const handleRegenerarToken = async (g: GestorRedeLojas) => {
    const confirmou = window.confirm(
      `Gerar um novo link para "${g.nome}"?\n\nO link antigo deixará de funcionar imediatamente.`
    );
    if (!confirmou) return;
    setErro(null);
    setFeedback(null);
    const res = await salvarGestorRedeServidor({
      id: g.id,
      nome: g.nome,
      usuario: g.usuario,
      lojasPermitidas: g.lojasPermitidas,
      ativo: g.ativo,
      regenerarToken: true,
    });
    if (!res.ok || !res.gestor) {
      setErro(res.erro || 'Erro ao gerar novo link.');
      return;
    }
    const salvo = res.gestor;
    setGestores((prev) => prev.map((item) => (item.id === salvo.id ? salvo : item)));
    setFeedback(`Novo link gerado para "${salvo.nome}". O link anterior foi invalidado.`);
  };

  const handleExcluir = async (g: GestorRedeLojas) => {
    const confirmou = window.confirm(
      `Excluir definitivamente o acesso multi-lojas "${g.nome}" (@${g.usuario})?\n\nAs lojas dele continuarão intactas.`
    );
    if (!confirmou) return;
    setErro(null);
    setFeedback(null);
    const res = await excluirGestorRedeServidor(g.id);
    if (!res.ok) {
      setErro(res.erro || 'Erro ao excluir acesso.');
      return;
    }
    setGestores((prev) => prev.filter((item) => item.id !== g.id));
    if (editandoId === g.id) limparFormulario();
    setFeedback(`Acesso "${g.nome}" excluído.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 m-0">
              Acessos Multi-Lojas (Franquias &amp; Redes)
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Crie um link exclusivo para um dono que possui várias lojas (mesmo em segmentos diferentes). Ele terá acesso total apenas às lojas marcadas abaixo, sem ver outros clientes nem o Painel Master.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void carregarGestores()}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${carregando ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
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

      {/* Formulário Criar / Editar */}
      <form
        onSubmit={handleSalvar}
        className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-black text-slate-800 uppercase tracking-wider">
            {editandoId ? <Edit2 className="w-4 h-4 text-sky-600" /> : <Plus className="w-4 h-4 text-emerald-600" />}
            <span>{editandoId ? 'Editar Acesso Multi-Lojas' : 'Novo Dono de Rede / Franquia'}</span>
          </div>
          {editandoId && (
            <button
              type="button"
              onClick={limparFormulario}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancelar Edição</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1">
              Nome do Cliente / Rede *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Grupo Alpha / João Silva"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50 focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1">
              Usuário de Login *
            </label>
            <input
              type="text"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="Ex: joao.franquias"
              autoComplete="off"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50 focus:bg-white"
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase">
                {editandoId ? 'Nova Senha (opcional)' : 'Senha de Acesso *'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setSenha(gerarSenhaForte());
                  setMostrarSenha(true);
                }}
                className="text-[10px] font-bold text-sky-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Gerar</span>
              </button>
            </div>
            <div className="relative">
              <input
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder={editandoId ? 'Manter senha atual' : 'Mínimo 6 caracteres'}
                autoComplete="new-password"
                className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50 focus:bg-white font-mono"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {mostrarSenha ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Checklist Multi-Lojas */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-bold text-slate-700 uppercase">
              Lojas Liberadas ({lojasSelecionadas.length} de {lojas.length} selecionadas) *
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLojasSelecionadas(lojas.map((l) => l.id))}
                className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
              >
                Selecionar Todas
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setLojasSelecionadas([])}
                className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={buscaLojaForm}
              onChange={(e) => setBuscaLojaForm(e.target.value)}
              placeholder="Filtrar lojas por nome, cidade ou segmento..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
            {lojasFiltradasForm.map((loja) => {
              const marcada = lojasSelecionadas.includes(loja.id);
              const meta = obterMetaSegmento(loja.segmentoLoja);
              return (
                <label
                  key={loja.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                    marcada
                      ? 'bg-sky-50 border-sky-400 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => alternarLoja(loja.id)}
                    className="mt-0.5 accent-sky-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                      <span className="truncate">{loja.nome}</span>
                      {loja.status === 'bloqueado' && (
                        <span className="px-1 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-black shrink-0">
                          BLOQ.
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {loja.cidade && (
                        <span className="text-[10px] text-slate-400 truncate">{loja.cidade}</span>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>Acesso Ativo (desmarque para bloquear imediatamente)</span>
          </label>
          <button
            type="submit"
            disabled={salvando}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer shadow-sm inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>
              {salvando
                ? 'Salvando...'
                : editandoId
                ? 'Salvar Alterações'
                : 'Criar Acesso & Gerar Link'}
            </span>
          </button>
        </div>
      </form>

      {/* Lista de Gestores Criados */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider px-1">
          <Users className="w-4 h-4 text-sky-600" />
          <span>Acessos Cadastrados ({gestores.length})</span>
        </div>

        {carregando ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            Carregando acessos multi-lojas...
          </div>
        ) : gestores.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
            Nenhum acesso multi-lojas cadastrado ainda. Preencha o formulário acima para liberar várias lojas em um único link.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {gestores.map((g) => {
              const linkPortal = obterLinkPortal(g.tokenAcesso);
              return (
                <div
                  key={g.id}
                  className={`bg-white border rounded-xl p-4 space-y-3 shadow-2xs ${
                    g.ativo !== false ? 'border-slate-200' : 'border-rose-300 bg-rose-50/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 truncate">{g.nome}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            g.ativo !== false
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-100 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {g.ativo !== false ? 'Ativo' : 'Bloqueado'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">@{g.usuario}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(g)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                        title="Editar gestor"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRegenerarToken(g)}
                        className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                        title="Regenerar link (invalida o link anterior)"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExcluir(g)}
                        className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Excluir acesso"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Chips das lojas vinculadas */}
                  <div className="flex flex-wrap gap-1.5">
                    {(g.lojasPermitidas || []).map((lojaId) => {
                      const lojaObj = lojas.find((l) => l.id === lojaId);
                      const meta = obterMetaSegmento(lojaObj?.segmentoLoja);
                      return (
                        <span
                          key={lojaId}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          <Store className="w-2.5 h-2.5 shrink-0" />
                          <span>{lojaObj?.nome || lojaId}</span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Link exclusivo */}
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
                    <Link2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <input
                      type="text"
                      readOnly
                      value={linkPortal}
                      className="flex-1 bg-transparent text-[11px] font-mono text-slate-700 outline-none min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => void copiarLink(g)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                        copiadoId === g.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-sky-600 hover:bg-sky-700 text-white'
                      }`}
                    >
                      {copiadoId === g.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
