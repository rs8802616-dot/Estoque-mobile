import type {
  FoodExtraOption,
  FoodSizeOption,
  ItemEstoque,
  SegmentoLoja,
  Supermercado,
  TipoFoodProduto,
} from '../types';

export interface OpcaoSegmentoLoja {
  id: SegmentoLoja;
  icone: string;
  rotulo: string;
  resumo: string;
}

export const OPCOES_SEGMENTO_LOJA: OpcaoSegmentoLoja[] = [
  {
    id: 'adega_bebidas',
    icone: '🍺',
    rotulo: 'Adega / Bebidas & Conveniência',
    resumo: 'Padrão atual: código de barras EAN, validade, lotes e produtos de balcão (doses, espetinhos, gelo).',
  },
  {
    id: 'mercado_mercearia',
    icone: '🛒',
    rotulo: 'Minimercado / Mercearia',
    resumo: 'Foco em produtos com código de barras, controle de lotes, validade e integração de balança.',
  },
  {
    id: 'utilidades_lar',
    icone: '🍽️',
    rotulo: 'Utilidades do Lar / Bazar & Variedades',
    resumo:
      'Código de barras opcional + gerador de código/etiqueta, estoque controlado, sem exigir validade e categorias de casa & cozinha.',
  },
  {
    id: 'agropecuaria',
    icone: '🌾',
    rotulo: 'Agropecuária & Casa Rural',
    resumo:
      'Tema verde agro no PDV, Orçamentos no lugar de Comandas, cadastro livre ou com código de barras e categorias agro/pet/ferragens.',
  },
  {
    id: 'food_service',
    icone: '🍔',
    rotulo: 'Hamburgueria, Pizzaria & Açaí (Lanches)',
    resumo:
      'Painel completo de Salão/Mesas, Cozinha (KDS), Balcão e Cardápio Digital com montagem de Pizza (tamanhos/bordas/2 sabores), Hambúrguer e Açaí com adicionais.',
  },
];

export const CATEGORIAS_FOOD_SERVICE: string[] = [
  '🍕 Pizzas',
  '🍔 Hambúrgueres & Lanches',
  '🫐 Açaí & Sobremesas',
  '🍟 Porções & Petiscos',
  '🥤 Bebidas & Sucos',
  '🍺 Cervejas & Drinks',
];

export const ATALHOS_PREFIXO_FOOD_SERVICE: {
  pref: string;
  label: string;
  cat: string;
  presetFood?: TipoFoodProduto;
}[] = [
  { pref: 'PIZ', label: '🍕 Pizza', cat: '🍕 Pizzas', presetFood: 'pizza' },
  { pref: 'HAM', label: '🍔 Hambúrguer', cat: '🍔 Hambúrgueres & Lanches', presetFood: 'burger' },
  { pref: 'ACA', label: '🫐 Açaí', cat: '🫐 Açaí & Sobremesas', presetFood: 'acai' },
  { pref: 'POR', label: '🍟 Porções', cat: '🍟 Porções & Petiscos', presetFood: 'simples' },
  { pref: 'BEB', label: '🥤 Bebidas', cat: '🥤 Bebidas & Sucos', presetFood: 'simples' },
];

export const PRESETS_MONTAGEM_FOOD: Record<
  Exclude<TipoFoodProduto, 'simples'>,
  {
    tamanhosFood: FoodSizeOption[];
    bordasFood: FoodExtraOption[];
    adicionaisFood: FoodExtraOption[];
    maxAdicionaisGratis?: number;
  }
