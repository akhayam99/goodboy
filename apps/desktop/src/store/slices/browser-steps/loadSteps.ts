import type { BrowserStep } from '@goodboy/types';
import { listBrowserSteps } from '@goodboy/db/browser-steps';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { READ_FAILED } from '../notifications/errorRecovery';
import { mergedStepsOf } from './mergedStepsOf';
import type { LoadStepsParams } from './types';

const NO_STEPS: ReadonlyArray<BrowserStep> = [];

export const loadSteps = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, agentId }: LoadStepsParams): Promise<void> => {
    try {
      const heard = await listBrowserSteps({ db: tauriDatabase, agentId });
      set((state) => {
        const known = state.browserSteps[agentId];
        const steps = mergedStepsOf({ known: known ?? NO_STEPS, heard });
        return steps === known
          ? state
          : { browserSteps: { ...state.browserSteps, [agentId]: steps } };
      });
    } catch (error) {
      await get().reportError({
        recovery: READ_FAILED,
        title: "Couldn't load the steps in the browser",
        error,
        sessionId,
      });
    }
  };
};
