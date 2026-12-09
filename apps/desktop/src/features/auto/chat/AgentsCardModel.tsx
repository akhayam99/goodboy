import { useContext } from 'react';
import { OptionalTooltip } from '@goodboy/ui';
import type { AgentId, MeasuredTurnSpan } from '@goodboy/types';
import { WorkTimeContext } from '../../workTreeModel/workTimeSource';
import { agentModelOf } from './agentModelOf';
import type { DelegationCardModel } from './delegationCardOf';

type Props = {
  readonly agentId: AgentId;
  readonly card: DelegationCardModel;
};

const NO_SPANS: ReadonlyArray<MeasuredTurnSpan> = [];

export const AgentsCardModel = ({ agentId, card }: Props) => {
  const source = useContext(WorkTimeContext);
  const model = agentModelOf({ agentId, card, spans: source?.spans ?? NO_SPANS });
  return (
    <OptionalTooltip content={model === null ? undefined : model.detail}>
      <span data-agents-model="" className="w-32 shrink-0 truncate text-muted-foreground">
        {model === null ? '' : model.text}
      </span>
    </OptionalTooltip>
  );
};
