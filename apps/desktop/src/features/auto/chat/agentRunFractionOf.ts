import type { EstimateKey } from '@goodboy/core/estimates';
import type { AgentId } from '@goodboy/types';
import { workEstimateFor } from '../../workTreeModel/agentWorkTime';
import { agentActiveTime, type WorkTimeSource } from '../../workTreeModel/workTimeSource';

type Params = {
  readonly agentId: AgentId;
  readonly estimateKey: EstimateKey | null;
  readonly source: WorkTimeSource | null;
};

export const agentRunFractionOf = ({ agentId, estimateKey, source }: Params): number | null => {
  if (estimateKey === null || source === null) {
    return null;
  }
  const estimate = workEstimateFor({ key: estimateKey, unit: 'step', source });
  if (estimate === null || estimate.midMs <= 0) {
    return null;
  }
  const active = agentActiveTime({ agentId, unit: 'step', isRunning: true, source });
  if (!active.hasStarted) {
    return 0;
  }
  return Math.min(1, Math.max(0, active.activeMs / estimate.midMs));
};
