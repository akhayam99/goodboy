import type { Agent } from '@goodboy/types';
import { isLeadAtWorkOf } from '../../auto/isLeadAtWorkOf';
import { isRunAskingOf } from '../../auto/isRunAskingOf';
import type { AgentState } from '../contract/projections';
import { agentStateOf } from './agentStateOf';
import type { WorkspaceScope } from './workspaceScope';

type Params = {
  readonly scope: WorkspaceScope;
  readonly sessionId: string;
  readonly agent: Agent;
};

export type ScopeAgentState = Readonly<{
  state: AgentState;
  canStop: boolean;
}>;

export const scopeAgentStateOf = ({ scope, sessionId, agent }: Params): ScopeAgentState => {
  const view = scope.trees[sessionId]?.find((tree) => tree.tree.rootAgentId === agent.id);
  const turn = scope.turnStates[agent.id];
  const state = agentStateOf({
    agent,
    turn,
    view,
    isEnded: scope.endedAgentIds?.includes(agent.id) === true,
    isRunAsking:
      view !== undefined &&
      isRunAskingOf({
        view,
        turnOf: ({ agentId }) => scope.turnStates[agentId],
        questions: scope.openQuestions[sessionId] ?? [],
      }),
  });
  return {
    state,
    canStop:
      state === 'running' ||
      (state === 'waiting' &&
        view !== undefined &&
        isLeadAtWorkOf({ view, rootTurn: turn ?? null })),
  };
};
