import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './themes/tokens.css';
import { App } from './App';
import { requestPersistentStorage } from './storage/local';

void requestPersistentStorage();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element bulunamadı.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);