import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { ICON_SIZE, OptionalTooltip } from '@goodboy/ui';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAgentRoutings } from '../../../shared/hooks/useAgentRoutings';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { agentModelOf } from './agentModelOf';
import type { DelegationCardModel } from './delegationCardOf';

type Props = {
  readonly sessionId: SessionId;
  readonly cards: ReadonlyArray<DelegationCardModel>;
};

export const AgentsCardProviders = ({ sessionId, cards }: Props) => {
  const agentIds = useMemo(() => cards.map((card) => card.childAgentId), [cards]);
  const routings = useAgentRoutings({ sessionId, agentIds });
  const providers = [
    ...new Set(
      cards.flatMap((card) => {
        const model = agentModelOf({ card, routing: routings.get(card.childAgentId) });
        return model === null ? [] : [model.provider];
      }),
    ),
  ];
  if (providers.length === 0) {
    return null;
  }
  return (
    <span data-agents-providers="" className="flex shrink-0 items-center gap-tight">
      {providers.map((provider) => (
        <OptionalTooltip key={provider} content={PROVIDER_LABEL[provider]}>
          <span data-provider={provider} className="inline-flex items-center opacity-75">
            <ProviderGlyph id={provider} size={ICON_SIZE.row} />
            <span className="sr-only">{PROVIDER_LABEL[provider]}</span>
          </span>
        </OptionalTooltip>
      ))}
    </span>
  );
};
