import { cn, tintClasses, type Tone } from '@goodboy/ui';
import type { ReactNode } from 'react';
import type { AgentRowState } from '../agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly children: ReactNode;
};

const TONE_OF: Readonly<Record<AgentRowState, Tone | null>> = {
  running: 'info',
  done: 'success',
  failed: 'danger',
  needsYou: 'warning',
  stopped: 'neutral',
  queued: null,
};

export const TraceNode = ({ state, children }: Props) => {
  const tone = TONE_OF[state];
  const tint = tone === null ? null : tintClasses(tone);
  return (
    <span
      aria-hidden
      data-trace-node={state}
      className={cn(
        state === 'queued' ? 'border-dashed border-border' : 'border-border',
        state === 'running' || state === 'failed' || state === 'needsYou' ? tint?.bg : '',
        state === 'stopped' ? '' : (tint?.border ?? ''),
        tint?.text,
        'flex size-7 shrink-0 items-center justify-center border-[1.5px] text-faint-foreground rounded-full',
      )}
    >
      {children}
    </span>
  );
};
