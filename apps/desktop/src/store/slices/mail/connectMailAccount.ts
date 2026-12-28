import { addMailAccount, listMailAccounts, replaceMailAccount } from '@goodboy/db';
import type { MailAccount } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { mailFailureOf } from '../../../features/mail/mailFailureOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { abandonMailReads } from './abandonMailReads';
import { isMailRefused } from './isMailRefused';
import { isSameMailConnect } from './isSameMailConnect';
import { mailInboxesUnreadOf } from './mailInboxesUnreadOf';
import { mailMoveOf } from './mailMoveOf';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { ConnectMailAccountParams, MailConnectOutcome } from './types';

const ALREADY_CONNECTED = 'This mailbox is already connected.';
const NOT_SAVED = "The mailbox wasn't saved, and its password was removed.";
const PASSWORD_LEFT =
  "The mailbox wasn't saved, and its password is still in the system password store.";

export const connectMailAccount = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, request }: ConnectMailAccountParams): Promise<MailConnectOutcome> => {
    const started = get().mailConnects[workspaceId];
    return mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<MailConnectOutcome> => {
        const address = request.address.trim();
        let account: MailAccount;
        let replaced: MailAccount | null;
        try {
          const known = await listMailAccounts({ db: tauriDatabase });
          const same = known.find((entry) => entry.address.toLowerCase() === address.toLowerCase());
          const isKept =
            same?.source === 'imap' &&
            !isMailRefused({ inboxes: get().mailInboxes, accountId: same.id });
          if (isKept) {
            return { isOk: false, kind: 'already_connected', message: ALREADY_CONNECTED };
          }
          replaced = same ?? null;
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
          step: () =>
            replaced === null
              ? addMailAccount({ db: tauriDatabase, account, workspaceId })
              : replaceMailAccount({
                  db: tauriDatabase,
                  account,
                  workspaceId,
                  replacedId: replaced.id,
                }),
          commit: () => {
            if (replaced === null) {
              return;
            }
            const { id: replacedId, source } = replaced;
            const workspaceIds = new Set([
              workspaceId,
              ...get()
                .mailWorkspaceAccounts.filter(({ accountId }) => accountId === replacedId)
                .map((row) => row.workspaceId),
            ]);
            abandonMailReads({ workspaceIds });
            set((state) => ({
              mailInboxes: mailInboxesUnreadOf({
                inboxes: state.mailInboxes,
                replacedId,
                workspaceIds,
              }),
              mailMoves:
                source === 'mac'
                  ? [...state.mailMoves, mailMoveOf({ state, replacedId, accountId: account.id })]
                  : state.mailMoves,
            }));
          },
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
        if (replaced?.source === 'imap') {
          const { id: accountId } = replaced;
          await commitAfterConfirm({
            get,
            failureTitle: "Couldn't remove the old password of the mailbox",
            target: { workspaceId },
            step: () => mailCommands.forget({ accountId }),
            commit: () => undefined,
          });
        }
        await readMailAccounts({ set, get });
        set((state) => {
          const { [workspaceId]: held, ...mailConnects } = state.mailConnects;
          return {
            ...(isSameMailConnect({ started, held }) && { mailConnects }),
            mailConnected: {
              ...state.mailConnected,
              [workspaceId]: { accountId: account.id, wasOnMac: replaced?.source === 'mac' },
            },
          };
        });
        return { isOk: true, account };
      },
    });
  };
};
