/**
 * Normaliza texto para busca insensível a acentos, cedilha e maiúsculas/minúsculas.
 */
export function normalizarTextoBusca(texto: unknown): string {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Verifica se todos os termos digitados (separados por espaço) aparecem em qualquer
 * combinação dos campos informados, ignorando acentos e maiúsculas/minúsculas.
 * Ex: correspondeBusca('acucar 1kg', 'Açúcar Cristal União 1 Kg') -> true
 */
export function correspondeBusca(termo: string, ...campos: unknown[]): boolean {
  const termoNorm = normalizarTextoBusca(termo);
  if (!termoNorm) return true;

  const palheiro = campos.map(normalizarTextoBusca).filter(Boolean).join(' ');
  if (!palheiro) return false;

  const palheiroCompacto = palheiro.replace(/[\s\-_/]+/g, '');
  const tokens = termoNorm.split(' ').filter(Boolean);
  return tokens.every(
    (token) => palheiro.includes(token) || (token.length >= 2 && palheiroCompacto.includes(token))
  );
}

/**
 * Pontua a relevância de um nome de produto para ordenação dos resultados:
 * 3 = nome começa com o termo pesquisado
 * 2 = alguma palavra do nome começa com o termo
 * 1 = contém em outra posição / marca / código
 */
export function pontuarRelevanciaBusca(termo: string, nome: unknown): number {
  const termoNorm = normalizarTextoBusca(termo);
  if (!termoNorm) return 0;
  const nomeNorm = normalizarTextoBusca(nome);
  if (!nomeNorm) return 1;
  if (nomeNorm.startsWith(termoNorm)) return 3;
  const primeiroToken = termoNorm.split(' ')[0];
  if (primeiroToken && nomeNorm.split(' ').some((w) => w.startsWith(primeiroToken))) return 2;
  return 1;
}
