import test from 'node:test';
import assert from 'node:assert/strict';
import { PERMISSOES_LOJA_PADRAO, PermissoesLoja } from '../src/types';
import {
  lojaPodeEditarFotoCodigoBarras,
  podeEditarFotoProdutoNoCadastro,
  resolverFotoFinalAoSalvarEstoque,
} from '../src/utils/permissaoFotoProdutoUtils.ts';

const criarLojaComPermissaoFoto = (valor?: boolean) => {
  const permissoesLoja: PermissoesLoja = {
    ...PERMISSOES_LOJA_PADRAO,
  };
  if (valor === undefined) {
    delete permissoesLoja.editar_foto_produto_codigo_barras;
  } else {
    permissoesLoja.editar_foto_produto_codigo_barras = valor;
  }
  return { permissoesLoja };
};

test('PERMISSOES_LOJA_PADRAO inicia com editar_foto_produto_codigo_barras desativado e trata undefined como falso', () => {
  assert.equal(PERMISSOES_LOJA_PADRAO.editar_foto_produto_codigo_barras, false);
  assert.equal(lojaPodeEditarFotoCodigoBarras(null), false);
  assert.equal(lojaPodeEditarFotoCodigoBarras(undefined), false);
  assert.equal(lojaPodeEditarFotoCodigoBarras(criarLojaComPermissaoFoto(undefined)), false);
  assert.equal(lojaPodeEditarFotoCodigoBarras(criarLojaComPermissaoFoto(false)), false);
  assert.equal(lojaPodeEditarFotoCodigoBarras(criarLojaComPermissaoFoto(true)), true);
});

test('loja sem permissao fica bloqueada para editar foto de produto com codigo de barras ja cadastrado', () => {
  for (const perfilAtivo of ['admin_loja', 'caixa'] as const) {
    const noCatalogo = podeEditarFotoProdutoNoCadastro({
      perfilAtivo,
      modoCadastroItem: 'estoque',
      tipoProdutoCadastro: 'padrao',
      lojaAtual: criarLojaComPermissaoFoto(false),
      existeNoCatalogoGlobal: true,
      existeNoEstoqueLoja: false,
    });
    assert.equal(noCatalogo.podeEditar, false);
    assert.ok(noCatalogo.motivoBloqueio);

    const noEstoque = podeEditarFotoProdutoNoCadastro({
      perfilAtivo,
      modoCadastroItem: 'estoque',
      tipoProdutoCadastro: 'padrao',
      lojaAtual: criarLojaComPermissaoFoto(undefined),
      existeNoCatalogoGlobal: false,
      existeNoEstoqueLoja: true,
    });
    assert.equal(noEstoque.podeEditar, false);
    assert.ok(noEstoque.motivoBloqueio);
  }
});

test('loja explicitamente liberada pelo Dono do App pode editar foto de produto com codigo de barras ja cadastrado', () => {
  for (const perfilAtivo of ['admin_loja', 'caixa'] as const) {
    const res = podeEditarFotoProdutoNoCadastro({
      perfilAtivo,
      modoCadastroItem: 'estoque',
      tipoProdutoCadastro: 'padrao',
      lojaAtual: criarLojaComPermissaoFoto(true),
      existeNoCatalogoGlobal: true,
      existeNoEstoqueLoja: true,
    });
    assert.deepEqual(res, { podeEditar: true });
  }
});

test('produto com codigo de barras inedito permite anexar foto normalmente mesmo com bloqueio ativo', () => {
  const res = podeEditarFotoProdutoNoCadastro({
    perfilAtivo: 'admin_loja',
    modoCadastroItem: 'estoque',
    tipoProdutoCadastro: 'padrao',
    lojaAtual: criarLojaComPermissaoFoto(false),
    existeNoCatalogoGlobal: false,
    existeNoEstoqueLoja: false,
  });
  assert.deepEqual(res, { podeEditar: true });
});

