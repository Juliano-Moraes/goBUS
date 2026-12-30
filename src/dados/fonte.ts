const BASE = 'https://cdn.bus2.studio/api/';
const PAUSA_MS = 1000;
let ultima = 0;

/** Busca na fonte com pausa de 1 s entre chamadas e uma nova tentativa em caso de falha. */
export async function buscar(caminho: string): Promise<unknown> {
  for (let tentativa = 1; ; tentativa++) {
    const espera = ultima + PAUSA_MS * tentativa - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    ultima = Date.now();
    try {
      const r = await fetch(BASE + caminho, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (tentativa === 2) throw new Error(`${caminho}: ${(e as Error).message}`);
    }
  }
}
