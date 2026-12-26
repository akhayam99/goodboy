import { useId, type KeyboardEventHandler, type ReactNode, type Ref } from 'react';
import { cn } from '../cn';
import { FOCUS_RING } from '../focusRing';
import type { Tone } from '../tint';
import { FieldError } from './FieldError';
import { StatusDot } from './StatusDot';

export type DecisionCardProps = {
  readonly asker: string | null;
  readonly question: string;
  readonly detail?: ReactNode;
  readonly count?: string | null;
  readonly tone?: Tone;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly status?: string | null;
  readonly error?: string | null;
  readonly isFramed?: boolean;
  readonly cardRef?: Ref<HTMLElement>;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string | undefined>>;
};

export const DecisionCard = ({
  asker,
  question,
  detail = null,
  count = null,
  tone = 'warning',
  children,
  actions = null,
  status = null,
  error = null,
  isFramed = true,
  cardRef,
  onKeyDown,
  dataAttributes,
}: DecisionCardProps) => {
  const errorId = useId();
  return (
    <section
      ref={cardRef}
      role="group"
      aria-label={question}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      {...dataAttributes}
      className={cn(
        '@container/decision flex min-w-0 flex-col gap-tight',
        isFramed ? 'rounded-frame border border-border-soft bg-subtle p-default' : 'rounded-md',
        FOCUS_RING,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {asker === null ? null : (
          <div className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
            <StatusDot tone={tone} size="sm" />
            <span className="min-w-0 flex-1 truncate">{asker}</span>
            {count === null ? null : (
              <span className="shrink-0 tabular-nums text-faint-foreground">{count}</span>
            )}
          </div>
        )}
        <p className="min-w-0 text-heading wrap-anywhere text-foreground">{question}</p>
        {detail === null ? null : (
          <div className="min-w-0 text-ui wrap-anywhere text-muted-foreground">{detail}</div>
        )}
      </div>
      {children}
      {status === null ? null : (
        <p role="status" className="min-w-0 text-ui wrap-anywhere text-foreground">
          {status}
        </p>
      )}
      <FieldError id={errorId} error={error} />
      {actions}
    </section>
  );
};
