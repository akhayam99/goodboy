import { removeMailAccount } from '@goodboy/db';
import { mailCommands } from '../../../features/mail/mailCommands';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailChatsKeptOf } from './mailChatsKeptOf';
import { mailDesksKeptOf } from './mailDesksKeptOf';
import { mailInboxesKeptOf } from './mailInboxesKeptOf';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { DisconnectMailAccountParams } from './types';

export const disconnectMailAccount = ({ set, get }: SliceDeps) => {
  return ({ accountId }: DisconnectMailAccountParams): Promise<CommitResult<void>> =>
    mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<CommitResult<void>> => {
        const forgotten = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't disconnect the mailbox",
          target: {},
          step: () => mailCommands.forget({ accountId }),
          commit: () => undefined,
        });
        if (!forgotten.isOk) {
          return forgotten;
        }
        const removed = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't take the mailbox off the list",
          target: {},
          step: () => removeMailAccount({ db: tauriDatabase, accountId }),
          commit: () => {
            set((state) => ({
              mailChats: mailChatsKeptOf({ chats: state.mailChats, accountId }),
              mailDesks: mailDesksKeptOf({ desks: state.mailDesks, accountId }),
              mailLooks: {},
              mailInboxes: mailInboxesKeptOf({
                inboxes: state.mailInboxes,
                isKept: ({ accountId: id }) => id !== accountId,
              }),
            }));
          },
        });
        if (removed.isOk) {
          await readMailAccounts({ set, get });
        }
        return removed;
      },
    });
};
