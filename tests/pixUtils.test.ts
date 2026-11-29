import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarPayloadPix, gerarQrCodeSvgDataUrl } from '../src/utils/pixUtils';

test('gerarPayloadPix gera BR Code EMV valido com BR.GOV.BCB.PIX, valor e CRC16 de 4 digitos', () => {
  const payload = gerarPayloadPix({
    chavePix: '11999998888',
    nomeRecebedor: 'Adega Central São Paulo',
    cidadeRecebedor: 'São Paulo',
    valor: 45.9,
    txid: 'VENDA123',
  });

  assert.ok(payload.startsWith('000201'));
  assert.ok(payload.includes('BR.GOV.BCB.PIX'));
  assert.ok(payload.includes('11999998888'));
  assert.ok(payload.includes('540545.90'));
  assert.ok(/6304[0-9A-F]{4}$/.test(payload));
});

test('gerarQrCodeSvgDataUrl gera SVG data URL offline sem erros', () => {
  const payload = gerarPayloadPix({
    chavePix: 'teste@adega.com.br',
    valor: 10,
  });
  const dataUrl = gerarQrCodeSvgDataUrl(payload, 160);
  assert.ok(dataUrl.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(decodeURIComponent(dataUrl).includes('<svg'));
});
