import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

window.addEventListener('error', (e) => console.error('[global] Hata:', e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => console.error('[global] İşlenmeyen promise:', e.reason));

if (import.meta.env.PROD) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
