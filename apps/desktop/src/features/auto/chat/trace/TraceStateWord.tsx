import { cn } from '@goodboy/ui';
import { agentStateWordToneOf } from '../agentStateWordToneOf';
import type { AgentRowState } from '../agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly label: string;
};

export const TraceStateWord = ({ state, label }: Props) => (
  <span
    aria-hidden
    data-agents-state={state}
    className={cn('block truncate', agentStateWordToneOf({ state }))}
  >
    {label}
  </span>
);
