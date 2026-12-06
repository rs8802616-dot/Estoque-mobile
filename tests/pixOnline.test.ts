import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROVEDORES_PIX_ONLINE,
  STATUS_PIX_ONLINE,
  compararTempoConstantePix,
  extrairDadosCobrancaCriadaPixOnline,
  extrairReferenciaWebhookPix,
  mascararSegredoPix,
  montarPayloadCobrancaPixOnline,
  montarWebhookUrlPixOnline,
  normalizarAmbientePixOnline,
  normalizarProvedorPixOnline,
  normalizarStatusPixOnline,
  obterBaseUrlProvedorPix,
  validarConfigPixOnlineParaCobranca,
  validarValorPagoConfirmado,
} from '../api/_pixOnlineUtils.js';
import { descreverProvedorPixOnline, isPixOnlinePronto } from '../src/utils/pixOnlineProtocol.ts';

test('normalização de provedor, ambiente e URL base por banco', () => {
  assert.equal(normalizarProvedorPixOnline('openpix'), 'woovi');
  assert.equal(normalizarProvedorPixOnline('Woovi'), 'woovi');
  assert.equal(normalizarProvedorPixOnline('ASAAS'), 'asaas');
  assert.equal(normalizarProvedorPixOnline('pagseguro'), 'pagbank');
  assert.equal(normalizarProvedorPixOnline('desconhecido'), 'mercadopago');

  assert.equal(normalizarAmbientePixOnline('sandbox'), 'homologacao');
  assert.equal(normalizarAmbientePixOnline('homologacao'), 'homologacao');
  assert.equal(normalizarAmbientePixOnline('producao'), 'producao');

  assert.equal(obterBaseUrlProvedorPix('mercadopago', 'producao'), 'https://api.mercadopago.com');
  assert.equal(obterBaseUrlProvedorPix('woovi', 'producao'), 'https://api.woovi.com');
  assert.equal(obterBaseUrlProvedorPix('woovi', 'homologacao'), 'https://api.woovi-sandbox.com');
  assert.equal(obterBaseUrlProvedorPix('asaas', 'producao'), 'https://api.asaas.com');
  assert.equal(obterBaseUrlProvedorPix('asaas', 'homologacao'), 'https://sandbox.asaas.com');
  assert.equal(obterBaseUrlProvedorPix('pagbank', 'producao'), 'https://api.pagseguro.com');
  assert.equal(obterBaseUrlProvedorPix('pagbank', 'homologacao'), 'https://sandbox.api.pagseguro.com');
});

test('validação de credenciais por provedor (multi-banco isolado)', () => {
  assert.equal(validarConfigPixOnlineParaCobranca(null).valido, false);
  assert.equal(
    validarConfigPixOnlineParaCobranca({ ativo: false, provedor: 'mercadopago', apiToken: 'tok' }).valido,
    false
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({ ativo: true, provedor: 'mercadopago', apiToken: '' }).valido,
    false
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({ ativo: true, provedor: 'mercadopago', apiToken: 'APP_USR-123' }).valido,
    true
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({ ativo: true, provedor: 'woovi', apiToken: 'appId123' }).valido,
    true
  );

  // Asaas exige chave PIX da conta
  assert.equal(
    validarConfigPixOnlineParaCobranca({
      ativo: true,
      provedor: 'asaas',
      apiToken: '$aact_123',
      asaasChavePix: '',
    }).valido,
    false
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({
      ativo: true,
      provedor: 'asaas',
      apiToken: '$aact_123',
      asaasChavePix: '12345678000199',
    }).valido,
    true
  );

  // PagBank exige CPF (11) ou CNPJ (14) válido
  assert.equal(
    validarConfigPixOnlineParaCobranca({
      ativo: true,
      provedor: 'pagbank',
      apiToken: 'bearer_123',
      pagbankDocumentoPadrao: '12345',
    }).valido,
    false
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({
      ativo: true,
      provedor: 'pagbank',
      apiToken: 'bearer_123',
      pagbankDocumentoPadrao: '123.456.789-01',
    }).valido,
    true
  );
  assert.equal(
    validarConfigPixOnlineParaCobranca({
      ativo: true,
      provedor: 'pagbank',
      apiToken: 'bearer_123',
      pagbankDocumentoPadrao: '12.345.678/0001-99',
    }).valido,
    true
  );
});

