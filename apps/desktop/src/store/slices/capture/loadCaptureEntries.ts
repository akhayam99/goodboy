import { listReminderEntries } from '@goodboy/db';
import { REMINDER_KINDS } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { sortCaptureEntries } from './sortCaptureEntries';
import type { LoadCaptureEntriesParams } from './types';

export const loadCaptureEntries = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, doneSince }: LoadCaptureEntriesParams): Promise<void> => {
    const claimed = captureWrites.loads.claim({
      key: captureWrites.entriesKey({ workspaceId }),
    });
    try {
      const entries = await listReminderEntries({
        db: tauriDatabase,
        workspaceId,
        kinds: REMINDER_KINDS,
        doneSince,
      });
      if (!claimed.isCurrent()) {
        return;
      }
      set((state) => ({
        captureEntries: sortCaptureEntries({
          entries: [
            ...state.captureEntries.filter((entry) => entry.workspaceId !== workspaceId),
            ...entries,
          ],
        }),
      }));
    } catch (error) {
      if (!claimed.isCurrent()) {
        return;
      }
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load your notes",
        error,
        workspaceId,
      });
    }
  };
};
