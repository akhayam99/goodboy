import { Component, type ErrorInfo, type ReactNode } from 'react';
import { cn } from '../cn';
import { tintClasses } from '../tint';
import { ScrollFade } from './ScrollFade';

const dangerTint = tintClasses('danger');

export type ErrorReportRequest = {
  readonly error: Error;
  readonly componentStack: string | null;
};

export type ErrorFallbackRequest = ErrorReportRequest & {
  readonly reset: () => void;
};

type Props = {
  readonly children: ReactNode;
  readonly renderFallback?: (request: ErrorFallbackRequest) => ReactNode;
  readonly describeError?: (error: Error) => string;
  readonly renderReport?: (request: ErrorReportRequest) => ReactNode;
  readonly onCatch?: (request: ErrorReportRequest) => void;
};

type ErrorBoundaryState = {
  readonly error: Error | null;
  readonly componentStack: string | null;
};

const CLEARED_STATE: ErrorBoundaryState = {
  error: null,
  componentStack: null,
};

export class ErrorBoundary extends Component<Props, ErrorBoundaryState> {
  override state: ErrorBoundaryState = CLEARED_STATE;

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error, componentStack: null };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[error-boundary]', error, info.componentStack);
    const componentStack = info.componentStack ?? null;
    this.setState({ componentStack });
    this.props.onCatch?.({ error, componentStack });
  }

  reset = (): void => {
    this.setState(CLEARED_STATE);
  };

  reload = (): void => {
    window.location.reload();
  };

  override render(): ReactNode {
    const { error, componentStack } = this.state;
    const { describeError, renderReport, renderFallback } = this.props;
    if (error === null) {
      return this.props.children;
    }
    if (renderFallback != null) {
      return renderFallback({ error, componentStack, reset: this.reset });
    }

    return (
      <ScrollFade
        className="h-screen w-screen bg-background"
        viewportClassName="flex min-h-full flex-col items-center justify-center gap-default p-inset text-foreground"
      >
        <div
          role="alert"
          className={cn(
            'flex w-full max-w-xl flex-col gap-default rounded-lg border bg-subtle p-default shadow-md',
            dangerTint.border,
          )}
        >
          <h1 className="text-title">Something went wrong</h1>
          <p className="text-body text-muted-foreground">
            Goodboy hit a runtime error and stopped rendering. Your data is safe: sessions, agents,
            and providers are all persisted to disk. Retry first, and reload only if the screen
            comes back broken.
          </p>
          <ScrollFade className="max-h-40" viewportClassName="rounded-sm bg-muted px-3 py-2">
            <pre className="whitespace-pre-wrap break-words text-meta text-danger">
              {describeError == null ? error.message : describeError(error)}
            </pre>
          </ScrollFade>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.reset}
              className="rounded-sm bg-primary-solid px-3 py-2 text-meta font-semibold text-on-primary hover:bg-primary-solid-hover"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={this.reload}
              className="rounded-sm border border-border px-3 py-2 text-meta font-semibold text-foreground hover:bg-hover"
            >
              Reload
            </button>
          </div>
        </div>
        {renderReport != null ? (
          <div className="w-full max-w-xl">{renderReport({ error, componentStack })}</div>
        ) : null}
      </ScrollFade>
    );
  }
}
