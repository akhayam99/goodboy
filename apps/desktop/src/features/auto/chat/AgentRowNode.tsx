import type { ReactNode } from 'react';
import { Ring, cn } from '@goodboy/ui';
import type { AgentRing } from './agentRingOf';
import type { AgentRowState } from './agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly ring: AgentRing | null;
  readonly isSettling?: boolean;
  readonly size?: AgentNodeSize;
  readonly children: ReactNode;
};

export type AgentNodeSize = 'row' | 'compact' | 'small';

const NODE_PX = {
  row: 28,
  compact: 24,
  small: 18,
} as const satisfies Readonly<Record<AgentNodeSize, number>>;

const NODE_CLASS = {
  row: 'size-7',
  compact: 'size-6',
  small: 'size-4.5',
} as const satisfies Readonly<Record<AgentNodeSize, string>>;

export const AgentRowNode = ({
  state,
  ring,
  isSettling = false,
  size = 'row',
  children,
}: Props) => {
  const isAsking = state === 'needsYou';
  return (
    <span
      aria-hidden
      data-agent-node={state}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        NODE_CLASS[size],
        isAsking ? 'text-warning' : 'text-muted-foreground',
        ring === null ? 'border border-dashed border-border text-faint-foreground' : '',
        isSettling ? 'motion-safe:animate-mark-pop' : '',
      )}
    >
      {ring === null ? (
        children
      ) : (
        <Ring
          size={NODE_PX[size]}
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
