// Compara as passagens calculadas com a consulta por parada da fonte, em 15 paradas espalhadas.
import { readFileSync } from 'node:fs';
import { buscar } from '../src/dados/fonte.ts';
import type { Pacote } from '../src/dados/tipos.ts';
import { pacoteVale, passagens } from '../src/regras/passagens.ts';
const p: Pacote = JSON.parse(readFileSync('dados/pacote.json', 'utf8'));
if (!pacoteVale(p, new Date())) throw new Error('Pacote vencido: rode coletar e montar.');
const ids = Object.keys(p.paradas).sort(), passo = Math.floor(ids.length / 15);
const difs: number[] = [], faltam: string[] = [], sobram: string[] = [];
for (let k = 0; k < 15; k++) {
  const id = ids[k * passo]!, agora = new Date(), r: any = await buscar(`departures?origin=web&stop_hash=${id}`);
  const nossas = new Map(passagens(p, id, new Date(agora.getTime() - 15 * 6e4), 3.25).map((x) => [`${x.viagemId} ${x.saida}`, x]));
  const delas = new Set<string>(), t0 = agora.getTime() / 1000, vistas = new Map<string, number>();
  for (const t of r.trips) for (const d of t.departures) {
    if (d.nextDay) continue;
    const s = /P(\d\d)(\d\d)\d\d$/.exec(d.tripFeedId)!, ch = `${t.tripId} ${+s[1]! * 3600 + +s[2]! * 60}`;
    const [h, m, sg] = d.time.split(':').map(Number), meia = Math.floor((t0 - 10800) / 86400) * 86400 + 10800, hora = meia + h * 3600 + m * 60 + sg;
    if (hora > t0 + 3 * 3600) continue;
    delas.add(ch); vistas.set(t.tripId, (vistas.get(t.tripId) ?? 0) + 1);
    const n = nossas.get(ch);
    if (n) { if (!d.vehicleId) difs.push(Math.round(hora - n.hora.getTime() / 1000)); } else faltam.push(`${p.paradas[id]!.nome}: ${t.shortName} ${ch}`);
  }
  // a fonte corta em 6 por viagem; e não lista a chegada no ponto final
  for (const [ch, n] of nossas) { const h = n.hora.getTime() / 1000; if (!delas.has(ch) && !n.ultima && h > t0 + 600 && h < t0 + 9000 && (vistas.get(n.viagemId) ?? 0) < 6) sobram.push(`${p.paradas[id]!.nome}: ${n.linha} ${ch}`); }
}
difs.sort((a, b) => a - b);
const q = (f: number) => difs[Math.floor((difs.length - 1) * f)];
console.log(`iguais em linha e saída: ${difs.length} (sem ônibus na rua) · faltam no nosso: ${faltam.length} · sobram no nosso: ${sobram.length}`);
console.log(`fonte menos o nosso, em segundos: menor ${q(0)} · 10% ${q(0.1)} · metade ${q(0.5)} · 90% ${q(0.9)} · maior ${q(1)}`);
console.log('faltam', faltam.slice(0, 8)); console.log('sobram', sobram.slice(0, 8));
