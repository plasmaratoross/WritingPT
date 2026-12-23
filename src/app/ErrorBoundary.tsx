import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Last-resort fallback so an unexpected render error does not blank the app. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Writing Lab hit an unexpected error.', error, info);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="app-shell">
          <main id="main-content" className="site-main">
            <section className="error-panel" role="alert">
              <p className="eyebrow">Writing Lab</p>
              <h1>Something went wrong</h1>
              <p>
                Your saved questions, drafts and scores are still in this
                browser. Reload the page to try again.
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => window.location.reload()}
                >
                  Reload Writing Lab
                </button>
                <a className="button button--secondary" href="./#/">
                  Back to home
                </a>
              </div>
            </section>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
