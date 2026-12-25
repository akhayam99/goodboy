vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { MAIL_NOW, mailMessageOf } from '../view/testing/mailMessageOf';
import type { MailViewRow } from '../view/mailViewTypes';
import { addMailToList } from './addMailToList';
import { openMailReview } from './openMailReview';

type RowParams = {
  readonly message: MailMessage;
  readonly rest?: Partial<MailViewRow>;
};

const rowOf = ({ message, rest = {} }: RowParams): MailViewRow => ({
  key: 'talk:1',
  hash: 'row-1',
  kind: 'money',
  turn: 'yours',
  work: 'list',
  reason: 'alone',
  sessionId: null,
  isFirstContact: false,
  mails: [message],
  sender: message.from,
  lastMailAt: message.at,
  isUnread: true,
  ...rest,
});

const INVOICE = mailMessageOf({
  name: 'Cascadia Hosting',
  from: 'billing@cascadia.example',
  subject: 'Invoice for December',
  text: 'Total: 340.00 € due on 12 January.',
});

const PRIVATE = rowOf({
  message: mailMessageOf({ subject: 'Your verification code', text: 'code 914220' }),
});

const DUE = MAIL_NOW + 20 * 86_400_000;

let useAppStore: StoryStore;
let workspaceId: WorkspaceId = nextWorkspaceId();
const gh: Array<unknown> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: workspaceId, name: 'Harborline', slug: 'harborline' }),
  });
  await insertProject({
    db,
    project: {
      ...buildStoryProject({
        id: nextProjectId(),
        workspaceId,
        name: 'ledger-core',
        rootPath: '/repo/ledger-core',
      }),
      remoteUrl: 'git@github.com:acme/ledger-core.git',
    },
  });
  gh.length = 0;
  stubStoryInvoke({
    gh_run: (args: unknown) => {
      gh.push(args);
      return { stdout: '[]', stderr: '', exitCode: 0 };
    },
  });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
});

const entries = () =>
  rowsOf<{ text: string; due_at: number | null }>({
    sql: 'SELECT text, due_at FROM reminders',
  });

describe('addMailToList', () => {
  it('adds who and how much, two days before the date, and can undo', async () => {
    const result = await addMailToList({
      workspaceId,
      row: rowOf({ message: INVOICE }),
      dueAt: DUE,
    });

    expect(result.isOk).toBe(true);
    const due = new Date(DUE);
    due.setDate(due.getDate() - 2);
    expect(await entries()).toEqual([
      { text: 'Cascadia Hosting, 340.00 €', due_at: due.getTime() },
    ]);
    expect(result.isOk && (await result.undo())).toBe(true);
    expect(await entries()).toEqual([]);
  });

  it('refuses a private mail', async () => {
    const result = await addMailToList({ workspaceId, row: PRIVATE, dueAt: DUE });

    expect(result.isOk).toBe(false);
    expect(await entries()).toEqual([]);
  });
});

const request = (key: string) =>
  openMailReview({
    workspaceId,
    row: rowOf({ message: mailMessageOf({ text: 'Please review.' }), rest: { key, kind: 'code' } }),
  });

describe('openMailReview', () => {
  it.each(['code:gitlab:acme/ledger-core!4', 'code:github:acme/ledger-core@main', 'talk:1'])(
    'says it cannot review %s',
    async (key) => {
      const result = await request(key);

      expect(result).toEqual({
        isOk: false,
        message: 'Only a GitHub pull request can be reviewed from a mail.',
      });
      expect(gh).toEqual([]);
    },
  );

  it('starts nothing for a repository of another workspace', async () => {
    const result = await request('code:github:northwind/payments-api#4');

    expect(result).toEqual({
      isOk: false,
      message: 'No project of this workspace is that repository.',
    });
    expect(gh).toEqual([]);
  });

  it('starts nothing for a pull request that is not waiting for the person', async () => {
    const result = await request('code:github:Acme/Ledger-Core#4');

    expect(result).toEqual({
      isOk: false,
      message: "This pull request isn't open or isn't waiting for your review.",
    });
    expect(gh.length).toBeGreaterThan(0);
  });

  it('refuses a private mail', async () => {
    const result = await openMailReview({ workspaceId, row: PRIVATE });

    expect(result.isOk).toBe(false);
    expect(gh).toEqual([]);
  });
});
