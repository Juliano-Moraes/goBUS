import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Pacote, Parada } from '../dados/tipos.ts';
import type { Vivo } from '../regras/aovivo.ts';
import { avancar, COMECO, proximoPasso, situacaoDaViagem, type Andamento } from '../regras/acompanhar.ts';
import { entender } from '../regras/fala.ts';
import { buscarLugares, type LugarNome } from '../regras/lugares.ts';
import { diaEmCaxias } from '../regras/passagens.ts';
import { distancia, type Lugar } from '../regras/perto.ts';
import { planejar, precoDe, type DeOnibus, type Opcao, type Passo, type Ponto, type Rota, type Selo } from '../regras/rota.ts';
import { TARIFAS, type Forma } from '../regras/tarifas.ts';
import { decodificar, recorte } from '../regras/trajeto.ts';
import { CampoLugar, useLugares } from './CampoLugar.tsx';
import { hhmm, inicio, ir, rumo, useVivo, useLargo } from './dados.ts';
import { comecar, comoAvisa, programar, quandoAvisa, useProgramada, ViagemProgramada } from './Lembrete.tsx';
import type { Pino, Ponta, Traco } from './Mapa.tsx';
import { rodando } from '../regras/onibus.ts';
import { BotaoOnibus, linkOnibus } from './Onibus.tsx';
import { proximoOnibus, usePartida } from './Partida.tsx';
import { falar, Microfone } from './voz.tsx';
const Mapa = lazy(() => import('./Mapa.tsx'));

const SELO: Record<Selo, string> = { melhor: 'Melhor opção', rapido: 'Chega primeiro', barato: 'Mais barato', menosAPe: 'Menos caminhada' }, CORES = ['#b0175a', '#b84700', '#6a1b9a'];
const hm = (s: number) => hhmm(new Date(s * 1000)), reais = (v: number) => 'R$ ' + v.toFixed(2).replace('.', ',');
const dist = (m: number) => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : m + ' m'), dura = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const ler = <T,>(k: string, p: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? p; } catch { return p; } };
const guardar = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: segue sem guardar */ } };
const nomeLinha = (p: Pacote, l: string) => p.linhas.find((x) => x.codigo === l)?.nome ?? '';
const rumoDo = (p: Pacote, x: DeOnibus) => { const v = p.viagens[x.viagemId]!; return rumo(v, v.paradas[x.emb]![2], nomeLinha(p, x.linha)); };

export function tracosDe(p: Pacote, r: Rota): Traco[] {
  let n = 0;
  return r.passos.map((x) => {
    if (x.tipo === 'pe') return { coords: [[x.de.lng, x.de.lat], [x.ate.lng, x.ate.lat]], cor: '#1a73e8', aPe: true };
    const v = p.viagens[x.viagemId]!;
    return { coords: recorte(decodificar(v.trajeto), x.de, x.ate, v.paradas.slice(x.emb, x.des + 1).map((q) => p.paradas[q[0]]!)), cor: CORES[n++ % 3]!, aPe: false };
  });
}

/** Previsto de tabela e, quando a fonte responde, o real de cada ônibus da rota. */
interface Real { embarque: number; desembarque: number; onibus?: string }
export function reais_(r: Rota, dados: Record<string, Vivo[] | null>): (Real | null)[] {
  return r.passos.map((x) => {
    const v = x.tipo === 'onibus' && dados[x.de.id]?.find((d) => d.viagemId === x.viagemId && d.saida === ((x.saida % 86_400) + 86_400) % 86_400);
    if (!v || x.tipo !== 'onibus') return null;
    const meia = Date.parse(diaEmCaxias(new Date(x.inicio * 1000)) + 'T00:00:00-03:00') / 1000, emb = [-86_400, 0, 86_400].map((d) => meia + d + v.seg).sort((a, b) => Math.abs(a - x.inicio) - Math.abs(b - x.inicio))[0]!;
    return Math.abs(emb - x.inicio) > 7200 ? null : { embarque: emb, desembarque: x.fim + emb - x.inicio, ...(v.onibus ? { onibus: v.onibus } : {}) };
  });
}
const embarques = (r?: Rota) => (r ? [...new Set(r.passos.flatMap((x) => (x.tipo === 'onibus' ? [x.de.id] : [])))] : []);
/** A troca seguinte ao passo `i` ficou sem tempo por causa de atraso? */
function trocaPerdida(r: Rota, rs: (Real | null)[], i: number): boolean {
  const a = rs[i], k = r.passos.findIndex((x, j) => j > i && x.tipo === 'onibus');
  if (!a || k < 0) return false;
  const pe = r.passos.slice(i + 1, k).reduce((s, x) => s + x.fim - x.inicio, 0);
  return a.desembarque + pe > (rs[k]?.embarque ?? r.passos[k]!.inicio);
}

