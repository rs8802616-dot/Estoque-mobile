import type { FoodExtraOption, FoodSizeOption, ItemEstoque, TaxaBairro } from '../types';

const TAMANHOS_PIZZA: FoodSizeOption[] = [
  { id: 'P', nome: 'Broto (4f)', detalhe: '4 fatias', maxSabores: 1, multiplicador: 0.7 },
  { id: 'M', nome: 'Média (6f)', detalhe: '6 fatias', maxSabores: 2, multiplicador: 0.85 },
  { id: 'G', nome: 'Grande (8f)', detalhe: '8 fatias', maxSabores: 2, multiplicador: 1 },
  { id: 'GG', nome: 'Gigante (12f)', detalhe: '12 fatias', maxSabores: 3, multiplicador: 1.35 },
];

const BORDAS_PIZZA: FoodExtraOption[] = [
  { nome: 'Sem borda', preco: 0 },
  { nome: 'Borda Catupiry', preco: 8 },
  { nome: 'Borda Cheddar', preco: 8 },
  { nome: 'Borda Chocolate', preco: 10 },
  { nome: 'Borda Vulcão Catupiry', preco: 14 },
];

const MASSAS_PIZZA: string[] = ['Tradicional', 'Fina Crocante', 'Pan (Grossa)', 'Integral'];

const TAMANHOS_BURGER: FoodSizeOption[] = [
  { id: 'S', nome: 'Simples (1 carne)', detalhe: 'Padrão', maxSabores: 1, multiplicador: 1 },
  { id: 'D', nome: 'Duplo (2 carnes)', detalhe: '+1 carne', maxSabores: 1, multiplicador: 1.35 },
  { id: 'C', nome: 'Combo (+Batata/Refri)', detalhe: 'Completo', maxSabores: 1, multiplicador: 1.5 },
];

const ADICIONAIS_BURGER: FoodExtraOption[] = [
  { nome: 'Bacon extra', preco: 5 },
  { nome: 'Cheddar cremoso', preco: 4 },
  { nome: 'Catupiry extra', preco: 5 },
  { nome: 'Cebola caramelizada', preco: 4 },
  { nome: 'Ovo', preco: 2.5 },
];

const TAMANHOS_ACAI: FoodSizeOption[] = [
  { id: '300', nome: 'Copo 300ml', detalhe: 'Individual', maxSabores: 1, multiplicador: 1 },
  { id: '500', nome: 'Copo 500ml', detalhe: 'Médio', maxSabores: 1, multiplicador: 1.35 },
  { id: '700', nome: 'Copo 700ml', detalhe: 'Grande', maxSabores: 1, multiplicador: 1.7 },
  { id: '1L', nome: 'Barca 1 Litro', detalhe: 'Para dividir', maxSabores: 1, multiplicador: 2.3 },
];

const ADICIONAIS_ACAI: FoodExtraOption[] = [
  { nome: 'Leite em pó (Ninho)', preco: 0 },
  { nome: 'Granola', preco: 0 },
  { nome: 'Paçoca', preco: 0 },
  { nome: 'Banana', preco: 0 },
  { nome: 'Morango', preco: 4 },
  { nome: 'Nutella', preco: 6 },
  { nome: 'Leite Condensado', preco: 2 },
  { nome: 'Creme de Ninho', preco: 4 },
];

export const ROTAS_EXEMPLO_ALPHALANCHES: TaxaBairro[] = [
  { id: 'rota_setor_a', nome: 'Setor A', taxa: 6 },
  { id: 'rota_setor_b', nome: 'Setor B', taxa: 6 },
  { id: 'rota_setor_c', nome: 'Setor C', taxa: 6 },
  { id: 'rota_setor_d', nome: 'Setor D', taxa: 6 },
  { id: 'rota_dois_marcos', nome: 'Dois Marcos', taxa: 7 },
  { id: 'rota_igarashi', nome: 'Igarashi', taxa: 7 },
  { id: 'rota_alphaville_pi', nome: 'Alphaville Pi', taxa: 8 },
  { id: 'rota_alphaville_sigme', nome: 'Alphaville Sigme', taxa: 8 },
  { id: 'rota_alphaville_delta', nome: 'Alphaville Delta', taxa: 9 },
  { id: 'rota_alphaville_omega', nome: 'Alphaville Omega', taxa: 9 },
  { id: 'rota_fazenda_vereda', nome: 'Fazenda Vereda', taxa: 10 },
  { id: 'rota_alphaville_beta', nome: 'Alphaville Beta', taxa: 11 },
  { id: 'rota_bunge', nome: 'BUNGE divisa', taxa: 12 },
  { id: 'rota_setor_chacara', nome: 'Setor de Chácara', taxa: 15 },
  { id: 'rota_aloj_ze_neto', nome: 'Alojamento Zé Neto', taxa: 25 },
  { id: 'rota_faz_fatima', nome: 'Fazenda Nossa Senhora de Fátima', taxa: 25 },
  { id: 'rota_faz_sta_barbara', nome: 'Fazenda Sta. Bárbara', taxa: 25 },
  { id: 'rota_padf', nome: 'PaDF', taxa: 30 },
  { id: 'rota_lamarao', nome: 'Lamarão', taxa: 35 },
  { id: 'rota_capao_seco', nome: 'Capão Seco', taxa: 40 },
  { id: 'rota_faz_alvorada', nome: 'Fazenda Alvorada', taxa: 50 },
];

