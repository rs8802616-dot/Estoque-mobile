import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  gerarCodigoBarrasReal,
  validarEan13,
  validarEan8,
  gerarSvgCodigoBarrasHtml,
} from '../src/utils/barcodeGenerator';
import {
  formatarHoraMinutoLocal,
  verificarStatusFuncionamentoDelivery,
  DEFAULT_CONFIG_DELIVERY,
} from '../src/utils/deliveryHorarios';
import { parseTextoNotaFiscal } from '../src/lib/pdfInvoiceParser';

describe('Onda 3 — Códigos de Barras Reais (EAN-13 / EAN-8 / Code 128)', () => {
  it('gera EAN-13 válido com 113 módulos (quiet zones + 95 módulos padrão)', () => {
    assert.equal(validarEan13('7891000100103'), true);
    const res = gerarCodigoBarrasReal('7891000100103');
    assert.equal(res.formato, 'EAN-13');
    assert.equal(res.totalModulos, 113);
    assert.equal(res.bits.length, 113);
    assert.ok(res.barras.some((b) => b.guard));
  });

  it('gera EAN-8 válido com 81 módulos (quiet zones + 67 módulos padrão)', () => {
    assert.equal(validarEan8('96385074'), true);
    const res = gerarCodigoBarrasReal('96385074');
    assert.equal(res.formato, 'EAN-8');
    assert.equal(res.totalModulos, 81);
  });

  it('usa Code 128 para códigos internos ou EANs sem DV válido e produz SVG', () => {
    const res = gerarCodigoBarrasReal('INT-BEBIDA-01');
    assert.equal(res.formato, 'CODE-128');
    assert.ok(res.totalModulos > 40);
    const svg = gerarSvgCodigoBarrasHtml('123456', 28);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('<rect'));
  });
});

describe('Onda 3 — Horários e Status do Delivery', () => {
  it('formata 00:15 corretamente sem gerar 24:15', () => {
    const meiaNoite = new Date(2026, 10, 28, 0, 15, 0);
    assert.equal(formatarHoraMinutoLocal(meiaNoite), '00:15');
  });

  it('respeita janela que cruza a meia-noite (18:00 às 02:00)', () => {
    const cfg = { ...DEFAULT_CONFIG_DELIVERY, ativo: true, horarioAbertura: '18:00', horarioFechamento: '02:00' };
    assert.equal(verificarStatusFuncionamentoDelivery(cfg, new Date(2026, 10, 28, 1, 30)).aberta, true);
    assert.equal(verificarStatusFuncionamentoDelivery(cfg, new Date(2026, 10, 28, 22, 0)).aberta, true);
    assert.equal(verificarStatusFuncionamentoDelivery(cfg, new Date(2026, 10, 28, 10, 0)).aberta, false);
  });

  it('permite abertura manual forçada temporária fora do horário', () => {
    const agora = new Date(2026, 10, 28, 10, 0);
    const cfg = {
      ...DEFAULT_CONFIG_DELIVERY,
      ativo: true,
      horarioAbertura: '18:00',
      horarioFechamento: '23:00',
      aberturaForcadaAte: agora.getTime() + 60 * 60 * 1000,
    };
    assert.equal(verificarStatusFuncionamentoDelivery(cfg, agora).aberta, true);
  });
});

describe('Onda 3 — Parser de PDF DANFE / NFS-e', () => {
  it('reconhece chave de acesso de 44 dígitos separada por espaços', () => {
    const texto = `
      DANFE DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA
      CHAVE DE ACESSO
      3526 1112 3456 7800 0199 5500 1000 0012 3410 0001 2345
      VALOR TOTAL DA NOTA 250,00
    `;
    const nota = parseTextoNotaFiscal(texto);
    assert.equal(nota.chaveAcesso, '35261112345678000199550010000012341000012345');
    assert.equal(nota.numeroNF, '1234');
    assert.equal(nota.valorTotalNF, 250);
  });

  it('não inventa numeroNF = "1" para PDF sem dados fiscais', () => {
    const nota = parseTextoNotaFiscal('Documento qualquer de texto sem nota fiscal');
    assert.equal(nota.numeroNF, '');
    assert.equal(nota.chaveAcesso, '');
  });
});
