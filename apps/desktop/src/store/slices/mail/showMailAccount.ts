import { showMailAccount as saveShownMailAccount } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailInboxesKeptOf } from './mailInboxesKeptOf';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { ShowMailAccountParams } from './types';

export const showMailAccount = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    accountId,
    isShown,
  }: ShowMailAccountParams): Promise<CommitResult<void>> =>
    mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<CommitResult<void>> => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't change the mailboxes of this workspace",
          target: { workspaceId },
          step: () => saveShownMailAccount({ db: tauriDatabase, workspaceId, accountId, isShown }),
          commit: () => {
            if (isShown) {
              return;
            }
            set((state) => ({
              mailInboxes: mailInboxesKeptOf({
                inboxes: state.mailInboxes,
                isKept: ({ workspaceId: shownIn, accountId: id }) =>
                  shownIn !== workspaceId || id !== accountId,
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
