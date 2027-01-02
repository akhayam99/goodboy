// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import type { BrowserPasskey, BrowserPasskeyAsk, BrowserTabFacts } from '../../types';
import { passkeyOfferPref } from '../../passkeyOfferPref';
import { BrowserPane } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const OUTSIDE = 'Open in your browser';
const SIGN_IN_LINE = 'Sign in here once, or open the page in your browser.';
const STEP_URL = 'https://id.northwind.dev/authorize?client_id=ledger-core&redirect_uri=one';
const OFFER_LINE = 'Use Touch ID here next time.';
const OFFER = { site: 'harborline.dev', url: 'https://id.harborline.dev/passkeys' };
const VIEW_RECT = new DOMRect(480, 96, 640, 720);
const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

type OpenArgs = {
  readonly args: { readonly sessionId: SessionId; readonly url: string };
};
type TabArgs = { readonly args: { readonly tabId: string } };
type SaveArgs = { readonly args: { readonly id: string } };
type CommandParams = { readonly command: string };
type PasskeyArgs = { readonly args: { readonly credentialId: string } };
type PasskeysAnswer = ReadonlyArray<BrowserPasskey> | Promise<ReadonlyArray<BrowserPasskey>>;
type HostParams = {
  readonly passkeys?: () => PasskeysAnswer;
  readonly removePasskey?: (params: PasskeyArgs) => PasskeysAnswer;
  readonly choose?: (params: TabArgs) => null | Promise<null>;
  readonly dismiss?: (params: TabArgs) => BrowserTabFacts | undefined | Promise<BrowserTabFacts>;
};
type PasskeyAskParams = { readonly ask: BrowserPasskeyAsk };
type NoticeParams = { readonly notice: HTMLElement };
type UrlParams = { readonly url: string };
type PasskeyRowParams = { readonly panel: HTMLElement; readonly credentialId: string };

let store: StoryStore;
let live: BrowserTabFacts[];

const withoutAsk = ({ args }: TabArgs) => {
  live = live.map((facts) =>
    facts.id === args.tabId ? { ...facts, isPasskeyBlocked: false, passkeyAsk: undefined } : facts,
  );
};

const stubHost = ({
  passkeys = () => [],
  removePasskey = () => [],
  choose = (params) => {
    withoutAsk(params);
    return null;
  },
  dismiss = (params) => {
    withoutAsk(params);
    return live.find((facts) => facts.id === params.args.tabId);
  },
}: HostParams = {}) => {
  stubStoryInvoke({
    browser_tab_rows_list: () => [],
    browser_tab_row_save: ({ args }: SaveArgs) => ({
      ...args,
      sessionId: SESSION_ID,
      projectId: null,
      position: 0,
      createdAt: 1,
      updatedAt: 1,
    }),
    browser_tab_open: ({ args }: OpenArgs) => {
      const facts: BrowserTabFacts = {
        id: `live-${live.length + 1}`,
        sessionId: args.sessionId,
        url: args.url,
        title: '',
        state: 'live',
        isShown: false,
        hiddenSinceMs: null,
        openerId: null,
        isPasskeyBlocked: false,
      };
      live = [...live, facts];
      return facts;
    },
    browser_tab_list: () => live,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_reload: null,
    browser_tab_navigate: null,
    browser_tab_trail: () => [],
    browser_profile_isolation: 'perWorkspace',
    browser_site_data_list: () => [{ name: 'harborline.dev', kinds: ['cookies'], tie: 'site' }],
    browser_passkey_list: passkeys,
    browser_passkey_remove: removePasskey,
    browser_tab_passkey_choose: choose,
    browser_tab_passkey_ask_again: (params: TabArgs) => {
      withoutAsk(params);
      return null;
    },
    browser_tab_passkey_dismiss: dismiss,
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    open_url: null,
  });
};

const callsOf = ({ command }: CommandParams) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const renderPane = () => {
  store.setState({ drawer: { kind: 'browser', sessionId: SESSION_ID, payload: null } });
  return render(
    <ToastProvider>
      <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
    </ToastProvider>,
  );
};

