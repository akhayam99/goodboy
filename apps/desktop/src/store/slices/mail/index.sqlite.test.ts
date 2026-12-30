vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailList,
  type MailMessage,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { MAIL_NOW, mailMessageOf } from '../../../features/mail/view/testing/mailMessageOf';
import {
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import type { MailConnectDraft } from './state';

const PASSWORD = 'app-password-for-tests';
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
  ...WORK,
  id: brandId<MailAccountId>({ value: 'box-home' }),
  address: 'robin@cascadia.example',
  host: 'imap.cascadia.example',
  createdAt: 20,
};

const REFUSED_WORK = {
  accountId: WORK.id,
  kind: 'sign_in_refused',
  message: 'Sign in was refused',
} as const;

const SECRET_MAIL = (): MailMessage =>
  mailMessageOf({
    uid: 1,
    from: 'nora@northwind.example',
    name: 'Nora Vale',
    subject: 'Refund rounding on two invoices',
    text: 'Can you tell me if the fix lands by Friday?',
    hoursAgo: (MAIL_NOW - Date.now()) / 3_600_000,
  });

type Accounts = ReadonlyArray<MailAccount>;

type ListedParams = {
  readonly items?: ReadonlyArray<MailMessage>;
  readonly failed?: ReadonlyArray<MailAccountId>;
  readonly isPartial?: boolean;
  readonly waitMs?: number;
};

const listed = ({
  items = [],
  failed = [],
  isPartial = false,
  waitMs = 0,
}: ListedParams = {}): MailList => ({
  isBusy: waitMs > 0,
  waitMs,
  listedAt: null,
  items,
  isCut: false,
  isPartial,
  missed: 0,
  sentMissing: [],
  isWaking: false,
  failedAccounts: failed.map((accountId) => ({
    accountId,
    kind: 'network',
    message: 'imap.harborline.example did not answer',
  })),
});

type CommandsParams = Readonly<Record<string, unknown>>;

const commands: Array<string> = [];

type HandlerParams = { readonly handlers?: CommandsParams };

const stubMail = ({ handlers = {} }: HandlerParams = {}) => {
  const all: CommandsParams = {
    mail_connect: (args: { readonly request: { readonly address: string } }) =>
      args.request.address === HOME.address ? HOME : WORK,
    mail_forget: undefined,
    mail_forget_logos: undefined,
    mail_list: listed({ items: [SECRET_MAIL()] }),
    ...handlers,
  };
  stubStoryInvoke(
    Object.fromEntries(
      Object.entries(all).map(([name, handler]) => [
        name,
        (args: unknown) => {
          commands.push(name);
          return typeof handler === 'function' ? handler(args) : handler;
        },
      ]),
    ),
  );
};

const refusal = () => Promise.reject({ kind: 'sign_in_refused', message: 'Sign in was refused' });

type AddressParams = { readonly account?: MailAccount; readonly workspaceId?: WorkspaceId };

let useAppStore: StoryStore;
let harborline: WorkspaceId;
let northwind: WorkspaceId;

const connect = ({ account = WORK, workspaceId = harborline }: AddressParams = {}) =>
  useAppStore.getState().connectMailAccount({
    workspaceId,
    request: { address: account.address, host: account.host, port: 993, password: PASSWORD },
  });

const load = () => useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: true });

const inboxItems = () => useAppStore.getState().mailInboxes[harborline]?.list?.items ?? [];

const everyRow = async (): Promise<string> => {
  const tables = await rowsOf({
    sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'search_index%'",
  });
  const rows = await Promise.all(
    tables.map(({ name }) => rowsOf({ sql: `SELECT * FROM "${String(name)}"` })),
  );
  return JSON.stringify(rows);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  harborline = nextWorkspaceId();
  northwind = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: harborline }) });
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: northwind, name: 'Northwind', slug: 'northwind' }),
  });
  commands.length = 0;
  stubMail();
});

