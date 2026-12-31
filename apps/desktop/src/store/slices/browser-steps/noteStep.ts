import { agentOfAutoRun } from '@goodboy/db/browser-steps';
import { brandId, type ProviderRunId } from '@goodboy/types';
import {
  browserDelegationOf,
  type BrowserDelegation,
} from '../../../features/browser/browserDelegationOf';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { keepStep } from './keepStep';
import type { NoteStepParams } from './types';

export const noteStep = ({ set, get }: SliceDeps) => {
  return async ({ note }: NoteStepParams): Promise<void> => {
    const { sessionId, tabId, runId, ...facts } = note;
    const step = {
      ...facts,
      runId: runId === null ? null : brandId<ProviderRunId>({ value: runId }),
    };
    const keep = keepStep({ set, get });
    const agentId =
      runId === null ? null : await agentOfAutoRun({ db: tauriDatabase, sessionId, runId });
    if (agentId !== null) {
      await keep({ sessionId, agentId, step });
      return;
    }
    const workerNow = (): BrowserDelegation | null =>
      browserDelegationOf({
        views: get().autoTreeViews[sessionId] ?? [],
        start: get().browserStarts[sessionId],
        tabId,
      });
    let worker = workerNow();
    if (worker === null || worker.step === 'resting') {
      await get().loadAutoTrees({ sessionId });
      worker = workerNow();
    }
    if (worker === null) {
      return;
    }
    await keep({ sessionId, agentId: worker.delegation.childAgentId, step });
  };
};