const openPage = async () => {
  const field = screen.getByRole('combobox', { name: 'Address or search' });
  fireEvent.change(field, { target: { value: 'harborline.dev/login' } });
  const form = field.closest('form');
  if (form === null) {
    throw new Error('The address field sits in no form.');
  }
  await act(async () => {
    fireEvent.submit(form);
  });
  const view = await waitFor(() => {
    const found = document.querySelector('[data-browser-view]');
    if (found === null) {
      throw new Error('The pane draws no view placeholder yet.');
    }
    return found;
  });
  Object.defineProperty(view, 'getBoundingClientRect', {
    configurable: true,
    value: () => VIEW_RECT,
  });
  Object.defineProperty(view, 'checkVisibility', { configurable: true, value: () => true });
  await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(1));
};

const openSiteData = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: /^Develop/ }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Show site data' }));
  return screen.findByRole('dialog', { name: 'Site data' });
};

const hostShowsPasskeyAsk = ({ ask }: PasskeyAskParams) => {
  live = live.map((facts) => (facts.id === 'live-1' ? { ...facts, passkeyAsk: ask } : facts));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const hostOffersPasskey = () => {
  live = live.map((facts) => (facts.id === 'live-1' ? { ...facts, passkeyOffer: OFFER } : facts));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const hasSignInLine = () => screen.queryByText(SIGN_IN_LINE) !== null;

const hostBlocksPasskey = () => {
  live = live.map((facts) =>
    facts.id === 'live-1' ? { ...facts, isPasskeyBlocked: true } : facts,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const pageGoesTo = ({ url }: UrlParams) => {
  live = live.map((facts) => (facts.id === 'live-1' ? { ...facts, url } : facts));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const openThisTabMenu = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'This tab' }));
  await screen.findByRole('menuitem', { name: OUTSIDE });
};

const isOutsideRowOff = () =>
  screen.getByRole('menuitem', { name: OUTSIDE }).getAttribute('aria-disabled') === 'true';

const buttonNamesOf = ({ notice }: NoticeParams) =>
  within(notice)
    .getAllByRole('button')
    .map((button) => button.textContent);

const passkeyNotices = () =>
  screen
    .queryAllByRole('status')
    .filter(
      (candidate) =>
        within(candidate).queryByText(SIGN_IN_LINE) === null &&
        within(candidate).queryByRole('button', { name: /^(Dismiss|Skip passkey)$/ }) !== null,
    );

const passkeyNotice = () =>
  waitFor(() => {
    const notice = passkeyNotices()[0];
    if (notice === undefined) {
      throw new Error('The pane shows no passkey notice.');
    }
    return notice;
  });

const hasPasskeyNotice = () => passkeyNotices().length > 0;

const TWO_ACCOUNTS: BrowserPasskeyAsk = {
  kind: 'choose',
  site: 'harborline.dev',
  accounts: [
    {
      credentialId: 'key-dana',
      name: 'dana@harborline.dev',
      createdMs: new Date(2026, 10, 3, 12).getTime(),
    },
    {
      credentialId: 'key-mara',
      name: 'mara@harborline.dev',
      createdMs: new Date(2026, 10, 4, 12).getTime(),
    },
  ],
};

const SAME_NAMES: BrowserPasskeyAsk = {
  kind: 'choose',
  site: 'harborline.dev',
  accounts: [
    { credentialId: 'key-one', name: '', createdMs: new Date(2026, 10, 3, 12).getTime() },
    { credentialId: 'key-two', name: '', createdMs: new Date(2026, 11, 9, 12).getTime() },
    {
      credentialId: 'key-mara',
      name: 'mara@harborline.dev',
      createdMs: new Date(2026, 11, 9, 12).getTime(),
    },
  ],
};

const TWINS: ReadonlyArray<BrowserPasskey> = [
  {
    credentialId: 'key-old',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: new Date(2026, 10, 3, 12).getTime(),
  },
  {
    credentialId: 'key-new',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: new Date(2026, 11, 9, 12).getTime(),
  },
  {
    credentialId: 'key-other-site',
    site: 'northwind.dev',
    account: 'dana@harborline.dev',
    createdMs: new Date(2026, 11, 9, 12).getTime(),
  },
];

const PASSKEYS: ReadonlyArray<BrowserPasskey> = [
  {
    credentialId: 'key-dana',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: new Date(2026, 10, 3, 12).getTime(),
  },
  {
    credentialId: 'key-acme',
    site: 'acme.dev',
    account: '',
    createdMs: new Date(2026, 11, 9, 12).getTime(),
  },
];

const passkeyRowOf = ({ panel, credentialId }: PasskeyRowParams) => {
  const row = panel.querySelector<HTMLElement>(`[data-passkey="${credentialId}"]`);
  if (row === null) {
    throw new Error(`No passkey row for ${credentialId}.`);
  }
  return row;
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  live = [];
  localStorage.clear();
  await openStorySqlite();
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' })],
    currentSessionId: SESSION_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
  });
  stubHost();
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(MAC_AGENT);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the passkey notice above the tab', () => {
  it('says a passkey is not in Goodboy yet and answers the page with one press', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'missing', isWaiting: true } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      "Your iCloud passkeys can't open in this tab. Press Skip passkey, then choose another way to sign in.",
    );
    expect(buttonNamesOf({ notice })).toEqual(['Skip passkey']);
    fireEvent.click(within(notice).getByRole('button', { name: 'Skip passkey' }));
    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toEqual([
      ['browser_tab_passkey_dismiss', { args: { tabId: 'live-1' } }],
    ]);
    expect(callsOf({ command: 'open_url' })).toEqual([]);
  });

  it('names no button to skip once the page already has its answer', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'missing', isWaiting: false } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      "Your iCloud passkeys can't open in this tab. Choose another way to sign in.",
    );
    expect(notice.textContent).not.toContain('Skip passkey');
    expect(buttonNamesOf({ notice })).toEqual(['Dismiss']);
    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
  });

  it('points to the tab that already waits for a passkey', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'elsewhere' } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      'Another tab is waiting for a passkey. Finish there, then try again here.',
    );
    expect(buttonNamesOf({ notice })).toEqual(['Dismiss']);
  });

  it('says a touch signs in and skips it with one press', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'touch', site: 'harborline.dev' } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      'Use Touch ID or your Mac password to sign in to harborline.dev.',
    );
    expect(buttonNamesOf({ notice })).toEqual(['Skip passkey']);
    fireEvent.click(within(notice).getByRole('button', { name: 'Skip passkey' }));
    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toHaveLength(1);
  });

  it('says a request came too soon and only closes', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'tooSoon' } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      'This site asked for a passkey again too soon. Try again on this page.',
    );
    expect(buttonNamesOf({ notice })).toEqual(['Dismiss']);
  });

  it('takes the same room above the page whatever it says', async () => {
    renderPane();
    await openPage();
    const frames = new Set<string>();
    const readFrame = async () => {
      const notice = await passkeyNotice();
      const pane = document.querySelector('[data-browser-frame]')?.closest('.gap-1');
      const bar = notice.closest('.\\@container\\/passkey');
      expect(pane?.contains(bar)).toBe(true);
      frames.add(`${bar?.parentElement?.className} ${bar?.firstElementChild?.className}`);
    };
    const asks: ReadonlyArray<BrowserPasskeyAsk> = [
      { kind: 'missing', isWaiting: true },
      { kind: 'touch', site: 'harborline.dev' },
      TWO_ACCOUNTS,
      SAME_NAMES,
      { kind: 'repeated' },
      { kind: 'tooSoon' },
      { kind: 'missing', isWaiting: false },
      { kind: 'unsupported', isWaiting: true },
      { kind: 'elsewhere' },
    ];
    for (const ask of asks) {
      hostShowsPasskeyAsk({ ask });
      await readFrame();
    }

    expect([...frames]).toHaveLength(1);
    expect([...frames][0]).toMatch(/(^| )h-34( |$)/);
    expect([...frames][0]).toContain('@md/passkey:h-22');
  });

  it('keeps the bar and says why when the host refuses to skip the passkey', async () => {
    stubHost({ dismiss: () => Promise.reject({ kind: 'refused', message: 'other-window' }) });
    renderPane();
    await openPage();
    hostShowsPasskeyAsk({ ask: { kind: 'missing', isWaiting: true } });
    const notice = await passkeyNotice();

    fireEvent.click(within(notice).getByRole('button', { name: 'Skip passkey' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('This tab is open in another window.'),
    );
    expect(hasPasskeyNotice()).toBe(true);
  });

  it('says Goodboy cannot answer a blocked request and only closes', async () => {
    renderPane();
    await openPage();

    hostBlocksPasskey();
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      "This passkey request can't be answered here. Sign in another way on this page.",
    );
    expect(buttonNamesOf({ notice })).toEqual(['Dismiss']);
  });

  it('asks which account above the tab and tells the host the one chosen', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: TWO_ACCOUNTS });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain('Choose the account to sign in to harborline.dev.');
    expect(buttonNamesOf({ notice })).toEqual([
      'Dismiss',
      'dana@harborline.dev',
      'mara@harborline.dev',
    ]);
    expect(within(notice).queryByRole('button', { name: OUTSIDE })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(notice).getByRole('button', { name: 'mara@harborline.dev' }));

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_choose' })).toEqual([
      ['browser_tab_passkey_choose', { args: { tabId: 'live-1', credentialId: 'key-mara' } }],
    ]);
  });

  it('keeps the account choice and says why when the host refuses it', async () => {
    stubHost({ choose: () => Promise.reject({ kind: 'refused', message: 'other-window' }) });
    renderPane();
    await openPage();
    hostShowsPasskeyAsk({ ask: TWO_ACCOUNTS });
    const notice = await passkeyNotice();

    fireEvent.click(within(notice).getByRole('button', { name: 'dana@harborline.dev' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('This tab is open in another window.'),
    );
    expect(hasPasskeyNotice()).toBe(true);
  });

  it('tells two accounts with the same name apart by the day each was made', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: SAME_NAMES });
    const notice = await passkeyNotice();

    within(notice).getByRole('button', { name: 'harborline.dev, made Nov 3, 2026' });
    within(notice).getByRole('button', { name: 'mara@harborline.dev' });
    fireEvent.click(
      within(notice).getByRole('button', { name: 'harborline.dev, made Dec 9, 2026' }),
    );

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_choose' })).toEqual([
      ['browser_tab_passkey_choose', { args: { tabId: 'live-1', credentialId: 'key-two' } }],
    ]);
  });

  it('says the site keeps asking and lets the waiting request go on', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'repeated' } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain('This site keeps asking for a passkey.');
    expect(within(notice).queryByRole('button', { name: OUTSIDE })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(notice).getByRole('button', { name: 'Ask again' }));

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_ask_again' })).toEqual([
      ['browser_tab_passkey_ask_again', { args: { tabId: 'live-1' } }],
    ]);
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toEqual([]);
  });

  it('refuses the repeated request with Dismiss and never asks again', async () => {
    renderPane();
    await openPage();
    hostShowsPasskeyAsk({ ask: { kind: 'repeated' } });
    const notice = await passkeyNotice();

    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toHaveLength(1);
    expect(callsOf({ command: 'browser_tab_passkey_ask_again' })).toEqual([]);
  });

  it('cancels the account choice with Dismiss', async () => {
    renderPane();
    await openPage();
    hostShowsPasskeyAsk({ ask: TWO_ACCOUNTS });
    const notice = await passkeyNotice();

    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_choose' })).toEqual([]);
  });
});

