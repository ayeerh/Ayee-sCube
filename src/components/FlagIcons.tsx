import React, { useId } from 'react';
import { useI18n } from '../i18n/LanguageContext';

interface FlagIconProps {
  className?: string;
}

/** Crisp inline SVG Union Jack (UK) flag — renders consistently across Windows, macOS, Android, and iOS. */
export const UKFlagIcon: React.FC<FlagIconProps> = ({ className = 'w-5 h-3.5' }) => {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 60 40"
      aria-hidden="true"
      className={`${className} shrink-0 rounded-[2px] overflow-hidden ring-1 ring-black/15 dark:ring-white/15`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="60" height="40" rx="4" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="60" height="40" fill="#012169" />
        {/* White diagonal saltire */}
        <path d="M0 0 L60 40 M60 0 L0 40" stroke="#FFFFFF" strokeWidth="8" />
        {/* Red diagonal saltire */}
        <path d="M0 0 L60 40 M60 0 L0 40" stroke="#C8102E" strokeWidth="4" />
        {/* White St George cross backing */}
        <path d="M30 0 V40 M0 20 H60" stroke="#FFFFFF" strokeWidth="13.3" />
        {/* Red St George cross */}
        <path d="M30 0 V40 M0 20 H60" stroke="#C8102E" strokeWidth="8" />
      </g>
    </svg>
  );
};

/** Crisp inline SVG Vietnam national flag (crimson field with centered golden 5-point star). */
export const VietnamFlagIcon: React.FC<FlagIconProps> = ({ className = 'w-5 h-3.5' }) => (
  <svg
    viewBox="0 0 60 40"
    aria-hidden="true"
    className={`${className} shrink-0 rounded-[2px] overflow-hidden ring-1 ring-black/15 dark:ring-white/15`}
  >
    <rect width="60" height="40" rx="4" fill="#DA251D" />
    <polygon
      points="30,8 32.9,16.9 42.3,16.9 34.7,22.4 37.6,31.3 30,25.8 22.4,31.3 25.3,22.4 17.7,16.9 27.1,16.9"
      fill="#FFCD00"
    />
  </svg>
);

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.languageLabel}
      className="inline-flex items-center p-0.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        aria-label={t.switchToEnglish}
        title={t.switchToEnglish}
        className={`inline-flex items-center gap-1 rounded-md px-1.5 sm:px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'en'
            ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm ring-1 ring-blue-500/40'
            : 'text-[var(--studio-ink-muted)] opacity-70 hover:opacity-100 hover:text-[var(--studio-ink)]'
        }`}
      >
        <UKFlagIcon className="w-[18px] h-3" />
        <span className="hidden lg:inline">EN</span>
      </button>
      <button
        type="button"
        onClick={() => setLang('vi')}
        aria-pressed={lang === 'vi'}
        aria-label={t.switchToVietnamese}
        title={t.switchToVietnamese}
        className={`inline-flex items-center gap-1 rounded-md px-1.5 sm:px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'vi'
            ? 'bg-[var(--studio-surface)] text-[var(--studio-ink)] shadow-sm ring-1 ring-blue-500/40'
            : 'text-[var(--studio-ink-muted)] opacity-70 hover:opacity-100 hover:text-[var(--studio-ink)]'
        }`}
      >
        <VietnamFlagIcon className="w-[18px] h-3" />
        <span className="hidden lg:inline">VN</span>
      </button>
    </div>
  );
};
