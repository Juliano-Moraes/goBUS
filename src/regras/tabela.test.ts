import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { tabelaDaLinha, tabelaEmCsv } from './tabela.ts';
const d = (...x: number[]) => [0, 1, 2, 3, 4, 5, 6].map((i) => x.includes(i));
const p: Pacote = {
  versao: 1, coletadoEm: '2026-12-28', validoAte: '2026-12-30', linhas: [{ id: 'l', codigo: 'L09', nome: 'Cristo; Redentor' }],
  paradas: { p: { id: 'p', nome: 'Rua P', lat: 0, lng: 0 }, q: { id: 'q', nome: 'Rua Q', lat: 0, lng: 0 } },
  viagens: { v: { id: 'v', linhaId: 'l', destino: 'X', origem: 'Bairro', fim: 'Centro', saidaDe: 'Saída do bairro', avisoEpi: null, trajeto: '', paradas: [['p', 0, 'bairro'], ['q', 900, 'bairro']] } },
  partidas: [{ viagemId: 'v', saida: 86100, dias: d(6), tabela: 'Sábado' }, { viagemId: 'v', saida: 25200, dias: d(1, 2, 3), tabela: '28/12 - Dias úteis' }, { viagemId: 'v', saida: 21600, dias: d(1, 2, 3), tabela: '28/12 - Dias úteis' }],
};
test('mostra saída em ordem, ou a hora na parada escolhida', () => {
  const saida = tabelaDaLinha(p, 'L09')!.blocos[0]!;
  expect(saida.colunas.map((c) => [c.dias, c.horarios.map((h) => h.hora)])).toEqual([['Dias úteis', ['06:00', '07:00']], ['Sábado', ['23:55']], ['Domingo', []], ['Feriado', []]]);
  const q = tabelaDaLinha(p, 'L09', 'q')!;
  expect(q.parada).toBe('Rua Q');
  expect(q.blocos[0]!.colunas[1]!.horarios[0]!.hora).toBe('00:10');
});
test('linha inexistente', () => expect(tabelaDaLinha(p, 'L109')).toBeNull());
test('planilha protege ponto e vírgula', () => expect(tabelaEmCsv(tabelaDaLinha(p, 'L09')!).split('\r\n')[1]).toBe('L09;"Cristo; Redentor";Saída bairro;Dias úteis;06:00;Ponto inicial;X'));
test('linha que não passa pelo Centro mostra origem, destino e trajeto', () => {
  const v = { ...p.viagens.v!, origem: 'EPI Floresta', fim: 'EPI Imigrante', paradas: [['q', 0, 'direto']] as Pacote['viagens'][string]['paradas'] };
  const b = tabelaDaLinha({ ...p, viagens: { v } }, 'L09')!.blocos[0]!;
  expect([b.titulo, b.trajetos]).toEqual(['EPI Floresta → EPI Imigrante', [{ nome: 'X', paradas: ['Rua Q'], ids: ['q'] }]]);
});
test('feriado repete domingo', () => {
  const b = tabelaDaLinha({ ...p, partidas: [...p.partidas, { viagemId: 'v', saida: 28800, dias: d(0), tabela: 'Domingo' }] }, 'L09')!.blocos[0]!;
  expect(b.colunas.slice(2).map((c) => c.horarios[0]!.hora)).toEqual(['08:00', '08:00']);
});
test('linha que atravessa a cidade mostra as pontas na tabela geral e o sentido na parada', () => {
  const v = { ...p.viagens.v!, saidaDe: 'Saída de Ana Rech', origem: 'Ana Rech', fim: 'Salgado Filho' }, x = { ...p, viagens: { v } };
  expect([tabelaDaLinha(x, 'L09')!.blocos[0]!.titulo, tabelaDaLinha(x, 'L09', 'q')!.blocos[0]!.titulo]).toEqual(['Ana Rech → Salgado Filho', 'Saída bairro']);
});
test('hoje usa a tabela feita para a data, com o nome dela', () => {
  const x = { ...p, partidas: [...p.partidas, { viagemId: 'v', saida: 36000, dias: d(4), tabela: '31/12 - Véspera de Ano-Novo' }] };
  const em = (dia: string) => { const t = tabelaDaLinha(x, 'L09', undefined, dia)!, c = t.blocos[0]!.colunas; return [t.especial, c[0]!.tipo, c[0]!.horarios.map((h) => h.hora), c[1]!.horarios.map((h) => h.hora)]; };
  expect(em('2026-12-31')).toEqual(['Véspera de Ano-Novo', 'hoje', ['10:00'], ['06:00', '07:00']]);
  expect(em('2026-12-28')).toEqual([undefined, 'hoje', ['06:00', '07:00'], ['06:00', '07:00']]);
});