> = {
  pizza: {
    tamanhosFood: [
      { id: 'P', nome: 'Broto (4 fatias)', detalhe: '1 sabor', maxSabores: 1, multiplicador: 0.7 },
      { id: 'M', nome: 'Média (6 fatias)', detalhe: 'Até 2 sabores', maxSabores: 2, multiplicador: 0.85 },
      { id: 'G', nome: 'Grande (8 fatias)', detalhe: 'Até 2 sabores', maxSabores: 2, multiplicador: 1 },
      { id: 'GG', nome: 'Família (12 fatias)', detalhe: 'Até 3 sabores', maxSabores: 3, multiplicador: 1.35 },
    ],
    bordasFood: [
      { nome: 'Sem borda', preco: 0 },
      { nome: 'Catupiry', preco: 8 },
      { nome: 'Cheddar', preco: 8 },
      { nome: 'Chocolate', preco: 10 },
    ],
    adicionaisFood: [
      { nome: 'Bacon extra', preco: 6 },
      { nome: 'Catupiry extra', preco: 6 },
      { nome: 'Mussarela extra', preco: 7 },
      { nome: 'Azeitona', preco: 3 },
    ],
  },
  burger: {
    tamanhosFood: [
      { id: 'S', nome: 'Simples (1 carne)', detalhe: 'Padrão', maxSabores: 1, multiplicador: 1 },
      { id: 'D', nome: 'Duplo (2 carnes)', detalhe: '+1 hambúrguer', maxSabores: 1, multiplicador: 1.35 },
      { id: 'C', nome: 'Combo (+Batata e Refri)', detalhe: 'Completo', maxSabores: 1, multiplicador: 1.5 },
    ],
    bordasFood: [],
    adicionaisFood: [
      { nome: 'Bacon crocante', preco: 4 },
      { nome: 'Cheddar cremoso', preco: 3.5 },
      { nome: 'Ovo', preco: 2.5 },
      { nome: 'Hambúrguer extra', preco: 7 },
      { nome: 'Molho especial', preco: 2 },
    ],
  },
  acai: {
    tamanhosFood: [
      { id: '300', nome: 'Copo 300ml', detalhe: 'Individual', maxSabores: 1, multiplicador: 1 },
      { id: '500', nome: 'Copo 500ml', detalhe: 'Médio', maxSabores: 1, multiplicador: 1.35 },
      { id: '700', nome: 'Copo 700ml', detalhe: 'Grande', maxSabores: 1, multiplicador: 1.7 },
      { id: '1L', nome: 'Barca / Pote 1 Litro', detalhe: 'Para dividir', maxSabores: 1, multiplicador: 2.3 },
    ],
    bordasFood: [],
    maxAdicionaisGratis: 3,
    adicionaisFood: [
      { nome: 'Leite em pó (Ninho)', preco: 0 },
      { nome: 'Granola', preco: 0 },
      { nome: 'Paçoca', preco: 0 },
      { nome: 'Banana', preco: 0 },
      { nome: 'Morango', preco: 4 },
      { nome: 'Nutella', preco: 6 },
      { nome: 'Leite Condensado', preco: 2 },
      { nome: 'Creme de Ninho', preco: 4 },
    ],
  },
};

export const CATEGORIAS_AGROPECUARIA: string[] = [
  '🐕 Rações & Nutrição Animal',
  '💊 Medicamentos & Veterinária',
  '🌱 Sementes, Mudas & Adubos',
  '🧪 Defensivos & Fertilizantes',
  '🔧 Ferramentas & Ferragens',
  '🪢 Cercas, Arames & Cordas',
  '🐴 Selaria & Acessórios Rurais',
  '🪴 Jardinagem & Irrigação',
  '🐾 Acessórios Pet & Banho',
  '📦 Geral Agropecuária',
];

export const ATALHOS_PREFIXO_AGROPECUARIA: {
  pref: string;
  label: string;
  cat: string;
}[] = [
  { pref: 'RAC', label: '🐕 Rações', cat: '🐕 Rações & Nutrição Animal' },
  { pref: 'VET', label: '💊 Veterinária', cat: '💊 Medicamentos & Veterinária' },
  { pref: 'SEM', label: '🌱 Sementes/Adubo', cat: '🌱 Sementes, Mudas & Adubos' },
  { pref: 'FER', label: '🔧 Ferramentas', cat: '🔧 Ferramentas & Ferragens' },
  { pref: 'JAR', label: '🪴 Jardinagem', cat: '🪴 Jardinagem & Irrigação' },
  { pref: 'PET', label: '🐾 Pet Shop', cat: '🐾 Acessórios Pet & Banho' },
  { pref: 'AGR', label: '🌾 Geral Agro', cat: '📦 Geral Agropecuária' },
];

export const SUGESTOES_VARIACAO_AGROPECUARIA: string[] = [
  'Saco 25kg',
  'Saco 15kg',
  'Saco 10kg',
  'Granel / Kg',
  '1 Litro',
  '500ml',
  '100ml',
  'Unidade',
  'Rolo / Metro',
  'Dose / Caixa',
];

export const CATEGORIAS_UTILIDADES_LAR: string[] = [
  '🍽️ Louças, Pratos & Travessas',
  '🥛 Copos, Taças, Canecas & Jarras',
  '🍴 Talheres & Utensílios de Cozinha',
  '🍳 Panelas, Formas & Assadeiras',
  '🧺 Potes, Plásticos & Organização',
  '♨️ Garrafas Térmicas & Marmitas',
  '🧹 Limpeza, Lavanderia & Lixeiras',
  '🛁 Banheiro & Utilidades Domésticas',
  '🏠 Decoração, Cama, Mesa & Banho',
  '🎁 Presentes, Bazar & Variedades',
];

