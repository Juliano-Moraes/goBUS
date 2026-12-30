import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Pacote, Viagem } from '../dados/tipos.ts';
import { ateMim, desdeASaida, posicaoPrevista, rodando, type Veiculo } from '../regras/onibus.ts';
import { aPe, distancia, type Lugar } from '../regras/perto.ts';
import { decodificar, recorte } from '../regras/trajeto.ts';
import { NOME_DIA, type TipoDia } from '../regras/calendario.ts';
import type { Traco } from './Mapa.tsx';
import { hhmm, rumo, useVivo, inicio as irInicio } from './dados.ts';
const Mapa = lazy(() => import('./Mapa.tsx'));

/** Posição do ônibus de uma saída, a cada 12 s. `falhou`: a fonte não respondeu. */
export function useOnibus(viagemId: string | undefined, saida: number | undefined) {
  const [r, setR] = useState<{ v: Veiculo | null; pronto: boolean; falhou: boolean }>({ v: null, pronto: false, falhou: false });
  useEffect(() => {
    setR({ v: null, pronto: false, falhou: false });
    if (!viagemId || saida === undefined) return;
    let vivo = true;
    const f = async () => {
      if (document.hidden) return;
      try {
        const x = await fetch('/api/onibus?viagem=' + encodeURIComponent(viagemId), { signal: AbortSignal.timeout(10_000) });
        if (!x.ok) throw x;
        const l: Veiculo[] = await x.json(), v = l.find((y) => y.saida === ((saida % 86_400) + 86_400) % 86_400) ?? null;
        if (vivo) setR({ v, pronto: true, falhou: false });
      } catch { if (vivo) setR((a) => ({ ...a, pronto: true, falhou: true })); }
    };
    f();
    const t = setInterval(f, 12_000);
    document.addEventListener('visibilitychange', f);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [viagemId, saida]);
  return r;
}
export const linkOnibus = (viagemId: string, saida: number, paradaId?: string) => `#/onibus/${encodeURIComponent(viagemId)}/${saida}${paradaId ? '/' + encodeURIComponent(paradaId) : ''}`;

/** Botão para o mapa ao vivo. Cheio quando a fonte confirma o ônibus na rua; só contorno quando é pela tabela. */
export const BotaoOnibus = ({ href, onibus, extra }: { href: string; onibus?: string; extra?: string }) => <a className={'ver-onibus' + (onibus ? ' certo' : '')} href={href}>
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2C7 2 4 2.7 4 6v10c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.800c.6-.5 1-1.300 1-2.200V6c0-3.300-3-4-8-4ZM7.500 17a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3Zm9 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3ZM18 11H6V6h12v5Z" /></svg>
  {onibus ? `Ver no mapa · ônibus previsto ${onibus}` : 'Ver no mapa'}{extra}</a>;

/** Hora exata da última posição e há quanto tempo foi, segundo a segundo. */
function Posicao({ em }: { em: number }) {
  const [agora, set] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => set(new Date()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor(desdeASaida(em, agora))), d = (n: number) => String(n).padStart(2, '0'), m = Math.floor(s / 60);
  return <small className="claro" aria-live="off">Posição das {d(Math.floor(em / 3600))}:{d(Math.floor(em / 60) % 60)}:{d(em % 60)}, há {m ? `${m} min ${d(s % 60)} s` : `${s} ${s === 1 ? 'segundo' : 'segundos'}`}</small>;
}

/** A linha parada por parada: as que passaram ficam marcadas, a próxima em destaque, as outras com a hora prevista. */
function Paradas({ p, vg, certo, proxima, lista, minha, hora, marcada, doMapa, marcar }: { p: Pacote; vg: Viagem; /** a posição veio do ônibus; sem ela, a próxima parada é só a da tabela */ certo: boolean; proxima: number; lista: number[]; minha: number; hora: (i: number) => string; /** parada tocada no mapa ou na lista */ marcada: number | null; doMapa: boolean; marcar: (i: number) => void }) {
  const [todas, setTodas] = useState(false), feitas = certo ? proxima : 0, desde = todas ? 0 : Math.max(0, Math.min(feitas - 3, marcada ?? Infinity)), nome = (i: number) => p.paradas[vg.paradas[i]![0]]!.nome;
  const item = useRef<HTMLLIElement>(null);
  // tocou no mapa: a lista vai até a parada
  useEffect(() => { if (doMapa && marcada !== null) item.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [marcada, doMapa]);
  const li = (i: number, classe: string) => ({ ref: i === marcada ? item : undefined, className: classe + (i === marcada ? ' marcada-lista' : ''), onClick: () => marcar(i) });
  return <><h2>Paradas e hora prevista em cada uma</h2>
    {feitas > 3 && <button className="texto" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? '− Esconder as que já passaram' : `+ Ver as ${feitas} que já passaram`}</button>}
    <ol className="passos curtos linha-viva">
      {Array.from({ length: Math.max(0, feitas - desde) }, (_, k) => desde + k).map((i) => <li key={i} {...li(i, 'passou')}><button className="nome" aria-pressed={i === marcada}><span>{nome(i)}</span></button><small>passou</small></li>)}
      {lista.map((i) => <li key={i} {...li(i, (i === proxima ? 'proxima' : i < proxima ? 'antes' : '') + (i === minha ? ' minha' : ''))} aria-current={i === proxima ? 'step' : undefined}>
        <button className="nome" aria-pressed={i === marcada}><span>{i === proxima && <small>{certo ? 'Próxima parada' : 'Próxima parada, pela tabela'}</small>}{nome(i)}{i === minha && <small>embarque aqui</small>}</span></button><b>{hora(i)}</b></li>)}
    </ol></>;
}

interface Props { p: Pacote; agora: Date; viagemId: string; saida: number; paradaId?: string; /** veio da tabela: "hoje" ou o tipo de dia dela */ dia?: string; eu: Lugar | null; /** `eu` é um lugar escolhido, não o GPS */ escolhido: boolean; gps: Lugar | null }
/** O ônibus desta volta andando no mapa, e quanto falta para a parada da pessoa. */
export function Onibus({ p, agora, viagemId, saida, paradaId, dia, eu, escolhido, gps }: Props) {
  const outroDia = !!dia && dia !== 'hoje'; // tabela de outro dia: não há ônibus na rua para mostrar
  const vg = p.viagens[viagemId], linha = vg && p.linhas.find((l) => l.id === vg.linhaId), parada = paradaId ? p.paradas[paradaId] : undefined;
  const { v, pronto, falhou } = useOnibus(vg && !outroDia ? viagemId : undefined, saida), { dados } = useVivo(parada && !outroDia ? [parada.id] : []);
  const coords = useMemo(() => (vg ? decodificar(vg.trajeto) : []), [vg]), [vez, setVez] = useState(0);
  const [marca, setMarca] = useState<{ i: number; doMapa: boolean } | null>(null), marcar = (i: number, doMapa: boolean) => setMarca((a) => (a?.i === i ? null : { i, doMapa }));
  useEffect(() => setMarca(null), [viagemId, saida]);
  const passo = v?.proxima ?? 0, trecho = useMemo(() => (vg && v && parada ? ateMim(vg, passo, parada.id) : null), [vg, !!v, parada, passo]), fimTrecho = trecho?.at(-1) ?? Infinity;
  // só as paradas entre o ônibus e a pessoa; as outras confundem
  const paradas = useMemo(() => vg?.paradas.map((q, i) => ({ ...p.paradas[q[0]]!, passou: i < passo, i })).filter((_, i) => !trecho || (i >= passo && i <= fimTrecho)) ?? [], [p, vg, passo, fimTrecho, trecho]);
  const perto = !!eu && !!parada && distancia(eu, parada) < 3000;
  const tracos = useMemo((): Traco[] => {
    const linhaToda = { coords, cor: '#0b6b4f', aPe: false }, pe: Traco[] = perto ? [{ coords: [[eu!.lng, eu!.lat], [parada!.lng, parada!.lat]], cor: '#1a73e8', aPe: true }] : [];
    if (!v || !trecho || !vg) return [linhaToda, ...pe];
    return [{ ...linhaToda, fraco: true }, { ...linhaToda, coords: recorte(coords, v, parada!, [v, ...trecho.map((i) => p.paradas[vg.paradas[i]![0]]!)]) }, ...pe];
  }, [coords, v?.lat, v?.lng, trecho, perto, eu?.lat, eu?.lng]);
  if (!vg || !linha) return <main className="corpo inteiro"><button className="voltar" onClick={irInicio}>← Voltar ao início</button><h1>Não achei esse ônibus</h1></main>;
  // vindo da tabela de hoje, a saída é a de hoje mesmo, por mais longe que esteja
  const seg = agora.getTime() / 1000, desde = dia ? ((seg - 10_800) % 86_400) - saida : desdeASaida(saida, agora), inicio = seg - desde, naRua = !outroDia && (!dia || desde >= 0 || saida >= 86_400) && rodando(vg, saida, agora), idx = parada ? vg.paradas.findIndex((q) => q[0] === parada.id) : -1;
  const faltam = v && parada ? ateMim(vg, v.proxima, parada.id) : null, passou = !!v && !!parada && !faltam, alvo = faltam ? faltam.at(-1)! : idx;
  const r = rumo(vg, vg.paradas[Math.max(0, alvo)]![2], linha.nome);
  // hora em cada parada: a consulta da sua parada manda; as outras seguem o mesmo atraso
  const doVivo = parada && dados[parada.id]?.find((d) => d.viagemId === viagemId && d.saida === saida), meiaNoite = inicio - saida;
  const chegaMim = alvo < 0 ? 0 : doVivo ? [0, 86_400].map((d) => meiaNoite + d + doVivo.seg).sort((a, b) => Math.abs(a - inicio - vg.paradas[alvo]![1]) - Math.abs(b - inicio - vg.paradas[alvo]![1]))[0]! : inicio + vg.paradas[alvo]![1] + (v?.atraso ?? 0);
  const min = Math.max(0, Math.floor((chegaMim - seg) / 60));
  const caminhada = eu && parada ? aPe(distancia(eu, parada)).minutos : null, lista = faltam ?? vg.paradas.map((_, i) => i).slice(v?.proxima ?? 0);
  const desvio = faltam || (!v && alvo >= 0) ? chegaMim - inicio - vg.paradas[alvo]![1] : v?.atraso ?? 0, pelaTabela = naRua ? vg.paradas.findIndex((q) => inicio + q[1] + desvio >= seg) : -1;
  const marcada = marca && vg.paradas[marca.i] ? p.paradas[vg.paradas[marca.i]![0]] : undefined;
  // sem GPS: mostra onde ele deveria estar pela tabela, com aparência diferente
  const estimado = !v && pronto && naRua ? posicaoPrevista(vg, p.paradas, coords, seg - inicio - desvio) : null;
  return <>
    <div className={'moldura grande' + (marca ? ' fixa' : '')}><button className="ver-tudo" onClick={() => setVez(vez + 1)}>Ver tudo</button><Suspense fallback={<div className="mapa" />}>
      <Mapa eu={eu} escolhido={escolhido} gps={escolhido ? gps : null} nomeVoce semRaio tracos={tracos} paradas={paradas} tocarTrajeto={(i) => marcar(i, true)} tocarParada={() => alvo >= 0 && marcar(alvo, true)} marcada={marcada?.id === parada?.id ? undefined : marcada} onibus={v ? { lat: v.lat, lng: v.lng, rotulo: linha.codigo, caminho: coords } : estimado ? { ...estimado, rotulo: `${linha.codigo} previsto`, caminho: coords, previsto: true } : undefined}
        pinos={parada ? [{ parada, cor: '#b0175a', n: '★', rotulo: `Embarque: ${parada.nome}` }] : []} enquadrar={v ? [v, ...(!parada ? paradas : passou ? [] : [parada, ...(perto ? [eu!] : [])])] : parada ? [parada, ...(estimado ? [estimado] : []), ...(perto ? [eu!] : [])] : paradas} quadro={`${viagemId}${!!v}${!!estimado}${passou}${perto}${vez}`} /></Suspense></div>
    <main className="corpo"><button className="voltar" onClick={irInicio}>← Voltar ao início</button>
      <h1 className="titulo-linha"><span className="cod">{linha.codigo}</span><span>{r.titulo}<small>{r.vai} · saída às {hhmm(new Date(inicio * 1000))}{outroDia && `, ${NOME_DIA[dia as TipoDia] ?? ''}`}</small></span></h1>
      {outroDia ? parada && <p className="o-que-e">Passa às {hhmm(new Date(chegaMim * 1000))} em<b>{parada.nome}</b></p> : !pronto ? <p className="cartao vazio" role="status">Procurando o ônibus…</p>
        : v ? <section className="agora" aria-live="polite">
          {parada && (passou ? <h1>Já passou na sua parada</h1> : <><h1>{min ? `Chega em ${min} min` : 'Está chegando'}</h1><p>às <b>{hhmm(new Date(chegaMim * 1000))}</b> em <b>{parada.nome}</b><br />{faltam!.length === 1 ? escolhido ? 'É a próxima parada dele.' : 'A próxima parada é a sua.' : `Faltam ${faltam!.length} paradas até ${escolhido ? 'essa parada' : 'você'}.`}{caminhada !== null && caminhada <= 60 && <><br />{escolhido ? `São ${caminhada} min a pé do lugar escolhido.` : `Você leva ${caminhada} min a pé até lá.`}</>}</p></>)}
          <p>Ônibus previsto: <b>{v.onibus}</b><Posicao em={v.em} /></p></section>
          : <p className="faixa">{falhou ? 'Não consegui ver a posição agora. Tento de novo sozinho.' : naRua ? estimado ? 'O GPS deste ônibus ainda não apareceu no Caxias Urbano. No mapa, o ônibus tracejado está onde deveria estar agora, pela tabela. Quando o GPS aparecer, a posição real entra sozinha.' : 'O GPS deste ônibus não apareceu no Caxias Urbano. As horas abaixo são as da tabela.' : desde < 0 ? `Este ônibus sai às ${hhmm(new Date(inicio * 1000))}.` : 'Esta volta já terminou.'}{parada && chegaMim > seg && <> Hora prevista em {parada.nome}: <b>{hhmm(new Date(chegaMim * 1000))}</b>.</>}</p>}
      <a className="vazado" href={`#/horarios/${linha.codigo}${parada ? '/' + parada.id : ''}`}>Ver todos os horários da {linha.codigo}</a>
      {(pronto || outroDia) && !!lista.length && <Paradas p={p} vg={vg} certo={!!v} proxima={v?.proxima ?? pelaTabela} lista={lista} minha={faltam ? alvo : -1} marcada={marca?.i ?? null} doMapa={!!marca?.doMapa} marcar={(i) => marcar(i, false)} hora={(i) => hhmm(new Date((inicio + vg.paradas[i]![1] + desvio) * 1000))} />}
    </main></>;
}
