import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Agent, ProviderId, Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { chosenAgentRouting } from '../../../store/slices/turn/agentRouting/chosenAgentRouting';
import { nextTurnRoutingOf } from '../../../store/slices/turn/agentRouting/nextTurnRoutingOf';
import { asProvider } from '../../utils/asProvider';
import { useAgentRouting } from '../useAgentRouting';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
};

export type HeadRouting = {
  readonly provider: ProviderId | null;
  readonly model: string;
};

export const useHeadRouting = ({ session, agent }: Params): HeadRouting => {
  const recorded = useAgentRouting({ agent });
  const chosen = useAppStore(
    useShallow((state) => {
      const { providerOverride, modelOverride } = chosenAgentRouting({
        agent,
        delegations: (state.autoTreeViews[session.id] ?? []).flatMap((view) => view.delegations),
      });
      return {
        provider:
          asProvider({ value: providerOverride }) ??
          asProvider({ value: session.providerOverride }),
        model: modelOverride ?? null,
      };
    }),
  );
  const pinnedProvider = useAppStore((state) => state.agentProviderOverride[agent.id] ?? null);
  const pinnedModel = useAppStore((state) => state.agentModelOverride[agent.id] ?? null);
  const preference = session.providerPreference;
  return useMemo(() => {
    if (recorded !== null && recorded.model !== null) {
      return { provider: asProvider({ value: recorded.provider }), model: recorded.model };
    }
    const next = nextTurnRoutingOf({
      chosen,
      pinned: { provider: pinnedProvider, model: pinnedModel },
      preference,
    });
    return { provider: next.provider, model: next.model };
  }, [chosen, pinnedModel, pinnedProvider, preference, recorded]);
};
