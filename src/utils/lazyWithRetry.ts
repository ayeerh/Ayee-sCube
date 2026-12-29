import React, { lazy, type ComponentType } from 'react';

const RETRY_DELAYS_MS = [500, 1200, 2400, 4000];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function isRetryableImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    /failed to fetch dynamically imported module/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /importing a module script failed/i.test(msg) ||
    /loading chunk/i.test(msg) ||
    /network/i.test(msg) ||
    /fetch/i.test(msg)
  );
}

/**
 * Wraps React.lazy with automatic exponential-backoff retries so transient
 * sandbox rate limits or dev-server restarts do not permanently break a view.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt === RETRY_DELAYS_MS.length || !isRetryableImportError(err)) {
          break;
        }
        await wait(RETRY_DELAYS_MS[attempt]);
      }
    }
    throw lastError;
  });
}
