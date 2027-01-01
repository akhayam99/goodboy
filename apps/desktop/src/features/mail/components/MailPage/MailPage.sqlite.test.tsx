// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace, replaceMailAccount } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailFailureKind,
  type MailList,
  type MailMessage,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { UndoToastBridge } from '../../../../app/components/UndoToastBridge';
import { reloadWhereYouAre } from '../../../../shared/keyboard/reload/reloadWhereYouAre';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { MailBridge } from '../MailBridge';
import { MailPage } from './index';

const PASSWORD = 'app-password-for-tests';
const WAIT = { timeout: 10_000 };
const BOX: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-work' }),
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 10,
};

type AgoParams = { readonly hours: number };

const ago = ({ hours }: AgoParams) => (MAIL_NOW - Date.now()) / 3_600_000 + hours;

const ASK = () =>
  mailMessageOf({
    uid: 1,
    from: 'nora@northwind.example',
    name: 'Nora Vale',
    subject: 'Refund rounding on two invoices',
    text: 'Can you tell me if the fix lands by Friday?',
    hoursAgo: ago({ hours: 1 }),
  });

const CODE = () =>
  mailMessageOf({
    uid: 2,
    from: 'no-reply@acme.example',
    name: 'Acme sign in',
    subject: 'Your sign-in code is 482913',
    text: 'Your sign-in code is 482913.',
    hoursAgo: ago({ hours: 2 }),
  });

const SENT = () =>
  mailMessageOf({
    uid: 9,
    box: 'sent',
    from: BOX.address,
    to: ['dana@cascadia.example'],
    subject: 'Notes',
    hoursAgo: ago({ hours: 200 }),
  });

const FAKE = () =>
  mailMessageOf({
    uid: 3,
    from: 'alert@cascad1a.example',
    name: 'Cascadia Security',
    subject: 'Your account is limited',
    text: 'Dear customer, confirm your details today.',
    isVerified: false,
    hoursAgo: ago({ hours: 3 }),
  });

type PaymentParams = {
  readonly domain: string;
  readonly isVerified: boolean;
  readonly uid: number;
};

const payment = ({ domain, isVerified, uid }: PaymentParams) =>
  mailMessageOf({
    uid,
    from: `receipts@${domain}`,
    name: domain,
    subject: 'You paid 24.90 € to Acme Cloud',
    text: 'You paid 24.90 € to Acme Cloud.',
    isVerified,
    hoursAgo: ago({ hours: uid }),
  });

type ListParams = { readonly items: ReadonlyArray<MailMessage> };

const listed = ({ items }: ListParams): MailList => ({
  items,
  failedAccounts: [],
  isCut: false,
  isPartial: false,
  missed: 0,
  sentMissing: [],
  isWaking: false,
  isBusy: false,
  waitMs: 0,
  listedAt: null,
});

type Handlers = Readonly<Record<string, unknown>>;

const calls: Array<string> = [];

type StubParams = {
  readonly items?: ReadonlyArray<MailMessage>;
  readonly handlers?: Handlers;
};

const stubMail = ({ items = [ASK()], handlers = {} }: StubParams = {}) => {
  const all: Handlers = {
    mail_connect: BOX,
    mail_forget: undefined,
    mail_watch: undefined,
    mail_list: listed({ items }),
    mail_domain_age: { domain: 'x', registeredAt: null },
    mail_sender_logo: { domain: 'x', logo: null },
    ...handlers,
  };
  stubStoryInvoke(
    Object.fromEntries(
      Object.entries(all).map(([name, handler]) => [
        name,
        (args: unknown) => {
          calls.push(name);
          return typeof handler === 'function' ? handler(args) : handler;
        },
      ]),
    ),
  );
};

let useAppStore: StoryStore;
let harborline: WorkspaceId;
let northwind: WorkspaceId;

const connectBox = () =>
  useAppStore.getState().connectMailAccount({
    workspaceId: harborline,
    request: { address: BOX.address, host: BOX.host, port: 993, password: PASSWORD },
  });

type PageParams = { readonly workspaceId: WorkspaceId };

const Page = ({ workspaceId }: PageParams) => (
  <ToastProvider>
    <UndoToastBridge />
    <MailBridge />
    <MailPage key={workspaceId} workspaceId={workspaceId} />
  </ToastProvider>
);

const forYou = () => within(screen.getByRole('region', { name: 'For you' }));

const openNora = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT));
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
  useAppStore.setState({ currentWorkspaceId: harborline });
  calls.length = 0;
  stubMail();
});

