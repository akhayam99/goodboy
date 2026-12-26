import { listMailAccounts, listMailWorkspaceAccounts } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';

export const readMailAccounts = async ({ set, get }: SliceDeps): Promise<void> => {
  const claimed = mailWrites.loads.claim({ key: mailWrites.accountsKey });
  try {
    const [accounts, shown] = await Promise.all([
      listMailAccounts({ db: tauriDatabase }),
      listMailWorkspaceAccounts({ db: tauriDatabase }),
    ]);
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailAccounts: accounts, mailWorkspaceAccounts: shown, mailError: null });
  } catch (error) {
    if (!claimed.isCurrent()) {
      return;
    }
    set({ mailError: formatError(error) });
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't load your mailboxes",
      error,
      coalesceKey: 'mail-accounts',
    });
  }
};
