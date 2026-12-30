export type TipoDia = 'util' | 'sabado' | 'domingo' | 'feriado';
export const NOME_DIA: Record<TipoDia, string> = { util: 'Dias úteis', sabado: 'Sábado', domingo: 'Domingo', feriado: 'Feriado' };
export interface TabelaFonte { tabela: string; dias: boolean[] }

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (dia: string) => new Date(dia + 'T12:00:00Z');

/** Nacionais, o estadual (20/09) e o municipal de Caravaggio (26/05), confirmado pelo Juliano em 28/12/2026. */
const FIXOS = ['01-01', '04-21', '05-01', '05-26', '09-07', '09-20', '10-12', '11-02', '11-15', '11-20', '12-25'];
/** Domingo de Páscoa somado de `dias`: -2 = Sexta-feira Santa, +60 = Corpus Christi. */
function pascoa(ano: number, dias = 0): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return iso(new Date(Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1 + dias, 12)));
}
export const ehFeriado = (dia: string) => FIXOS.includes(dia.slice(5)) || [-2, 0, 60].some((n) => pascoa(+dia.slice(0, 4), n) === dia);

export function tipoDoDia(dia: string): TipoDia {
  if (ehFeriado(dia)) return 'feriado';
  const d = utc(dia).getUTCDay();
  return d === 0 ? 'domingo' : d === 6 ? 'sabado' : 'util';
}

/** "28/12 - Dias úteis" → data mais próxima de `dia`; sem data → null */
function dataDaTabela(nome: string, dia: string): string | null {
  const m = /^(\d\d)\/(\d\d)\b/.exec(nome);
  if (!m) return null;
  const ano = +dia.slice(0, 4), dist = (x: string) => Math.abs(+utc(x) - +utc(dia));
  return [ano - 1, ano, ano + 1].map((a) => `${a}-${m[2]}-${m[1]}`).sort((x, y) => dist(x) - dist(y))[0]!;
}

/** Tabela típica de um tipo de dia. Feriado usa a de domingo; tabela de data especial (Natal) nunca vira dia útil. */
export function tabelaDoTipo<T extends TabelaFonte>(tabelas: T[], tipo: TipoDia, dia: string): T | undefined {
  if (tipo === 'domingo' || tipo === 'feriado') return tabelas.find((t) => t.dias[0]);
  if (tipo === 'sabado') return tabelas.find((t) => t.dias[6]);
  const uteis = tabelas.filter((t) => t.dias.slice(1, 6).some(Boolean) && (!dataDaTabela(t.tabela, dia) || /[úu]te(is|l)/i.test(t.tabela)));
  const dow = utc(dia).getUTCDay();
  return uteis.find((t) => !dataDaTabela(t.tabela, dia) && t.dias[dow])
    ?? uteis.filter((t) => dataDaTabela(t.tabela, dia)).sort((a, b) => dataDaTabela(b.tabela, dia)!.localeCompare(dataDaTabela(a.tabela, dia)!))[0]
    ?? uteis[0];
}

/** Tabela que vale numa data. A feita para aquela data tem prioridade. */
export function tabelaDaData<T extends TabelaFonte>(tabelas: T[], dia: string): T | undefined {
  return tabelas.find((t) => dataDaTabela(t.tabela, dia) === dia) ?? tabelaDoTipo(tabelas, tipoDoDia(dia), dia);
}