export const ATALHOS_PREFIXO_UTILIDADES_LAR: {
  pref: string;
  label: string;
  cat: string;
}[] = [
  { pref: 'LOU', label: '🍽️ Louças/Pratos', cat: '🍽️ Louças, Pratos & Travessas' },
  { pref: 'COP', label: '🥛 Copos/Canecas', cat: '🥛 Copos, Taças, Canecas & Jarras' },
  { pref: 'TAL', label: '🍴 Talheres/Utens.', cat: '🍴 Talheres & Utensílios de Cozinha' },
  { pref: 'PAN', label: '🍳 Panelas/Formas', cat: '🍳 Panelas, Formas & Assadeiras' },
  { pref: 'PLA', label: '🧺 Potes/Plásticos', cat: '🧺 Potes, Plásticos & Organização' },
  { pref: 'LIM', label: '🧹 Limpeza/Casa', cat: '🧹 Limpeza, Lavanderia & Lixeiras' },
  { pref: 'DEC', label: '🏠 Decoração/Lar', cat: '🏠 Decoração, Cama, Mesa & Banho' },
  { pref: 'LAR', label: '🏷️ Geral Lar', cat: '🎁 Presentes, Bazar & Variedades' },
];

export const SUGESTOES_VARIACAO_LAR: string[] = [
  'Inox',
  'Vidro',
  'Plástico',
  'Porcelana',
  'Alumínio',
  'Silicone',
  'Madeira',
  'Branco',
  'Preto',
  'Transparente',
  'Unidade Avulsa',
  'Jogo 6 pçs',
  'Jogo 12 pçs',
];

export function obterSegmentoLoja(
  loja?: Pick<Supermercado, 'segmentoLoja'> | null
): SegmentoLoja {
  const seg = loja?.segmentoLoja;
  if (
    seg === 'utilidades_lar' ||
    seg === 'mercado_mercearia' ||
    seg === 'adega_bebidas' ||
    seg === 'agropecuaria' ||
    seg === 'food_service'
  ) {
    return seg;
  }
  return 'adega_bebidas';
}

export function ehLojaSegmentoUtilidadesLar(
  loja?: Pick<Supermercado, 'segmentoLoja'> | null
): boolean {
  return obterSegmentoLoja(loja) === 'utilidades_lar';
}

export function ehLojaSegmentoAgropecuaria(
  loja?: Pick<Supermercado, 'segmentoLoja'> | null
): boolean {
  return obterSegmentoLoja(loja) === 'agropecuaria';
}

export function ehLojaSegmentoFoodService(
  loja?: Pick<Supermercado, 'segmentoLoja'> | null
): boolean {
  return obterSegmentoLoja(loja) === 'food_service';
}

/**
 * Define se a loja opera com o Cadastro Livre / Híbrido (código de barras opcional,
 * geração automática de SKU ou EAN-13 interno, estoque controlado e validade opcional).
 * Respeita o override explícito do Dono do App em `permissoesLoja.cadastro_livre_sem_codigo_barras`;
 * quando não definido, ativa automaticamente para `utilidades_lar`, `agropecuaria` e `food_service`.
 */
export function lojaUsaCadastroLivreSemEan(
  loja?: Pick<Supermercado, 'segmentoLoja' | 'permissoesLoja'> | null
): boolean {
  const flagExplicita = loja?.permissoesLoja?.cadastro_livre_sem_codigo_barras;
  if (flagExplicita === true) return true;
  if (flagExplicita === false) return false;
  const seg = obterSegmentoLoja(loja);
  return seg === 'utilidades_lar' || seg === 'agropecuaria' || seg === 'food_service';
}

/**
 * Calcula o dígito verificador oficial Módulo 10 de um código EAN-13 a partir dos 12 primeiros dígitos.
 */
