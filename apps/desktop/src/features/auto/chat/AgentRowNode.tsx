import type { ReactNode } from 'react';
import { Ring, cn, tintClasses, type Tone } from '@goodboy/ui';
import type { AgentRing } from './agentRingOf';
import type { AgentRowState } from './agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly ring: AgentRing | null;
  readonly isSettling?: boolean;
  readonly children: ReactNode;
};

const NODE_PX = 28;

const TONE_OF: Readonly<Record<AgentRowState, Tone | null>> = {
  running: null,
  done: 'success',
  failed: 'danger',
  needsYou: 'warning',
  stopped: 'neutral',
  queued: null,
  retried: 'neutral',
  leadHandling: 'neutral',
};

export const AgentRowNode = ({ state, ring, isSettling = false, children }: Props) => {
  const tone = TONE_OF[state];
  const tint = tone === null ? null : tintClasses(tone);
  const pop = isSettling ? 'motion-safe:animate-mark-pop' : '';
  if (ring !== null) {
    return (
      <span
        aria-hidden
        data-agent-node={state}
        className={cn(
          'flex size-7 shrink-0 items-center justify-center',
          tint === null ? 'text-muted-foreground' : tint.text,
          pop,
        )}
      >
        <Ring
          size={NODE_PX}
          fraction={ring.fraction}
          isIndeterminate={ring.isIndeterminate}
          tone={ring.tone}
        >
          {children}
        </Ring>
      </span>
    );
  }
  return (
    <span
      aria-hidden
      data-agent-node={state}
      className={cn(
        state === 'queued' ? 'border-dashed border-border' : 'border-border',
        state === 'stopped' || state === 'retried' || state === 'leadHandling'
          ? ''
          : (tint?.border ?? ''),
        tint?.text,
        pop,
        'flex size-7 shrink-0 items-center justify-center border-[1.5px] text-faint-foreground rounded-full',
      )}
    >
      {children}
    </span>
  );
};
