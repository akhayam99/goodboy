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
import type {
  BrowserIsolation,
  BrowserDataCleared,
  BrowserDataScope,
  BrowserRecordsCleared,
  BrowserSiteRecord,
  BrowserTabFacts,
  BrowserTabState,
} from '../../types';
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
const LINUX_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15';
const POLLED = { timeout: 4000 };

type OpenArgs = {
  readonly args: { readonly sessionId: SessionId; readonly url: string };
};
type TabArgs = { readonly args: { readonly tabId: string } };
type SaveArgs = { readonly args: { readonly id: string } };
type DataArgs = {
  readonly args: {
    readonly tabId: string;
    readonly scope: BrowserDataScope;
    readonly host: string;
    readonly extraHosts: ReadonlyArray<string>;
  };
};
type CommandParams = { readonly command: string };
type MenuParams = { readonly menu: HTMLElement };
type TrailAnswer = ReadonlyArray<string> | Promise<ReadonlyArray<string>>;
type RecordsArgs = {
  readonly args: { readonly tabId: string; readonly names: ReadonlyArray<string> };
};
type ListAnswer = ReadonlyArray<BrowserSiteRecord> | Promise<ReadonlyArray<BrowserSiteRecord>>;
type ClearParams = {
  readonly clear: (params: DataArgs) => BrowserDataCleared | Promise<BrowserDataCleared>;
  readonly trail?: (params: TabArgs) => TrailAnswer;
  readonly isolation?: BrowserIsolation | null;
  readonly list?: (params: TabArgs) => ListAnswer;
  readonly clearRecords?: (
    params: RecordsArgs,
  ) => BrowserRecordsCleared | Promise<BrowserRecordsCleared>;
};
type PageParams = { readonly address: string; readonly shows: number };
type ScopeParams = { readonly scope: BrowserDataScope };
type ClearedParams = Partial<BrowserDataCleared>;

const NO_TRAIL = (): ReadonlyArray<string> => [];
const SIGN_IN_TRAIL = (): ReadonlyArray<string> => ['localhost', 'login.cascadia-id.com'];

let store: StoryStore;
let live: BrowserTabFacts[];
let hiddenState: BrowserTabState;

const stubHost = ({
  clear,
  trail = NO_TRAIL,
  isolation = null,
  list = () => [],
  clearRecords = ({ args }) => ({ names: args.names, wasReloaded: false }),
}: ClearParams) => {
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
    browser_tab_hide: ({ args }: TabArgs) => {
      live = live.map((facts) =>
        facts.id === args.tabId ? { ...facts, state: hiddenState, isShown: false } : facts,
      );
      return live.find((facts) => facts.id === args.tabId);
    },
    browser_tab_reload: null,
    browser_tab_reload_from_origin: null,
    browser_data_clear: clear,
    browser_tab_trail: trail,
    browser_profile_isolation: isolation,
    browser_site_data_list: list,
    browser_site_data_clear_records: clearRecords,
    browser_passkey_list: () => [],
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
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

const cleared = ({
  scope = 'site',
  names = ['localhost'],
  removed = 3,
  reopened = 1,
  isDevBuild = false,
}: ClearedParams = {}): BrowserDataCleared => ({ scope, names, removed, reopened, isDevBuild });

const answerOf = ({ args }: DataArgs): BrowserDataCleared =>
  args.scope === 'site'
    ? cleared({ names: [args.host, ...args.extraHosts] })
    : cleared({ scope: 'everything', names: [], removed: 12 });

const openPage = async (
  { address, shows }: PageParams = { address: 'localhost:5005/login', shows: 1 },
) => {
  const field =
    screen.queryByRole('combobox', { name: 'Address or search' }) ??
    (() => {
      fireEvent.click(screen.getByRole('button', { name: /^Edit address/ }));
      return screen.getByRole('combobox', { name: 'Address or search' });
    })();
  fireEvent.change(field, { target: { value: address } });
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
  await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(shows));
};

const waitForTrail = async () => {
  await waitFor(() => expect(callsOf({ command: 'browser_tab_trail' }).length).toBeGreaterThan(0));
};

const openMore = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  return screen.getByRole('menu', { name: 'Page menu' });
};

