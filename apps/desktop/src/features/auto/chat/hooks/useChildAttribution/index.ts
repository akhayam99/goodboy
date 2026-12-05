import type { Attribution } from '../../../../chat/utils/attributionOf';
import { attributionOf } from '../../../../chat/utils/attributionOf';
import { useAppStore } from '../../../../../store';
import { useExecutedRoutingOf } from '../../../useExecutedRoutingOf';
import { executedRoutingOf } from '../../../executedRoutingOf';
import type { DelegationCardModel } from '../../delegationCardOf';
import type { SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
  readonly card: DelegationCardModel;
};

export const useChildAttribution = ({ sessionId, card }: Params): Attribution | null => {
  const agent = useAppStore(
    (state) =>
      state.sessionPhaseRuns[sessionId]?.find((run) => run.id === card.childAgentId) ?? null,
  );
  const executed = useExecutedRoutingOf({ agent });
  const asked = { provider: card.provider, model: card.model };
  const shown = executedRoutingOf({
    executed,
    fallback: { provider: card.provider, model: card.model, effort: card.effort, route: null },
  });
  return attributionOf({
    provider: shown.provider,
    model: shown.model,
    effort: shown.effort,
    route: shown.route,
    asked,
    reason: card.modelReason,
  });
};