afterEach(() => {
  cleanup();
});

type ListArgs = { readonly request: { readonly canOpenMail: boolean } };

type MovedArgs = { readonly request: { readonly accounts: ReadonlyArray<MailAccount> } };

type WatchArgs = { readonly accounts: ReadonlyArray<MailAccount> };

const MAC = {
  macId: 'mail-account-1',
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
};

const connectMac = () => useAppStore.getState().connectMacMail({ workspaceId: harborline });

const macAccountId = (): MailAccountId => {
  const account = useAppStore.getState().mailAccounts?.[0];
  if (account === undefined) {
    throw new Error('no account of the Mac');
  }
  return account.id;
};

describe('the Mail app behind the page', () => {
  it('may be opened by the page and never by what runs beside it', async () => {
    const opens: Array<boolean> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: ListArgs) => {
          opens.push(request.canOpenMail);
          return listed({ items: [ASK()] });
        },
      },
    });
    await connectMac();
    const beside = render(<MailBridge />);
    await waitFor(() => expect(opens).toEqual([false]), WAIT);
    beside.unmount();

    render(<MailPage workspaceId={harborline} />);

    await waitFor(() => expect(opens).toEqual([false, true]), WAIT);
  });

  it('says it is trying while the page opens Mail', async () => {
    const answers: Array<(value: MailList) => void> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: ListArgs) =>
          request.canOpenMail
            ? new Promise<MailList>((resolve) => {
                answers.push(resolve);
              })
            : {
                ...listed({ items: [] }),
                failedAccounts: [
                  {
                    accountId: macAccountId(),
                    kind: 'mac_closed',
                    message: 'Mail is closed',
                  },
                ],
              },
      },
    });
    await connectMac();
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });

    render(
      <ToastProvider>
        <MailPage workspaceId={harborline} />
      </ToastProvider>,
    );

    await screen.findByRole('button', { name: /Retrying/ }, WAIT);
    await waitFor(() => expect(answers).toHaveLength(1), WAIT);
    await act(async () =>
      answers[0]?.(listed({ items: [{ ...ASK(), accountId: macAccountId() }] })),
    );
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    expect(screen.queryByRole('button', { name: /Retry/ })).toBeNull();
  });

  type FailedParams = {
    readonly kind: MailFailureKind;
    readonly items?: ReadonlyArray<MailMessage>;
    readonly message?: string;
  };

  const failMac = async ({ kind, items = [], message = kind }: FailedParams) => {
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: () => ({
          ...listed({ items: items.map((item) => ({ ...item, accountId: macAccountId() })) }),
          failedAccounts: [{ accountId: macAccountId(), kind, message }],
        }),
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);
    await screen.findByText(`Couldn't read ${MAC.address}`, undefined, WAIT);
    await screen.findByRole('button', { name: 'Retry' }, WAIT);
  };

  it('shows the problem alone when no mail was read', async () => {
    await failMac({ kind: 'mac_loading' });

    screen.getByText(
      'Mail is still bringing in your mail. Leave it open. Next try in about a minute.',
    );
    expect(screen.queryByText('Nothing needs you')).toBeNull();
    expect(screen.queryByRole('region', { name: 'For you' })).toBeNull();
    expect(screen.queryByLabelText('Reading your mail')).toBeNull();
  });

  it('shows the mail it has beside the problem, and never that nothing needs you', async () => {
    await failMac({ kind: 'mac_folder', items: [CODE()] });

    await screen.findByRole('button', { name: /^Notices/ }, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });

  it('gives each cause its own sentence', async () => {
    const cases: ReadonlyArray<readonly [MailFailureKind, string]> = [
      ['mac_folder', "The incoming mail of this account wasn't found in Mail."],
      ['mac_closed', 'Mail is closed on this Mac.'],
      ['timeout', 'Mail took too long to answer.'],
      ['mac_loading', 'Mail is still bringing in your mail.'],
      ['mac_mail', 'Mail answered with an error.'],
    ];
    for (const [kind, sentence] of cases) {
      const message = 'Mail answered with an error. Quit Mail, open it and try again.';
      await failMac({ kind, message });
      screen.getByText((text) => text.startsWith(sentence));
      expect(screen.queryByText(/didn't answer/)).toBeNull();
      cleanup();
    }
  });

  type RoundParams = Partial<Omit<MailList, 'items'>> & {
    readonly mails?: ReadonlyArray<MailMessage>;
  };

  const roundOf = ({ mails = [], ...rest }: RoundParams): MailList => ({
    ...listed({ items: mails.map((item) => ({ ...item, accountId: macAccountId() })) }),
    ...rest,
  });

  const showRound = ({
    isStopped = false,
    ...round
  }: RoundParams & { readonly isStopped?: boolean }) =>
    act(async () => {
      useAppStore.setState({
        mailInboxes: {
          [harborline]: { list: roundOf(round), readAt: Date.now(), error: null, isStopped },
        },
      });
    });

  const BUSY = { isPartial: true, isBusy: true, waitMs: 30_000 } as const;

  const openRound = async (round: RoundParams) => {
    stubMail({
      handlers: { mail_mac_accounts: [MAC], mail_list: () => roundOf(round) },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);
  };

  it('keeps the reading rows and says why while Mail is busy and no mail is here', async () => {
    await openRound(BUSY);

    await screen.findByText(
      'Mail is busy with its own work. Next try within a minute.',
      undefined,
      WAIT,
    );
    screen.getByRole('heading', { name: 'Reading your mail' });
    screen.getByRole('status', { name: 'Reading your mail' });
    expect(screen.queryByText('Reading the last 30 days')).toBeNull();
    expect(screen.queryByText('Nothing needs you')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('keeps the list and says near the title that Mail is busy', async () => {
    await openRound({ ...BUSY, mails: [ASK()] });

    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    const sign = screen.getByText('Mail is busy with its own work. Next try within a minute.');
    expect(document.querySelector('[data-mail-page]')?.contains(sign)).toBe(false);
    expect(screen.queryByText('Reading the last 30 days')).toBeNull();
    expect(screen.queryByLabelText('Reading your mail')).toBeNull();
  });

  it('says when the list was read, and nothing when that is unknown', async () => {
    await openRound({ mails: [ASK()], listedAt: null });
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    expect(screen.queryByText(/^Updated/)).toBeNull();

    await showRound({ mails: [ASK()], listedAt: Date.now() - 125_000 });

    await screen.findByText('Updated 2m ago', undefined, WAIT);
  });

  it('reads at once when Refresh is pressed, turns while it reads and asks only once', async () => {
    type Asked = Record<'canOpenMail' | 'isFresh' | 'isPressed', boolean>;
    const presses: Array<Asked> = [];
    let listedAt = Date.now() - 125_000;
    let answer: ((list: MailList) => void) | null = null;
    const listedNow = () => roundOf({ mails: [ASK()], listedAt });
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: { readonly request: Asked }) => {
          if (!request.isPressed) {
            return listedNow();
          }
          presses.push(request);
          return new Promise<MailList>((resolve) => {
            answer = resolve;
          });
        },
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);
    await screen.findByText('Updated 2m ago', undefined, WAIT);
    const refresh = screen.getByRole('button', { name: 'Refresh mail' });
    expect(refresh.getAttribute('aria-busy')).not.toBe('true');

    fireEvent.click(refresh);
    await waitFor(() => expect(refresh.getAttribute('aria-busy')).toBe('true'));
    fireEvent.click(refresh);

    await waitFor(() =>
      expect(presses).toEqual([
        expect.objectContaining({ canOpenMail: true, isFresh: true, isPressed: true }),
      ]),
    );
    screen.getByText('Updated 2m ago');
    listedAt = Date.now();
    await act(async () => answer?.(listedNow()));
    await screen.findByText('Updated just now', undefined, WAIT);
    await waitFor(() => expect(refresh.getAttribute('aria-busy')).not.toBe('true'));
    expect(presses).toHaveLength(1);
  });

  it('takes a press while a read of its own runs, and asks Mail once for it', async () => {
    const presses: Array<boolean> = [];
    const answers: Array<(list: MailList) => void> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: { readonly request: { readonly isPressed: boolean } }) => {
          presses.push(request.isPressed);
          return new Promise<MailList>((resolve) => {
            answers.push(resolve);
          });
        },
      },
    });
    const listed = () => roundOf({ mails: [ASK()], listedAt: Date.now() });
    await connectMac();
    render(<Page workspaceId={harborline} />);
    await waitFor(() => expect(presses).toEqual([false]));
    const refresh = await screen.findByRole('button', { name: 'Refresh mail' });
    expect(refresh.getAttribute('aria-busy')).not.toBe('true');

    fireEvent.click(refresh);
    await waitFor(() => expect(refresh.getAttribute('aria-busy')).toBe('true'));
    fireEvent.click(refresh);
    await act(async () => answers[0]?.(listed()));

    await waitFor(() => expect(presses).toEqual([false, true]));
    await act(async () => answers[1]?.(listed()));
    await waitFor(() => expect(refresh.getAttribute('aria-busy')).not.toBe('true'));
    expect(presses).toEqual([false, true]);
  });

  it('ends the turning and says that Mail is busy when a read takes too long', async () => {
    await openRound({ mails: [ASK()], listedAt: Date.now() });
    await screen.findByText('Updated just now', undefined, WAIT);
    const refresh = screen.getByRole('button', { name: 'Refresh mail' });
    const slow = ({ isSlow }: { readonly isSlow: boolean }) =>
      act(() =>
        useAppStore.setState({
          mailRefreshing: { [harborline]: true },
          mailSlow: { [harborline]: isSlow },
        }),
      );
    slow({ isSlow: false });
    expect(refresh.getAttribute('aria-busy')).toBe('true');

    slow({ isSlow: true });

    screen.getByText('Mail is busy with its own work. The read goes on by itself.');
    expect(refresh.getAttribute('aria-busy')).not.toBe('true');
    expect(screen.queryByText(/^Updated/)).toBeNull();
    screen.getByRole('button', { name: /^Open Nora Vale/ });
  });

  it('names the mailbox that failed and draws no line that says all is fresh', async () => {
    await openRound({ mails: [ASK()], listedAt: Date.now() });
    await screen.findByText('Updated just now', undefined, WAIT);

    await showRound({
      mails: [ASK()],
      listedAt: Date.now(),
      failedAccounts: [{ accountId: macAccountId(), kind: 'timeout', message: 'slow' }],
    });

    screen.getByText(`Couldn't read ${MAC.address}`);
    screen.getByText('Mail took too long to answer. Leave it open. Next try in about a minute.');
    expect(screen.queryByText(/^Updated/)).toBeNull();
    screen.getByRole('button', { name: /^Open Nora Vale/ });
  });

  it('refreshes with the key that reloads where you are', async () => {
    await openRound({ mails: [ASK()], listedAt: Date.now() });
    await screen.findByText('Updated just now', undefined, WAIT);
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });

    reloadWhereYouAre();

    expect(loadMail).toHaveBeenCalledExactlyOnceWith({
      workspaceId: harborline,
      canOpenMail: true,
      isFresh: true,
      isPressed: true,
    });
  });

  it('keeps one look through every round with no mail, then draws the list', async () => {
    await openRound({ isPartial: true, waitMs: 60_000 });
    await screen.findByText(`Loading the last 30 days of ${MAC.address}.`, undefined, WAIT);
    const rows = screen.getByRole('status', { name: 'Reading your mail' });

    const rounds: ReadonlyArray<readonly [RoundParams, string]> = [
      [{ isWaking: true }, 'Mail is still loading your messages.'],
      [BUSY, 'Mail is busy with its own work. Next try within a minute.'],
      [{ isPartial: true, waitMs: 60_000 }, `Loading the last 30 days of ${MAC.address}.`],
      [{ ...BUSY, mails: [SENT()] }, 'Mail is busy with its own work. Next try within a minute.'],
    ];
    for (const [round, line] of rounds) {
      await showRound(round);
      screen.getByText(line);
      expect(screen.getByRole('status', { name: 'Reading your mail' })).toBe(rows);
    }

    await showRound({ isPartial: true, waitMs: 60_000, mails: [ASK()] });
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    expect(rows.isConnected).toBe(false);
  });

  it('ends the reading sign when the read stopped early, and says what that means', async () => {
    await openRound({ mails: [ASK()], isPartial: true, waitMs: 30_000 });
    await screen.findByText(/^Reading the last 30 days/, undefined, WAIT);

    await showRound({ mails: [ASK()], isPartial: true, isStopped: true });

    await screen.findByText("Some mail isn't here yet. The next read asks again.", undefined, WAIT);
    await waitFor(() => expect(screen.queryByText(/^Reading the last 30 days/)).toBeNull());
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });

  it('says there is no mail once the read is over and found none', async () => {
    await openRound({});

    await screen.findByText('No mail in the last 30 days', undefined, WAIT);
    expect(screen.queryByLabelText('Reading your mail')).toBeNull();
    expect(screen.queryByText('Reading the last 30 days')).toBeNull();
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });

  it('goes on reading beside the problem of another mailbox', async () => {
    await openRound({
      ...BUSY,
      failedAccounts: [
        { accountId: brandId<MailAccountId>({ value: 'gone' }), kind: 'mac_gone', message: 'gone' },
      ],
    });
    await screen.findByRole('status', { name: 'Reading your mail' }, WAIT);
    await showRound({
      ...BUSY,
      failedAccounts: [{ accountId: macAccountId(), kind: 'mac_gone', message: 'gone' }],
    });

    screen.getByText(`Couldn't read ${MAC.address}`);
    screen.getByRole('status', { name: 'Reading your mail' });
  });

  it('says in a quiet line that sent mail is missing', async () => {
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: () => ({
          ...listed({ items: [{ ...ASK(), accountId: macAccountId() }] }),
          sentMissing: [macAccountId()],
        }),
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);

    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    screen.getByText(`Sent mail of ${MAC.address} isn't here. The next read asks again.`);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('never says that nothing needs you while the inbox did not come', async () => {
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: () => ({
          ...listed({ items: [{ ...SENT(), accountId: macAccountId() }] }),
          missed: 2,
        }),
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);

    await screen.findByText('2 mails not here yet. The next read asks again.', undefined, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });

  it.each([
    { mail: SENT, shown: 'Mail is still loading your messages.' },
    { mail: CODE, shown: 'Put away' },
  ])(
    'never says that nothing needs you while Mail is still opening: $shown',
    async ({ mail, shown }) => {
      stubMail({
        handlers: {
          mail_mac_accounts: [MAC],
          mail_list: () => ({
            ...listed({ items: [{ ...mail(), accountId: macAccountId() }] }),
            isWaking: true,
          }),
        },
      });
      await connectMac();
      render(<Page workspaceId={harborline} />);

      await screen.findByText(shown, undefined, WAIT);
      expect(screen.queryByText('Nothing needs you')).toBeNull();
    },
  );

  it('never says that nothing needs you while a mail is missing beside a read one', async () => {
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: () => ({
          ...listed({ items: [{ ...CODE(), accountId: macAccountId() }] }),
          missed: 1,
        }),
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);

    await screen.findByText('1 mail not here yet. The next read asks again.', undefined, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });

  it('says it reads the mail after the move, and never that there is none', async () => {
    const answers: Array<(value: MailList) => void> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: MovedArgs) =>
          request.accounts[0]?.source === 'mac'
            ? listed({ items: [ASK()] })
            : new Promise<MailList>((resolve) => answers.push(resolve)),
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);
    await waitFor(() => expect(useAppStore.getState().mailInboxes[harborline]).toBeDefined(), WAIT);

    await act(async () => {
      await connectBox();
    });
    await waitFor(() => expect(answers).toHaveLength(1), WAIT);
    await screen.findByText('Now read without the Mail app.', undefined, WAIT);
    await screen.findByRole('heading', { name: 'Reading your mail' }, WAIT);
    expect(screen.queryByText('No mail in the last 30 days')).toBeNull();

    await act(async () => answers[0]?.(listed({ items: [ASK()] })));
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
  });

  it('keeps Done after the move, when the server gives the mail another second', async () => {
    const ask = ASK();
    const other = {
      ...ASK(),
      id: 'mail-other',
      uid: 5,
      from: { name: 'Dana Reed', address: 'dana@cascadia.example' },
    };
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_list: ({ request }: MovedArgs) => {
          const [account] = request.accounts;
          const later = account?.source === 'mac' ? 0 : 1_000;
          return listed({
            items: [ask, other].map((mail) => ({
              ...mail,
              accountId: account?.id ?? mail.accountId,
              uid: mail.uid + later,
              at: mail.at + later,
            })),
          });
        },
      },
    });
    await connectMac();
    render(<Page workspaceId={harborline} />);
    await openNora();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(
      () => expect(useAppStore.getState().mailMarks.map(({ kind }) => kind)).toContain('done'),
      WAIT,
    );

    await act(async () => {
      await connectBox();
    });
    const at = () => useAppStore.getState().mailMarks.find(({ kind }) => kind === 'done');
    await waitFor(() => expect(at()?.lastMailAt).toBe(ask.at + 1_000), WAIT);
    await screen.findByRole('button', { name: /^Open Dana Reed/ }, WAIT);

    expect(screen.queryByRole('button', { name: /^Open Nora Vale/ })).toBeNull();
    expect(
      await rowsOf({ sql: "SELECT last_mail_at FROM mail_marks WHERE kind = 'done'" }),
    ).toEqual([{ last_mail_at: ask.at + 1_000 }]);
  });

  it('learns on focus that another window moved the mailbox', async () => {
    const watched: Array<string> = [];
    stubMail({
      handlers: {
        mail_mac_accounts: [MAC],
        mail_watch: ({ accounts }: WatchArgs) => {
          watched.push(...accounts.map((account) => account.source));
        },
      },
    });
    await connectMac();
    render(<MailBridge />);
    await waitFor(() => expect(watched).toEqual(['mac']), WAIT);

    await replaceMailAccount({
      db: await storySqlite(),
      account: BOX,
      workspaceId: harborline,
      replacedId: macAccountId(),
    });
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => expect(watched).toEqual(['mac', 'imap']), WAIT);
  });

  it('watches the new account of Mail after a reconnect', async () => {
    const watched: Array<string | null> = [];
    const handlers = {
      mail_watch: ({ accounts }: WatchArgs) => {
        watched.push(...accounts.map((account) => account.macId));
      },
    };
    stubMail({ handlers: { ...handlers, mail_mac_accounts: [MAC] } });
    await connectMac();
    render(<MailBridge />);
    await waitFor(() => expect(watched).toEqual(['mail-account-1']), WAIT);

    stubMail({
      handlers: { ...handlers, mail_mac_accounts: [{ ...MAC, macId: 'mail-account-9' }] },
    });
    await act(async () => {
      await connectMac();
    });

    await waitFor(() => expect(watched).toEqual(['mail-account-1', 'mail-account-9']), WAIT);
  });
});

