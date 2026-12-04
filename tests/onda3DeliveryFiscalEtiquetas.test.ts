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
import {
  parseTextoNotaFiscal,
  reconstruirTextoDanfeDeItensPDF,
} from '../src/lib/pdfInvoiceParser';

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

  it('reconstrói tabela DANFE espacial com células quebradas em múltiplas linhas e separa emitente de destinatário', () => {
    const texto = reconstruirTextoDanfeDeItensPDF([
      {
        itens: [
          { str: 'RECEBEMOS DE DISTRIBUIDORA PLANALTO DE BEBIDAS LTDA OS PRODUTOS', x: 39, y: 798 },
          { str: 'IDENTIFICAÇÃO DO EMITENTE', x: 39, y: 705 },
          { str: 'CHAVE DE ACESSO', x: 397, y: 669 },
          { str: 'AVENIDA BRASIL, 1500 — SETOR', x: 39, y: 663 },
          { str: '5226', x: 397, y: 654 },
          { str: '1212', x: 425, y: 654 },
          { str: '3456', x: 453, y: 654 },
          { str: '7800', x: 481, y: 654 },
          { str: '0195', x: 509, y: 654 },
          { str: '5500', x: 537, y: 654 },
          { str: '1 - SAÍDA', x: 250, y: 642 },
          { str: '1000', x: 397, y: 642 },
          { str: '0014', x: 425, y: 642 },
          { str: '2019', x: 453, y: 642 },
          { str: '8765', x: 481, y: 642 },
          { str: '4321', x: 509, y: 642 },
          { str: 'CNPJ', x: 400, y: 540 },
          { str: '12.345.678/0001-95', x: 400, y: 528 },
          { str: 'DESTINATÁRIO / REMETENTE', x: 39, y: 480 },
          { str: 'NOME / RAZÃO SOCIAL', x: 39, y: 465 },
          { str: 'ADEGA E DISTRIBUIDORA TESTE LTDA', x: 39, y: 450 },
          { str: '98.765.432/0001-10', x: 340, y: 450 },
          { str: '03/12/2026', x: 480, y: 441 },
          { str: 'VALOR TOTAL DA', x: 480, y: 219 },
          { str: 'NOTA', x: 480, y: 207 },
          { str: '914,40', x: 480, y: 192 },
        ],
      },
      {
        itens: [
          { str: 'DADOS DOS PRODUTOS / SERVIÇOS', x: 39, y: 788 },
          { str: 'CÓD.', x: 46, y: 763 },
          { str: 'CÓD. EAN', x: 97, y: 763 },
          { str: 'DESCRIÇÃO DO PRODUTO', x: 171, y: 763 },
          { str: 'NCM/SH', x: 312, y: 763 },
          { str: 'CST', x: 360, y: 763 },
          { str: 'CFOP', x: 387, y: 763 },
          { str: 'UN.', x: 421, y: 763 },
          { str: 'QTDE', x: 445, y: 770 },
          { str: 'UNIT.', x: 482, y: 757 },
          { str: 'V. TOTAL', x: 516, y: 763 },

          { str: '78911491033', x: 88, y: 738 },
          { str: 'CERVEJA BRAHMA CHOPP', x: 162, y: 738 },
          { str: '2203000', x: 313, y: 738 },
          { str: 'BEB001', x: 40, y: 732 },
          { str: '060', x: 361, y: 732 },
          { str: '5405', x: 390, y: 732 },
          { str: 'UN', x: 422, y: 732 },
          { str: '48,00', x: 448, y: 732 },
          { str: '3,15', x: 491, y: 732 },
          { str: '151,20', x: 528, y: 732 },
          { str: '00', x: 115, y: 726 },
          { str: 'LATA 350ML', x: 162, y: 725 },
          { str: '0', x: 328, y: 725 },

          { str: '78960455061', x: 88, y: 672 },
          { str: 'CERVEJA HEINEKEN LONG', x: 162, y: 672 },
          { str: '2203000', x: 313, y: 672 },
          { str: 'BEB003', x: 40, y: 666 },
          { str: '060', x: 361, y: 666 },
          { str: '5405', x: 390, y: 666 },
          { str: 'CX', x: 423, y: 666 },
          { str: '5,00', x: 453, y: 666 },
          { str: '115,20', x: 481, y: 666 },
          { str: '576,00', x: 528, y: 666 },
          { str: '56', x: 115, y: 660 },
          { str: 'NECK 330ML (CAIXA C/ 24 UN)', x: 162, y: 659 },
          { str: '0', x: 328, y: 659 },
        ],
      },
    ]);

    const nota = parseTextoNotaFiscal(texto);
    assert.equal(nota.chaveAcesso, '52261212345678000195550010000014201987654321');
    assert.equal(nota.numeroNF, '1420');
    assert.equal(nota.fornecedorNome, 'DISTRIBUIDORA PLANALTO DE BEBIDAS LTDA');
    assert.equal(nota.fornecedorCNPJ, '12.345.678/0001-95');
    assert.equal(nota.valorTotalNF, 914.4);
    assert.equal(nota.itens.length, 2);
    assert.deepEqual(nota.itens[0], {
      cProd: 'BEB001',
      cEAN: '7891149103300',
      xProd: 'CERVEJA BRAHMA CHOPP LATA 350ML',
      ncm: '22030000',
      uCom: 'UN',
      qCom: 48,
      vUnCom: 3.15,
      vProd: 151.2,
    });
    assert.deepEqual(nota.itens[1], {
      cProd: 'BEB003',
      cEAN: '7896045506156',
      xProd: 'CERVEJA HEINEKEN LONG NECK 330ML (CAIXA C/ 24 UN)',
      ncm: '22030000',
      uCom: 'CX',
      qCom: 5,
      vUnCom: 115.2,
      vProd: 576,
    });
  });

  it('extrai Nome / Nome Empresarial completo e valor total na NFS-e em linhas separadas', () => {
    const texto = [
      'DANFSe v2.0 Município: Formosa - GO',
      'CHAVE DE ACESSO DA NFS-e',
      '52080042257922565000143000000000001326100911123231',
      'NÚMERO DA NFS-e COMPETÊNCIA DA NFS-e DATA E HORA DA EMISSÃO DA NFS-e',
      '13 21/10/2026 21/10/2026 13:33:28',
      'PRESTADOR / FORNECEDOR CNPJ / CPF / NIF',
      '57.922.565/0001-43 - (61) 99947-0052',
      'Nome / Nome Empresarial Município / Sigla UF Código IBGE / CEP',
      '57.922.565 VANDERCI GONCALVES FERREIRA Formosa / GO 52.08004 / 73.805-219',
      'TOMADOR / ADQUIRENTE',
      'Nome / Nome Empresarial',
      'LAVOURA E PECUARIA IGARASHI LTDA',
      'Descrição do Serviço',
      'Serviço prestado: Transporte de alho em rama.',
      'VALOR TOTAL DA NFS-e VALOR DA OPERAÇÃO / SERVIÇO',
      'R$ 1.024,77 -',
    ].join('\n');

    const nota = parseTextoNotaFiscal(texto);
    assert.equal(nota.fornecedorNome, '57.922.565 VANDERCI GONCALVES FERREIRA');
    assert.equal(nota.valorTotalNF, 1024.77);
    assert.equal(nota.itens.length, 1);
    assert.equal(nota.itens[0].xProd, 'Serviço prestado: Transporte de alho em rama.');
  });
});