function criarItemProducao(
  dados: Pick<ItemEstoque, 'codigo' | 'nome' | 'categoria' | 'preco_venda' | 'descricaoFood' | 'foto' | 'tipoFood'> &
    Partial<ItemEstoque>
): ItemEstoque {
  return {
    ...dados,
    descricao: dados.descricaoFood,
    preco_custo: Number(((dados.preco_venda || 0) * 0.38).toFixed(2)),
    quantidade: 99999,
    estoqueIlimitado: true,
    tipoCadastro: 'interno',
    isCustomizavel: Boolean(
      (dados.tamanhosFood && dados.tamanhosFood.length > 0) ||
        (dados.bordasFood && dados.bordasFood.length > 0) ||
        (dados.adicionaisFood && dados.adicionaisFood.length > 0)
    ),
    ativoFood: true,
    lote: 'PROD_INTERNA',
    validade: '2099-12-31',
    ncm: dados.tipoFood === 'pizza' ? '1905.90.90' : '2106.90.90',
    cfop: '5102',
    csosn: '102',
    origem_fiscal: '0',
  };
}

function criarBebidaControlada(
  dados: Pick<ItemEstoque, 'codigo' | 'nome' | 'preco_venda' | 'foto'> & Partial<ItemEstoque>
): ItemEstoque {
  return {
    ...dados,
    categoria: dados.categoria || 'Bebidas',
    tipoFood: 'simples',
    preco_custo: Number(((dados.preco_venda || 0) * 0.55).toFixed(2)),
    quantidade: dados.quantidade ?? 36,
    estoqueIlimitado: false,
    estoqueMinimoAlerta: 6,
    tipoCadastro: 'padrao',
    enviarParaCozinha: false,
    isCustomizavel: false,
    ativoFood: true,
    lote: 'UNICO',
    validade: '2027-12-31',
    ncm: '2202.10.00',
    cest: '03.010.00',
    cfop: '5405',
    csosn: '500',
    origem_fiscal: '0',
  };
}

