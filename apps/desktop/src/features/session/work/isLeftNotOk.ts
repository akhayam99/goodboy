import { rowConditionOf } from './rowConditionOf';
import type { WorkAgent } from './workTypes';

type Params = {
  readonly agent: Pick<WorkAgent, 'row' | 'isRepaired' | 'isBeingRedone'>;
};

export const isLeftNotOk = ({ agent }: Params): boolean =>
  rowConditionOf({ row: agent.row }) === 'notOk' && !agent.isRepaired && !agent.isBeingRedone;