test('montarPayloadCobrancaPixOnline gera formatos oficiais dos 4 bancos', () => {
  const mp = montarPayloadCobrancaPixOnline({
    provedor: PROVEDORES_PIX_ONLINE.MERCADOPAGO,
    valor: 49.9,
    descricao: 'Venda Caixa 01',
    externalRef: 'pdv_loja1_001',
    expiracaoSegundos: 600,
    webhookUrl: 'https://app.teste.com/api/pix-online?webhook=mercadopago&loja=loja1&segredo=abc',
  }) as Record<string, any>;
  assert.equal(mp.transaction_amount, 49.9);
  assert.equal(mp.payment_method_id, 'pix');
  assert.equal(mp.external_reference, 'pdv_loja1_001');
  assert.equal(mp.notification_url, 'https://app.teste.com/api/pix-online?webhook=mercadopago&loja=loja1&segredo=abc');
  assert.match(String(mp.date_of_expiration), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.000-03:00$/);

  const woovi = montarPayloadCobrancaPixOnline({
    provedor: PROVEDORES_PIX_ONLINE.WOOVI,
    valor: 19.99,
    descricao: 'Venda Woovi',
    externalRef: 'pdv_w_1',
    expiracaoSegundos: 300,
  }) as Record<string, any>;
  assert.equal(woovi.correlationID, 'pdv_w_1');
  assert.equal(woovi.value, 1999);
  assert.equal(woovi.expiresIn, 300);

  const asaas = montarPayloadCobrancaPixOnline({
    provedor: PROVEDORES_PIX_ONLINE.ASAAS,
    valor: 120.5,
    descricao: 'Venda Asaas',
    externalRef: 'pdv_a_1',
    expiracaoSegundos: 600,
    asaasChavePix: 'financeiro@loja.com.br',
  }) as Record<string, any>;
  assert.equal(asaas.addressKey, 'financeiro@loja.com.br');
  assert.equal(asaas.value, 120.5);
  assert.equal(asaas.allowsMultiplePayments, false);
  assert.equal(asaas.format, 'ALL');
  assert.equal(asaas.externalReference, 'pdv_a_1');

  const pagbank = montarPayloadCobrancaPixOnline({
    provedor: PROVEDORES_PIX_ONLINE.PAGBANK,
    valor: 85.25,
    descricao: 'Pedido PagBank',
    externalRef: 'pdv_pb_1',
    expiracaoSegundos: 600,
    pagbankDocumentoPadrao: '12.345.678/0001-95',
    webhookUrl: 'https://app.teste.com/api/pix-online?webhook=pagbank&loja=loja2&segredo=xyz',
  }) as Record<string, any>;
  assert.equal(pagbank.reference_id, 'pdv_pb_1');
  assert.equal(pagbank.customer.tax_id, '12345678000195');
  assert.equal(pagbank.items[0].unit_amount, 8525);
  assert.equal(pagbank.qr_codes[0].amount.value, 8525);
  assert.deepEqual(pagbank.notification_urls, [
    'https://app.teste.com/api/pix-online?webhook=pagbank&loja=loja2&segredo=xyz',
  ]);
});

