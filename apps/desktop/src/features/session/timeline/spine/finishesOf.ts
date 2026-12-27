import type { AgentFinish } from '../sessionSpineTypes';
import type { SpineContext } from './spineContext';

type Params = {
  readonly agentIds: ReadonlyArray<string>;
  readonly context: Pick<SpineContext, 'finishedAtByAgentId'>;
};

export const finishesOf = ({ agentIds, context }: Params): ReadonlyArray<AgentFinish> =>
  agentIds.flatMap((id): ReadonlyArray<AgentFinish> => {
    const finishedAt = context.finishedAtByAgentId.get(id);
    return finishedAt === undefined ? [] : [[id, finishedAt]];
  });
