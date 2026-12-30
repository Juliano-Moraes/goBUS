import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import type { Pacote, Parada } from '../dados/tipos.ts';
import type { PassagemViva } from '../regras/aovivo.ts';
import { linhasPorParada } from '../regras/busca.ts';
import { NOME_DIA, tipoDoDia, type TipoDia } from '../regras/calendario.ts';
import { diaEmCaxias, pacoteVale } from '../regras/passagens.ts';
import { aPe, distancia, minutosAte, paradasPerto, situacao, type Lugar } from '../regras/perto.ts';
import { tabelaDaLinha } from '../regras/tabela.ts';
import { hhmm, ir, proximos, rumo, useAgora, useFavoritas, useGps, usePacote, useRota, useVivo, voltar } from './dados.ts';
import { bairroPerto } from '../regras/lugares.ts';
import { CampoLugar, useLugares } from './CampoLugar.tsx';
import { BotaoOnibus, linkOnibus, Onibus } from './Onibus.tsx';
import { rodando } from '../regras/onibus.ts';
import { proximoDeHoje } from '../regras/linhas.ts';
import { Estrela, Linhas } from './Linhas.tsx';
import { Acompanhar, Planejar, viagemAberta } from './Planejar.tsx';
const Mapa = lazy(() => import('./Mapa.tsx'));

const CORES = ['#b0175a', '#b84700', '#6a1b9a', '#00695c', '#5d4037'], TRES_H = 3 * 3_600_000;
const TEXTO = { da: 'dá tempo', corra: 'corra!', nao: 'não dá tempo' } as const;
type Filtro = '' | 'bairro' | 'centro';
interface Cartao { parada: Parada; metros: number; cor: string; n: string; onibus: PassagemViva[] }

export default function App() {
  const { p, erro, tentar } = usePacote();
  if (erro) return <div className="aviso-tela"><h1>Não consegui baixar os horários</h1><p>Confira a internet e tente de novo.</p><button className="cheio" onClick={tentar}>Tentar de novo</button></div>;
  if (!p) return <p className="espera">Abrindo os horários…</p>;
  return <Telas p={p} />;
}

