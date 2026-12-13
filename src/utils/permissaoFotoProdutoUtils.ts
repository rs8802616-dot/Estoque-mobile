import type { Supermercado } from '../types';
import { ehCodigoGeradoInternoLoja } from './segmentoLojaUtils';

export interface ParamsPermissaoFotoCadastro {
  perfilAtivo: 'dona_app' | 'admin_loja' | 'caixa';
  modoCadastroItem: 'estoque' | 'master';
  tipoProdutoCadastro: 'padrao' | 'interno';
  lojaAtual?: Pick<Supermercado, 'permissoesLoja'> | null;
  existeNoCatalogoGlobal: boolean;
  existeNoEstoqueLoja: boolean;
  codigoProduto?: string;
}

export interface ResultadoPermissaoFotoCadastro {
  podeEditar: boolean;
  motivoBloqueio?: string;
}

export interface ParamsResolverFotoFinalEstoque {
  isInterno: boolean;
  podeEditarFoto: boolean;
  fotoInformada: string;
  fotoCatalogo?: string;
  fotoEstoqueOriginal?: string;
  ehUrlExternaTerceiro: (url: string) => boolean;
}

/**
 * Retorna true apenas quando o Dono do App habilitou explicitamente para a loja
 * a edição/troca da foto de produtos com código de barras já cadastrados.
 */
export function lojaPodeEditarFotoCodigoBarras(
  loja?: Pick<Supermercado, 'permissoesLoja'> | null
): boolean {
  return loja?.permissoesLoja?.editar_foto_produto_codigo_barras === true;
}

/**
 * Avalia se o usuário atual pode alterar/remover a foto no modal de cadastro/edição.
 * Produtos sem código de barras ('interno'), Dono do App e produtos inéditos continuam liberados.
 */
export function podeEditarFotoProdutoNoCadastro(
  params: ParamsPermissaoFotoCadastro
): ResultadoPermissaoFotoCadastro {
  if (
    params.tipoProdutoCadastro === 'interno' ||
    params.perfilAtivo === 'dona_app' ||
    (params.codigoProduto !== undefined && ehCodigoGeradoInternoLoja(params.codigoProduto)) ||
    (!params.existeNoCatalogoGlobal && !params.existeNoEstoqueLoja) ||
    lojaPodeEditarFotoCodigoBarras(params.lojaAtual)
  ) {
    return { podeEditar: true };
  }

  return {
    podeEditar: false,
    motivoBloqueio:
      'Edição de foto bloqueada pelo Dono do App para produtos com código de barras já cadastrados.',
  };
}

/**
 * Define qual foto deve ser gravada no estoque da loja ao salvar o item:
 * quando permitido (ou item interno), respeita a foto enviada; caso contrário,
 * preserva a foto oficial original do estoque/catálogo sem aceitar alteração externa.
 */
export function resolverFotoFinalAoSalvarEstoque(
  params: ParamsResolverFotoFinalEstoque
): string {
  const informada = String(params.fotoInformada || '').trim();
  if (params.isInterno || params.podeEditarFoto) {
    return informada;
  }

  const original = String(params.fotoEstoqueOriginal || '').trim();
  const catalogo = String(params.fotoCatalogo || '').trim();

  if (original && !params.ehUrlExternaTerceiro(original)) {
    return original;
  }
  if (catalogo && !params.ehUrlExternaTerceiro(catalogo)) {
    return catalogo;
  }

  return original || catalogo || informada;
}
