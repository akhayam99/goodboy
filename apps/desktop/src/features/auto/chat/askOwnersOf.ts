import type { AgentId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { groupTriesOf } from './groupTriesOf';

type Params = {
  readonly view: AutoTreeView;
};

export const askOwnersOf = ({ view }: Params): ReadonlyMap<AgentId, string> => {
  const all = view.delegations;
  const latest = new Map<AgentId, (typeof all)[number]>();
  for (const delegation of all) {
    const known = latest.get(delegation.childAgentId);
    if (!delegation.isAdopted && (known === undefined || known.createdAt < delegation.createdAt)) {
      latest.set(delegation.childAgentId, delegation);
    }
  }
  const { claimedIds } = groupTriesOf({ delegations: all, all });
  return new Map(
    [...latest].flatMap(([agentId, delegation]): ReadonlyArray<[AgentId, string]> =>
      claimedIds.has(delegation.id) ? [] : [[agentId, delegation.id]],
    ),
  );
};
