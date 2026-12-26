import type { Agent, AgentId } from '@goodboy/types';
import { autoTreeOfAgent } from '../../../features/auto/autoTreeOfAgent';
import type { AutoTreeView } from '../auto-view/state';
import { autoRetryMessageOf, GENERIC_RETRY_MESSAGE } from './continueLead/autoRetryMessageOf';
import { AUTO_CONFINED_ROLE } from './confinedRoleOf';

export type AutoRetryRoute = Readonly<{
  rootAgentId: AgentId;
  message: string;
}>;

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly runs: ReadonlyArray<Pick<Agent, 'id' | 'kind' | 'parentAgentId'>>;
  readonly agentId: AgentId;
};

export const autoRetryRouteOf = ({ views, runs, agentId }: Params): AutoRetryRoute | null => {
  const tree = autoTreeOfAgent({ views, agentId });
  if (tree?.kind === 'child') {
    return {
      rootAgentId: tree.view.tree.rootAgentId,
      message: autoRetryMessageOf({ delegation: tree.delegation }),
    };
  }
  if (tree?.kind === 'root') {
    return null;
  }
  const agent = runs.find((candidate) => candidate.id === agentId);
  const parent = runs.find((candidate) => candidate.id === agent?.parentAgentId);
  if (parent === undefined || parent.kind !== AUTO_CONFINED_ROLE) {
    return null;
  }
  return { rootAgentId: parent.id, message: GENERIC_RETRY_MESSAGE };
};