/** `todas`: a pessoa não disse como paga, então mostra do menor ao maior valor possível. */
function Preco({ r, todas }: { r: Rota; todas?: boolean }) {
  const c = r.custo, t = FORMAS.map(([f]) => precoDe(r.passos, f).total), a = Math.min(...t), b = Math.max(...t);
  if (todas && a !== b) return <span className="preco"><b>{reais(a)} a {reais(b).slice(3)}</b><small className="conforme">conforme o pagamento</small></span>;
  return <span className="preco"><b>{c.total ? reais(c.total) : 'Grátis'}</b>
    {c.distrital > 0 && c.distrital < c.total ? <small>distrital {reais(c.distrital)} + urbana {reais(c.total - c.distrital)}, sem contar integração</small> : c.distrital > 0 ? <small>tarifa distrital</small> : c.integrou ? <small>com integração</small> : null}
    {c.confirmar && <small>confirme o valor desta distrital</small>}</span>;
}
const Selos = ({ s }: { s: Selo[] }) => <p className="selos">{s.map((x) => <span key={x}>{SELO[x]}</span>)}</p>;

const FORMAS = Object.entries(TARIFAS.formas) as [Forma, (typeof TARIFAS.formas)[Forma]][];
const formaGuardada = (): Forma | null => { const f = ler<Forma | null>('forma', null); return f && TARIFAS.formas[f] ? f : null; };
/** O valor muda conforme o pagamento: pergunta uma vez, lembra, e deixa trocar. */
function Pagamento({ forma, abrir, escolher }: { forma: Forma | null; abrir: () => void; escolher?: (f: Forma) => void }) {
  if (!escolher && forma) return <p className="pagando">Pagando com <b>{TARIFAS.formas[forma].nome}</b> <button className="texto" onClick={abrir}>Trocar</button></p>;
  if (!escolher) return <p className="pagando">Valor exato? Diga como vai pagar <button className="texto" onClick={abrir}>Escolher</button></p>;
  return <fieldset className="pagar"><legend>Como você vai pagar?</legend><div className="sentido dois">{FORMAS.map(([c, f]) => <button key={c} aria-pressed={c === forma} onClick={() => escolher?.(c)}>{f.nome}<small>urbana {reais(f.valor)}</small></button>)}</div></fieldset>;
}

