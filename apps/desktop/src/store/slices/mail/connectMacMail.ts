import {
  addMailAccounts,
  hasChosenMailAccounts,
  listMailAccounts,
  listMailWorkspaceAccounts,
} from '@goodboy/db';
import type { MailAccountId, MailMacAccount } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { mailFailureOf } from '../../../features/mail/mailFailureOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { isSameMailConnect } from './isSameMailConnect';
import { macMailPlanOf } from './macMailPlanOf';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { ConnectMacMailParams, MacMailOutcome } from './types';

const NOT_SAVED = "The mail of this Mac wasn't saved.";

export const connectMacMail = ({ set, get }: SliceDeps) => {
  let listing: Promise<ReadonlyArray<MailMacAccount>> | null = null;

  const listAccounts = (): Promise<ReadonlyArray<MailMacAccount>> => {
    listing ??= mailCommands.macAccounts().finally(() => {
      listing = null;
    });
    return listing;
  };

  return async ({
    workspaceId,
    isStillWanted = () => true,
  }: ConnectMacMailParams): Promise<MacMailOutcome> => {
    const started = get().mailConnects[workspaceId];
    let found: ReadonlyArray<MailMacAccount>;
    try {
      found = await listAccounts();
    } catch (error) {
      const { kind, message } = mailFailureOf({ error });
      return isStillWanted() ? { kind: 'failed', reason: kind, message } : { kind: 'dropped' };
    }
    if (!isStillWanted()) {
      return { kind: 'dropped' };
    }
    if (found.length === 0) {
      return { kind: 'none' };
    }
    return mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: async (): Promise<MacMailOutcome> => {
        let plan: ReturnType<typeof macMailPlanOf>;
        let connectedIds: ReadonlyArray<MailAccountId>;
        let isFirst: boolean;
        try {
          const saved = await listMailAccounts({ db: tauriDatabase });
          const shown = await listMailWorkspaceAccounts({ db: tauriDatabase });
          const hasChosen = await hasChosenMailAccounts({ db: tauriDatabase, workspaceId });
          plan = macMailPlanOf({ found, saved, now: Date.now() });
          isFirst = !hasChosen && !shown.some((row) => row.workspaceId === workspaceId);
          connectedIds = [
            ...plan.accounts.map((account) => account.id),
            ...(isFirst ? plan.known.map((account) => account.accountId) : []),
          ];
        } catch (error) {
          return { kind: 'failed', reason: 'not_saved', message: formatError(error) };
        }
        if (!isStillWanted()) {
          return { kind: 'dropped' };
        }
        const saved = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't save the mail of this Mac",
          target: { workspaceId },
          step: () =>
            addMailAccounts({
              db: tauriDatabase,
              accounts: plan.accounts,
              known: plan.known,
              isKnownShown: isFirst,
              workspaceId,
            }),
          commit: () => undefined,
        });
        if (!saved.isOk) {
          return { kind: 'failed', reason: 'not_saved', message: NOT_SAVED };
        }
        if (connectedIds.length > 1) {
          set((state) => ({
            mailWelcomes: { ...state.mailWelcomes, [workspaceId]: connectedIds },
          }));
        }
        await readMailAccounts({ set, get });
        set((state) => {
          const { [workspaceId]: held, ...mailConnects } = state.mailConnects;
          if (!isStillWanted() && !isSameMailConnect({ started, held })) {
            return {};
          }
          return { mailConnects };
        });
        return { kind: 'connected', count: connectedIds.length };
      },
    });
  };
};
