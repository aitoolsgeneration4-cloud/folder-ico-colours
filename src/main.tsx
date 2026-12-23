import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PWAGate } from './components/PWAGate.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <PWAGate>
    <App />
  </PWAGate>
);
