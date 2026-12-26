import type { Agent, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { agentStateFrom } from '../actions/targets';
import type { AgentState } from '../contract/projections';

type Params = {
  readonly agent: Agent;
  readonly turn: TurnState | undefined;
  readonly view?: AutoTreeView | undefined;
  readonly isEnded: boolean;
  readonly isRunAsking: boolean;
};

export const agentStateOf = ({ agent, turn, view, isEnded, isRunAsking }: Params): AgentState =>
  agentStateFrom({ agent, turn, view, isEnded, isRunAsking });
