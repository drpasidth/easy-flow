import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import AuthGate from './components/AuthGate';
import ErrorBoundary from './components/ErrorBoundary';
import { LanguageProvider } from './i18n/i18n';
import { ThemeProvider } from './context/ThemeContext';
import { applyTheme, getCurrentTheme } from './data/themes';
import { installTenantFetch } from './utils/tenantFetch';
import './index.css';

installTenantFetch();

// Apply theme immediately to prevent flash
applyTheme(getCurrentTheme());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LanguageProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <AuthGate>
            <App />
          </AuthGate>
        </ErrorBoundary>
      </ThemeProvider>
    </LanguageProvider>
  </React.StrictMode>
);
