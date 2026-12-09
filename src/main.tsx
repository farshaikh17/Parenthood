import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { SingleWriterGate } from './components/SingleWriterGate';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const script = new URL(import.meta.env.BASE_URL + 'sw.js', document.baseURI);
    void navigator.serviceWorker.register(script, { updateViaCache: 'none' })
      .catch(() => console.warn('Offline access could not be set up.'));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SingleWriterGate>
      <App />
    </SingleWriterGate>
  </StrictMode>,
);
