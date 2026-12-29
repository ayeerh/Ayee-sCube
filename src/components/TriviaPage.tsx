import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { TRIVIA_CATEGORIES, TRIVIA_FACTS, type TriviaFact } from '../data/triviaData';
import { useI18n } from '../i18n/LanguageContext';

const FACTS_PER_PAGE = 10;

interface TriviaPageProps {
  active: boolean;
}

export const TriviaPage: React.FC<TriviaPageProps> = ({ active }) => {
  const { lang, t } = useI18n();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number>(0); // 0 = All
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageAnimKey, setPageAnimKey] = useState(0);
  const [featuredId, setFeaturedId] = useState<number>(() => TRIVIA_FACTS[0]?.id ?? 1);
  const [featuredAnimKey, setFeaturedAnimKey] = useState(0);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of TRIVIA_CATEGORIES) {
      map.set(c.id, lang === 'vi' ? c.vi : c.en);
    }
    return map;
  }, [lang]);

  const filteredFacts = useMemo<TriviaFact[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return TRIVIA_FACTS.filter((fact) => {
      if (selectedCategory !== 0 && fact.categoryId !== selectedCategory) return false;
      if (!q) return true;
      const text = lang === 'vi' ? fact.vi : fact.en;
      const cat = (categoryMap.get(fact.categoryId) ?? '').toLowerCase();
      return (
        text.title.toLowerCase().includes(q) ||
        text.body.toLowerCase().includes(q) ||
        cat.includes(q) ||
        String(fact.id) === q
      );
    });
  }, [selectedCategory, searchQuery, lang, categoryMap]);

  const totalPages = Math.max(1, Math.ceil(filteredFacts.length / FACTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * FACTS_PER_PAGE;
  const pageFacts = filteredFacts.slice(startIdx, startIdx + FACTS_PER_PAGE);
  const progressPct = totalPages > 0 ? Math.round((safePage / totalPages) * 100) : 0;

  const featuredFact = useMemo(
    () => TRIVIA_FACTS.find((f) => f.id === featuredId) ?? TRIVIA_FACTS[0],
    [featuredId],
  );

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
    setPageAnimKey((k) => k + 1);
  }, [selectedCategory, searchQuery]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setPage(clamped);
    setPageAnimKey((k) => k + 1);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextFeatured = () => {
    const pool = filteredFacts.length > 0 ? filteredFacts : TRIVIA_FACTS;
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && pick.id === featuredId) {
      pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    }
    setFeaturedId(pick.id);
    setFeaturedAnimKey((k) => k + 1);
  };

  const pageNumbers = useMemo(() => {
    const nums: number[] = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
        nums.push(p);
      } else if (nums[nums.length - 1] !== -1) {
        nums.push(-1);
      }
    }
    return nums;
  }, [totalPages, safePage]);

  const featuredText = lang === 'vi' ? featuredFact.vi : featuredFact.en;
  const featuredCategory = categoryMap.get(featuredFact.categoryId) ?? '';

  return (
    <div
      ref={scrollContainerRef}
      className="w-full h-full overflow-y-auto subtle-scroll px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-14"
      tabIndex={active ? undefined : -1}
    >
      <div className="mx-auto max-w-[1020px] flex flex-col gap-6 sm:gap-8">
        {/* Editorial Header Band */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block w-6 h-[2px] rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #10b981 0%, #ef4444 100%)',
                }}
              />
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--studio-ink-muted)]">
                Ayee&apos;sCube Archive · 100 Facts
              </span>
            </div>
            <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--studio-ink)] leading-tight">
              {t.triviaPage.title}
            </h2>
            <p className="text-sm text-[var(--studio-ink-muted)] max-w-[54ch]">
              {t.triviaPage.subtitle}
            </p>
          </div>

          {/* Minimal inline search */}
          <div className="relative w-full sm:w-[240px] shrink-0">
            <Search className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--studio-ink-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.triviaPage.searchPlaceholder}
              className="w-full bg-transparent border-b border-[var(--studio-border)] focus:border-[var(--studio-ink)] pl-6 pr-6 py-2 text-sm text-[var(--studio-ink)] placeholder:text-[var(--studio-ink-muted)] focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.triviaPage.clearFilters}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Featured Editorial Spotlight (hidden while actively searching) */}
        {!searchQuery.trim() && (
          <section className="relative overflow-hidden rounded-2xl bg-[var(--studio-surface)] border border-[var(--studio-border)] px-5 py-5 sm:px-8 sm:py-7">
            {/* Subtle diagonal motion accent echoing the brand logo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
              style={{
                background: 'linear-gradient(180deg, #10b981 0%, #ffffff 50%, #ef4444 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-[0.14]"
              style={{
                background: 'radial-gradient(circle, rgba(239,68,68,0.65) 0%, rgba(16,185,129,0.28) 45%, transparent 72%)',
              }}
            />

            {/* Giant faded index numeral anchoring the composition */}
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute right-5 sm:right-8 bottom-[-10px] sm:bottom-[-18px] font-mono text-[76px] sm:text-[124px] font-bold leading-none tracking-tighter text-[var(--studio-ink)] opacity-[0.045] tabular-nums"
            >
              {String(featuredFact.id).padStart(2, '0')}
            </span>

            <div
              key={featuredAnimKey}
              className="ayee-fact-swap relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5"
            >
              <div className="max-w-[66ch]">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] mb-2.5">
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    #{String(featuredFact.id).padStart(2, '0')}
                  </span>
                  <span className="text-[var(--studio-ink-muted)] opacity-50">·</span>
                  <span className="text-[var(--studio-ink-muted)]">{featuredCategory}</span>
                </div>
                <h3 className="text-lg sm:text-[22px] font-bold tracking-tight text-[var(--studio-ink)] leading-snug">
                  {featuredText.title}
                </h3>
                <p className="mt-2 text-sm sm:text-[15px] text-[var(--studio-ink-muted)] leading-relaxed">
                  {featuredText.body}
                </p>
              </div>

              <button
                type="button"
                onClick={handleNextFeatured}
                className="group self-start sm:self-auto inline-flex items-center gap-2 rounded-full border border-[var(--studio-border)] hover:border-[var(--studio-ink)]/40 bg-[var(--studio-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--studio-ink)] transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 transition-transform duration-500 group-hover:rotate-180" />
                <span>{t.triviaPage.randomFact}</span>
              </button>
            </div>
          </section>
        )}

        {/* Underline Category Navigation Strip (zero box/pill clutter) */}
        <div className="border-b border-[var(--studio-border)]">
          <div className="flex flex-nowrap items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar -mb-px">
            <button
              type="button"
              onClick={() => setSelectedCategory(0)}
              className={`relative pb-3 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 0
                  ? 'font-semibold text-[var(--studio-ink)]'
                  : 'font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              {t.triviaPage.allCategories}{' '}
              <span className="font-mono text-[11px] opacity-60 tabular-nums">
                {TRIVIA_FACTS.length}
              </span>
              {selectedCategory === 0 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, #10b981 0%, #ef4444 100%)',
                  }}
                />
              )}
            </button>
            {TRIVIA_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`relative pb-3 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'font-semibold text-[var(--studio-ink)]'
                      : 'font-medium text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                  }`}
                >
                  <span className="font-mono text-[11px] opacity-50 mr-1.5 tabular-nums">
                    {String(cat.id).padStart(2, '0')}
                  </span>
                  {lang === 'vi' ? cat.vi : cat.en}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                      style={{
                        background: 'linear-gradient(90deg, #10b981 0%, #ef4444 100%)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline Editorial List (2 columns on desktop, clean open typography) */}
        {pageFacts.length > 0 ? (
          <div
            key={pageAnimKey}
            className="grid grid-cols-1 md:grid-cols-2 gap-x-10"
          >
            {pageFacts.map((fact, idx) => {
              const text = lang === 'vi' ? fact.vi : fact.en;
              const catName = categoryMap.get(fact.categoryId) ?? '';
              const isEmerald = fact.id % 2 === 1;
              return (
                <article
                  key={fact.id}
                  style={{ animationDelay: `${Math.min(idx, 9) * 35}ms` }}
                  className="ayee-fact-swap group relative border-b border-[var(--studio-border)] py-5 sm:py-6 pl-0 flex gap-4 sm:gap-5 items-start transition-colors"
                >
                  {/* Hover motion edge line echoing logo accent colors */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 bottom-[-1px] h-[2px] w-0 group-hover:w-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isEmerald ? 'bg-emerald-500/80' : 'bg-red-500/80'
                    }`}
                  />

                  <span
                    className={`font-mono text-2xl sm:text-[28px] font-bold leading-none tabular-nums tracking-tight shrink-0 w-10 sm:w-12 pt-0.5 transition-colors ${
                      isEmerald
                        ? 'text-[var(--studio-ink)]/22 group-hover:text-emerald-500'
                        : 'text-[var(--studio-ink)]/22 group-hover:text-red-500'
                    }`}
                  >
                    {String(fact.id).padStart(2, '0')}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[var(--studio-ink-muted)] mb-1">
                      {catName}
                    </p>
                    <h3 className="text-[15px] sm:text-base font-semibold text-[var(--studio-ink)] leading-snug">
                      {text.title}
                    </h3>
                    <p className="mt-1.5 text-[13.5px] sm:text-sm text-[var(--studio-ink-muted)] leading-relaxed">
                      {text.body}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center border-b border-[var(--studio-border)]">
            <p className="text-sm text-[var(--studio-ink-muted)]">{t.triviaPage.noResults}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(0);
                setSearchQuery('');
              }}
              className="mt-3.5 rounded-full border border-[var(--studio-border)] hover:border-[var(--studio-ink)]/40 px-4 py-1.5 text-xs font-semibold text-[var(--studio-ink)] transition-colors cursor-pointer"
            >
              {t.triviaPage.clearFilters}
            </button>
          </div>
        )}

        {/* Minimal Progress-Linked Pagination Footer */}
        {filteredFacts.length > 0 && (
          <footer className="flex flex-col items-center gap-4 pt-2">
            {/* Reading progress hairline */}
            <div className="w-full max-w-[320px] flex flex-col items-center gap-2">
              <div className="w-full h-[2px] rounded-full bg-[var(--studio-border)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, #10b981 0%, #ef4444 100%)',
                  }}
                />
              </div>
              <span className="text-[11px] font-medium text-[var(--studio-ink-muted)] tabular-nums">
                {t.triviaPage.showingRange(
                  startIdx + 1,
                  Math.min(startIdx + FACTS_PER_PAGE, filteredFacts.length),
                  filteredFacts.length,
                )}
              </span>
            </div>

            {filteredFacts.length > FACTS_PER_PAGE && (
              <nav
                aria-label="Trivia pagination"
                className="flex items-center justify-center gap-1.5 sm:gap-2"
              >
                <button
                  type="button"
                  onClick={() => goToPage(safePage - 1)}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--studio-border)] hover:border-[var(--studio-ink)]/40 px-3 py-1.5 text-xs font-medium text-[var(--studio-ink)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.triviaPage.prevPage}</span>
                </button>

                <div className="flex items-center gap-0.5 sm:gap-1">
                  {pageNumbers.map((num, idx) =>
                    num === -1 ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-1.5 text-xs text-[var(--studio-ink-muted)]"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        onClick={() => goToPage(num)}
                        aria-current={num === safePage ? 'page' : undefined}
                        className={`min-w-[32px] h-[32px] rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          num === safePage
                            ? 'bg-[var(--studio-ink)] text-[var(--studio-canvas)]'
                            : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)]'
                        }`}
                      >
                        {num}
                      </button>
                    ),
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => goToPage(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--studio-border)] hover:border-[var(--studio-ink)]/40 px-3 py-1.5 text-xs font-medium text-[var(--studio-ink)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="hidden sm:inline">{t.triviaPage.nextPage}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </nav>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
