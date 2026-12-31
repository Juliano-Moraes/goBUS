import type { Pacote, Parada, Partida } from '../dados/tipos.ts';
import { tabelaDaData } from './calendario.ts';
import { diaEmCaxias } from './passagens.ts';
import { distancia, type Lugar } from './perto.ts';
import { custo, mesmaEpi, nomeEpi, type Custo, type Forma } from './tarifas.ts';

/** Horas em segundos desde 1970. */
export interface APe { tipo: 'pe'; de: Lugar; ate: Lugar; ateNome: string; metros: number; inicio: number; fim: number }
export interface DeOnibus { tipo: 'onibus'; linha: string; viagemId: string; saida: number; emb: number; des: number; de: Parada; ate: Parada; inicio: number; fim: number }
export type Passo = APe | DeOnibus;
export interface Rota { passos: Passo[]; inicio: number; fim: number; metros: number; onibus: number; custo: Custo }
export type Selo = 'melhor' | 'rapido' | 'barato' | 'menosAPe';
export interface Opcao extends Rota { selos: Selo[] }
export interface Ponto extends Lugar { nome: string }

const REAL = 1.3, S_POR_M = 60 / 75; // caminho = linha reta × 1,3, a 75 m por minuto
const andar = (reta: number) => Math.round(reta * REAL * S_POR_M);
const FOLGA_1 = 60, FOLGA_TROCA = 180, RONDAS = 3, H = 3600;

interface Indice { saidas: Map<string, number[]>; naParada: Map<string, [string, number][]>; grade: Map<string, Parada[]>; codigo: Map<string, string>; perto: Map<string, { q: Parada; m: number }[]> }
const PASSO_GRADE = 0.005;
let dono: Pacote | null = null;
const guardados = new Map<string, Indice>();
/** As distritais (LI) custam mais: só entram para quem sai do interior ou vai para lá, ou quando não há outro jeito. */
function indice(p: Pacote, t: number, distritais: boolean): Indice {
  const dia = diaEmCaxias(new Date(t * 1000)), chave = dia + distritais;
  if (dono !== p) { guardados.clear(); dono = p; }
  const ja = guardados.get(chave);
  if (ja) return ja;
  const codigo = new Map(p.linhas.map((l) => [l.id, l.codigo]));
  const saidas = new Map<string, number[]>(), naParada: Indice['naParada'] = new Map(), grade: Indice['grade'] = new Map(), porLinha = new Map<string, Partida[]>();
  for (const x of p.partidas) { const l = p.viagens[x.viagemId]!.linhaId; if (distritais || !/^LI/.test(codigo.get(l)!)) (porLinha.get(l) ?? porLinha.set(l, []).get(l)!).push(x); }
  const base = Date.parse(dia + 'T00:00:00-03:00') / 1000;
  for (const d of [-1, 0, 1]) for (const ps of porLinha.values()) { // ontem: viagens que passam da meia-noite
    const v = tabelaDaData(ps, diaEmCaxias(new Date((base + d * 86_400 + 43_200) * 1000)));
    if (v) for (const x of ps) if (x.tabela === v.tabela && String(x.dias) === String(v.dias)) (saidas.get(x.viagemId) ?? saidas.set(x.viagemId, []).get(x.viagemId)!).push(base + d * 86_400 + x.saida);
  }
  for (const [id, s] of saidas) { s.sort((a, b) => a - b); p.viagens[id]!.paradas.forEach(([q], i) => (naParada.get(q) ?? naParada.set(q, []).get(q)!).push([id, i])); }
  for (const id of naParada.keys()) { const q = p.paradas[id]!; const k = Math.floor(q.lat / PASSO_GRADE) + ',' + Math.floor(q.lng / PASSO_GRADE); (grade.get(k) ?? grade.set(k, []).get(k)!).push(q); }
  const ix: Indice = { saidas, naParada, grade, codigo, perto: new Map() };
  guardados.set(chave, ix);
  return ix;
}
function vizinhas(ix: Indice, c: Lugar, raio: number): { q: Parada; m: number }[] {
  const n = Math.ceil(raio / 480), a = Math.floor(c.lat / PASSO_GRADE), b = Math.floor(c.lng / PASSO_GRADE), r: { q: Parada; m: number }[] = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const q of ix.grade.get(a + i + ',' + (b + j)) ?? []) { const m = distancia(c, q); if (m <= raio) r.push({ q, m }); }
  return r;
}
/** Paradas para onde dá para andar na troca. */
function trocas(p: Pacote, ix: Indice, id: string, raio: number) {
  let r = ix.perto.get(id);
  if (!r) ix.perto.set(id, (r = vizinhas(ix, p.paradas[id]!, 400)));
  return raio >= 400 ? r : r.filter((x) => x.m <= raio);
}
/** Primeira saída a partir de `t`. */
function proxima(s: number[], t: number): number | undefined { let a = 0, b = s.length; while (a < b) { const m = (a + b) >> 1; if (s[m]! < t) a = m + 1; else b = m; } return s[a]; }

