import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { avancar, COMECO, proximoPasso, situacaoDaViagem } from './acompanhar.ts';
import { planejar } from './rota.ts';
const util = [false, true, true, true, true, true, false], t = (h: string) => Date.parse(`2026-12-28T${h}:00-03:00`) / 1000;
// A —(L25)— B —(TR01)— C, com 1 grau de longitude ≈ 97 km; paradas a cada ~2 km. L09 vai direto de A a C, devagar.
const par = (id: string, lng: number, lat = -29.168) => ({ id, nome: id, lat, lng });
const ps = [par('A', -51.2), par('m1', -51.19), par('B', -51.18), par('B2', -51.179), par('m2', -51.17), par('C', -51.16)];
const v = (id: string, linhaId: string, paradas: [string, number, 'centro'][]) => ({ id, linhaId, origem: '', fim: '', destino: '', saidaDe: '', avisoEpi: null, trajeto: '', paradas });
const p: Pacote = {
  versao: 1, coletadoEm: '2026-12-28', validoAte: '2026-12-30', linhas: [['1', 'L25'], ['2', 'TR01'], ['3', 'L09']].map(([id, codigo]) => ({ id: id!, codigo: codigo!, nome: '' })), paradas: Object.fromEntries(ps.map((q) => [q.id, q])),
  viagens: { x: v('x', '1', [['A', 0, 'centro'], ['m1', 300, 'centro'], ['B', 600, 'centro']]), y: v('y', '2', [['B2', 0, 'centro'], ['m2', 200, 'centro'], ['C', 400, 'centro']]), z: v('z', '3', [['A', 0, 'centro'], ['C', 3600, 'centro']]) },
  partidas: [['x', '10:00'], ['x', '10:10'], ['y', '10:15'], ['y', '10:30'], ['z', '10:05']].map(([viagemId, h]) => ({ viagemId: viagemId!, saida: t(h!) - t('00:00'), dias: util, tabela: '' })),
};
const de = { nome: 'casa', lat: -29.167, lng: -51.2 }, para = { nome: 'jogo', lat: -29.167, lng: -51.16 };
const ls = (r: { passos: any[] }) => r.passos.map((x) => x.linha ?? 'pe').join();
test('mais rápido com troca e mais barato em dinheiro, com um ônibus só', () => {
  const r = planejar(p, de, para, t('09:55'), 'dinheiro');
  expect(r.map((x) => [x.selos[0], ls(x), x.custo.total])).toEqual([['melhor', 'pe,L25,pe,TR01,pe', 18], ['barato', 'pe,L09,pe', 9]]);
  const b = r[0]!.passos;
  expect([b[1]!.inicio, b[3]!.inicio]).toEqual([t('10:00'), t('10:15')]);
  b.slice(1).forEach((x, i) => expect(x.inicio).toBeGreaterThanOrEqual(b[i]!.fim));
});
test('no cartão, a integração faz a mais rápida ser também a mais barata', () => expect(planejar(p, de, para, t('09:55'), 'cartao')).toMatchObject([{ selos: expect.arrayContaining(['rapido', 'barato']), onibus: 2 }]));
test('seletivo que chega 2 min antes não esconde o caminho integrado, que é mais barato', () => {
  const q = { ...p, linhas: [...p.linhas, { id: '4', codigo: 'S1', nome: '' }], viagens: { ...p.viagens, s: v('s', '4', [['A', 0, 'centro'], ['C', 1170, 'centro']]) }, partidas: [...p.partidas, { viagemId: 's', saida: t('10:00') - t('00:00'), dias: util, tabela: '' }] };
  expect(planejar(q, de, para, t('09:55'), 'cartao').map((x) => [ls(x), x.custo.total])).toContainEqual(['pe,L25,pe,TR01,pe', 6.5]);
});
test('sai mais tarde de casa quando a troca permite', () => {
  const q = { ...p, partidas: p.partidas.filter((x) => !(x.viagemId === 'y' && x.saida === t('10:15') - t('00:00'))) };
  expect(planejar(q, de, para, t('09:55'), 'cartao')[0]!.passos[1]!.inicio).toBe(t('10:10'));
});
test('outra linha que também serve entra como opção, sem selo', () => {
  const q = { ...p, linhas: [...p.linhas, { id: '5', codigo: 'L10', nome: '' }], viagens: { ...p.viagens, w: v('w', '5', [['A', 0, 'centro'], ['C', 1500, 'centro']]) }, partidas: [...p.partidas, { viagemId: 'w', saida: t('10:05') - t('00:00'), dias: util, tabela: '' }] };
  const r = planejar(q, de, para, t('09:55'), 'cartao');
  expect(r.length).toBeLessThanOrEqual(4); expect(new Set(r.map(ls)).size).toBe(r.length);
  expect(r.map(ls)).toEqual(expect.arrayContaining(['pe,L25,pe,TR01,pe', 'pe,L10,pe'])); expect(r.at(-1)!.selos).toEqual([]);
});
test('perto: oferece ir a pé, sem custo; sem ônibus: nada', () => {
  expect(planejar(p, de, { ...para, lng: -51.196 }, t('09:55'), 'cartao')[0]).toMatchObject({ onibus: 0, custo: { total: 0 } });
  expect(planejar(p, de, { nome: 'longe', lat: -28, lng: -50 }, t('09:55'), 'cartao')).toEqual([]);
});
test('acompanha: anda, espera, entra, avisa para descer e chega', () => {
  const r = planejar(p, de, para, t('09:55'), 'cartao')[0]!, em = (id: string) => p.paradas[id]!;
  let a = avancar(p, r, COMECO, de);
  expect([a, situacaoDaViagem(r, a, de).fase]).toEqual([COMECO, 'andando']);
  a = avancar(p, r, a, em('A')); expect(situacaoDaViagem(r, a, em('A'))).toMatchObject({ fase: 'esperando' });
  expect(avancar(p, r, a, em('A'))).toEqual(a);
  a = avancar(p, r, a, em('m1')); expect(a.dentro).toBe(true); expect(situacaoDaViagem(r, a, em('m1'))).toMatchObject({ fase: 'desca', faltam: 1 });
  a = avancar(p, r, a, em('B')); expect(a.passo).toBe(2);
  a = proximoPasso(proximoPasso(proximoPasso(a))); expect(situacaoDaViagem(r, a, para).fase).toBe('chegou');
});
