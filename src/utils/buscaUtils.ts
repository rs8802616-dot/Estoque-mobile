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

const CONECTIVOS_CATEGORIA_PT = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'ou',
  'em',
  'com',
  'sem',
  'para',
  'por',
]);

export interface CategoriaAgrupada {
  chave: string;
  label: string;
}

/**
 * Normaliza o nome de uma categoria para chave de agrupamento/comparação
 * (minúsculas, sem acentos e espaços colapsados).
 */
export function normalizarChaveCategoria(categoria?: string | null): string {
  return normalizarTextoBusca(categoria);
}

/**
 * Formata o rótulo visual da categoria:
 * converte textos inteiramente minúsculos ou maiúsculos para Title Case em PT-BR
 * mantendo conectivos em minúsculas e preservando capitalizações mistas intencionais.
 */
export function formatarRotuloCategoria(categoria?: string | null): string {
  const limpo = String(categoria ?? '').trim().replace(/\s+/g, ' ');
  if (!limpo) return '';

  const temLetras = limpo.toLowerCase() !== limpo.toUpperCase();
  if (!temLetras) return limpo;

  const todoCaixaUniforme =
    limpo === limpo.toLowerCase() || limpo === limpo.toUpperCase();
  if (!todoCaixaUniforme) return limpo;

  return limpo
    .toLowerCase()
    .split(' ')
    .map((palavra, idx) => {
      if (!palavra) return '';
      if (idx > 0 && CONECTIVOS_CATEGORIA_PT.has(palavra)) {
        return palavra;
      }
      const matchLetra = palavra.match(/[\p{L}]/u);
      if (!matchLetra || matchLetra.index === undefined) return palavra;
      const pos = matchLetra.index;
      return (
        palavra.slice(0, pos) +
        palavra[pos].toLocaleUpperCase('pt-BR') +
        palavra.slice(pos + 1)
      );
    })
    .join(' ');
}

function pontuarRotuloCategoria(limpo: string): number {
  let pontos = 0;
  if (limpo !== limpo.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    pontos += 2;
  }
  if (limpo !== limpo.toLowerCase() && limpo !== limpo.toUpperCase()) {
    pontos += 2;
  }
  if (limpo[0] === limpo[0].toUpperCase() && limpo[0] !== limpo[0].toLowerCase()) {
    pontos += 1;
  }
  return pontos;
}

/**
 * Agrupa categorias equivalentes ignorando maiúsculas/minúsculas e acentos,
 * escolhendo a melhor grafia para exibição e ordenando em ordem alfabética PT-BR.
 */
export function agruparCategoriasUnicas(
  categorias: Array<string | null | undefined>
): CategoriaAgrupada[] {
  const mapa = new Map<string, { raw: string; score: number }>();

  for (const item of categorias) {
    const limpo = String(item ?? '').trim().replace(/\s+/g, ' ');
    if (!limpo) continue;
    const chave = normalizarChaveCategoria(limpo);
    if (!chave) continue;

    const score = pontuarRotuloCategoria(limpo);
    const existente = mapa.get(chave);
    if (!existente || score > existente.score) {
      mapa.set(chave, { raw: limpo, score });
    }
  }

  return Array.from(mapa.entries())
    .map(([chave, info]) => ({
      chave,
      label: formatarRotuloCategoria(info.raw),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base', numeric: true }));
}

/**
 * Verifica se a categoria do produto corresponde à categoria selecionada no filtro,
 * tratando 'todos'/'todas' e ignorando diferenças de maiúsculas/minúsculas e acentos.
 */
export function categoriaCorresponde(
  categoriaProduto?: string | null,
  categoriaSelecionada?: string | null
): boolean {
  const sel = String(categoriaSelecionada ?? '').trim();
  if (!sel || sel === 'todos' || sel === 'todas') return true;
  return normalizarChaveCategoria(categoriaProduto) === normalizarChaveCategoria(sel);
}
