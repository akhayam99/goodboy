import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { StepStatus } from '../../commands/plan';
import { stepTextOf } from '../stepTextOf';
import { ActGlyph } from './ActGlyph';
import { ActText } from './ActText';

type Props = {
  readonly status: StepStatus;
  readonly text: string;
  readonly reason?: string | null;
  readonly action?: ReactNode;
  readonly isShort?: boolean;
};

const TONES = {
  waiting: 'text-faint-foreground',
  needs: 'text-foreground',
  running: 'text-foreground',
  done: 'text-muted-foreground',
  failed: 'text-foreground',
  skipped: 'text-faint-foreground',
  undone: 'text-faint-foreground',
} as const satisfies Record<StepStatus, string>;

export const ActLine = ({ status, text, reason = null, action = null, isShort = false }: Props) => (
  <li data-voice-step={status} className="flex min-w-0 items-start gap-tight text-ui">
    <ActGlyph status={status} />
    <span className="flex min-w-0 flex-1 flex-col">
      <span className={cn(isShort ? 'truncate' : 'line-clamp-2 break-words', TONES[status])}>
        <ActText text={stepTextOf({ text, status })} />
      </span>
      {reason === null ? null : <span className="text-meta text-faint-foreground">{reason}</span>}
    </span>
    {action === null ? null : (
      <span data-step-action="" className="flex h-[1lh] shrink-0 items-center">
        {action}
      </span>
    )}
  </li>
);
