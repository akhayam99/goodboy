import type { AgentId } from '@goodboy/types';
import { isAutoDelegationReplaced } from '../../../../features/auto/isAutoDelegationReplaced';
import type { AutoTreeView } from '../../auto-view/state';
import { autoRetryMessageOf } from './autoRetryMessageOf';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly agentId: AgentId;
  readonly text: string;
};

export const leadContinueMessageOf = ({ views, agentId, text }: Params): string => {
  const view = views.find((candidate) => candidate.tree.rootAgentId === agentId);
  if (view === undefined || view.tree.phase !== 'stopped') {
    return text;
  }
  const { delegations } = view;
  const stopped = delegations.filter(
    (delegation) => delegation.outcome === 'stopped' && delegation.reason === 'stopped',
  );
  const lastStopAt = Math.max(...stopped.map((delegation) => delegation.settledAt ?? 0));
  const lines = stopped
    .filter(
      (delegation) =>
        (delegation.settledAt ?? 0) === lastStopAt &&
        !isAutoDelegationReplaced({ delegation, delegations }),
    )
    .map((delegation) => autoRetryMessageOf({ delegation }));
  return [text, ...lines].join('\n');
};