const coverPage = async ({ menu }: MenuParams) => {
  const surface = menu.closest('[data-dropdown-portal] > *');
  if (surface === null) {
    throw new Error('The menu sits in no dropdown portal.');
  }
  Object.defineProperty(surface, 'getBoundingClientRect', {
    configurable: true,
    value: () => VIEW_RECT,
  });
  await waitFor(() => expect(callsOf({ command: 'browser_tab_hide' })).toHaveLength(1));
};

const waitForPoll = async () => {
  const seen = callsOf({ command: 'browser_tab_list' }).length;
  await waitFor(
    () => expect(callsOf({ command: 'browser_tab_list' }).length).toBeGreaterThan(seen),
    POLLED,
  );
};

const reloadButton = () => screen.getByRole('button', { name: 'Reload' });

type ClearRowParams = {
  readonly menu: HTMLElement;
  readonly name: string | RegExp;
};

const clearRowOf = ({ menu, name }: ClearRowParams): HTMLElement => {
  if (screen.queryByRole('menuitem', { name }) === null) {
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Clear data' }));
  }
  return screen.getByRole('menuitem', { name });
};

const SITE_ROW = /^Clear data of /;
const EVERY_ROW = 'Clear every site in Harborline';

const rowNameOf = ({ scope }: ScopeParams) => (scope === 'site' ? SITE_ROW : EVERY_ROW);

const openConfirm = async ({ scope }: ScopeParams = { scope: 'site' }) => {
  const menu = openMore();
  fireEvent.click(clearRowOf({ menu, name: rowNameOf({ scope }) }));
  await screen.findByRole('group', { name: rowNameOf({ scope }) });
};

const confirmClear = async ({ scope }: ScopeParams = { scope: 'site' }) => {
  await openConfirm({ scope });
  fireEvent.click(screen.getByRole('button', { name: rowNameOf({ scope }) }));
};

