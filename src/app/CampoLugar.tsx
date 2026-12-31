import { useEffect, useMemo, useRef, useState } from 'react';
import { doServidor } from './celular.ts';
import type { Pacote } from '../dados/tipos.ts';
import { bairroPerto, buscarLugares, prepararLugares, type Bruto, type LugarNome, type TipoLugar } from '../regras/lugares.ts';
import { Microfone } from './voz.tsx';

const TIPO: Record<TipoLugar, string> = { bairro: 'bairro', ponto: 'lugar', rua: 'rua', parada: 'parada' };
export type Base = ReturnType<typeof prepararLugares>;

let guardados: Promise<Bruto[]> | null = null;
/** Bairros, lugares e ruas. Enquanto não chegam, dá para buscar pelas paradas. */
export function useLugares(p: Pacote, usar: boolean): Base {
  const [b, setB] = useState<Bruto[]>([]);
  useEffect(() => { if (usar) (guardados ??= fetch(doServidor('/dados/lugares.json')).then((r) => { if (!r.ok) throw r; return r.json(); }).catch(() => { guardados = null; return []; })).then(setB); }, [usar]);
  return useMemo(() => (usar ? prepararLugares(b, Object.values(p.paradas)) : []), [b, p, usar]);
}

interface Props { rotulo: string; dica: string; valor: string; base: Base; escolher: (l: LugarNome) => void; aqui?: () => void; focar?: boolean; /** botão ao lado: vai para a primeira sugestão */ botao?: string; aoFocar?: () => void }
/** Campo que completa enquanto a pessoa digita ou fala. */
export function CampoLugar({ rotulo, dica, valor, base, escolher, aqui, focar, botao, aoFocar }: Props) {
  const campo = useRef<HTMLInputElement>(null), [t, setT] = useState(valor), [aberto, setAberto] = useState(!!focar);
  useEffect(() => setT(valor), [valor]);
  // tocou fora: fecha as sugestões, que cobrem o mapa, e volta o nome do lugar em uso
  const todo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto || focar) return;
    const f = (e: Event) => { if (!todo.current?.contains(e.target as Node)) { setAberto(false); setT(valor); } };
    document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f);
  }, [aberto, focar, valor]);
  const busca = aberto && t !== valor ? t.trim() : '', achados = useMemo(() => (busca.length > 1 ? buscarLugares(busca, base) : []), [busca, base]);
  const pegar = (l: LugarNome) => { setT(l.nome); setAberto(false); escolher(l); };
  return <div className="campo-lugar" ref={todo}>
    <div className={'campo-linha' + (botao ? ' com-botao' : '')}><label className="campo">{rotulo}<input ref={campo} value={t} placeholder={dica} autoComplete="off" enterKeyHint="search" autoFocus={focar}
      onFocus={(e) => { aoFocar?.(); setAberto(true); e.target.select(); }} onChange={(e) => { setT(e.target.value); setAberto(true); }} onKeyDown={(e) => { if (e.key === 'Enter' && achados[0]) { pegar(achados[0]); e.currentTarget.blur(); } }} /></label>
      <Microfone rotulo={`Falar: ${rotulo}`} parcial={(x) => { setT(x); setAberto(true); }} ouvi={(x) => { aoFocar?.(); setT(x); setAberto(true); }} />
      {botao && <button className="cheio" onClick={() => { if (achados[0]) pegar(achados[0]); else campo.current?.focus(); }}>{botao}</button>}</div>
    {aberto && <div className="achados">
      {aqui && <button className="achado" onClick={() => { setAberto(false); setT(valor); aqui(); }}><b>Usar a minha localização</b></button>}
      {achados.map((l, i) => <button className="achado" key={i} onClick={() => pegar(l)}><b>{l.nome}</b><small>{l.aproximado ? 'número aproximado, acerte no mapa' : [TIPO[l.tipo], l.tipo !== 'bairro' && bairroPerto(l, base)].filter(Boolean).join(' · ')}</small></button>)}
      {busca.length > 1 && !achados.length && <p className="nota">Não achei em Caxias do Sul. Tente só uma parte do nome.</p>}
    </div>}
  </div>;
}