interface Props { p: Pacote; agora: Date; aqui: Lugar | null; indice?: string }
/** O trajeto digitado: trocar de tela não perde. */
const trajeto: { de: Ponto | null; para: Ponto | null; hora: string } = { de: null, para: null, hora: '' };
const Voltar = ({ f = inicio }: { f?: () => void }) => <button className="voltar" onClick={f}>← Voltar</button>;
export function Planejar({ p, agora, aqui, indice }: Props) {
  const base = useLugares(p, true);
  const [de, setDe] = useState<Ponto | null>(trajeto.de), [para, setPara] = useState<Ponto | null>(trajeto.para), [alt, setAlt] = useState<{ de: LugarNome[]; para: LugarNome[] }>({ de: [], para: [] });
  const /** vazio = sair agora */ [hora, setHora] = useState(trajeto.hora), [forma, setForma] = useState<Forma | null>(formaGuardada), [trocaForma, setTrocaForma] = useState(false);
  const [aviso, setAviso] = useState(''), [ops, setOps] = useState<Opcao[] | null>(null), [calc, setCalc] = useState(false), [parte, setParte] = useState(0), /** celular: com o resultado na tela, o formulário vira uma linha */ [editar, setEditar] = useState(false), [vez, setVez] = useState(0);
  Object.assign(trajeto, { de, para, hora });
  const pendente = useRef<string | null>(null), falou = useRef(false);
  const origem: Ponto | null = de ?? (aqui && { ...aqui, nome: 'Minha localização' });

  const aplicar = (frase: string) => {
    const e = entender(frase), acha = (t: string | null) => (t ? buscarLugares(t, base, 4) : []), a = acha(e.de), b = acha(e.para), falta: string[] = [];
    if (e.de && !a.length) falta.push(`Não achei “${e.de}”.`);
    if (e.para && !b.length) falta.push(`Não achei “${e.para}”.`);
    if (!e.para) falta.push('Para onde você quer ir?');
    if (e.de || !de) setDe(a[0] ?? null);
    if (b[0]) setPara(b[0]);
    const outros = (l: LugarNome[]) => l.slice(1).filter((x) => distancia(x, l[0]!) > 600); // vizinho do mesmo nome não é dúvida
    setEditar(outros(a).length + outros(b).length > 0); setAlt({ de: outros(a), para: outros(b) }); setAviso(falta.join(' '));
    if (falta.length) falar(falta.join(' ')); else if (b[0]) { falou.current = true; falar(`${a[0] ? `De ${a[0].nome}` : 'De onde você está'} para ${b[0].nome}.`); }
  };
  // falou antes de a lista de lugares chegar: guarda a frase e tenta quando chegar
  const ouvi = (f: string) => { if (base.length <= Object.keys(p.paradas).length) { pendente.current = f; setAviso('Só um instante…'); } else aplicar(f); };
  useEffect(() => { if (pendente.current && base.length > Object.keys(p.paradas).length) { const f = pendente.current; pendente.current = null; aplicar(f); } }, [base]);

  const k = (l: Ponto | null) => l && `${l.lat.toFixed(3)},${l.lng.toFixed(3)}`;
  useEffect(() => {
    setOps(null);
    if (!origem || !para ) { setCalc(false); return; }
    setCalc(true);
    const t = setTimeout(() => { // deixa a tela mostrar "Calculando" antes
      const ja = Date.now() / 1000;
      let q = !hora ? ja : Date.parse(`${diaEmCaxias(new Date())}T${hora}:00-03:00`) / 1000;
      if (q < ja - 60) q += 86_400; // hora que já passou: amanhã
      const l = planejar(p, origem, para, q, forma ?? 'cartao');
      // sem a forma de pagamento, "mais barato" só vale se for em todas
      if (!forma) for (const o of l) if (!FORMAS.every(([c]) => l.every((x) => precoDe(x.passos, c).total >= precoDe(o.passos, c).total))) o.selos = o.selos.filter((x) => x !== 'barato');
      setParte(q); setOps(l); setCalc(false);
    }, 40);
    return () => clearTimeout(t);
  }, [p, k(origem), k(para), hora, forma, vez]);

  const largo = useLargo(), achou = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (ops?.length && falou.current) { falou.current = false; achou.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, [ops]);
  const op = indice !== undefined ? ops?.[+indice] : undefined, mostrada = op ?? ops?.[0], tracos = useMemo(() => (mostrada ? tracosDe(p, mostrada) : []), [p, mostrada]);
  const { dados } = useVivo(embarques(op));
  // no passo a passo, só o que a pessoa vai usar: onde pega cada ônibus e onde desce
  const pinos = useMemo((): Pino[] => { const o = op?.passos.filter((x) => x.tipo === 'onibus') ?? []; return [...o.map((x, i) => ({ parada: x.de, cor: CORES[i % 3]!, n: String(i + 1), rotulo: `Pegue ${x.linha}` })), ...(o.length ? [{ parada: o.at(-1)!.ate, cor: '#17211d', n: '↓', rotulo: 'Desça aqui' }] : [])]; }, [op]);
  const pontas: Ponta[] = [...(origem ? [{ ...origem, letra: 'A', ...(de ? { mover: (l: Lugar) => setDe({ ...l, nome: de.nome }) } : {}) }] : []), ...(para ? [{ ...para, letra: 'B', mover: (l: Lugar) => setPara({ ...l, nome: para.nome }) }] : [])];
  const mapa = <div className={'moldura' + (op ? '' : ' solta rota')}><Suspense fallback={<div className="mapa" />}><Mapa pontas={pontas} tracos={tracos} pinos={pinos} semRaio /></Suspense></div>;

  if (op) return <>{mapa}<main className="corpo"><button className="voltar" onClick={() => ir('planejar')}>← Outras opções</button><Detalhe p={p} op={op} agora={agora} dados={dados} para={para!} /></main></>;
  const passou = ops?.length && !hora && ops[0]!.passos.some((x) => x.tipo === 'onibus' && x.inicio < agora.getTime() / 1000);
  const trocar = (l: LugarNome[], usar: (x: LugarNome) => void) => l.length > 0 && <p className="outros">Não é esse? {l.map((x, i) => <button key={i} onClick={() => usar(x)}>{x.nome}</button>)}</p>;
  const enxuto = !largo && !!ops?.length && !editar;
  return <main className="corpo inteiro planejar"><ViagemProgramada />{enxuto ? <div className="topo-linha"><Voltar /><button className="trajeto" onClick={() => setEditar(true)}><span><i><small>De</small> {origem?.nome}</i><i><small>Para</small> {para?.nome}</i></span><b>Alterar</b></button></div> : <>
    <div className="topo-linha"><Voltar /><h1>Para onde você vai?</h1></div>
    <Microfone grande rotulo="Falar o meu trajeto" pergunta="De onde você sai, e para onde quer ir?" ouvi={ouvi} />
    {!para && <p className="onde">Exemplo: “Estou saindo do Desvio Rizzo e quero ir para o Estádio Alfredo Jaconi”. Vale bairro, rua, parada ou ponto conhecido.</p>}
    {aviso && <p className="faixa" role="status">{aviso}</p>}
    <CampoLugar rotulo="De onde você sai" dica={aqui ? 'Minha localização' : 'Bairro, rua ou lugar'} valor={de?.nome ?? ''} base={base} escolher={(l) => { setEditar(false); setDe(l); setAlt((a) => ({ ...a, de: [] })); }} aqui={de && aqui ? () => setDe(null) : undefined} />
    {trocar(alt.de, (x) => { setEditar(false); setDe(x); setAlt((a) => ({ ...a, de: [] })); })}
    <CampoLugar rotulo="Para onde você vai" dica="Bairro, rua ou lugar" valor={para?.nome ?? ''} base={base} escolher={(l) => { setEditar(false); setPara(l); setAviso(''); setAlt((a) => ({ ...a, para: [] })); }} />
    {trocar(alt.para, (x) => { setEditar(false); setPara(x); setAlt((a) => ({ ...a, para: [] })); })}
    <div className="partida"><label className="campo">Horário de partida<input type="time" value={hora || hhmm(agora)} onChange={(e) => setHora(e.target.value)} /></label><button aria-pressed={!hora} onClick={() => setHora('')}>Agora</button></div>
    {!largo && editar && !!ops?.length && <button className="cheio" onClick={() => { setEditar(false); scrollTo(0, 0); }}>{ops.length === 1 ? 'Ver a opção' : `Ver as ${ops.length} opções`}</button>}</>}
    {!origem && para && <p className="faixa">Diga de onde você sai, ou libere a localização.</p>}
    {calc && <p className="cartao vazio" role="status">Procurando o melhor caminho…</p>}
    {ops && !ops.length && <p className="cartao vazio">Não achei ônibus para esse trajeto nas próximas horas. Tente outro horário ou um lugar próximo.</p>}
    {!!passou && <button className="vazado" onClick={() => setVez(vez + 1)}>Atualizar: um ônibus já passou</button>}
    {!!ops?.length && ops.every((o) => o.metros >= 2000) && <p className="faixa">Neste horário só achei caminho com bastante caminhada. Veja se outro horário serve melhor.</p>}
    {!!ops?.length && <h2 ref={achou}>{hora ? `Saindo ${diaEmCaxias(new Date(parte * 1000)) !== diaEmCaxias(agora) ? 'amanhã ' : ''}às ${hm(parte)}` : 'Saindo agora'}: {ops.length === 1 ? '1 opção' : `${ops.length} opções`}</h2>}
    {!!ops?.length && <Pagamento forma={forma} abrir={() => setTrocaForma(true)} escolher={trocaForma ? (f) => { setForma(f); guardar('forma', f); setTrocaForma(false); } : undefined} />}
    {ops?.map((o, i) => <button className="cartao opcao" key={i} onClick={() => ir('planejar', String(i))}>
      {(ops.length === 1 || !!o.selos.length) && <Selos s={ops.length === 1 ? ['melhor'] : o.selos} />}
      <span className="opcao-topo"><b className="grande-n">{dura(o.fim - o.inicio)}<small>de viagem</small></b><span>sai {hm(o.inicio)}<br />chega {hm(o.fim)}</span><Preco r={o} todas={!forma} /></span>
      <span className="caminho">{o.passos.map((x, j) => x.tipo === 'pe' ? <span key={j} className="a-pe">{dist(x.metros)} a pé</span> : <span key={j} className="cod" style={{ background: CORES[o.passos.slice(0, j).filter((y) => y.tipo === 'onibus').length % 3] }}>{x.linha}</span>)}</span>
      <span className="rodape">{o.onibus === 0 ? 'Só caminhada' : o.onibus === 1 ? '1 ônibus' : `${o.onibus} ônibus`} · {dist(o.metros)} a pé <b>Ver passo a passo ›</b></span>
    </button>)}
    {para && !enxuto && <p className="onde">Para acertar o lugar exato, arraste o ponto {de ? 'A ou B' : 'B'} no mapa.</p>}{((para && !enxuto) || largo) && mapa}
  </main>;
}