function Telas({ p }: { p: Pacote }) {
  const agora = useAgora(), rota = useRota(), gps = useGps(rota[0] === 'acompanhar' ? 8 : 30), { fav, trocar } = useFavoritas();
  const [manual, setManual] = useState<(Lugar & { nome: string }) | null>(null), base = useLugares(p, !!manual), [filtro, setFiltro] = useState<Filtro>(''), [aberto, setAberto] = useState(false);
  const [porLinha, setPorLinha] = useState(false), aba = rota[0] === 'linha' ? 'linha' : rota[0] === 'planejar' || rota[0] === 'acompanhar' ? 'planejar' : 'parada', eu: Lugar | null = manual ?? gps.lugar;
  const escolhendo = rota[0] === 'lugar', idTela = rota[0] === 'parada' ? rota[1] : undefined;
  const todas = useMemo(() => Object.values(p.paradas), [p]), dia = diaEmCaxias(agora);
  const servidas = useMemo(() => { const m = linhasPorParada(p, tipoDoDia(dia)); return todas.filter((q) => m.has(q.id)); }, [p, dia]);

  const usaPerto = aba === 'parada' && rota[0] !== 'onibus' && rota[0] !== 'horarios';
  const quarto = Math.floor(agora.getTime() / 300_000);
  const perto = useMemo(() => {
    if (!eu || !usaPerto) return { lista: [], longe: false };
    const ate = agora.getTime() + TRES_H, tem = (h: number) => (id: string) => proximos(p, id, null, agora).some((x) => x.hora.getTime() <= h);
    const r = paradasPerto(servidas, eu, tem(ate));
    // de madrugada não há ônibus em 3 h: mostra as paradas mesmo assim, com o primeiro que vier
    return r.lista.length && !r.longe ? r : (() => { const s = paradasPerto(servidas, eu, tem(Infinity)); return s.longe && r.lista.length ? r : s; })();
  }, [p, eu, servidas, quarto, usaPerto]);

  const focoP = idTela ? p.paradas[idTela] : undefined, longeDaLista = focoP && !perto.lista.some((x) => x.parada.id === focoP.id);
  const ids = focoP ? [focoP.id] : escolhendo || ['linha', 'horarios', 'planejar', 'acompanhar', 'onibus'].includes(rota[0]!) ? [] : perto.lista.map((x) => x.parada.id);
  const { dados, falhou } = useVivo(ids);
  const linhas = [...perto.lista.map((x, i) => ({ ...x, cor: CORES[i]!, n: String(i + 1) })), ...(longeDaLista ? [{ parada: focoP, metros: eu ? distancia(eu, focoP) : 0, cor: '#17211d', n: '•' }] : [])];
  const cartoes: Cartao[] = linhas.map((x) => ({ ...x, onibus: proximos(p, x.parada.id, dados[x.parada.id] ?? null, agora) }));
  const passaFiltro = (x: PassagemViva) => !filtro || x.sentido === filtro;
  const foco = cartoes.find((c) => c.parada.id === idTela);
  const naLista = cartoes.filter((c) => c.n !== '•' && c.onibus.some(passaFiltro));
  const marcar = (l: Lugar) => setManual({ ...l, nome: '' }), nomeLugar = manual && (manual.nome || bairroPerto(manual, base) || 'Lugar marcado no mapa');
  const voltarAqui = () => { setManual(null); if (!gps.lugar) gps.tentar(); };
  const ctx: Ctx = { p, agora, fav, trocar, temLugar: !!eu };

  if (rota[0] === 'horarios' && rota[1]) return <Horarios key={rota.join('/')} eu={eu} p={p} agora={agora} codigo={rota[1]} paradaId={rota[2]} dia={dia} />;
  if (rota[0] === 'onibus' && rota[1]) return <Onibus key={rota.join('/')} p={p} agora={agora} viagemId={rota[1]} saida={Number(rota[2])} paradaId={rota[3]} eu={eu} escolhido={!!manual} gps={gps.lugar} />;
  if (escolhendo) return <EscolherLugar p={p} eu={eu} escolhido={!!manual} servidas={servidas} gps={gps.estado} usar={(l) => { setManual(l); setAberto(false); ir('parada'); }} usarGps={() => { setManual(null); gps.tentar(); ir('parada'); }} />;

  const abas = <nav className="abas" aria-label="Telas"><a href="#/parada" aria-current={aba === 'parada' ? 'page' : undefined}>Perto de mim</a><a href="#/linha" aria-current={aba === 'linha' ? 'page' : undefined}>Horários</a><a href="#/planejar" aria-current={aba === 'planejar' ? 'page' : undefined}>Planejar</a></nav>;
  const avisos = <>
    {!pacoteVale(p, agora) && <p className="faixa">Os horários são de {p.coletadoEm.split('-').reverse().join('/')} e podem ter mudado.</p>}
    {falhou && <p className="faixa">Sem o ao vivo agora: mostrando os horários de tabela.</p>}
  </>;
  if (aba === 'planejar') return <>{rota[0] === 'acompanhar' ? <Acompanhar p={p} agora={agora} aqui={gps.lugar} /> : <>{viagemAberta() && <a className="em-viagem" href="#/acompanhar">Você tem uma viagem em andamento. Voltar para ela ›</a>}{!pacoteVale(p, agora) && <p className="faixa">Os horários são de {p.coletadoEm.split('-').reverse().join('/')} e podem ter mudado.</p>}<Planejar p={p} agora={agora} aqui={gps.lugar ?? manual} indice={rota[1]} /></>}{abas}</>;
  if (aba === 'linha') return <><Linhas p={p} ctx={ctx} />{abas}</>;
  if (!eu && !foco) return <><main className="corpo">{avisos}<SemLugar estado={gps.estado} tentar={gps.tentar} /></main>{abas}</>;

  return <>
    {!foco && <div className="lugar-topo"><span><small>Paradas perto de</small><b>{nomeLugar ?? 'Onde você está'}</b></span><a href="#/lugar">Trocar lugar</a></div>}
    <div className={'moldura' + (aberto && !foco ? ' aberta' : '')}><Suspense fallback={<div className="mapa" />}>
      <Mapa eu={eu} pinos={(foco ? cartoes : naLista).map(({ parada, cor, n }) => ({ parada, cor, n }))} foco={foco?.parada} outras={foco ? undefined : servidas} aberto={aberto && !foco} tocarParada={(id) => ir(aba, id)} escolhido={!!manual} gps={manual && gps.lugar} {...(foco ? {} : { arrastar: marcar })} />
    </Suspense></div>
    {manual && !foco && <button className="voltar-aqui" onClick={voltarAqui}><i />Voltar para onde estou</button>}
    <main className="corpo">{avisos}
      {foco ? <Detalhe c={foco} porLinha={porLinha} ctx={ctx} filtro={filtro} setFiltro={setFiltro} passa={passaFiltro} />
        : <>
          <div className="linha-topo"><h1>{perto.longe ? 'Paradas mais próximas' : naLista.length === 1 ? `1 parada ${manual ? 'neste lugar' : 'perto de você'}` : `${naLista.length} paradas ${manual ? 'neste lugar' : 'perto de você'}`}</h1><button className="texto so-celular" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar mapa' : 'Abrir mapa'}</button></div>
          {!manual && gps.lugar && gps.lugar.precisao > 150 && <p className="faixa">Sua localização está imprecisa. Se o lugar estiver errado, arraste o mapa ou toque em “Trocar lugar”.</p>}
          <p className="onde">Arraste o mapa para ver outro lugar. Toque numa parada para ver os ônibus.</p>
          <a className="procurar" href="#/linha"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>Ver horários de qualquer linha</a>
          {perto.longe && <p className="faixa">Não há parada a menos de 300 m {manual ? 'deste lugar' : 'de você'}.</p>}
          <BarraSentido filtro={filtro} set={setFiltro} />
          <button className="texto" onClick={() => setPorLinha(!porLinha)}>{porLinha ? 'Ver em ordem de chegada' : 'Juntar os horários por linha'}</button>
          {!naLista.length && <p className="cartao vazio">Nenhum ônibus {filtro ? 'neste sentido ' : ''}nestas paradas.</p>}
          {naLista.map((c) => <section className="cartao parada" key={c.parada.id} style={{ '--c': c.cor } as any}>
            <a className="cabeca" href={`#/parada/${c.parada.id}`}><Cabeca c={c} temLugar /></a>
            <div className="dentro">{porLinha ? <ListaLinhas c={c} ctx={ctx} passa={passaFiltro} /> : <ListaHora c={c} ctx={ctx} passa={passaFiltro} />}</div>
          </section>)}
        </>}
    </main>{abas}
  </>;
}

