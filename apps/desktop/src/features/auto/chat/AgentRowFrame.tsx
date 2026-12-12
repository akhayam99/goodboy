import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { TraceRailPosition } from './trace/traceTypes';

type SurfaceParams = {
  readonly content: ReactNode;
};

type Props = {
  readonly position: TraceRailPosition;
  readonly mark: ReactNode;
  readonly isDone?: boolean;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly surface?: (params: SurfaceParams) => ReactNode;
  readonly children: ReactNode;
};

export const AgentRowFrame = ({
  position,
  mark,
  isDone = false,
  dataAttributes,
  surface,
  children,
}: Props) => {
  const content = (
    <div className="grid min-w-0 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-tight p-tight">
      <span className="flex h-7 items-center justify-center">{mark}</span>
      <div className="flex min-w-0 flex-col gap-tight">{children}</div>
    </div>
  );
  return (
    <li {...dataAttributes} className="relative min-w-0">
      {surface === undefined ? content : surface({ content })}
      {position === 'last' || position === 'only' ? null : (
        <span
          aria-hidden
          data-agent-rail={isDone ? 'done' : 'plain'}
          className={cn(
            'pointer-events-none absolute top-10 -bottom-2 left-[21px] w-0.5 rounded-full',
            isDone ? 'bg-success-edge' : 'bg-border-soft',
          )}
        />
      )}
    </li>
  );
};
