import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailMark,
  type WorkspaceId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { migrations } from '../migrations/index';
import { migrate } from '../migrations/runner';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  addMailAccount,
  addMailAccounts,
  addMailHide,
  advanceMailMark,
  dropMailHide,
  dropMailMark,
  eraseMailData,
  hasChosenMailAccounts,
  listMailAccounts,
  listMailHides,
  listMailMarks,
  listMailWorkspaceAccounts,
  pruneMailMarks,
  putMailMark,
  removeMailAccount,
  replaceMailAccount,
  showMailAccount,
} from './mail';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const DAY = 24 * 60 * 60 * 1000;
const NOW = 200 * DAY;

const WORK: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-work' }),
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 10,
};

const HOME: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-home' }),
  address: 'robin@cascadia.example',
  host: 'imap.cascadia.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 20,
};

const MARK: MailMark = {
  rowHash: 'a1',
  kind: 'done',
  lastMailAt: 5,
  until: null,
  createdAt: NOW,
};

const seed = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase();
  for (const id of [HARBORLINE, NORTHWIND]) {
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [id, id, id],
    );
  }
  return db;
};

describe('mail account queries', () => {
  it('saves an account with the workspace that shows it', async () => {
    const db = await seed();

    await addMailAccount({ db, account: HOME, workspaceId: NORTHWIND });
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });

    expect(await listMailAccounts({ db })).toEqual([WORK, HOME]);
    expect(await listMailWorkspaceAccounts({ db })).toEqual([
      { workspaceId: HARBORLINE, accountId: WORK.id },
      { workspaceId: NORTHWIND, accountId: HOME.id },
    ]);
  });

  it('refuses a second account on the same address and keeps no half row', async () => {
    const db = await seed();
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });
    const twin = {
      ...WORK,
      id: brandId<MailAccountId>({ value: 'box-twin' }),
      address: 'Robin@Harborline.example',
    };

    await expect(addMailAccount({ db, account: twin, workspaceId: NORTHWIND })).rejects.toThrow();

    expect(await listMailAccounts({ db })).toEqual([WORK]);
    expect(await listMailWorkspaceAccounts({ db })).toHaveLength(1);
  });

  it('removes an account and its workspace rows', async () => {
    const db = await seed();
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });
    await addMailAccount({ db, account: HOME, workspaceId: HARBORLINE });

    await removeMailAccount({ db, accountId: WORK.id });

    expect(await listMailAccounts({ db })).toEqual([HOME]);
    expect(await listMailWorkspaceAccounts({ db })).toEqual([
      { workspaceId: HARBORLINE, accountId: HOME.id },
    ]);
  });

  it('puts one account in the place of another and keeps its workspaces', async () => {
    const db = await seed();
    const old: MailAccount = { ...WORK, port: 0, source: 'mac', macId: 'mail-1' };
    await addMailAccount({ db, account: old, workspaceId: NORTHWIND });
    const account = { ...WORK, id: brandId<MailAccountId>({ value: 'box-new' }) };

    await replaceMailAccount({ db, account, workspaceId: HARBORLINE, replacedId: old.id });

    expect(await listMailAccounts({ db })).toEqual([account]);
    expect(await listMailWorkspaceAccounts({ db })).toEqual([
      { workspaceId: HARBORLINE, accountId: account.id },
      { workspaceId: NORTHWIND, accountId: account.id },
    ]);
  });

  it('keeps the old account when the new one cannot take its place', async () => {
    const db = await seed();
    const old: MailAccount = { ...WORK, port: 0, source: 'mac', macId: 'mail-1' };
    await addMailAccount({ db, account: old, workspaceId: NORTHWIND });
    await addMailAccount({ db, account: HOME, workspaceId: NORTHWIND });

    await expect(
      replaceMailAccount({ db, account: HOME, workspaceId: HARBORLINE, replacedId: old.id }),
    ).rejects.toThrow();

    expect(await listMailAccounts({ db })).toEqual([old, HOME]);
  });

  it('shows and hides one account of one workspace and skips an unknown one', async () => {
    const db = await seed();
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });
    await addMailAccount({ db, account: HOME, workspaceId: NORTHWIND });

    const gone = brandId<MailAccountId>({ value: 'box-gone' });
    await showMailAccount({ db, workspaceId: HARBORLINE, accountId: HOME.id, isShown: true });
    await showMailAccount({ db, workspaceId: HARBORLINE, accountId: gone, isShown: true });
    await showMailAccount({ db, workspaceId: HARBORLINE, accountId: WORK.id, isShown: false });

    expect(await listMailWorkspaceAccounts({ db })).toEqual([
      { workspaceId: HARBORLINE, accountId: HOME.id },
      { workspaceId: NORTHWIND, accountId: HOME.id },
    ]);
  });

  it('remembers that a workspace chose its accounts until the mail data is erased', async () => {
    const db = await seed();
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });
    expect(await hasChosenMailAccounts({ db, workspaceId: HARBORLINE })).toBe(false);

    await showMailAccount({ db, workspaceId: HARBORLINE, accountId: WORK.id, isShown: false });

    expect(await hasChosenMailAccounts({ db, workspaceId: HARBORLINE })).toBe(true);
    expect(await hasChosenMailAccounts({ db, workspaceId: NORTHWIND })).toBe(false);
    await eraseMailData({ db });
    expect(await hasChosenMailAccounts({ db, workspaceId: HARBORLINE })).toBe(false);
  });
});

