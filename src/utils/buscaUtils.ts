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