describe('connecting a mailbox', () => {
  it('signs in first, then saves the account for the workspace', async () => {
    const outcome = await connect();

    expect(outcome).toEqual({ isOk: true, account: WORK });
    expect(useAppStore.getState().mailAccounts).toEqual([WORK]);
    expect(useAppStore.getState().mailWorkspaceAccounts).toEqual([
      { workspaceId: harborline, accountId: WORK.id },
    ]);
    expect(await everyRow()).not.toContain(PASSWORD);
  });

  it('saves nothing when the server refuses the sign in', async () => {
    stubMail({ handlers: { mail_connect: refusal } });

    const outcome = await connect();

    expect(outcome).toEqual({
      isOk: false,
      kind: 'sign_in_refused',
      message: 'Sign in was refused',
    });
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
  });

  it('removes the password again when the save fails', async () => {
    injectDbFault({ match: /INTO mail_workspace_accounts/, message: 'disk full' });

    const outcome = await connect();

    expect(outcome).toMatchObject({ isOk: false, kind: 'not_saved' });
    expect(commands).toEqual(['mail_connect', 'mail_forget']);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
    expect(useAppStore.getState().notifications.map((entry) => entry.title)).toContain(
      "Couldn't save the mailbox",
    );
  });

  it('does not sign in twice to the same address', async () => {
    await connect();
    commands.length = 0;

    const outcome = await connect();

    expect(outcome).toMatchObject({ isOk: false, kind: 'already_connected' });
    expect(commands).toEqual([]);
  });
});

describe('connecting a mailbox this Mac already reads', () => {
  const MAC = { macId: 'mail-account-1', address: 'Robin@harborline.example', host: 'Mail' };

  beforeEach(async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC] } });
    await useAppStore.getState().connectMacMail({ workspaceId: northwind });
  });

  it('keeps one mailbox, in the workspaces that showed it, and says it moved', async () => {
    expect(await connect()).toEqual({ isOk: true, account: WORK });

    const state = useAppStore.getState();
    expect(state.mailAccounts).toEqual([WORK]);
    expect(state.mailWorkspaceAccounts).toHaveLength(2);
    expect(state.mailConnected[harborline]).toEqual({ accountId: WORK.id, wasOnMac: true });

    await useAppStore.getState().connectMacMail({ workspaceId: harborline });
    expect(useAppStore.getState().mailAccounts).toEqual([WORK]);
  });

  it('does not call the list whole before the first direct read', async () => {
    stubMail({ handlers: { mail_list: listed() } });
    await useAppStore.getState().loadMail({ workspaceId: northwind, canOpenMail: true });
    expect(useAppStore.getState().mailInboxes[northwind]?.list?.isPartial).toBe(false);

    await connect();

    expect(useAppStore.getState().mailInboxes[northwind]?.list?.isPartial).toBe(true);
  });

  it('reads directly at once while Mail still hangs, and drops its late answer', async () => {
    const late: Array<(list: MailList) => void> = [];
    stubMail({
      handlers: {
        mail_list: ({ request }: { readonly request: { readonly accounts: Accounts } }) =>
          request.accounts[0]?.source === 'mac'
            ? new Promise<MailList>((resolve) => late.push(resolve))
            : listed({ items: [SECRET_MAIL()] }),
      },
    });
    const read = () =>
      useAppStore.getState().loadMail({ workspaceId: northwind, canOpenMail: true });
    const hanging = read();
    await vi.waitFor(() => expect(late).toHaveLength(1));
    await connect();

    await read();
    const items = () => useAppStore.getState().mailInboxes[northwind]?.list?.items;
    expect(items()).toHaveLength(1);

    late[0]?.(listed());
    await hanging;
    expect(items()).toHaveLength(1);
  });

  it('keeps the account of the Mac and forgets the password when the save fails', async () => {
    const before = useAppStore.getState().mailAccounts;
    commands.length = 0;
    injectDbFault({ match: /INTO mail_accounts/, message: 'disk full' });

    expect(await connect()).toMatchObject({ isOk: false, kind: 'not_saved' });

    expect(commands).toEqual(['mail_connect', 'mail_forget']);
    expect(useAppStore.getState().mailAccounts).toEqual(before);
    expect(await rowsOf({ sql: 'SELECT source FROM mail_accounts' })).toEqual([{ source: 'mac' }]);
  });
});

