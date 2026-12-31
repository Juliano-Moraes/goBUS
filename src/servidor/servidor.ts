// Servidor do app: entrega as telas, o pacote de horários e o ao vivo (com cache). Não recebe nem grava a posição de ninguém.
import { existsSync, readFileSync, statSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { lerVivo, type Vivo } from '../regras/aovivo.ts';
import { lerAvisos, type Aviso } from '../regras/avisos.ts';
import { lerVeiculos, type Veiculo } from '../regras/onibus.ts';

const RAIZ = resolve('dist'), PACOTE = 'dados/pacote.json', CACHE_MS = 25_000;
const TIPOS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };
const guardados = new Map<string, { marca: string; corpo: Buffer }>();
let paradas = new Set<string>(), viagens = new Set<string>(), marcaParadas = '';
/** Só repassa à fonte códigos que existem no pacote. */
function conhecidos() {
  const m = String(statSync(PACOTE).mtimeMs);
  if (m === marcaParadas) return;
  const p = JSON.parse(readFileSync(PACOTE, 'utf8'));
  paradas = new Set(Object.keys(p.paradas)); viagens = new Set(Object.keys(p.viagens)); marcaParadas = m;
}

function arquivo(req: IncomingMessage, res: ServerResponse, caminho: string, fixo: boolean) {
  const marca = `"${statSync(caminho).mtimeMs}"`, tipo = extname(caminho);
  let g = guardados.get(caminho);
  if (g?.marca !== marca) guardados.set(caminho, (g = { marca, corpo: gzipSync(readFileSync(caminho)) }));
  const cab = { etag: marca, 'cache-control': fixo ? 'public, max-age=31536000, immutable' : 'no-cache', 'content-type': TIPOS[tipo] ?? 'application/octet-stream', 'content-encoding': 'gzip', 'x-content-type-options': 'nosniff' };
  if (req.headers['if-none-match'] === marca) return void res.writeHead(304, cab).end();
  res.writeHead(200, cab).end(g.corpo);
}

const vivos = new Map<string, { em: number; r: Promise<Vivo[] | null> }>();
function vivo(id: string): Promise<Vivo[] | null> {
  const c = vivos.get(id);
  if (c && Date.now() - c.em < CACHE_MS) return c.r;
  const r = fetch(`https://cdn.bus2.studio/api/departures?origin=web&stop_hash=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(8000) })
    .then(async (x) => (x.ok ? lerVivo(await x.json()) : null)).catch(() => null);
  vivos.set(id, { em: Date.now(), r });
  return r;
}

const onibus = new Map<string, { em: number; r: Promise<Veiculo[] | null> }>();
function posicoes(viagem: string): Promise<Veiculo[] | null> {
  const c = onibus.get(viagem);
  if (c && Date.now() - c.em < 10_000) return c.r;
  const r = fetch(`https://cdn.bus2.studio/api/vehicles?origin=web&trip_hash=${encodeURIComponent(viagem)}`, { signal: AbortSignal.timeout(8000) })
    .then(async (x) => (x.ok ? lerVeiculos(await x.json()) : null)).catch(() => null);
  onibus.set(viagem, { em: Date.now(), r });
  return r;
}

let avisos: { em: number; r: Promise<Aviso[] | null> } | undefined;
function osAvisos(): Promise<Aviso[] | null> {
  if (avisos && Date.now() - avisos.em < 600_000) return avisos.r;
  const r = fetch('https://cdn.bus2.studio/api/alerts?project_hash=230tf', { signal: AbortSignal.timeout(8000) }).then(async (x) => (x.ok ? lerAvisos(await x.json()) : null)).catch(() => null);
  avisos = { em: Date.now(), r };
  r.then((x) => { if (!x) avisos = undefined; }); // falhou: tenta de novo no próximo pedido
  return r;
}

async function atender(req: IncomingMessage, res: ServerResponse) {
  try {
    const u = new URL(req.url ?? '/', 'http://x');
    // o aplicativo instalado chama de outro endereço. São dados públicos e só de leitura
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/dados/')) res.setHeader('access-control-allow-origin', '*');
    if (u.pathname === '/dados/pacote.json') return arquivo(req, res, PACOTE, false);
    if (u.pathname === '/dados/lugares.json') return arquivo(req, res, 'dados/lugares.json', false);
    if (u.pathname === '/api/avisos') {
      const a = await osAvisos();
      return void res.writeHead(a ? 200 : 502, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(a ?? []));
    }
    if (u.pathname === '/api/onibus') {
      conhecidos();
      const id = u.searchParams.get('viagem') ?? '';
      if (!viagens.has(id)) return void res.writeHead(404).end();
      const v = await posicoes(id);
      return void res.writeHead(v ? 200 : 502, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(v ?? []));
    }
    if (u.pathname === '/api/passagens') {
      conhecidos();
      const ids = [...new Set((u.searchParams.get('paradas') ?? '').split(','))].filter((i) => paradas.has(i)).slice(0, 8);
      const corpo = Object.fromEntries(await Promise.all(ids.map(async (i) => [i, await vivo(i)] as const)));
      return void res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(corpo));
    }
    const alvo = resolve(join(RAIZ, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)));
    if (!alvo.startsWith(RAIZ + sep) || !existsSync(alvo) || !statSync(alvo).isFile()) return void res.writeHead(404).end('Não encontrado');
    arquivo(req, res, alvo, u.pathname.startsWith('/assets/'));
  } catch { if (!res.headersSent) res.writeHead(500); res.end('Erro'); }
}

http.createServer(atender).listen(8080, '127.0.0.1', () => console.log('Neste computador: http://localhost:8080'));
// O celular só libera a localização em endereço https
if (existsSync('.local/chave.pem')) {
  const seguro = https.createServer({ key: readFileSync('.local/chave.pem'), cert: readFileSync('.local/cert.pem') }, atender);
  const desvio = http.createServer((req, res) => {
    const casa = /^[\w.-]+(:\d+)?$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost:8443';
    res.writeHead(302, { location: `https://${casa}/`, connection: 'close' }).end();
  });
  // a mesma porta atende os dois: conexão segura começa com o byte 22; quem digitou http:// é levado para https://
  net.createServer((c) => {
    c.on('error', () => c.destroy());
    c.setTimeout(10_000, () => c.destroy());
    c.once('data', (b) => { c.setTimeout(0); c.pause(); c.unshift(b); (b[0] === 22 ? seguro : desvio).emit('connection', c); process.nextTick(() => c.resume()); });
  }).listen(8443, () => console.log('No celular (mesmo Wi-Fi): https://IP-DO-COMPUTADOR:8443'));
}
