import type { Agent, AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import type { BrowserStart } from '../../store/slices/browser-lend/types';
import { agentAddressOf } from '../auto/graph/agentAddressOf';
import { runGraphOf } from '../auto/graph/runGraphOf';
import { descendantAgentsOf } from '../session/descendantAgentsOf';
import { browserDelegationOf } from './browserDelegationOf';
import type { BrowserWorker } from './types';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly agents: ReadonlyArray<Agent>;
  readonly start: BrowserStart | undefined;
  readonly tabId: string;
};

const NO_TURNS: Readonly<Record<AgentId, TurnState | undefined>> = {};
const NO_QUESTIONS: Readonly<Record<AgentId, ReadonlyArray<OpenQuestion> | undefined>> = {};
const NO_SPEND: ReadonlyMap<AgentId, number> = new Map();

export const browserWorkerOf = ({ views, agents, start, tabId }: Params): BrowserWorker | null => {
  const found = browserDelegationOf({ views, start, tabId });
  if (found === null) {
    return null;
  }
  const { view, delegation, step } = found;
  const graph = runGraphOf({
    view,
    agents: descendantAgentsOf({ agents, rootId: view.tree.rootAgentId }),
    turnByAgentId: NO_TURNS,
    openQuestionsByAgentId: NO_QUESTIONS,
    spendByAgentId: NO_SPEND,
  });
  const address = agentAddressOf({ graph, agentId: delegation.childAgentId });
  return { label: address?.label ?? null, step };
};