interface Bus { t: number; v: string; s: number; emb: number; des: number }
interface Chega { t: number; pe?: { de: string; m: number } }

/** Busca por rodadas (RAPTOR): a rodada k acha a chegada mais cedo em cada parada com k ônibus. */
function buscar(p: Pacote, ix: Indice, de: Ponto, para: Ponto, t0: number, raio: number, troca: number, sem?: (linha: string) => boolean): Passo[][] {
  const acesso = new Map(vizinhas(ix, de, raio).map(({ q, m }) => [q.id, m])), saida = vizinhas(ix, para, raio);
  let chega = new Map<string, Chega>([...acesso].map(([id, m]) => [id, { t: t0 + andar(m) }]));
  const melhor = new Map<string, number>([...chega].map(([id, c]) => [id, c.t]));
  const bus: Map<string, Bus>[] = [new Map()], chegas = [chega], res: Passo[][] = [];
  for (let k = 1; k <= RONDAS; k++) {
    const fila = new Map<string, number>(), b = new Map<string, Bus>(), ant = chega;
    for (const id of ant.keys()) for (const [v, i] of ix.naParada.get(id) ?? []) if (i < (fila.get(v) ?? Infinity)) fila.set(v, i);
    for (const [v, i0] of fila) {
      if (sem?.(ix.codigo.get(p.viagens[v]!.linhaId)!)) continue;
      const ps = p.viagens[v]!.paradas, ss = ix.saidas.get(v)!;
      let s: number | undefined, emb = 0;
      for (let i = i0; i < ps.length; i++) {
        const [id, seg] = ps[i]!;
        if (s !== undefined && s + seg < (melhor.get(id) ?? Infinity)) { b.set(id, { t: s + seg, v, s, emb, des: i }); melhor.set(id, s + seg); }
        const a = ant.get(id);
        if (a && i < ps.length - 1) { const x = proxima(ss, a.t + (k > 1 ? FOLGA_TROCA : FOLGA_1) - seg); if (x !== undefined && x < (s ?? Infinity) && x + seg < t0 + 9 * H) { s = x; emb = i; } }
      }
    }
    chega = new Map([...b].map(([id, x]) => [id, { t: x.t }]));
    for (const [id, x] of b) for (const { q, m } of trocas(p, ix, id, troca)) {
      const t = x.t + andar(m);
      if (q.id !== id && t < (melhor.get(q.id) ?? Infinity)) { melhor.set(q.id, t); chega.set(q.id, { t, pe: { de: id, m } }); }
    }
    bus.push(b); chegas.push(chega);
    // 0 = chegar antes; os outros aceitam chegar um pouco depois para andar menos
    const fins = new Set([0, 2, 5].map((peso) => saida.reduce<{ id: string; n: number; m: number } | null>((r, { q, m }) => { const x = b.get(q.id); if (!x) return r; const n = x.t + andar(m) * (1 + peso); return !r || n < r.n ? { id: q.id, n, m } : r; }, null)).filter((x) => !!x).map((x) => x.id));
    for (const fim of fins) { const r = montar(p, ix, de, para, t0, bus, chegas, k, fim); if (r) res.push(r); }
  }
  return res;
}

