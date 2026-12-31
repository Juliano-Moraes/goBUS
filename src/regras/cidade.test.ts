import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { atendido, caixaDaCidade, CENTRO, noMunicipio } from './cidade.ts';
const SAO_MARCOS = { lat: -28.971, lng: -51.069 }, FARROUPILHA = { lat: -29.225, lng: -51.348 };
const paradas: any[] = Object.values(JSON.parse(readFileSync('dados/pacote.json', 'utf8')).paradas), lugares: [string, string, number, number][] = JSON.parse(readFileSync('dados/lugares.json', 'utf8'));
test('Centro é Caxias; São Marcos e Farroupilha não', () => { expect(noMunicipio(CENTRO)).toBe(true); expect(noMunicipio(SAO_MARCOS)).toBe(false); expect(noMunicipio(FARROUPILHA)).toBe(false); });
test('o mapa não chega a São Marcos, e cobre todas as paradas', () => {
  const [o, s, l, n] = caixaDaCidade(paradas);
  expect(SAO_MARCOS.lat).toBeGreaterThan(n);
  expect(paradas.every((q) => q.lng > o && q.lng < l && q.lat > s && q.lat < n)).toBe(true);
});
test('todo lugar da busca tem parada por perto', () => expect(lugares.filter((x) => !atendido({ lat: x[2], lng: x[3] }, paradas)).map((x) => x[0])).toEqual([]));