interface Ctx { p: Pacote; agora: Date; fav: string[]; trocar: (l: string) => void; temLugar: boolean }
interface ListaProps { c: Cartao; ctx: Ctx; passa: (x: PassagemViva) => boolean; tudo?: boolean }

function SemLugar({ estado, tentar }: { estado: string; tentar: () => void }) {
  return <div className="aviso-tela">
    <h1>{estado === 'negado' ? 'O app não tem permissão para ver onde você está' : estado === 'falhou' ? 'Não consegui achar sua localização' : 'Procurando as paradas perto de você…'}</h1>
    <p>{estado === 'negado' ? 'Libere a localização nas configurações do navegador, ou diga em que rua você está.' : estado === 'falhou' ? 'Ligue a localização do celular, ou diga em que rua você está.' : 'Se o celular perguntar, toque em “Permitir”.'}</p>
    <a className="cheio" href="#/lugar">Digitar a rua ou tocar no mapa</a>
    {estado !== 'procurando' && <button className="vazado" onClick={tentar}>Tentar de novo</button>}
  </div>;
}

function Cabeca({ c, temLugar }: { c: Cartao; temLugar: boolean }) {
  const a = aPe(c.metros);
  return <><span className="num">{c.n}</span><b>{c.parada.nome}</b>{temLugar && <span className="ape">{a.minutos} min a pé<br />{a.metros >= 1000 ? (a.metros / 1000).toFixed(1).replace('.', ',') + ' km' : a.metros + ' m'}</span>}</>;
}

