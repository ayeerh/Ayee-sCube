import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ViewErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ViewErrorBoundaryState {
  hasError: boolean;
  isImportError: boolean;
  retryKey: number;
}

/**
 * Isolates dynamic chunk load or render failures to a single view panel
 * so the rest of the app (header, tabs, and other views) keeps working.
 */
export class ViewErrorBoundary extends Component<ViewErrorBoundaryProps, ViewErrorBoundaryState> {
  state: ViewErrorBoundaryState = { hasError: false, isImportError: false, retryKey: 0 };

  static getDerivedStateFromError(error: Error): Partial<ViewErrorBoundaryState> {
    const msg = error?.message ?? '';
    const isImportError =
      /failed to fetch dynamically imported module/i.test(msg) ||
      /error loading dynamically imported module/i.test(msg) ||
      /importing a module script failed/i.test(msg) ||
      /loading chunk/i.test(msg);
    return { hasError: true, isImportError };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error handled cleanly via inline retry UI
  }

  private handleRetry = () => {
    if (this.state.isImportError) {
      window.location.reload();
      return;
    }
    this.setState((prev) => ({ hasError: false, isImportError: false, retryKey: prev.retryKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[var(--studio-canvas)] text-[var(--studio-ink)]">
          <div className="max-w-sm space-y-3 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-6">
            <h3 className="text-base font-semibold">
              {this.props.label} didn&apos;t finish loading
            </h3>
            <p className="text-xs text-[var(--studio-ink-muted)] leading-relaxed">
              The connection was briefly interrupted. Tap Retry to load this view again.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-[var(--studio-border)] px-3.5 py-2 text-xs font-medium text-[var(--studio-ink)] hover:bg-[var(--studio-surface-subtle)] transition-colors cursor-pointer"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <div key={this.state.retryKey} className="w-full h-full contents">{this.props.children}</div>;
  }
}