describe('the offer of a passkey after a skipped one', () => {
  it('opens the page of the site in the same tab', async () => {
    renderPane();
    await openPage();

    hostOffersPasskey();
    await screen.findByText(OFFER_LINE);
    expect(hasSignInLine()).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Add passkey' }));

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_navigate' })).toEqual([
        ['browser_tab_navigate', { args: { tabId: 'live-1', url: OFFER.url } }],
      ]),
    );
    expect(live).toHaveLength(1);
  });

  it('never comes back for a site once dismissed, also on its next page', async () => {
    renderPane();
    await openPage();
    hostOffersPasskey();
    await screen.findByText(OFFER_LINE);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(screen.queryByText(OFFER_LINE)).toBeNull());
    expect(passkeyOfferPref.read()).toEqual(['harborline.dev']);
    pageGoesTo({ url: 'https://harborline.dev/login' });
    await waitFor(() => expect(hasSignInLine()).toBe(true));

    expect(screen.queryByText(OFFER_LINE)).toBeNull();
    expect(callsOf({ command: 'browser_tab_navigate' })).toEqual([]);
  });

  it('gives its place to a passkey the page asks for now', async () => {
    renderPane();
    await openPage();
    hostOffersPasskey();
    await screen.findByText(OFFER_LINE);

    hostShowsPasskeyAsk({ ask: { kind: 'missing', isWaiting: true } });

    await screen.findByRole('button', { name: 'Skip passkey' });
    expect(screen.queryByText(OFFER_LINE)).toBeNull();
  });
});

