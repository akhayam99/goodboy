import { useContext } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAgentSpendById } from '../../../../../shared/hooks/useAgentSpendById';
import { spendTextOf } from '../../../../../shared/utils/spendTextOf';
import { formatActiveTime } from '../../../../workTreeModel/workTime';
import { WorkTimeContext, familyActiveTime } from '../../../../workTreeModel/workTimeSource';

type Params = {
  readonly sessionId: SessionId;
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const useAgentsTotal = ({ sessionId, agentIds }: Params): string => {
  const spend = useAgentSpendById({ sessionId });
  const source = useContext(WorkTimeContext);
  const cost = spendTextOf({
    spentUsd: agentIds.reduce((sum, id) => sum + (spend.get(id) ?? 0), 0),
  });
  const time =
    source === null || agentIds.length === 0
      ? null
      : formatActiveTime({ ms: familyActiveTime({ agentIds, source }).activeMs });
  return [time === '' ? null : time, cost]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
};