function Detalhe({ p, op, agora, dados, para }: { p: Pacote; op: Opcao; agora: Date; dados: Record<string, Vivo[] | null>; para: Ponto }) {
  const rs = reais_(op, dados), prog = useProgramada(), marcada = !!prog && prog.rota.inicio === op.inicio && prog.rota.fim === op.fim;
  let n = 0;
  return <><Selos s={op.selos} /><div className="opcao-topo"><b className="grande-n">{dura(op.fim - op.inicio)}<small>de viagem</small></b><span>sai {hm(op.inicio)}<br />chega {hm(op.fim)}</span><Preco r={op} todas={!formaGuardada()} /></div>
    <button className="cheio" onClick={() => comecar(op, para)}>Começar e me acompanhar</button>
    {marcada ? <p className="programada"><b>Viagem programada: saia às {hm(op.inicio)}</b><small>{quandoAvisa(op.inicio)}. {comoAvisa(prog)}</small></p>
      : op.inicio > agora.getTime() / 1000 + 60 && <button className="vazado" onClick={() => programar(op, para)}>Programar viagem<small>{quandoAvisa(op.inicio)}</small></button>}
    <ol className="passos">{op.passos.map((x, i) => <PassoItem key={i} p={p} x={x} real={rs[i] ?? null} cor={x.tipo === 'onibus' ? CORES[n++ % 3]! : '#1a73e8'} perdida={trocaPerdida(op, rs, i)} ultimo={i === op.passos.length - 1} agora={agora} />)}</ol>
    {op.onibus > 0 && <table className="precos"><caption>Quanto custa em cada pagamento</caption><tbody>{FORMAS.map(([c, f]) => <tr key={c}><th scope="row">{f.nome}</th><td>{reais(precoDe(op.passos, c).total)}</td></tr>)}</tbody></table>}
    <p className="nota">A distância a pé é aproximada. “Real” é o ônibus que já está na rua; “estimado” é o que ainda não saiu.</p></>;
}

