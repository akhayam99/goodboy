import type { ReactNode } from 'react';
import { ICON_SIZE, StatusMark, cn } from '@goodboy/ui';
import { Check, TriangleAlert } from '@goodboy/ui/icons';
import type { ConnectStep, ConnectStepStatus } from '../connectStep';

type Props = {
  readonly step: ConnectStep;
  readonly ordinal: number;
};

type MarkParams = {
  readonly status: ConnectStepStatus;
  readonly ordinal: number;
};

const TITLE_CLASS: Readonly<Record<ConnectStepStatus, string>> = {
  later: 'text-faint-foreground',
  current: 'text-foreground',
  working: 'text-foreground',
  done: 'text-muted-foreground',
  broken: 'text-foreground',
};

const stepMarkOf = ({ status, ordinal }: MarkParams): ReactNode => {
  switch (status) {
    case 'working':
      return <StatusMark mark={{ kind: 'state', state: 'running' }} label="Working" />;
    case 'done':
      return <Check size={ICON_SIZE.control} aria-label="Done" className="text-success" />;
    case 'broken':
      return (
        <TriangleAlert size={ICON_SIZE.control} aria-label="Needs a fix" className="text-warning" />
      );
    case 'later':
    case 'current':
      return <span aria-hidden>{ordinal}</span>;
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
};

export const ConnectFrameStep = ({ step, ordinal }: Props) => {
  const isOpen = step.status === 'current' || step.status === 'broken';
  return (
    <li
      data-connect-step={step.status}
      aria-current={isOpen ? 'step' : undefined}
      className="flex min-w-0 gap-tight py-2"
    >
      <span
        className={cn(
          'flex h-5 w-4 shrink-0 items-center justify-center text-meta tabular-nums',
          isOpen ? 'text-foreground' : 'text-faint-foreground',
        )}
      >
        {stepMarkOf({ status: step.status, ordinal })}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-h-5 min-w-0 flex-wrap items-center gap-tight">
            <span className={cn('min-w-0 flex-1 text-ui wrap-anywhere', TITLE_CLASS[step.status])}>
              {step.title}
            </span>
            {step.end ?? null}
          </div>
          {step.help == null ? null : (
            <p className="max-w-[var(--form)] text-meta text-muted-foreground">{step.help}</p>
          )}
        </div>
        {step.body ?? null}
      </div>
    </li>
  );
};
