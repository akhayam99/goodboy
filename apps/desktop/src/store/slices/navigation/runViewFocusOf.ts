import type { AgentId } from '@goodboy/types';
import type { AppState } from '../../types';
import { stackKey } from './currentStack';
import type { RunViewFocus } from './types';

type Params = {
  readonly state: AppState;
  readonly agentId: AgentId;
};

export const runViewFocusOf = ({ state, agentId }: Params): RunViewFocus | null => {
  const stack = state.navigation[stackKey(state)];
  const runView = stack?.entries[stack.index]?.focus.runView;
  return runView !== undefined && runView.agentId === agentId ? runView : null;
};
