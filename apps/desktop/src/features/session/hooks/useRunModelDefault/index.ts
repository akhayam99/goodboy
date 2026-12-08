import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { PROVIDER_CAPABILITIES } from '@goodboy/core/providers';
import { isAutoOwnProvider } from '@goodboy/core/auto';
import type { EffortLevel, ProviderId, SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectKindRouting } from '../../../../store/slices/agents/selectKindRouting';
import { selectWorkspaceKindRouting } from '../../../../store/slices/agents/selectWorkspaceKindRouting';
import type { RunModelSlot } from '../../startRun/runModelSlotOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly slot: RunModelSlot;
};

export type RunModelRouting = Readonly<{
  provider: ProviderId;
  model: string;
  effort: EffortLevel;
}>;

export type RunModelDefault = Readonly<{
  suggestion: RunModelRouting;
  connectedProviders: ReadonlyArray<ProviderId>;
}>;

export const useRunModelDefault = ({ workspaceId, sessionId, slot }: Params): RunModelDefault => {
  const providers = useAppStore((state) => state.providers);
  const agentKind = slot.agentKind;
  const agentRouting = useAppStore(
    useShallow((state) =>
      sessionId === null
        ? selectWorkspaceKindRouting({ state, workspaceId, kind: agentKind })
        : selectKindRouting({ state, sessionId, kind: agentKind }),
    ),
  );
  const suggestion = useMemo(
    (): RunModelRouting => ({
      provider: agentRouting.provider,
      model: agentRouting.model,
      effort: agentRouting.effort,
    }),
    [agentRouting],
  );
  const connectedProviders = useMemo(
    () =>
      providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id)
        .filter((id) => PROVIDER_CAPABILITIES[id].models.length > 0)
        .filter((id) => agentKind !== 'auto' || isAutoOwnProvider({ provider: id })),
    [agentKind, providers],
  );
  return { suggestion, connectedProviders };
};
