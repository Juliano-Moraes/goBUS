import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { mudancas } from '../src/dados/mudancas.ts';
import { montarPacote } from '../src/dados/montar.ts';
const dia = readdirSync('dados/bruto').sort().at(-1)!, pasta = `dados/bruto/${dia}/`;
const ler = (n: string) => (existsSync(pasta + n) ? JSON.parse(readFileSync(pasta + n, 'utf8')) : undefined);
const linhas = ler('linhas.json');
const horarios = Object.fromEntries(linhas.map((l: any) => [l.routeId, ler(`linha-${l.routeId}.json`)]));
const naoBaixou = linhas.filter((l: any) => !horarios[l.routeId]).map((l: any) => l.shortName);
if (naoBaixou.length) { console.error('Coleta incompleta, pacote anterior mantido. Faltou:', naoBaixou.join(', ')); process.exit(1); }
const viagens: Record<string, any> = {};
for (const h of Object.values<any>(horarios)) for (const v of h?.timetable?.trips ?? []) viagens[v.tripId] = ler(`viagem-${v.tripId}.json`);
const { pacote, falhas } = montarPacote({ coletadoEm: dia, linhas, horarios, viagens });
const semParadas = falhas.filter((f) => f.includes('sem paradas')).length, total = pacote.partidas.length + semParadas;
console.log(`linhas ${pacote.linhas.length}/${linhas.length} · viagens ${Object.keys(pacote.viagens).length} · paradas ${Object.keys(pacote.paradas).length} · partidas ${pacote.partidas.length}`);
console.log(`falhas ${falhas.length}`, [...new Set(falhas)].slice(0, 15));
if (!total || semParadas / total > 0.05) { console.error('Incompleto: pacote anterior mantido.'); process.exit(1); }
if (existsSync('dados/pacote.json')) {
  const antes = JSON.parse(readFileSync('dados/pacote.json', 'utf8'));
  if (pacote.linhas.length < antes.linhas.length * 0.9) { console.error(`Só ${pacote.linhas.length} linhas (antes ${antes.linhas.length}): suspeito, pacote anterior mantido.`); process.exit(1); }
  if (antes.coletadoEm !== dia) {
    mkdirSync('dados/historico', { recursive: true });
    writeFileSync(`dados/historico/pacote-${antes.coletadoEm}.json.gz`, gzipSync(JSON.stringify(antes)));
    const m = mudancas(antes, pacote);
    writeFileSync(`dados/historico/mudancas-${dia}.json`, JSON.stringify(m, null, 1));
    console.log(`mudanças desde ${antes.coletadoEm}: ${m.length}`); for (const x of m.slice(0, 40)) console.log(' ·', x.texto);
  }
}
writeFileSync('dados/pacote.json', JSON.stringify(pacote));
console.log(`dados/pacote.json: ${(JSON.stringify(pacote).length / 1024).toFixed(0)} KB`);
