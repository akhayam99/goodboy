import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { TraceRailPosition } from './traceTypes';

type Props = {
  readonly position: TraceRailPosition;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly children: ReactNode;
};

const RAIL = 'absolute left-5 w-px -translate-x-1/2 bg-border-soft';

export const TraceFrame = ({ position, dataAttributes, children }: Props) => (
  <li {...dataAttributes} className="relative flex min-w-0 flex-col gap-0.5">
    {position === 'first' || position === 'only' ? null : (
      <span aria-hidden data-trace-rail="up" className={cn(RAIL, 'top-0 h-3')} />
    )}
    {position === 'last' || position === 'only' ? null : (
      <span aria-hidden data-trace-rail="down" className={cn(RAIL, 'top-5 bottom-0')} />
    )}
    {children}
  </li>
);
