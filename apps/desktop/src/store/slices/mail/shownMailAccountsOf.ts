import { listMailAccounts, listMailWorkspaceAccounts } from '@goodboy/db';
import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const shownMailAccountsOf = async ({
  workspaceId,
}: Params): Promise<ReadonlyArray<MailAccount>> => {
  const [accounts, rows] = await Promise.all([
    listMailAccounts({ db: tauriDatabase }),
    listMailWorkspaceAccounts({ db: tauriDatabase }),
  ]);
  const shown = new Set(
    rows.filter((row) => row.workspaceId === workspaceId).map((row) => row.accountId),
  );
  return accounts.filter((account) => shown.has(account.id));
};
