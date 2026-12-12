import { useContext } from 'react';
import type { MeasuredTurnSpan } from '@goodboy/types';
import { ICON_SIZE, OptionalTooltip } from '@goodboy/ui';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { WorkTimeContext } from '../../workTreeModel/workTimeSource';
import { agentModelOf } from './agentModelOf';
import type { DelegationCardModel } from './delegationCardOf';

type Props = {
  readonly cards: ReadonlyArray<DelegationCardModel>;
};

const NO_SPANS: ReadonlyArray<MeasuredTurnSpan> = [];

export const AgentsCardProviders = ({ cards }: Props) => {
  const source = useContext(WorkTimeContext);
  const spans = source?.spans ?? NO_SPANS;
  const providers = [
    ...new Set(
      cards.flatMap((card) => {
        const model = agentModelOf({ agentId: card.childAgentId, card, spans });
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