describe('mail mark queries', () => {
  it('keeps one row per hash and kind', async () => {
    const db = await seed();

    await putMailMark({ db, mark: MARK });
    await putMailMark({ db, mark: { ...MARK, lastMailAt: 9 } });
    await putMailMark({ db, mark: { ...MARK, kind: 'seen' } });

    expect(await listMailMarks({ db })).toEqual([
      { ...MARK, lastMailAt: 9 },
      { ...MARK, kind: 'seen' },
    ]);
  });

  it('moves a mark forward only while it is the same mark', async () => {
    const db = await seed();
    const later = { ...MARK, lastMailAt: MARK.lastMailAt + 5 };

    await advanceMailMark({ db, mark: later, now: NOW });
    expect(await listMailMarks({ db })).toEqual([]);

    await putMailMark({ db, mark: MARK });
    await advanceMailMark({ db, mark: later, now: NOW });
    await advanceMailMark({ db, mark: MARK, now: NOW });
    expect(await listMailMarks({ db })).toEqual([later]);

    const again = { ...MARK, createdAt: MARK.createdAt + 1 };
    await putMailMark({ db, mark: again });
    await advanceMailMark({ db, mark: later, now: NOW });
    expect(await listMailMarks({ db })).toEqual([again]);
  });

  it('drops one kind of one row', async () => {
    const db = await seed();
    await putMailMark({ db, mark: MARK });
    await putMailMark({ db, mark: { ...MARK, kind: 'seen' } });

    await dropMailMark({ db, rowHash: MARK.rowHash, kind: 'done' });

    expect((await listMailMarks({ db })).map((mark) => mark.kind)).toEqual(['seen']);
  });

  it('prunes marks older than 60 days and keeps a later mark still waiting', async () => {
    const db = await seed();
    const old = NOW - 61 * DAY;
    await putMailMark({ db, mark: { ...MARK, rowHash: 'old', createdAt: old } });
    await putMailMark({ db, mark: { ...MARK, rowHash: 'fresh', createdAt: NOW - 59 * DAY } });
    await putMailMark({
      db,
      mark: { ...MARK, rowHash: 'waiting', kind: 'later', until: NOW + DAY, createdAt: old },
    });

    await pruneMailMarks({ db, now: NOW });

    expect((await listMailMarks({ db })).map((mark) => mark.rowHash)).toEqual(['waiting', 'fresh']);
  });

  it('skips a kind it does not know', async () => {
    const db = await seed();
    await db.exec('PRAGMA ignore_check_constraints = ON');
    await db.execute(
      "INSERT INTO mail_marks (id, row_hash, kind, last_mail_at, created_at, updated_at) VALUES ('m', 'z', 'pinned', 1, 1, 1)",
    );
    await db.execute(
      "INSERT INTO mail_hides (id, kind, value, created_at, updated_at) VALUES ('h', 'word', 'x', 1, 1)",
    );

    expect(await listMailMarks({ db })).toEqual([]);
    expect(await listMailHides({ db })).toEqual([]);
  });
});

describe('mail hide queries', () => {
  it('adds a hide once and drops it', async () => {
    const db = await seed();
    const hide = { kind: 'sender', value: 'acme.example', createdAt: 3 } as const;

    await addMailHide({ db, hide });
    await addMailHide({ db, hide: { ...hide, createdAt: 9 } });
    expect(await listMailHides({ db })).toEqual([hide]);

    await dropMailHide({ db, kind: hide.kind, value: hide.value });
    expect(await listMailHides({ db })).toEqual([]);
  });

  it('erases every mail table', async () => {
    const db = await seed();
    await addMailAccount({ db, account: WORK, workspaceId: HARBORLINE });
    await putMailMark({ db, mark: MARK });
    await addMailHide({ db, hide: { kind: 'pile', value: 'news', createdAt: 1 } });

    await eraseMailData({ db });

    expect([
      await listMailAccounts({ db }),
      await listMailWorkspaceAccounts({ db }),
      await listMailMarks({ db }),
      await listMailHides({ db }),
    ]).toEqual([[], [], [], []]);
  });
});

describe('accounts of the Mail app', () => {
  it('keeps the accounts saved before the source column, as imap accounts', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 268 });
    await db.execute(
      'INSERT INTO mail_accounts (id, address, host, port, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [WORK.id, WORK.address, WORK.host, WORK.port, WORK.createdAt, WORK.createdAt],
    );

    await migrate(db, migrations);

    expect(await listMailAccounts({ db })).toEqual([WORK]);
  });

  it('saves a mac account with the id it has in Mail', async () => {
    const db = await seed();
    const mac: MailAccount = { ...HOME, source: 'mac', macId: 'mail-account-7', host: '', port: 0 };

    await addMailAccounts({ db, accounts: [WORK, mac], workspaceId: HARBORLINE });

    expect(await listMailAccounts({ db })).toEqual([WORK, mac]);
    expect(await listMailWorkspaceAccounts({ db })).toHaveLength(2);
  });

  it('saves none of the accounts when one of them cannot be saved', async () => {
    const db = await seed();
    const twin = { ...WORK, id: brandId<MailAccountId>({ value: 'box-twin' }) };

    await expect(
      addMailAccounts({ db, accounts: [WORK, twin], workspaceId: HARBORLINE }),
    ).rejects.toThrow();

    expect(await listMailAccounts({ db })).toEqual([]);
  });
});
