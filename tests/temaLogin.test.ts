import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calcularCorTextoContraste,
  CHAVE_CACHE_TEMA_LOGIN,
  extrairPaletaDePixelsRgb,
  LIMITE_DATAURL_TEMA_SEM_COMPRESSAO,
  normalizarTemaLogin,
  PRESETS_CAMPANHAS_MES,
  TEMA_LOGIN_PADRAO,
  validarHexCor,
} from '../src/utils/temaLoginUtils.ts';

test('imagem padrao Dezembro Vermelho & Laranja existe em public/', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const imgPath = path.join(repoRoot, 'public', 'login-campanha-padrao.jpg');
  assert.ok(fs.existsSync(imgPath), 'public/login-campanha-padrao.jpg deve existir');
  const stat = fs.statSync(imgPath);
  assert.ok(stat.size > 10000, 'imagem padrao deve ser nao vazia');
});

test('utilitarios de tema validam hex, contraste, 12 presets mensais e normalizacao segura', () => {
  assert.equal(PRESETS_CAMPANHAS_MES.length, 12);
  assert.equal(CHAVE_CACHE_TEMA_LOGIN, 'tema_login_campanha_cache_v2');
  assert.equal(TEMA_LOGIN_PADRAO.estiloExibicao, 'fundo_cheio');
  assert.ok(LIMITE_DATAURL_TEMA_SEM_COMPRESSAO >= 3_800_000);
  assert.equal(validarHexCor('#AB12CD', '#000000'), '#ab12cd');
  assert.equal(validarHexCor('invalido', '#123456'), '#123456');
  assert.equal(calcularCorTextoContraste('#6e0d1d'), '#ffffff');
  assert.equal(calcularCorTextoContraste('#f8fafc'), '#0f172a');

  const normInvalido = normalizarTemaLogin({
    imagemUrl: 'javascript:alert(1)',
    corGradienteInicio: 'red',
    estiloExibicao: 'lado_a_lado',
  });
  assert.equal(normInvalido.imagemUrl, TEMA_LOGIN_PADRAO.imagemUrl);
  assert.equal(normInvalido.corGradienteInicio, TEMA_LOGIN_PADRAO.corGradienteInicio);

  const normSvg = normalizarTemaLogin({
    imagemUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
  });
  assert.equal(normSvg.imagemUrl, TEMA_LOGIN_PADRAO.imagemUrl);

  const normVazio = normalizarTemaLogin({ imagemUrl: '' });
  assert.equal(normVazio.imagemUrl, '');
});

test('extrairPaletaDePixelsRgb gera paleta hex valida a partir de pixels RGBA', () => {
  // 80 pixels vinho escuro + 40 pixels laranja vibrante
  const pixels = new Uint8ClampedArray((80 + 40) * 4);
  for (let i = 0; i < 80; i += 1) {
    pixels[i * 4] = 110;
    pixels[i * 4 + 1] = 18;
    pixels[i * 4 + 2] = 32;
    pixels[i * 4 + 3] = 255;
  }
  for (let i = 80; i < 120; i += 1) {
    pixels[i * 4] = 230;
    pixels[i * 4 + 1] = 105;
    pixels[i * 4 + 2] = 24;
    pixels[i * 4 + 3] = 255;
  }
  const paleta = extrairPaletaDePixelsRgb(pixels);
  for (const cor of [
    paleta.corGradienteInicio,
    paleta.corGradienteFim,
    paleta.corBotao,
    paleta.corFundoPagina,
  ]) {
    assert.match(cor, /^#[0-9a-f]{6}$/);
  }
  assert.notEqual(paleta.corGradienteInicio, paleta.corGradienteFim);
});

test('api/auth.js protege salvar_tema_login como Master e sanitiza imagens', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const authCode = fs.readFileSync(path.join(repoRoot, 'api', 'auth.js'), 'utf8');

  assert.match(authCode, /acao === 'obter_tema_login'/);
  assert.match(authCode, /acao === 'salvar_tema_login'/);
  assert.match(authCode, /sanitizarImagemTemaLogin/);
  assert.match(authCode, /config_sistema\/tema_login/);
  assert.match(authCode, /tema_login_chunk_/);
  assert.match(authCode, /imagemChunks/);
  assert.match(authCode, /4000000/);
  assert.match(authCode, /data:image\\\/\(jpeg\|jpg\|png\|webp\|avif\);base64,/);

  const blocoSalvar = authCode.slice(
    authCode.indexOf("if (acao === 'salvar_tema_login')"),
    authCode.indexOf("if (acao === 'renovar_custom_token')")
  );
  assert.match(blocoSalvar, /verificarAtorMaster\(req, hmacSecret\)/);
  assert.match(blocoSalvar, /sanitizarImagemTemaLogin/);
});

test('TelaLogin usa card pill-gradient com campanha mensal e App conecta TemaLoginMasterPanel', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const loginCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'TelaLogin.tsx'),
    'utf8'
  );
  const appCode = fs.readFileSync(path.join(repoRoot, 'src', 'App.tsx'), 'utf8');
  const panelCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'components', 'TemaLoginMasterPanel.tsx'),
    'utf8'
  );
  const swCode = fs.readFileSync(path.join(repoRoot, 'public', 'sw.js'), 'utf8');

  assert.match(loginCode, /obterTemaLoginServidor/);
  assert.match(loginCode, /borderRadius: '36px'/);
  assert.match(loginCode, /borderRadius: '9999px'/);
  assert.match(loginCode, /backdropFilter: 'blur\(12px\)'/);
  assert.match(loginCode, /sessaoToken: resSrv\.sessaoId/);
  assert.match(loginCode, /sessaoRegistradaNoServidor: resSrv\.sessaoRegistradaNoServidor/);

  assert.match(appCode, /TemaLoginMasterPanel/);
  assert.match(appCode, /Tema do Login/);

  assert.match(panelCode, /salvarTemaLoginServidor/);
  assert.match(panelCode, /extrairPaletaCoresDeImagem/);
  assert.match(panelCode, /PRESETS_CAMPANHAS_MES/);
  assert.match(panelCode, /Posição do Card de Login/);
  assert.match(panelCode, /new FileReader\(\)/);
  assert.match(panelCode, /validarArquivoImagemSeguro/);
  assert.match(panelCode, /LIMITE_DATAURL_TEMA_SEM_COMPRESSAO/);

  assert.match(swCode, /\/login-campanha-padrao\.jpg/);
  assert.match(swCode, /estoque-mobile-pwa-v111/);
});