function PassoItem({ p, x, real, cor, perdida, ultimo, agora }: { p: Pacote; x: Passo; real: Real | null; cor: string; perdida: boolean; ultimo: boolean; agora: Date }) {
  if (x.tipo === 'pe') return <li style={{ '--c': cor } as any}><b>Ande {dist(x.metros)}</b> até {ultimo ? <b>{x.ateNome}</b> : <>a parada <b>{x.ateNome}</b></>}<small>{x.fim - x.inicio < 60 ? 'menos de 1 min' : dura(x.fim - x.inicio)} a pé</small></li>;
  const r = rumoDo(p, x), n = x.des - x.emb, saida = ((x.saida % 86_400) + 86_400) % 86_400, chega = real?.embarque ?? x.inicio, naRua = chega * 1000 > agora.getTime() && chega * 1000 - agora.getTime() < 3 * 36e5 && (!!real?.onibus || rodando(p.viagens[x.viagemId]!, saida, agora));
  return <li style={{ '--c': cor } as any}><b>Pegue a linha <span className="cod" style={{ background: cor }}>{x.linha}</span></b><small>{r.titulo}, {r.vai}</small>
    <p>Embarque: <b>{x.de.nome}</b><small className="horas">previsto {hm(x.inicio)}{real && <b className={real.embarque - x.inicio > 180 ? 'corra' : 'da'}> · {real.onibus ? 'real' : 'estimado'} {hm(real.embarque)}</b>}</small></p>{naRua && <BotaoOnibus href={linkOnibus(x.viagemId, saida, x.de.id)} onibus={real?.onibus} />}
    <p>Desembarque: <b>{x.ate.nome}</b><small className="horas">previsto {hm(x.fim)}{real && <b className={real.embarque - x.inicio > 180 ? 'corra' : 'da'}> · {real.onibus ? 'real' : 'estimado'} {hm(real.desembarque)}</b>} · {n === 1 ? 'na 1ª parada' : `depois de ${n} paradas`}</small></p>
    {perdida && <p className="faixa">Este ônibus está atrasado: você pode perder a troca.</p>}</li>;
}

