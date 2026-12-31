import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Pacote, Parada } from '../dados/tipos.ts';
import type { PassagemViva } from '../regras/aovivo.ts';
import { linhasPorParada } from '../regras/busca.ts';
import { tipoDoDia } from '../regras/calendario.ts';
import { diaEmCaxias, pacoteVale } from '../regras/passagens.ts';
import { aPe, distancia, minutosAte, paradasPerto, RAIO, situacao, type Lugar } from '../regras/perto.ts';
import { hhmm, ir, proximos, rumo, useAgora, useFavoritas, useGps, usePacote, useRota, useVivo, inicio, acompanhado, tabelaAberta, trocarPara, useLargo, useTela } from './dados.ts';
import { CENTRO } from '../regras/cidade.ts';
import { bairroPerto } from '../regras/lugares.ts';
import { CampoLugar, useLugares } from './CampoLugar.tsx';
import { BotaoAmpliar, BotaoOnibus, linkOnibus, Onibus } from './Onibus.tsx';
import { desdeASaida, rodando } from '../regras/onibus.ts';
import { Horarios } from './Horarios.tsx';
import { Lembrete } from './Lembrete.tsx';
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
  return <><Telas p={p} /><Lembrete /></>;
}

function Telas({ p }: { p: Pacote }) {
  const agora = useAgora(), rota = useRota(), gpsBruto = useGps(rota[0] === 'acompanhar' ? 8 : 30), { fav, trocar } = useFavoritas();
  // longe de qualquer parada de Caxias: o app começa pelo Centro
  const longeDaqui = useMemo(() => !!gpsBruto.lugar && !Object.values(p.paradas).some((q) => distancia(q, gpsBruto.lugar!) < 5000), [p, gpsBruto.lugar]), gps = longeDaqui ? { ...gpsBruto, lugar: null } : gpsBruto, largo = useLargo();
  const [escolha, setManual] = useState<(Lugar & { nome: string }) | null>(null), manual = escolha ?? (longeDaqui ? CENTRO : null), [digitou, setDigitou] = useState(false), base = useLugares(p, !!manual || digitou), [filtro, setFiltro] = useState<Filtro>(''), [aberto, setAberto] = useState(false);
  // celular: começa na versão simples; a escolha fica guardada no aparelho
  const [simples, setSimples] = useState(() => { try { return localStorage.getItem('versao') !== 'detalhada'; } catch { return true; } }), [amplo, setAmplo] = useState(false);
  const trocarVersao = () => { setSimples(!simples); setFiltro(''); try { localStorage.setItem('versao', simples ? 'detalhada' : 'simples'); } catch { /* sem guardar */ } };
  const [porLinha, setPorLinha] = useState(false), /** ônibus aberto pela tabela da aba Horários */ daTabela = rota[0] === 'onibus' && !!rota[4], aba = rota[0] === 'linha' || rota[0] === 'horarios' || daTabela ? 'linha' : rota[0] === 'planejar' || rota[0] === 'acompanhar' ? 'planejar' : 'parada', eu: Lugar | null = manual ?? gps.lugar;
  const emFoco = (rota[0] === 'parada' && !!rota[1]) || (rota[0] === 'onibus' && !daTabela);
  useEffect(() => { if (emFoco) acompanhado.guardar(location.hash); else if (rota[0] === 'parada') acompanhado.guardar(null); }, [rota]);
  const antes = useRef('');
  if (antes.current !== rota.join('/')) { // antes de desenhar: a tela de horários já precisa saber de onde a pessoa veio
    const [de] = antes.current.split('/'), hash = location.hash;
    if (rota[0] === 'horarios' && hash !== tabelaAberta.hash) { if (de !== 'horarios') tabelaAberta.dePerto = de === 'parada' || (de === 'onibus' && !antes.current.split('/')[4]); tabelaAberta.hash = hash; }
    if (rota[0] === 'linha') tabelaAberta.hash = '';
    antes.current = rota.join('/');
  }
  // o ônibus já terminou a volta há mais de meia hora: não há mais o que acompanhar
  const guardado = emFoco ? null : acompanhado.ler(), g = guardado?.replace(/^#\//, '').split('/').map(decodeURIComponent), vgG = g?.[0] === 'onibus' ? p.viagens[g[1]!] : undefined;
  const velho = g?.[0] === 'onibus' ? !vgG || desdeASaida(Number(g[2]), agora) > vgG.paradas.at(-1)![1] + 1800 : !!g && !p.paradas[g[1]!];
  useEffect(() => { if (velho) acompanhado.guardar(null); }, [velho]);
  const linkPerto = guardado && !velho ? guardado : '#/parada', linkPlanejar = rota[0] !== 'acompanhar' && viagemAberta() ? '#/acompanhar' : '#/planejar';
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
  // com uma parada aberta, arrastar também procura: volta para a lista, já com as paradas do lugar novo
  const marcar = (l: Lugar) => { setManual({ ...l, nome: '' }); if (idTela) ir('parada'); }, nomeLugar = manual && (manual.nome || bairroPerto(manual, base) || 'Lugar marcado no mapa');
  const voltarAqui = () => { setManual(null); if (!gps.lugar) gps.tentar(); };
  const ctx: Ctx = { p, agora, fav, trocar, temLugar: !!eu };

  if (escolhendo) return <EscolherLugar p={p} eu={eu} escolhido={!!manual} servidas={servidas} gps={gps.estado} ondeEstou={gps.lugar} usar={(l) => { setManual(l); setAberto(false); ir('parada'); }} usarGps={() => { setManual(null); gps.tentar(); ir('parada'); }} />;

  const abas = <nav className="abas" aria-label="Telas"><a href={linkPerto} aria-current={aba === 'parada' ? 'page' : undefined}>Perto de mim</a><a href={aba !== 'linha' && tabelaAberta.hash ? tabelaAberta.hash : '#/linha'} aria-current={aba === 'linha' ? 'page' : undefined}>Horários</a><a href={linkPlanejar} aria-current={aba === 'planejar' ? 'page' : undefined}>Planejar</a></nav>;
  if (rota[0] === 'horarios' && rota[1]) return <><Horarios key={rota[1]} eu={eu} escolhido={!!manual} p={p} agora={agora} codigo={rota[1]} paradaId={rota[2] === 'perto' ? undefined : rota[2]} perto={rota[2] === 'perto' ? rota[3] : undefined} dia={dia} />{abas}</>;
  if (rota[0] === 'onibus' && rota[1]) return <><Onibus key={rota.join('/')} simples={simples} p={p} agora={agora} viagemId={rota[1]} saida={Number(rota[2])} paradaId={rota[3] === '-' ? undefined : rota[3]} dia={rota[4]} eu={eu} escolhido={!!manual} gps={gps.lugar} />{abas}</>;
  const avisos = <>
    {!pacoteVale(p, agora) && <p className="faixa">Os horários são de {p.coletadoEm.split('-').reverse().join('/')} e podem ter mudado.</p>}
    {longeDaqui && !escolha && <p className="faixa">Você está fora de Caxias do Sul. Mostrando o Centro.</p>}
    {falhou && <p className="faixa">Sem o ao vivo agora: mostrando os horários de tabela.</p>}
  </>;
  if (aba === 'planejar') return <>{rota[0] === 'acompanhar' ? <Acompanhar p={p} agora={agora} aqui={gps.lugar} /> : <>{viagemAberta() && <a className="em-viagem" href="#/acompanhar">Você tem uma viagem em andamento. Voltar para ela ›</a>}{!pacoteVale(p, agora) && <p className="faixa">Os horários são de {p.coletadoEm.split('-').reverse().join('/')} e podem ter mudado.</p>}<Planejar p={p} agora={agora} aqui={gps.lugar ?? manual} indice={rota[1]} /></>}{abas}</>;
  if (aba === 'linha') return <><Linhas p={p} ctx={ctx} agora={agora} />{abas}</>;
  if (!eu && !foco) return <><main className="corpo">{avisos}<SemLugar estado={gps.estado} tentar={gps.tentar} /></main>{abas}</>;

  const naTela = foco ?? (largo ? undefined : naLista[0]), abrir = (id: string) => { setAmplo(false); (largo || !idTela ? ir : trocarPara)('parada', id); };
  return <>
    <div className="lugar-topo"><CampoLugar rotulo={manual ? 'Perto de' : 'Perto de onde você está'} dica="Digite outra rua ou lugar" valor={nomeLugar ?? ''} base={base} botao="Trocar" aoFocar={() => setDigitou(true)}
      escolher={(l) => { setManual(l); setAberto(false); if (idTela) ir('parada'); }} aqui={escolha && !longeDaqui ? () => { voltarAqui(); if (idTela) ir('parada'); } : undefined} /></div>
    <div className={'moldura' + (aberto && !foco ? ' aberta' : '')}>{!largo && <BotaoAmpliar amplo={amplo} set={setAmplo} />}{!largo && !amplo && (idTela || escolha) && <button className="voltar-mapa" onClick={() => { if (idTela) ir('parada'); else voltarAqui(); }}>← Voltar</button>}<Suspense fallback={<div className="mapa" />}>
      <Mapa eu={eu} pinos={cartoes.filter((c) => c === foco || naLista.includes(c)).map((c) => ({ parada: c.parada, cor: c.cor, n: c.n, ...(c === naTela && { rotulo: c.parada.nome }) }))} foco={foco?.parada} outras={servidas} nomeVoce meuLocal={longeDaqui ? undefined : voltarAqui} aberto={aberto && !foco} tocarParada={abrir} escolhido={!!manual} gps={manual && gps.lugar} arrastar={marcar} />
    </Suspense></div>
    {!largo ? <main className={'corpo bolso' + (amplo ? ' amplo' : '')}>{avisos}{simples ? <Simples key={naTela?.parada.id} cartoes={naLista} c={naTela} ctx={ctx} abrir={abrir} trocarVersao={trocarVersao} /> : <Bolso trocarVersao={trocarVersao} key={(naTela?.parada.id ?? '') + filtro + porLinha} cartoes={naLista} c={naTela} longe={perto.longe} ctx={ctx} filtro={filtro} setFiltro={setFiltro} porLinha={porLinha} setPorLinha={setPorLinha} passa={passaFiltro} abrir={abrir} />}</main>
    : <main className="corpo">{avisos}
      {foco ? <Detalhe c={foco} porLinha={porLinha} ctx={ctx} filtro={filtro} setFiltro={setFiltro} passa={passaFiltro} />
        : <>
          <div className="linha-topo"><h1>{perto.longe ? 'Paradas mais próximas' : naLista.length === 1 ? `1 parada ${manual ? 'neste lugar' : 'perto de você'}` : `${naLista.length} paradas ${manual ? 'neste lugar' : 'perto de você'}`}</h1><button className="texto so-celular" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar mapa' : 'Abrir mapa'}</button></div>
          {!manual && gps.lugar && gps.lugar.precisao > 150 && <p className="faixa">Sua localização está imprecisa. Se o lugar estiver errado, arraste o mapa ou digite a rua lá em cima.</p>}
          <p className="onde">Arraste o mapa para ver outro lugar. Toque numa parada para ver os ônibus.</p>
          <a className="procurar" href="#/linha"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>Ver horários de qualquer linha</a>
          {perto.longe && <p className="faixa">Não há parada a menos de {RAIO} m {manual ? 'deste lugar' : 'de você'}.</p>}
          <BarraSentido filtro={filtro} set={setFiltro} />
          <button className="texto" onClick={() => setPorLinha(!porLinha)}>{porLinha ? 'Ver em ordem de chegada' : 'Juntar os horários por linha'}</button>
          {!naLista.length && <p className="cartao vazio">Nenhum ônibus {filtro ? 'neste sentido ' : ''}nestas paradas.</p>}
          {naLista.map((c) => <section className="cartao parada" key={c.parada.id} style={{ '--c': c.cor } as any}>
            <a className="cabeca" href={`#/parada/${c.parada.id}`}><Cabeca c={c} temLugar /></a>
            <div className="dentro">{porLinha ? <ListaLinhas c={c} ctx={ctx} passa={passaFiltro} /> : <ListaHora c={c} ctx={ctx} passa={passaFiltro} />}</div>
          </section>)}
        </>}
    </main>}{abas}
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

function Quando({ x, c, ctx, mapa }: { x: PassagemViva; c: Cartao; ctx: Ctx; mapa?: boolean }) {
  const min = minutosAte(x.hora, ctx.agora), perto = min <= 20, s = ctx.temLugar ? situacao(min, aPe(c.metros).minutos) : null;
  return <span className="quando">
    {perto && <span className={'min ' + (s ?? 'da')}><b>{min ? `${min} min` : 'agora'}</b>{s && <small>{TEXTO[s]}</small>}</span>}
    <span className="hora-caixa"><span className={'hora' + (perto && s === 'nao' ? ' perdido' : '')}>{hhmm(x.hora)}</span>{amanha(x, ctx.agora) ? <small>amanhã</small> : mapa && <small className="vivo">no mapa</small>}</span>
  </span>;
}

function Item({ x, c, ctx, bolso }: { x: PassagemViva; c: Cartao; ctx: Ctx; /** celular: a linha inteira é o botão */ bolso?: boolean }) {
  const r = rumo(ctx.p.viagens[x.viagemId]!, x.sentido, nomeDaLinha(ctx.p, x.linha));
  return <div className="item"><Estrela l={x.linha} ctx={ctx} /><Codigo x={x} parada={c.parada.id} ctx={ctx} /><a className="toque" href={destinoDo(x, c.parada.id, ctx)}><span className="rumo"><b>{r.titulo}</b><small>{r.vai}</small></span><Quando x={x} c={c} ctx={ctx} mapa={bolso && naRua(x, ctx)} /></a>{!bolso && naRua(x, ctx) && <BotaoOnibus href={destinoDo(x, c.parada.id, ctx)} onibus={x.onibus} />}</div>;
}

/** Até 3 horas, com a próxima de cada favorita na frente. */
function emOrdem(serve: PassagemViva[], ctx: Ctx) {
  const ate = ctx.agora.getTime() + TRES_H, tres = serve.filter((x) => x.hora.getTime() <= ate);
  const favs = ctx.fav.map((l) => tres.find((x) => x.linha === l)).filter((x) => !!x).sort((a, b) => a.hora.getTime() - b.hora.getTime());
  return { ate, tres, favs, resto: tres.filter((x) => !favs.includes(x)) };
}
/** Todas as linhas juntas, por hora. A próxima de cada favorita vem primeiro. */
function ListaHora({ c, ctx, passa, tudo }: ListaProps) {
  const [mais, setMais] = useState(!!tudo), serve = c.onibus.filter(passa), { ate, tres, favs, resto } = emOrdem(serve, ctx);
  if (!tres.length) return <>{serve[0] ? <><p className="secao">Nenhum ônibus nas próximas 3 horas. O próximo é:</p><Item x={serve[0]} c={c} ctx={ctx} /></> : <p className="nota">Nenhum ônibus neste sentido hoje.</p>}</>;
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
const grupos = (c: Cartao, ctx: Ctx, passa: ListaProps['passa']) => {
  const g = new Map<string, PassagemViva[]>();
  for (const x of c.onibus.filter(passa)) { const k = x.linha + rumo(ctx.p.viagens[x.viagemId]!, x.sentido, '').titulo, a = g.get(k); if (!a) g.set(k, [x]); else if (a.length < 3) a.push(x); }
  return [...g.values()].sort((a, b) => +ctx.fav.includes(b[0]!.linha) - +ctx.fav.includes(a[0]!.linha) || a[0]!.hora.getTime() - b[0]!.hora.getTime());
};
function ListaLinhas({ c, ctx, passa, tudo, pagina }: ListaProps & { /** celular: só este pedaço da lista */ pagina?: [number, number] }) {
  const [mais, setMais] = useState(!!tudo), o = grupos(c, ctx, passa);
  if (!o.length) return <p className="nota">Nenhum ônibus neste sentido hoje.</p>;
  return <>
    {(pagina ? o.slice(...pagina) : mais ? o : o.slice(0, 3)).map((a) => { const x = a[0]!, r = rumo(ctx.p.viagens[x.viagemId]!, x.sentido, nomeDaLinha(ctx.p, x.linha)), rua = a.find((y) => naRua(y, ctx)); return <div className="item linhas" key={x.linha + r.titulo}>
      <Estrela l={x.linha} ctx={ctx} /><Codigo x={x} parada={c.parada.id} ctx={ctx} /><a className="rumo" href={destinoDo(x, c.parada.id, ctx)}><b>{r.titulo}</b><small>{r.vai}</small></a>
      <span className="tres">{a.map((y) => { const m = minutosAte(y.hora, ctx.agora), s = ctx.temLugar && m <= 20 ? situacao(m, aPe(c.metros).minutos) : null; return <a className="hora-caixa" key={y.viagemId + y.saida} href={destinoDo(y, c.parada.id, ctx)}><span className={'hora' + (s === 'nao' ? ' perdido' : '')}>{hhmm(y.hora)}</span><small className={s ?? ''}>{amanha(y, ctx.agora) ? 'amanhã' : m <= 20 ? (m ? `${m} min` : 'agora') : ''}</small>{naRua(y, ctx) && <small className="vivo">no mapa</small>}</a>; })}</span>
      {rua && !pagina && <BotaoOnibus href={destinoDo(rua, c.parada.id, ctx)} onibus={rua.onibus} extra={rua !== x ? ` (${hhmm(rua.hora)})` : ''} />}
    </div>; })}
    {o.length > 3 && !tudo && !pagina && <button className="texto mais" aria-expanded={mais} onClick={() => setMais(!mais)}>{mais ? '− Mostrar menos' : `+ ${o.length - 3} ${o.length === 4 ? 'linha' : 'linhas'}`}</button>}
  </>;
}

interface BolsoProps extends Omit<ListaProps, 'c' | 'tudo'> { trocarVersao: () => void; cartoes: Cartao[]; c?: Cartao; longe: boolean; filtro: Filtro; setFiltro: (f: Filtro) => void; porLinha: boolean; setPorLinha: (x: boolean) => void; abrir: (id: string) => void }
/** Celular: tudo numa tela, sem rolar. Uma parada por vez; os números trocam de parada e "Antes" e "Depois" trocam os horários. */
function Bolso({ trocarVersao, cartoes, c, longe, ctx, passa, filtro, setFiltro, porLinha, setPorLinha, abrir }: BolsoProps) {
  const baixa = useTela('(max-height:679px)'), alta = useTela('(min-height:800px)'), [de, setDe] = useState(0), n = porLinha ? (alta ? 3 : 2) : baixa ? 3 : alta ? 5 : 4;
  const serve = c?.onibus.filter(passa) ?? [], { favs, resto } = emOrdem(serve, ctx), lista = favs.length + resto.length ? [...favs, ...resto] : serve.slice(0, 1), total = !c ? 0 : porLinha ? grupos(c, ctx, passa).length : lista.length, a = c && aPe(c.metros);
  const op: [string, boolean, () => void][] = [['Todos', !filtro, () => setFiltro('')], ['Saída bairro', filtro === 'bairro', () => setFiltro('bairro')], ['Saída centro', filtro === 'centro', () => setFiltro('centro')], ['Juntar por linha', porLinha, () => setPorLinha(!porLinha)]];
  return <>
    <div className="bolinhas" role="group" aria-label="Escolha a parada">{cartoes.map((x) => <button key={x.parada.id} aria-pressed={x === c} aria-label={`Parada ${x.n}, ${x.parada.nome}, ${aPe(x.metros).metros} metros a pé`} style={{ '--c': x.cor } as any} onClick={() => abrir(x.parada.id)}><b>{x.n}</b>{ctx.temLugar && <small>{(aPe(x.metros).metros >= 1000 ? (aPe(x.metros).metros / 1000).toFixed(1).replace('.', ',') + ' km' : aPe(x.metros).metros + ' m')}<br />a pé</small>}</button>)}</div>
    <div className="sentido quatro" role="group" aria-label="Qual ônibus você quer?">{op.map(([t, on, f]) => <button key={t} aria-pressed={on} onClick={f}>{t}</button>)}</div>
    {!c ? <p className="cartao vazio">Nenhum ônibus {filtro ? 'neste sentido ' : ''}nestas paradas.</p> : <section className="cartao" style={{ '--c': c.cor } as any}>
      <div className="cab-h"><h1>{c.parada.nome}{ctx.temLugar && <small>Caminhada: {a!.metros >= 1000 ? (a!.metros / 1000).toFixed(1).replace('.', ',') + ' km' : a!.metros + ' m'}, {a!.minutos} min{longe && ' · não há parada mais perto'}</small>}</h1>
        {total > n && <div className="paginas"><button disabled={!de} onClick={() => setDe(Math.max(0, de - n))} aria-label="Ônibus de antes">‹ Antes</button><button disabled={de + n >= total} onClick={() => setDe(de + n)} aria-label="Ônibus de depois">Depois ›</button></div>}</div>
      <div className="fileiras" style={{ height: n * (porLinha ? 106 : 54) }}>
        {!total ? <p className="nota">Nenhum ônibus neste sentido hoje.</p> : porLinha ? <ListaLinhas c={c} ctx={ctx} passa={passa} pagina={[de, de + n]} /> : <>{!favs.length && !resto.length && <p className="nota">Nenhum ônibus nas próximas 3 horas. O próximo é:</p>}{lista.slice(de, de + n).map((x) => <Item key={x.viagemId + x.saida + x.sentido} x={x} c={c} ctx={ctx} bolso />)}</>}
      </div></section>}
    <button className="texto versao" onClick={trocarVersao}>Mudar para a versão simples</button>
  </>;
}

const metrosOuKm = (m: number) => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : m + ' m');
/** Celular, versão simples: a parada, para onde vai o ônibus e a que horas passa, em letra grande. Tocar mostra o ônibus andando. */
function Simples({ cartoes, c, ctx, abrir, trocarVersao }: { cartoes: Cartao[]; c?: Cartao; ctx: Ctx; abrir: (id: string) => void; trocarVersao: () => void }) {
  const baixa = useTela('(max-height:679px)'), n = baixa ? 2 : 3, [de, setDe] = useState(0);
  const { tres } = emOrdem(c?.onibus ?? [], ctx), lista = tres.length ? tres : (c?.onibus.slice(0, 1) ?? []), outra = cartoes[(cartoes.findIndex((x) => x === c) + 1) % cartoes.length];
  return <>
    {!c ? <p className="cartao vazio">Nenhum ônibus nestas paradas.</p> : <section className="cartao simples" style={{ '--c': c.cor } as any}>
      <div className="cab-h"><h1>{c.parada.nome}{ctx.temLugar && <small>{metrosOuKm(aPe(c.metros).metros)} a pé</small>}</h1>{outra && outra !== c && <div className="paginas"><button onClick={() => abrir(outra.parada.id)}>Outra parada ›</button></div>}</div>
      {!lista.length && <p className="nota">Nenhum ônibus nesta parada hoje.</p>}
      {lista.slice(de, de + n).map((x) => { const min = minutosAte(x.hora, ctx.agora), nao = min <= 20 && ctx.temLugar && situacao(min, aPe(c.metros).minutos) === 'nao', r = rumo(ctx.p.viagens[x.viagemId]!, x.sentido, nomeDaLinha(ctx.p, x.linha)); return <a className="grandao" key={x.viagemId + x.saida + x.sentido} href={destinoDo(x, c.parada.id, ctx)}>
        <span className="cod">{x.linha}</span><span className="vai"><b>{r.vai}</b>{nao ? <small className="nao">não dá tempo de chegar a pé</small> : naRua(x, ctx) && <small>ver o ônibus no mapa ›</small>}</span>
        <span className="passa"><b>{hhmm(x.hora)}</b><small>{amanha(x, ctx.agora) ? 'amanhã' : min <= 60 ? (min ? `em ${min} min` : 'agora') : ''}</small></span></a>; })}
    </section>}
    <div className="rodape-simples">{de > 0 && <button className="texto" onClick={() => setDe(0)}>‹ Primeiros</button>}{de + n < lista.length && <button className="texto" onClick={() => setDe(de + n)}>Mais horários ›</button>}<button className="texto" onClick={trocarVersao}>Versão detalhada</button></div>
  </>;
}

const Voltar = () => <button className="voltar" onClick={inicio}>← Voltar ao início</button>;

function Detalhe({ c, porLinha, ctx, filtro, setFiltro, passa }: { c: Cartao; porLinha: boolean; ctx: Ctx; filtro: Filtro; setFiltro: (f: Filtro) => void; passa: (x: PassagemViva) => boolean }) {
  const props = { c, ctx, passa, tudo: true };
  return <><Voltar /><h1 className="cabeca solta" style={{ '--c': c.cor } as any}><Cabeca c={c} temLugar={ctx.temLugar} /></h1>
    <BarraSentido filtro={filtro} set={setFiltro} /><div className="cartao" style={{ '--c': c.cor } as any}>{porLinha ? <ListaLinhas {...props} /> : <ListaHora {...props} />}</div></>;
}

function EscolherLugar({ p, eu, escolhido, servidas, gps, ondeEstou, usar, usarGps }: { p: Pacote; eu: Lugar | null; escolhido: boolean; servidas: Parada[]; gps: string; ondeEstou: Lugar | null; usar: (l: Lugar & { nome: string }) => void; usarGps: () => void }) {
  const base = useLugares(p, true);
  return <main className="corpo inteiro"><Voltar /><h1>Ver paradas de que lugar?</h1>
    <CampoLugar rotulo="Digite ou fale o bairro, a rua ou um lugar conhecido" dica="Ex.: Desvio Rizzo" valor="" base={base} escolher={usar} focar />
    <p className="onde">Ou arraste o mapa e toque no lugar:</p><div className="moldura solta rota"><Suspense fallback={<div className="mapa" />}>
      <Mapa eu={eu} escolhido={escolhido} gps={escolhido ? ondeEstou : null} nomeVoce outras={servidas} tocarParada={(id) => ir('parada', id)} tocarMapa={(l) => usar({ ...l, nome: '' })} /></Suspense></div>
    <button className="vazado" onClick={usarGps}>{gps === 'ok' ? 'Usar a minha localização' : 'Tentar pela minha localização'}</button></main>;
}
