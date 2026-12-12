'use client';

import * as React from 'react';
import Link from 'next/link';
import { ErrorState } from './ErrorState';
import { buttonVariants } from './button';
import { routes } from '@/lib/routes';

interface Props {
  children: React.ReactNode;
  resetKey?: string;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class FeatureErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected interface error occurred.';
    return { hasError: true, errorMessage: message };
  }

  override componentDidUpdate(prevProps: Props) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  override componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[FeatureErrorBoundary]', error);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="py-6">
          <ErrorState
            title={this.props.fallbackTitle ?? 'This view ran into a glitch'}
            message={this.state.errorMessage || 'Please reload this section or head back home.'}
            onRetry={this.handleReset}
            action={
              <Link
                href={routes.dashboard}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
              >
                Go Home
              </Link>
            }
          />
        </div>
      );
    }

    return this.props.children;
  }
}
