import { useEffect, useRef } from 'react';
import { desdeASaida, partidaDoOnibus, type Partida } from '../regras/onibus.ts';
import type { DeOnibus, Rota } from '../regras/rota.ts';
import { notificarJa } from './celular.ts';
import { hhmm } from './dados.ts';
import { useOnibus } from './Onibus.tsx';
import { falarDepois } from './voz.tsx';

const hm = (s: number) => hhmm(new Date(s * 1000)), DIA = 86_400;
export const chaveDe = (x: DeOnibus) => `${x.viagemId}/${x.saida}/${Math.round(x.inicio / 3600)}`;
/** O próximo ônibus que a pessoa ainda vai pegar, a partir do passo `i`. */
export const proximoOnibus = (r: Rota, i: number, dentro: boolean) => r.passos.find((x, k): x is DeOnibus => x.tipo === 'onibus' && (k > i || (k === i && !dentro)));

/** Vigia o ônibus de um passo e avisa uma vez, com voz e vibração, quando ele começa a viagem. */
export function usePartida(x: DeOnibus | undefined, agora: Date, avisados: string[], avisou: (chave: string, texto: string) => void, voz: boolean) {
  const seg = agora.getTime() / 1000, perto = x && x.inicio - seg < 7200 && seg - x.inicio < 3600 ? x : undefined, saida = perto && ((perto.saida % DIA) + DIA) % DIA;
  const { v } = useOnibus(perto?.viagemId, saida, true), desde = saida === undefined ? 0 : desdeASaida(saida, agora);
  const estado: Partida | null = perto ? partidaDoOnibus(v?.proxima ?? null, perto.emb, desde) : null, chega = perto && v ? perto.inicio + v.atraso : perto?.inicio ?? 0, sai = hm((perto?.saida ?? 0) + 10_800);
  const texto = !perto || !estado ? '' : estado === 'saiu' ? desde < 240 ? `O ônibus ${perto.linha} acabou de sair do ponto inicial.` : `O ônibus ${perto.linha} já começou a viagem e está a caminho.`
    : estado === 'passou' ? `O ônibus ${perto.linha} já passou na sua parada.` : estado === 'atrasado' ? `O ônibus ${perto.linha} devia ter saído às ${sai}. Ainda não vi o GPS dele.` : `O ônibus ${perto.linha} ainda não saiu. Saída prevista às ${sai}.`;
  const chave = perto ? chaveDe(perto) : '', feito = useRef('');
  useEffect(() => {
    if (estado !== 'saiu' || !perto || feito.current === chave || avisados.includes(chave)) return;
    feito.current = chave;
    const t = `${texto} Chega na sua parada às ${hm(chega)}.`;
    avisou(chave, t); navigator.vibrate?.([300, 150, 300]); if (voz) falarDepois(t); if (document.hidden) void notificarJa(`${perto.linha} a caminho`, t);
  }, [estado, chave]);
  return { estado, texto, chega, v };
}
