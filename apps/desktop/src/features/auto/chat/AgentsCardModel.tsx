import { useContext } from 'react';
import { OptionalTooltip, cn } from '@goodboy/ui';
import type { AgentId, MeasuredTurnSpan } from '@goodboy/types';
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
        data-agents-model=""
        className={cn('w-32 shrink-0 truncate text-muted-foreground', className)}
      >
        {model === null ? '' : model.text}
      </span>
    </OptionalTooltip>
  );
};
