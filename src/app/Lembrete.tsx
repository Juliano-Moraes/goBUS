import { useEffect, useState } from 'react';
import { avisoDevido, caducou, vencido, type Aviso } from '../regras/lembrete.ts';
import type { Ponto, Rota } from '../regras/rota.ts';
import { COMECO } from '../regras/acompanhar.ts';
import { hhmm, ir, useAgora } from './dados.ts';
import { agendarNoCelular, aoIniciarPeloAviso, desmarcarNoCelular, noAplicativo } from './celular.ts';
import { proximoOnibus, usePartida } from './Partida.tsx';
import { falar } from './voz.tsx';

interface Programada { rota: Rota; para: Ponto; ultimo: Aviso | null; /** os avisos estão marcados no relógio do celular */ celular?: boolean; saiu?: string[] }
const CHAVE = 'programada', MUDOU = 'programada-mudou', ja = () => Date.now() / 1000;
const ler = (): Programada | null => { try { const x = JSON.parse(localStorage.getItem(CHAVE) ?? 'null'); return x && Array.isArray(x.rota?.passos) && !caducou(x.rota.inicio, ja()) ? x : null; } catch { return null; } };
const guardar = (x: Programada | null) => { try { if (x) localStorage.setItem(CHAVE, JSON.stringify(x)); else { localStorage.removeItem(CHAVE); void desmarcarNoCelular(); } } catch { /* sem espaço: segue sem guardar */ } dispatchEvent(new Event(MUDOU)); };
/** "Aviso às 14:15 e às 14:25": só os que ainda vão acontecer. */
export const quandoAvisa = (inicio: number) => { const falta = inicio - ja(), q = [15, 5].filter((m) => falta > m * 60).map((m) => hm(inicio - m * 60)); return `Aviso às ${(q.length ? q : [hm(inicio)]).join(' e às ')}`; };
const hm = (s: number) => hhmm(new Date(s * 1000));

/** Guarda a viagem e pede para avisar. Só uma por vez: a nova troca a anterior. */
export function programar(rota: Rota, para: Ponto) {
  guardar({ rota, para, ultimo: vencido(rota.inicio, ja()) });
  if (noAplicativo()) void agendarNoCelular(rota.inicio, para.nome).then((celular) => { const x = ler(); if (x?.rota.inicio === rota.inicio) guardar({ ...x, celular }); else void desmarcarNoCelular(); });
  else try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch { /* sem notificação: o aviso aparece no app */ }
  falar(`Viagem programada. Saída às ${hm(rota.inicio)}.`);
}
/** No aplicativo o celular avisa sozinho; no navegador, só com o app aberto. */
export const comoAvisa = (x: Programada | null) => (x?.celular ? 'O celular avisa mesmo bloqueado.' : noAplicativo() && x?.celular === false ? 'As notificações estão desligadas: libere nas configurações, ou deixe o app aberto.' : 'Deixe o app aberto para receber o aviso.');
export const comecar = (rota: Rota, para: Ponto) => {
  const x = ler(), saiu = x?.rota.inicio === rota.inicio ? x.saiu : undefined; // o que já foi avisado não se repete
  try { localStorage.setItem('viagem', JSON.stringify({ rota, a: COMECO, para, em: Date.now(), saiu })); } catch { /* sem espaço */ }
  guardar(null); ir('acompanhar'); falar('Vamos lá. Eu aviso cada passo.');
};
export function useProgramada() {
  const [x, set] = useState(ler);
  useEffect(() => { const f = () => set(ler()); addEventListener(MUDOU, f); addEventListener('storage', f); return () => { removeEventListener(MUDOU, f); removeEventListener('storage', f); }; }, []);
  return x;
}

