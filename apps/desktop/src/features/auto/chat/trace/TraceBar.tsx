import { cn, tintClasses } from '@goodboy/ui';
import { traceToneOf } from './traceToneOf';
import type { TraceNodeState } from './traceTypes';

type Props = {
  readonly states: ReadonlyArray<TraceNodeState>;
  readonly label: string;
};

export const TraceBar = ({ states, label }: Props) => (
  <span role="img" aria-label={label} data-trace-bar="" className="flex h-1 w-16 min-w-0 gap-0.5">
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