export const PRODUTOS_EXEMPLO_ALPHALANCHES: ItemEstoque[] = [
  // ==========================================
  // PIZZAS (Tamanhos, Bordas, Massas e Meio a Meio)
  // ==========================================
  criarItemProducao({
    codigo: 'PIZ-01',
    nome: 'Pizza Calabresa',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 55,
    destaqueFood: true,
    descricaoFood: 'Molho de tomate artesanal, mussarela, calabresa defumada fatiada e cebola fresca.',
    foto: 'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-02',
    nome: 'Pizza Frango com Catupiry',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 62,
    destaqueFood: true,
    descricaoFood: 'Molho especial, peito de frango suculento desfiado e autêntico requeijão Catupiry.',
    foto: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-03',
    nome: 'Pizza 4 Queijos',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 64,
    descricaoFood: 'Mussarela selecionada, provolone defumado, gorgonzola suave e requeijão cremoso.',
    foto: 'https://images.unsplash.com/photo-1573821663912-569905455b1c?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-04',
    nome: 'Pizza Portuguesa',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 58,
    descricaoFood: 'Presunto magro, ovos cozidos picados, cebola roxa, ervilha fresca, mussarela e azeitonas.',
    foto: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-05',
    nome: 'Pizza Margherita',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 56,
    descricaoFood: 'Mussarela fatiada especial, rodelas de tomate maduro e folhas de manjericão fresco.',
    foto: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-06',
    nome: 'Pizza Pepperoni',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 68,
    destaqueFood: true,
    descricaoFood: 'Generosa camada de fatias tostadas de pepperoni premium sobre queijo mussarela.',
    foto: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),
  criarItemProducao({
    codigo: 'PIZ-07',
    nome: 'Pizza Chocolate com Morango',
    categoria: 'Pizzas',
    tipoFood: 'pizza',
    preco_venda: 52,
    descricaoFood: 'Massa fina assada coberta com ganache de chocolate ao leite e morangos frescos.',
    foto: 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_PIZZA,
    bordasFood: BORDAS_PIZZA,
    massasFood: MASSAS_PIZZA,
  }),

  // ==========================================
  // HAMBÚRGUERES (Fotos e descrições reais do atlas-os)
  // ==========================================
  criarItemProducao({
    codigo: 'LAN-01',
    nome: "Gama'S Bergue 2.0",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 36.9,
    destaqueFood: true,
    descricaoFood: 'Pão brioche ou gergelim, carne de 180g, maionese, 4 fatias de queijos e bacon crocante.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a07/1784056303008.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-02',
    nome: "Gama'S Noeel",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 26.6,
    destaqueFood: true,
    descricaoFood: 'Pão brioche ou gergelim, carne de 150g, bacon, cheddar, maionese, alface, tomate, cebola roxa e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a03/1784056107253.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-03',
    nome: "Gama'S One",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 38.9,
    destaqueFood: true,
    descricaoFood: 'Pão brioche ou gergelim, maionese, 3 carnes de 100g, mussarela, cheddar, queijo prato, triplo bacon, alface e mix de molhos.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a06/1784058073626.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-04',
    nome: "Gama'S Hugo-Loso",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 39.0,
    descricaoFood: 'Pão australiano, hambúrguer de 180g, maionese, duplo cheddar, cebola caramelizada, bacon e molho apimentado.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a14/1784056631596.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-05',
    nome: "Gama'S Demm",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 38.8,
    descricaoFood: 'Pão australiano, carne de 180g, dois queijos do reino, triplo bacon, cebola roxa, maionese e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a10/1783869064727.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-06',
    nome: "Gama'S Uandha",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 30.5,
    descricaoFood: 'Pão brioche ou gergelim, hambúrguer de 150g, picles de pepino, mussarela, cheddar, bacon, picles de cebola e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a12/1788397119704.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-07',
    nome: "Gama'S Jôrico",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 30.8,
    descricaoFood: 'Pão brioche ou gergelim, 2 carnes de 100g, duplo cheddar, maionese, alface, tomate, cebola roxa e maionese verde.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a11/1784056432808.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-08',
    nome: "Gama'S Monny",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 24.7,
    descricaoFood: 'Pão brioche ou gergelim, carne de 120g, mussarela, calabresa, alface, tomate, cebola roxa, maionese e maionese verde.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a09/1788397407361.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-09',
    nome: "Gama'S Laurichicken",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 26.5,
    descricaoFood: 'Pão brioche ou gergelim, frango empanado de 100g, alface, bacon, maionese e molho barbecue.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a08/1784080602145.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-10',
    nome: "Gama'S Yarlley",
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 19.0,
    descricaoFood: 'Pão brioche ou gergelim, smash de 100g, mussarela, maionese e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/a05/1784058085588.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-11',
    nome: 'Hambúrguer M&M',
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 23.9,
    descricaoFood: 'Pão brioche, carne industrial, presunto, bacon, ovo, mussarela, maionese, alface, tomate e milho.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/i01/1785286212951.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),
  criarItemProducao({
    codigo: 'LAN-12',
    nome: 'Hambúrguer Gê',
    categoria: 'Hambúrgueres & Lanches',
    tipoFood: 'burger',
    preco_venda: 28.5,
    descricaoFood: 'Pão brioche, duas carnes industriais, presunto, bacon, ovo, mussarela, maionese, alface, tomate, cebola roxa e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/i04/1787092561758.jpg',
    tamanhosFood: TAMANHOS_BURGER,
    adicionaisFood: ADICIONAIS_BURGER,
  }),

  // ==========================================
  // AÇAÍ & SOBREMESAS
  // ==========================================
  criarItemProducao({
    codigo: 'ACA-01',
    nome: 'Açaí Tradicional Cremoso',
    categoria: 'Açaí & Sobremesas',
    tipoFood: 'acai',
    preco_venda: 18.0,
    destaqueFood: true,
    descricaoFood: 'Açaí batido super cremoso com acompanhamentos grátis à sua escolha (Leite Ninho, Granola, Paçoca, Banana).',
    foto: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_ACAI,
    adicionaisFood: ADICIONAIS_ACAI,
  }),
  criarItemProducao({
    codigo: 'ACA-02',
    nome: 'Açaí Morango com Leite Ninho',
    categoria: 'Açaí & Sobremesas',
    tipoFood: 'acai',
    preco_venda: 22.0,
    destaqueFood: true,
    descricaoFood: 'Açaí cremoso montado em camadas com morangos frescos, creme de Ninho e leite em pó.',
    foto: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_ACAI,
    adicionaisFood: ADICIONAIS_ACAI,
  }),
  criarItemProducao({
    codigo: 'ACA-03',
    nome: 'Açaí Nutella Supreme',
    categoria: 'Açaí & Sobremesas',
    tipoFood: 'acai',
    preco_venda: 26.0,
    descricaoFood: 'Açaí puro em camadas generosas com creme de avelã Nutella, leite Ninho e paçoca crocante.',
    foto: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=600&auto=format&fit=crop&q=80',
    tamanhosFood: TAMANHOS_ACAI,
    adicionaisFood: ADICIONAIS_ACAI,
  }),
  criarItemProducao({
    codigo: 'ACA-04',
    nome: 'Pudim Ninho Caseiro',
    categoria: 'Açaí & Sobremesas',
    tipoFood: 'simples',
    preco_venda: 14.9,
    descricaoFood: 'Pudim caseiro cremoso feito com leite Ninho e calda dourada.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/pd2/1784338292557.jpg',
  }),

  // ==========================================
  // PORÇÕES & BATATAS (Fotos reais do atlas-os)
  // ==========================================
  criarItemProducao({
    codigo: 'POR-01',
    nome: 'Batata Premium',
    categoria: 'Porções & Petiscos',
    tipoFood: 'simples',
    preco_venda: 40.0,
    descricaoFood: 'Batata frita crocante com cheddar cremoso, calabresa, bacon, mussarela e molho especial.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/b16/1785546081240.jpg',
  }),
  criarItemProducao({
    codigo: 'POR-02',
    nome: 'Frango Crocante tipo KFC (250g)',
    categoria: 'Porções & Petiscos',
    tipoFood: 'simples',
    preco_venda: 25.0,
    descricaoFood: 'Frango empanado crocante em porção pequena de 250g.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/k01/1784078345983.jpg',
  }),
  criarItemProducao({
    codigo: 'POR-03',
    nome: 'Calabresa com Batata ou Mandioca',
    categoria: 'Porções & Petiscos',
    tipoFood: 'simples',
    preco_venda: 45.0,
    descricaoFood: 'Calabresa acebolada na chapa acompanhada de batata frita ou mandioca.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p18/1785549396156.jpg',
  }),
  criarItemProducao({
    codigo: 'POR-04',
    nome: 'Carne de Sol com Batata ou Mandioca',
    categoria: 'Porções & Petiscos',
    tipoFood: 'simples',
    preco_venda: 69.0,
    descricaoFood: 'Porção generosa de carne de sol acebolada acompanhada de batata frita ou mandioca.',
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p02/1785547259873.jpg',
  }),

  // ==========================================
  // BEBIDAS (Estoque controlado + fotos reais do atlas-os)
  // ==========================================
  criarBebidaControlada({
    codigo: 'BEB-01',
    nome: 'Coca-Cola 2L',
    preco_venda: 14.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p178717355516958/1787872147231.jpg',
  }),
  criarBebidaControlada({
    codigo: 'BEB-02',
    nome: 'Coca-Cola 1,5L',
    preco_venda: 12.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/rg15/1785289877256.jpg',
  }),
  criarBebidaControlada({
    codigo: 'BEB-03',
    nome: 'Coca-Cola 600ml',
    preco_venda: 8.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p1785187147839309/1785289479946.jpg',
  }),
  criarBebidaControlada({
    codigo: 'BEB-04',
    nome: 'Coca-Cola Lata 310ml',
    preco_venda: 6.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/rl01/1785288665238.jpg',
  }),
  criarBebidaControlada({
    codigo: 'BEB-05',
    nome: 'Guaraná 600ml',
    preco_venda: 8.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p178492876773688/1785289518988.jpg',
  }),
  criarBebidaControlada({
    codigo: 'BEB-06',
    nome: 'Suco Polpa de Morango',
    preco_venda: 9.0,
    foto: 'https://ywjixcqrydhplqoxqmuz.supabase.co/storage/v1/object/public/product-images/p1785190205247151/1787871297247.jpg',
  }),
];
