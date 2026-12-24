import { useEffect, useRef, type RefObject } from 'react';
import type { AgentId, EffortLevel, ProviderId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { chosenAgentRouting } from '../../../../../store/slices/turn/agentRouting/chosenAgentRouting';
import { asEffortLevel } from '../../../../../shared/utils/asEffortLevel';
import { asProvider } from '../../../../../shared/utils/asProvider';

type UseAgentSwitchSyncArgs = {
  readonly session: Session;
  readonly selectedAgentId: AgentId | null;
  readonly currentProviderRef: RefObject<ProviderId | null>;
  readonly currentModelRef: RefObject<string | null>;
  readonly currentEffortRef: RefObject<EffortLevel>;
  readonly setIsPicked: (v: boolean) => void;
  readonly setSelectedProviderState: (v: ProviderId | null) => void;
  readonly setSelectedModelState: (v: string | null) => void;
  readonly setEffortState: (v: EffortLevel) => void;
  readonly setRightSizePending: (v: null) => void;
  readonly setRightSizeDismissed: (v: boolean) => void;
};

export const useAgentSwitchSync = ({
  session,
  selectedAgentId,
  currentProviderRef,
  currentModelRef,
  currentEffortRef,
  setIsPicked,
  setSelectedProviderState,
  setSelectedModelState,
  setEffortState,
  setRightSizePending,
  setRightSizeDismissed,
}: UseAgentSwitchSyncArgs) => {
  const storeSetAgentConfig = useAppStore((s) => s.setAgentConfig);
  const lastAgentIdRef = useRef(selectedAgentId);

  useEffect(() => {
    if (lastAgentIdRef.current === selectedAgentId) {
      return;
    }
    const outgoingAgentId = lastAgentIdRef.current;
    lastAgentIdRef.current = selectedAgentId;

    const outgoingProvider = currentProviderRef.current;
    const outgoingModel = currentModelRef.current;
    if (outgoingAgentId !== null && (outgoingProvider !== null || outgoingModel !== null)) {
      void storeSetAgentConfig(session.id, outgoingAgentId, {
        providerOverride: outgoingProvider,
        modelOverride: outgoingModel,
        effort: currentEffortRef.current,
      });
    }

    const restoredAgent =
      selectedAgentId !== null
        ? (useAppStore.getState().sessionPhaseRuns[session.id] ?? []).find(
            (r) => r.id === selectedAgentId,
          )
        : null;
    const state = useAppStore.getState();
    const delegations = (state.autoTreeViews[session.id] ?? []).flatMap((view) => view.delegations);
    const isLeadChild = delegations.some(
      (delegation) => delegation.childAgentId === selectedAgentId,
    );
    const chosen =
      restoredAgent == null
        ? null
        : isLeadChild
          ? chosenAgentRouting({ agent: restoredAgent, delegations })
          : {
              providerOverride:
                state.agentProviderOverride[restoredAgent.id] ?? restoredAgent.providerOverride,
              modelOverride:
                state.agentModelOverride[restoredAgent.id] ?? restoredAgent.modelOverride,
            };
    const restoredProvider = asProvider({ value: chosen?.providerOverride });
    const restoredModel = chosen?.modelOverride ?? null;
    const restoredEffort = asEffortLevel({
      value:
        selectedAgentId !== null
          ? (state.agentEffortOverride[selectedAgentId] ?? restoredAgent?.effort)
          : null,
    });

    setIsPicked(false);
    setSelectedProviderState(restoredProvider);
    setSelectedModelState(restoredModel);
    if (restoredEffort !== null) {
      setEffortState(restoredEffort);
    }

    setRightSizePending(null);
    setRightSizeDismissed(false);
  }, [selectedAgentId]);
};
