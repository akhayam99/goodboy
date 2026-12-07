import { StateDot, StatusMark, cn, type StatusMarkState } from '@goodboy/ui';
import type { AgentRowState } from './agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly label: string;
  readonly isSettling: boolean;
};

const MARK_OF: Readonly<Record<'queued' | 'done' | 'failed' | 'stopped', StatusMarkState>> = {
  queued: 'queued',
  done: 'done',
  failed: 'failed',
  stopped: 'stopped',
};

export const AgentsCardMark = ({ state, label, isSettling }: Props) => (
  <span
    data-agents-mark={state}
    className={cn(
      'inline-flex size-4 shrink-0 items-center justify-center',
      isSettling ? 'motion-safe:animate-mark-pop' : '',
    )}
  >
    {state === 'running' ? <StateDot state="running" label={label} isLive /> : null}
    {state === 'needsYou' ? <StateDot state="needsYou" label={label} /> : null}
    {state === 'running' || state === 'needsYou' ? null : (
      <StatusMark mark={{ kind: 'state', state: MARK_OF[state] }} label={label} />
    )}
  </span>
);
