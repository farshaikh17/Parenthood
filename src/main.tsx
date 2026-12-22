import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { SingleWriterGate } from './components/SingleWriterGate';
import { keepForOffline } from './pwa/offline';
import './index.css';

keepForOffline();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SingleWriterGate>
      <App />
    </SingleWriterGate>
  </StrictMode>,
);
