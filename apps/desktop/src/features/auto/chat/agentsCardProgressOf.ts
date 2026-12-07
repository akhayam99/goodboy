import type { AgentRowState } from './agentRowStateOf';

type Params = {
  readonly states: ReadonlyArray<AgentRowState>;
};

export const agentsCardProgressOf = ({ states }: Params): string | null => {
  if (states.length === 0) {
    return null;
  }
  const done = states.filter((state) => state === 'done').length;
  return `${done} of ${states.length} done`;
};
