import {
  addMailAccounts,
  listMailAccounts,
  listMailWorkspaceAccounts,
  type KnownMacMail,
} from '@goodboy/db';
import { brandId, type MailAccount, type MailAccountId, type MailMacAccount } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { mailFailureOf } from '../../../features/mail/mailFailureOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { readMailAccounts } from './readMailAccounts';
import type { ConnectMacMailParams, MacMailOutcome } from './types';

const NOT_SAVED = "The mail of this Mac wasn't saved.";

type NewAccountsParams = {
  readonly found: ReadonlyArray<MailMacAccount>;
  readonly known: ReadonlyArray<MailAccount>;
  readonly now: number;
};

const newAccountsOf = ({ found, known, now }: NewAccountsParams): ReadonlyArray<MailAccount> => {
  const taken = new Set(known.map((account) => account.address.toLowerCase()));
  const accounts: Array<MailAccount> = [];
  for (const { macId, address, host } of found) {
    const key = address.toLowerCase();
    if (taken.has(key)) {
      continue;
    }
    taken.add(key);
    accounts.push({
      id: brandId<MailAccountId>({ value: crypto.randomUUID().replaceAll('-', '') }),
      address,
      host,
      port: 0,
      source: 'mac',
      macId,
      createdAt: now + accounts.length,
    });
  }
  return accounts;
};

type KnownParams = Omit<NewAccountsParams, 'now'>;

const knownAccountsOf = ({ found, known }: KnownParams): ReadonlyArray<KnownMacMail> =>
  known.flatMap((account) => {
    const match = found.find(
      ({ address }) => address.toLowerCase() === account.address.toLowerCase(),
    );
    return match === undefined
      ? []
      : [{ accountId: account.id, macId: match.macId, host: match.host }];
  });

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
        let accounts: ReadonlyArray<MailAccount>;
        let known: ReadonlyArray<KnownMacMail>;
        let count: number;
        let isFirst: boolean;
        try {
          const saved = await listMailAccounts({ db: tauriDatabase });
          const shown = await listMailWorkspaceAccounts({ db: tauriDatabase });
          accounts = newAccountsOf({ found, known: saved, now: Date.now() });
          known = knownAccountsOf({ found, known: saved });
          isFirst = !shown.some((row) => row.workspaceId === workspaceId);
          count = accounts.length + (isFirst ? known.length : 0);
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
              accounts,
              known,
              isKnownShown: isFirst,
              workspaceId,
            }),
          commit: () => undefined,
        });
        if (!saved.isOk) {
          return { kind: 'failed', reason: 'not_saved', message: NOT_SAVED };
        }
        if (count > 1) {
          set((state) => ({
            mailWelcomes: [...state.mailWelcomes.filter((id) => id !== workspaceId), workspaceId],
          }));
        }
        await readMailAccounts({ set, get });
        return { kind: 'connected', count };
      },
    });
  };
};
