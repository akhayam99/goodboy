import type { AgentId, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';

type TurnParams = {
  readonly agentId: AgentId;
};

type Params = {
  readonly view: AutoTreeView;
  readonly turnOf: (params: TurnParams) => TurnState | null | undefined;
};

export const isAgentAskingOf = ({ view, turnOf }: Params): boolean =>
  view.delegations.some(
    (delegation) =>
      !delegation.isAdopted && turnOf({ agentId: delegation.childAgentId })?.kind === 'blocked',
  );