describe('connecting again a mailbox whose password was refused', () => {
  const AGAIN: MailAccount = {
    ...WORK,
    id: brandId<MailAccountId>({ value: 'box-again' }),
    createdAt: 30,
  };
  const forgotten: Array<unknown> = [];

  beforeEach(async () => {
    forgotten.length = 0;
    await connect();
    await connect({ workspaceId: harborline, account: HOME });
    await useAppStore
      .getState()
      .showMailAccount({ workspaceId: northwind, accountId: WORK.id, isShown: true });
    stubMail({
      handlers: {
        mail_connect: AGAIN,
        mail_list: { ...listed(), failedAccounts: [REFUSED_WORK] },
        mail_forget: ({ accountId }: { readonly accountId: string }) => {
          forgotten.push(accountId);
        },
      },
    });
    await load();
  });

  it('keeps it in every workspace and forgets the old password', async () => {
    expect(await connect()).toEqual({ isOk: true, account: AGAIN });

    const state = useAppStore.getState();
    expect(state.mailAccounts).toEqual([HOME, AGAIN]);
    expect(
      state.mailWorkspaceAccounts
        .filter(({ accountId }) => accountId === AGAIN.id)
        .map(({ workspaceId }) => workspaceId)
        .sort(),
    ).toEqual([harborline, northwind].sort());
    expect(state.mailConnected[harborline]).toEqual({ accountId: AGAIN.id, wasOnMac: false });
    expect(forgotten).toEqual([WORK.id]);
  });

  it('keeps the old password until the new one works', async () => {
    stubMail({ handlers: { mail_connect: refusal } });
    commands.length = 0;

    expect(await connect()).toMatchObject({ isOk: false, kind: 'sign_in_refused' });

    expect(commands).toEqual(['mail_connect']);
    expect(useAppStore.getState().mailAccounts).toEqual([WORK, HOME]);
  });

  it('says so when the old password cannot be removed', async () => {
    stubMail({ handlers: { mail_connect: AGAIN, mail_forget: refusal } });

    expect(await connect()).toMatchObject({ isOk: true });

    expect(useAppStore.getState().notifications.map((entry) => entry.title)).toContain(
      "Couldn't remove the old password of the mailbox",
    );
  });
});

describe('disconnecting and choosing mailboxes', () => {
  beforeEach(async () => {
    await connect();
    await load();
    commands.length = 0;
  });

  it('removes the password before the rows and drops its mail', async () => {
    const result = await useAppStore.getState().disconnectMailAccount({ accountId: WORK.id });

    expect(result.isOk).toBe(true);
    expect(commands).toEqual(['mail_forget']);
    expect(useAppStore.getState().mailAccounts).toEqual([]);
    expect(inboxItems()).toEqual([]);
  });

  it('keeps the mailbox when its password cannot be removed', async () => {
    stubMail({ handlers: { mail_forget: refusal } });

    const result = await useAppStore.getState().disconnectMailAccount({ accountId: WORK.id });

    expect(result.isOk).toBe(false);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toHaveLength(1);
    expect(inboxItems()).toHaveLength(1);
  });

  it('shows a mailbox in the workspaces it was chosen for', async () => {
    await useAppStore
      .getState()
      .showMailAccount({ workspaceId: northwind, accountId: WORK.id, isShown: true });
    await useAppStore
      .getState()
      .showMailAccount({ workspaceId: harborline, accountId: WORK.id, isShown: false });

    expect(useAppStore.getState().mailWorkspaceAccounts).toEqual([
      { workspaceId: northwind, accountId: WORK.id },
    ]);
    expect(inboxItems()).toEqual([]);
  });

  it('erases passwords and every mail table', async () => {
    await useAppStore.getState().hideMail({ kind: 'pile', value: 'news' });

    const result = await useAppStore.getState().eraseMailData();

    expect(result.isOk).toBe(true);
    expect(commands).toEqual(['mail_forget', 'mail_forget_logos']);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_hides' })).toEqual([]);
    expect(useAppStore.getState().mailInboxes).toEqual({});
  });

  it('keeps the data when a password cannot be erased', async () => {
    stubMail({ handlers: { mail_forget: refusal } });

    const result = await useAppStore.getState().eraseMailData();

    expect(result.isOk).toBe(false);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toHaveLength(1);
  });
});

