import React from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './styles/globals.css';
import { router } from './router.jsx';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { SettingsProvider } from './settings/SettingsProvider.jsx';

if (typeof document !== 'undefined') {
  const syncVisibility = () => {
    document.documentElement.dataset.visibility = document.hidden ? 'hidden' : 'visible';
  };
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SettingsProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </SettingsProvider>
  </React.StrictMode>,
);