function montar(p: Pacote, ix: Indice, de: Ponto, para: Ponto, t0: number, bus: Map<string, Bus>[], chegas: Map<string, Chega>[], k: number, fim: string): Passo[] | null {
  const pernas: { b: Bus; de: string; ate: string }[] = [];
  for (let id = fim, r = k; r > 0; r--) {
    const b = bus[r]!.get(id);
    if (!b) return null;
    const e = p.viagens[b.v]!.paradas[b.emb]![0];
    pernas.unshift({ b: { ...b }, de: e, ate: id });
    id = r > 1 ? chegas[r - 1]!.get(e)?.pe?.de ?? e : e;
  }
  // no mesmo ônibus, embarca, troca e desce onde se anda menos
  const lugar = (b: Bus, i: number) => p.paradas[p.viagens[b.v]!.paradas[i]![0]]!, hora = (b: Bus, i: number) => b.s + p.viagens[b.v]!.paradas[i]![1];
  const um = pernas[0]!.b, fimB = pernas.at(-1)!.b;
  for (let i = um.emb + 1, m = distancia(de, lugar(um, um.emb)); i < um.des; i++) { const d = distancia(de, lugar(um, i)); if (d < m - 1) { m = d; um.emb = i; } }
  for (let k = 0; k < pernas.length - 1; k++) {
    const a = pernas[k]!.b, b = pernas[k + 1]!.b;
    let m = distancia(lugar(a, a.des), lugar(b, b.emb)), x = a.des, y = b.emb;
    for (let i = a.emb + 1; i < p.viagens[a.v]!.paradas.length && m > 1; i++) for (let j = 0; j < b.des; j++) {
      const d = distancia(lugar(a, i), lugar(b, j));
      if (d < m - 1 && hora(a, i) + andar(d) + FOLGA_TROCA <= hora(b, j)) { m = d; x = i; y = j; }
    }
    a.des = x; b.emb = y;
  }
  const custoFim = (i: number) => hora(fimB, i) + 2 * andar(distancia(lugar(fimB, i), para));
  for (let i = fimB.emb + 1, c = custoFim(fimB.des); i < p.viagens[fimB.v]!.paradas.length; i++) if (custoFim(i) < c) { c = custoFim(i); fimB.des = i; }
  for (const x of pernas) { x.de = lugar(x.b, x.b.emb).id; x.ate = lugar(x.b, x.b.des).id; }
  // sai o mais tarde possível: esperar em casa é melhor do que na troca
  for (let i = pernas.length - 2; i >= 0; i--) {
    const a = pernas[i]!, n = pernas[i + 1]!, ps = p.viagens[a.b.v]!.paradas, nE = n.b.s + p.viagens[n.b.v]!.paradas[n.b.emb]![1];
    const ate = nE - FOLGA_TROCA - andar(distancia(p.paradas[a.ate]!, p.paradas[n.de]!)) - ps[a.b.des]![1];
    for (const s of ix.saidas.get(a.b.v)!) if (s >= a.b.s && s <= ate) a.b.s = s;
  }
  const passos: Passo[] = [];
  let aqui: Lugar = de, t = t0;
  const pe = (ate: Lugar, ateNome: string, antesDe?: number) => {
    const reta = distancia(aqui, ate);
    if (reta >= 15) { const d = andar(reta), inicio = antesDe !== undefined && !passos.length ? Math.max(t, antesDe - FOLGA_1 - d) : t; passos.push({ tipo: 'pe', de: { lat: aqui.lat, lng: aqui.lng }, ate: { lat: ate.lat, lng: ate.lng }, ateNome, metros: Math.max(10, Math.round((reta * REAL) / 10) * 10), inicio, fim: inicio + d }); t = inicio + d; }
    aqui = ate;
  };
  for (const { b, de: e, ate } of pernas) {
    const v = p.viagens[b.v]!, E = p.paradas[e]!, A = p.paradas[ate]!, inicio = b.s + v.paradas[b.emb]![1];
    pe(E, E.nome, inicio);
    const base = Date.parse(diaEmCaxias(new Date(b.s * 1000)) + 'T00:00:00-03:00') / 1000;
    t = b.s + v.paradas[b.des]![1]; aqui = A;
    passos.push({ tipo: 'onibus', linha: ix.codigo.get(v.linhaId)!, viagemId: b.v, saida: b.s - base, emb: b.emb, des: b.des, de: E, ate: A, inicio, fim: t });
  }
  pe(para, para.nome);
  return passos;
}

