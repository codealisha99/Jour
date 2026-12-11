import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080808] px-4">
          <div className="max-w-md rounded-3xl bg-[#FFF3D9] p-8 text-center text-[#080808]">
            <h1 className="font-editorial text-4xl">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#44403C]">
              An unexpected error occurred while rendering this page.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/calendar')}
              className="mt-5 rounded-full bg-[#080808] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D9] cursor-pointer"
            >
              Return to calendar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
