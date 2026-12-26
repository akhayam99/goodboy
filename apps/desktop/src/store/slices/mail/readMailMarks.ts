import { listMailMarks, pruneMailMarks } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';

export const readMailMarks = async ({ set, get }: SliceDeps): Promise<void> => {
  const claimed = mailWrites.loads.claim({ key: mailWrites.marksKey });
  try {
    await pruneMailMarks({ db: tauriDatabase, now: Date.now() });
    const marks = await listMailMarks({ db: tauriDatabase });
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailMarks: marks });
  } catch (error) {
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailError: formatError(error) });
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't load your mail marks",
      error,
      coalesceKey: 'mail-marks',
    });
  }
};