function BarraSentido({ filtro, set }: { filtro: Filtro; set: (f: Filtro) => void }) {
  const op: [Filtro, string, string][] = [['', 'Todos', ''], ['bairro', 'Saída bairro', 'vai para o Centro'], ['centro', 'Saída centro', 'vai para o bairro']];
  return <div className="sentido" role="group" aria-label="Qual ônibus você quer?">{op.map(([k, a, t]) => <button key={k} aria-pressed={filtro === k} onClick={() => set(k)}>{a}{t && <small>{t}</small>}</button>)}</div>;
}

/** Está na volta de agora? Então o toque abre o mapa com o ônibus andando; senão, a tabela. */
const naRua = (x: PassagemViva, ctx: Ctx) => !!x.onibus || rodando(ctx.p.viagens[x.viagemId]!, x.saida, ctx.agora);
const destinoDo = (x: PassagemViva, parada: string, ctx: Ctx) => (naRua(x, ctx) ? linkOnibus(x.viagemId, x.saida, parada) : `#/horarios/${x.linha}/${parada}`);
const Codigo = ({ x, parada, ctx }: { x: PassagemViva; parada: string; ctx: Ctx }) => <a className="cod" href={destinoDo(x, parada, ctx)} aria-label={naRua(x, ctx) ? `Ver o ônibus da ${x.linha} no mapa` : `Ver todos os horários da ${x.linha}`}>{x.linha}</a>;
const amanha = (x: PassagemViva, agora: Date) => diaEmCaxias(x.hora) !== diaEmCaxias(agora);
const nomeDaLinha = (p: Pacote, l: string) => p.linhas.find((x) => x.codigo === l)?.nome ?? '';

function Quando({ x, c, ctx }: { x: PassagemViva; c: Cartao; ctx: Ctx }) {
  const min = minutosAte(x.hora, ctx.agora), perto = min <= 20, s = ctx.temLugar ? situacao(min, aPe(c.metros).minutos) : null;
  return <span className="quando">
    {perto && <span className={'min ' + (s ?? 'da')}><b>{min ? `${min} min` : 'agora'}</b>{s && <small>{TEXTO[s]}</small>}</span>}
    <span className="hora-caixa"><span className={'hora' + (perto && s === 'nao' ? ' perdido' : '')}>{hhmm(x.hora)}</span>{amanha(x, ctx.agora) && <small>amanhã</small>}</span>
  </span>;
}

function Item({ x, c, ctx }: { x: PassagemViva; c: Cartao; ctx: Ctx }) {
  const r = rumo(ctx.p.viagens[x.viagemId]!, x.sentido, nomeDaLinha(ctx.p, x.linha));
  return <div className="item"><Estrela l={x.linha} ctx={ctx} /><Codigo x={x} parada={c.parada.id} ctx={ctx} /><a className="toque" href={destinoDo(x, c.parada.id, ctx)}><span className="rumo"><b>{r.titulo}</b><small>{r.vai}</small></span><Quando x={x} c={c} ctx={ctx} /></a>{naRua(x, ctx) && <BotaoOnibus href={destinoDo(x, c.parada.id, ctx)} onibus={x.onibus} />}</div>;
}

