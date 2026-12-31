import * as ml from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import trabalhador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import type { Parada } from '../dados/tipos.ts';
import { LIMITE, mapaPreso } from '../regras/cidade.ts';
import { distancia, RAIO, type Lugar } from '../regras/perto.ts';
import { recorte, type Coord } from '../regras/trajeto.ts';
ml.setWorkerUrl(trabalhador);

export interface Pino { parada: Parada; cor: string; n: string; /** texto sempre à vista em cima da parada */ rotulo?: string }
export interface Ponta extends Lugar { letra: string; nome: string; mover?: (l: Lugar) => void }
export interface Traco { coords: Coord[]; cor: string; aPe: boolean; /** parte da linha que não interessa agora */ fraco?: boolean }
interface Props {
  eu?: Lugar | null; pinos?: Pino[]; foco?: Parada; /** todas as paradas, sempre à vista */ outras?: Parada[]; aberto?: boolean; tocarParada?: (id: string) => void; tocarMapa?: (l: Lugar) => void;
  /** `eu` foi escolhido, não é o GPS */ escolhido?: boolean; /** onde a pessoa está de verdade, quando `eu` é um lugar escolhido */ gps?: Lugar | null; /** arrastou o mapa: o meio dele é o novo lugar */ arrastar?: (l: Lugar) => void; pontas?: Ponta[]; tracos?: Traco[]; /** mostra só estes pontos */ enquadrar?: Lugar[]; /** só reenquadra quando este valor muda */ quadro?: string; semRaio?: boolean; /** escreve "Você" no ponto azul */ nomeVoce?: boolean; /** botão "Voltar para o meu local", quando o mapa está em outro lugar */ meuLocal?: () => void;
  /** paradas do trajeto do ônibus */ paradas?: (Parada & { passou: boolean; i?: number })[]; /** tocou numa parada do trajeto: posição dela na viagem */ tocarTrajeto?: (i: number) => void; /** parada em destaque, com o nome à vista */ marcada?: Parada; onibus?: { lat: number; lng: number; rotulo: string; caminho: Coord[]; /** posição da tabela, não do GPS */ previsto?: boolean };
}
const CENTRO: [number, number] = [-51.1794, -29.168];
const pontos = (ps: Parada[]) => ({ type: 'FeatureCollection' as const, features: ps.map((q) => ({ type: 'Feature' as const, properties: { id: q.id }, geometry: { type: 'Point' as const, coordinates: [q.lng, q.lat] } })) });
const riscos = (ts: Traco[]) => ({ type: 'FeatureCollection' as const, features: ts.map((t) => ({ type: 'Feature' as const, properties: { cor: t.cor, pe: t.aPe, fraco: !!t.fraco }, geometry: { type: 'LineString' as const, coordinates: t.coords } })) });
/** Azul: em volta de onde a pessoa está. Laranja: em volta do lugar escolhido. */
const AZUL = '#1a73e8', LARANJA = '#d84300';
const volta = (c: Lugar, m = RAIO): Coord[] => Array.from({ length: 65 }, (_, i) => { const a = (i / 32) * Math.PI; return [c.lng + (m / 111_195 / Math.cos((c.lat * Math.PI) / 180)) * Math.cos(a), c.lat + (m / 111_195) * Math.sin(a)]; });
const circulos = (cs: [Lugar | null, string][]) => ({ type: 'FeatureCollection' as const, features: cs.flatMap(([c, cor]) => (c ? [{ type: 'Feature' as const, properties: { cor }, geometry: { type: 'Polygon' as const, coordinates: [volta(c)] } }] : [])) });
const NADA: never[] = [];
const doTrajeto = (ps: (Parada & { passou: boolean; i?: number })[]) => ({ type: 'FeatureCollection' as const, features: ps.map((q) => ({ type: 'Feature' as const, properties: { passou: q.passou, i: q.i ?? -1 }, geometry: { type: 'Point' as const, coordinates: [q.lng, q.lat] } })) });
/** Caminho pela rua entre duas posições do ônibus; se não der para seguir o trajeto, vai reto. */
function caminhoEntre(cs: Coord[], a: Coord, b: Coord): Coord[] {
  const d = (x: Coord, y: Coord) => (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2, r = recorte(cs, { lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }, []), n = (x: Coord[]) => x.slice(1).reduce((s, c, i) => s + Math.sqrt(d(c, x[i]!)), 0);
  return r.length > 1 && d(r[0]!, a) < 1e-6 && d(r.at(-1)!, b) < 1e-6 && n(r) < 3 * Math.sqrt(d(a, b)) + 0.002 ? [a, ...r.slice(1, -1), b] : [a, b];
}

export default function Mapa(props: Props) {
  const { eu = null, pinos = NADA, foco, outras = NADA, aberto = false, pontas = NADA, tracos = NADA, enquadrar, semRaio, gps = null, paradas = NADA, onibus } = props;
  const caixa = useRef<HTMLDivElement>(null), mapa = useRef<ml.Map>(null), acao = useRef(props), arrastou = useRef(false), doMapa = useRef(''), [pronto, setPronto] = useState(false), [fora, setFora] = useState(false), praMim = useRef(false), euDoQuadro = useRef('');
  const eueu = props.escolhido ? gps : eu, escolha = props.escolhido ? eu : null, euRef = useRef(eueu);
  euRef.current = eueu;
  const conferir = () => { const m = mapa.current, l = euRef.current; setFora(!!m && !!l && !m.getBounds().contains([l.lng, l.lat])); };
  acao.current = props;
  useEffect(() => {
    const m = new ml.Map({ container: caixa.current!, style: 'https://tiles.openfreemap.org/styles/bright', center: CENTRO, zoom: 14, maxZoom: 18, ...(mapaPreso.caixa ? { maxBounds: mapaPreso.caixa } : {}), dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true } });
    mapa.current = m;
    m.touchZoomRotate.disableRotation();
    // computador: mapa e lista ficam lado a lado, então a rodinha sobre o mapa dá zoom. Em tela estreita ela rola a página
    const larga = matchMedia('(min-width:900px)'), rodinha = () => { if (larga.matches) m.scrollZoom.enable(); else m.scrollZoom.disable(); };
    rodinha(); larga.addEventListener('change', rodinha);
    if (matchMedia('(pointer:fine)').matches) m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-left');
    m.on('load', () => {
      caixa.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'); // créditos ficam no botão "i"
      // fora de Caxias fica apagado
      m.addSource('fora', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-54, -31], [-48, -31], [-48, -27], [-54, -27], [-54, -31]], LIMITE] } } });
      m.addLayer({ id: 'fora', type: 'fill', source: 'fora', paint: { 'fill-color': '#cfd6d2', 'fill-opacity': 0.8 } });
      m.addSource('raio', { type: 'geojson', data: circulos([]) });
      m.addLayer({ id: 'raio-dentro', type: 'fill', source: 'raio', paint: { 'fill-color': ['get', 'cor'], 'fill-opacity': 0.08 } });
      m.addLayer({ id: 'raio', type: 'line', source: 'raio', paint: { 'line-color': ['get', 'cor'], 'line-width': 2.5, 'line-dasharray': [2, 2] } });
      m.addSource('tracos', { type: 'geojson', data: riscos([]) });
      m.addLayer({ id: 'onibus', type: 'line', source: 'tracos', filter: ['!', ['get', 'pe']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'cor'], 'line-width': ['case', ['get', 'fraco'], 4, 8], 'line-opacity': ['case', ['get', 'fraco'], 0.3, 0.9] } });
      m.addLayer({ id: 'pe', type: 'line', source: 'tracos', filter: ['get', 'pe'], paint: { 'line-color': '#1a73e8', 'line-width': 4, 'line-dasharray': [1, 1.2] } });
      m.addSource('paradas', { type: 'geojson', data: doTrajeto([]) });
      m.addLayer({ id: 'paradas', type: 'circle', source: 'paradas', minzoom: 9, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 2, 12, 3.5, 16, 7], 'circle-color': ['case', ['get', 'passou'], '#dfe5e1', '#fff'], 'circle-stroke-color': ['case', ['get', 'passou'], '#98a39d', '#0b6b4f'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 13, 3] } });
      m.addSource('outras', { type: 'geojson', data: pontos([]) });
      m.addLayer({ id: 'outras', type: 'circle', source: 'outras', minzoom: 10.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, 1.5, 13, 4, 16, 9], 'circle-color': '#0b6b4f', 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 14, 2] } });
      setPronto(true);
    });
    // arrastar com o dedo: uma mira marca o meio do mapa e, ao parar, as paradas passam a ser as dali
    let andando = false, de = m.getCenter();
    m.on('dragstart', () => { if (acao.current.arrastar) { andando = true; de = m.getCenter(); caixa.current?.classList.add('mirando'); } else doMapa.current = ''; });
    m.on('moveend', () => {
      conferir();
      if (!andando) return;
      andando = false; caixa.current?.classList.remove('mirando');
      const c = m.getCenter(), l = { lat: c.lat, lng: c.lng }, a = acao.current;
      if (!a.arrastar || (!a.escolhido && a.eu && distancia(a.eu, l) < 80)) return; // esbarrão não troca o lugar
      if (a.foco) { const x = m.project(de), y = m.project(c); if (Math.hypot(x.x - y.x, x.y - y.y) < 40) return; } // nem fecha a parada aberta
      doMapa.current = `${l.lat},${l.lng}`; a.arrastar(l);
    });
    m.on('click', (e) => {
      // área de toque de 44 px em volta do dedo; escolhe a parada mais próxima do toque
      const a = acao.current, d = 22, f = a.tocarParada && m.getLayer('outras') ? m.queryRenderedFeatures([[e.point.x - d, e.point.y - d], [e.point.x + d, e.point.y + d]], { layers: ['outras'] }) : [];
      const id = f.map((x) => a.outras?.find((q) => q.id === x.properties.id)).filter((q) => !!q).sort((x, y) => distancia(x, e.lngLat) - distancia(y, e.lngLat))[0]?.id;
      // a mesma parada pode aparecer duas vezes na viagem: vale a que o ônibus ainda vai fazer
      const t = a.tocarTrajeto && m.getLayer('paradas') ? m.queryRenderedFeatures([[e.point.x - d, e.point.y - d], [e.point.x + d, e.point.y + d]], { layers: ['paradas'] }) : [];
      const doTrecho = t.map((x) => a.paradas?.find((q) => q.i === x.properties.i)).filter((q) => !!q).sort((x, y) => distancia(x, e.lngLat) - distancia(y, e.lngLat) || Number(x.passou) - Number(y.passou) || x.i! - y.i!)[0];
      if (id) a.tocarParada!(id);
      else if (doTrecho) a.tocarTrajeto!(doTrecho.i!);
      else if (a.tocarMapa) { doMapa.current = `${e.lngLat.lat},${e.lngLat.lng}`; a.tocarMapa({ lat: e.lngLat.lat, lng: e.lngLat.lng }); }
    });
    // mapa baixinho (celular): sem os nomes em cima dos pinos, que não caberiam; o número já liga com a lista
    const ro = new ResizeObserver(() => { m.resize(); caixa.current?.classList.toggle('baixinho', caixa.current.clientHeight < 230); });
    ro.observe(caixa.current!);
    return () => { larga.removeEventListener('change', rodinha); ro.disconnect(); m.remove(); };
  }, []);

  // "i" na beirada do círculo: explica o que ele é
  const [explica, setExplica] = useState(false), meio = semRaio ? null : escolha ?? eueu, corMeio = escolha ? LARANJA : AZUL;
  useEffect(() => {
    if (!meio) { setExplica(false); return; }
    const e = document.createElement('button'), [lng, lat] = volta(meio)[0]!;
    e.className = 'info-raio'; e.textContent = 'i'; e.style.setProperty('--c', corMeio); e.setAttribute('aria-label', 'O que é este círculo?');
    e.onclick = (ev) => { ev.stopPropagation(); setExplica((x) => !x); };
    const k = new ml.Marker({ element: e }).setLngLat([lng, lat]).addTo(mapa.current!);
    return () => { k.remove(); };
  }, [meio?.lat, meio?.lng, corMeio]);

  const chave = pinos.map((p) => p.parada.id + p.cor + (p.rotulo ? '*' : '')).join() + (foco?.id ?? ''), chavePontas = pontas.map((p) => `${p.letra}${p.lat},${p.lng}`).join();
  useEffect(() => {
    if (!eu) return;
    const e = document.createElement('div');
    e.className = props.escolhido ? 'alvo' : 'eu'; e.title = props.escolhido ? 'Lugar escolhido' : 'Você está aqui';
    if (props.nomeVoce && !props.escolhido) e.dataset.nome = 'Você';
    const k = new ml.Marker({ element: e, anchor: props.escolhido ? 'bottom' : 'center' }).setLngLat([eu.lng, eu.lat]).addTo(mapa.current!);
    return () => { k.remove(); };
  }, [eu?.lat, eu?.lng, props.escolhido]);
  useEffect(() => {
    if (!gps) return;
    const e = document.createElement('div');
    e.className = 'eu'; e.title = 'Você está aqui';
    if (props.nomeVoce) e.dataset.nome = 'Você';
    const k = new ml.Marker({ element: e }).setLngLat([gps.lng, gps.lat]).addTo(mapa.current!);
    return () => { k.remove(); };
  }, [gps?.lat, gps?.lng]);
  useEffect(() => {
    const m = mapa.current!, marcas: ml.Marker[] = [];
    for (const p of pinos) {
      const e = document.createElement('button');
      e.className = 'pino'; e.style.setProperty('--c', p.cor); e.textContent = p.n; e.setAttribute('aria-label', `Parada ${p.n}: ${p.parada.nome}`);
      if (p.rotulo) { const t = document.createElement('span'); t.textContent = p.rotulo; e.append(t); e.classList.add('embarque'); }
      e.onclick = (ev) => { ev.stopPropagation(); acao.current.tocarParada?.(p.parada.id); };
      marcas.push(new ml.Marker({ element: e }).setLngLat([p.parada.lng, p.parada.lat]).addTo(m));
    }
    return () => marcas.forEach((x) => x.remove());
  }, [chave]);
  const { marcada } = props;
  useEffect(() => {
    if (!marcada) return;
    const m = mapa.current!, e = document.createElement('div'), t = document.createElement('span');
    e.className = 'marcada'; t.textContent = marcada.nome; e.append(t);
    // fora da vista (escolhida pela lista): o mapa vai até ela
    const q = m.project([marcada.lng, marcada.lat]), w = m.getContainer().clientWidth, h = m.getContainer().clientHeight; // nem atrás dos botões, nem com o nome cortado
    if (q.x < 70 || q.x > w - 70 || q.y < 72 || q.y > h - 74) m.easeTo({ center: [marcada.lng, marcada.lat], duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 400 });
    const k = new ml.Marker({ element: e }).setLngLat([marcada.lng, marcada.lat]).addTo(m);
    return () => { k.remove(); };
  }, [marcada?.id, marcada?.nome]);
  useEffect(() => {
    const marcas = pontas.map((p, i) => {
      const e = document.createElement('div');
      e.className = 'ponta'; e.textContent = p.letra; e.title = p.nome;
      const k = new ml.Marker({ element: e, draggable: !!p.mover, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(mapa.current!);
      k.on('dragend', () => { const l = k.getLngLat(); arrastou.current = true; acao.current.pontas?.[i]?.mover?.({ lat: l.lat, lng: l.lng }); });
      return k;
    });
    return () => marcas.forEach((x) => x.remove());
  }, [chavePontas]);

  useEffect(() => { if (pronto) mapa.current!.getSource<ml.GeoJSONSource>('raio')?.setData(circulos(semRaio ? [] : [[eueu, AZUL], [escolha, LARANJA]])); }, [pronto, eueu?.lat, eueu?.lng, escolha?.lat, escolha?.lng, semRaio]);
  useEffect(conferir, [eueu?.lat, eueu?.lng]);
  useEffect(() => { if (pronto) mapa.current!.getSource<ml.GeoJSONSource>('outras')?.setData(pontos(outras)); }, [pronto, outras]);
  useEffect(() => { if (pronto) mapa.current!.getSource<ml.GeoJSONSource>('tracos')?.setData(riscos(tracos)); }, [pronto, tracos]);
  useEffect(() => { if (pronto) mapa.current!.getSource<ml.GeoJSONSource>('paradas')?.setData(doTrajeto(paradas)); }, [pronto, paradas]);
  // o ônibus desliza pela rua até a posição nova, em vez de pular
  const marca = useRef<ml.Marker | null>(null), quadroAnim = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(quadroAnim.current);
    if (!onibus) { marca.current?.remove(); marca.current = null; return; }
    if (!marca.current) {
      const e = document.createElement('div');
      e.className = 'bus' + (onibus.previsto ? ' previsto' : ''); e.textContent = onibus.rotulo; e.title = 'O ônibus';
      marca.current = new ml.Marker({ element: e }).setLngLat([onibus.lng, onibus.lat]).addTo(mapa.current!);
      return;
    }
    const k = marca.current, de = k.getLngLat(), fim: Coord = [onibus.lng, onibus.lat], c = caminhoEntre(onibus.caminho, [de.lng, de.lat], fim);
    k.getElement().textContent = onibus.rotulo; k.getElement().classList.toggle('previsto', !!onibus.previsto);
    const som = [0]; // distância acumulada
    for (let i = 1; i < c.length; i++) som.push(som[i - 1]! + Math.hypot(c[i]![0] - c[i - 1]![0], c[i]![1] - c[i - 1]![1]));
    const total = som.at(-1)!;
    if (total < 1e-6 || total > 0.03 || matchMedia('(prefers-reduced-motion:reduce)').matches) { k.setLngLat(fim); return; }
    const t0 = performance.now();
    const anda = (t: number) => {
      const f = Math.min(1, (t - t0) / 30_000), x = f * total, i = Math.max(1, som.findIndex((s) => s >= x)), g = (x - som[i - 1]!) / (som[i]! - som[i - 1]! || 1), a = c[i - 1]!, b = c[i]!;
      k.setLngLat(f === 1 ? fim : [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g]);
      if (f < 1) quadroAnim.current = requestAnimationFrame(anda);
    };
    quadroAnim.current = requestAnimationFrame(anda);
  }, [onibus?.lat, onibus?.lng, onibus?.rotulo]);
  useEffect(() => () => cancelAnimationFrame(quadroAnim.current), []);
  const quadro = props.quadro ?? enquadrar?.map((l) => `${l.lat},${l.lng}`).join();
  useEffect(() => {
    if (arrastou.current) { arrastou.current = false; return; } // quem acabou de mexer no mapa não quer que ele pule
    // lugar escolhido no próprio mapa: fica no zoom em que a pessoa deixou
    const doArraste = eu && `${eu.lat},${eu.lng}`;
    if (!praMim.current && doArraste && doMapa.current === doArraste && (!foco || euDoQuadro.current !== doArraste)) { euDoQuadro.current = doArraste; return; }
    const meu = praMim.current && !props.escolhido && !!eu, raio = eu && !semRaio ? volta(eu).map(([lng, lat]) => ({ lat, lng })) : [];
    const alvos: Lugar[] = enquadrar ?? [...(eu ? [eu] : []), ...(foco && !meu ? [] : raio), ...(foco ? (meu ? [] :  [foco]) : pinos.map((p) => p.parada)), ...pontas, ...tracos.flatMap((t) => t.coords.map(([lng, lat]) => ({ lat, lng })))];
    if (!alvos.length) return;
    const b = new ml.LngLatBounds();
    alvos.forEach((a) => b.extend([a.lng, a.lat]));
    const t = setTimeout(() => {
      const m = mapa.current;
      if (!m) return;
      m.resize();
      // tocou numa parada que já está à vista: o mapa fica como está, para a pessoa não se perder
      const caixote = m.getContainer(), vejo = (l: Lugar | null) => { if (!l) return false; const q = m.project([l.lng, l.lat]); return q.x > 30 && q.y > 30 && q.x < caixote.clientWidth - 30 && q.y < caixote.clientHeight - 30; };
      const k = `${eu?.lat},${eu?.lng}`, mesmo = euDoQuadro.current === k;
      euDoQuadro.current = k;
      if (foco && !meu && vejo(foco) && (mesmo || vejo(eu))) return;
      if (eu) praMim.current = false;
      m.fitBounds(b, { padding: caixote.clientHeight < 230 ? 28 : pinos.some((p) => p.rotulo) ? { top: 92, bottom: 48, left: 90, right: 90 } : raio.length ? 26 : 44, maxZoom: aberto ? 14.6 : 16.5, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 400 });
    }, 60);
    return () => clearTimeout(t);
  }, [quadro ?? `${eu?.lat},${eu?.lng}|${chave}|${chavePontas}`, aberto, tracos]);
  const irPraMim = () => {
    doMapa.current = '';
    if (props.escolhido || !eueu) praMim.current = true; // o quadro novo vem quando o lugar mudar
    else { const b = new ml.LngLatBounds(); volta(eueu).forEach((c) => b.extend(c)); mapa.current!.fitBounds(b, { padding: 26, maxZoom: 16.5, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 400 }); }
    props.meuLocal!();
  };
  return <><div ref={caixa} className="mapa" role="region" aria-label="Mapa" />{props.meuLocal && (props.escolhido || fora) && <button className="meu-local" onClick={irPraMim}><i />Voltar para o meu local</button>}
    {explica && meio && <div className="balao explica" role="status"><button className="fechar" aria-label="Fechar" onClick={() => setExplica(false)}>×</button><b>O que é este círculo?</b><p>É a área de <b>{RAIO} metros</b> em volta {escolha ? 'do lugar que você escolheu' : 'de você'}.</p><p>Dentro dele o app mostra até <b>5 paradas</b> com ônibus. O número 1 é a mais perto.</p><p>Em cada parada, os ônibus aparecem por <b>ordem de horário</b>: primeiro o que passa antes.</p><p>Para ver outro lugar, arraste o mapa.</p></div>}</>;
}
