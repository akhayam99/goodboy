import type { WorkAgent } from '../../../work/workTypes';

type Params = {
  readonly agent: WorkAgent;
  readonly settledKeys: ReadonlySet<string>;
};

export const isSettledAgent = ({ agent, settledKeys }: Params): boolean =>
  settledKeys.has(agent.row.key) &&
  agent.helpers.every((helper) => settledKeys.has(helper.row.key));
