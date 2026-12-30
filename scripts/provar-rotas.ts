// Prova o roteirizador com lugares reais: tempo de cálculo e coerência. node scripts/provar-rotas.ts
import { readFileSync } from 'node:fs';
import { entender } from '../src/regras/fala.ts';
import { buscarLugares, prepararLugares } from '../src/regras/lugares.ts';
import { planejar } from '../src/regras/rota.ts';
const p = JSON.parse(readFileSync('dados/pacote.json', 'utf8')), base = prepararLugares(JSON.parse(readFileSync('dados/lugares.json', 'utf8')), Object.values(p.paradas));
const hm = (t: number) => new Date(t * 1000 - 108e5).toISOString().slice(11, 16), dia = p.coletadoEm;
for (const f of ['quero ir para o estádio Alfredo Jaconi, estou saindo do Desvio Rizzo', 'da UCS para o Shopping Villagio', 'de Ana Rech para Galópolis', 'da rodoviária para o Hospital Geral', 'do Cruzeiro para Forqueta', 'do Centro para Fazenda Souza', 'do Centro para Vila Oliva', 'de Loreto para a UCS', 'do Centro para Santa Lúcia do Piaí', 'da praça Dante Alighieri para o Hospital Pompéia']) {
  const e = entender(f), de = buscarLugares(e.de!, base)[0], para = buscarLugares(e.para!, base)[0];
  if (!de || !para) { console.log(f, '→ não achei', e, de?.nome, para?.nome); continue; }
  const t0 = performance.now(), r = planejar(p, de, para, { modo: 'sair', t: Date.parse(`${dia}T14:00:00-03:00`) / 1000 }, 'cartao'), ms = Math.round(performance.now() - t0);
  console.log(`\n${de.nome} → ${para.nome} (${ms} ms)`);
  for (const o of r) console.log(' ', o.selos.join('+'), hm(o.inicio), '→', hm(o.fim), `R$ ${o.custo.total}`, `${o.metros} m`, o.passos.map((x) => (x.tipo === 'pe' ? `${x.metros}m` : `[${x.linha} ${hm(x.inicio)} ${x.de.nome} → ${x.ate.nome} ${hm(x.fim)}]`)).join(' '));
}
