import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { artifactEventsOf } from './artifactEventsOf';
import type { AgentEvent } from './agentEventTypes';
import { requestBoundariesOf } from './requestBoundariesOf';
import { requestEventsOf } from './requestEventsOf';
import { retryEventsOf } from './retryEventsOf';
import { rowEventsOf } from './rowEventsOf';
import type { RunGraph, RunGraphRow } from './runGraphTypes';

type Params = {
  readonly view: AutoTreeView;
  readonly graph: RunGraph;
};

export const agentEventsOf = ({ view, graph }: Params): ReadonlyArray<AgentEvent> => {
  const boundaries = requestBoundariesOf({ messages: view.readMessages });
  const rowByDelegationId = new Map<string, RunGraphRow>();
  for (const row of graph.rows) {
    for (const attempt of row.story.tries) {
      rowByDelegationId.set(attempt.delegationId, row);
    }
  }
  return [
    ...graph.rows.flatMap((row) => rowEventsOf({ row, boundaries })),
    ...retryEventsOf({
      delegations: view.delegations,
      rowByDelegationId,
      boundaries,
      leadAgentId: view.tree.rootAgentId,
    }),
    ...artifactEventsOf({ artifacts: view.artifacts, rowByDelegationId, boundaries }),
    ...requestEventsOf({ messages: view.readMessages ?? [], boundaries }),
  ].sort((first, second) =>
    second.atMs === first.atMs ? first.key.localeCompare(second.key) : second.atMs - first.atMs,
  );
};
