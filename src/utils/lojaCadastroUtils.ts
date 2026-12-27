import { normalizarSlugLoja, type Supermercado } from '../types';

/**
 * Gera um ID único para uma nova loja cliente, impedindo que reutilizar o mesmo
 * CNPJ/CPF (ex.: mesmo dono abrindo uma Agropecuária e uma Lanchonete) ou um
 * identificador sem dígitos sobrescreva uma loja já existente.
 */
export function gerarIdUnicoNovaLoja(
  nome: string,
  cnpjOuIdentificador: string,
  lojasExistentes: Pick<Supermercado, 'id'>[],
  sufixoFn?: () => string
): string {
  const cnpjDigitos = String(cnpjOuIdentificador || '').replace(/\D/g, '');
  const slugNome = normalizarSlugLoja(nome || '');
  const baseId = cnpjDigitos
    ? `loja_${cnpjDigitos}`
    : slugNome
    ? `loja_${slugNome}`
    : 'loja_cliente';

  const idsExistentes = new Set(
    lojasExistentes.map((l) => String(l.id || '').trim()).filter(Boolean)
  );
  if (!idsExistentes.has(baseId)) {
    return baseId;
  }

  const gerarSufixo = () =>
    sufixoFn
      ? String(sufixoFn() || '').trim().replace(/[^a-z0-9]/gi, '').toLowerCase()
      : slugNome
      ? slugNome.slice(0, 12).replace(/[^a-z0-9]/g, '')
      : Math.random().toString(36).slice(2, 6);

  const sufixoBase = gerarSufixo() || Date.now().toString(36).slice(-4);
  let candidato = `${baseId}_${sufixoBase}`;
  let contador = 2;
  while (idsExistentes.has(candidato)) {
    candidato = `${baseId}_${sufixoBase}_${contador}`;
    contador += 1;
  }
  return candidato;
}

/**
 * Detecta se outra loja já ocupa o mesmo slug/nome normalizado, evitando conflito
 * nos links exclusivos (?loja=slug).
 */
export function encontrarLojaComMesmoSlug<
  T extends Pick<Supermercado, 'id' | 'nome' | 'slug'>
>(
  nome: string,
  lojasExistentes: T[],
  idIgnorar?: string | null
): T | undefined {
  const slugNovo = normalizarSlugLoja(nome || '');
  if (!slugNovo) return undefined;
  return lojasExistentes.find((l) => {
    if (idIgnorar && l.id === idIgnorar) return false;
    const slugNomeLoja = normalizarSlugLoja(l.nome || '');
    const slugDoc = String(l.slug || '').trim().toLowerCase();
    return slugNomeLoja === slugNovo || (slugDoc && slugDoc === slugNovo);
  });
}