const clearCalls = () => callsOf({ command: 'browser_data_clear' });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  live = [];
  hiddenState = 'asleep';
  await openStorySqlite();
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' })],
    currentSessionId: SESSION_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
  });
  stubHost({ clear: answerOf });
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(MAC_AGENT);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('clear browser data', () => {
  it('offers no page menu and keeps Reload off while no tab is shown', async () => {
    renderPane();

    expect(reloadButton().hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Page menu' })).toBeNull();
  });

  it('turns Reload and the clear row on once a page is shown', async () => {
    renderPane();
    await openPage();

    expect(reloadButton().hasAttribute('disabled')).toBe(false);
    const clear = clearRowOf({ menu: openMore(), name: 'Clear data of localhost' });
    expect(clear.getAttribute('aria-disabled')).toBeNull();
  });

  it('asks first, then clears the site of the shown tab and counts what closed', async () => {
    renderPane();
    await openPage();

    await openConfirm();
    screen.getByText(/Open tabs close and reopen, so unsaved form text is lost\./);
    expect(clearCalls()).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Clear data of localhost' }));

    await waitFor(() =>
      expect(clearCalls()).toEqual([
        [
          'browser_data_clear',
          { args: { tabId: 'live-1', scope: 'site', host: 'localhost', extraHosts: [] } },
        ],
      ]),
    );
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of localhost, every port, in Harborline.',
    );
    expect(callsOf({ command: 'browser_tab_reload_from_origin' })).toEqual([]);
    expect(callsOf({ command: 'browser_tab_reload' })).toEqual([]);
  });

  it('clears every site from its own last row and counts the sites and the reloaded tabs', async () => {
    renderPane();
    await openPage();

    const menu = openMore();
    const rows = within(menu).getAllByRole('menuitem');
    expect(rows[rows.length - 1]?.textContent).toBe('Clear data');
    fireEvent.click(clearRowOf({ menu, name: EVERY_ROW }));
    await screen.findByRole('group', { name: EVERY_ROW });
    screen.getByText('Signs you out of every site in Harborline.');
    fireEvent.click(screen.getByRole('button', { name: EVERY_ROW }));

    await waitFor(() =>
      expect(clearCalls()).toEqual([
        [
          'browser_data_clear',
          { args: { tabId: 'live-1', scope: 'everything', host: '', extraHosts: [] } },
        ],
      ]),
    );
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of every site in Harborline (12). The open tab reloaded signed out.',
    );
  });

  it('says how many open tabs reloaded and drops the sentence at none', async () => {
    stubHost({
      clear: () => cleared({ scope: 'everything', names: [], removed: 12, reopened: 2 }),
    });
    renderPane();
    await openPage();
    await confirmClear({ scope: 'everything' });
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of every site in Harborline (12). The 2 open tabs reloaded signed out.',
    );

    stubHost({
      clear: () => cleared({ scope: 'everything', names: [], removed: 12, reopened: 0 }),
    });
    await confirmClear({ scope: 'everything' });
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Cleared the data of every site in Harborline (12).',
      ),
    );
  });

  it('says Nothing left to clear on the second clear and closes no tab', async () => {
    let isFirst = true;
    stubHost({
      clear: ({ args }) => {
        if (isFirst) {
          isFirst = false;
          return answerOf({ args });
        }
        return cleared({ scope: args.scope, names: [], removed: 0, reopened: 0 });
      },
    });
    renderPane();
    await openPage();

    await confirmClear({ scope: 'everything' });
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of every site in Harborline (12). The open tab reloaded signed out.',
    );
    await confirmClear({ scope: 'everything' });

    await waitFor(() => expect(clearCalls()).toHaveLength(2));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Nothing left to clear in Harborline.'),
    );
  });

  it('says Nothing left to clear for the site when it holds nothing', async () => {
    stubHost({ clear: () => cleared({ names: ['localhost'], removed: 0, reopened: 0 }) });
    renderPane();
    await openPage();

    await confirmClear();

    expect((await screen.findByRole('status')).textContent).toBe(
      'Nothing left to clear for localhost, every port, in Harborline.',
    );
  });

  it('names a dev build, which clears its own store', async () => {
    stubHost({ clear: () => cleared({ isDevBuild: true }) });
    renderPane();
    await openPage();

    await confirmClear();

    expect((await screen.findByRole('status')).textContent).toBe(
      "Cleared the data of localhost, every port, in Harborline. Dev build: this cleared the dev build's own store, not the installed app's.",
    );
  });

  it('asks for everything alone off macOS, where the platform gives no count', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(LINUX_AGENT);
    stubHost({ clear: () => cleared({ scope: 'everything', names: [], removed: null }) });
    renderPane();
    await openPage();

    const menu = openMore();
    fireEvent.click(clearRowOf({ menu, name: EVERY_ROW }));
    expect(screen.queryByRole('menuitem', { name: SITE_ROW })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: EVERY_ROW }));

    await waitFor(() =>
      expect(clearCalls()).toEqual([
        [
          'browser_data_clear',
          { args: { tabId: 'live-1', scope: 'everything', host: '', extraHosts: [] } },
        ],
      ]),
    );
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of every site in Harborline.',
    );
  });

  it('names the sign-in sites the tab went through and clears them with it', async () => {
    stubHost({ clear: answerOf, trail: SIGN_IN_TRAIL });
    renderPane();
    await openPage();
    await waitForTrail();

    await openConfirm();
    screen.getByText('localhost, this site');
    screen.getByText('login.cascadia-id.com, a sign-in this tab went through');

    fireEvent.click(screen.getByRole('button', { name: 'Clear data of localhost' }));

    await waitFor(() =>
      expect(clearCalls()).toEqual([
        [
          'browser_data_clear',
          {
            args: {
              tabId: 'live-1',
              scope: 'site',
              host: 'localhost',
              extraHosts: ['login.cascadia-id.com'],
            },
          },
        ],
      ]),
    );
    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of localhost, every port, and login.cascadia-id.com in Harborline.',
    );
  });

  it('leaves out of the sign-in list a host that shares the page site', async () => {
    stubHost({
      clear: answerOf,
      trail: () => ['app.harborline.dev', 'harborline.dev', 'login.cascadia-id.com'],
    });
    renderPane();
    await openPage({ address: 'https://app.harborline.dev/login', shows: 1 });
    await waitForTrail();

    await openConfirm();

    screen.getByText('app.harborline.dev, this site');
    screen.getByText('login.cascadia-id.com, a sign-in this tab went through');
    expect(screen.queryByText(/^harborline\.dev/)).toBeNull();
  });

  it('drops a trail that answers after another tab took its place', async () => {
    let answer: (hosts: ReadonlyArray<string>) => void = () => undefined;
    stubHost({
      clear: answerOf,
      trail: ({ args }) =>
        args.tabId === 'live-1'
          ? new Promise<ReadonlyArray<string>>((resolve) => {
              answer = resolve;
            })
          : ['127.0.0.1'],
    });
    renderPane();
    await openPage();
    await waitForTrail();
    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await openPage({ address: '127.0.0.1:5005/home', shows: 2 });
    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_trail' })).toContainEqual([
        'browser_tab_trail',
        { args: { tabId: 'live-2' } },
      ]),
    );

    await act(async () => {
      answer(['localhost', 'login.cascadia-id.com']);
    });
    await openConfirm();

    screen.getByRole('button', { name: 'Clear data of 127.0.0.1' });
    expect(screen.queryByText(/cascadia/)).toBeNull();
  });

  it('clears again after a second clear was busy', async () => {
    let isBusy = true;
    stubHost({
      clear: ({ args }) => {
        if (isBusy) {
          isBusy = false;
          throw { kind: 'refused', message: 'profile-busy' };
        }
        return answerOf({ args });
      },
      trail: SIGN_IN_TRAIL,
    });
    renderPane();
    await openPage();
    await waitForTrail();

    await confirmClear();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Browser data is already clearing. Try again in a moment.',
    );

    await confirmClear();

    await waitFor(() => expect(clearCalls()).toHaveLength(2));
    expect(clearCalls()[1]).toEqual([
      'browser_data_clear',
      {
        args: {
          tabId: 'live-1',
          scope: 'site',
          host: 'localhost',
          extraHosts: ['login.cascadia-id.com'],
        },
      },
    ]);
    expect((await screen.findByRole('status')).textContent).toMatch(
      /^Cleared the data of localhost, every port, and login\.cascadia-id\.com/,
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the error and says no tab closed when the clear fails', async () => {
    stubHost({
      clear: () => {
        throw { kind: 'failed', message: 'site-data-unavailable' };
      },
    });
    renderPane();
    await openPage();

    await confirmClear();

    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't clear the browser data. The page stays as it was.",
    );
    expect(screen.queryByText(/Cleared the data/)).toBeNull();
  });

  it('clears the site of a page the open menu has hidden', async () => {
    renderPane();
    await openPage();
    const menu = openMore();
    await coverPage({ menu });
    await waitForPoll();

    const row = clearRowOf({ menu, name: SITE_ROW });
    expect(row.getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(row);
    fireEvent.click(await screen.findByRole('button', { name: SITE_ROW }));

    await waitFor(() => expect(clearCalls()).toHaveLength(1));
  });

  it('turns the clear row off once the page view is closed', async () => {
    renderPane();
    await openPage();
    const menu = openMore();
    hiddenState = 'closed';
    await coverPage({ menu });

    const row = clearRowOf({ menu, name: SITE_ROW });
    await waitFor(() => expect(row.getAttribute('aria-disabled')).toBe('true'), POLLED);
  });

  it('drops the failure of a clear that answers after the tab changed', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    stubHost({
      clear: () =>
        new Promise<BrowserDataCleared>((_, reject) => {
          fail = reject;
        }),
    });
    renderPane();
    await openPage();
    await confirmClear();
    await waitFor(() => expect(clearCalls()).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await act(async () => {
      fail({ kind: 'failed', message: 'site-data-unavailable' });
    });

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops the line of a clear that answers after the tab changed', async () => {
    let finish: (value: BrowserDataCleared) => void = () => undefined;
    stubHost({
      clear: () =>
        new Promise<BrowserDataCleared>((resolve) => {
          finish = resolve;
        }),
    });
    renderPane();
    await openPage();
    await confirmClear();
    await waitFor(() => expect(clearCalls()).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await act(async () => {
      finish(cleared());
    });

    expect(screen.queryByText(/Cleared the data/)).toBeNull();
  });

  it('names a plain site without the port line', async () => {
    renderPane();
    await openPage({ address: 'https://app.harborline.dev/login', shows: 1 });

    await confirmClear();

    expect((await screen.findByRole('status')).textContent).toBe(
      'Cleared the data of app.harborline.dev in Harborline.',
    );
  });

  it('clears the line on Dismiss', async () => {
    renderPane();
    await openPage();
    await confirmClear();
    await screen.findByRole('status');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('clears the line when another tab is shown', async () => {
    renderPane();
    await openPage();
    await confirmClear();
    await screen.findByRole('status');

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});

const STORE_RECORDS: ReadonlyArray<BrowserSiteRecord> = [
  { name: 'harborline.dev', kinds: ['cookies', 'localStorage', 'cache'], tie: 'site' },
  { name: 'cascadia-id.com', kinds: ['cookies'], tie: 'signIn' },
  { name: 'notify-relay.dev', kinds: ['cache'], tie: null },
];

const LISTED = (): ReadonlyArray<BrowserSiteRecord> => STORE_RECORDS;

const openDevelop = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: /^Develop/ }));
  await screen.findByRole('menuitem', { name: /^Phone/ });
};