/** Todas as linhas juntas, por hora. A próxima de cada favorita vem primeiro. */
function ListaHora({ c, ctx, passa, tudo }: ListaProps) {
  const [mais, setMais] = useState(!!tudo), ate = ctx.agora.getTime() + TRES_H, serve = c.onibus.filter(passa), tres = serve.filter((x) => x.hora.getTime() <= ate);
  if (!tres.length) return <>{serve[0] ? <><p className="secao">Nenhum ônibus nas próximas 3 horas. O próximo é:</p><Item x={serve[0]} c={c} ctx={ctx} /></> : <p className="nota">Nenhum ônibus neste sentido hoje.</p>}</>;
  const favs = ctx.fav.map((l) => tres.find((x) => x.linha === l)).filter((x) => !!x).sort((a, b) => a.hora.getTime() - b.hora.getTime()), resto = tres.filter((x) => !favs.includes(x));
  const it = (x: PassagemViva) => <Item key={x.viagemId + x.saida + x.sentido} x={x} c={c} ctx={ctx} />;
  const ja = resto.filter((x) => minutosAte(x.hora, ctx.agora) <= 20), depois = resto.filter((x) => minutosAte(x.hora, ctx.agora) > 20);
  return <>
    {!mais ? [...favs, ...resto].slice(0, 5).map(it) : <>
      {!!favs.length && <><p className="secao">Favoritas</p>{favs.map(it)}</>}
      {!!ja.length && <><p className="secao">Próximos 20 minutos</p>{ja.map(it)}</>}
      {!!depois.length && <><p className="secao">Mais tarde, até {hhmm(new Date(ate))}</p>{depois.map(it)}</>}</>}
    {tres.length > 5 && <button className="texto mais" aria-expanded={mais} onClick={() => setMais(!mais)}>{mais ? '− Mostrar só os 5 primeiros' : `+ Ver mais ${tres.length - 5} horários`}</button>}
  </>;
}

/** Cada linha com os 3 próximos horários. */
function ListaLinhas({ c, ctx, passa, tudo }: ListaProps) {
  const [mais, setMais] = useState(!!tudo), g = new Map<string, PassagemViva[]>();
  for (const x of c.onibus.filter(passa)) { const k = x.linha + rumo(ctx.p.viagens[x.viagemId]!, x.sentido, '').titulo, a = g.get(k); if (!a) g.set(k, [x]); else if (a.length < 3) a.push(x); }
  const o = [...g.values()].sort((a, b) => +ctx.fav.includes(b[0]!.linha) - +ctx.fav.includes(a[0]!.linha) || a[0]!.hora.getTime() - b[0]!.hora.getTime());
  if (!o.length) return <p className="nota">Nenhum ônibus neste sentido hoje.</p>;
  return <>
    {(mais ? o : o.slice(0, 3)).map((a) => { const x = a[0]!, r = rumo(ctx.p.viagens[x.viagemId]!, x.sentido, nomeDaLinha(ctx.p, x.linha)), rua = a.find((y) => naRua(y, ctx)); return <div className="item linhas" key={x.linha + r.titulo}>
      <Estrela l={x.linha} ctx={ctx} /><Codigo x={x} parada={c.parada.id} ctx={ctx} /><a className="rumo" href={destinoDo(x, c.parada.id, ctx)}><b>{r.titulo}</b><small>{r.vai}</small></a>
      <span className="tres">{a.map((y) => { const m = minutosAte(y.hora, ctx.agora), s = ctx.temLugar && m <= 20 ? situacao(m, aPe(c.metros).minutos) : null; return <a className="hora-caixa" key={y.viagemId + y.saida} href={destinoDo(y, c.parada.id, ctx)}><span className={'hora' + (s === 'nao' ? ' perdido' : '')}>{hhmm(y.hora)}</span><small className={s ?? ''}>{amanha(y, ctx.agora) ? 'amanhã' : m <= 20 ? (m ? `${m} min` : 'agora') : ''}</small>{naRua(y, ctx) && <small className="vivo">no mapa</small>}</a>; })}</span>
      {rua && <BotaoOnibus href={destinoDo(rua, c.parada.id, ctx)} onibus={rua.onibus} extra={rua !== x ? ` (${hhmm(rua.hora)})` : ''} />}
    </div>; })}
    {o.length > 3 && !tudo && <button className="texto mais" aria-expanded={mais} onClick={() => setMais(!mais)}>{mais ? '− Mostrar menos' : `+ ${o.length - 3} ${o.length === 4 ? 'linha' : 'linhas'}`}</button>}
  </>;
}

