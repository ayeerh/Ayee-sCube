import React, { useMemo, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import ayeescubeLogo from '../assets/ayeescube-logo.png';
import { preloadTurnSound } from '../cube/audio';
import { TRIVIA_CATEGORIES, TRIVIA_FACTS } from '../data/triviaData';
import { useI18n } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './FlagIcons';

interface SplashScreenProps {
  onEnter: () => void;
}

function pickRandomIndex(exclude?: number): number {
  if (TRIVIA_FACTS.length <= 1) return 0;
  let next = Math.floor(Math.random() * TRIVIA_FACTS.length);
  if (exclude !== undefined && next === exclude) {
    next = (next + 1) % TRIVIA_FACTS.length;
  }
  return next;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onEnter }) => {
  const { lang, t } = useI18n();
  const [factIndex, setFactIndex] = useState<number>(() => pickRandomIndex());
  const [swapKey, setSwapKey] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const fact = TRIVIA_FACTS[factIndex] ?? TRIVIA_FACTS[0];
  const category = useMemo(
    () => TRIVIA_CATEGORIES.find((c) => c.id === fact.categoryId),
    [fact.categoryId],
  );

  const factText = lang === 'vi' ? fact.vi : fact.en;
  const categoryLabel = category ? (lang === 'vi' ? category.vi : category.en) : '';

  const handleNextFact = () => {
    setFactIndex((prev) => pickRandomIndex(prev));
    setSwapKey((k) => k + 1);
  };

  const handleEnter = () => {
    if (leaving) return;
    preloadTurnSound();
    setLeaving(true);
    window.setTimeout(() => {
      onEnter();
    }, 560);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.metaTitle}
      className={`fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#090b10] pt-safe pb-safe transition-[opacity,transform] duration-[560ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        leaving ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Dynamic ambient backdrop echoing the logo's emerald & crimson kinetic swooshes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 42% at 72% 30%, rgba(239,68,68,0.16), transparent 72%), radial-gradient(ellipse 52% 42% at 28% 48%, rgba(16,185,129,0.15), transparent 72%), radial-gradient(circle at 50% 38%, rgba(255,255,255,0.045), transparent 60%)',
        }}
      />

      {/* Subtle architectural perspective dot/grid veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 68% 58% at 50% 42%, black 20%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 68% 58% at 50% 42%, black 20%, transparent 78%)',
        }}
      />

      {/* Minimal top strip */}
      <div className="relative z-10 flex items-center justify-end px-5 sm:px-8 pt-4 sm:pt-5 shrink-0">
        <LanguageSwitcher />
      </div>

      {/* Main kinetic stage (scrollable safely on very short mobile screens) */}
      <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar flex flex-col items-center px-6 py-8">
        <div className="my-auto w-full max-w-[540px] flex flex-col items-center text-center">
          {/* Logo centerpiece framed by sweeping dual orbital light arcs */}
          <div className="relative flex items-center justify-center w-[280px] h-[180px] sm:w-[400px] sm:h-[230px] mb-5 sm:mb-7">
            <svg
              aria-hidden="true"
              viewBox="0 0 400 400"
              className="pointer-events-none absolute w-[320px] h-[320px] sm:w-[430px] sm:h-[430px] opacity-85"
            >
              <defs>
                <linearGradient id="ayeeArcRed" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0" />
                  <stop offset="55%" stopColor="#ef4444" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="ayeeArcGreen" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                  <stop offset="58%" stopColor="#10b981" stopOpacity="0.68" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.9" />
                </linearGradient>
              </defs>

              <g className="ayee-orbit-cw" style={{ transformOrigin: '200px 200px' }}>
                <circle
                  cx="200"
                  cy="200"
                  r="152"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <path
                  d="M 200 48 A 152 152 0 0 1 348 164"
                  fill="none"
                  stroke="url(#ayeeArcRed)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              <g className="ayee-orbit-ccw" style={{ transformOrigin: '200px 200px' }}>
                <circle
                  cx="200"
                  cy="200"
                  r="176"
                  fill="none"
                  stroke="rgba(255,255,255,0.045)"
                  strokeWidth="1"
                  strokeDasharray="3 10"
                />
                <path
                  d="M 200 376 A 176 176 0 0 1 34 256"
                  fill="none"
                  stroke="url(#ayeeArcGreen)"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </g>
            </svg>

            <div className="ayee-logo-launch relative z-10">
              <img
                src={ayeescubeLogo}
                alt={t.metaTitle}
                draggable={false}
                className="ayee-logo-float w-[250px] sm:w-[360px] max-w-[78vw] h-auto object-contain select-none drop-shadow-[0_18px_42px_rgba(0,0,0,0.8)]"
              />
            </div>
          </div>

          {/* Razor-thin signature energy divider */}
          <div
            aria-hidden="true"
            className="w-44 sm:w-56 h-[1.5px] mb-6 sm:mb-7 opacity-90"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #10b981 24%, rgba(255,255,255,0.92) 50%, #ef4444 76%, transparent 100%)',
            }}
          />

          {/* Open editorial trivia quote (no heavy box!) */}
          <div
            key={swapKey}
            className="ayee-fact-swap relative w-full max-w-[460px] mb-8 sm:mb-9 px-2"
          >
            <div className="flex items-center justify-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/45 mb-2.5">
              <span className="font-mono text-emerald-400/90 tabular-nums">
                #{String(fact.id).padStart(2, '0')}
              </span>
              <span className="text-white/25">/</span>
              <span className="truncate max-w-[230px] sm:max-w-none">{categoryLabel}</span>
            </div>

            <h2 className="text-lg sm:text-[21px] font-semibold tracking-tight text-white leading-snug">
              {factText.title}
            </h2>
            <p className="mt-2 text-[13.5px] sm:text-sm text-white/68 leading-relaxed max-w-[44ch] mx-auto">
              {factText.body}
            </p>

            <button
              type="button"
              onClick={handleNextFact}
              className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t.splash.nextFact}</span>
            </button>
          </div>

          {/* Signature dynamic enter button echoing the logo's white/crimson/emerald rim */}
          <button
            type="button"
            onClick={handleEnter}
            className="ayee-sheen-btn group inline-flex items-center justify-center gap-3 rounded-full p-[1.5px] cursor-pointer active:scale-[0.97] transition-transform shadow-[0_14px_38px_rgba(0,0,0,0.55)]"
            style={{
              background:
                'linear-gradient(105deg, rgba(16,185,129,0.85) 0%, rgba(255,255,255,0.92) 50%, rgba(239,68,68,0.85) 100%)',
            }}
          >
            <span className="inline-flex items-center gap-2.5 rounded-full bg-[#0e1118] group-hover:bg-[#141923] px-7 sm:px-8 py-3 sm:py-3.5 text-sm sm:text-[15px] font-semibold tracking-tight text-white transition-colors">
              <span>{t.splash.readyCta}</span>
              <ArrowRight className="w-4 h-4 text-white/85 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