export function calcularDigitoVerificadorEan13(base12: string): number {
  const limpo = String(base12 || '').replace(/\D/g, '');
  if (limpo.length !== 12) return 0;
  let soma = 0;
  for (let i = 0; i < 12; i += 1) {
    soma += Number(limpo[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (soma % 10)) % 10;
}

function calcularHashNumericoLoja4Digitos(lojaId?: string): string {
  const texto = String(lojaId || 'loja_padrao').trim() || 'loja_padrao';
  let hash = 5381;
  for (let i = 0; i < texto.length; i += 1) {
    hash = ((hash << 5) + hash + texto.charCodeAt(i)) >>> 0;
  }
  const num = (hash % 9999) + 1;
  return String(num).padStart(4, '0');
}

/**
 * Gera um código de barras EAN-13 interno exclusivo da loja (prefixo GS1 `040` de circulação restrita).
 * - Não começa com `'2'`, evitando qualquer conflito com etiquetas pesáveis de balança Toledo/Filizola.
 * - Não começa com `'789'`, evitando qualquer colisão com códigos EAN industriais no Catálogo Master.
 * - Passa na validação oficial `validarChecksumEAN13` e imprime barras EAN-13 reais no módulo de Etiquetas.
 */
export function gerarEan13InternoUnicoParaLoja(
  estoqueLoja: ItemEstoque[],
  lojaId?: string,
  codigoIgnorar: string = ''
): string {
  const loja4 = calcularHashNumericoLoja4Digitos(lojaId);
  const prefixo7 = `040${loja4}`;
  const ignorarNorm = String(codigoIgnorar || '').trim().toLowerCase();

  const usados = new Set<string>();
  let maxSeq = 0;

  for (const item of estoqueLoja || []) {
    if (!item) continue;
    for (const bruto of [item.codigo, item.codigo_barras]) {
      const c = String(bruto || '').trim();
      if (!c) continue;
      const lower = c.toLowerCase();
      if (ignorarNorm && lower === ignorarNorm) continue;
      usados.add(lower);

      if (/^\d{13}$/.test(c) && c.startsWith(prefixo7)) {
        const seqStr = c.slice(7, 12);
        const seqNum = parseInt(seqStr, 10);
        if (Number.isFinite(seqNum) && seqNum > maxSeq) {
          maxSeq = seqNum;
        }
      }
    }
  }

  let seq = maxSeq + 1;
  while (seq <= 99999) {
    const base12 = `${prefixo7}${String(seq).padStart(5, '0')}`;
    const dv = calcularDigitoVerificadorEan13(base12);
    const ean13 = `${base12}${dv}`;
    if (!usados.has(ean13.toLowerCase())) {
      return ean13;
    }
    seq += 1;
  }

  const fallbackSeq = String(Date.now() % 100000).padStart(5, '0');
  const baseFallback = `${prefixo7}${fallbackSeq}`;
  return `${baseFallback}${calcularDigitoVerificadorEan13(baseFallback)}`;
}

/**
 * Identifica se um código é um SKU curto interno (ex.: `COP-01`, `LOU-02`, `LAR-10`)
 * ou um EAN-13 interno de circulação restrita (`040...`), devendo permanecer isolado na loja (`exclusivoLoja: true`)
 * sem ser enviado para o Catálogo Global compartilhado entre adegas/mercados.
 */
export function ehCodigoGeradoInternoLoja(codigo?: string | null): boolean {
  const limpo = String(codigo || '').trim();
  if (!limpo) return true;
  if (/^040\d{10}$/.test(limpo)) return true;
  if (/^[A-Za-z]{2,8}-\d{1,8}$/.test(limpo)) return true;
  if (!/^\d{8,14}$/.test(limpo)) return true;
  return false;
}

/**
 * Resolve o prefixo curto ideal com base na categoria escolhida para lojas de Utilidades do Lar.
 */
export function inferirPrefixoPorCategoriaLar(categoria?: string | null): string {
  const cat = String(categoria || '').toLowerCase();
  if (cat.includes('louça') || cat.includes('louca') || cat.includes('prato') || cat.includes('travessa')) {
    return 'LOU';
  }
  if (cat.includes('copo') || cat.includes('taça') || cat.includes('taca') || cat.includes('caneca') || cat.includes('jarra')) {
    return 'COP';
  }
  if (cat.includes('talher') || cat.includes('colher') || cat.includes('faca') || cat.includes('garfo') || cat.includes('utens')) {
    return 'TAL';
  }
  if (cat.includes('panela') || cat.includes('forma') || cat.includes('assadeira')) {
    return 'PAN';
  }
  if (cat.includes('pote') || cat.includes('plást') || cat.includes('plast') || cat.includes('organiz')) {
    return 'PLA';
  }
  if (cat.includes('térmic') || cat.includes('termic') || cat.includes('marmita')) {
    return 'TER';
  }
  if (cat.includes('limpeza') || cat.includes('lavanderia') || cat.includes('lixeira')) {
    return 'LIM';
  }
  if (cat.includes('decora') || cat.includes('cama') || cat.includes('mesa') || cat.includes('banho')) {
    return 'DEC';
  }
  return 'LAR';
}

/**
 * Adiciona ou remove um termo rápido (ex.: "Inox", "Vidro", "Jogo 6 pçs") no campo de variação/detalhe.
 */
export function alternarTermoVariacaoDetalhe(atual: string, termo: string): string {
  const t = String(termo || '').trim();
  if (!t) return atual;
  const partes = String(atual || '')
    .split('•')
    .map((p) => p.trim())
    .filter(Boolean);

  const idx = partes.findIndex((p) => p.toLowerCase() === t.toLowerCase());
  if (idx !== -1) {
    partes.splice(idx, 1);
  } else {
    partes.push(t);
  }
  return partes.join(' • ').slice(0, 160);
}