function Voltar({ para }: { para: string }) { return <button className="voltar" onClick={() => voltar(para)}>← Voltar</button>; }

function Detalhe({ c, porLinha, ctx, filtro, setFiltro, passa }: { c: Cartao; porLinha: boolean; ctx: Ctx; filtro: Filtro; setFiltro: (f: Filtro) => void; passa: (x: PassagemViva) => boolean }) {
  const props = { c, ctx, passa, tudo: true };
  return <><Voltar para="#/parada" /><h1 className="cabeca solta" style={{ '--c': c.cor } as any}><Cabeca c={c} temLugar={ctx.temLugar} /></h1>
    <BarraSentido filtro={filtro} set={setFiltro} /><div className="cartao" style={{ '--c': c.cor } as any}>{porLinha ? <ListaLinhas {...props} /> : <ListaHora {...props} />}</div></>;
}

function EscolherLugar({ p, eu, escolhido, servidas, gps, usar, usarGps }: { p: Pacote; eu: Lugar | null; escolhido: boolean; servidas: Parada[]; gps: string; usar: (l: Lugar & { nome: string }) => void; usarGps: () => void }) {
  const base = useLugares(p, true);
  return <main className="corpo inteiro"><Voltar para="#/parada" /><h1>Ver paradas de que lugar?</h1>
    <CampoLugar rotulo="Digite ou fale o bairro, a rua ou um lugar conhecido" dica="Ex.: Desvio Rizzo" valor="" base={base} escolher={usar} focar />
    <p className="onde">Ou arraste o mapa e toque no lugar:</p><div className="moldura solta rota"><Suspense fallback={<div className="mapa" />}>
      <Mapa eu={eu} escolhido={escolhido} outras={servidas} tocarParada={(id) => ir('parada', id)} tocarMapa={(l) => usar({ ...l, nome: '' })} /></Suspense></div>
    <button className="vazado" onClick={usarGps}>{gps === 'ok' ? 'Usar a minha localização' : 'Tentar pela minha localização'}</button></main>;
}

