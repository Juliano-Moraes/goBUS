import { expect, test } from 'vitest';
import { tabelaDaData, tabelaDoTipo, tipoDoDia } from './calendario.ts';
const d = (...x: number[]) => [0, 1, 2, 3, 4, 5, 6].map((i) => x.includes(i));
const T = [{ tabela: '28/12 - Dias úteis', dias: d(1, 2, 3) }, { tabela: '24/12 - Dias úteis', dias: d(4) }, { tabela: '25/12 - Natal', dias: d(5) }, { tabela: 'Sábado', dias: d(6) }, { tabela: 'Domingo', dias: d(0) }];
const em = (dia: string) => tabelaDaData(T, dia)?.tabela;
test('tipo do dia', () => {
  expect(['2026-12-28', '2027-01-02', '2027-01-03', '2027-01-01', '2027-09-20', '2027-03-26'].map(tipoDoDia)).toEqual(['util', 'sabado', 'domingo', 'feriado', 'feriado', 'feriado']);
});
test('a tabela de Natal não vaza para as outras sextas', () => {
  expect(em('2026-12-25')).toBe('25/12 - Natal');
  expect(em('2027-01-08')).toBe('28/12 - Dias úteis');
});
test('feriado usa a tabela de domingo', () => expect(em('2027-01-01')).toBe('Domingo'));
test('dia útil usa a tabela útil mais recente', () => { expect(em('2026-12-29')).toBe('28/12 - Dias úteis'); expect(em('2026-12-24')).toBe('24/12 - Dias úteis'); });
test('tabela comum sem data', () => {
  const C = [{ tabela: 'Dias úteis', dias: d(1, 2, 3, 4, 5) }, T[3]!, T[4]!];
  expect(tabelaDaData(C, '2027-02-04')!.tabela).toBe('Dias úteis');
  expect(tabelaDoTipo(C, 'feriado', '2027-02-04')!.tabela).toBe('Domingo');
});
test('linha que não roda no domingo não roda no feriado', () => expect(tabelaDaData([T[0]!], '2027-01-01')).toBeUndefined());
test('feriados de 2027 em Caxias', () => {
  const dias = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i, 12)).toISOString().slice(0, 10));
  expect(dias.filter((x) => tipoDoDia(x) === 'feriado')).toEqual(['2027-01-01', '2027-03-26', '2027-03-28', '2027-04-21', '2027-05-01', '2027-05-26', '2027-05-27',
    '2027-09-07', '2027-09-20', '2027-10-12', '2027-11-02', '2027-11-15', '2027-11-20', '2027-12-25']);
});
