import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import type { BrowserStart } from '../../store/slices/browser-lend/types';
import { agentAddressOf } from '../auto/graph/agentAddressOf';
import { runGraphOf } from '../auto/graph/runGraphOf';
import { descendantAgentsOf } from '../session/descendantAgentsOf';
import type { BrowserWorker } from './types';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly agents: ReadonlyArray<Agent>;
  readonly start: BrowserStart | undefined;
  readonly tabId: string;
};

type StepParams = {
  readonly delegation: AutoDelegation;
};

const NO_TURNS: Readonly<Record<AgentId, TurnState | undefined>> = {};
const NO_QUESTIONS: Readonly<Record<AgentId, ReadonlyArray<OpenQuestion> | undefined>> = {};
const NO_SPEND: ReadonlyMap<AgentId, number> = new Map();

const workerStepOf = ({ delegation }: StepParams): BrowserWorker['step'] => {
  switch (delegation.state) {
    case 'accepted':
    case 'awaiting_confirm':
      return 'starting';
    case 'starting':
    case 'running':
      return 'working';
    case 'paused':
    case 'settled':
      return 'resting';
    default: {
      const exhaustive: never = delegation.state;
      return exhaustive;
    }
  }
};

type Candidate = {
  readonly view: AutoTreeView;
  readonly delegation: AutoDelegation;
};

export const browserWorkerOf = ({ views, agents, start, tabId }: Params): BrowserWorker | null => {
  const startingId = start?.tabId === tabId ? start.delegationId : null;
  const rows = views.flatMap((view) =>
    view.delegations.map((delegation): Candidate => ({ view, delegation })),
  );
  const onTab = rows.filter(
    ({ delegation }) =>
      delegation.state !== 'awaiting_confirm' &&
      browserAskOf({ request: delegation.request })?.tabId === tabId,
  );
  const found =
    rows.find(({ delegation }) => delegation.id === startingId) ??
    onTab.filter(({ delegation }) => workerStepOf({ delegation }) !== 'resting').at(-1) ??
    onTab.at(-1);
  if (found === undefined) {
    return null;
  }
  const { view, delegation } = found;
  const graph = runGraphOf({
    view,
    agents: descendantAgentsOf({ agents, rootId: view.tree.rootAgentId }),
    turnByAgentId: NO_TURNS,
    openQuestionsByAgentId: NO_QUESTIONS,
    spendByAgentId: NO_SPEND,
  });
  const address = agentAddressOf({ graph, agentId: delegation.childAgentId });
  return { label: address?.label ?? null, step: workerStepOf({ delegation }) };
};
