import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { keepForOffline } from '../pwa/offline';
import { Quiet } from './Quiet';
import '../index.css';

keepForOffline();
createRoot(document.getElementById('root')!).render(<StrictMode><Quiet /></StrictMode>);
