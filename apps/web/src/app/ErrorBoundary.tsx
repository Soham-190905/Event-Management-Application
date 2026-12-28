import { Component, type ReactNode } from 'react';

/** Uses no MUI and no providers, so it still works if one of them is the cause. */
export function ErrorFallback() {
  return (
    <main role="alert">
      <h1>Something went wrong</h1>
      <p>Please reload the page.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Reload page
      </button>
    </main>
  );
}

interface Props {
  children: ReactNode;
}

/** For errors outside the pages. Each page has its own `errorElement` in the router. */
export class ErrorBoundary extends Component<Props, { hasError: boolean }> {
  override state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  override render() {
    return this.state.hasError ? <ErrorFallback /> : this.props.children;
  }
}
