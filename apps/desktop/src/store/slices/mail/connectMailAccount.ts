import { addMailAccount, listMailAccounts } from '@goodboy/db';
import type { MailAccount } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { mailFailureOf } from '../../../features/mail/mailFailureOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { ConnectMailAccountParams, MailConnectOutcome } from './types';

const ALREADY_CONNECTED = 'This mailbox is already connected.';
const NOT_SAVED = "The mailbox wasn't saved, and its password was removed.";
const PASSWORD_LEFT =
  "The mailbox wasn't saved, and its password is still in the system password store.";

export const connectMailAccount = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, request }: ConnectMailAccountParams): Promise<MailConnectOutcome> =>
    mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<MailConnectOutcome> => {
        const address = request.address.trim();
        let account: MailAccount;
        try {
          const known = await listMailAccounts({ db: tauriDatabase });
          if (known.some((entry) => entry.address.toLowerCase() === address.toLowerCase())) {
            return { isOk: false, kind: 'already_connected', message: ALREADY_CONNECTED };
          }
        } catch (error) {
          return { isOk: false, kind: 'not_saved', message: formatError(error) };
        }
        try {
          account = await mailCommands.connect({ request: { ...request, address } });
        } catch (error) {
          return { isOk: false, ...mailFailureOf({ error }) };
        }
        const saved = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't save the mailbox",
          target: { workspaceId },
          step: () => addMailAccount({ db: tauriDatabase, account, workspaceId }),
          commit: () => undefined,
        });
        if (!saved.isOk) {
          const forgotten = await commitAfterConfirm({
            get,
            failureTitle: "Couldn't remove the mailbox password",
            target: { workspaceId },
            step: () => mailCommands.forget({ accountId: account.id }),
            commit: () => undefined,
          });
          return {
            isOk: false,
            kind: 'not_saved',
            message: forgotten.isOk ? NOT_SAVED : PASSWORD_LEFT,
          };
        }
        await readMailAccounts({ set, get });
        return { isOk: true, account };
      },
    });
};