const openSiteData = async () => {
  await openDevelop();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show site data' }));
  return screen.findByRole('dialog', { name: 'Site data' });
};

type RowParams = { readonly panel: HTMLElement; readonly name: string };

const rowOf = ({ panel, name }: RowParams) => {
  const row = panel.querySelector<HTMLElement>(`[data-site-record="${name}"]`);
  if (row === null) {
    throw new Error(`No row for ${name}.`);
  }
  return row;
};

const askToClear = async ({ panel, name }: RowParams) => {
  fireEvent.click(within(rowOf({ panel, name })).getByRole('button', { name: `Clear ${name}` }));
  return within(panel).findByRole('group', { name: `Clear ${name}?` });
};

describe('show site data', () => {
  it('shows the site data row only on macOS with a store per workspace', async () => {
    stubHost({ clear: answerOf, isolation: 'perWorkspace', list: LISTED });
    renderPane();
    await openPage();
    await waitFor(() => expect(callsOf({ command: 'browser_profile_isolation' })).toHaveLength(1));

    await openDevelop();

    screen.getByRole('menuitem', { name: 'Show site data' });
  });

  it('leaves the row out on a Mac whose workspaces share one store', async () => {
    stubHost({ clear: answerOf, isolation: 'shared', list: LISTED });
    renderPane();
    await openPage();
    await waitFor(() => expect(callsOf({ command: 'browser_profile_isolation' })).toHaveLength(1));

    await openDevelop();

    expect(screen.queryByRole('menuitem', { name: 'Show site data' })).toBeNull();
  });

  it('leaves the row out off macOS and never asks for the store', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(LINUX_AGENT);
    stubHost({ clear: answerOf, isolation: 'perWorkspace', list: LISTED });
    renderPane();
    await openPage();

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Develop/ }));

    await screen.findByRole('menuitem', { name: /^Phone/ });
    expect(screen.queryByRole('menuitem', { name: 'Show site data' })).toBeNull();
    expect(callsOf({ command: 'browser_profile_isolation' })).toEqual([]);
  });

  it('lists every site of the workspace with its kinds and its tie to the tab', async () => {
    stubHost({ clear: answerOf, isolation: 'perWorkspace', list: LISTED });
    renderPane();
    await openPage();

    const panel = await openSiteData();

    await within(panel).findByText('3 sites keep data in this workspace.');
    expect(callsOf({ command: 'browser_site_data_list' })).toEqual([
      ['browser_site_data_list', { args: { tabId: 'live-1' } }],
    ]);
    within(rowOf({ panel, name: 'harborline.dev' })).getByText('Cookies, local storage, cache');
    within(rowOf({ panel, name: 'harborline.dev' })).getByText('This tab');
    within(rowOf({ panel, name: 'cascadia-id.com' })).getByText('Sign-in for this tab');
    expect(rowOf({ panel, name: 'notify-relay.dev' }).textContent).not.toMatch(/tab/);
    within(panel).getByText('To clear every site, use Clear every site in the page menu.');
    expect(within(panel).queryByRole('button', { name: /Clear all/ })).toBeNull();
  });

  it('asks on the row, then clears that record and says the tab reloaded', async () => {
    stubHost({
      clear: answerOf,
      isolation: 'perWorkspace',
      list: LISTED,
      clearRecords: ({ args }) => ({ names: args.names, wasReloaded: true }),
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByText('3 sites keep data in this workspace.');

    const ask = await askToClear({ panel, name: 'cascadia-id.com' });
    within(ask).getByText('Signs you out of every app that uses it.');
    expect(callsOf({ command: 'browser_site_data_clear_records' })).toEqual([]);

    fireEvent.click(within(ask).getByRole('button', { name: 'Clear' }));

    await waitFor(() =>
      expect(callsOf({ command: 'browser_site_data_clear_records' })).toEqual([
        [
          'browser_site_data_clear_records',
          { args: { tabId: 'live-1', names: ['cascadia-id.com'] } },
        ],
      ]),
    );
    await waitFor(() =>
      expect(panel.querySelector('[data-site-record="cascadia-id.com"]')).toBeNull(),
    );
    rowOf({ panel, name: 'harborline.dev' });
    screen.getByText(
      'Cleared the data of cascadia-id.com in Harborline. This tab reloaded without cache.',
    );
    expect(clearCalls()).toEqual([]);
  });

  it('says other tabs keep their page when the cleared site is not the tab one', async () => {
    stubHost({ clear: answerOf, isolation: 'perWorkspace', list: LISTED });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByText('3 sites keep data in this workspace.');

    const ask = await askToClear({ panel, name: 'notify-relay.dev' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Clear' }));

    await screen.findByText(
      'Cleared the data of notify-relay.dev in Harborline. Tabs on it keep their page until you reload them.',
    );
    expect(callsOf({ command: 'browser_tab_reload_from_origin' })).toEqual([]);
    expect(callsOf({ command: 'browser_tab_reload' })).toEqual([]);
  });

  it('keeps the row when the ask is cancelled', async () => {
    stubHost({ clear: answerOf, isolation: 'perWorkspace', list: LISTED });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByText('3 sites keep data in this workspace.');

    const ask = await askToClear({ panel, name: 'harborline.dev' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));

    expect(within(panel).queryByRole('group', { name: 'Clear harborline.dev?' })).toBeNull();
    within(rowOf({ panel, name: 'harborline.dev' })).getByText('This tab');
    expect(callsOf({ command: 'browser_site_data_clear_records' })).toEqual([]);
  });

  it('keeps the row and shows the error when the clear fails, then clears on a retry', async () => {
    let isBusy = true;
    stubHost({
      clear: answerOf,
      isolation: 'perWorkspace',
      list: LISTED,
      clearRecords: ({ args }) => {
        if (isBusy) {
          isBusy = false;
          throw { kind: 'refused', message: 'profile-busy' };
        }
        return { names: args.names, wasReloaded: true };
      },
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByText('3 sites keep data in this workspace.');

    const ask = await askToClear({ panel, name: 'harborline.dev' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Clear' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Browser data is already clearing. Try again in a moment.',
    );
    await waitFor(() =>
      expect(within(panel).queryByRole('group', { name: 'Clear harborline.dev?' })).toBeNull(),
    );
    within(rowOf({ panel, name: 'harborline.dev' })).getByText('This tab');
    within(panel).getByText('3 sites keep data in this workspace.');
    expect(screen.queryByText(/Cleared the data/)).toBeNull();

    const again = await askToClear({ panel, name: 'harborline.dev' });
    fireEvent.click(within(again).getByRole('button', { name: 'Clear' }));

    await screen.findByText(
      'Cleared the data of harborline.dev in Harborline. This tab reloaded without cache.',
    );
    expect(panel.querySelector('[data-site-record="harborline.dev"]')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(callsOf({ command: 'browser_site_data_clear_records' })).toHaveLength(2);
  });

  it('keeps the list of another tab when a clear answers first', async () => {
    let finishClear: (value: BrowserRecordsCleared) => void = () => undefined;
    let answerList: (records: ReadonlyArray<BrowserSiteRecord>) => void = () => undefined;
    stubHost({
      clear: answerOf,
      isolation: 'perWorkspace',
      list: ({ args }) =>
        args.tabId === 'live-1'
          ? STORE_RECORDS
          : new Promise<ReadonlyArray<BrowserSiteRecord>>((resolve) => {
              answerList = resolve;
            }),
      clearRecords: () =>
        new Promise<BrowserRecordsCleared>((resolve) => {
          finishClear = resolve;
        }),
    });
    renderPane();
    await openPage();
    const first = await openSiteData();
    await within(first).findByText('3 sites keep data in this workspace.');
    const ask = await askToClear({ panel: first, name: 'notify-relay.dev' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Clear' }));

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await openPage({ address: '127.0.0.1:5005/home', shows: 2 });
    const second = await openSiteData();
    await waitFor(() => expect(callsOf({ command: 'browser_site_data_list' })).toHaveLength(2));
    await act(async () => {
      finishClear({ names: ['notify-relay.dev'], wasReloaded: false });
    });
    await act(async () => {
      answerList(STORE_RECORDS);
    });

    within(second).getByText('3 sites keep data in this workspace.');
    expect(callsOf({ command: 'browser_site_data_list' })).toHaveLength(2);
  });

  it('reads again when a clear answers while the same tab is being read', async () => {
    let finishClear: (value: BrowserRecordsCleared) => void = () => undefined;
    const answers: Array<(records: ReadonlyArray<BrowserSiteRecord>) => void> = [];
    let isFirst = true;
    stubHost({
      clear: answerOf,
      isolation: 'perWorkspace',
      list: () => {
        if (isFirst) {
          isFirst = false;
          return STORE_RECORDS;
        }
        return new Promise<ReadonlyArray<BrowserSiteRecord>>((resolve) => {
          answers.push(resolve);
        });
      },
      clearRecords: () =>
        new Promise<BrowserRecordsCleared>((resolve) => {
          finishClear = resolve;
        }),
    });
    renderPane();
    await openPage();
    const panel = await openSiteData();
    await within(panel).findByText('3 sites keep data in this workspace.');
    const ask = await askToClear({ panel, name: 'notify-relay.dev' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Clear' }));

    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Site data' })).toBeNull());
    const again = await openSiteData();
    await waitFor(() => expect(answers).toHaveLength(1));
    await act(async () => {
      finishClear({ names: ['notify-relay.dev'], wasReloaded: false });
    });
    await waitFor(() => expect(answers).toHaveLength(2));
    await act(async () => {
      answers[0]?.(STORE_RECORDS);
    });
    expect(again.querySelector('[data-site-record="notify-relay.dev"]')).toBeNull();

    await act(async () => {
      answers[1]?.(STORE_RECORDS.slice(0, 2));
    });

    within(again).getByText('2 sites keep data in this workspace.');
  });

  it('drops a list that answers after another tab took its place', async () => {
    let answer: (records: ReadonlyArray<BrowserSiteRecord>) => void = () => undefined;
    stubHost({
      clear: answerOf,
      isolation: 'perWorkspace',
      list: ({ args }) =>
        args.tabId === 'live-1'
          ? new Promise<ReadonlyArray<BrowserSiteRecord>>((resolve) => {
              answer = resolve;
            })
          : new Promise<ReadonlyArray<BrowserSiteRecord>>(() => undefined),
    });
    renderPane();
    await openPage();
    await openSiteData();
    await waitFor(() => expect(callsOf({ command: 'browser_site_data_list' })).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await openPage({ address: '127.0.0.1:5005/home', shows: 2 });
    await act(async () => {
      answer(STORE_RECORDS);
    });
    const panel = await openSiteData();

    within(panel).getByText('Reading the sites of this workspace.');
    expect(panel.querySelector('[data-site-record]')).toBeNull();
    expect(callsOf({ command: 'browser_site_data_list' })).toContainEqual([
      'browser_site_data_list',
      { args: { tabId: 'live-2' } },
    ]);
  });
});

describe('reload without cache', () => {
  it('reloads without cache on a shift click of Reload', async () => {
    renderPane();
    await openPage();

    fireEvent.click(reloadButton(), { shiftKey: true });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_reload_from_origin' })).toEqual([
        ['browser_tab_reload_from_origin', { args: { tabId: 'live-1' } }],
      ]),
    );
  });
});
