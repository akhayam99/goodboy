import { countNoun } from '../../../shared/utils/countNoun';
import type { AgentRowState } from './agentRowStateOf';

type Params = {
  readonly roleLabels: ReadonlyArray<string>;
  readonly states: ReadonlyArray<AgentRowState>;
  readonly time: string;
};

export const groupDetailOf = ({ roleLabels, states, time }: Params): string => {
  const [only] = roleLabels;
  const count = roleLabels.length;
  const stopped = states.filter((state) => state === 'stopped').length;
  const who = count === 1 && only !== undefined ? only : countNoun({ count, one: 'agent' });
  const isPartStopped = stopped > 0 && stopped < states.length;
  return [isPartStopped ? `${who}, ${stopped} stopped` : who, time]
    .filter((part) => part !== '')
    .join(' · ');
};