test('extrairDadosCobrancaCriadaPixOnline extrai EMV e IDs corretamente nos 4 provedores', () => {
  const resMp = extrairDadosCobrancaCriadaPixOnline('mercadopago', {
    id: 987654321,
    point_of_interaction: {
      transaction_data: {
        qr_code: '000201010212MP',
        qr_code_base64: 'iVBORw0KGgo=',
        ticket_url: 'https://mpago.la/abc',
      },
    },
  });
  assert.equal(resMp.ok, true);
  assert.equal(resMp.provedorId, '987654321');
  assert.equal(resMp.qrCode, '000201010212MP');
  assert.ok(resMp.qrCodeBase64.startsWith('data:image/png;base64,'));

  const resWoovi = extrairDadosCobrancaCriadaPixOnline('woovi', {
    charge: {
      correlationID: 'pdv_w_1',
      brCode: '000201010212WOOVI',
      paymentLinkUrl: 'https://woovi.com/pay/1',
    },
  });
  assert.equal(resWoovi.ok, true);
  assert.equal(resWoovi.provedorId, 'pdv_w_1');
  assert.equal(resWoovi.qrCode, '000201010212WOOVI');

  const resAsaas = extrairDadosCobrancaCriadaPixOnline('asaas', {
    id: '00000834-1234',
    payload: '000201010212ASAAS',
    encodedImage: 'AAAA',
  });
  assert.equal(resAsaas.ok, true);
  assert.equal(resAsaas.provedorId, '00000834-1234');
  assert.equal(resAsaas.qrCode, '000201010212ASAAS');

  const resPagBank = extrairDadosCobrancaCriadaPixOnline('pagbank', {
    id: 'ORDE_12345',
    qr_codes: [
      {
        text: '000201010212PAGBANK',
        links: [{ rel: 'QRCODE.PNG', href: 'https://api.pagseguro.com/qr/1.png' }],
      },
    ],
  });
  assert.equal(resPagBank.ok, true);
  assert.equal(resPagBank.provedorId, 'ORDE_12345');
  assert.equal(resPagBank.qrCode, '000201010212PAGBANK');
  assert.equal(resPagBank.linkPagamento, 'https://api.pagseguro.com/qr/1.png');

  assert.equal(extrairDadosCobrancaCriadaPixOnline('mercadopago', { message: 'Invalid token' }).ok, false);
});

test('normalizarStatusPixOnline reconhece pago, pendente, expirado, cancelado e recusado nos 4 provedores', () => {
  assert.deepEqual(
    normalizarStatusPixOnline('mercadopago', { status: 'approved', transaction_amount: 55.4 }),
    { status: STATUS_PIX_ONLINE.PAGO, statusBruto: 'approved', valorPagoConfirmado: 55.4 }
  );
  assert.equal(normalizarStatusPixOnline('mercadopago', { status: 'pending' }).status, STATUS_PIX_ONLINE.PENDENTE);
  assert.equal(normalizarStatusPixOnline('mercadopago', { status: 'cancelled' }).status, STATUS_PIX_ONLINE.CANCELADO);

  assert.deepEqual(
    normalizarStatusPixOnline('woovi', { charge: { status: 'COMPLETED', value: 1990 } }),
    { status: STATUS_PIX_ONLINE.PAGO, statusBruto: 'COMPLETED', valorPagoConfirmado: 19.9 }
  );
  assert.equal(
    normalizarStatusPixOnline('woovi', { charge: { status: 'EXPIRED' } }).status,
    STATUS_PIX_ONLINE.EXPIRADO
  );

  const asaasLista = {
    data: [
      { id: 'pay_old', pixQrCodeId: 'outro', status: 'PENDING', value: 10 },
      { id: 'pay_ok', pixQrCodeId: 'qr_1', externalReference: 'ref_1', status: 'RECEIVED', value: 99.5 },
    ],
  };
  assert.deepEqual(
    normalizarStatusPixOnline('asaas', asaasLista, { provedorId: 'qr_1', externalRef: 'ref_1' }),
    { status: STATUS_PIX_ONLINE.PAGO, statusBruto: 'RECEIVED', valorPagoConfirmado: 99.5 }
  );

  assert.deepEqual(
    normalizarStatusPixOnline('pagbank', {
      id: 'ORDE_1',
      charges: [{ status: 'PAID', amount: { value: 3250 } }],
    }),
    { status: STATUS_PIX_ONLINE.PAGO, statusBruto: 'PAID', valorPagoConfirmado: 32.5 }
  );
  assert.equal(
    normalizarStatusPixOnline('pagbank', { charges: [{ status: 'DECLINED' }] }).status,
    STATUS_PIX_ONLINE.RECUSADO
  );
});

