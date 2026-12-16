import { useCallback } from 'react';
import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { runViewFocusOf } from '../../../../store/slices/navigation/runViewFocusOf';

type Params = {
  readonly agentId: AgentId;
};

type OpenKeyParams = {
  readonly key: string | null;
};

export type RunView = Readonly<{
  isAgents: boolean;
  openKey: string | null;
  storyAgentId: AgentId | null;
  requestIndex: number | null;
  showChat: () => void;
  showAgents: () => void;
  setOpenKey: (params: OpenKeyParams) => void;
}>;

export const useRunView = ({ agentId }: Params): RunView => {
  const focus = useAppStore((state) => runViewFocusOf({ state, agentId }));
  const amendFocus = useAppStore((state) => state.amendFocus);
  const showChat = useCallback(() => amendFocus({ patch: { runView: undefined } }), [amendFocus]);
  const showAgents = useCallback(
    () => amendFocus({ patch: { runView: { agentId, openKey: null } } }),
    [agentId, amendFocus],
  );
  const setOpenKey = useCallback(
    ({ key }: OpenKeyParams) => amendFocus({ patch: { runView: { agentId, openKey: key } } }),
    [agentId, amendFocus],
  );
  return {
    isAgents: focus !== null,
    openKey: focus?.openKey ?? null,
    storyAgentId: focus?.storyAgentId ?? null,
    requestIndex: focus?.requestIndex ?? null,
    showChat,
    showAgents,
    setOpenKey,
  };
};
