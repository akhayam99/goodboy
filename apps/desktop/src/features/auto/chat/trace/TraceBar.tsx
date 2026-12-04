import { cn, tintClasses } from '@goodboy/ui';
import { traceToneOf } from './traceToneOf';
import type { TraceNodeState } from './traceTypes';

type Props = {
  readonly states: ReadonlyArray<TraceNodeState>;
  readonly label: string;
  readonly isMini?: boolean;
};

export const TraceBar = ({ states, label, isMini = false }: Props) => (
  <span
    role="img"
    aria-label={label}
    data-trace-bar=""
    className={cn('flex min-w-0 gap-0.5', isMini ? 'h-1 w-16 shrink-0' : 'h-1 w-full')}
  >
    {states.map((state, index) => (
      <i
        key={index}
        data-segment={state}
        className={cn(
          'min-w-0 flex-1 rounded-full',
          state === 'waiting' ? 'bg-fill' : tintClasses(traceToneOf({ state })).dot,
          state === 'running' && 'motion-safe:animate-soft-pulse',
        )}
      />
    ))}
  </span>
);
