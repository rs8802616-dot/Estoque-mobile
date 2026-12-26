import type { ItemEstoque, PedidoDelivery, Venda } from '../types';

export interface ItemRankingMaisPedido {
  codigo: string;
  nome: string;
  quantidade: number;
}

function normalizarChaveItem(codigo?: string, nome?: string): string {
  const codLimpo = String(codigo || '').trim().toLowerCase();
  if (codLimpo) return `cod:${codLimpo}`;
  const nomeBase = String(nome || '')
    .split('(')[0]
    .trim()
    .toLowerCase();
  return nomeBase ? `nome:${nomeBase}` : '';
}

function limparNomeProduto(nome?: string): string {
  return String(nome || '')
    .split('(')[0]
    .trim();
}

export function calcularRankingMaisPedidosReais({
  vendas = [],
  pedidosDelivery = [],
  limite = 15,
}: {
  vendas?: Venda[];
  pedidosDelivery?: PedidoDelivery[];
  limite?: number;
}): ItemRankingMaisPedido[] {
  const contagem = new Map<string, ItemRankingMaisPedido>();
  const pedidosJaContados = new Set<string>();

  const somarItem = (codigo?: string, nome?: string, qtdRaw?: number) => {
    const qtd = Number(qtdRaw) || 0;
    if (!Number.isFinite(qtd) || qtd <= 0) return;
    const chave = normalizarChaveItem(codigo, nome);
    if (!chave) return;
    const atual = contagem.get(chave);
    const codLimpo = String(codigo || '').trim();
    const nomeLimpo = limparNomeProduto(nome) || codLimpo || 'Produto';
    if (atual) {
      atual.quantidade = Number((atual.quantidade + qtd).toFixed(3));
      if (!atual.codigo && codLimpo) atual.codigo = codLimpo;
      if (!atual.nome && nomeLimpo) atual.nome = nomeLimpo;
    } else {
      contagem.set(chave, {
        codigo: codLimpo,
        nome: nomeLimpo,
        quantidade: Number(qtd.toFixed(3)),
      });
    }
  };

  for (const v of vendas) {
    if (!v || v.status === 'estornada') continue;
    if (v.pedidoDeliveryId) {
      pedidosJaContados.add(String(v.pedidoDeliveryId).trim());
    }
    if (v.id && String(v.id).startsWith('ven_')) {
      pedidosJaContados.add(String(v.id).slice(4).trim());
    }
    for (const it of v.itens || []) {
      somarItem(it.codigo, it.nome, it.quantidade);
    }
  }

  for (const p of pedidosDelivery) {
    if (!p || p.status === 'cancelado') continue;
    const pid = String(p.id || '').trim();
    if (pid && pedidosJaContados.has(pid)) continue;
    if (pid) pedidosJaContados.add(pid);
    for (const it of p.itens || []) {
      somarItem(it.codigo, it.nome, it.quantidade);
    }
  }

  return Array.from(contagem.values())
    .filter((item) => item.quantidade > 0)
    .sort((a, b) => {
      if (b.quantidade !== a.quantidade) return b.quantidade - a.quantidade;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    })
    .slice(0, Math.max(1, limite));
}

export function obterTop3MaisPedidosCardapio({
  estoqueAtivo = [],
  rankingSalvo = [],
  pedidosExistentes = [],
}: {
  estoqueAtivo?: ItemEstoque[];
  rankingSalvo?: ItemRankingMaisPedido[];
  pedidosExistentes?: PedidoDelivery[];
}): Array<{ produto: ItemEstoque; totalPedidos: number }> {
  if (!Array.isArray(estoqueAtivo) || estoqueAtivo.length === 0) return [];

  const mapaSalvo = new Map<string, number>();
  const mapaSalvoNome = new Map<string, number>();
  for (const r of rankingSalvo || []) {
    const qtd = Number(r?.quantidade) || 0;
    if (qtd <= 0) continue;
    const cod = String(r.codigo || '').trim().toLowerCase();
    const nome = limparNomeProduto(r.nome).toLowerCase();
    if (cod) mapaSalvo.set(cod, Math.max(mapaSalvo.get(cod) || 0, qtd));
    if (nome) mapaSalvoNome.set(nome, Math.max(mapaSalvoNome.get(nome) || 0, qtd));
  }

  const mapaPedidos = new Map<string, number>();
  const mapaPedidosNome = new Map<string, number>();
  for (const ord of pedidosExistentes || []) {
    if (!ord || ord.status === 'cancelado') continue;
    for (const it of ord.itens || []) {
      const qtd = Number(it?.quantidade) || 0;
      if (qtd <= 0) continue;
      const cod = String(it.codigo || '').trim().toLowerCase();
      const nome = limparNomeProduto(it.nome).toLowerCase();
      if (cod) mapaPedidos.set(cod, (mapaPedidos.get(cod) || 0) + qtd);
      if (nome) mapaPedidosNome.set(nome, (mapaPedidosNome.get(nome) || 0) + qtd);
    }
  }

  const resultados: Array<{ produto: ItemEstoque; totalPedidos: number }> = [];
  for (const prod of estoqueAtivo) {
    const cod = String(prod.codigo || '').trim().toLowerCase();
    const nome = limparNomeProduto(prod.nome).toLowerCase();
    const qtdSalva = Math.max(
      cod ? mapaSalvo.get(cod) || 0 : 0,
      nome ? mapaSalvoNome.get(nome) || 0 : 0
    );
    const qtdPedidos = Math.max(
      cod ? mapaPedidos.get(cod) || 0 : 0,
      nome ? mapaPedidosNome.get(nome) || 0 : 0
    );
    const totalPedidos = Math.max(qtdSalva, qtdPedidos);
    if (totalPedidos > 0) {
      resultados.push({
        produto: prod,
        totalPedidos: Math.round(totalPedidos),
      });
    }
  }

  return resultados
    .sort((a, b) => {
      if (b.totalPedidos !== a.totalPedidos) return b.totalPedidos - a.totalPedidos;
      return String(a.produto.nome || '').localeCompare(String(b.produto.nome || ''), 'pt-BR');
    })
    .slice(0, 3);
}

export function mesmoRankingMaisPedidos(
  a?: ItemRankingMaisPedido[] | null,
  b?: ItemRankingMaisPedido[] | null
): boolean {
  const arrA = Array.isArray(a) ? a : [];
  const arrB = Array.isArray(b) ? b : [];
  if (arrA.length !== arrB.length) return false;
  for (let i = 0; i < arrA.length; i += 1) {
    if (
      String(arrA[i]?.codigo || '') !== String(arrB[i]?.codigo || '') ||
      String(arrA[i]?.nome || '') !== String(arrB[i]?.nome || '') ||
      Number(arrA[i]?.quantidade || 0) !== Number(arrB[i]?.quantidade || 0)
    ) {
      return false;
    }
  }
  return true;
}
