import { Capacitor } from '@capacitor/core';
import { avisosDaViagem } from '../regras/lembrete.ts';
/** Está no aplicativo instalado (Android ou iPhone), e não no navegador? */
export const noAplicativo = () => Capacitor.isNativePlatform();
/** No site, o servidor é o próprio endereço. No aplicativo, as telas vêm do aparelho e os dados do servidor em VITE_SERVIDOR. */
export const doServidor = (caminho: string) => (noAplicativo() ? import.meta.env.VITE_SERVIDOR ?? '' : '') + caminho;

const IDS = [15, 5, 0].map((m) => ({ id: 9000 + m }));
const CANAL = { id: 'viagem', name: 'Viagem', description: 'Avisa a hora de sair e quando o ônibus sai', importance: 5, visibility: 1, vibration: true } as const;
/** Devolve o módulo, e não o plugin: o plugin responde a qualquer nome, até "then", e o await nele nunca termina. */
const modulo = () => import('@capacitor/local-notifications');
/** Deixa os avisos marcados no relógio do celular: tocam com a tela bloqueada e com o app fechado. false = a pessoa não permitiu, ou não é o aplicativo. */
export async function agendarNoCelular(inicio: number, para: string): Promise<boolean> {
  if (!noAplicativo()) return false;
  try {
    const { LocalNotifications: n } = await modulo();
    if ((await n.requestPermissions()).display !== 'granted') return false;
    if (Capacitor.getPlatform() === 'android') await n.createChannel(CANAL);
    await n.registerActionTypes({ types: [{ id: 'viagem', actions: [{ id: 'iniciar', title: 'Iniciar viagem', foreground: true }] }] });
    await n.cancel({ notifications: IDS });
    await n.schedule({ notifications: avisosDaViagem(inicio, para, Date.now() / 1000).map((a) => ({ id: 9000 + a.min, title: a.titulo, body: a.texto, schedule: { at: new Date(a.em * 1000), allowWhileIdle: true }, channelId: 'viagem', actionTypeId: 'viagem', interruptionLevel: 'timeSensitive' as const })) });
    return true;
  } catch { return false; }
}
/** Aviso na hora, para quando o app está em segundo plano. */
export async function notificarJa(titulo: string, texto: string) {
  try {
    if (noAplicativo()) {
      const { LocalNotifications: n } = await modulo();
      if (Capacitor.getPlatform() === 'android') await n.createChannel(CANAL);
      await n.schedule({ notifications: [{ id: 9100, title: titulo, body: texto, channelId: CANAL.id }] });
    } else if ('Notification' in window && Notification.permission === 'granted') new Notification(titulo, { body: texto, tag: 'onibus' });
  } catch { /* sem notificação: o aviso está na tela */ }
}
export async function desmarcarNoCelular() { if (noAplicativo()) try { await (await modulo()).LocalNotifications.cancel({ notifications: IDS }); } catch { /* nada marcado */ } }
/** Tocou em "Iniciar viagem" no aviso, mesmo com o app fechado. */
export function aoIniciarPeloAviso(f: () => void): () => void {
  if (!noAplicativo()) return () => {};
  let largar = () => {}, vale = true;
  modulo().then((m) => m.LocalNotifications.addListener('localNotificationActionPerformed', (x) => { if (x.actionId === 'iniciar') f(); })).then((h) => { largar = () => void h.remove(); if (!vale) largar(); }).catch(() => {});
  return () => { vale = false; largar(); };
}
