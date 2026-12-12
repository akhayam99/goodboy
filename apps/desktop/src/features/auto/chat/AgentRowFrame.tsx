import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { TraceRailPosition } from './trace/traceTypes';

type Props = {
  readonly position: TraceRailPosition;
  readonly mark: ReactNode;
  readonly isDone?: boolean;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly children: ReactNode;
};

export const AgentRowFrame = ({
  position,
  mark,
  isDone = false,
  dataAttributes,
  children,
}: Props) => (
  <li
    {...dataAttributes}
    className="relative grid min-w-0 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-tight"
  >
    {position === 'last' || position === 'only' ? null : (
      <span
        aria-hidden
        data-agent-rail={isDone ? 'done' : 'plain'}
        className={cn(
          'absolute top-8 -bottom-4 left-[13px] w-0.5 rounded-full',
          isDone ? 'bg-success-edge' : 'bg-border-soft',
        )}
      />
    )}
    <span className="flex h-7 items-center justify-center">{mark}</span>
    <div className="flex min-w-0 flex-col gap-tight">{children}</div>
  </li>
);
