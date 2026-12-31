import { useEffect, useState } from 'react';
import { doServidor } from './celular.ts';
import { avisosDe, type Aviso } from '../regras/avisos.ts';

/** Avisos do Caxias Urbano; sem internet ou com a fonte fora, não mostra nada. */
export function Avisos({ agora, linhaId }: { agora: Date; linhaId?: string }) {
  const [l, set] = useState<Aviso[]>([]);
  useEffect(() => { let vivo = true; fetch(doServidor('/api/avisos'), { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : [])).then((x) => { if (vivo) set(x); }).catch(() => {}); return () => { vivo = false; }; }, []);
  // na página da linha, só o que é dela; aviso geral (de quase todas) fica na lista de linhas
  const ver = avisosDe(l, agora, linhaId).filter((a) => !linhaId || a.linhas.length <= 20);
  if (!ver.length) return null;
  const itens = ver.map((a) => <details key={a.id}><summary><small>Aviso do Caxias Urbano</small>{a.titulo}</summary><p>{a.texto}</p></details>);
  return <div className="avisos">{linhaId ? itens : <details><summary>Avisos do Caxias Urbano ({ver.length})</summary>{itens}</details>}</div>;
}
