import type { SessionId } from '@goodboy/types';
import { trashCleanup, type CleanupOutcome } from '../../../features/storage/cleanup/cleanupWire';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly sessionId: SessionId;
};

const TITLE = "Couldn't move the scratch folder to the Trash";

type FailureParams = {
  readonly outcome: CleanupOutcome | undefined;
};

const errorOfOutcome = ({ outcome }: FailureParams): Error | null =>
  outcome?.status === 'failed' ? new Error(outcome.message) : null;

export const trashSessionScratch = ({ get }: SliceDeps) => {
  return async ({ sessionId }: Params): Promise<void> => {
    let outcomes: ReadonlyArray<CleanupOutcome>;
    try {
      outcomes = await trashCleanup({ ids: [`scratch:${sessionId}`], protectedSessionIds: [] });
    } catch (error) {
      await get().reportError({ recovery: CHECK_STATE, title: TITLE, error, sessionId });
      return;
    }
    const error = errorOfOutcome({ outcome: outcomes[0] });
    if (error !== null) {
      await get().reportError({ recovery: CHECK_STATE, title: TITLE, error, sessionId });
    }
  };
};
