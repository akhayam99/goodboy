import type { AgentRowState } from './agentRowStateOf';

type Params = {
  readonly state: AgentRowState;
};

const WORD_TONE: Readonly<Record<AgentRowState, string>> = {
  running: 'text-foreground',
  queued: 'text-faint-foreground',
  needsYou: 'text-warning',
  done: 'text-faint-foreground',
  failed: 'text-danger',
  stopped: 'text-faint-foreground',
  retried: 'text-faint-foreground',
  leadHandling: 'text-faint-foreground',
};

export const agentStateWordToneOf = ({ state }: Params): string => WORD_TONE[state];
