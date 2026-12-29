import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './i18n/LanguageContext';
import './index.css';

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error caught by recovery UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#090b10] text-slate-100 flex items-center justify-center p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h1 className="text-base font-semibold">Ayee&apos;sCube couldn&apos;t finish loading</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              A view module failed to load over the network. Tap reload to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Register service worker ONLY for web/PWA builds; inside native Capacitor APKs, local assets are
// already bundled in the binary and a WebView SW cache would trap stale HTML/JS across APK updates.
try {
  const isNative = Capacitor.isNativePlatform();
  if (import.meta.env.PROD && !isNative) {
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        registerSW({ immediate: true });
      })
      .catch(() => {});
  } else {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().catch(() => {});
          }
        })
        .catch(() => {});
    }
    if (isNative && 'caches' in window) {
      caches
        .keys()
        .then((keys) => {
          for (const key of keys) {
            caches.delete(key).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }
} catch {
  // ignore SW registration errors in restricted sandboxes
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </AppErrorBoundary>,
);
