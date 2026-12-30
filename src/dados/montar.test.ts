import { expect, test } from 'vitest';
import { montarPacote } from './montar.ts';
const parada = (id: string, int: number) => ({ stopId: id, name: id, lat: -29.1, lng: -51.1, int });
const dias = [false, true, true, true, false, false, false];
const bruto = (): any => ({
  coletadoEm: '2026-12-28',
  linhas: [{ routeId: 'a', shortName: 'L09', longName: 'Cristo Redentor' }, { routeId: 'b', shortName: 'LI103', longName: 'Mulada' }],
  horarios: {
    a: { timetable: { exceptions: [], trips: [{ tripId: 'v1', directionId: 0, seq: 1, headsign: 'X' }, { tripId: 'v2', directionId: 0, seq: 2, headsign: 'Y' }],
      directions: [{ directionId: 0, desc: 'Saída do bairro', services: [{ desc: 'Dias úteis', days: dias, departures: [{ dep: '06:50', seq: 1 }, { dep: '07:10', seq: 2 }] }] }] } },
    b: { timetable: { exceptions: [], trips: [], directions: [] } },
  },
  viagens: { v1: { shape: 's', stops: [parada('p', 0), parada('q', 26)] } },
});
test('liga a partida à viagem pelo seq', () => {
  const { pacote } = montarPacote(bruto());
  expect(pacote.partidas).toEqual([{ viagemId: 'v1', saida: 24600, dias, tabela: 'Dias úteis' }]);
  expect(pacote.viagens.v1!.paradas[1]).toEqual(['q', 26, 'bairro']);
});
test('nada some calado: linha vazia e viagem sem paradas viram falha', () => {
  expect(montarPacote(bruto()).falhas).toEqual(['L09 07:10 (Saída do bairro): viagem sem paradas', 'LI103: sem horários na fonte']);
});
test('o pacote vence em 2 dias', () => expect(montarPacote(bruto()).pacote.validoAte).toBe('2026-12-30'));
