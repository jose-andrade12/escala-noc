import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './index.css';

// Limpa a flag de recuperação após carregamento bem-sucedido
try {
  sessionStorage.removeItem('noc_sw_recovery_done');
} catch {
  // Ignora bloqueio de storage
}

// Registra e atualiza o Service Worker automaticamente
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true);
  },
  onOfflineReady() {
    // Cache offline pronto para operação
  },
});

// Recarrega a aba quando um novo Service Worker assume o controle após deploy
if ('serviceWorker' in navigator) {
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregando) return;
    recarregando = true;
    window.location.reload();
  });
}

// Recupera automaticamente caso um módulo dinâmico falhe por atualização em andamento
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);