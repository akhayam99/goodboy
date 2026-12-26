import type { ReactNode } from 'react';
import { ICON_SIZE, StatusMark, cn } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';

export type LaunchStepStatus = 'later' | 'current' | 'working' | 'done';

type Props = {
  readonly ordinal: number;
  readonly status: LaunchStepStatus;
  readonly title: string;
  readonly help?: string | null;
  readonly end?: ReactNode;
  readonly isLast?: boolean;
  readonly children?: ReactNode;
};

type MarkParams = {
  readonly status: LaunchStepStatus;
  readonly ordinal: number;
};

const NODE_CLASS: Readonly<Record<LaunchStepStatus, string>> = {
  later: 'text-faint-foreground ring-1 ring-inset ring-border',
  current: 'bg-foreground text-background',
  working: '',
  done: 'text-success ring-1 ring-inset ring-border',
};

const TITLE_CLASS: Readonly<Record<LaunchStepStatus, string>> = {
  later: 'text-prose text-faint-foreground',
  current: 'text-heading text-foreground',
  working: 'text-heading text-foreground',
  done: 'text-prose text-foreground',
};

const stepMarkOf = ({ status, ordinal }: MarkParams): ReactNode => {
  if (status === 'working') {
    return <StatusMark mark={{ kind: 'state', state: 'running' }} label="Working" />;
  }
  return status === 'done' ? (
    <Check size={ICON_SIZE.row} aria-label="Done" />
  ) : (
    <span aria-hidden>{ordinal}</span>
  );
};

export const LaunchStep = ({
  ordinal,
  status,
  title,
  help = null,
  end = null,
  isLast = false,
  children = null,
}: Props) => (
  <li
    data-launch-step={status}
    aria-current={status === 'current' || status === 'working' ? 'step' : undefined}
    className="flex min-w-0 gap-default"
  >
    <span className="flex w-6 shrink-0 flex-col items-center gap-1">
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full text-chip',
          NODE_CLASS[status],
        )}
      >
        {stepMarkOf({ status, ordinal })}
      </span>
      {isLast ? null : <span aria-hidden className="w-px flex-1 bg-border" />}
    </span>
    <div className={cn('flex min-w-0 flex-1 flex-col gap-tight', !isLast && 'pb-section')}>
      <div className="flex min-w-0 flex-col">
        <div className="flex min-h-6 min-w-0 items-center gap-tight">
          <h3 className={cn('min-w-0 flex-1 wrap-anywhere', TITLE_CLASS[status])}>{title}</h3>
          {end}
        </div>
        {help === null ? null : <p className="text-ui text-muted-foreground">{help}</p>}
      </div>
      {children === null ? null : <div className="min-w-0 pt-1">{children}</div>}
    </div>
  </li>
);