describe('the mail page', () => {
  it('draws the zones with their counts and the warning', async () => {
    stubMail({ items: [ASK(), CODE(), FAKE(), SENT()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);

    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    expect(forYou().getByRole('heading', { name: 'For you' }).parentElement?.textContent).toBe(
      'For you1',
    );
    forYou().getByText(/A mail says it is from cascadia.example/);
    screen.getByRole('button', { name: /^Notices/ });
  });

  it('says that it is still reading, and that nothing needs you only at the end', async () => {
    const answers: Array<(value: MailList) => void> = [];
    let isLast = false;
    stubMail({
      handlers: {
        mail_list: () => {
          if (isLast) {
            return listed({ items: [CODE()] });
          }
          return new Promise<MailList>((resolve) => {
            answers.push(resolve);
          });
        },
      },
    });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await waitFor(() => expect(answers).toHaveLength(1), WAIT);
    await act(async () => answers[0]?.({ ...listed({ items: [CODE()] }), isPartial: true }));

    await screen.findByRole('button', { name: /^Notices/ }, WAIT);
    screen.getByText('Reading the last 30 days');
    expect(screen.queryByText('Nothing needs you')).toBeNull();
    const scroller = document
      .querySelector('[data-mail-page]')
      ?.closest<HTMLElement>('[data-scroll-viewport]');
    expect(scroller?.style.overflowAnchor).toBe('none');

    await waitFor(() => expect(answers).toHaveLength(2), WAIT);
    isLast = true;
    await act(async () => answers[1]?.(listed({ items: [CODE()] })));

    await screen.findByText('Nothing needs you', undefined, WAIT);
    expect(screen.queryByText('Reading the last 30 days')).toBeNull();
  });

  it('says when the mailbox holds more than the list', async () => {
    stubMail({ handlers: { mail_list: { ...listed({ items: [ASK()] }), isCut: true } } });
    await connectBox();
    render(<Page workspaceId={harborline} />);

    await screen.findByText("Older mail of the last 30 days isn't shown", undefined, WAIT);
  });

  it('takes a mail away with Done and brings it back with Undo', async () => {
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);

    fireEvent.click(forYou().getByRole('button', { name: 'Done' }));
    await screen.findByText('Nothing needs you', undefined, WAIT);
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }, WAIT));

    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
  });

  it('hides a pile and shows it again', async () => {
    stubMail({ items: [CODE()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);

    fireEvent.click(await screen.findByRole('button', { name: /^Notices/ }, WAIT));
    fireEvent.click(screen.getByRole('button', { name: 'Hide from Mail' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Show Notices again' }, WAIT));

    await screen.findByRole('button', { name: /^Notices/ }, WAIT);
  });

  it('remembers a folded zone', async () => {
    stubMail({ items: [CODE()] });
    await connectBox();
    const first = render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Put away/ }, WAIT));
    await waitFor(
      () => expect(screen.queryByRole('button', { name: /^Notices/ })).toBeNull(),
      WAIT,
    );
    first.unmount();

    render(<Page workspaceId={harborline} />);

    const fold = await screen.findByRole('button', { name: /^Put away/ }, WAIT);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
  });

  it('drops the late answer of the workspace that was left', async () => {
    const release: Array<() => void> = [];
    stubMail({
      handlers: {
        mail_list: () =>
          new Promise<MailList>((resolve) => {
            release.push(() => resolve(listed({ items: [ASK()] })));
          }),
      },
    });
    await connectBox();
    const view = render(<Page workspaceId={harborline} />);
    await waitFor(() => expect(release.length).toBeGreaterThan(0), WAIT);

    useAppStore.setState({ currentWorkspaceId: northwind });
    view.rerender(<Page workspaceId={northwind} />);
    await screen.findByText('Choose the mailboxes this workspace shows.', undefined, WAIT);
    release.forEach((resolve) => resolve());
    expect(useAppStore.getState().mailInboxes[northwind]?.list ?? null).toBeNull();
    await waitFor(
      () => expect(useAppStore.getState().mailInboxes[harborline]?.list?.items).toHaveLength(1),
      WAIT,
    );

    expect(screen.queryByText('Refund rounding on two invoices')).toBeNull();
  });

  it('shows only the problem when the first read fails', async () => {
    await connectBox();
    stubMail({
      handlers: {
        mail_list: () => Promise.reject({ kind: 'network', message: 'No route to the host' }),
      },
    });
    render(<Page workspaceId={harborline} />);

    await screen.findByText("Couldn't read your mail", undefined, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
    expect(screen.queryByLabelText('Reading your mail')).toBeNull();
  });

  it('keeps the list when a read fails', async () => {
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    stubMail({
      handlers: {
        mail_list: () => Promise.reject({ kind: 'network', message: 'No route to the host' }),
      },
    });

    await act(() =>
      useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: true }),
    );

    await screen.findByText("Couldn't read your mail", undefined, WAIT);
    screen.getByRole('button', { name: /^Open Nora Vale/ });
  });

  it('never draws the text or subject of a mail with a code', async () => {
    stubMail({ items: [CODE()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notices/ }, WAIT));
    expect(document.body.textContent).not.toContain('482913');

    fireEvent.click(screen.getByRole('button', { name: /A code or a sign-in link/ }));

    await screen.findByText('This mail holds a code', undefined, WAIT);
    expect(document.body.innerHTML).not.toContain('482913');
  });

  it('keeps the text of an imitation closed until asked', async () => {
    stubMail({ items: [FAKE(), SENT()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: 'See why' }, WAIT));
    await screen.findByText('The text is closed', undefined, WAIT);
    expect(document.body.textContent).not.toContain('confirm your details');

    fireEvent.click(screen.getByRole('button', { name: 'Show text' }));

    screen.getByText(/confirm your details/);
  });

  it('asks for the logo of a company never written to only on Check sender', async () => {
    stubMail({ items: [payment({ domain: 'unsigned-pay.example', isVerified: false, uid: 1 })] });
    await connectBox();
    const first = render(<Page workspaceId={harborline} />);
    await screen.findByRole('button', { name: /^Open unsigned-pay/ }, WAIT);
    expect(calls).not.toContain('mail_sender_logo');
    first.unmount();
    stubMail({ items: [payment({ domain: 'signed-pay.example', isVerified: true, uid: 2 })] });
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Open signed-pay/ }, WAIT));
    expect(calls).not.toContain('mail_sender_logo');
    expect(calls).not.toContain('mail_domain_age');

    fireEvent.click(screen.getByRole('button', { name: 'Check sender' }));

    await screen.findByText('Nothing looks wrong', undefined, WAIT);
    expect(calls.filter((name) => name === 'mail_sender_logo')).toHaveLength(1);
    expect(calls.filter((name) => name === 'mail_domain_age')).toHaveLength(1);
  });

  it.each([
    ['a listed brand', 'paypal.com', []],
    ['a domain written to', 'written-pay.example', ['desk@written-pay.example']],
  ])('asks for the logo of %s by itself', async (_case, domain, to) => {
    stubMail({
      items: [
        payment({ domain, isVerified: true, uid: 4 }),
        mailMessageOf({ uid: 8, box: 'sent', from: BOX.address, to, hoursAgo: ago({ hours: 90 }) }),
      ],
    });
    await connectBox();
    render(<Page workspaceId={harborline} />);

    await waitFor(() => expect(calls).toContain('mail_sender_logo'), WAIT);
  });

  it('cannot tell who sent a mail the host says nothing about', async () => {
    const silent = payment({ domain: 'silent-pay.example', isVerified: false, uid: 5 });
    stubMail({ items: [{ ...silent, isReported: false }] });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Open silent-pay/ }, WAIT));

    fireEvent.click(await screen.findByRole('button', { name: 'Check sender' }, WAIT));

    await screen.findByText("Can't tell who sent this", undefined, WAIT);
  });

  it('closes a refused mail of a written address and offers only Done', async () => {
    const refused = mailMessageOf({
      uid: 6,
      from: 'dana@cascadia.example',
      name: 'Dana Ortiz',
      subject: 'New bank details',
      text: 'Please pay the next invoice to the new account.',
      isVerified: false,
      hoursAgo: ago({ hours: 2 }),
    });
    stubMail({ items: [refused, SENT()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await screen.findByText(/and it isn't signed by their host/, undefined, WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'See why' }));

    await screen.findByText('The text is closed', undefined, WAIT);
    expect(screen.queryByRole('button', { name: 'Hide this sender' })).toBeNull();
    screen.getAllByRole('button', { name: 'Done' });
  });

  it('shows a mail with a code to the person and to nobody else', async () => {
    stubMail({ items: [CODE()] });
    await connectBox();
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notices/ }, WAIT));
    fireEvent.click(screen.getByRole('button', { name: /A code or a sign-in link/ }));
    await screen.findByText('This mail holds a code', undefined, WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'Show text' }));

    screen.getByText('Your sign-in code is 482913.');
    screen.getByRole('heading', { name: 'Your sign-in code is 482913' });
    expect(screen.queryByRole('button', { name: 'Draft a reply' })).toBeNull();
    expect(calls).not.toContain('summarize_session');
  });

  it('hides the subject of a refused mail that holds a code', async () => {
    stubMail({
      items: [
        { ...CODE(), from: { name: '', address: 'dana@cascadia.example' }, isVerified: false },
        SENT(),
      ],
    });
    await connectBox();
    render(<Page workspaceId={harborline} />);

    fireEvent.click(await screen.findByRole('button', { name: 'See why' }, WAIT));

    await screen.findByText('This mail holds a code', undefined, WAIT);
    expect(document.body.innerHTML).not.toContain('482913');
  });

  it('never shows the mail of one workspace on another', async () => {
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    cleanup();
    await useAppStore
      .getState()
      .showMailAccount({ workspaceId: northwind, accountId: BOX.id, isShown: true });
    stubMail({ items: [] });
    useAppStore.setState({ currentWorkspaceId: northwind });

    render(<Page workspaceId={northwind} />);

    await waitFor(
      () => expect(useAppStore.getState().mailInboxes[northwind]?.list?.items).toEqual([]),
      WAIT,
    );
    expect(screen.queryByText('Refund rounding on two invoices')).toBeNull();
    expect(useAppStore.getState().mailInboxes[harborline]?.list?.items).toHaveLength(1);
  });

  it('says which mailbox is connected until Done', async () => {
    stubMail({ handlers: { mail_connect: () => ({ ...BOX, address: 'robin@gmail.com' }) } });
    render(<Page workspaceId={harborline} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Gmail' }, WAIT));
    fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'robin@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'I have one' }));
    fireEvent.change(screen.getByLabelText('App password'), { target: { value: PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect mailbox' }));

    await screen.findByText('robin@gmail.com is connected', undefined, WAIT);
    screen.getByText('The last 30 days come in now.');
    fireEvent.click(screen.getByText('Done', { selector: 'button' }));

    expect(screen.queryByText('robin@gmail.com is connected')).toBeNull();
  });

  it('moves, opens, closes and finishes with the keys', async () => {
    await connectBox();
    render(<Page workspaceId={harborline} />);
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);

    fireEvent.keyDown(window, { key: 'j', code: 'KeyJ' });
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await screen.findAllByRole('button', { name: 'Mail' }, WAIT);
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    fireEvent.keyDown(window, { key: 'j', code: 'KeyJ' });
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE' });

    await screen.findByText('Nothing needs you', undefined, WAIT);
  });

  it('opens a mail at once from its row', async () => {
    await connectBox();
    render(<Page workspaceId={harborline} />);

    await openNora();

    await screen.findByRole('heading', { name: 'Refund rounding on two invoices' }, WAIT);
  });
});
