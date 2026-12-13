import type { SessaoAtivaDoc, Supermercado } from '../types';

export const LIMITE_ONLINE_TEMPO_REAL_MS = 150_000; // 2 min 30 s (heartbeat a cada 60s)

export type NivelPresencaLoja = 'online' | 'sessao_ativa' | 'offline';

export interface ResumoPresencaLoja {
  lojaId: string;
  lojaNome: string;
  nivel: NivelPresencaLoja;
  qtdOnlineAgora: number;
  qtdSessoesLogadas: number;
  ultimoSinalMs: number;
  sessoesOnline: SessaoAtivaDoc[];
  sessoesLogadas: SessaoAtivaDoc[];
}

export interface ResumoGeralPresencaLojas {
  porLoja: Map<string, ResumoPresencaLoja>;
  lojasOnline: ResumoPresencaLoja[];
  lojasSomenteLogadas: ResumoPresencaLoja[];
  lojasOffline: Supermercado[];
  totalAcessosOnline: number;
  totalAcessosLogados: number;
}

export function obterTimestampSessaoMs(sessao?: Pick<SessaoAtivaDoc, 'ultimaAtividade' | 'dataLogin'> | null): number {
  if (!sessao) return 0;
  const raw = sessao.ultimaAtividade || sessao.dataLogin || '';
  const ts = Date.parse(String(raw));
  return Number.isFinite(ts) ? ts : 0;
}

export function classificarPresencaSessao(
  sessao: SessaoAtivaDoc,
  agoraMs: number = Date.now()
): NivelPresencaLoja {
  if (!sessao || sessao.revogada || String(sessao.sessaoToken || '').startsWith('REVOGADA_')) {
    return 'offline';
  }
  const ts = obterTimestampSessaoMs(sessao);
  if (ts > 0 && agoraMs - ts <= LIMITE_ONLINE_TEMPO_REAL_MS) {
    return 'online';
  }
  return 'sessao_ativa';
}

export function resumirPresencaLojas(
  lojas: Supermercado[],
  sessoes: SessaoAtivaDoc[],
  agoraMs: number = Date.now()
): ResumoGeralPresencaLojas {
  const mapaLojas = new Map<string, Supermercado>();
  for (const loja of lojas || []) {
    if (loja?.id) mapaLojas.set(loja.id, loja);
  }

  const porLoja = new Map<string, ResumoPresencaLoja>();
  const garantirEntrada = (lojaId: string, lojaNomeFallback?: string): ResumoPresencaLoja => {
    const existente = porLoja.get(lojaId);
    if (existente) return existente;
    const nova: ResumoPresencaLoja = {
      lojaId,
      lojaNome: mapaLojas.get(lojaId)?.nome || lojaNomeFallback || lojaId,
      nivel: 'offline',
      qtdOnlineAgora: 0,
      qtdSessoesLogadas: 0,
      ultimoSinalMs: 0,
      sessoesOnline: [],
      sessoesLogadas: [],
    };
    porLoja.set(lojaId, nova);
    return nova;
  };

  for (const loja of lojas || []) {
    if (loja?.id) garantirEntrada(loja.id, loja.nome);
  }

  let totalAcessosOnline = 0;
  let totalAcessosLogados = 0;

  for (const sessao of sessoes || []) {
    if (!sessao || sessao.tipo === 'dona_app') continue;
    const lojaId = String(sessao.lojaId || '').trim();
    if (!lojaId) continue;

    const nivel = classificarPresencaSessao(sessao, agoraMs);
    if (nivel === 'offline') continue;

    const entrada = garantirEntrada(lojaId, sessao.lojaNome);
    const ts = obterTimestampSessaoMs(sessao);
    if (ts > entrada.ultimoSinalMs) entrada.ultimoSinalMs = ts;

    if (nivel === 'online') {
      entrada.qtdOnlineAgora += 1;
      entrada.sessoesOnline.push(sessao);
      totalAcessosOnline += 1;
    } else {
      entrada.qtdSessoesLogadas += 1;
      entrada.sessoesLogadas.push(sessao);
    }
    totalAcessosLogados += 1;
  }

  const lojasOnline: ResumoPresencaLoja[] = [];
  const lojasSomenteLogadas: ResumoPresencaLoja[] = [];

  for (const entrada of porLoja.values()) {
    if (entrada.qtdOnlineAgora > 0) {
      entrada.nivel = 'online';
      lojasOnline.push(entrada);
    } else if (entrada.qtdSessoesLogadas > 0) {
      entrada.nivel = 'sessao_ativa';
      lojasSomenteLogadas.push(entrada);
    } else {
      entrada.nivel = 'offline';
    }
  }

  lojasOnline.sort((a, b) => b.ultimoSinalMs - a.ultimoSinalMs || a.lojaNome.localeCompare(b.lojaNome, 'pt-BR'));
  lojasSomenteLogadas.sort((a, b) => b.ultimoSinalMs - a.ultimoSinalMs || a.lojaNome.localeCompare(b.lojaNome, 'pt-BR'));

  const lojasOffline = (lojas || []).filter((l) => porLoja.get(l.id)?.nivel === 'offline');

  return {
    porLoja,
    lojasOnline,
    lojasSomenteLogadas,
    lojasOffline,
    totalAcessosOnline,
    totalAcessosLogados,
  };
}

export function formatarTempoDesdeSinal(tsMs: number, agoraMs: number = Date.now()): string {
  if (!tsMs || tsMs <= 0) return 'sem sinal recente';
  const diffSeg = Math.max(0, Math.floor((agoraMs - tsMs) / 1000));
  if (diffSeg < 60) return 'agora';
  const diffMin = Math.floor(diffSeg / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `há ${diffHoras}h`;
  const diffDias = Math.floor(diffHoras / 24);
  return `há ${diffDias}d`;
}
