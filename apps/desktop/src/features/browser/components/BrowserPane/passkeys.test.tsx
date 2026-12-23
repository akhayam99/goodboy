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
};
type PasskeyAskParams = { readonly ask: BrowserPasskeyAsk };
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
    browser_tab_passkey_dismiss: (params: TabArgs) => {
      withoutAsk(params);
      return live.find((facts) => facts.id === params.args.tabId);
    },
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

const passkeyNotices = () =>
  screen
    .queryAllByRole('status')
    .filter((candidate) => within(candidate).queryByRole('button', { name: 'Dismiss' }) !== null);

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
    { credentialId: 'key-dana', name: 'dana@harborline.dev', createdMs: Date.UTC(2026, 10, 3, 12) },
    { credentialId: 'key-mara', name: 'mara@harborline.dev', createdMs: Date.UTC(2026, 10, 4, 12) },
  ],
};

const SAME_NAMES: BrowserPasskeyAsk = {
  kind: 'choose',
  site: 'harborline.dev',
  accounts: [
    { credentialId: 'key-one', name: '', createdMs: Date.UTC(2026, 10, 3, 12) },
    { credentialId: 'key-two', name: '', createdMs: Date.UTC(2026, 11, 9, 12) },
    { credentialId: 'key-mara', name: 'mara@harborline.dev', createdMs: Date.UTC(2026, 11, 9, 12) },
  ],
};

const TWINS: ReadonlyArray<BrowserPasskey> = [
  {
    credentialId: 'key-old',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: Date.UTC(2026, 10, 3, 12),
  },
  {
    credentialId: 'key-new',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: Date.UTC(2026, 11, 9, 12),
  },
  {
    credentialId: 'key-other-site',
    site: 'northwind.dev',
    account: 'dana@harborline.dev',
    createdMs: Date.UTC(2026, 11, 9, 12),
  },
];

const PASSKEYS: ReadonlyArray<BrowserPasskey> = [
  {
    credentialId: 'key-dana',
    site: 'harborline.dev',
    account: 'dana@harborline.dev',
    createdMs: Date.UTC(2026, 10, 3, 12),
  },
  { credentialId: 'key-acme', site: 'acme.dev', account: '', createdMs: Date.UTC(2026, 11, 9, 12) },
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
  it('says a passkey is not in Goodboy and how to add one', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: { kind: 'missing' } });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain(
      "This passkey isn't in Goodboy. Sign in another way once, then add one.",
    );
    within(notice).getByRole('button', { name: 'Open in your browser' });
    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toEqual([
      ['browser_tab_passkey_dismiss', { args: { tabId: 'live-1' } }],
    ]);
  });

  it('asks which account above the tab and tells the host the one chosen', async () => {
    renderPane();
    await openPage();

    hostShowsPasskeyAsk({ ask: TWO_ACCOUNTS });
    const notice = await passkeyNotice();

    expect(notice.textContent).toContain('Choose the account to sign in to harborline.dev.');
    within(notice).getByRole('button', { name: 'dana@harborline.dev' });
    expect(within(notice).queryByRole('button', { name: 'Open in your browser' })).toBeNull();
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
    expect(within(notice).queryByRole('button', { name: 'Open in your browser' })).toBeNull();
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
