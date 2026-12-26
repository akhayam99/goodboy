import { listMailHides } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';

export const readMailHides = async ({ set, get }: SliceDeps): Promise<void> => {
  const claimed = mailWrites.loads.claim({ key: mailWrites.hidesKey });
  try {
    const hides = await listMailHides({ db: tauriDatabase });
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailHides: hides });
  } catch (error) {
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailError: formatError(error) });
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't load what you hid",
      error,
      coalesceKey: 'mail-hides',
    });
  }
};
