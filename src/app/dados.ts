import { useEffect, useRef, useState } from 'react';
import { doServidor } from './celular.ts';
import type { Pacote, Viagem } from '../dados/tipos.ts';
import { juntar, type PassagemViva, type Vivo } from '../regras/aovivo.ts';
import { caixaDaCidade, mapaPreso } from '../regras/cidade.ts';
import type { Passagem } from '../regras/passagens.ts';
import { passagens } from '../regras/passagens.ts';
import { distancia, type Lugar } from '../regras/perto.ts';

export function usePacote() {
  const [p, setP] = useState<Pacote | null>(null), [erro, setErro] = useState(false), [vez, setVez] = useState(0);
  useEffect(() => {
    setErro(false);
    fetch(doServidor('/dados/pacote.json')).then((r) => { if (!r.ok) throw r; return r.json(); }).then((x: Pacote) => { mapaPreso.caixa = caixaDaCidade(Object.values(x.paradas)); setP(x); }).catch(() => setErro(true));
  }, [vez]);
  return { p, erro, tentar: () => setVez((v) => v + 1) };
}

/** Relógio da tela: anda a cada 10 s e acerta na hora em que a pessoa volta ao app. */
export function useAgora() {
  const [agora, set] = useState(() => new Date());
  useEffect(() => {
    const f = () => { if (!document.hidden) set(new Date()); }, t = setInterval(f, 10_000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, []);
  return agora;
}

export type Gps = 'procurando' | 'ok' | 'negado' | 'falhou';
/** Posição da pessoa. Só muda quando ela anda mais de `minimo` metros, para a lista não ficar pulando. */
export function useGps(minimo = 30) {
  const [estado, setEstado] = useState<Gps>('procurando'), [lugar, setLugar] = useState<(Lugar & { precisao: number }) | null>(null), [vez, setVez] = useState(0);
  const limite = useRef(minimo);
  limite.current = minimo;
  const ultimo = useRef<(Lugar & { precisao: number }) | null>(null);
  useEffect(() => {
    if (!navigator.geolocation) { setEstado('falhou'); return; }
    if (!ultimo.current) setEstado('procurando');
    const id = navigator.geolocation.watchPosition(({ coords: c }) => {
      const n = { lat: c.latitude, lng: c.longitude, precisao: c.accuracy }, u = ultimo.current;
      setEstado('ok');
      if (!u || distancia(u, n) > limite.current || n.precisao < u.precisao / 2) { ultimo.current = n; setLugar(n); }
    }, (e) => { if (!ultimo.current) setEstado(e.code === 1 ? 'negado' : 'falhou'); }, { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [vez]);
  return { estado, lugar, tentar: () => setVez((v) => v + 1) };
}

/** Ao vivo das paradas na tela, a cada 30 s. `falhou`: a lista está só com a tabela. */
export function useVivo(ids: string[]) {
  const [dados, setDados] = useState<Record<string, Vivo[] | null>>({}), [falhou, setFalhou] = useState(false), chave = ids.join(',');
  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    const f = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(doServidor('/api/passagens?paradas=' + chave), { signal: AbortSignal.timeout(12_000) });
        if (!r.ok) throw r;
        const d: Record<string, Vivo[] | null> = await r.json();
        if (vivo) { setDados(d); setFalhou(Object.values(d).some((x) => !x)); }
      } catch { if (vivo) { setDados({}); setFalhou(true); } } // horário ao vivo velho engana mais do que a tabela
    };
    f();
    const t = setInterval(f, 30_000);
    document.addEventListener('visibilitychange', f);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [chave]);
  return { dados, falhou };
}

const ATRASO_MS = 40 * 60_000;
/** Tabela de uma parada nas próximas 20 h (guardada por 5 min), sem o ponto final, onde não se embarca. */
const guardadas = new Map<string, Passagem[]>();
let doPacote: Pacote | null = null;
function tabela(p: Pacote, id: string, agora: Date) {
  const k = id + Math.floor(agora.getTime() / 300_000);
  if (doPacote !== p || guardadas.size > 400) { guardadas.clear(); doPacote = p; }
  let r = guardadas.get(k);
  if (!r) guardadas.set(k, (r = passagens(p, id, new Date(agora.getTime() - ATRASO_MS), 20.7).filter((x) => !x.ultima)));
  return r;
}
export const proximos = (p: Pacote, id: string, vivo: Vivo[] | null, agora: Date): PassagemViva[] => juntar(tabela(p, id, agora), vivo, agora);

export function useFavoritas() {
  const [fav, set] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('favoritas') ?? '[]'); } catch { return []; } });
  const trocar = (l: string) => set((f) => { const n = f.includes(l) ? f.filter((x) => x !== l) : [...f, l]; try { localStorage.setItem('favoritas', JSON.stringify(n)); } catch { /* sem espaço: vale só agora */ } return n; });
  return { fav, trocar };
}

