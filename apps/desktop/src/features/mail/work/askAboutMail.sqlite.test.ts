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
import { insertWorkspace } from '@goodboy/db';
import { brandId, type MailAccountId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { askAboutMail } from './askAboutMail';
import { stopMailQuestion } from './stopMailQuestion';

const MAIL = mailMessageOf({ subject: 'Rollout', text: 'Which date works, 12 or 19 January?' });
const OTHER_BOX = brandId<MailAccountId>({ value: 'box-other' });
const SECRET_WORD = 'zebrafish';

let useAppStore: StoryStore;
let workspaceId = nextWorkspaceId();
let answers: Array<() => Promise<string>> = [];
let release: (answer: string) => void = () => undefined;
let fail: (error: Error) => void = () => undefined;
let asked: Array<string> = [];
let cancelled: Array<string> = [];

const said = (answer: string) => JSON.stringify({ answer, isReplyAsked: false });

const held = () =>
  new Promise<string>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });

const ask = (question: string, rowHash = 'row-1') =>
  askAboutMail({ workspaceId, rowHash, mails: [MAIL], question });

const turns = (rowHash = 'row-1') =>
  useAppStore.getState().mailChats[`${workspaceId}:${rowHash}`] ?? [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId, ...connectedAnthropicState() });
  answers = [];
  asked = [];
  cancelled = [];
  stubStoryInvoke({
    mail_forget: undefined,
    mail_forget_logos: undefined,
    summarize_cancel: ({ runId }: { readonly runId: string }) => {
      cancelled.push(runId);
      fail(new Error('The model call ended with exit 143.'));
    },
    summarize_session: async ({ args }: { readonly args: { readonly runId: string } }) => {
      asked.push(args.runId);
      const next = answers.shift();
      const result = next === undefined ? said('Two dates.') : await next();
      return {
        stdout: JSON.stringify({ type: 'result', subtype: 'success', result }),
        stderr: '',
        exitCode: 0,
      };
    },
  });
});

describe('askAboutMail', () => {
  it('keeps the questions of a mail together and apart from the next mail', async () => {
    await ask('What do they want?');
    await ask('By when?');
    await ask('Who is it?', 'row-2');

    expect(turns().map(({ question, status }) => [question, status])).toEqual([
      ['What do they want?', 'done'],
      ['By when?', 'done'],
    ]);
    expect(turns('row-2')).toHaveLength(1);
  });

  it('writes nothing in the database, and starts no session', async () => {
    answers = [async () => said(`The word is ${SECRET_WORD}.`)];

    await ask(`Where is ${SECRET_WORD}?`);

    expect(turns()[0]?.answer).toContain(SECRET_WORD);
    const tables = await rowsOf<{ name: string }>({
      sql: "SELECT name FROM sqlite_master WHERE type = 'table'",
    });
    const rows = await Promise.all(
      tables.map(({ name }) => rowsOf({ sql: `SELECT * FROM "${name}"` })),
    );
    expect(JSON.stringify(rows)).not.toContain(SECRET_WORD);
    expect(await rowsOf({ sql: 'SELECT id FROM sessions' })).toEqual([]);
  });

  it('takes one question at a time', async () => {
    answers = [held];
    const first = ask('What do they want?');

    expect(await ask('By when?')).toBeNull();
    await vi.waitFor(() => expect(answers).toHaveLength(0));
    release(said('Two dates.'));
    await first;

    expect(turns()).toMatchObject([{ question: 'What do they want?', status: 'done' }]);
  });

  it('drops an answer that comes after the chat was cleared', async () => {
    answers = [held];
    const first = ask('What do they want?');
    await vi.waitFor(() => expect(answers).toHaveLength(0));

    useAppStore.getState().clearMailChat({ workspaceId, rowHash: 'row-1' });
    release(said('Two dates.'));

    expect(await first).toBeNull();
    expect(turns()).toEqual([]);
  });

  it('stops the call of a question, asks no other model and keeps the chat', async () => {
    await ask('What do they want?');
    answers = [held];
    const second = ask('By when?');
    await vi.waitFor(() => expect(asked).toHaveLength(2));

    expect(await stopMailQuestion({ workspaceId, rowHash: 'row-1' })).toBe('By when?');

    expect(await second).toBeNull();
    expect(cancelled).toEqual([asked[1]]);
    expect(asked).toHaveLength(2);
    expect(turns().map(({ question }) => question)).toEqual(['What do they want?']);
    expect(useAppStore.getState().helperProviderFailures ?? {}).toEqual({});

    await ask('Who is it?');
    expect(turns()).toHaveLength(2);
  });

  it('stops nothing when no question is open', async () => {
    await ask('What do they want?');

    expect(await stopMailQuestion({ workspaceId, rowHash: 'row-1' })).toBeNull();
    expect(cancelled).toEqual([]);
    expect(turns()).toHaveLength(1);
  });

  it('shows a failure and puts the retry in its place', async () => {
    useAppStore.setState({ providers: [] });
    await ask('What do they want?');
    expect(turns()).toMatchObject([{ status: 'failed', answer: null }]);
    expect(turns()[0]?.error).toMatch(/^No connected provider can read a mail/);

    useAppStore.setState(connectedAnthropicState());
    await ask('What do they want?');

    expect(turns()).toMatchObject([{ status: 'done', answer: 'Two dates.', error: null }]);
  });

  it('forgets the chats of a mailbox you disconnect and keeps the others', async () => {
    await ask('What do they want?');
    answers = [held];
    const other = askAboutMail({
      workspaceId,
      rowHash: 'row-2',
      mails: [{ ...MAIL, accountId: OTHER_BOX }],
      question: 'By when?',
    });
    await vi.waitFor(() => expect(answers).toHaveLength(0));

    await useAppStore.getState().disconnectMailAccount({ accountId: MAIL.accountId });
    release(said('By Friday.'));

    expect(await other).toMatchObject({ status: 'done', answer: 'By Friday.' });
    expect(turns()).toEqual([]);
    expect(turns('row-2')).toHaveLength(1);
  });

  it('forgets every chat when the mail data is erased', async () => {
    await ask('What do they want?');

    await useAppStore.getState().eraseMailData();

    expect(useAppStore.getState().mailChats).toEqual({});
  });
});