test('extrairReferenciaWebhookPix extrai referências de webhook e evita subpagamento / vazamento entre lojas', () => {
  const refMp = extrairReferenciaWebhookPix('mercadopago', { data: { id: '777888' }, action: 'payment.updated' }, {});
  assert.equal(refMp.provedorId, '777888');
  assert.equal(refMp.paymentId, '777888');

  const refWoovi = extrairReferenciaWebhookPix(
    'woovi',
    { event: 'OPENPIX:CHARGE_COMPLETED', charge: { correlationID: 'pdv_lojaA_1' } },
    {}
  );
  assert.equal(refWoovi.externalRef, 'pdv_lojaA_1');

  const refAsaas = extrairReferenciaWebhookPix(
    'asaas',
    { event: 'PAYMENT_RECEIVED', payment: { id: 'pay_99', pixQrCodeId: 'qr_88', externalReference: 'ref_77' } },
    {}
  );
  assert.equal(refAsaas.paymentId, 'pay_99');
  assert.equal(refAsaas.provedorId, 'qr_88');
  assert.equal(refAsaas.externalRef, 'ref_77');

  const refPagBank = extrairReferenciaWebhookPix(
    'pagbank',
    { id: 'ORDE_99', reference_id: 'pdv_pb_99', charges: [{ status: 'PAID' }] },
    {}
  );
  assert.equal(refPagBank.provedorId, 'ORDE_99');
  assert.equal(refPagBank.externalRef, 'pdv_pb_99');

  // Anti-subpagamento
  assert.equal(validarValorPagoConfirmado(100.0, 99.0), false);
  assert.equal(validarValorPagoConfirmado(100.0, 99.99), true);
  assert.equal(validarValorPagoConfirmado(100.0, 100.0), true);

  // URL de webhook isolada por loja + provedor
  const urlLojaA = montarWebhookUrlPixOnline({
    origin: 'https://pdv.exemplo.com',
    provedor: 'asaas',
    lojaId: 'loja_a',
    webhookSecret: 'segredo_a',
  });
  const urlLojaB = montarWebhookUrlPixOnline({
    origin: 'https://pdv.exemplo.com',
    provedor: 'mercadopago',
    lojaId: 'loja_b',
    webhookSecret: 'segredo_b',
  });
  assert.ok(urlLojaA.includes('webhook=asaas') && urlLojaA.includes('loja=loja_a'));
  assert.ok(urlLojaB.includes('webhook=mercadopago') && urlLojaB.includes('loja=loja_b'));
  assert.notEqual(urlLojaA, urlLojaB);

  // Tempo constante e mascaramento
  assert.equal(compararTempoConstantePix('segredo123', 'segredo123'), true);
  assert.equal(compararTempoConstantePix('segredo123', 'segredo124'), false);
  assert.equal(compararTempoConstantePix('', ''), false);
  assert.equal(mascararSegredoPix('APP_USR-1234567890-abcdef'), 'APP_USR-****cdef');
});

test('isPixOnlinePronto e descreverProvedorPixOnline no protocolo do frontend', () => {
  assert.equal(descreverProvedorPixOnline('woovi'), 'Woovi / OpenPix');
  assert.equal(descreverProvedorPixOnline('asaas'), 'Asaas');
  assert.equal(descreverProvedorPixOnline('pagbank'), 'PagBank (PagSeguro)');
  assert.equal(descreverProvedorPixOnline('mercadopago'), 'Mercado Pago');

  assert.equal(
    isPixOnlinePronto({
      lojaId: 'loja_1',
      ativo: true,
      ativoNoDelivery: true,
      provedor: 'mercadopago',
      ambiente: 'producao',
      finalizarAutoAoAprovar: true,
      expiracaoSegundos: 600,
      tokenConfigurado: true,
    }),
    true
  );
  assert.equal(
    isPixOnlinePronto({
      lojaId: 'loja_2',
      ativo: true,
      ativoNoDelivery: true,
      provedor: 'asaas',
      ambiente: 'producao',
      finalizarAutoAoAprovar: true,
      expiracaoSegundos: 600,
      tokenConfigurado: true,
      asaasChavePix: '',
    }),
    false
  );
});
