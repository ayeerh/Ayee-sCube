import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface UpdateInfo {
  sha: string;
  version: string | null;
  downloadUrl: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

const DISMISSED_KEY = 'ayeescube_dismissed_android_sha_v1';
const CHECK_THROTTLE_MS = 30 * 60 * 1000;
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA_PATTERN = /\b([0-9a-f]{40})\b/i;
const VERSION_PATTERN = /v?(\d+\.\d+\.\d+)/i;

function isSafeGitHubUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
  } catch {
    return false;
  }
}

function getDismissedSha(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function setDismissedSha(sha: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, sha);
  } catch {
    // ignore storage errors
  }
}

export const AndroidUpdateBanner: React.FC = () => {
  const { t } = useI18n();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    // Only check for APK updates inside the native Android app (web/PWA auto-updates automatically)
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return;
    }

    const repo = String(import.meta.env.VITE_GITHUB_REPO ?? '').trim();
    const currentSha = String(import.meta.env.VITE_APP_BUILD_SHA ?? '').trim().toLowerCase();
    if (!repo || !REPO_PATTERN.test(repo) || !currentSha) {
      return;
    }

    let cancelled = false;
    let lastCheckedAt = 0;

    const checkForUpdate = async () => {
      const now = Date.now();
      if (now - lastCheckedAt < CHECK_THROTTLE_MS) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      lastCheckedAt = now;

      try {
        const res = await fetch(
          `https://api.github.com/repos/${repo}/releases/tags/latest-android`,
          {
            headers: { Accept: 'application/vnd.github+json' },
            cache: 'no-store',
          },
        );
        if (!res.ok) return;

        const data = (await res.json()) as GitHubReleaseResponse;
        const body = typeof data.body === 'string' ? data.body : '';
        const name = typeof data.name === 'string' ? data.name : '';

        const shaMatch = body.match(SHA_PATTERN);
        const remoteSha = shaMatch ? shaMatch[1].toLowerCase() : '';
        if (!remoteSha || remoteSha === currentSha) return;
        if (getDismissedSha() === remoteSha) return;

        const assets = Array.isArray(data.assets) ? data.assets : [];
        const releaseAsset = assets.find(
          (a) => a.name === 'AyeesCube-release.apk' && isSafeGitHubUrl(a.browser_download_url),
        );
        const debugAsset = assets.find(
          (a) => a.name === 'AyeesCube-android.apk' && isSafeGitHubUrl(a.browser_download_url),
        );
        const fallbackUrl = isSafeGitHubUrl(data.html_url) ? data.html_url : '';
        const downloadUrl =
          releaseAsset?.browser_download_url ??
          debugAsset?.browser_download_url ??
          fallbackUrl;

        if (!downloadUrl || cancelled) return;

        const versionMatch = name.match(VERSION_PATTERN) ?? body.match(VERSION_PATTERN);
        setUpdate({
          sha: remoteSha,
          version: versionMatch ? `v${versionMatch[1]}` : null,
          downloadUrl,
        });
      } catch {
        // Stay silent when offline, rate-limited, or repository is private
      }
    };

    void checkForUpdate();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!update) return null;

  const handleDismiss = () => {
    setDismissedSha(update.sha);
    setUpdate(null);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t.androidUpdate.title}
      className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-auto sm:max-w-md z-[60] rounded-xl border border-amber-400/45 bg-[var(--studio-surface)] px-3.5 py-2.5 text-[var(--studio-ink)] shadow-xl"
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
              target="_blank"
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
              className="rounded-lg border border-[var(--studio-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--studio-ink-muted)] transition-colors hover:text-[var(--studio-ink)]"
            >
              {t.androidUpdate.later}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.androidUpdate.later}
          className="rounded-md p-1 text-[var(--studio-ink-muted)] transition-colors hover:text-[var(--studio-ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
