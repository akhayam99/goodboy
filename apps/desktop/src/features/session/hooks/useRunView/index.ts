import { useCallback, useMemo } from 'react';
import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { runViewFocusOf } from '../../../../store/slices/navigation/runViewFocusOf';

type Params = {
  readonly agentId: AgentId;
};

export type RunFolds = Readonly<Record<string, boolean>>;

type OpenParams = {
  readonly openKey: string | null;
  readonly folds: RunFolds;
};

export type RunView = Readonly<{
  isAgents: boolean;
  openKey: string | null;
  storyAgentId: AgentId | null;
  requestIndex: number | null;
  folds: RunFolds;
  showChat: () => void;
  showAgents: () => void;
  setOpen: (params: OpenParams) => void;
}>;

const NO_FOLDS: RunFolds = {};

export const useRunView = ({ agentId }: Params): RunView => {
  const focus = useAppStore((state) => runViewFocusOf({ state, agentId }));
  const amendFocus = useAppStore((state) => state.amendFocus);
  const showChat = useCallback(() => amendFocus({ patch: { runView: undefined } }), [amendFocus]);
  const showAgents = useCallback(
    () => amendFocus({ patch: { runView: { agentId, openKey: null } } }),
    [agentId, amendFocus],
  );
  const setOpen = useCallback(
    ({ openKey, folds }: OpenParams) =>
      amendFocus({ patch: { runView: { agentId, openKey, folds } } }),
    [agentId, amendFocus],
  );
  return useMemo(
    () => ({
      isAgents: focus !== null,
      openKey: focus?.openKey ?? null,
      storyAgentId: focus?.storyAgentId ?? null,
      requestIndex: focus?.requestIndex ?? null,
      folds: focus?.folds ?? NO_FOLDS,
      showChat,
      showAgents,
      setOpen,
    }),
    [focus, setOpen, showAgents, showChat],
  );
};
