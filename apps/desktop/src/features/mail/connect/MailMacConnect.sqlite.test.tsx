// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type MailAccountId, type WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { MailAccounts } from './MailAccounts';
import { MailFirstRun } from './MailFirstRun';

const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
const LINUX_AGENT = 'Mozilla/5.0 (X11; Linux x86_64)';
const WORK = {
  macId: 'mail-account-1',
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
};
const USE = { name: 'Use the mail of this Mac' };
const GMAIL = { name: 'Gmail' };
const ONE = { name: 'Connect one mailbox' };
const NO_ACCOUNT = 'Mail has no account on this Mac yet.';
const REFUSED = "macOS didn't allow the use of Mail.";
const EXPOSED = 'Agents can control Mail too.';

type Handlers = Readonly<Record<string, unknown>>;

type Call = {
  readonly name: string;
  readonly args: unknown;
};

const calls: Array<Call> = [];

type StubParams = { readonly handlers?: Handlers };

const stubMac = ({ handlers = {} }: StubParams = {}) => {
  const all: Handlers = {
    mail_mac_state: 'unasked',
    mail_mac_accounts: [WORK],
    mail_mac_settings: undefined,
    mail_forget: undefined,
    ...handlers,
  };
  stubStoryInvoke(
    Object.fromEntries(
      Object.entries(all).map(([name, handler]) => [
        name,
        (args: unknown) => {
          calls.push({ name, args });
          return typeof handler === 'function' ? handler(args) : handler;
        },
      ]),
    ),
  );
};

type NameParams = { readonly name: string };

const callsOf = ({ name }: NameParams) => calls.filter((call) => call.name === name);

const deferred = () => {
  let answer: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (value: unknown) => answer(value) };
};

type PassParams = { readonly ms: number };

const pass = async ({ ms }: PassParams) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

type SystemParams = { readonly agent: string };

const onSystem = ({ agent }: SystemParams) =>
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(agent);

const savedAccounts = () => rowsOf({ sql: 'SELECT address FROM mail_accounts' });

let useAppStore: StoryStore;
let harborline: WorkspaceId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  harborline = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: harborline }) });
  calls.length = 0;
  onSystem({ agent: MAC_AGENT });
  stubMac();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const firstRun = () => render(<MailFirstRun workspaceId={harborline} />);

const press = async () => {
  fireEvent.click(await screen.findByRole('button', USE));
};

