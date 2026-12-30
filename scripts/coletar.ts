// Baixa linhas, horários e viagens para dados/bruto/<data>/. Pode ser interrompido: retoma de onde parou.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buscar } from '../src/dados/fonte.ts';

const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const pasta = `dados/bruto/${dia}`;
mkdirSync(pasta, { recursive: true });

async function guardar(nome: string, caminho: string): Promise<any> {
  const arq = `${pasta}/${nome}.json`;
  if (existsSync(arq)) return JSON.parse(readFileSync(arq, 'utf8'));
  const dado = await buscar(caminho);
  writeFileSync(arq, JSON.stringify(dado));
  return dado;
}

const linhas = await guardar('linhas', 'routes?project_hash=230tf');
const viagens = new Set<string>();
let erros = 0;
for (const l of linhas) {
  try {
    const t = await guardar(`linha-${l.routeId}`, `timetable?v=2&route_hash=${l.routeId}`);
    for (const v of t?.timetable?.trips ?? []) viagens.add(v.tripId);
  } catch (e) { erros++; console.log('ERRO', l.shortName, (e as Error).message); }
}
console.log(`${linhas.length} linhas, ${viagens.size} viagens`);
let n = 0;
for (const id of viagens) {
  try { await guardar(`viagem-${id}`, `trip-details?v=2&trip_hash=${id}`); }
  catch (e) { erros++; console.log('ERRO viagem', (e as Error).message); }
  if (++n % 50 === 0) console.log(`${n}/${viagens.size}`);
}
console.log(`FIM: ${viagens.size} viagens, ${erros} erros`);