/** Quanto custa este caminho em cada forma de pagamento. */
export function precoDe(passos: Passo[], forma: Forma): Custo {
  const o = passos.filter((x) => x.tipo === 'onibus');
  return custo(o.map((x, i) => ({ linha: x.linha, embarque: x.inicio, naEpi: i > 0 && mesmaEpi(o[i - 1]!.ate.nome, x.de.nome), epi: !!nomeEpi(x.de.nome) })), forma);
}
const resumo = (passos: Passo[], forma: Forma): Rota => {
  return { passos, inicio: passos[0]!.inicio, fim: passos.at(-1)!.fim, metros: passos.reduce((s, x) => s + (x.tipo === 'pe' ? x.metros : 0), 0), onibus: passos.filter((x) => x.tipo === 'onibus').length, custo: precoDe(passos, forma) };
};

/**
 * A primeira é a que uma pessoa daqui escolheria: pesa hora de chegada, caminhada, preço e trocas.
 * Depois vêm as que ganham dela de verdade: 5 min antes, mais barata ou 300 m a menos a pé.
 * Por fim, até completar 4, outras linhas que também servem e chegam no máximo 30 min depois.
 */
function escolher(rs: Rota[]): Opcao[] {
  const cedo = (r: Rota) => r.fim, linhas = (r: Rota) => r.passos.flatMap((x) => (x.tipo === 'onibus' ? [x.linha] : [])).join();
  const menor = (l: Rota[], f: (r: Rota) => number) => l.reduce<Rota | undefined>((a, x) => (!a || f(x) < f(a) ? x : a), undefined);
  const preco = (r: Rota) => r.custo.total, primeira = Math.min(...rs.map(cedo)), bons = rs.filter((r) => cedo(r) <= primeira + 90 * 60);
  // cada minuto a pé conta mais 1,5; R$ 1 vale 2,5 min; cada ônibus, 3 min
  const peso = (r: Rota) => cedo(r) + r.metros * S_POR_M * 1.5 + preco(r) * 150 + r.onibus * 180;
  const melhor = menor(bons, peso)!, res: Opcao[] = [{ ...melhor, selos: ['melhor'] }];
  const por: [Selo, (r: Rota) => boolean, (r: Rota) => number][] = [
    ['rapido', (r) => cedo(melhor) - cedo(r) >= 300, (r) => cedo(r) + peso(r) / 1e6],
    ['barato', (r) => preco(r) < preco(melhor), (r) => preco(r) * 1e6 + peso(r) - primeira],
    ['menosAPe', (r) => melhor.metros - r.metros >= 300, (r) => peso(r) + r.metros * S_POR_M],
  ];
  for (const [selo, ganha, f] of por) {
    const x = menor(bons.filter(ganha), f);
    if (!x) { // ninguém ganha dela neste ponto: o selo é dela, se for verdade
      if (selo === 'barato' || (selo === 'rapido' ? cedo(melhor) === primeira : bons.every((o) => o.metros >= melhor.metros))) res[0]!.selos.push(selo);
      continue;
    }
    const ja = res.find((o) => o.passos === x.passos); if (ja) ja.selos.push(selo); else res.push({ ...x, selos: [selo] });
  }
  for (const x of [...bons].sort((a, b) => peso(a) - peso(b))) {
    if (res.length >= 4) break;
    // não vale pagar mais, andar bem mais ou trocar mais de ônibus para chegar na mesma hora ou depois
    const pior = res.some((o) => cedo(x) >= cedo(o) && ((preco(x) > preco(o) && x.metros > o.metros - 300) || (preco(x) >= preco(o) && (x.metros >= o.metros + 300 || (x.onibus > o.onibus && x.metros >= o.metros)))));
    if (x.onibus && !pior && cedo(x) <= cedo(melhor) + 1800 && !res.some((o) => linhas(o) === linhas(x))) res.push({ ...x, selos: [] });
  }
  return res;
}

