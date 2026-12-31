/** Decreto 24.025, de 29/12/2025. Fonte: caxiasurbano.com.br/tarifas-descontos. Conferir na virada do ano.
 * Vale-transporte: o site diz 8,30, mas o valor é 9,00; a diferença é imposto (Juliano, 31/12/2026). O Pix também é informação dele. */
export const TARIFAS = { conferidaEm: '2026-12-31', seletivo: 9, formas: { cartao: { nome: 'Cartão Caxias Urbano com crédito', valor: 6.5, integra: true }, vt: { nome: 'Vale-transporte', valor: 9, integra: true }, estudante: { nome: 'Estudante', valor: 4.5, integra: true }, dinheiro: { nome: 'Dinheiro, cartão do banco ou Pix', valor: 9, integra: false } } } as const;
export type Forma = keyof typeof TARIFAS.formas;
/** Distritais: cartão e vale-transporte pagam igual; em dinheiro, crédito ou débito, cada linha tem o seu valor. */
const DISTRITAL = { cartao: 12, vt: 12, estudante: 9 }, DISTRITAL_DINHEIRO: Record<string, number> = { LI101: 18, LI102: 21.8, LI103: 31.5, LI104: 27, LI107: 18 };
/** null = distrital nova, ainda sem tarifa conhecida em dinheiro. */
export function tarifa(l: string, forma: Forma): number | null {
  const g = grupo(l);
  return g === 'seletivo' ? TARIFAS.seletivo : g !== 'distrital' ? TARIFAS.formas[forma].valor : forma === 'dinheiro' ? DISTRITAL_DINHEIRO[l] ?? null : DISTRITAL[forma];
}
const INTEGRACAO = new Set(['TR01', 'L02', 'LC20', 'LC71', 'LC72', 'LC73', 'LC74', 'LC86', 'LC88']);
type Grupo = 'seletivo' | 'distrital' | 'alimentadora' | 'integracao' | 'linhaT' | 'catraca' | 'comum';
/** Quem entra a pé na EPI passa o cartão na catraca, e não no ônibus. */
export const CATRACA = 'EPI';
const grupo = (l: string): Grupo => l === CATRACA ? 'catraca' : /^S\d/.test(l) ? 'seletivo' : /^LI/.test(l) ? 'distrital' : /^AL/.test(l) ? 'alimentadora' : INTEGRACAO.has(l) ? 'integracao' : /^T\d$/.test(l) ? 'linhaT' : 'comum';

/**
 * Minutos para integrar; 0 = não integra. Matriz de Integração oficial (12/2026, arquivo na raiz do projeto).
 * O quadro "Quando integra" é a lista completa: par que não está nele não integra (comum com comum, alimentadora com alimentadora, T1 e T2).
 */
export function integra(a: string, b: string): number {
  const par = (x: string, ...ys: string[]) => (a === x && ys.includes(b)) || (b === x && ys.includes(a)), g = [grupo(a), grupo(b)], tem = (x: Grupo) => g.includes(x);
  if (tem('seletivo') || a === b) return 0;
  if (tem('distrital')) return 120;
  if (par('L52', 'L29', 'L57', 'L02')) return 120;
  if (par('AL66', 'L98')) return 60;
  if (tem('catraca')) return tem('comum') || (tem('integracao') && !par(CATRACA, 'LC88', 'TR01')) ? 60 : 0;
  if (tem('integracao')) return tem('linhaT') || (tem('alimentadora') && (a === 'TR01' || b === 'TR01')) ? 0 : 60;
  return 0;
}
/** Troca dentro da mesma EPI: não passa na catraca, não cobra (Juliano, 28/12/2026). Seletivo e distrital têm tarifa própria. */
export const nomeEpi = (parada: string) => /^EPI\s+(\S+)/i.exec(parada.trim())?.[1]?.toLowerCase() ?? null;
export const mesmaEpi = (desceu: string, embarcou: string) => !!nomeEpi(desceu) && nomeEpi(desceu) === nomeEpi(embarcou);

export interface Embarque { linha: string; /** segundos */ embarque: number; /** trocou dentro da EPI, vindo do ônibus anterior */ naEpi?: boolean; /** embarcou numa EPI */ epi?: boolean }
export interface Custo { total: number; /** parte do total que é de linha distrital */ distrital: number; integrou: boolean; /** distrital sem tarifa conhecida */ confirmar: boolean }
/** Até 3 ônibus por tarifa, com o prazo contado do primeiro embarque. Vale sempre o último lugar onde a pessoa passou o cartão. */
export function custo(onibus: Embarque[], forma: Forma): Custo {
  const f = TARIFAS.formas[forma], propria = (l: string) => grupo(l) === 'seletivo' || grupo(l) === 'distrital';
  const r: Custo = { total: 0, distrital: 0, integrou: false, confirmar: false };
  let inicio = 0, n = 0, ultimo = '';
  onibus.forEach((o, i) => {
    if (i && o.naEpi && !propria(o.linha) && !propria(onibus[i - 1]!.linha)) { r.integrou = true; return; }
    const aqui = o.epi && !propria(o.linha) ? CATRACA : o.linha, prazo = ultimo && f.integra && n < 3 ? integra(ultimo, aqui) : 0;
    const t = tarifa(o.linha, forma), valor = t ?? DISTRITAL_DINHEIRO.LI103!;
    if (t === null) r.confirmar = true;
    // distrital: por ora só o valor da passagem, sem integração, até o Juliano confirmar a regra (28/12/2026)
    if (grupo(o.linha) === 'distrital') { r.total += valor; r.distrital += valor; ultimo = ''; return; }
    ultimo = aqui;
    if (prazo && o.embarque - inicio <= prazo * 60) { n++; r.integrou = true; return; }
    r.total += valor; inicio = o.embarque; n = 1;
  });
  return r;
}
