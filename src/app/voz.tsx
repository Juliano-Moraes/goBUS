import { useEffect, useRef, useState } from 'react';

const Reco: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
export const temVoz = !!Reco;
const ehIphone = /iPhone|iPad/.test(navigator.userAgent);

/** O app fala. Termina quando acaba de falar, ou logo se o aparelho não tiver voz. */
export function falar(texto: string): Promise<void> {
  const s = window.speechSynthesis;
  if (!s) return Promise.resolve();
  return new Promise((ok) => {
    s.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'pt-BR'; u.onend = u.onerror = () => ok();
    setTimeout(ok, 1500 + texto.length * 90);
    s.speak(u);
  });
}

/** Espera a fala de agora terminar, para um aviso não cortar o outro. */
export function falarDepois(texto: string, vezes = 20) {
  if (vezes && window.speechSynthesis?.speaking) setTimeout(() => falarDepois(texto, vezes - 1), 500); else void falar(texto);
}

const ERROS: Record<string, string> = {
  'not-allowed': 'O microfone está bloqueado. Libere nas configurações do navegador, ou digite.', 'service-not-allowed': 'Este navegador não deixa usar a voz. Abra no Chrome, ou digite.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale perto do celular.', network: 'A voz precisa de internet. Tente de novo, ou digite.', 'audio-capture': 'Não achei o microfone. Você pode digitar.',
};
interface Props { ouvi: (texto: string) => void; parcial?: (texto: string) => void; pergunta?: string; grande?: boolean; rotulo: string }
export function Microfone({ ouvi, parcial, pergunta, grande, rotulo }: Props) {
  const [estado, setEstado] = useState<'' | 'perguntando' | 'ouvindo'>(''), [erro, setErro] = useState(''), [texto, setTexto] = useState(''), reco = useRef<any>(null), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; reco.current?.abort(); window.speechSynthesis?.cancel(); }; }, []);
  const tocar = async () => {
    if (estado) { reco.current?.stop(); reco.current = null; window.speechSynthesis?.cancel(); setEstado(''); return; }
    setErro(''); setTexto('');
    if (!Reco) { setErro('Este navegador não entende voz. Abra no Chrome, ou use o microfone do teclado.'); return; }
    const r = new Reco();
    reco.current = r;
    if (pergunta && !ehIphone) { setEstado('perguntando'); await falar(pergunta); if (!vivo.current || reco.current !== r) return; } // no iPhone, escutar só funciona logo após o toque
    r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 1;
    let final = '';
    r.onresult = (e: any) => { const t = [...e.results].map((x: any) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); final = t; setTexto(t); parcial?.(t); };
    r.onerror = (e: any) => { if (e.error !== 'aborted') setErro(ERROS[e.error] ?? 'Não consegui ouvir. Tente de novo, ou digite.'); };
    r.onend = () => { if (!vivo.current) return; setEstado(''); if (final) ouvi(final); };
    try { r.start(); setEstado('ouvindo'); } catch { setEstado(''); setErro('Não consegui abrir o microfone. Você pode digitar.'); }
  };
  return <div className={'voz' + (grande ? ' grande' : '')}>
    <button type="button" className={'mic' + (estado ? ' ligado' : '')} onClick={tocar} aria-label={rotulo}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a1 1 0 0 0-2 0 5 5 0 0 1-10 0 1 1 0 0 0-2 0 7 7 0 0 0 6 6.9V21H9a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2h-2v-3.1A7 7 0 0 0 19 11Z" /></svg>
      {grande && <span>{estado === 'ouvindo' ? 'Pode falar… (toque para parar)' : estado === 'perguntando' ? pergunta : rotulo}</span>}
    </button>
    {grande && texto && <p className="ouvido" aria-live="polite">“{texto}”</p>}{erro && <p className="faixa" role="alert">{erro}</p>}
  </div>;
}
