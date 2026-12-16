import { useCallback } from 'react';
import { brandId, type AgentId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { AppStore } from '../../../../../../store/store';

export type AgentFocus = {
  readonly agentId: string;
  readonly label: string;
};

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

export type AgentFocusState = {
  readonly focus: AgentFocus | null;
  readonly focusAgent: (params: FocusParams) => void;
  readonly clearFocus: () => void;
};

type StateParams = {
  readonly state: AppStore;
};

const activityFocusOf = ({ state }: StateParams): AgentFocus | null => {
  const stack = state.navigation[state.currentWorkspaceId ?? ''];
  return stack?.entries[stack.index]?.focus.activityAgent ?? null;
};

export const useAgentFocus = (): AgentFocusState => {
  const focus = useAppStore((state) => activityFocusOf({ state }));
  const amendFocus = useAppStore((state) => state.amendFocus);
  const focusAgent = useCallback(
    ({ agentId, label }: FocusParams) =>
      amendFocus({
        patch: { activityAgent: { agentId: brandId<AgentId>({ value: agentId }), label } },
      }),
    [amendFocus],
  );
  const clearFocus = useCallback(
    () => amendFocus({ patch: { activityAgent: undefined } }),
    [amendFocus],
  );
  return { focus, focusAgent, clearFocus };
};
