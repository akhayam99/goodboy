import { cn } from '@goodboy/ui';
import type { AgentRowState } from './agentRowStateOf';

type Segment = Readonly<{
  key: string;
  state: AgentRowState;
}>;

type Props = {
  readonly segments: ReadonlyArray<Segment>;
};

const FILL: Readonly<Record<AgentRowState, string>> = {
  running: 'bg-info motion-safe:animate-soft-pulse',
  queued: 'bg-border-soft',
  needsYou: 'bg-warning',
  done: 'bg-faint-foreground',
  failed: 'bg-danger',
  stopped: 'bg-border',
};

export const AgentsCardStrip = ({ segments }: Props) => (
  <div aria-hidden data-agents-strip="" className="flex h-1 min-w-0 gap-1 px-3">
    {segments.map((segment) => (
      <span
        key={segment.key}
        data-segment={segment.state}
        className={cn(
          'h-full min-w-1 flex-1 rounded-full motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-enter',
          FILL[segment.state],
        )}
      />
    ))}
  </div>
);