/** Endereço da tela no #, para o botão voltar do celular funcionar. */
export function useRota(): string[] {
  const ler = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const [r, set] = useState(ler);
  useEffect(() => { const f = () => { set(ler()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
/** A parada ou o ônibus que a pessoa abriu no Perto de mim: trocar de tela não perde (Juliano, 31/12). Vale 6 h. */
export const acompanhado = {
  ler(): string | null { try { const x = JSON.parse(sessionStorage.getItem('acompanhado') ?? 'null'); return x && Date.now() - x.em < 6 * 36e5 ? x.hash : null; } catch { return null; } },
  guardar(hash: string | null) { try { if (hash) sessionStorage.setItem('acompanhado', JSON.stringify({ hash, em: Date.now() })); else sessionStorage.removeItem('acompanhado'); } catch { /* sem espaço: segue sem guardar */ } },
};
/** O "Voltar" leva ao Perto de mim (Juliano, 30/12): ao que a pessoa acompanha lá ou, se já está nele, à lista. Passo a passo é o voltar do celular ou do navegador. */
export const inicio = () => { const a = acompanhado.ler(); location.hash = a && a !== location.hash ? a : '#/parada'; };
/** A tabela de linha que a pessoa estava vendo: a aba Horários volta nela, no mesmo sentido e dia (Juliano, 31/12). `dePerto`: chegou por um ônibus do Perto de mim, então o Voltar leva para lá. */
export const tabelaAberta = { hash: '', dePerto: false, escolhas: new Map<string, { lado?: string; tipo?: string }>() };
export const voltarDaTabela = () => { if (tabelaAberta.dePerto) inicio(); else { tabelaAberta.hash = ''; location.hash = '#/linha'; } };
/** Troca a tela sem deixar rastro no "voltar" do celular. */
export const trocarPara = (...partes: string[]) => location.replace('#/' + partes.map(encodeURIComponent).join('/'));
export const ir = (...partes: string[]) => { location.hash = '/' + partes.map(encodeURIComponent).join('/'); };

export const hhmm = (d: Date) => new Date(d.getTime() - 108e5).toISOString().slice(11, 16);
/** O que a pessoa lê no lugar do nome oficial do sentido. */
export function rumo(v: Viagem, sentido: string, nomeLinha: string) {
  if (sentido === 'direto') return { titulo: `${v.origem} → ${v.fim}`, vai: v.destino };
  if (sentido === 'bairro') return { titulo: 'Saída bairro', vai: /^EPI/i.test(v.fim) ? `vai para a ${v.fim}` : 'vai para o Centro' };
  return { titulo: 'Saída centro', vai: v.avisoEpi ?? `vai para ${/bairro|centro/i.test(v.saidaDe) ? nomeLinha : v.destino}` };
}

/** Tela de computador: o mapa fica sempre aberto ao lado. */
export const useLargo = () => useTela('(min-width:900px)');
export function useTela(q: string) {
  const [l, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return l;
}
