// Divisa do município de Caxias do Sul, do OpenStreetMap (ODbL), simplificada. Quase nunca muda: node scripts/limite.ts
import { writeFileSync } from 'node:fs';
const q = '[out:json][timeout:50];area["ISO3166-2"="BR-RS"]->.rs;relation["boundary"="administrative"]["admin_level"="8"]["name"="Caxias do Sul"](area.rs);out geom;';
const x = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'node-script/1.0' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(60_000) });
if (!x.ok) throw new Error('HTTP ' + x.status);
type C = [number, number];
const r: any = await x.json(), w: C[][] = r.elements[0].members.filter((m: any) => m.type === 'way' && m.role === 'outer').map((m: any) => m.geometry.map((g: any) => [g.lon, g.lat]));
let a = w.shift()!;
while (String(a[0]) !== String(a.at(-1))) {
  const fim = String(a.at(-1)), i = w.findIndex((b) => String(b[0]) === fim || String(b.at(-1)) === fim);
  if (i < 0) throw new Error('divisa aberta');
  const b = w.splice(i, 1)[0]!; a = a.concat((String(b[0]) === fim ? b : [...b].reverse()).slice(1));
}
/** Douglas-Peucker: tira os pontos que mudam menos de ~40 m. */
const simples = (p: C[]): C[] => {
  if (p.length < 3) return p;
  const [s, e] = [p[0]!, p.at(-1)!], dx = e[0] - s[0], dy = e[1] - s[1], n = Math.hypot(dx, dy);
  let k = 0, m = 0;
  p.forEach((c, i) => { const d = n ? Math.abs(dx * (s[1] - c[1]) - dy * (s[0] - c[0])) / n : Math.hypot(c[0] - s[0], c[1] - s[1]); if (d > m) { m = d; k = i; } });
  return m < 0.0004 ? [s, e] : [...simples(p.slice(0, k + 1)), ...simples(p.slice(k)).slice(1)];
};
const s = simples(a).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
writeFileSync('src/regras/limite.json', JSON.stringify(s));
console.log(a.length, '→', s.length, 'pontos');
