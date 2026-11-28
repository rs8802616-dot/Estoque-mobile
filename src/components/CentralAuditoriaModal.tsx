import React, { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SessaoAtivaDoc, Supermercado } from '../types';
import {
  LogAuditoriaLogin,
  limparLogsAuditoriaLogin,
  mesclarLogsAuditoriaLogin,
  obterLogsAuditoriaLogin,
} from '../utils/security';
import {
  invalidarSessaoPorSeguranca,
  invalidarSessoesLojaPorTrocaSenha,
  monitorarTodasSessoesAtivas,
} from '../lib/sessionManager';

interface CentralAuditoriaModalProps {
  visivel: boolean;
  onFechar: () => void;
  listaSupermercados: Supermercado[];
}

type AbaAuditoria = 'logados' | 'todas' | 'master' | 'lojas';
type FiltroStatus = 'todos' | 'sucesso' | 'falha';

function formatarDataIsoBr(iso?: string): string {
  if (!iso) return 'Agora';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR')}`;
  } catch {
    return iso;
  }
}

export const CentralAuditoriaModal: React.FC<CentralAuditoriaModalProps> = ({
  visivel,
  onFechar,
  listaSupermercados,
}) => {
  const [abaAtiva, setAbaAtiva] = useState<AbaAuditoria>('logados');
  const [pastaLojaId, setPastaLojaId] = useState<string>('todas');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos');
  const [busca, setBusca] = useState<string>('');
  const [logsRemotos, setLogsRemotos] = useState<(LogAuditoriaLogin & { _docId?: string })[]>([]);
  const [logsLocais, setLogsLocais] = useState<LogAuditoriaLogin[]>([]);
  const [sessoesAtivas, setSessoesAtivas] = useState<SessaoAtivaDoc[]>([]);
  const [desconectandoKey, setDesconectandoKey] = useState<string | null>(null);
  const [limpando, setLimpando] = useState(false);

  useEffect(() => {
    if (!visivel) return;
    setLogsLocais(obterLogsAuditoriaLogin());

    const unsubSessoes = monitorarTodasSessoesAtivas((lista) => {
      setSessoesAtivas(lista);
    });

    let unsubLogs = () => {};
    try {
      unsubLogs = onSnapshot(
        collection(db, 'auditoria_login'),
        (snap) => {
          const itens: (LogAuditoriaLogin & { _docId?: string })[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() as LogAuditoriaLogin;
            if (d && d.usuario) {
              itens.push({ ...d, id: d.id || docSnap.id, _docId: docSnap.id });
            }
          });
          setLogsRemotos(itens);
        },
        () => {
          // Offline / fallback local
        }
      );
    } catch {}

    return () => {
      unsubSessoes();
      unsubLogs();
    };
  }, [visivel]);

  const logsCombinados = useMemo(
    () => mesclarLogsAuditoriaLogin(logsLocais, logsRemotos),
    [logsLocais, logsRemotos]
  );

  const mapaLojas = useMemo(() => {
    const m = new Map<string, Supermercado>();
    for (const loja of listaSupermercados) {
      m.set(loja.id, loja);
    }
    return m;
  }, [listaSupermercados]);

  const sessoesMaster = useMemo(
    () => sessoesAtivas.filter((s) => s.tipo === 'dona_app'),
    [sessoesAtivas]
  );

  const sessoesPorLoja = useMemo(() => {
    const grupos = new Map<string, { lojaId: string; lojaNome: string; sessoes: SessaoAtivaDoc[] }>();
    for (const s of sessoesAtivas) {
      if (s.tipo === 'dona_app') continue;
      const lId = s.lojaId || 'sem_loja';
      const nome =
        s.lojaNome ||
        mapaLojas.get(lId)?.nome ||
        (lId !== 'sem_loja' ? `Loja ${lId}` : 'Loja não identificada');
      if (!grupos.has(lId)) {
        grupos.set(lId, { lojaId: lId, lojaNome: nome, sessoes: [] });
      }
      grupos.get(lId)!.sessoes.push(s);
    }
    return Array.from(grupos.values()).sort((a, b) => a.lojaNome.localeCompare(b.lojaNome));
  }, [sessoesAtivas, mapaLojas]);

  const lojasOffline = useMemo(() => {
    const onlineIds = new Set(sessoesPorLoja.map((g) => g.lojaId));
    return listaSupermercados.filter((l) => !onlineIds.has(l.id));
  }, [listaSupermercados, sessoesPorLoja]);

  const hojeStr = useMemo(() => new Date().toLocaleDateString('pt-BR'), []);
  const kpis = useMemo(() => {
    const tentativasHoje = logsCombinados.filter((l) => String(l.dataHora || '').startsWith(hojeStr)).length;
    const totalFalhas = logsCombinados.filter((l) => !l.sucesso).length;
    return {
      lojasLogadas: sessoesPorLoja.length,
      acessosOnline: sessoesAtivas.length,
      tentativasHoje,
      totalFalhas,
    };
  }, [logsCombinados, sessoesPorLoja.length, sessoesAtivas.length, hojeStr]);

  const logsMaster = useMemo(
    () => logsCombinados.filter((l) => l.portal === 'master'),
    [logsCombinados]
  );

  const logsLojas = useMemo(
    () => logsCombinados.filter((l) => l.portal !== 'master'),
    [logsCombinados]
  );

  const pastasLojasInfo = useMemo(() => {
    const mapa = new Map<string, { lojaId: string; lojaNome: string; total: number; falhas: number }>();
    for (const loja of listaSupermercados) {
      mapa.set(loja.id, { lojaId: loja.id, lojaNome: loja.nome, total: 0, falhas: 0 });
    }
    for (const log of logsLojas) {
      const lId = log.lojaId || (log.lojaNome ? `nome:${log.lojaNome}` : 'geral');
      const lNome = log.lojaNome || mapaLojas.get(lId)?.nome || 'Outras Lojas';
      if (!mapa.has(lId)) {
        mapa.set(lId, { lojaId: lId, lojaNome: lNome, total: 0, falhas: 0 });
      }
      const entry = mapa.get(lId)!;
      entry.total += 1;
      if (!log.sucesso) entry.falhas += 1;
    }
    return Array.from(mapa.values()).sort((a, b) => b.total - a.total || a.lojaNome.localeCompare(b.lojaNome));
  }, [listaSupermercados, logsLojas, mapaLojas]);

  const logsFiltrados = useMemo(() => {
    let base = logsCombinados;
    if (abaAtiva === 'master') base = logsMaster;
    if (abaAtiva === 'lojas') {
      base =
        pastaLojaId === 'todas'
          ? logsLojas
          : logsLojas.filter((l) => {
              const lId = l.lojaId || (l.lojaNome ? `nome:${l.lojaNome}` : 'geral');
              return lId === pastaLojaId;
            });
    }
    if (filtroStatus === 'sucesso') base = base.filter((l) => l.sucesso);
    if (filtroStatus === 'falha') base = base.filter((l) => !l.sucesso);

    const termo = busca.trim().toLowerCase();
    if (termo) {
      base = base.filter(
        (l) =>
          String(l.usuario || '').toLowerCase().includes(termo) ||
          String(l.lojaNome || '').toLowerCase().includes(termo) ||
          String(l.motivo || '').toLowerCase().includes(termo) ||
          String(l.cargo || '').toLowerCase().includes(termo)
      );
    }
    return base;
  }, [abaAtiva, pastaLojaId, filtroStatus, busca, logsCombinados, logsMaster, logsLojas]);

  if (!visivel) return null;

  const handleDesconectarSessao = async (sessao: SessaoAtivaDoc) => {
    setDesconectandoKey(sessao.userKey);
    try {
      await invalidarSessaoPorSeguranca(
        sessao.userKey,
        'Sua sessão foi encerrada manualmente pelo administrador na Central de Auditoria.'
      );
    } finally {
      setDesconectandoKey(null);
    }
  };

  const handleDesconectarLojaInteira = async (lojaId: string, sessoes: SessaoAtivaDoc[]) => {
    setDesconectandoKey(`loja_${lojaId}`);
    try {
      const opsIds = sessoes
        .filter((s) => s.tipo === 'caixa' && s.operadorId)
        .map((s) => String(s.operadorId));
      await invalidarSessoesLojaPorTrocaSenha(
        lojaId,
        opsIds,
        'Todas as sessões desta loja foram encerradas pelo administrador na Central de Auditoria.'
      );
    } finally {
      setDesconectandoKey(null);
    }
  };

  const handleLimparHistorico = async () => {
    setLimpando(true);
    try {
      limparLogsAuditoriaLogin();
      setLogsLocais([]);
      await Promise.all(
        logsRemotos.map((l) => deleteDoc(doc(db, 'auditoria_login', l._docId || l.id)).catch(() => {}))
      );
    } finally {
      setLimpando(false);
    }
  };

  const renderListaLogs = (lista: LogAuditoriaLogin[]) => {
    if (lista.length === 0) {
      return (
        <div style={{ textAlign: 'center', padding: '28px', color: '#64748b', fontSize: '0.88rem' }}>
          Nenhuma tentativa de login encontrada nesta pasta/filtro.
        </div>
      );
    }

    return lista.map((log) => (
      <div
        key={log.id}
        style={{
          background: log.sucesso ? '#f0fdf4' : '#fef2f2',
          border: `1px solid ${log.sucesso ? '#bbf7d0' : '#fecaca'}`,
          borderRadius: '10px',
          padding: '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ flex: '1 1 280px' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: log.sucesso ? '#166534' : '#991b1b' }}>
            {log.sucesso ? '✅ Sucesso' : '🚨 Falha'} • Usuário: <code>{log.usuario}</code>
            {log.lojaNome ? ` • 🏪 ${log.lojaNome}` : log.portal === 'master' ? ' • 👑 Portal Master' : ''}
            {log.cargo ? ` (${log.cargo})` : ''}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '2px' }}>{log.motivo}</div>
          {log.dispositivoInfo && (
            <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '2px' }}>
              Dispositivo: {log.dispositivoInfo}
            </div>
          )}
        </div>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>
          {log.dataHora}
        </span>
      </div>
    ));
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000010,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          background: '#ffffff',
          width: '100%',
          maxWidth: '880px',
          maxHeight: '90vh',
          borderRadius: '20px',
          boxShadow: '0 25px 60px rgba(0,0,0,0.4)',
          border: '1px solid #cbd5e1',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* CABEÇALHO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            padding: '16px 20px',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>
              🛡️ Central de Auditoria e Monitoramento de Acessos
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              Lojas logadas em tempo real, histórico por pastas e controle imediato de sessões
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {logsCombinados.length > 0 && (
              <button
                type="button"
                disabled={limpando}
                onClick={handleLimparHistorico}
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  cursor: limpando ? 'wait' : 'pointer',
                }}
              >
                {limpando ? 'Limpando...' : '🗑️ Limpar Histórico'}
              </button>
            )}
            <button
              type="button"
              onClick={onFechar}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                color: '#ffffff',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                cursor: 'pointer',
                fontWeight: 800,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* CARDS RESUMO */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '10px',
            padding: '12px 20px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ background: '#ffffff', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#166534' }}>🟢 Lojas Logadas Agora</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#15803d' }}>{kpis.lojasLogadas}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0369a1' }}>👥 Acessos Online</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0284c7' }}>{kpis.acessosOnline}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>📅 Tentativas Hoje</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a' }}>{kpis.tentativasHoje}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #fecaca', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#991b1b' }}>🚨 Falhas / Alertas</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#dc2626' }}>{kpis.totalFalhas}</div>
          </div>
        </div>

        {/* PASTAS PRINCIPAIS */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            padding: '10px 20px',
            borderBottom: '1px solid #e2e8f0',
            background: '#ffffff',
            flexWrap: 'wrap',
          }}
        >
          {(
            [
              { id: 'logados', label: `🟢 Logados Agora (${sessoesAtivas.length})` },
              { id: 'lojas', label: `📁 Pastas por Loja (${logsLojas.length})` },
              { id: 'master', label: `👑 Portal Master (${logsMaster.length})` },
              { id: 'todas', label: `📋 Todas as Tentativas (${logsCombinados.length})` },
            ] as { id: AbaAuditoria; label: string }[]
          ).map((tab) => {
            const ativa = abaAtiva === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAbaAtiva(tab.id)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: ativa ? '1px solid #2563eb' : '1px solid #cbd5e1',
                  background: ativa ? '#eff6ff' : '#f8fafc',
                  color: ativa ? '#1d4ed8' : '#334155',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* FILTROS QUANDO ESTÁ EM ABAS DE HISTÓRICO */}
        {abaAtiva !== 'logados' && (
          <div
            style={{
              padding: '10px 20px',
              background: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            {abaAtiva === 'lojas' && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setPastaLojaId('todas')}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: pastaLojaId === 'todas' ? '1px solid #0f172a' : '1px solid #cbd5e1',
                    background: pastaLojaId === 'todas' ? '#0f172a' : '#ffffff',
                    color: pastaLojaId === 'todas' ? '#ffffff' : '#334155',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  📂 Todas as Lojas ({logsLojas.length})
                </button>
                {pastasLojasInfo.map((pasta) => {
                  const sel = pastaLojaId === pasta.lojaId;
                  return (
                    <button
                      key={pasta.lojaId}
                      type="button"
                      onClick={() => setPastaLojaId(pasta.lojaId)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: sel ? '1px solid #2563eb' : '1px solid #cbd5e1',
                        background: sel ? '#2563eb' : '#ffffff',
                        color: sel ? '#ffffff' : '#334155',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      📁 {pasta.lojaNome} ({pasta.total})
                      {pasta.falhas > 0 ? ` • ${pasta.falhas}🚨` : ''}
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Buscar por usuário, loja, cargo ou motivo..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                style={{
                  flex: '1 1 220px',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                }}
              />
              {(['todos', 'sucesso', 'falha'] as FiltroStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFiltroStatus(st)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: filtroStatus === st ? '1px solid #0f172a' : '1px solid #cbd5e1',
                    background: filtroStatus === st ? '#0f172a' : '#ffffff',
                    color: filtroStatus === st ? '#ffffff' : '#475569',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {st === 'todos' ? 'Todos' : st === 'sucesso' ? '✅ Sucessos' : '🚨 Falhas'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CONTEÚDO PRINCIPAL */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {abaAtiva === 'logados' ? (
            <>
              {sessoesMaster.length > 0 && (
                <div
                  style={{
                    border: '1px solid #fde68a',
                    background: '#fffbeb',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#92400e' }}>
                    👑 Portal Master Online ({sessoesMaster.length})
                  </div>
                  {sessoesMaster.map((s) => (
                    <div
                      key={s.userKey}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #fde68a',
                        borderRadius: '8px',
                        padding: '8px 10px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                          {s.usuarioNome} • {s.cargo || 'Dono / Master'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {s.dispositivoInfo || 'Navegador'} • Login: {formatarDataIsoBr(s.dataLogin)}
                        </div>
                      </div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#15803d' }}>🟢 Sessão Atual</span>
                    </div>
                  ))}
                </div>
              )}

              {sessoesPorLoja.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '0.86rem' }}>
                  Nenhuma loja com sessão ativa no momento.
                </div>
              ) : (
                sessoesPorLoja.map((grupo) => (
                  <div
                    key={grupo.lojaId}
                    style={{
                      border: '1px solid #bbf7d0',
                      background: '#f0fdf4',
                      borderRadius: '12px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#166534' }}>
                        🏪 {grupo.lojaNome} • {grupo.sessoes.length} acesso(s) online
                      </div>
                      <button
                        type="button"
                        disabled={desconectandoKey === `loja_${grupo.lojaId}`}
                        onClick={() => handleDesconectarLojaInteira(grupo.lojaId, grupo.sessoes)}
                        style={{
                          background: '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '5px 10px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {desconectandoKey === `loja_${grupo.lojaId}` ? 'Encerrando...' : '🔌 Desconectar Toda a Loja'}
                      </button>
                    </div>

                    {grupo.sessoes.map((s) => (
                      <div
                        key={s.userKey}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #dcfce7',
                          borderRadius: '8px',
                          padding: '8px 10px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '8px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                            🟢 {s.usuarioNome} •{' '}
                            <span style={{ color: '#0369a1' }}>
                              {s.cargo || (s.tipo === 'admin_loja' ? 'Admin da Loja' : 'Operador')}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {s.dispositivoInfo || 'Dispositivo'} • Entrou em: {formatarDataIsoBr(s.dataLogin)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={desconectandoKey === s.userKey}
                          onClick={() => handleDesconectarSessao(s)}
                          style={{
                            background: '#fee2e2',
                            color: '#b91c1c',
                            border: '1px solid #fecaca',
                            borderRadius: '8px',
                            padding: '5px 10px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {desconectandoKey === s.userKey ? 'Saindo...' : 'Desconectar'}
                        </button>
                      </div>
                    ))}
                  </div>
                ))
              )}

              {lojasOffline.length > 0 && (
                <div
                  style={{
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    borderRadius: '12px',
                    padding: '12px',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
                    ⚪ Lojas sem sessão ativa no momento ({lojasOffline.length})
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {lojasOffline.map((l) => (
                      <span
                        key={l.id}
                        style={{
                          fontSize: '0.73rem',
                          fontWeight: 600,
                          color: '#64748b',
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          borderRadius: '999px',
                          padding: '3px 10px',
                        }}
                      >
                        {l.nome}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            renderListaLogs(logsFiltrados)
          )}
        </div>
      </div>
    </div>
  );
};
