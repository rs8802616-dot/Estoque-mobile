import { BotaoTopoPdvId, ConfiguracaoDelivery, Supermercado } from '../types';

export interface DefinicaoBotaoPdv {
  id: BotaoTopoPdvId;
  nome: string;
  descricao: string;
  ondeNoMenuLateral: string;
}

/**
 * Lista oficial dos botões ocultáveis na tela principal do PDV.
 * O botão de Menu lateral (3 traços ☰) é obrigatório e nunca entra nesta lista.
 */
export const BOTOES_CONFIGURAVEIS_PDV: readonly DefinicaoBotaoPdv[] = [
  {
    id: 'com_codigo',
    nome: 'Com Código',
    descricao: 'Atalho no topo para cadastrar produto com código de barras',
    ondeNoMenuLateral: 'Estoque & Produtos → Adicionar Item ao Estoque',
  },
  {
    id: 'balcao',
    nome: '+ Balcão',
    descricao: 'Atalho no topo para cadastrar item sem código de barras',
    ondeNoMenuLateral: 'Estoque & Produtos → Cadastrar Produto Balcão',
  },
  {
    id: 'notificacoes',
    nome: 'Notificações (Sino)',
    descricao: 'Ícone de alertas de validade e estoque baixo no topo',
    ondeNoMenuLateral: 'Estoque & Produtos → Notificações & Alertas',
  },
  {
    id: 'carrinho',
    nome: 'Carrinho',
    descricao: 'Atalho do carrinho de vendas na barra superior',
    ondeNoMenuLateral: 'Caixa & Vendas → Carrinho de Compras',
  },
  {
    id: 'delivery',
    nome: 'Delivery',
    descricao: 'Atalho dos pedidos Delivery na barra superior',
    ondeNoMenuLateral: 'Delivery → Painel de Pedidos',
  },
  {
    id: 'painel_lateral',
    nome: 'Painel Aberto / Lateral',
    descricao: 'Botão de mostrar/ocultar a coluna lateral no computador',
    ondeNoMenuLateral: 'Caixa & Vendas → Painel Lateral do PDV',
  },
  {
    id: 'camera',
    nome: 'Câmera / Leitor',
    descricao: 'Botão da câmera para ler código de barras no topo',
    ondeNoMenuLateral: 'Estoque & Produtos → Escanear Código (Câmera)',
  },
  {
    id: 'filtros_tipo',
    nome: 'Filtros Rápidos (Todos / Balcão / EAN)',
    descricao: 'Barra de filtros rápidos logo abaixo do cabeçalho (exibe todos quando oculta)',
    ondeNoMenuLateral: 'Exibição padrão de todos os itens na tela do PDV',
  },
  {
    id: 'trocar_sair',
    nome: 'Trocar / Sair (topo)',
    descricao: 'Botão de sair ou trocar usuário na barra superior do computador',
    ondeNoMenuLateral: 'Rodapé do menu ☰ → Sair da Conta / Trocar Usuário',
  },
];

export const IDS_BOTOES_CONFIGURAVEIS_PDV: readonly BotaoTopoPdvId[] =
  BOTOES_CONFIGURAVEIS_PDV.map((b) => b.id);

const SET_IDS_VALIDOS = new Set<string>(IDS_BOTOES_CONFIGURAVEIS_PDV);

/**
 * Filtra apenas IDs permitidos e remove duplicatas. Nunca aceita `'menu'`.
 */
export function sanitizarBotoesOcultosPdv(lista?: unknown): BotaoTopoPdvId[] {
  if (!Array.isArray(lista)) return [];
  const vistos = new Set<BotaoTopoPdvId>();
  const resultado: BotaoTopoPdvId[] = [];
  for (const item of lista) {
    if (typeof item !== 'string') continue;
    const limpo = item.trim();
    if (!SET_IDS_VALIDOS.has(limpo)) continue;
    const idTipado = limpo as BotaoTopoPdvId;
    if (!vistos.has(idTipado)) {
      vistos.add(idTipado);
      resultado.push(idTipado);
    }
  }
  return resultado;
}

/**
 * Resolve os botões ocultos do PDV para a loja ativa:
 * prioriza `Supermercado.botoesOcultosPdv`, usando `ConfiguracaoDelivery.botoesOcultosPdv`
 * como espelho em tempo real para operadores de caixa.
 */
export function resolverBotoesOcultosPdv(
  loja?: Pick<Supermercado, 'botoesOcultosPdv'> | null,
  configDelivery?: Pick<ConfiguracaoDelivery, 'botoesOcultosPdv'> | null
): BotaoTopoPdvId[] {
  if (Array.isArray(loja?.botoesOcultosPdv)) {
    return sanitizarBotoesOcultosPdv(loja.botoesOcultosPdv);
  }
  if (Array.isArray(configDelivery?.botoesOcultosPdv)) {
    return sanitizarBotoesOcultosPdv(configDelivery.botoesOcultosPdv);
  }
  return [];
}

/**
 * Indica se um botão da tela principal do PDV deve ficar visível.
 * O botão `'menu'` (3 traços ☰) retorna sempre `true`.
 */
export function botaoPdvVisivel(
  id: BotaoTopoPdvId | 'menu',
  botoesOcultos: readonly string[] = []
): boolean {
  if (id === 'menu') return true;
  return !botoesOcultos.includes(id);
}

/**
 * Indica se um atalho de fallback deve aparecer no menu lateral (☰):
 * só aparece na lateral quando o botão estiver oculto da tela principal do PDV.
 */
export function exibirAtalhoNaLateralPdv(
  id: BotaoTopoPdvId,
  botoesOcultos: readonly string[] = []
): boolean {
  return !botaoPdvVisivel(id, botoesOcultos);
}

/**
 * Alterna a inclusão de um botão na lista de botões ocultos do PDV.
 */
export function alternarBotaoOcultoPdv(
  atual: readonly BotaoTopoPdvId[],
  id: BotaoTopoPdvId
): BotaoTopoPdvId[] {
  const base = sanitizarBotoesOcultosPdv(atual);
  if (base.includes(id)) {
    return base.filter((item) => item !== id);
  }
  return sanitizarBotoesOcultosPdv([...base, id]);
}
