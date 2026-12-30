import { expect, test } from 'vitest';
import { juntar, lerVivo } from './aovivo.ts';
import type { Passagem } from './passagens.ts';
const em = (s: string) => new Date(s + '-03:00'), D = '2026-12-28T';
const tab = (h: string, saida: number, viagemId = 'v', dia = D): Passagem => ({ linha: 'L02', viagemId, destino: '', sentido: 'centro', saida, hora: em(dia + h), ultima: false });
const hs = (x: { hora: Date }[]) => x.map((p) => new Date(p.hora.getTime() - 108e5).toISOString().slice(11, 19));
test('lê a resposta da fonte e ignora o que vier estranho', () => {
  expect(lerVivo({ trips: [{ tripId: 'v', departures: [{ tripFeedId: '81S7P114800', time: '12:02:44', vehicleId: '815' }, { tripFeedId: 'x', time: '1' }, null] }] }))
    .toEqual([{ viagemId: 'v', saida: 42480, seg: 43364, onibus: '815' }]);
  expect([lerVivo(null), lerVivo({ trips: 'a' })]).toEqual([[], []]);
});
test('usa o horário da consulta e o prefixo; o resto fica na tabela', () => {
  const r = juntar([tab('12:00:00', 100), tab('12:20:00', 200)], [{ viagemId: 'v', saida: 100, seg: 43500, onibus: '463' }], em(D + '11:55:00'));
  expect(hs(r)).toEqual(['12:05:00', '12:20:00']);
  expect(r.map((x) => [x.onibus, x.confirmada])).toEqual([['463', true], [undefined, false]]);
});
test('ônibus atrasado continua na lista; o que já passou sai', () => {
  const t = [tab('11:50:00', 100), tab('12:20:00', 200)];
  expect(hs(juntar(t, [{ viagemId: 'v', saida: 100, seg: 43500 }], em(D + '12:00:00')))).toEqual(['12:05:00', '12:20:00']);
  expect(hs(juntar(t, [], em(D + '12:00:00')))).toEqual(['12:20:00']);
});
test('adiantado que já passou some, mesmo com a tabela dizendo que vem', () => {
  expect(hs(juntar([tab('12:03:00', 100), tab('12:20:00', 200), tab('12:04:00', 100, 'outra')], [{ viagemId: 'v', saida: 200, seg: 44400 }], em(D + '12:00:00')))).toEqual(['12:04:00', '12:20:00']);
});
test('atraso que cruza a meia-noite', () => {
  expect(juntar([tab('23:58:00', 100)], [{ viagemId: 'v', saida: 100, seg: 180 }], em(D + '23:59:00'))[0]!.hora).toEqual(em('2026-12-29T00:03:00'));
});
test('sem consulta, fica a tabela', () => expect(hs(juntar([tab('12:20:00', 200)], null, em(D + '12:00:00')))).toEqual(['12:20:00']));
