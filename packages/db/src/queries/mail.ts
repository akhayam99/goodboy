import {
  brandId,
  MAIL_ACCOUNT_SOURCES,
  MAIL_HIDE_KINDS,
  MAIL_MARK_KINDS,
  type MailAccount,
  type MailAccountId,
  type MailAccountSource,
  type MailHide,
  type MailHideKind,
  type MailMark,
  type MailMarkKind,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { getSetting, setSettingStatement } from './settings';

export type MailWorkspaceAccount = {
  readonly workspaceId: WorkspaceId;
  readonly accountId: MailAccountId;
};

type DatabaseParams = {
  readonly db: Database;
};

type AccountRow = {
  readonly id: string;
  readonly address: string;
  readonly host: string;
  readonly port: number;
  readonly source: string;
  readonly mac_id: string | null;
  readonly created_at: number;
};

type WorkspaceAccountRow = {
  readonly workspace_id: string;
  readonly account_id: string;
};

type MarkRow = {
  readonly row_hash: string;
  readonly kind: string;
  readonly last_mail_at: number;
  readonly until: number | null;
  readonly created_at: number;
};

type HideRow = {
  readonly kind: string;
  readonly value: string;
  readonly created_at: number;
};

const CHOSEN_PREFIX = 'mail.chosen.';
const MARK_KEPT_MS = 60 * 24 * 60 * 60 * 1000;

type ValueParams = {
  readonly value: string;
};

const mailSourceOf = ({ value }: ValueParams): MailAccountSource =>
  MAIL_ACCOUNT_SOURCES.find((source) => source === value) ?? 'imap';

const markKindOf = ({ value }: ValueParams): MailMarkKind | null =>
  MAIL_MARK_KINDS.find((kind) => kind === value) ?? null;

const hideKindOf = ({ value }: ValueParams): MailHideKind | null =>
  MAIL_HIDE_KINDS.find((kind) => kind === value) ?? null;

export const listMailAccounts = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MailAccount>> => {
  const rows = await db.select<AccountRow>(
    `SELECT id, address, host, port, source, mac_id, created_at
     FROM mail_accounts ORDER BY created_at, id`,
  );
  return rows.map((row) => ({
    id: brandId<MailAccountId>({ value: row.id }),
    address: row.address,
    host: row.host,
    port: row.port,
    source: mailSourceOf({ value: row.source }),
    macId: row.mac_id,
    createdAt: row.created_at,
  }));
};

export const listMailWorkspaceAccounts = async ({
  db,
}: DatabaseParams): Promise<ReadonlyArray<MailWorkspaceAccount>> => {
  const rows = await db.select<WorkspaceAccountRow>(
    'SELECT workspace_id, account_id FROM mail_workspace_accounts ORDER BY workspace_id, account_id',
  );
  return rows.map((row) => ({
    workspaceId: brandId<WorkspaceId>({ value: row.workspace_id }),
    accountId: brandId<MailAccountId>({ value: row.account_id }),
  }));
};

export type KnownMacMail = {
  readonly accountId: MailAccountId;
  readonly macId: string;
  readonly address: string;
  readonly host: string;
};

type AddAccountsParams = DatabaseParams & {
  readonly accounts: ReadonlyArray<MailAccount>;
  readonly known?: ReadonlyArray<KnownMacMail>;
  readonly isKnownShown?: boolean;
  readonly workspaceId: WorkspaceId;
};

export const addMailAccounts = async ({
  db,
  accounts,
  known = [],
  isKnownShown = true,
  workspaceId,
}: AddAccountsParams): Promise<void> => {
  const now = Date.now();
  const added = accounts.flatMap((account) => [
    {
      sql: `INSERT INTO mail_accounts (id, address, host, port, source, mac_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        account.id,
        account.address,
        account.host,
        account.port,
        account.source,
        account.macId,
        account.createdAt,
        account.createdAt,
      ],
    },
    {
      sql: `INSERT INTO mail_workspace_accounts (id, workspace_id, account_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      params: [crypto.randomUUID(), workspaceId, account.id, account.createdAt, account.createdAt],
    },
  ]);
  const renamed = known.map(({ accountId, macId, address, host }) => ({
    sql: `UPDATE mail_accounts SET mac_id = ?, address = ?, host = ?, updated_at = ?
         WHERE id = ? AND source = 'mac' AND (mac_id IS NOT ? OR address <> ? OR host <> ?)`,
    params: [macId, address, host, now, accountId, macId, address, host],
  }));
  const shown = (isKnownShown ? known : []).map(({ accountId }) => ({
    sql: `INSERT INTO mail_workspace_accounts (id, workspace_id, account_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?) ON CONFLICT (workspace_id, account_id) DO NOTHING`,
    params: [crypto.randomUUID(), workspaceId, accountId, now, now],
  }));
  await db.transaction({ statements: [...renamed, ...added, ...shown] });
};

type AddAccountParams = DatabaseParams & {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId;
};

export const addMailAccount = ({ db, account, workspaceId }: AddAccountParams): Promise<void> =>
  addMailAccounts({ db, accounts: [account], workspaceId });

type ReplaceAccountParams = AddAccountParams & {
  readonly replacedId: MailAccountId;
};

export const replaceMailAccount = async ({
  db,
  account,
  workspaceId,
  replacedId,
}: ReplaceAccountParams): Promise<void> => {
  const { id, address, host, port, source, macId, createdAt } = account;
  await db.transaction({
    statements: [
      { sql: 'UPDATE mail_accounts SET address = id WHERE id = ?', params: [replacedId] },
      {
        sql: `INSERT INTO mail_accounts (id, address, host, port, source, mac_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [id, address, host, port, source, macId, createdAt, createdAt],
      },
      {
        sql: 'UPDATE mail_workspace_accounts SET account_id = ?, updated_at = ? WHERE account_id = ?',
        params: [id, createdAt, replacedId],
      },
      {
        sql: `INSERT INTO mail_workspace_accounts (id, workspace_id, account_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?) ON CONFLICT (workspace_id, account_id) DO NOTHING`,
        params: [crypto.randomUUID(), workspaceId, id, createdAt, createdAt],
      },
      { sql: 'DELETE FROM mail_accounts WHERE id = ?', params: [replacedId] },
    ],
  });
};

type AccountParams = DatabaseParams & {
  readonly accountId: MailAccountId;
};

export const removeMailAccount = async ({ db, accountId }: AccountParams): Promise<void> => {
  await db.transaction({
    statements: [
      { sql: 'DELETE FROM mail_workspace_accounts WHERE account_id = ?', params: [accountId] },
      { sql: 'DELETE FROM mail_accounts WHERE id = ?', params: [accountId] },
    ],
  });
};

type WorkspaceParams = DatabaseParams & {
  readonly workspaceId: WorkspaceId;
};

export const hasChosenMailAccounts = async ({
  db,
  workspaceId,
}: WorkspaceParams): Promise<boolean> =>
  (await getSetting(db, `${CHOSEN_PREFIX}${workspaceId}`)) !== null;

type ShowAccountParams = WorkspaceParams & {
  readonly accountId: MailAccountId;
  readonly isShown: boolean;
};

export const showMailAccount = async ({
  db,
  workspaceId,
  accountId,
  isShown,
}: ShowAccountParams): Promise<void> => {
  const writtenAt = Date.now();
  const link = isShown
    ? {
        sql: `INSERT OR IGNORE INTO mail_workspace_accounts
           (id, workspace_id, account_id, created_at, updated_at)
         SELECT ?, ?, id, ?, ? FROM mail_accounts WHERE id = ?`,
        params: [crypto.randomUUID(), workspaceId, writtenAt, writtenAt, accountId],
      }
    : {
        sql: 'DELETE FROM mail_workspace_accounts WHERE workspace_id = ? AND account_id = ?',
        params: [workspaceId, accountId],
      };
  await db.transaction({
    statements: [
      link,
      setSettingStatement({ key: `${CHOSEN_PREFIX}${workspaceId}`, value: 'true' }),
    ],
  });
};

export const listMailMarks = async ({ db }: DatabaseParams): Promise<ReadonlyArray<MailMark>> => {
  const rows = await db.select<MarkRow>(
    `SELECT row_hash, kind, last_mail_at, until, created_at FROM mail_marks
     ORDER BY created_at, row_hash, kind`,
  );
  return rows.flatMap((row) => {
    const kind = markKindOf({ value: row.kind });
    if (kind === null) {
      return [];
    }
    return [
      {
        rowHash: row.row_hash,
        kind,
        lastMailAt: row.last_mail_at,
        until: row.until,
        createdAt: row.created_at,
      },
    ];
  });
};

type PutMarkParams = DatabaseParams & {
  readonly mark: MailMark;
};

export const putMailMark = async ({ db, mark }: PutMarkParams): Promise<void> => {
  await db.execute(
    `INSERT INTO mail_marks (id, row_hash, kind, last_mail_at, until, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (row_hash, kind) DO UPDATE SET
       last_mail_at = excluded.last_mail_at,
       until = excluded.until,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at`,
    [
      crypto.randomUUID(),
      mark.rowHash,
      mark.kind,
      mark.lastMailAt,
      mark.until,
      mark.createdAt,
      mark.createdAt,
    ],
  );
};

type AdvanceMarkParams = PutMarkParams & {
  readonly now: number;
};

export const advanceMailMark = async ({ db, mark, now }: AdvanceMarkParams): Promise<void> => {
  await db.execute(
    `UPDATE mail_marks SET last_mail_at = ?, updated_at = ?
     WHERE row_hash = ? AND kind = ? AND created_at = ? AND last_mail_at < ?`,
    [mark.lastMailAt, now, mark.rowHash, mark.kind, mark.createdAt, mark.lastMailAt],
  );
};

type DropMarkParams = DatabaseParams & {
  readonly rowHash: string;
  readonly kind: MailMarkKind;
};

export const dropMailMark = async ({ db, rowHash, kind }: DropMarkParams): Promise<void> => {
  await db.execute('DELETE FROM mail_marks WHERE row_hash = ? AND kind = ?', [rowHash, kind]);
};

type PruneParams = DatabaseParams & {
  readonly now: number;
};

export const pruneMailMarks = async ({ db, now }: PruneParams): Promise<void> => {
  await db.execute('DELETE FROM mail_marks WHERE created_at < ? AND (until IS NULL OR until < ?)', [
    now - MARK_KEPT_MS,
    now,
  ]);
};

export const listMailHides = async ({ db }: DatabaseParams): Promise<ReadonlyArray<MailHide>> => {
  const rows = await db.select<HideRow>(
    'SELECT kind, value, created_at FROM mail_hides ORDER BY created_at, kind, value',
  );
  return rows.flatMap((row) => {
    const kind = hideKindOf({ value: row.kind });
    if (kind === null) {
      return [];
    }
    return [{ kind, value: row.value, createdAt: row.created_at }];
  });
};

type AddHideParams = DatabaseParams & {
  readonly hide: MailHide;
};

export const addMailHide = async ({ db, hide }: AddHideParams): Promise<void> => {
  await db.execute(
    `INSERT INTO mail_hides (id, kind, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (kind, value) DO NOTHING`,
    [crypto.randomUUID(), hide.kind, hide.value, hide.createdAt, hide.createdAt],
  );
};

type DropHideParams = DatabaseParams & {
  readonly kind: MailHideKind;
  readonly value: string;
};

export const dropMailHide = async ({ db, kind, value }: DropHideParams): Promise<void> => {
  await db.execute('DELETE FROM mail_hides WHERE kind = ? AND value = ?', [kind, value]);
};

export const eraseMailData = async ({ db }: DatabaseParams): Promise<void> => {
  await db.transaction({
    statements: [
      { sql: 'DELETE FROM mail_workspace_accounts' },
      { sql: 'DELETE FROM mail_accounts' },
      { sql: 'DELETE FROM mail_marks' },
      { sql: 'DELETE FROM mail_hides' },
      {
        sql: 'DELETE FROM settings WHERE substr(key, 1, ?) = ?',
        params: [CHOSEN_PREFIX.length, CHOSEN_PREFIX],
      },
    ],
  });
};