interface Viagem { rota: Rota; a: Andamento; para: Ponto; em: number; /** ônibus que já avisei que saíram */ saiu?: string[] }
export const viagemAberta = (): Viagem | null => { const v = ler<Viagem | null>('viagem', null); return v && Date.now() - v.em < 6 * 36e5 && Array.isArray(v.rota?.passos) ? v : null; };

/** Acompanha a viagem: muda de passo pela localização, ou pelo botão quando o GPS falha. */
export function Acompanhar({ p, agora, aqui }: { p: Pacote; agora: Date; aqui: (Lugar & { precisao: number }) | null }) {
  const [v, setV] = useState(viagemAberta), [voz, setVoz] = useState(() => ler('voz', true)), [refaz, setRefaz] = useState('');
  const mudar = (a: Andamento) => setV((x) => { if (!x || x.a === a) return x; const n = { ...x, a }; guardar('viagem', n); return n; });
  useEffect(() => { if (v && aqui && aqui.precisao <= 100) mudar(avancar(p, v.rota, v.a, aqui)); }, [p, aqui, v]);
  useEffect(() => { // tela acesa durante a viagem
    let trava: any; const pedir = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((t: any) => (trava = t)).catch(() => {}); };
    pedir(); document.addEventListener('visibilitychange', pedir);
    return () => { document.removeEventListener('visibilitychange', pedir); trava?.release(); };
  }, []);
  const { dados } = useVivo(embarques(v?.rota)), tracos = useMemo(() => (v ? tracosDe(p, v.rota) : []), [p, v?.rota]);
  const s = v && situacaoDaViagem(v.rota, v.a, aqui), x = v?.rota.passos[v.a.passo], rs = v ? reais_(v.rota, dados) : [], real = v ? rs[v.a.passo] ?? null : null, seg = agora.getTime() / 1000;
  const emb = x?.tipo === 'onibus' ? real?.embarque ?? x.inicio : 0, min = Math.max(0, Math.floor((emb - seg) / 60));
  const espera = x?.tipo === 'onibus' && !v!.a.dentro && emb - seg < 40 * 60 ? x : undefined;
  const prox = v ? proximoOnibus(v.rota, v.a.passo, v.a.dentro) : undefined, partida = usePartida(prox, agora, v?.saiu ?? [], (c) => setV((y) => { if (!y) return y; const n = { ...y, saiu: [...(y.saiu ?? []), c] }; guardar('viagem', n); return n; }), voz), bus = espera ? partida.v : null;
  const caminho = useMemo(() => (espera ? decodificar(p.viagens[espera.viagemId]!.trajeto) : []), [p, espera?.viagemId]);
  const ultimo = !!v && v.a.passo === v.rota.passos.length - 1;
  const texto = !s || !v ? '' : s.fase === 'chegou' ? 'Você chegou!' : x!.tipo === 'pe' ? `Ande até ${ultimo ? '' : 'a parada '}${x!.ateNome}` : x!.tipo !== 'onibus' ? ''
    : s.fase === 'esperando' ? `Espere a linha ${x!.linha}` : s.fase === 'desca' ? 'Prepare-se para descer' : `Fique no ônibus ${x!.linha}`;
  const falado = !x || !s ? texto : x.tipo === 'pe' ? `${texto}. São ${s.metros} metros.` : s.fase === 'esperando' ? `${texto} na parada ${x.de.nome}.` : `${texto}. Sua parada é ${x.ate.nome}.`;
  const antes = useRef('');
  useEffect(() => { const c = `${v?.a.passo}${s?.fase}`; if (!v || antes.current === c) return; antes.current = c; navigator.vibrate?.(s?.fase === 'desca' ? [400, 150, 400, 150, 400] : 200); if (voz) falar(falado); }, [v?.a.passo, s?.fase]);
  const encerrar = () => { guardar('viagem', null); window.speechSynthesis?.cancel(); ir('planejar'); };
  const refazer = () => {
    if (!v || !aqui) { setRefaz('Preciso da sua localização para refazer o caminho.'); return; }
    const n = planejar(p, { ...aqui, nome: 'Minha localização' }, v.para, Date.now() / 1000, formaGuardada() ?? 'cartao')[0];
    if (!n) { setRefaz('Não achei outro ônibus agora.'); return; }
    const novo = { ...v, rota: n, a: COMECO, em: Date.now() };
    antes.current = ''; setRefaz(''); guardar('viagem', novo); setV(novo);
  };
  if (!v || !s) return <main className="corpo inteiro"><Voltar /><div className="aviso-tela"><h1>Nenhuma viagem em andamento</h1><p>Escolha o caminho e toque em “Começar”.</p><a className="cheio" href="#/planejar">Planejar</a></div></main>;
  const perdeu = s.fase === 'esperando' && seg > emb + 180, alvo: Lugar = !x ? v.para : x.tipo === 'pe' ? x.ate : s.fase === 'esperando' ? x.de : x.ate;
  return <><div className="moldura"><Suspense fallback={<div className="mapa" />}><Mapa eu={aqui} semRaio tracos={tracos} pontas={[{ ...v.para, letra: 'B' }]} enquadrar={[...(aqui ? [aqui] : []), alvo, ...(bus ? [bus] : [])]} quadro={`${v.a.passo}${v.a.dentro}${!!bus}${v.a.dentro ? aqui?.lat : ''}`} onibus={bus && espera ? { lat: bus.lat, lng: bus.lng, rotulo: espera.linha, caminho } : undefined} /></Suspense></div>
    <main className="corpo"><Voltar />
      <section className={'agora' + (s.fase === 'desca' ? ' alerta' : '')} aria-live="assertive"><h1>{texto}</h1>
        {x?.tipo === 'pe' && <p><b className="grande-n">{dist(s.metros)}</b></p>}
        {x?.tipo === 'onibus' && s.fase === 'esperando' && <><p><b className="grande-n">{perdeu ? 'Já devia ter passado' : min ? `${min} min` : 'Chegando'}</b> {!perdeu && `às ${hm(emb)}`}</p><p>Parada <b>{x.de.nome}</b><br />{rumoDo(p, x).titulo}, {rumoDo(p, x).vai}{real?.onibus && <><br />Ônibus previsto: <b>{real.onibus}</b></>}</p></>}
        {x?.tipo === 'onibus' && (s.fase === 'noOnibus' || s.fase === 'desca') && <p>Desça em <b>{x.ate.nome}</b><br />{s.faltam <= 1 ? 'É a próxima parada.' : `Faltam ${s.faltam} paradas.`}</p>}
        {s.fase === 'chegou' && <p>{v.para.nome}</p>}</section>
      {partida.estado && !(partida.estado === 'passou' && x === prox) && <p className={'partiu ' + partida.estado} role="status">{partida.texto}{partida.estado === 'saiu' && <> Chega na sua parada às <b>{hm(partida.chega)}</b>.</>}</p>}
      {!aqui && s.fase !== 'chegou' && <p className="faixa">Sem a sua localização, toque no botão a cada passo.</p>}{refaz && <p className="faixa" role="status">{refaz}</p>}
      {v.a.dentro && trocaPerdida(v.rota, rs, v.a.passo) && <p className="faixa">Este ônibus está atrasado: você pode perder a troca. Ao descer, toque em “Refazer daqui”.</p>}
      {s.fase === 'chegou' ? <button className="cheio" onClick={encerrar}>Terminar</button> : <>
        <button className="cheio" onClick={() => mudar(x?.tipo === 'onibus' && !v.a.dentro ? { ...v.a, dentro: true, indice: x.emb } : proximoPasso(v.a))}>{x?.tipo === 'pe' ? 'Já cheguei' : v.a.dentro ? 'Já desci' : 'Já entrei no ônibus'}</button>
        <button className="vazado" onClick={refazer}>{perdeu ? 'Perdi o ônibus: refazer daqui' : 'Refazer daqui'}</button>
        <h2>Próximos passos</h2><ol className="passos">{v.rota.passos.slice(v.a.passo + 1).map((y, i) => <li key={i} style={{ '--c': y.tipo === 'pe' ? '#1a73e8' : '#17211d' } as any}>{y.tipo === 'pe' ? <>Ande {dist(y.metros)} até <b>{y.ateNome}</b></> : <>Pegue a <b>{y.linha}</b> às {hm(rs[v.a.passo + 1 + i]?.embarque ?? y.inicio)} em <b>{y.de.nome}</b>. Desça em <b>{y.ate.nome}</b></>}</li>)}<li style={{ '--c': '#0b6b4f' } as any}>Chegada: <b>{v.para.nome}</b></li></ol></>}
      <div className="linha-topo"><button className="texto" aria-pressed={voz} onClick={() => { guardar('voz', !voz); setVoz(!voz); if (voz) window.speechSynthesis?.cancel(); }}>Avisos falados: {voz ? 'ligados' : 'desligados'}</button><button className="texto" onClick={encerrar}>Encerrar</button></div>
      <p className="nota">Deixe esta tela aberta: com o celular bloqueado, o navegador para de acompanhar.</p>
    </main></>;
}
