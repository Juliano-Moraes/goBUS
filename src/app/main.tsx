import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './estilo.css';
createRoot(document.getElementById('app')!).render(<App />);

// Saiu versão nova com o app aberto: as peças antigas somem do servidor. Recarrega (no máximo 1 vez por minuto).
addEventListener('vite:preloadError', (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('recarregou') ?? 0) < 60_000) return;
    sessionStorage.setItem('recarregou', String(Date.now()));
  } catch { return; }
  e.preventDefault();
  location.reload();
});