describe('loading mail', () => {
  beforeEach(async () => {
    await connect();
  });

  it('asks for the last 30 days of the mailboxes of the workspace', async () => {
    await connect({ account: HOME, workspaceId: northwind });
    const requests: Array<{
      readonly since: number;
      readonly accounts: ReadonlyArray<MailAccount>;
    }> = [];
    stubMail({
      handlers: {
        mail_list: (args: { readonly request: (typeof requests)[number] }) => {
          requests.push(args.request);
          return listed();
        },
      },
    });
    const before = Date.now();

    await load();

    expect(requests.map((request) => request.accounts)).toEqual([[WORK]]);
    expect(before - (requests[0]?.since ?? 0)).toBeLessThanOrEqual(30 * 24 * 60 * 60 * 1000);
    expect(before - (requests[0]?.since ?? 0)).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
  });

  it('keeps no address, subject or text of a mail in any table', async () => {
    await load();
    await useAppStore.getState().loadMailAccounts();

    expect(inboxItems()).toHaveLength(1);
    const stored = await everyRow();
    expect(stored).not.toContain('nora@northwind.example');
    expect(stored).not.toContain('Refund rounding');
    expect(stored).not.toContain('by Friday');
  });

  it('keeps the old list and names the error when a read fails', async () => {
    await load();
    stubMail({ handlers: { mail_list: refusal } });

    await load();

    expect(inboxItems()).toHaveLength(1);
    expect(useAppStore.getState().mailInboxes[harborline]?.error).toBe('Sign in was refused');
  });

  it('keeps the mail of a mailbox that failed beside its failure', async () => {
    await load();
    stubMail({ handlers: { mail_list: listed({ failed: [WORK.id] }) } });

    await load();

    expect(inboxItems()).toHaveLength(1);
    expect(useAppStore.getState().mailInboxes[harborline]?.list?.failedAccounts).toHaveLength(1);
  });

  it('shares a running read and runs once more after it', async () => {
    let answerFirst: (value: MailList) => void = () => undefined;
    let reads = 0;
    stubMail({
      handlers: {
        mail_list: () => {
          reads += 1;
          if (reads > 1) {
            return listed();
          }
          return new Promise<MailList>((resolve) => {
            answerFirst = resolve;
          });
        },
      },
    });

    const first = load();
    await vi.waitFor(() => expect(reads).toBe(1));
    const second = load();
    const third = load();
    answerFirst(listed({ items: [SECRET_MAIL()] }));
    await Promise.all([first, second, third]);

    expect(reads).toBe(2);
    expect(inboxItems()).toEqual([]);
  });

  it('makes Mail fetch once for a press that comes during another read', async () => {
    const presses: Array<boolean> = [];
    stubMail({
      handlers: {
        mail_list: (args: { readonly request: { readonly isPressed: boolean } }) => {
          presses.push(args.request.isPressed);
          return listed({ items: [SECRET_MAIL()], isPartial: presses.length < 4 });
        },
      },
    });
    const reading = load();
    await vi.waitFor(() => expect(presses).toHaveLength(1));
    const { loadMail } = useAppStore.getState();
    const press = loadMail({
      workspaceId: harborline,
      canOpenMail: true,
      isFresh: true,
      isPressed: true,
    });
    void loadMail({ workspaceId: harborline, canOpenMail: false, isFresh: true });
    await Promise.all([reading, press]);

    expect(presses).toEqual([false, true, false, false]);
  });

  it.each([
    { source: 'mac', isSlow: true },
    { source: 'imap', isSlow: false },
  ] as const)(
    'calls a read of a $source mailbox slow after half a minute: $isSlow',
    async ({ source, isSlow }) => {
      let answer: (value: MailList) => void = () => undefined;
      let reads = 0;
      if (source === 'mac') {
        stubMail({ handlers: { mail_mac_accounts: [MAC_HOME] } });
        await connectMac();
      }
      stubMail({
        handlers: {
          mail_list: () => {
            reads += 1;
            return new Promise<MailList>((resolve) => {
              answer = resolve;
            });
          },
        },
      });
      const slowNow = () => useAppStore.getState().mailSlow[harborline] === true;
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const reading = load();
      for (let turn = 0; turn < 50 && reads === 0; turn += 1) {
        await vi.advanceTimersByTimeAsync(0);
      }
      await vi.advanceTimersByTimeAsync(29_000);
      expect(slowNow()).toBe(false);
      await vi.advanceTimersByTimeAsync(2_000);
      vi.useRealTimers();
      expect(slowNow()).toBe(isSlow);

      answer(listed({ items: [SECRET_MAIL()] }));
      await reading;
      expect(slowNow()).toBe(false);
      expect(inboxItems()).toHaveLength(1);
    },
  );

  it('gives up on a read that never answers, and the next one works', async () => {
    let answerFirst: (value: MailList) => void = () => undefined;
    let reads = 0;
    stubMail({
      handlers: {
        mail_list: () => {
          reads += 1;
          return reads > 1
            ? listed()
            : new Promise<MailList>((resolve) => {
                answerFirst = resolve;
              });
        },
      },
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    void load();
    for (let turn = 0; turn < 50 && reads === 0; turn += 1) {
      await vi.advanceTimersByTimeAsync(0);
    }
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    vi.useRealTimers();

    expect(useAppStore.getState().mailInboxes[harborline]?.error).toBe(
      'Your mail took too long to answer.',
    );
    await load();
    expect(reads).toBe(2);
    answerFirst(listed({ items: [SECRET_MAIL()] }));
    await Promise.resolve();
    expect(inboxItems()).toEqual([]);
  });

  it('reads again while the answer is partial and shows each part', async () => {
    let reads = 0;
    stubMail({
      handlers: {
        mail_list: () => {
          reads += 1;
          return listed({ items: [SECRET_MAIL()], isPartial: reads < 3 });
        },
      },
    });

    await load();

    expect(reads).toBe(3);
    expect(inboxItems()).toHaveLength(1);
    expect(useAppStore.getState().mailInboxes[harborline]?.list?.isPartial).toBe(false);
  });

  it('asks nothing more by itself while Mail wants a rest', async () => {
    let reads = 0;
    stubMail({
      handlers: {
        mail_list: () => {
          reads += 1;
          return listed({ items: [SECRET_MAIL()], isPartial: true, waitMs: 30_000 });
        },
      },
    });

    await load();

    expect(reads).toBe(1);
    expect(inboxItems()).toHaveLength(1);
    expect(useAppStore.getState().mailInboxes[harborline]?.list).toMatchObject({
      isBusy: true,
      waitMs: 30_000,
    });
  });

  it('stops reading a box that stays partial', async () => {
    let reads = 0;
    stubMail({
      handlers: {
        mail_list: () => {
          reads += 1;
          return listed({ isPartial: true });
        },
      },
    });

    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const reading = load();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    vi.useRealTimers();
    await reading;

    expect(reads).toBe(200);
    expect(useAppStore.getState().mailInboxes[harborline]?.isStopped).toBe(true);

    stubMail({ handlers: { mail_list: listed({ items: [SECRET_MAIL()] }) } });
    await load();
    expect(useAppStore.getState().mailInboxes[harborline]?.isStopped).toBe(false);
  });

  type FillingParams = { readonly rounds: number };

  const fillIn = ({ rounds }: FillingParams) => {
    const opens: Array<boolean> = [];
    stubMail({
      handlers: {
        mail_list: (args: { readonly request: { readonly canOpenMail: boolean } }) => {
          opens.push(args.request.canOpenMail);
          return listed({ items: [SECRET_MAIL()], isPartial: opens.length < rounds });
        },
      },
    });
    return opens;
  };

  it('takes a short breath between two rounds', async () => {
    const opens = fillIn({ rounds: 3 });
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const reading = load();

    await vi.advanceTimersByTimeAsync(299);
    expect(opens).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(opens).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    await reading;

    expect(opens).toEqual([true, false, false]);
  });

  it('stops the rounds when nobody looks any more, and goes on when they come back', async () => {
    const opens = fillIn({ rounds: 4 });
    const reading = load();
    await vi.waitFor(() => expect(opens).toHaveLength(1));

    useAppStore.getState().leaveMail({ workspaceId: harborline });
    await reading;
    expect(opens).toHaveLength(1);
    expect(useAppStore.getState().mailInboxes[harborline]?.list?.isPartial).toBe(true);

    await load();
    expect(opens).toHaveLength(4);
    expect(useAppStore.getState().mailInboxes[harborline]?.list?.isPartial).toBe(false);
  });

  it('drops a queued read, and never opens Mail for it, when the workspace is left', async () => {
    const opens = fillIn({ rounds: 3 });
    const reading = useAppStore
      .getState()
      .loadMail({ workspaceId: harborline, canOpenMail: false });
    await vi.waitFor(() => expect(opens).toHaveLength(1));
    const queued = load();
    useAppStore.getState().leaveMail({ workspaceId: harborline });
    await Promise.all([reading, queued]);

    expect(opens).toEqual([false]);
  });

  it('goes on without a second filling when the page opens during a round', async () => {
    const opens = fillIn({ rounds: 3 });
    const reading = useAppStore
      .getState()
      .loadMail({ workspaceId: harborline, canOpenMail: false });
    await vi.waitFor(() => expect(opens).toHaveLength(1));
    await Promise.all([reading, load()]);

    expect(opens).toEqual([false, true, false]);
  });

  it('drops the mail of a mailbox disconnected while it was read', async () => {
    let answer: (value: MailList) => void = () => undefined;
    let isAsked = false;
    stubMail({
      handlers: {
        mail_list: () => {
          isAsked = true;
          return new Promise<MailList>((resolve) => {
            answer = resolve;
          });
        },
      },
    });

    const pending = load();
    await vi.waitFor(() => expect(isAsked).toBe(true));
    await useAppStore.getState().disconnectMailAccount({ accountId: WORK.id });
    answer(listed({ items: [SECRET_MAIL()] }));
    await pending;

    expect(inboxItems()).toEqual([]);
  });
});

const MAC_WORK = {
  macId: 'mail-account-1',
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
};
const MAC_HOME = { macId: 'mail-account-2', address: 'robin@cascadia.example', host: '' };

const connectMac = () => useAppStore.getState().connectMacMail({ workspaceId: harborline });

const shownIds = () =>
  useAppStore
    .getState()
    .mailWorkspaceAccounts.filter((row) => row.workspaceId === harborline)
    .map((row) => row.accountId)
    .sort((left, right) => createdAtOf({ id: left }) - createdAtOf({ id: right }));

type IdParams = { readonly id: MailAccountId };

const createdAtOf = ({ id }: IdParams): number =>
  useAppStore.getState().mailAccounts?.find((account) => account.id === id)?.createdAt ?? 0;

type SwitchParams = { readonly accountId: MailAccountId | undefined };

const switchOff = async ({ accountId }: SwitchParams) => {
  if (accountId === undefined) {
    throw new Error('no account to switch off');
  }
  return useAppStore
    .getState()
    .showMailAccount({ workspaceId: harborline, accountId, isShown: false });
};

describe('connecting the mail of this Mac', () => {
  it('saves every account that is on in Mail and shows it in the workspace', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME] } });

    const outcome = await connectMac();

    expect(outcome).toEqual({ kind: 'connected', count: 2 });
    const accounts = useAppStore.getState().mailAccounts ?? [];
    expect(accounts).toMatchObject([
      { address: MAC_WORK.address, source: 'mac', macId: MAC_WORK.macId, port: 0 },
      { address: MAC_HOME.address, source: 'mac', macId: MAC_HOME.macId, host: '' },
    ]);
    expect(accounts.every((account) => /^[0-9a-f]{32}$/.test(account.id))).toBe(true);
    expect(useAppStore.getState().mailWorkspaceAccounts.map((row) => row.workspaceId)).toEqual([
      harborline,
      harborline,
    ]);
  });

  it('opens Mail once for a press, and never for a quiet read', async () => {
    const opens: Array<boolean> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC_WORK],
        mail_list: (args: { readonly request: { readonly canOpenMail: boolean } }) => {
          opens.push(args.request.canOpenMail);
          return {
            items: [],
            failedAccounts: [],
            isCut: false,
            isPartial: opens.length === 1,
            missed: 0,
            sentMissing: [],
            isBusy: false,
            waitMs: 0,
            listedAt: null,
            isWaking: false,
          };
        },
      },
    });
    await connectMac();

    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: true });
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });

    expect(opens).toEqual([true, false, false]);
  });

  it('leaves an account that is already connected as it is', async () => {
    await connect();
    stubMail({
      handlers: {
        mail_mac_accounts: [{ ...MAC_WORK, address: 'Robin@Harborline.example' }, MAC_HOME],
      },
    });

    const outcome = await connectMac();

    expect(outcome).toEqual({ kind: 'connected', count: 1 });
    expect(useAppStore.getState().mailAccounts).toMatchObject([
      { id: WORK.id, source: 'imap' },
      { address: MAC_HOME.address, source: 'mac' },
    ]);
  });

  it('shows an account of another workspace here too, with the id Mail gives it now', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    await useAppStore.getState().connectMacMail({ workspaceId: northwind });
    stubMail({ handlers: { mail_mac_accounts: [{ ...MAC_WORK, macId: 'mail-account-9' }] } });

    expect(await connectMac()).toEqual({ kind: 'connected', count: 1 });

    expect(useAppStore.getState().mailAccounts).toMatchObject([
      { address: MAC_WORK.address, macId: 'mail-account-9' },
    ]);
    expect(
      new Set(useAppStore.getState().mailWorkspaceAccounts.map((row) => row.workspaceId)),
    ).toEqual(new Set([harborline, northwind]));
  });

  it('keeps an account switched off here off when the button is pressed again', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME] } });
    await connectMac();
    const [work, home] = shownIds();
    expect(useAppStore.getState().mailWelcomes[harborline]).toEqual([work, home]);
    await switchOff({ accountId: home });

    expect(await connectMac()).toEqual({ kind: 'connected', count: 0 });

    expect(shownIds()).toEqual([work]);
    useAppStore.getState().dismissMailWelcome({ workspaceId: harborline });
    expect(useAppStore.getState().mailWelcomes).toEqual({});
  });

  it('keeps every account off when all of them were switched off', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME] } });
    await connectMac();
    for (const accountId of shownIds()) {
      await switchOff({ accountId });
    }

    expect(await connectMac()).toEqual({ kind: 'connected', count: 0 });

    expect(shownIds()).toEqual([]);
  });

  it('switches off two accounts pressed one right after the other', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME] } });
    await connectMac();

    await Promise.all(shownIds().map((accountId) => switchOff({ accountId })));

    expect(shownIds()).toEqual([]);
  });

  it('keeps one row for an account whose address changed in Mail', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    await connectMac();
    const [work] = shownIds();
    const renamed = { ...MAC_WORK, address: 'robin.hale@harborline.example' };
    const taker = { ...MAC_HOME, address: MAC_WORK.address };
    stubMail({ handlers: { mail_mac_accounts: [renamed, taker] } });

    expect(await connectMac()).toEqual({ kind: 'connected', count: 1 });

    const accounts = useAppStore.getState().mailAccounts ?? [];
    expect(accounts).toHaveLength(2);
    expect(accounts.find(({ macId }) => macId === MAC_WORK.macId)).toMatchObject({
      id: work,
      address: renamed.address,
    });
    expect(accounts.find(({ macId }) => macId === MAC_HOME.macId)?.address).toBe(MAC_WORK.address);
  });

  it('keeps the old address when another mailbox already has the new one', async () => {
    await connect({ account: HOME });
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    await connectMac();
    stubMail({ handlers: { mail_mac_accounts: [{ ...MAC_WORK, address: HOME.address }] } });

    expect(await connectMac()).toEqual({ kind: 'connected', count: 0 });

    expect((useAppStore.getState().mailAccounts ?? []).map(({ address }) => address)).toEqual([
      HOME.address,
      MAC_WORK.address,
    ]);
  });

  it('welcomes only the accounts this press connected', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    await connectMac();
    const [work] = shownIds();
    await switchOff({ accountId: work });
    const third = { macId: 'mail-account-3', address: 'robin@northwind.example', host: '' };
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME, third] } });

    expect(await connectMac()).toEqual({ kind: 'connected', count: 2 });

    const welcomed = useAppStore.getState().mailWelcomes[harborline];
    expect(welcomed).toHaveLength(2);
    expect(welcomed).not.toContain(work);
  });

  it('saves nothing when Mail has no account that is on', async () => {
    stubMail({ handlers: { mail_mac_accounts: [] } });

    expect(await connectMac()).toEqual({ kind: 'none' });
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
  });

  it('names the refusal of macOS', async () => {
    stubMail({
      handlers: {
        mail_mac_accounts: () => Promise.reject({ kind: 'mac_denied', message: 'Not allowed' }),
      },
    });

    expect(await connectMac()).toEqual({
      kind: 'failed',
      reason: 'mac_denied',
      message: 'Not allowed',
    });
  });

  it('keeps no account when the save fails', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK, MAC_HOME] } });
    injectDbFault({ match: /INTO mail_workspace_accounts/, message: 'disk full' });

    const outcome = await connectMac();

    expect(outcome).toMatchObject({ kind: 'failed', reason: 'not_saved' });
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
    expect(useAppStore.getState().mailAccounts ?? []).toEqual([]);
    expect(useAppStore.getState().notifications.map((entry) => entry.title)).toContain(
      "Couldn't save the mail of this Mac",
    );
  });

  it('asks Mail once when two connects run together', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });

    const outcomes = await Promise.all([connectMac(), connectMac()]);

    expect(commands.filter((name) => name === 'mail_mac_accounts')).toHaveLength(1);
    expect(outcomes).toEqual([
      { kind: 'connected', count: 1 },
      { kind: 'connected', count: 0 },
    ]);
  });

  it('saves nothing for an answer nobody waits for any more', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });

    const outcome = await useAppStore
      .getState()
      .connectMacMail({ workspaceId: harborline, isStillWanted: () => false });

    expect(outcome).toEqual({ kind: 'dropped' });
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
  });
});

