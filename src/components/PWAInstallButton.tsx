import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useSmoothPresence } from '../hooks/useSmoothTransition';
import { useI18n } from '../i18n/LanguageContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { t } = useI18n();

  const { mounted: modalMounted, ref: backdropRef } = useSmoothPresence<HTMLDivElement>(
    showIOSGuide,
    (el, eased) => {
      el.style.opacity = String(eased);
      el.style.pointerEvents = showIOSGuide ? 'auto' : 'none';
      const dialog = el.firstElementChild as HTMLElement | null;
      if (dialog) {
        const y = (1 - eased) * 56;
        const sc = 0.94 + eased * 0.06;
        dialog.style.opacity = String(eased);
        dialog.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      }
    },
  );

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label={t.pwa.installAppAria}
        title={t.pwa.installAppAria}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">{t.pwa.installShort}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={t.pwa.installIOSAria}
          title={t.pwa.installIOSTitle}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t.pwa.installShort}</span>
        </button>

        {modalMounted && (
          <div
            ref={backdropRef}
            aria-hidden={!showIOSGuide}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 will-change-[opacity]"
          >
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#181C24] p-5 shadow-xl text-slate-900 dark:text-slate-100 will-change-[transform,opacity]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold">{t.pwa.iosGuideTitle}</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.pwa.closeGuideAria}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <li>
                  {t.pwa.iosStep1Before}
                  <strong>{t.pwa.iosStep1Bold}</strong>
                  {t.pwa.iosStep1After}
                </li>
                <li>
                  {t.pwa.iosStep2Before}
                  <strong>{t.pwa.iosStep2Bold}</strong>
                  {t.pwa.iosStep2After}
                </li>
                <li>
                  {t.pwa.iosStep3Before}
                  <strong>{t.pwa.iosStep3Bold}</strong>
                  {t.pwa.iosStep3After}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                {t.pwa.gotIt}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
