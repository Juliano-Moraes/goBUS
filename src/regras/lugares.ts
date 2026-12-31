import type { Parada } from '../dados/tipos.ts';
import { semAcento } from './busca.ts';
import { CENTRO } from './cidade.ts';
import { distancia, type Lugar } from './perto.ts';

export type TipoLugar = 'bairro' | 'ponto' | 'rua' | 'parada';
export interface LugarNome extends Lugar { nome: string; tipo: TipoLugar; aproximado?: boolean }
export type Bruto = [string, TipoLugar, number, number, string?];
interface Item extends LugarNome { palavras: string[]; proprias: number }

const ABREV: Record<string, string> = { av: 'avenida', r: 'rua', trav: 'travessa', est: 'estrada', dr: 'doutor', prof: 'professor', sta: 'santa', sto: 'santo', hosp: 'hospital', pca: 'praca', cel: 'coronel', gen: 'general', pe: 'padre', jd: 'jardim', vl: 'vila', lot: 'loteamento', pq: 'parque' };
const LIGA = new Set(['de', 'do', 'da', 'dos', 'das', 'o', 'a', 'os', 'as', 'e', 'em', 'no', 'na', 'bairro']);
const quebrar = (s: string) => semAcento(s).split(/[^a-z0-9]+/).filter((w) => w && !LIGA.has(w)).map((w) => ABREV[w] ?? w);

export function prepararLugares(brutos: Bruto[], paradas: Parada[]): Item[] {
  const item = (nome: string, tipo: TipoLugar, lat: number, lng: number, outros = ''): Item => { const p = quebrar(nome); return { nome, tipo, lat, lng, palavras: [...p, ...quebrar(outros)], proprias: p.filter((w) => w !== 'caxias' && w !== 'sul').length }; };
  return [...brutos.map((b) => item(...b)), ...paradas.map((q) => item(q.nome, 'parada', q.lat, q.lng))];
}

/** Letras de diferença, parando em `max`. */
function letras(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const l = [i];
    for (let j = 1; j <= b.length; j++) l[j] = Math.min(ant[j]! + 1, l[j - 1]! + 1, ant[j - 1]! + +(a[i - 1] !== b[j - 1]));
    if (Math.min(...l) > max) return max + 1;
    ant = l;
  }
  return ant[b.length]!;
}
const PESO: Record<TipoLugar, number> = { bairro: 1.5, ponto: 1, rua: 0.7, parada: 0.3 };

/** Acha bairro, ponto, rua (com número) ou parada. Aceita erro de digitação ou da voz quando não há nada exato. */
export function buscarLugares(texto: string, itens: Item[], limite = 8): LugarNome[] {
  const partes = quebrar(texto);
  if (!partes.length) return [];
  const rodar = (ts: string[], tolera: boolean, faltam: number) => {
    const r: { x: Item; nota: number }[] = [];
    for (const x of itens) {
      // nomes iguais: primeiro o mais perto do Centro
      let nota = PESO[x.tipo] - distancia(x, CENTRO) / 50_000 - 0.2 * Math.max(0, x.proprias - ts.length), falhas = 0;
      for (const t of ts) {
        let m = 0;
        for (const w of x.palavras) {
          if (w === t) { m = 3; break; }
          if (w.startsWith(t)) m = Math.max(m, 2);
          else if (tolera && t.length > 3 && m < 1) { const max = t.length > 7 ? 2 : 1; if (letras(t, w, max) <= max) m = 1; }
        }
        if (!m && ++falhas > faltam) break;
        nota += m;
      }
      if (falhas <= faltam) r.push({ x, nota: nota - falhas * 2 });
    }
    return r.sort((a, b) => b.nota - a.nota);
  };
  let achados = rodar(partes, false, 0);
  const numero = /^\d+$/.test(partes.at(-1)!) && partes.length > 1 ? +partes.at(-1)! : null, res: LugarNome[] = [];
  if (numero !== null && !achados.length) { // "Rua Tal, 500": usa a parada de número mais próximo na mesma rua
    const rua = rodar(partes.slice(0, -1), false, 0), base = rua.length ? rua : rodar(partes.slice(0, -1), true, 0);
    const com = base.flatMap(({ x }) => { const m = x.tipo === 'parada' && /^(.*?),\s*(\d+)$/.exec(x.nome); return m ? [{ x, rua: m[1]!, dif: Math.abs(+m[2]! - numero) }] : []; }).sort((a, b) => a.dif - b.dif)[0];
    if (com && com.dif <= 400) res.push({ nome: `${com.rua}, ${numero}`, tipo: 'rua', lat: com.x.lat, lng: com.x.lng, aproximado: true });
    achados = base;
  }
  if (!achados.length) achados = rodar(partes, true, 0);
  if (!achados.length && partes.length > 2) achados = rodar(partes, true, 1);
  for (const { x } of achados) {
    if (res.length >= limite) break;
    if (!res.some((y) => semAcento(y.nome) === semAcento(x.nome) && distancia(x, y) < 400)) res.push({ nome: x.nome, tipo: x.tipo, lat: x.lat, lng: x.lng });
  }
  return res;
}

/** Nome do bairro mais próximo de um ponto do mapa (até 2,5 km). */
export function bairroPerto(l: Lugar, itens: Item[]): string | null {
  let melhor: string | null = null, menor = 2500;
  for (const x of itens) if (x.tipo === 'bairro') { const d = distancia(l, x); if (d < menor) { menor = d; melhor = x.nome; } }
  return melhor;
}
