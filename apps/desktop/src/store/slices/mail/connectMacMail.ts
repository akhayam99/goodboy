import { addMailAccounts, listMailAccounts } from '@goodboy/db';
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
        try {
          const known = await listMailAccounts({ db: tauriDatabase });
          accounts = newAccountsOf({ found, known, now: Date.now() });
        } catch (error) {
          return { kind: 'failed', reason: 'not_saved', message: formatError(error) };
        }
        if (accounts.length === 0) {
          await readMailAccounts({ set, get });
          return { kind: 'connected', count: 0 };
        }
        const saved = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't save the mail of this Mac",
          target: { workspaceId },
          step: () => addMailAccounts({ db: tauriDatabase, accounts, workspaceId }),
          commit: () => undefined,
        });
        if (!saved.isOk) {
          return { kind: 'failed', reason: 'not_saved', message: NOT_SAVED };
        }
        await readMailAccounts({ set, get });
        return { kind: 'connected', count: accounts.length };
      },
    });
  };
};
