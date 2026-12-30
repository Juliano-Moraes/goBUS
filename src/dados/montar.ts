import { avisoEpi, nomeDaOrigem, sentidoNaParada } from '../regras/sentido.ts';
import type { Bruto, Pacote } from './tipos.ts';

const segundos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h! * 3600 + m! * 60; };
const somaDias = (dia: string, n: number) => new Date(Date.parse(dia + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function montarPacote(bruto: Bruto): { pacote: Pacote; falhas: string[] } {
  const falhas: string[] = [];
  const pacote: Pacote = {
    versao: 1, coletadoEm: bruto.coletadoEm, validoAte: somaDias(bruto.coletadoEm, 2),
    linhas: [], paradas: {}, viagens: {}, partidas: [],
  };
  for (const l of bruto.linhas) {
    const tabela = bruto.horarios[l.routeId]?.timetable;
    const sentidos = tabela?.directions ?? [];
    if (!sentidos.some((d: any) => d.services?.some((s: any) => s.departures?.length))) {
      falhas.push(`${l.shortName}: sem horários na fonte`);
      continue;
    }
    if (tabela.exceptions?.length) falhas.push(`${l.shortName}: tem exceções que ainda não tratamos`);
    pacote.linhas.push({ id: l.routeId, codigo: l.shortName, nome: l.longName });
    // destino = a outra ponta da linha: a origem cuja 1ª parada fica mais perto da última parada desta viagem
    const pontas = sentidos.flatMap((d: any) => {
      const p = d.services[0]?.departures[0], v = p && tabela.trips.find((t: any) => t.seq === p.seq && t.directionId === d.directionId);
      const q = v && bruto.viagens[v.tripId]?.stops?.[0];
      return q ? [{ nome: nomeDaOrigem(d.desc), lat: q.lat, lng: q.lng }] : [];
    });
    const outraPonta = (origem: string, ult: any): string => pontas.filter((x: any) => x.nome !== origem)
      .sort((a: any, b: any) => Math.hypot(a.lat - ult.lat, a.lng - ult.lng) - Math.hypot(b.lat - ult.lat, b.lng - ult.lng))[0]?.nome ?? ult.name;
    for (const d of sentidos) for (const s of d.services) for (const p of s.departures) {
      const v = tabela.trips.find((t: any) => t.seq === p.seq && t.directionId === d.directionId);
      const det = v && bruto.viagens[v.tripId];
      if (!det?.stops?.length) { falhas.push(`${l.shortName} ${p.dep} (${d.desc}): viagem sem paradas`); continue; }
      if (!pacote.viagens[v.tripId]) {
        for (const q of det.stops) pacote.paradas[q.stopId] ??= { id: q.stopId, nome: q.name, lat: q.lat, lng: q.lng };
        pacote.viagens[v.tripId] = {
          id: v.tripId, linhaId: l.routeId, origem: nomeDaOrigem(d.desc), fim: outraPonta(nomeDaOrigem(d.desc), det.stops.at(-1)), destino: v.headsign || v.tripDesc, saidaDe: d.desc,
          avisoEpi: avisoEpi(l.shortName, d.desc), trajeto: det.shape,
          paradas: det.stops.map((q: any, i: number) => [q.stopId, q.int, sentidoNaParada(l.shortName, d.desc, det.stops, i)]),
        };
      }
      pacote.partidas.push({ viagemId: v.tripId, saida: segundos(p.dep), dias: s.days, tabela: s.desc });
    }
  }
  return { pacote, falhas };
}
