// Qual horário acerta mais: tabela (saída + segundos) ou consulta por parada?
// Antes de o ônibus sair, anota os dois; depois acompanha a posição e registra quando ele passou.
import { readFileSync, writeFileSync } from 'node:fs';
import { buscar } from '../src/dados/fonte.ts';
import type { Pacote } from '../src/dados/tipos.ts';
const MINUTOS = Number(process.argv[2] ?? 45);
const p: Pacote = JSON.parse(readFileSync('dados/pacote.json', 'utf8'));
const seg = (s: string) => { const [h, m, x] = s.split(':').map(Number); return h! * 3600 + m! * 60 + (x ?? 0); };
const agora = () => (((Date.now() / 1000 - 10800) % 86400) + 86400) % 86400;
const cod = new Map(p.linhas.map((l) => [l.id, l.codigo]));
interface Alvo { linha: string; viagemId: string; saida: number; parada: string; indice: number; tabela: number; consulta: number; real?: number; folga?: number }
const alvos: Alvo[] = [];
// Guia Lopes, Pedro Tomasi, Catedral, 18 do Forte, Praça Getúlio Vargas
const chaves = new Set<string>(), viagens: string[] = [];
async function procurar() {
for (const id of ['h179', 'gukk', 'gukq', 'gvg8', '1gf8q', 'gvg9', '1k42t', 'gvup']) {
  const r: any = await buscar(`departures?origin=web&stop_hash=${id}`), t = agora();
  for (const x of r.trips) for (const d of x.departures) {
    const s = /P(\d\d)(\d\d)\d\d$/.exec(d.tripFeedId), v = p.viagens[x.tripId];
    if (!s || !v || d.nextDay || d.vehicleId) continue;
    const saida = +s[1]! * 3600 + +s[2]! * 60, i = v.paradas.findIndex((q) => q[0] === id);
    if (i < 0 || saida < t - 60 || saida > t + 15 * 60) continue;
    const ch = `${v.id} ${saida} ${id}`;
    if (chaves.has(ch)) continue;
    chaves.add(ch);
    if (!viagens.includes(v.id)) viagens.push(v.id);
    alvos.push({ linha: cod.get(v.linhaId)!, viagemId: v.id, saida, parada: p.paradas[id]!.nome, indice: i, tabela: saida + v.paradas[i]![1], consulta: seg(d.time) });
  }
}
}
await procurar();
console.log(`${alvos.length} passagens em ${viagens.length} viagens; acompanhando por ${MINUTOS} min`);
let busca = Date.now();
const antes = new Map<string, { seq: number; t: number }>(), fim = Date.now() + MINUTOS * 6e4;
while (Date.now() < fim) {
  const volta = Date.now();
  if (volta - busca > 8 * 6e4 && fim - volta > 25 * 6e4) { busca = volta; await procurar(); }
  for (const id of viagens) {
    if (!alvos.some((a) => a.viagemId === id && !a.real && agora() < a.consulta + 1200)) continue;
    let vs: any; try { vs = await buscar(`vehicles?origin=web&trip_hash=${id}`); } catch { continue; }
    for (const v of vs) {
      const ch = `${id} ${v.startTime}`, t = seg(v.positionTime), a0 = antes.get(ch);
      if (a0 && t > a0.t) for (const a of alvos) // seq = próxima parada, contando de 1
        if (a.viagemId === id && !a.real && a.saida === seg(v.startTime) && a0.seq <= a.indice + 1 && v.seq > a.indice + 1) { a.real = (a0.t + t) / 2; a.folga = (t - a0.t) / 2; }
      if (!a0 || t > a0.t) antes.set(ch, { seq: v.seq, t });
    }
  }
  writeFileSync('dados/medicao.json', JSON.stringify(alvos, null, 1));
  await new Promise((r) => setTimeout(r, Math.max(0, 40_000 - (Date.now() - volta))));
}
const ok = alvos.filter((a) => a.real), media = (x: number[]) => Math.round(x.reduce((a, b) => a + b, 0) / x.length);
console.log(`medidas ${ok.length}/${alvos.length}`);
if (ok.length) for (const k of ['tabela', 'consulta'] as const) {
  const e = ok.map((a) => a.real! - a[k]);
  console.log(`${k}: erro médio ${media(e.map(Math.abs))} s · tendência ${media(e)} s · ônibus passou ANTES em ${e.filter((x) => x < -30).length}`);
}
