import { expect, test } from 'vitest';
import { entender } from './fala.ts';
import { bairroPerto, buscarLugares, prepararLugares, type Bruto } from './lugares.ts';
const b: Bruto[] = [['Desvio Rizzo', 'bairro', -29.193, -51.236], ['UBS Desvio Rizzo', 'ponto', -29.192, -51.232], ['Estádio Alfredo Jaconi', 'ponto', -29.162, -51.176], ['Rua Alfredo Jaconi', 'rua', -29.158, -51.191], ['Estádio Francisco Stédile', 'ponto', -29.165, -51.196, 'Estádio Centenário'], ['Avenida Rio Branco', 'rua', -29.17, -51.19]];
const base = prepararLugares(b, [{ id: 'a', nome: 'Avenida Rio Branco, 1235', lat: -29.1779, lng: -51.1923 }, { id: 'b', nome: 'Avenida Rio Branco, 948', lat: -29.1764, lng: -51.193 }]);
const n = (t: string) => buscarLugares(t, base).map((x) => x.nome);
test('bairro vem antes do posto de saúde com o mesmo nome', () => expect(n('desvio rizzo')[0]).toBe('Desvio Rizzo'));
test('completa enquanto digita, sem acento', () => expect(n('estadio alf')).toEqual(['Estádio Alfredo Jaconi']));
test('aceita erro de digitação e palavra a mais', () => { expect(n('estadio alftedo jaconi')[0]).toBe('Estádio Alfredo Jaconi'); expect(n('estadio juventude alfredo jaconi')[0]).toBe('Estádio Alfredo Jaconi'); });
test('erro em palavra curta', () => expect(n('rizo')[0]).toBe('Desvio Rizzo'));
test('acha pelo outro nome', () => expect(n('estadio centenario')).toEqual(['Estádio Francisco Stédile']));
test('rua com número usa a parada de número mais próximo', () => expect(buscarLugares('av rio branco 1200', base)[0]).toMatchObject({ nome: 'Avenida Rio Branco, 1200', lat: -29.1779, aproximado: true }));
test('ponto do mapa ganha o nome do bairro mais próximo, ou nenhum se for longe', () => { expect(bairroPerto({ lat: -29.192, lng: -51.232 }, base)).toBe('Desvio Rizzo'); expect(bairroPerto({ lat: -29.4, lng: -51.2 }, base)).toBeNull(); });
test('nada parecido: lista vazia', () => { expect(n('xyzxyz')).toEqual([]); expect(n('')).toEqual([]); });
test.each([
  ['Quero ir para o estádio Alfredo Jaconi, estou saindo do Desvio Rizzo.', 'desvio rizzo', 'estadio alfredo jaconi'],
  ['do desvio rizzo para o estádio', 'desvio rizzo', 'estadio'],
  ['quero ir do Desvio Rizzo até a UCS', 'desvio rizzo', 'ucs'],
  ['estou na rodoviária e quero ir para a UCS', 'rodoviaria', 'ucs'],
  ['Desvio Rizzo para Ana Rech', 'desvio rizzo', 'ana rech'],
  ['vou embarcar na Rua Sinimbu e descer no Hospital Geral', 'rua sinimbu', 'hospital geral'],
  ['quero ir ao hospital Pompéia', null, 'hospital pompeia'],
  ['daqui para o Centro', null, 'centro'],
  ['estou aqui e quero ir pra Galópolis por favor', null, 'galopolis'],
  ['UCS', null, 'ucs'],
  ['moro no Cruzeiro, preciso chegar na Avenida Júlio de Castilhos 1000', 'cruzeiro', 'avenida julio de castilhos 1000'],
  ['', null, null],
])('entende: %s', (f, de, para) => expect(entender(f)).toEqual({ de, para }));
test('rua de mesmo nome na cidade e no distrito: a da cidade vem primeiro, e as duas aparecem', () => {
  const l = prepararLugares([['Rua das Flores', 'rua', -29.2, -50.95], ['Rua das Flores', 'rua', -29.17, -51.17]], []);
  expect(buscarLugares('rua das flores', l).map((x) => x.lng)).toEqual([-51.17, -50.95]);
});
