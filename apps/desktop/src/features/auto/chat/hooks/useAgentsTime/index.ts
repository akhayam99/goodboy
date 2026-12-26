import { useContext } from 'react';
import type { AgentId } from '@goodboy/types';
import { formatActiveTime } from '../../../../workTreeModel/workTime';
import { WorkTimeContext, familyActiveTime } from '../../../../workTreeModel/workTimeSource';

type Params = {
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const useAgentsTime = ({ agentIds }: Params): string => {
  const source = useContext(WorkTimeContext);
  return source === null || agentIds.length === 0
    ? ''
    : (formatActiveTime({ ms: familyActiveTime({ agentIds, source }).activeMs }) ?? '');
};
