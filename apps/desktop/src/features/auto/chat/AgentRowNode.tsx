import type { ReactNode } from 'react';
import { Ring, cn } from '@goodboy/ui';
import type { AgentRing } from './agentRingOf';
import type { AgentRowState } from './agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly ring: AgentRing | null;
  readonly isSettling?: boolean;
  readonly children: ReactNode;
};

const NODE_PX = 28;

export const AgentRowNode = ({ state, ring, isSettling = false, children }: Props) => {
  const isAsking = state === 'needsYou';
  return (
    <span
      aria-hidden
      data-agent-node={state}
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full',
        isAsking ? 'text-warning' : 'text-muted-foreground',
        ring === null ? 'border border-dashed border-border text-faint-foreground' : '',
        isSettling ? 'motion-safe:animate-mark-pop' : '',
      )}
    >
      {ring === null ? (
        children
      ) : (
        <Ring
          size={NODE_PX}
          fraction={ring.fraction}
          isIndeterminate={ring.isIndeterminate}
          tone={ring.tone}
        >
          {children}
        </Ring>
      )}
    </span>
  );
};
