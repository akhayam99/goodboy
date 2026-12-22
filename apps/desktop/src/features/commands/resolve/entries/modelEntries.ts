import { brandId, type AgentId } from '@goodboy/types';
import { bindTarget } from '../../../actions/registry';
import type { AppStore } from '../../../../store/store';
import { agentSessionOf } from '../../map/agentSessionOf';
import type { IndexEntry } from '../indexEntry';
import { modelRankOf } from '../modelRankOf';

type Params = {
  readonly state: AppStore;
  readonly agentId: string | null;
};

export const modelEntries = ({ state, agentId }: Params): ReadonlyArray<IndexEntry> => {
  if (agentId === null) {
    return [];
  }
  const agent = brandId<AgentId>({ value: agentId });
  const sessionId = agentSessionOf({ state, agentId: agent });
  if (sessionId === null) {
    return [];
  }
  const action = bindTarget({ state, target: { kind: 'agent', sessionId, agentId: agent } })
    ?.resolve()
    .find((candidate) => candidate.id === 'agent.model');
  return (action?.choices ?? []).map((choice): IndexEntry => {
    const rank = modelRankOf({ model: choice.id });
    return {
      value: choice.id,
      label: choice.label,
      secondary: [choice.id],
      detail: choice.isCurrent ? 'in use now' : null,
      sessionId,
      projectId: null,
      activityAt: choice.isCurrent ? 0 : 1,
      isCurrent: choice.isCurrent,
      ...(rank === undefined ? {} : { rank }),
    };
  });
};
