import type { AgentRowState } from './agentRowStateOf';

type Params = {
  readonly states: ReadonlyArray<AgentRowState>;
};

export const agentsCardProgressOf = ({ states }: Params): string | null => {
  const counted = states.filter((state) => state !== 'retried');
  if (counted.length === 0) {
    return null;
  }
  const done = counted.filter((state) => state === 'done').length;
  return `${done} of ${counted.length} done`;
};