function candidatas(p: Pacote, de: Ponto, para: Ponto, t: number, forma: Forma): Rota[] {
  let ix = indice(p, t, false);
  if ([de, para].some((l) => !vizinhas(ix, l, 600).length)) ix = indice(p, t, true); // longe das linhas urbanas
  const mesmaLinha = (x: Passo[]) => { const o = x.filter((q) => q.tipo === 'onibus'); return o.some((q, i) => i > 0 && q.linha === o[i - 1]!.linha); }; // descer e pegar a mesma linha não ajuda
  const reta = distancia(de, para), vistos = new Set<string>(), rs: Rota[] = [];
  let achou = [[500, 250], [1000, 400]].flatMap(([r, x]) => buscar(p, ix, de, para, t, r!, x!));
  // a busca guarda só a chegada mais cedo em cada parada: sem os seletivos (mais caros) e sem cada linha usada, aparecem os outros caminhos
  const seletivo = (l: string) => /^S\d/.test(l), usadas = (x: Passo[][]) => new Set(x.flatMap((y) => y.flatMap((q) => (q.tipo === 'onibus' && !seletivo(q.linha) ? [q.linha] : []))));
  if (achou.length) {
    const outros = [[500, 250], [1000, 400]].flatMap(([r, x]) => buscar(p, ix, de, para, t, r!, x!, seletivo));
    achou.push(...outros, ...[...usadas(outros)].slice(0, 6).flatMap((l) => buscar(p, ix, de, para, t, 1000, 400, (y) => y === l || seletivo(y))));
  }
  if (!achou.length) achou = buscar(p, (ix = indice(p, t, true)), de, para, t, 1000, 400);
  if (!achou.length) achou = buscar(p, ix, de, para, t, 2500, 400); // longe de tudo: anda mais
  for (const x of achou) if (!mesmaLinha(x)) { const k = x.map((q) => (q.tipo === 'pe' ? q.metros : `${q.viagemId} ${q.saida} ${q.emb} ${q.des}`)).join('|'); if (!vistos.has(k)) { vistos.add(k); rs.push(resumo(x, forma)); } }
  if (reta * REAL <= 2000) rs.push(resumo([{ tipo: 'pe', de, ate: para, ateNome: para.nome, metros: Math.max(10, Math.round((reta * REAL) / 10) * 10), inicio: t, fim: t + andar(reta) }], forma));
  return rs;
}

/** Caminhos possíveis para quem sai em `t` (segundos desde 1970). A pessoa só sabe a hora em que sai (Juliano, 31/12/2026). */
export function planejar(p: Pacote, de: Ponto, para: Ponto, t: number, forma: Forma): Opcao[] {
  const rs = candidatas(p, de, para, t, forma);
  return rs.length ? escolher(rs) : [];
}
