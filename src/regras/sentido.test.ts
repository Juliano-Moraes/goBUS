import { expect, test } from 'vitest';
import { avisoEpi, nomeDaOrigem, sentidoNaParada } from './sentido.ts';
const L02 = [{ lat: -29.1898, lng: -51.1905 }, { lat: -29.16902, lng: -51.18169 }, { lat: -29.16888, lng: -51.17885 }, { lat: -29.16883, lng: -51.1752 }, { lat: -29.1102, lng: -51.0812 }];
test('usa o nome da fonte quando já diz bairro ou centro', () => {
  expect(sentidoNaParada('L09', 'Saída do bairro', L02, 4)).toBe('bairro');
  expect(sentidoNaParada('L09', 'Saída do centro', L02, 0)).toBe('centro');
});
test('alimentadora que sai da EPI é saída centro, com aviso', () => {
  expect(sentidoNaParada('AL04', 'Saída da EPI Imigrante', L02, 0)).toBe('centro');
  expect(avisoEpi('AL04', 'Saída da EPI Imigrante')).toBe('sai da EPI Imigrante');
  expect(avisoEpi('AL04', 'Saída do bairro')).toBeNull();
  expect(avisoEpi('TR01', 'Saída da EPI Imigrante')).toBeNull();
});
test('linha que atravessa a cidade muda de sentido no Centro', () => {
  expect([0, 1, 2, 3, 4].map((i) => sentidoNaParada('L02', 'Saída do Salgado Filho', L02, i))).toEqual(['bairro', 'bairro', 'centro', 'centro', 'centro']);
});
test('nome da origem', () => expect(['Saída da EPI Floresta', 'Saída EPI Floresta', 'Saindo do Iracema', 'Saída de Ana Rech'].map(nomeDaOrigem)).toEqual(['EPI Floresta', 'EPI Floresta', 'Iracema', 'Ana Rech']));
test('linha que não passa pelo Centro é direta', () => {
  const longe = [{ lat: -29.11, lng: -51.08 }, { lat: -29.15, lng: -51.15 }, { lat: -29.12, lng: -51.09 }];
  expect([0, 1, 2].map((i) => sentidoNaParada('LC88', 'Saída da UCS', longe, i))).toEqual(['direto', 'direto', 'direto']);
});