test('produto interno sem codigo de barras e perfil dona_app sempre podem editar foto', () => {
  const interno = podeEditarFotoProdutoNoCadastro({
    perfilAtivo: 'caixa',
    modoCadastroItem: 'estoque',
    tipoProdutoCadastro: 'interno',
    lojaAtual: criarLojaComPermissaoFoto(false),
    existeNoCatalogoGlobal: false,
    existeNoEstoqueLoja: true,
  });
  assert.deepEqual(interno, { podeEditar: true });

  for (const modoCadastroItem of ['master', 'estoque'] as const) {
    const dono = podeEditarFotoProdutoNoCadastro({
      perfilAtivo: 'dona_app',
      modoCadastroItem,
      tipoProdutoCadastro: 'padrao',
      lojaAtual: criarLojaComPermissaoFoto(false),
      existeNoCatalogoGlobal: true,
      existeNoEstoqueLoja: true,
    });
    assert.deepEqual(dono, { podeEditar: true });
  }
});

test('resolverFotoFinalAoSalvarEstoque respeita permissao ao salvar e protege foto original quando bloqueado', () => {
  const ehUrlExterna = (u: string) => /^https?:\/\//i.test(u) && !u.includes('firebasestorage');

  // Quando liberado: aplica a nova foto enviada pela loja
  assert.equal(
    resolverFotoFinalAoSalvarEstoque({
      isInterno: false,
      podeEditarFoto: true,
      fotoInformada: 'data:image/jpeg;base64,NOVA_FOTO_LOJA',
      fotoCatalogo: 'data:image/jpeg;base64,FOTO_CATALOGO',
      fotoEstoqueOriginal: 'data:image/jpeg;base64,FOTO_ANTIGA_LOJA',
      ehUrlExternaTerceiro: ehUrlExterna,
    }),
    'data:image/jpeg;base64,NOVA_FOTO_LOJA'
  );

  // Quando bloqueado: preserva a foto original do estoque/catalogo e ignora alteracao nao autorizada
  assert.equal(
    resolverFotoFinalAoSalvarEstoque({
      isInterno: false,
      podeEditarFoto: false,
      fotoInformada: 'data:image/jpeg;base64,TENTATIVA_INDEVIDA',
      fotoCatalogo: 'data:image/jpeg;base64,FOTO_CATALOGO',
      fotoEstoqueOriginal: 'data:image/jpeg;base64,FOTO_ORIGINAL_LOJA',
      ehUrlExternaTerceiro: ehUrlExterna,
    }),
    'data:image/jpeg;base64,FOTO_ORIGINAL_LOJA'
  );

  // Quando bloqueado e estoque original nao tinha foto segura: usa foto segura do catalogo
  assert.equal(
    resolverFotoFinalAoSalvarEstoque({
      isInterno: false,
      podeEditarFoto: false,
      fotoInformada: 'data:image/jpeg;base64,TENTATIVA_INDEVIDA',
      fotoCatalogo: 'https://firebasestorage.googleapis.com/v0/b/app/o/foto.png',
      fotoEstoqueOriginal: '',
      ehUrlExternaTerceiro: ehUrlExterna,
    }),
    'https://firebasestorage.googleapis.com/v0/b/app/o/foto.png'
  );

  // Quando bloqueado e apenas link externo terceiro no catalogo vs original vazio: usa catalogo como ultimo recurso
  assert.equal(
    resolverFotoFinalAoSalvarEstoque({
      isInterno: false,
      podeEditarFoto: false,
      fotoInformada: '',
      fotoCatalogo: 'https://terceiro.example.com/foto.jpg',
      fotoEstoqueOriginal: '',
      ehUrlExternaTerceiro: ehUrlExterna,
    }),
    'https://terceiro.example.com/foto.jpg'
  );

  // Produto interno sempre preserva a foto informada
  assert.equal(
    resolverFotoFinalAoSalvarEstoque({
      isInterno: true,
      podeEditarFoto: false,
      fotoInformada: 'data:image/webp;base64,ESPETINHO',
      fotoCatalogo: 'data:image/jpeg;base64,OUTRA',
      fotoEstoqueOriginal: 'data:image/jpeg;base64,ANTIGA',
      ehUrlExternaTerceiro: ehUrlExterna,
    }),
    'data:image/webp;base64,ESPETINHO'
  );
});
