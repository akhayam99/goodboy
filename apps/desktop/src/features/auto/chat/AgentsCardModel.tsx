import { useContext } from 'react';
import { ICON_SIZE, OptionalTooltip, cn } from '@goodboy/ui';
import type { AgentId, MeasuredTurnSpan } from '@goodboy/types';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { WorkTimeContext } from '../../workTreeModel/workTimeSource';
import { agentModelOf } from './agentModelOf';
import type { DelegationCardModel } from './delegationCardOf';

type Props = {
  readonly agentId: AgentId;
  readonly card: DelegationCardModel;
  readonly className?: string;
};

const NO_SPANS: ReadonlyArray<MeasuredTurnSpan> = [];

export const AgentsCardModel = ({ agentId, card, className }: Props) => {
  const source = useContext(WorkTimeContext);
  const model = agentModelOf({ agentId, card, spans: source?.spans ?? NO_SPANS });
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
