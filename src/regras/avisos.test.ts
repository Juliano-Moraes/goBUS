import { expect, test } from 'vitest';
import { avisosDe, lerAvisos } from './avisos.ts';
const a = (alertId: string, routeIds: string[], ate = 200) => ({ alertId, activeFrom: 100, activeTo: ate, content: { PT: ['PT', ' T2 ', 'Fim da linha.\n \n- Baixe grátis o APP\n- Siga a gente: x', 'url'] }, affectedEntities: { routeIds } });
test('lê, limpa e filtra por linha e data', () => {
  const l = lerAvisos([a('x', ['1', '2']), a('y', ['1']), a('z', ['1'], 120), { alertId: 'q' }, null]);
  expect([l.length, l[0]!.titulo, l[0]!.texto]).toEqual([3, 'T2', 'Fim da linha.']);
  expect([avisosDe(l, new Date(150), '1').map((x) => x.id), avisosDe(l, new Date(150), '2').map((x) => x.id), lerAvisos(null)]).toEqual([['y', 'x'], ['x'], []]);
});
