import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import GlobalErrorBoundary from './components/GlobalErrorBoundary.jsx'
import './index.css'

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let refreshing = false;
  let hadController = Boolean(navigator.serviceWorker.controller);
  let lastUpdateCheckAt = 0;

  const checkForAppUpdate = () => {
    const now = Date.now();
    if (now - lastUpdateCheckAt < 10000) return;
    lastUpdateCheckAt = now;

    navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (registration) {
          registration.update().catch(() => {});
        }
      })
      .catch(() => {});
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', checkForAppUpdate);
  window.addEventListener('focus', checkForAppUpdate);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForAppUpdate();
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <App />
    </GlobalErrorBoundary>
  </React.StrictMode>,
)
