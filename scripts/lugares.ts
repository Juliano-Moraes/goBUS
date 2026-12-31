// Bairros, pontos conhecidos e ruas de Caxias, do OpenStreetMap (licença ODbL: dar o crédito). Rodar de vez em quando: npm run lugares
import { readFileSync, writeFileSync } from 'node:fs';
import { atendido } from '../src/regras/cidade.ts';
import { distancia, type Lugar } from '../src/regras/perto.ts';
const consulta = `[out:json][timeout:90];
area["name"="Caxias do Sul"]["admin_level"="8"]["boundary"="administrative"]->.c;
(
 nwr(area.c)["name"]["place"~"^(suburb|neighbourhood|quarter|village|hamlet|locality|square)$"];
 nwr(area.c)["name"]["boundary"="administrative"]["admin_level"~"^(9|10|11)$"];
 nwr(area.c)["name"]["amenity"]["amenity"!~"^(parking|bench|waste_basket|atm|vending_machine|parking_space)$"];
 nwr(area.c)["name"]["leisure"]; nwr(area.c)["name"]["tourism"]; nwr(area.c)["name"]["shop"]; nwr(area.c)["name"]["office"];
 nwr(area.c)["name"]["historic"]; nwr(area.c)["name"]["healthcare"]; nwr(area.c)["name"]["aeroway"]; nwr(area.c)["name"]["public_transport"="station"];
 nwr(area.c)["name"]["building"]; nwr(area.c)["name"]["landuse"~"^(residential|industrial|commercial|retail|cemetery)$"];
 way(area.c)["name"]["highway"];
);
out tags center;`;
let r: any;
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const x = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'node-script/1.0' }, body: 'data=' + encodeURIComponent(consulta), signal: AbortSignal.timeout(110_000) });
    if (!x.ok) throw new Error('HTTP ' + x.status);
    r = await x.json(); break;
  } catch (e) { console.error(url, (e as Error).message); }
}
if (!r?.elements || r.elements.length < 500) { console.error('Resposta incompleta: mantido o arquivo anterior.'); process.exit(1); }
type T = 'bairro' | 'ponto' | 'rua';
const ruas = new Map<string, { lat: number; lng: number }[]>(), res: [string, T, number, number, string?][] = [], vistos = new Set<string>();
for (const e of r.elements) {
  const t = e.tags, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon, nome = String(t.name).trim();
  if (lat === undefined || !nome) continue;
  if (t.highway && e.type === 'way') { (ruas.get(nome) ?? ruas.set(nome, []).get(nome)!).push({ lat, lng }); continue; }
  const tipo: T = t.place && t.place !== 'square' || t.boundary === 'administrative' ? 'bairro' : 'ponto';
  const k = `${nome.toLowerCase()}|${tipo}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
  if (vistos.has(k)) continue;
  vistos.add(k);
  const outros = [t.alt_name, t.short_name, t.official_name, t.old_name].filter(Boolean).join(' ; ');
  res.push(outros ? [nome, tipo, +lat.toFixed(6), +lng.toFixed(6), outros] : [nome, tipo, +lat.toFixed(6), +lng.toFixed(6)]);
}
/** Ruas de mesmo nome em lugares diferentes são ruas diferentes: junta só os trechos vizinhos. */
function separar(ps: Lugar[]): Lugar[][] {
  const falta = [...ps], g: Lugar[][] = [];
  while (falta.length) {
    const a = [falta.pop()!];
    for (let i = 0; i < a.length; i++) for (let k = falta.length - 1; k >= 0; k--) if (distancia(a[i]!, falta[k]!) < 900) a.push(falta.splice(k, 1)[0]!);
    g.push(a);
  }
  return g;
}
for (const [nome, todos] of ruas) for (const ps of separar(todos)) { // o trecho do meio, e não a média, para o ponto cair em cima da rua
  const m = { lat: ps.reduce((s, p) => s + p.lat, 0) / ps.length, lng: ps.reduce((s, p) => s + p.lng, 0) / ps.length };
  const p = ps.reduce((a, b) => (Math.hypot(b.lat - m.lat, b.lng - m.lng) < Math.hypot(a.lat - m.lat, a.lng - m.lng) ? b : a));
  res.push([nome, 'rua', +p.lat.toFixed(6), +p.lng.toFixed(6)]);
}
// só a cidade e os distritos com ônibus
const paradas: any[] = Object.values(JSON.parse(readFileSync('dados/pacote.json', 'utf8')).paradas), antes = res.length;
const bons = res.filter((x) => atendido({ lat: x[2], lng: x[3] }, paradas));
// apelidos: como as pessoas chamam o lugar (UCS, Iguatemi, Rodoviária)
writeFileSync('dados/lugares.json', JSON.stringify([...JSON.parse(readFileSync('dados/apelidos.json', 'utf8')), ...bons]));
const n = (t: T) => bons.filter((x) => x[1] === t).length;
console.log(`${antes - bons.length} sem ônibus por perto, fora da lista · bairros ${n('bairro')} · pontos ${n('ponto')} · ruas ${n('rua')}`);
