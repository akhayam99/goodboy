import { brandId, type IsoDateTime } from '@goodboy/types';
import { announceDataChanged } from '../../../shared/lib/dataChanged';
import type { SliceDeps } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { saveTurnEvents } from '../transcripts/saveTurnEvents';
import { loadSteps } from './loadSteps';
import { mergedStepsOf } from './mergedStepsOf';
import type { KeepStepParams } from './types';

export const keepStep = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, agentId, step }: KeepStepParams): Promise<void> => {
    const at = brandId<IsoDateTime>({ value: new Date(step.at).toISOString() });
    const { lost, error } = await saveTurnEvents({
      rows: [{ id: step.stepId, sessionId, agentId, event: { ...step, kind: 'browser_step', at } }],
      hasWaited: false,
    });
    if (lost.length > 0) {
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save a step in the browser",
        error,
        sessionId,
      });
      return;
    }
    void announceDataChanged({ change: { kind: 'browser-step', sessionId, agentId } });
    if (get().browserSteps[agentId] === undefined) {
      await loadSteps({ set, get })({ sessionId, agentId });
      return;
    }
    set((state) => ({
      browserSteps: {
        ...state.browserSteps,
        [agentId]: mergedStepsOf({ known: state.browserSteps[agentId] ?? [], heard: [step] }),
      },
    }));
  };
};
