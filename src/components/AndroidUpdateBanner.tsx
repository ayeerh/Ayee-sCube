import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface UpdateInfo {
  key: string;
  version: string | null;
  downloadUrl: string;
}

interface AndroidUpdateBannerProps {
  /** Called once on mount when the pre-splash update check finishes or reaches its fast timeout. */
  onInitialCheckComplete?: () => void;
  /** Called whenever a blocking pre-splash update dialog is shown or dismissed. */
  onBlockingChange?: (blocking: boolean) => void;
  /** When true (before splash screen appears), render centered full-screen over dark launch backdrop. */
  preSplash?: boolean;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  draft?: boolean;
  assets?: GitHubReleaseAsset[];
}

interface VersionManifestResponse {
  version?: string;
  tag?: string;
  sha?: string;
  downloadUrl?: string;
}

const DISMISSED_KEY = 'ayeescube_dismissed_android_update_v2';
const CHECK_THROTTLE_MS = 15 * 1000;
const INITIAL_GATE_TIMEOUT_MS = 2200;
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA_PATTERN = /\b([0-9a-f]{40})\b/i;
const VERSION_PATTERN = /v?(\d+\.\d+\.\d+)/i;

function isSafeGitHubUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' ||
        parsed.hostname.endsWith('.githubusercontent.com'))
    );
  } catch {
    return false;
  }
}

function parseVersionParts(raw: string | undefined | null): [number, number, number] | null {
  if (!raw) return null;
  const match = raw.match(VERSION_PATTERN);
  if (!match) return null;
  const parts = match[1].split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return [parts[0], parts[1], parts[2]];
}

function isVersionNewer(remoteRaw: string | null, currentRaw: string): boolean {
  const remote = parseVersionParts(remoteRaw);
  const current = parseVersionParts(currentRaw);
  if (!remote || !current) return false;
  for (let i = 0; i < 3; i++) {
    if (remote[i] > current[i]) return true;
    if (remote[i] < current[i]) return false;
  }
  return false;
}

function getDismissedKey(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function setDismissedKey(key: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, key);
  } catch {
    // ignore storage errors
  }
}

function compareVersions(aRaw: string | null, bRaw: string | null): number {
  const a = parseVersionParts(aRaw);
  const b = parseVersionParts(bRaw);
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

function extractUpdateFromRelease(
  data: GitHubReleaseResponse,
  currentSha: string,
  currentVersion: string,
): UpdateInfo | null {
  if (data.draft) return null;

  const body = typeof data.body === 'string' ? data.body : '';
  const name = typeof data.name === 'string' ? data.name : '';
  const tagName = typeof data.tag_name === 'string' ? data.tag_name : '';

  const shaMatch = body.match(SHA_PATTERN);
  const remoteSha = shaMatch ? shaMatch[1].toLowerCase() : '';
  const versionMatch =
    tagName.match(VERSION_PATTERN) ??
    name.match(VERSION_PATTERN) ??
    body.match(VERSION_PATTERN);
  const remoteVersion = versionMatch ? versionMatch[1] : null;

  // When both versions parse, never advertise an equal or older version even if commit SHA differs
  const bothVersionsKnown = Boolean(parseVersionParts(remoteVersion) && parseVersionParts(currentVersion));
  const versionNewer = isVersionNewer(remoteVersion, currentVersion);
  const shaChanged = Boolean(!bothVersionsKnown && remoteSha && currentSha && remoteSha !== currentSha);

  if (!versionNewer && !shaChanged) {
    return null;
  }

  const assets = Array.isArray(data.assets) ? data.assets : [];
  const releaseAsset = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      /release.*\.apk$/i.test(a.name) &&
      isSafeGitHubUrl(a.browser_download_url),
  );
  const apkAsset = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      isSafeGitHubUrl(a.browser_download_url),
  );
  const fallbackUrl = isSafeGitHubUrl(data.html_url) ? data.html_url : '';
  const downloadUrl =
    releaseAsset?.browser_download_url ??
    apkAsset?.browser_download_url ??
    fallbackUrl;

  if (!downloadUrl) return null;

  return {
    key: remoteSha || `v${remoteVersion}`,
    version: remoteVersion ? `v${remoteVersion}` : null,
    downloadUrl,
  };
}

