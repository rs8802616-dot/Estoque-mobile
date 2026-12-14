import test from 'node:test';
import assert from 'node:assert/strict';
import type { ConfigAcrescimoHorario } from '../src/types';
import {
  parseHorarioParaMinutos,
  estaDentroDoHorarioAcrescimo,
  obterPercentualAcrescimoItem,
  calcularPrecoComAcrescimoHorario,
  sanitizarConfigAcrescimoHorario,
} from '../src/utils/acrescimoHorarioUtils';

test('parseHorarioParaMinutos valida HH:mm corretamente', () => {
  assert.equal(parseHorarioParaMinutos('00:00'), 0);
  assert.equal(parseHorarioParaMinutos('22:30'), 22 * 60 + 30);
  assert.equal(parseHorarioParaMinutos('06:00'), 360);
  assert.equal(parseHorarioParaMinutos('25:00'), null);
  assert.equal(parseHorarioParaMinutos('abc'), null);
});

test('estaDentroDoHorarioAcrescimo suporta janela no mesmo dia e virada da meia-noite (24h)', () => {
  // Janela mesmo dia: 18:00 -> 23:00
  assert.equal(estaDentroDoHorarioAcrescimo('18:00', '23:00', new Date(2026, 11, 14, 17, 59)), false);
  assert.equal(estaDentroDoHorarioAcrescimo('18:00', '23:00', new Date(2026, 11, 14, 18, 0)), true);
  assert.equal(estaDentroDoHorarioAcrescimo('18:00', '23:00', new Date(2026, 11, 14, 22, 59)), true);
  assert.equal(estaDentroDoHorarioAcrescimo('18:00', '23:00', new Date(2026, 11, 14, 23, 0)), false);

  // Janela madrugada (atravessa meia-noite): 22:00 -> 06:00
  assert.equal(estaDentroDoHorarioAcrescimo('22:00', '06:00', new Date(2026, 11, 14, 21, 59)), false);
  assert.equal(estaDentroDoHorarioAcrescimo('22:00', '06:00', new Date(2026, 11, 14, 22, 0)), true);
  assert.equal(estaDentroDoHorarioAcrescimo('22:00', '06:00', new Date(2026, 11, 14, 2, 30)), true);
  assert.equal(estaDentroDoHorarioAcrescimo('22:00', '06:00', new Date(2026, 11, 14, 5, 59)), true);
  assert.equal(estaDentroDoHorarioAcrescimo('22:00', '06:00', new Date(2026, 11, 14, 6, 0)), false);
});

test('calcularPrecoComAcrescimoHorario aplica % em todos os produtos no modo todos', () => {
  const cfg: ConfigAcrescimoHorario = {
    ativo: true,
    horaInicio: '22:00',
    horaFim: '06:00',
    modo: 'todos',
    percentualGeral: 15,
    percentuaisPorItem: {},
  };

  // Dentro do horário (02:00)
  const dentro = calcularPrecoComAcrescimoHorario(10, cfg, '7891000', new Date(2026, 11, 14, 2, 0));
  assert.equal(dentro.acrescimoAtivo, true);
  assert.equal(dentro.percentualAplicado, 15);
  assert.equal(dentro.precoFinal, 11.5);

  // Fora do horário (14:00)
  const fora = calcularPrecoComAcrescimoHorario(10, cfg, '7891000', new Date(2026, 11, 14, 14, 0));
  assert.equal(fora.acrescimoAtivo, false);
  assert.equal(fora.percentualAplicado, 0);
  assert.equal(fora.precoFinal, 10);
});

test('obterPercentualAcrescimoItem aplica somente itens configurados no modo por_item', () => {
  const cfg: ConfigAcrescimoHorario = {
    ativo: true,
    horaInicio: '23:00',
    horaFim: '05:00',
    modo: 'por_item',
    percentualGeral: 15,
    percentuaisPorItem: {
      '789111': 20,
      'ESP-01': 30,
    },
  };
  const madrugada = new Date(2026, 11, 14, 1, 30);

  assert.equal(obterPercentualAcrescimoItem(cfg, '789111', madrugada), 20);
  assert.equal(obterPercentualAcrescimoItem(cfg, 'ESP-01', madrugada), 30);
  assert.equal(obterPercentualAcrescimoItem(cfg, 'OUTRO-99', madrugada), 0);

  const res = calcularPrecoComAcrescimoHorario(25, cfg, '789111', madrugada);
  assert.equal(res.precoFinal, 30);
});

test('sanitizarConfigAcrescimoHorario normaliza limites e remove itens zerados', () => {
  const limpa = sanitizarConfigAcrescimoHorario({
    ativo: true,
    horaInicio: '22:00',
    horaFim: '06:00',
    modo: 'por_item',
    percentualGeral: -5,
    percentuaisPorItem: {
      '7891': 12.5,
      '7892': 0,
      '': 10,
    },
  });
  assert.equal(limpa.percentualGeral, 0);
  assert.deepEqual(limpa.percentuaisPorItem, { '7891': 12.5 });
});
