import * as ml from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import trabalhador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import type { Parada } from '../dados/tipos.ts';
import { distancia, type Lugar } from '../regras/perto.ts';
import { recorte, type Coord } from '../regras/trajeto.ts';
ml.setWorkerUrl(trabalhador);

export interface Pino { parada: Parada; cor: string; n: string; /** texto sempre à vista em cima da parada */ rotulo?: string }
export interface Ponta extends Lugar { letra: string; nome: string; mover?: (l: Lugar) => void }
export interface Traco { coords: Coord[]; cor: string; aPe: boolean; /** parte da linha que não interessa agora */ fraco?: boolean }
interface Props {
  eu?: Lugar | null; pinos?: Pino[]; foco?: Parada; /** todas as paradas, sempre à vista */ outras?: Parada[]; aberto?: boolean; tocarParada?: (id: string) => void; tocarMapa?: (l: Lugar) => void;
  /** `eu` foi escolhido, não é o GPS */ escolhido?: boolean; /** onde a pessoa está de verdade, quando `eu` é um lugar escolhido */ gps?: Lugar | null; /** arrastou o mapa: o meio dele é o novo lugar */ arrastar?: (l: Lugar) => void; pontas?: Ponta[]; tracos?: Traco[]; /** mostra só estes pontos */ enquadrar?: Lugar[]; /** só reenquadra quando este valor muda */ quadro?: string; semRaio?: boolean; /** escreve "Você" no ponto azul */ nomeVoce?: boolean;
  /** paradas do trajeto do ônibus */ paradas?: (Parada & { passou: boolean; i?: number })[]; /** tocou numa parada do trajeto: posição dela na viagem */ tocarTrajeto?: (i: number) => void; /** parada em destaque, com o nome à vista */ marcada?: Parada; onibus?: { lat: number; lng: number; rotulo: string; caminho: Coord[] };
}
const CENTRO: [number, number] = [-51.1794, -29.168];
const pontos = (ps: Parada[]) => ({ type: 'FeatureCollection' as const, features: ps.map((q) => ({ type: 'Feature' as const, properties: { id: q.id }, geometry: { type: 'Point' as const, coordinates: [q.lng, q.lat] } })) });
const riscos = (ts: Traco[]) => ({ type: 'FeatureCollection' as const, features: ts.map((t) => ({ type: 'Feature' as const, properties: { cor: t.cor, pe: t.aPe, fraco: !!t.fraco }, geometry: { type: 'LineString' as const, coordinates: t.coords } })) });
const circulo = (c: Lugar | null, m: number) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: c ? [Array.from({ length: 65 }, (_, i) => { const a = (i / 32) * Math.PI; return [c.lng + (m / 111_195 / Math.cos((c.lat * Math.PI) / 180)) * Math.cos(a), c.lat + (m / 111_195) * Math.sin(a)]; })] : [] } });
const NADA: never[] = [];
const doTrajeto = (ps: (Parada & { passou: boolean; i?: number })[]) => ({ type: 'FeatureCollection' as const, features: ps.map((q) => ({ type: 'Feature' as const, properties: { passou: q.passou, i: q.i ?? -1 }, geometry: { type: 'Point' as const, coordinates: [q.lng, q.lat] } })) });
/** Caminho pela rua entre duas posições do ônibus; se não der para seguir o trajeto, vai reto. */
function caminhoEntre(cs: Coord[], a: Coord, b: Coord): Coord[] {
  const d = (x: Coord, y: Coord) => (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2, r = recorte(cs, { lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }, []), n = (x: Coord[]) => x.slice(1).reduce((s, c, i) => s + Math.sqrt(d(c, x[i]!)), 0);
  return r.length > 1 && d(r[0]!, a) < 1e-6 && d(r.at(-1)!, b) < 1e-6 && n(r) < 3 * Math.sqrt(d(a, b)) + 0.002 ? [a, ...r.slice(1, -1), b] : [a, b];
}

export default function Mapa(props: Props) {
  const { eu = null, pinos = NADA, foco, outras = NADA, aberto = false, pontas = NADA, tracos = NADA, enquadrar, semRaio, gps = null, paradas = NADA, onibus } = props;
  const caixa = useRef<HTMLDivElement>(null), mapa = useRef<ml.Map>(null), acao = useRef(props), arrastou = useRef(false), doMapa = useRef(''), [pronto, setPronto] = useState(false);
  acao.current = props;
  useEffect(() => {
    const m = new ml.Map({ container: caixa.current!, style: 'https://tiles.openfreemap.org/styles/bright', center: CENTRO, zoom: 14, maxZoom: 18, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true } });
    mapa.current = m;
    m.touchZoomRotate.disableRotation();
    // no computador, a rodinha rola a página; o zoom fica nos botões + e −
    m.scrollZoom.disable();
    if (matchMedia('(pointer:fine)').matches) m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-left');
    m.on('load', () => {
      caixa.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'); // créditos ficam no botão "i"
      m.addSource('raio', { type: 'geojson', data: circulo(null, 0) });
      m.addLayer({ id: 'raio', type: 'line', source: 'raio', paint: { 'line-color': '#0b6b4f', 'line-width': 2, 'line-dasharray': [2, 2] } });
      m.addSource('tracos', { type: 'geojson', data: riscos([]) });
      m.addLayer({ id: 'onibus', type: 'line', source: 'tracos', filter: ['!', ['get', 'pe']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'cor'], 'line-width': ['case', ['get', 'fraco'], 4, 8], 'line-opacity': ['case', ['get', 'fraco'], 0.3, 0.9] } });
      m.addLayer({ id: 'pe', type: 'line', source: 'tracos', filter: ['get', 'pe'], paint: { 'line-color': '#1a73e8', 'line-width': 4, 'line-dasharray': [1, 1.2] } });
      m.addSource('paradas', { type: 'geojson', data: doTrajeto([]) });
      m.addLayer({ id: 'paradas', type: 'circle', source: 'paradas', minzoom: 12, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 7], 'circle-color': ['case', ['get', 'passou'], '#dfe5e1', '#fff'], 'circle-stroke-color': ['case', ['get', 'passou'], '#98a39d', '#0b6b4f'], 'circle-stroke-width': 3 } });
      m.addSource('outras', { type: 'geojson', data: pontos([]) });
      m.addLayer({ id: 'outras', type: 'circle', source: 'outras', minzoom: 10.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, 1.5, 13, 4, 16, 9], 'circle-color': '#0b6b4f', 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 14, 2] } });
      setPronto(true);
    });
    // arrastar com o dedo: uma mira marca o meio do mapa e, ao parar, as paradas passam a ser as dali
    let andando = false;
    m.on('dragstart', () => { if (acao.current.arrastar) { andando = true; caixa.current?.classList.add('mirando'); } });
    m.on('moveend', () => {
      if (!andando) return;
      andando = false; caixa.current?.classList.remove('mirando');
      const c = m.getCenter(), l = { lat: c.lat, lng: c.lng }, a = acao.current;
      if (!a.arrastar || (!a.escolhido && a.eu && distancia(a.eu, l) < 80)) return; // esbarrão não troca o lugar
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
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(caixa.current!);
    return () => { ro.disconnect(); m.remove(); };
  }, []);

  const chave = pinos.map((p) => p.parada.id + p.cor).join() + (foco?.id ?? ''), chavePontas = pontas.map((p) => `${p.letra}${p.lat},${p.lng}`).join();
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
      marcas.push(new ml.Marker({ element: e, opacity: foco && foco.id !== p.parada.id ? '0.4' : '1' }).setLngLat([p.parada.lng, p.parada.lat]).addTo(m));
    }
    return () => marcas.forEach((x) => x.remove());
  }, [chave]);
  const { marcada } = props;
  useEffect(() => {
    if (!marcada) return;
    const m = mapa.current!, e = document.createElement('div'), t = document.createElement('span');
    e.className = 'marcada'; t.textContent = marcada.nome; e.append(t);
    // fora da vista (escolhida pela lista): o mapa vai até ela
    if (!m.getBounds().contains([marcada.lng, marcada.lat])) m.easeTo({ center: [marcada.lng, marcada.lat], duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 400 });
    const k = new ml.Marker({ element: e }).setLngLat([marcada.lng, marcada.lat]).addTo(m);
    return () => { k.remove(); };
  }, [marcada?.id]);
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

  useEffect(() => { if (pronto) mapa.current!.getSource<ml.GeoJSONSource>('raio')?.setData(circulo(foco || semRaio ? null : eu, 300)); }, [pronto, eu?.lat, eu?.lng, foco, semRaio]);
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
      e.className = 'bus'; e.textContent = onibus.rotulo; e.title = 'O ônibus';
      marca.current = new ml.Marker({ element: e }).setLngLat([onibus.lng, onibus.lat]).addTo(mapa.current!);
      return;
    }
    const k = marca.current, de = k.getLngLat(), fim: Coord = [onibus.lng, onibus.lat], c = caminhoEntre(onibus.caminho, [de.lng, de.lat], fim);
    k.getElement().textContent = onibus.rotulo;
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
    if (foco) doMapa.current = ''; else if (eu && doMapa.current === `${eu.lat},${eu.lng}`) return;
    const alvos: Lugar[] = enquadrar ?? [...(eu ? [eu] : []), ...(foco ? [foco] : pinos.map((p) => p.parada)), ...pontas, ...tracos.flatMap((t) => t.coords.map(([lng, lat]) => ({ lat, lng })))];
    if (!alvos.length) return;
    const b = new ml.LngLatBounds();
    alvos.forEach((a) => b.extend([a.lng, a.lat]));
    const t = setTimeout(() => { mapa.current?.resize(); mapa.current?.fitBounds(b, { padding: pinos.some((p) => p.rotulo) ? { top: 92, bottom: 48, left: 90, right: 90 } : 44, maxZoom: aberto ? 14.6 : 16.5, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 400 }); }, 60);
    return () => clearTimeout(t);
  }, [quadro ?? `${eu?.lat},${eu?.lng}|${chave}|${chavePontas}`, aberto, tracos]);
  return <div ref={caixa} className="mapa" role="region" aria-label="Mapa" />;
}
