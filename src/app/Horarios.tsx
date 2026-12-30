import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { Pacote, Parada } from '../dados/tipos.ts';
import { NOME_DIA, tipoDoDia, type TipoDia } from '../regras/calendario.ts';
import { paradaPertoDe, proximoDeHoje } from '../regras/linhas.ts';
import { rodando } from '../regras/onibus.ts';
import { diaEmCaxias } from '../regras/passagens.ts';
import { aPe, distancia, minutosAte, type Lugar } from '../regras/perto.ts';
import { tabelaDaLinha, type Bloco } from '../regras/tabela.ts';
import { decodificar } from '../regras/trajeto.ts';
import { Avisos } from './Avisos.tsx';
import { CampoLugar, useLugares } from './CampoLugar.tsx';
import { hhmm, inicio, proximos, useVivo } from './dados.ts';
import { linkOnibus } from './Onibus.tsx';
const Mapa = lazy(() => import('./Mapa.tsx'));

/** Horários da linha na parada mais perto de um lugar, nos dois sentidos. */
export const linkPerto = (codigo: string, l: Lugar & { nome: string }) => `#/horarios/${codigo}/perto/${encodeURIComponent(`${l.lat.toFixed(6)},${l.lng.toFixed(6)},${l.nome}`)}`;
const CORES = ['#b0175a', '#6a1b9a', '#b84700', '#00695c'];
type Dia = TipoDia | 'hoje';
const TIPOS: Dia[] = ['hoje', 'util', 'sabado', 'domingo', 'feriado'];
const hm = (s: number) => { const m = Math.floor(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** Cartão sobre o mapa: os 3 próximos ônibus da linha na parada tocada, com o ao vivo quando houver. */
function Proximos({ p, agora, codigo, parada, naTela, fechar }: { p: Pacote; agora: Date; codigo: string; parada: Parada; /** já é a parada desta tela */ naTela: boolean; fechar: () => void }) {
  const { dados } = useVivo([parada.id]), l = proximos(p, parada.id, dados[parada.id] ?? null, agora).filter((x) => x.linha === codigo).slice(0, 3);
  return <div className="balao" role="status"><button className="fechar" aria-label="Fechar" onClick={fechar}>×</button><b>{parada.nome}</b>
    <small>{l.length ? `Próximos horários da ${codigo} nesta parada` : `Nenhum horário da ${codigo} nas próximas horas nesta parada`}</small>
    {!!l.length && <div className="tres">{l.map((x) => { const m = minutosAte(x.hora, agora); return <a className="hora-caixa" key={x.viagemId + x.saida} href={linkOnibus(x.viagemId, x.saida, parada.id)}><span className="hora">{hhmm(x.hora)}</span><small>{diaEmCaxias(x.hora) !== diaEmCaxias(agora) ? 'amanhã' : !m ? 'agora' : m < 60 ? `em ${m} min` : ''}</small></a>; })}</div>}
    {l.some((x) => x.confirmada) && <small>Hora atualizada agora pelo Caxias Urbano. A da tabela é a prevista.</small>}
    {!naTela && <a href={`#/horarios/${codigo}/${parada.id}`}>Ver todos os horários nesta parada</a>}</div>;
}
interface Props { p: Pacote; agora: Date; codigo: string; paradaId?: string; /** "lat,lng,nome" do lugar informado */ perto?: string; dia: string; eu: Lugar | null; escolhido: boolean }

/** Tabela da linha: a hora de saída, ou a hora em que passa numa parada (com o mapa dela). */
export function Horarios({ p, agora, codigo, paradaId, perto: lugar, dia, eu, escolhido }: Props) {
  const parada = paradaId ? p.paradas[paradaId] : undefined, [tipo, setTipo] = useState<Dia>('hoje'), naParada = !!parada;
  const local = useMemo(() => { const m = /^(-?[\d.]+),(-?[\d.]+),(.*)$/.exec(lugar ?? ''); return m ? { lat: +m[1]!, lng: +m[2]!, nome: m[3]! } : null; }, [lugar]), naLocal = !!local, base = useLugares(p, true);
  const [tocada, setTocada] = useState<string | null>(null);
  useEffect(() => { setTocada(null); }, [paradaId, lugar]);
  const t = useMemo(() => tabelaDaLinha(p, codigo, naParada ? paradaId : undefined, dia), [p, codigo, paradaId, naParada, dia]);
  const h = (b: Bloco, d: Dia) => b.colunas.find((c) => c.tipo === d)?.horarios ?? [], roda = (d: Dia) => !!t?.blocos.some((b) => h(b, d).length);
  /** Para cada sentido, a parada mais perto do lugar informado. */
  const achadas = useMemo(() => new Map((naLocal && t ? t.blocos : []).flatMap((b, i) => { const hs = b.colunas.find((c) => c.tipo === tipo)!.horarios, r = hs.length ? paradaPertoDe(p, hs, local!) : null; return r ? [[b, { ...r, viagemId: hs.find((x) => p.viagens[x.viagemId]!.paradas.some((q) => q[0] === r.parada.id))!.viagemId, cor: CORES[i % 4]!, n: String(i + 1) }] as const] : []; })), [t, naLocal, tipo, local, p]);
  // no mapa: por onde a linha passa nesta parada
  const vg = useMemo(() => { const v = Object.values(p.viagens), l = p.linhas.find((x) => x.codigo === codigo); return parada && l ? v.find((x) => x.linhaId === l.id && x.paradas.some((q) => q[0] === parada.id)) : undefined; }, [p, codigo, parada]);
  const noMapa = useMemo(() => (vg ? [vg] : [...achadas.values()].map((a) => p.viagens[a.viagemId]!)), [vg, achadas]);
  const tracos = useMemo(() => noMapa.map((x) => ({ coords: decodificar(x.trajeto), cor: '#0b6b4f', aPe: false })), [noMapa]), paradas = useMemo(() => { const ids = [...new Set(noMapa.flatMap((x) => x.paradas.map((q) => q[0])))]; return ids.map((id, i) => ({ ...p.paradas[id]!, passou: false, i })); }, [p, noMapa]);
  const sair = <button className="voltar" onClick={inicio}>← Voltar ao início</button>;
  if (!t) return <main className="corpo inteiro">{sair}<h1>Linha não encontrada</h1></main>;
  const parTocada = tocada ? p.paradas[tocada] : undefined, tocar = (id: string) => setTocada((x) => (x === id ? null : id));
  const seg = (agora.getTime() / 1000 - 10_800) % 86_400, hoje = tipo === 'hoje', ref = parada ?? local, perto = !!eu && !!ref && distancia(eu, ref) < 3000, temMapa = !!parada || !!local;
  const pinos = parada ? [{ parada, cor: '#b0175a', n: '★', rotulo: parada.nome }] : [...achadas.values()].map((a) => ({ parada: a.parada, cor: a.cor, n: a.n, rotulo: a.parada.nome }));
  return <>
    {temMapa && <div className="moldura"><Suspense fallback={<div className="mapa" />}><Mapa eu={local ?? eu} escolhido={!!local || escolhido} gps={local ? eu : null} nomeVoce semRaio tracos={tracos} paradas={paradas} tocarTrajeto={(i) => tocar(paradas[i]!.id)} tocarParada={tocar} marcada={pinos.some((x) => x.parada.id === tocada) ? undefined : parTocada}
      pinos={pinos} enquadrar={[...pinos.map((x) => x.parada), ...(local ? [local] : []), ...(perto ? [eu!] : [])]} quadro={(parada?.id ?? lugar) + pinos.map((x) => x.parada.id).join() + perto} /></Suspense>{parTocada && <Proximos key={parTocada.id} p={p} agora={agora} codigo={codigo} parada={parTocada} naTela={parTocada.id === parada?.id} fechar={() => setTocada(null)} />}</div>}
    <main className={'corpo' + (temMapa ? '' : ' inteiro')}>{sair}<h1 className="titulo-linha"><span className="cod">{t.codigo}</span>{t.nome}</h1>
      <Avisos agora={agora} linhaId={p.linhas.find((l) => l.codigo === codigo)?.id} />
      <CampoLugar rotulo="Que horas passa perto de…" dica="Digite a rua, o bairro ou um lugar" valor={local?.nome ?? ''} base={base} escolher={(l) => { location.hash = linkPerto(codigo, l); }} aqui={eu ? () => { location.hash = linkPerto(codigo, { ...eu, nome: escolhido ? 'Lugar escolhido no mapa' : 'Minha localização' }); } : undefined} />
      <p className="o-que-e">{naLocal ? <>Hora em que o ônibus passa perto de<b>{local!.nome}</b></> : naParada ? <>Hora em que o ônibus passa em<b>{parada!.nome}</b></> : <b>Hora em que o ônibus sai do ponto inicial</b>}</p>
      <div className="sentido cinco" role="group" aria-label="Que dia?">{TIPOS.map((d) => <button key={d} disabled={!roda(d)} aria-pressed={d === tipo} onClick={() => setTipo(d)}>{d === 'hoje' ? 'Hoje' : NOME_DIA[d]}{!roda(d) ? <small>não passa</small> : d === 'hoje' && <small>{t.especial ?? NOME_DIA[tipoDoDia(dia)]}</small>}</button>)}</div>
      {!roda(tipo) ? <p className="cartao vazio">{!TIPOS.some(roda) ? `A ${codigo} não passa nesta parada.` : hoje ? `A ${codigo} não passa hoje. Escolha outro dia.` : `Escolha um dos dias em que a ${codigo} passa aqui.`}</p> : <div className="legenda">
        {(naLocal || (naParada && t.blocos.some((b) => h(b, tipo).some((y) => hm(y.saida) !== y.hora)))) && <p className="como-ler"><span className="par"><small>Sai</small><i className="hora" /></span><span>Em cima, a hora em que sai do ponto inicial.<br />No quadro, a hora em que passa na parada.</span></p>}
        {hoje && <p><span><i className="hora prox" />Próximo</span><span><i className="hora rodando" />Na rua agora</span><span><i className="hora" />Mais tarde</span><span><i className="hora foi" />{naParada || naLocal ? 'Já passou' : 'Já saiu'}</span></p>}
        <p>Toque numa hora para ver o trajeto e as paradas no mapa{hoje && ', e o ônibus se ele estiver na rua'}.{temMapa && ' Toque numa parada do mapa para ver os 3 próximos horários nela.'}</p></div>}
      {t.blocos.filter((b) => h(b, tipo).length).map((b) => {
        const a = achadas.get(b), parAqui = a?.parada ?? (naParada ? parada : undefined);
        // perto do lugar informado: a hora vira a da parada mais próxima
        const hs = a ? h(b, tipo).flatMap((y) => { const q = p.viagens[y.viagemId]!.paradas.find((z) => z[0] === a.parada.id); return q ? [{ ...y, s: y.saida + q[1], hora: hm(y.saida + q[1]) }] : []; }).sort((c, d) => c.s - d.s) : h(b, tipo), prox = hoje ? proximoDeHoje(hs, seg) : null, x = prox === null ? undefined : hs[prox];
        const min = x ? Math.max(0, Math.floor((((+x.hora.slice(0, 2) * 60 + +x.hora.slice(3)) * 60 - seg + 86_400) % 86_400) / 60)) : 0;
        const cor = (y: (typeof hs)[number], i: number) => (prox === null ? '' : i === prox ? ' prox' : !(parAqui && i < prox) && rodando(p.viagens[y.viagemId]!, y.saida, agora) ? ' rodando' : i < prox ? ' foi' : '');
        // a hora em que sai do ponto inicial, em cima da hora da parada (se a parada já é a inicial, seria repetir)
        const comSaida = !!parAqui && hs.some((y) => hm(y.saida) !== y.hora), inicios = [...new Set(hs.map((y) => p.paradas[p.viagens[y.viagemId]!.paradas[0]![0]]!.nome))];
        return <section className="cartao" key={b.titulo + b.saidaDe}><h2>{b.titulo}</h2>
          {a && <p className="mais-perto"><span className="num" style={{ '--c': a.cor } as any}>{a.n}</span><span><small>Parada mais próxima do local informado</small><b>{a.parada.nome}</b><small>{a.naRua ? 'Fica nessa rua.' : a.metros > 1500 ? `Atenção: fica longe, a ${(a.metros / 1000).toFixed(1).replace('.', ',')} km em linha reta.` : `${aPe(a.metros).minutos} min a pé, ${aPe(a.metros).metros} m`}</small></span></p>}
          {a?.rara && <p className="nota">Mais perto ainda: <a href={`#/horarios/${codigo}/${a.rara.parada.id}`}>{a.rara.parada.nome}</a>, mas só {a.rara.saidas} {a.rara.saidas === 1 ? 'saída passa' : 'saídas passam'} nela neste dia.</p>}
          {x ? <p className="proximo">Próximo <b>{x.hora}</b> {min < 60 && (min ? `em ${min} min` : 'agora')}</p> : prox !== null && <p className="proximo">Hoje não tem mais. O último foi <b>{hs.at(-1)!.hora}</b></p>}
          {comSaida && inicios.length === 1 && <p className="nota">Ponto inicial: <b>{inicios[0]}</b></p>}
          <div className="grade">{hs.map((y, i) => <a className="par" key={i} href={`#/onibus/${encodeURIComponent(y.viagemId)}/${y.saida}/${parAqui ? encodeURIComponent(parAqui.id) : '-'}/${tipo}`} aria-label={`${comSaida ? `Sai do ponto inicial às ${hm(y.saida)} e passa na parada às ` : ''}${y.hora}: ver o trajeto`}>{comSaida && <small>Sai {hm(y.saida)}</small>}<span className={'hora' + cor(y, i)}>{y.hora}</span></a>)}</div>
          <details><summary>Ver todas as paradas e a hora em cada uma</summary>{b.trajetos.map((j) => {
            const doJ = hs.map((y, i) => ({ y, i })).filter(({ y }) => y.destino === j.nome), y = (doJ.find(({ i }) => prox !== null && i >= prox) ?? doJ[0])?.y;
            if (!y) return null;
            const ps = p.viagens[y.viagemId]!.paradas, depois = hoje && x && hs.indexOf(y) >= prox!;
            return <div key={j.nome}>{b.trajetos.length > 1 && <h3>{j.nome}</h3>}
              <p className="nota">Hora em que o ônibus que sai às <b>{hm(y.saida)}</b>{depois ? ' (o próximo)' : ''} passa em cada parada. Toque na parada para ver todos os horários nela.</p>
              <ol className="passos curtos linha-viva">{ps.map((q, i) => <li key={i} className={q[0] === parAqui?.id ? 'minha' : ''}>{i < ps.length - 1 ? <a className="nome" href={`#/horarios/${codigo}/${q[0]}`}>{p.paradas[q[0]]!.nome}</a> : <span className="nome">{p.paradas[q[0]]!.nome}<small>ponto final</small></span>}<b>{hm(y.saida + q[1])}</b></li>)}</ol></div>;
          })}</details></section>;
      })}
      <p className="nota">Horários previstos, pela tabela de {t.coletadoEm.split('-').reverse().join('/')}.</p>
    </main></>;
}
