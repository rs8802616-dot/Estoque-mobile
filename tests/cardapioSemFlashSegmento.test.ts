import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(process.cwd());
const srcRoot = path.join(repoRoot, 'src');

test('CustomerDeliveryView nao cria loja placeholder sem segmentoLoja e exibe tela neutra', () => {
  const code = fs.readFileSync(
    path.join(srcRoot, 'components', 'CustomerDeliveryView.tsx'),
    'utf8'
  );

  // Nunca deve sintetizar loja falsa sem segmentoLoja antes do retorno do Firestore
  assert.doesNotMatch(code, /Catálogo Online & Delivery/);
  assert.doesNotMatch(code, /as Supermercado/);

  // Deve aceitar carregandoLoja e exibir tela neutra enquanto aguarda loja real
  assert.match(code, /carregandoLoja\?:\s*boolean/);
  assert.match(code, /const aguardandoLoja\s*=\s*carregandoLoja\s*\|\|\s*\(!lojaAtiva\s*&&\s*carregando\)/);
  assert.match(code, /Carregando cardápio\.\.\./);

  // Não pode montar CardapioClienteDeliveryModal antes do guard de aguardandoLoja e !lojaAtiva
  const idxAguardando = code.indexOf('if (aguardandoLoja)');
  const idxUnrecognized = code.indexOf('if (!lojaAtiva)');
  const idxModal = code.indexOf('<CardapioClienteDeliveryModal');
  assert.ok(idxAguardando !== -1 && idxUnrecognized !== -1 && idxModal !== -1);
  assert.ok(idxAguardando < idxUnrecognized);
  assert.ok(idxUnrecognized < idxModal);

  // Proibido emoji/ícone Zap
  assert.doesNotMatch(code, /⚡/);
  assert.doesNotMatch(code, /<Zap\b/);
});

test('App.tsx controla lojasPublicasCarregadas fora do efeito dependente de supermercadoAtual', () => {
  const appCode = fs.readFileSync(path.join(srcRoot, 'App.tsx'), 'utf8');

  assert.match(
    appCode,
    /const \[lojasPublicasCarregadas,\s*setLojasPublicasCarregadas\]\s*=\s*useState<boolean>/
  );
  assert.match(appCode, /const tratarLojas = \(lojasRaw: any\[\]\) => \{\s*setLojasPublicasCarregadas\(true\);/);
  assert.match(
    appCode,
    /subscribeLojasPublicas\(tratarLojas,\s*\(\)\s*=>\s*setLojasPublicasCarregadas\(true\)\)/
  );
  assert.match(appCode, /carregandoLoja=\{!lojasPublicasCarregadas\}/);

  // O reset de lojasPublicasCarregadas deve ficar no efeito isolado de publicLojaSlugAtivo
  const idxUltimoSlug = appCode.indexOf('ultimoSlugPublicoRef.current !== publicLojaSlugAtivo');
  const idxTratarLojas = appCode.indexOf('const tratarLojas = (lojasRaw: any[]) =>');
  const idxSubEffectEnd = appCode.indexOf(
    '}, [isModoCliente, perfilAtivo, supermercadoAtual, telaLoginVisivel, firebaseAuthUid, painelFallbackLocal, sessaoServidorVerificada]);'
  );
  assert.ok(idxUltimoSlug !== -1 && idxTratarLojas !== -1 && idxSubEffectEnd !== -1);
  assert.ok(idxUltimoSlug < idxTratarLojas);

  const corpoSubEffect = appCode.slice(idxTratarLojas, idxSubEffectEnd);
  assert.doesNotMatch(corpoSubEffect, /setLojasPublicasCarregadas\(false\)/);
});

test('firestoreSync espelha segmentoLoja explicito em lojas_publico e repassa erros em subscribeLojasPublicas', () => {
  const syncCode = fs.readFileSync(
    path.join(srcRoot, 'lib', 'firestoreSync.ts'),
    'utf8'
  );

  assert.match(syncCode, /import \{ obterSegmentoLoja \} from '\.\.\/utils\/segmentoLojaUtils';/);
  assert.match(syncCode, /segmentoLoja:\s*obterSegmentoLoja\(loja\)/);
  assert.match(
    syncCode,
    /export function subscribeLojasPublicas\(\s*callback: \(lojas: Supermercado\[\]\) => void,\s*onErro\?: \(erro: any\) => void\s*\)/
  );
  assert.match(syncCode, /onErro\?\.\(err\)/);
  assert.match(syncCode, /onErro\?\.\(fallbackErr \|\| err\)/);

  // Proibido emoji/ícone Zap
  assert.doesNotMatch(syncCode, /⚡/);
  assert.doesNotMatch(syncCode, /<Zap\b/);
});
