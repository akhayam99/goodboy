import { useMemo } from 'react';
import { ICON_SIZE, OptionalTooltip, cn } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAgentRoutings } from '../../../shared/hooks/useAgentRoutings';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { agentModelOf } from './agentModelOf';
import type { DelegationCardModel } from './delegationCardOf';

type Props = {
  readonly sessionId: SessionId;
  readonly card: DelegationCardModel;
  readonly className?: string;
};

export const AgentsCardModel = ({ sessionId, card, className }: Props) => {
  const agentIds = useMemo(() => [card.childAgentId], [card.childAgentId]);
  const routings = useAgentRoutings({ sessionId, agentIds });
  const model = agentModelOf({ card, routing: routings.get(card.childAgentId) });
  return (
    <OptionalTooltip content={model === null ? undefined : model.detail}>
      <span
        data-agents-provider={model === null ? undefined : model.provider}
        className={cn('inline-flex min-w-0 items-center gap-1 text-muted-foreground', className)}
      >
        {model === null ? null : (
          <>
            <span aria-hidden className="inline-flex shrink-0 items-center opacity-75">
              <ProviderGlyph id={model.provider} size={ICON_SIZE.row} />
            </span>
            <span className="sr-only">{PROVIDER_LABEL[model.provider]}</span>
          </>
        )}
        <span data-agents-model="" className="min-w-0 truncate">
          {model === null ? '' : model.label}
        </span>
      </span>
    </OptionalTooltip>
  );
};
