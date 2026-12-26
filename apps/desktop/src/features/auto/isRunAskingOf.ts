import type { AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';

type TurnParams = {
  readonly agentId: AgentId;
};

type Params = {
  readonly view: AutoTreeView;
  readonly turnOf: (params: TurnParams) => TurnState | null | undefined;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

export const isRunAskingOf = ({ view, turnOf, questions }: Params): boolean => {
  const agentIds = view.delegations
    .filter((delegation) => !delegation.isAdopted)
    .map((delegation) => delegation.childAgentId);
  const askers = new Set<AgentId>([view.tree.rootAgentId, ...agentIds]);
  return (
    agentIds.some((agentId) => turnOf({ agentId })?.kind === 'blocked') ||
    turnOf({ agentId: view.tree.rootAgentId })?.kind === 'blocked' ||
    questions.some(
      (question) =>
        question.status === 'open' &&
        question.createdByAgentId !== undefined &&
        askers.has(question.createdByAgentId),
    )
  );
};
