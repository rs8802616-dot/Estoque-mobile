import type { ComandaLocal, ItemComanda, ItemEstoque } from '../types';

export const QUICK_OBS_BEBIDA = [
  'Sem gelo',
  'Gelo e limão',
  'Copo com gelo',
  'Bem gelada',
  'Sem açúcar',
  'Para viagem',
] as const;

export const QUICK_OBS_COZINHA = [
  'Sem cebola',
  'Sem tomate',
  'Bem passada',
  'Ao ponto',
  'Caprichar no queijo',
  'Sem maionese',
  'Molho à parte',
  'Para viagem',
] as const;

function normalizarTexto(txt?: string): string {
  return String(txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const TERMOS_BEBIDA = [
  'bebida',
  'refrigerante',
  'cerveja',
  'suco',
  'agua',
  'chopp',
  'energetico',
  'coca',
  'guarana',
  'fanta',
  'sprite',
  'pepsi',
  'heineken',
  'skol',
  'brahma',
  'budweiser',
  'red bull',
  'monster',
  'h2oh',
  'schweppes',
  'del valle',
  'lata 310',
  '350ml',
  '600ml',
  '1,5l',
  '2l',
];

const TERMOS_BEBIDA_PREPARADA = [
  'suco natural',
  'polpa',
  'vitamina',
  'milk',
  'shake',
  'caipirinha',
  'drink',
  'cafe',
  'capuccino',
  'cappuccino',
  'cha gelado',
  'limonada',
];

const TERMOS_BEBIDA_PRATELEIRA = [
  'refrigerante',
  'coca',
  'guarana',
  'fanta',
  'sprite',
  'pepsi',
  'heineken',
  'skol',
  'brahma',
  'budweiser',
  'cerveja',
  'energetico',
  'red bull',
  'monster',
  'h2oh',
  'schweppes',
  'del valle',
  'agua',
  'lata 310',
  '350ml',
  '600ml',
  '1,5l',
  '2l',
  'garrafa',
  'long neck',
  'lata',
  'pet',
];

export function ehProdutoBebidaFood(
  prod: Pick<ItemEstoque, 'categoria' | 'nome' | 'tipoFood'>
): boolean {
  const cat = normalizarTexto(prod.categoria);
  const nome = normalizarTexto(prod.nome);
  const alvo = `${cat} ${nome}`;
  if (TERMOS_BEBIDA.some((t) => alvo.includes(t))) return true;
  if (cat.includes('caf')) return true;
  return false;
}

export function ehBebidaPrateleiraNaoCozinha(
  prod: Pick<ItemEstoque, 'categoria' | 'nome' | 'tipoFood' | 'estoqueIlimitado'>
): boolean {
  const cat = normalizarTexto(prod.categoria);
  const nome = normalizarTexto(prod.nome);
  const alvo = `${cat} ${nome}`;

  if (TERMOS_BEBIDA_PREPARADA.some((t) => alvo.includes(t))) {
    return false;
  }
  if (TERMOS_BEBIDA_PRATELEIRA.some((t) => alvo.includes(t))) {
    return true;
  }
  if (ehProdutoBebidaFood(prod) && prod.estoqueIlimitado === false) {
    return true;
  }
  return false;
}

export function produtoVaiParaCozinha(
  prod: Pick<
    ItemEstoque,
    | 'enviarParaCozinha'
    | 'tipoCadastro'
    | 'isCustomizavel'
    | 'categoria'
    | 'nome'
    | 'tipoFood'
    | 'estoqueIlimitado'
  >
): boolean {
  if (typeof prod.enviarParaCozinha === 'boolean') {
    return prod.enviarParaCozinha;
  }
  if (ehBebidaPrateleiraNaoCozinha(prod)) {
    return false;
  }
  return prod.tipoCadastro === 'interno' || Boolean(prod.isCustomizavel);
}

export function itemComandaVaiParaCozinha(
  it: ItemComanda,
  estoque: ItemEstoque[]
): boolean {
  if (typeof it.vaiParaCozinha === 'boolean') {
    return it.vaiParaCozinha;
  }
  const codNorm = String(it.codigo || '').trim().toLowerCase();
  const nomeNorm = normalizarTexto(it.nome);
  const prod = estoque.find(
    (p) =>
      (codNorm && String(p.codigo || '').trim().toLowerCase() === codNorm) ||
      (nomeNorm && normalizarTexto(p.nome) === nomeNorm)
  );
  if (prod) {
    return produtoVaiParaCozinha(prod);
  }
  if (
    ehBebidaPrateleiraNaoCozinha({
      nome: it.nome,
      categoria: '',
      estoqueIlimitado: it.estoqueIlimitado,
    })
  ) {
    return false;
  }
  return it.tipoCadastro === 'interno' || Boolean(it.detalheCustomizacao);
}

export function comandaTemItensParaCozinha(
  cmd: ComandaLocal,
  estoque: ItemEstoque[]
): boolean {
  return cmd.itens.some((it) => !it.cancelado && itemComandaVaiParaCozinha(it, estoque));
}
