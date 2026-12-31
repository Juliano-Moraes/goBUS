import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { hhmm, proximos, rumo, tabelaAberta, useLargo, useTela, useVivo, voltarDaTabela } from './dados.ts';
import { linkOnibus } from './Onibus.tsx';
const Mapa = lazy(() => import('./Mapa.tsx'));

/** Horários da linha na parada mais perto de um lugar, nos dois sentidos. */
export const linkPerto = (codigo: string, l: Lugar & { nome: string }) => `#/horarios/${codigo}/perto/${encodeURIComponent(`${l.lat.toFixed(6)},${l.lng.toFixed(6)},${l.nome}`)}`;
const CORES = ['#b0175a', '#6a1b9a', '#b84700', '#00695c'];
type Dia = TipoDia | 'hoje';
const CURTO: Record<TipoDia, string> = { util: 'Úteis', sabado: 'Sábado', domingo: 'Domingo', feriado: 'Feriado' };
const TIPOS: Dia[] = ['hoje', 'util', 'sabado', 'domingo', 'feriado'];
const hm = (s: number) => { const m = Math.floor(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** Cartão sobre o mapa: os 3 próximos ônibus da linha na parada tocada, com o ao vivo quando houver. */
function Proximos({ p, agora, codigo, parada, naTela, fechar }: { p: Pacote; agora: Date; codigo: string; parada: Parada; /** já é a parada desta tela */ naTela: boolean; fechar: () => void }) {
  const { dados } = useVivo([parada.id]), l = proximos(p, parada.id, dados[parada.id] ?? null, agora).filter((x) => x.linha === codigo).slice(0, 3);
  return <div className="balao" role="status"><button className="fechar" aria-label="Fechar" onClick={fechar}>×</button><b>{parada.nome}</b>
    <small>{l.length ? `Próximos horários da ${codigo} nesta parada` : `Nenhum horário da ${codigo} nas próximas horas nesta parada`}</small>
    {!!l.length && <div className="tres">{l.map((x) => { const m = minutosAte(x.hora, agora); return <a className="hora-caixa" key={x.viagemId + x.saida} href={linkOnibus(x.viagemId, x.saida, parada.id)}><span className="hora">{hhmm(x.hora)}</span><small className="lado">{rumo(p.viagens[x.viagemId]!, x.sentido, p.linhas.find((l) => l.codigo === codigo)?.nome ?? '').titulo}</small><small>{diaEmCaxias(x.hora) !== diaEmCaxias(agora) ? 'amanhã' : !m ? 'agora' : m < 60 ? `em ${m} min` : ''}</small></a>; })}</div>}
    {l.some((x) => x.confirmada) && <small>Hora atualizada agora pelo Caxias Urbano. A da tabela é a prevista.</small>}
    {!naTela && <a href={`#/horarios/${codigo}/${parada.id}`}>Ver todos os horários nesta parada</a>}</div>;
}
type Saida = Bloco['colunas'][number]['horarios'][number];
const SAI = 'Sai do ponto inicial', PASSA = 'Ponto informado';
interface FaixasProps { hs: Saida[]; /** mostra também a hora no ponto informado */ passa: boolean; /** posição do próximo; null = não é a tabela de hoje */ prox: number | null; link: (y: Saida) => string; naRua: (y: Saida) => boolean; topo: ReactNode; meio?: ReactNode }
/** Horários em duas fileiras com o nome na frente. Mostra só o que cabe na tela, sem rolar: "Antes" e "Depois" trocam a página. */
function Faixas({ hs, passa, prox, link, naRua, topo, meio }: FaixasProps) {
  const caixa = useRef<HTMLDivElement>(null), [cabe, setCabe] = useState({ n: 4, faixas: 1 }), [ini, setIni] = useState<number | null>(null);
  const alto = passa ? 86 : 46;
  useEffect(() => {
    const e = caixa.current!, f = () => setCabe({ n: Math.max(3, Math.floor((e.clientWidth - (passa ? 86 : 0) + 6) / 62)), faixas: Math.max(1, Math.floor(e.clientHeight / alto)) }), o = new ResizeObserver(f);
    f(); o.observe(e); return () => o.disconnect();
  }, [passa, alto]);
  const { n, faixas } = cabe, total = n * faixas, fim = Math.max(0, hs.length - total), rua = passa ? -1 : hs.findIndex(naRua);
  // começa no próximo ônibus (sem ponto informado, no primeiro que está na rua)
  const de = Math.min(ini ?? (prox === null ? 0 : rua >= 0 && rua < prox && prox - rua < total ? rua : prox), fim), vista = hs.slice(de, de + total);
  return <><div className="cab-h">{topo}{hs.length > total && <div className="paginas"><button disabled={!de} onClick={() => setIni(Math.max(0, de - total))} aria-label="Horários de antes">‹ Antes</button><button disabled={de >= fim} onClick={() => setIni(Math.min(fim, de + total))} aria-label="Horários de depois">Depois ›</button></div>}</div>{meio}
    <div className="faixas" ref={caixa} style={{ minHeight: alto }}><div>{Array.from({ length: Math.ceil(vista.length / n) }, (_, k) => <div className={'faixa-h' + (passa ? '' : ' so')} key={k} style={{ '--n': n, height: alto } as any}>
      {passa && <div className="nomes" aria-hidden="true"><span>{SAI}</span><span>{PASSA}</span></div>}
      {vista.slice(k * n, k * n + n).map((y, i) => { const q = de + k * n + i, r = naRua(y); return <a key={q} className={(prox === null ? '' : q === prox ? 'prox' : !r && (prox < 0 || q < prox) ? 'foi' : '') + (r ? ' rua' : '')} href={link(y)} aria-label={`${q === prox ? 'Próximo ônibus. ' : ''}${SAI} às ${hm(y.saida)}${passa ? `, passa no ponto informado às ${y.hora}` : ''}${r ? ', rodando agora' : ''}. Ver o trajeto`}><span className={passa ? 'h-sai' : 'h-passa'}>{hm(y.saida)}</span>{passa && <span className="h-passa">{y.hora}</span>}</a>; })}
    </div>)}</div></div></>;
}
interface Props { p: Pacote; agora: Date; codigo: string; paradaId?: string; /** "lat,lng,nome" do lugar informado */ perto?: string; dia: string; eu: Lugar | null; escolhido: boolean }

/** Tabela da linha: a hora de saída, ou a hora em que passa numa parada (com o mapa dela). */
export function Horarios({ p, agora, codigo, paradaId, perto: lugar, dia, eu, escolhido }: Props) {
  const parada = paradaId ? p.paradas[paradaId] : undefined, lembra = tabelaAberta.escolhas.get(codigo), [tipo, setTipo] = useState<Dia>((lembra?.tipo as Dia) ?? 'hoje'), largo = useLargo(), baixa = useTela('(max-height:719px)'), [lado, setLado] = useState(lembra?.lado ?? ''), naParada = !!parada;
  const local = useMemo(() => { const m = /^(-?[\d.]+),(-?[\d.]+),(.*)$/.exec(lugar ?? ''); return m ? { lat: +m[1]!, lng: +m[2]!, nome: m[3]! } : null; }, [lugar]), naLocal = !!local, base = useLugares(p, true);
  const [tocada, setTocada] = useState<string | null>(null);
  useEffect(() => { setTocada(null); }, [paradaId, lugar]);
  useEffect(() => { tabelaAberta.escolhas.set(codigo, { lado, tipo }); }, [codigo, lado, tipo]);
  const t = useMemo(() => tabelaDaLinha(p, codigo, naParada ? paradaId : undefined, dia), [p, codigo, paradaId, naParada, dia]);
  const h = (b: Bloco, d: Dia) => b.colunas.find((c) => c.tipo === d)?.horarios ?? [], roda = (d: Dia) => !!t?.blocos.some((b) => h(b, d).length);
  /** Para cada sentido, a parada mais perto do lugar informado. */
  const achadas = useMemo(() => new Map((naLocal && t ? t.blocos : []).flatMap((b, i) => { const hs = b.colunas.find((c) => c.tipo === tipo)!.horarios, r = hs.length ? paradaPertoDe(p, hs, local!) : null; return r ? [[b, { ...r, viagemId: hs.find((x) => p.viagens[x.viagemId]!.paradas.some((q) => q[0] === r.parada.id))!.viagemId, cor: CORES[i % 4]!, n: String(i + 1) }] as const] : []; })), [t, naLocal, tipo, local, p]);
  // no mapa: por onde a linha passa nesta parada
  const vg = useMemo(() => { const v = Object.values(p.viagens), l = p.linhas.find((x) => x.codigo === codigo); return parada && l ? v.find((x) => x.linhaId === l.id && x.paradas.some((q) => q[0] === parada.id)) : undefined; }, [p, codigo, parada]);
  const noMapa = useMemo(() => (vg ? [vg] : [...achadas.values()].map((a) => p.viagens[a.viagemId]!)), [vg, achadas]);
  const tracos = useMemo(() => noMapa.map((x) => ({ coords: decodificar(x.trajeto), cor: '#0b6b4f', aPe: false })), [noMapa]), paradas = useMemo(() => { const ids = [...new Set(noMapa.flatMap((x) => x.paradas.map((q) => q[0])))]; return ids.map((id, i) => ({ ...p.paradas[id]!, passou: false, i })); }, [p, noMapa]);
  const sair = <button className="voltar" onClick={voltarDaTabela}>← Voltar</button>;
  if (!t) return <main className="corpo inteiro">{sair}<h1>Linha não encontrada</h1></main>;
  const parTocada = tocada ? p.paradas[tocada] : undefined, tocar = (id: string) => setTocada((x) => (x === id ? null : id));
  const seg = (agora.getTime() / 1000 - 10_800) % 86_400, hoje = tipo === 'hoje', ref = parada ?? local, perto = !!eu && !!ref && distancia(eu, ref) < 3000, temMapa = !!parada || !!local;
  const pinos = parada ? [{ parada, cor: '#b0175a', n: '★', rotulo: parada.nome }] : [...achadas.values()].map((a) => ({ parada: a.parada, cor: a.cor, n: a.n, rotulo: a.parada.nome }));
  const blocos = t.blocos.filter((b) => h(b, tipo).length), porVez = blocos.length > (largo && !(baixa && temMapa) ? 2 : 1), nomeLado = (b: Bloco) => `${b.titulo}|${b.saidaDe}`, aberto = Math.max(0, blocos.findIndex((b) => nomeLado(b) === lado));
  return <>
    {temMapa && <div className="moldura"><Suspense fallback={<div className="mapa" />}><Mapa eu={local ?? eu} escolhido={!!local || escolhido} gps={local ? eu : null} nomeVoce semRaio tracos={tracos} paradas={paradas} tocarTrajeto={(i) => tocar(paradas[i]!.id)} tocarParada={tocar} marcada={pinos.some((x) => x.parada.id === tocada) ? undefined : parTocada}
      pinos={pinos} enquadrar={[...pinos.map((x) => x.parada), ...(local ? [local] : []), ...(perto ? [eu!] : [])]} quadro={(parada?.id ?? lugar) + pinos.map((x) => x.parada.id).join() + perto} /></Suspense>{parTocada && <Proximos key={parTocada.id} p={p} agora={agora} codigo={codigo} parada={parTocada} naTela={parTocada.id === parada?.id} fechar={() => setTocada(null)} />}</div>}
    <main className={'corpo tabela-linha' + (temMapa ? '' : ' inteiro')}><div className="topo-linha">{sair}<h1 className="titulo-linha"><span className="cod">{t.codigo}</span>{t.nome}</h1></div>
      <Avisos agora={agora} linhaId={p.linhas.find((l) => l.codigo === codigo)?.id} />
      <CampoLugar rotulo="Que horas passa perto de…" dica="Passa perto de qual rua ou lugar?" valor={local?.nome ?? ''} base={base} escolher={(l) => { location.hash = linkPerto(codigo, l); }} aqui={eu ? () => { location.hash = linkPerto(codigo, { ...eu, nome: escolhido ? 'Lugar escolhido no mapa' : 'Minha localização' }); } : undefined} />
      {naParada && <p className="o-que-e">Ponto informado<b>{parada!.nome}</b></p>}
      <div className="sentido cinco" role="group" aria-label="Que dia?">{TIPOS.map((d) => <button key={d} disabled={!roda(d)} aria-pressed={d === tipo} onClick={() => setTipo(d)}>{d === 'hoje' ? 'Hoje' : largo ? NOME_DIA[d] : CURTO[d]}{!roda(d) ? <small>não passa</small> : d === 'hoje' && <small>{t.especial ?? NOME_DIA[tipoDoDia(dia)]}</small>}</button>)}</div>
      {!roda(tipo) ? <p className="cartao vazio">{!TIPOS.some(roda) ? `A ${codigo} não passa nesta parada.` : hoje ? `A ${codigo} não passa hoje. Escolha outro dia.` : `Escolha um dos dias em que a ${codigo} passa aqui.`}</p> : <p className="dica-h">Toque na hora para ver o trajeto. Tabela de {t.coletadoEm.split('-').reverse().join('/')}.</p>}
      {hoje && roda(tipo) && <ul className="legenda" aria-label="O que cada cor quer dizer"><li><i className="foi" />Já passou</li><li><i className="rua" />Rodando</li><li><i className="prox" />Próximo</li><li><i />Mais tarde</li></ul>}
      {porVez && <div className="sentido lados" role="group" aria-label="Qual sentido?">{blocos.map((b, i) => <button key={i} aria-pressed={i === aberto} onClick={() => setLado(nomeLado(b))}>{b.titulo}</button>)}</div>}
      <div className="sentidos">{(porVez ? [blocos[aberto]!] : blocos).map((b) => {
        const a = achadas.get(b), parAqui = a?.parada ?? (naParada ? parada : undefined);
        // perto do lugar informado: a hora vira a da parada mais próxima
        const hs = a ? h(b, tipo).flatMap((y) => { const q = p.viagens[y.viagemId]!.paradas.find((z) => z[0] === a.parada.id); return q ? [{ ...y, s: y.saida + q[1], hora: hm(y.saida + q[1]) }] : []; }).sort((c, d) => c.s - d.s) : h(b, tipo), prox = hoje ? proximoDeHoje(hs, seg) : null, x = prox === null ? undefined : hs[prox];
        const min = x ? Math.max(0, Math.floor((((+x.hora.slice(0, 2) * 60 + +x.hora.slice(3)) * 60 - seg + 86_400) % 86_400) / 60)) : 0;
        const rua = (y: Saida) => hoje && rodando(p.viagens[y.viagemId]!, y.saida, agora), link = (y: Saida) => `#/onibus/${encodeURIComponent(y.viagemId)}/${y.saida}/${parAqui ? encodeURIComponent(parAqui.id) : '-'}/${tipo}`;
        // se o ponto informado já é o inicial, as duas horas seriam iguais: mostra uma só
        const comSaida = !!parAqui && hs.some((y) => hm(y.saida) !== y.hora);
        return <section className="cartao" key={b.titulo + b.saidaDe}><Faixas key={tipo + (parAqui?.id ?? '')} hs={hs} passa={comSaida} prox={prox} link={link} naRua={rua}
          topo={<>{!porVez && <h2>{b.titulo}</h2>}<p className="prox-h">{x ? <>{comSaida ? 'Próximo ônibus' : SAI} <b>{min >= 60 ? `às ${x.hora}` : min ? `em ${min} min` : 'agora'}</b></> : prox !== null ? <>Hoje não tem mais. <b>Último: {hs.at(-1)!.hora}</b></> : comSaida ? <>{hs.length} {hs.length === 1 ? 'horário' : 'horários'}</> : SAI}</p></>}
          meio={a && <p className="mais-perto"><span className="num" style={{ '--c': a.cor } as any}>{a.n}</span><span><b>{a.parada.nome}{!a.naRua && a.metros <= 1500 && <em>{aPe(a.metros).minutos} min a pé</em>}</b><small>Parada mais próxima do local informado{a.naRua ? ', fica nessa rua' : a.metros > 1500 ? `. Atenção: a ${(a.metros / 1000).toFixed(1).replace('.', ',')} km` : ''}</small>
            {a.rara && <small>Mais perto ainda: <a href={`#/horarios/${codigo}/${a.rara.parada.id}`}>{a.rara.parada.nome}</a> (só {a.rara.saidas} {a.rara.saidas === 1 ? 'saída' : 'saídas'})</small>}</span></p>} /></section>;
      })}</div>
    </main></>;
}
