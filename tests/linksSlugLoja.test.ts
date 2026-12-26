import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  garantirTokensLoja,
  obterLinksExclusivosLoja,
  obterSlugCanonicoLoja,
  tokenPertenceAoNomeAtualLoja,
  type Supermercado,
} from '../src/types';

const lojaAlphaRenomeada: Supermercado = {
  id: 'loja_12345678000199',
  nome: 'AlphaLanches',
  slug: 'agropec',
  cnpj: '12.345.678/0001-99',
  senha: '',
  status: 'ativo',
  token_admin: 'adm_agropec_9bc90426f922f4dda85f',
  token_garcom: 'gar_agropec_11111111111111111111',
  token_cozinha: 'coz_agropec_22222222222222222222',
  token_caixa: 'cx_agropec_33333333333333333333',
};

test('obterSlugCanonicoLoja prioriza nome atual mesmo quando slug salvo esta desatualizado', () => {
  assert.equal(obterSlugCanonicoLoja(lojaAlphaRenomeada), 'alphalanches');
  assert.equal(
    obterSlugCanonicoLoja({ id: 'loja_x', nome: '  ', slug: 'slug-salvo' }),
    'slug-salvo'
  );
  assert.equal(
    obterSlugCanonicoLoja({ id: 'loja_x', nome: '', slug: '' }),
    'loja-x'
  );
  assert.equal(obterSlugCanonicoLoja(null, 'fallback-id'), 'fallback-id');
  assert.equal(obterSlugCanonicoLoja(null), 'loja-centro');
});

test('tokenPertenceAoNomeAtualLoja detecta token com prefixo antigo e aceita prefixo atual', () => {
  assert.equal(tokenPertenceAoNomeAtualLoja(lojaAlphaRenomeada), false);
  assert.equal(
    tokenPertenceAoNomeAtualLoja({
      ...lojaAlphaRenomeada,
      token_admin: 'adm_alphalanch_abcdef1234567890abcd',
    }),
    true
  );
  assert.equal(
    tokenPertenceAoNomeAtualLoja({
      ...lojaAlphaRenomeada,
      token_admin: '',
    }),
    false
  );
});

test('garantirTokensLoja preserva tokens sem forcar e atualiza slug/prefixos ao forcar rotacao', () => {
  const preservada = garantirTokensLoja(lojaAlphaRenomeada, false);
  assert.equal(preservada.token_admin, lojaAlphaRenomeada.token_admin);
  assert.equal(preservada.token_garcom, lojaAlphaRenomeada.token_garcom);
  assert.equal(preservada.token_cozinha, lojaAlphaRenomeada.token_cozinha);
  assert.equal(preservada.token_caixa, lojaAlphaRenomeada.token_caixa);
  assert.equal(preservada.slug, 'agropec');

  const rotacionada = garantirTokensLoja(lojaAlphaRenomeada, true);
  assert.equal(rotacionada.slug, 'alphalanches');
  assert.match(rotacionada.token_admin || '', /^adm_alphalanch_[a-f0-9]+$/);
  assert.match(rotacionada.token_garcom || '', /^gar_alphalanch_[a-f0-9]+$/);
  assert.match(rotacionada.token_cozinha || '', /^coz_alphalanch_[a-f0-9]+$/);
  assert.match(rotacionada.token_caixa || '', /^cx_alphalanch_[a-f0-9]+$/);
  assert.equal(tokenPertenceAoNomeAtualLoja(rotacionada), true);
});

test('obterLinksExclusivosLoja emite ?loja=alphalanches para cardapio e equipe mesmo com slug antigo', () => {
  const links = obterLinksExclusivosLoja(
    lojaAlphaRenomeada,
    'https://estoque-mobile-eight.vercel.app'
  );
  assert.equal(links.cardapio, 'https://estoque-mobile-eight.vercel.app/?loja=alphalanches');
  assert.match(
    links.admin,
    /^https:\/\/estoque-mobile-eight\.vercel\.app\/\?loja=alphalanches&painel=admin&token=adm_agropec_9bc90426f922f4dda85f$/
  );
  assert.match(links.garcom, /\?loja=alphalanches&painel=garcom&token=/);
  assert.match(links.cozinha, /\?loja=alphalanches&painel=cozinha&token=/);
  assert.match(links.caixa, /\?loja=alphalanches&painel=caixa&token=/);
});

test('regressao estatica: componentes nao constroem links ?loja= ou /p/ com slug direto e apis passam listarTodas', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const arquivosComponentes = [
    path.join(repoRoot, 'src', 'components', 'food', 'FoodWorkspaceShell.tsx'),
    path.join(repoRoot, 'src', 'components', 'food', 'FoodCardapioClienteView.tsx'),
    path.join(repoRoot, 'src', 'components', 'CaixaDeliveryPanel.tsx'),
    path.join(repoRoot, 'src', 'components', 'GestaoDeliveryModal.tsx'),
  ];

  for (const arquivo of arquivosComponentes) {
    const conteudo = fs.readFileSync(arquivo, 'utf8');
    assert.doesNotMatch(
      conteudo,
      /loja\?\.slug\s*\|\|\s*loja\?\.id/,
      `${path.basename(arquivo)} ainda usa loja?.slug || loja?.id`
    );
    assert.doesNotMatch(
      conteudo,
      /lojaAtual\?\.slug\s*\|\|\s*lojaAtual\?\.id/,
      `${path.basename(arquivo)} ainda usa lojaAtual?.slug || lojaAtual?.id`
    );
    assert.match(conteudo, /obterSlugCanonicoLoja/);
  }

  for (const apiFile of ['cliente-delivery.js', 'pix-online.js']) {
    const apiCode = fs.readFileSync(path.join(repoRoot, 'api', apiFile), 'utf8');
    assert.match(
      apiCode,
      /listarTodas:\s*\(\)\s*=>\s*\r?\n?\s*listarColecaoFirestoreAdmin\(/,
      `api/${apiFile} precisa passar listarTodas para resolverDocumentoLojaPorSlugOuId`
    );
  }
});
