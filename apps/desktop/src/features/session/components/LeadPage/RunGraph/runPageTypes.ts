import type { AutoDelegation } from '@goodboy/db';
import type { UnansweredRequest } from '@goodboy/db/unanswered-request';
import type { Agent, AgentId, OpenQuestion, Session } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { AgentEvent } from '../../../../auto/graph/agentEventTypes';
import type { RunGraph } from '../../../../auto/graph/runGraphTypes';
import type { RunFoldsApi } from './useRunFolds';

type RowParams = {
  readonly rowKey: string;
};

export type RunPage = Readonly<{
  scope: string;
  session: Session;
  lead: Agent;
  view: AutoTreeView;
  graph: RunGraph;
  events: ReadonlyArray<AgentEvent>;
  delegationById: ReadonlyMap<string, AutoDelegation>;
  agentById: ReadonlyMap<AgentId, Agent>;
  questionByAgentId: ReadonlyMap<AgentId, OpenQuestion>;
  unansweredByAgentId: ReadonlyMap<AgentId, ReadonlyArray<UnansweredRequest>>;
  firstAskerId: AgentId | null;
  usualModel: string | null;
  leadPhrase: string | null;
  storyKey: string | null;
  hitKey: string | null;
  settledKeys: ReadonlySet<string>;
  folds: RunFoldsApi;
  onShowRow: (params: RowParams) => void;
  onShowChat: () => void;
}>;
