import type { WorkAgent } from '../../../work/workTypes';
import { isSettledAgent } from './isSettledAgent';

type Params = {
  readonly agents: ReadonlyArray<WorkAgent>;
  readonly settledKeys: ReadonlySet<string>;
};

export type FoldedAgents = Readonly<{
  shown: ReadonlyArray<WorkAgent>;
  folded: ReadonlyArray<WorkAgent>;
}>;

const MOST_SHOWN = 8;

export const foldedAgentsOf = ({ agents, settledKeys }: Params): FoldedAgents => {
  const count = agents.reduce((total, { helpers }) => total + 1 + helpers.length, 0);
  const folded =
    count > MOST_SHOWN ? agents.filter((agent) => isSettledAgent({ agent, settledKeys })) : [];
  return folded.length === agents.length
    ? { shown: agents, folded: [] }
    : { shown: agents.filter((agent) => !folded.includes(agent)), folded };
};