export const AndroidUpdateBanner: React.FC<AndroidUpdateBannerProps> = ({
  onInitialCheckComplete,
  onBlockingChange,
  preSplash = false,
}) => {
  const { t } = useI18n();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const onInitialDoneRef = useRef(onInitialCheckComplete);
  onInitialDoneRef.current = onInitialCheckComplete;
  const onBlockingRef = useRef(onBlockingChange);
  onBlockingRef.current = onBlockingChange;

  useEffect(() => {
    let settledInitial = false;
    const finishInitial = (blocking: boolean) => {
      if (!settledInitial) {
        settledInitial = true;
        onBlockingRef.current?.(blocking);
        onInitialDoneRef.current?.();
      } else if (blocking) {
        onBlockingRef.current?.(true);
      }
    };

    // Only check for APK updates inside the native Android app (web/PWA auto-updates automatically)
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      finishInitial(false);
      return;
    }

    const repo = String(import.meta.env.VITE_GITHUB_REPO ?? '').trim();
    const currentSha = String(import.meta.env.VITE_APP_BUILD_SHA ?? '').trim().toLowerCase();
    const currentVersion = String(import.meta.env.VITE_APP_VERSION ?? '').trim();
    if (!repo || !REPO_PATTERN.test(repo) || (!currentSha && !currentVersion)) {
      finishInitial(false);
      return;
    }

    let cancelled = false;
    let lastCheckedAt = 0;

    const gateTimer = window.setTimeout(() => {
      finishInitial(false);
    }, INITIAL_GATE_TIMEOUT_MS);

    const applyCandidate = (candidate: UpdateInfo | null): boolean => {
      if (!candidate || cancelled) return false;
      if (getDismissedKey() === candidate.key) {
        finishInitial(false);
        return true;
      }
      setUpdate(candidate);
      finishInitial(true);
      return true;
    };

    const checkForUpdate = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheckedAt < CHECK_THROTTLE_MS) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        finishInitial(false);
        return;
      }
      lastCheckedAt = now;

      const cacheBust = `t=${now}`;

      // 1) Query recent releases and pick the strictly highest semantic version with a valid APK
      try {
        const res = await fetch(
          `https://api.github.com/repos/${repo}/releases?per_page=8&${cacheBust}`,
        );
        if (res.ok) {
          const list = (await res.json()) as GitHubReleaseResponse[];
          if (Array.isArray(list)) {
            let best: UpdateInfo | null = null;
            for (const rel of list) {
              const candidate = extractUpdateFromRelease(rel, currentSha, currentVersion);
              if (candidate && (!best || compareVersions(candidate.version, best.version) > 0)) {
                best = candidate;
              }
            }
            if (applyCandidate(best)) return;
          }
        }
      } catch {
        // continue to /releases/latest fallback
      }

      // 2) Fallback: check /releases/latest endpoint directly
      try {
        const res = await fetch(
          `https://api.github.com/repos/${repo}/releases/latest?${cacheBust}`,
        );
        if (res.ok) {
          const data = (await res.json()) as GitHubReleaseResponse;
          const candidate = extractUpdateFromRelease(data, currentSha, currentVersion);
          if (applyCandidate(candidate)) return;
        }
      } catch {
        // continue to CDN manifest fallback
      }

      // 3) Rate-limit-free fallback: fetch version.json directly from GitHub Release Downloads
      try {
        const res = await fetch(
          `https://github.com/${repo}/releases/latest/download/version.json?${cacheBust}`,
        );
        if (res.ok) {
          const manifest = (await res.json()) as VersionManifestResponse;
          const remoteSha = typeof manifest.sha === 'string' ? manifest.sha.trim().toLowerCase() : '';
          const remoteVersion = parseVersionParts(manifest.version ?? manifest.tag)?.join('.') ?? null;
          const shaChanged = Boolean(remoteSha && currentSha && remoteSha !== currentSha);
          const versionNewer = isVersionNewer(remoteVersion, currentVersion);
          if ((shaChanged || versionNewer) && isSafeGitHubUrl(manifest.downloadUrl)) {
            if (
              applyCandidate({
                key: remoteSha || `v${remoteVersion}`,
                version: remoteVersion ? `v${remoteVersion}` : null,
                downloadUrl: manifest.downloadUrl,
              })
            ) {
              return;
            }
          }
        }
      } catch {
        // Stay silent when offline or repository is private
      }

      finishInitial(false);
    };

    void checkForUpdate(true).finally(() => {
      window.clearTimeout(gateTimer);
    });

    const onResume = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    const onOnline = () => {
      void checkForUpdate(true);
    };

    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.clearTimeout(gateTimer);
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!update) return null;

  const handleDismiss = () => {
    setDismissedKey(update.key);
    setUpdate(null);
    onBlockingRef.current?.(false);
  };

  if (preSplash) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-live="polite"
        aria-label={t.androidUpdate.title}
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[#090b10] px-5 pt-safe pb-safe"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 52% 42% at 72% 30%, rgba(239,68,68,0.14), transparent 72%), radial-gradient(ellipse 52% 42% at 28% 58%, rgba(16,185,129,0.13), transparent 72%)',
          }}
        />
        <div className="relative z-10 w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[var(--studio-surface)] p-5 text-[var(--studio-ink)] shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-base font-semibold leading-tight">
                  {t.androidUpdate.title}
                </p>
                {update.version && (
                  <span className="shrink-0 font-mono text-xs font-semibold text-amber-400">
                    {update.version}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--studio-ink-muted)] leading-relaxed">
                {t.androidUpdate.subtitle}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2.5">
            <a
              href={update.downloadUrl}
              rel="noopener noreferrer"
              onClick={handleDismiss}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#17140d] transition-colors hover:bg-amber-300"
            >
              <Download className="h-4 w-4" />
              {t.androidUpdate.download}
            </a>
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-xl border border-[var(--studio-border)] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[var(--studio-ink-muted)] transition-colors hover:text-[var(--studio-ink)] cursor-pointer"
            >
              {t.androidUpdate.later}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t.androidUpdate.title}
      className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-auto sm:max-w-md z-[120] rounded-xl border border-amber-400/45 bg-[var(--studio-surface)] px-3.5 py-2.5 text-[var(--studio-ink)] shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-400">
          <Download className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold leading-tight truncate">
              {t.androidUpdate.title}
            </p>
            {update.version && (
              <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-400">
                {update.version}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--studio-ink-muted)] leading-snug">
            {t.androidUpdate.subtitle}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <a
              href={update.downloadUrl}
              rel="noopener noreferrer"
              onClick={handleDismiss}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-[#17140d] transition-colors hover:bg-amber-300"
            >
              <Download className="h-3.5 w-3.5" />
              {t.androidUpdate.download}
            </a>
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-lg border border-[var(--studio-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--studio-ink-muted)] transition-colors hover:text-[var(--studio-ink)] cursor-pointer"
            >
              {t.androidUpdate.later}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.androidUpdate.later}
          className="rounded-md p-1 text-[var(--studio-ink-muted)] transition-colors hover:text-[var(--studio-ink)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