describe('a guide opened while another mailbox connects', () => {
  const GUIDE: MailConnectDraft = {
    picked: 'gmail',
    mailbox: 'gmail',
    address: WORK.address,
    host: '',
    port: '993',
    step: 'password',
    failure: null,
  };
  const NEXT: MailConnectDraft = {
    ...GUIDE,
    picked: 'icloud',
    mailbox: 'icloud',
    address: HOME.address,
    step: 'make',
  };

  type KeepParams = { readonly draft: MailConnectDraft };

  const keep = ({ draft }: KeepParams) =>
    useAppStore.getState().keepMailConnect({ workspaceId: harborline, draft });
  const held = () => useAppStore.getState().mailConnects[harborline];

  it('stays when the older sign in ends, and goes when its own does', async () => {
    keep({ draft: GUIDE });
    stubMail({
      handlers: {
        mail_connect: () => {
          keep({ draft: NEXT });
          return WORK;
        },
      },
    });
    expect(await connect()).toMatchObject({ isOk: true });
    expect(held()).toEqual(NEXT);

    stubMail({
      handlers: {
        mail_connect: () => {
          keep({ draft: { ...NEXT, step: 'address' } });
          return HOME;
        },
      },
    });
    expect(await connect({ account: HOME })).toMatchObject({ isOk: true });
    expect(held()).toBeUndefined();
  });

  it('stays when the mail of this Mac was already being saved', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    let isHere = true;
    const stop = useAppStore.subscribe((state, before) => {
      if (isHere && state.mailAccounts !== before.mailAccounts) {
        isHere = false;
        keep({ draft: NEXT });
      }
    });

    const outcome = await useAppStore
      .getState()
      .connectMacMail({ workspaceId: harborline, isStillWanted: () => isHere });
    stop();

    expect(outcome).toEqual({ kind: 'connected', count: 1 });
    expect(isHere).toBe(false);
    expect(held()).toEqual(NEXT);
  });

  it('goes when the mail of this Mac took its place', async () => {
    stubMail({ handlers: { mail_mac_accounts: [MAC_WORK] } });
    keep({ draft: GUIDE });

    await connectMac();

    expect(held()).toBeUndefined();
  });
});

