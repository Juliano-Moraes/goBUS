import { useMemo, useState } from 'react';
import type { Linha, Pacote } from '../dados/tipos.ts';
import { buscarLinhas, linhasEmOrdem, linhasNasParadas } from '../regras/linhas.ts';
import { buscarLugares } from '../regras/lugares.ts';
import { distancia } from '../regras/perto.ts';
import { useLugares } from './CampoLugar.tsx';
import { ir, useLargo } from './dados.ts';
import { Microfone } from './voz.tsx';

interface Favs { fav: string[]; trocar: (l: string) => void }
export const Estrela = ({ l, ctx }: { l: string; ctx: Favs }) => { const on = ctx.fav.includes(l); return <button className={'estrela' + (on ? ' on' : '')} aria-pressed={on} aria-label={`Favoritar ${l}`} onClick={() => ctx.trocar(l)}>{on ? '★' : '☆'}</button>; };

let ultima = ''; // voltar da tabela não apaga o que a pessoa procurou
/** Todas as linhas da cidade: digita, toca, vê os horários. Não depende de onde a pessoa está. */
export function Linhas({ p, ctx }: { p: Pacote; ctx: Favs }) {
  const [t, setT] = useState(ultima), largo = useLargo(), todas = useMemo(() => linhasEmOrdem(p), [p]), base = useLugares(p, t.trim().length > 2);
  const muda = (x: string) => { ultima = x; setT(x); }, busca = t.trim();
  const r = useMemo(() => {
    if (!busca) return null;
    const a = buscarLinhas(busca, todas, p);
    if (a.passam.length || busca.length < 3) return { ...a, onde: busca };
    // bairro ou lugar conhecido que não está no nome da linha
    const l = buscarLugares(busca, base, 1)[0];
    if (!l) return { ...a, onde: '' };
    const ids = new Set(Object.values(p.paradas).filter((q) => distancia(q, l) <= 400).map((q) => q.id));
    return { linhas: a.linhas, passam: linhasNasParadas(ids, todas, p).filter((x) => !a.linhas.includes(x)), onde: l.nome };
  }, [busca, todas, base, p]);
  const favs = todas.filter((l) => ctx.fav.includes(l.codigo)), abrir = (l: Linha) => ir('horarios', l.codigo);
  const grade = (ls: Linha[]) => <ul className="linhas-todas">{ls.map((l) => <li key={l.codigo}><a href={`#/horarios/${l.codigo}`}><span className="cod">{l.codigo}</span><b>{l.nome}</b></a><Estrela l={l.codigo} ctx={ctx} /></li>)}</ul>;
  const primeira = r?.linhas[0] ?? (r?.passam.length === 1 ? r.passam[0] : undefined);
  return <main className="corpo inteiro tela-linhas"><h1>Qual linha você quer ver?</h1>
    <div className="campo-linha"><label className="campo">Número, bairro ou rua<input type="search" value={t} placeholder="Ex.: 29 ou Iracema" autoComplete="off" enterKeyHint="search" autoFocus={largo} onChange={(e) => muda(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && primeira) abrir(primeira); }} /></label>
      <Microfone rotulo="Falar a linha" parcial={muda} ouvi={muda} /></div>
    <div aria-live="polite">{r ? <>
      {!!r.linhas.length && grade(r.linhas)}
      {!!r.passam.length && <><h2>Passam em {r.onde}</h2>{grade(r.passam)}</>}
      {!r.linhas.length && !r.passam.length && <p className="cartao vazio">Não achei essa linha. Tente só o número ou uma parte do nome.</p>}
    </> : <>{!!favs.length && <><h2>Favoritas</h2>{grade(favs)}</>}<h2>Todas as {todas.length} linhas</h2>{grade(todas)}</>}</div>
  </main>;
}