/** O cartão da viagem programada, no Planejar. */
export function ViagemProgramada() {
  const x = useProgramada();
  if (!x) return null;
  return <section className="programada"><b>Viagem programada: saia às {hm(x.rota.inicio)}</b><span>Para {x.para.nome}</span>
    <small>{quandoAvisa(x.rota.inicio)}. {comoAvisa(x)}</small>
    <div><button className="cheio" onClick={() => comecar(x.rota, x.para)}>Iniciar agora</button><button className="vazado" onClick={() => guardar(null)}>Cancelar</button></div></section>;
}

/** Fica ligado em todas as telas: na hora certa, abre o aviso por cima, com som e vibração. */
export function Lembrete() {
  const x = useProgramada(), [aviso, setAviso] = useState<Aviso | null>(null), [, bater] = useState(0), agora = useAgora(), [saiu, setSaiu] = useState('');
  usePartida(x ? proximoOnibus(x.rota, 0, false) : undefined, agora, x?.saiu ?? [], (c, t) => { const y = ler(); if (y) guardar({ ...y, saiu: [...(y.saiu ?? []), c] }); setSaiu(t); }, true);
  useEffect(() => { if (!x) setSaiu(''); }, [x]);
  useEffect(() => {
    if (!x) { setAviso(null); return; }
    const f = () => {
      bater((n) => n + 1);
      if (caducou(x.rota.inicio, ja())) { guardar(null); return; }
      const a = avisoDevido(x.rota.inicio, ja(), x.ultimo);
      if (a === null) return;
      const texto = a ? `Sua viagem começa em ${Math.max(1, Math.ceil((x.rota.inicio - ja()) / 60))} minutos` : 'Hora de sair';
      setAviso(a); guardar({ ...x, ultimo: a });
      navigator.vibrate?.([500, 200, 500, 200, 500]); falar(`${texto}. Vá para ${x.para.nome}.`);
      if (!x.celular) try { if ('Notification' in window && Notification.permission === 'granted') { const n = new Notification(texto, { body: `Saia às ${hm(x.rota.inicio)} para ${x.para.nome}`, tag: 'viagem', requireInteraction: true }); n.onclick = () => { window.focus(); n.close(); }; } } catch { /* o Android só aceita pelo aplicativo instalado */ }
    };
    f();
    const t = setInterval(f, 5000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [x]);
  useEffect(() => aoIniciarPeloAviso(() => { const y = ler(); if (y) { setAviso(null); comecar(y.rota, y.para); } }), []);
  if (x && aviso === null && saiu) return <div className="saiu" role="status"><p>{saiu}<br />Saia às <b>{hm(x.rota.inicio)}</b>.</p><button className="cheio" onClick={() => comecar(x.rota, x.para)}>Iniciar viagem</button><button className="vazado" onClick={() => setSaiu('')}>Entendi</button></div>;
  if (!x || aviso === null) return null;
  const min = Math.ceil((x.rota.inicio - ja()) / 60), bus = x.rota.passos.find((y) => y.tipo === 'onibus');
  return <div className="lembrete" role="alertdialog" aria-label="Aviso da viagem"><div>
    <h1>{min > 0 ? `Sua viagem começa em ${min} min` : 'Hora de sair'}</h1>
    <p>Saia às <b>{hm(x.rota.inicio)}</b> para <b>{x.para.nome}</b>.{bus?.tipo === 'onibus' && <><br />Pegue a linha <b>{bus.linha}</b> às <b>{hm(bus.inicio)}</b> em <b>{bus.de.nome}</b>.</>}{saiu && <><br />{saiu}</>}</p>
    <button className="cheio" onClick={() => { setAviso(null); comecar(x.rota, x.para); }}>Iniciar viagem</button>
    {aviso > 0 && <button className="vazado" onClick={() => setAviso(null)}>{aviso === 15 ? 'Lembrar 5 minutos antes' : 'Lembrar na hora de sair'}</button>}
    <button className="texto" onClick={() => { setAviso(null); guardar(null); }}>Cancelar a viagem</button></div></div>;
}
