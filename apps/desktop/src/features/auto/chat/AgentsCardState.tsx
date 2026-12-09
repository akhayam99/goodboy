import { StateDot, StatusMark, cn, type StatusMarkState } from '@goodboy/ui';
import type { AgentRowState } from './agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly label: string;
  readonly isSettling: boolean;
};

const MARK_OF: Readonly<Record<'queued' | 'failed' | 'stopped', StatusMarkState>> = {
  queued: 'queued',
  failed: 'failed',
  stopped: 'stopped',
};

const WORD_TONE: Readonly<Record<AgentRowState, string>> = {
  running: 'text-foreground',
  queued: 'text-faint-foreground',
  needsYou: 'text-warning',
  done: 'text-faint-foreground',
  failed: 'text-danger',
  stopped: 'text-faint-foreground',
};

type MarkParams = {
  readonly state: AgentRowState;
  readonly label: string;
};

const stateMarkOf = ({ state, label }: MarkParams) => {
  switch (state) {
    case 'running':
      return <StateDot state="running" label={label} isLive />;
    case 'needsYou':
      return <StateDot state="needsYou" label={label} />;
    case 'done':
      return null;
    case 'queued':
    case 'failed':
    case 'stopped':
      return <StatusMark mark={{ kind: 'state', state: MARK_OF[state] }} label={label} />;
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
};

export const AgentsCardState = ({ state, label, isSettling }: Props) => (
  <span
    data-agents-state={state}
    className={cn(
      'flex w-20 shrink-0 items-center justify-end gap-1 text-meta',
      WORD_TONE[state],
      isSettling ? 'motion-safe:animate-mark-pop' : '',
    )}
  >
    {stateMarkOf({ state, label })}
    <span aria-hidden={state === 'done' ? undefined : true}>{label}</span>
  </span>
);
