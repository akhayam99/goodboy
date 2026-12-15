import type { SliceDeps } from '../../slice-types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { cancelPlan } from './cancelPlan';
import { confirmStep } from './confirmStep';
import { pickCandidate } from './pickCandidate';
import { createPlanPorts } from './planPorts';
import { retryStep } from './retryStep';
import { startPlan } from './startPlan';
import { undoHistoryEntry } from './undoHistoryEntry';

export const createVoiceSlice = ({ set, get }: SliceDeps) => {
  const latest = createLatestOnly();
  const planPorts = createPlanPorts();
  return {
    startPlan: startPlan({ set, get, latest, planPorts }),
    confirmStep: confirmStep({ set, get, planPorts }),
    cancelPlan: cancelPlan({ set, get, latest }),
    pickCandidate: pickCandidate({ set, get, planPorts }),
    retryStep: retryStep({ set, get, planPorts }),
    undoHistoryEntry: undoHistoryEntry({ set, get }),
  };
};
export { voiceInitialState } from './state';
