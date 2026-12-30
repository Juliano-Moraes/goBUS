/** Aviso publicado pelo Caxias Urbano. `linhas`: ids das linhas afetadas. */
export interface Aviso { id: string; linhas: string[]; titulo: string; texto: string; de: number; ate: number }
/** Lê os avisos da fonte; item em formato inesperado é ignorado. */
export function lerAvisos(r: any): Aviso[] {
  return (Array.isArray(r) ? r : []).flatMap((a: any): Aviso[] => {
    const c = a?.content?.PT, titulo = typeof c?.[1] === 'string' ? c[1].trim() : '';
    if (!titulo) return [];
    const texto = String(c[2] ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter((l) => l && !/baixe gr[áa]tis|siga a gente/i.test(l)).join('\n');
    return [{ id: String(a.alertId), linhas: Array.isArray(a.affectedEntities?.routeIds) ? a.affectedEntities.routeIds.map(String) : [], titulo, texto, de: Number(a.activeFrom) || 0, ate: Number(a.activeTo) || Infinity }];
  });
}
/** Avisos valendo agora, os de poucas linhas primeiro: são os que mais interessam a quem usa a linha. */
export const avisosDe = (as: Aviso[], agora: Date, linhaId?: string) => as.filter((a) => a.de <= agora.getTime() && a.ate >= agora.getTime() && (!linhaId || a.linhas.includes(linhaId))).sort((a, b) => a.linhas.length - b.linhas.length);