describe('the outside browser row of the page menu', () => {
  it('is off while the page asks for a passkey and on again after it', async () => {
    renderPane();
    await openPage();
    await openThisTabMenu();
    expect(isOutsideRowOff()).toBe(false);

    hostShowsPasskeyAsk({ ask: { kind: 'missing', isWaiting: true } });
    await waitFor(() => expect(isOutsideRowOff()).toBe(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Skip passkey' }));

    await waitFor(() => expect(isOutsideRowOff()).toBe(false));
  });

  it('is off while Goodboy cannot answer the passkey request', async () => {
    renderPane();
    await openPage();
    await openThisTabMenu();

    hostBlocksPasskey();

    await waitFor(() => expect(isOutsideRowOff()).toBe(true));
  });

  it('is off on a sign-in step and on again on a plain page', async () => {
    renderPane();
    await openPage();
    await openThisTabMenu();

    pageGoesTo({ url: STEP_URL });
    await waitFor(() => expect(isOutsideRowOff()).toBe(true));
    pageGoesTo({ url: 'https://harborline.dev/checkout' });

    await waitFor(() => expect(isOutsideRowOff()).toBe(false));
  });
});

describe('passkeys beside site data', () => {
  it('draws no passkey section while none was made here', async () => {
    renderPane();
    await openPage();

    const panel = await openSiteData();
    await within(panel).findByText('1 site keeps data in this workspace.');

    await waitFor(() => expect(callsOf({ command: 'browser_passkey_list' })).toHaveLength(1));
    expect(within(panel).queryByRole('heading', { name: 'Passkeys' })).toBeNull();
    expect(panel.querySelector('[data-passkey-list]')).toBeNull();
  });

  it('lists the passkeys made here with their site, account and date', async () => {
    stubHost({
      passkeys: () => PASSKEYS,
    });
    renderPane();
    await openPage();

    const panel = await openSiteData();

    await within(panel).findByRole('heading', { name: 'Passkeys' });
    const dana = passkeyRowOf({ panel, credentialId: 'key-dana' });
    within(dana).getByText('harborline.dev');
    within(dana).getByText('dana@harborline.dev, Nov 3, 2026');
    const acme = passkeyRowOf({ panel, credentialId: 'key-acme' });
    within(acme).getByText('Dec 9, 2026');
    within(acme).getByRole('button', { name: 'Remove the passkey for acme.dev' });
    expect(panel.textContent).not.toContain('key-dana');
  });

  it('tells two passkeys of the same account apart on the row and in the question', async () => {
    stubHost({ passkeys: () => TWINS });
    renderPane();
    await openPage();

    const panel = await openSiteData();
    await within(panel).findByRole('heading', { name: 'Passkeys' });

    within(passkeyRowOf({ panel, credentialId: 'key-old' })).getByRole('button', {
      name: 'Remove the passkey for dana@harborline.dev, made Nov 3, 2026',
    });
    within(passkeyRowOf({ panel, credentialId: 'key-other-site' })).getByRole('button', {
      name: 'Remove the passkey for dana@harborline.dev',
    });
    fireEvent.click(
      within(passkeyRowOf({ panel, credentialId: 'key-new' })).getByRole('button', {
        name: 'Remove the passkey for dana@harborline.dev, made Dec 9, 2026',
      }),
    );
    await within(panel).findByRole('group', {
      name: 'Remove the passkey for dana@harborline.dev, made Dec 9, 2026?',
    });
  });

  it('asks on the row before it removes a passkey, then drops only that row', async () => {
    const removePasskey = vi.fn(({ args }: PasskeyArgs) =>
      PASSKEYS.filter((passkey) => passkey.credentialId !== args.credentialId),
    );
    stubHost({
      passkeys: () => PASSKEYS,
      removePasskey,
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByRole('heading', { name: 'Passkeys' });

    fireEvent.click(
      within(passkeyRowOf({ panel, credentialId: 'key-dana' })).getByRole('button', {
        name: 'Remove the passkey for dana@harborline.dev',
      }),
    );
    const ask = await within(panel).findByRole('group', {
      name: 'Remove the passkey for dana@harborline.dev?',
    });
    within(ask).getByText('The site still lists it, so keep another way to sign in.');
    expect(removePasskey).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('dialog')).toHaveLength(1);

    fireEvent.click(within(ask).getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(panel.querySelector('[data-passkey="key-dana"]')).toBeNull());
    expect(callsOf({ command: 'browser_passkey_remove' })).toEqual([
      ['browser_passkey_remove', { args: { credentialId: 'key-dana' } }],
    ]);
    passkeyRowOf({ panel, credentialId: 'key-acme' });
  });

  it('keeps the passkey when Cancel is pressed', async () => {
    stubHost({
      passkeys: () => PASSKEYS,
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByRole('heading', { name: 'Passkeys' });

    fireEvent.click(
      within(passkeyRowOf({ panel, credentialId: 'key-acme' })).getByRole('button', {
        name: 'Remove the passkey for acme.dev',
      }),
    );
    const ask = await within(panel).findByRole('group', {
      name: 'Remove the passkey for acme.dev?',
    });
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));

    passkeyRowOf({ panel, credentialId: 'key-acme' });
    expect(callsOf({ command: 'browser_passkey_remove' })).toEqual([]);
  });

  it('keeps the row and says why when the host cannot remove it', async () => {
    stubHost({
      passkeys: () => PASSKEYS,
      removePasskey: () => Promise.reject({ kind: 'failed', message: 'passkeys-unavailable' }),
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByRole('heading', { name: 'Passkeys' });

    fireEvent.click(
      within(passkeyRowOf({ panel, credentialId: 'key-dana' })).getByRole('button', {
        name: 'Remove the passkey for dana@harborline.dev',
      }),
    );
    const ask = await within(panel).findByRole('group', {
      name: 'Remove the passkey for dana@harborline.dev?',
    });
    fireEvent.click(within(ask).getByRole('button', { name: 'Remove' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(
        "Couldn't read the passkeys of this Mac. Nothing changed.",
      ),
    );
    passkeyRowOf({ panel, credentialId: 'key-dana' });
  });

  it('says why when the passkeys cannot be read and draws no section', async () => {
    stubHost({
      passkeys: () => Promise.reject({ kind: 'failed', message: 'passkeys-unavailable' }),
    });
    renderPane();
    await openPage();

    const panel = await openSiteData();

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(
        "Couldn't read the passkeys of this Mac. Nothing changed.",
      ),
    );
    expect(within(panel).queryByRole('heading', { name: 'Passkeys' })).toBeNull();
  });
});
