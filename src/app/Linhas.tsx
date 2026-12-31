import { useMemo, useState } from 'react';
import type { Linha, Pacote } from '../dados/tipos.ts';
import { buscarLinhas, linhaELugar, linhasEmOrdem, linhasNasParadas } from '../regras/linhas.ts';
import { buscarLugares, type LugarNome } from '../regras/lugares.ts';
import { distancia } from '../regras/perto.ts';
import { useLugares } from './CampoLugar.tsx';
import { linkPerto } from './Horarios.tsx';
import { Avisos } from './Avisos.tsx';
import { inicio, useLargo } from './dados.ts';
import { Microfone } from './voz.tsx';

interface Favs { fav: string[]; trocar: (l: string) => void }
export const Estrela = ({ l, ctx }: { l: string; ctx: Favs }) => { const on = ctx.fav.includes(l); return <button className={'estrela' + (on ? ' on' : '')} aria-pressed={on} aria-label={`Favoritar ${l}`} onClick={() => ctx.trocar(l)}>{on ? '★' : '☆'}</button>; };

let ultima = ''; // voltar da tabela não apaga o que a pessoa procurou
/** Todas as linhas da cidade: digita, toca, vê os horários. Não depende de onde a pessoa está. */
export function Linhas({ p, ctx, agora }: { p: Pacote; ctx: Favs; agora: Date }) {
  const [t, setT] = useState(ultima), largo = useLargo(), todas = useMemo(() => linhasEmOrdem(p), [p]), base = useLugares(p, t.trim().length > 2);
  const muda = (x: string) => { ultima = x; setT(x); }, busca = t.trim();
  const r = useMemo(() => {
    if (!busca) return null;
    const a = buscarLinhas(busca, todas, p);
    // se o texto é nome de rua com parada, vale a rua, e não um prédio com o mesmo nome
    const lugar = (x: string): LugarNome | undefined => { const ls = buscarLugares(x, base, 8); return (buscarLinhas(x, todas, p).passam.length ? ls.find((l) => l.tipo === 'rua') : undefined) ?? ls[0]; };
    // "29 sinimbu": a linha já abre na parada mais perto dessa rua
    const junto = linhaELugar(busca, todas), perto = junto && lugar(junto.lugar);
    if (junto && perto) return { linhas: junto.linhas, passam: [], onde: perto.nome, lugar: perto, junto: true };
    const l: LugarNome | undefined = busca.length < 3 ? undefined : lugar(busca);
    if (a.passam.length || !l) return { ...a, junto: false, onde: l?.nome ?? busca, lugar: l };
    // bairro ou lugar conhecido que não está no nome da linha
    const ids = new Set(Object.values(p.paradas).filter((q) => distancia(q, l) <= 400).map((q) => q.id));
    return { linhas: a.linhas, junto: false, passam: linhasNasParadas(ids, todas, p).filter((x) => !a.linhas.includes(x)), onde: l.nome, lugar: l };
  }, [busca, todas, base, p]);
  const favs = todas.filter((l) => ctx.fav.includes(l.codigo)), href = (l: Linha, lugar?: LugarNome) => (lugar ? linkPerto(l.codigo, lugar) : `#/horarios/${l.codigo}`);
  const grade = (ls: Linha[], lugar?: LugarNome) => <ul className="linhas-todas">{ls.map((l) => <li key={l.codigo}><a href={href(l, lugar)}><span className="cod">{l.codigo}</span><b>{l.nome}</b></a><Estrela l={l.codigo} ctx={ctx} /></li>)}</ul>;
  const primeira = r?.linhas[0] ? href(r.linhas[0], r.junto ? r.lugar : undefined) : r?.passam.length === 1 ? href(r.passam[0]!, r.lugar) : undefined;
  return <main className="corpo inteiro tela-linhas"><div className="topo-linha"><button className="voltar" onClick={inicio}>← Voltar</button><h1>Qual linha você quer ver?</h1></div>
    <div className="campo-linha"><label className="campo">Número, bairro ou rua. Pode juntar: 29 Sinimbu<input type="search" value={t} placeholder="Ex.: 29 ou Iracema" autoComplete="off" enterKeyHint="search" autoFocus={largo} onChange={(e) => muda(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && primeira) location.hash = primeira; }} /></label>
      <Microfone rotulo="Falar a linha" parcial={muda} ouvi={muda} /></div>
    <div aria-live="polite">{r ? <>
      {!!r.linhas.length && <>{r.junto && <h2>Na parada mais próxima de {r.onde}</h2>}{grade(r.linhas, r.junto ? r.lugar : undefined)}</>}
      {!!r.passam.length && <><h2>Passam em {r.onde}</h2>{grade(r.passam, r.lugar)}</>}
      {!r.linhas.length && !r.passam.length && <p className="cartao vazio">Não achei essa linha. Tente só o número ou uma parte do nome.</p>}
    </> : <><Avisos agora={agora} />{!!favs.length && <><h2>Favoritas</h2>{grade(favs)}</>}<h2>Todas as {todas.length} linhas</h2>{grade(todas)}</>}</div>
  </main>;
}
