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
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] px-4">
          <div className="max-w-md rounded-3xl border border-[#E7E0D6] bg-white p-8 text-center shadow-xs">
            <h1 className="font-editorial text-3xl text-[#1C1917]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#57534E]">
              An unexpected error occurred while rendering this page.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/calendar')}
              className="mt-5 rounded-full bg-[#1C1917] px-5 py-2 text-xs font-medium text-[#FAF7F2] cursor-pointer"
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
