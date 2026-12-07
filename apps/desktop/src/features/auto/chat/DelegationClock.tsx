import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AgentId } from '@goodboy/types';
import { agentActiveClock, workEstimateFor } from '../../workTreeModel/agentWorkTime';
import { formatEstimateRange } from '../../workTreeModel/workTime';
import { WorkTimeContext, type WorkTimeSource } from '../../workTreeModel/workTimeSource';

type Props = {
  readonly agentId: AgentId;
  readonly isLive: boolean;
  readonly estimateKey?: EstimateKey | null;
};

type ExpectedParams = {
  readonly key: EstimateKey | null;
  readonly isLive: boolean;
  readonly source: WorkTimeSource;
};

const expectedOf = ({ key, isLive, source }: ExpectedParams): string | null => {
  if (!isLive || key === null) {
    return null;
  }
  const estimate = workEstimateFor({ key, unit: 'step', source });
  return estimate === null ? null : formatEstimateRange(estimate);
};

export const DelegationClock = ({ agentId, isLive, estimateKey = null }: Props) => {
  const source = useContext(WorkTimeContext);
  if (source === null) {
    return null;
  }
  const clock = agentActiveClock({ agentId, unit: 'step', isRunning: isLive, source });
  const expected = expectedOf({ key: estimateKey, isLive, source });
  const text =
    clock !== null && expected !== null ? `${clock} of ${expected}` : (clock ?? expected);
  if (text === null) {
    return null;
  }
  return (
    <span
      data-delegation-clock=""
      className="shrink-0 whitespace-nowrap text-meta tabular-nums text-faint-foreground"
    >
      {text}
    </span>
  );
};