describe('marks and hides', () => {
  const HASH = 'a1b2';

  it('never brings back a mark another window undid or made again', async () => {
    await useAppStore.getState().markMailRow({ rowHash: HASH, lastMailAt: 5, kind: 'done' });
    const [mark] = useAppStore.getState().mailMarks;
    if (mark === undefined) {
      throw new Error('no mark');
    }
    const stale = useAppStore.getState().mailMarks;
    const moved = { ...mark, lastMailAt: 9 };
    await storySqlite().execute('UPDATE mail_marks SET last_mail_at = 7, created_at = ?', [
      mark.createdAt + 1,
    ]);
    await useAppStore.getState().keepMailMarks({ marks: [moved] });
    expect(useAppStore.getState().mailMarks).toMatchObject([{ lastMailAt: 7 }]);

    useAppStore.setState({ mailMarks: stale });
    await storySqlite().execute('DELETE FROM mail_marks');
    await useAppStore.getState().keepMailMarks({ marks: [moved] });

    expect(await rowsOf({ sql: 'SELECT kind FROM mail_marks' })).toEqual([]);
    expect(useAppStore.getState().mailMarks).toEqual([]);
  });

  it('marks a row and undoes it', async () => {
    await useAppStore
      .getState()
      .markMailRow({ rowHash: HASH, lastMailAt: 5, kind: 'later', until: 99 });

    expect(useAppStore.getState().mailMarks).toMatchObject([
      { rowHash: HASH, kind: 'later', lastMailAt: 5, until: 99 },
    ]);

    await useAppStore.getState().undoMailMark({ rowHash: HASH, kind: 'later' });

    expect(useAppStore.getState().mailMarks).toEqual([]);
  });

  it('keeps the state and shows the error when a mark cannot be saved', async () => {
    injectDbFault({ match: /INTO mail_marks/, message: 'disk full' });

    const result = await useAppStore
      .getState()
      .markMailRow({ rowHash: HASH, lastMailAt: 5, kind: 'done' });

    expect(result.isOk).toBe(false);
    expect(useAppStore.getState().mailMarks).toEqual([]);
  });

  it('forgets marks older than 60 days when it loads them', async () => {
    await useAppStore.getState().markMailRow({ rowHash: HASH, lastMailAt: 5, kind: 'done' });
    await storySqlite().execute('UPDATE mail_marks SET created_at = ?', [
      Date.now() - 61 * 24 * 60 * 60 * 1000,
    ]);

    await useAppStore.getState().loadMailAccounts();

    expect(useAppStore.getState().mailMarks).toEqual([]);
  });

  it('hides a sender by its lowercase address and shows it again', async () => {
    await useAppStore.getState().hideMail({ kind: 'sender', value: ' News@Northwind.example ' });

    expect(useAppStore.getState().mailHides.map((hide) => hide.value)).toEqual([
      'news@northwind.example',
    ]);

    await useAppStore.getState().unhideMail({ kind: 'sender', value: 'News@Northwind.example' });

    expect(useAppStore.getState().mailHides).toEqual([]);
  });
});
