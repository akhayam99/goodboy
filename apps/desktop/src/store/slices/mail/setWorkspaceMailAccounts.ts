import { setMailWorkspaceAccounts } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailInboxesKeptOf } from './mailInboxesKeptOf';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { SetWorkspaceMailAccountsParams } from './types';

export const setWorkspaceMailAccounts = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    accountIds,
  }: SetWorkspaceMailAccountsParams): Promise<CommitResult<void>> =>
    mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<CommitResult<void>> => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't change the mailboxes of this workspace",
          target: { workspaceId },
          step: () => setMailWorkspaceAccounts({ db: tauriDatabase, workspaceId, accountIds }),
          commit: () => {
            set((state) => ({
              mailInboxes: mailInboxesKeptOf({
                inboxes: state.mailInboxes,
                isKept: ({ workspaceId: shownIn, accountId }) =>
                  shownIn !== workspaceId || accountIds.includes(accountId),
              }),
            }));
          },
        });
        if (result.isOk) {
          await readMailAccounts({ set, get });
        }
        return result;
      },
    });
};