const TIPOS: TipoDia[] = ['util', 'sabado', 'domingo', 'feriado'];
function Horarios({ p, agora, codigo, paradaId, dia, eu }: { p: Pacote; agora: Date; codigo: string; paradaId?: string; dia: string; eu: Lugar | null }) {
  const parada = paradaId ? p.paradas[paradaId] : undefined, [naParada, setNaParada] = useState(!!parada), [tipo, setTipo] = useState<TipoDia>(tipoDoDia(dia));
  const t = useMemo(() => tabelaDaLinha(p, codigo, naParada ? paradaId : undefined), [p, codigo, paradaId, naParada]);
  if (!t) return <main className="corpo inteiro"><Voltar para="#/linha" /><h1>Linha não encontrada</h1></main>;
  const h = (b: (typeof t.blocos)[number], d: TipoDia) => b.colunas.find((c) => c.tipo === d)!.horarios, roda = (d: TipoDia) => t.blocos.some((b) => h(b, d).length);
  const botao = (on: boolean, texto: string, f: () => void, trava = false): ReactNode => <button key={texto} disabled={trava} aria-pressed={on} onClick={f}>{texto}{trava && <small>não passa</small>}</button>;
  const seg = (agora.getTime() / 1000 - 10_800) % 86_400, hoje = tipo === tipoDoDia(dia);
  /** Parada desta linha mais perto da pessoa; no ponto final não se embarca. */
  const pertinho = (b: (typeof t.blocos)[number]) => eu && !(naParada && parada) ? [...new Set(b.trajetos.flatMap((j) => j.ids.slice(0, -1)))].map((id) => ({ q: p.paradas[id]!, m: distancia(eu, p.paradas[id]!) })).filter((x) => x.m <= 600).sort((a, c) => a.m - c.m)[0]?.q : undefined;
  return <main className="corpo inteiro"><Voltar para="#/linha" /><h1 className="titulo-linha"><span className="cod">{t.codigo}</span>{t.nome}</h1>
    {parada && <div className="sentido dois" role="group" aria-label="Horários de onde?">{botao(naParada, 'Nesta parada', () => setNaParada(true))}{botao(!naParada, 'No ponto inicial', () => setNaParada(false))}</div>}
    <p className="onde">{naParada && parada ? <>Hora em que passa em <b>{parada.nome}</b></> : 'Hora em que sai do ponto inicial'}, pela tabela de {t.coletadoEm.split('-').reverse().join('/')}.</p>
    <div className="sentido quatro" role="group" aria-label="Que dia?">{TIPOS.map((d) => botao(d === tipo, NOME_DIA[d], () => setTipo(d), !roda(d)))}</div>
    {!roda(tipo) && <p className="cartao vazio">Escolha um dos dias em que a {codigo} passa aqui.</p>}
    {t.blocos.filter((b) => h(b, tipo).length).map((b) => { const prox = hoje ? proximoDeHoje(p, codigo, h(b, tipo), dia, seg) : null, x = prox === null ? undefined : h(b, tipo)[prox], perto = pertinho(b); return <section className="cartao" key={b.titulo + b.saidaDe}><h2>{b.titulo}</h2>
      {x ? <p className="proximo">Próximo <b>{x.hora}</b>{(() => { const m = Math.max(0, Math.floor((((+x.hora.slice(0, 2) * 60 + +x.hora.slice(3)) * 60 - seg + 86_400) % 86_400) / 60)); return m < 60 ? `em ${m} min` : ''; })()}</p> : prox !== null && <p className="proximo">Hoje não tem mais. O último foi <b>{h(b, tipo).at(-1)!.hora}</b></p>}
      <div className="grade">{h(b, tipo).map((x, i) => hoje && rodando(p.viagens[x.viagemId]!, x.saida, agora) ? <a className="hora rodando" key={i} href={linkOnibus(x.viagemId, x.saida, naParada ? paradaId : undefined)} aria-label={`${x.hora}, na rua agora: ver no mapa`}>{x.hora}</a> : <span className={'hora' + (prox === null || i > prox ? '' : i === prox ? ' prox' : ' foi')} key={i}>{x.hora}</span>)}</div>
      {hoje && h(b, tipo).some((x) => rodando(p.viagens[x.viagemId]!, x.saida, agora)) && <p className="nota"><span className="hora rodando">12:00</span> Está na rua agora: toque na hora para ver no mapa.</p>}
      {perto && <a className="vazado" href={`#/horarios/${codigo}/${perto.id}`}>Que horas passa perto de mim<small>{perto.nome}</small></a>}
      <details><summary>Ver a hora em outra parada</summary>{b.trajetos.map((j) => <div key={j.nome}><p className="secao">{j.nome}</p><ol>{j.paradas.map((n, i) => <li key={i}>{i < j.paradas.length - 1 ? <a href={`#/horarios/${codigo}/${j.ids[i]}`}>{n}</a> : n}</li>)}</ol></div>)}</details></section>; })}</main>;
}