describe('the first run of Mail on a Mac', () => {
  it('offers its button first, then one mailbox at a time', async () => {
    firstRun();

    await screen.findByRole('button', USE);
    screen.getByText(/macOS names a small app, Goodboy Mail/);
    screen.getByText('Works with the Mail app closed.');

    fireEvent.click(screen.getByRole('button', GMAIL));
    screen.getByRole('region', { name: 'Connect Gmail' });
    expect(screen.queryByRole('button', USE)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Change mailbox' }));
    screen.getByRole('button', USE);
    expect(callsOf({ name: 'mail_mac_accounts' })).toEqual([]);
  });

  it('waits for the answer of macOS, then connects', async () => {
    const answer = deferred();
    stubMac({ handlers: { mail_mac_accounts: () => answer.promise } });
    firstRun();

    await press();

    screen.getByText('Answer the question of macOS.');
    screen.getByRole('button', { name: /Connecting/ });

    await act(async () => answer.answer([WORK]));

    await vi.waitFor(() =>
      expect(useAppStore.getState().mailAccounts).toMatchObject([{ address: WORK.address }]),
    );
  });

  it('asks again every 3 seconds, one call at a time, until an account appears', async () => {
    const late = deferred();
    const answers: Array<unknown> = [[], late.promise];
    stubMac({ handlers: { mail_mac_accounts: () => answers.shift() } });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    firstRun();

    await press();
    await screen.findByText(NO_ACCOUNT);
    expect(callsOf({ name: 'mail_mac_accounts' })).toHaveLength(1);

    await pass({ ms: 3_000 });
    expect(callsOf({ name: 'mail_mac_accounts' })).toHaveLength(2);
    await pass({ ms: 12_000 });
    expect(callsOf({ name: 'mail_mac_accounts' })).toHaveLength(2);

    await act(async () => late.answer([WORK]));

    await vi.waitFor(async () => expect(await savedAccounts()).toHaveLength(1));
    await pass({ ms: 9_000 });
    expect(callsOf({ name: 'mail_mac_accounts' })).toHaveLength(2);
  });

  it('opens Internet Accounts when Mail has no account', async () => {
    stubMac({ handlers: { mail_mac_accounts: [] } });
    firstRun();

    await press();
    fireEvent.click(await screen.findByRole('button', { name: 'Open Internet Accounts' }));

    await vi.waitFor(() =>
      expect(callsOf({ name: 'mail_mac_settings' }).map((call) => call.args)).toEqual([
        { pane: 'accounts' },
      ]),
    );
  });

  it('stops asking when the page is left, and a late answer does nothing', async () => {
    const late = deferred();
    const answers: Array<unknown> = [[], late.promise];
    stubMac({ handlers: { mail_mac_accounts: () => answers.shift() } });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const view = firstRun();

    await press();
    await screen.findByText(NO_ACCOUNT);
    await pass({ ms: 3_000 });
    view.unmount();
    await act(async () => late.answer([WORK]));
    await pass({ ms: 12_000 });

    expect(callsOf({ name: 'mail_mac_accounts' })).toHaveLength(2);
    expect(await savedAccounts()).toEqual([]);
  });

  it('connects nothing when the page is left while macOS asks', async () => {
    let answer: (accounts: ReadonlyArray<unknown>) => void = () => undefined;
    stubMac({
      handlers: { mail_mac_accounts: () => new Promise((resolve) => (answer = resolve)) },
    });
    const page = render(<MailFirstRun workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', USE));

    page.unmount();
    await act(async () => {
      answer([WORK]);
      await Promise.resolve();
    });

    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);
  });

  it('says it could not check the Mac, and checks again on request', async () => {
    let reads = 0;
    stubMac({
      handlers: {
        mail_mac_state: () => {
          reads += 1;
          return reads === 1 ? Promise.reject(new Error('no answer')) : 'unasked';
        },
      },
    });
    render(<MailFirstRun workspaceId={harborline} />);

    await screen.findByText("Couldn't check the Mail app of this Mac.");
    expect(screen.queryByRole('button', USE)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('button', USE);
  });

  it('shows a refusal macOS already has, and opens the Automation settings', async () => {
    stubMac({ handlers: { mail_mac_state: 'denied' } });
    firstRun();

    await screen.findByText(REFUSED);
    expect(screen.queryByRole('button', USE)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open System Settings' }));

    await vi.waitFor(() =>
      expect(callsOf({ name: 'mail_mac_settings' }).map((call) => call.args)).toEqual([
        { pane: 'automation' },
      ]),
    );
  });

  it('connects nothing while agents could use Mail, and goes on once that is off', async () => {
    let isExposed = true;
    stubMac({
      handlers: {
        mail_mac_state: 'exposed',
        mail_mac_accounts: () =>
          isExposed ? Promise.reject({ kind: 'mac_exposed', message: 'exposed' }) : [WORK],
      },
    });
    render(<MailFirstRun workspaceId={harborline} />);

    await screen.findByText(EXPOSED);
    expect(screen.queryByRole('button', USE)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(EXPOSED);
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);

    isExposed = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await vi.waitFor(async () =>
      expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toHaveLength(1),
    );
  });

  it('shows a refusal, and tries again on request', async () => {
    const answers: Array<() => unknown> = [
      () => Promise.reject({ kind: 'mac_denied', message: 'Not allowed' }),
      () => [WORK],
    ];
    stubMac({ handlers: { mail_mac_accounts: () => answers.shift()?.() } });
    firstRun();

    await press();
    await screen.findByText(REFUSED);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await vi.waitFor(async () => expect(await savedAccounts()).toHaveLength(1));
  });

  it('says why Mail did not answer and offers to try again', async () => {
    stubMac({
      handlers: {
        mail_mac_accounts: () =>
          Promise.reject({
            kind: 'mac_mail',
            message: "Mail didn't answer. Open Mail on this Mac and try again.",
          }),
      },
    });
    firstRun();

    await press();

    await screen.findByText("Mail didn't answer. Open Mail on this Mac and try again.");
    screen.getByRole('button', { name: 'Retry' });
  });
});

describe('the first run of Mail on Linux', () => {
  it('shows only the mailboxes and never asks about the Mac', async () => {
    onSystem({ agent: LINUX_AGENT });
    firstRun();

    screen.getByRole('region', ONE);
    expect(screen.queryByRole('button', USE)).toBeNull();
    expect(screen.queryByText('Works with the Mail app closed.')).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe('the mail accounts on a Mac', () => {
  const connected = async () => {
    await useAppStore.getState().connectMacMail({ workspaceId: harborline });
    render(<MailAccounts workspaceId={harborline} />);
  };

  it('offers the Mac beside adding a mailbox and says when nothing is new', async () => {
    await connected();

    await screen.findByRole('button', { name: 'Add a mailbox' });
    await press();

    await screen.findByText('Every account in Mail is already connected.');
  });

  it('opens the guide on a listed account, with its address filled in', async () => {
    await connected();

    fireEvent.click(
      await screen.findByRole('button', { name: `Read without Mail, ${WORK.address}` }),
    );

    const guide = within(screen.getByRole('region', { name: 'Connect Mailbox' }));
    guide.getByText(WORK.address);
    expect(guide.getByLabelText<HTMLInputElement>('Server').value).toBe(WORK.host);
    expect(screen.queryByRole('button', { name: /^Read without Mail/ })).toBeNull();

    fireEvent.click(guide.getByRole('button', { name: 'Change mailbox' }));
    expect(document.activeElement).toBe(screen.getByRole('button', GMAIL));
  });

  it('connects a refused mailbox again from its row', async () => {
    const box = {
      id: brandId<MailAccountId>({ value: 'box-work' }),
      address: 'robin@gmail.com',
      host: 'imap.gmail.com',
      port: 993,
      source: 'imap' as const,
      macId: null,
      createdAt: 10,
    };
    const name = { name: `Connect again, ${box.address}` };
    stubMac({
      handlers: {
        mail_connect: box,
        mail_list: {
          items: [],
          failedAccounts: [{ accountId: box.id, kind: 'sign_in_refused', message: 'refused' }],
          sentMissing: [],
          isCut: false,
          isPartial: false,
          missed: 0,
          isWaking: false,
          isBusy: false,
          waitMs: 0,
          listedAt: null,
        },
      },
    });
    const { host, port, address } = box;
    await useAppStore.getState().connectMailAccount({
      workspaceId: harborline,
      request: { address, host, port, password: 'app-password-for-tests' },
    });
    render(<MailAccounts workspaceId={harborline} />);
    await screen.findByText(address);
    expect(screen.queryByRole('button', name)).toBeNull();

    await act(() =>
      useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false }),
    );
    fireEvent.click(screen.getByRole('button', name));
    fireEvent.click(screen.getByRole('button', { name: 'Change address' }));

    expect(screen.queryByText('This mailbox is already connected')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' }).disabled).toBe(
      false,
    );
  });

  it('names a mac account and says it stays in Mail when disconnected', async () => {
    await connected();

    await screen.findByText('Mail on this Mac');
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));

    screen.getByText('Your account stays in Mail.');
  });
});
